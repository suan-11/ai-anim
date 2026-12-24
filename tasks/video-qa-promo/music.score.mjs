// @ts-check
/**
 * video-qa-promo —— 120 BPM 原创配乐谱面（1 拍 = 0.5s）。
 * 运行：
 *   node scripts/anim.mjs music video-qa-promo   （不传 --timing，保留 anim say 的 timing.json）
 *   node scripts/anim.mjs mix video-qa-promo --duck-depth -9 --target streaming
 */
import { at, BEAT, BPM, n, chordAt, hit } from '../../scripts/lib/music/compose.mjs';
import timing from './audio/timing.mjs';

export const cues = timing.scenes.map(({ id, start, slot }) => ({ id, at: start, dur: slot }));

const s04 = timing.scenes.find((s) => s.id === 's04_blackflash');
const s07 = timing.scenes.find((s) => s.id === 's07_gate');
const s15 = timing.scenes.find((s) => s.id === 's15_rc1_gate');

// s04_blackflash 黑闪窗口（动态取第 1 句结尾与第 2 句开头的中点 0.52s）只留极低频 sub，避开 300-3400Hz 语音频带
const s04L0End = s04?.lines?.[0] ? s04.lines[0].start + s04.lines[0].dur : 18.76;
const s04L1Start = s04?.lines?.[1] ? s04.lines[1].start : s04L0End + 0.6;
const blackMid = (s04L0End + s04L1Start) / 2;
const blackStart = blackMid - 0.27;
const blackEnd = blackMid + 0.27;
const gateDropTime = s07 ? s07.start + 0.5 : 34.5;
const selfProofStart = s15 ? s15.start : 98.0;

const ROOTS = [
  ['D3', 'A3', 'E4'],
  ['B2', 'F#3', 'D4'],
  ['G2', 'D3', 'B3'],
  ['A2', 'E3', 'C#4'],
];
const BELL_TOP = ['A4', 'F#4', 'G4', 'E4'];

const keys = [];
const pluck = [];
const bells = [];
const drums = [];

const totalBars = Math.ceil(timing.total / (BEAT * 4));
for (let bar = 0; bar < totalBars; bar++) {
  const chord = ROOTS[Math.floor(bar / 2) % ROOTS.length];
  const barStart = at(bar, 0);
  if (barStart >= timing.total - 0.5) break;

  const isResolve = bar === totalBars - 1;
  const inBlack = barStart >= blackStart - 1.5 && barStart <= blackEnd;
  const inSelfProof = barStart >= selfProofStart && !isResolve;

  if (!inBlack) {
    keys.push(chordAt(barStart, isResolve ? Math.max(0.8, timing.total - barStart - 0.3) : 1.5, chord, inSelfProof ? 48 : 56));
  }

  if (!isResolve && !inBlack) {
    for (const b of [0.5, 1.5, 2.5, 3.5]) {
      const t = at(bar, b);
      if (t >= blackStart - 0.1 && t <= blackEnd + 0.1) continue;
      if (t < timing.total - 0.6 && !inSelfProof) {
        pluck.push(n(t, 0.12, chord[b < 2 ? 1 : 2], 44));
      }
    }
  }

  if (!isResolve) {
    for (let b = 0; b < 4; b++) {
      const t = at(bar, b);
      if (t >= timing.total - 0.5) break;
      // 转折前停半拍
      if (Math.abs(t - gateDropTime) < 0.2) continue;
      if (t >= blackStart - 0.05 && t <= blackEnd + 0.05) {
        if (b === 0 || b === 2) drums.push(hit(t, 'kick', 68));
        continue;
      }
      if (b === 0 || b === 2) drums.push(hit(t, 'kick', bar % 2 === 0 && b === 0 ? 82 : 70));
      else if (!inSelfProof) drums.push(hit(t, 'hat-closed', 36));
    }
  }

  if (bar % 2 === 0 && !isResolve && !inBlack && !inSelfProof) {
    const pitch = BELL_TOP[(bar / 2) % BELL_TOP.length];
    bells.push(n(at(bar, 0), 0.32, pitch, 52));
  }
}

// 每个镜头切点打一记清晰的低音重音
for (const s of timing.scenes) {
  if (s.start > 0.1 && s.start < timing.total - 0.8) {
    drums.push(hit(s.start, 'kick', 84));
  }
}

export default {
  title: 'video-qa-promo',
  bpm: BPM,
  durationSec: timing.total,
  effects: { reverb: 0.18 },
  tracks: [
    { name: 'bed-keys', instrument: 'electric-piano', gainDb: -12, pan: -0.10, notes: keys },
    { name: 'grid-pluck', instrument: 'muted-guitar', gainDb: -15, pan: 0.12, notes: pluck },
    { name: 'pin-bell', instrument: 'vibraphone', gainDb: -13, pan: 0.06, notes: bells },
    { name: 'perc', instrument: 'kit', drums: true, gainDb: -11, notes: drums },
  ],
};
