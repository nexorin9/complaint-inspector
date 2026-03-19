/**
 * 投诉数据模型类型定义
 */

// 投诉主体接口
export interface Complaint {
  id: string; // 投诉ID
  date: string; // 投诉日期 (ISO 8601 格式)
  department: string; // 科室
  staffName?: string; // 涉事人员姓名
  content: string; // 投诉内容
  rating?: number; // 评分 (1-5)
  followUp?: string; // 后续处理记录
}

// 投诉分类结果
export interface Classification {
  type: '挂号' | '候诊' | '检查' | '缴费' | '取药' | '其他' | '混合'; // 分类类型
  confidence: number; // 置信度 (0-1)
  reasoning: string; // 分类理由
}

// 缺陷信息
export interface Defect {
  category: DefectCategory; // 缺陷类别
  location: DefectLocation; // 触点位置
  actor?: string; // 责任人/责任方
  description: string; // 问题描述
  evidence?: string; // 证据来源（投诉原文节选）
}

// 缺陷类别枚举
export type DefectCategory = '服务态度' | '排队时间' | '设施故障' | '流程繁琐' | '信息错误' | '其他';

// 缺陷触点位置
export type DefectLocation = '挂号台' | '候诊区' | '检查室' | '缴费窗口' | '取药窗口' | '咨询台' | '其他';

// 改进方案
export interface ImprovementPlan {
  action: string; // 改进行动（具体可执行）
  responsible: string; // 责任人/责任部门
  deadline: string; // 截止日期 (YYYY-MM-DD)
  expectedOutcome: string; // 预期效果
}

// 分析结果包装器
export interface AnalysisResult {
  complaint: Complaint;
  classification: Classification;
  defects: Defect[];
  plans: ImprovementPlan[];
  analyzedAt: string; // 分析时间
  model?: string; // 使用的模型名称
}

// 批量分析结果
export interface BatchAnalysisResult {
  total: number;
  success: number;
  failed: number;
  results: AnalysisResult[];
  errors: { id: string; error: string }[];
}

// LLM 调用响应
export interface LLMResponse<T> {
  data: T;
  promptTokens: number;
  completionTokens: number;
  model: string;
  elapsedMs: number;
}
