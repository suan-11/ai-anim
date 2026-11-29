// @ts-check
/**
 * dh-clock —— Diffie–Hellman：模 17 时钟上交换公开值（7 段手写，见 brief.mjs）。
 * 时间轴用 say 反推出来的 slot/stretch（audio/timing.mjs），切点不压 BPM。
 */
import { seq, cut } from '../../src/timeline.js';
import { worldPass } from '../../src/kit/index.js';
import timing from './audio/timing.mjs';
import hook from './scenes/hook.js';
import params from './scenes/params.js';
import alice from './scenes/alice.js';
import bob from './scenes/bob.js';
import exchange from './scenes/exchange.js';
import dlog from './scenes/dlog.js';
import close from './scenes/close.js';

export const world = (ctx) => worldPass(ctx, { motif: 'auto', vignette: 0.28 });

const F = { x: 280, y: 200, w: 1360, h: 700 };
const S = (i) => timing.scenes[i];

export default {
  title: '只交换两个数字，怎么算出同一个秘密',
  width: 1920,
  height: 1080,
  fps: 30,
  scale: 1,
  style: { name: 'h-blue', grid: { pad: 120 } },
  captions: true,
  narration: './audio/narration.json',
  audio: { vo: './audio/dh-clock-vo.mp3' },
  timeline: seq([
    cut(hook, { id: 'hook', dur: S(0).slot, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'shape', 'light'] }, relayTo: 'cell-16', params: { stretch: S(0).stretch } }),
    cut(params, { id: 'params', dur: S(1).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'light'] }, relayTo: 'pointer-3', params: { stretch: S(1).stretch } }),
    cut(alice, { id: 'alice', dur: S(2).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'light'] }, relayTo: 'chip-13', params: { stretch: S(2).stretch } }),
    cut(bob, { id: 'bob', dur: S(3).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'shape'] }, relayTo: 'chips-13-15', params: { stretch: S(3).stretch } }),
    cut(exchange, { id: 'exchange', dur: S(4).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'light'] }, relayTo: 'shared-16', params: { stretch: S(4).stretch } }),
    cut(dlog, { id: 'dlog', dur: S(5).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'light'] }, relayTo: 'index-4', params: { stretch: S(5).stretch } }),
    cut(close, { id: 'close', dur: S(6).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'scale'] }, relayTo: '', params: { stretch: S(6).stretch } }),
  ]),
};
