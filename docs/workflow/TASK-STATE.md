# 单任务外部状态契约（`tasks/<任务>/STATE.md`）

> **用途**：在长片制作或跨会话接力时，记录**单支片子**当前走到哪一步、用户锁定的风格帧原话、已冻结段落、待解问题与决策日志，避免上下文压缩或换窗口后反复推翻已确认的视觉决策。

---

## 1. 为什么必须是 `.md`（严禁使用 `.json`）

`tasks/<任务>/STATE.md` **必须使用 `.md` 扩展名，绝不能写成 `.json`**：

1. **`render-stamp.json`（`scripts/lib/render-stamp.mjs`）**：`taskSig()` 的源码过滤正则为 `SOURCE_EXT = /.(js|mjs|json|css|html|woff2?|ttf|otf)$/i`。任务目录下的任何 `.json` 文件（除 `render-stamp.json` 自身）都会进入 `taskSig`，导致只记录进度就触发 `scene-drift`。
2. **`--segments` 分块缓存**：legacy 的 `scripts/lib/cli/sources.mjs` 中，`sceneSignature()` 扫描 `SOURCE_EXT = /\.(js|mjs|json|css|woff2?|ttf|otf)$/i`；根目录里的状态 `.json` 会改变任务源指纹，未能定位段依赖时会扩大失效范围。Remotion 的 `scripts/lib/cli/remotion.mjs` 则把整体内容源签名放进分块缓存键，状态 `.json` 会直接切换整套缓存键。
3. **`opening/review.json` 开头评审签名（`scripts/lib/opening.mjs`）**：`openingSourceSignature()` 基于 `openingContentSignature()`；后者既调用 `taskSig()`，也通过 `openingDependencies()` 收集任务目录中的源码、素材和文档。`SOURCE = /[.](?:[cm]?js|tsx?|jsx|json|css|html)$/i` 只用于选择继续解析依赖的源码，不是初始文件收集的过滤器；`filesIn()` **显式排除文件名 `STATE.md`**（及版本戳）。其它 Markdown 并不因扩展名而自动免责，写成 `.json` 也会纳入签名。

`tasks/<任务>/STATE.md` 不进入版本戳的源码扩展名集合、legacy 分块的源文件扫描，并被开头内容签名的目录收集明确排除；因此按这个**固定文件名与位置**记录状态不会使这些签名或 Remotion 分块缓存因状态内容变化而失效。不要把它推广成“任意 `.md` 都不影响签名”，也不要让场景代码显式导入状态文件。

---

## 2. 边界：单任务进度 vs 全局交接文档

- **单任务进度写进 `tasks/<任务>/STATE.md`**：某支片子的阶段推进、用户对风格帧的拍板原话、哪几段已经冻结不再改动、当前卡在哪几个具体镜头问题、为什么弃掉某套方案——这些只属于该任务，跟着 `tasks/<任务>/` 走。
- **全局 `docs/HANDOVER-*.md` 只写跨任务/引擎级交接**：例如渲染器迁移、工具链改造、引擎契约变更等仓库级事项。不要把单支片子的逐段修改记录堆进全局 `HANDOVER` 文档。

---

## 3. 固定五节结构（模板）

每个 `tasks/<任务>/STATE.md` 必须包含以下 **5 个固定二级标题**（顺序与英文括号后缀不可删改，供 `tools/task-state.mjs check` 校验）：

```markdown
# <任务名> · 任务状态 (STATE)

> 本文件仅记录单任务外部上下文；严禁改为 `.json`，以免使 `render-stamp.json`、`--segments` 缓存或 `opening/review.json` 签名失效。

## 1. 当前阶段 (Stage)

- 阶段：`brief`（可选：`brief` / `style-frames` / `full-draft` / `final` / `delivered`）
- 已知分段：`hook`, `mechanism`, `close`

## 2. 已确认风格帧与用户原话 (Style Lock)

<!-- 记录用户确认风格帧时的原话、锁定配色/字体/节奏基线 -->
- （暂无）

## 3. 已冻结段落 (Frozen Segments)

<!-- 每行一个已冻结段 ID，格式：- <segId>: <冻结依据/说明>；无冻结时写 - （暂无） -->
- （暂无）

## 4. 待解问题单 (Open Issues)

<!-- 未关闭的问题与对应段落/镜头 -->
- （暂无）

## 5. 决策与弃案追加日志 (Decision Log)

<!-- 只追加不覆盖：日期 · 决策/弃案 · 原因 -->
- YYYY-MM-DD：初始化 `STATE.md`
```

### `## 3. 已冻结段落 (Frozen Segments)` 写法约定

- 每条冻结项写成列表项：`- <segId>: <原因>` 或 ``- `<segId>`: <原因>``（也支持 `*` 或 `- [x]`）。
- `<segId>` 必须存在于该任务 `brief.mjs` 的 `segments` 或 `task.config.mjs` 的 `timeline` 中；写错或引用已删除的段名会在 `check` 时报错。
- 尚无冻结段落时，保留 `- （暂无）`（或留空 / HTML 注释）。

---

## 4. CLI 用法（`tools/task-state.mjs`）

```sh
# 为任务初始化 STATE.md（从 brief.mjs 或 task.config.mjs 读取分段 ID；若已存在则拒绝覆盖）
node tools/task-state.mjs init <任务>

# 校验 5 个固定标题是否存在，且已冻结段落 ID 均存在于当前分镜/时间线中
node tools/task-state.mjs check <任务>
```
