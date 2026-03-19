import { readFileSync } from 'fs';
import { resolve } from 'path';
import { LLMClient, callLLMJson } from './client';
import { Defect, ImprovementPlan } from '../types';

/**
 * 从文件加载 prompt 模板
 */
function loadPromptTemplate(): string {
  const promptPath = resolve(__dirname, '../../prompts/generate-plan.txt');
  return readFileSync(promptPath, 'utf-8');
}

/**
 * 解析 LLM 响应中的改进方案数组
 */
function parsePlansResponse(response: unknown): ImprovementPlan[] {
  // 验证必要字段
  if (typeof response !== 'object' || response === null) {
    throw new Error('LLM 响应格式错误：期望对象类型');
  }

  const typedResponse = response as { plans: unknown };

  if (!typedResponse.plans) {
    throw new Error('LLM 响应格式错误：缺少必要字段 plans');
  }

  if (!Array.isArray(typedResponse.plans)) {
    throw new Error('LLM 响应格式错误：plans 必须是数组');
  }

  const plans: ImprovementPlan[] = [];

  for (let i = 0; i < typedResponse.plans.length; i++) {
    const item = typedResponse.plans[i];

    if (typeof item !== 'object' || item === null) {
      throw new Error(`plans[${i}]: 期望对象类型`);
    }

    const typedItem = item as {
      action: unknown;
      responsible: unknown;
      deadline: unknown;
      expectedOutcome: unknown;
    };

    // 验证必要字段
    if (
      !typedItem.action ||
      !typedItem.responsible ||
      !typedItem.deadline ||
      !typedItem.expectedOutcome
    ) {
      throw new Error(
        `plans[${i}]: 缺少必要字段 action/responsible/deadline/expectedOutcome`
      );
    }

    // 验证字段类型
    if (typeof typedItem.action !== 'string') {
      throw new Error(`plans[${i}]: action 必须是字符串`);
    }
    if (typeof typedItem.responsible !== 'string') {
      throw new Error(`plans[${i}]: responsible 必须是字符串`);
    }
    if (typeof typedItem.deadline !== 'string') {
      throw new Error(`plans[${i}]: deadline 必须是字符串`);
    }
    if (typeof typedItem.expectedOutcome !== 'string') {
      throw new Error(`plans[${i}]: expectedOutcome 必须是字符串`);
    }

    plans.push({
      action: typedItem.action,
      responsible: typedItem.responsible,
      deadline: typedItem.deadline,
      expectedOutcome: typedItem.expectedOutcome,
    });
  }

  return plans;
}

/**
 * 从缺陷信息生成改进方案
 * @param _llmClient - LLM 客户端实例（保留参数以保持 API 一致性）
 * @param defects - 缺陷数组
 * @param _model - 使用的模型名称（可选）
 * @returns 改进方案数组
 */
export async function generateImprovementPlans(
  _llmClient: LLMClient,
  defects: Defect[],
  _model?: string
): Promise<ImprovementPlan[]> {
  if (defects.length === 0) {
    return [];
  }

  const template = loadPromptTemplate();

  // 准备缺陷 JSON
  const defectsForPrompt = defects.map((d) => ({
    category: d.category,
    location: d.location,
    actor: d.actor ?? null,
    description: d.description,
    evidence: d.evidence ?? undefined,
  }));

  // 替换模板中的占位符
  const prompt = template.replace('{{DEFECTS_JSON}}', JSON.stringify(defectsForPrompt, null, 2));

  try {
    const result = await callLLMJson<{ plans: unknown }>(
      prompt,
      '你是一个医院服务质量改进专家，请根据提取的缺陷信息，为每个缺陷生成具体的、可执行的改进方案。每个方案必须明确责任人和完成时限。只输出 JSON 格式结果。'
    );

    return parsePlansResponse(result.data);
  } catch (error) {
    console.error(`缺陷改进方案生成失败:`, error);
    // 降级处理：返回空数组
    return [];
  }
}

/**
 * 批量生成改进方案
 * @param _llmClient - LLM 客户端实例（保留参数以保持 API 一致性）
 * @param defect batches - 缺陷数组的数组（每个子数组对应一个投诉的缺陷）
 * @param _model - 使用的模型名称（可选）
 * @returns 改进方案数组和错误信息
 */
export async function generateImprovementPlansBatch(
  _llmClient: LLMClient,
  defectBatches: Defect[][],
  _model?: string
): Promise<{ plans: ImprovementPlan[][]; errors: { index: number; error: string }[] }> {
  const plans: ImprovementPlan[][] = [];
  const errors: { index: number; error: string }[] = [];

  for (let i = 0; i < defectBatches.length; i++) {
    try {
      const result = await generateImprovementPlans(_llmClient, defectBatches[i], _model);
      plans.push(result);
    } catch (error) {
      plans.push([]);
      errors.push({
        index: i,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { plans, errors };
}
