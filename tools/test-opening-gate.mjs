#!/usr/bin/env node
// @ts-check
/** Opening gate integration: real files and hashes, no Chrome/ffmpeg, OS-temp fixtures only. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkOpeningGate } from '../scripts/lib/opening-gate.mjs';
import { evidenceDigest, openingReviewTemplate, planOpeningSamples, planPayoffEvidence } from '../scripts/lib/opening.mjs';
import { fileHash } from '../scripts/lib/render-stamp.mjs';

let checks = 0;
const ok = (condition, message) => { assert.ok(condition, message); checks++; console.log('  ✓ ' + message); };
const root = mkdtempSync(path.join(tmpdir(), 'ai-anim-opening-gate-'));
const timeline = [{ id: 'hook', start: 0, end: 4 }, { id: 'close', start: 4, end: 8 }];
const event = (at, what) => ({ at, what });
const segment = (id, role, at) => ({
  id, role, at, dur: 4, hero: '取样色带', metaphor: '亮度映射到同一把尺子',
  motion: { primary: '中点曲线分叉', secondary: '差值区域显影', ambient: '参考尺缓慢前移' },
  peak: event(2, '亮度折线锁定'), stateDiff: '单色带变为两条对比带',
  relayTo: id === 'close' ? '' : '取样带', onscreen: ['取样中点'], build: 'custom',
});
function brief() { return {
  logline: '同一颜色中点为什么发暗', audience: '前端开发者', duration: 8,
  style: { name: 'paper', signals: ['纸面与墨线'], flipped: ['不放片头卡'] },
  world: { background: '纸面', camera: '连续前推', motif: '取样带' },
  segments: [segment('hook', 'hook', 0), segment('close', 'close', 4)],
  antiList: ['不堆完整句子', '不用剧烈抖动', '不靠闪屏制造冲击'],
  opening: { version: 1, anomaly: event(.2, '灰暗中点出现'), impact: event(.7, '中点铺满主视觉'),
    question: event('hook-q', '同样取平均为什么更暗'), promise: event(2.6, '沿亮度尺定位出错步骤'),
    payoff: { segment: 'close', ...event('close-answer', '中点恢复并标出计算方法') } },
}; }
const taskDir = task => path.join(root, 'tasks', task);
const json = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
function fixture(task, value = brief(), config = null) {
  const dir = taskDir(task);
  mkdirSync(path.join(dir, 'audio'), { recursive: true });
  mkdirSync(path.join(dir, 'scenes'), { recursive: true });
  if (value !== null) writeFileSync(path.join(dir, 'brief.mjs'), 'export default ' + JSON.stringify(value) + ';');
  writeFileSync(path.join(dir, 'task.config.mjs'), config ?? "export default {duration:8,fps:30,narration:'./audio/cues.json',timeline:" + JSON.stringify(timeline) + '};');
  writeFileSync(path.join(dir, 'scenes', 'hook.mjs'), 'export default { id: "hook" };');
  json(path.join(dir, 'audio', 'cues.json'), { lines: [
    { id: 'hook-q', start: 1.4, dur: 1, text: '为什么更暗？' },
    { id: 'close-answer', start: 6, dur: 1, text: '这是计算步骤。' },
  ] });
  return dir;
}
const gate = (task, options = {}) => checkOpeningGate(task, { root, ...options });

/** Gate checks artifact existence and bytes; this fixture deliberately never decodes media. */
async function writeReview(task, { round = 1, pending = false, options = {} } = {}) {
  const current = await gate(task, options);
  const dir = path.join(root, 'out', task, options.variant ?? '', 'review', 'round-' + round, 'opening');
  mkdirSync(dir, { recursive: true });
  const artifact = file => {
    const absolute = path.join(dir, file);
    writeFileSync(absolute, Buffer.from('opening gate fixture: ' + file + '\n'));
    return { file, hash: fileHash(absolute) };
  };
  const manifest = {
    version: 1, source: current.source, renderer: options.renderer ?? 'legacy',
    variant: options.variant ?? '', style: options.style ?? '', originalDuration: 8, duration: 3, fps: 30, noaudio: false,
    samples: String(options.samples ?? 'auto'), shutter: options.shutter ?? .5,
    scale: options.scale ?? 1, tol: options.tol ?? null,
    frames: planOpeningSamples({ duration: 3, fps: 30 }).map(p => ({ ...p, ...artifact(p.frame + '.png') })),
    clip: { ...artifact('opening.mp4'), frames: 90, audio: false },
  };
  const payoff = planPayoffEvidence({ duration: 8, fps: 30, events: current.opening?.events ?? [] });
  // Invalid brief fixtures still get bytes so contract failures cannot hide behind missing artifacts.
  const plan = payoff ?? planPayoffEvidence({ duration: 8, fps: 30, events: [{ kind: 'payoff', time: 6 }] });
  manifest.payoff = { time: plan.time, from: plan.from, to: plan.to, frames: plan.stills.map(p => ({ ...p, ...artifact('payoff-' + p.frame + '.png') })), clip: { ...artifact('payoff.mp4'), frames: plan.frameCount, audio: false } };
  manifest.digest = evidenceDigest(manifest);
  const review = openingReviewTemplate(manifest);
  if (!pending) {
    review.reviewer = 'independent-fixture-reviewer';
    review.watched = true;
    review.verdict = 'pass';
    review.payoff = { watched: true, at: plan.time, evidence: '同一色带的中点恢复并标出计算方法，兑现开头同一问题' };
    for (const key of Object.keys(review.ratings)) review.ratings[key] = {
      score: 4, at: .5, evidence: '色带中点先发暗，镜头追向未解释的断口，亮度尺给出后续排查方向',
    };
  }
  json(path.join(dir, 'context.json'), {
    renderer: manifest.renderer, variant: manifest.variant, style: manifest.style, source: manifest.source,
    samples: manifest.samples, scale: manifest.scale, shutter: manifest.shutter, tol: manifest.tol, fps: manifest.fps, noaudio: manifest.noaudio,
  });
  json(path.join(dir, 'evidence.json'), manifest);
  json(path.join(dir, 'review.json'), review);
  return { dir, manifest, review };
}

