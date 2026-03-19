const { describe, it, expect } = require('@jest/globals');
const fs = require('fs');
const path = require('path');

const {
  loadComplaintsFromExcel,
  getExcelSheets,
  isExcelFile,
  exportToExcel,
  previewExcel,
} = require('../../dist/loader/excelLoader');

// 从 tests/loader/ 到项目根目录：../../
const testDir = path.join(__dirname, '..', '..', 'data');

describe('excelLoader', () => {
  describe('isExcelFile', () => {
    it('should identify Excel files', () => {
      expect(isExcelFile('data.xlsx')).toBe(true);
      expect(isExcelFile('data.xls')).toBe(true);
      expect(isExcelFile('data.xlsm')).toBe(true);
      expect(isExcelFile('/path/to/data.xlsx')).toBe(true);
    });

    it('should reject non-Excel files', () => {
      expect(isExcelFile('data.csv')).toBe(false);
      expect(isExcelFile('data.txt')).toBe(false);
      expect(isExcelFile('')).toBe(false);
    });
  });

  describe('loadComplaintsFromExcel', () => {
    it('should load complaints from sample Excel file', () => {
      const testExcelPath = path.join(testDir, 'test_export.xlsx');
      const testComplaints = [
        {
          id: '1',
          date: '2024-01-15',
          department: '门诊挂号',
          staffName: '张三',
          content: '排队太久',
          rating: 3,
          followUp: '建议增加引导员',
        },
        {
          id: '2',
          date: '2024-01-16',
          department: '药房',
          staffName: '李四',
          content: '取药窗口太少',
          rating: 4,
          followUp: '已记录',
        },
      ];

      exportToExcel(testComplaints, testExcelPath);
      expect(fs.existsSync(testExcelPath)).toBe(true);

      const loaded = loadComplaintsFromExcel(testExcelPath);
      expect(loaded.length).toBe(testComplaints.length);
    });

    it('should validate loaded complaints', () => {
      const testExcelPath = path.join(testDir, 'test_validation.xlsx');
      const testComplaints = [
        {
          id: '1',
          date: '2024-01-15',
          department: '检验科',
          content: '报告出得太慢',
        },
      ];

      exportToExcel(testComplaints, testExcelPath);
      const loaded = loadComplaintsFromExcel(testExcelPath);

      for (const complaint of loaded) {
        expect(complaint.id).toBeDefined();
        expect(complaint.date).toBeDefined();
        expect(complaint.department).toBeDefined();
        expect(complaint.content).toBeDefined();
      }
    });

    it('should throw error for non-existent file', () => {
      expect(() => {
        loadComplaintsFromExcel('/nonexistent/file.xlsx');
      }).toThrow('文件不存在');
    });
  });

  describe('getExcelSheets', () => {
    it('should return sheet names', () => {
      const testExcelPath = path.join(testDir, 'test_sheets.xlsx');
      const testComplaints = [
        {
          id: '1',
          date: '2024-01-15',
          department: '门诊挂号',
          content: '测试数据',
        },
      ];

      exportToExcel(testComplaints, testExcelPath);
      const sheets = getExcelSheets(testExcelPath);

      expect(Array.isArray(sheets)).toBe(true);
      expect(sheets.length).toBeGreaterThan(0);
    });

    it('should throw error for non-existent file', () => {
      expect(() => {
        getExcelSheets('/nonexistent/file.xlsx');
      }).toThrow('文件不存在');
    });
  });

  describe('exportToExcel', () => {
    it('should export complaints to Excel file', () => {
      const outputPath = path.join(testDir, 'test_export_complaints.xlsx');
      const complaints = [
        {
          id: '1',
          date: '2024-01-15',
          department: '门诊挂号',
          staffName: '张三',
          content: '排队太久',
          rating: 3,
          followUp: '建议增加引导员',
        },
      ];

      exportToExcel(complaints, outputPath);
      expect(fs.existsSync(outputPath)).toBe(true);
      fs.unlinkSync(outputPath);
    });

    it('should export multiple complaints', () => {
      const outputPath = path.join(testDir, 'test_export_batch.xlsx');
      const complaints = [
        {
          id: '1',
          date: '2024-01-15',
          department: '门诊挂号',
          content: '排队太久',
        },
        {
          id: '2',
          date: '2024-01-16',
          department: '药房',
          content: '取药窗口太少',
        },
        {
          id: '3',
          date: '2024-01-17',
          department: '检验科',
          content: '报告太慢',
        },
      ];

      exportToExcel(complaints, outputPath);
      expect(fs.existsSync(outputPath)).toBe(true);

      const loaded = loadComplaintsFromExcel(outputPath);
      expect(loaded.length).toBe(complaints.length);
      fs.unlinkSync(outputPath);
    });
  });

  describe('previewExcel', () => {
    it('should preview Excel file', () => {
      const testExcelPath = path.join(testDir, 'test_preview.xlsx');
      const complaints = [
        {
          id: '1',
          date: '2024-01-15',
          department: '门诊挂号',
          content: '测试数据',
        },
      ];

      exportToExcel(complaints, testExcelPath);
      const preview = previewExcel(testExcelPath, 3);

      expect(Array.isArray(preview)).toBe(true);
      expect(preview.length).toBeGreaterThan(0);
      fs.unlinkSync(testExcelPath);
    });

    it('should throw error for non-existent file', () => {
      expect(() => {
        previewExcel('/nonexistent/file.xlsx');
      }).toThrow('文件不存在');
    });
  });
});
