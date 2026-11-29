// @ts-check
/**
 * gacha-prob —— 十连一张没中，概率有多小（6 段手写，见 brief.mjs）。
 *
 * 时间轴用 say 反推出来的 slot/stretch（audio/timing.mjs）。
 * 风格 h-riso：奶油纸 + 深墨双色网点套印，因此 P.ink 是纸色、P.bone 是深墨
 * （浅底风格的调色板角色与默认相反）。
 */
import { seq, cut } from '../../src/timeline.js';
import { worldPass } from '../../src/kit/index.js';
import { hexToLinear } from '../../src/core/util.js';
import timing from './audio/timing.mjs';
import hook from './scenes/hook.js';
import iid from './scenes/iid.js';
import bag from './scenes/bag.js';
import prd from './scenes/prd.js';
import compare from './scenes/compare.js';
import close from './scenes/close.js';

export const world = (ctx) => worldPass(ctx, { motif: 'auto', vignette: 0.16 });

const F = { x: 210, y: 280, w: 928, h: 494 };
const S = (i) => timing.scenes[i];

export default {
  title: '十连一张没中，概率有多小',
  width: 1920,
  height: 1080,
  fps: 30,
  scale: 1,
  style: {
    name: 'h-riso',
    grid: { pad: 136 },
    /**
     * ⚠ 风格包 `h-riso` 的 `view.paper/ink/accent` 写的是十六进制**字符串**，
     * 而 `Pass.set()` 只认数字 / 数组 / 纹理 —— 字符串会被静默跳过，uniform 保持 0，
     * 整帧于是印成黑纸黑墨（实测：亮度 0.037，只有字幕看得见）。
     * 这里用 hexToLinear 把三个色显式转成线性 RGB 再交给 view（不改 src/）。
     */
    view: {
      mode: 'halftone', cell: 4, passes: 1, amount: 0.62,
      paper: hexToLinear('#f3ecd8'),
      ink: hexToLinear('#1b2a4a'),
      accent: hexToLinear('#d0472a'),
    },
  },
  captions: true,
  narration: './audio/narration.json',
  audio: {
    vo: './audio/gacha-prob-vo.mp3',
  },
  timeline: seq([
    cut(hook, { id: 'hook', dur: S(0).slot, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'light'] }, relayTo: 'board-number', params: { stretch: S(0).stretch } }),
    cut(iid, { id: 'iid', dur: S(1).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'position'] }, relayTo: 'last-step', params: { stretch: S(1).stretch } }),
    cut(bag, { id: 'bag', dur: S(2).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['position', 'shape'] }, relayTo: 'hit-card', params: { stretch: S(2).stretch } }),
    cut(prd, { id: 'prd', dur: S(3).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'light'] }, relayTo: 'bar-10', params: { stretch: S(3).stretch } }),
    cut(compare, { id: 'compare', dur: S(4).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['shape', 'scale'] }, relayTo: 'short-bar', params: { stretch: S(4).stretch } }),
    cut(close, { id: 'close', dur: S(5).slot, overlap: 0.6, handlesTransition: true, world: 'auto', focus: F, state: { diff: ['scale', 'light'] }, relayTo: '', params: { stretch: S(5).stretch } }),
  ]),
};
