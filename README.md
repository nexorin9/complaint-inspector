# Patient Complaint Inspector (患者投诉洞察提取器)

用 LLM 从患者投诉文本自动提取服务触点缺陷，生成可执行的改进方案。

## 📋 项目简介

本项目聚焦医院投诉管理痛点：人工分析耗时、分类主观、反馈滞后。

### 核心功能

- **智能分类**：自动将投诉分为挂号/候诊/检查/缴费/取药等类别
- **缺陷提取**：从文本中提取触点、人物、具体问题（服务态度、排队时间、设施故障等）
- **方案生成**：基于缺陷生成可执行的改进方案（含责任人、截止日期、预期效果）
- **批量处理**：支持 CSV/Excel 批量导入分析
- **报告生成**：自动生成 Markdown 格式分析报告

### 技术栈

- **核心逻辑**：Node.js + TypeScript
- **LLM 集成**：OpenAI API
- **CLI 工具**：Commander
- **数据处理**：XLSX

## 🚀 快速开始

### 安装

```bash
cd complaint-inspector
npm install
```

### 配置

复制 `.env.example` 创建 `.env` 文件，并填入您的 OpenAI API Key：

```env
OPENAI_API_KEY=sk-your-api-key-here
```

### 使用

#### 命令行工具

```bash
# 分析单个投诉
npx ts-node src/cli/index.ts --input data/sample_complaints.csv --output results.json

# 生成 Markdown 报告
npx ts-node src/cli/index.ts --input data/sample_complaints.csv --output report.md --format markdown

# 使用指定模型
npx ts-node src/cli/index.ts --input data/sample_complaints.csv --model gpt-4o-mini

# 禁用缓存
npx ts-node src/cli/index.ts --input data/sample_complaints.csv --no-cache
```

#### Web API 服务

启动 Web 服务：

```bash
npm run build
npm run start:api
```

访问 `http://localhost:3000/health` 检查服务状态。

**API 端点**：

- `GET /health` - 健康检查
- `POST /analyze` - 文件上传分析（multipart/form-data）
- `POST /analyze/json` - JSON 数据分析
- `GET /stats` - 统计信息

#### API 调用（可选）

```typescript
import { getLLMClient, analyzeComplaint } from './src/llm';

const client = getLLMClient();
const result = await analyzeComplaint(complaint);
console.log(result);
```

## 📊 数据格式

### 输入 CSV 格式

```csv
id,date,department,staffName,content,rating,followUp
1,2024-01-15,门诊挂号,张三,排队太久没人引导,3,建议增加引导员
2,2024-01-16,检验科,李四,报告出得太慢,2,希望加快速度
```

| 字段 | 说明 |
|------|------|
| id | 投诉编号（必填） |
| date | 投诉日期 YYYY-MM-DD（必填） |
| department | 科室（必填） |
| staffName | 涉及人员 |
| content | 投诉内容（必填） |
| rating | 满意度评分（1-5） |
| followUp | 改进建议 |

### 输入 Excel 格式

支持 `.xlsx` 和 `.xls` 格式，工作表命名为 "投诉数据" 或第一张工作表。

### 输出 JSON 格式

分析结果包含分类、缺陷、改进方案等完整信息：

```json
{
  "complaintId": "1",
  "classification": {
    "type": "挂号",
    "confidence": 0.95,
    "reasoning": "投诉明确提到挂号相关问题"
  },
  "defects": [
    {
      "category": "排队时间",
      "location": "挂号台",
      "actor": null,
      "description": "排队时间过长且无人引导",
      "evidence": "排队太久没人引导"
    }
  ],
  "plans": [
    {
      "action": "在挂号高峰期增设临时引导窗口",
      "responsible": "挂号室主任",
      "deadline": "1周内",
      "expectedOutcome": "挂号高峰期排队时间缩短至15分钟内"
    }
  ],
  "analyzedAt": "2024-01-15T12:00:00Z",
  "model": "gpt-4o-mini"
}
```

### 输出 Markdown 格式

```markdown
# 投诉分析报告

## 执行摘要
- 总投诉数：10
- 已分析：10
- 耗时：2.3s

## 整体统计
| 分类 | 数量 | 占比 |
|------|------|------|
| 挂号 | 3 | 30% |
| 候诊 | 2 | 20% |

## Top 3 问题
1. 排队时间过长（4 次）
2. 服务态度问题（3 次）
3. 设施故障（2 次）

## 详细分析结果
...
```

## 📁 项目结构

```
complaint-inspector/
├── src/
│   ├── cli/           # CLI 工具
│   ├── loader/        # 数据加载器
│   ├── models/        # 数据模型
│   ├── analyzer/      # 分析器
│   ├── llm/           # LLM 客户端
│   ├── report/        # 报告生成器
│   ├── cache/         # 缓存模块
│   ├── api/           # Web API（可选）
│   └── logger.ts      # 日志模块
├── prompts/           # LLM prompt 模板
├── data/              # 示例数据
├── tests/             # 单元测试
├── README.md          # 本文件
├── README_EN.md       # 英文版说明
└── package.json
```

## ⚙️ 配置说明

### 环境变量

| 变量 | 说明 | 默认值 |
|------|------|--------|
| OPENAI_API_KEY | OpenAI API 密钥 | - |
| OPENAI_MODEL | 使用的模型 | gpt-4o-mini |
| RATE_LIMIT | 每分钟请求数 | 10 |

## 📝 示例

详见 `data/` 目录中的示例数据。

### 完整分析示例

```bash
# 1. 准备数据
cp data/sample_complaints.csv data/my_complaints.csv

# 2. 配置 API 密钥
cp .env.example .env
# 编辑 .env 填入您的 OPENAI_API_KEY

# 3. 运行分析
npm run analyze -- --input data/my_complaints.csv --output results.json

# 4. 生成 Markdown 报告
npm run analyze -- --input data/my_complaints.csv --output report.md --format markdown

# 5. 查看分析结果
cat results.json
```

### 使用 Web API

```bash
# 启动 API 服务
npm run build
npm run start:api

# 使用 curl 测试
curl http://localhost:3000/health

# 上传文件分析
curl -X POST http://localhost:3000/analyze \
  -F "file=@data/sample_complaints.csv"

# JSON 数据分析
curl -X POST http://localhost:3000/analyze/json \
  -H "Content-Type: application/json" \
  -d @data/test_set.json
```

## 🔧 开发

```bash
# 代码检查
npm run lint

# 构建
npm run build

# 测试
npm test
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request。

## 📄 许可证

MIT License

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
