# 交付长清单（`docs/workflow/DELIVERY.md`）

> `AGENTS.md` §7 / §10 只保留**门**（要跑什么、红了怎么办）；这里放**为什么**、完整命令块、以及每条门的判定细节。
> 下沉时间：2026-11-08（PLAN A2：`AGENTS.md` 从 61.9 KB 压到 ≤ 50 KB，查表内容不进 agent 常驻上下文）。

## 1. 每条交付门的判定细节（对应 `AGENTS.md` §10 的编号）

新片另执行 [OPENING.md](OPENING.md) 的开头专项门：首秒异常/冲击、前三秒设问/收益、后续兑现。`review` 生成固定帧与连续短片，由外部审查者填写四项评分。新契约的完整正式 video 校验当前开头证据。候选草稿可以先渲染用于诊断；交片前按 [外部独立评审](INDEPENDENT-REVIEW.md) 完成盲看、叙事判断和手艺评分。

### §10.1 体检 / 背景守门

`node scripts/anim.mjs check <任务>` 判的是**三点采样**（段内 15% / 50% / 85%）× **单/多子帧两条路径**，完整模式额外覆盖开头固定时间点与声明事件邻帧：

- 过曝（三点平均亮度接近 1）⇒ 报；
- 两条路径不一致（单子帧与多子帧同一时刻差得离谱）⇒ 报；
- **段内亮度不均**（同一段三个点差太多）⇒ 报，通常意味着某处元素只在半个段里存在；
- **交叠段没铺整帧背景** ⇒ 报，底是纯黑且只有 grain（`cut(..., { world: 'auto' })` 能修）；
- 「空档」= 时间线有缝（上一段结束早于下一段开始）。

### §10.2 抽查单帧

```sh
node scripts/anim.mjs still <任务> -t 1.5,6,9.5
node scripts/anim.mjs still <任务> -t 6 --only chart,title   # ⚠ --only 会把这几段**平移到时间轴开头**，此时 -t 是段内时间
```

**必须用 Read 打开 PNG 看**。配置档任务的段名 = 模板名或你写的 `id`。

### §10.4 产物验收

```sh
node scripts/anim.mjs verify <任务>   # 成片抽帧 vs 同 t 重渲，逐像素（拼接错位/帧数/色彩/旧版本一次查完）
node scripts/anim.mjs qa <任务>       # 纯 ffmpeg 读数：解码 / 黑场 / 静帧 / 音量（--strict 才当门）
```

`video` 收尾会用 ffprobe 复核产物，帧数不符会拒绝发布。legacy 路径的「只渲染了 N/M 帧」表示收帧未完成，不能单凭这句话归因：先读 ffmpeg 退出码与「最近一次进展」，区分编码器/参数/写盘导致的 ffmpeg 提前退出、页面断流/崩溃（含 HMR），以及 `--nf-stop` 扫到非有限值后的主动停止（有单独提示）。按原始诊断与 [`DIAGNOSIS.md`](../reference/DIAGNOSIS.md) 定位，再决定是否重跑；产物守门还会区分拼接/封装错误与未知原因（`scripts/cmd/video.mjs`、`scripts/lib/cli/gates.mjs`）。

### §10.10 版面守门的两个前提

- 判据只在你**声明了主体**之后才跑：场景对象上写 `focus: 'center'` 或 `{ x, y, w, h }`；
- 不声明 ⇒ 进 `skipped`（**没跑 ≠ 通过**）；交付自检加 `--strict` 才把 warn 当门。

### §10.11 数字出处的边界

- 只扫**显示位**：`type.write` 的字符串、`chart` 的 `values`、`codeRow`、模板的 `title`/`sub`/`footer`、旁白与字幕；
- 坐标 / 字号 / 时长 / 阈值 / 颜色分量**不算**数字；
- **算出来的数**（模板串插值 / `.toFixed()` / `values` 里的变量）单列「没验」—— 要么登记口径，要么写占位符 `— figure —`；
- 它**不进退出码**，所以「零命中」只能靠人看输出。

### §10.11.5 / 11.5b 节奏表与拍点

| 片子类型 | 判据 | 命令 |
|---|---|---|
| 有节奏表（`rhythm.json`） | R1–R5 及 C4/C5，BPM 提供参考坐标 | `anim rhythm <任务> --strict` / `check` / `review` |
| 有旁白表的按拍任务（`audio/timing.json`） | 切点落在拍的 ±30ms 内（`--strict` 要求 ≥90%） | `check` 的「卡点」行 / `tools/lint-beat-align.mjs` |
| 纯音乐片子（无 `timing.json`） | 段首到**实测拍**的距离 | `tools/lint-cut-beats.mjs <任务> [--bar]` |
| 歌词片 | 句首到**人声起音**（中位 ≤150ms / p90 ≤400ms） | `tools/lint-lyric-sync.mjs <任务>` |

