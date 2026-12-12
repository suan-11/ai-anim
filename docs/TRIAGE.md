# TRIAGE（临时说明文件，整理完成后删除）

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

2026-12-12 由 10 路只读快筛汇总。本页保留初筛评级与分类，表内路径按初筛时的 `docs/pending/` 省略前缀，不代表当前文件位置或完成状态；当前批次、章节去向、验收范围与剩余内容统一见[迁移台账](project/documentation-migration.md)。

不提炼或无用的 C、D 级文件已移到 `docs/skipped/`（保留原相对结构，只移动、未删除）：status/STATUS.md、archives/BENCHMARK-BATCH2.md、reference/REFERENCE-agent-video-projects.md、archives/history/README.md、archives/history/WORKORDER-gpt-2026-11-08.md、images/pdoom-raymarch-corridor.webp、images/three-instanced-cubes.webp。

价值档：S=核心知识必须提炼；A=值得提炼；B=只摘少量段落；C=仅历史留存；D=可删。

注意：
- 评级只依据开头、标题和抽读段落，未逐行核对代码。
- 旧阈值、历史分数、测试条数、固定模板数（25/29/30）不能原样迁入，要带适用范围。
- 没有整份文档被判为 D 的活文档，只有 1 份旧派工单和 2 张图。

## S 级

| 文件 | 提炼去向 | 备注 |
|---|---|---|
| spec/ENGINE.md | specs、adr、reference | 需拆分。重点是 §1 §2 §3 §9 §11。CLI 全表、排错和模板目录与其他文档重复 |
| spec/CAPTIONS.md | specs、production | 「12 分钟、96 人」未核实，不当事实 |
| spec/LAYOUT.md | specs、production | 保留「工具只能数文字」的局限 |
| spec/NARRATION.md | specs、guides | 标题已过时，需重写 |
| guides/MOTION.md | guides、specs | 混合了指南、API 和待办，需拆分。数值多为外部经验值 |
| reference/DIAGNOSIS.md | reference | 行号已漂移，以输出词为准 |
| workflow/CRAFT.md | production | |
| workflow/CRAFT-RUBRIC.md | production、templates | 评分权威入口 |
| workflow/DELIVERY.md | production | 需解除对旧章节号的依赖 |
| workflow/FACTS-TEMPLATE.md | templates、production | |
| workflow/INDEPENDENT-REVIEW.md | production | |
| workflow/WAIVERS.md | production、specs | 只有两个判定点真正消费豁免 |
| status/HANDOVER-remotion.md | adr、specs、archives | 迁移流水进 archives |
| status/BACKLOG.md | project | 拆成开放、冻结、待拍板、已销账 |
| reference/REFERENCE-hyperframes.md | research | 代码按行号引用，正文不能动 |
| reference/REFERENCE-onetake.md | research | 阈值出处，代码按行号引用，正文不能动 |
| archives/history/IMPROVEMENTS-1-3.md | adr、reference | 静默失败的根因复盘 |
| archives/history/IMPROVEMENTS-4-5.md | adr、guides | |
| archives/history/STATUS-rounds-1-6.md | adr、specs、reference | 颜色、确定性、量具自证 |
| archives/history/STATUS-rounds-7-10.md | adr、reference | 模板化和 NV12 |
| archives/history/STATUS-rounds-11-12.md | adr、reference | 深度与线宽、Three.js 色彩接缝 |
| archives/history/HANDOFF-2026-10-25-night.md | adr、reference | 采样事故、块签名、竖屏 |
| archives/history/HANDOFF-2026-11-01-relay.md | adr | relay 设计取舍 |
| archives/history/HANDOFF-THREEJS.md | adr、reference | 预乘 alpha 与深度误用 |

## A 级

