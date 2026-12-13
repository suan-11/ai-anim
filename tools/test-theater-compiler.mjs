// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { compileTheater } from '../packages/remotion/theater/compiler/compile.mjs';
import { findFrameState } from '../packages/remotion/theater/compiler/folder.mjs';
import { lintTheater } from '../packages/remotion/theater/compiler/lint.mjs';
import { DEFAULT_PACING, resolveEventFrames } from '../packages/remotion/theater/compiler/timing.mjs';
import { registerStageLogic } from '../packages/remotion/theater/stages/registry.mjs';

function baseConfig(events, extra = {}) {
  return {
    engine: 'theater',
    title: 'unit-test',
    fps: 30,
    width: 1280,
    height: 720,
    cast: {
      claude: {
        name: 'Claude',
        themeColor: '#e07a3f',
        defaultPose: 'idle',
        poses: {
          idle: './assets/chars/claude/idle.png',
          cry: './assets/chars/claude/cry.png',
        },
        voicePitch: 1.08,
      },
    },
    stages: {
      main: { kind: 'custom', config: { title: 'stage-a' } },
      alt: { kind: 'custom', config: { title: 'stage-b' } },
    },
    events,
    ...extra,
  };
}

test('timing: text estimation, explicit dur override, and vo override', () => {
  const autoRes = resolveEventFrames(
    { type: 'say', actor: 'claude', text: '只要把版本号改成 14 就好啦~' },
    { fps: 30, pacing: DEFAULT_PACING },
  );
  assert.ok(Number.isInteger(autoRes.frames));
  assert.ok(autoRes.frames >= Math.round(DEFAULT_PACING.minBeatSec * 30));
  assert.ok(autoRes.typingFrames > 0 && autoRes.typingFrames <= autoRes.frames);

  const explicitRes = resolveEventFrames(
    { type: 'say', actor: 'claude', text: '短句', dur: 2.5 },
    { fps: 30, pacing: DEFAULT_PACING },
  );
  assert.equal(explicitRes.frames, 75);

  const voRes = resolveEventFrames(
    { type: 'say', actor: 'claude', text: '配音驱动', vo: { id: 'line-01', dur: 3.2 } },
    { fps: 30, pacing: DEFAULT_PACING },
  );
  assert.equal(voRes.frames, 96);
  assert.deepEqual(voRes.voWindow, { id: 'line-01', dur: 3.2, src: undefined });

  const compiled = compileTheater(baseConfig([
    { type: 'scene', stage: 'main' },
    { type: 'say', actor: 'claude', text: '配音驱动', vo: { id: 'line-01', dur: 3.2 } },
  ]));
  assert.equal(compiled.voWindows.length, 1);
  assert.equal(compiled.voWindows[0].id, 'line-01');
  assert.ok(Math.abs((compiled.voWindows[0].end - compiled.voWindows[0].start) - 3.2) < 1e-6);
});

test('parallel & zero-duration mutations advance cleanly without dropping state', () => {
  const compiled = compileTheater(baseConfig([
    { type: 'scene', stage: 'main' },
    { type: 'actor.enter', actor: 'claude', slot: 'right', pose: 'idle' },
    { type: 'parallel', events: [] },
    {
      type: 'parallel',
      events: [
        { type: 'actor.pose', actor: 'claude', pose: 'cry', fx: 'shake' },
        { type: 'hud.set', countdownSec: 72 * 3600, perf: '1.00x', lines: 1 },
        { type: 'say', actor: 'claude', text: '测试并行', dur: 2 },
      ],
    },
  ]));

  const sayBeat = compiled.beats.find((b) => b.action.type === 'parallel' && b.frames === 60);
  assert.ok(sayBeat, 'parallel beat with 2s child should span 60 frames');
  const firstFrame = findFrameState(compiled, sayBeat.startFrame);
  assert.equal(firstFrame.state.actors.claude.pose, 'cry');
  assert.equal(firstFrame.state.actors.claude.fx, 'shake');
  assert.equal(firstFrame.state.hud.lines, 1);
  assert.equal(firstFrame.state.bubbles.claude.text, '测试并行');
});

test('stage state persists across round-trip scene switches', () => {
  registerStageLogic({
    id: 'test-counter-stage',
    initialState(cfg) {
      return { count: cfg?.start ?? 0, log: [] };
    },
    reduce(state, action) {
      if (action.type === 'tc.inc') {
        return { count: state.count + 1, log: [...state.log, action.label] };
      }
      return state;
    },
    resolveAnchor() {
      return { x: 0.2, y: 0.2, w: 0.5, h: 0.5 };
    },
  });

  const compiled = compileTheater(baseConfig(
    [
      { type: 'scene', stage: 'a' },
      { type: 'tc.inc', label: 'first', dur: 0.5 },
      { type: 'scene', stage: 'b', dur: 0.5 },
      { type: 'wait', dur: 0.5 },
      { type: 'scene', stage: 'a', dur: 0.5 },
      { type: 'tc.inc', label: 'second', dur: 0.5 },
    ],
    {
      stages: {
        a: { kind: 'test-counter-stage', config: { start: 10 } },
        b: { kind: 'custom', config: {} },
      },
    },
  ));

  const endSnap = findFrameState(compiled, compiled.durationInFrames - 1);
  assert.equal(endSnap.state.activeStageId, 'a');
  assert.equal(endSnap.state.stageStates.a.count, 12);
  assert.deepEqual(endSnap.state.stageStates.a.log, ['first', 'second']);
});

