import { LLMClient } from '../llm/client';
import { Complaint, AnalysisResult, BatchAnalysisResult } from '../types';
import { classifyComplaint } from '../llm/classifier';
import { extractDefects } from '../llm/defectExtractor';
import { generateImprovementPlans } from '../llm/improvementPlanGenerator';
import { analyzerLogger } from '../logger.js';
import pLimit from 'p-limit';

/**
 * 分析单条投诉
 * 依次执行：分类 -> 缺陷提取 -> 改进方案生成
 * @param llmClient - LLM 客户端实例
 * @param complaint - 投诉对象
 * @param model - 使用的模型名称（可选）
 * @returns 完整的分析结果
 */
export async function analyzeComplaint(
  llmClient: LLMClient,
  complaint: Complaint,
  model?: string
): Promise<AnalysisResult> {
  analyzerLogger.info(`分析投诉`, {
    id: complaint.id,
    department: complaint.department,
    staffName: complaint.staffName || '无',
  });

  // 步骤 1: 分类
  analyzerLogger.info(`分类中...`, { id: complaint.id });
  const classification = await classifyComplaint(llmClient, complaint, model);

  // 步骤 2: 缺陷提取
  analyzerLogger.info(`缺陷提取中...`, { id: complaint.id });
  const defects = await extractDefects(llmClient, complaint, model);

  // 步骤 3: 改进方案生成
  analyzerLogger.info(`生成改进方案中...`, { id: complaint.id });
  const plans = await generateImprovementPlans(llmClient, defects, model);

  analyzerLogger.info(`分析完成`, {
    id: complaint.id,
    defects: defects.length,
    plans: plans.length,
  });

  return {
    complaint,
    classification,
    defects,
    plans,
    analyzedAt: new Date().toISOString(),
    model: model,
  };
}

/**
 * 批量分析投诉（并发版本）
 * 使用 p-limit 实现并发控制，支持自定义并行数
 * @param llmClient - LLM 客户端实例
 * @param complaints - 投诉数组
 * @param options - 配置选项（concurrency: 并发数，默认 3）
 * @returns 批量分析结果
 */
export async function analyzeBatch(
  llmClient: LLMClient,
  complaints: Complaint[],
  options?: { concurrency?: number; model?: string }
): Promise<BatchAnalysisResult> {
  const total = complaints.length;
  const concurrency = options?.concurrency ?? 3; // 默认并发数为 3
  const model = options?.model;

  analyzerLogger.info(`开始批量分析`, { total, concurrency });
  analyzerLogger.info(`批处理优化：并发数 ${concurrency}，预计减少处理时间`);

  const results: AnalysisResult[] = [];
  const errors: { id: string; error: string }[] = [];
  let successCount = 0;
  let failedCount = 0;

  // 创建限制并发的函数
  const limit = pLimit(concurrency);

  // 创建任务数组
  const tasks = complaints.map((complaint) =>
    limit(async () => {
      const progress = `(${successCount + failedCount + 1}/${total})`;
      analyzerLogger.info(`进度`, { progress, id: complaint.id });

      try {
        const result = await analyzeComplaint(llmClient, complaint, model);
        successCount++;
        analyzerLogger.info(`完成`, {
          id: complaint.id,
          defects: result.defects.length,
          plans: result.plans.length,
        });
        return { success: true, result } as const;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        errors.push({
          id: complaint.id,
          error: errorMsg,
        });
        failedCount++;
        analyzerLogger.error(`失败`, {
          id: complaint.id,
          error: errorMsg,
        });
        return { success: false, error: errorMsg } as const;
      }
    })
  );

  // 等待所有任务完成
  const taskResults = await Promise.all(tasks);

  // 收集成功的结果
  for (const result of taskResults) {
    if (result.success && 'result' in result) {
      results.push(result.result);
    }
  }

  analyzerLogger.info(`分析完成`, {
    total,
    success: successCount,
    failed: failedCount,
    concurrency,
  });

  return {
    total,
    success: successCount,
    failed: failedCount,
    results,
    errors,
  };
}

/**
 * 从投诉中提取简要摘要（用于快速浏览）
 * @param result - 分析结果
 * @returns 简要摘要对象
 */
export function extractSummary(result: AnalysisResult): {
  id: string;
  department: string;
  classification: string;
  defectCount: number;
  planCount: number;
} {
  return {
    id: result.complaint.id,
    department: result.complaint.department,
    classification: result.classification.type,
    defectCount: result.defects.length,
    planCount: result.plans.length,
  };
}