- 引擎与专题：spec/KIT、MOTIFS、STYLE、ATTENTION-CURVE-SPEC、BRIEF-rhythm-dual-track；guides/COOKBOOK、CONFIG-ONLY、THREE、MUSIC、SFX、FILM-HTML、CROSS-GPU-REPRO、ASSETS、MOTION-PERSONA；reference/PERF。
- 流程与状态：workflow/ANTI-PPT、BAR、OPENING、RHYTHM-EVALUATION、RULES、SCENE-BRIEF-TEMPLATE、TASK-STATE；status/HANDOVER、REMOTION-ACCEPTANCE、AI-TEXT-AUDIT。
- 对标与研究：reference/REFERENCE-eac-design-world、hypit、style-pack、world-execute、BENCHMARK-WEIGHTED。
- 历史：history/PLAN-2026-11-08、REFERENCE-IMPROVEMENT-2026-11-29、HANDOFF-2026-10-30、HANDOFF-2026-10-30-media、HANDOFF-2026-10-31、HANDOFF-2026-10-31-pixel-hatch、HANDOFF-R8RG8、HANDOFF-directions、HANDOFF。
- 生成物与图片：generated/shots 整组（可由 `tools/gen-shot-cards.mjs` 重建）、images 下 README 引用的两张图、images/bar 下 5 张标杆图。

## B 级

- reference/STYLE-mg15、AGENT-MAIL。
- reference/MOTION-SPIN-SHATTER：只摘 §7 失败复盘。
- reference/REFERENCE-garden-skills、hallmark、jizura、motion-design-skill、video-use、style-pack-capability。
- archives/HANDOVER-2026-11-23-v2、HANDOVER-2026-11-28、REFERENCE-remotion、BACKLOG-done-2026-12、README。
- archives/history/BACKLOG-done-2026-10、HANDOFF-2026-10-25、HANDOFF-spectrum-friction、HANDOVER-2026-11-04、HANDOVER-2026-11-23、SESSION-2026-11-09-transitions。
- reference/README。
- generated/CHANGES-vs-upstream：统计可重建，但人写的 manual 段无法从生成器恢复，不能整份删。

## C 级

- status/STATUS：纯索引。
- archives/BENCHMARK-BATCH2：结论已被 BENCHMARK-WEIGHTED 撤回。
- reference/REFERENCE-agent-video-projects：结论被三份专篇覆盖。
- archives/history/README：旧导航。

## D 级

- archives/history/WORKORDER-gpt-2026-11-08：旧派工指令，内容被 PLAN 覆盖。
- images/pdoom-raymarch-corridor.webp、images/three-instanced-cubes.webp：全仓无引用。

## 已建立的 ADR 主题

以下首批主题已成文并登记在 [ADR 索引](adr/README.md)，来源原文可能仍只完成部分提炼；范围与剩余处理见[迁移台账](project/documentation-migration.md)。

1. 采用 Remotion，保留 legacy 回退。
2. 统一登记表与绝对切点量化。
3. 签名分块缓存与验收后原子发布。
4. 验收覆盖真实出片路径，判据必须能证明自己会失败。
5. 线性空间合成与预乘边界。
6. Three.js 作为独立 GL 上下文图层。
7. relay 逐子帧纯函数位姿。
8. NV12 回读优化，按实际瓶颈决定。
9. bit/aigen 注意力分档。
10. 整片介质属于风格层，默认关闭。
11. 规则优先成为代码，prose 只保留决策。
12. 冻结低收益基建，优先质检包与互动影片。
13. 唯一待办账本与不可回写的归档制度。

另有两个候选，正式决策状态待确认：节奏表直接驱动画面；开头审查绑定当前源码证据。

## 适合进入 CONTRIBUTING.md 的纪律

- 小步改动，可验证。
- 合并前理解双方意图。
- 凭证只走环境变量。
- 渲染期间不写仓库文件。
- 如实记录验证范围，没跑不等于通过。
- 豁免必须有证据。

审美阈值、配音语言、模型档位留在 production。

## 迁移风险

- 以下文档被代码或测试按行号、章节或正文引用，迁移前必须处理引用：REFERENCE-hyperframes、REFERENCE-onetake、MOTION-SPIN-SHATTER §7、CRAFT-RUBRIC。
- 测试直接读取正文的文档有 5 份：ENGINE、DIAGNOSIS、CRAFT-RUBRIC、MOTION、COOKBOOK。
- `tools/lint-doc-facts.mjs` 还读取 STYLE、CONFIG-ONLY、THREE，合计 8 份。
- 目前这些读取都被 `DOC_GUARDS_ENABLED=false` 暂停。
- 零入链的文档只有 status/AI-TEXT-AUDIT。
- 完整的入链计数表未随 triage-10 的结束消息送达，需要时重新向它索取。

