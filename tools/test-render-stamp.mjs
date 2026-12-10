#!/usr/bin/env node
// @ts-check
/**
 * 成片版本戳（`scripts/lib/render-stamp.mjs`）—— **纯逻辑**回归，毫秒级、不需要 GPU。
 *
 *   node tools/test-render-stamp.mjs
 *
 * 三件事错了**不会报错，只会给出错误结论**（而这层存在的意义就是给出一条可信的结论）：
 *   ① 签名按**内容**算 —— 否则 `git clone` 之后 mtime 集体刷新，整仓都会判成"改过了"；
 *   ② 戳**不含自己** —— 否则每次渲染戳都变，下一次比对永远"不一致"；
 *   ③ `compareStamp` 的三档语义 —— `engine-drift` 不等于「要重渲」，`scene-drift` 才是。
 */

import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  STAMP_FILE, STAMP_SCHEMA, engineSig, taskSig, fileHash, sigOf,
  readStamp, writeStamp, compareStamp, stampPath, stampArtifactProblem, createFileHashCache,
} from '../scripts/lib/render-stamp.mjs';
import { taskLocalDeps } from '../scripts/lib/task-deps.mjs';
import { createRenderSourceGuard } from '../scripts/lib/render-output.mjs';
import { openingContentSignature } from '../scripts/lib/opening.mjs';

let fail = 0;
let pass = 0;
/** @param {boolean} cond @param {string} msg */
function ok(cond, msg) {
  if (cond) { pass++; console.log('✓ ' + msg); } else { fail++; console.error('✗ ' + msg); }
}
/** @param {string} msg */
function section(msg) { console.log('\n── ' + msg + ' ──'); }

const root = mkdtempSync(path.join(tmpdir(), 'anim-stamp-'));
const task = 't1';
const taskDir = path.join(root, 'tasks', task);
const scenes = path.join(taskDir, 'scenes');
mkdirSync(scenes, { recursive: true });
mkdirSync(path.join(root, 'src', 'core'), { recursive: true });
writeFileSync(path.join(root, 'vite.config.mjs'), 'export default {};\n');
writeFileSync(path.join(root, 'src', 'core', 'gl.js'), 'export const a = 1;\n');
writeFileSync(path.join(scenes, 'a.js'), "export default { id: 'a' };\n");

section('内容签名，不是 mtime');
{
  const f = path.join(scenes, 'a.js');
  const s1 = taskSig(root, task);
  ok(s1 === sigOf(root, [f]), '没有跨任务依赖时沿用原有任务签名');
  // 只改 mtime、内容不变 —— 签名**不许**变（git clone / checkout 就是这个效果）
  utimesSync(f, 2000, 2000);
  ok(taskSig(root, task) === s1, '只动 mtime、内容不变 ⇒ 签名不变（clone 之后不会集体误判）');
  // 改内容 —— 必须变
  writeFileSync(f, "export default { id: 'a', x: 2 };\n");
  ok(taskSig(root, task) !== s1, '改了内容 ⇒ 签名变');
}

section('递归签入 tasks/_shared 与跨任务依赖');
{
  const sharedDir = path.join(root, 'tasks', '_shared');
  mkdirSync(sharedDir, { recursive: true });
  const shared = path.join(sharedDir, 'x.js');
  const nested = path.join(sharedDir, 'nested.mjs');
  writeFileSync(path.join(scenes, 'a.js'), 'import "../../_shared/x.js";\n' + "export default { id: 'a', x: 2 };\n");
  writeFileSync(shared, "import './nested.mjs';\nexport const shared = 1;\n");
  writeFileSync(nested, "import './x.js';\nexport const nested = 1;\n"); // 环：seen 集合必须收敛
  const deps = taskLocalDeps(root, task);
  ok(JSON.stringify(deps) === JSON.stringify(['tasks/_shared/nested.mjs', 'tasks/_shared/x.js']),
    '递归收集并排序共享 .js/.mjs，环不会重复或卡住：' + deps.join(', '));
  const before = taskSig(root, task);
  writeFileSync(shared, "import './nested.mjs';\nexport const shared = 22;\n");
  ok(taskSig(root, task) !== before, '改 tasks/_shared/x.js ⇒ taskSig 变化');
}

section('戳自己不进签名');
{
  const before = taskSig(root, task);
  writeStamp(root, task, { engine: engineSig(root), scene: before });
  const after = taskSig(root, task);
  ok(after === before, STAMP_FILE + ' 写进任务目录之后，任务签名不变（不自指）');
  ok(engineSig(root) === engineSig(root), '引擎签名是纯函数（同样输入同样输出）');
}

section('引擎签名只看引擎');
{
  const e0 = engineSig(root);
  writeFileSync(path.join(scenes, 'b.js'), "export default { id: 'b' };\n");
  ok(engineSig(root) === e0, '加一个场景文件 ⇒ 引擎签名不变');
  writeFileSync(path.join(root, 'src', 'core', 'gl.js'), 'export const a = 2;\n');
  ok(engineSig(root) !== e0, '改引擎源码 ⇒ 引擎签名变');
}

section('读写戳');
{
  const now = { engine: engineSig(root), scene: taskSig(root, task) };
  const w = writeStamp(root, task, now);
  ok(w.schema === STAMP_SCHEMA, '戳带 schema=' + STAMP_SCHEMA);
  const r = readStamp(root, task);
  ok(r && r.engine === now.engine && r.scene === now.scene, '读回来的两个签名与写进去的一致');
  ok(r && typeof r.at === 'string' && r.at.length > 0, '戳带时间戳（人说"这份是哪天渲的"要用它）');
}

