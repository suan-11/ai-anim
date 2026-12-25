# 写给大模型的确定性代码动画引擎

> **这个文件是给 AI agent 看的操作契约。** 你要做的任何事——渲染一帧、做一支片子、加一个效果——都以这里写的命令和规则为准。更细的 API 参考见 [`docs/specs/`](docs/specs/)，常见效果的做法见 [`docs/pending/guides/COOKBOOK.md`](docs/pending/guides/COOKBOOK.md)。
>
> **写入判据。** 加内容前先问一句：**不写进来，会不会有人因此写错代码？** 会 → 写在这里（要短、要能一眼扫到）；不会 → 写进 `docs/`，
> 这里最多加一行带触发条件的指针。查表数据（参数全表 / 命令全集 / 目录树 / 诊断词释义）一律在 `docs/` 与 `anim help`，不进这个文件。
> 本文件只保留三样：**会改变你决策的命令**、**写错不报错的坑**、**交付前的门**。
>
> 说明：文档整理期间，体积与章节引用两个守门（`lint-agents-size`、`lint-agents-refs`）已停用，不再要求逐项检查；
> 本文件仍可能被宿主按体积截断，尽量保持精简。
>
> **⚠ 动手改代码或文档之前，先读项目纪律：[`CONTRIBUTING.md`](CONTRIBUTING.md)。**

---

## 0. 这是什么

**写代码就是做动画。** 没有图片/视频素材、没有扩散模型 —— 画面由 WebGL2 着色器与几何实时算出来，
导出时无头 Chrome 逐帧渲染、ffmpeg 编码。整个引擎只靠一条约束成立：

> **每一帧都是时间的纯函数。** `render(t)` 只依赖 `t`，不依赖上一帧、不依赖墙钟、不依赖随机。

换来四件事：任意 seek、多子帧并行求平均做真运动模糊、预览与成片逐像素一致、渲染可随时中断重来。
**违反它的写法见 §4 铁律；工作循环只有一条：改代码 → 出图 → 用 Read 看图 → 再改，别凭空想象画面。**

> **"不需要素材"≠"不能用素材"**：真 logo / 产品截图 / 照片当**一张图层**画进来
> （`comp.draw(gl, tex, ctx.out, { rect, opacity, tint })`，或直接 `ctx.text.ctx.drawImage`）——
> 对外材料里真图通常比手画更像。IO 一律在 `setup`（可 `async`）里做完，`render` 里不许有异步。
> 做法与坑：[`docs/pending/guides/COOKBOOK.md`](docs/pending/guides/COOKBOOK.md) §9。

---

## 0.5 前置必读摘要（注入被截断时，这一段要能独立成立）

**8 条铁律**（写错不报错，成片随机出错）：

1. 不用 `Math.random()` → `rng(seed)`；2. 不用 `Date.now()` → `f.t` / `f.lt`；
3. 不逐帧累积（`this.x += v*dt`）→ 位置写成 `f(t - birth)`；4. 抖帧不用 `Math.floor(t*60)` → `f.idx`；
5. 手持感不用逐帧白噪声 → `shakeSmooth(f.t, amp)`；6. 每帧先 `text.clear()`；
7. 用 `ctx.text`，不用引擎的 `text`；8. 声明了 `handlesTransition` 就必须铺整帧背景（`world: 'auto'`），否则纯黑且不报错。

**三条交付门**：`anim check`（背景 / 版面 / 卡点 / 事件密度）→ `anim still` 抽查每段中间帧并**真的看图** → `anim video` 成功（自带 ffprobe 复核）。

**五个最容易搞错的默认值**：`maxSamples` 只会**往下压**（写 64 会被夹到 24，它是提速旋钮不是加密采样）；
`fade` 是**黑掉的量**（开场淡入要写 `1 - prog(...)`）；`shake` 单位是**物理像素**；
`--only` 会把选中的段**平移到开头**（此时 `-t` 是段内时间）；`prog(t, a, b)` 的 `b` 是**结束时刻**，不是时长。

> 完整规则见 §4（铁律）/ §10（交付自检）；长清单在 [`docs/pending/workflow/DELIVERY.md`](docs/pending/workflow/DELIVERY.md)。

---

## 0.6 做一支片子：四步两停

**`check` 绿 ≠ 做完；手艺、开头与叙事均须过线。** 手艺标准见 [`docs/pending/workflow/CRAFT.md`](docs/pending/workflow/CRAFT.md)，正反标杆见 [`docs/pending/workflow/BAR.md`](docs/pending/workflow/BAR.md)。

1. **定分镜**：写 `tasks/<任务>/brief.mjs`，跑 `node scripts/anim.mjs brief <任务>`（全绿再动手）。
2. **风格帧 🛑**：只手写 **3 个关键段**（`hook` / `mechanism` / `close`）到成片质量；跑 `anim review <任务> --only …`，独立审查按 [`docs/pending/workflow/CRAFT-RUBRIC.md`](docs/pending/workflow/CRAFT-RUBRIC.md) 与 [`docs/pending/workflow/OPENING.md`](docs/pending/workflow/OPENING.md) 过线，**停下交用户确认这 3 帧**。新片须填 `brief.opening`，真实看 `opening/opening.mp4` 并填四项评分；正式出片校验当前证据。
3. **补全片 🛑**：用户点头后做其余段，跑 `anim review`、先盲看叙事四问再核对手艺（最多 3 轮）→ 出 `--draft` 交用户。
4. **定稿**：用户确认后再全渲染。

> 写场景前跑 `anim cues <任务>` 取词点与归零线；改完先跑 0.5s `node tools/scene-harness.mjs <任务>` 再开 Chrome。审查双轨：单 CLI 用同档只读子代理（`Model: "inherit"`）；多 CLI / 多 Agent 用[外审](docs/pending/workflow/INDEPENDENT-REVIEW.md)与[调度](tools/mcp/aianim/DISPATCH.md)；防返工见 [`docs/pending/workflow/CRAFT.md`](docs/pending/workflow/CRAFT.md) §8。

---

## 1. 三条命令先跑起来

```sh
npm install                                     # 第一次

node scripts/anim.mjs tasks                     # 列出所有任务（一支片子 = 一个任务）
node scripts/anim.mjs tasks --json               # 机器可读清单（1-58）：尺寸/帧率/风格/旁白/变体/时长 + schema 串
                                                 # 批量跑（queue / 变体矩阵 / 外部脚本）用它，别去 grep 配置文本
node scripts/anim.mjs shots [名字]              # 列出镜头模板（A 档镜头库）与参数
node scripts/anim.mjs still demo -t 1,6,9.5     # 出单帧 PNG（agent 主要靠这个看效果）
node scripts/anim.mjs shot  demo --from 0 --to 6   # 出短 mp4（快速看运动）
node scripts/anim.mjs video demo                # 出完整成片（默认自动运动模糊）
node scripts/anim.mjs check demo                # 体检：静态检查 + 逐段试渲染 + 亮度统计
npm run dev                                     # Remotion Studio（子包 packages/remotion，见 docs/pending/status/HANDOVER-remotion.md）
npm run dev:legacy                              # 旧引擎 Vite 预览
npm run studio                                  # 同 npm run dev
```

出图落在 `out/<任务名>/`。**渲染完立刻用 Read 打开那些 PNG 看** —— 这是唯一可靠的验证方式。

**渲染器边界（Remotion 默认 vs Legacy）**：已登记任务（`packages/remotion/registry.json`，含 `anim new`）在 `still/shot/video/check/review/verify/qa` 下**默认走 Remotion**（回旧引擎加 `--renderer legacy` 或 `ANIM_RENDERER=legacy`）；未登记旧任务或遇到 `--only`/`--variant`/`--gpu` 等不支持旗标时自动回退旧引擎（`npm run dev:legacy`）。Remotion 产物带 `.remotion` 后缀、自动封装 mix 音轨、`--segments` 避开交叠窗且可续跑。

**先草稿、后成片**：`still` 看画面后跑 `node scripts/anim.mjs video <任务> --draft --segments 10` 交用户确认；**只有用户明确说「定稿 / 出正式版 / 全渲染」才去掉 `--draft`**（长片可先 `--dry-run` 估时，别用它代草稿）。