## 待确认的开放事项

- 5 份文档中的当前有效性需要在重写时对照代码核实。
- 历史交接单中，「分发全砍」是否仍有效。
- SoundDino 的配额和授权，2026-10 后是否有变化。

## 按类型分类（与价值档交叉）

1. 规格与契约 → specs/（查表部分进 reference/）：ENGINE（需拆）、CAPTIONS、LAYOUT、NARRATION、STYLE、KIT、MOTIFS、ATTENTION-CURVE-SPEC、BRIEF-rhythm-dual-track。
2. 指南与做法 → guides/：COOKBOOK（拆成约 9 组）、CONFIG-ONLY、THREE、MUSIC、SFX、FILM-HTML、CROSS-GPU-REPRO、ASSETS、MOTION、MOTION-PERSONA。
3. 流程、规则与模板 → production/ 与 production/templates/：CRAFT、CRAFT-RUBRIC、BAR、OPENING、ANTI-PPT、INDEPENDENT-REVIEW、DELIVERY、RHYTHM-EVALUATION、RULES、WAIVERS、SCENE-BRIEF-TEMPLATE、FACTS-TEMPLATE、TASK-STATE。工程纪律摘出一部分进根目录 CONTRIBUTING.md。
4. 查表与诊断 → reference/：DIAGNOSIS、PERF（只留操作与参数口径）、STYLE-mg15、AGENT-MAIL。
5. 研究与基准 → research/：REFERENCE-hyperframes、onetake（代码按行号引用，正文不能动）、eac-design-world、hypit、style-pack、world-execute；BENCHMARK-WEIGHTED；PERF 的实验部分；MOTION-SPIN-SHATTER §7 失败复盘。
6. 决策记录 → adr/：首批主题已成文，见 [ADR 索引](adr/README.md)；来源包括 IMPROVEMENTS-1-3、IMPROVEMENTS-4-5、STATUS-rounds-1-6/7-10/11-12、HANDOFF-2026-10-25-night、HANDOFF-2026-11-01-relay、HANDOFF-THREEJS、HANDOVER-remotion、BACKLOG-done。来源原文的其余内容仍按[迁移台账](project/documentation-migration.md)处理。
7. 项目管理与进度 → project/：HANDOVER、HANDOVER-remotion、BACKLOG（拆成开放、冻结、待拍板、已销账）、REMOTION-ACCEPTANCE、AI-TEXT-AUDIT。
8. 历史快照 → archives/：各类旧交接单与销账记录；被取代的 REFERENCE-remotion、BENCHMARK-BATCH2、REFERENCE-agent-video-projects、STATUS、各 README；WORKORDER-gpt-2026-11-08 可删。
9. 生成物与图片 → generated/、images/：generated/shots（可重建）、CHANGES-vs-upstream（manual 段不能丢）；README 两张图和 BAR 的 5 张标杆图保留，两张无引用 webp 可删。

提炼提醒：类型 1、2、3 的文档通常要拆成多份；类型 5、6 最容易被误当现行标准，旧阈值、历史分数、测试条数、固定模板数都要带适用范围。

## 初筛发现的旧文口径冲突

以下保留初筛时的旧文问题。ENGINE 涉及的默认转场、fade 与模板清单已在现行正文中订正，不能继续作为未完成项派工；其余原文的处理状态以[迁移台账](project/documentation-migration.md)为准。

- 默认转场：ENGINE §2.1 与 COOKBOOK §8 写默认交叉溶解，AGENTS.md 已是默认 push，显式 mix 才溶解。
- fade：ENGINE §8 把 `1 - prog` 淡入写成错误，与「fade 是黑掉的量」冲突。
- 确定性：PERF §4② 限定为「同会话起点」，与任意 seek 的核心契约冲突。
- PERF §8.2 草稿档定义（auto、1080p）与开头的半分辨率 samples=1 不一致。
- COOKBOOK §1.2 仍称连续时间 hash 噪声可接受，与 ENGINE 收敛判据冲突。
- SCENE-BRIEF §10.3「相邻两片不能同风格」与 §5 冲突。
- 模板数量：ENGINE §14.2 标题 25、正文 29，CLI 实际 30（含 placeholder）。
