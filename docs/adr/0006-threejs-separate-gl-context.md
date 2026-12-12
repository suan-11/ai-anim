# ADR 0006：Three.js 以独立 GL 上下文作为引擎图层

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

状态：已采用

记录采用独立上下文与画布上传桥接 Three.js，并复用引擎合成及出片链的原因。

适用范围：legacy 中使用 `ThreeBridge` / `makeThreeShot` 的真网格镜头；不代表 Remotion 原生组件采用同一桥接实现。命令可能按登记表选用其他渲染器，见 [CLI 选路](../../scripts/lib/cli/renderer.mjs)。

## 背景

原有解析投影线段批没有深度缓冲和场景图。第十一轮为 sodium 补画家排序、隐藏线和面填充，显示出调用方自行维护遮挡的成本。随后用户希望把复杂立体镜头与引擎自绘镜头接成一支片子，并用表现一致的画面过渡，见 [Three.js 交接的用户需求与方案](../pending/archives/history/HANDOFF-THREEJS.md)。

方案比较了两种桥：独立上下文渲到画布，再上传引擎纹理；或共用引擎上下文、直接共享纹理。共用方案减少拷贝，但两边都会管理 program、VAO、绑定、混合与 viewport，原文指出存在静默状态污染的风险。采用独立方案的理由是边界清楚、容易先验证整条链；原文没有提供同画面下两方案的性能对照，不能宣称它在所有场景下更快。

第十二轮记录已落地路线 A；用户同意 `three` 进入依赖，当轮几何全部程序化，未做模型导入。旧提案“仅需导入模型才考虑 Three.js”的选择建议，不作为此桥是否已采用的前提。

## 决定

1. **Three.js 的画面进入引擎的图层链。** 渲染器输出到自己的离屏画布，上传为引擎纹理并合成到段的渲染目标，再复用子帧平均、后处理和 legacy 出片验收。这一选择让两种镜头可以共享背景与调色链。
2. **采用独立 GL 上下文。** 不把引擎上下文传给 `THREE.WebGLRenderer`，避免两套渲染器互相修改同一份 GL 状态。共享上下文方案保留为需要重新立项和验证的替代方案。
3. **桥按引擎与配置复用，统一释放。** 同一个引擎 GL 和同一配置签名复用桥，段依次渲染、立即上传并画入自己的目标；主 GL 释放时一并回收桥的纹理和 Three.js 上下文。
4. **每个子帧重新渲染。** 物体与相机状态由当前时间求出，遵守任意 seek 的约束。Three.js 一侧关闭 tone mapping，由引擎统一后处理；透明桥的色彩顺序按 [ADR 0005](0005-linear-space-compositing.md)。

### 现行实现核对

- [桥实现](../../src/core/three-bridge.js)：`loadThree()` 动态加载依赖；构造器创建独立 canvas 与 `WebGLRenderer`，启用 `preserveDrawingBuffer`，设置 sRGB 输出及 `NoToneMapping`。渲染尺寸跟随引擎物理分辨率。
- 动态加载让未使用 Three.js 的任务不必立即加载该依赖；[Vite 配置](../../vite.config.mjs)同时在 `optimizeDeps.include` 中预先登记 `three`。保留该登记，避免开发服务在渲染中首次发现依赖、重新优化并刷新页面，导致 legacy 推流中断。此约束针对 Vite 开发服务，不是对所有构建器的通用要求。
- 同一实现首次以 RGBA8 分配上传纹理，随后用 `texSubImage2D()` 更新；shader 处理解码、alpha 和 Y 方向。`cover` 不透明铺满，`over` 用 alpha，`add` 使用加法混合。不能将未经解码的裸桥纹理直接视为通用线性图层。
- `getThreeBridge()` 的 WeakMap 按 GL 实例保存桥集合，再按 alpha、抗锯齿和阴影配置区分；因此不是无条件“每个引擎永远只有一个额外上下文”。`dispose()` 调用 renderer 释放并主动丢弃上下文，[GL 清理入口](../../src/core/gl.js)执行注册的回调。
- [镜头骨架](../../src/kit/three.js)先调用 `update`，再 `bridge.render()` 和 `composite()`，随后叠引擎前景；`over` / `add` 在段自己的 render 内重画共享背景，使背景守门能记到该笔绘制。
- [引擎](../../src/core/engine.js)按子帧调用段合成，后处理结果由 [页面](../../src/app.js)经 NV12 推送；[出片实现](../../scripts/cmd/video.mjs)消费该格式。桥没有单独的最终编码流程。

## 后果

- 真网格镜头获得 Three.js 的深度、材质、光照、实例化和阴影能力；引擎的解析投影与 raymarch 仍可按画面需要使用。这是能力边界选择，不能用“是否零依赖”替代视觉需求判断。
- 每次子帧渲染都包含 Three.js 渲染、画布上传与合成，额外上下文也占用资源。本 ADR 不迁入历史沙盒的绝对帧率，因为它不能证明与现行代码、其他机器或 Remotion 路径有同样成本。
- `over` / `add` 要有背景来源，`over` 还需透明桥；只上传透明物体不能算铺满背景。尺寸变化需重新分配纹理，释放责任由主 GL 持有。
- 独立上下文隔离 GL 状态，不会自动修复色彩和预乘错误；颜色、朝向与透明合成仍需 [专用探针](../../tools/probe-three.mjs)验证。本次仅阅读源码，没有重新验证像素或性能。
- [历史 §19.7](../pending/archives/history/STATUS-rounds-11-12.md)记录了 Three.js 直接画布内多物体半透明混合精度的局限；桥侧反预乘只修复上传边界，不能据此宣称多层玻璃的颜色已经得到验证。

## 来源

- [HANDOFF-THREEJS](../pending/archives/history/HANDOFF-THREEJS.md)：开头落地表、§1 图层方案、§4 两种上下文路线、§5 引擎约定、§7 产品前提、§10 待验证假设。
- [STATUS 第十一～十二轮](../pending/archives/history/STATUS-rounds-11-12.md)：§18.1～§18.3 手写遮挡成本、§19.0～§19.4 桥接与接缝、§19.7 未采用的共享上下文及透明混合边界。
- [STATUS 第一～六轮](../pending/archives/history/STATUS-rounds-1-6.md)：§6.4 跨上下文程序对象误用的历史问题。
- 现行依据：[桥](../../src/core/three-bridge.js)、[镜头骨架](../../src/kit/three.js)、[GL](../../src/core/gl.js)、[引擎](../../src/core/engine.js)、[页面](../../src/app.js)、[出片](../../scripts/cmd/video.mjs)、[渲染器选路](../../scripts/lib/cli/renderer.mjs)；本次核实仅为源码阅读。
