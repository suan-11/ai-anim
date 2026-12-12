# 渲染性能实测与复测记录

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

迁移时请将以下内容合并到 [PERF 性能记录](../../pending/reference/PERF.md) §9 之后，沿用原编号。§9 的 Canvas2D 上传优化是 §10 的基线。§10 记录了批量出图、分段导出和推流，§11 记录了评审片段和多时刻截图。§12 对照 Canvas 优化前后的导出耗时，并说明[渲染管线](../../specs/rendering-pipeline.md)和 [NV12 读回](../../adr/0008-nv12-readback.md)的性能瓶颈。

复跑旧引擎命令时显式加 `--renderer legacy`，性能结论只适用于对应机器、任务和采样参数。Remotion 迁移另见[交接记录](../../pending/status/HANDOVER-remotion.md)。

## 10. 批量出图、分段导出和帧传输

2026-12-12 在 §9 的同一台 Windows 机器上，以 `2b8c0fc` 的渲染代码为基线。两轮保留同一工作区的任务登记、分辨率、帧率、采样和编码参数。每条命令独立启动，串行执行，使用不同输出路径，允许 Webpack 使用已有构建缓存。下表给出单次实测，时间从启动 CLI 到进程退出，包含打包、启动浏览器、编码、验片和清理。测试用的短片放大了启动成本，整片提速取决于镜头和分块数。

| 渲染器与任务 | 工作量 | 改前 | 改后 | 提速 |
|---|---|---:|---:|---:|
| Remotion 桥 `reuleaux` | 1080p，自动采样，3 张 PNG | 12.98 s | 5.74 s | 2.26× |
| Remotion 桥 `reuleaux` | 540p，单采样，3 块共 72 帧 | 25.36 s | 14.60 s | 1.74× |
| Remotion 原生 `example-config-only` | 540p，单采样，3 块共 90 帧 | 20.43 s | 13.78 s | 1.48× |
| Remotion 桥 `reuleaux` | 1080p，自动采样，单段 24 帧 | 8.87 s | 7.97 s | 1.11× |
| legacy `demo` | 1080p，自动采样，60 帧 | 8.99 s | 6.31 s | 1.43× |
| legacy `_three-lab` | 1080p，8 子帧，30 帧 | 7.35 s | 5.29 s | 1.39× |
| legacy `demo` | 540p，单采样，240 帧 | 8.18 s | 5.49 s | 1.49× |
| legacy `demo` | 1080p，单采样，120 帧 | 11.27 s | 6.66 s | 1.69× |

### 时间省在哪里

- 多个时刻放进同一条 `still -t` 命令，或一次 `video --segments` 导出多个分块，只打包、打开浏览器和选择合成一次。每块仍独立编码和校验。全部命中缓存时跳过浏览器，复测上表的 72 帧草稿耗时 2.38 s。每次源码检查只解析一次跨任务依赖，发布每个新块和最终文件前仍重读内容并比对签名。
- Remotion 的 `EngineBridge` 用 GPU 查询与 `readPixels` 相同的 256 项 sRGB 表，直接将画面绘到可见画布，省去每帧读回 RGBA、逐行翻转和 `putImageData`。缩放导出同时设置浏览器启动像素比和截图比例，保持小字号栅格化一致。
- legacy 先快速探测本机 Vite。页面用一个 Blob 封装帧头和 NV12，Node 直接将收到的缓冲区切片交给 ffmpeg。每发一帧占一个在途名额，收到一次 `ack` 释放一个，默认最多 4 帧。1080p 单采样的平均收帧间隔从 47.0 ms 降到 20.3 ms。
- 只看 `--breakdown` 的 `wallMs`，排除启动等开销，legacy 1080p 单采样 120 帧从 6.153 s 降到 2.819 s，自动采样 60 帧从 3.871 s 降到 2.466 s。自动采样两轮均有 34 帧用 8 个子帧、10 帧用 24 个、16 帧用 72 个。

### 画面与可靠性

`demo` 和 `_three-lab` 的 18 张基线帧逐像素一致。四组 legacy 视频、原生 Remotion 视频和 `reuleaux` 的三张 PNG 分别与改前逐字节一致。`reuleaux` 本地缺少旧引擎加载所需的旁白，使用 Remotion 检查该任务。

`reuleaux` 两段 MP4 的文件哈希有变化。解码为 YUV420p 后，分块草稿和单段短片的字节平均绝对差分别为 0.011 和 0.242（满量程 255）。同一版旧代码重复导出单段短片也测得 0.242。两段分别用 `verify` 抽查 6 帧，均通过。再将两个版本的桥分别输出 24 张无损 PNG，独立运行之间有个别通道值相差 1–2 级。使用同一张 `outRT` 逐字节对照显示路径和读回路径时差异为零。

