# BACKLOG 已销账记录（2026-12 归档）

> 本文从 [BACKLOG.md](../status/BACKLOG.md) 逐字迁出已销账节与 2026-10-16 磁盘清理历史；正文不改写。原文中的“现在”“本机”和待办描述均指记录当时，不代表当前状态或删除授权。当前待办与冻结状态只认 [BACKLOG.md](../status/BACKLOG.md)，当前交接见 [HANDOVER.md](../status/HANDOVER.md)。
> 链接保持迁出前写法，以原目录 docs/status/ 为解析基准；本次两个目录深度相同，多数相对链接仍可直接访问。

<!-- 原位置：BACKLOG §1.F 的 1-74 行 -->

| ~~1-74~~ | **已修（2026-11-11）**：`gl.clear()` 现在算一次「整帧覆盖绘制」（`src/core/gl.js` 的 `clear` 调 `_notePaint`）。背景守门原来只数 `Pass.render` —— 而 `AGENTS.md` §3 教场景写的第一句正是 `gl.clear(ctx.out, …)`，于是「只靠 clear 铺底」的模板（`outro`）被误判。引擎在 `beginPaint` **之前**那次兜底黑屏不会被数（那时 `paint` 为 null）。复现原状：`tasks/_gate-probe` 的 outro 段。**原始记录：** **`outro` 模板 + `world: 'auto'` 被背景守门判成「没铺底」**（2026-11-09 在做转场样片时撞到）：`outro` 自己 `gl.clear(ctx.out, P.bg)` 且声明 `outputs.visual = 'full-frame'`，但在配置档节点上同时写 `world: 'auto'` + `handlesTransition: true` 时，`check` 的「背景守门」把它列进 `missing`。换成 `title` 模板同样的写法就通过 ⇒ 怀疑是 `outro` 的清屏路径没被守门的计数器认到（或它与 `world` 铺底的顺序/目标不一致）。复现：`tasks/trans-showcase` 的 `e` 段改回 `type: 'outro'` 跑 `check --quick` |


<!-- 原位置：BACKLOG §1.G（1-75～1-79） -->

### 1.G 对标输入的缺口（2026-11-15 拆 `ConardLi/garden-skills` 得出）

> 来源：[REFERENCE-garden-skills.md](../reference/REFERENCE-garden-skills.md)。那套 skill 与我们是**同一条管线**
> （确定性 `render(t)` → 逐帧截图 → ffmpeg），架构上没有可抄的；下面五条是**它比我们多做的那一段**，
> 前两条是硬缺口（有证据），其余是判据颗粒度。
>
> **建议顺序**：1-76（输入端，其余判据都靠它才有外部参照）→ 1-77（半天）→ 1-78 → 1-75 → 1-79。

| # | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| ~~1-76~~ | **已做（2026-11-16）**：`anim ref <外片.mp4>` 落地 —— ①切点表（帧差孤立尖峰）②BPM 候选（网格拟合+容差比例+偏差 tie-break）③每段运动量 ④时间+空间热图 + ffmpeg tile 接触表。纯函数 `scripts/lib/ref-analysis.mjs`，命令 `scripts/cmd/ref.mjs`，离线回归 `tools/test-ref.mjs` 19 项进 CI（81/81）；已接进 SCENE-BRIEF §11.6 对标环节。⚠ 只认硬切，溶解转场检不出切点属正常。**原始需求**：参考片拆解器，吃别人的成片量出①切点表②BPM 候选③每段运动量④运动热图 | **不造新算法，只换输入源**：ffmpeg 抽帧（复用 `scripts/lib/media.mjs`）→ 复用 `scripts/cmd/rhythm.mjs` 与 `tools/lint-event-density.mjs` 的帧差代码 → 新增 `scripts/cmd/ref.mjs` + 纯 JS 回归夹具（判据可离线测，不用 GPU）。做完把它接进 [SCENE-BRIEF-TEMPLATE.md](../workflow/SCENE-BRIEF-TEMPLATE.md) §11 的"对标"环节。⚠ **现状证据**：`anim sheet` / `anim cuts` 走 `openSession({ task })` **只渲自己任务**；`grep -i "scenecut\|heat" tools/` **0 命中** | [REFERENCE-garden-skills.md](../reference/REFERENCE-garden-skills.md) §3.2 |
| ~~1-77~~ | **已做（2026-11-16 夜）**：`qa --expect-size/--expect-fps/--expect-duration/--audio required|none` 落地，`assessExpectations`（media.mjs 纯函数）+ `tools/test-qa-expect.mjs` 21 项进 CI。默认全 NOT CHECKED 不产生 fail（行为不变）；显式不符翻极性当门。**原始需求**：`qa` 的期望值校验 + NOT CHECKED 极性 —— `--expect-size/--expect-fps/--expect-duration/--audio required\|none`；**没传的规格打 NOT CHECKED，不算通过** | 沿用 `scripts/lib/media.mjs:270` 的 `LOUDNESS_TARGET`（表 + assess + 逐项说人话）写法。⚠ 默认行为必须仍是"只报读数"（`qa` 现在的设计原则，`--strict` 才当门）；只有显式传 `--expect-*` 才翻极性。`check` 侧**已经做对**（`pushSkipped`/`formatSkipped`，`tools/test-check-skipped.mjs` 已断言），这条只补 `qa`。**约半天** | 同上 §3.3 |
| ~~1-78~~ | **已做（2026-11-16 夜）**：`video --loop`（出片后量接缝）+ `qa --loop`（首末帧差 ≤2 无缝，--strict 当门）+ `scripts/lib/loop-seam.mjs` + `tools/test-loop-seam.mjs` 8 项 + MOTION §3.9（4–12s / 周期运动 / grain 要关）。夹具 `_loop-lab` 实证无缝（差 0.49）。**原始需求**：循环片一等公民：`video --loop` 构建旋钮 + `qa --loop` 验接缝（末帧 vs 首帧差 ≤ 阈值）+ `docs/guides/MOTION.md` 补 Loop 时长建议（4–12s） | 像素比对代码可从 `anim hashes` 复用。⚠ **现状证据**：`grep -r -- "--loop" scripts/` **0 命中**。理由不是审美 —— 循环片（bumper / 直播待机 / 官网 hero）是**唯一能把判据完全机器化**的产出形态 | 同上 §3.4 |
| ~~1-79~~ | **①已做（2026-11-17）②量过缓做**：①brief 增第 8 块 sound（对标/律动/和声/配器/能量曲线 + 声音 anti-list），七块→八块。②**重复率实测**：make-demo/promo/spectrum-audio 分别 157/831/215 行，乐器签名/音色各异（demo 无 buffer 参、promo 带 b、spectrum 另一套命名），duckCurve/peakingCoeffs 只在 promo；**共享 IO 早已在 media.mjs**（writeWav16/normalize）。音色差异大，现在抽 score.mjs 会拧巴 ⇒ **缓做**，等 ≥2 支片真要同一音色再抽。**原始需求**：声音方向写进 brief + 共享合成器 | ①`SCENE-BRIEF-TEMPLATE.md` §11 的 brief 增 `sound` 栏（声音对标 / 律动 / 和声 / 配器 / 曲线 + **"默认要避免的清单"**），半天；②把 `scripts/make-*-audio.mjs`（6 份，最大 36 KB）的共同部分提成 `scripts/lib/score.mjs`（鼓/贝斯/铺底/FM/侧链/混响/lo-fi），`task.config` 写 `score: './score.mjs'`。⚠ ②动手前**先量重复率**：各片音色差异大时抽出来反而拧巴。参照 `docs/guides/SFX.md` 的「语义规则：不再每个切点一声风」（同款亏已吃过一次，只修了摆位没修方向） | 同上 §3.5 |
| ~~1-75~~ | **已做（2026-11-17）**：top 8 套（print/paper/blueprint/terminal/noir/flat/mg-aurora/mg-lineart）辨识信号+最俗版本写进 STYLE.md §3.2；anim styles 加指针；brief 风格栏须声明翻掉哪几条俗套。**原始需求**：风格包补「辨识信号 / 最俗的版本」两节 —— 每套风格写 3–5 条辨识信号（**至少一条不在俗套里**）+ 3–4 条"这套最俗的版本长什么样"，写 brief 时必须声明翻掉了哪几条 | 纯文档，**不动代码**：先做 top 8 套写进 [STYLE.md](../spec/STYLE.md) §3，`anim styles` 输出加一行指针。⚠ 现状：`src/style/index.js` 的 7 个字段全是**机器参数**，没有一个字写"这套长什么样才叫像它"。补上后 [STYLE.md](../spec/STYLE.md) §6「风格由内容决定」才第一次有判据 | 同上 §3.1 |



