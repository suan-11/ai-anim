/**
 * gacha-prob 旁白：走 RVC 音色（tools/tts-dsvoice.mjs → dsvoice_e10）。
 * 跑法：node scripts/anim.mjs say gacha-prob
 *
 * ⚠ 口径纪律（2026-11-29 重写，起因：用户「整片下来不知道在讲什么」）：
 *   全片**只用一种起点**——素材包 README 的「本轮起点」列：
 *     独立 = 10.7374% · 固定袋新袋第一张 = 0% · PRD 计数重置后 = 1.9491%
 *   「长期序列随机起点」那一列（2.2815% / 0.6082%）整片不讲：它是另一个问题，
 *   混进来观众就得在脑子里换三次尺子，这是上一版听不懂的根因。
 * 结构纪律：旁白里必须出现「规则一 / 规则二 / 规则三」，与右栏记分板的三行一一对应。
 */
export const VOICE = 'zh-CN-XiaoxiaoNeural';
export const RATE = '+0%';
export const TAIL = 1.1;
export const MAX_STRETCH = 1.5;
export const TTS = 'node tools/tts-dsvoice.mjs';
export const SCENES = [
  {
    id: 'hook', internal: 7,
    lines: [
      { cue: 0.3, text: '十连，一张都没中。' },
      { cue: 2.6, text: '命中率两成，为什么全空？' },
    ],
  },
  {
    id: 'iid', internal: 12,
    lines: [
      { cue: 0.2, text: '规则一，每次都是独立抽取。' },
      { cue: 3.6, text: '十次都不中，百分之十点七。' },
    ],
  },
  {
    id: 'bag', internal: 13,
    lines: [
      { cue: 0.2, text: '规则二，一副十张的袋。' },
      { cue: 3.2, text: '两张中奖，抽完才补新袋。' },
      { cue: 7.2, text: '新袋的十抽，必定有两张中。' },
    ],
  },
  {
    id: 'prd', internal: 13,
    lines: [
      { cue: 0.2, text: '规则三，概率随次数上涨。' },
      { cue: 3.9, text: '首抽五点五七，第十抽五十五点七。' },
      { cue: 8.4, text: '第十八抽必出，但全空仍有可能。' },
    ],
  },
  {
    id: 'compare', internal: 11,
    lines: [
      { cue: 0.2, text: '三条规则，都从这一轮开始算。' },
      { cue: 4.2, text: '十点七四、零、一点九五。' },
    ],
  },
  {
    id: 'close', internal: 8,
    lines: [
      { cue: 0.5, text: '两成没变，变的是规则。' },
    ],
  },
];
