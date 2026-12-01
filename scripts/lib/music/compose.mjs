// @ts-check
/**
 * 写谱子的最小工具集。**所有时刻都由 `at(bar, beat)` 算**，不手写秒数 ——
 * 手写 5.37 这种数字，卡点会在 30ms 判据上翻车，而且改 BPM 时全篇要重算。
 *
 * 用法（谱面文件里）：
 *   import { at, BEAT, BAR, arp, pulse, chordAt } from '../../scripts/lib/music/compose.mjs';
 *   arp(at(2, 1), ['D4','F4','A4','C5'], BEAT / 2, { repeat: 4 })
 *
 * ⚠ 音名写法与 AnyAudio 一致：D4 / F#4 / Bb2；鼓件用名字 kick / snare / hat-closed（见 DRUM_MAP）。
 */

export const BPM = 120;
export const BEAT = 60 / BPM;   // 0.5s
export const BAR = BEAT * 4;    // 2s

/** 小节 + 拍 → 绝对秒。beat 可以是小数（0.5 = 半拍）。 */
export const at = (bar, beat = 0) => Math.round((bar * BAR + beat * BEAT) * 1e6) / 1e6;

/** 绝对秒（切点比对、片尾留白时用）；等价于 at() 的秒版，但保留可读性。 */
export const sec = (t) => Math.round(t * 1e6) / 1e6;

/** 一个音符：`[起始, 时值, 音高, 力度]`（第五项可写演奏法：strum-down / strum-up）。 */
export const n = (t, dur, pitch, vel = 88, art) => (art ? [t, dur, pitch, vel, art] : [t, dur, pitch, vel]);

/**
 * 琶音：`count` 个音按 `step` 等距排开，音高在 `pitches` 里循环。
 * 尾音按 `dur`（默认 step 的 90%）收，留一点缝，听起来是"拨"而不是"糊"。
 */
export function arp(start, pitches, step, { count, dur = step * 0.9, vel = 82, accentEvery = 0, accentVel = 100 } = {}) {
  const total = count ?? pitches.length;
  const out = [];
  for (let i = 0; i < total; i++) {
    const v = accentEvery > 0 && i % accentEvery === 0 ? accentVel : vel;
    out.push(n(start + i * step, dur, pitches[i % pitches.length], v));
  }
  return out;
}

/** 同音重复（低音脉冲、时钟滴答）。 */
export function pulse(start, count, step, pitch, { dur = step * 0.7, vel = 80, every = 0, everyVel = 96 } = {}) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(n(start + i * step, dur, pitch, every > 0 && i % every === 0 ? everyVel : vel));
  return out;
}

/** 和弦长音（铺底）：`[起始, 时值, [音高...], 力度]`。 */
export const chordAt = (t, dur, pitches, vel = 60) => [t, dur, pitches, vel];

/**
 * 把一串事件按段落平移：`place(offset, notes)` → 每个音 +offset。
 * 写"同一个动机在别处再来一次"时用它，别复制粘贴一整段。
 */
export const place = (offset, notes) => notes.map((x) => [x[0] + offset, ...x.slice(1)]);

/** 打击：鼓轨专用（`drums: true` 的轨道）。 */
export const hit = (t, name, vel = 90, dur = 0.12) => n(t, dur, name, vel);
