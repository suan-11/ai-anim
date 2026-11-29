/**
 * shepard-loop 旁白：走 RVC 音色（tools/tts-dsvoice.mjs → dsvoice_e10）。
 * 跑法：node scripts/anim.mjs say shepard-loop
 *
 * 数字纪律：27.5 Hz / 7040 Hz / 8 层 / 7 秒 / 12 半音 / 36 毫秒 / 440 Hz 全部来自素材包 README 与 data/。
 * 时长纪律：六段合计约 40 秒，所以每段最多两句、每句 ≤ 18 字。
 */
export const VOICE = 'zh-CN-XiaoxiaoNeural';
export const RATE = '+0%';
export const TAIL = 1.0;
export const MAX_STRETCH = 1.5;
export const TTS = 'node tools/tts-dsvoice.mjs';
export const SCENES = [
  {
    id: 'hook', internal: 6,
    lines: [
      { cue: 0.3, text: '这段声音会一直往上爬。' },
      { cue: 2.9, text: '爬到一分钟，也到不了顶。' },
    ],
  },
  {
    id: 'layers', internal: 7,
    lines: [
      { cue: 0.2, text: '它其实是八个音，每层高一个八度。' },
      { cue: 3.5, text: '最响的一层在四百四十赫兹。' },
    ],
  },
  {
    id: 'sweep', internal: 8,
    lines: [
      { cue: 0.2, text: '八层一起往上滑，七秒滑完一个八度。' },
      { cue: 4.1, text: '到顶的那层归零，底下再接一层。' },
    ],
  },
  {
    id: 'wrap', internal: 7,
    lines: [
      { cue: 0.2, text: '七秒整，八层全部回到原样。' },
      { cue: 3.5, text: '所以这一轮可以原样再来。' },
    ],
  },
  {
    id: 'steps', internal: 7,
    lines: [
      { cue: 0.2, text: '切成十二个半音，就是阶梯版。' },
      { cue: 3.6, text: '边界只留三十六毫秒交叠。' },
    ],
  },
  {
    id: 'close', internal: 5,
    lines: [
      { cue: 0.3, text: '升的是位置，不变的是形状。' },
    ],
  },
];