### 复测命令

对比前后版本时请换用不同输出目录。重复运行分段命令会优先复用通过校验的分块，测重新编码时可加 `--force`。

```sh
node scripts/anim.mjs still reuleaux -t 1,1.3,1.6 --samples auto -o out/_bench/still
node scripts/anim.mjs video reuleaux --draft --from 1 --to 3.4 --samples 1 --segments 0.8 --noaudio -o out/_bench/chunks.mp4
node scripts/anim.mjs video example-config-only --draft --from 0 --to 1.5 --segments 0.5 --noaudio -o out/_bench/native.mp4
node scripts/anim.mjs shot reuleaux --from 1 --to 1.8 --samples auto -o out/_bench/shot.mp4
node scripts/anim.mjs video demo --renderer legacy --draft --scale 1 --from 1 --to 2 --samples auto --breakdown --noaudio -o out/_bench/auto.mp4
node scripts/anim.mjs video _three-lab --renderer legacy --draft --scale 1 --from 2 --to 2.5 --samples 8 --breakdown --noaudio -o out/_bench/three.mp4
node scripts/anim.mjs video demo --renderer legacy --draft --from 1 --to 5 --samples 1 --breakdown --noaudio -o out/_bench/draft.mp4
node scripts/anim.mjs video demo --renderer legacy --draft --scale 1 --from 1 --to 3 --samples 1 --breakdown --noaudio -o out/_bench/fullsize.mp4
node tools/probe-frame-output.mjs
node tools/smoke-backpressure.mjs demo 0.5 30 12
node tools/test-export-fidelity.mjs
```

## 11. 评审短片和多时刻截图

2026-12-12 在 §9 的机器上，以合入 PR #23 的 `290dea2` 为基线。两轮均用 Remotion、`--scale 0.5 --samples 1`，独立输出，按原帧率计时。`still` 从进程启动量到退出。评审采集只计 `captureOpening`，包含写 PNG、编码、混音轨封装和验片，另列计入启动会话的时间。下表是单次实测。

| 工作量 | 改前 | 改后 | 提速 |
|---|---:|---:|---:|
| `j-lens` 开头和兑现处两段短片、22 张定点图 | 92.42 s | 14.20 s | 6.51× |
| 同一项计入打包和打开浏览器 | 94.45 s | 16.25 s | 5.81× |
| `still reuleaux` 12 个时刻 | 11.28 s | 7.39 s | 1.53× |
| `still example-config-only` 12 个时刻 | 9.79 s | 6.59 s | 1.48× |

原先每张 PNG 都单独调用 `renderStill`，即便浏览器已经启动，页面仍会重新加载。连续片段现在每段调用一次 `renderFrames`，复用两个页面，按原片帧号写出无损 PNG。两种渲染器都直接从这些 PNG 中保留定点图。`j-lens` 从渲染 150 张降到 128 张，短片仍为 90 帧和 38 帧。非连续时刻沿用 `renderStill`，每批最多 4 张，按请求顺序写入，遇到错误先等同批结束再关闭浏览器。

两组 `still` 共 24 张 PNG 前后逐字节相同。`j-lens` 两段短片各自的 AAC 音轨、帧数和时长相同。22 张定点图的 34,214,400 个 RGB 通道值中有 138 个发生变化，最大差 2 级（满量程 255）。两段 H.264 解码后的 RGB 平均绝对差分别为 0.149 和 0.027。`video` 的渲染与编码逻辑没有改动，整片导出不能套用上表的评审提速倍数。

```sh
node scripts/anim.mjs still reuleaux -t 1,1.3,1.6,2.2,2.7,3.03,3.6,4.25,5.1,5.7,6.1,6.9 --samples 1 --scale 0.5 -o out/_bench/bridge-stills
node scripts/anim.mjs still example-config-only -t 0,0.2,0.7,1.25,1.6,2.1,3.8,4.1,5.9,8,9,10.2 --samples 1 --scale 0.5 -o out/_bench/native-stills
node tools/test-opening-capture.mjs --media
node tools/test-export-fidelity.mjs
```

## 12. 从 Canvas 上传优化前到当前的端到端复测

2026-12-12，使用 §9 的同一台 Windows 机器（Ryzen 7 3700X、RTX 2060、Chrome 158、Node 26.13.0）。`6069606` 是 Canvas 上传优化前的版本，`62081b0` 是这一轮开始时的版本。旧版从 Git 导出到独立目录，使用相同的依赖和机器，三个样片的任务代码在两个提交间均无变化。

