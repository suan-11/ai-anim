#!/usr/bin/env node
/**
 * 配乐系统的离线回归（不需要 GPU / Chrome / 音源）。
 *
 * 测三件"写错了不报错、只听得出不对"的事：
 *   ① 切点离拍：120 BPM 下 5 / 12 / 27 / 36 秒必须正好是整数拍；
 *   ② `--timing` 的旁白摆位：逐句 wav 按顺序对到 line，offset = 绝对时刻 − 段起点；
 *   ③ 谱面网格：`buildAnalysis` 写出来的 beats/downbeats/grid 是**构造的**（provenance=score），
 *      打击事件从鼓轨音符来、段落从 cues 来 —— 不是 FFT 估的。
 *
 * 跑：node tools/test-music.mjs
 */
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildTiming, cueOffsets } from '../scripts/lib/music/run.mjs';
import { buildAnalysis } from '../scripts/lib/music/analysis.mjs';

let failures = 0;
function case_(name, fn) {
  try { fn(); console.log('✓ ' + name); } catch (err) { failures++; console.error('✗ ' + name + '\n  ' + String(err.message).split('\n').join('\n  ')); }
}

/* ① 切点离拍 */
case_('120 BPM：5/12/27/36 秒都在拍上（0ms）', () => {
  const cues = [5, 12, 27, 36].map((at, i) => ({ id: 'c' + i, at }));
  const rows = cueOffsets(cues, 120);
  for (const r of rows) assert.equal(r.offMs, 0, r.id + ' 偏了 ' + r.offMs + 'ms');
  assert.deepEqual(rows.map((r) => r.beats), [10, 24, 54, 72]);
});

case_('切点不在拍上时报得出来（不是静默四舍五入）', () => {
  const rows = cueOffsets([{ id: 'off', at: 5.1 }], 120);
  assert.equal(rows[0].offMs, 100);
  assert.equal(rows[0].beats, 10);
});

/* ② 旁白摆位 */
case_('--timing：逐句 wav 顺序对上 line，offset 相对段起点', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'anim-music-'));
  try {
    mkdirSync(path.join(dir, 'audio'), { recursive: true });
    writeFileSync(path.join(dir, 'audio', '01-01.wav'), '');
    writeFileSync(path.join(dir, 'audio', '01-02.wav'), '');
    const narration = { lines: [{ id: 'a', start: 0.35, dur: 2.2 }, { id: 'b', start: 5.4, dur: 1.5 }] };
    const cues = [{ id: 's1', at: 0 }, { id: 's2', at: 5 }, { id: 's3', at: 10 }];
    const timing = buildTiming({ narration, taskDir: dir, cues, duration: 12 });
    assert.equal(timing.total, 12);
    assert.equal(timing.scenes.length, 3);
    assert.equal(timing.scenes[0].lines[0].file, 'audio/01-01.wav');
    assert.equal(timing.scenes[0].lines[0].offset, 0.35);
    assert.equal(timing.scenes[1].lines[0].file, 'audio/01-02.wav');
    assert.equal(timing.scenes[1].lines[0].offset, 0.4);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

case_('--timing：wav 数对不上就抛（不许错位摆）', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'anim-music-'));
  try {
    mkdirSync(path.join(dir, 'audio'), { recursive: true });
    writeFileSync(path.join(dir, 'audio', '01-01.wav'), '');
    assert.throws(
      () => buildTiming({ narration: { lines: [{ id: 'a', start: 0.1 }, { id: 'b', start: 5.1 }] }, taskDir: dir, cues: [{ id: 's1', at: 0 }, { id: 's2', at: 5 }], duration: 10 }),
      /对不上/,
    );
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/* ③ 谱面网格 */
case_('analysis：拍子/小节/鼓点/段落都来自谱面，包络来自 PCM', () => {
  const sampleRate = 22050;
  const n = sampleRate * 4;
  const left = new Float32Array(n);
  for (let i = 0; i < n; i++) left[i] = Math.sin(2 * Math.PI * 220 * i / sampleRate) * 0.3;
  const compiled = {
    tracks: [{
      name: 'perc', drums: true,
      notes: [{ start: 0, duration: 0.1, midi: 36, velocity: 100 }, { start: 0.5, duration: 0.1, midi: 38, velocity: 80 }],
    }],
  };
  const a = buildAnalysis({ compiled, channels: [left, left], sampleRate, bpm: 120, sections: [{ t: 0, name: 'a' }, { t: 2, name: 'b' }] });
  assert.equal(a.bpm, 120);
  assert.equal(a.grid.provenance, 'score');
  assert.equal(a.grid.beatSec, 0.5);
  assert.deepEqual(a.beats.slice(0, 4), [0, 0.5, 1, 1.5]);
  assert.deepEqual(a.downbeats.slice(0, 2), [0, 2]);
  assert.deepEqual(a.kicks, [{ t: 0, s: 0.787 }]);
  assert.deepEqual(a.snares, [{ t: 0.5, s: 0.63 }]);
  assert.equal(a.sections.length, 2);
  assert.equal(a.rms.length > 10, true);
  assert.equal(a.tempo.score, 1);
});

if (failures) { console.error('\n' + failures + ' 项没过'); process.exit(1); }
console.log('\n全部通过');
