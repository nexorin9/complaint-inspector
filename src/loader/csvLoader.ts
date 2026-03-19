import { parse } from 'csv-parse/sync';
import * as fs from 'fs';
import { Complaint } from '../types';

/**
 * CSV 加载器配置
 */
export interface CsvLoaderOptions {
  encoding?: BufferEncoding;
  columns?: string[];
  skipEmptyLines?: boolean;
  trim?: boolean;
}

/**
 * 默认 CSV 加载配置
 */
const DEFAULT_OPTIONS: CsvLoaderOptions = {
  encoding: 'utf-8',
  skipEmptyLines: true,
  trim: true,
};

/**
 * 验证投诉数据是否包含必填字段
 * 注意：此函数在 normalizeComplaint 之后调用
 */
export function validateComplaintData(data: Record<string, any>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const requiredFields = ['id', 'date', 'department', 'content'];

  for (const field of requiredFields) {
    // 使用 hasOwnProperty 检查字段是否存在（key 已在 normalizeComplaint 中标准化）
    if (!Object.prototype.hasOwnProperty.call(data, field)) {
      errors.push(`缺少必填字段: ${field}`);
    }
  }

  // 验证 id 不为空
  if (data.id && String(data.id).trim() === '') {
    errors.push('id 不能为空');
  }

  // 验证 date 格式 (YYYY-MM-DD)
  if (data.date) {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(String(data.date))) {
      errors.push(`date 格式不正确: ${data.date} (应为 YYYY-MM-DD)`);
    }
  }

  // 验证 rating 范围 (1-5)
  if (data.rating !== undefined && data.rating !== null && String(data.rating).trim() !== '') {
    const rating = Number(data.rating);
    if (isNaN(rating) || rating < 1 || rating > 5) {
      errors.push(`rating 应为 1-5 的数字: ${data.rating}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * 将原始 CSV 数据转换为 Complaint 类型
 */
export function normalizeComplaint(data: Record<string, any>): Partial<Complaint> {
  const normalized: Partial<Complaint> = {};

  // 映射字段（支持中英文）
  const fieldMap: Record<string, keyof Complaint> = {
    id: 'id',
    date: 'date',
    日期: 'date',
    department: 'department',
    科室: 'department',
    staffname: 'staffName',
    staff_name: 'staffName',
    ' staff name': 'staffName',
    '人员': 'staffName',
    content: 'content',
    投诉内容: 'content',
    rating: 'rating',
    评分: 'rating',
    followup: 'followUp',
    follow_up: 'followUp',
    ' follow up': 'followUp',
    '后续处理': 'followUp',
  };

  for (const [key, value] of Object.entries(data)) {
    const normalizedKey = fieldMap[key.toLowerCase().trim()];
    if (normalizedKey) {
      normalized[normalizedKey] = value;
    }
  }

  // 确保 id 和 content 存在
  if (!normalized.id) {
    normalized.id = String(Date.now());
  }
  if (!normalized.content) {
    normalized.content = '';
  }

  return normalized;
}

/**
 * 从 CSV 文件加载投诉数据
 * @param filePath CSV 文件路径
 * @param options 配置选项
 * @returns 投诉数据数组
 */
export function loadComplaintsFromCsv(filePath: string, options?: CsvLoaderOptions): Complaint[] {
  const mergedOptions = { ...DEFAULT_OPTIONS, ...options };

  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const content: string = fs.readFileSync(filePath, mergedOptions.encoding) as string;

  // 手动解析 CSV 以确保跨环境一致性
  const lines = content.split(/\r?\n/).filter((line: string) => line.trim() !== '');
  if (lines.length === 0) {
    return [];
  }

  // 使用第一行作为列名
  const headerLine = lines[0];
  const headerRecords = parse(headerLine, { columns: false, skip_empty_lines: false, trim: true });
  const columnNames = Array.isArray(headerRecords[0]) ? (headerRecords[0] as string[]) : [String(headerRecords[0])];

  // 解析数据行
  const dataLines = lines.slice(1);
  const parseResult = parse(dataLines.join('\n'), {
    columns: columnNames,
    skip_empty_lines: mergedOptions.skipEmptyLines,
    trim: mergedOptions.trim,
  });
  const records = parseResult as Record<string, any>[];

  const complaints: Complaint[] = [];
  const validationErrors: { index: number; errors: string[] }[] = [];

  for (let i = 0; i < records.length; i++) {
    const record = records[i] as Record<string, any>;
    const normalized = normalizeComplaint(record);

    // 验证数据
    const validation = validateComplaintData(normalized);
    if (!validation.valid) {
      validationErrors.push({
        index: i,
        errors: validation.errors,
      });
      continue;
    }

    complaints.push(normalized as Complaint);
  }

  // 如果有验证错误，抛出包含详细信息的错误
  if (validationErrors.length > 0) {
    const errorMessages = validationErrors.map(
      (e) => `第 ${e.index + 2} 行: ${e.errors.join(', ')}`,
    );
    console.warn('CSV 数据验证警告:', errorMessages);
  }

  return complaints;
}

/**
 * 检查文件是否为有效的 CSV 文件
 */
export function isCsvFile(filePath: string): boolean {
  const ext = filePath.toLowerCase().split('.').pop();
  return ext === 'csv';
}

/**
 * 获取 CSV 文件的预览（前 N 行）
 */
export function previewCsv(filePath: string, limit: number = 5): string[][] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n').slice(0, limit);
  return lines.map((line) => {
    try {
      const records = parse(line, { columns: false, skip_empty_lines: false, trim: true });
      return Array.isArray(records[0]) ? records[0] : [String(records[0])];
    } catch {
      return [line];
    }
  });
}
