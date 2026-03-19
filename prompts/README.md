# LLM Prompt 模板

这个目录存储 LLM 调用的 prompt 模板。

## 模板列表

| 文件 | 用途 | 状态 |
|------|------|------|
| classify.txt | 投诉分类 | 已完成 |
| extract-defect.txt | 缺陷提取 | 已完成 |
| generate-plan.txt | 方案生成 | 已完成 |

## 模板说明

### 1. 投诉分类 (classify.txt)
对患者投诉文本进行分类，判断其属于哪个服务触点类型。

**输出格式**：
```json
{
  "type": "挂号|候诊|检查|缴费|取药|其他|混合",
  "confidence": 0.0-1.0,
  "reasoning": "简短分类理由"
}
```

**分类标签**：
- `挂号` - 预约挂号、现场挂号、自助挂号相关
- `候诊` - 等待就诊相关（医生问诊、叫号等）
- `检查` - 医学检查相关（预约、过程、报告）
- `缴费` - 收费、支付、退费、医保相关
- `取药` - 药品领取相关
- `其他` - 无法归类的情况
- `混合` - 涉及多个触点类型

### 2. 缺陷提取 (extract-defect.txt)
从患者投诉文本中提取缺陷信息。

**输出格式**：
```json
{
  "defects": [
    {
      "category": "服务态度|排队时间|设施故障|流程繁琐|信息错误|其他",
      "location": "挂号台|候诊区|检查室|缴费窗口|取药窗口|咨询台|其他",
      "actor": "责任人/责任方或 null",
      "description": "具体问题描述（包含触点、人物、问题）",
      "evidence": "投诉原文中相关的具体语句"
    }
  ]
}
```

**缺陷类别**：
- `服务态度` - 服务人员的言行举止不当
- `排队时间` - 排队时间过长或秩序混乱
- `设施故障` - 医院设施设备问题
- `流程繁琐` - 办理流程复杂不便捷
- `信息错误` - 信息传达错误或不准确

### 3. 改进方案生成 (generate-plan.txt)
根据提取的缺陷信息，生成可执行的改进方案。

**输出格式**：
```json
{
  "plans": [
    {
      "action": "具体的改进措施",
      "responsible": "责任人或责任科室",
      "deadline": "完成时限",
      "expectedOutcome": "预期达到的效果"
    }
  ]
}
```

## 使用说明

每个 prompt 文件应包含：
- `version`：版本号
- `author`：作者
- `lastUpdated`：最后更新时间
- `testResult`：测试结果

## LLM 调用示例

```typescript
import { getLLMClient, classifyComplaint } from './src/llm';

const client = getLLMClient();
const classification = await classifyComplaint(client, complaint);
console.log(classification.type); // '挂号' | '候诊' | ...
```

## 版本历史

| 文件 | 版本 | 日期 | 说明 |
|------|------|------|------|
| classify.txt | 1.0 | 2026-03-19 | 初始版本 |
| extract-defect.txt | 1.0 | 2026-03-19 | 初始版本 |
| generate-plan.txt | 1.0 | 2026-03-19 | 初始版本 |
