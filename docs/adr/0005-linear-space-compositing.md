# ADR 0005：线性空间合成与预乘边界

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

状态：已采用

记录内部合成保持线性光、显示编码放在输出边界，以及不同图层各自处理 alpha 的原因。

适用范围：legacy 的 WebGL2 渲染、Canvas2D 图层、Three.js 桥及 RGBA / NV12 输出；不据此推定 Remotion 内部的色彩实现。当前命令的渲染器选择见 [选路实现](../../scripts/lib/cli/renderer.mjs)。

## 背景

早期引擎已经在线性光中合成和后处理，但预览与导出没有共享完整的输出约定：屏幕 blit 做了 sRGB 编码，导出却直接量化线性渲染目标。标定夹具因此发现预览正常、导出偏暗。第一轮修复把显示编码补到导出入口，保留线性读回供诊断，见 [第一～六轮记录 §1](../pending/archives/history/STATUS-rounds-1-6.md)。

Three.js 接入后暴露了另一条边界：该桥的画布数据包含在 sRGB 编码空间中预乘的颜色。直接使用 sRGB 纹理硬件解码，再在线性空间除 alpha，不能还原正确颜色。第十二轮用已知底色和半透明前景定位了这个顺序问题，见 [第十一～十二轮记录 §19.3](../pending/archives/history/STATUS-rounds-11-12.md)。这项发现只支持该桥的处理方式，不能扩张为所有画布上传都必须使用同一条路径。

## 决定

1. **内部统一在线性光中计算。** 场景、图层合成、子帧求平均与后处理使用线性值；显示编码由输出边界负责。调色板传给着色器和矢量的是线性颜色，Canvas2D 的 CSS 颜色则由线性值转换成 sRGB 字符串。
2. **每条输出路径都完成自己的编码。** 预览经 blit shader 编码；RGBA 导出经 `Engine.readPixels()` 编码；NV12 路径先做 sRGB 编码再转换 YUV。诊断用的 `readLinearPixels()` 保留线性量化值，不能替代显示输出。
3. **预乘是局部边界约定。** 不设置一个覆盖全引擎的“源总是预乘”规则。矢量批输出预乘色，通用 Pass 默认输出直通色；Canvas2D 与 Three.js 分别按各自上传和合成协议接入。
4. **Three.js 透明 over 先反预乘、后解码。** 桥按 RGBA8 上传编码值，在 shader 内仍处于编码空间时除 alpha，再 `toLinear()`，最后交给直通 alpha 混合。其具体图层架构见 [ADR 0006](0006-threejs-separate-gl-context.md)。

### 现行实现核对

- [渲染目标与合成实现](../../src/core/gl.js)：`RT` 默认使用 RGBA16F；`LineBatch` 片元输出 `rgb × alpha × coverage`，混合因子为 `ONE / ONE_MINUS_SRC_ALPHA`；`Pass.render()` 默认混合使用 `SRC_ALPHA / ONE_MINUS_SRC_ALPHA`。调用者必须匹配源的含义。
- 同一文件的 `Layer2D.upload()` 最终交付直通 alpha 的 SRGB8_ALPHA8，采样时硬件解码；内部 GPU 中转与直接上传的边界见[渲染管线](../specs/rendering-pipeline.md#compositor-图层接口)。`Compositor.draw()` 的 `premult` 缺省为 false；通用合成器先快照目标再读源与快照，避开纹理同时作为读源和写目标的反馈回路。
- [引擎](../../src/core/engine.js)在场景渲染后对已上传的文字图层自动 `comp.draw(..., {premult:false})`，并在子帧平均之后运行后处理；屏幕 blit 与 `readPixels()` 分别完成显示编码。[页面推流](../../src/app.js)实际调用独立的 `readNV12()`，其出片选择见 [ADR 0008](0008-nv12-readback.md)。
- [Three.js 桥](../../src/core/three-bridge.js)的实际 `upload()` 使用 RGBA8；合成 shader 先反预乘再解码，`over` 启用该分支。[颜色与 alpha 探针](../../tools/probe-three.mjs)以已知颜色、朝向和线性 over 结果作比较；本次只阅读其判据，未运行。

## 后果

- 预览和导出共享线性结果，但 RGBA、NV12 和有损成片仍有不同的量化或色度采样误差；共同色彩目标不等于交付字节逐一相同。
- 反预乘必须发生在原先乘 alpha 的空间；把所有源都送进同一解码或除法分支，会再次产生半透明边缘偏暗。后续接入其他图像来源时，需要验证其实际数据。
- [Three.js 桥](../../src/core/three-bridge.js)文件头仍写 SRGB8_ALPHA8 上传，构造器附近也将画布描述为直通 alpha；这些注释与实际 RGBA8 上传和 `over` 反预乘分支冲突，本 ADR 以可执行代码为准。
- [通用合成器](../../src/core/gl.js)的注释已与最终直通 alpha 纹理及引擎传 `premult:false` 的行为一致。源码中的上传校准与回退不替代本机像素验收；若要判定浏览器或驱动上的实际效果，仍需运行 [Canvas 上传探针](../../tools/probe-canvas-upload.mjs)与颜色探针。
- [引擎](../../src/core/engine.js)会自动合成文字，但现有部分模板仍有手动合成；重复叠加的实际色差未在本次量化，不能把自动与手动同时调用描述为推荐用法。

## 来源

- [STATUS 第一～六轮](../pending/archives/history/STATUS-rounds-1-6.md)：§1 导出缺显示编码、§11.4 未上传图层导致黑帧。
- [HANDOFF-THREEJS](../pending/archives/history/HANDOFF-THREEJS.md)：开头落地订正、§10 色彩与朝向验证假设。
- [STATUS 第十一～十二轮](../pending/archives/history/STATUS-rounds-11-12.md)：§19.3 预乘边界、§19.6 颜色接缝。
- 现行依据：[GL 与合成](../../src/core/gl.js)、[引擎](../../src/core/engine.js)、[Three.js 桥](../../src/core/three-bridge.js)、[页面输出](../../src/app.js)、[CLI 渲染器选路](../../scripts/lib/cli/renderer.mjs)；以上核实均为源码阅读，未进行渲染验证。