⚠ 拍点对齐只是**下界**：歌词还要对得上人声（有官方 LRC 就用 `audio/lrc-*.json`，别按字数均摊）。

### §10.11.6 事件密度的两个数

读的是**成片**帧间差（`tools/lint-event-density.mjs`）：`最长静止 ≤ 3.5s`、`稀薄窗口 ≤ 25%`（低于均值一半的 2 秒窗口）。
读数报警时先原速看该区间。动作已经讲完而旁白还在重复，可缩短这一段；观众正在比较两个状态，就稳住参照，让被比较的变化继续发生。按 [CRAFT.md §1](CRAFT.md) 核对停留的用途，再决定是否补运动。

### §10.11.7 提交前钩子

`node tools/install-git-hooks.mjs` 装一次；之后 `git commit` 会对**你改到的任务**跑 `anim report`，判据红就拦住。
绕过用 `--no-verify`。

### §10.12 三轮不过就交人

原文与理由见 [`REFERENCE-video-use.md`](../reference/REFERENCE-video-use.md) §3.3。交付前派一个**只挑毛病不夸**的审查者，
交回**按时间码排序的问题清单 + 证据**（哪一秒、哪张图、什么问题）；切点优先看 `anim cuts`。

### §10.13 豁免要留痕（[WAIVERS.md](WAIVERS.md)）

`check` 收尾的「判据分层」行：`Floor` 必须是 **0**（进 errs 的硬问题）；`Reflex` 用 `--strict` 再跑一遍；
`(N waived)` 是**已有 `waivers.json` 记录、且与判定点对得上**的那几条。

- 写了 `layout.allowOverlap`，或**交叠段**的 `world: false` ⇒ `check` 会报「无痕豁免」。
  按提示记录：`node scripts/anim.mjs waivers <任务> --add --judge … --guard … --reason … [--segments 段1,段2]`。
- 记录不成立（缺字段 / 未知 judge / 理由逐字复用）⇒ `waiver.invalid`（floor，普通 `check` 即失败）；复用另有 reflex 读数；
  stale（判定点没了）与 house style（同判据豁 ≥3 次）只报（finish），但要正视。
- 其它 reflex 判据的豁免**还没接线** —— 在 `waivers.json` 里写一条不会让它们变 waived（[WAIVERS.md](WAIVERS.md) §5）。

## 2. 出问题时按这个顺序查（完整命令块）

> 症状 → 原因只有一张表：`AGENTS.md` §8。下面按**从便宜到贵**排。

```sh
# ① 体检（三点采样 + 多子帧 + 背景守门/版面/卡点/事件密度；收尾有「判据分层」）
node scripts/anim.mjs check <任务> [--quick | --strict]
node scripts/anim.mjs waivers <任务> [--add --judge … --guard … --reason … [--segments 段]]   # 豁免要留痕

# ② 画面不对 → 出图看，别猜
node scripts/anim.mjs still <任务> -t …   # 单帧
node scripts/anim.mjs cuts  <任务>        # 切点两侧 ±1.5s 接触表
node scripts/anim.mjs audit <任务>        # 交叠段在交叠期到底画了什么

# ③ 引擎层 / 确定性 / 像素级量具
node scripts/anim.mjs determinism <任务> --from 0 --frames 40   # 跨帧依赖定位（分叉即退出码 1）
node scripts/anim.mjs probe-alpha <任务>    # 整行淡入到底生效没有
node scripts/anim.mjs dumpframe <任务> -t 0.5 --run-up          # 裸帧 + 引擎内部量
node scripts/anim.mjs dumppx <任务> --times 1.5 --out x.raw     # 浏览器那一帧的裸像素
node scripts/anim.mjs probe <任务> --times 4,12   # 渲染顺序会不会改变结果
node scripts/anim.mjs diff <任务> --times 12      # 同一时刻渲两次差多少
node scripts/anim.mjs gpu [<任务>]                # 浮点纹理缺失 = 这台机器不能跑 HDR
node tools/probe-raymarch.mjs / probe-three.mjs / probe-colorspace.mjs / png-rows.mjs
node tools/test-cam-math.mjs / test-say.mjs / test-karaoke.mjs / test-timeline-guard.mjs  # 纯 JS

# ④ 出片之后
node scripts/anim.mjs verify <任务>             # 抽帧 vs 重渲
node scripts/anim.mjs hashes <任务> --baseline  # 变更探测器（变了 ⇒ 对比图 + 退出码 1）
node tools/regress-all.mjs [--only smoke]       # 整份回归（日志 out/_regress/）
node tools/regress-all.mjs --ci                 # CI 那批（unit:/meta:/harness:/say:）
```

> 输出里出现不认识的诊断词 → [`DIAGNOSIS.md`](../reference/DIAGNOSIS.md)：三列（输出词 / 含义 / 修法），每条带 `文件:行号` 证据。

