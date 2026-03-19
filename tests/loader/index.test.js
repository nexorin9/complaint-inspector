const { describe, it, expect } = require('@jest/globals');
const fs = require('fs');
const path = require('path');

const {
  loadComplaints,
  loadComplaintsBatch,
  loadComplaintsFromDirectory,
  canLoadFile,
  getFileType,
  FileLoadError,
} = require('../../dist/loader/index');

// 从 tests/loader/ 到项目根目录：../../
const testDir = path.join(__dirname, '..', '..', 'data');

describe('loader (unified)', () => {
  describe('loadComplaints', () => {
    it('should load from CSV file', () => {
      const csvPath = path.join(testDir, 'sample_complaints.csv');
      const complaints = loadComplaints(csvPath);

      expect(Array.isArray(complaints)).toBe(true);
      expect(complaints.length).toBeGreaterThan(0);
      expect(complaints[0]).toHaveProperty('id');
      expect(complaints[0]).toHaveProperty('content');
    });

    it('should throw error for non-existent file', () => {
      expect(() => {
        loadComplaints('/nonexistent/file.csv');
      }).toThrow(FileLoadError);
      expect(() => {
        loadComplaints('/nonexistent/file.csv');
      }).toThrow('文件不存在');
    });

    it('should throw error for unsupported format', () => {
      const tempTxtPath = path.join(testDir, 'test_unsupported.txt');
      fs.writeFileSync(tempTxtPath, 'id,date,department,content\n1,2024-01-15,门诊,测试');

      expect(() => {
        loadComplaints(tempTxtPath);
      }).toThrow(FileLoadError);
      expect(() => {
        loadComplaints(tempTxtPath);
      }).toThrow('不支持的文件格式');

      fs.unlinkSync(tempTxtPath);
    });
  });

  describe('loadComplaintsBatch', () => {
    it('should load from multiple CSV files', () => {
      const csvPath = path.join(testDir, 'sample_complaints.csv');
      const complaints = loadComplaintsBatch([csvPath, csvPath]);

      expect(complaints.length).toBeGreaterThan(0);
    });

    it('should skip invalid files and continue', () => {
      const csvPath = path.join(testDir, 'sample_complaints.csv');
      const complaints = loadComplaintsBatch([
        csvPath,
        '/nonexistent/file.csv',
        csvPath,
      ]);

      expect(complaints.length).toBeGreaterThan(0);
    });

    it('should handle empty array', () => {
      const complaints = loadComplaintsBatch([]);
      expect(complaints).toEqual([]);
    });
  });

  describe('loadComplaintsFromDirectory', () => {
    it('should load all supported files from directory', () => {
      const complaints = loadComplaintsFromDirectory(testDir);

      expect(Array.isArray(complaints)).toBe(true);
    });

    it('should throw error for non-existent directory', () => {
      expect(() => {
        loadComplaintsFromDirectory('/nonexistent/dir');
      }).toThrow(FileLoadError);
    });

    it('should throw error for file path', () => {
      const csvPath = path.join(testDir, 'sample_complaints.csv');
      expect(() => {
        loadComplaintsFromDirectory(csvPath);
      }).toThrow(FileLoadError);
    });
  });

  describe('canLoadFile', () => {
    it('should return true for supported formats', () => {
      expect(canLoadFile('data.csv')).toBe(true);
      expect(canLoadFile('data.xlsx')).toBe(true);
      expect(canLoadFile('data.xls')).toBe(true);
    });

    it('should return false for unsupported formats', () => {
      expect(canLoadFile('data.txt')).toBe(false);
      expect(canLoadFile('data.json')).toBe(false);
    });
  });

  describe('getFileType', () => {
    it('should return correct file type', () => {
      expect(getFileType('data.csv')).toBe('csv');
      expect(getFileType('data.xlsx')).toBe('excel');
      expect(getFileType('data.xls')).toBe('excel');
    });

    it('should return null for unsupported formats', () => {
      expect(getFileType('data.txt')).toBeNull();
      expect(getFileType('data.json')).toBeNull();
    });
  });
});
