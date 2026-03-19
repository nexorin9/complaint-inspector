/**
 * 投诉模型类
 * 实现 Complaint 接口的工厂函数和工具方法
 */

import type { Complaint, Classification, Defect, ImprovementPlan, AnalysisResult } from '../types.js';

/**
 * 创建 Complaint 对象
 */
export function createComplaint(props: {
  id: string;
  date: string;
  department: string;
  staffName?: string;
  content: string;
  rating?: number;
  followUp?: string;
}): Complaint {
  return {
    id: props.id,
    date: props.date,
    department: props.department,
    staffName: props.staffName,
    content: props.content,
    rating: props.rating,
    followUp: props.followUp,
  };
}

/**
 * 创建 Classification 对象
 */
export function createClassification(props: {
  type: Classification['type'];
  confidence: number;
  reasoning: string;
}): Classification {
  return {
    type: props.type,
    confidence: props.confidence,
    reasoning: props.reasoning,
  };
}

/**
 * 创建 Defect 对象
 */
export function createDefect(props: {
  category: Defect['category'];
  location: Defect['location'];
  actor?: string;
  description: string;
  evidence?: string;
}): Defect {
  return {
    category: props.category,
    location: props.location,
    actor: props.actor,
    description: props.description,
    evidence: props.evidence,
  };
}

/**
 * 创建 ImprovementPlan 对象
 */
export function createImprovementPlan(props: {
  action: string;
  responsible: string;
  deadline: string;
  expectedOutcome: string;
}): ImprovementPlan {
  return {
    action: props.action,
    responsible: props.responsible,
    deadline: props.deadline,
    expectedOutcome: props.expectedOutcome,
  };
}

/**
 * 创建 AnalysisResult 对象
 */
export function createAnalysisResult(props: {
  complaint: Complaint;
  classification: Classification;
  defects: Defect[];
  plans: ImprovementPlan[];
  analyzedAt: string;
  model?: string;
}): AnalysisResult {
  return {
    complaint: props.complaint,
    classification: props.classification,
    defects: props.defects,
    plans: props.plans,
    analyzedAt: props.analyzedAt,
    model: props.model,
  };
}

/**
 * 从原始数据解析 Complaint 对象（用于 CSV/Excel 加载）
 * 支持中英文字段名映射
 */
export function fromRawData(data: Record<string, any>): Complaint {
  // 可用字段名列表
  const possibleIdFields = ['id', '投诉ID', 'ID', '投诉 ID'];
  const possibleDateFields = ['date', '投诉日期', 'Date'];
  const possibleDepartmentFields = ['department', '科室', '部门'];
  const possibleStaffNameFields = ['staffName', 'StaffName', '涉事人员', '涉事人'];
  const possibleContentFields = ['content', '内容', '投诉内容'];
  const possibleRatingFields = ['rating', 'Rating', '评分'];
  const possibleFollowUpFields = ['followUp', 'followup', '后续处理', '后续处理记录'];

  // 查找字段值的辅助函数
  const findValue = (keys: string[]) => {
    for (const key of keys) {
      if (key in data && data[key] !== undefined && data[key] !== '') {
        return data[key];
      }
    }
    return undefined;
  };

  // 获取 ID
  const id = findValue(possibleIdFields);
  const date = findValue(possibleDateFields);
  const department = findValue(possibleDepartmentFields);
  const staffName = findValue(possibleStaffNameFields);
  const content = findValue(possibleContentFields);
  const ratingValue = findValue(possibleRatingFields);
  const rating = ratingValue !== undefined ? Number(ratingValue) : undefined;
  const followUp = findValue(possibleFollowUpFields);

  return createComplaint({
    id: id || `auto_${Date.now()}`,
    date: date || new Date().toISOString(),
    department: department || '未知',
    staffName: staffName,
    content: content || '',
    rating: rating,
    followUp: followUp,
  });
}

/**
 * 验证 Complaint 对象的完整性
 */
export function validateComplaint(complaint: Complaint): boolean {
  const requiredFields: (keyof Complaint)[] = ['id', 'date', 'department', 'content'];
  for (const field of requiredFields) {
    if (!complaint[field] || (typeof complaint[field] === 'string' && complaint[field].trim() === '')) {
      return false;
    }
  }
  return true;
}
