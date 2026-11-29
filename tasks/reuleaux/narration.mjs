/**
 * reuleaux 旁白：走 RVC 音色（tools/tts-dsvoice.mjs → dsvoice_e10）。
 * 跑法：node scripts/anim.mjs say reuleaux
 *
 * 数字纪律：1.000 / 3.1416 w / 0.4226–0.5774 / 98.77% / 0.0774 w 全部来自
 * assets/reuleaux-triangle-assets 的 README 与 geometry.mjs（未自行计算新数字）。
 * 时长纪律：六段合计约 62 秒，每段最多三句、每句 ≤ 18 字。
 */
export const VOICE = 'zh-CN-XiaoxiaoNeural';
export const RATE = '+0%';
export const TAIL = 1.1;
export const MAX_STRETCH = 1.5;
export const TTS = 'node tools/tts-dsvoice.mjs';
export const SCENES = [
  {
    id: 'hook', internal: 8,
    lines: [
      { cue: 0.3, text: '三角形当轮子，推着一块板。' },
      { cue: 3.0, text: '板是平的，水也没有洒。' },
    ],
  },
  {
    id: 'width', internal: 13,
    lines: [
      { cue: 0.75, text: '它不是随便画的三角形。' },
      { cue: 3.2, text: '三个顶点当圆心，边长当半径。' },
      { cue: 8.2, text: '从哪个方向量，宽度都一样。' },
    ],
  },
  {
    id: 'roll', internal: 12,
    lines: [
      { cue: 0.75, text: '滚一整圈，前进三点一四一六个宽。' },
      { cue: 5.2, text: '跟同宽的圆，走一样远。' },
      { cue: 8.0, text: '只是轮心在起伏，板没有。' },
    ],
  },
  {
    id: 'square', internal: 13,
    lines: [
      { cue: 0.75, text: '把它放进方框里转。' },
      { cue: 3.4, text: '四条边，始终同时贴着它。' },
      { cue: 7.4, text: '扫过方框百分之九十八点七七。' },
    ],
  },
  {
    id: 'drill', internal: 11,
    lines: [
      { cue: 0.75, text: '但轮心必须走一条小环路。' },
      { cue: 4.0, text: '方孔钻头，就是这么转的。' },
    ],
  },
  {
    id: 'close', internal: 8,
    lines: [
      { cue: 0.8, text: '能钻方孔，靠的是等宽。' },
    ],
  },
];
