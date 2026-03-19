import * as xlsx from 'xlsx';
import * as fs from 'fs';
import { Complaint } from '../types';
import { validateComplaintData, normalizeComplaint } from './csvLoader';

// 类型断言，因为 xlsx 库的类型定义不完全准确
type Worksheet = xlsx.WorkSheet;

/**
 * Excel 加载器配置
 */
export interface ExcelLoaderOptions {
  sheet?: string | number; // 指定工作表名称或索引
  skipEmptyLines?: boolean;
  trim?: boolean;
}

/**
 * 默认 Excel 加载配置
 */
const DEFAULT_OPTIONS: ExcelLoaderOptions = {
  sheet: 0,
  skipEmptyLines: true,
  trim: true,
};

/**
 * 从 Excel 文件加载投诉数据
 * @param filePath Excel 文件路径 (.xlsx, .xls)
 * @param options 配置选项
 * @returns 投诉数据数组
 */
export function loadComplaintsFromExcel(filePath: string, options?: ExcelLoaderOptions): Complaint[] {
  const mergedOptions = { ...DEFAULT_OPTIONS, ...options };

  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  // 读取工作簿
  const workbook = xlsx.readFile(filePath);

  // 获取工作表
  let worksheet: Worksheet;
  if (typeof mergedOptions.sheet === 'number') {
    worksheet = workbook.Sheets[workbook.SheetNames[mergedOptions.sheet]];
  } else {
    worksheet = workbook.Sheets[mergedOptions.sheet || workbook.SheetNames[0]];
  }

  if (!worksheet) {
    throw new Error(`工作表不存在: ${mergedOptions.sheet}`);
  }

  // 转换为 JSON
  const records = xlsx.utils.sheet_to_json(worksheet, {
    defval: null,
    raw: false,
  });

  if (!Array.isArray(records) || records.length === 0) {
    return [];
  }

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

  // 如果有验证错误，输出警告
  if (validationErrors.length > 0) {
    const errorMessages = validationErrors.map(
      (e) => `第 ${e.index + 2} 行: ${e.errors.join(', ')}`,
    );
    console.warn('Excel 数据验证警告:', errorMessages);
  }

  return complaints;
}

/**
 * 获取 Excel 文件的工作表列表
 */
export function getExcelSheets(filePath: string): string[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const workbook = xlsx.readFile(filePath);
  return workbook.SheetNames;
}

/**
 * 获取 Excel 文件的预览（前 N 行）
 */
export function previewExcel(filePath: string, limit: number = 5, sheet?: string | number): string[][] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`文件不存在: ${filePath}`);
  }

  const workbook = xlsx.readFile(filePath);
  const worksheetName = typeof sheet === 'number'
    ? workbook.SheetNames[sheet]
    : (sheet || workbook.SheetNames[0]);
  const worksheet = workbook.Sheets[worksheetName];

  if (!worksheet) {
    return [];
  }

  const json = xlsx.utils.sheet_to_json(worksheet, { defval: null, raw: false }) as Array<Record<string, any>>;
  const rows = Array.isArray(json) ? json.slice(0, limit) : [];

  return rows.map((row) => {
    const values = Object.values(row as Record<string, any>);
    return values.map((v) => (v === null || v === undefined) ? '' : String(v));
  });
}

/**
 * 检查文件是否为有效的 Excel 文件
 */
export function isExcelFile(filePath: string): boolean {
  const ext = filePath.toLowerCase().split('.').pop();
  return ext === 'xlsx' || ext === 'xls' || ext === 'xlsm' || ext === 'xltx' || ext === '.xltm';
}

/**
 * 将 Complaint 数组导出为 Excel 文件
 */
export function exportToExcel(complaints: Complaint[], outputPath: string): void {
  const data = complaints.map((c) => ({
    ID: c.id,
    日期: c.date,
    科室: c.department,
    人员: c.staffName || '',
    投诉内容: c.content,
    评分: c.rating || '',
    后续处理: c.followUp || '',
  }));

  const worksheet = xlsx.utils.json_to_sheet(data);
  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(workbook, worksheet, '投诉数据');
  xlsx.writeFile(workbook, outputPath);
}