> **前置条件**：Chrome（`playwright-core` `channel: 'chrome'`）+ ffmpeg/ffprobe（PATH 或 `ANIM_FFMPEG`/`ANIM_FFPROBE`）。旧引擎起私有 Vite + 无头 Chrome，Remotion 走 `@remotion/renderer`（受限沙箱会 `spawn EPERM` at `openSession`）。PowerShell 勿用管道接原生程序；推仓库用 `git -c core.sshCommand='"C:/Program Files/Git/usr/bin/ssh.exe"' push origin HEAD`；合他人分支前读 [`docs/pending/workflow/RULES.md`](docs/pending/workflow/RULES.md) P4。

---

## 2. 建一个新片子

讲解片走 **§0.6**（主角段手写）；配置档模板只用于辅助段 / 过渡段 / 快速试片。

> ### ★ 动手之前先决定两件事（[`docs/pending/spec/STYLE.md`](docs/pending/spec/STYLE.md) / [`docs/specs/captions.md`](docs/specs/captions.md)）
>
> **① 用哪套风格？** `style: 'paper'` 换掉整片配色/字体/母题/后处理/字幕样式，清单见 `node scripts/anim.mjs styles`；默认 `print`（按视觉效果迭代）。风格由内容决定，仅连发同题材时考虑换脸并先问用户。试色：`node scripts/anim.mjs still _style-sampler -t 1.8,6,9.6 --style paper`。
>
> **② 有旁白吗？字幕交给引擎。** `captions: true` 自动画当前句，场景里**不写字幕**，**画面只放标注**（名词/数字/单位/出处），句子交给旁白与字幕——同屏两套句子就是"两条字幕看着好迷糊"。交付前 `node tools/lint-narration-dup.mjs <任务>` 自查。

### 2.1 配置档（快速试片 / 辅助段）：只写 `task.config.mjs`

时间线里**直接写镜头模板**（`{ type: 'title', dur: 4 }`），连 `scenes/` 与 `import` 都不需要 —— 但主角段仍应手写（§0.6）。
节点字段 / 报错与完整形状见 **§3.2**；教程 [`docs/pending/guides/CONFIG-ONLY.md`](docs/pending/guides/CONFIG-ONLY.md)，可照抄示例 `tasks/example-config-only/`。

### 2.2 手写场景：`anim new` 的脚手架

模板覆盖不到的视觉只能写代码：`node scripts/anim.mjs new 我的片子` 生成
`task.config.mjs` + `scenes/title.js` + `scenes/shapes.js` + `audio/`；改这两个场景文件就能出片，
**不需要动 `src/` 里的引擎**（除非确实要加底层能力）。

> **要写多少代码？** 常见镜头是**一行**——A 档镜头库 `src/shots/` 有 29 个参数化模板（如 `title`、`chart`、`kinetic`、`device`、`morph`，全表见 `node scripts/anim.mjs shots`），
> 场景文件退化成「取模板 + 给参数」：
>
> ```js
> // tasks/<任务>/scenes/chart.js
> import { shot } from '../../../src/shots/index.js';
> export default shot('chart', { values: [0.3, 0.7, 0.95], title: '这一轮的成绩' });
> ```
>
> 有哪些模板、参数叫什么、默认值是多少：`node scripts/anim.mjs shots`（全部）、
> `node scripts/anim.mjs shots chart`（某一个的全部参数与默认值）。**参数名写错会抛错**，不会静默忽略。
> **「这一段用哪个模板」不想自己挑时**：`anim shots --pick --slot content --chars 8 --seed 7`
> —— 按条件筛 + 按权重抽，同 seed 同结果（契约见 [`docs/guides/shot-templates.md`](docs/guides/shot-templates.md)）。
> 更省事的是 §3.2 的配置档（连场景文件都不用建）；整支片子特有的母题放该任务的 `scenes/_kit.js`。

---

## 3. 一个场景长什么样

场景就是「给定时刻 t，把这一帧画进 `ctx.out`」的纯函数：

```js
// tasks/<任务>/scenes/xxx.js
import { css } from '../../../src/core/util.js';

export default {
  id: 'xxx',                       // 唯一名字，会出现在 HUD 和报错里

  setup(ctx) {                     // 只调用一次：建 shader、建几何、预计算
    this.dots = [...];             // 需要随机就用 rng(seed)，不要 Math.random
  },

  render(ctx) {
    const { f, gl, P, text, type, comp, lines } = ctx;

    gl.clear(ctx.out, [P.ink[0], P.ink[1], P.ink[2]]);   // 背景（必须整帧覆盖）

    lines.begin();                                        // 矢量图形
    lines.seg(100, 100, 800, 100, 3, P.signal);
    lines.flush(ctx.out);

    text.clear();                                         // 文字图层
    type.write('写代码，就是做动画', 100, 400, {
      size: 96, weight: 800, family: 'sans',
      color: css(P.bone),
      stagger: 0.06, from: 'up', t: f.lt,                 // 逐字上浮入场
    });
    text.upload();                                        // 引擎会在 render 之后自动合成已 upload 的 ctx.text，别再手动 comp.draw（见文末「代码已核实的修正」）

    return { bloom: 0.4, grain: 0.03 };                    // 这一帧的后处理参数（可选）
  },
};
```

时间线把场景串起来：

```js
// tasks/<任务>/task.config.mjs
import { seq, cut } from '../../src/timeline.js';
import { worldPass } from '../../src/kit/index.js';
import title from './scenes/title.js';
import shapes from './scenes/shapes.js';

// 可选但强烈推荐：全片共用的一层背景（切镜头时"世界不跳"的关键）。
// 声明了它的段（`cut(shot, { world: 'auto' })`）由**引擎**每帧先铺背景，场景不必记得调用。
export const world = (ctx) => worldPass(ctx, { grid: 60, accent: ctx.P.cyan });

export default {
  title: '我的片子',
  width: 1920, height: 1080, fps: 60, scale: 1,   // scale 0.25..4（草稿档用 0.5；legacy 下 2 = 真 4K；Remotion 的 task-eval 桥是位图放大）
  palette: {},                                    // 可覆盖调色板，如 { signal: '#00e0ff' }
  // audio: './audio/track.mp3',                  // 有音乐就能踩拍子
  // fonts: './fonts/brand.css',                  // 任务自带字体（不必去改全局 public/fonts/）
  timeline: seq([
    cut(title,  { dur: 4, world: 'auto' }),
    cut(shapes, { dur: 6, world: 'auto', params: { variant: 'grid' } }),
    cut(others, { dur: 3, overlap: 0.5, handlesTransition: true, world: 'auto' }),  // 重叠 = 转场
  ]),
};
```

---

## 3.2 配置档（B 档）：时间线里直接写镜头模板

**不写场景文件**：时间线的每一项可以直接写 `src/shots/` 的镜头模板，形状与 §2.1 那份相同
（`style` / `captions` 是任务级字段，不写在节点上）。一个任务因此可以只有 `task.config.mjs`。

**判据**（`src/timeline.js` 的 `isConfigNode()`）：节点是**对象**、`type` 是**字符串**、**没有 `scene`**。
带 `scene` 的照旧走 §3 / §3.5 那两条路。

**节点上的键分两类** —— 分错了就是报错，不会静默：

| 类别 | 键 | 说明 |
|---|---|---|
| **时间线字段** | `type` `id` `dur` `at` `overlap` `params` `post` `maxSamples` `handlesTransition` `note` `world` `worldPass` `focus` `carry` `transition` `transitionOpts` `state` `relayTo` | 同 `cut(scene, { … })` 第二个参数。`maxSamples` 是自适应子帧**上限**（8/24/72/216，只会往下压；写 64 会夹到 24），加密拖影调小 `--tol`。`world: false` 声明刻意不铺底（守门不判但照常读数）。`carry: 'morph'` 声明跨元素衔接。`transition` 转场：默认 `push`，另有 `wipe` / `iris` / `glitch` / `pixel` / `dissolve` / `mix` / `none` / `relay`（相机接力；`transitionOpts` 见 [`docs/guides/camera-and-transitions.md`](docs/guides/camera-and-transitions.md)），写错当场抛；不写保持 [`docs/pending/guides/MOTION.md`](docs/pending/guides/MOTION.md) §3.6。`state` / `relayTo` 见 §10.11.56 与 [`docs/pending/workflow/ANTI-PPT.md`](docs/pending/workflow/ANTI-PPT.md) |
| **模板参数** | **其余所有键** | 原样交给 `shot(type, { … })`；也可以显式写在 `params: { … }` 里（`params` 优先）。**没有必需参数**，每个都有默认值 |