test('typing SFX is throttled (>=3 frames stride) and deterministic across compiles', () => {
  const longText = '这是一段用来测试高频打字机音效节流与确定性音高计算的超长中文台词，确保八十多个字不会在每一帧都叠加爆音并且两次编译结果完全逐字节一致没有任何随机抖动！';
  assert.ok(longText.length >= 70);
  const cfg = baseConfig([
    { type: 'scene', stage: 'main' },
    { type: 'actor.enter', actor: 'claude', slot: 'right' },
    { type: 'say', actor: 'claude', text: longText },
  ]);

  const c1 = compileTheater(cfg);
  const c2 = compileTheater(cfg);
  assert.deepEqual(c1.sfxEvents, c2.sfxEvents);

  const blips = c1.sfxEvents.filter((e) => e.id === 'type-blip');
  assert.ok(blips.length >= 5, 'should emit typing blips');
  for (let i = 1; i < blips.length; i++) {
    assert.ok(blips[i].frame - blips[i - 1].frame >= 3, `blip stride ${blips[i].frame - blips[i - 1].frame} < 3`);
    assert.ok(blips[i].rate > 0.9 && blips[i].rate < 1.3);
  }
});

test('findFrameState handles frame 0, exact beat cuts, and final frame without NaN', () => {
  const compiled = compileTheater(baseConfig([
    { type: 'chapter', kicker: 'DAY 1', title: '开篇', dur: 1.5 },
    { type: 'scene', stage: 'main' },
    { type: 'say', actor: 'claude', text: '你好', dur: 1.0 },
    { type: 'caption', text: '底部解说', dur: 1.0 },
  ]));

  const checkpoints = [
    0,
    ...compiled.beats.map((b) => b.startFrame),
    compiled.durationInFrames - 1,
  ];
  for (const frame of checkpoints) {
    const res = findFrameState(compiled, frame);
    assert.ok(res && res.state, `missing state at frame ${frame}`);
    assert.ok(!Number.isNaN(res.localP) && res.localP >= 0 && res.localP <= 1);
    assert.ok(Number.isInteger(res.localFrame) && res.localFrame >= 0);
  }
});

