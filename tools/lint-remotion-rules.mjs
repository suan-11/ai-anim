#!/usr/bin/env node
// @ts-check
/**
 * tools/lint-remotion-rules.mjs —— Remotion 确定性红线（AGENTS.md §4.5）的静态门。
 *
 *   node tools/lint-remotion-rules.mjs [--strict] [--json]
 *
 * 四条红线以前只有 prose，这里把它们变成代码：
 *   R1 random/wallclock：Math.random / Date.now / performance.now / new Date（error）
 *   R2 timer：setTimeout / setInterval / requestAnimationFrame（error）
 *   R3 css-anim：style 里的 transition:/animation*:/@keyframes（error；一切由 useCurrentFrame 驱动）
 *   R4 interpolate：必须显式 extrapolateLeft:'clamp' 且 extrapolateRight:'clamp'（error；
 *      options 不是字面量对象 = warn，静态验不了，别猜）
 *   R5 async：.tsx/.jsx 里有 fetch / document.fonts / new FontFace 却没有 delayRender（warn，
 *      文件级启发式 —— calculateMetadata 的合法 async 不在这一条里）
 *
 * 范围：packages/remotion/** 的 .ts/.tsx/.jsx（渲染代码）。排除 node_modules、*.d.ts、
 * remotion.config.ts；.mjs 是 Node 侧工具（timeline / task-eval / webpack-override），不是渲染代码。
 * 豁免：该行写 `// remotion:allow <kind>`（kind = random|wallclock|timer|css-anim|interpolate|async）。
 * 退出码：error 默认拦；warn 只有 --strict 才当门（与 lint-easing-direction 同口径）。
 * 「空 ≠ 干净」：一个可扫文件都没有 ⇒ 退出码 2。
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripComments } from './lib/scan-determinism.mjs';
import { argsOf } from './lint-easing-direction.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = path.join(ROOT, 'packages', 'remotion');

/** @typedef {{ rule: string, kind: string, level: 'error'|'warn', where: string, line: number, snippet: string, why: string }} Issue */

