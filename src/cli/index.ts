#!/usr/bin/env node

/**
 * CLI 入口文件
 * 命令行工具：complaint-inspector
 * 用途：从 CSV/Excel 文件加载患者投诉数据，使用 LLM 分析并生成报告
 */

import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import { loadComplaints } from '../loader';
import { analyzeBatch } from '../analyzer';
import { getLLMClient } from '../llm/client';
import { BatchAnalysisResult, AnalysisResult } from '../types';
import { generateMarkdownReport } from '../report';
import { cliLogger } from '../logger.js';

// 尝试从多个位置读取 package.json
function findPackageJson(): any {
  const possiblePaths = [
    path.join(__dirname, '../../../package.json'), // 从 dist/cli/index.js
    path.join(__dirname, '../../package.json'),    // 从 dist/
    path.join(__dirname, '../package.json'),       // 从 src/
    path.join(process.cwd(), 'package.json'),      // 从当前工作目录
  ];

  for (const pkgPath of possiblePaths) {
    try {
      if (fs.existsSync(pkgPath)) {
        return JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
      }
    } catch (e) {
      // 忽略读取错误，尝试下一个路径
    }
  }

  // 如果找不到，返回默认值
  return {
    name: 'complaint-inspector',
    description: 'Complaint Insight Extractor - 用 LLM 从患者投诉文本自动提取服务触点缺陷，生成可执行的改进方案',
    version: '1.0.0',
  };
}

const packageJson = findPackageJson();

const program = new Command();

program
  .name('complaint-inspector')
  .description(packageJson.description)
  .version(packageJson.version);

program
  .option('-i, --input <file>', '输入的投诉数据文件 (CSV 或 Excel)')
  .option('-o, --output <directory>', '输出目录 (默认: ./output)', './output')
  .option('-m, --model <model>', '使用的 LLM 模型名称 (默认: gpt-4o-mini)', 'gpt-4o-mini')
  .option('-r, --rate-limit <number>', '每分钟 API 请求上限 (默认: 60)', '60')
  .option('-c, --concurrency <number>', '并发请求数上限 (默认: 3)', '3')
  .option('-f, --format <format>', '输出格式: json/markdown/console (默认: markdown)', 'markdown')
  .option('--cache', '启用缓存 (默认: 启用)', true)
  .option('--no-cache', '禁用缓存')
  .option('--dry-run', 'Dry run 模式，不调用 LLM API')
  .option('-v, --verbose', '详细输出模式');

program
  .action(async (options) => {
    // 验证输入参数
    if (!options.input) {
      cliLogger.error('错误: 必须指定输入文件 (-i, --input)');
      program.help();
    }

    const inputPath = path.resolve(options.input);
    if (!fs.existsSync(inputPath)) {
      cliLogger.error(`错误: 输入文件不存在`, { inputPath });
      process.exit(1);
    }

    // 创建输出目录
    const outputPath = path.resolve(options.output);
    fs.mkdirSync(outputPath, { recursive: true });

    // 首先处理 Dry Run 模式（在初始化 LLM 之前）
    if (options.dryRun) {
      cliLogger.info('Dry Run 模式：跳过 LLM 调用，仅进行数据加载验证');
      try {
        const complaints = loadComplaints(inputPath);
        cliLogger.info(`成功加载投诉数据`, { count: complaints.length });
        cliLogger.info('Dry Run 完成: 所有检查通过');
        return;
      } catch (error) {
        cliLogger.error('Dry Run 失败:', { error: error instanceof Error ? error.message : String(error) });
        process.exit(1);
      }
    }

    // 配置 LLM 客户端
    cliLogger.info('配置 LLM 客户端...');
    const enableCache = options.cache !== false; // default: true, --no-cache sets cache to undefined/false
    const llmClient = getLLMClient({
      model: options.model,
      rateLimitPerMinute: parseInt(options.rateLimit, 10),
      enableCache,
    });
    llmClient.setCaller('CLI');

    // 加载投诉数据
    cliLogger.info(`正在加载投诉数据`, { inputPath });
    let complaints: any[];
    try {
      complaints = loadComplaints(inputPath);
      cliLogger.info(`成功加载投诉数据`, { count: complaints.length });
    } catch (error) {
      cliLogger.error(`加载数据失败`, { error: error instanceof Error ? error.message : String(error) });
      process.exit(1);
    }

    // 分析投诉
    cliLogger.info('开始分析投诉...');
    cliLogger.info(`批处理优化：并发数 ${options.concurrency}`);
    const startTime = Date.now();
    let result: BatchAnalysisResult;

    try {
      result = await analyzeBatch(llmClient, complaints, {
        model: options.model,
        concurrency: parseInt(options.concurrency, 10),
      });
    } catch (error) {
      cliLogger.error(`分析失败`, { error: error instanceof Error ? error.message : String(error) });
      process.exit(1);
    }

    const elapsedMs = Date.now() - startTime;

    cliLogger.info(`分析完成!`, {
      total: result.total,
      success: result.success,
      failed: result.failed,
      elapsedMs,
    });
    cliLogger.performance(`分析任务完成`, {
      operation: 'batch-analysis',
      durationMs: elapsedMs,
      itemCount: result.total,
    });

    // 输出结果
    if (options.format === 'json' || options.format === 'console') {
      const resultPath = path.join(outputPath, 'result.json');
      fs.writeFileSync(resultPath, JSON.stringify(result, null, 2));
      cliLogger.info(`结果已保存`, { outputPath: resultPath });

      if (options.format === 'console') {
        cliLogger.info('--- 分析摘要 ---');
        for (const item of result.results) {
          cliLogger.info(`[${item.complaint.id}] ${item.complaint.department}: ${item.defects.length} 个缺陷`);
        }
      }
    }

    if (options.format === 'markdown' || options.format === 'md') {
      const report = generateMarkdownReport(
        complaints,
        result.results as AnalysisResult[],
        elapsedMs
      );
      const reportPath = path.join(outputPath, 'report.md');
      fs.writeFileSync(reportPath, report);
      cliLogger.info(`报告已保存`, { outputPath: reportPath });
    }

    // 如果有失败的条目，输出错误详情
    if (result.errors.length > 0) {
      cliLogger.warn(`存在失败条目`, { count: result.errors.length });
      for (const error of result.errors) {
        cliLogger.error(`[${error.id}] ${error.error}`);
      }
    }
  });

program.parse(process.argv);