三条硬边界：

- **`dur`**：不写 = **4 秒**；也接受秒数 / `{ beat: n }` / `{ bar: n }` / `{ vo: 'line-id' }`。**模板清单与默认值**以 `node scripts/anim.mjs shots [名字]` 为唯一权威，不在文档抄表。
- **不能混写**：配置档节点可与 `cut(场景, {…})` / `seq()` 混用，但**不能**和带 `start`/`end` 的已展开段混写（会抛错）。
- **写错就抛**（完整报错形状见 [`docs/pending/guides/CONFIG-ONLY.md`](docs/pending/guides/CONFIG-ONLY.md)）：

  ```
  tasks/<任务>/task.config.mjs 的时间线不合法：
  timeline[1] 这一段（type: "chart"）取不到镜头模板：
    镜头模板 "chart" 没有参数 "value"（大概是拼错了）。可用参数：id / values / title / sub / footer / peak
  ```

**何时回写场景**：模板只有这 29 个，要新视觉（raymarch、燃烧引线等）或自控转场/背景时回 §3 / §3.5。完整教程见 [`docs/pending/guides/CONFIG-ONLY.md`](docs/pending/guides/CONFIG-ONLY.md)；离线回归 `node tools/test-timeline-guard.mjs`。

---

## 3.5 引擎自带的镜头工具：`src/kit/`

通用件统一从 `src/kit/index.js` 取。

最省事的写法是 **`makeShot`**：镜头该有的骨架（声明 handlesTransition、画共享背景、交叠期把上一帧甩走、
一台走完全片的摄影机）全包好，场景只画前景：

```js
import { makeShot } from '../../../src/kit/index.js';

export default makeShot('chart', {
  setup(ctx) { this.bars = [...]; },                   // 可选，只调一次
  draw(ctx, { k, dx, dy, enter }) {                    // 背景：任务声明了 world（+ world: 'auto'）时已由它铺好；没声明就自己铺，否则是纯黑且不报错
    const { f, lines, text, type, P, comp, gl } = ctx;
    lines.begin();
    // …画这一段的矢量（坐标加上 dx, dy 让它从反方向落位）…
    lines.flush(ctx.out);
    text.clear();
    type.writeLine('标题', 960, 400, { anchor: 'center', size: 96, color: css(P.bone), ...enter(0.3) });
    text.upload();                                        // 引擎会在 render 之后自动合成已 upload 的 ctx.text，别再手动 comp.draw（见文末「代码已核实的修正」）
    return { bloom: 0.3, grain: 0.02 };                // 这一帧的 post（可选）
  },
});
```

`makeShot` 返回的仍是一个普通场景对象，所以**模板镜头和手写场景能混在同一条时间线里**。

| 想要 | 用什么 |
|---|---|
| 完整镜头的骨架 | `makeShot(id, { setup, draw, post })` |
| 信息段的骨架（标题/面板/出处/页脚全包，只写 `draw`） | `infoShot(...)`（`src/kit/info.js`） |
| Three.js 真网格镜头 | `makeThreeShot(...)`（见 §5.5 ③） |
| **填充面**（圆/多边形/扇环/带洞） | `lines.fillCircle` / `fillPoly` / `fillSector`（先填充后描边；角度 π/2 朝**下**） |
| **换成像方式**（半调/字符画/雕版/排线） | `instrumented(ctx, { mode, cell }, fn)`（整帧先画进离屏目标，最后一步） |
| 像素风（`pixelText` 像素字 / 块栅格 / 抖动）/ 手绘笔迹 / 零状态 GPU 粒子 | `src/kit/pixel.js` · `stroke.js` · `particles.js` |
| 带回弹的落位 | `spring(f.lt - t0)`（指数弹簧解析解） |

> **其余 20+ 条元件（面板/眉标/页脚/准星、`paperStack` 纸艺、`stickerShot`、`codeRow`、`withAlpha`/`mul`…）见 [`docs/pending/spec/KIT.md`](docs/pending/spec/KIT.md)** —— 带「写错不报错」的坑。

⚠ **`makeShot` 与镜头库模板是两条平行的路**：`src/shots/` 的模板自己就铺满整帧（自带背景），
所以别把模板塞进 `makeShot().draw()` 里 —— 那会覆盖掉 `makeShot` 铺的背景。一段里二选一，详见 [`docs/guides/shot-templates.md`](docs/guides/shot-templates.md)。

---

## 4. 铁律（违反会导致成片随机出错，而且通常不报错）

| 禁止 | 原因 | 正确做法 |
|---|---|---|
| `Math.random()` | 一帧会被拆成多个子帧乱序渲染，每子帧都调一次，结果抖动 | `rng(seed)`（`setup` 里预计算） |
| `Date.now()` / `performance.now()` | 时间只能来自 `f.t` | 用 `f.t` / `f.lt` |
| 逐帧累积状态（`this.x += v*dt`） | 子帧乱序、可任意 seek，累积值无意义 | 把位置写成**时间的函数**，例如 `x = f(t - birth)` |
| 按帧抖动用 `Math.floor(t*60)` | 一帧内所有子帧会取到不同值，出现双重曝光 | 用 `f.idx` |
| **拿逐帧白噪声当"手持"**（`shake: [(hash2(f.idx,1)-.5)*2*amp, …]`） | 60fps 下每 16.7ms 跳到新位置 = **振动**，不是手持 —— 幅度 5px 也像地震 | 用 `shakeSmooth(f.t, amp)`（`src/core/cam.js`，`t` 的平滑函数）；震屏/冲击才用 `handheld(cam, f.t, f.idx, { mode: 'grain' })` |
| 场景里不 `text.clear()` 就画 | 上一帧的字会叠上来 | 每帧开头 `text.clear()` |
| 一帧多段共存时共用 `engine.text` | 每段场景有自己的 `ctx.text`，别用引擎的 | 一律用 `ctx.text` / `ctx.type` |
| 声明了 `handlesTransition` 却不铺整帧背景 | 底是**纯黑**（仅 grain/暗角）且不报错 | 写 `cut(shot, { world: 'auto' })` 让引擎铺，或自己画全屏 Pass；`check` 会报出来 |

> **这张表已经是代码**：`tools/lib/scan-determinism.mjs` 是唯一静态表 —— `scene-harness` 与 `check` 共用（前者静态 error 拦退出码，后者只报读数）。提交前先跑 `node tools/scene-harness.mjs <任务>`。

`f` 上已经给你准备好了：`t`（整片时间）、`dt`（本帧快门时长 = 1/fps × shutter，所有子帧相同、不除以子帧数；单帧路径 = 1/fps）、`lt`（段内时间）、`p`（段内进度）、`idx`（帧号）、`seed`、`beat` / `bar` / `beatPhase`、`a`（音频特征快照）、`tin` / `tout`、`start` / `end`。

> **`tin` / `tout` 的准确含义**（容易误解）：
> `tin` = 与上一段重叠时，**本段入场进度**（0→1）。
> `tout` = 与下一段重叠时，**下一段压进来的程度**（本质是「本段被顶掉多少」）；没有重叠时恒为 0。

---

## 4.5 让片子「像一支片子」而不是幻灯片

> **Remotion 确定性红线**（写 `packages/remotion/` 组件时必守）：
> 1. 严禁 CSS `transition` / `@keyframes` / `setTimeout` / `requestAnimationFrame`，一切由 `useCurrentFrame()` + `fps` 计算；
> 2. `interpolate()` 必传 `{ extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }`；
> 3. 异步字体/数据/媒体用 `delayRender()` / `continueRender()` 包裹；
> 4. 动态时长在 `calculateMetadata` 从实测音频计算，不手猜帧数。
>
> 这四条有静态门：`node tools/lint-remotion-rules.mjs`（CI `unit:remotion-redlines`；行内豁免写 `// remotion:allow <kind>`）。

一切镜头就"跳"，**通常不是引擎问题，是剪辑设计问题**：每个场景各建背景、各写 post，一切换世界就变了。
`src/core/trans.js` 里有一套验证过的配方，四条缺一条就露馅：

1. **全片只有一层背景** —— 同一个 shader、参数**只由整片时间 `f.t` 驱动**（不是 `f.lt`）。
   于是切点两侧的背景逐像素一致：世界没变，只有前景在换。
