# 文档迁移与提炼台账

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

记录原文章节的提炼去向、已核对的迁移状态与剩余内容，供接手和批次验收使用。

适用范围：2026-12-12 启动的文档整理。本页只记录文档迁移，不替代[项目待办](../pending/status/BACKLOG.md)。方法见[提炼规则](../EXTRACTION-RULES.md)，初筛评级与分类保留在[TRIAGE](../TRIAGE.md)。

## 状态与验收口径

| 状态 | 含义 |
|---|---|
| 已提炼并归档 | 已有现行正文，原文已移入 `archives/extracted/`；有明确留项时仍单列，不因归档而销账 |
| 部分提炼 | 已摘出决策或专题，但未完成整份原文的处理；原文继续留在 `pending/` |
| 待提炼 | 尚未形成该专题的现行正文；目标目录或相关 ADR 已存在，不改变此状态 |
| 分流留存 | 初筛判定不再提炼，原文移入 `skipped/`，保留而不删除 |

“已归档”记录迁移事实，不代表所有代码行为、外部研究或渲染效果都已验证。每批更新本页时，记录原文及章节、新正文、验收方式与结果、舍弃或剩余内容、原文实际位置；不能仅凭生成了新文件就标为整份完成。

## 当前批次

以下为 2026-12-12 按现存文件、正文来源段落与前轮抽查回填的状态，不能据原文数量换算整体完成率。

| 批次 | 原文与去向 | 当前状态 | 验收范围与剩余内容 |
|---|---|---|---|
| 核心引擎 | [ENGINE 原文](../archives/extracted/spec/ENGINE.md) → 规格、指南、查表资料，章节对照见下表 | 已提炼并归档 | 来源路径与正文去向已核对；采样、视频图层曾作源码抽查。§13 排错清单仍待与诊断专题合并 |
| 字幕、版面、旁白 | [CAPTIONS](../archives/extracted/spec/CAPTIONS.md)、[LAYOUT](../archives/extracted/spec/LAYOUT.md)、[NARRATION](../archives/extracted/spec/NARRATION.md) → 规格、指南、条带参考与字幕研究记录 | 已提炼并归档 | 来源路径与章节对照已核对；未在本次迁移状态复核中重新渲染或重跑 TTS。外部字幕研究的未确认项保留在研究记录中 |
| 决策记录 | 历史交接、状态与研究资料 → [ADR 0001–0013](../adr/README.md) | ADR 已成文，来源原文部分提炼 | 编号、索引与来源位置已核对；relay 曾作源码抽查。不能据此移动或销账所有来源原文 |
| 不再提炼的资料 | C、D 级资料 → `skipped/` | 分流留存 | 实际 7 个文件与 [TRIAGE 分流记录](../TRIAGE.md)一致；本轮只移动留存，没有删除 |

当前提炼正文分布为规格 8 篇、指南 7 篇、查表资料 5 篇、ADR 13 篇、研究 1 篇，共 34 篇。口径不含 README、模板、本台账和原文；这只表示已有产物的范围，不是完成度。

## 核心原文章节对照

### ENGINE

来源：[已归档 ENGINE](../archives/extracted/spec/ENGINE.md)。旧文的默认值和判断不因归档而成为现行依据，现行口径以各目标正文为准。

| 原文章节 | 现行正文或留项 |
|---|---|
| §1、§11.3：时间纯函数与场景约束 | [确定性渲染](../specs/determinism.md) |
| §2、§4.5、§7、§8：渲染顺序、合成与色彩 | [渲染管线](../specs/rendering-pipeline.md) |
| §3.1–§3.6、§9、§12.4、§12.6：场景、变换、时间线与任务 | [场景与时间线](../specs/scene-and-timeline.md) |
| §3.7.1–§3.7.4、§3.8：投影、raymarch、Three.js | [3D 指南](../guides/3d.md) |
| §3.7.5–§3.7.7：运镜、转场、相机接力 | [运镜与转场](../guides/camera-and-transitions.md) |
| §3.3 的调色板与工具入口、§4–§6：绘制接口 | [绘制 API](../reference/drawing-api.md)；混合语义集中在渲染管线 |
| §7.5：视频帧序列图层 | [视频图层指南](../guides/video-plate.md) |
| §8：后处理参数表 | [后处理参数](../reference/post-params.md) |
| §10：音频特征与查询 | [音频契约](../specs/audio.md) |
| §11：运动模糊与自适应采样 | [采样契约](../specs/sampling.md) |
| §12：CLI、浏览器协议、URL 与评论 | [CLI 参考](../reference/cli.md)；任务字段转到场景与时间线 |
| §14：镜头模板、JSON 目录与选型 | [镜头模板指南](../guides/shot-templates.md)、[镜头目录参考](../reference/shot-catalog.md)；不搬入写死的模板数量 |
| §13：排错清单 | **待合并**：与 [DIAGNOSIS 原文](../pending/reference/DIAGNOSIS.md)一起按当前诊断输出重写，尚无独立的现行诊断页 |

