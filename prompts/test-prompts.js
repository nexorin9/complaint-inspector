/**
 * Prompt 模板测试脚本
 * 用于验证 prompt 模板的基本格式和结构
 */

const fs = require('fs');
const path = require('path');

const PROMPTS_DIR = __dirname;

const PROMPT_FILES = [
  {
    name: 'classify.txt',
    requiredFields: ['version', 'author', 'lastUpdated', 'testResult'],
    requiredSections: ['任务说明', '分类标签定义', '示例', '待分类', '输出要求']
  },
  {
    name: 'extract-defect.txt',
    requiredFields: ['version', 'author', 'lastUpdated', 'testResult'],
    requiredSections: ['任务说明', '缺陷三要素定义', '缺陷类别说明', '示例', '待分析投诉', '提取规则']
  },
  {
    name: 'generate-plan.txt',
    requiredFields: ['version', 'author', 'lastUpdated', 'testResult'],
    requiredSections: ['任务说明', '改进方案要素定义', '示例', '待分析缺陷', '生成规则']
  }
];

function readPromptFile(fileName) {
  const filePath = path.join(PROMPTS_DIR, fileName);
  return fs.readFileSync(filePath, 'utf8');
}

function checkFields(content, requiredFields) {
  const results = [];
  requiredFields.forEach(field => {
    const regex = new RegExp(`\\*\\*${field}\\*\\*\\s*:\\s*(.+)`);
    const match = content.match(regex);
    results.push({
      field,
      found: !!match,
      value: match ? match[1].trim() : null
    });
  });
  return results;
}

function checkSections(content, requiredSections) {
  const results = [];
  requiredSections.forEach(section => {
    const regex = new RegExp(`##\\s+${section}`);
    results.push({
      section,
      found: !!content.match(regex)
    });
  });
  return results;
}

function testPromptFile(promptInfo) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Testing: ${promptInfo.name}`);
  console.log('='.repeat(60));

  const content = readPromptFile(promptInfo.name);

  // Check fields
  console.log('\n--- Metadata Fields ---');
  const fieldResults = checkFields(content, promptInfo.requiredFields);
  let allFieldsOK = true;
  fieldResults.forEach(r => {
    const status = r.found ? '✓' : '✗';
    console.log(`  ${status} ${r.field}: ${r.value || '(missing)'}`);
    if (!r.found) allFieldsOK = false;
  });

  // Check sections
  console.log('\n--- Content Sections ---');
  const sectionResults = checkSections(content, promptInfo.requiredSections);
  let allSectionsOK = true;
  sectionResults.forEach(r => {
    const status = r.found ? '✓' : '✗';
    console.log(`  ${status} ${r.section}`);
    if (!r.found) allSectionsOK = false;
  });

  // Summary
  const allOK = allFieldsOK && allSectionsOK;
  console.log('\n' + '-'.repeat(40));
  console.log(`Result: ${allOK ? 'PASS' : 'FAIL'}`);
  console.log('='.repeat(60));

  return allOK;
}

function main() {
  console.log('Prompt Template Test Suite');
  console.log(`Test directory: ${PROMPTS_DIR}\n`);

  let allPassed = true;
  PROMPT_FILES.forEach(file => {
    const passed = testPromptFile(file);
    if (!passed) allPassed = false;
  });

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Overall: ${allPassed ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED'}`);
  console.log('='.repeat(60));

  process.exit(allPassed ? 0 : 1);
}

main();
