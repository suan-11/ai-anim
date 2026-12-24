---
name: ai-anim
description: 用代码做确定性动画/视频（WebGL2 + 无头 Chrome + ffmpeg）。写 JS 场景或时间线模板 → 出 PNG/mp4，预览与成片逐像素一致；带一整套机器判据（卡点 / 事件密度 / 版面 / 调色板 / 字幕重复 / 编造数字）。
---

# ai-anim

**写代码就是做动画。** 每一帧都是 `t` 的纯函数：可任意 seek、可多子帧求平均做真运动模糊、
预览与成片逐像素一致。没有素材依赖，也没有扩散模型。

## 先跑三条命令

```sh
npm install
node scripts/anim.mjs tasks            # 有哪些片子
node scripts/anim.mjs still demo -t 3  # 出一帧 PNG 看效果（agent 的主要验证手段）
node scripts/anim.mjs video demo       # 出成片（先用 --draft 审节奏，定稿再全渲染）
```

## 做一支新片子（四步两停）

**`check` 绿 ≠ 做完；按评分表过线才算。** 手艺标准见 `docs/workflow/CRAFT.md`，正反标杆见 `docs/workflow/BAR.md`：

1. **定分镜**：写 `tasks/<任务>/brief.mjs`，跑 `node scripts/anim.mjs brief <任务>` 全绿。
2. **风格帧 🛑**：只手写 **3 个关键段**（`hook` / `mechanism` / `close`）到成片质量；跑 `anim review <任务> --only …`，单 CLI 派同档只读审查者（`Model: "inherit"`）按 `docs/workflow/CRAFT-RUBRIC.md` 与 `docs/workflow/OPENING.md` 评分过线，多 CLI 按 `docs/workflow/INDEPENDENT-REVIEW.md` 外部盲看过线，**停下等用户看这 3 帧**。
3. **补全片 🛑**：用户点头后做其余段，跑 `anim review`（及 `--draft` 候选），手艺、开头与叙事四问均过线（最多 3 轮）→ `--draft` 交用户。
4. **定稿**：用户确认后去掉 `--draft` 全渲染。

模板参数与默认值：`node scripts/anim.mjs shots [名字]`（唯一权威）。
手写场景：`export default { id, setup(ctx), render(ctx) }`，或 `makeShot(id, { setup, draw })`，见 `docs/spec/ENGINE.md` §3。

### 渲染器边界与 Remotion 红线

- **默认选路**：已登记任务（`packages/remotion/registry.json`，含 `anim new`）默认走 **Remotion**（`npm run dev`）；未登记旧任务或传 `--only`/`--variant`/`--gpu`/`--renderer legacy` 时自动回退 **Legacy Vite**（`npm run dev:legacy`）。
- **Remotion 确定性 4 条坑**：严禁 CSS `transition`/`@keyframes`/`setTimeout`/`requestAnimationFrame`（全由 `useCurrentFrame()` + `fps` 算）；`interpolate()` 必加双端 `clamp`；异步字体/媒体用 `delayRender()` / `continueRender()`；动态时长在 `calculateMetadata` 从实测音频计算。

### 定向改稿词表（Steer Vocabulary，每轮只调 1 维）

- **讲解片**：`clearer`（简化图示） / `punchier`（收紧切点踩拍） / `more-pv`（加高 3D/动能冲击） / `quieter`（抬高 `EFFECT_RESTRAINT`） / `harden`（审音画/BT.709/脚本）
- **音乐/PV**：`steadier`（去乱抖、切点锁拍栅格） / `sculpt`（升级多部件雕塑几何） / `bolder`（放大剪影与反差） / `polish`（校准泛光、反射、衬板与擦除）

### 快速试片 / 辅助段（纯配置模板，不用于讲解片主角段）

```js
// tasks/<任务>/task.config.mjs —— 辅助段或快速试片可直接用模板
export default {
  title: '我的片子', width: 1920, height: 1080, fps: 60,
  style: 'paper',            // node scripts/anim.mjs styles 看全部
  captions: true,            // 有旁白时开，字幕交给引擎
  timeline: [
    { type: 'title', title: '我的片子', dur: 4 },
    { type: 'chart', values: [0.3, 0.7, 0.95], title: '成绩', dur: 5 },
    { type: 'outro', dur: 3 },
  ],
};
```

## 交付前的门（L1 确定性脚本 + L2 独立评审）

> 分级工作策略：**脚手架/辅助段/CLI 排错用强模型 + Low Effort；分镜隐喻设计、主角段（`hook`/`mechanism`/`close`）手写几何/GLSL 与独立审查用 Medium/High Effort**；外部 TTS/ComfyUI/API 密钥只走环境变量（`ANIM_*`），严禁写入 `tasks/` 或 `skills/`。

```sh
# L1：确定性硬指标（自动化脚本，零歧义）
node scripts/anim.mjs brief <任务>              # 分镜结构校验（禁止形容词、主角段手写）
node tools/scene-harness.mjs <任务>             # 0.5s 离线预检（铁律/确定性/版面/切点缩放）
node scripts/anim.mjs check <任务>              # 静态 + 逐段试渲染 + 背景/版面/卡点/密度
node scripts/anim.mjs qa <任务>                 # 文件级：解码/黑场/静帧/音量
node scripts/anim.mjs report <任务>             # 一屏 5 项自检
node tools/lint-craft.mjs <任务>                # 偷懒检测（裸字/硬编码色/静态机位/空屏）
node tools/lint-cut-beats.mjs <任务>            # 纯音乐片子的切点是否踩拍
node tools/lint-event-density.mjs <任务>        # 每一秒都有东西看
node tools/lint-narration-dup.mjs <任务>        # 画面文字不要复述旁白
node tools/lint-fabricated-numbers.mjs <任务>   # 画面上每个数字都要有出处
node tools/lint-remotion-rules.mjs              # Remotion 红线（改 packages/remotion 时；AGENTS.md §4.5）

# L2：二元硬门 + 独立手艺/开头/叙事评审（docs/workflow/CRAFT-RUBRIC.md + docs/workflow/OPENING.md）
node scripts/anim.mjs review <任务>             # 生成评审包 + lint-craft + 空白评分表
```

## 交付物

```sh
node scripts/anim.mjs video <任务> --segments 10   # 成片 mp4（>30s 必加 --segments）
node scripts/anim.mjs film-html <任务>             # 一个 HTML 文件，双击就能播（含音轨）
node scripts/anim.mjs cover <任务> -t 12 --title '…'  # 封面
node scripts/anim.mjs subs <任务>                  # 平台字幕 srt/ass
```
