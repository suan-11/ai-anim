// @ts-check
/**
 * video-qa-promo —— 旁白脚本（唯一时间源）。
 * 跑法：node scripts/anim.mjs say video-qa-promo --bpm 120
 */
export const TTS = 'node tools/tts-dsvoice.mjs';
export const VOICE = 'zh-CN-XiaoxiaoNeural';
export const RATE = '+4%';
export const BPM = 120;
export const OVERLAP = 0;
export const TAIL = 0.65;
export const MAX_STRETCH = 1.8;

export const SCENES = [
  {
    id: 's01_hook',
    internal: 4.0,
    lines: [
      { cue: 0.35, text: 'AI 交片，越来越快。' },
      { cue: 2.65, text: '快，不等于能看。' },
    ],
  },
  {
    id: 's02_xray',
    internal: 4.0,
    lines: [
      { cue: 0.3, text: '这一条，能直接发吗？' },
      { cue: 2.75, text: '先别发，先扫一遍。' },
    ],
  },
  {
    id: 's03_static',
    internal: 3.0,
    lines: [
      { cue: 0.25, text: '静止超过三秒半，观众直接划走。' },
    ],
  },
  {
    id: 's04_blackflash',
    internal: 3.5,
    lines: [
      { cue: 0.15, text: '中段突然黑闪。' },
      { cue: 1.85, text: '这一帧，片尾写豁免。' },
    ],
  },
  {
    id: 's05_fakenum',
    internal: 4.0,
    lines: [
      { cue: 0.25, text: '字幕里顺手编个百分之九十九，事实表里查无此人。' },
    ],
  },
  {
    id: 's06_offbeat',
    internal: 4.0,
    lines: [
      { cue: 0.25, text: '切点不踩拍，偏出近两百毫秒，看着怎么都别扭。' },
    ],
  },
  {
    id: 's07_gate',
    internal: 3.0,
    lines: [
      { cue: 0.25, text: '问题不在渲染器，在交付前。' },
    ],
  },
  {
    id: 's08_qa_video',
    internal: 5.0,
    lines: [
      { cue: 0.25, text: '第一把刀，一次解码全身体检：黑场、静帧、运动、响度与安全区全查完。' },
    ],
  },
  {
    id: 's09_qa_rhythm',
    internal: 5.0,
    lines: [
      { cue: 0.25, text: '第二把刀，听底鼓量切点：直读时间线或自动提硬切，精确到毫秒。' },
    ],
  },
  {
    id: 's10_qa_captions',
    internal: 5.0,
    lines: [
      { cue: 0.25, text: '第三把刀，兼容八种字幕与词点格式，按语音频带揪出有字无声和有声无字。' },
    ],
  },
  {
    id: 's11_qa_facts',
    internal: 6.0,
    lines: [
      { cue: 0.25, text: '第四把刀，跨引擎抽取文案数字核对事实表，自动忽略布局参数和计数器中间帧。' },
    ],
  },
  {
    id: 's12_blind',
    internal: 5.0,
    lines: [
      { cue: 0.25, text: '第五把刀，先让不知情的隔离审片员只看两张图盲审，再揭盲核对叙事四问。' },
    ],
  },
  {
    id: 's13_govern',
    internal: 6.0,
    lines: [
      { cue: 0.25, text: '红线不可豁免，坏报告绝不假绿；风格项申诉必须写清规则与证据，抄作业不行。' },
    ],
  },
  {
    id: 's14_ci',
    internal: 5.0,
    lines: [
      { cue: 0.25, text: '零第三方依赖，不到六十 KB，纯本地运行，一条命令接进工作流和 CI。' },
    ],
  },
  {
    id: 's15_rc1_gate',
    internal: 6.0,
    lines: [
      { cue: 0.3, text: '你刚看的候选片 RC1，就是用它自己审过的：零底线问题，唯一一条黑闪豁免，正是前面留下的。' },
    ],
  },
  {
    id: 's16_rc1_blind',
    internal: 6.0,
    lines: [
      { cue: 0.3, text: '我们还真让隔离盲审员只看两张图审了一遍——连自己片子都不放水，才是真正的门禁。' },
    ],
  },
  {
    id: 's17_cta',
    internal: 6.0,
    lines: [
      { cue: 0.3, text: '卡住废片，放行好片。MIT 开源，现在就能接进你的视频工作流。' },
    ],
  },
];
