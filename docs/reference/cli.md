# CLI 参考

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

查询 anim 命令入口、渲染器选路、输出参数与 legacy 浏览器协议。

适用范围：仓库当前的 `node scripts/anim.mjs`。Remotion 与 legacy 共用命令入口，但不共用全部参数和默认值；本文按路径标注。制作与正式交付授权遵守 [AGENTS.md](../../AGENTS.md) §1。

## 入口与渲染器选择

```sh
node scripts/anim.mjs help
node scripts/anim.mjs tasks --json
node scripts/anim.mjs shots
npm run dev
npm run dev:legacy
```

`npm run dev` 与 `npm run studio` 打开 Remotion Studio；旧 WebGL 预览用 `npm run dev:legacy`。无命令时打印帮助。依赖版本与安装入口以 [package.json](../../package.json) 为准。

选路按以下顺序：

1. 显式 `--renderer remotion|legacy`。
2. 环境变量 `ANIM_RENDERER`。
3. 自动选择：已在 [Remotion 登记表](../../packages/remotion/registry.json) 登记，且命令和旗标受支持时使用 Remotion；否则使用 legacy。

Remotion 自动选路命令为 `still / shot / video / check / review / verify / qa`。`queue` 自身由 legacy 调度，renderer 参数转给各任务的 video 子进程。

**自动回退只属于自动选路。** 显式旗标或环境变量选定 Remotion 后，不再因不支持的用法自动回退；`still/shot/video/check/review/verify` 仍要求登记任务，不支持的命令或参数按对应实现报错。qa 只读文件，不要求打开登记任务的合成。`--renderer` 只能指定一次，非法值会报错。

| 命令 | 自动选 Remotion 时可接受的旗标名称 |
|---|---|
| `still` | `t, out, scale, samples` |
| `shot` | `from, to, out, scale, crf, samples, fps, vcodec, draft, noaudio` |
| `video` | shot 的全部，加 `segments, force, dry-run, require-opening, strict` |
| `review` | `round, samples, scale, fps, noaudio, attention, attention-step, video, shutter, require-opening, strict` |
| `verify` | `file, out, from, times, samples, tol, scale, fps` |
| `check` | 选路器明确排除 `only, variant, style`；其他选项仍由 check 实现处理 |
| `qa` | 选路器不按旗标回退；qa 读取文件，不启动渲染器 |

表中 `-t` 等价于 `--t`，`-o` 等价于 `--out`；是否受支持按命令判断。例如 `still --only`、`video --gpu` 自动回 legacy，但 `review --shutter` 可继续走 Remotion。具体判定以 [renderer.mjs](../../scripts/lib/cli/renderer.mjs) 为准。

## 出图与出片

以下命令中的任务名对应任务目录；时间单位为秒。

| 命令 | 用途 | 常用参数 |
|---|---|---|
| `still <task>` | 单帧 PNG | `-t 1,2.5`、`--out 目录`、`--scale`、`--samples` |
| `shot <task>` | 无音轨短预览 MP4 | `--from`、`--to`、`--draft` |
| `video <task>` | 带可用音轨的 MP4 | `--draft`、`--segments N`、`--force`、`--noaudio`、`--dry-run` |
| `sheet <task>` | 接触表，legacy | `--from 0 --to 10 -n 12 --cols 4 --cell 480`；这些是代码默认值 |
| `board <task>` | 每段一格的分镜板，legacy | `--at 0.5` 为段内采样比例 |
| `cuts <task>` | 切点附近接触表，legacy | `--window 1.5 --n 7` 为代码默认值 |
| `cover <task>` | 帧图加标题的封面，legacy | `-t`、`--title`、`--sub`、`--ratio`、`--fit`、`--focus` |
| `queue <a> <b> ...` | 顺序执行 video，失败继续后续任务 | 后续旗标转给各 video |

默认输出位于 `out/<task>/`，still 默认在其 `stills/` 子目录。Remotion 默认文件名带 `.remotion` 标记；自定义 `--out` 后以指定路径和该命令的命名规则为准。still 的 out 是目录，video/shot 的 out 是 MP4 文件；sheet 的 out 是 PNG 文件。

### 两条渲染路径的默认值

