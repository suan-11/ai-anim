# 渲染性能实测与复测记录

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

迁移时请将以下内容合并到 [PERF 性能记录](../../pending/reference/PERF.md) §9 之后，沿用原编号。§9 的 Canvas2D 上传优化是 §10 的基线。§10 记录了批量出图、分段导出和推流，§11 记录了评审片段和多时刻截图。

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