2. **全片一台摄影机** —— `cameraPost(f.t, {…})` 交给 post 的 `zoom`/`shake`，全帧一起动，切镜头时它不会断。
3. **一个走完全片的母题** —— 一条指针 / 一道扫描线 / 一颗星。眼睛有得跟，切了也像没切。
4. **交叠期把上一帧甩走**，不是原地淡出；新内容从**反方向**落位（`enterOffset`）。

```js
import { makeTransitionKit, cameraPost, enterOffset } from '../../../src/core/trans.js';

export default {
  id: 'shot_a',
  handlesTransition: true,                     // ⚠ 不写则由引擎默认转场（push；要改写 transition: 'mix' 等）接管，见 §4 铁律
  setup(ctx) { this.tk = makeTransitionKit(ctx); this.world = /* 全片共用的背景 Pass */; },
  render(ctx) {
    const { f } = ctx;
    const k = this.tk.openFrame(ctx, this.world);   // 画背景 + 把上一帧甩走；k = 入场进度
    const [dx, dy] = enterOffset(f.t, k, 220);      // 前景从反方向落位
    // …画这一段的画面（文字/矢量坐标加上 dx, dy）…
    return cameraPost(f.t, { bloom: 0.34, grain: 0.02 });
  },
};
```

时间线上让两段重叠即可：`cut(shot_b, { dur: 6, overlap: 0.6, handlesTransition: true })`。

> ⚠ **文字量大的画面不要用交叉溶解**（若切到 `transition: 'mix'`）：两屏字叠一起会糊，默认 `push` 或自控 `transitionPass` 会把旧画面"甩走"。

**另一种更省事的"一台摄影机"**：`ctx.setXform({…})` 把整张 `ctx.out` 当一组做变换 —— 它**做不出视差**
（分层视差要把偏移乘进每层自己的坐标），是整层运镜与整层透视的入口（[`docs/guides/camera-and-transitions.md`](docs/guides/camera-and-transitions.md)）。

---

## 5. 四个主力工具

| 工具 | 用途 | 关键点 |
|---|---|---|
| `lines`（LineBatch） | 矢量图形：线、折线、圆、矩形、填充矩形、刻度 | 颜色是**线性**值 `[r,g,b]` 或 **`[r,g,b,a]`**（`a` 是真半透明叠加），可以 >1 让它发光；`fillRect` 是填充；一次 `flush` 就是一次 draw call；容量 6 万条 |
| `text` + `type` | 文字排版 | `type.write` 逐字动画；`size` 可写**语义字号** `'hero'/'h1'/'h2'/'body'/'label'/'mono'`（按风格取值、写错抛；规则见 [`docs/pending/spec/STYLE.md`](docs/pending/spec/STYLE.md) §4.1）；`type.writeLine` **按锚点写整行**（与 `write(…,{align})` 等价，两者都是整行）；`type.karaoke` 逐词同步；`type.wrap` 折行；画完必须 `text.upload()`（引擎自动合成，不要再 `comp.draw`） |
| `new Pass(gl, glsl)` | 全屏 shader：背景、扭曲、后处理式效果 | shader 里直接写 `void main(){ fragColor = ...; }`；`GLSL_COMMON` 已提供 `vUv`/`t`/`res`/`FRAG_PX`/调色板常量 `C_INK` `C_SIGNAL`…/噪声/SDF |
| `comp.draw(gl, 图层, out, opts)` | 叠图层 | `mode: 'normal'\|'add'\|'screen'\|'multiply'\|'max'`；Canvas2D 图层传 `premult: false` |

后处理参数（`return { ... }` 或 timeline 的 `post`）—— **完整全表见 [`docs/reference/post-params.md`](docs/reference/post-params.md)**
（类型 / 默认值 / 该调它的场景 / 执行顺序都在那儿）。这里只留**三条写错就不报错**的：

| 陷阱 | 正确写法 |
|---|---|
| `fade` 是**黑掉的量**，不是亮度 | 开场淡入：`fade = 1 - prog(t, 0, 1)`（写成 `fade: prog(...)` 就是整场黑） |
| `shake` 的单位是**物理像素** | `--scale 2` 下同样数值的视觉位移**减半**，要跨分辨率一致就乘 `scale`；`center` 才是逻辑像素 |
| `tonemap` 非 `'off'` 时 `shoulder` **静默失效** | 二者二选一；换 `'agx'` 一般要配 `exposure: 0.75`（ACES 配 `0.85`） |

> **泛光分界线**：只有「信号色」（火花 / 被唱到的词 / 要发光的东西）才允许超过 0.85 线性亮度；**骨白正文永远不要 bloom**。
> **抖动要平滑**：用 `shakeSmooth(f.t, amp)`（**不是**逐帧白噪声），幅度随镜头停住衰减；出片前 `node scripts/anim.mjs shake <任务>` 体检（§4 铁律第 5 条）。

### 5.5 想做真 3D 时

引擎自带**三种**"3D"。前两种**手写**、都只吃 `f.t`（**没有深度缓冲、没有场景图**）；
第三种是**真网格**（Three.js，有深度缓冲与场景图，`three` 已经在 `dependencies` 里）：

```js
// ① 解析投影 + 线段批（便宜，几何自己给）：柱子 / 走廊 / 塔 / 线框
import { camera3, project3, clipSegment, depthScale } from '../../../src/core/cam.js';
const cam = camera3({ pos: [0, 0, -2], target: [0, 0, -3], fov: 50, roll: 0.02, H });
const a = project3(cam, W, H, x0, y0, z0), b = project3(cam, W, H, x1, y1, z1);
if (clipSegment(a, b, 0.15)) lines.seg(a.x, a.y, b.x, b.y, depthScale(cam, a.w, H) * 3, P.bone);

// ② 真 raymarch（贵，几何是数学式子）：无限晶格 / 空腔 / 雕版排线
import { GLSL3D_PRE, GLSL3D_KERNELS, cam3Uniforms } from '../../../src/core/glsl3d.js';
new Pass(ctx.gl, `${GLSL3D_PRE}\n${SDF}\n${GLSL3D_KERNELS}\n${MAIN}`, cam3Uniforms(cam), { palette: ctx.P });

// ③ 真网格（Three.js）：一个镜头一行
import { makeThreeShot } from '../../../src/kit/index.js';
export default makeThreeShot('cube', {
  background: 'over',            // 'cover' 自带背景；'over' 浮在引擎背景上（配 world: 'auto'），必须 bridge.alpha
  bridge: { alpha: true },
  camera: { fov: 34, pos: [4, 3, 6], target: [0, 1, 0] },
  async setup(ctx, api) { /* THREE.Scene / 材质 / 灯光；api.palette('signal') 取**线性**色 */ },
  update(ctx, api) { api.scene.rotation.y = ctx.f.t * 0.4; },   // ⚠ 只吃 t，绝不做累积
  overlay(ctx, api) { /* 文字/引线；api.project(x,y,z) 可贴到 3D 物体上 */ },
});
```

**选哪一种**：按「画面需要什么」选，**不是**按「哪个省事 / 哪个零依赖」选 —— 三种都能出片，
选错才真的限制画面：

| 画面要什么 | 用哪一种 | 代价 / 边界 |
|---|---|---|
| 线框、柱林、走廊、塔 —— 几何你能用线给出来 | ① 解析投影 + 线段批 | **没有 z-test**，遮挡只能靠"按深度从远到近"自己排 |
| 几何本身是数学式子：无限重复晶格、圆角融合、掏空、雕版排线 | ② raymarch | 每像素几十次 SDF，出片时间会明显变长 |
| **成百上千个同样的单元**（实例化）、材质 / 光照 / 阴影、真深度真遮挡、以后要导入 `.glb` | ③ Three.js 真网格（`three` 已在 `dependencies`，**不是"最后的备选"**） | 每子帧重渲一次 + 一次全屏合成；写法和另两种一样简单（`makeThreeShot`） |

⚠ **能画出来 ≠ 好看 ≠ 一样快**：要真遮挡 / 材质光照 / 成百上千单元就用 ③，别为"手写更纯粹"硬压成 ①/②。写法、三种合成模式、坑清单见 **[`docs/pending/guides/THREE.md`](docs/pending/guides/THREE.md)**；实现 `src/core/three-bridge.js`（桥）+ `src/kit/three.js`（骨架）。

五条**写错不报错、只出错画面**的（其余规格见 [`docs/guides/3d.md`](docs/guides/3d.md)）：

