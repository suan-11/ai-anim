# ADR 0003：签名分块缓存与验收后原子发布

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

状态：已采用

记录分块复用必须绑定输入签名、产物检查通过后才替换正式文件的决定。

适用范围：统一 CLI 的 legacy 与 Remotion 视频出片、分块续渲、音轨封装及失败时保留既有目标文件。

## 背景

历史事故表明，“文件存在”和“进度跑完”都不足以证明可以复用或交付。

[IMPROVEMENTS 第 1–3 轮](../pending/archives/history/IMPROVEMENTS-1-3.md) 的 P1-1 记录了分块只按时间区间命名的缺陷：修改采样数、编码器或质量参数后重跑，旧块仍被复用，甚至让编码器性能对照得出错误印象。因此缓存必须校验渲染参数和来源，不能仅凭分块路径命中。

[夜间交接](../pending/archives/history/HANDOFF-2026-10-25-night.md) §7.2 进一步记录按实际相交段建立块签名；给时间边界额外加 padding 曾使无关块一起失效。另一方面，[第 4–5 轮复盘](../pending/archives/history/IMPROVEMENTS-4-5.md) 第四轮 §1 显示，逐块检查都通过后，最终音轨封装仍可能因 AAC 记账时长和 `-shortest` 截去视频尾帧；必须检查拼接和封装后的实际文件。

[迁移交接](../pending/status/HANDOVER-remotion.md) §4 要求临时产物在验证通过后发布，失败保留上一份可交付产物，同时让分块避开转场、支持中断续跑。[验收矩阵](../pending/status/REMOTION-ACCEPTANCE.md) §3.3 保存了 Remotion 分块续跑、故障注入保旧和暂存清理的阶段实测记录。

## 决定

1. **复用分块必须同时满足签名匹配和实际文件检查。** legacy 的 [块签名模块](../../scripts/lib/blocksig.mjs)汇集渲染参数、引擎、相交段的场景与参数、字幕及跨任务依赖；找不到段来源时保守纳入全部任务源码与引擎通用件。分块逻辑在命中缓存后仍用实际文件检查核对帧数、帧率与尺寸，失败就重渲。
2. **将加载前来源绑定到本次渲染和缓存键。** [来源守门](../../scripts/lib/render-output.mjs)在配置/浏览器加载前保存签名，在复用、渲染与发布节点检查来源；最终发布前使用新的文件哈希缓存重新读取。[来源签名](../../scripts/lib/opening.mjs)覆盖任务与依赖素材、共享引擎、公共素材、运行依赖声明及出片管线；Remotion 还包括其子包源码。来源改变时拒绝发布，不能把两个版本的画面拼成当前交付。
3. **明确当前缓存粒度。** legacy 的 `segmentCacheKey()` 将块签名、整份来源签名、裁切原点、帧范围和选段一起入键；Remotion 缓存将整份来源签名、平台与架构、浏览器信息、Composition ID、全部块区间及 fps/scale/crf/samples 一起入键。当前两者都不是仅按受影响镜头失效：来源签名改变会使本次对应缓存键改变，历史局部重渲性能不能作为当前承诺。
4. **按帧规划连续区间并避开转场交叠窗。** legacy 在秒域选择安全切点后，将相对裁切原点的边界量化成帧；Remotion 的原生硬切与交叠任务分别规划帧区间。两者均可以在长镜头的安全位置分块，不承诺每一块都是完整镜头。Remotion 交叠规划和范围转换以 [remotion.mjs](../../scripts/lib/cli/remotion.mjs) 的实际实现为准。
5. **分块、拼接和封装分阶段检查。** legacy 新块先检查退出状态、渲染异常、实际帧数和视频规格；拼接后再检查纯视频与最终封装文件，并检查最终帧时间戳。Remotion 检查实际帧数、尺寸、帧率，复用块和拼接件还检查时间戳。音轨在无声视频通过检查后统一封装；[媒体工具](../../scripts/lib/cli/media.mjs)用 `apad` 配合 `-shortest` 让视频决定最终长度，避免短音轨截掉尾帧。
6. **先写暂存、后原子替换。** legacy 使用 `stageRenderOutput()`，Remotion 使用 `renderFile()`；暂存目录与目标位于同一父目录。渲染、拼接、封装和相应检查都对暂存文件执行，最后检查来源，再通过 `renameSync` 替换目标；检查与重命名之间不引入异步等待。发生失败时清理本轮暂存，既有正式目标保持不变。已通过检查的独立缓存块可供后续续跑。
7. **区分程序检查与交付验收。** 本篇“验收后发布”中的门是出片路径执行的文件与来源检查。它不等于自动完成 `verify` 的画面复核、严格 `qa` 的音画检查、用户视觉终审或跨驱动生产验收；这些仍按对应流程分别完成。

## 后果

- 中断后可以复用同一来源、同一参数下已完成且检查合格的块；坏块不能因文件存在而被拼入新片。
- 故障发生在渲染、拼接、封装或来源核对时，上一份目标文件仍可使用；本轮未通过的暂存产物不占据正式交付路径。
- 当前整份来源签名优先保证版本一致，代价是历史按镜头收窄的依赖签名无法单独保证局部复用；这一变化在性能上应按当前实现重新评估，不能继承旧耗时数字。
- 保存缓存会占用额外磁盘空间。签名失效只决定下一次出片能否复用，不表示已经交付的旧成片作废；[版本戳](../../scripts/lib/render-stamp.mjs)用于记录交付物由哪版引擎和场景生成。
- “原子发布”的实现边界是同目录文件重命名；本文没有把该行为扩写为跨文件事务、断电持久化或所有平台文件系统的实测保证。

## 来源

- [HANDOVER-remotion](../pending/status/HANDOVER-remotion.md)：§4「接回 CLI，切换默认路径」。
- [REMOTION-ACCEPTANCE](../pending/status/REMOTION-ACCEPTANCE.md)：§3.3 的「分块 / 中断续渲」「失败保旧」「成片 / 帧复核」。原文阶段实测没有在本次重跑。
- [IMPROVEMENTS-1-3](../pending/archives/history/IMPROVEMENTS-1-3.md)：第二轮 P1-1「分块复用不校验渲染参数」。
- [HANDOFF-2026-10-25-night](../pending/archives/history/HANDOFF-2026-10-25-night.md)：§7.2「块级增量重渲」及时间边界 padding 的取舍。
- [IMPROVEMENTS-4-5](../pending/archives/history/IMPROVEMENTS-4-5.md)：第四轮 §1「收尾封装静默截掉视频尾巴」。
- [STATUS-rounds-1-6](../pending/archives/history/STATUS-rounds-1-6.md)：§11.3「场景抛异常 = 硬失败」，说明为什么帧数检查不能代替渲染异常检查。
- 现行实现核对：[video.mjs](../../scripts/cmd/video.mjs) 的 `renderSegments` / `renderVideo`，[remotion.mjs](../../scripts/lib/cli/remotion.mjs) 的 `renderParts` / `renderFile` / `publish`，[render-output.mjs](../../scripts/lib/render-output.mjs)，[opening.mjs](../../scripts/lib/opening.mjs)，[blocksig.mjs](../../scripts/lib/blocksig.mjs)，[媒体工具](../../scripts/lib/cli/media.mjs)。
- 已阅读的回归依据：[出片保真与故障注入回归](../../tools/test-export-fidelity.mjs)；本次未执行该回归。