section('读不懂就返回 null，不猜');
{
  const p = stampPath(root, task);
  const good = readStamp(root, task);
  writeFileSync(p, '{ not json');
  ok(readStamp(root, task) === null, 'JSON 坏了 ⇒ null（由调用方说「没有记录」）');
  writeFileSync(p, JSON.stringify({ schema: 'anim.render-stamp/0', engine: 'x', scene: 'y' }));
  ok(readStamp(root, task) === null, 'schema 不认识 ⇒ null（不把老戳当新戳读）');
  writeFileSync(p, JSON.stringify({ schema: STAMP_SCHEMA, engine: 5, scene: 'y' }));
  ok(readStamp(root, task) === null, '字段类型不对 ⇒ null');
  writeStamp(root, task, { engine: good.engine, scene: good.scene });
  ok(readStamp(root, task) !== null, '写回去就恢复');
}

section('三档语义');
{
  const stamp = { schema: STAMP_SCHEMA, engine: 'e1', scene: 's1', at: '2026-01-01T00:00:00.000Z' };
  ok(compareStamp(stamp, { engine: 'e1', scene: 's1' }).state === 'current', '两个都对得上 ⇒ current');
  ok(compareStamp(stamp, { engine: 'e2', scene: 's1' }).state === 'engine-drift', '只动引擎 ⇒ engine-drift');
  ok(compareStamp(stamp, { engine: 'e1', scene: 's2' }).state === 'scene-drift', '只动本任务 ⇒ scene-drift');
  ok(compareStamp(stamp, { engine: 'e2', scene: 's2' }).state === 'scene-drift', '两个都动 ⇒ 报更重的那一档（scene-drift）');
  ok(compareStamp(null, { engine: 'e1', scene: 's1' }).state === 'missing', '没有戳 ⇒ missing（不是"不一致"）');
  const drift = compareStamp(stamp, { engine: 'e2', scene: 's1' });
  ok(/不作废/.test(drift.note), 'engine-drift 的说明里明写「交付物不作废」——这是这一层的立意');
  ok(/重渲/.test(compareStamp(stamp, { engine: 'e1', scene: 's2' }).note), 'scene-drift 的说明里点明「要重渲」');
}

section('成片与版本戳对应关系');
{
  const video = path.join(root, 'fixture.mp4');
  writeFileSync(video, 'same-size-A');
  const sealed = writeStamp(root, task, { engine: engineSig(root), scene: taskSig(root, task), video: 'fixture.mp4' });
  ok(stampArtifactProblem(root, sealed, video) === null, '当前文件可通过校验');
  writeFileSync(video, 'same-size-B');
  ok(/内容/.test(stampArtifactProblem(root, sealed, video)), '同大小的替换文件也会被发现');
  rmSync(video);
  ok(/找不到/.test(stampArtifactProblem(root, sealed, null)), '成片删除后报告缺失');
  ok(/路径/.test(stampArtifactProblem(root, sealed, path.join(root, 'elsewhere.mp4'))), '不同导出路径不共用戳');
}

section('签名工具');
{
  const f = path.join(scenes, 'a.js');
  ok(fileHash(f).length === 16, 'fileHash 是 16 位十六进制（sha256 前缀）');
  ok(fileHash(path.join(scenes, 'nope.js')) === 'missing', '读不到 ⇒ missing（不让签名静默相等）');
  const one = [f];
  ok(sigOf(root, one) === sigOf(root, [...one].reverse()), 'sigOf 排序 ⇒ 文件顺序不影响签名');
}

section('单次渲染的内容哈希缓存');
{
  const asset = path.join(root, 'plate-a.bin');
  const replacement = path.join(root, 'plate-b.bin');
  const time = new Date(0);
  writeFileSync(asset, 'asset-A');
  utimesSync(asset, time, time);
  let reads = 0;
  const hashFile = createFileHashCache((file) => { reads++; return fileHash(file); });
  const first = hashFile(asset);
  ok(hashFile(asset) === first && reads === 1, '未变化的素材只读一次');
  writeFileSync(replacement, 'asset-B');
  utimesSync(replacement, time, time);
  renameSync(replacement, asset);
  ok(hashFile(asset) !== first && reads === 2, '同大小同 mtime 的替换文件重新哈希');
  rmSync(asset);
  ok(hashFile(asset) === 'missing', '删除后缓存不再返回旧哈希');
}
{
  const asset = path.join(root, 'tasks', task, 'plate.bin');
  writeFileSync(asset, 'A');
  const oldHash = fileHash(asset);
  let firstCache;
  let freshReads = 0;
  // Keep returning the original asset hash for checks that reuse the first cache.
  const guard = createRenderSourceGuard((hashFile) => {
    firstCache ??= hashFile;
    const selected = hashFile === firstCache ? (file) => file === asset ? oldHash : hashFile(file) : hashFile;
    if (selected === hashFile) freshReads++;
    return openingContentSignature(root, task, { hashFile: selected });
  });
  writeFileSync(asset, 'B');
  try {
    guard.assertCurrent();
    guard.assertForPublish();
    ok(false, '发布前重查素材内容');
  } catch (error) {
    ok(freshReads === 1 && /未发布/.test(error.message), '发布前使用独立缓存重查素材内容');
  }
}

rmSync(root, { recursive: true, force: true });
console.log('');
if (fail) { console.error('✗ ' + fail + ' 项失败 / ' + (pass + fail) + ' 项'); process.exitCode = 1; }
else console.log('✓ 成片版本戳：' + pass + ' 项通过');