* **世界坐标（三种共用）**：右手系，`+x` 右、`+y` 上、`-z` 朝屏幕里；`project3` 的 `w` 是深度（`> 0` 才在镜头前）。
  Three.js 同一套，可直接照搬。**`FRAG_PX` 的 y 向上**，与 JS 侧"逻辑像素 y 向下"**相反** —— 混了就是整个世界上下颠倒。
* **相机 uniform 一律 `cam3Uniforms(...)`**（②），别手写字段名（写错 = uniform 全 0 = 整屏白）。
* **① 的遮挡要自己做**（线段批没有 z-test）：按深度**从远到近**排（画家算法）。
  ⚠ **排序用的深度不能拿去算线宽** —— `depthScale` 是 `focal / max(1e-6, w) / H`，相机**身后**的 `w < 0`
  会被当成 1e-6 ⇒ 线宽变成几亿像素的胶囊、几条线就把整屏糊白。线宽一律用 `clipSegment()` **裁剪之后**的深度算。
* **③ 的确定性一条都不能破**：`update()` 里只写 `t` 的纯函数（`mesh.rotation.y = f.t * 0.4`），**不是** `+= 0.01`；
  随机用 `ctx.rng(seed)` 在 `setup` 里预计算。"用了 Three.js"**不是**破例的理由 —— 每个子帧都会重渲一次它。
* **整屏白 = 场景写出了 NaN / ±Inf**（引擎不报错）：`node tools/probe-raymarch.mjs` 会把两者分开数出来；
  `check` 也报「非有限值：NaN n / Inf n」。完整样本：`tasks/pdoom-lab`（①②）、`tasks/_three-lab` / `_three-calib`（③）。

---

## 6. 有音乐时

```sh
node scripts/anim.mjs analyze <任务名>            # 成品曲：生成 audio/<文件名>.analysis.json（拍子靠估计）
node scripts/anim.mjs music <任务名> [--timing]    # 自己写谱：渲染 audio/music.wav + 精确拍网格（不用估）
```

**要"给这支片子配乐"时不要去找成品曲**：写 `tasks/<任务>/music.score.mjs`（120 BPM，时刻用
`at(小节, 拍)` 算），跑 `anim music <任务> --timing`，再 `anim mix <任务> --duck-depth -8` 出混音。
谱面网格带 `grid.provenance=score`，卡点判据直接用它（不重建），所以切点必须在拍上。
**只写 `audio.music` 不给 `audio.mix` 会让成片里的旁白整个消失且不报错** —— 格式、混音参数、
三个坑见 [`docs/pending/guides/MUSIC.md`](docs/pending/guides/MUSIC.md)。

之后画面就能真的踩拍子（全表见 [`docs/specs/audio.md`](docs/specs/audio.md)）：

```js
f.beat / f.beatPhase         // 连续拍号（3.4 = 第 3 拍走 40%）/ 0→1 走向下一拍
f.a.kick / snare / hat       // 打击强度（±60ms）；f.a.rms/low/mid/high/vocal/flux = 0..1 包络
music.timeOfBeat(16)         // 第 16 拍时刻（定切点）；beatAt / nearestBeat 同理
music.hit('kick', t, 0.12)   // 衰减脉冲（撞击/闪白）；hits('kick', t-2, t) 取一段
```

有 `tasks/<任务>/rhythm.json` 时，用事件轨决定关键动作与切点，拍号供定位与读数。`render(ctx)` 从 `f.rhythm` 读当前事件，`anim rhythm <任务> --strict` 校验节奏表。接线与样片见 [节奏双轨 brief](docs/pending/spec/BRIEF-rhythm-dual-track.md) §8。

按拍编排的时间线可用 `cut(scene, { dur: { beat: 16 } })` 或 `cut(scene, { at: music.timeOfBeat(16), dur: 8 })`。`at` 和 `dur` 都接受 `{ beat: n }` / `{ bar: n }`（配置档节点上的 `at` / `dur` 同理，见 §3.2）。

### 6.5 有人讲解的片子（旁白/口播）

**镜头多长由旁白决定，不是"总时长 ÷ 段数"平摊**。引擎自带这一层（[`docs/specs/narration.md`](docs/specs/narration.md)）：

```sh
node scripts/anim.mjs say <任务> [--voice zh-CN-YunxiNeural] [--rate -6%] [--dry-run]
node scripts/anim.mjs mix <任务>          # 旁白摆位 + 给音乐做闪避 → 一条混音轨
node scripts/anim.mjs mix <任务> --sfx auto   # + 音效：每个切点一记 whoosh（库在 assets/sfx/，见 docs/pending/guides/SFX.md）；纯音乐片子也能用
node scripts/anim.mjs say <任务> --table en   # 表写到 audio/en.{timing,narration}.json，默认那份不动
                                            # → task.config 里 narration: './audio/en.narration.json'
```

> 贴平台响度靶子要**显式**：`anim mix <任务> --target streaming`（默认只报数字、不动音轨；[`docs/specs/narration.md`](docs/specs/narration.md)）。

写法（`tasks/<任务>/narration.mjs`，**旁白是唯一的时间源**）：`VOICE` / `TAIL` / `MAX_STRETCH` / `SCENES`（每段 `internal` + 逐句 `cue`）——完整字段与示例见 [`docs/specs/narration.md`](docs/specs/narration.md)。

`say` 逐句合成、**量出真实时长**、解出每段的 `stretch`/`slot`，写 `audio/timing.{json,mjs}` + `narration.json` +
`<任务>-vo.mp3` 并打印时长表；场景侧只写 `const t = f.lt / (ctx.params?.stretch ?? 1)`。
它挡住的坑：**叠句**、放慢到 `MAX_STRETCH` 还不够、没有节拍源。⚠ 旁白尾巴自带约 0.9s 静音 —— 别用文件时长。

`task.config.mjs` 里接 `audio.{music,vo,mix}` + `narration` + 用 `timing.scenes[i].slot/stretch` 定段长（`duration` 直接用生成的表）——接线示例见 [`docs/specs/narration.md`](docs/specs/narration.md)。

**词级时间戳**（"唱到哪亮哪"）：`say` 把词级时间戳写进 `narration.json` 的 `lines[].words`（整片绝对时间），
直接喂 `type.karaoke`；完整用法见 [`docs/specs/narration.md`](docs/specs/narration.md)。

没有 TTS 也能手写 `narration.lines` + `dur: { vo: 'line-id' }`（名字写错会抛错）。离线回归 `tools/test-say.mjs`。

#### 字幕：交给引擎，别自己画（[`docs/specs/captions.md`](docs/specs/captions.md)）

```js
// task.config.mjs
captions: true,                    // ← 就这一行；场景里一个字都不用写
```

引擎每帧自动画"此刻该说的那句"（含"说完再留一会儿"、逐句淡入淡出），位置来自风格包的
**字幕保留带**（`style.grid.captionBand`，默认顶部居中 y 40–104）。字幕画在**后处理之后**（信息层，不过泛光/颗粒）。

四条纪律：

1. **画面文字只放标注**（名词 / 数字 / 单位 / 出处），**不许复述旁白** —— 同屏两套完整句子就是观众说的
   "两条字幕"；交付前 `node tools/lint-narration-dup.mjs <任务>`（报到 `文件:行号`）。
2. **字幕带是保留区**：别把面板/计量条放进去 —— kit 的 `assertInBand()` 压上时警告，`check` 会打出来
   （走 `ctx.warnings`，不是 `console.warn` —— 它每帧都会发生）。
3. **别手打换行**：断行（行首禁则 / 不拆词 / 两行平衡 / 超长句不丢字）交给 `src/core/cjk.js`（[`docs/specs/captions.md`](docs/specs/captions.md) §3.5）。
4. **别做逐词高亮**（`karaoke: true` 要显式开）：字幕本身无害，**关键词突显是负效应**（出处与“96 人对照实验未核到、不再转述”的说明见 [`docs/specs/captions.md`](docs/specs/captions.md)）。

平台字幕（上传用）：`node scripts/anim.mjs subs <任务>` → `out/<任务>/*.srt|.ass`（按标点分行、目标每行 ≤16 字；无标点的超长片段不会硬拆）。
**开了 `captions: true` 就别再烧一遍 `.ass`** —— 那是两层字幕。

---

## 7. 渲染与导出

