#!/usr/bin/env node
// @ts-check
/**
 * 离线守门：校验 `docs/workflow/CRAFT-RUBRIC.md` 的结构、L2 二元硬门、8 维原子检查表（B1/B2/B3）、
 * Checklist-to-Score 映射、Round 2/3 Pairwise Delta 协议以及与 `scripts/cmd/review.mjs`
 * 表格列头的严格一致。
 *
 * 跑法：
 *   node tools/test-craft-rubric.mjs
 */
import assert from 'node:assert/strict';
import { DOC_GUARDS_ENABLED, runDocGuard } from './lib/doc-guards.mjs';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (!DOC_GUARDS_ENABLED) {
  runDocGuard('test-craft-rubric（整项）', () => {});
  process.exit(0);
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const RUBRIC_PATH = path.join(ROOT, 'docs', 'workflow', 'CRAFT-RUBRIC.md');
const REVIEW_PATH = path.join(ROOT, 'scripts', 'cmd', 'review.mjs');

const rubric = readFileSync(RUBRIC_PATH, 'utf8');
const reviewSrc = readFileSync(REVIEW_PATH, 'utf8');

let passed = 0;
let failed = 0;

/** @param {string} name @param {() => void} fn */
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ ${name}\n    ${err instanceof Error ? err.message : String(err)}`);
  }
}

/** @param {string} heading @param {string} nextHeading */
function sliceSection(heading, nextHeading) {
  const start = rubric.indexOf(heading);
  assert.ok(start >= 0, `缺少章节：${heading}`);
  if (!nextHeading) return rubric.slice(start);
  const end = rubric.indexOf(nextHeading, start + heading.length);
  assert.ok(end > start, `缺少下一章节：${nextHeading}`);
  return rubric.slice(start, end);
}

console.log('Checking docs/workflow/CRAFT-RUBRIC.md ...');

test('保留 ## 零 / ## 一 / ## 二 / ## 三 / ## 四 章节结构', () => {
  for (const h of ['## 零、', '## 一、', '## 二、', '## 三、', '## 四、']) {
    assert.ok(rubric.includes(h), `缺少章节标题前缀：${h}`);
  }
});

test('## 零 包含全部 6 条 L2 二元硬门', () => {
  const sec0 = sliceSection('## 零、', '## 一、');
  const gates = [
    '安全区与无裁切',
    '对比度与防白压白',
    '信息不复述',
    '事实与图形一致',
    '音画与语义同步',
    '光敏安全红线',
  ];
  for (const [idx, gate] of gates.entries()) {
    assert.ok(
      new RegExp(`${idx + 1}\\.\\s*\\*\\*${gate}\\*\\*`).test(sec0),
      `L2 第 ${idx + 1} 条缺失：${gate}`
    );
  }
});

test('## 一 定义了 B1/B2/B3 到 1-5 分的确定性 Checklist-to-Score 映射', () => {
  const sec1 = sliceSection('## 一、', '## 二、');
  assert.ok(/`B1\s*=\s*No`\s*→\s*≤\s*2\s*分/.test(sec1), '缺少 B1 = No → ≤ 2 分 映射');
  assert.ok(/仅\s*`B1\s*=\s*Yes`.*→\s*3\s*分/.test(sec1), '缺少仅 B1 = Yes → 3 分 映射');
  assert.ok(/`B1\s*=\s*Yes`.*`B2`.*`B3`.*→\s*4\s*分/.test(sec1), '缺少 B1 + B2/B3 → 4 分 映射');
  assert.ok(/`B1`、`B2`、`B3`\s*全\s*`Yes`.*→\s*5\s*分/.test(sec1), '缺少 B1 & B2 & B3 全 Yes → 5 分 映射');
});

test('## 一 为 8 个维度（1.隐喻 到 8.高光）逐一提供 B1/B2/B3 原子 Yes/No 检查', () => {
  const sec1 = sliceSection('## 一、', '## 二、');
  assert.ok(sec1.includes('`B1`') && sec1.includes('`B2`') && sec1.includes('`B3`'), '缺少 B1/B2/B3 列');
  const dims = [
    '1.隐喻',
    '2.填充',
    '3.层级',
    '4.深度',
    '5.运动',
    '6.连续',
    '7.风格',
    '8.高光',
  ];
  for (const dim of dims) {
    const rowRe = new RegExp(`^\\|\\s*\\*\\*${dim.replace('.', '\\.')}\\*\\*\\s*\\|([^\\n]+)$`, 'm');
    const m = sec1.match(rowRe);
    assert.ok(m, `原子检查表缺少维度行：${dim}`);
    const cols = m[1].split('|').map((s) => s.trim()).filter(Boolean);
    assert.equal(cols.length, 3, `${dim} 必须有 3 列（B1/B2/B3），实际为 ${cols.length}`);
    for (const [i, col] of cols.entries()) {
      assert.ok(/Yes\s*\/\s*No/.test(col), `${dim} 的 B${i + 1} 检查项缺少 (Yes / No) 判定`);
    }
  }
});

test('## 一 与 ## 三 明确规范 Round 2/3 Pairwise Delta（Better / Same / Worse）协议', () => {
  const sec1 = sliceSection('## 一、', '## 二、');
  const sec3 = sliceSection('## 三、', '## 四、');
  for (const [label, sec] of [['## 一', sec1], ['## 三', sec3]]) {
    assert.ok(sec.includes('docs/workflow/BAR.md'), `${label} 缺少 Round 1 对照 docs/workflow/BAR.md`);
    assert.ok(sec.includes('round-(N-1)') && sec.includes('round-N'), `${label} 缺少 round-(N-1) vs round-N 对比`);
    assert.ok(sec.includes('Better') && sec.includes('Same') && sec.includes('Worse'), `${label} 缺少 Better / Same / Worse 判定`);
    assert.ok(/禁止.*涨分|禁止上调分数/.test(sec), `${label} 缺少非 Better 禁止涨分约束`);
  }
});

test('## 三 逐段评分表列头与 scripts/cmd/review.mjs 完全一致', () => {
  const expectedHeader = '| 段名 (role) | 1.隐喻 | 2.填充 | 3.层级 | 4.深度 | 5.运动 | 6.连续 | 7.风格 | 8.高光 | 均分 | 过线? | 4-5分点名依据 |';
  assert.ok(reviewSrc.includes(expectedHeader), 'scripts/cmd/review.mjs 中未找到预期评分表列头');
  const sec3 = sliceSection('## 三、', '## 四、');
  assert.ok(sec3.includes(expectedHeader), 'docs/workflow/CRAFT-RUBRIC.md ## 三 的评分表列头与 review.mjs 不一致');
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
