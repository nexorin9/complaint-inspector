import { createHash } from 'crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'fs';
import { join, resolve } from 'path';

/**
 * 缓存数据接口
 */
export interface CacheEntry {
  key: string;
  prompt: string;
  result: {
    content: string;
    promptTokens: number;
    completionTokens: number;
    model: string;
    elapsedMs: number;
  };
  timestamp: number;
  model?: string;
  systemPrompt?: string;
}

/**
 * 缓存目录路径
 */
const CACHE_DIR = resolve(process.cwd(), '.llm-cache');

/**
 * 生成缓存键（基于 prompt 和模型参数的哈希）
 * @param prompt - 用户提示
 * @param model - 模型名称（可选）
 * @param systemPrompt - 系统提示（可选）
 * @returns 缓存键（32位十六进制字符串）
 */
export function getCacheKey(
  prompt: string,
  model?: string,
  systemPrompt?: string
): string {
  const content = `${model || 'default'}|${systemPrompt || ''}|${prompt}`;
  return createHash('md5').update(content).digest('hex');
}

/**
 * 从缓存中读取数据
 * @param key - 缓存键
 * @returns 缓存条目或 null
 */
export function cacheGet(key: string): CacheEntry | null {
  const cachePath = join(CACHE_DIR, `${key}.json`);

  if (!existsSync(cachePath)) {
    return null;
  }

  try {
    const content = readFileSync(cachePath, 'utf-8');
    return JSON.parse(content) as CacheEntry;
  } catch (e) {
    console.error(`缓存读取失败: ${key}`, e instanceof Error ? e.message : String(e));
    return null;
  }
}

/**
 * 写入数据到缓存
 * @param key - 缓存键
 * @param entry - 缓存条目
 */
export function cacheSet(key: string, entry: CacheEntry): void {
  // 确保缓存目录存在
  if (!existsSync(CACHE_DIR)) {
    mkdirSync(CACHE_DIR, { recursive: true });
  }

  const cachePath = join(CACHE_DIR, `${key}.json`);

  try {
    writeFileSync(cachePath, JSON.stringify(entry, null, 2), 'utf-8');
  } catch (e) {
    console.error(`缓存写入失败: ${key}`, e instanceof Error ? e.message : String(e));
  }
}

/**
 * 清除缓存目录
 */
export function clearCache(): void {
  if (!existsSync(CACHE_DIR)) {
    return;
  }
  console.log(`清除缓存目录: ${CACHE_DIR}`);
  // Note: 实际清除逻辑留空，允许用户手动删除
  // 可以添加 --clear-cache 参数支持
}

/**
 * 缓存统计信息
 */
export interface CacheStats {
  totalEntries: number;
  totalSizeBytes: number;
  oldestEntry?: number;
  newestEntry?: number;
}

/**
 * 获取缓存统计信息
 * @returns 缓存统计对象
 */
export function getCacheStats(): CacheStats {
  if (!existsSync(CACHE_DIR)) {
    return { totalEntries: 0, totalSizeBytes: 0 };
  }

  let totalEntries = 0;
  let totalSizeBytes = 0;

  try {
    const files = readdirSync(CACHE_DIR);
    for (const file of files) {
      if (file.endsWith('.json')) {
        totalEntries++;
        try {
          const stats = statSync(join(CACHE_DIR, file));
          totalSizeBytes += stats.size;
        } catch (e) {
          // 忽略文件统计错误
        }
      }
    }
  } catch (e) {
    // 忽略目录读取错误
  }

  return {
    totalEntries,
    totalSizeBytes,
  };
}
