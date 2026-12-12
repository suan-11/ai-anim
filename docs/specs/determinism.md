# 确定性渲染

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

规定场景在给定时间和稳定输入下必须能独立重算，保证任意 seek、重复求值和多子帧采样不依赖调用历史。

适用范围：legacy [`Engine`](../../src/core/engine.js) 的场景、固定采样和自适应采样路径；规则同时约束场景调用的绘制工具。相同输入包括任务参数、资源和随机种子，不构成跨 GPU 的逐字节一致性承诺。

## 求值不能依赖上一帧

导出一帧时，引擎在快门窗口内多次调用场景。子帧按层级补充，求值时间可能前后跳转；同一个时间也可能被重画。场景必须把每次调用视为独立查询，不得把上一次调用留下的变量当成下一次动画输入。

`setup(ctx)` 用于创建 shader、几何、固定随机数据和加载资源，可异步完成准备；`render(ctx)` 必须同步绘制。文件写入、网络请求、定时器以及异步修改状态都不能放在 `render()` 内。时间只来自 `f.t`（整片时间）或 `f.lt`（段内时间），不能来自 `Date.now()`、`performance.now()` 或 `new Date()`。

验收目标是：固定同一任务和渲染选项，直接 seek 到时间 t，与按其他顺序求值后再回到 t，得到同一画面。单子帧与运动模糊输出使用不同采样策略，不能据此要求两者逐像素相同。

## 随机与帧号

随机值使用 [`util.js`](../../src/core/util.js) 的 `rng(seed)`、`rngArray` 或 `hash1/hash2/hash3`，不要使用 `Math.random()`。

`rng(seed)` 本身是会推进的随机流。可在 `setup()` 中用固定种子预计算，也可在每次求值中从稳定种子重新生成；**不要把同一个随机流保存在场景里，再于每次 render 接着抽取**，否则结果仍取决于调用次数。

按帧固定的噪声使用 `f.idx` 或 `f.seed`。`f.idx` 根据输出帧中心和输出帧率计算，并含 `1e-6` 的浮点边界修正；一个输出帧的所有子帧共用此值。`f.seed` 由该帧号派生。不要用子帧时间计算 `Math.floor(t * 60)` 来代替帧号，否则同一输出帧内部可能跨过取整边界。

平滑运动仍应由连续时间驱动。逐帧白噪声虽然可重复，却会形成位置跳变；手持镜头使用 [`shakeSmooth(t, amp)`](../../src/core/cam.js) 这类平滑时间函数。确定性与运动的视觉连续性是两个不同要求；刻意冲击所用的按帧噪声入口与手持模式选择见[运镜指南](../guides/camera-and-transitions.md#给运动添加拖影与手持)。

## 从年龄求位置，不逐帧积分

粒子记录固定的出生点、出生时间和初速度；渲染时用当前年龄直接求坐标。下面只示意求值公式：

```js
const age = f.lt - particle.t0;
if (age >= 0 && age <= particle.life) {
  const x = particle.x0 + particle.vx * age;
  const y = particle.y0 + particle.vy * age + 0.5 * particle.g * age * age;
  // 用 x、y 绘制；不写回为下一帧的位置。
}
```

`this.x += v * f.dt`、`this.x = this.x + ...` 等跨帧积分在乱序求值下没有稳定含义。`f.dt` 的单、多子帧口径见[采样规格](sampling.md#fdt-的实际含义)，不能把它当成累计状态的时间依据。

## 有状态声明与检查边界

场景声明 `stateful: true` 或 `integrates: true` 时，`Engine.render()` 会检查帧中心处活动段，并在多子帧路径抛错；固定多个样本与自适应都受此限制。`samples: 1` 可以绕过这个采样拒绝条件，但不会使逐帧积分自动满足任意 seek 的契约。

[`scan-determinism.mjs`](../../tools/lib/scan-determinism.mjs) 是静态规则表，场景自检与 `check` 共用。它检查墙钟、非稳定随机、部分累积写法、定时器和错误使用引擎文字层等模式；`render`/`draw` 中的累积赋值视为错误，`setup` 中的预计算累积可以放行。扫描只做字面匹配，不分析完整数据流，也不能证明 GPU 资源和全局状态已满足纯函数要求。

上下文、独立文字层和输出覆盖契约见[场景与时间线](scene-and-timeline.md)；子帧的窗口、判停和稳定种子使用环境见[采样规格](sampling.md)。

## 来源

- [旧 ENGINE §1、§11.3](../archives/extracted/spec/ENGINE.md)。
- 核实实现：[`engine.js`](../../src/core/engine.js)、[`scene.js`](../../src/core/scene.js)、[`util.js`](../../src/core/util.js)、[`cam.js`](../../src/core/cam.js)。
- 核实静态规则：[`scan-determinism.mjs`](../../tools/lib/scan-determinism.mjs)。
- 操作契约对照：[`AGENTS.md`](../../AGENTS.md) §4。
