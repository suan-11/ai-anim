#!/usr/bin/env node
// @ts-check
/** 分镜实际时间线/cue 接线的离线回归。只在专用临时目录写 fixture。 */
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadTaskBrief, loadBriefContext } from '../scripts/lib/brief-context.mjs';
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; console.log(`  ✓ ${m}`); };
const root = mkdtempSync(path.join(tmpdir(), 'ai-anim-brief-context-'));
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
  opening: { version: 1, anomaly: event(0.2, '灰暗中点出现'), impact: event(0.7, '中点铺满主视觉'),
    question: event('hook-q', '同样取平均为什么更暗'), promise: event(2.6, '沿亮度尺定位出错步骤'),
    payoff: { segment: 'close', ...event('close-answer', '中点恢复并标出计算方法') } },
}; }
function fixture(name, b, config = null) {
  const dir = path.join(root, 'tasks', name);
  mkdirSync(path.join(dir, 'audio'), { recursive: true });
  writeFileSync(path.join(dir, 'brief.mjs'), `export default ${JSON.stringify(b)};`);
  if (config) writeFileSync(path.join(dir, 'task.config.mjs'), config);
  return dir;
}
console.log('test-brief-context:');
try {
  const missing = await loadTaskBrief('missing', { root });
  ok(!missing.exists && !missing.ok && missing.errors[0].code === 'BRIEF-MISSING', '缺分镜返回结构化 missing，不能伪装通过');
  const b = brief();
  const dir = fixture('complete', b, `export default {duration:8,fps:30,narration:'./audio/custom.json',timeline:${JSON.stringify(timeline)}};`);
  writeFileSync(path.join(dir, 'audio', 'custom.json'), JSON.stringify({ lines: [
    { id: 'hook-q', start: 1.4, dur: 1, text: '为什么更暗？' },
    { id: 'close-answer', start: 6, dur: 1, text: '这是计算步骤。' },
  ] }));
  const loaded = await loadTaskBrief('complete', { root, requireOpening: true });
  ok(loaded.ok && !loaded.warnings.length, `实际 config 与自定义旁白路径接线通过：${JSON.stringify(loaded.errors)}`);
  ok(loaded.opening.status === 'declared' && loaded.opening.events.find((e) => e.kind === 'payoff').time === 6, '输出解析后的整片/段内事件时刻供 review 抽帧');
  ok(loaded.context.cues.some((c) => c.id === 'hook-q' && c.segment === 'hook' && c.at === 1.4), '旁白绝对时刻准确换成段内 cue');
  const supplied = await loadTaskBrief('complete', { root, timeline, requireOpening: true });
  ok(supplied.ok && supplied.context.cues.some((c) => c.id === 'hook-q'), '传入实际时间线时仍读取配置声明的自定义旁白路径');

  const p = brief(); p.opening.question.at = 1.4; p.opening.payoff.at = 2;
  fixture('preproduction', p);
  const pre = await loadTaskBrief('preproduction', { root });
  ok(pre.ok && pre.opening.status === 'unverified' && pre.warnings.some((w) => w.code === 'BRIEF-TIMELINE-UNVERIFIED'), '无场景的预生产分镜允许继续但明确时序未验证');
  const preStrict = await loadTaskBrief('preproduction', { root, requireOpening: true });
  ok(!preStrict.ok && preStrict.errors.some((w) => w.code === 'BRIEF-TIMELINE-UNVERIFIED'), '严格交付不能跳过实际时间线');

  const tdir = fixture('timing', p, 'throw new Error("不得在有调用方时间线时重新加载配置");');
  writeFileSync(path.join(tdir, 'audio', 'timing.json'), JSON.stringify({ scenes: [
    { id: 'hook', start: 0, slot: 4, lines: [{ offset: 0.5, start: 0.5 }] },
    { id: 'close', start: 4, slot: 4, lines: [{ offset: 1.5, start: 5.5 }] },
  ] }));
  const c = await loadBriefContext('timing', { root, timeline });
  ok(!c.diagnostics.length && c.timeline === timeline, '传入实际 renderer 时间线时保留且不重新求值配置');
  ok(c.cues.some((x) => x.id === 'close:line-1' && x.at === 1.5), '配音 timing 提供精确段限定 line 别名');
  const shifted = await loadBriefContext('timing', { root, timeline: [{ id: 'hook', start: 0, end: 4 }, { id: 'close', start: 5, end: 9 }] });
  ok(shifted.cues.find((x) => x.id === 'close:line-1').at === 0.5, 'cue 以实际镜头起点换算，不复用陈旧 timing 段起点');

  fixture('broken', p, 'throw new Error("broken config fixture");');
  const broken = await loadTaskBrief('broken', { root });
  ok(broken.warnings.some((w) => w.code === 'BRIEF-CONTEXT-CONFIG') && broken.opening.status === 'unverified', '配置加载错误明确记录，不能静默判为已验证');
  const cueFail = brief();
  const fdir = fixture('broken-cues', cueFail);
  writeFileSync(path.join(fdir, 'audio', 'narration.json'), '{broken-json');
  const actual = await loadTaskBrief('broken-cues', { root, timeline });
  ok(!actual.ok && actual.errors.some((e) => e.code === 'BRIEF-CONTEXT-CUES') && actual.errors.some((e) => e.code === 'BRIEF-CUE-UNVERIFIED'), 'version1 进入实际renderer时间线时，cue读取失败默认升error');
  const plan = await loadTaskBrief('broken-cues', { root });
  ok(plan.ok && plan.warnings.some((e) => e.code === 'BRIEF-CUE-UNVERIFIED'), '同一version1在预生产CLI路径无实际时间线时仍可带明确warning继续');
} finally { rmSync(root, { recursive: true, force: true }); }
console.log(`\n✓ test-brief-context：${checks} 项通过`);
