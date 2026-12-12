# ADR 0008：NV12 出片与回读优化，按实际瓶颈决定

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

状态：已采用

记录采用 GPU NV12 转换与 R8/RG8 直接回读，并以实测瓶颈决定后续优化的原因。

适用范围：legacy 的浏览器 → WebSocket → Node → ffmpeg 出片路径；不把这些格式与性能结论套到 Remotion。当前渲染器选择见 [CLI 选路](../../scripts/lib/cli/renderer.mjs)。

GPU NV12 与 R8/RG8 回读已经落地；WebCodecs、PBO 及其他候选不因本记录而成为已采用方案。

## 背景

[第九轮记录 §16.2](../pending/archives/history/STATUS-rounds-7-10.md)先定位到每帧分配大缓冲和编码循环，复用缓冲后才在 §16.4 量到浏览器外传 RGBA 的开销。第十轮据此把 GPU 生成的 NV12 直接传给 ffmpeg，减少传输字节。[R8/RG8 交接](../pending/archives/history/HANDOFF-R8RG8.md)随后发现 NV12 已紧凑传输，GPU 回读却还用 RGBA 中转并由 CPU 紧凑化，因而再优化这一边界。

这些结论依赖具体阶段和机器。后续另一台仅有 AMD 核显的环境在多子帧样本中以渲染阶段为主，见 [性能记录 §8](../pending/reference/PERF.md)。所以“传输永远是瓶颈”不能作为继续重做出片流程的理由。

## 决定

1. **传输采用 NV12。** 在 GPU 上将线性最终结果先编码到 sRGB，再按 BT.709 limited 转为全分辨率 Y 与半分辨率交错 UV，色度使用 2×2 盒式平均；WebSocket 推送两平面，ffmpeg 直接消费 NV12。
2. **回读使用 R8 / RG8 的紧凑格式。** 两平面分别按 RED / RG 回读到最终缓冲，去掉 RGBA 中转和 CPU 紧凑化循环。回读期间设置 `PACK_ALIGNMENT=1`，防止非四字节对齐行宽产生填充，结束后恢复为 4。
3. **保持 RGBA 显示读回入口。** 静帧、颜色标定与渲染基线仍走 sRGB RGBA；NV12 属于另一个输出边界，需要专门验证，不能用 `check` 或 RGBA 基线替代其正确性证据。
4. **后续优化由真实管线计时决定。** 分开测量 render、NV12 回读、Node 收帧与 ffmpeg 背压。历史后续决策是渲染占主导时优先查子帧、着色器与可用 GPU，暂不上 WebCodecs；更换机器、场景或采样条件后重新测量。

### 有范围的历史证据

以下是历史实测，未经本次复跑；容量以十进制 MB 表示。前两行来自 [性能记录 §5](../pending/reference/PERF.md)，该记录将 2026-10 的参考机限定为 Ryzen 7 5800H、Radeon 核显 + RTX 3070 Laptop、Windows、无头 Chrome、legacy、1920×1080；具体两次对照未逐项给出强制 GPU 旗标，不能将其改称独显结果。

| 日期、机器与渲染器范围 | 同条件对照 | 结果与意义 |
|---|---|---|
| 2026-10，上述 5800H 参考机，legacy | promo 的 10–16 秒，360 帧，`samples=1`，RGBA → NV12 推流 | 47.9 秒 → 29.3 秒，即 7.5 → 12.3 fps；这组基准证明当时减少传输字节有效 |
| 2026-10-17，上述参考机，R8/RG8 支持记录限定 ANGLE / AMD / D3D11，legacy | `_calib` 的 0–12 秒，720 帧，`samples=1`，RGBA 平面回读 → R8/RG8 | 背靠背旧实现 47.8 秒，新实现三次 44.3–44.6 秒，代表值 44.5 秒；约省 4.6 ms/帧，不能与另一轮 51.7 秒旧测混成同一 A/B |
| 2026-11-13，仅 AMD Radeon 核显、ANGLE / D3D11 0x00001636，CPU 型号未载，legacy | demo、`_three-lab`、pv-king，各选约 5 秒，记录声明 `samples=auto` | render 占墙钟约 87–94%，回读约 10–11 ms/帧，背压低于 3%；支持该环境暂不迁移 WebCodecs |

最后一行的分辨率未作为确定条件迁入：原文 §8.2 写“1080p 草稿档”，而现行 [perf 分段计时](../../scripts/cmd/perf.mjs)启动 `video --draft --samples auto`，默认草稿缩放为 0.5。原始测量分辨率没有在本次重新确认。

