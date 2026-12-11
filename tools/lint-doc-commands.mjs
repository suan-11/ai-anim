#!/usr/bin/env node
// @ts-check
/**
 * tools/lint-doc-commands.mjs —— prose 里叫读者跑的命令必须真的存在。
 *
 *   node tools/lint-doc-commands.mjs [--json] [--selftest]
 *
 * 起因（实证）：docs/reference/DIAGNOSIS.md 曾叫读者跑 `node tools/probe-app-scale.mjs`，
 * 而该探针已在 c0970da 删除 —— prose 不会自己报错，只有把"命令存在性"变成检查才抓得到。
 *
 * 查两类**祈使引用**（叫读者跑的）：
 *   · `node scripts/anim.mjs <cmd>` 的 <cmd> 必须在 scripts/anim.mjs 的 commands 分发表里；
 *   · `node tools/<path>.mjs` 的文件必须存在。
 * 不查叙述性提及（"曾经有个 probe-xxx"）、不查证据列的 `文件:行号`（那是 lint-doc-facts 一类的事）。
 * 范围：agents.md / README.md / skills/** / docs/**（archives 除外 —— 归档允许断链，
 * 与 lint-agents-refs 同口径）/ tools/**.md / tasks/**.md。
 * 退出码：有漂移 1；没有 0；--selftest 跑判据自测。
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 从 scripts/anim.mjs 源码里提取 commands 分发表的键（含简写属性；不 import —— 那会执行 CLI）。 */
export function dispatchKeys(animSrc) {
  const start = animSrc.indexOf('const commands = {');
  if (start < 0) return new Set();
  const body = animSrc.slice(start, animSrc.indexOf('\n};', start));
  return new Set([...body.matchAll(/^\s*['"]?([\w-]+)['"]?\s*[:,]/gm)].map((m) => m[1]));
}

/** 收集要扫的 md（archives 除外）。 */
export function collectDocs() {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ d) => {
    if (!existsSync(d)) return;
    for (const f of readdirSync(d)) {
      if (f === 'node_modules') continue;
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) {
        if (p.replace(/\\/g, '/').includes('docs/archives')) continue;
        walk(p);
      } else if (f.endsWith('.md')) out.push(p);
    }
  };
  for (const f of ['agents.md', 'README.md']) if (existsSync(path.join(ROOT, f))) out.push(path.join(ROOT, f));
  for (const d of ['skills', 'docs', 'tools', 'tasks']) walk(path.join(ROOT, d));
  return out.sort();
}

/**
 * 纯判据：给文档文本与命令表，返回漂移清单。
 * @param {Array<{file:string, src:string}>} docs
 * @param {Set<string>} keys
 * @param {(rel:string)=>boolean} exists 相对 ROOT 的文件存在性
 */
export function scanDocCommands(docs, keys, exists) {
  /** @type {Array<{file:string, line:number, kind:string, ref:string}>} */
  const issues = [];
  for (const { file, src } of docs) {
    const lines = src.split('\n');
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/node scripts\/anim\.mjs ([a-z][\w-]*)/g)) {
        if (!keys.has(m[1])) issues.push({ file, line: i + 1, kind: 'anim-cmd', ref: m[1] });
      }
      for (const m of line.matchAll(/node (tools\/[\w/.-]+\.mjs)/g)) {
        if (!exists(m[1])) issues.push({ file, line: i + 1, kind: 'tool-path', ref: m[1] });
      }
    });
  }
  return issues;
}

/* ------------------------------------------------------------------ 自测 */

function selftest() {
  let fails = 0;
  const say = (/** @type {boolean} */ ok, /** @type {string} */ msg) => { if (!ok) fails++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${msg}`); };
  const keys = dispatchKeys(readFileSync(path.join(ROOT, 'scripts/anim.mjs'), 'utf8'));
  say(keys.has('video') && keys.has('check') && keys.has('help'), `分发表提取正确（${keys.size} 键，含简写属性 help）`);
  const exists = (/** @type {string} */ r) => existsSync(path.join(ROOT, r));
  const docs = [
    { file: 't.md', src: '跑 `node scripts/anim.mjs video demo` 与 `node tools/scene-harness.mjs demo`' },
    { file: 't.md', src: '跑 `node scripts/anim.mjs nosuchcmd`' },
    { file: 't.md', src: '跑 `node tools/probe-no-such.mjs`' },
    { file: 't.md', src: '曾经有个 probe-app-scale（叙述性提及，不叫读者跑）' },
  ];
  const issues = scanDocCommands(docs, keys, exists);
  say(issues.length === 2, `两处真漂移被抓、合法命令与叙述性提及不打扰（实际 ${issues.length}）`);
  say(issues.some((i) => i.kind === 'anim-cmd' && i.ref === 'nosuchcmd'), '不存在的 anim 命令点名');
  say(issues.some((i) => i.kind === 'tool-path' && i.ref === 'tools/probe-no-such.mjs'), '不存在的工具路径点名');
  say(issues.every((i) => i.line === 1), '行号正确');
  console.log(fails ? `\n✗ 自测 ${fails} 项失败` : '\n✓ 自测通过：判据能红，合法引用不打扰');
  return fails ? 1 : 0;
}

/* ------------------------------------------------------------------ CLI */

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) process.exit(selftest());
  const keys = dispatchKeys(readFileSync(path.join(ROOT, 'scripts/anim.mjs'), 'utf8'));
  if (!keys.size) { console.error('✗ 没能从 scripts/anim.mjs 提取 commands 分发表（形状变了？）'); process.exit(2); }
  const docs = collectDocs().map((p) => ({ file: path.relative(ROOT, p).replace(/\\/g, '/'), src: readFileSync(p, 'utf8') }));
  const issues = scanDocCommands(docs, keys, (r) => existsSync(path.join(ROOT, r)));
  if (argv.includes('--json')) {
    console.log(JSON.stringify({ docCount: docs.length, issues }, null, 2));
  } else {
    for (const i of issues) console.log(`✗ ${i.file}:${i.line}  ${i.kind === 'anim-cmd' ? 'anim 命令不存在：' + i.ref : '工具不存在：' + i.ref}`);
    console.log(`\n（扫了 ${docs.length} 个 md；漂移 ${issues.length} 处${issues.length ? '' : ' —— prose 里叫读者跑的命令都存在'}）`);
  }
  process.exit(issues.length ? 1 : 0);
}