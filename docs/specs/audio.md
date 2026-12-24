# 音频特征与节拍查询

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

规定场景如何使用预计算音频特征、节拍网格和打击事件，使画面查询只依赖当前时间。

适用范围：legacy 引擎的 [`MusicData`](../../src/core/audio.js)、[`analyzePCM()`](../../src/core/audio-analysis.js)、任务加载与 CLI 音轨选择；本页数值为这些实现的代码默认值或算法参数。

## 分析轨与成片音轨

任务的 `audio` 接受相对任务目录的单轨字符串，或 `{ music, vo, mix }`：

| 用途 | 对象写法的选择顺序 |
|---|---|
| 特征分析、`ctx.music`、`f.a`、`f.beat` | `music ?? mix ?? vo` |
| 成片封装音轨 | `mix ?? music ?? vo` |

单轨字符串同时用于分析和封装。配置分轨只是在两种用途间选择输入，**不会自动混音**；同时提供 `music` 和 `vo`、却没有 `mix` 时，封装会选音乐，旁白不会自动加入。因此带配乐和旁白的任务应提供已经制作好的混音轨。

## 分析产物与加载

`node scripts/anim.mjs analyze <任务名>` 调用 [`analyzeTaskAudio()`](../../scripts/lib/cli/audio.mjs)，把分析轨转成单声道、22050 Hz、16 位 PCM WAV，再调用 `analyzePCM(pcm, sampleRate)`。默认分析结果写在任务音频目录，文件名为 `<分析轨名>.analysis.json`；中间 WAV 位于任务输出目录。命令入口见 [`analyze.mjs`](../../scripts/cmd/analyze.mjs)。

FFT 窗长为 `2048`，步长 `HOP = 1024`。特征帧率为 `sampleRate / 1024`，与视频帧率无关：CLI 的 22050 Hz 输入约为 **21.533 Hz**；浏览器解码路径请求 44100 Hz，若返回该采样率则约为 **43.066 Hz**。同一 PCM 和参数可重复计算，但不同解码、重采样路径不能仅因算法相同就视为完全相同的输入。

JSON 包含：

- `duration`、特征 `fps`、估计 `bpm`、节拍拟合信息 `tempo`。
- 秒单位的 `beats`、`downbeats`，以及 `{ t, s }` 打击事件 `kicks`、`snares`、`hats`。
- `{ t, energy }` 能量段落 `sections`。
- 按特征帧排列的包络 `rms`、`low`、`bass`、`mid`、`high`、`vocal`、`flux`、`centroid`。

CLI 将包络保留三位小数，分析器将拍时刻与打击事件时间、强度保留四位小数。已有分析文件若带 `grid.provenance = 'score'`，CLI 默认保留谱面网格；显式设置 `ANIM_ANALYZE_FORCE` 才允许重新分析覆盖。

`MusicData.load(url, { analysisUrl, onProgress })` 的 `analysisUrl` 接受单个 URL 或候选数组，按顺序尝试读取 JSON，直到取得含 `beats` 数组的数据。候选全部失败时，有音频 URL 才退回浏览器取音频、解码为单声道并分析；音频 URL 为空则抛错。

legacy 页面用共用的 [`analysisPaths()`](../../src/core/task-media.js) 依次生成候选：任务显式 `analysis`、分析轨旁的同名 `.analysis.json`、任务 `audio/` 下该分析轨同名的 `.analysis.json`；重复路径去重。即使显式表不可读，也继续尝试后续候选。只配置 `analysis` 而没有音轨的静音任务也能使用该表的实际拍点。生产渲染应共用同一份预计算数据，避免重复解码产生输入差异。

legacy `video` 与 `shot` 共用 [`prepareRenderAudio()`](../../scripts/cmd/video.mjs)：有可分析音轨且目标分析文件不存在时，先调用分析器补一次；文件已经存在时直接沿用。自动分析可能失败并发出警告，不能仅因命令尝试过分析就认定 JSON 已生成；没有预计算数据时，页面仍会尝试浏览器加载。

脚本拼装的 WAV 不一定能被浏览器解码。`MusicData.load()` 在解码失败时会报错；可先运行 `analyze` 生成预计算 JSON，或换为浏览器可解码的 mp3/m4a。预计算 JSON 路径有效时无需浏览器解码原音频，仍须确保封装所用音轨可用。

## 查询契约

`ctx.music` 为 `MusicData`；未配置音轨与分析表时使用 `SILENT`，可以安全调用下表接口。`MusicData` 的包络为 `Float32Array`，拍表为时刻数组，打击与段落为对象数组；不能把所有字段都当作类型化数组。

