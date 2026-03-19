const { describe, it, expect } = require('@jest/globals');
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

const {
  loadComplaintsFromCsv,
  validateComplaintData,
  normalizeComplaint,
  isCsvFile,
  previewCsv,
} = require('../../dist/loader/csvLoader');

// 从 tests/loader/ 到项目根目录：../../
const testDir = path.join(__dirname, '..', '..', 'data');
console.log('__dirname:', __dirname);
console.log('testDir:', testDir);
console.log('Sample CSV path:', path.join(testDir, 'sample_complaints.csv'));
console.log('File exists:', fs.existsSync(path.join(testDir, 'sample_complaints.csv')));

describe('csvLoader', () => {
  describe('validateComplaintData', () => {
    it('should validate correct complaint data', () => {
      const data = {
        id: '1',
        date: '2024-01-15',
        department: '门诊挂号',
        content: '排队太久',
      };

      const result = validateComplaintData(data);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should reject data missing required fields', () => {
      const data = {
        id: '1',
      };

      const result = validateComplaintData(data);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject invalid date format', () => {
      const data = {
        id: '1',
        date: '15-01-2024',
        department: '门诊挂号',
        content: '排队太久',
      };

      const result = validateComplaintData(data);
      expect(result.valid).toBe(false);
    });

    it('should reject invalid rating value', () => {
      const data = {
        id: '1',
        date: '2024-01-15',
        department: '门诊挂号',
        content: '排队太久',
        rating: 10,
      };

      const result = validateComplaintData(data);
      expect(result.valid).toBe(false);
    });

    it('should accept valid rating values (1-5)', () => {
      for (let rating = 1; rating <= 5; rating++) {
        const data = {
          id: '1',
          date: '2024-01-15',
          department: '门诊挂号',
          content: '排队太久',
          rating,
        };
        const result = validateComplaintData(data);
        expect(result.valid).toBe(true);
      }
    });
  });

  describe('normalizeComplaint', () => {
    it('should normalize standard CSV columns', () => {
      const data = {
        id: '123',
        date: '2024-01-15',
        department: '检验科',
        staffname: '张三',
        content: '报告出得太慢',
        rating: 3,
        followup: '已处理',
      };

      const result = normalizeComplaint(data);
      expect(result.id).toBe('123');
      expect(result.staffName).toBe('张三');
      expect(result.followUp).toBe('已处理');
    });

    it('should handle Chinese field names', () => {
      const data = {
        id: '456',
        日期: '2024-01-16',
        科室: '药房',
        人员: '李四',
        投诉内容: '取药窗口太少',
      };

      const result = normalizeComplaint(data);
      expect(result.id).toBe('456');
      expect(result.date).toBe('2024-01-16');
      expect(result.department).toBe('药房');
    });

    it('should generate id if missing', () => {
      const data = {
        date: '2024-01-15',
        department: '门诊挂号',
        content: '排队太久',
      };

      const result = normalizeComplaint(data);
      expect(result.id).not.toBeUndefined();
    });
  });

  describe('loadComplaintsFromCsv', () => {
    const sampleCsvPath = path.join(testDir, 'sample_complaints.csv');

    it('should load complaints from sample CSV', () => {
      const complaints = loadComplaintsFromCsv(sampleCsvPath);
      expect(Array.isArray(complaints)).toBe(true);
      expect(complaints.length).toBeGreaterThan(0);
    });

    it('should validate loaded complaints', () => {
      const complaints = loadComplaintsFromCsv(sampleCsvPath);
      for (const complaint of complaints) {
        const validation = validateComplaintData(complaint);
        expect(validation.valid).toBe(true);
      }
    });

    it('should throw error for non-existent file', () => {
      expect(() => {
        loadComplaintsFromCsv('/nonexistent/file.csv');
      }).toThrow('文件不存在');
    });
  });

  describe('isCsvFile', () => {
    it('should identify CSV files', () => {
      expect(isCsvFile('data.csv')).toBe(true);
      expect(isCsvFile('/path/to/data.csv')).toBe(true);
    });

    it('should reject non-CSV files', () => {
      expect(isCsvFile('data.xlsx')).toBe(false);
      expect(isCsvFile('data.txt')).toBe(false);
      expect(isCsvFile('')).toBe(false);
    });
  });

  describe('previewCsv', () => {
    const sampleCsvPath = path.join(testDir, 'sample_complaints.csv');

    it('should preview CSV file', () => {
      const preview = previewCsv(sampleCsvPath, 3);
      expect(Array.isArray(preview)).toBe(true);
      expect(preview.length).toBeLessThanOrEqual(3);
    });
  });
});

describe('CSV file integration', () => {
  const sampleCsvPath = path.join(testDir, 'sample_complaints.csv');

  it('should parse sample CSV file correctly', () => {
    const content = fs.readFileSync(sampleCsvPath, 'utf-8');
    const records = parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    expect(records.length).toBeGreaterThan(0);
    expect(records[0]).toHaveProperty('id');
    expect(records[0]).toHaveProperty('content');
  });

  it('should load and validate all records from sample CSV', () => {
    const complaints = loadComplaintsFromCsv(sampleCsvPath);

    for (const complaint of complaints) {
      expect(complaint.id).toBeDefined();
      expect(complaint.date).toBeDefined();
      expect(complaint.department).toBeDefined();
      expect(complaint.content).toBeDefined();
    }
  });
});
