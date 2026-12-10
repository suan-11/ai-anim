#!/usr/bin/env node
// @ts-check
/**
 * 单任务外部状态（`tasks/<任务>/STATE.md`）—— 纯逻辑与签名不变性回归。
 *
 *   node tools/test-task-state.mjs
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { taskSig } from '../scripts/lib/render-stamp.mjs';
import { openingSourceSignature } from '../scripts/lib/opening.mjs';
import {
  REQUIRED_HEADINGS,
  renderStateTemplate,
  parseStateMarkdown,
  validateTaskState,
} from './task-state.mjs';

const CLI_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'task-state.mjs');

let pass = 0;
function ok(cond, msg) {
  assert.ok(cond, msg);
  pass++;
  console.log('✓ ' + msg);
}

function runCli(args) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], {
    encoding: 'utf8',
  });
}

const root = mkdtempSync(path.join(tmpdir(), 'anim-task-state-'));
const fixture = 'fixture-film';

try {
  // 1. 搭建最小仓库骨架，满足 taskSig 与 openingSourceSignature
  const taskDir = path.join(root, 'tasks', fixture);
  const scenesDir = path.join(taskDir, 'scenes');
  mkdirSync(scenesDir, { recursive: true });
  mkdirSync(path.join(root, 'src', 'core'), { recursive: true });
  mkdirSync(path.join(root, 'public'), { recursive: true });
  mkdirSync(path.join(root, 'scripts', 'lib'), { recursive: true });

  writeFileSync(path.join(root, 'vite.config.mjs'), 'export default {};\n');
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'fixture-repo', version: '1.0.0' }) + '\n');
  writeFileSync(path.join(root, 'src', 'core', 'gl.js'), 'export const gl = 1;\n');
  writeFileSync(path.join(scenesDir, 'hook.js'), "export default { id: 'hook' };\n");
  writeFileSync(path.join(scenesDir, 'mechanism.js'), "export default { id: 'mechanism' };\n");
  writeFileSync(path.join(scenesDir, 'close.js'), "export default { id: 'close' };\n");
  writeFileSync(
    path.join(taskDir, 'brief.mjs'),
    `export default {\n  title: 'Fixture',\n  segments: [\n    { id: 'hook' },\n    { id: 'mechanism' },\n    { id: 'close' },\n  ],\n};\n`,
  );
  writeFileSync(
    path.join(taskDir, 'task.config.mjs'),
    `export default {\n  title: 'Fixture',\n  timeline: [\n    { id: 'hook', dur: 3 },\n    { id: 'mechanism', dur: 4 },\n    { id: 'close', dur: 3 },\n  ],\n};\n`,
  );

  // 2. 纯函数测试
  const tpl = renderStateTemplate({ task: fixture, segments: ['hook', 'mechanism', 'close'], date: '2026-12-06' });
  const parsedTpl = parseStateMarkdown(tpl);
  ok(REQUIRED_HEADINGS.every((h) => parsedTpl.headings.includes(h)), 'renderStateTemplate 包含全部 5 个固定标题');
  ok(parsedTpl.frozenSegments.length === 0, '初始模板中已冻结段落列表为空（忽略暂无占位）');
  ok(validateTaskState(tpl, { knownSegments: ['hook', 'mechanism', 'close'] }).ok, '初始模板通过 validateTaskState');

  // 3. 记录创建 STATE.md 前的基准签名
  const sigBefore = taskSig(root, fixture);
  const openingSigBefore = openingSourceSignature(root, fixture);
  ok(typeof sigBefore === 'string' && sigBefore.length === 16, `基准 taskSig 有效 (${sigBefore})`);
  ok(typeof openingSigBefore === 'string' && openingSigBefore.length === 64, `基准 openingSourceSignature 有效`);

  // 4. CLI init：创建 STATE.md
  const initRes = runCli(['init', fixture, '--root', root]);
  ok(initRes.status === 0, 'CLI init 成功退出 (exit 0)');
  const statePath = path.join(taskDir, 'STATE.md');
  ok(existsSync(statePath), 'CLI init 创建了 tasks/<fixture>/STATE.md');
  const createdMd = readFileSync(statePath, 'utf8');
  ok(createdMd.includes('`hook`, `mechanism`, `close`'), 'CLI init 从 brief.mjs / task.config.mjs 解析并写入已知分段');

  // 5. 签名不变性校验（创建 STATE.md 后）
  ok(taskSig(root, fixture) === sigBefore, '创建 STATE.md 后 taskSig 逐字节不变');
  ok(openingSourceSignature(root, fixture) === openingSigBefore, '创建 STATE.md 后 openingSourceSignature 逐字节不变');

  // 6. CLI init 拒绝覆盖已存在的 STATE.md
  const sentinel = createdMd + '\n- 2026-12-06：保留既有记录\n';
  writeFileSync(statePath, sentinel, 'utf8');
  const overwriteRes = runCli(['init', fixture, '--root', root]);
  ok(overwriteRes.status !== 0, 'STATE.md 已存在时 CLI init 拒绝覆盖 (non-zero exit)');
  ok(readFileSync(statePath, 'utf8') === sentinel, '拒绝覆盖后原 STATE.md 内容未被破坏');

  // 7. 签名不变性校验（追加 STATE.md 后）
  ok(taskSig(root, fixture) === sigBefore, '追加 STATE.md 后 taskSig 逐字节不变');
  ok(openingSourceSignature(root, fixture) === openingSigBefore, '追加 STATE.md 后 openingSourceSignature 逐字节不变');

  // 8. CLI check 通过（合法已冻结段 ID）
  const validFrozenMd = sentinel.replace(
    '## 3. 已冻结段落 (Frozen Segments)\n\n<!-- 每行一个已冻结段 ID，格式：- <segId>: <冻结依据/说明>；无冻结时写 - （暂无） -->\n- （暂无）',
    '## 3. 已冻结段落 (Frozen Segments)\n\n- `hook`: 用户确认首秒主视觉\n- close: 收束已锁定',
  );
  writeFileSync(statePath, validFrozenMd, 'utf8');
  const checkPassRes = runCli(['check', fixture, '--root', root]);
  ok(checkPassRes.status === 0, '合法冻结段 ID 时 CLI check 通过 (exit 0)');
  ok(
    JSON.stringify(parseStateMarkdown(validFrozenMd).frozenSegments) === JSON.stringify(['hook', 'close']),
    'parseStateMarkdown 正确提取带反引号与不带反引号的冻结段 ID',
  );

  // 追加后再次核对签名不变性
  ok(taskSig(root, fixture) === sigBefore, '写入冻结段后 taskSig 仍不变');
  ok(openingSourceSignature(root, fixture) === openingSigBefore, '写入冻结段后 openingSourceSignature 仍不变');

  // 9. CLI check 失败（非法冻结段 ID）
  const invalidFrozenMd = validFrozenMd.replace('- close: 收束已锁定', '- ghost_seg: 不存在的段落');
  writeFileSync(statePath, invalidFrozenMd, 'utf8');
  const checkFailRes = runCli(['check', fixture, '--root', root]);
  ok(checkFailRes.status !== 0, '非法冻结段 ID 时 CLI check 失败 (non-zero exit)');
  ok(
    (checkFailRes.stderr + checkFailRes.stdout).includes('ghost_seg'),
    'CLI check 报错明确指出非法段 ID "ghost_seg"',
  );

  // 10. 缺少必需标题时校验失败
  const missingHeadingMd = validFrozenMd.replace('## 4. 待解问题单 (Open Issues)', '## 4. 其他');
  const missingRes = validateTaskState(missingHeadingMd, { knownSegments: ['hook', 'mechanism', 'close'] });
  ok(!missingRes.ok && missingRes.errors.some((e) => e.includes('## 4. 待解问题单 (Open Issues)')), '缺少必需标题时 validateTaskState 报错');

  console.log(`\n✓ 全部通过：${pass} 项检查`);
} finally {
  rmSync(root, { recursive: true, force: true });
}
