// @ts-check
/**
 * 谱面 → PCM。薄薄一层：解析音源 → 编译谱面 → 交给 SoundFont 合成器。
 *
 * 为什么要单独一层：`compileScore` 管"谱子写得对不对"，`renderCompiled` 管"一次性合成"，
 * 而 `anim music` 还要在两者之间插话（时长、峰值、逐轨分轨）。这里把这条流水线定死，
 * 命令行、单测、以后别的入口都走同一条，不会各写一遍参数。
 */
import { loadSoundBank, renderCompiled, compileScore } from './engine.mjs';

/** 默认总峰值。留 3 dB 余量：混音阶段还要叠旁白、加闪避、归一化。 */
export const DEFAULT_PEAK_DB = -3;

/**
 * @param {any} score 谱面对象（AnyAudio score 格式，见 docs/guides/MUSIC.md）
 * @param {{ fontPath: string, sampleRate?: number, peakDb?: number, durationSec?: number }} opts
 */
export async function renderScore(score, opts) {
  const sampleRate = opts.sampleRate ?? 48000;
  const peakDb = opts.peakDb ?? DEFAULT_PEAK_DB;
  const compiled = compileScore(score, { sampleRate });
  const bank = await loadSoundBank(opts.fontPath);
  const rendered = await renderCompiled(compiled, {
    soundBank: bank,
    sampleRate,
    durationSec: opts.durationSec ?? compiled.durationSec,
    peakDb,
    normalize: Number.isFinite(peakDb),
  });
  return { compiled, ...rendered };
}

/**
 * 逐轨分轨：每轨单独合成一次，再乘母带的同一增益。
 *
 * 为什么乘母带增益：分轨若各自归一，听感上的平衡就变了 —— 分轨的意义正是"和成品同一平衡"。
 * @param {any} compiled
 * @param {{ fontPath: string, sampleRate?: number, masterGain?: number, durationSec?: number }} opts
 * @returns {Promise<Map<string, Float32Array[]>>}
 */
export async function renderStems(compiled, opts) {
  const sampleRate = opts.sampleRate ?? compiled.sampleRate ?? 48000;
  const bank = await loadSoundBank(opts.fontPath);
  const gain = Number.isFinite(opts.masterGain) ? opts.masterGain : 1;
  const out = new Map();
  for (const track of compiled.tracks) {
    const stem = await renderCompiled(compiled, {
      soundBank: bank,
      sampleRate,
      durationSec: opts.durationSec ?? compiled.durationSec,
      normalize: false,
      onlyTrack: track.name,
    });
    const [l, r] = stem.channels;
    if (gain !== 1) { for (let i = 0; i < l.length; i++) { l[i] *= gain; r[i] *= gain; } }
    out.set(track.name, [l, r]);
  }
  return out;
}
