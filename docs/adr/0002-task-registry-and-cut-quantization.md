# ADR 0002：统一登记表与绝对切点量化

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

状态：已采用

记录任务登记数据、渲染入口和时间线帧边界共享同一份可核实口径的决定。

适用范围：Remotion Composition 登记、任务求值、CLI/Studio 任务元数据，以及从绝对秒到帧区间的转换。

## 背景

[早期选型记录](../pending/archives/REFERENCE-remotion.md) §2 观察到，只有机器可读的任务清单才能支撑批量队列、变体矩阵和外部脚本；当时 `anim tasks` 只给出名字、场景数和音乐，尺寸、时长、风格和变体不可统一读取。该文 §2 还指出任务级 schema 当时未完成，未知键可能静默失效，因此不能把早期提案当作现行契约。

迁移交接 §2A 要求把 Vite 专属的任务发现与可共享的配置求值分开，使 Composition 和诊断共同读取尺寸、帧率、镜头 ID、绝对起止位置与素材引用。交接同段规定时间线内部采用左闭右开区间，并统一量化绝对切点；阶段 1 的收尾记录确认已按绝对切点换算帧。

旧引擎的任务加载仍通过 Vite `import.meta.glob` 发现任务；Remotion/Node 入口不能直接依赖它。因此登记表解决的是 Remotion 可用 Composition 与选路的统一声明，任务求值则复用时间线、旁白、风格和音频归一化逻辑。二者需要同时存在，不能把登记表误当成唯一任务发现机制。

## 决定

1. **用 [registry.json](../../packages/remotion/registry.json) 作为 Remotion 登记表。** 它的 schema 为 `remotion.registry/1`，每个任务记录 Composition ID、`kind`、`eval`、是否有音频和采样默认值。[登记器](../../scripts/lib/remotion-registry.mjs)读取时校验 schema、任务对象、Composition ID、`kind` 和 `eval`，并按任务名排序写回。
2. **由登记表派生普通桥接清单。** [bridges.generated.tsx](../../packages/remotion/bridges.generated.tsx) 由登记器生成，普通 `kind: "bridge"` 任务由它导入配置、旁白、节奏和分析数据，并创建相应 Composition。生成文件不能手工编辑；新增、移除登记任务后运行 [登记生成器](../../tools/gen-remotion-registry.mjs)并用 `--check` 检查同步。
3. **保留显式 Composition 作为特殊类型。** `native` 与 `custom-bridge` 任务仍由 [Remotion 根入口](../../packages/remotion/Root.tsx)显式实现，例如配置档原生镜头、`paperfold` 和 `world-execute-me` 的自定义桥。这是当前代码事实，不把所有 Composition 宣称为自动生成。
4. **把任务发现与任务求值分开。** 旧引擎继续由 [任务加载器](../../src/tasks.js)通过 Vite glob 发现任务；Remotion/Node 使用 [共享求值器](../../packages/remotion/task-eval.mjs)，其中变体深合并、音频归一、旁白、风格解析和 [时间线构建器](../../src/timeline.js)的 `build()` 形成同一条数据口径。Remotion 入口采用显式 import，不在该模块中扫描文件系统。
5. **统一使用绝对时间量化切点。** `task-eval` 求值器先得到每段的绝对 `startSec` / `endSec`，再按 `Math.round(绝对秒 × fps)` 得到整数 `startFrame` / `endFrame`；区间为左闭右开，时长为 `endFrame - startFrame`。Remotion `renderMedia` 的包含式结束帧调用时转换为 `endFrame - 1`。`task-eval` 支持乱序 `at`、并行组和交叠段，总时长取所有段结束帧与显式任务时长的最大值。原生 `config-only` 路径由 [buildFrameTimeline](../../packages/remotion/timeline.mjs)对累计绝对秒取整，当前仅支持顺序硬切，并明确拒绝 `at` 和非零 `overlap`。
6. **配置档与手写时间线走同一条绝对排程。** [时间线 DSL](../../src/timeline.js)将 `{ type, ... }` 配置节点展开为 `cut()` 形状；`build()` 排出绝对秒并拒绝配置节点与已展开段混写。[Remotion 求值器](../../packages/remotion/task-eval.mjs)对未展开的 cut 数组补排，再进行同样的绝对量化。
7. **把登记、求值和校验分层表达。** 登记只表示存在可选 Composition；它不表示该任务已经完成真实音画、跨驱动或正式成片验收。[验收矩阵](../pending/status/REMOTION-ACCEPTANCE.md)中“已验证”“未验证”“已冻结”等状态必须附命令、环境与产物证据。

## 后果

- Studio、CLI、诊断可以从登记信息得到稳定的 Composition ID 与渲染器选路；生成桥接文件也能按同一登记表重建。
- Node/Remotion 不再需要导入含 Vite `import.meta.glob` 的发现模块；它与 legacy 任务加载器共用 [媒体解析模块](../../src/core/task-media.js)的音频归一化实现。分析表候选路径也由该模块统一生成，具体语义见[音频规格](../specs/audio.md)。
- 绝对切点量化消除了逐段取整再累加造成的累计漂移，并让 `verify`、切片和 Composition 帧数使用同一边界。非整帧时刻仍会按累计绝对秒取整，最终帧数取决于明确的 fps。
- 统一登记没有消除能力差异：`config-only` 当前固定 `samples=1`，桥接任务可用 `auto`；不支持的 CLI 选项仍按 [ADR 0001](0001-remotion-with-legacy-fallback.md)的规则回退 legacy。登记表的任务数和验收状态会随工作区变化，不能写死在正文里。
- 早期文档中“Remotion 不安装”已被后续迁移决定替代；任务级 schema 提案的完整落地情况原文已标为未核实，本 ADR 不把它写成现行约束。

## 来源

- [HANDOVER-remotion](../pending/status/HANDOVER-remotion.md)：§2A「接入制片数据和音画同步」、阶段 1 收尾记录、§4「接回 CLI，切换默认路径」。
- [REMOTION-ACCEPTANCE](../pending/status/REMOTION-ACCEPTANCE.md)：§1「状态口径」、§2「注册任务与场景覆盖」、§3.3「生产验收矩阵」。
- [REFERENCE-remotion](../pending/archives/REFERENCE-remotion.md)：§2「值得抄的三件事」及开头归档订正；早期任务级 schema 仅作历史背景。
- 现行实现核对：[registry.json](../../packages/remotion/registry.json)、[remotion-registry.mjs](../../scripts/lib/remotion-registry.mjs)、[bridges.generated.tsx](../../packages/remotion/bridges.generated.tsx)、[task-eval.mjs](../../packages/remotion/task-eval.mjs)、[timeline.mjs](../../packages/remotion/timeline.mjs)、[src/timeline.js](../../src/timeline.js)、[src/tasks.js](../../src/tasks.js)。
- 已阅读的回归依据：[时间线回归](../../tools/test-remotion-timeline.mjs)、[任务求值回归](../../tools/test-remotion-task-eval.mjs)、[登记表回归](../../tools/test-remotion-registry.mjs)；本次未执行这些回归。