### 先估计流水线能跑多快

把 legacy 导出的绘制与读回、浏览器到 Node 的传输、向 ffmpeg 喂帧与编码分开测。每个阶段独占资源时的平均用时依次记为 P、T、E，单位为毫秒每帧。在三个阶段可以充分重叠、各自吞吐稳定的假设下，估算稳态上限为 `1000 / max(P, T, E)` fps。完全串行时对应 `1000 / (P + T + E)`。它们是这段工作负载的参考值。实际渲染还有 GPU 同步、CPU 争用、不同帧采样量的波动、编码器排空和文件写入等成本。

隔离测试固定 `demo` 1–2 秒、1080p、60 帧、每 30 帧检查一次浮点异常。预热后取三轮中位数。传输用同尺寸 NV12 帧、12 字节帧头和 4 个在途名额，Node 收到就应答。编码用预热时采集的 60 张实际 NV12 帧，保留 stdin 管道、翻转和 x264 `veryfast`、CRF 20、`grain`、`aq-mode=3`。计入编码器启动和排空，丢弃编码输出，排除 MP4 封装和磁盘写入。

| 版本与采样 | 绘制及读回 P | 传输 T | 编码 E | 估算上限 | 最慢阶段 |
|---|---:|---:|---:|---:|---|
| 本轮开始，自动 | 20.07 ms | 8.40 ms | 12.67 ms | 49.8 fps | 绘制及读回 |
| 优化后，自动 | 18.64 ms | 9.01 ms | 12.74 ms | 53.6 fps | 绘制及读回 |
| 本轮开始，单采样 | 4.91 ms | 8.27 ms | 12.73 ms | 78.5 fps | 编码 |
| 优化后，单采样 | 3.19 ms | 9.45 ms | 12.82 ms | 78.0 fps | 编码 |

同一段 60 帧实际渲染编码，自动采样中位数为 30.4 fps，单采样补测一次为 49.3 fps。自动采样每帧平均 27.73 个子帧，仅绘制及读回就超过了 60 fps 的每帧 16.67 ms 预算。单采样有更大空间，下一步优先量化 x264 与浏览器争用 CPU 的成本。

### 逐项优化

1. 并行启动浏览器和私有 Vite。服务监听成功后通过进程消息返回实际端口。私有服务先监听当前任务，用到跨任务模块时再补充监听。常驻预览仍会发现新任务。只改最后这项监听范围，自动采样 60 帧的整条命令中位数从 5.113 秒降至 4.597 秒。
2. 把帧头和 NV12 复制到独立缓冲，转交 Worker，由发送线程构建 Blob。主线程继续绘制，收到一个 ACK 才释放一个名额。隔离传输多花了约 0.6–1.2 ms/帧，整条流水线能把更多时间用于并行工作。直接跨线程传 Blob 的尝试在连续推流中出现过断连，已弃用。无法启动 Worker 时回退到主线程直发。
3. 浮点检查保持首帧与每 30 帧一次的频率。GPU 逐像素检查 RGB，每 8×8 像素输出一个标记。1080p 正常帧只需读回 129,600 字节，原来为 33,177,600 字节。异常帧、自定义阈值和不支持的 GL 状态都沿用全图读回与精确计数。自动采样中，检查摊到每帧的用时从 1.615 ms 降至 0.043 ms。
4. Remotion 打包和打开浏览器并行。导出不超过 2 秒的片段时最多用 2 页，长段沿用 4 页。解码计数和检查时间戳并行。同一次来源签名共用已读的源码及解析路径，每次发布前重新读取文件，保留中途改动检测。

开发时对同一段 `demo` 自动采样的单次试跑，先并行启动，整条命令用时 5.766 秒，再加发送线程为 5.316 秒，加入 GPU 预检后为 5.247 秒，改为独立 Vite 进程并优化来源检查后为 4.918 秒。这些读数用来选择方向。下表直接对照三个版本，避免连乘不同轮次的倍数。

### 从启动命令到进程退出

每个版本、每项各跑三次，串行、独立启动、使用不同输出目录。不复用成片和已渲染分块，允许构建工具使用已有缓存。使用 §10 的六条视频命令，保持时段、分辨率、帧率、采样与编码参数一致。表内时间为中位数，包含启动、打包、渲染、编码、验片及清理。合计按每种工作各执行一次加总中位数，任务占比不同会得到不同的总倍数。