<!-- 原位置：BACKLOG §1.H（1-80～1-82） -->

### 1.H hallmark 对标（1-80～1-82）

拆 [REFERENCE-hallmark.md](../reference/REFERENCE-hallmark.md) 得出（网页 anti-slop skill，不同域，只学判据组织）：

| 编号 | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| ~~1-80~~ | **已做（2026-11-17）**：`anim waivers <task> [--add --judge --guard --reason]`，豁免留痕 judge+guard+reason 三字段（缺字段/理由太短/逐字复用都拒）；同判据豁 ≥3 次升 house style 警告。`scripts/lib/waivers.mjs` 纯函数 + `tools/test-waivers.mjs` 9 项；已知豁免点 layout.overlap/background.coverage/hashes.baseline 登记。记录存 tasks/<task>/waivers.json。**②已接 check（2026-11-20）**：`layout.allowOverlap` / `world: false` 两个**真的减少判据**的判定点逐条核对留痕（没记录报「无痕豁免」，reflex、`--strict` 当门；记录成立计入「判据分层」的 `(N waived)`）；`--segments` 限定段范围；`auditWaiverFile` / `auditExemptions` 纯函数 + 回归 35 项；新增 [WAIVERS.md](../workflow/WAIVERS.md)。端到端夹具 `tasks/_config-lab/waivers.json`。**原始需求**：豁免纪律：判据 id + guard 证据 + reason + 同一判据连续豁免计数（≥3 升 house style 警告） | 现在 `allowOverlap` / `--accept` / `world:false` 豁免无痕。统一成可记录块，report 统计连续豁免，≥3 次提示 house style | REFERENCE-hallmark.md §3① |
| ~~1-81~~ | **已做（2026-11-17）**：`anim variety <task> [--save --last 3 --strict]`，结构指纹（段数/总时长/段长CoV/转场分布/段长离散）五维 ≥4 同构报收敛；`scripts/lib/structure-fingerprint.mjs` 纯函数 + `tools/test-structure-fingerprint.mjs` 15 项。**单段连续片指纹退化 ⇒ 明说不适用（修了假阳性）**。历史存 out/_history/。**原始需求**：结构反收敛：结构指纹（段长 CoV / 切点类型分布 / 每段运动量向量）vs `out/_history/` 最近 3 支，>N 维同构报「结构收敛」 | 接上刚做的 `anim ref`（切点/运动量）+ 1-75（风格辨识信号）；先出纯函数 + 夹具 | REFERENCE-hallmark.md §3② |
| ~~1-82~~ | **已做（2026-11-17）**：`tools/lib/judge-tiers.mjs`（floor/reflex/finish 词表 + ANTI_PPT_TIERS + bucketByTier + tierSummary）；lint-anti-ppt 每条问题标 C1-C7 码、report 加分层行「Floor X FAIL · Reflex Y · Finish Z」、json 带 tiers/codes。**只改报告不动检测逻辑/退出码**；test-judge-tiers 9 项 + test-anti-ppt 20 项仍绿。**②已接 check（2026-11-20）**：`CHECK_TIERS`（floor/reflex/finish，**按当前的门**归类）+ `summarizeCheckFindings` / `formatTriggered`；`check` 收尾打「判据分层：Floor … FAIL · Reflex … (N waived) · Finish …」+ 触发清单 + 脚注，**只改报告、不动检测逻辑与退出码**；未登记代码默认 reflex。回归 29 项（`tools/test-judge-tiers.mjs`）。**原始需求**：判据分层 tier：每条判据标 `floor|reflex|finish`，report 分层计数（`Floor 0 FAIL · Reflex 2 (1 waived) · Finish 3`），与 `--strict` 语义对齐 | 先从 `lint-anti-ppt` / `check` 现有判据开始标，不动判据逻辑只改报告 | REFERENCE-hallmark.md §3③ |



