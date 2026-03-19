# Patient Complaint Inspector (Patient Complaint Insight Extractor)

Use LLM to automatically extract service touchpoint defects from patient complaint text and generate actionable improvement plans.

## 📋 Project Overview

This project addresses hospital complaint management pain points: manual analysis is time-consuming, classification is subjective, and feedback is delayed.

### Core Features

- **Intelligent Classification**: Automatically categorizes complaints into挂号/候诊/检查/缴费/取药等类别 (Registration/Waiting/Examination/Payment/Medication pickup, etc.)
- **Defect Extraction**: Extracts touchpoints, actors, and specific issues (service attitude, queue time, facility failures, etc.) from text
- **Plan Generation**: Generates actionable improvement plans based on defects (including responsible person, deadline, expected outcome)
- **Batch Processing**: Supports CSV/Excel batch import and analysis
- **Report Generation**: Auto-generates analysis reports in Markdown format

### Tech Stack

- **Core Logic**: Node.js + TypeScript
- **LLM Integration**: OpenAI API
- **CLI Tool**: Commander
- **Data Processing**: XLSX

## 🚀 Quick Start

### Installation

```bash
cd complaint-inspector
npm install
```

### Configuration

Copy `.env.example` to create a `.env` file and fill in your OpenAI API Key:

```env
OPENAI_API_KEY=sk-your-api-key-here
```

### Usage

#### CLI Tool

```bash
# Analyze a single complaint
npx ts-node src/cli/index.ts --input data/sample_complaints.csv --output results.json

# Generate Markdown report
npx ts-node src/cli/index.ts --input data/sample_complaints.csv --output report.md --format markdown

# Use a specific model
npx ts-node src/cli/index.ts --input data/sample_complaints.csv --model gpt-4o-mini

# Disable cache
npx ts-node src/cli/index.ts --input data/sample_complaints.csv --no-cache
```

#### Web API Service

Start the Web service:

```bash
npm run build
npm run start:api
```

Visit `http://localhost:3000/health` to check service status.

**API Endpoints**:

- `GET /health` - Health check
- `POST /analyze` - File upload analysis (multipart/form-data)
- `POST /analyze/json` - JSON data analysis
- `GET /stats` - Statistics

#### API Call (Optional)

```typescript
import { getLLMClient, analyzeComplaint } from './src/llm';

const client = getLLMClient();
const result = await analyzeComplaint(complaint);
console.log(result);
```

## 📊 Data Format

### Input CSV Format

```csv
id,date,department,staffName,content,rating,followUp
1,2024-01-15,Outpatient Registration,Zhang San,Long queue without guidance,3,Recommend adding guides
2,2024-01-16,Laboratory Department,Li Si,Report takes too long,2,Hope to speed up
```

| Field | Description |
|-------|-------------|
| id | Complaint ID (required) |
| date | Complaint date YYYY-MM-DD (required) |
| department | Department (required) |
| staffName | Involved staff |
| content | Complaint content (required) |
| rating | Satisfaction rating (1-5) |
| followUp | Improvement suggestion |

### Input Excel Format

Supports `.xlsx` and `.xls` formats, with worksheet named "投诉数据" or the first worksheet.

### Output JSON Format

Analysis results contain complete information including classification, defects, and improvement plans:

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

### Output Markdown Format

```markdown
# Complaint Analysis Report

## Executive Summary
- Total complaints: 10
- Analyzed: 10
- Time taken: 2.3s

## Overall Statistics
| Category | Count | Percentage |
|----------|-------|------------|
| Registration | 3 | 30% |
| Waiting | 2 | 20% |

## Top 3 Issues
1. Long queue time (4 occurrences)
2. Service attitude issues (3 occurrences)
3. Facility failures (2 occurrences)

## Detailed Analysis Results
...
```

## 📁 Project Structure

```
complaint-inspector/
├── src/
│   ├── cli/           # CLI tool
│   ├── loader/        # Data loader
│   ├── models/        # Data models
│   ├── analyzer/      # Analyzer
│   ├── llm/           # LLM client
│   ├── report/        # Report generator
│   ├── cache/         # Cache module
│   ├── api/           # Web API (optional)
│   └── logger.ts      # Logger module
├── prompts/           # LLM prompt templates
├── data/              # Sample data
├── tests/             # Unit tests
├── README.md          # This file
├── README_EN.md       # English version
└── package.json
```

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| OPENAI_API_KEY | OpenAI API key | - |
| OPENAI_MODEL | Model to use | gpt-4o-mini |
| RATE_LIMIT | Requests per minute | 10 |

## 📝 Examples

See sample data in the `data/` directory.

### Full Analysis Example

```bash
# 1. Prepare data
cp data/sample_complaints.csv data/my_complaints.csv

# 2. Configure API key
cp .env.example .env
# Edit .env and enter your OPENAI_API_KEY

# 3. Run analysis
npm run analyze -- --input data/my_complaints.csv --output results.json

# 4. Generate Markdown report
npm run analyze -- --input data/my_complaints.csv --output report.md --format markdown

# 5. View analysis results
cat results.json
```

### Using Web API

```bash
# Start API service
npm run build
npm run start:api

# Test with curl
curl http://localhost:3000/health

# Upload file for analysis
curl -X POST http://localhost:3000/analyze \
  -F "file=@data/sample_complaints.csv"

# JSON data analysis
curl -X POST http://localhost:3000/analyze/json \
  -H "Content-Type: application/json" \
  -d @data/test_set.json
```

## 🔧 Development

```bash
# Lint code
npm run lint

# Build
npm run build

# Test
npm test
```

## 🤝 Contributing

Issues and Pull Requests are welcome.

## 📄 License

MIT License

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
