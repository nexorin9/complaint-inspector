import { readFileSync } from 'fs';
import { resolve } from 'path';
import { LLMClient, callLLMJson } from './client';
import { Complaint, Classification } from '../types';

/**
 * 从文件加载 prompt 模板
 */
function loadPromptTemplate(): string {
  const promptPath = resolve(__dirname, '../../prompts/classify.txt');
  return readFileSync(promptPath, 'utf-8');
}

/**
 * 抽取模板中的分类定义部分（用于辅助理解）
 */
const CLASSIFICATION_DEFINITIONS: Record<string, string> = {
  挂号: '与预约挂号、现场挂号、自助挂号相关的服务触点',
  候诊: '与等待就诊相关的服务触点',
  检查: '与医学检查相关的服务触点',
  缴费: '与费用支付相关的服务触点',
  取药: '与药品领取相关的服务触点',
  其他: '不属于上述分类的情况',
  混合: '同时涉及多个服务触点',
};

/**
 * 获取分类定义
 */
export function getClassificationDefinitions(): Record<string, string> {
  return CLASSIFICATION_DEFINITIONS;
}

/**
 * 从 JSON 响应中解析分类结果
 */
function parseClassification_response(response: unknown): Classification {
  // 验证必要字段
  if (typeof response !== 'object' || response === null) {
    throw new Error('LLM 响应格式错误：期望对象类型');
  }

  const typedResponse = response as { type: unknown; confidence: unknown; reasoning: unknown };

  if (!typedResponse.type || !typedResponse.confidence || !typedResponse.reasoning) {
    throw new Error('LLM 响应格式错误：缺少必要字段 type/confidence/reasoning');
  }

  if (typeof typedResponse.type !== 'string' ||
      typeof typedResponse.confidence !== 'number' ||
      typeof typedResponse.reasoning !== 'string') {
    throw new Error('LLM 响应格式错误：字段类型不匹配');
  }

  const validTypes = ['挂号', '候诊', '检查', '缴费', '取药', '其他', '混合'];
  if (!validTypes.includes(typedResponse.type)) {
    throw new Error(`LLM 响应格式错误：type 必须是 ${validTypes.join('/')} 之一，实际为: ${typedResponse.type}`);
  }

  const confidence = typedResponse.confidence;
  if (confidence < 0 || confidence > 1) {
    throw new Error(`LLM 响应格式错误：confidence 必须是 0-1 的数字，实际为: ${confidence}`);
  }

  return {
    type: typedResponse.type as Classification['type'],
    confidence: confidence,
    reasoning: typedResponse.reasoning,
  };
}

/**
 * 分析投诉内容，判断其所属的服务触点类型
 * @param _llmClient - LLM 客户端实例（保留参数以保持 API 一致性）
 * @param complaint - 投诉对象
 * @param _model - 使用的模型名称（可选）
 * @returns 分类结果
 */
export async function classifyComplaint(
  _llmClient: LLMClient,
  complaint: Complaint,
  _model?: string
): Promise<Classification> {
  const template = loadPromptTemplate();

  // 替换模板中的占位符
  const prompt = template.replace('{{COMPLAINT_CONTENT}}', complaint.content);

  try {
    const result = await callLLMJson<{ type: string; confidence: number; reasoning: string }>(
      prompt,
      '你是一个医院服务触点分类专家，请仔细分析患者投诉内容，准确判断其属于哪个服务触点类型。只输出 JSON 格式结果。'
    );

    return parseClassification_response(result.data);
  } catch (error) {
    console.error(`投诉 ID ${complaint.id} 分类失败:`, error);
    // 降级处理：如果 LLM 调用失败，返回默认分类
    return {
      type: '其他',
      confidence: 0.5,
      reasoning: `LLM 调用失败: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * 批量分类投诉
 * @param _llmClient - LLM 客户端实例（保留参数以保持 API 一致性）
 * @param complaints - 投诉数组
 * @param _model - 使用的模型名称（可选）
 * @returns 分类结果数组
 */
export async function classifyBatch(
  _llmClient: LLMClient,
  complaints: Complaint[],
  _model?: string
): Promise<{ results: Classification[]; errors: { id: string; error: string }[] }> {
  const results: Classification[] = [];
  const errors: { id: string; error: string }[] = [];

  for (const complaint of complaints) {
    try {
      const classification = await classifyComplaint(_llmClient, complaint, _model);
      results.push(classification);
    } catch (error) {
      errors.push({
        id: complaint.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { results, errors };
}
