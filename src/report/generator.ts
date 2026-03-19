/**
 * Markdown 报告生成器
 * 将分析结果转换为可读的 Markdown 报告
 */

import { Complaint, AnalysisResult } from '../types';

export function generateMarkdownReport(
  complaints: Complaint[],
  results: AnalysisResult[],
  elapsedMs: number
): string {
  // 统计数据
  const total = results.length;
  const defectsCount = results.reduce((sum, r) => sum + r.defects.length, 0);
  const plansCount = results.reduce((sum, r) => sum + r.plans.length, 0);

  // 分类统计
  const classificationStats = countByClassification(results);
  const categoryStats = countByCategory(results);
  const departmentStats = countByDepartment(results);
  const topIssues = getTopIssues(results, 10);

  // 生成报告
  const report = `# 患者投诉分析报告

> 生成时间: ${new Date().toISOString()}
> 报告版本: v1.0.0

---

## 执行摘要

| 指标 | 数值 |
|------|------|
| 投诉总数 | ${total} |
| 发现缺陷总数 | ${defectsCount} |
| 生成改进建议总数 | ${plansCount} |
| 处理耗时 | ${(elapsedMs / 1000).toFixed(2)} 秒 |

---

## 一、整体统计

### 1.1 分类分布

按服务触点类型统计投诉分布：

| 分类 | 数量 | 占比 |
|------|------|------|
${Object.entries(classificationStats)
    .map(
      ([type, count]) =>
        `| ${type} | ${count} | ${((count / total) * 100).toFixed(1)}% |`
    )
    .join('\n')}

### 1.2 缺陷类型分布

按缺陷类别统计：

| 缺陷类别 | 数量 |
|----------|------|
${Object.entries(categoryStats)
    .map(([category, count]) => `| ${category} | ${count} |`)
    .join('\n')}

### 1.3 科室分布

按科室统计投诉：

| 科室 | 投诉数 | 平均缺陷数 |
|------|--------|------------|
${Object.entries(departmentStats)
    .map(([dept, data]) => `| ${dept} | ${data.count} | ${data.avgDefects.toFixed(2)} |`)
    .join('\n')}

---

## 二、Top N 问题

### 2.1 最常见缺陷

排名前 ${topIssues.length} 的常见问题：

${topIssues
  .map(
    (issue, index) => `
### ${index + 1}. ${issue.category} (${issue.count} 次)
- **位置**: ${issue.location}
- **说明**: ${issue.description}
`
  )
  .join('\n')}

---

## 三、详细分析结果

### 3.1 投诉详情

共分析 ${results.length} 条投诉：

${results
  .map(
    (result, index) => `
## ${index + 1}. 投诉 ID: ${result.complaint.id}

### 基本信息

| 字段 | 内容 |
|------|------|
| 日期 | ${result.complaint.date} |
| 科室 | ${result.complaint.department} |
| 涉事人员 | ${result.complaint.staffName || '未提及'} |
| 服务触点分类 | **${result.classification.type}** (置信度: ${(result.classification.confidence * 100).toFixed(1)}%) |
| 分类理由 | ${result.classification.reasoning} |

### 缺陷分析

共发现 **${result.defects.length}** 个缺陷：

${result.defects
  .map(
    (defect, dIndex) => `
#### ${dIndex + 1}. ${defect.category}
- **触点位置**: ${defect.location}
- **责任方**: ${defect.actor || '未指定'}
- **问题描述**: ${defect.description}
- **证据**: ${defect.evidence || '无'}
`
  )
  .join('\n')}

### 改进方案

${result.plans
  .map(
    (plan, pIndex) => `
#### ${pIndex + 1}. ${plan.action}
| 要素 | 内容 |
|------|------|
| 责任人 | ${plan.responsible} |
| 截止日期 | ${plan.deadline} |
| 预期效果 | ${plan.expectedOutcome} |
`
  )
  .join('\n')}

---
`
  )
  .join('\n')}

---

## 四、总结建议

### 4.1 关键发现

1. **主要服务触点问题**: ${Object.entries(classificationStats)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || '未知'}
2. **最常见缺陷类型**: ${Object.entries(categoryStats)
    .sort((a, b) => b[1] - a[1])[0]?.[0] || '未知'}
3. **投诉高发科室**: ${Object.entries(departmentStats)
    .sort((a, b) => b[1].count - a[1].count)[0]?.[0] || '未知'}

### 4.2 优先改进建议

${topIssues.slice(0, 5).map((issue, i) => `${i + 1}. **${issue.category}** - 在 ${issue.count} 条投诉中出现`).join('\n')}

---

## 附录

### 数据来源
- 原始数据: ${complaints.length} 条投诉记录

### 分析方法
- 投诉分类: LLM 自然语言理解
- 缺陷提取: 基于医院服务触点模型
- 改进方案生成: 基于最佳实践库

---

*报告由 Complaint Inspector 自动生成*
`;
  return report;
}

/**
 * 统计分类分布
 */
function countByClassification(results: AnalysisResult[]): Record<string, number> {
  const stats: Record<string, number> = {};
  for (const result of results) {
    const type = result.classification.type;
    stats[type] = (stats[type] || 0) + 1;
  }
  return stats;
}

/**
 * 统计缺陷类别分布
 */
