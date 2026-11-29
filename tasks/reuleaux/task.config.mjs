// @ts-check
/**
 * reuleaux —— 三角形，也能当轮子（6 段全手写，见 brief.mjs）。
 *
 * 时间轴用 say 反推出来的 slot/stretch（audio/timing.mjs）。
 * 风格 paper：米白纸面 + 墨线，因此 P.ink 是纸色、P.bone 是墨色（浅底风格的调色板角色与默认相反）。
 */
import { seq, cut } from '../../src/timeline.js';
import { worldPass } from '../../src/kit/index.js';
import timing from './audio/timing.mjs';
import hook from './scenes/hook.js';
import width from './scenes/width.js';
import roll from './scenes/roll.js';
import square from './scenes/square.js';
import drill from './scenes/drill.js';
import close from './scenes/close.js';

export const world = (ctx) => worldPass(ctx, { motif: 'auto', vignette: 0.12 });

const F = { x: 96, y: 180, w: 1150, h: 830 };
const S = (i) => timing.scenes[i];

export default {
  title: '三角形，也能当轮子',
  width: 1920,
  height: 1080,
  fps: 30,
  scale: 1,
  style: { name: 'paper', grid: { pad: 140 } },
  captions: true,
  narration: './audio/narration.json',
  audio: { vo: './audio/reuleaux-vo.mp3' },
  timeline: seq([
    cut(hook, { id: 'hook', dur: S(0).slot, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'shape'] }, relayTo: 'board-edge', params: { stretch: S(0).stretch } }),
    cut(width, { id: 'width', dur: S(1).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'light'] }, relayTo: 'caliper', params: { stretch: S(1).stretch } }),
    cut(roll, { id: 'roll', dur: S(2).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'shape'] }, relayTo: 'height-curve', params: { stretch: S(2).stretch } }),
    cut(square, { id: 'square', dur: S(3).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'scale'] }, relayTo: 'sweep-area', params: { stretch: S(3).stretch } }),
    cut(drill, { id: 'drill', dur: S(4).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'light'] }, relayTo: 'drill-path', params: { stretch: S(4).stretch } }),
    cut(close, { id: 'close', dur: S(5).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['scale', 'light'] }, relayTo: '', params: { stretch: S(5).stretch } }),
  ]),
};
