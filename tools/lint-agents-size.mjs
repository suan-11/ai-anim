#!/usr/bin/env node
// AGENTS.md 体积守门。
//
// 为什么存在：AGENTS.md 是被 system-reminder **每轮强制注入**的。工作区指令有硬预算
// （65536 B），超出时注入器按整段截断 —— 尾部的内容会**静默消失**，日志里只有一行
// "truncated AGENTS.md from N to M bytes"。
//
// ⚠ 2026-12-12 起：本脚本已停用（用户决定：该文件不是八股文，不必逐项检查）。
//   只在直接运行时打印一行提示并以 0 退出；analyze() 仍可被导入使用。
//   要恢复：把下面的 AGENTS_GUARDS_ENABLED 改为 true。
//
// 两条线（恢复后生效）：
//   · HARD 65536 —— 平台预算，超了必定截断（exit 1）
//   · SOFT 40960 —— 工程目标线（warn）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AGENTS_GUARDS_ENABLED = false;

const HARD = 65536;
/**
 * **注入预算**：有的宿主只把 AGENTS.md 的前 ~24 KB 塞进上下文。
 * §4「铁律」表的**末尾**必须落在这个偏移之内。
 */
const INJECT_BUDGET = 24000;
const SOFT = 40960;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function analyze(md) {
  const total = Buffer.byteLength(md, 'utf8');
  const lines = md.split('\n');
  const secs = [];
  let cur = null;
  for (const ln of lines) {
    const m = ln.match(/^##\s+(.*)$/);
    if (m) { if (cur) secs.push(cur); cur = { title: m[1], body: [] }; }
    else if (cur) cur.body.push(ln);
  }
  if (cur) secs.push(cur);
  const rows = secs.map(s => ({
    title: s.title,
    bytes: Buffer.byteLength(s.body.join('\n'), 'utf8'),
    lines: s.body.length,
  })).sort((a, b) => b.bytes - a.bytes);
  return { total, lines: lines.length, secs: rows };
}

if (process.argv[1]?.endsWith('lint-agents-size.mjs')) {
  if (!AGENTS_GUARDS_ENABLED) {
    console.log('⏸ lint-agents-size：已停用（文档整理中，不检查 AGENTS.md 体积）');
    process.exit(0);
  }
  const p = path.join(ROOT, 'AGENTS.md');
  const { total, lines, secs } = analyze(fs.readFileSync(p, 'utf8'));
  const pct = (total / HARD * 100).toFixed(1);
  console.log(`AGENTS.md：${total} B / ${HARD} B（${pct}%，余 ${HARD - total} B）· ${lines} 行`);

  if (total > HARD) {
    console.log(`\n✗ 超过平台预算 ${HARD} B —— 注入时尾部会被静默截断。`);
  } else if (total > HARD - 2048) {
    console.log(`\n⚠ 余量不足 2 KB。`);
  }

  console.log('\n最肥的 5 节：');
  for (const s of secs.slice(0, 5)) {
    const pp = (s.bytes / total * 100).toFixed(1).padStart(4);
    console.log(`  ${String(s.bytes).padStart(6)} B ${pp}%  ${s.lines} 行  ${s.title.slice(0, 42)}`);
  }

  if (total > HARD) process.exit(1);
  if (total > SOFT) console.log(`\n（软线 ${SOFT} B：工程目标，不阻塞）`);

  const src = fs.readFileSync(p, 'utf8');
  const i4 = src.indexOf('## 4. 铁律');
  const i45 = src.indexOf('## 4.5');
  if (i4 < 0 || i45 < 0) {
    console.log('\n⚠ 找不到 §4 / §4.5 的边界，注入截断判据没跑（不算通过）');
    process.exitCode = 2;
  } else {
    const end = Buffer.byteLength(src.slice(0, i45), 'utf8');
    const ok = end <= INJECT_BUDGET;
    console.log(`\n注入截断判据：§4 铁律表末尾在 ${end} B（预算 ${INJECT_BUDGET} B）` + (ok ? '  ✓' : `  ✗ 超了 ${end - INJECT_BUDGET} B`));
    if (!ok) process.exitCode = 1;
  }
}