function countByCategory(results: AnalysisResult[]): Record<string, number> {
  const stats: Record<string, number> = {};
  for (const result of results) {
    for (const defect of result.defects) {
      const category = defect.category;
      stats[category] = (stats[category] || 0) + 1;
    }
  }
  return stats;
}

/**
 * 统计科室分布
 */
function countByDepartment(results: AnalysisResult[]): Record<string, { count: number; avgDefects: number }> {
  const stats: Record<string, { count: number; totalDefects: number }> = {};
  for (const result of results) {
    const dept = result.complaint.department;
    if (!stats[dept]) {
      stats[dept] = { count: 0, totalDefects: 0 };
    }
    stats[dept].count++;
    stats[dept].totalDefects += result.defects.length;
  }
  // 转换为包含平均值的格式
  return Object.fromEntries(
    Object.entries(stats).map(([dept, data]) => [
      dept,
      {
        count: data.count,
        avgDefects: data.count > 0 ? data.totalDefects / data.count : 0,
      },
    ])
  );
}

/**
 * 获取最常见的问题
 */
function getTopIssues(results: AnalysisResult[], n: number = 10): {
  category: string;
  location: string;
  description: string;
  count: number;
}[] {
  const issueMap = new Map<
    string,
    {
      category: string;
      location: string;
      description: string;
      count: number;
    }
  >();

  for (const result of results) {
    for (const defect of result.defects) {
      const key = `${defect.category}|${defect.location}|${defect.description}`;
      if (issueMap.has(key)) {
        const issue = issueMap.get(key)!;
        issue.count++;
      } else {
        issueMap.set(key, {
          category: defect.category,
          location: defect.location,
          description: defect.description,
          count: 1,
        });
      }
    }
  }

  const issues = Array.from(issueMap.values()).sort((a, b) => b.count - a.count);
  return issues.slice(0, n);
}

/**
 * 生成薄弱环节分析子报告
 * @param results - 分析结果
 * @returns Markdown 格式的薄弱环节分析
 */
export function generate薄弱环节分析(results: AnalysisResult[]): string {
  // 找出问题最多的科室
  const deptIssues = new Map<string, number>();
  for (const result of results) {
    deptIssues.set(result.complaint.department, (deptIssues.get(result.complaint.department) || 0) + result.defects.length);
  }
  const topDept = Array.from(deptIssues.entries()).sort((a, b) => b[1] - a[1])[0];

  // 找出最常见的缺陷类型
  const categoryCounts = countByCategory(results);
  const topCategory = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0];

  return `## 薄弱环节分析

### 问题高发科室

**${topDept?.[0] || '未知'}** 科室是当前问题最集中的科室，共发现 **${topDept?.[1] || 0}** 个缺陷。

**改进建议**:
1. 对该科室进行专项服务质量检查
2. 安排管理人员跟班体验服务流程
3. 组织专项培训和改进研讨会

### 关键问题类型

**${topCategory?.[0] || '未知'}** 是最常见的缺陷类型，涉及 **${topCategory?.[1] || 0}** 条投诉。

**改进建议**:
1. 优化相关流程 Standard Operating Procedure
2. 加强关键环节的质控检查
3. 引入自动化提醒或预警机制

### 改进优先级

| 优先级 | 科室 | 缺陷数 | 类型 |
|--------|------|--------|------|
${results
  .map((r) => ({
    dept: r.complaint.department,
    defectCount: r.defects.length,
    category: r.defects.length > 0 ? r.defects[0].category : '无',
  }))
  .sort((a, b) => b.defectCount - a.defectCount)
  .slice(0, 5)
  .map(
    (item, i) =>
      `| ${i + 1} | ${item.dept} | ${item.defectCount} | ${item.category} |`
  )
  .join('\n')}`;
}

/**
 * 生成管理驾驶舱数据
 * @param results - 分析结果
 * @returns 管理驾驶舱 JSON 数据
 */
export function generateManagementDashboard(results: AnalysisResult[]): {
  totalComplaints: number;
  totalDefects: number;
  classificationDistribution: Record<string, number>;
  categoryDistribution: Record<string, number>;
  topDepartments: { dept: string; count: number; defects: number }[];
} {
  const classificationDist: Record<string, number> = {};
  const categoryDist: Record<string, number> = {};
  const deptData = new Map<
    string,
    { count: number; defects: number }
  >();

  for (const result of results) {
    // 分类统计
    classificationDist[result.classification.type] =
      (classificationDist[result.classification.type] || 0) + 1;

    // 缺陷统计
    for (const defect of result.defects) {
      categoryDist[defect.category] = (categoryDist[defect.category] || 0) + 1;
    }

    // 科室统计
    const dept = result.complaint.department;
    if (!deptData.has(dept)) {
      deptData.set(dept, { count: 0, defects: 0 });
    }
    const data = deptData.get(dept)!;
    data.count++;
    data.defects += result.defects.length;
  }

  return {
    totalComplaints: results.length,
    totalDefects: results.reduce((sum, r) => sum + r.defects.length, 0),
    classificationDistribution: classificationDist,
    categoryDistribution: categoryDist,
    topDepartments: Array.from(deptData.entries())
      .map(([dept, data]) => ({ dept, ...data }))
      .sort((a, b) => b.defects - a.defects),
  };
}