### 现行实现核对

- [GL](../../src/core/gl.js)的 NV12 shader 先 `toSRGB()` 再矩阵转换；`readNV12()` 使用 R8 / RG8、紧凑输出缓冲及上述对齐设置，复用 RT、Pass 和缓冲。编码 pass 设 `noFull`，不冒充背景绘制。
- 对偶数宽高，NV12 为每像素 1.5 字节。1920×1080 的格式容量推导为 RGBA 8.29 MB、NV12 3.11 MB；旧双平面都按 RGBA 回读共 10.37 MB，新回读 3.11 MB。这是尺寸计算，不是本次测得的吞吐。
- [引擎](../../src/core/engine.js)封装 NV12 入口；[页面](../../src/app.js)在渲染后回读，添加帧头并通过 WebSocket 发送。[出片 CLI](../../scripts/cmd/video.mjs)用 `-pix_fmt nv12` 输入，输出 `yuv420p`；[滤镜函数](../../scripts/lib/render-output.mjs)只做 vflip 和 BT.709 / limited 标记，不再执行 RGB→YUV。
- [R8 探针](../../tools/probe-r8.mjs)比较 R8/RG8 与 RGBA8 的同图案通道，覆盖对齐与非对齐行宽；[NV12 探针](../../tools/probe-nv12.mjs)用 CPU 参考转换比较 GPU 输出。后者当前判据为长度正确、差值大于 3 的字节数为零且均差小于 0.5，不能把历史“±1 实测”当作现行硬阈值。
- [分段计时实现](../../scripts/cmd/video.mjs)输出 render、回读、收帧和背压读数，并提示渲染占比大于 70% 时优先查渲染，传输加编码占比大于 40% 时再考虑 WebCodecs。这是项目决策启发值，不是硬件通用阈值；render 计时包围 `engine.render()`，不是独立 GPU 计时器。

## 后果

- 既有成片已经进行 4:2:0 色度采样；转换移到 GPU 后仍会改变下采样滤波器核，不能声称与旧 swscale 路径逐字节相同。sRGB、预乘与输出边界的共同约定见 [ADR 0005](0005-linear-space-compositing.md)。
- 输入缺少 range 元数据，必须显式保留 limited 色彩标记，否则播放器可能改变对比度；新编码格式需要验证真实出片路径，普通渲染基线无法覆盖该故障面。
- [R8/RG8 交接](../pending/archives/history/HANDOFF-R8RG8.md)早期把 UV 按 RGBA 回读量写成约 0.83 MB，后来 [性能记录 §5.6](../pending/reference/PERF.md)订正为 2.07 MB；本 ADR 使用尺寸计算后的数值。
- 现行 [回读代码](../../src/core/gl.js)直接使用 R8/RG8，没有交接提案中的运行时能力检测或 RGBA 回退。历史探针通过仅证明已测 ANGLE 环境；其他平台兼容性不能由此推定。奇数宽高的 NV12 边界也未在本次验证。
- WebCodecs 会改变编码分片、质量控制、分块与验收接线，原文因此保留为更大的候选；PBO 的历史建议也没有成为现行出片协议。本次不根据旧吞吐数字恢复这些方案，亦未执行任何性能或渲染测试。

## 来源

- [STATUS 第七～十轮](../pending/archives/history/STATUS-rounds-7-10.md)：§16.2 缓冲分配、§16.4 传输测量、§17.0～§17.3 NV12 选择与专用量具。
- [HANDOFF-R8RG8](../pending/archives/history/HANDOFF-R8RG8.md)：开头执行订正、§1 瓶颈重估、§2 两平面直接回读、§3 能力探针、§4 出片路径验收。
- [性能记录](../pending/reference/PERF.md)：开头机器与渲染器范围、§5.2 / §5.4 / §5.6 历史 A/B 与字节数订正、§8.1～§8.4 另一环境的分段计时与暂不迁移决定。
- 现行依据：[GL](../../src/core/gl.js)、[引擎](../../src/core/engine.js)、[页面](../../src/app.js)、[出片](../../scripts/cmd/video.mjs)、[滤镜与流选项](../../scripts/lib/render-output.mjs)、[perf](../../scripts/cmd/perf.mjs)、[R8 探针](../../tools/probe-r8.mjs)、[NV12 探针](../../tools/probe-nv12.mjs)。本次核实仅为源码阅读。
