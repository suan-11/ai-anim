# 小剧场引擎（Theater Engine）架构设计

创建日期：2026-12-13 ｜ 最后更新：2026-12-13

> 本文档是 `d:\ai-anim` 新增「小剧场（UI 剧场 / 2D 漫剧）」子系统的已确认架构设计规格。实施计划见 [`theater-engine-plan.md`](theater-engine-plan.md)。

---

## 1. 目标、非目标与反目标

### 1.1 背景与意图
参考《让 Claude 72 小时重写 Linux》这类 3~8 分钟技术喜剧/AI 拟人小剧场，画面本质是 **高仿真软件 UI + 2D 横版走廊/室内场景 + Q 版立绘多表情差分 + 高频喜剧 SFX + BGM**。仓库已具备完整的 Remotion 渲染管线（并行分块、断点续跑、Studio 预览、确定性静态门），但尚缺面向“连续剧情 + 累积状态 + 多角色表演”的导演层与舞台组件层。

### 1.2 核心目标（Goals）
1. **通用导演内核 + 可插拔舞台**：内核统一管理剧本编译、时间轴、2D 镜头、角色表演、对话气泡、道具弹层与音轨；舞台通过统一插件协议接入，首发提供 **桌面端 App（`DesktopAppStage`）** 与 **横版走廊（`CorridorStage`）** 两套舞台，后续可无痛扩展微信群聊、终端全屏或混排现有 WebGL 镜头（`packages/remotion/shots/EngineBridge.tsx`）。
2. **100% 确定性与任意 Seek**：连续演 5 分钟的聊天记录、终端输出、倒计时与角色站位全部在编译期折叠为不可变帧快照，完美兼容 Remotion 并行分块渲染与 `anim still -t` 单帧直跳。
3. **默认无配音，平滑预留配音（VO）**：默认按字数/打字速度/喜剧停顿自动算时长，配高频事件 SFX 与 BGM；每个发言节点原生支持挂载 `vo` 音频，未来可零改造切换为多角色 TTS 配音 + BGM 闪避版。
4. **AI 友好写剧本 + 缺图不崩溃**：剧本以声明式事件流编写，增删台词自动重算后续帧号与音效点；支持局部 React 组件逃生舱应对一次性特效梗；立绘缺失时自动降级为带角色色与表情标签的 SVG 占位，先打磨剧本节奏再补精绘。
5. **无缝接入现有 CLI**：复用 `anim still / shot / video / check` 与 `npm run studio`，新建剧场无需手改 `packages/remotion/Root.tsx`。

### 1.3 非目标（Non-Goals）
- 不做骨骼动画 / Live2D / Spine 绑定系统（角色动作以 PNG/SVG 差分切换 + 2D 参数化动效实现）。
- 不在旧 WebGL2 引擎（`src/`）中重建 DOM 排版引擎。
- 不自研可视化时间轴剪辑 GUI（预览和逐帧核对直接用 Remotion Studio）。

### 1.4 反目标（Anti-Goals）
- **禁止运行时跨帧可变状态**：绝不用 React `useState`/`useEffect` 累积历史消息、角色坐标或计时器。
- **禁止手工复制历史状态的“分段拷贝”**：绝不要求创作者在每个特写段里重复粘贴前面已经聊过的几十条对话。
- **禁止突破 Remotion 确定性红线**：所有组件必须通过 `tools/lint-remotion-rules.mjs`（无 CSS `transition`/`@keyframes`、无 `setTimeout`/`rAF`、`interpolate` 必须 clamp、异步加载必须 `delayRender`）。

---

## 2. 架构路线选型（Approaches）

| 方案 | 核心思路 | 权衡与取舍 | 结果 |
|---|---|---|---|
| **方案 A：事件流剧本 + 纯函数状态编译器 + 可插拔舞台（带 TSX 逃生舱）** | 剧情写成声明式事件流；纯 JS 编译器在首帧前一次性算清帧边界、折叠舞台状态快照、提取 SFX/字幕轨；渲染期按帧二分查表 | 前期需设计编译器与舞台 Reducer，但彻底解决长剧累积状态、AI 改稿自动重排、并行随机 seek 和静态校验，且用逃生舱兜住特殊梗自由度 | **已选定** |
| 方案 B：分段镜头树（沿用 `seq/cut`） | 拆成几十个独立段，用 `<TransitionSeries>` 拼接 | 连续演 3 分钟的同一个 App 窗口需要在每段重复复制历史消息与计数器，一改台词全片脱节 | 放弃 |
| 方案 C：纯 React 组件库（JSX-First） | 只提供基础组件，每集手写 TSX `<Sequence>` | 缺乏统一剧本数据层，无法做字数自动算时长、统一事件 SFX 编排、0.1s 静态体检与未来 VO 自动对齐 | 放弃 |

---

## 3. 总体分层与数据流

系统严格拆分为 **Node/浏览器双端共享的纯 JS 编译层（无 React/DOM 依赖）** 与 **Remotion 渲染层**，确保 `scripts/anim.mjs` CLI 能在不启动浏览器与 JSX 转译的情况下完成时长评估与静态体检：

1. **Authoring Layer（`tasks/<任务>/`）**：`task.config.mjs`（元信息与入口）、`script.mjs`（事件流剧本）、`assets/`（角色差分 PNG、音频、道具）、`custom/registry.tsx`（可选 TSX 逃生舱）。
2. **Compile Layer（`packages/remotion/theater/compiler/`，纯 JS）**：`TimingResolver`（字数/打字速/VO 时长推导）→ `StateFolder`（全局 Reducer + `StagePlugin.logic.reduce`）→ `TrackExtractor`（`sfx[]` / `captions[]` / `chapters[]` / `voWindows[]`）→ `TheaterLinter`（静态体检）。
3. **Runtime Layer（`packages/remotion/theater/runtime/`，Remotion/React）**：`TheaterPlayer`（$O(\log N)$ 二分查表）→ `CameraRig` → `StageHost` → `ActorLayer` + `BubbleLayer` + `OverlayLayer` + `TheaterAudioLayer`。