<!-- 原位置：BACKLOG §1.I（1-83～1-85） -->

### 1.I 首版即成片：天花板手艺、偷懒检测与独立审查（1-83～1-85）

> 解决「门只管地板不看天花板、入口引向纯模板偷懒、自评当终审」问题：

| 编号 | 事 | 状态 / 落地位置 | 出处 |
|---|---|---|---|
| ~~1-83~~ | **已做（2026-11-21）**：讲解片四步两停规范与手艺标杆 —— 新增 [CRAFT.md](../workflow/CRAFT.md)（几何/数值手艺规范）、[CRAFT-RUBRIC.md](../workflow/CRAFT-RUBRIC.md)（8 维评分表 + 防放水 + 派单模板）、[BAR.md](../workflow/BAR.md)（反面样本 `anti-light-seconds-t10.png` / `anti-optifine-t120.png`）；同步更新 [AGENTS.md](../../AGENTS.md) §0.6/§2/§9/§10、[SKILL.md](../../skills/ai-anim/SKILL.md)、[SCENE-BRIEF-TEMPLATE.md](../workflow/SCENE-BRIEF-TEMPLATE.md) §11、`scripts/cmd/new.mjs` | 已完成（2026-11-22 `8641e3d` 已补齐 oklab 3 帧正面标杆、CRAFT.md §8 防返工 6 条、anim cues 与 scene-harness 离线双预检） | 首版即成片计划第一阶段 |
| ~~1-84~~ | **已做（2026-11-21）**：结构化分镜校验 `anim brief <任务>`（`scripts/lib/brief-lint.mjs` + `scripts/cmd/brief.mjs`）与偷懒检测 `tools/lint-craft.mjs`（`tools/lib/craft-signals.mjs`，9 个 `CRAFT-*` 信号，默认只报不进 `check`，`CRAFT-TEXTONLY` 暂未接线）；离线单测 `test-brief-lint` + `test-craft` 进 CI | 已完成 | 首版即成片计划第二阶段 |
| ~~1-85~~ | **已做（2026-11-21）**：独立审查评审包 `anim review <任务>`（`scripts/cmd/review.mjs`）：三帧 `--samples auto` + board + cuts + `lint-craft` 读数 + 空白评分表 + 派单模板落 `out/<任务>/review/round-N/index.md` | 已完成 | 首版即成片计划第二阶段 |



<!-- 原位置：BACKLOG §1.L（1-90～1-92） -->

### 1.L PR #17 合入后优化（MCP 跨 harness 评审与调度 + 沙丘试片）（1-90～1-92）

> 来源：2026-12-05 合入 PR #17（`a663ffc`）及收尾（`b2f92ef`）后的全量只读审计（38 文件），按 P0 → P1 → P2 依次推进。

