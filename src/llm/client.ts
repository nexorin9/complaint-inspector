import { OpenAI } from 'openai';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { getCacheKey, cacheGet, cacheSet } from '../cache';
import { llmLogger } from '../logger.js';

/**
 * LLM 客户端配置接口
 */
export interface LLMConfig {
  apiKey?: string;
  organizationId?: string;
  model?: string;
  maxRetries?: number;
  timeout?: number;
  rateLimitPerMinute?: number;
  enableCache?: boolean; // 是否启用缓存（默认: true）
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: LLMConfig = {
  model: 'gpt-4o-mini',
  maxRetries: 3,
  timeout: 30000,
  rateLimitPerMinute: 60,
  enableCache: true, // 默认启用缓存
};

/**
 * 环境变量加载工具
 */
export function loadApiKey(): string {
  // 1. 从环境变量读取
  if (process.env.OPENAI_API_KEY) {
    return process.env.OPENAI_API_KEY;
  }

  // 2. 从 .env 文件读取
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath)) {
    try {
      const envContent = readFileSync(envPath, 'utf-8');
      const match = envContent.match(/^OPENAI_API_KEY\s*=\s*(.+)$/m);
      if (match && match[1]) {
        return match[1].trim();
      }
    } catch (e) {
      // 略过读取错误
    }
  }

  // 3. 检查 .env.example 文件（提示用户配置）
  const envExamplePath = resolve(process.cwd(), '.env.example');
  if (existsSync(envExamplePath)) {
    console.warn('警告: 未找到 API 密钥，请复制 .env.example 到 .env 并填写 OPENAI_API_KEY');
  }

  throw new Error(
    '未配置 OPENAI_API_KEY。请设置环境变量或创建 .env 文件，参考 .env.example'
  );
}

/**
 * LLM API 调用结果
 */
export interface LLMCallResult {
  content: string;
  promptTokens: number;
  completionTokens: number;
  model: string;
  elapsedMs: number;
}

/**
 * LLM 客户端类
 * 封装 OpenAI API 调用，提供重试机制、速率限制和缓存功能
 */
export class LLMClient {
  private openai: OpenAI;
  private config: LLMConfig;
  private lastRequestTime: number = 0;
  private caller: string = 'unknown'; // 调用来源标识

  constructor(config: LLMConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    const apiKey = loadApiKey();
    const baseURL = process.env.AZURE_OPENAI_ENDPOINT;

    if (baseURL) {
      // Azure OpenAI
      this.openai = new OpenAI({
        apiKey: apiKey,
        baseURL: baseURL,
        defaultHeaders: {
          'api-key': apiKey,
        },
      });
    } else {
      // OpenAI API
      this.openai = new OpenAI({
        apiKey: apiKey,
        organization: this.config.organizationId ?? undefined,
      });
    }
  }

  /**
   * 从环境变量加载配置
   */
  static fromEnv(): LLMClient {
    const config: LLMConfig = {
      apiKey: process.env.OPENAI_API_KEY,
      organizationId: process.env.OPENAI_ORG_ID,
      model: process.env.OPENAI_MODEL,
      maxRetries: parseInt(process.env.MAX_RETRIES || '3', 10),
      rateLimitPerMinute: parseInt(process.env.MAX_REQUESTS_PER_MINUTE || '60', 10),
    };
    return new LLMClient(config);
  }

  /**
   * 设置调用来源（用于日志）
   */
  public setCaller(caller: string): void {
    this.caller = caller;
  }

  /**
   * 等待以满足速率限制
   */
  private async rateLimitDelay(): Promise<void> {
    if (this.config.rateLimitPerMinute) {
      const minInterval = 60000 / this.config.rateLimitPerMinute;
      const now = Date.now();
      const timeSinceLastRequest = now - this.lastRequestTime;

      if (timeSinceLastRequest < minInterval) {
        await new Promise((resolve) =>
          setTimeout(resolve, minInterval - timeSinceLastRequest)
        );
      }
      this.lastRequestTime = Date.now();
    }
  }