### CAPTIONS、LAYOUT、NARRATION

| 原文及章节 | 现行正文 | 保留或未确认的边界 |
|---|---|---|
| [CAPTIONS](../archives/extracted/spec/CAPTIONS.md) §2、§3.1–§3.5、§4–§5 | [字幕契约](../specs/captions.md) | 区分实际字幕盒、估算保留带与静态检查能力 |
| 同上 §3.1–§3.3、§5–§8 | [字幕接入与导出](../guides/captions.md) | 引擎字幕、平台导出及复述检查的数据源分别说明 |
| 同上 §3.3、§4、§7 | [条带与字幕元件](../reference/bands.md) | 元件签名与默认值集中在参考页 |
| 同上 §2 的外部依据、§3.4、附录 | [字幕设计依据](../research/captions-evidence.md) | 未核实的样本与实验细节继续标为未确认，不作为现行结论 |
| [LAYOUT](../archives/extracted/spec/LAYOUT.md) §1–§5、§6.5 | [版面契约](../specs/layout.md) | 保留“只能估算文字，不能证明图形遮挡与可读性”的限制 |
| 同上 §1 标注合并、§2–§3、§5、§6.5 | [竖屏与版面排查](../guides/portrait-and-layout.md) | 历史标定读数留在原文，当前做法按代码重写 |
| [NARRATION](../archives/extracted/spec/NARRATION.md) §1、§3–§5、§6–§6.3、§7–§7.3、§8–§8.1 | [旁白契约](../specs/narration.md) | 不沿用“引擎还没有”的旧标题口径 |
| 同上 §3–§6.3、§7.2、§7.5、§8–§8.1 | [旁白指南](../guides/narration.md) | 区分离线求解验证、真实 TTS 探针与实际混音验收 |

### ADR 的部分提炼来源

下表列主要原文与已摘主题；完整章节范围见各 ADR 的“来源”。这些原文仍在 `pending/`，本表不将其余章节标为已完成。

| 主要原文 | 已形成的决策记录 | 原文剩余处理 |
|---|---|---|
| [HANDOVER-remotion](../pending/status/HANDOVER-remotion.md)、[REMOTION-ACCEPTANCE](../pending/status/REMOTION-ACCEPTANCE.md)、[早期选型](../pending/archives/REFERENCE-remotion.md) | [0001 渲染器边界](../adr/0001-remotion-with-legacy-fallback.md)、[0002 登记表与切点](../adr/0002-task-registry-and-cut-quantization.md)、[0003 缓存与发布](../adr/0003-signed-cache-and-atomic-publish.md) | 现状、验收记录与迁移流水仍待分别整理 |
| [HANDOFF](../pending/archives/history/HANDOFF.md)、[IMPROVEMENTS 1–3](../pending/archives/history/IMPROVEMENTS-1-3.md)、[10-25 夜交接](../pending/archives/history/HANDOFF-2026-10-25-night.md) | [0004 验收真实渲染路径](../adr/0004-verify-the-real-render-path.md)；部分内容也进入 0003 | 其他根因复盘、工具与专题尚未逐项处理 |
| [STATUS 1–6](../pending/archives/history/STATUS-rounds-1-6.md)、[STATUS 11–12](../pending/archives/history/STATUS-rounds-11-12.md)、[Three.js 交接](../pending/archives/history/HANDOFF-THREEJS.md) | [0005 线性合成](../adr/0005-linear-space-compositing.md)、[0006 独立 GL 图层](../adr/0006-threejs-separate-gl-context.md) | 其余历史改进与参考内容仍待筛选 |
| [relay 交接](../pending/archives/history/HANDOFF-2026-11-01-relay.md) | [0007 纯函数位姿](../adr/0007-relay-pure-pose.md) | 尚未记录整份原文的验收与归档；实现偏差见 ADR 后果 |
| [STATUS 7–10](../pending/archives/history/STATUS-rounds-7-10.md)、[R8/RG8 交接](../pending/archives/history/HANDOFF-R8RG8.md)、[PERF](../pending/reference/PERF.md) | [0008 NV12 回读](../adr/0008-nv12-readback.md) | 性能操作、实验条件和其他历史内容仍待拆分 |
| [BENCHMARK-WEIGHTED](../pending/reference/BENCHMARK-WEIGHTED.md) | [0009 注意力分档](../adr/0009-attention-dual-profiles.md) | 研究样本与复现边界仍待整理进研究目录 |
| [介质层交接](../pending/archives/history/HANDOFF-2026-10-30-media.md) | [0010 风格介质层](../adr/0010-film-medium-in-style-layer.md) | 其余成像做法与历史记录仍待处理 |
| [IMPROVEMENTS 1–3](../pending/archives/history/IMPROVEMENTS-1-3.md)、[AI-TEXT-AUDIT](../pending/status/AI-TEXT-AUDIT.md) | [0011 规则成为代码](../adr/0011-rules-as-code.md) | 未迁移的专题与审计建议不据此销账 |
| [HANDOVER](../pending/status/HANDOVER.md)、[BACKLOG](../pending/status/BACKLOG.md)、[归档说明](../pending/archives/README.md)、[十二月销账记录](../pending/archives/BACKLOG-done-2026-12.md) | [0012 冻结低收益基建](../adr/0012-freeze-low-value-infra.md)、[0013 待办与归档制度](../adr/0013-backlog-and-archive-policy.md) | 当前交接、开放／冻结事项及历史记录仍待迁移；项目待办入口继续使用原表 |