| 任务 | Canvas 优化前 | 本轮开始 | 当前 | 本轮提速 | 累计提速 |
|---|---:|---:|---:|---:|---:|
| legacy `demo` 1080p 自动，60 帧 | 64.053 s | 5.935 s | 4.597 s | 1.29× | **13.93×** |
| legacy `demo` 1080p 单采样，120 帧 | 14.293 s | 6.425 s | 5.018 s | 1.28× | 2.85× |
| legacy `_three-lab` 1080p 8 子帧，30 帧 | 14.727 s | 4.659 s | 3.751 s | 1.24× | 3.93× |
| legacy `demo` 540p 单采样，240 帧 | 9.830 s | 4.930 s | 3.865 s | 1.28× | 2.54× |
| Remotion `reuleaux` 1080p 自动，24 帧 | 27.946 s | 8.172 s | 7.161 s | 1.14× | 3.90× |
| Remotion `reuleaux` 540p 单采样，3 块 72 帧 | 28.141 s | 14.856 s | 12.264 s | 1.21× | 2.29× |
| **六项合计** | **158.990 s** | **44.977 s** | **36.656 s** | **1.23×** | **4.34×** |

相对 Canvas 优化前，六项共节省 76.9% 的等待时间。相对本轮开始，节省 18.5%。另测 `j-lens` 片头 3 秒 90 帧，本次单跑 16.54 秒，和 §9 留存的 233.40 秒历史单次结果相比约 14.11×。`6069606` 当时未收录这个任务，故该项单列，不计入六项合计。历史视频和当前视频解码后，90 帧的 8 位 RGB 平均绝对差为 1.062，最大单通道差为 82。

### 仅看 legacy 渲染与编码

下面取 `--breakdown` 的 `wallMs`。`demo` 自动采样的 60 帧中，8、24、72 子帧各有 34、10、16 帧，合计 1,664 个子帧。各版本均保留这些采样。

| 任务 | Canvas 优化前 | 本轮开始 | 当前 | 当前帧率 | 累计提速 |
|---|---:|---:|---:|---:|---:|
| 1080p 自动 | 59.414 s | 2.490 s | 1.973 s | 30.4 fps | **30.11×** |
| 1080p 单采样 | 9.641 s | 2.973 s | 2.344 s | 51.2 fps | 4.11× |
| 1080p Three.js | 9.709 s | 1.125 s | 0.873 s | 34.4 fps | 11.12× |
| 540p 单采样 | 5.311 s | 1.706 s | 1.249 s | 192.2 fps | 4.25× |

连续推流另用 `demo` 0–16 秒，1080p 单采样，ffprobe 复核 960 帧完整，渲染编码耗时 15.177 秒，即 63.3 fps。这组使用无声草稿的编码参数。正式版的慢速编码、音轨和不同镜头需要单独实测。

### 画面和失败路径复核

- 四项 legacy 在各自的 9 次导出中 MP4 的 SHA-256 分别完全一致。`demo` 14 帧和 `_three-lab` 4 帧的历史像素基线最大差均为 0。另以自动采样对照 `6069606` 的甩镜转场，12.71 秒的 6,220,800 个 RGB 通道值中有 15 个相差 1 级，13.10 秒的暗场完全相同。GPU 预检和逐像素读回对照 32 组，包含非整块边缘、NaN、正负无穷和阈值上下界。
- Remotion 的独立导出存在微小差异。以 Canvas 优化前第一轮为参照，逐帧比较 8 位 RGB，三次新导出的平均绝对差为 0.214–0.303（24 帧）与 0.010–0.054（72 帧），最大单通道差分别为 54、42。旧版 24 帧重复导出本身的平均差为 0.300–0.402。`verify` 复核 `demo`、`reuleaux` 单段和分块、`j-lens` 合计 25 帧，覆盖两处分块接缝的前后帧。
- 限速编码器测试完整输出 15 帧。中途改源码时渲染失败且未留下残片。两个 CLI 私有服务自动避开占用的端口，当前任务和跨任务导入都能检测到文件变更。`demo` 与 `_three-lab` 的 `check` 均无硬错误，样片已有的版面、节奏和抖动提示保留。

### 复测

在各版本中按 §10 的命令更换输出目录，分别计时。新版另提供以下隔离测试与验收命令。隔离探针会暂存约 178 MiB 原始帧，测速时不要同时运行其他渲染。

```sh
node tools/probe-render-pipeline.mjs auto 3
node tools/probe-render-pipeline.mjs 1 3
node tools/probe-finite-scan.mjs
node tools/probe-frame-output.mjs
node tools/test-private-vite.mjs
node tools/smoke-backpressure.mjs demo 0.5 30 12
node scripts/anim.mjs video demo --renderer legacy --draft --scale 1 --from 0 --to 16 --samples 1 --breakdown --noaudio -o out/_bench/long.mp4
```
