# 参考文档索引

本目录存放专题量具说明、研究快照与已吸收的对标输入。**部分文档按行号被代码引用，勿改正文**：尤其 hyperframes 的 516 / 518 / 522 / 535 / 550–556 行被实现和测试当出处；章节与出处文字同样是锚点。订正研究结论一律追加到文末“落地状态（日期 订正）”，不在顶部或中部增删原行。本轮统一追加的小节名为“落地状态（2026-12-08 订正）”。

状态含义：**现行**表示仍作为对应操作/使用判据入口（历史读数仍需按环境复测）；**历史快照**表示记录当时研究/设计，不保证现状；**已吸收**表示主要建议已进入代码或规范，仍须读末尾订正了解边界。任何状态均不代表所有建议完成，**唯一待办入口是 [BACKLOG](../status/BACKLOG.md)**；完成证据查 [已完成账本](../archives/history/BACKLOG-done-2026-10.md)。本次只做静态核对，未重新渲染或重测历史画面/性能。

| 文档 | 用途 | 状态 |
|---|---|---|
| [README](README.md) | 参考资料导航、状态口径与行号保护约定 | 现行 |
| [AGENT-MAIL](AGENT-MAIL.md) | 本地 JSONL 信箱协议及命令说明 | 现行（具体协作规则以当前任务授权为准） |
| [BENCHMARK-WEIGHTED](BENCHMARK-WEIGHTED.md) | 33 支标杆的播放量加权读数与形态比较 | 历史快照（2026-11-23 样本） |
| [DIAGNOSIS](DIAGNOSIS.md) | 诊断输出词、含义和修法对照 | 现行（按诊断原句核对代码） |
| [MOTION-SPIN-SHATTER](MOTION-SPIN-SHATTER.md) | 旋转/镜碎转场的设计与实现提案 | 历史快照（具体模式以当前代码为准） |
| [PERF](PERF.md) | 渲染成本、瓶颈与加速实测 | 现行（数据限定记录的硬件与渲染路径） |
| [STYLE-mg15](STYLE-mg15.md) | MG 风格及旧预览工作台的接入说明 | 历史快照（默认预览入口已转 Remotion） |
| [REFERENCE-agent-video-projects](../../skipped/reference/REFERENCE-agent-video-projects.md) | video-use / hyperframes / hypit 横向取舍 | 已吸收（音画图、词锚、语义断言；裁切等仍开放） |
| [REFERENCE-eac-design-world](REFERENCE-eac-design-world.md) | 动效配方与成片技术质检的对照 | 已吸收（1-39～1-42 已完成） |
| [REFERENCE-garden-skills](REFERENCE-garden-skills.md) | 参考片输入、规格验收、循环与声音方向 | 已吸收（1-75～1-79 销账；共享合成器量过缓做） |
| [REFERENCE-hallmark](REFERENCE-hallmark.md) | 豁免、判据分层与结构反收敛 | 已吸收（1-80～1-82 完成；原补记保留） |
| [REFERENCE-hyperframes](REFERENCE-hyperframes.md) | 语义规则、spec、数字出处及运动规则的来源 | 已吸收（大量行号引用；边缘断言仅覆盖文字块） |
| [REFERENCE-hypit](REFERENCE-hypit.md) | 词锚、组件契约、变体与评论机制 | 已吸收（非整套包生态移植，评论 run 绑定未实现） |
| [REFERENCE-jizura](REFERENCE-jizura.md) | tags/w/fits 选型及部件登记取舍 | 已吸收（1-62 完成；透明导出 1-56 仍开放） |
| [REFERENCE-motion-design-skill](REFERENCE-motion-design-skill.md) | UI 动效方法向影片人格/缓动/运动量的转译 | 已吸收（三条判据已落地，均有适用边界） |
| [REFERENCE-onetake](REFERENCE-onetake.md) | carry 连贯分类、节奏与动作词表的来源 | 已吸收（§1.D 完成；外部阈值不作普遍定律） |
| [REFERENCE-style-pack](REFERENCE-style-pack.md) | 素材包许可、能力清单与母题抽取条件 | 现行（使用/抽取判据有效；数量与缺口读末尾订正） |
| [REFERENCE-style-pack-capability](REFERENCE-style-pack-capability.md) | 341 条素材的历史分类和能力盘点 | 历史快照（统计算术、确定性概念与已补能力见订正） |
| [REFERENCE-video-use](REFERENCE-video-use.md) | 音画验证图、响度、自检与素材剪辑经验 | 已吸收（§1.B 完成；真实裁切 1-30 仍开放） |
| [REFERENCE-world-execute](REFERENCE-world-execute.md) | 代码 MV 的画面机制、相机接力与段间引用来源 | 已吸收（§1.A 完成；§7 非任务入口，临时证据已清理） |

Remotion 的早期选型已归档到 [REFERENCE-remotion](../archives/REFERENCE-remotion.md)（2026-10-26 快照）；现行采用方向与验收读 [HANDOVER-remotion](../status/HANDOVER-remotion.md)。