## 剩余批次与收口事项

| 范围 | 当前状态 | 下一步与完成条件 |
|---|---|---|
| [DIAGNOSIS](../pending/reference/DIAGNOSIS.md) 与 [MOTION](../pending/guides/MOTION.md) | 待提炼，建议作为下一批 | 按当前输出词合并 ENGINE §13；运动规则拆清契约、做法与外部经验值 |
| [制作流程原文](../pending/workflow/) | 待提炼 | 先处理 CRAFT、CRAFT-RUBRIC、DELIVERY、WAIVERS，再整理独立审查与模板；记录正文引用和豁免消费点 |
| [其余规格](../pending/spec/)、[专题指南](../pending/guides/)与[参考研究](../pending/reference/) | 待继续提炼；部分主题已进入 ADR | 按初筛价值分批处理 KIT、STYLE、MOTIFS、COOKBOOK、PERF 等，不能把相关新指南当作整份来源已完成 |
| [状态文档](../pending/status/)与历史原文 | 部分决策已摘出，项目管理正文待整理 | 区分现状、开放、冻结、待拍板及销账；继续维持唯一项目待办入口 |
| [生成物](../pending/generated/)与[图片](../pending/images/) | 待迁移 | 核对生成器输出路径与引用；保留手写内容和实际引用的图，不以可重建为由整份丢弃 |
| 导航与旧指针 | 待收口 | 补总入口、规格与指南索引，统一根 README、AGENTS 和代码中的旧指针；目标存在不代表入口已经修复 |
| [开发文档暂存](../staging/README.md) | 迁移期间接收普通开发的文档改动 | 非迁移任务仅在此新建或修改，迁移任务按[项目纪律](../../CONTRIBUTING.md#文档迁移期间的写入边界)核对后合并 |
| 自动文档守门 | 暂停中 | 新结构与断言路径统一后恢复应恢复的文档检查；AGENTS 专项守门按现行决定单独处理，停用不记为通过，详见 [ADR 0011](../adr/0011-rules-as-code.md#后果) |

## 本次验收记录

2026-12-12：回填核心原文与 ADR 的来源映射，核对四份归档原文、十三篇 ADR 和分流文件的实际位置；以文件存在性和正文来源段落核对迁移状态。已修正版面来源仍称“待提炼”、视频图层仍称“另行提炼”及初筛清单仍将已建立 ADR 写成待新写的表述。

本次迁移状态复核以文档静态检查为主。前轮子代理对采样、视频图层和 relay 的源码抽查只覆盖这些专题，不能扩张为全量事实复核。提交前另跑 CI 与离线夹具，按实际执行、环境跳过和文档停用分别记录结果；未进行浏览器渲染与真实 TTS，停用的守门仍按暂停处理。外部文献核实状态继续以研究记录为准。

## 来源

- [提炼规则](../EXTRACTION-RULES.md)：§1 原文与现行正文边界、§5 来源格式、§6 首批计划与排错留项、§7 批次交付。
- [TRIAGE](../TRIAGE.md)：分流说明、价值档、类型分类与迁移风险；属于初筛记录，不充当批次验收结果。
- 核心原文章节对照和 ADR 来源映射以上述链接的正文“来源”及原文实际位置为依据。