| 项目 | legacy | Remotion |
|---|---|---|
| still 时刻 | 1 秒 | 1 秒，按任务 fps 四舍五入为帧号 |
| still 子帧 | 1 | 优先登记项 samples；否则 config-only 为 1，task-eval 为 auto |
| shot 区间 | 从 0 到不超过全片的第 4 秒 | 同左；显式 from 后默认到 from+4 秒，受片长限制 |
| video 区间 | 从 0 到当前任务全长 | 从 0 到登记任务全长 |
| video/shot fps | 任务 fps，可用旗标覆盖输出帧率 | 任务 fps；旗标必须与其一致 |
| video 子帧 | auto | 优先登记项 samples；否则 config-only 为 1，task-eval 为 auto |
| shot 子帧 | 8 | 与 Remotion video 的选择相同 |
| draft | 默认 scale=0.5、samples=1，显式值可覆盖 | 默认 scale=0.5；task-eval 未显式给 samples 时为 1，config-only 只支持 1 |
| 普通输出 scale | 默认任务值 | CLI 默认 1 |
| scale 接受范围 | 0.25..4 | 0.25..4 |
| 快门 | 默认 0.5 个任务帧时长，可用 shutter | still/shot/video 不接受 shutter；显式写时自动选路会回 legacy |
| 裸 `--segments` | 15 秒 | 15 秒 |

Remotion config-only 只接受 `--samples 1`。task-eval 经 EngineBridge 得到位图，Remotion 的 `--scale >1` 放大该位图；需要在更高分辨率重新栅格化场景时用 `--renderer legacy --scale 2`。原生 Remotion/config-only 的组件路径不能套用这个位图限制。

`--draft` 的半分辨率是相对逻辑尺寸而言，960×540 仅对应逻辑 1920×1080。正文参数表不把它当成所有任务的固定尺寸。`--dry-run` 仍会渲染样本测速：legacy 按草稿、成片档分别预估，Remotion 按本次参数预估；它不代替审片草稿。

### 选择段与分块

legacy 的 `--only a,b` 把选中段整体平移到时间轴开头，保留它们之间的间隔和交叠。因此只选一段时，`still -t 1 --only chart` 的 1 是该段内第 1 秒；选多段时是平移后时间轴的第 1 秒。它不是保持原绝对时间的过滤器。场景的 f.t 会改变，依赖原整片音频时钟的效果需要另行核对。

`--segments N` 的 N 是目标块时长，单位秒，不是块数；不写该旗标时不启用分块。切点避开交叠窗；Remotion 的交叠感知规划还可在安全区域按目标帧数拆块，不能把目标秒数理解为每块必须一样长。

分块会验证并复用符合当前签名与参数的已有块；`--force` 忽略复用。legacy 还按场景依赖判断块签名，Remotion 使用对应的源码与渲染参数缓存键。不得假定“文件存在就会复用”，也不得假定任意文件变化都会只重渲单块。

### legacy 采样与执行选项

| 旗标 | 默认值（代码） | 用途 |
|---|---|---|
| `--samples N/auto` | 随命令，见上表 | 固定或自适应子帧 |
| `--shutter` | 0.5 | 快门宽度，占任务一帧时长的比例 |
| `--tol` | 引擎采样默认值 | 自适应误差容差，详见 [采样规格](../specs/sampling.md) |
| `--gpu auto/high` | auto | 无头浏览器 GPU 偏好；先用 perf 对照 |
| `--url` | 先探测本机 Vite，否则起私有服务 | 复用指定 legacy 页面服务 |
| `--headed` | 关闭 | 显示浏览器窗口 |
| `--scan-nf N` | 30 帧 | video/shot 每 N 帧检查浮点缓冲；0 关闭 |
| `--nf-stop` | 关闭 | 扫到非有限值时停止 |
| `--idle` | 300 秒 | 无进展看门狗；检测区分渲染停滞与编码排水 |
| `--inflight` | 4 | 页面推流的在途帧数 |
| `--keep-raw 文件` | 不保存 | 额外保留 NV12，供编码对照 |
| `--parallel N` | 不启用 | 多浏览器并行渲染；与 segments/only/idle/force/keep-raw 等有互斥限制，冲突会报错 |

看门狗只在四类进展都停止时累计空闲：收到新帧、页面 sent 增加、ffmpeg 输入排水、输出文件增长，任一项继续就续期。达到 idle 后检查状态，直到 `1.5*idle` 仍无进展才终止；默认 idle=300 秒时，终止判定门限为 450 秒，检查周期和状态查询还可能增加等待时间。

### 编码参数

下表为 legacy video/shot 在选中 libx264 时的代码默认值，按实际是否封装音轨区分；shot 始终走无音轨档，video 使用 noaudio 或没有可用音轨时也走该档。

| 参数 | 封装音轨 | 不封装音轨 |
|---|---|---|
| `--crf` | 16 | 20 |
| `--preset` | slow | veryfast |
| `--x264` | aq-mode=3 | aq-mode=3 |
| 固定 tune | grain | grain |

