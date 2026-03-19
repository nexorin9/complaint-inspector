/**
 * 结构化日志配置
 * 使用 winston 记录 LLM 调用和分析过程的详细信息
 */

import winston from 'winston';
import path from 'path';
import fs from 'fs';

// 确保日志目录存在
const logDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// 日志格式
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: () => new Date().toISOString() }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

// 文件传输 - 分离不同级别的日志
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: () => new Date().toISOString() }),
  winston.format.json()
);

// 创建传输器
const transports: winston.transport[] = [
  // 控制台输出（简洁格式）
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    ),
    level: 'info',
  }),
  // Info 级别日志文件
  new winston.transports.File({
    filename: path.join(logDir, 'info.log'),
    level: 'info',
    maxsize: 10485760, // 10MB
    maxFiles: 5,
    format: fileFormat,
  }),
  // Error 级别日志文件（单独）
  new winston.transports.File({
    filename: path.join(logDir, 'error.log'),
    level: 'error',
    maxsize: 10485760, // 10MB
    maxFiles: 5,
    format: fileFormat,
  }),
  // LLM 调用日志文件（单独）
  new winston.transports.File({
    filename: path.join(logDir, 'llm-call.log'),
    level: 'llm',
    maxsize: 52428800, // 50MB
    maxFiles: 10,
    format: fileFormat,
  }),
  // 性能日志文件（单独）
  new winston.transports.File({
    filename: path.join(logDir, 'performance.log'),
    level: 'performance',
    maxsize: 52428800, // 50MB
    maxFiles: 10,
    format: fileFormat,
  }),
];

// 创建 logger 实例
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  transports,
});

// 添加 llm 和 performance 自定义级别
(winston as any).addColors({
  llm: 'yellow',
  performance: 'cyan',
});

// 兼容性修复 - 确保自定义级别可用
if (!logger.transports.some((t) => (t as any).level === 'llm')) {
  logger.transports.push(
    new winston.transports.File({
      filename: path.join(logDir, 'llm-call.log'),
      level: 'llm' as any,
      maxsize: 52428800,
      maxFiles: 10,
      format: fileFormat,
    })
  );
}

// 日志记录器接口
export interface LogOptions {
  caller?: string; // 调用来源标识
  [key: string]: unknown;
}

// 创建带上下文的日志记录器
export class ContextLogger {
  private caller: string;

  constructor(caller: string) {
    this.caller = caller;
  }

  // 设置调用者
  public setCaller(caller: string): void {
    this.caller = caller;
  }

  // info 级别日志
  public info(message: string, options: LogOptions = {}): void {
    logger.info(message, {
      caller: this.caller,
      ...options,
    });
  }

  // warn 级别日志
  public warn(message: string, options: LogOptions = {}): void {
    logger.warn(message, {
      caller: this.caller,
      ...options,
    });
  }

  // error 级别日志
  public error(message: string, options: LogOptions = {}): void {
    logger.error(message, {
      caller: this.caller,
      ...options,
    });
  }

  // llm 调用日志
  public llm(
    message: string,
    options: {
      prompt?: string;
      response?: string;
      promptTokens?: number;
      completionTokens?: number;
      model?: string;
      elapsedMs?: number;
      [key: string]: unknown;
    } = {}
  ): void {
    logger.log('llm', message, {
      caller: this.caller,
      ...options,
    });
  }

  // performance 日志
  public performance(
    message: string,
    options?: {
      operation: string;
      durationMs: number;
      itemCount?: number;
      [key: string]: unknown;
    }
  ): void {
    logger.log('performance', message, {
      caller: this.caller,
      ...options,
    });
  }
}

// 默认日志记录器
export const defaultLogger = new ContextLogger('global');

// LLM 专用日志记录器
export const llmLogger = new ContextLogger('llm');

// 分析器日志记录器
export const analyzerLogger = new ContextLogger('analyzer');

// CLI 日志记录器
export const cliLogger = new ContextLogger('cli');

// 导出 logger 实例供直接使用
export { logger };

// 获取日志目录路径
export function getLogDir(): string {
  return logDir;
}

// 获取日志文件列表
export function getLogFiles(): string[] {
  if (!fs.existsSync(logDir)) {
    return [];
  }
  return fs.readdirSync(logDir).filter((f) => f.endsWith('.log'));
}
