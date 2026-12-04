import { seq, cut } from '../../src/timeline.js';
import plate from './scenes/plate.js';

// 端到端管线 demo：ComfyUI 出的静帧 → assets/manifest.json → ai-anim 出片。
// 3 秒、单段、无音乐，目的是验证"真素材能进引擎"这条链路，不是一支完整的片子。
export default {
  title: 'MCP 管线 demo · ComfyUI 底图', width: 1920, height: 1080, fps: 60, scale: 1,
  style: 'flat',
  timeline: seq([cut(plate, { dur: 3 })]),
};