默认请求 libx264，可由 `ANIM_VCODEC` 覆盖，再由 `--vcodec` 覆盖；不可用时会探测可用的兜底编码器。编码参数还包括 `--cq`、`--bitrate` 等，随编码器分支解析，不应把 libx264 的 crf/preset 原样用于其他编码器。带音轨的 legacy 输出使用 AAC 320k，并配对 `apad` 与 `shortest`，使音轨补静音或截断到视频末尾。

Remotion 当前只接受 libx264；crf 默认为正式 video 16、shot 或 draft 20，不按是否有音轨分档。工具路径可由 `ANIM_FFMPEG / ANIM_FFPROBE` 指定；legacy 浏览器通道默认 chrome，可用 `ANIM_CHANNEL` 覆盖。

渲染期间遵守 [AGENTS.md](../../AGENTS.md) §7 的文件写入纪律，避免源码变更、页面重载或不同版本帧混入同一产物。

## 检查与诊断命令

| 命令 | 检查对象 | 主要选项与边界 |
|---|---|---|
| `check <task>` | 静态规则、场景、背景、版面与渲染统计 | `--quick`、`--sheet`、`--strict`；skipped 默认只报告，strict 才将跳过纳入失败 |
| `verify <task>` | 成片抽帧与对应帧时刻的重渲结果 | `--file`、`--from`、`--times`、`--samples`、`--tol`；tol 默认 18，为字节像素差均值门限，不是采样 tol |
| `qa <task>` | 已有视频的解码、黑场、静帧与音量 | `--file`、`--strict`、`--freeze`、`--expect-size`、`--expect-fps`、`--expect-duration`、`--audio required/none` |
| `hashes <task>` | 画面基线与有意变更，legacy | `--save` 首次保存；`--baseline` 比对；`--accept --note "原因"` 接受变更 |
| `probe <task>` | 给定时刻序列是否受求值顺序影响，legacy | `--times` |
| `diff <task>` | 同时刻重复求值的像素差，legacy | `--times` |
| `determinism <task>` | 顺向、反向与独立 seek 是否一致，legacy | `--from`、`--frames` |
| `audit <task>` | 交叠场景整帧覆盖，legacy | `--debug` |
| `probe-alpha <task>` | 文字 alpha 与旁白接线，legacy | 任务名 |
| `shake <task>` | 位移幅度、逐帧变化与收尾，legacy | `--from 0`、`--to 全片`、`--batch 240`、`--only`、`--json`；batch 最低夹到 30 帧 |
| `perf <task>` | 渲染耗时与子帧分布，legacy | `--from 0`、`--to min(片长,from+5)`、`--samples 1`、`--shutter 0.5`、`--encode 8`、`--only`、`--breakdown`；encode 是估算中每帧附加的编码毫秒数 |
| `gpu [task]` | GPU/WebGL 能力，legacy | `--headed` |
| `dumppx <task>` | 裸 RGBA 帧，legacy | `--times`、`--out` |
| `dumpframe <task>` / `dumpframes <task>` | 帧与引擎内部诊断，legacy | 单帧 `-t`，序列 `--from/--to`；dumpframe 的 `--run-up` 先从头顺序渲染到目标时刻，用来与直接 seek 对照 |

hashes 用 `--times 1,2.5` 指定时刻，或用 `--every 2` 每隔 2 秒取样；都不写时取片长的 0/25%/50%/75%。可用 `--only` 选段、`--file` 指定基线文件。`--save` 遇已有基线拒绝覆盖；`--force` 可重存但会跳过原基线比对，应优先使用 `--accept --note "原因"`。accept 没有显式指定 times/every 时沿用原基线的采样时刻。

legacy hashes 按 `samples:1` 比对，画面一致的判定为 **`over16 === 0 && mean < 0.002`**：over16 为 RGBA 字节通道差大于 16 的比例，mean 是 0..255 字节差的算术平均值，未归一化。max 只作读数，不单独决定通过。baseline 不一致时退出码为 1，并写 `out/<task>/hashes-diff.png` 前后对比图；accept 会保留变更原因并更新基线。判据来自 [hashes.mjs](../../scripts/cmd/hashes.mjs)。

verify 的 from 是“视频文件第一帧在任务时间轴上的起点”，验截段须同时传 file。legacy verify 的 samples 默认 1，Remotion 按登记任务确定；如视频使用其他采样档，应显式匹配。