> **命令全集与每个开关的含义**：`node scripts/anim.mjs help`（一份完整清单，本文件只列会改变你决策的那些）。
> 下面没写出来的开关不是不存在，是"按默认值走就对了"。

```sh
# 看图 / 看运动
node scripts/anim.mjs still <任务> -t 1.5,2,3.25        # 单帧（逗号分隔多个时刻）
node scripts/anim.mjs still <任务> -t 6 --only chart,title   # 只加载这几段；⚠ --only 把它们**平移到时间轴开头**
                                                        #   ⇒ -t 是"段内时间"；名字写错直接报错
node scripts/anim.mjs sheet <任务> --from 0 --to 12 -n 16    # 接触表（一张图扫节奏）
node scripts/anim.mjs cuts  <任务> [--window 1.5] [--n 7]    # 切点两侧 ±1.5s（三点采样不落在切点上）
node scripts/anim.mjs shot  <任务> --from 0 --to 6 --samples 4   # 短预览 mp4（无音轨，快）

# 出片
node scripts/anim.mjs video <任务>                       # 1080p60 + 自动运动模糊 + 音轨
node scripts/anim.mjs video <任务> --segments 10         # 分块：>30 秒的片子**默认就加**
node scripts/anim.mjs video <任务> --dry-run             # 按档预估：草稿 / 成片各测 10 帧，两行分钟数
node scripts/anim.mjs video <任务> --draft --segments 10 # 草稿审片：960×540 + samples=1，改稿可复用块
node scripts/anim.mjs queue a b --segments 10 --gpu high # 睡前排队：顺序跑（并行实测更慢）、失败不中断后续

# 验收（verify 管"画面是不是这一版"，qa 管"这份文件有没有黑闪/冻结/静音"）
node scripts/anim.mjs verify <任务>     # 成片抽帧 vs 同 t 重渲，逐像素（拼接/帧数/色彩/旧版本一次查完）
node scripts/anim.mjs qa <任务>         # 纯 ffmpeg 读数：解码 / 黑场 / 静帧 / 音量（--strict 才当门）

# 画面基线 = **变更探测器**，不是"永远不许变"（docs/pending/status/BACKLOG.md §4）
#   · 保画面（bug fix / 重构 / 性能）⇒ --baseline 全绿；改画面（有意的视觉改进）⇒ --accept --note "改了什么、为什么"
node scripts/anim.mjs hashes <任务> --every 2 --save     # 首次存基线（已存在会拒绝覆盖）
node scripts/anim.mjs hashes <任务> --baseline           # 变了 ⇒ 退出码 1 + hashes-diff.png
node scripts/anim.mjs hashes <任务> --accept --note "…"

# 交付物料 / 体检
node scripts/anim.mjs cover <任务> -t 12 --title "…" [--sub "…"] [--scale 2]   # 封面：字用**引擎那套字体**
node scripts/anim.mjs film-html <任务>      # 一个 HTML 文件，双击就播（含音轨；量具 tools/probe-film-html.mjs）
node scripts/anim.mjs chapters <任务> [--min 4] [--json]   # mm:ss 章节；首段必 00:00、短段并进上一章
node scripts/anim.mjs shake <任务> [--from 0 --to 48]      # 抖动是"平滑手持"还是"逐帧振动"（有问题退出码 1）
node scripts/anim.mjs perf <任务> --from 20 --to 24 --gpu high   # 先量再定：填充重的片子差 2×
```

**分块渲染**：切点只落在段边界、避开转场；块级判断见 [`DELIVERY.md`](docs/pending/workflow/DELIVERY.md) §3（改 `tasks/` 只重渲那一块 /
改引擎地基整批 / 改 `src/kit` `src/shots` 按 import 图收窄）。**这只管「正在渲的那一支」**，不是「已交付的成片作废」。

> **交付物是哪一版渲的：`node scripts/anim.mjs stamp [<任务>]`** —— 四档 `current` / `engine-drift`（**不需要重渲**）/
> `scene-drift`（这支片子自己的文件改过）/ `missing`。戳**按内容算签名**，不是 mtime。

**⚠ 渲染期间一个文件都别写**：旧引擎（legacy）下改文件触发私有 Vite HMR 重载 → WebSocket 断流（`net::ERR_CONNECTION_REFUSED`）；Remotion 下改文件触发源码签名不匹配或混帧。
唯一被实测挡住的是 `out/**`（并发子代理先落 `out/_staging/`）。长片子用 `--segments` —— 也顺带规避「单进程推流中途卡死」。
产物守门**只盯本任务的 `tasks/<任务>` 与 `src/`**（别的任务的场景不进本页模块图）：别人在改 `tasks/city-blue` 不会删你的成片；
但改 `src/` 或本任务目录照样会当场删产物，渲染前先 `git status --porcelain tasks/<任务> src | head`。

**编码器不可用会自动兜底**：默认 `libx264`，出片前探一次（Windows 的 LGPL 构建没有它），自动退 `h264_mf` / `libopenh264`
并警告；要原配方就装 GPL 构建或用 `--vcodec` / `ANIM_VCODEC`。**4K / 竖屏都不用改场景**：`--scale 2`、`width: 1080, height: 1920`；
竖屏先读 [`LAYOUT.md`](docs/guides/portrait-and-layout.md)。出片速度与运动模糊档位见 [`PERF.md`](docs/pending/reference/PERF.md) §5.3–§5.4。

---

## 8. 遇到问题时

先跑：

```sh
node scripts/anim.mjs check <任务>
```

它会：静态扫铁律表（与 `scene-harness` 共用同一张表，配置档任务也扫）→ 逐段试渲染 → 报每段平均亮度（近乎全黑 = 没画东西）→ 打印控制台错误。

常见症状（**完整表 + 输出词释义只在 [`docs/pending/reference/DIAGNOSIS.md`](docs/pending/reference/DIAGNOSIS.md)**，这里只留最高频的）：

| 症状 | 多半是 |
|---|---|
| 整帧黑 | 没 `gl.clear(ctx.out, …)`、画到了别的目标；或用了 `--only` 但 `-t` 给的是整片时间 |
| **整屏白（四角有暗角）** | 场景写出了 **NaN / ±Inf**（两者显示完全一样）：`check` 报「非有限值」、`node tools/probe-raymarch.mjs` 分开数。头号来源是相机 uniform 全 0（`cam3Uniforms` 字段名写错）、除以 0、`pow(0, 负数)`。**单帧白、成片黑**是同一件事（多子帧累加时非有限值被丢掉） |
| **某一段的底是黑的（文字/面板都在）** | **漏了共享背景** —— `check` 的背景守门会点名；写 `cut(shot, { world: 'auto' })` |
| 文字全不见 / 是方框 | 忘了 `text.clear()` / `text.upload()`，或用成了引擎的 `text`（要用 `ctx.text`）；方框 = 任务字体没加载完或 `task.fonts` 路径不存在 |
| 整行居中/右对齐偏了 | **已修**（`align` 现在是整行对齐）—— 2026-10-24 之前逐字生效；若还偏，查是否又手算了 `x - w/2` |
| 上下颠倒 | Canvas2D 图层不用自己翻 Y，引擎在合成器里翻了 |
| 预览对但导出暗 / 导出不对 | 暗 = 读回时别用 `readLinearPixels()` 存图；不对 = 用了 `Math.random` / 逐帧累积状态 / `Math.floor(t*60)` 抖帧 |
| shader 编译失败 | 报错会带出错那行的源码；别重复声明 `vUv`/`fragColor`/`t`/`res` 这些 `GLSL_COMMON` 已提供的名字 |
| 拖影有台阶 | **先调小 `--tol`**（默认 2.5，比加 `--samples` 便宜）→ 再调小 `--shutter`；也可能是场景里有随时间连续变化的噪声（改用 `f.idx` 播种） |
| 音频解码失败 | 跑 `analyze` 生成预计算 json；或换成 mp3/m4a |
| `task.config.mjs` 报"取不到镜头模板" | 配置档节点写错了（模板名 / 参数名拼错），报错里就列了可用项，见 §3.2 |
| `video` 报「只渲染了 N/M 帧」 | 先读退出码与分类诊断（ffmpeg 提前退出 / 页面断流崩溃 / 非有限值主动停止）；常见原因之一是渲染期间写了仓库里的文件（见 §7）。长片子用 `--segments` |
| `video` 报「产物验收不通过」 | 先读分类头：**已知原因**（确定性）⇒ 照「下一步：①…」做，**别直接重跑**；**原因未知** ⇒ 看原始 `·` 行、查磁盘与 `out/` 是否被别的进程碰过。逐条见 [`docs/pending/reference/DIAGNOSIS.md`](docs/pending/reference/DIAGNOSIS.md) §1.5 |