const LINE_RULES = [
  { rule: 'R1', kind: 'random', re: /Math\.random\s*\(/g, why: 'Math.random() —— 帧会被乱序/并行渲染，用 rng(seed) 或 useCurrentFrame 派生' },
  { rule: 'R1', kind: 'wallclock', re: /\bDate\.now\s*\(/g, why: 'Date.now() —— 时间只能来自 useCurrentFrame() / fps' },
  { rule: 'R1', kind: 'wallclock', re: /\bperformance\.now\s*\(/g, why: 'performance.now() —— 时间只能来自 useCurrentFrame() / fps' },
  { rule: 'R1', kind: 'wallclock', re: /\bnew Date\s*\(/g, why: 'new Date() —— 时间只能来自 useCurrentFrame() / fps' },
  { rule: 'R2', kind: 'timer', re: /\b(?:setTimeout|setInterval|requestAnimationFrame)\s*\(/g, why: '定时器 / rAF —— Remotion 逐帧 seek，动画必须由 frame 计算，不许走墙钟' },
  { rule: 'R3', kind: 'css-anim', re: /@keyframes\b/g, why: '@keyframes —— CSS 动画不受帧控制，seek 时画面不对' },
  { rule: 'R3', kind: 'css-anim', re: /\b(?:transition(?:Property|Duration|TimingFunction|Delay)?|animation(?:Name|Duration|TimingFunction|Delay|IterationCount|Direction|FillMode|PlayState)?)\s*:(?!\s*['"]?(?:none\b|0s|0ms))/g, why: 'CSS transition/animation —— 改用 interpolate(frame, …)（none/0s 除外）' },
];

/**
 * 纯扫描：给 [{ file, src }]，返回问题清单。
 * @param {Array<{file:string, src:string}>} files
 * @returns {{ issues: Issue[], fileCount: number }}
 */
export function scanRemotion(files) {
  /** @type {Issue[]} */
  const issues = [];
  for (const { file, src } of files) {
    const code = stripComments(src);
    const lines = code.split('\n');
    const rawLines = src.split('\n');
    const allow = (/** @type {string} */ kind, /** @type {number} */ i) =>
      new RegExp('//\\s*remotion:allow\\s+[^\\n]*\\b' + kind + '\\b').test(rawLines[i] ?? '');
    const push = (/** @type {Omit<Issue,'where'|'line'|'snippet'>} */ r, /** @type {number} */ i) =>
      issues.push({ ...r, where: file, line: i + 1, snippet: (rawLines[i] ?? '').trim().slice(0, 120) });

    for (let i = 0; i < lines.length; i++) {
      for (const r of LINE_RULES) {
        if (allow(r.kind, i)) continue;
        r.re.lastIndex = 0;
        if (r.re.test(lines[i])) push({ rule: r.rule, kind: r.kind, level: 'error', why: r.why }, i);
      }
    }

    // R4：interpolate / interpolateColors 的第 4 参必须字面量给出两个 clamp。
    const re = /\binterpolate(?:Colors)?\s*\(/g;
    let m;
    while ((m = re.exec(code))) {
      const lineIdx = code.slice(0, m.index).split('\n').length - 1;
      if (allow('interpolate', lineIdx)) continue;
      const args = argsOf(code, m.index + m[0].length - 1);
      const base = { rule: 'R4', kind: 'interpolate', where: file, line: lineIdx + 1, snippet: (rawLines[lineIdx] ?? '').trim().slice(0, 120) };
      if (args.length < 4) {
        issues.push({ ...base, level: 'error', why: 'interpolate 没给 options —— 必须显式 extrapolateLeft:\'clamp\' + extrapolateRight:\'clamp\'（缺省外推会越界）' });
        continue;
      }
      const opts = String(args[3]).trim();
      if (!opts.startsWith('{')) {
        issues.push({ ...base, level: 'warn', why: 'options 不是字面量对象，静态验不了 clamp —— 内联写出来，或 // remotion:allow interpolate 留痕' });
        continue;
      }
      const left = /extrapolateLeft\s*:\s*['"]clamp['"]/.test(opts);
      const right = /extrapolateRight\s*:\s*['"]clamp['"]/.test(opts);
      if (!left || !right) {
        issues.push({ ...base, level: 'error', why: `interpolate 缺 ${!left && !right ? 'extrapolateLeft + extrapolateRight' : !left ? 'extrapolateLeft' : 'extrapolateRight'}: 'clamp'` });
      }
    }

    // R5：异步加载没挡 delayRender（文件级启发式，只报 warn）。
    if (/\.(tsx|jsx)$/.test(file) && !src.split('\n').some((l) => /\/\/\s*remotion:allow\s+[^\n]*\basync\b/.test(l))) {
      if (/\bfetch\s*\(|document\.fonts|new FontFace/.test(code) && !/\bdelayRender\b/.test(code)) {
        issues.push({ rule: 'R5', kind: 'async', level: 'warn', where: file, line: 1, snippet: '', why: '有异步加载（fetch/字体）却没见 delayRender —— 截帧可能早于就绪（calculateMetadata 的合法 async 不在此列）' });
      }
    }
  }
  return { issues, fileCount: files.length };
}

/** 收集 packages/remotion 的渲染代码文件。 */
export function collectFiles() {
  /** @type {Array<{file:string, src:string}>} */
  const files = [];
  const walk = (/** @type {string} */ d) => {
    if (!existsSync(d)) return;
    for (const f of readdirSync(d)) {
      if (f === 'node_modules') continue;
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!/\.(ts|tsx|jsx)$/.test(f) || /\.d\.(ts|mts)$/.test(f) || f === 'remotion.config.ts') continue;
      files.push({ file: path.relative(ROOT, p).replace(/\\/g, '/'), src: readFileSync(p, 'utf8') });
    }
  };
  walk(PKG);
  return files.sort((a, b) => a.file.localeCompare(b.file));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argv = process.argv.slice(2);
  const strict = argv.includes('--strict');
  const json = argv.includes('--json');
  const files = collectFiles();
  if (!files.length) {
    console.error('✗ packages/remotion 下一个可扫的渲染代码文件都没有 —— 「没扫到」不是「没问题」');
    process.exit(2);
  }
  const { issues, fileCount } = scanRemotion(files);
  const errs = issues.filter((i) => i.level === 'error');
  const warns = issues.filter((i) => i.level === 'warn');
  if (json) {
    console.log(JSON.stringify({ fileCount, issues, errorCount: errs.length, warnCount: warns.length }, null, 2));
  } else {
    for (const i of issues) {
      console.log(`${i.level === 'error' ? '✗' : '⚠'} ${i.rule} ${i.where}:${i.line}  ${i.why}`);
      if (i.snippet) console.log(`    ${i.snippet}`);
    }
    console.log(`\n（扫了 ${fileCount} 个渲染代码文件；error ${errs.length} / warn ${warns.length}${strict ? '，--strict：warn 也当门' : '，warn 不当门'}）`);
    console.log(errs.length || (strict && warns.length) ? '✗ Remotion 红线未过' : '✓ Remotion 红线通过');
  }
  process.exit(errs.length || (strict && warns.length) ? 1 : 0);
}