console.log('test-opening-gate:');
try {
  mkdirSync(path.join(root, 'scripts', 'lib'), { recursive: true });
  json(path.join(root, 'scripts', 'lib', 'opening-legacy-tasks.json'), { schema: 'anim.opening-legacy/1', tasks: ['legacy-no-brief'] });
  fixture('new-film');
  const unreviewed = await gate('new-film');
  ok(unreviewed.opening.status === 'declared' && !unreviewed.errors.length && !unreviewed.fail && unreviewed.review.status === 'missing', '新版实际时间线与cue可验证；普通check允许先制作');
  await writeReview('new-film', { pending: true });
  const pendingCheck = await gate('new-film');
  ok(pendingCheck.required && !pendingCheck.reviewRequired && !pendingCheck.fail && pendingCheck.review.status === 'pending', '新版待评包普通check明确pending且允许继续');
  const pendingFinal = await gate('new-film', { phase: 'final' });
  ok(pendingFinal.reviewRequired && pendingFinal.fail && pendingFinal.review.status === 'pending', '新版待评包不能正式导出');
  const pendingStrict = await gate('new-film', { strict: true });
  ok(pendingStrict.reviewRequired && pendingStrict.fail && pendingStrict.review.status === 'pending', '--strict检查不能略过待评独立审查');

  const incomplete = brief(); delete incomplete.opening.impact;
  fixture('incomplete-contract', incomplete);
  await writeReview('incomplete-contract');
  const incompleteFinal = await gate('incomplete-contract', { phase: 'final' });
  ok(incompleteFinal.review.status === 'passed' && incompleteFinal.errors.length > 0 && incompleteFinal.fail, '即使视觉评分通过，残缺opening契约仍阻断正式导出');
  const unknown = brief(); unknown.opening.question.at = 'not-a-real-cue';
  fixture('unknown-cue', unknown);
  await writeReview('unknown-cue');
  const unknownFinal = await gate('unknown-cue', { phase: 'final' });
  ok(unknownFinal.review.status === 'passed' && unknownFinal.errors.some(e => e.code === 'BRIEF-CUE-UNKNOWN') && unknownFinal.fail, '已知cue表中的未知cue不能靠视觉评分绕过正式门');
  fixture('unverified-timeline', brief(), 'throw new Error("fixture has no evaluable timeline");');
  const unverified = await gate('unverified-timeline', { phase: 'final' });
  ok(unverified.fail && unverified.errors.some(e => e.code === 'BRIEF-TIMELINE-UNVERIFIED'), '已有opening契约时，实际时间线未核验默认也不能正式导出');

  fixture('legacy-no-brief', null);
  const oldFinal = await gate('legacy-no-brief', { phase: 'final' });
  ok(!oldFinal.hasContract && !oldFinal.required && !oldFinal.fail && oldFinal.lines.some(l => l.includes('BRIEF-MISSING')), '旧任务缺brief默认正式路径只报告、不阻断');
  const oldRequired = await gate('legacy-no-brief', { phase: 'final', requireOpening: true });
  ok(oldRequired.required && oldRequired.fail && oldRequired.errors.some(e => e.code === 'BRIEF-MISSING'), '旧任务显式--require-opening后缺brief阻断正式导出');
  const oldStrict = await gate('legacy-no-brief', { strict: true });
  ok(oldStrict.fail && oldStrict.reviewRequired, '旧任务--strict检查也启用新的交付要求');
  fixture('copied-no-brief', null);
  const copied = await gate('copied-no-brief', { timeline, fps: 30, phase: 'final' });
  ok(copied.required && copied.fail && copied.errors.some(e => e.code === 'BRIEF-MISSING'), '复制成新ID的任务缺brief不能冒充存量兼容');
  const removedOpening = brief(); delete removedOpening.opening;
  fixture('deleted-opening', removedOpening);
  const deleted = await gate('deleted-opening', { phase: 'final' });
  ok(deleted.required && deleted.fail && deleted.errors.some(e => e.code === 'BRIEF-OPENING-MISSING'), '新任务删opening仍须按新片门验收');

  const accepted = await writeReview('new-film');
  const pass = await gate('new-film', { phase: 'final' });
  ok(pass.required && pass.reviewRequired && !pass.fail && pass.review.status === 'passed', '当前源码、真实证据文件与独立评分匹配后，正式门通过');
  ok(pass.review.dir === accepted.dir && pass.review.manifest.source === pass.source, '正式门实际读取round目录中的manifest与review，而非只接受内存对象');
  const strictPass = await gate('new-film', { strict: true });
  ok(!strictPass.fail && strictPass.review.status === 'passed', '完成同一评审后--strict检查也通过');
  for (const changed of [{ fps: 1 }, { noaudio: true }]) {
    const changedGate = await gate('new-film', { ...changed, phase: 'final' });
    ok(changedGate.fail && changedGate.review.status !== 'passed', '实际帧率/音频开关变化不能复用通过评分：' + JSON.stringify(changed));
  }
  const gapTimeline = [{ id: 'hook', start: 0, end: 1 }, { id: 'close', start: 4, end: 8 }];
  const gap = await gate('new-film', { timeline: gapTimeline, phase: 'final' });
  ok(gap.fail && gap.errors.some(e => e.code === 'OPENING-TIMELINE-GAP'), '原片前三秒gap本身阻断正式门，不能靠短选段证据放过');
  const shortened = await writeReview('new-film');
  shortened.manifest.originalDuration = 1; shortened.manifest.duration = 1; shortened.manifest.clip.frames = 30;
  shortened.manifest.frames = shortened.manifest.frames.filter(frame => frame.frame < 30);
  const shortPlan = planPayoffEvidence({ duration: 1, fps: 30, events: [{ kind: 'payoff', time: .8 }] });
  const shortFrames = shortPlan.stills.map(point => {
    const file = `short-payoff-${point.frame}.png`; writeFileSync(path.join(shortened.dir, file), file);
    return { ...point, file, hash: fileHash(path.join(shortened.dir, file)) };
  });
  shortened.manifest.payoff = { time: shortPlan.time, from: shortPlan.from, to: shortPlan.to, frames: shortFrames, clip: { ...shortened.manifest.payoff.clip, frames: shortPlan.frameCount } };
  shortened.manifest.digest = evidenceDigest(shortened.manifest);
  shortened.review.evidence = shortened.manifest.digest; shortened.review.payoff.at = .8;
  json(path.join(shortened.dir, 'evidence.json'), shortened.manifest); json(path.join(shortened.dir, 'review.json'), shortened.review);
  const shortGate = await gate('new-film', { phase: 'final' });
  ok(shortGate.fail && shortGate.review.status === 'incomplete', '自洽短manifest、真实文件和重新绑定评分也不能冒充完整原片前三秒/兑现时刻');
  await writeReview('new-film');
  const firstFrame = path.join(accepted.dir, accepted.manifest.frames[0].file);
  const frameBytes = readFileSync(firstFrame);
  writeFileSync(firstFrame, 'tampered frame bytes');
  const tamperedFrame = await gate('new-film', { phase: 'final' });
  ok(tamperedFrame.fail && tamperedFrame.review.status === 'stale', '证据截图真实字节变化后，评分文件本身不变也不能通过');
  writeFileSync(firstFrame, frameBytes);
  await writeReview('new-film', { round: 2 });
  const latestDir = path.join(root, 'out', 'new-film', 'review', 'round-2', 'opening');
  rmSync(path.join(latestDir, 'evidence.json'));
  const failedLatest = await gate('new-film', { phase: 'final' });
  ok(failedLatest.fail && failedLatest.review.status === 'incomplete', '最新轮次采集未完成时不能回退上一轮通过记录');
  await writeReview('new-film', { round: 2 });

  async function staleAfterFileChange(file, changed, message) {
    const original = existsSync(file) ? readFileSync(file) : null;
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, changed);
    try {
      const result = await gate('new-film', { phase: 'final' });
      ok(result.fail && result.review.status === 'stale', message);
    } finally {
      if (original === null) rmSync(file);
      else writeFileSync(file, original);
    }
    const restored = await gate('new-film', { phase: 'final' });
    assert.equal(restored.fail, false, message + '：还原后须恢复通过');
  }
  await staleAfterFileChange(path.join(taskDir('new-film'), 'scenes', 'hook.mjs'), 'export default {id:"hook",changed:true};', '场景源码改动使已通过评审stale并阻断正式导出');
  await staleAfterFileChange(path.join(taskDir('new-film'), 'image.png'), Buffer.from([0, 1, 2, 3]), '任务二进制素材增改使评审stale并阻断正式导出');
  await staleAfterFileChange(path.join(root, 'public', 'brand.png'), Buffer.from([4, 5, 6, 7]), 'public二进制素材改动也使评审stale并阻断正式导出');
  for (const [key, value] of Object.entries({ samples: '24', shutter: .4, scale: 2, tol: .01 })) {
    const changed = await gate('new-film', { phase: 'final', [key]: value });
    ok(changed.fail && changed.review.status === 'stale', '渲染参数' + key + '变化后不能复用旧评审');
  }
  const defaultSpellings = await gate('new-film', { phase: 'final', samples: 'auto', shutter: .5, scale: 1, tol: null });
  ok(!defaultSpellings.fail && defaultSpellings.review.status === 'passed', '显式默认渲染参数与省略默认值绑定同一份评审');
  const noCueContextDir = fixture('broken-cue-context');
  writeFileSync(path.join(noCueContextDir, 'audio', 'cues.json'), '{broken-json');
  const brokenCueContext = await gate('broken-cue-context', { timeline, phase: 'final' });
  ok(brokenCueContext.fail && brokenCueContext.errors.some(e => e.code === 'BRIEF-CONTEXT-CUES'), 'renderer提供实际时间线时，cue读取失败仍升为正式门错误');
  json(path.join(root, 'scripts', 'lib', 'opening-legacy-tasks.json'), { schema: 'anim.opening-legacy/1', tasks: ['legacy-no-brief', 'legacy-no-brief'] });
  const corruptMigration = await gate('legacy-no-brief', { timeline, fps: 30, phase: 'final' });
  ok(corruptMigration.required && corruptMigration.fail, '存量清单损坏或重复身份不能把缺契约任务放行');
} finally {
  rmSync(root, { recursive: true, force: true });
}
assert.equal(existsSync(root), false, '临时fixture目录必须清理');
console.log('\n✓ test-opening-gate：' + checks + ' 项通过（无浏览器、无工作区产物）');
