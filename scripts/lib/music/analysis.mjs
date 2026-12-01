// @ts-check
/**
 * **谱面自己知道自己的拍子** —— 这是配乐系统相对"拿一首成品曲去做 FFT"的核心优势。
 *
 * `anim analyze` 走的路线是：解码 → 估 tempo → 找相位 → 反推拍网格。对真实录音够用，
 * 但对**我们自己写的谱子**是多此一举：谱面里每一个音的起始时刻都是精确的，
 * 拍号、小节线、底鼓/军鼓/踩镲、段落切换全都可以直接从编译后的音符事件里读出来。
 *
 * 所以这里做的事是：
 *   ① 包络（rms/low/mid/high/vocal/flux/centroid）照旧从 PCM 里量 —— 画面要的是"响度形状"，得真算；
 *   ② 拍子/小节/打击事件/段落**用谱面覆盖**，并打上 `grid.provenance = 'score'`；
 *   ③ 形状与 `anim analyze` 写出来的 analysis.json **完全一致**（多一个 grid 字段），
 *      引擎、check、lint 都不用改读取路径。
 *
 * ⚠ 覆盖是有前提的：谱子必须自己踩在拍上（BPM 写死、音符从整数拍起）。写谱子时别用"随手给个秒数"，
 *   用 `scripts/lib/music/compose.mjs` 的 `at(bar, beat)`。
 */
import { analyzePCM } from '../../../src/core/audio-analysis.js';
import { DRUM_MAP } from './engine.mjs';

const FEATURES = ['rms', 'low', 'bass', 'mid', 'high', 'vocal', 'flux', 'centroid'];
const ANALYSIS_SR = 22050;   // 与 scripts/lib/cli/audio.mjs 一致（fps = 22050/1024）

/** 线性重采样 + 双声道下混。只喂给特征提取，不用于出声。 */
function downmixTo(channels, fromRate, toRate) {
  const [left, right] = channels;
  const n = left.length;
  const ratio = fromRate / toRate;
  const outLen = Math.floor(n / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const x = i * ratio;
    const i0 = Math.floor(x);
    const i1 = Math.min(n - 1, i0 + 1);
    const f = x - i0;
    const a = (left[i0] + (right[i0] ?? left[i0])) * 0.5;
    const b = (left[i1] + (right[i1] ?? left[i1])) * 0.5;
    out[i] = a + (b - a) * f;
  }
  return out;
}

const round3 = (v) => Math.round(v * 1000) / 1000;

/** MIDI 鼓件号 → 分析器认的三种事件。 */
function drumKind(midi) {
  if (midi === 35 || midi === 36) return 'kicks';
  if (midi === 38 || midi === 40) return 'snares';
  if (midi === 42 || midi === 44 || midi === 46) return 'hats';
  return null;
}

/** 从编译后的谱面里读出打击事件（力度归一到 0..1，与 FFT 那套同量纲）。 */
function hitsFromScore(compiled) {
  const hits = { kicks: [], snares: [], hats: [] };
  for (const track of compiled.tracks) {
    if (!track.drums) continue;
    for (const note of track.notes) {
      const kind = drumKind(note.midi);
      if (!kind) continue;
      hits[kind].push({ t: round3(note.start), s: round3(Math.min(1, note.velocity / 127)) });
    }
  }
  for (const list of Object.values(hits)) list.sort((a, b) => a.t - b.t);
  return hits;
}

/**
 * @param {{ compiled: any, channels: Float32Array[], sampleRate: number, bpm: number,
 *           sections?: Array<{t:number,name?:string}> }} input
 */
export function buildAnalysis({ compiled, channels, sampleRate, bpm, sections = [] }) {
  const mono = downmixTo(channels, sampleRate, ANALYSIS_SR);
  const a = analyzePCM(mono, ANALYSIS_SR);
  const beatSec = 60 / bpm;

  const beats = [];
  for (let i = 0; i * beatSec < a.duration - 1e-6; i++) beats.push(round3(i * beatSec));
  const downbeats = beats.filter((_, i) => i % 4 === 0);
  const hits = hitsFromScore(compiled);

  const out = {
    duration: round3(a.duration),
    fps: Math.round(a.fps * 100) / 100,
    bpm,
    // 置信度字段保留形状：check 的 "拍网格信度" 读的是 tempo.score。
    // 谱面网格是构造出来的，不是估出来的 —— 1 就是"没有估计误差"，不是"被测得很准"。
    tempo: { score: 1, precision: 1, recall: 1, source: 'score' },
    beats,
    downbeats,
    kicks: hits.kicks,
    snares: hits.snares,
    hats: hits.hats,
    sections,
    // 新增：网格出处。lint-beat-align 只认 'score' 才直接用这份网格（不再自己重建）。
    grid: { provenance: 'score', bpm, beatSec: round3(beatSec), source: 'dsh-any-audio' },
  };
  for (const key of FEATURES) out[key] = Array.from(a[key], round3);
  return out;
}
