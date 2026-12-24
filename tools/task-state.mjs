#!/usr/bin/env node
// @ts-check
/**
 * 单任务外部状态文件（`tasks/<任务>/STATE.md`）生成与校验工具。
 *
 * 用法：
 *   node tools/task-state.mjs init <任务> [--root <dir>]
 *   node tools/task-state.mjs check <任务> [--root <dir>]
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REQUIRED_HEADINGS = [
  '## 1. 当前阶段 (Stage)',
  '## 2. 已确认风格帧与用户原话 (Style Lock)',
  '## 3. 已冻结段落 (Frozen Segments)',
  '## 4. 待解问题单 (Open Issues)',
  '## 5. 决策与弃案追加日志 (Decision Log)',
];

const HEADING_KEYS = new Map([
  [REQUIRED_HEADINGS[0], 'stage'],
  [REQUIRED_HEADINGS[1], 'styleLock'],
  [REQUIRED_HEADINGS[2], 'frozenSegments'],
  [REQUIRED_HEADINGS[3], 'openIssues'],
  [REQUIRED_HEADINGS[4], 'decisionLog'],
]);

const NONE_PLACEHOLDER_RE = /^[（(]?(?:暂无|无|none|n\/a|tbd)[）)]?(?:\s*[。.!！]*)?$/i;

/**
 * 渲染 `tasks/<任务>/STATE.md` 初始模板。
 * @param {string | { task?: string, segments?: string[], stage?: string, date?: string }} input
 * @param {{ segments?: string[], stage?: string, date?: string }} [opts]
 * @returns {string}
 */
export function renderStateTemplate(input, opts = {}) {
  const cfg = typeof input === 'string'
    ? { task: input, ...opts }
    : (input ?? {});
  const task = String(cfg.task || 'unnamed').trim();
  const stage = String(cfg.stage || 'brief').trim();
  const date = String(cfg.date || new Date().toISOString().slice(0, 10)).trim();
  const segments = Array.isArray(cfg.segments)
    ? [...new Set(cfg.segments.map((s) => String(s ?? '').trim()).filter(Boolean))]
    : [];

  const knownLine = segments.length
    ? segments.map((s) => `\`${s}\``).join(', ')
    : '（暂未解析到分段）';

  return [
    `# ${task} · 任务状态 (STATE)`,
    '',
    '> 本文件仅记录单任务外部上下文；严禁改为 `.json`，以免使 `render-stamp.json`、`--segments` 缓存或 `opening/review.json` 签名失效。',
    '',
    REQUIRED_HEADINGS[0],
    '',
    `- 阶段：\`${stage}\`（可选：\`brief\` / \`style-frames\` / \`full-draft\` / \`final\` / \`delivered\`）`,
    `- 已知分段：${knownLine}`,
    '',
    REQUIRED_HEADINGS[1],
    '',
    '<!-- 记录用户确认风格帧时的原话、锁定配色/字体/节奏基线 -->',
    '- （暂无）',
    '',
    REQUIRED_HEADINGS[2],
    '',
    '<!-- 每行一个已冻结段 ID，格式：- <segId>: <冻结依据/说明>；无冻结时写 - （暂无） -->',
    '- （暂无）',
    '',
    REQUIRED_HEADINGS[3],
    '',
    '<!-- 未关闭的问题与对应段落/镜头 -->',
    '- （暂无）',
    '',
    REQUIRED_HEADINGS[4],
    '',
    '<!-- 只追加不覆盖：日期 · 决策/弃案 · 原因 -->',
    `- ${date}：初始化 \`STATE.md\``,
    '',
  ].join('\n');
}

/**
 * 从 `## 3. 已冻结段落 (Frozen Segments)` 节文本中提取段 ID 列表。
 * @param {string} body
 * @returns {string[]}
 */