## 3. 渲染与导出的长说明（对应 `AGENTS.md` §7）

Legacy 草稿默认写入 `<任务>.draft.mp4`，区间导出会在文件名中带上起止秒数，部分场景导出另加 `.only`。正式成片仍用 `<任务>.mp4`。显式 `--out` 始终优先。

### 分块渲染的判断粒度

**legacy** 的切点按段边界避开转场，以下是它的**块级判断**（BACKLOG 1-45；`scripts/lib/blocksig.mjs`），依赖无法解析时保守扩大重渲范围：

| 改了什么 | 重渲范围 |
|---|---|
| 只改 `tasks/` 下的场景 | 只重渲它所在那块 |
| 改 `src/core` `src/style` `src/app.js` `src/timeline.js` `public/` | 整批 |
| 改 `src/kit` `src/shots` | 只重渲**真正 import 到它**的块（按 import 图收窄） |
| 渲染参数变了 | 整批 |

Legacy 分块通过验收后即单独保存，可以在拼接前中断并续跑。Legacy 的正式版、草稿与区间导出都将内容签名纳入缓存键，签名变化时保守重渲。旧版按时间命名的缓存会在首次使用新版流程时重新渲染。

Legacy 的 `--parallel` 和 `--segments` 使用同一套整数帧区间，拼接后核对全部视频帧的时间戳。三个 Legacy 完整导出路径都会记录实际发布的文件。已有版本戳的成片丢失或与记录不一致时，`stamp --strict` 报错。

> ⚠ 这条管的是**正在渲的那一支**，不是已交付的成片 —— 见 `anim stamp`（`engine-drift` 不需要重渲）。

**Remotion** 分块也避开交叠窗，但缓存键包含**整体内容源签名**以及渲染参数、区间等；任一纳入签名的源码或素材变动都会切换缓存键，不能套用上表的按块 import 图收窄。它在加载任务前取得源签名，在渲染、复用块及发布前核对；签名变动就拒绝发布，旧成片保持原样（`scripts/lib/cli/remotion.mjs`、`scripts/lib/render-output.mjs`）。

Legacy `--only` 以选段局部秒数渲染，封装音轨时加回所选段在原片的起点。Remotion 区间导出从取整后的首帧时刻截取音轨。

`verify <任务>` 核对默认成片的完整帧数，片段用 `--file` 和 `--from` 指定。抽帧与重渲共用同一帧序号，重渲尺寸须与成片一致。`qa --expect-duration` 有视频时按视频流时长判定，音轨晚结束超过 0.5 秒会告警。

分块续跑在本次导出内复用内容哈希，文件身份或时间戳变化时重新计算。新分块与最终文件发布前完整重算源签名。

### 为什么渲染期间一个文件都不能写

**legacy** CLI 起私有 Vite，文件改动可能触发 HMR 重载 → WebSocket 断流。`watch.ignored` 挡不住编辑器的**原子写**
（会留下 `.xxx.tmpdir/…tmp`，不以 `.md` 结尾），Vite 撞 `EBUSY` 会崩；`out/**` 已在监听排除表内。
**Remotion** 的限制来自加载前内容签名与发布前复核：改动纳入签名的源码/素材会使本轮拒绝发布，见上一节。并发产出仍先落 `out/_staging/`，完成渲染后再集成。

### 出片速度与运动模糊

速度实测、传输瓶颈与采样档位统一见 [`PERF.md`](../reference/PERF.md) §5.3–§5.4。
legacy 通过 NV12 推流到 ffmpeg，运动模糊由引擎逐帧自适应（`--samples 1` 关闭，`--shutter` 调快门）。
Remotion 不走这条 NV12/WebSocket 推流链；其中 task-eval 的 `EngineBridge` 仍调用引擎的 `render(t, { samples, shutter })`，可使用同一套自适应采样，config-only 当前只支持 `samples=1`。

### 4K / 竖屏

**legacy** 下 `--scale 2` 按物理分辨率渲染（1920×1080 放到 3840×2160，shader 里别拿物理像素当逻辑像素）。**Remotion 的 task-eval / `EngineBridge` 路径**内部仍以 `scale: 1` 渲染，`--scale 2` 只是放大位图，不能称为真 4K；需要真 4K 时显式用 `--renderer legacy --scale 2`。
legacy 下 `width: 1080, height: 1920` 即竖屏（引擎自动换栅格 + 字号 ×1.35，字幕抬到 61%–70% 避开 B 站 UI）；写竖屏前读 [`LAYOUT.md`](../spec/LAYOUT.md) §6.5。

### BT.709 色彩标签

H.264 导出应显式保留 BT.709 色彩标签（`bt709` / `tv` range / `yuv420p`），防止暗黑底色与高饱和红/蓝在播放器中偏暗漂移。