qa 的 warn 默认只报告，strict 才使 warn 影响退出码；显式规格不匹配会失败。未提供的期望尺寸、帧率、时长或音轨要求显示为 NOT CHECKED，不能当成已经验收。

## 任务、音频与辅助命令

| 命令 | 用途 |
|---|---|
| `tasks [--json]` | 任务清单与机器可读元信息 |
| `new <name>` | 创建配置、场景、分镜与音频目录，并登记 Remotion；name 限字母、数字、下划线、短横线、点 |
| `shots [name] [--json]` | 当前模板参数与默认值；选型另见 [镜头模板](../guides/shot-templates.md) |
| `styles` | 风格清单 |
| `brief <task>` | 检查结构化分镜 |
| `review <task>` | 创建独立评审包 |
| `analyze <task>` | 分析音频并写 analysis JSON |
| `music <task>` | 由谱面生成音乐；可加 timing/stems |
| `say <task>` | 合成旁白、测时并生成时间表；dry-run 仍可能合成或复用音频 |
| `cues <task>` | 段内词点与切点 |
| `mix <task>` | 旁白摆位、音乐闪避与混音；target 默认关闭，指定后才归一化响度 |
| `subs <task>` | 导出平台软字幕 |
| `chapters <task>` | 章节时间码 |
| `film-html <task>` | 单文件播放器 |
| `stamp [task]` | 当前产物与任务、引擎内容签名的对应关系 |
| `note <task>` | 添加、查看、解决评论，见下节 |
| `clean <task>` | 清理中间产物；dry-run 仅列清单，all 扩大删除范围 |

