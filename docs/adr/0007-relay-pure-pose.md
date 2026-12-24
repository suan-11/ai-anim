# ADR 0007：relay 逐子帧纯函数位姿

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

状态：已采用

记录相机接力使用纯函数位姿接口、逐子帧重新探测，并独立处理内容换手的设计选择。

适用范围：legacy 中声明 `transition: 'relay'` 且能提供相机位姿的 camera3 / Three.js 镜头。叙事声明 `relayTo` 是另一项时间线字段，不等于启用相机接力。

## 背景

[2026-11-01 交接](../pending/archives/history/HANDOFF-2026-11-01-relay.md)将 relay 定为交叠窗内相机从上一段机位飞向本段机位，并在窗内交接内容。两段的 home 位姿本身可能随时间移动，固定缓存某次探测结果会让动态目的地冻结。

引擎还允许多子帧采样、反向渲染与任意 seek，因此不能靠逐帧累积相机或记住“上一帧”推进。交接选择场景对象上的纯函数接口，未引入通过抛 Symbol 中断 render 的通用探针状态机；原文给出的理由是 v1 成本低、可测性好。

## 决定

1. **场景报告 camera3 形状的 home 位姿。** `relayPose(ctx)` 返回 `{pos,target,fov,roll}`，由当前时间与固定参数计算。引擎内部转换为 `{look,dist,yaw,pitch,fov,roll}` 混合，再转换回 camera3 形状交给场景；不能把内部 Pose 直接交给 `camera3()`。
2. **每个子帧重新探测两段位姿。** 在场景 render 之前，用本次子帧时间调用两侧 `relayPose`，不跨调用缓存。动态 Three.js 镜头应由 `spec.cameraPose(ctx)` 显式计算 home；当前相机状态回读只作为静态相机的便捷入口。
3. **用取景语义混合位姿。** look 线性插值；距离与 `tan(fov/2)` 做几何插值；yaw 走最短路径，并在端点保留原角度值；pitch 与 roll 线性插值。运动曲线重映射交叠进度，内容换手使用独立的 smoothstep 窗口。
4. **relay 换手采用独立引擎分支。** 分支先于普通转场的 `handlesTransition` 判断，成功换手后不再进入 push / mix。场景侧 world kit 见到 relay 位姿时只铺背景，跳过甩走上一帧，避免双重转场。

### 现行实现核对

- [纯函数层](../../src/core/relay.js)实现位姿换算、混合、`glide` / `whip` 与换手窗；`fov`、yaw、pitch 使用度，roll 使用弧度。其默认换手窗为交叠进度 `[0.35,0.65]`，属于代码默认值，不是通用剪辑阈值。
- [时间线](../../src/timeline.js)在配置档节点、`cut()` 与 `build()` 中保留 `transition` / `transitionOpts`；[引擎](../../src/core/engine.js)对当前交叠的两段调用 `_probeRelayPose(prev,t,idx)` 与 `_probeRelayPose(item,t,idx)`。只有第二个活动段，即循环索引 `k===1`，能建立本次 relay。
- 同一引擎在生成当前段 ctx 时放入混合位姿，完成当前段渲染后按 `relayHandover()` 的权重 `mixTo(under,outTex,...)`。该分支独立于普通转场 guard，成功时通过 `relayed` 阻止重复处理。
- [Three.js 骨架](../../src/kit/three.js)优先调用 `cameraPose`，否则回读相机；render 先执行 update，再由 `ctx.relay.pose` 覆盖相机。[camera3 助手](../../src/kit/index.js)返回 relay 位姿或 home；[world kit](../../src/kit/world.js)在收到 relay 位姿时跳过甩镜。
- [离线测试](../../tools/test-relay.mjs)覆盖数学、时间线转发、探针调用和源码接线断言；它没有通过真实双段渲染证明两侧均使用同一混合位姿。本次只阅读测试，没有执行或渲染。

## 后果

- 纯函数探针保持动态目的地可更新，并把位姿数学与 GPU 分离；不缓存是为保留时间语义，不能仅以减少调用数为由改成固定机位。
- v1 的文字随所属段一起 crossfade，不提供独立文字层的连续飞行；历史设计还限定透视相机、不逐字段插值两段 post。现行引擎逐段合并后处理，不能据此宣称交叠窗内存在连续 post 插值。
- **双侧驱动存在实现偏差。** 历史交接称“两段相机各自 drive 到同一混合位姿”，但当前 [引擎循环](../../src/core/engine.js)已先用空 relay ctx 渲染第一个活动段；混合位姿只交给第二段，未见重渲上一段的分支。因此本 ADR 不将“双侧同机位”写成已经核实的现行能力。
- **相机回读有状态边界。** 当前 [Three.js 骨架](../../src/kit/three.js)不恢复被 relay 改写的 home 相机，下一次无显式 `cameraPose` 的探针会回读现存相机；其跨 seek 行为需另行验证。`setCamera()` 也只在 roll 为真值时更新 up，非零 roll 回到零的恢复行为待确认。
- **缺位姿回退与交接描述不一致。** 当前引擎会发出“回落 push”警告；但对未自行处理转场的场景，后续仍把 `relay` 传给 `_pushTransition()`，而该方法明确抛错。不能把缺位姿、三段重叠等情况概括为已经可靠回退 push；本次不修改实现。

## 来源

- [HANDOFF-2026-11-01-relay](../pending/archives/history/HANDOFF-2026-11-01-relay.md)：§1 交付形态、§2 纯函数接口与不缓存、独立分支、端点及 v1 边界、§4 夹具设计。
- 现行依据：[位姿数学](../../src/core/relay.js)、[引擎探针与合成](../../src/core/engine.js)、[时间线](../../src/timeline.js)、[Three.js 接入](../../src/kit/three.js)、[world kit](../../src/kit/world.js)、[camera3 助手](../../src/kit/index.js)、[离线测试](../../tools/test-relay.mjs)。核实为源码阅读；上述实现偏差没有通过本次渲染量化。