test('lintTheater reports missing pose file as warning and undeclared actor as error', () => {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'theater-lint-'));
  try {
    mkdirSync(path.join(tmpDir, 'assets', 'chars', 'claude'), { recursive: true });
    writeFileSync(path.join(tmpDir, 'assets', 'chars', 'claude', 'idle.png'), Buffer.from([0x89, 0x50]));

    const cfg = baseConfig([
      { type: 'scene', stage: 'main' },
      { type: 'actor.enter', actor: 'claude', pose: 'cry' }, // cry.png missing on disk -> warning
      { type: 'say', actor: 'ghost', text: '我是未声明角色' }, // undeclared actor -> error
    ]);
    const compiled = compileTheater(cfg);
    const report = lintTheater(cfg, compiled, { taskDir: tmpDir });

    assert.equal(report.ok, false);
    assert.ok(report.errors.some((e) => e.includes('ghost')), 'undeclared actor must be error');
    assert.ok(report.warnings.some((w) => w.includes('cry.png') || w.includes('cry')), 'missing pose png must be warning');
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('expired caption and bubbles auto-clear on subsequent beats', () => {
  const compiled = compileTheater(baseConfig([
    { type: 'scene', stage: 'main' },
    { type: 'caption', text: '短暂解说', dur: 1.0 },
    { type: 'say', actor: 'claude', text: '短暂气泡', dur: 1.0 },
    { type: 'cutIn', actor: 'claude', label: 'Claude', dur: 1.0 },
    { type: 'wait', dur: 1.0 },
  ]));

  const cutInBeat = compiled.beats.find((b) => b.action.type === 'cutIn');
  assert.ok(cutInBeat);
  assert.equal(cutInBeat.state.caption, null, 'expired caption must clear before cutIn');
  assert.deepEqual(cutInBeat.state.bubbles, {}, 'expired bubbles must clear before cutIn');

  const finalSnap = findFrameState(compiled, compiled.durationInFrames - 1);
  assert.equal(finalSnap.state.caption, null);
  assert.deepEqual(finalSnap.state.bubbles, {});
});

import { safeFadeInOut, safeFadeOutStart, safeMusicFadeSec } from '../packages/remotion/theater/compiler/timing.mjs';

test('nested parallel blocks preserve all mutations, tracks, and lint checks', () => {
  const compiled = compileTheater(baseConfig([
    { type: 'scene', stage: 'main' },
    { type: 'actor.enter', actor: 'claude', slot: 'right', pose: 'idle' },
    {
      type: 'parallel',
      events: [
        { type: 'caption', text: '外层解说', dur: 1.5 },
        {
          type: 'parallel',
          events: [
            { type: 'actor.pose', actor: 'claude', pose: 'cry', fx: 'petrify' },
            { type: 'say', actor: 'claude', text: '内层并行说话', vo: { id: 'nested-vo', dur: 2.0 } },
            { type: 'sfx', id: 'pop' },
            { type: 'camera.focus', anchor: 'missing-nested-anchor', zoom: 1.5, dur: 1.0 },
          ],
        },
      ],
    },
  ]));

  const pBeat = compiled.beats.find((b) => b.action.type === 'parallel');
  assert.ok(pBeat, 'nested parallel beat should exist');
  assert.equal(pBeat.frames, 60, 'nested parallel should span max child (2.0s = 60f)');
  assert.equal(pBeat.state.actors.claude.pose, 'cry');
  assert.equal(pBeat.state.actors.claude.fx, 'petrify');
  assert.equal(pBeat.state.bubbles.claude.text, '内层并行说话');
  assert.equal(compiled.voWindows.length, 1);
  assert.equal(compiled.voWindows[0].id, 'nested-vo');
  assert.ok(compiled.sfxEvents.some((e) => e.id === 'pop'));

  const lint = lintTheater(baseConfig([
    { type: 'scene', stage: 'main' },
    {
      type: 'parallel',
      events: [
        { type: 'parallel', events: [{ type: 'camera.focus', anchor: 'missing-nested-anchor', zoom: 1.5, dur: 1.0 }] },
      ],
    },
  ]), compiled);
  assert.ok(lint.warnings.some((w) => w.includes('missing-nested-anchor')), 'lint must catch nested camera.focus invalid anchor');
});

test('multi-speaker say inside parallel preserves both bubbles', () => {
  const cfg = baseConfig(
    [
      { type: 'scene', stage: 'main' },
      { type: 'actor.enter', actor: 'claude', slot: 'left' },
      { type: 'actor.enter', actor: 'doubao', slot: 'right' },
      {
        type: 'parallel',
        events: [
          { type: 'say', actor: 'claude', text: '真的吗？', dur: 1.0 },
          { type: 'say', actor: 'doubao', text: '当然！', dur: 2.0 },
        ],
      },
    ],
    {
      cast: {
        claude: { name: 'Claude', themeColor: '#e07a3f', defaultPose: 'idle', poses: {} },
        doubao: { name: '豆包', themeColor: '#eab308', defaultPose: 'idle', poses: {} },
      },
    },
  );
  const compiled = compileTheater(cfg);
  const pBeat = compiled.beats.find((b) => b.action.type === 'parallel');
  assert.ok(pBeat.state.bubbles.claude, 'first speaker bubble must be preserved');
  assert.ok(pBeat.state.bubbles.doubao, 'second speaker bubble must be preserved');
  assert.equal(pBeat.state.bubbles.claude.endFrame, pBeat.startFrame + 30);
  assert.equal(pBeat.state.bubbles.doubao.endFrame, pBeat.startFrame + 60);
});

test('short chapter/cutIn/BGM fade guards always produce strictly increasing ranges', () => {
  for (const dur of [1, 2, 4, 8, 12, 60]) {
    const fadeInOut = safeFadeInOut(dur, 8);
    assert.ok(fadeInOut.fadeInEnd > 0 || dur <= 1);
    if (dur > 1) {
      assert.ok(fadeInOut.fadeOutStart < dur, `dur=${dur}: fadeOutStart must be < dur`);
    }
    const cutStart = safeFadeOutStart(dur, 6);
    if (dur > 1) assert.ok(cutStart < dur);
  }
  const shortBgm = safeMusicFadeSec(0.8, 0.5, 0.8);
  assert.ok(shortBgm.fadeIn + shortBgm.fadeOut < 0.8, 'fadeIn + fadeOut must be < duration');
});

test('lintTheater warns on non-bundleable asset subdirectories', () => {
  const cfg = baseConfig(
    [{ type: 'scene', stage: 'main' }, { type: 'actor.enter', actor: 'claude', pose: 'idle' }],
    {
      bgm: { src: './audio/theme.mp3' },
      cast: {
        claude: { name: 'Claude', themeColor: '#e07a3f', defaultPose: 'idle', poses: { idle: './assets/claude.png' } },
      },
    },
  );
  const compiled = compileTheater(cfg);
  const report = lintTheater(cfg, compiled);
  assert.ok(report.warnings.some((w) => w.includes('assets/chars') || w.includes('./assets/claude.png')), 'should warn on non-bundleable sprite path');
  assert.ok(report.warnings.some((w) => w.includes('./audio/theme.mp3')), 'should warn on non-bundleable bgm path');
});
