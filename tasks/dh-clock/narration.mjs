// @ts-check
/** dh-clock 旁白：走 RVC 音色（tools/tts-dsvoice.mjs → dsvoice_e10）。
 *  跑法：node scripts/anim.mjs say dh-clock → node scripts/anim.mjs mix dh-clock
 */
export const VOICE = 'zh-CN-XiaoxiaoNeural';
export const RATE = '+0%';
export const TAIL = 1.0;
export const MAX_STRETCH = 1.8;
export const TTS = 'node tools/tts-dsvoice.mjs';
export const SCENES = [
  {
    id: 'hook', internal: 6,
    lines: [
      { cue: 0.3, text: '两个人当众各报一个数字，最后却算出同一个秘密。' },
    ],
  },
  {
    id: 'params', internal: 7,
    lines: [
      { cue: 0.2, text: '先看一块模十七的钟面，底数是三。' },
      { cue: 3.4, text: '每乘一次三，指针就往前走一格。' },
    ],
  },
  {
    id: 'alice', internal: 7,
    lines: [
      { cue: 0.2, text: 'Alice 的私密指数是四。' },
      { cue: 2.7, text: '从一出发连乘四次三，停在十三。' },
    ],
  },
  {
    id: 'bob', internal: 7,
    lines: [
      { cue: 0.2, text: 'Bob 的指数是六，走六步停在十五。' },
      { cue: 3.6, text: '两人只把十三和十五报出去。' },
    ],
  },
  {
    id: 'exchange', internal: 11,
    lines: [
      { cue: 0.2, text: '接下来各自换底数，再走一遍。' },
      { cue: 3.2, text: 'Alice 拿十五乘四次，Bob 拿十三乘六次。' },
      { cue: 7.6, text: '两条完全不同的路，都落在十六。' },
    ],
  },
  {
    id: 'dlog', internal: 7,
    lines: [
      { cue: 0.2, text: '旁人只看见十三和十五。' },
      { cue: 3.0, text: '想反推指数，只能把钟面一格一格试过去。' },
    ],
  },
  {
    id: 'close', internal: 6,
    lines: [
      { cue: 0.3, text: '现实里的模数有两千多位，试遍整块钟要算到宇宙尽头。' },
    ],
  },
];
