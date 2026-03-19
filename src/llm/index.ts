/**
 * LLM 模块
 * 提供 LLM 调用和分析功能
 */

export { LLMClient, getLLMClient, callLLM, callLLMJson, loadApiKey } from './client';
export type { LLMConfig, LLMCallResult } from './client';

export { classifyComplaint, classifyBatch, getClassificationDefinitions } from './classifier';
export type { Classification } from '../types';

export { extractDefects, extractDefectsBatch, getDefectCategories, getDefectLocations, DEFECT_DEFINITIONS } from './defectExtractor';
export type { Defect } from '../types';

export { generateImprovementPlans, generateImprovementPlansBatch } from './improvementPlanGenerator';
export type { ImprovementPlan } from '../types';

export { analyzeComplaint, analyzeBatch, extractSummary } from '../analyzer';
export type { AnalysisResult, BatchAnalysisResult } from '../types';