| 元数据 | 语义 |
|---|---|
| `url` | 构造时提供的音频 URL，未提供时为空串 |
| `hasAudio` | `!!url`；`SILENT` 为 `false`，不表示是否检测到非静音内容，也不验证封装轨是否可用 |
| `frameDt` | `1 / music.fps`，特征帧之间的秒数，与视频帧步长不同 |

`music.hasAudio` 只表示构造时给了非空音频 URL，不能用来判断是否有节拍数据；只加载 `analysis` 的静音任务可以有实际拍点而 `hasAudio` 仍为 `false`。完全没有音轨或分析表时仍提供安全的 `SILENT`，不要用 `if (!ctx.music)` 判断。包络不插值，如需连续响应，可对包络数据做固定时间窗平滑后按 `t` 查询，保持与调用历史无关。

| 接口 | 当前实现的返回语义 |
|---|---|
| `at(t)` | 特征快照；包络下标为 `round(t * fps)`，夹到包络有效范围，不插值；打击强度见下文 |
| `beatAt(t)` | 连续拍号；邻拍之间线性插值，第一拍之前按周期向回外推；无拍表时返回 `t * bpm / 60` |
| `barAt(t)` | `beatAt(t) / 4` |
| `timeOfBeat(i)` | 将 `i` 向下取整后查拍表；负索引与末尾之外按周期外推；有拍表时不提供分数拍插值 |
| `nearestBeat(t)` | 拍表中距离最近的时刻；无拍表时原样返回 `t` |
| `hits(kind, t0, t1)` | 返回 `[t0, t1)` 内的事件；`kind` 使用 `kick`、`snare` 或 `hat` |
| `hit(kind, t, halfLife = 0.12)` | 过去打击事件的指数衰减脉冲；参数单位为秒，表达式使用 `exp(-(t-h.t)/halfLife)`，不是数学上的半衰期换算 |
| `pulse(t, period = 1, halfLife = 0.15)` | 与拍表无关的秒周期脉冲：相位余时 `since = ((t % period) + period) % period`，返回 `exp(-since/halfLife)` |
| `sectionAt(t)` | 最近开始的能量段落；空表为 `null`，早于首段时返回首段 |

`hit()` 当前按数组顺序扫描，并在遇到距当前时间超过 `halfLife * 8` 的过去事件后立即结束。分析器产出的事件按时间升序排列，因此长序列中不能把此方法当作可靠的“最近一次打击”查询；需要明确选择事件时先用 `hits()` 取得所需时间窗，再按 `t` 直接计算响应。此实现边界不影响 `at(t)` 的邻近打击窗口。

`timeOfBeat()` 与时间线 `{ beat }` 解析并不等价：后者对拍表内分数拍插值，见[场景与时间线](scene-and-timeline.md#时间的单位与解析)。

## 帧音频快照

每次场景求值时，`f.a = music.at(f.t)`。以下是分析器的归一化通道，通常在 `0..1` 内；频率边界是 FFT 频段的名义范围，实际离散频点受采样率和 Nyquist 上限约束。

| 通道 | 含义 |
|---|---|
| `rms` | 整体能量包络；并非绝对响度单位 |
| `low` | 名义 20–140 Hz 低频能量 |
| `bass` | 名义 140–400 Hz 能量 |
| `mid` | 名义 400–2000 Hz 能量 |
| `high` | 名义 2000–14000 Hz 能量；CLI 22050 Hz 输入最高只能覆盖约 11025 Hz |
| `vocal` | 名义 400–6000 Hz 能量近似，不是人声分离结果 |
| `flux` | 正向谱变化的归一化起音包络，已平滑 |
| `centroid` | 归一化谱质心，不是 Hz 原值 |
| `kick`、`snare`、`hat` | 事件与 t 的时间差绝对值小于 `0.06` 秒时，取 `s * (1 - distance / 0.06)` 的最大值；可响应当前时刻之后的邻近事件 |

邻近打击快照与 `hit()` 的过去事件衰减脉冲含义不同，不能互换。`f.beat` 来自 `music.beatAt(t)`，`f.bar = beat / 4`，`f.beatPhase = beat - floor(beat)`；使用 `SILENT` 时默认 BPM 为 120，因此拍号仍随 `t * 2` 增长，包络与打击强度为零。

## 来源

- [旧 ENGINE §10](../archives/extracted/spec/ENGINE.md)：§10.1–10.3。
- 核实实现：[`audio.js`](../../src/core/audio.js)、[`audio-analysis.js`](../../src/core/audio-analysis.js)、[`task-media.js`](../../src/core/task-media.js)、[`tasks.js`](../../src/tasks.js)、[`app.js`](../../src/app.js)、[`engine.js`](../../src/core/engine.js)。
- 核实 CLI：[`audio.mjs`](../../scripts/lib/cli/audio.mjs)、[`analyze.mjs`](../../scripts/cmd/analyze.mjs)、[`video.mjs`](../../scripts/cmd/video.mjs)。
