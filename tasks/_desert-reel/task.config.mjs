// 由 tools/pipeline/batch.mjs 生成 —— 先 node scripts/anim.mjs still _desert-reel 看单帧。
import { seq, cut } from '../../src/timeline.js';
import c0 from './scenes/saltflat-dawn.js';
import c1 from './scenes/road-noon.js';
import c2 from './scenes/storm-dusk.js';

export default {
  title: 'desert-reel · batch plates',
  width: 1920, height: 1080, fps: 60, scale: 1,
  style: 'flat',
  timeline: seq([
    cut(c0, { dur: 5.17 }),
    cut(c1, { dur: 5.17 }),
    cut(c2, { dur: 5.17 }),
  ]),
};
