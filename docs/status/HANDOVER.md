# 交接文档（HANDOVER）

> **最新进度见** [2026-12-06 当前状态](#current-status-2026-12-06)；Remotion 迁移与验收见 [`HANDOVER-remotion.md`](HANDOVER-remotion.md)。11 月制作快照见 [`HANDOVER-2026-11-23-v2.md`](../archives/HANDOVER-2026-11-23-v2.md)，冻结作业参考见 [`HANDOVER-2026-11-28.md`](../archives/HANDOVER-2026-11-28.md)。

> 写给接手的人 / agent：**先读这一页，再读 [`AGENTS.md`](../../AGENTS.md)**。这一页回答四件事 ——
> 现在是什么状态、这轮发生了什么、怎么验证、接下来从哪接着做。
>
> **最后更新：2026-12-06**。**先读下面「2026-12-06」一节**（当前状态 + 待决事项）。其余续接记录按时间倒序保留；分支、工作区、回归项数以实时 Git 为准。
> 11-08 快照：拉齐上游 `9bd271a`；PR #3 / #5 均已合并；本页按 [`history/PLAN-2026-11-08.md`](../archives/history/PLAN-2026-11-08.md) A4 重写。
> **2026-11-15**：`docs/PLAN-2026-11-08.md` 与 `docs/status/STATUS.md` §18–§19 **已归档/去重**，本页里的旧路径按 [history/](../archives/history/) 找。
> 上一版描述的是**另一台机器**与 70/70 的旧状态，已作废。

<a id="current-status-2026-12-06"></a>

### 2026-12-06（转型期非核心基建冻结 + 方向 1 独立包 `video-qa-mcp` v0.1 落地）

- **主仓当前状态**：`ai-anim` 主仓底层渲染与质检基建维持现行稳定态，非核心基建项（[BACKLOG.md](BACKLOG.md) 中 `1-88 R5` 跨 GPU 对照、`1-7ⓑ` WebCodecs、`1-89` 历史克隆音色补齐）正式冻结，不再投入边际收益低的水平底层优化。
- **方向 1（外部独立包）进展**：引擎无关质检/节拍/事实表/双模两阶段盲审包 `@suan-11/video-qa-mcp` v0.1.0 已在同级独立仓库 `d:\video-qa-mcp` 建成（零第三方 npm 依赖、Node ≥ 20、4 个 MCP 工具 + CLI 双入口），实测 `npm test` 4/4 全绿、Before/After 演示通过、`npm pack --dry-run` 16 文件 / 29.9 kB。
- **下一步**：① 推进 `@suan-11/video-qa-mcp` 首次对外发布与真实 Remotion 案例验证；② 方向 4（互动双栖影片：`film-html` 补齐 `vo/mix` 音轨与 `narration` 字幕 + `ctx.controls`/`ctx.input` 透传）留作后续内容实验。
- **工作区边界**：本次只提交文档状态更新，未混入本机既有未提交的 `packages/remotion/{registry.json,bridges.generated.tsx}`（引用被 `.gitignore` 忽略的本地任务 `tasks/voice-pin-proof`）。

### 2026-11-29（开头契约、真实证据与正式出片门收口）

**本轮修复**：开头不能只靠事件数量或静帧峰值过线。新任务须声明异常、冲击、设问、观看收益和后文兑现；首秒清晰/冲击、前三秒好奇/收益四项须独立审查且每项≥4，实际观看开头及兑现短片。规格、迁移策略与操作见 [OPENING.md](../workflow/OPENING.md)。生成的评分始终 pending，不自动认定叙事质量或留存提高。

- **真实证据**：review采集原片连续[0,3)和兑现附近短片，绑定帧率、声音、物理尺寸、风格/变体、表现参数与源码/素材哈希。重做失败或来源变化会使本轮失效，不能回退旧通过；原生Remotion仅有帧边界时按实际fps换算，避免误判时间线空档。
- **正式导出**：新ID不能删除契约冒充存量；两套渲染器完整正式video均检查当前审查。选中全部段的only仍受门约束。并行/分块保留实际参数，缓存包含有效风格和缩放；来源变化、场景错误或错误状态读取失败均阻断发布，旧成片保留。旧引擎scale2导出保持物理尺寸。
- **量具**：完整check抽查首秒固定点和声明事件；quick仍只冒烟。注意力拟合与C4/C5是工程信号，不能替代实际观看或观众留存数据。
- **验证入口**：`node tools/regress-all.mjs --ci`；`node tools/test-opening-capture.mjs --media`；AGENTS体积/引用两项守门。新增review生命周期、导出一致性与失败分支回归；真实Chrome采集覆盖legacy的12fps/scale2/静音及原生Remotion的60fps开头和兑现证据。技术夹具`_opening-lab`不是创作标杆，评分保持待评。

**本机验证结果**：CI **112/112**；真实媒体回归通过。当前legacy `round-3`开头36帧、兑现16帧，均为12fps、1280×720；原生Remotion开头180帧、兑现75帧，均为60fps、480×270。均保留pending，未填语义通过分；legacy正式全片在only全选时按预期退出1，旧产物未覆盖。原生Remotion `check --quick`复查已无时间线空档误报（仍报告旧样例4项Reflex、9项skipped，不能当全项验收通过）。

**边界与接手**：签名在加载、采集、缓存复用和发布边界核对，不是不可变源码快照，不能声称排除任意瞬时改写/恢复竞态。真实留存效果仍需同正文开头A/B与观众数据。当前工作区含另一会话与本轮未提交变更，以`git status`为准；本轮未提交、未推送，也未批准任何新片定稿。

### 2026-11-22（oklab 标杆片过线 + 叙事节奏盘点 + 风格/后处理收口与工作区清零）

**一句话**：涵盖 `tasks/oklab` 标杆片过线与防返工工具链（`fa1fb36`..`8641e3d`）、叙事节奏与开头钩子标准盘点（`ce319bf`）、`unit:cues` 测试去本地依赖（`1c43b77`）以及既有 30 个风格/后处理/镜头模板改动收口入库（`47118c3`），**当前工作区干净且与 `origin/master` 同步**。

- **已入库变更（`fa1fb36` → `47118c3`）**：
  - `tasks/oklab`（`fa1fb36` / `6981207`）：6 段手写讲解片（`hook`/`gamma_trap`/`linear_limit`/`oklab_mech`/`css_bridge`/`close`），主模型独立审查 `round-29` 48 项全 ≥ 4 分过线，`layout.guard` 0 告警，`lint-craft` 100/100，5 处切点 `railU`/`zoomBoost` 连续归零。
  - 工具与规范（`8641e3d`）：[BAR.md](../workflow/BAR.md) 补入 3 张正面标杆（`docs/images/bar/pro-oklab-{hook,mech,close}.png`）；新增 `anim cues`（`scripts/lib/cues.mjs` + `scripts/cmd/cues.mjs`）；`tools/scene-harness.mjs` 接入离线双预检（`layout.guard` + `cut-zoom-jump`，纯函数 `tools/lib/harness-checks.mjs`）；[CRAFT.md](../workflow/CRAFT.md) §8 固化首版防返工 6 条；[CRAFT-RUBRIC.md](../workflow/CRAFT-RUBRIC.md) 补模型对等/复审冻结/三轮止损三项防漂移纪律；`test-cues` / `test-harness-checks` 接入 `tools/regress-all.mjs`。
  - 叙事节奏与开头钩子盘点（`ce319bf`）：三层现有评价标准与两项缺口（`1-86` 文案/剧作层叙事节奏与前 3 秒钩子标准、`1-87` C4/C5 与 `anim rhythm` 门禁收口）已记入 [BACKLOG.md](BACKLOG.md) §1.J。
  - 测试修复（`1c43b77`）：`fix(test)`，移除 `unit:cues` 对被忽略本地任务 `beast` 的依赖。
  - 风格与后处理收口（`47118c3`）：`feat(style)`，原工作区 30 个文件已收口提交（清除默认后处理污染、`item.post` 优先级修正、`print` 风格包自包含、浅底色自适应与镜头模板配色修复，含 `test-style.mjs` / `test-portrait.mjs`）。
- **工作区状态**：干净（无未提交修改），`master` 与 `origin/master` 同步。

**验证**：离线单测 `test-style.mjs` / `test-portrait.mjs` / `test-cues.mjs` / `test-harness-checks.mjs` / `test-brief-lint.mjs` / `test-craft.mjs` 全通过；文档与预检守门 `lint-agents-size.mjs` / `lint-agents-refs.mjs` / `lint-doc-facts.mjs` / `gen-changes.mjs --check` / `precommit-report.mjs` 全通过。

**接手下一步**：① 按 [BACKLOG.md](BACKLOG.md) `1-86`/`1-87` 补齐脚本/文案层叙事节奏与前 3 秒钩子标准并收口节奏门禁；② `oklab` 如需成片待用户拍板后正式渲染；③ `pv-kattachi` A/B/C 仍待用户拍板。

### 2026-11-21（1-83～1-85：首版即成片 —— 手艺规范 / 结构化分镜 / 偷懒检测 / 评审包）

**一句话**：解决「门只守地板不看天花板、默认引向纯模板偷懒、自评当终审」—— 落地四步两停流程、`anim brief`、`lint-craft`、`anim review` 与 `CRAFT-RUBRIC` 独立审查机制，不动已有 `check` 逻辑与老任务退出码。

- **文档与工作流（1-83）**：新增 [CRAFT.md](../workflow/CRAFT.md)（概念→画面 / 构图比例 / 层级 / 运动分层 / 必用能力 / 段型配方）、[CRAFT-RUBRIC.md](../workflow/CRAFT-RUBRIC.md)（8 维 1–5 分评分表 + 防放水 + 派单模板）、[BAR.md](../workflow/BAR.md)（反面样本 `anti-light-seconds-t10.png` / `anti-optifine-t120.png`）；同步更新 `AGENTS.md`（§0.6/§2/§9/§10）、`skills/ai-anim/SKILL.md`、`docs/workflow/SCENE-BRIEF-TEMPLATE.md` §11、`scripts/cmd/new.mjs`（新增 `brief.mjs` 模板）。
- **分镜与偷懒检测工具（1-84）**：新增 `scripts/lib/brief-lint.mjs` + `scripts/cmd/brief.mjs`（`anim brief`，禁空占位/形容词/主角段套模板/模板超 40%/断接力/长句标注）；新增 `tools/lib/craft-signals.mjs` + `tools/lint-craft.mjs`（9 个 `CRAFT-*` 信号，默认仅报读数，`--strict` 当门，不进 `check`；`CRAFT-TEXTONLY` 暂未接线）。`tools/lib/judge-tiers.mjs` 新增 `CRAFT_TIERS`（不改 `CHECK_TIERS`）。
- **独立评审包（1-85）**：新增 `scripts/cmd/review.mjs`（`anim review`）：出每段 0.15/0.50/0.85 三帧（`--samples auto`）+ `board.png` + `cuts` + `lint-craft` 读数 + 空白评分表 + 派单模板到 `out/<任务>/review/round-N/index.md`。
- **测试与同步**：新增 `tools/test-brief-lint.mjs`（29 项）与 `tools/test-craft.mjs`（29 项 + `light-seconds` 夹具），已接入 `tools/regress-all.mjs`；同步更新 [DIAGNOSIS.md](../reference/DIAGNOSIS.md) §1.18 与 [BACKLOG.md](BACKLOG.md) §1.I。

### 2026-11-20（1-82② / 1-80②：判据分层接进 check，豁免接进两个判定点）

**一句话**：hallmark 对标里最后两条「只做了一半」的收口 —— `check` 现在有**判据分层行**；`layout.allowOverlap` / `world:false` 的**无痕豁免**会被点名，留痕后计入 `(N waived)`。CI **86/86**。

- **1-82② 判据分层接进 check**：`tools/lib/judge-tiers.mjs` 新增 `CHECK_TIERS`（41 条：floor 12 / reflex 19 / finish 10，**按当前的门**归类，不按「多严重」）+ `summarizeCheckFindings` / `formatTriggered`。`check` 收尾打「判据分层：Floor X FAIL · Reflex Y (N waived) · Finish Z」+ 触发清单 + 脚注；**只改报告，不动检测逻辑与退出码**；未登记代码默认 reflex。回归 29 项。
- **1-80② 豁免接进两个判定点**：`scripts/lib/waivers.mjs` 新增 `auditWaiverFile`（judge 必须登记 / guard+reason / 逐字复用不算证据 / segments 段范围）与 `auditExemptions`（纯函数）。`check` 在 `layout.allowOverlap`（声明或采样期真的压掉）与 `world:false`（**交叠段**，即背景守门真的少判了一次）两处点名「无痕豁免」（reflex，`--strict` 当门）；留痕后计 waived；stale 记录与 house style 只报（finish）。`anim waivers --add` 支持 `--segments`。回归 35 项。
- **页面 / 纯函数**：`layoutVerdict()` 新增 `allowOverlap: { declared, exempted }`（**只记账，判据不变**）；`worldAudit()` 新增 `declaredSelf`（全量 `world:false`，含不交叠段）；`src/timeline.js` 新增 `declaredSelfBase()`；`info()` 暴露生效的 `layoutAllowOverlap`。
- **文档**：新增 [WAIVERS.md](../workflow/WAIVERS.md)（格式 / check 怎么消费 / 分层表 / 欠账）；[LAYOUT.md](../spec/LAYOUT.md) §2.5、[DIAGNOSIS.md](../reference/DIAGNOSIS.md)、[BACKLOG.md](BACKLOG.md) 1-80/1-82、AGENTS.md §10 同步。
- **端到端夹具**：`tasks/_config-lab/waivers.json`（`background.coverage`，`segments: ["whip"]`）。`check _config-lab --quick` 显示 `Reflex 2 (1 waived)`；把文件移走后 `--strict` 会报 `[豁免] world: false 没有留痕：whip`。

**验证**：`regress-all --ci` **86/86** · 真机 `check demo --quick` / `check _config-lab --quick` 通过 · strict 有/无留痕对照 · `test-cli-layout` 46 命令 · judge-tiers 29 / waivers 35 / layout 57 / timeline-audit 29 项。

**接手下一步**：① `hashes.baseline` / `anti-ppt` 的豁免仍未接线（[WAIVERS.md](../workflow/WAIVERS.md) §5）；② 其它 reflex 判据的豁免也未接线（要豁免先按判据本身改）；③ 本地这批仍可理成 PR；④ `pv-kattachi` A/B/C 仍待拍板。

### 2026-11-17（对标待办批量收口：1-75 / 1-79 / 1-80 / 1-81 / 1-82）

**一句话**：§1.G 剩的两条 + §1.H 三条**全做完**，CI **86/86**，都在本地 master（未推 PR）。至此 garden-skills / hallmark 两份对标拆出的待办**全部落地或量过缓做**。

- **1-75 风格辨识信号**：top 8 套「长什么样才叫像它 + 最俗版本」写进 STYLE.md §3.2；`anim styles` 加指针；brief 风格栏须声明翻掉哪几条俗套。
- **1-79 声音**：①brief 增第 8 块 sound（对标/律动/和声/配器/能量曲线 + 声音 anti-list），七块→八块。②**重复率实测**：三支 make-*-audio 音色/签名各异、共享 IO 早在 media.mjs ⇒ **score.mjs 缓做**（等 ≥2 支真要同一音色再抽，别拧巴）。
- **1-80 豁免纪律**：`anim waivers <task> --add --judge --guard --reason`，三字段留痕（缺字段/理由太短/逐字复用都拒），同判据豁 ≥3 次升 house style。`scripts/lib/waivers.mjs` + 9 项回归。
- **1-81 结构反收敛**：`anim variety <task> [--save]`，五维结构指纹 vs out/_history/ 最近几支，≥4 维同构报收敛。**修了单段片假阳性**（单段指纹退化 ⇒ 明说不适用）。15 项回归。
- **1-82 判据分层**：`tools/lib/judge-tiers.mjs`（floor/reflex/finish），lint-anti-ppt 标 C1-C7 码、report 加「Floor X FAIL · Reflex Y · Finish Z」分层行 + json 带 tiers。**只改报告不动检测/退出码**。9 项回归。

**验证**：regress-all --ci 86/86 · test-cli-layout 46 命令 · lint-agents-refs / lint-doc-facts ✓。新增 5 个纯函数回归套件（judge-tiers/waivers/structure-fingerprint + 之前的 qa-expect/loop-seam）。

**接手下一步**：对标待办已清。可做的：①把本地这批**理成 PR**（master 领先 origin 一大截，含 #13 + 1-77/78 + 样片 + 本批）；②1-82 的分层往 `check` 侧接（现在只接了 anti-ppt）；③1-80 豁免真正接进 check 的 allowOverlap/world:false 判定点；④pv-kattachi A/B/C 仍待用户拍板。

### 2026-11-16 深夜（用户睡前自主推进：1-77 / 1-78 + 样片正式版）

**一句话**：用户睡前说「多干点」。这一轮做完 **BACKLOG 1-77 + 1-78**，两支样片出**正式版**，CI **83/83**，磁盘 **5.04GB / 10GB**。改动都在本地 master（**未推 PR**，避免与仍开着的 #13 重叠，等用户醒后定）。

- **1-77 qa 期望值 + NOT CHECKED 极性**：`qa --expect-size/--expect-fps/--expect-duration/--audio required|none`。`assessExpectations`（media.mjs 纯函数）；默认全 NOT CHECKED 不产生 fail（行为不变），显式不符翻极性当门。`tools/test-qa-expect.mjs` 21 项。
- **1-78 循环片一等公民**：`video --loop`（出片后量接缝）+ `qa --loop`（首末帧差 ≤2 无缝，--strict 当门）。`scripts/lib/loop-seam.mjs` + `tools/test-loop-seam.mjs` 8 项 + MOTION §3.9。夹具 `_loop-lab` 实证无缝（差 0.49）。**坑：grain/ca 逐帧噪声会让接缝假红（开 7.93 / 关 0.49），循环片要关噪声或做成周期。**
- **样片正式版**：`abyss-descent`（1080p+运动模糊，294.7MB）/ `light-seconds`（2.7MB）。qa + `--expect-*` 全过。abyss 的 4 条黑场警是**深海设计性黑暗**（非缺陷）；深度计数器在快速下潜段有轻微运动模糊拖影（可读）。
- **验证**：regress-all --ci 83/83 · gen-shot-cards --check ✓ · lint-agents-refs ✓ · 两支正式版 qa + 期望值校验通过。

**接手下一步**：§1.G 剩 **1-75（风格辨识信号）→ 1-79（声音 brief + score.mjs）**；§1.H **1-80 豁免纪律 / 1-81 结构反收敛 / 1-82 判据分层**。本地 master 领先 origin 一批提交（#13 内容 + 1-77/1-78 + 样片），**要交付先理清 PR 拆分**。`pv-kattachi` A/B/C 仍待用户拍板（分块已清，草稿保留）。

### 2026-11-16 交接（1-76 参考片拆解器落地）

**一句话**：BACKLOG §1.G 的第一条 **1-76 `anim ref` 参考片拆解器做完**，CI **81/81**，工作区干净（HEAD `f8eb034`，在 master，尚未推 PR）。

- **新命令 `anim ref <外片.mp4>`**：吃别人的成片，量出 ①场景切点表 ②BPM 候选 ③每段运动量 ④时间+空间运动热图，另出 ffmpeg tile 整片接触表。读数落 `out/_ref/<片名>/ref.json` + `sheet.png`。
- **不造新算法**：帧差口径复用 diff-series；纯函数判据在 `scripts/lib/ref-analysis.mjs`（detectCuts 孤立尖峰 / bpmCandidates 网格拟合+偏差 tie-break / segmentMotion / motionHeat / aggregateCellHeat），命令在 `scripts/cmd/ref.mjs`。
- **离线回归** `tools/test-ref.mjs` 19 项进 CI（合成序列，不用 GPU/ffmpeg）。已接进 SCENE-BRIEF §11.6「对标」环节。
- **⚠ 边界**：只认**硬切**（帧差孤立尖峰）；溶解/渐变转场检不出切点属正常。实测 trans-showcase（多溶解转场）只检到 3 个硬切，读数仍有用。
- **验证**：regress-all --ci 81/81 · test-ci-coverage ✓ · gen-shot-cards --check ✓ · gen-changes --check ✓ · lint-doc-facts ✓。实跑 `ref out/trans-showcase/trans-showcase.mp4` 出图核对过。

**接手下一步**：§1.G 建议顺序剩 **1-77（qa 期望值 + NOT CHECKED 极性）→ 1-78（循环片 --loop）→ 1-75（风格辨识信号）→ 1-79（声音 brief + score.mjs）**。`pv-kattachi` A/B/C 仍待用户拍板。本条改动在本地 master，**要交付需推 PR**（走 qyac，参照上一轮 feat/plan-completion 流程）。

### 2026-11-15 交接（文档压缩归档 + 新增 §1.G）

**一句话**：这一轮**没有改任何代码**，只做文档的「总结 / 归档 / 加待办」三件事；代码与 `tasks/` 一字未动，CI 基线仍是 80/80。

**做完的四件**：

1. **新增** [`REFERENCE-garden-skills.md`](../reference/REFERENCE-garden-skills.md) —— 拆 `ConardLi/garden-skills` 的 `motion-showreel` skill（SKILL.md 32 KB + 12 份 references + 44 份风格字典）。结论：**同一条管线，架构上没有可抄的**；学它的**入口**（参考片拆解 / 验收极性 / 循环片 / 声音方向），不学它的**结构**。
2. **BACKLOG 新增 §1.G「对标输入的缺口」五条**（1-75～1-79），建议顺序 1-76 → 1-77 → 1-78 → 1-75 → 1-79。
3. **压缩归档**：`docs/status/STATUS.md` §18–§19 → [`history/STATUS-rounds-11-12.md`](../archives/history/STATUS-rounds-11-12.md)（**§ 号原样保留**），`docs/status/STATUS.md` 从 23,921 B 瘦身成 2,311 B 的**轮次索引页**。
4. **去重**：删掉 `docs/PLAN-2026-11-08.md`（它与 [`history/PLAN-2026-11-08.md`](../archives/history/PLAN-2026-11-08.md) **逐字节相同**）；仓库里所有指向旧路径的链接已改到归档副本。

**验证**：`lint-agents-size` ✓（50,157 B / 65,536，铁律表末尾在 22,685 B < 24,000 注入预算）· `lint-agents-refs` ✓（244 处引用 / 78 个文件，**断链 0**）· `lint-doc-facts` ✓（18/18 键）。

**接手第一步**：要动引擎就先看 [BACKLOG](BACKLOG.md) §1.G 的 1-76（参考片拆解器）——它是其余四条的前提。`pv-kattachi` 的 A/B/C **仍待用户拍板**，别擅自全渲。
### 2026-11-14 交接（历史快照）

> 以下 CI 80/80、机器环境和待决状态仅记录 2026-11-14 当时情况；当前入口为 [2026-12-06](#current-status-2026-12-06)，待办以 [BACKLOG.md](BACKLOG.md) 为准。

**一句话**：`PLAN-2026-11-08` 三线 11 项**全部收口**，CI **80/80**，工作区干净（HEAD `4fe3eec`）。唯一待决的是 `pv-kattachi` 歌词同步的最后一段（见下）。

**这轮做完的**（34 个提交，`29635e7..4fe3eec`）：
- A1–A6 工程健康：CLI 拆分（anim.mjs 303 行 + 42 命令模块）/ AGENTS 49912B / BACKLOG·HANDOVER 归档 / 依赖体检（修「装了 playwright-core≠有浏览器」误判）/ 孤儿工具。
- B0 分段计时：`anim perf --breakdown`。本机 AMD 核显，渲染占 87–94% ⇒ **不上 WebCodecs**（PERF §8）。
- C1–C4 画面下限：版面几何判据（字压字/出画/撞字幕）/ 分镜三件套（`placeholder` + `anim board`）/ 被拍摄感预设（`filmed·filmed-doc·filmed-super8`）/ C7 运动节奏进 check。
- 样片草稿已出：`trans-showcase` / `_lens-travel` / `fish-print`（各自 `out/<任务>/`，接触表 `sheet_*.png`）。

**⚠ 唯一待决：`pv-kattachi` 歌词同步**（`tasks/pv-kattachi/`）
- 已入库的修复（`4fe3eec`）：尾段 4 句按人声起音重排，`lint-lyric-sync` p90 **563→525ms**（判据 ≤400）。
- 查透的结论：64 句里 **52 句与官方 LRC（`audio/lrc-jp.json`）逐毫秒一致**；剩约 12 句是「LRC 与人声起音本身差 0.5–1.3s」。
  尾句「ずっと待っているわ」附近**没有自己的干净起音**（最近起音是邻句的）——**机器吸附不安全**（`tools/retime-lyrics.mjs` 模拟全吸附 p90 反而更差），**必须人工核听**这 12 句。
- **已渲草稿并逐帧验证**：尾段 214.46/220.36/226.35/229.32s 四句都落在人声起音上。但草稿（960×540）**覆盖了旧的全质量成片**（11/1 那版，同步本来就更差）。
- **待用户拍板**（上一轮已问，未答）：
  - **A** 直接全质量重渲（本机约 **5.75h**，dry-run 0.69fps）；
  - **B**（推荐）先人工核听那 12 句、精修后再一次性出全质量；
  - **C** `--samples 8` 压运动模糊换速度（质感与原片略差）。
- 核听入口：`node tools/lint-lyric-sync.mjs pv-kattachi`（列最差句）；`node tools/retime-lyrics.mjs pv-kattachi`（dry-run 预测，别直接 --apply）。

**接手第一步**：`node tools/regress-all.mjs --ci`（应 80/80）→ 读本节 → 若继续 pv-kattachi，先等用户对 A/B/C 表态，**别擅自全渲或瞎吸附歌词**。

**环境坑（本机，勿忘）**：AMD 核显无独显 / ffmpeg LGPL 无 libx264（自动兜底 h264_mf）/ 推送走 qyac、ssh 用 Git 自带那个（AGENTS §1）/ PowerShell 别用管道接原生输出、看 `$LASTEXITCODE`。
### 2026-11-13 A1 拆分中途交接（历史）

用户要求按 PLAN 继续后，当前工作推进至 A1 的机械拆分阶段。用户随后要求准备交接，A1 仍为部分完成。

已落盘的结构与验证如下。

- `scripts/anim.mjs` 从 8531 行缩为 312 行，保留帮助文案、参数初始化、分发表、IS_MAIN 和旧导出转发。
- `scripts/cmd/` 有 42 个命令模块，均导出 `run`。`scripts/lib/cli/` 新增 audio / gates / media / notes / paths / session / sheet / sources 八个共享模块，保留既有 args / log。
- 会话状态在 session 模块内，其他模块使用 `getSession()`，避免异步开关会话后的旧值问题。相对 import 路径和帮助文本读取位置随模块迁移调整。
- help、tasks --json、shots --json、styles 的 stdout / stderr / 退出码与迁移前逐字节一致，原入口 37 个导出均保留。对照脚本为 `out/_cli-split/compare.mjs`。
- `tools/test-cli-layout.mjs` 已加入 regress-all 清单，检查入口行数、命令与文件双向覆盖、会话状态私有和旧导出。
- 迁移前基线 CI 为 76/76。首次拆分后为 72/76，四个失败涉及旧源码读取位置和 import 路径断言。补齐 check-skipped / hashes-policy / subs 的拼接源码读取并适配 tier-estimate 的相对路径后，针对性测试已通过，断言未删除。当前 77 项完整交接复验的结果见下方验证记录。

验证记录将在打包前更新。原始日志位于 `out/_cli-split/`，交接包也附此目录副本。

接手后按以下顺序继续验收。

1. 运行 `node tools/test-cli-layout.mjs` 与 `node tools/regress-all.mjs --ci`，对照 `before/*.log` 的原有测试断言条数。
2. 完成迁移后的 `still demo -t 1,6`、`check demo --quick`、两秒草稿视频对拍。迁移前的两张图、check 日志与 120 帧视频已保存在 `out/_cli-split/before/`。视频输出使用 `-o out/_cli-split/after/demo.mp4`，避免覆盖现有完整成片。
3. 对比静帧像素和视频解码帧。尚未执行这项验收，命令列表一致只覆盖 CLI 的只读入口。
4. 更新 DIAGNOSIS 等文档中 `scripts/anim.mjs:旧行号` 的位置。多处行号在拆分前已过期，应按诊断消息与函数定位，不能直接按旧行数偏移映射。
5. 核查命令的正常与错误路径、长行 import / export 的可读性，再将 A1 改为完成。

本轮开始时已有 `pv-kattachi`、`trans-showcase` 两份任务配置改动，以及 anim.mjs 的三处 smoke 文件过滤修改。后者随代码迁到 `scripts/cmd/check.mjs` 两处和 `report.mjs` 一处，提交时单独保留为未提交差异。交接包包含这些工作区差异和原始 `before/existing.patch`。临时执行基线用的 `scripts/.anim-a1-baseline.mjs` 已清理，原文件副本保存在 `before/anim.mjs`。

用户已认可的运镜继续保留在 `tasks/_lens-travel/`，9 秒有声版 `out/_lens-travel/lens-travel-v2.mp4`，对应 PR #9。黑白九块与鱼印方向仍已放弃。

### 2026-11-13 运镜认可与 PLAN 复核

用户已明确认可镜组穿行的运镜，后续可参照 `tasks/_lens-travel/` 的偏轴路径、近景遮挡、弧长参数化速度与减速抵达。视频 `out/_lens-travel/lens-travel-v2.mp4` 为 9 秒、1920×1080、60fps、540 帧、4 子帧，含程序合成声音。已提交 [PR #9](https://github.com/suan-11/ai-anim/pull/9)，本地提交 `dbbc2d8`。模型采用简化镜组，山景由程序绘制。黑白九块与鱼印方向仍已放弃。

PLAN 已按本地代码逐项核对，当前 11 项中完成 2 项、部分完成 4 项、未完成 5 项，详细证据见 [计划顶部进度表](../archives/history/PLAN-2026-11-08.md)。本次发现转场模式数新增后 relay 测试仍为旧数量，已补齐断言，完整回归复跑 76/76 通过。A5 的 Chrome 回退检测还有包存在即认为浏览器可用的问题，已记录为部分完成。

下方为此前打包交接时的历史记录。旧交接包的源码快照为 `b34cfd6`，本节的运镜与计划复核发生在打包之后。

### 2026-11-13 打包交接记录

用户最新决定为放弃黑白粗剪、九块拆合及其内容填充方案。“鱼印”也已放弃。前面关于继续加强相机呼吸、填充九块内容的建议已失效。此前用户认可解构效果，并要求转场避开常规 PPT 效果。接手后从解构镜头的内容、空间运动和镜头衔接重新设计。

当前交接包含源码、历史和参考输出。废弃实验保留在 Git 中供追溯，代码留存与视觉方案认可分开记录。

| 项目 | 交接时核实的状态 |
|---|---|
| 本地分支 | `master`，交接文档提交前为 `f078898`，比本地 `origin/master` 引用领先 44 个提交 |
| PR | [PR #8](https://github.com/suan-11/ai-anim/pull/8) 已关闭且已合并，head 为 `2bf56b4` |
| PR 内容 | `tasks/_rough-cut/` 与 `tasks/fish-print/`；合并发生后用户放弃方案 |
| 工作区修改 | `tasks/pv-kattachi/task.config.mjs`，既有歌词尾段同步改动，6 行增加 / 4 行删除，尚待核听 |
| Git 关系 | 本地 master 含更多引擎与转场提交，PR 分支为另行摘取的提交历史，SHA 不同 |
| 当前转场示例 | `tasks/_trans-structure/scenes/dynamic.js` 实际使用 `seam → corners`，较早交接中写的 diamond 已过时 |

本轮产生的代码与预览如下。

- `1a2dd65` 修复黑白样片片尾合拢，输出 `out/_rough-cut/rough-cut-handoff-v3.mp4`。这条路线已放弃。
- `327c2b6`、`a9032ee`、`f078898` 新增并修订鱼印手写场景、刻版图案及合成音效。输出 `out/fish-print/fish-print-preview.mp4`，12.4 秒、960×540、60fps、744 帧，含音轨。这条路线已放弃。
- 鱼印检测的最后记录为单帧 / 多子帧共 30 个采样通过，事件密度 17%，反 PPT strict 通过。响度 -28.2 LUFS，8 项检查跳过，详见 `out/fish-print/check.txt`。这些是技术检查记录，用户已否定其视觉方案。
- 转场模式测试本次交接重新运行，24 项通过。GPU 探针上轮为 48/48 通过，真实路径 seam/corners 通过，本次打包未重新运行 GPU 探针或完整 CI。
- `out/_deconstruct-lab/deconstruct-inspect-draft.mp4` 可用于回看此前的解构方向。`out/_trans-structure/structure-corners-draft.mp4` 是已有 diamond/corners 草稿，与当前 seam/corners 源码存在版本差异。当前 seam 路径尚无对应的完整导出视频。

接手入口及命令如下。Windows 机器依赖 Node、npm、Chrome 和 ffmpeg，依赖版本见 package-lock.json。项目内 `AGENTS.md` 提供渲染契约。

```powershell
git status --short --branch
npm ci
node tools/test-transition-modes.mjs
node tools/probe-slide-transitions.mjs
node scripts/anim.mjs check _deconstruct-lab
node scripts/anim.mjs still _deconstruct-lab -t 2.5,5.9,7.05
node scripts/anim.mjs video _trans-structure --draft
```

恢复工作区时先阅读交接包根目录 START-HERE.md。源码快照使用已提交版本，歌词同步修改另附完整文件和 patch，按需要恢复。后续创作先回看解构参考，并依据具体内容设计一条完整镜头。

### 2026-11-10 续接

- 接手基点 `29635e7`，已有 `turn` 百叶翻面；旋转/镜碎的旧方案已撤回，参见 [`MOTION-SPIN-SHATTER.md`](../reference/MOTION-SPIN-SHATTER.md) §7，别按旧会话表重新加回来。
- 解构模板从同步径向展开改为 **Y 分层 → X 分列 → Z 展开纵深**，按逆序归位；三轴都有间隙才轻微转动，先退转角再合拢。相机提前退让、展开后侧看，标注错峰，页脚等归位后出现。
- `tools/test-action-motion.mjs` 9/9：包括三档 spread × 201 时刻的保守包围盒无交叠与倒序 seek；镜头库测试 243/243；完整 `check _deconstruct-lab` 通过（三时刻 × 单/24 子帧；无音轨、无交叠等六项按工具报告跳过）。
- 草稿 `out/_deconstruct-lab/deconstruct-staged-draft.mp4`：960×540 / 60fps / 10.8s / 648 帧，ffprobe 复核通过；已看拆层、展开、收拢关键帧与草稿末帧。事件密度显式指定这份文件：最长静止 0.5s、稀薄窗口 20%（旧片 40%）。草稿为 samples=1，供审节奏，未出正式版。
- 接手时 CI 回归 75/76；唯一失败 `mix-loudnorm` 是沙箱临时目录 rename EPERM，沙箱外复跑 53/53 通过。
- `pv-kattachi` 配置和本页在接手前已有未提交修改，保留；歌词最后一句起音仍需人工核听，lint 下降本身不证明歌词语义对齐。
- 解构观察阶段续改：引线按弧长连续经过折点，到达后才揭示文字；核心/外层标注、材质高亮共用纯函数时序。外层被指向的网格使用独立材质，观察结束恢复原色；其余结构引线在聚焦时适度减弱。动作测试现为 10/10（新增折点连续性、文字不抢跑与高亮互斥）。
- 续改验证：沙箱外完整 CI **76/76** 全绿，完整 `check` 单/24 子帧路径通过（仍有上列六项跳过）。新版草稿 `out/_deconstruct-lab/deconstruct-inspect-draft.mp4`（648 帧，ffprobe 复核通过）；已看 5.9/6.8/7.05s 关键帧和草稿抽帧，显式对这份 mp4 跑事件密度 `--strict` 通过（最长静止 0.5s、稀薄窗口 20%）。

### 转场续改（2026-11-10）

- 新增 `transition: 'split'`（两半对开）和 `'slats'`（八条交错滑出）。保持原纹理比例，间隙露出下一镜头；随摄影机主方向选择横/竖轴。不改默认 push shader。
- 修正时间线 `handlesTransition: false` 覆盖模板标记失效的问题：引擎遵守段上覆盖，显式 false 时不给模板 `ctx.under`，避免先甩镜再叠转场。不写覆盖值时保持旧路径。
- 样片：`tasks/_trans-structure/`；草稿 `out/_trans-structure/structure-transitions-draft.mp4`，14.15s / 960×540 / 60fps / 849 帧，ffprobe 复核通过，已看转场关键帧和草稿抽帧。
- 验证：完整 CI 76/76；`probe-slide-transitions.mjs` 横竖屏 × 四方向 × 两模式共 16 场景通过（首尾、覆盖单调、纹理坐标、乱序 seek），另验真实时间线 split/slats 路由及模板不重复甩镜。探针已登记回归清单，需 Chrome，不在 CI 上运行。
- 完整 `check _trans-structure` 三时刻 × 单/多子帧共 18 帧通过，另有无音轨等五项跳过；事件密度对新版草稿读数通过。尚未出正式版。


### 2026-11-11 夜（引擎侧收口）

- **BACKLOG 1-74 已修**：`gl.clear()` 现在算一次「整帧覆盖绘制」（`src/core/gl.js` 的 `clear` 调 `_notePaint`）。
  背景守门原来只数 `Pass.render`，而 `AGENTS.md` §3 教场景写的第一句正是 `gl.clear(ctx.out, …)` ——
  于是「只靠 clear 铺底」的模板（`outro`）被误判成没铺底。引擎在 `beginPaint` **之前**那次兜底黑屏不会被数。
- **协作者的四个转场 + 引擎覆盖修复已提交**（`1efc05c` / `df8f402`）：`diamond` / `frame` / `split` / `slats`；
  `handlesTransition` 改为「时间线覆盖优先」，显式 `false` 时不再把旧帧交给场景（避免叠两次甩镜）；
  GPU 探针 `tools/probe-slide-transitions.mjs` 32 场景通过（首尾 / 覆盖单调 / UV 不拉伸 / 乱序 seek），需 Chrome、不在 CI 跑。
- **三条审美判据全部接进 `anim check`**（`f718734` / `233dbbb`）：运动人格、缓动方向（源码级）、
  同时运动（需要成片 mp4，没有就 skipped）。**退出码 2 一律记 skipped —— 没验 ≠ 通过**；默认只报，`--strict` 才当门。
- **`docs/guides/MOTION.md` §3.6 转场表补全到 15 种**（`1cd42f2`），并写明六个可选旋钮（`cols`/`stagger`/`bands`/`shards`/`seed`/`power`）。
- **新工具 `tools/retime-lyrics.mjs`**（`9a0e00f`）：预测把歌词句首吸附到人声起音后的中位/p90。
  ⚠ 实测结论：**逐句吸附不安全** —— pv-kattachi 从 中位 103 / p90 525 变成 92 / 602（更差），
  因为它会把人声起音认成「别的字」的起音。所以默认 dry-run，`--apply` 只在整片统一偏移时用。
- **`pv-kattachi` 仍然红**：`lint-lyric-sync` 中位 103ms（过）、p90 525ms（超），最差 229.32s +1346ms。
  它的配置改动还在工作区**未提交**（不是本轮产物）；要收口得人工核听最后几句 + 重渲（约 100 分钟）。

## 0. 当前状态（历史快照：2026-11-13～11-14，本机口径）

> **历史快照，非当前状态**：本节及下方旧环境、PLAN、CI 80/80 与验证命令只保留当时记录；当前状态先读 [2026-12-06](#current-status-2026-12-06) 与 [HANDOVER-remotion.md](HANDOVER-remotion.md)，实时环境与回归数以当前代码和执行结果为准。

> 旧的 §0–§10（上一台机器：qyac 远端 / 70-75 回归 / RTX 2060 参考机）已归档到
> [`history/HANDOVER-2026-11-04.md`](../archives/history/HANDOVER-2026-11-04.md)。下面是**当时这台机器**的快照。

- **引擎**：确定性代码渲染（WebGL2 + 无头 Chrome + ffmpeg）。`render(t)` 是 t 的纯函数。CI **80/80**（`node tools/regress-all.mjs --ci`）。
- **CLI 已拆分**（A1）：`scripts/anim.mjs` 303 行入口 + `scripts/cmd/` 42 命令 + `scripts/lib/cli/` 共用件；布局测试 `tools/test-cli-layout.mjs` 进 CI。
- **转场 17 种**：push/mix/none/wipe/iris/sweep/diamond/frame/turn/split/slats/glitch/pixel/dissolve/relay/corners/seam。旋转/镜碎旧族已撤（`MOTION-SPIN-SHATTER.md` §7 复盘）。
- **判据接进 check**：运动人格 / 缓动方向 / 同时运动 / 事件密度 / 运动节奏 C7（`tools/lib/diff-series.mjs` 共享解码）。退出码 2 一律 skipped（没验≠通过），默认只报、`--strict` 才当门。

### 这台机器（历史环境与坑）

- **GPU：只有 AMD 核显（Radeon 0x1636）+ Gameviewer 虚拟显示卡，没有独显**。`--gpu auto` 与 `--gpu high` 都命中核显。
  B0 实测（PERF §8）：渲染占比 87–94%、ffmpeg 背压 <3% ⇒ 瓶颈在 GPU 渲染，**不上 WebCodecs**；杠杆是降子帧/优化着色器/换独显机。
- **ffmpeg 是 LGPL 构建**：没有 `libx264`；`h264_nvenc` 列得出但无 NVIDIA 不可用。引擎自动兜底 `h264_mf` / `libopenh264`。
- **远端**：`origin` = 上游 `suan-11/ai-anim`（只读，拉取用）；推送走 `qyac`。ssh 用 Git 自带那个（见 AGENTS §1）。
- **PowerShell**：别用管道接原生程序输出（`| Select-Object` 会被拒）；`$LASTEXITCODE` 才是真退出码。

### PLAN 进度（`history/PLAN-2026-11-08.md`）

- **✅ PLAN 全部收口（2026-11-14）**：A1 CLI 拆分 / A2 AGENTS≤50KB / A3 BACKLOG 归档 / A4 HANDOVER 归档刷新 / A5 回归依赖体检 / A6 孤儿工具 / B0 分段计时 / C1 版面守门 v2 / C2 分镜三件套 / C3 被拍摄感预设 / C4 C7 进 check —— **11 项全完成，CI 80/80**。计划归档 `history/PLAN-2026-11-08.md`。
- **新增能力**：`anim board`（分镜板）/ `placeholder` 占位镜头 / post 预设 `filmed·filmed-doc·filmed-super8` / 版面几何判据（字压字·出画·撞字幕）/ `anim perf --breakdown`。
- **样片（2026-11-14 草稿，已出）**：`trans-showcase`（五种转场）/ `_lens-travel`（穿镜组运镜）/ `fish-print`（木刻鱼印）——都在各自 `out/<任务>/` 下，接触表 `sheet_*.png`。
- **欠账**：`pv-kattachi` 尾段歌词（p90 525ms 超，需人工核听 + 重渲）；其余见 [`BACKLOG.md`](BACKLOG.md)。

### 怎么验证（历史命令与当时回归数）

```sh
node tools/regress-all.mjs --ci        # 80/80
node scripts/anim.mjs check <任务>      # 静态 + 试渲染 + 各判据读数
node scripts/anim.mjs still <任务> -t … # 出图，真的用 Read 看
node scripts/anim.mjs video <任务> --draft --segments 10   # 草稿给用户，等反馈再出正式
```
### 动态切入切出续改（2026-11-11）

- `tasks/_trans-structure/scenes/dynamic.js` 给三段全屏镜头加了确定性的镜头层运动：入场带 92px 推入与 5.5% overscan 后落定，出场在交叠窗内带 34px 方向性带速并轻抬画面。变换只作用于场景前景，`split` / `slats` 的纹理坐标与默认 push shader 保持不变。
- `_trans-structure` 改为 `seq(dynamicTimeline())`，保留原来的 2.4 / 10.8 / 2.7 秒时长和两个转场模式。新草稿 `out/_trans-structure/structure-dynamic-draft.mp4`：960×540 / 60fps / 14.15s / 849 帧，ffprobe 复核通过；已抽查两个切点的导出帧。
- 验证：`check _trans-structure` 18/18 单帧与多子帧通过，`probe-slide-transitions.mjs` 16/16 GPU 场景通过，真实时间线 split/slats 路由通过。该草稿仍是审节奏用的 samples=1 预览，尚未出正式版。

- 动态草稿后续精修：把 `_trans-structure` 的切点从整屏对开 / 交错条带换为 `iris` 中心扩散与 `sweep` 角度扫描，镜头层运动收窄为 46px 入场、18px 出场和 2.6% overscan。草稿 `out/_trans-structure/structure-refined-draft.mp4` 已完成 849 帧、ffprobe 通过，并抽查连续切点帧。`probe-slide-transitions.mjs` 保留 split/slats 的 GPU 覆盖测试，同时改验真实时间线的 iris/sweep 路由。

### 2026-11-12 交接补充 1：转场库与样片状态

- 当前工作区基于提交 `1627466`，转场实现已在提交 `1efc05c` 入库。新增 `diamond` 与 `frame` 两种中心几何转场，保留 `iris`、`sweep`、`split`、`slats` 以及默认 `push`。
- `tasks/_trans-structure/` 当前真实时间线使用 `diamond` 进入解构镜，使用 `frame` 进入片尾卡。镜头层运动是 46px 入场、18px 出场和 2.6% overscan，代码位于 [`scenes/dynamic.js`](../../tasks/_trans-structure/scenes/dynamic.js)。
- 最新交接草稿 [`structure-handover-draft.mp4`](../../out/_trans-structure/structure-handover-draft.mp4)：960×540、60fps、14.15s、849 帧，ffprobe 已复核。关键抽帧位于 `out/_trans-structure/stills/f_0001.980.png` 与 `f_0011.900.png`。
- 验证结果：`node tools/test-transition-modes.mjs` 24 项通过，`node tools/probe-slide-transitions.mjs` 32/32 GPU 场景通过，`node scripts/anim.mjs check _trans-structure` 18/18 单帧与多子帧通过。探针覆盖横竖画布、四方向、首尾、覆盖单调、UV 坐标和乱序 seek，并验真实时间线 `diamond` / `frame` 路由。
- 工作区仍有 `tasks/pv-kattachi/task.config.mjs` 的既有未提交修改，属于歌词同步工作，不要在本轮转场交接里覆盖或重置。
- 下一步若继续优化，优先观察 `structure-handover-draft.mp4` 的两个交叠窗，再决定是否把 `frame` 的边缘亮度或 `diamond` 的边缘宽度收窄。正式版仍需用户明确要求后再去掉 `--draft`。

### 2026-11-12 续做转场

- 新增 `corners` 转场：四角的旧画面沿圆弧向中心收紧，片尾卡使用 `diamond → corners`，文案改为 `02 / CORNERS`。
- GPU 探针扩展到横竖画布 × 四方向 × 五种几何模式，共 **40/40** 场景通过。`test-transition-modes` 24 项通过。
- 最新草稿 [`structure-corners-draft.mp4`](../../out/_trans-structure/structure-corners-draft.mp4)：960×540 / 60fps / 14.15s / 849 帧，ffprobe 通过。抽帧检查 `11.7s / 11.9s / 12.2s`，四角边缘连续，片尾标题在过渡中仍可读。
- 当前任务完整 `check _trans-structure` 通过 18/18 单帧与多子帧路径。正式版仍需用户明确要求后再去掉 `--draft`。

### 2026-11-13 交接补充 2：先写时间线，再填视觉

- 根据本轮反馈，新增手写任务 `tasks/_rough-cut/`，没有使用 `src/shots/` 模板。它只包含黑底、一个持续变化的九模块主形状和一条缓慢相机呼吸曲线。
- 时间结构分成四段：`seed 1.6s`、`split 3.0s`、`suspend 5.4s`、`return 2.4s`。总长 12.4s，段长 CoV 0.53。主形状依据整片绝对时间连续从单块拆成模块、悬停、再归位。
- 黑白粗剪草稿 [`rough-cut-structure-draft-v2.mp4`](../../out/_rough-cut/rough-cut-structure-draft-v2.mp4)：960×540 / 60fps / 12.4s / 744 帧，ffprobe 通过。它是后续添加声音、接力线和视觉词汇前的时间骨架。
- `lint-anti-ppt _rough-cut` 已通过：状态差 4/4、接力物 4/4、钩子 2/2、无淡出转场。`check _rough-cut` 的单帧与多子帧路径通过，事件密度仍提示 33% 稀薄窗口，后续优先让 `suspend` 段的相机呼吸再明显一点。
- 同轮新增 `seam` 转场，沿一条弯曲结构缝撑开旧画面。GPU 探针已扩展到 48/48 场景，转场模式测试 24 项通过。当前 `_trans-structure` 仍使用 `diamond → corners`，`seam` 先作为可选模式保留。