| 编号 | 事 | 从哪接着做 / 怎么算做完 | 出处 |
|---|---|---|---|
| ~~1-90~~ | **已做（2026-12-05）**：**P0 · 跨平台与正确性修复（#1–#4）** —— ① 新增共享跨平台启动器 `tools/mcp/aianim/spawn-cmd.mjs`（Windows PATH/PATHEXT 解析 + `.cmd/.bat` 转 `cmd.exe /d /s /c` 逐字引号，消掉 `DEP0190` 并支持含空格路径），`dispatch-agent.mjs` 改用 `spawnCommand` + 可配超时（`ANIM_DISPATCHER_TIMEOUT_MS`）与 `terminate` 兜底；② `review-worker.mjs` 改用 `spawnCommand`（修复 `.cmd/.bat` `spawn EINVAL`）、`ANIM_REVIEW_ACTIVE` 防覆盖、`ffprobe` `streams` 判空、`stat().isFile()` 校验、JSON 解析报错带摘录、盲看/揭盲字段级缺漏提示与 `verify` 前超时校验；③ `review-broker.mjs` 修复 Windows 路径大小写敏感比对、未知 `requestId` 友好报错、`worker.json` 记录 PID 并在 `review_result` 实时探测 worker 崩溃退出；④ `tasks/dune-wind-bench-trial` `scenes/bench.js` 改用 `baseAt + ctx.f.lt` 修复 `--only` 错位，`task.config.mjs` 补齐真实 `state.diff` 满足 C5 过程钩子。回归：`review-contract.mjs`（含空格路径/无 `DEP0190`/Windows `.cmd`/大小写/`exit-err`/`bad-blind`/死 PID/未知 `requestId`）、`lint-anti-ppt.mjs dune-wind-bench-trial --strict` 与 `regress-all.mjs --ci` 均全绿 | — | 2026-12-05 PR #17 审计 P0 |
| ~~1-91~~ | **已做（2026-12-05）**：**P1 · 架构、性能与状态健壮性（#5–#8）** —— ⑤ `tasks/dune-wind-bench-trial/scenes/bench.js` 通过 `WeakMap`（按 `bridge` 引用计数共享）避免 5× 重复建 Three.js 场景、49 根刻度合并为单个 `InstancedMesh`、叶片复用同一几何与材质、补充完整几何/材质/贴图 `dispose()`、缓存 `lastRidge` 跳过未变期地形/法线重算、粉尘不可见时跳过矩阵更新；⑥ `tools/mcp/aianim/production.mjs` 开启 SQLite `WAL`、补充 `created_at`/`updated_at`（含旧库自动迁移）与 `order_events` 审计流水表（`dispatch_board` 附带 `events` 保留历史 `blocked` 记录）、统一 `withTx` 显式回滚并加固 `applyDispatchPlan` 对象/ID/正整数版本校验；⑦ `tools/mcp/aianim/server.mjs` `validArgs` 补 `minimum ?? -Infinity`/`maximum ?? Infinity`、单人模式不暴露 `production_*`、`--producer` 缺 ID 启动即退出 1；⑧ `tools/mcp/aianim/desktop-harness.mjs` 导出 `resolveDesktopLauncher` 支持环境变量覆盖路径及 `activation.record` 去空格选末版。回归：`review-contract.mjs`（模式隔离/WAL/历史流水/旧库迁移/env 覆盖）、实渲染出帧对照与 `regress-all.mjs --ci` 均全绿 | — | 2026-12-05 PR #17 审计 P1 |
| ~~1-92~~ | **已做（2026-12-05）**：**P2 · 试片手艺规范、音频瘦身与文档测试收口（#9–#10）** —— ⑨ `tasks/dune-wind-bench-trial` 导出共享 `world`、`task.config.mjs` 声明完整 `palette`、`scenes/bench.js` 全量改走 `ctx.P`（`api.color`/`css`）与 `ctx.type.writeLine`（按 `ctx.H/540` 响应式缩放，已具备无错位升 1080p 条件），`lint-craft.mjs --stills ... --strict` **100/100（0 警）**；3 轨 `.flac`（1.35 MB）转为 `.mp3`（`music.mp3` 267 KB / `voice.mp3` 200 KB / `mix.mp3` 267 KB，合计 ~734 KB，时长均为 17.0s）；⑩ `review-contract.mjs` 补三模式 `initialize`（`serverInfo.name` / `instructions`）与边界参数回归，`tools/mcp/aianim/{README,DISPATCH,REVIEW}.md` 去单机强绑定并补全 Node ≥ 22.13、`spawn-cmd.mjs`、SQLite `WAL`/`order_events`、环境变量与 `docs/workflow/INDEPENDENT-REVIEW.md` 双轨口径；监控 `AGENTS.md` §4 余量保持 `23687/24000 B`（剩 313 B）。回归：`review-contract.mjs`、`lint-craft --stills --strict`、`lint-anti-ppt --strict`、`lint-agents-size/refs`、`test-ci-coverage` 与 `regress-all.mjs --ci` 均全绿 | — | 2026-12-05 PR #17 审计 P2 |



<!-- 原位置：BACKLOG §3 十月磁盘清理历史 -->

## 3. 磁盘与临时件（确认成片没问题就可以删）