> **看到输出里不认识的词**（`非有限值：NaN n / Inf n`、`背景守门`、`空档`、`段内亮度不均`、`压进了**字幕保留带**`…）→ 查 **[`docs/pending/reference/DIAGNOSIS.md`](docs/pending/reference/DIAGNOSIS.md)**：`输出词 / 含义 / 修法` 三列，每条带 `文件:行号` 证据（词是从代码里 grep 出来的，能反过来验证）。

---

## 9. 目录结构

> 这一节**不列文件** —— 逐文件清单必然漂移（它曾经有 90 行，且已经过期）。要精确清单：
> `tree -L 2 -I "node_modules|out|.git"`。这里只回答两个问题：**改东西去哪**、**该读哪份文档**。

**改东西去哪**：

| 要改什么 | 去哪 |
|---|---|
| 渲染一帧 / 合成 / 后处理 / 自适应运动模糊 | `src/core/`（先读 [`docs/specs/`](docs/specs/)） |
| 镜头模板（A 档，29 个） | `src/shots/`；参数：`node scripts/anim.mjs shots [名字]` |
| 写镜头的骨架与元件 | `src/kit/`（`index.js` 是统一出口：`makeShot` `makeWorldKit` `panel` …） |
| 时间线 DSL、任务加载、配置档节点判定 | `src/timeline.js`、`src/tasks.js` |
| 风格包 | `src/style/`（见 [`docs/pending/spec/STYLE.md`](docs/pending/spec/STYLE.md)） |
| 出片 CLI | `scripts/anim.mjs`；Node 侧工具在 `scripts/lib/`（**不进浏览器**） |
| 量具与离线回归 | `tools/`（`regress-all.mjs` 一条跑完；日志在 `out/_regress/`） |
| **AI 素材 / 批量视频**（本地 ComfyUI + MiniMax H3） | `tools/pipeline/batch.mjs`；MCP 封装在 [`tools/mcp/comfyui/`](tools/mcp/comfyui/)、[`tools/mcp/aianim/`](tools/mcp/aianim/) |
| 一支片子 | `tasks/<任务>/`：`task.config.mjs` + 可选 `scenes/` + `audio/` +（有旁白时）`narration.mjs` |
| 渲染产物 | `out/<任务>/`；**并发子代理的产出先落 `out/_staging/`**（渲染期只有 `out/**` 可写） |

**Prompt Cache 分层阅读约定**（保前缀命中、省输入成本）：
- **静态契约层**（`AGENTS.md` / [`docs/specs/`](docs/specs/) / [`CRAFT.md`](docs/pending/workflow/CRAFT.md) / [`RULES.md`](docs/pending/workflow/RULES.md)）：低频变动、跨会话复用；
- **专题参考层**（[`STYLE.md`](docs/pending/spec/STYLE.md) / [`THREE.md`](docs/pending/guides/THREE.md) / [`MUSIC.md`](docs/pending/guides/MUSIC.md) / [`CAPTIONS.md`](docs/specs/captions.md)）：按任务类型按需读取；
- **动态进度层**（`HANDOVER*.md` / [`BACKLOG.md`](docs/pending/status/BACKLOG.md) / [`docs/pending/archives/history/`](docs/pending/archives/history/)）：仅排期/交接时读，绝不塞进常驻提示前缀。

**模型档位与凭证红线**：脚手架/辅助段/CLI 排错用**强模型 + Low Effort**；分镜隐喻设计、主角段手写几何/GLSL 与独立审查用 **Medium/High Effort**。外部 TTS / ComfyUI / 模型 API 密钥仅通过环境变量（`ANIM_*`）注入，严禁写入 `tasks/`、`skills/`、分镜或任何入库/常驻上下文文件。

**该读哪份文档**：

| 文档 | 讲什么 |
|---|---|
| [`docs/specs/`](docs/specs/) | 引擎规格（`src/` 的地基；**改引擎之前读**） |
| [`docs/pending/guides/COOKBOOK.md`](docs/pending/guides/COOKBOOK.md) | 常见效果怎么做 —— 按「画面要什么」找做法 |
| [`docs/pending/spec/MOTIFS.md`](docs/pending/spec/MOTIFS.md) | **母题库**`src/kit/motifs/`：拆方波 / 8×8 DCT / 波形+游标 —— 同一件事只写一次 |
| [`docs/pending/generated/shots/`](docs/pending/generated/shots/) | **镜头卡索引**（按叙事功能分组，29 张；生成物：`anim shot-cards`）—— 选镜头先查这里 |
| [`docs/pending/guides/CONFIG-ONLY.md`](docs/pending/guides/CONFIG-ONLY.md) | 零代码出片（B 档，§3.2 的完整版，辅助段/试片用） |
| [`docs/pending/workflow/CRAFT.md`](docs/pending/workflow/CRAFT.md) | **讲解片画面手艺**（概念→画面 / 构图比例 / 层级 / 运动分层 / 必用能力 / 段型配方） |
| [`docs/pending/workflow/CRAFT-RUBRIC.md`](docs/pending/workflow/CRAFT-RUBRIC.md) | **独立审查者评分表**（8 维 1–5 分尺子 + 防放水规则 + 审查者派单模板） |
| [`docs/pending/workflow/BAR.md`](docs/pending/workflow/BAR.md) | **正反标杆图集**（反面样本逐处剖析 + 正面标杆代码对照） |
| [`docs/pending/spec/STYLE.md`](docs/pending/spec/STYLE.md) | 风格包与反审美疲劳（相邻两片换脸是**建议**：风格由内容决定） |
| [`docs/specs/captions.md`](docs/specs/captions.md) | 字幕层与信息分工（画面只放标注） |
| [`docs/pending/workflow/RULES.md`](docs/pending/workflow/RULES.md) | **判例式准则**（R/Q/S/C/P，每条 = 规则 + 用户原话 + 自检）—— 机器判不了的看这里 |
| [`docs/specs/layout.md`](docs/specs/layout.md) | 版面纪律与「版面守门」（一屏一个主体） |
| [`docs/pending/workflow/WAIVERS.md`](docs/pending/workflow/WAIVERS.md) | **豁免纪律**（judge+guard+reason / `check` 怎么消费 / 判据分层 floor·reflex·finish） |
| [`docs/pending/guides/MOTION.md`](docs/pending/guides/MOTION.md) | 运动规则表（什么时候用哪个、数值上限、证据分级） |
| [`docs/specs/narration.md`](docs/specs/narration.md) | 旁白 / 口播这一层（A/B/C 三档） |
| [`docs/pending/generated/CHANGES-vs-upstream.md`](docs/pending/generated/CHANGES-vs-upstream.md) | **相对上游 237e985 的全部改动**（提交/文件数以生成物头部活读数为准，按引擎·工作台·模板·风格·判据·流程分块） |
| [`docs/pending/guides/FILM-HTML.md`](docs/pending/guides/FILM-HTML.md) | **单文件播放器**（`anim film-html` → 一个 HTML，双击就播）+ OpenFilm 对照 |
| [`docs/pending/guides/SFX.md`](docs/pending/guides/SFX.md) | 音效层：从 SoundDino 取（授权/配额/记账）、`anim` 侧的接入缺口 |
| [`docs/pending/guides/THREE.md`](docs/pending/guides/THREE.md) | 第 3 种 3D：Three.js 镜头 |
| [`docs/staging/bridges.md`](docs/staging/bridges.md) | 可选外部桥：`anim ae` / `anim blender` 把时间表导出成 handoff + ExtendScript / Blender Python（离线、不渲染） |
| [`tools/pipeline/README.md`](tools/pipeline/README.md) | **提示词 → SDXL 静帧 + H3 视频 → reel + ai-anim 任务**（引擎播**帧序列**不播 mp4，见 [`docs/guides/video-plate.md`](docs/guides/video-plate.md)；`mode: 'i2v'` 才连戏） |
| [`docs/pending/reference/DIAGNOSIS.md`](docs/pending/reference/DIAGNOSIS.md) | 输出词 → 含义 → 修法（**看到不认识的诊断词就查**） |
| [`docs/pending/reference/PERF.md`](docs/pending/reference/PERF.md) | 渲染性能实测与验收口径 |
| [`docs/pending/status/HANDOVER.md`](docs/pending/status/HANDOVER.md) | **交接页**：现状 / 这轮做了什么 / 怎么验证 / 环境坑 / 欠账（新接手先读这个） |
| [`docs/pending/status/BACKLOG.md`](docs/pending/status/BACKLOG.md) | **「还没做的事」的唯一清单** —— 要动引擎先看这份 |
| [`docs/pending/workflow/TASK-STATE.md`](docs/pending/workflow/TASK-STATE.md) | 单支片子可恢复状态账本（`tasks/<任务>/STATE.md` 规范，不污染签名） |
| [`tools/eval/README.md`](tools/eval/README.md) | Prompt/Skill 爬坡微基准（10 题 6:4 Train/Test 防过拟合评测） |
| [`docs/pending/reference/REFERENCE-garden-skills.md`](docs/pending/reference/REFERENCE-garden-skills.md) | 外部 skill `motion-showreel` 的拆解：**入口照它、结构不照它**（结论 + 五条待办 1-75～1-79） |
| [`docs/pending/archives/history/`](docs/pending/archives/history/) | **归档，别当待办读**（旧索引已移入 [`docs/skipped/archives/history/README.md`](docs/skipped/archives/history/README.md)，现行入口直接看该目录） |