更广的制作辅助入口以 help 和 [命令分发表](../../scripts/anim.mjs) 为准；本文不复制各专题的制作流程与全部派生开关。video/shot 缺分析数据时的自动预分析条件与产物规则见 [音频规格：分析产物与加载](../specs/audio.md#分析产物与加载)。

## 评论文件

```sh
node scripts/anim.mjs note demo "这里标注太小" --at 12.5
node scripts/anim.mjs note demo --list --json
node scripts/anim.mjs note demo --resolve n1
```

正文也可写成 `note <task> --text "这里标注太小" --at 12.5`。`--list --json` 返回 exists 字段，区分“评论文件尚未创建”和“文件存在但零评论”；普通列表输出也会说明文件未建。

评论落在 `out/<task>/NOTES.json`，不需要渲染。规范信封为 `{schema:'anim.notes/1',task,notes:[...]}`，条目字段如下：

| 字段 | 语义 |
|---|---|
| `id` | 文件内唯一；追加编号递增 |
| `at` | 非负秒数或 null；省略表示不针对某一时刻 |
| `text` | 非空正文 |
| `createdAt` / `resolvedAt` | UTC ISO 时间或 null |
| `resolved` | 是否已解决；重复解决保持原解决时间 |

读取支持规范信封与裸数组；写回规范信封。空文件、损坏 JSON、无正文条目会报错，不覆盖坏文件。可修复的缺失/重复 id 与非法 at 会在 warnings 里说明；修复前先保留文件中已有的显式 id，再为缺失或重复项分配最小空闲编号，避免自动补号挤掉别人已引用的 id。未知字段保留，但不保证它们具备业务含义。

clean 即使带 all 也保留评论。输出目录中的评论不能只依赖中间产物留存策略，需要长期保存时另行备份。

## legacy 浏览器协议

CLI 通过 [app.js](../../src/app.js) 暴露的 `window.__anim` 访问引擎，Remotion 原生组件不提供该协议。调用前等待 ready 或检查 status。

| 方法 / 属性 | 返回或作用 |
|---|---|
| `ready`、`status()` | 就绪 Promise；booting/ready/error 状态 |
| `info()` | 尺寸、倍率、fps、时长、时间线、装载错误、警告与渲染信息 |
| `frame(t,opts)` | 渲染并显示；返回 `{samples,errors,reason,maxSamples,cappedBy}`，不返回像素 |
| `still(t,opts)` / `png()` | `{png,samples,errors,reason}` / 当前帧 PNG dataURL |
| `pixels(t,opts)` | 显示空间 RGBA 字节，自下而上；不传 t 时读当前帧 |
| `framePixels(t,opts)` | `{pixels,bytes}`，pixels 为同一 RGBA 的 base64 |
| `stats(t,opts)` | `{mean,max,darkRatio,blownRatio,clippedRatio,pixels}`；不传 t 时统计当前帧 |
| `nonFinite(t)` | 浮点缓冲中的 NaN/Inf 诊断 |
| `stream({from,to,fps,ws,...})` | 逐帧推流，返回 total/ws |
| `worldAudit()` | 交叠段背景覆盖审计 |
| `renderErrors()` / `takeRenderErrors()` | 读取场景异常 / 读取并清空 |
| `hash(t,opts={})` | `{hash,bytes,samples}`；传入 `{pixels:true}` 时另带显示空间 RGBA 的 base64，可作为下列差分接口的参考帧 |
| `diffTo(prev,t,opts={})` | prev 为参考 RGBA 数组或 Uint8Array；与 t 时刻重渲结果逐通道比较，返回 max/mean/over8/over16/over32/bytes |
| `diffToB64(b64,t,opts={})` | 与 diffTo 相同，但参考 RGBA 通过 base64 字符串传入 |
| `hashTimes(t,n=4)` | 同一时刻连续以 samples:1 求值，返回哈希字符串数组，用于比较首次求值与后续求值 |
| `diff(t1,t2,opts={})` | 比较两个时刻的 RGBA，返回 max/mean/over8/over32；其 samples 字段实际为参与比较的字节数 |
| `probe(times)` | 按指定顺序以 samples:1 求值，返回 `{t,hash,mean,max,n}[]`；hash 是稀疏像素指纹 |
| `debug(t)` | 返回 clock、t 时刻活跃段 id、duration、timeline、errors、lastSamples 与 stream 状态；只读状态，不触发求值 |
| `lastSamples` / `lastErrors` | 最近一帧采样数与误差 |

stats 的亮度为显示空间 Rec.709 加权 RGB 除以 255；darkRatio 统计亮度小于 0.02 的像素，blownRatio 统计亮度大于 0.99 的像素，clippedRatio 统计 RGB 三通道都不小于 253 的像素，pixels 为像素总数。差分接口的 max/mean 使用 0..255 的逐通道字节差；overN 为差大于 N 的字节通道占比。

严格比较哈希时固定 samples:1；使用自适应采样时，采样数的变化也可能改变指纹。frame 默认 samples=1、shutter=0.5。RGBA 回读已经显示编码，翻行与 PNG 编码由各接口分别处理。NV12 编码与线性回读边界见 [渲染管线](../specs/rendering-pipeline.md#线性光与输出编码)。

stream 二进制消息由 12 字节帧头（三个 float32：samples、shake.dx、shake.dy）与 NV12 载荷构成。NV12 为全尺寸 Y 平面及半尺寸交错 UV。诊断文本消息不计为帧。页面和 CLI 用 ack 实现背压；写编码器阻塞时停止 ack，排水后恢复。修改载荷须同步核对页面和视频命令的解析。

### legacy URL 与预览

| URL 参数 | 语义 |
|---|---|
| `task` | 选择任务，未给时使用发现列表的首项 |
| `t` | 初始秒数，默认 0 |
| `scale` | 覆盖任务倍率，当前夹在 0.25..4 |
| `w / h / fps` | 覆盖任务逻辑尺寸与帧率 |
| `offline=1` | 关闭交互预览路径的 HUD |
| `hud=0` | 关闭 HUD |
| `only` | 选择段，时间语义同上 |

预览键位：空格播放/暂停，左右键 ±1 秒、Shift 加至 ±5 秒，逗号/句号 ±1 帧，方括号跳段，Home/End 到首尾，h 切换 HUD。交互预览通过 requestAnimationFrame 的墙钟差推进 clock；播放时若音频 currentTime 与 clock 相差超过 0.06 秒，就将音频时间校正到 clock。场景求值仍使用传入的时间，不能在 render 中读取墙钟。交互运动预览使用单子帧；检查运动模糊需要对应采样档的图或短片。

任务配置、目录和任务字体归 [场景与时间线](../specs/scene-and-timeline.md)，不在命令参考中重复定义；字体加载方式以 [app.js](../../src/app.js) 的 `loadTaskFonts()` 为核实入口。

## 来源

- [旧 ENGINE](../archives/extracted/spec/ENGINE.md)：§12 命令、输出、浏览器协议、URL、任务与评论；任务字段正文归场景规格。
- 核实入口：[anim.mjs](../../scripts/anim.mjs)、[命令模块](../../scripts/cmd/)、[renderer.mjs](../../scripts/lib/cli/renderer.mjs)、[remotion.mjs](../../scripts/lib/cli/remotion.mjs)、[session.mjs](../../scripts/lib/cli/session.mjs)、[notes.mjs](../../scripts/lib/cli/notes.mjs)、[app.js](../../src/app.js)、[package.json](../../package.json)。
- 操作约定：[AGENTS.md](../../AGENTS.md) §1、§7。
