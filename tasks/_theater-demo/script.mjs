// @ts-check
/**
 * 20 秒端到端验证样片剧本：演示章节黑卡、桌面端 UI、镜头聚焦、报错瀑布、横版走廊、斜切登场卡、小黑板、石化与 TSX 逃生舱。
 */
export const events = [
  // 0.0s - 1.5s: 章节黑卡
  { id: 'ch1', type: 'chapter', kicker: 'DAY 1 · 72:00:00', title: '72 小时重写 Linux', dur: 1.5 },

  // 1.5s: 切到桌面端 App 舞台 + 开启 HUD + Claude 登场
  { type: 'scene', stage: 'app', transition: 'cut' },
  { type: 'hud.set', countdownSec: 72 * 3600, perf: '— / 2.00×', lines: 1, targetLines: 30_000_000 },
  { type: 'actor.enter', actor: 'claude', slot: 'bottom-right', pose: 'idle', dur: 0.4 },

  // 1.9s - 4.1s: 老板下需求 + Claude 震惊思考
  {
    type: 'app.userMsg',
    sessionTitle: '重写 Linux',
    text: '从内核开始写一个比 Linux 快一倍的系统，3 天完成，方案你定！',
    dur: 2.0,
  },
  {
    type: 'parallel',
    events: [
      { type: 'actor.pose', actor: 'claude', pose: 'shocked', fx: 'shake' },
      { type: 'actor.emote', actor: 'claude', emote: 'sweat' },
      {
        type: 'app.think',
        title: '思考中…',
        lines: ['Linux 有 3000 万行代码、三十年、上万名开发者。', '而且只有 3 天。', '这不可能！'],
        highlight: '这不可能',
        dur: 2.0,
      },
    ],
  },

  // 5.9s - 8.0s: 强行开机编译 -> TRIPLE FAULT + 报错瀑布（错开 Claude 脸部与底部输入栏）
  {
    type: 'parallel',
    events: [
      { type: 'app.bash', cmd: 'qemu-system-x86_64 -kernel claude.bin', status: 'error', banner: 'TRIPLE FAULT', retries: 16, dur: 2.1 },
      { type: 'camera.shake', amp: 14, dur: 0.5 },
      { type: 'prop.show', id: 'errs', kind: 'errorStorm', props: { count: 14, right: 245, bottom: 135 }, dur: 2.1 },
      { type: 'caption', text: 'TRIPLE FAULT = 一开机就崩了', dur: 2.1 },
    ],
  },

  // 8.0s - 10.0s: 镜头推近模型下拉菜单 -> 保持展开展示菜单再切换模型
  { type: 'prop.hide', id: 'errs' },
  {
    type: 'parallel',
    events: [
      { type: 'camera.focus', anchor: 'modelMenu', zoom: 1.5, dur: 1.0 },
      { type: 'app.openMenu', open: true, dur: 1.0 },
      { type: 'app.cursorMove', anchor: 'modelMenu', dur: 0.8 },
    ],
  },
  {
    type: 'parallel',
    events: [
      { type: 'app.cursorClick', dur: 0.35 },
      { type: 'app.selectModel', model: 'Haiku 5.5', dur: 0.8 },
      { type: 'caption', text: '摇不动了，决定出门求助友商！', dur: 0.9 },
    ],
  },

  // 10.0s - 12.6s: 滑屏进入横版走廊，走到豆包门前敲门
  { type: 'scene', stage: 'corridor', transition: 'slide', dur: 0.45 },
  { type: 'actor.enter', actor: 'claude', pos: [0.32, 0.64], pose: 'idle', facing: 'right', dur: 0.3 },
  { type: 'corridor.walkTo', actor: 'claude', door: 'doubao', dur: 1.3 },
  { type: 'corridor.knock', actor: 'claude', door: 'doubao', text: '咚咚咚', dur: 0.75 },

  // 12.8s - 14.2s: 豆包全屏斜切登场卡
  { type: 'cutIn', actor: 'doubao', label: '豆包', accentColor: '#eab308', dur: 1.35 },

  // 14.2s - 19.2s: 豆包开门 + 小黑板神级公式 + Claude 石化 + TSX 逃生舱盖章 + 撒花
  { type: 'corridor.openDoor', door: 'doubao', occupant: 'doubao', dur: 0.4 },
  { type: 'actor.enter', actor: 'doubao', pos: [0.47, 0.64], pose: 'smug', facing: 'left', dur: 0.35 },
  {
    type: 'parallel',
    events: [
      {
        type: 'prop.show',
        id: 'board',
        kind: 'chalkboard',
        props: {
          title: '豆包 · 性能优化定理',
          lines: ['Linux 7.0', 'Linux 7.0 × 2 = Linux 14.0 ✓'],
          x: '62%',
          y: '18%',
        },
        dur: 2.2,
      },
      { type: 'say', actor: 'doubao', text: '只要把版本号改成 14 就好啦~', dur: 2.2 },
    ],
  },
  {
    type: 'parallel',
    events: [
      { type: 'actor.pose', actor: 'claude', pose: 'cry', fx: 'petrify' },
      { type: 'actor.emote', actor: 'claude', emote: 'question' },
      { type: 'prop.show', id: 'stamp', custom: 'DemoStamp', props: { text: '方案已采纳 ✓' }, dur: 2.0 },
      { type: 'prop.show', id: 'party', kind: 'confetti', props: { count: 44 }, dur: 2.0 },
      { type: 'caption', text: '（引擎端到端验证：双舞台 · 命名锚点 · 道具 · 逃生舱 · 离线混音）', dur: 2.0 },
    ],
  },
];
