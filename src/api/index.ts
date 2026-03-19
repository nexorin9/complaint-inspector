#!/usr/bin/env node

/**
 * Web API 服务入口
 * 使用 Fastify 实现简单的 REST API
 * 支持文件上传分析、健康检查等功能
 */

import fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import fastifyFormbody from '@fastify/formbody';
import fastifyMultipart from '@fastify/multipart';
import fastifyCors from '@fastify/cors';
import * as fs from 'fs';
import * as path from 'path';

import { loadComplaints } from '../loader';
import { analyzeBatch } from '../analyzer';
import { getLLMClient } from '../llm/client';
import { generateMarkdownReport } from '../report';
import { Complaint } from '../types';

/**
 * 创建 Fastify 实例
 */
const createServer = (): FastifyInstance => {
  const server = fastify({
    logger: true,
  });

  // 注册插件
  server.register(fastifyCors, {
    origin: '*', // 允许所有来源，生产环境可配置具体域名
  });
  server.register(fastifyFormbody);
  server.register(fastifyMultipart);

  // 健康检查
  server.get('/health', async (_request: FastifyRequest, _reply: FastifyReply) => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'complaint-inspector-api',
      version: '1.0.0',
    };
  });

  // 分析接口 - 上传 CSV 文件
  server.post('/analyze', async (request: FastifyRequest, reply: FastifyReply) => {
    const part = await request.file();

    if (!part) {
      reply.code(400).send({
        error: '未找到上传的文件',
        hint: '请使用 multipart/form-data 格式上传 CSV 或 Excel 文件',
      });
      return;
    }

    // 验证文件扩展名
    const filename = part.filename ?? 'unknown';
    const ext = filename.split('.').pop()?.toLowerCase();

    if (!['csv', 'xlsx', 'xls'].includes(ext || '')) {
      reply.code(400).send({
        error: '不支持的文件格式',
        supportedFormats: ['csv', 'xlsx', 'xls'],
      });
      return;
    }

    try {
      // 读取文件内容
      const chunks: any[] = [];
      for await (const chunk of part.file) {
        chunks.push(chunk);
      }
      const fileBuffer = Buffer.concat(chunks);

      // 将文件内容保存到临时路径（供 loadComplaints 使用）
      const tempDir = path.join(__dirname, '../../tmp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      const tempPath = path.join(tempDir, `upload_${Date.now()}.${ext}`);
      fs.writeFileSync(tempPath, fileBuffer);

      // 加载投诉数据
      const complaints = loadComplaints(tempPath);

      // 配置 LLM 客户端
      const body = request.body as { enableCache?: boolean; model?: string; rateLimit?: string; format?: string };
      const enableCache = body.enableCache !== undefined ? body.enableCache : true;
      const model = body.model || 'gpt-4o-mini';
      const rateLimit = body.rateLimit ? parseInt(body.rateLimit, 10) : 60;

      const llmClient = getLLMClient({
        model: model,
        rateLimitPerMinute: rateLimit,
        enableCache,
      });
      llmClient.setCaller('API');

      // 分析投诉
      const analysisResult = await analyzeBatch(llmClient, complaints, { model });

      // 如果请求 Markdown 报告，则生成
      let report: any = null;
      if (body.format === 'markdown' || body.format === 'md') {
        report = generateMarkdownReport(
          complaints,
          analysisResult.results,
          analysisResult.results.length > 0
            ? Date.now() - new Date(analysisResult.results[0].analyzedAt).getTime()
            : 0
        );
      }

      // 清理临时文件
      try {
        fs.unlinkSync(tempPath);
      } catch (e: any) {
        // 忽略清理错误
      }

      // 返回结果
      reply.code(200).send({
        success: true,
        total: analysisResult.total,
        successCount: analysisResult.success,
        failedCount: analysisResult.failed,
        results: analysisResult.results,
        errors: analysisResult.errors,
        ...(report && { report }),
      });
    } catch (error: unknown) {
      const err = error as Error;
      server.log.error('分析失败: %o', { message: err.message });

      reply.code(500).send({
        error: '分析失败',
        message: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
      });
    }
  });

  // 批量分析接口 - 接收 JSON 数据
  server.post('/analyze/json', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const body = request.body as { complaints: unknown[]; options?: { model?: string; rateLimit?: string; enableCache?: boolean } };
      const complaints = body.complaints as Complaint[];
      const options = body.options;

      if (!complaints || !Array.isArray(complaints)) {
        reply.code(400).send({
          error: '无效的请求数据',
          hint: 'complaints 字段必须是数组',
        });
        return;
      }

      // 配置 LLM 客户端
      const llmClient = getLLMClient({
        model: options?.model || 'gpt-4o-mini',
        rateLimitPerMinute: options?.rateLimit ? parseInt(options.rateLimit, 10) : 60,
        enableCache: options?.enableCache !== false,
      });
      llmClient.setCaller('API-JSON');

      // 分析投诉
      const analysisResult = await analyzeBatch(
        llmClient,
        complaints,
        { model: options?.model }
      );

      reply.code(200).send({
        success: true,
        total: analysisResult.total,
        successCount: analysisResult.success,
        failedCount: analysisResult.failed,
        results: analysisResult.results,
        errors: analysisResult.errors,
      });
    } catch (error: any) {
      const err = error;
      server.log.error('JSON 分析失败: %o', { message: err.message });

      reply.code(500).send({
        error: '分析失败',
        message: err.message,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
      });
    }
  });

  // 统计信息接口
  server.get('/stats', async (_request: FastifyRequest, _reply: FastifyReply) => {
    // 这里可以返回服务的统计信息
    // 由于没有持久化存储，暂时返回示例数据
    return {
      service: 'complaint-inspector',
      version: '1.0.0',
      endpoints: [
        { path: '/health', method: 'GET', description: '健康检查' },
        { path: '/analyze', method: 'POST', description: '上传文件分析' },
        { path: '/analyze/json', method: 'POST', description: 'JSON 数据分析' },
        { path: '/stats', method: 'GET', description: '统计信息' },
      ],
      supportedFormats: ['csv', 'xlsx', 'xls'],
      maxFileSize: '5MB',
    };
  });

  return server;
};

/**
 * 启动服务器
 */
async function startServer(options: { port?: number; host?: string } = {}) {
  const port = options.port || parseInt(process.env.PORT || '3000', 10);
  const host = options.host || process.env.HOST || '0.0.0.0';

  const server = createServer();

  try {
    await server.listen({ port, host });
    console.log('Complaint Inspector API 服务启动成功');
    console.log(`访问 http://localhost:${port}/health 进行健康检查`);
    console.log(`POST http://localhost:${port}/analyze 上传文件进行分析`);
    return server;
  } catch (err: any) {
    console.error('服务器启动失败:', err);
    process.exit(1);
  }
}

/**
 * 导出服务器实例（用于测试）
 */
const server = createServer();

// 如果直接运行此文件，则启动服务器
if (require.main === module) {
  startServer();
}

module.exports = { startServer, server };
