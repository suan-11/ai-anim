// @ts-check
/**
 * shepard-loop —— 谢泼德音阶：声音一直在升，却永远升不到顶（6 段手写，见 brief.mjs）。
 *
 * 时间轴用 say 反推出来的 slot/stretch（audio/timing.mjs）。
 * 画面相位一律吃全片时间（`f.t`），因为音频从成片 0 秒开始播；
 * 35 秒的连续滑音原音频接两遍成 70 秒床；不要使用 shepard-steps-35s.wav（那是阶梯对照版）。
 */
import { seq, cut } from '../../src/timeline.js';
import { worldPass } from '../../src/kit/index.js';
import timing from './audio/timing.mjs';
import hook from './scenes/hook.js';
import layers from './scenes/layers.js';
import sweep from './scenes/sweep.js';
import wrap from './scenes/wrap.js';
import steps from './scenes/steps.js';
import close from './scenes/close.js';

export const world = (ctx) => worldPass(ctx, { motif: 'auto', vignette: 0.36 });

const F = { x: 300, y: 170, w: 1500, h: 780 };
const S = (i) => timing.scenes[i];

export default {
  title: '声音一直在升，却升不到顶',
  width: 1920,
  height: 1080,
  fps: 30,
  scale: 1,
  style: { name: 'mg-aurora', grid: { pad: 120 } },
  captions: true,
  narration: './audio/narration.json',
  audio: {
    music: './audio/shepard-sweep-bed-70s.wav',
    vo: './audio/shepard-loop-vo.mp3',
    mix: './audio/shepard-loop-sweep-mix.mp3',
  },
  timeline: seq([
    cut(hook, { id: 'hook', dur: S(0).slot, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'shape'] }, relayTo: 'rising-tip', params: { stretch: S(0).stretch } }),
    cut(layers, { id: 'layers', dur: S(1).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'light'] }, relayTo: 'peak-bar', params: { stretch: S(1).stretch } }),
    cut(sweep, { id: 'sweep', dur: S(2).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'light'] }, relayTo: 'bottom-bar', params: { stretch: S(2).stretch } }),
    cut(wrap, { id: 'wrap', dur: S(3).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'shape'] }, relayTo: 'phase-cursor', params: { stretch: S(3).stretch } }),
    cut(steps, { id: 'steps', dur: S(4).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'light'] }, relayTo: 'top-step', params: { stretch: S(4).stretch } }),
    cut(close, { id: 'close', dur: S(5).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'scale'] }, relayTo: '', params: { stretch: S(5).stretch } }),
  ]),
};