  /**
   * 调用 LLM API（通用）
   */
  public async call(
    prompt: string,
    systemPrompt?: string,
    model?: string
  ): Promise<LLMCallResult> {
    const currentModel = model || (this.config.model ?? 'gpt-4o-mini');

    // 检查缓存（如果启用）
    if (this.config.enableCache !== false) {
      const cacheKey = getCacheKey(prompt, currentModel, systemPrompt);
      const cached = cacheGet(cacheKey);
      if (cached) {
        llmLogger.info(`缓存命中`, { caller: this.caller, model: currentModel });
        return {
          content: cached.result.content,
          promptTokens: cached.result.promptTokens,
          completionTokens: cached.result.completionTokens,
          model: cached.result.model,
          elapsedMs: cached.result.elapsedMs,
        };
      }
    }

    await this.rateLimitDelay();

    const startTime = Date.now();
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= (this.config.maxRetries ?? 3); attempt++) {
      try {
        const currentModel = model || (this.config.model ?? 'gpt-4o-mini');

        const response = await this.openai.chat.completions.create({
          model: currentModel,
          messages: [
            ...(systemPrompt
              ? [{ role: 'system' as const, content: systemPrompt }]
              : []),
            { role: 'user' as const, content: prompt },
          ],
          temperature: 0.3,
          top_p: 0.95,
          max_tokens: 4096,
        });

        const elapsedMs = Date.now() - startTime;
        const usage = response.usage ?? {
          prompt_tokens: 0,
          completion_tokens: 0,
          total_tokens: 0,
        };

        const result = {
          content: response.choices[0]?.message?.content ?? '',
          promptTokens: usage.prompt_tokens ?? 0,
          completionTokens: usage.completion_tokens ?? 0,
          model: response.model ?? (this.config.model ?? 'unknown'),
          elapsedMs,
        };

        // 记录 LLM 调用性能日志
        llmLogger.llm(`LLM API 调用完成`, {
          caller: this.caller,
          model: currentModel,
          promptLength: prompt.length,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          elapsedMs: result.elapsedMs,
        });

        // 写入缓存（如果启用）
        if (this.config.enableCache !== false) {
          const cacheKey = getCacheKey(prompt, currentModel, systemPrompt);
          cacheSet(cacheKey, {
            key: cacheKey,
            prompt,
            result,
            timestamp: Date.now(),
            model: currentModel,
            systemPrompt,
          });
          llmLogger.info(`缓存写入`, { caller: this.caller, cacheKey: cacheKey.substring(0, 8) + '...' });
        }

        return result;
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        lastError = error as Error;

        // 如果不是最后重试次数，等待后重试
        if (attempt < (this.config.maxRetries ?? 3)) {
          const waitTime = Math.pow(2, attempt) * 1000;
          llmLogger.warn(`LLM API 调用失败`, {
            attempt,
            maxRetries: this.config.maxRetries ?? 3,
            error: errorMessage,
          });
          llmLogger.info(`等待 ${waitTime}ms 后重试...`, { caller: this.caller });
          await new Promise((resolve) => setTimeout(resolve, waitTime));
        }
      }
    }

    const finalMessage = lastError instanceof Error ? lastError.message : String(lastError);
    throw new Error(`LLM API 调用失败: ${finalMessage ?? 'Unknown error'}`);
  }

  /**
   * 调用 LLM 并解析 JSON 响应
   */
  public async callJson<T>(
    prompt: string,
    systemPrompt?: string,
    model?: string
  ): Promise<{ data: T; usage: { promptTokens: number; completionTokens: number } }> {
    const result = await this.call(prompt, systemPrompt, model);

    let parsedData: T;
    try {
      // 尝试解析 JSON（可能被 markdown 代码块包裹）
      let content = result.content.trim();

      // 移除 markdown 代码块标记
      if (content.startsWith('```json')) {
        content = content.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (content.startsWith('```')) {
        content = content.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      // 移除可能的前缀
      content = content.replace(/^{\s*/, '{').replace(/\s*}$/, '}');

      parsedData = JSON.parse(content);
    } catch (e) {
      throw new Error(
        `无法解析 JSON 响应: ${result.content.substring(0, 200)}...`
      );
    }

    return {
      data: parsedData,
      usage: {
        promptTokens: result.promptTokens,
        completionTokens: result.completionTokens,
      },
    };
  }

  /**
   * 获取模型列表
   */
  public async listModels(): Promise<string[]> {
    try {
      const models = await this.openai.models.list();
      return models.data.map((m) => m.id);
    } catch (e) {
      return ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'];
    }
  }

  /**
   * 获取配置
   */
  public getConfig(): LLMConfig {
    return { ...this.config };
  }
}

// 单例模式导出
let _clientInstance: LLMClient | null = null;

export function getLLMClient(config?: LLMConfig): LLMClient {
  if (!_clientInstance) {
    _clientInstance = config ? new LLMClient(config) : LLMClient.fromEnv();
  }
  return _clientInstance;
}

/**
 * 便捷函数：调用 LLM
 */
export async function callLLM(
  prompt: string,
  systemPrompt?: string,
  model?: string
): Promise<LLMCallResult> {
  const client = getLLMClient();
  return client.call(prompt, systemPrompt, model);
}

/**
 * 便捷函数：调用 LLM 并解析 JSON
 */
export async function callLLMJson<T>(
  prompt: string,
  systemPrompt?: string,
  model?: string
): Promise<{ data: T; usage: { promptTokens: number; completionTokens: number } }> {
  const client = getLLMClient();
  return client.callJson<T>(prompt, systemPrompt, model);
}
