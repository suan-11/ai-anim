# ADR 0001：采用 Remotion，保留 legacy 回退

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

状态：已采用

记录渲染职责转交 Remotion、同时保留旧引擎入口的决定及其适用边界。

适用范围：Remotion Studio、统一 CLI 的渲染器选路，以及已登记任务的原生和桥接 Composition。

这是架构与默认入口的采用状态。它不代表所有登记任务均已完成生产验收；[生产验收矩阵](../pending/status/REMOTION-ACCEPTANCE.md)仍将最终生产验收列为未签署，跨驱动对照已冻结。

## 背景

[早期选型记录](../pending/archives/REFERENCE-remotion.md) §0、§3 曾决定只参考 Remotion 的机器可读清单和输入声明，不引入 React 或其渲染管线。当时的理由是现有引擎已经具备分块续渲、回读优化和产物复核，替换管线会失去已有能力。该文开头的归档订正和[迁移交接](../pending/status/HANDOVER-remotion.md)「目标和职责」明确说明，这一采用方向后来已更新。

迁移计划把职责分为两层：Remotion 提供帧时钟、镜头编排、Studio 和视频渲染；ai-anim 保留分镜、任务参数、风格字体、旁白词点、混音字幕与诊断质检。计划要求同一个 Composition 用于预览、取帧和导出，也允许复杂 Canvas、GLSL、Three.js 镜头继续由帧号求值。

旧任务不能只因引入新框架就视为兼容。迁移交接 §3、§4 要求先验证原生、含旁白、复杂镜头与旧引擎样本，再切换默认入口；依赖尚未满足的任务保留原入口。验收矩阵也明确区分登记、代码存在、草稿工程验证与最终生产验收。

## 决定

1. **采用 Remotion 作为已登记且命令能力匹配的任务的默认渲染路径。** 根目录 [依赖与脚本声明](../../package.json)将 `dev` 转到 `studio`，并保留 `dev:legacy`；[Remotion 子包](../../packages/remotion/package.json)提供 Studio、取帧和导出入口。
2. **保留 ai-anim 的制作数据与旧引擎绘制能力。** 原生镜头由 [Composition 入口](../../packages/remotion/Root.tsx)编排；复杂镜头可通过 [EngineBridge](../../packages/remotion/shots/EngineBridge.tsx)继续调用 [旧引擎](../../src/core/engine.js)。桥接的当前帧时间为 `frame / fps`，资源就绪通过 `delayRender` / `continueRender` 等待；场景渲染异常会取消导出。采用 Remotion 不改变每帧由输入和时间直接求值的确定性要求。
3. **兼容性由登记和命令能力控制。** [选路实现](../../scripts/lib/cli/renderer.mjs)对 `still`、`shot`、`video`、`check`、`review`、`verify`、`qa` 按登记表自动选择 Remotion；未登记任务及不在支持集合中的命令走 legacy。自动模式遇到该命令不支持的选项时回退，并由 [CLI 入口](../../scripts/anim.mjs)报告回退原因。
4. **保留显式选路，且优先级固定。** `--renderer remotion|legacy` 优先于 `ANIM_RENDERER`，二者均优先于自动模式。显式参数或环境变量强制 Remotion 后，不再因不支持的选项自动回退；[Remotion 命令入口](../../scripts/lib/cli/remotion.mjs)会拒绝未登记任务或不支持的选项。自动回退是调用前的能力选择，不是渲染出错后的通用重试。
5. **队列仍由既有编排器调度。** `queue` 自身走 legacy 命令编排，将渲染器参数透传给子进程的 `video`，由每支任务分别选路。
6. **新增任务自动登记，但不自动获得生产验收结论。** [脚手架](../../scripts/cmd/new.mjs)调用登记器生成普通桥接入口；它仍生成旧引擎场景，不能把“新任务默认 Remotion”理解为脚手架已改成原生 React 镜头。登记与时间线口径见 [ADR 0002](0002-task-registry-and-cut-quantization.md)。

选项能力按命令分别判断，不能把 `--gpu` 等旗标概括为所有命令均回退。例如当前 `check` 仅将 `--only`、`--variant`、`--style` 列为不支持，`qa` 不在选路层检查渲染选项。详细判断以选路实现为准。

## 后果

- 既有复杂场景可以逐步通过桥接进入 Remotion，无需在迁移时一次性重写全部画面；原生图文镜头和旧引擎桥可以并存。
- legacy 是可继续使用的制作路径。当前 EngineBridge 明确拒绝任务级 `fonts` 与 `lyrics`（除非调用方显式允许），并在桥接输出倍率大于一时提示仅为位图放大；需要这些能力时应按实际支持边界选择入口。
- 两条渲染路径仍需分别维护能力判断、诊断与验证。Remotion 默认产物名保留 `.remotion` 标识，生产证据和画面基线应明确所用渲染器。
- 登记并不等于覆盖所有输入、视觉一致性或跨机器复现。验收矩阵中的历史草稿证据只能支持其已列出的任务、参数和环境，不能推广为全量任务验收。

## 来源

- [HANDOVER-remotion](../pending/status/HANDOVER-remotion.md)：「目标和职责」、§3「验证 WebGL、转场和运动模糊」、§4「接回 CLI，切换默认路径」及默认切换说明。
- [REMOTION-ACCEPTANCE](../pending/status/REMOTION-ACCEPTANCE.md)：§1「状态口径」、§2「注册任务与场景覆盖」、§3.3「生产验收矩阵」、§6「后续闭环条件」。历史实测由原文负责，本篇未重新渲染。
- [REFERENCE-remotion](../pending/archives/REFERENCE-remotion.md)：归档订正、§0「结论先行」、§3「明确不要抄的」；仅用于解释被替代的选型。
- 现行实现核对：[renderer.mjs](../../scripts/lib/cli/renderer.mjs) 的 `resolveRenderer` / `findUnsupportedFlag`，[remotion.mjs](../../scripts/lib/cli/remotion.mjs) 的 `parseArgs` / `remotionScaleWarning`，[EngineBridge](../../packages/remotion/shots/EngineBridge.tsx)，[任务加载](../../src/tasks.js)。
- 已阅读的回归依据：[选路与 CLI 回归](../../tools/test-remotion-cli.mjs)；本次未执行该回归。
