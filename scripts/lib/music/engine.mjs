// @ts-check
/**
 * 配乐引擎的适配层：把 `dsh-any-audio`（MIT）的谱面编译器与 SoundFont 渲染器借进来。
 *
 * 为什么不自己写合成器：手搓振荡器做出来的"音乐"没有音色、没有演奏法，
 * 观众听到的是正弦波而不是乐器（这是 AnyAudio README 里那张 A/B 对照表的结论）。
 * 这里只做**一层薄适配**：解析包路径 → 动态 import 它的三个模块，谱面格式与它一致，
 * 所以同一份 `music.score.json` 既能被 `anim music` 渲染，也能贴进 AnyAudio 的剪辑台。
 *
 * 依赖（package.json）：`dsh-any-audio`（谱面编译/渲染）、`spessasynth_core`（SF2/DLS 合成）。
 * 版本锁在 ^0.5.2：升级前先跑 `node tools/test-music.mjs`（有它自己的断言）。
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);

/** 包根目录（解析失败 = 没装依赖，报错了要能看懂该装什么）。 */
export function engineDir() {
  try {
    return path.dirname(require.resolve('dsh-any-audio/package.json'));
  } catch {
    throw new Error('没装 dsh-any-audio —— 在仓库根跑 npm install（配乐渲染要用它的谱面编译器与 SoundFont 合成器）');
  }
}

const load = (file) => import(pathToFileURL(path.join(engineDir(), 'src', 'audio', file)).href);

export const { compileScore, INSTRUMENTS, DRUM_MAP, ScoreError } = await load('score.js');
export const { loadSoundBank, renderCompiled, listPresets } = await load('synth.js');
export const { encodeWav, peakOf, rmsOf, toDb } = await load('wav.js');