---

## 10. 交付前自检

> **判定细节、完整命令块、以及每条门「为什么这么判」都在 [`docs/pending/workflow/DELIVERY.md`](docs/pending/workflow/DELIVERY.md)** ——
> 这一节只留**要跑什么**与**红了怎么办**。编号（§10.11.56 之类）是外部锚点，不许删改。

1. `check <任务>`：无报错、无空档、每段不全黑、**背景守门通过**（过曝 / 单多子帧不一致 / 段内亮度不均 / 交叠段没铺底 都会报）。
2. `still` 抽查**每一段**中间帧，并**真的用 Read 看了图**（`--only` 时 `-t` 是段内时间）。
3. 有音乐的片子：节奏双轨任务按事件轨验收，按拍编排的任务查切点落拍（见 §6）。
4. `video` 出片成功（它自己 ffprobe 复核帧数）；再确认就 `verify` + `qa`。
5. 段间没有黑隙，最后一段有淡出或明确收尾。
6. 对外发声的片子：`tasks/<任务>/FACTS.md` 逐句标出处，并列出「刻意没写的东西及原因」。
7. 有旁白：`anim say` 无叠句 / 无 `MAX_STRETCH` 顶格警告、每段末句后仍有 `TAIL` 秒画面；改完先跑 `tools/test-say.mjs`。
8. **风格由内容决定**（[`docs/pending/spec/STYLE.md`](docs/pending/spec/STYLE.md)）：连着两支同题材才考虑换脸（建议不是门）。
9. 有旁白且开字幕：`captions: true` + `lint-narration-dup` **零命中** + 没有「压进字幕保留带」警告；软字幕用 `subs`，**别再烧一遍 `.ass`**。
10. **一屏一个主体**：`check` 的版面守门无 `⚠`，且场景声明了 `focus`（不声明 = 判据没跑）；`--strict` 才把 warn 当门。
11. **画面上每个数字都要有出处**：显示位里出现的字面量数字，要么 `FACTS.md` 有出处，要么写 `— figure —`；自查 `lint-fabricated-numbers`（不进退出码，得人看）。
11.5 节奏双轨查 `anim rhythm <任务> --strict` 和 `check` 的 C4/C5 读数。有旁白表的按拍任务查 `check` 的 ±30ms 卡点行。
11.5b 纯音乐片用 `tools/lint-cut-beats.mjs <任务>` 查切点离拍距离（双轨任务只报读数）；歌词片再加 `tools/lint-lyric-sync.mjs`。
11.55 **颜色在一个色系里**：`tools/lint-color-family.mjs`（主色系 ≥55% / 前二 ≥85% / 底字对比 ≥0.25）；连着发布两支再 `--compare` 判撞色系。
11.56 **别让它变成 PPT**：每段声明 `state.diff` 与 `relayTo`，跑 `tools/lint-anti-ppt.mjs`（状态差 / 接力物 / 淡出转场 / 时长 CoV / 钩子 / 匀速漂移）。
11.6 **每一秒都有东西看**：`check` 的事件密度（最长静止 ≤3.5s、稀薄窗口 ≤25%）；补**大面积持续运动**，别补 2px 游标。
11.7 提交前钩子：`tools/install-git-hooks.mjs` 装一次，`git commit` 会对改到的任务跑 `anim report`；绕过 `--no-verify`。
11.8 机器判据过了之后，人再过一遍 [`docs/pending/workflow/RULES.md`](docs/pending/workflow/RULES.md)（R/Q/S/C/P 十七条判例准则）。
12. **自检最多 3 轮**，3 轮不过就交人；发布前按双轨派独立审查（单 CLI 用同档只读子代理 `Model: "inherit"`，多 CLI 用[外部独立评审](docs/pending/workflow/INDEPENDENT-REVIEW.md)盲看当前候选），交回按时间码排序的问题清单 + 证据。
13. **豁免要留痕**：写了 `layout.allowOverlap` 或 交叠段的 `world: false`，就要有 `tasks/<任务>/waivers.json` 记录（judge + guard + reason）。`check` 报「无痕豁免」时**补记录**，不是补一句解释；收尾「判据分层」行里 **Floor 必须是 0**（reflex 请用 `--strict` 再跑一次）。读法：[`docs/pending/workflow/WAIVERS.md`](docs/pending/workflow/WAIVERS.md)。
14. **风格与手艺过线**：讲解片需跑 `anim review <任务>` 产出评审包，单 CLI 由**独立审查者**按 [`docs/pending/workflow/CRAFT-RUBRIC.md`](docs/pending/workflow/CRAFT-RUBRIC.md)（并核对叙事四问）评分过线，多 CLI 按[独立评审规章](docs/pending/workflow/INDEPENDENT-REVIEW.md)盲看并评分过线；`node tools/lint-craft.mjs <任务>` 在主角段上无发现（`anim brief` 全绿）。

### 出问题时按这个顺序查

> 症状 → 原因只有一张表：§8。完整命令块（体检 / 出图 / 引擎量具 / 出片之后）见 [`docs/pending/workflow/DELIVERY.md`](docs/pending/workflow/DELIVERY.md) §2。
---

### 代码已核实的修正（2026-12-12，读 src/ 得出，未渲染）

- 文字图层：`src/core/engine.js` 的 composite 在场景 render 之后，只要 `layer._uploaded` 为真就自动 `comp.draw` 提交。场景再手动 `comp.draw(gl, text, …)` 会合成第二次，半透明文字会叠深。本文示例已去掉手动合成；已交付场景里的手动写法仍在，视觉影响尚未量化。
- `f.dt`：多子帧路径传入 `(1/fps) × shutter`，各子帧相同，不是子帧间距；单帧路径是 `1/fps`。
- 默认转场是 `push`（`resolveTransitionMode` 的缺省值），`mix` 才是交叉溶解。
- `scale` 范围是 `0.25..4`（`src/app.js` 夹取）。
- `music.timeOfBeat(i)` 对非整数 `i` 向下取整。
- `music.hit(kind, t, halfLife)` 遍历事件时，遇到早于 `t - 8×halfLife` 的事件就 `break`；事件按时间升序时，之后更近的事件会被漏掉。要可靠的冲击脉冲，自己用 `hits()` 过滤。
- `src/kit/video.js`：`videoFrameAt` 返回纹理而不是帧号；`fit: 'cover'` 只等比放大并居中，不做裁剪，画在局部 rect 时会越界。

### 未核实（待复核，不要当结论）

- `ctx.setXform` 只保存 x/y/scale/rot/anchor/p/q，不接收 `proj`（`xformForward` 本身支持）；p/q 看起来只进了矩阵常数项、未产生透视，需出图验证。
- 手动合成与自动合成并存是否为有意的兼容设计，以及重复叠加造成的实际色差，需要渲染对比。
- 两个渲染器下 `--segments` 的裸值默认都是 15 秒（子代理读代码所得，我没有核对）。
- 以上各条都没有在浏览器渲染中验证；`node_modules` 缺失，依赖 playwright 的脚本未运行。