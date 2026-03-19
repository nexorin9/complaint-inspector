import { readFileSync } from 'fs';
import { resolve } from 'path';
import { LLMClient, callLLMJson } from './client';
import { Complaint, Defect } from '../types';

/**
 * 从文件加载 prompt 模板
 */
function loadPromptTemplate(): string {
  const promptPath = resolve(__dirname, '../../prompts/extract-defect.txt');
  return readFileSync(promptPath, 'utf-8');
}

/**
 * 缺陷类别和位置的定义（用于辅助理解）
 */
export const DEFECT_DEFINITIONS = {
  categories: {
    '服务态度': '服务人员的言行举止不当',
    '排队时间': '排队时间过长或秩序混乱',
    '设施故障': '医院设施设备问题',
    '流程繁琐': '办理流程复杂不便捷',
    '信息错误': '信息传达错误或不准确',
    '其他': '不属于上述类别的问题',
  } as Record<string, string>,
  locations: {
    '挂号台': '预约挂号和现场挂号区域',
    '候诊区': '等待就诊的公共区域',
    '检查室': '各类医学检查科室',
    '缴费窗口': '收费和支付区域',
    '取药窗口': '药品发放区域',
    '咨询台': '服务咨询区域',
    '其他': '其他未明确的位置',
  } as Record<string, string>,
};

/**
 * 获取缺陷类别定义
 */
export function getDefectCategories(): Record<string, string> {
  return DEFECT_DEFINITIONS.categories;
}

/**
 * 获取缺陷触点位置定义
 */
export function getDefectLocations(): Record<string, string> {
  return DEFECT_DEFINITIONS.locations;
}

/**
 * 解析 LLM 响应中的缺陷数组
 */
function parseDefectsResponse(response: unknown): Defect[] {
  // 验证必要字段
  if (typeof response !== 'object' || response === null) {
    throw new Error('LLM 响应格式错误：期望对象类型');
  }

  const typedResponse = response as { defects: unknown };

  if (!typedResponse.defects) {
    throw new Error('LLM 响应格式错误：缺少必要字段 defects');
  }

  if (!Array.isArray(typedResponse.defects)) {
    throw new Error('LLM 响应格式错误：defects 必须是数组');
  }

  const validCategories = [
    '服务态度',
    '排队时间',
    '设施故障',
    '流程繁琐',
    '信息错误',
    '其他',
  ] as const;

  const validLocations = [
    '挂号台',
    '候诊区',
    '检查室',
    '缴费窗口',
    '取药窗口',
    '咨询台',
    '其他',
  ] as const;

  const defects: Defect[] = [];

  for (let i = 0; i < typedResponse.defects.length; i++) {
    const item = typedResponse.defects[i];

    if (typeof item !== 'object' || item === null) {
      throw new Error(`defects[${i}]: 期望对象类型`);
    }

    const typedItem = item as {
      category: unknown;
      location: unknown;
      actor: unknown;
      description: unknown;
      evidence: unknown;
    };

    // 验证必要字段
    if (
      !typedItem.category ||
      !typedItem.location ||
      !typedItem.description ||
      !typedItem.evidence
    ) {
      throw new Error(
        `defects[${i}]: 缺少必要字段 category/location/description/evidence`
      );
    }

    // 验证 category
    if (typeof typedItem.category !== 'string') {
      throw new Error(`defects[${i}]: category 必须是字符串`);
    }
    if (!validCategories.includes(typedItem.category as any)) {
      throw new Error(
        `defects[${i}]: category 必须是 ${validCategories.join('/')} 之一，实际为: ${typedItem.category}`
      );
    }

    // 验证 location
    if (typeof typedItem.location !== 'string') {
      throw new Error(`defects[${i}]: location 必须是字符串`);
    }
    if (!validLocations.includes(typedItem.location as any)) {
      throw new Error(
        `defects[${i}]: location 必须是 ${validLocations.join('/')} 之一，实际为: ${typedItem.location}`
      );
    }

    // 验证 description 和 evidence
    if (typeof typedItem.description !== 'string') {
      throw new Error(`defects[${i}]: description 必须是字符串`);
    }
    if (typeof typedItem.evidence !== 'string') {
      throw new Error(`defects[${i}]: evidence 必须是字符串`);
    }

    // actor 是可选的，但如果有值必须是字符串（不使用 null）
    let actor: string | undefined = undefined;
    if (typedItem.actor !== undefined && typedItem.actor !== null) {
      if (typeof typedItem.actor !== 'string') {
        throw new Error(`defects[${i}]: actor 必须是字符串或空值`);
      }
      actor = typedItem.actor;
    }

    defects.push({
      category: typedItem.category as Defect['category'],
      location: typedItem.location as Defect['location'],
      actor,
      description: typedItem.description,
      evidence: typedItem.evidence,
    });
  }

  return defects;
}

/**
 * 从投诉文本中提取缺陷信息
 * @param _llmClient - LLM 客户端实例（保留参数以保持 API 一致性）
 * @param complaint - 投诉对象
 * @param _model - 使用的模型名称（可选）
 * @returns 缺陷数组
 */
export async function extractDefects(
  _llmClient: LLMClient,
  complaint: Complaint,
  _model?: string
): Promise<Defect[]> {
  const template = loadPromptTemplate();

  // 替换模板中的占位符
  const prompt = template.replace('{{COMPLAINT_CONTENT}}', complaint.content);

  try {
    const result = await callLLMJson<{ defects: unknown }>(
      prompt,
      '你是一个医疗缺陷提取专家，请仔细分析患者投诉文本，提取所有导致患者不满的具体缺陷。每个缺陷必须包含触点、人物和问题描述。只输出 JSON 格式结果。'
    );

    return parseDefectsResponse(result.data);
  } catch (error) {
    console.error(`投诉 ID ${complaint.id} 缺陷提取失败:`, error);
    // 降级处理：返回空数组
    return [];
  }
}

/**
 * 批量提取缺陷
 * @param _llmClient - LLM 客户端实例（保留参数以保持 API 一致性）
 * @param complaints - 投诉数组
 * @param _model - 使用的模型名称（可选）
 * @returns 缺陷数组和错误信息
 */
export async function extractDefectsBatch(
  _llmClient: LLMClient,
  complaints: Complaint[],
  _model?: string
): Promise<{ defects: Defect[][]; errors: { id: string; error: string }[] }> {
  const defects: Defect[][] = [];
  const errors: { id: string; error: string }[] = [];

  for (const complaint of complaints) {
    try {
      const result = await extractDefects(_llmClient, complaint, _model);
      defects.push(result);
    } catch (error) {
      defects.push([]);
      errors.push({
        id: complaint.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { defects, errors };
}