function extractFrozenSegmentIds(body) {
  const cleaned = String(body ?? '').replace(/<!--[\s\S]*?-->/g, '');
  const ids = [];
  for (const rawLine of cleaned.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const bullet = /^(?:[-*+]|\d+\.)\s+(?:\[[ xX]\]\s*)?(.+)$/.exec(line);
    if (!bullet) continue;
    const rest = bullet[1].trim();
    if (!rest || NONE_PLACEHOLDER_RE.test(rest) || /^[-—–]+$/.test(rest)) continue;

    const backticked = /^`([^`]+)`/.exec(rest);
    if (backticked) {
      const id = backticked[1].trim();
      if (id && !NONE_PLACEHOLDER_RE.test(id)) ids.push(id);
      continue;
    }

    const token = /^([^\s:：—–(（]+)/.exec(rest);
    if (token) {
      const id = token[1].trim();
      if (id && !NONE_PLACEHOLDER_RE.test(id)) ids.push(id);
    }
  }
  return [...new Set(ids)];
}

/**
 * 解析 `STATE.md` 文本为结构化对象。
 * @param {string} markdown
 * @returns {{
 *   headings: string[],
 *   sections: Record<string, string>,
 *   rawSections: Record<string, string>,
 *   frozenSegments: string[],
 * }}
 */
export function parseStateMarkdown(markdown) {
  const text = String(markdown ?? '').replace(/\r\n/g, '\n');
  const lines = text.split('\n');
  const headings = [];
  /** @type {Record<string, string>} */
  const rawSections = {};
  /** @type {Record<string, string>} */
  const sections = {};

  let currentHeading = null;
  let buf = [];

  const flush = () => {
    if (!currentHeading) return;
    const body = buf.join('\n').trim();
    rawSections[currentHeading] = body;
    const key = HEADING_KEYS.get(currentHeading);
    if (key) sections[key] = body;
  };

  for (const line of lines) {
    const m = /^(##\s+.+?)\s*$/.exec(line);
    if (m) {
      flush();
      currentHeading = m[1];
      headings.push(currentHeading);
      buf = [];
    } else if (currentHeading !== null) {
      buf.push(line);
    }
  }
  flush();

  const frozenBody = sections.frozenSegments ?? '';
  const frozenSegments = extractFrozenSegmentIds(frozenBody);

  return { headings, sections, rawSections, frozenSegments };
}

/**
 * 校验 `STATE.md` 内容是否满足 5 个固定标题及已冻结段 ID 合法性。
 * @param {string} markdown
 * @param {{ knownSegments?: Iterable<string> | null }} [options]
 * @returns {{
 *   ok: boolean,
 *   errors: string[],
 *   warnings: string[],
 *   parsed: ReturnType<typeof parseStateMarkdown>,
 * }}
 */
export function validateTaskState(markdown, options = {}) {
  const parsed = parseStateMarkdown(markdown);
  const errors = [];
  const warnings = [];
  const headingSet = new Set(parsed.headings);

  for (const req of REQUIRED_HEADINGS) {
    if (!headingSet.has(req)) {
      errors.push(`缺少必需标题：${req}`);
    }
  }

  const knownRaw = options?.knownSegments;
  if (knownRaw != null) {
    const known = new Set([...knownRaw].map((s) => String(s).trim()).filter(Boolean));
    for (const segId of parsed.frozenSegments) {
      if (!known.has(segId)) {
        errors.push(`已冻结段落 "${segId}" 不存在于当前任务的 brief.mjs / task.config.mjs 中`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    parsed,
  };
}

/**
 * 从 `task.config.mjs` 源码静态提取分段 ID（当动态 import 不可行时兜底）。
 * @param {string} src
 * @returns {string[]}
 */
function extractSegmentIdsFromConfigText(src) {
  const noComments = src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const ids = [];
  for (const m of noComments.matchAll(/\bid\s*:\s*['"]([^'"]+)['"]/g)) {
    ids.push(m[1].trim());
  }
  if (!ids.length) {
    for (const m of noComments.matchAll(/\btype\s*:\s*['"]([^'"]+)['"]/g)) {
      ids.push(m[1].trim());
    }
  }
  return [...new Set(ids.filter(Boolean))];
}

/**
 * 从 `tasks/<任务>/` 的 `brief.mjs` 与 `task.config.mjs` 读取已知分段 ID。
 * @param {string} taskDir
 * @returns {Promise<{ segments: string[], sources: string[] }>}
 */
export async function loadTaskSegmentIds(taskDir) {
  /** @type {string[]} */
  const segments = [];
  /** @type {string[]} */
  const sources = [];
  const seen = new Set();
  const add = (id) => {
    const s = typeof id === 'string' ? id.trim() : '';
    if (s && !seen.has(s)) {
      seen.add(s);
      segments.push(s);
    }
  };

  const briefPath = path.join(taskDir, 'brief.mjs');
  if (existsSync(briefPath)) {
    sources.push('brief.mjs');
    try {
      const mod = await import(pathToFileURL(briefPath).href);
      const list = mod?.default?.segments;
      if (Array.isArray(list)) {
        for (const seg of list) add(seg?.id);
      }
    } catch {
      const src = readFileSync(briefPath, 'utf8');
      for (const m of src.matchAll(/\bid\s*:\s*['"]([^'"]+)['"]/g)) add(m[1]);
    }
  }

  const configPath = path.join(taskDir, 'task.config.mjs');
  if (existsSync(configPath)) {
    sources.push('task.config.mjs');
    try {
      const mod = await import(pathToFileURL(configPath).href);
      const timeline = mod?.default?.timeline;
      if (Array.isArray(timeline)) {
        for (const item of timeline) {
          add(item?.id ?? item?.scene?.id ?? item?.type);
        }
      }
    } catch {
      const src = readFileSync(configPath, 'utf8');
      for (const id of extractSegmentIdsFromConfigText(src)) add(id);
    }
  }

  return { segments, sources };
}

function parseCliArgs(argv) {
  let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root' && i + 1 < argv.length) {
      root = path.resolve(argv[++i]);
    } else if (a.startsWith('--root=')) {
      root = path.resolve(a.slice(7));
    } else {
      positional.push(a);
    }
  }
  return { root, cmd: positional[0], task: positional[1] };
}

async function runCli() {
  const { root, cmd, task } = parseCliArgs(process.argv.slice(2));
  if (!cmd || !task || !['init', 'check'].includes(cmd)) {
    console.error('用法：node tools/task-state.mjs <init|check> <任务> [--root <dir>]');
    process.exitCode = 1;
    return;
  }

  const taskDir = path.join(root, 'tasks', task);
  if (!existsSync(taskDir)) {
    console.error(`✗ 找不到任务目录：${path.relative(root, taskDir) || taskDir}`);
    process.exitCode = 1;
    return;
  }

  const statePath = path.join(taskDir, 'STATE.md');

  if (cmd === 'init') {
    if (existsSync(statePath)) {
      console.error(`✗ 已存在 ${path.join('tasks', task, 'STATE.md')}，拒绝覆盖`);
      process.exitCode = 1;
      return;
    }
    const { segments, sources } = await loadTaskSegmentIds(taskDir);
    const content = renderStateTemplate({ task, segments });
    writeFileSync(statePath, content, 'utf8');
    console.log(`✓ 已创建 ${path.join('tasks', task, 'STATE.md')}（来源：${sources.join(', ') || '无'}；分段数：${segments.length}）`);
    return;
  }

  if (cmd === 'check') {
    if (!existsSync(statePath)) {
      console.error(`✗ 缺少 ${path.join('tasks', task, 'STATE.md')} —— 可先运行：node tools/task-state.mjs init ${task}`);
      process.exitCode = 1;
      return;
    }
    const md = readFileSync(statePath, 'utf8');
    const { segments } = await loadTaskSegmentIds(taskDir);
    const res = validateTaskState(md, { knownSegments: segments.length ? segments : null });
    if (!res.ok) {
      console.error(`✗ STATE.md 校验失败（${task}）：`);
      for (const err of res.errors) console.error(`  - ${err}`);
      process.exitCode = 1;
      return;
    }
    console.log(`✓ STATE.md 校验通过（${task}，已冻结段落：${res.parsed.frozenSegments.length}）`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error(err?.stack || String(err));
    process.exitCode = 1;
  });
}
