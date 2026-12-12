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
 *   · `node tools/<path>.mjs` 的文件必须已入库且存在于工作区。
 * 不查叙述性提及（"曾经有个 probe-xxx"）、不查证据列的 `文件:行号`（那是 lint-doc-facts 一类的事）。
 * 范围：agents.md / README.md / skills/** / docs/**（archives 除外 —— 归档允许断链，
 * 与 lint-agents-refs 同口径）/ tools/**.md / tasks/**.md；只检查 Git 跟踪的文档。
 * 本机忽略的选装文件不能掩盖干净检出的断链；本机文档也不进入仓库守门。
 * 退出码：有漂移 1；没有 0；--selftest 跑判据自测。
 */
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOC_GUARDS_ENABLED } from './lib/doc-guards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 从 scripts/anim.mjs 源码里提取 commands 分发表的键（含简写属性；不 import —— 那会执行 CLI）。 */
export function dispatchKeys(animSrc) {
  const start = animSrc.indexOf('const commands = {');
  if (start < 0) return new Set();
  const body = animSrc.slice(start, animSrc.indexOf('\n};', start));
  return new Set([...body.matchAll(/^\s*['"]?([\w-]+)['"]?\s*[:,]/gm)].map((m) => m[1]));
}

function trackedFiles(root = ROOT) {
  return new Set(execFileSync('git', ['ls-files', '--cached', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).split('\0').filter(Boolean));
}

/** 收集入库的 md（archives 除外）；使用 Git 里的真实大小写，不依赖宿主文件系统。 */
export function collectDocs(root = ROOT, tracked = trackedFiles(root)) {
  return [...tracked].filter((f) =>
    (['AGENTS.md', 'agents.md', 'README.md'].includes(f) || /^(skills|docs|tools|tasks)\/.*\.md$/.test(f))
    && !f.startsWith('docs/archives/') && !f.split('/').includes('node_modules')
    && (DOC_GUARDS_ENABLED || !f.startsWith('docs/'))
  ).map((f) => path.join(root, f)).sort();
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

/** 对指定仓库运行与 CLI 相同的检查；root 也是干净检出回归的接缝。 */
export function checkDocCommands(root = ROOT) {
  const keys = dispatchKeys(readFileSync(path.join(root, 'scripts/anim.mjs'), 'utf8'));
  if (!keys.size) throw new Error('没能从 scripts/anim.mjs 提取 commands 分发表（形状变了？）');
  const tracked = trackedFiles(root);
  const docs = collectDocs(root, tracked).map((p) => ({ file: path.relative(root, p).replace(/\\/g, '/'), src: readFileSync(p, 'utf8') }));
  return { docCount: docs.length, issues: scanDocCommands(docs, keys, (r) => tracked.has(r) && existsSync(path.join(root, r))) };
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

  const fixtureParent = path.resolve(tmpdir());
  const fixture = mkdtempSync(path.join(fixtureParent, 'anim-doc-commands-'));
  try {
    mkdirSync(path.join(fixture, 'scripts'));
    mkdirSync(path.join(fixture, 'tools'));
    mkdirSync(path.join(fixture, 'docs/local'), { recursive: true });
    writeFileSync(path.join(fixture, 'scripts/anim.mjs'), 'const commands = {\n  video: null,\n};\n');
    writeFileSync(path.join(fixture, 'AGENTS.md'), '跑 `node scripts/anim.mjs video demo`');
    writeFileSync(path.join(fixture, 'README.md'), '跑 `node tools/optional-driver.mjs`');
    writeFileSync(path.join(fixture, '.gitignore'), 'tools/optional-driver.mjs\ndocs/local/\n');
    writeFileSync(path.join(fixture, 'tools/optional-driver.mjs'), '');
    writeFileSync(path.join(fixture, 'docs/local/README.md'), '跑 `node tools/local-only.mjs`');
    const git = (/** @type {string[]} */ args) => execFileSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd: fixture, encoding: 'utf8' });
    git(['init', '-q']);
    git(['add', '.gitignore', 'AGENTS.md', 'README.md', 'scripts/anim.mjs']);
    const local = checkDocCommands(fixture);
    say(local.docCount === 2, '只检查入库文档，包含真实大小写的 AGENTS.md，忽略本机文档');
    say(local.issues.length === 1 && local.issues[0].ref === 'tools/optional-driver.mjs', '本机选装工具即使存在，也不能掩盖干净检出的断链');
    rmSync(path.join(fixture, 'tools/optional-driver.mjs'));
    say(JSON.stringify(checkDocCommands(fixture)) === JSON.stringify(local), '有无本机选装文件得到相同的文档检查结果');
    writeFileSync(path.join(fixture, 'tools/published.mjs'), '');
    writeFileSync(path.join(fixture, 'README.md'), '跑 `node tools/published.mjs`');
    git(['add', 'README.md', 'tools/published.mjs']);
    say(checkDocCommands(fixture).issues.length === 0, '入库且存在的工具通过，ignored 文档不制造本地噪声');
    rmSync(path.join(fixture, 'tools/published.mjs'));
    const deleted = checkDocCommands(fixture).issues;
    say(deleted.length === 1 && deleted[0].ref === 'tools/published.mjs', '已入库但工作区删除的工具仍报断链');
  } finally {
    if (path.dirname(fixture) !== fixtureParent) throw new Error('临时夹具路径超出清理目录');
    rmSync(fixture, { recursive: true, force: true });
  }
  console.log(fails ? `\n✗ 自测 ${fails} 项失败` : '\n✓ 自测通过：判据能红，合法引用不打扰');
  return fails ? 1 : 0;
}

/* ------------------------------------------------------------------ CLI */

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) process.exit(selftest());
  let result;
  try { result = checkDocCommands(); }
  catch (error) { console.error(`✗ 文档命令检查无法运行：${error instanceof Error ? error.message : String(error)}`); process.exit(2); }
  const { docCount, issues } = result;
  if (argv.includes('--json')) {
    console.log(JSON.stringify({ docCount, issues }, null, 2));
  } else {
    if (!DOC_GUARDS_ENABLED) console.log('⏸ lint-doc-commands 的 docs/ 扫描：已停用（文档整理中）');
    for (const i of issues) console.log(`✗ ${i.file}:${i.line}  ${i.kind === 'anim-cmd' ? 'anim 命令不存在：' + i.ref : '工具不存在：' + i.ref}`);
    console.log(`\n（扫了 ${docCount} 个 md；漂移 ${issues.length} 处${issues.length ? '' : ' —— prose 里叫读者跑的命令都存在'}）`);
  }
  process.exit(issues.length ? 1 : 0);
}