---

## 4. 核心数据契约与剧本 DSL

### 4.1 剧本配置（`TheaterConfig`）
- `engine: 'theater'`
- `title: string`
- `width?: number`（默认 1920）、`height?: number`（默认 1080）、`fps?: number`（默认 30，兼容 60）
- `bgm?: { src: string; volume?: number; loop?: boolean }`
- `pacing?: { charsPerSec?: number; punctPauseSec?: number; minBeatSec?: number; holdAfterSec?: number }`（默认 `14 / 0.18 / 0.9 / 0.65`）
- `cast: Record<string, ActorSpec>`（`name`, `themeColor`, `defaultPose`, `poses`, `fullArt?`, `voicePitch?`, `voProfile?`）
- `stages: Record<string, StageInstanceSpec>`（`kind: 'desktop-app' | 'corridor' | 'webgl-bridge' | 'custom'`, `config?`）
- `events: TheaterEvent[]`

### 4.2 事件指令集（`TheaterEvent`）
通用字段：`id?`、`dur?`、`hold?`、`vo?: { id: string; src?: string; dur?: number }`、`sfx?: string | SfxCue | SfxCue[]`。

- **流程与结构**：`chapter`、`scene`、`parallel`、`wait`、`hud.set`、`hud.skip`
- **角色表演**：`actor.enter`、`actor.leave`、`actor.pose`、`actor.emote`、`say`
- **镜头控制**：`camera.focus`（命名锚点）、`camera.reset`、`camera.shake`
- **演出与道具**：`cutIn`、`prop.show`、`prop.update`、`prop.hide`、`caption`、`sfx`
- **舞台专属**：`app.*`（`app.userMsg` / `app.think` / `app.bash` / `app.editDiff` / `app.openMenu` / `app.selectModel` / `app.sidebarAdd` / `app.compact` / `app.approval`）、`corridor.*`（`corridor.walkTo` / `corridor.knock` / `corridor.openDoor` / `corridor.closeDoor` / `corridor.enterRoom` / `corridor.exitRoom`）

---

## 5. 状态折叠与命名焦点锚点

- **不可变状态折叠**：`compileTheater(config)` 顺序执行事件流并产出按 `startFrame` 递增的快照表；切出某舞台再切回时保留其完整历史状态；渲染期用二分查找 $O(\log N)$ 取帧快照。
- **命名焦点锚点**：每个舞台的 `.logic.mjs` 实现 `resolveAnchor(state, anchorId, viewport) -> { x, y, w, h } | null`，`CameraRig` 自动算居中缩放与边界 clamp，剧本不硬编码像素坐标。

---

## 6. 可插拔舞台协议与首发舞台

- **双文件拆分**：`<name>.logic.mjs`（纯 JS：`id`, `initialState`, `reduce`, `estimateDuration?`, `resolveAnchor`）与 `<name>.view.tsx`（React 视图）。
- **首发舞台**：`DesktopAppStage`（侧边栏 + 消息流 + 思考块 + Bash/Diff/红屏 + 模型下拉 + 虚拟光标）、`CorridorStage`（多门横版卷轴 + 开门/室内工位 + 跟拍）、`WebGLStageAdapter`（包装 `EngineBridge.tsx`）。
- **TSX 逃生舱**：单集可选 `tasks/<任务>/custom/registry.tsx` 注册自定义道具或自定义舞台。

---

## 7. 素材、降级与事件音效管线

- 素材留在 `tasks/<任务>/assets/` 与 `assets/sfx/theater/`，经 `packages/remotion/theater/assets.ts` 的 `require.context` 打包，不复制到 `public/`。
- 缺失立绘降级为带角色名、主题色与 `pose` 标识的 SVG 占位卡片，编译体检仅报 `warn`。
- **双轨 SFX**：打字机按帧/字距节流（每 3 帧或 2~3 字至多 1 次）并按 `voicePitch` 确定性微调音高；Studio/短片用 `<Sequence><Audio>`，长片全渲染走 `scripts/lib/theater-mix.mjs` 离线预混成单条 `theater-mix.wav` 封装。

---

## 8. 仓库与 CLI 集成

- `scripts/lib/remotion-registry.mjs` 扩展 `kind: 'theater'` 与 `eval: 'theater'`，生成 `packages/remotion/theaters.generated.tsx` 并由 `packages/remotion/Root.tsx` 挂载。
- `tools/gen-remotion-registry.mjs` 支持 `--add <task> --theater`（或自动探测 `spec.engine === 'theater'`）。
- `tools/theater-inspect.mjs` 提供 0.1s 纯 Node 静态体检与分镜表导出。
- 全部 `.tsx` 纳入 `packages/remotion/tsconfig.json` 与 `tools/lint-remotion-rules.mjs`。

---

## 9. 已确认的默认技术拍板

1. 默认帧率 30fps（兼容 60fps）。
2. 舞台拆为 `.logic.mjs`（纯 JS）+ `.view.tsx`（React）。
3. 高频 SFX 双轨：Studio/短片走 `<Audio>`，长片全渲染走离线预混音。
4. 立绘缺失默认 SVG 占位降级，不中断渲染。
5. 单集自定义组件通过 `tasks/<任务>/custom/registry.tsx` 挂载。