> **2026-10-16 复核：`out/` 曾合计 55 GB；当夜按用户拍板清掉了全部 `*.parts/` 等中间产物 ——
> 7 个任务、释放 29.4 GB，现在合计 27 GB。** 下面这张表是**清理后**的读数：
>
> `node scripts/anim.mjs clean <任务>` 的**默认档就是删这些**（`*.parts/`、裸帧、`concat.txt`、
> `_dumpframe` 这类诊断目录），**成片 / stills / hash 基线 / `NOTES.json` 一律不删**；`--all` 才连成片一起删。
> ⚠ 代价：**下次 `video --segments` 会全部重渲**（分块本来就是断点续渲用的）。

| 任务 | 目录（清理后） | 这一轮删掉的 |
|---|---|---|
| sodium | **8.1 GB** | 11.7 GB（`*.parts/` 33 块 + `_dumpframe/`） |
| optifine | **7.1 GB** | 11.5 GB（`*.parts/` 38 块） |
| beast | **4.0 GB** | 55 MB（`*.parts/` + `concat.txt`） |
| fidus | **2.0 GB** | 3.2 GB（`*.parts/` 15 块） |
| promo | **1.7 GB** | 2.5 GB（`*.parts/` 12 块） |
| example-config-only | **309 MB** | 566 MB（`*.parts/` 7 块） |
| `_calib` | 84 MB | 2.4 MB（`*.parts/` 7 块） |
| `_style-sampler` / `_nv12test` / demo / `_three-lab` / `_staging` | 1.4 GB / 594 MB / 483 MB / 432 MB / 322 MB | —（这一轮**没动**） |

**下面这些还可以删**（用户这一轮只选了"删 `*.parts/`"，所以它们都还在）：

| 路径 | 大小 / 说明 |
|---|---|

> **2026-10-16 深夜 · 第二轮清理（跟着 §1.B-25/26 那个小包走的）**：上面那张表里的
> `_style-sampler/`（1.4 GB）、`_staging/`（322 MB）、`_postlab/`（42 MB）、`_refs/`（24 MB）、
> `_docbackup-20261007/`（1.6 MB）、`sodium/_diag_*.png` + `bed.mono22k.wav`（25 MB）、以及 `out/` 根目录
> 散落的 `_dbg*.mjs` / `_measure.mjs` / `_b-smoke.mjs` / `_commit*.txt` / `_err.txt` —— **全部已删**，
> `out/` **27.6 GB → 25.9 GB（释放 1.77 GB）**。`_postlab` 的那两个读数脚本没有丢，已搬进
> `tools/probe-post-ab.mjs` 与 `tools/probe-post-ab2.mjs`（默认仍读 `out/_postlab`，可用环境变量 `POSTLAB`
> 覆盖；0-6 要用）。**没动的**：`_nv12test/`（594 MB）、`demo/`、`_three-lab/`、`_calib/`、`_probe*/`、
> `_ref/`、`_look/`、`check/`、`dev/`、`final/` —— 没核过它们还有没有用，**别顺手删**。
> 删之前都可以用 `node scripts/anim.mjs clean <任务>`（默认档）或手工删；`out/**` 不在版本控制里。
> **别删 `out/<任务>/NOTES.json`** —— 它是评论（"第 12.5 秒这里字幕太小"这类反馈）的唯一落点，`clean` 结构上就碰不到它。

---



<!-- 原位置：BACKLOG §4 已经关掉的 -->

## 4. 已经关掉的（历史遗留，别再翻）

整节（「第九轮 / 第十轮 / 第十一轮 / 第十二轮」的逐条销账、用户拍板不做的 0-1～0-7、以及 1-63 / 1-64 / 1-65 / 1-45b / C-1 / 1-49（部分））**逐字迁入** [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)。这一节原本记的就是「这些已经做掉了」——**别再翻出来当待办**。

---



<!-- 原位置：BACKLOG 文末“已解决：亮底风格” -->

## 已解决：亮底风格「底色与调色板不符」（2026-11-02 全量回归发现，同日修完）

三层原因（判据取点时刻 / 取点位置 / `palette.bg` 被 `...DEFAULT_PALETTE` 盖回去）与修法**逐字迁入** [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)；现在 `node tools/test-style-palette.mjs` 全绿（亮底 229 / 暗底 47 的分档也成立）。


