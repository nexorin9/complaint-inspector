import * as fs from 'fs';
import { Complaint } from '../types';
import { loadComplaintsFromCsv, isCsvFile } from './csvLoader';
import { loadComplaintsFromExcel, isExcelFile } from './excelLoader';

/**
 * 文件加载错误
 */
export class FileLoadError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = 'FileLoadError';
  }
}

/**
 * 统一的数据加载器
 * 自动根据文件扩展名选择合适的加载器
 */
export interface DataLoader {
  load(filePath: string): Complaint[];
  supports(filePath: string): boolean;
}

/**
 * 从文件路径加载投诉数据
 * 支持 CSV 和 Excel 格式
 * @param filePath 数据文件路径
 * @returns 投诉数据数组
 */
export function loadComplaints(filePath: string): Complaint[] {
  if (!fs.existsSync(filePath)) {
    throw new FileLoadError(`文件不存在: ${filePath}`, 'FILE_NOT_FOUND');
  }

  if (isCsvFile(filePath)) {
    return loadComplaintsFromCsv(filePath);
  }

  if (isExcelFile(filePath)) {
    return loadComplaintsFromExcel(filePath);
  }

  throw new FileLoadError(
    `不支持的文件格式: ${filePath} (仅支持 CSV 和 Excel 文件)`,
    'UNSUPPORTED_FORMAT',
  );
}

/**
 * 批量加载多个文件
 * @param filePaths 文件路径数组
 * @returns 合并后的投诉数据数组
 */
export function loadComplaintsBatch(filePaths: string[]): Complaint[] {
  const allComplaints: Complaint[] = [];

  for (const filePath of filePaths) {
    try {
      const complaints = loadComplaints(filePath);
      allComplaints.push(...complaints);
    } catch (error) {
      if (error instanceof FileLoadError) {
        console.warn(`跳过文件 (${error.code}): ${filePath} - ${error.message}`);
      } else {
        console.warn(`加载文件失败: ${filePath} - ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  return allComplaints;
}

/**
 * 加载目录下的所有兼容文件
 * @param dirPath 目录路径
 * @returns 合并后的投诉数据数组
 */
export function loadComplaintsFromDirectory(dirPath: string): Complaint[] {
  if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) {
    throw new FileLoadError(`目录不存在: ${dirPath}`, 'DIR_NOT_FOUND');
  }

  const files = fs.readdirSync(dirPath);
  const supportedExtensions = ['.csv', '.xls', '.xlsx', '.xlsm', '.xltx', '.xltm'];

  const filePaths = files
    .filter((file) => {
      const ext = file.toLowerCase().split('.').pop();
      return supportedExtensions.includes(ext || '');
    })
    .map((file) => `${dirPath}/${file}`);

  return loadComplaintsBatch(filePaths);
}

/**
 * 检查文件是否可被加载
 */
export function canLoadFile(filePath: string): boolean {
  return isCsvFile(filePath) || isExcelFile(filePath);
}

/**
 * 获取文件格式类型
 */
export function getFileType(filePath: string): 'csv' | 'excel' | null {
  if (isCsvFile(filePath)) return 'csv';
  if (isExcelFile(filePath)) return 'excel';
  return null;
}
