# BACKLOG —— 还没做的事（唯一的待办清单）

> **2026-12-06 · 转型期基建冻结说明**：当前优先推进独立包 `@suan-11/video-qa-mcp`（方向 1，落地于 `d:\video-qa-mcp`）及互动双栖影片验证（方向 4）。以下非核心基建项暂标为**暂停 / 冻结**，直到新方向跑出外部反馈后再重估：`1-88 R5`（跨 GPU 复现包双机回传）、`1-7ⓑ`（WebCodecs 编码器实验）、`1-89`（历史克隆音色补齐）。

> **2026-11-15 · 新增 §1.G「对标输入的缺口」五条（1-75～1-79）**：拆 [REFERENCE-garden-skills.md](../reference/REFERENCE-garden-skills.md) 得出，建议顺序 1-76 → 1-77 → 1-78 → 1-75 → 1-79。

> **2026-11-14 · 改进计划已全部收口**：[`history/PLAN-2026-11-08.md`](../archives/history/PLAN-2026-11-08.md) 三线 11 项（A1–A6 / B0 / C1–C4）全完成，CI 80/80，计划归档 `history/PLAN-2026-11-08.md`。当前唯一开放的内容欠账是 `pv-kattachi` 歌词同步（见 §2）。

> **2026-11-08 · 已完成条目已归档**：带 `~~删除线~~` 或明确写「已完成 / 已拍板完成」的条目（含顶部按日期堆叠的历史批次说明、§4「已经关掉的」整节）**逐字迁入** [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)；本文只留 §0 拍板区、仍开放的条目、磁盘清理现状与维护规则。已迁走的编号见 §5。

> **刚接手？先读 [`HANDOVER.md`](HANDOVER.md)**：现状 / 这轮做了什么 / 怎么验证 / 环境坑 / 欠账。

> **这份文件是仓库里唯一的待办 / 待拍板清单。**
> 各轮改进记录（[`history/IMPROVEMENTS-1-3.md`](../archives/history/IMPROVEMENTS-1-3.md)、
> [`history/IMPROVEMENTS-4-5.md`](../archives/history/IMPROVEMENTS-4-5.md)）与 [`STATUS.md`](STATUS.md)
> 记录的是**已经做完**的事；它们各自有一个"没做的 / 留给下一轮"小节，那是**当时**的状态，
> **现在以本文为准**（本文已经逐条核对过代码与文档，把后来做掉的划掉了）。
>
> **维护规则**：只有本文是待办；做完一条就移到 §5 并注明**哪一轮做的**（保留一行，不要静默删除）；
> 每条都要能回答"从哪接着做 / 怎么算做完"。
>

---

## 0. 拍板区（2026-10-17 0-6 落地后**已空**，2026-10-18 重新开了三条 —— 其余待办仍进 §1 / §2 / §3）

> 来源：（2026-10-18 那支成片的复盘，文档只留本地；活条目已全部收编如下）：
> 12 个真实撞到的坑 + 引擎改进建议）。三条都是**引擎能力**，不是这一支片子的返工。

| # | 拍什么 | 代价 | 详见 |
|---|---|---|---|
| P-1 | **字幕层要不要做厚** —— 离线回归（连渲 3 帧字幕应不同）+ 完整 CJK 断行（避尾 / 悬挂 / 中西间距）+ 字幕与画面标注的冲突检测 | 约 2–3 天 | 复盘 §3.A-1 / A-3 / A-4 |
| P-2 | **3D 舞台要不要进 src/kit/** —— 房间 / 长桌 / 座位参数化，seats[].facing 由参数给（堵住「靠背朝错」这类 bug） | 约 2–3 天 | 复盘 §3.B-1 |

---

## 1. 引擎 / 工具（已确认还开着）

| # | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| 1-1 | **`check` 增加几何自检**：随机取几个"已知应该可见"的面，验证"被铺的面 = 朝镜头的面" | 这类"不报错但画面全错"的几何 bug 目前**只能靠眼睛**（`facesToward` 反向那次出图核对了 20+ 帧才定位到）。判据可以先做成纯 JS 的（`tools/test-blocks.mjs` 已有正反用例可复用）。<br>⚠ **2026-10-10 核正：先解决「假覆盖」再动手** —— 今天**没有任何 `tasks/` 引用 `src/kit/blocks.js`**（老任务各自带一份私有拷贝），所以直接把它接进 `check` 会做出一个**永远绿**的检查（在现有任务集上不可能被触发）。要么先迁一个任务过来用 kit，要么专门做一个夹具任务 —— 否则这条等于没做。**2026-11-01 拍板：做 —— 先做 `blocks.js` 夹具任务，再接 `check`** | [`history/IMPROVEMENTS-4-5.md`](../archives/history/IMPROVEMENTS-4-5.md) 第四轮 §6 **F**（⬜ 未做） |
| 1-7 | **渲染提速的下一刀（2026-10-17 重估；ⓐ 已落地，剩 ⓑ/ⓒ）** | **ⓐ R8/RG8 回读已做（2026-10-17，0-8）**：`readNV12()` 的 Y/UV 平面改成 R8/RG8 直接回读，总回读 **10.37 → 3.11MB/帧**、紧凑化循环删除；实测 `_calib` 720 帧 **47.8s → 44.5s（15.1 → 16.2 fps，1.07×；三次 44.3–44.6s）**，`probe-r8` / `probe-nv12` / `verify` / `hashes` 全绿（PERF.md §5.2/§5.4a/§5.6）。**剩下**：ⓑ **WebCodecs**（浏览器内编码 38.7ms/帧、传输 3.11MB→27KB（314×），粗算 81→47ms = 1.7×，**等待 B0 实测数据后再定**；代价：放弃 CRF、`--segments`/音轨/`verify` 全要适配编码分片 + `-c copy` 封装）；ⓒ 渲染侧本身（独显 `--gpu high` 对填充重段已实测 2.15×，这个已经能用）。旧②「GPU 编码 8bit 回读」与旧③「PBO」仍关（只值 1.5% / 6%） | [`PERF.md`](../reference/PERF.md) §5.2/§5.3/§5.4/§5.6 · `src/core/gl.js` 的 `RT.format` / `readNV12` |
| 1-31 | **`lint-fabricated-numbers` 判据 ③ 的假阴性：`values: [0.3, 0.7, 0.95]` 这种纯数字数组元素两边都不认**（判据 ① 只认字面量数字、③ 只认算出来的） | 本仓库的图表任务**全是这个写法** ⇒ 那串数**实际上没人验**（子代理 2026-10-16 实测：6 个有事实表的任务 194 个显示位里，`values` 元素一个都没被两条判据覆盖）。要做就得把 `values` 的元素纳进判据 ①（代价：所有图表任务染红，得逐个登记进 FACTS.md）；**先想清楚要不要**，别顺手加。另两条同类假阴性：裸变量实参 `type.write(cnt, …)`、跨文件流向。<br>**2026-11-01 已量化**：全仓纯数字 `values` = **15 个任务 / 17 组 / 100 个数**（nuomi7–15 全部、7 个 `_lab` 夹具、example-config-only、_style-sampler），**没有一个有 FACTS.md** ⇒ lint 本来就安静跳过，**纳入判据①的即时染红面 = 0**；真正收益是堵住未来「有 FACTS 的图表任务」没人验的洞。**建议纳入**，动 lint 时顺手做 | 子代理报告（2026-10-16）· `tools/lint-fabricated-numbers.mjs` 文件头的诚实清单 |
| 1-32 | **`String(cnt).padStart(2, '0')` 里的补零字符 `'0'` 被当成显示位字面量**（判据 ① 的假阳性） | 它其实是**格式参数**，不是画面上的数字。消掉要改判据 ① 的"实参里任意字面量"口径，会动**所有任务**的条数（本轮没做：夹具里刻意留着并登记了一行 `0`）。<br>**2026-11-01 已量化**：显示位共 **3 处**（`nekohome-intro-ja/cards.js:389`、`nekoclicker-intro/packflash.js:59`、`promo/_world.js:547`）+ 非显示位 1 处（`nekoclicker-intro/sticker.js:8`，文件名参数不进 `type.write`、本来就不咬）⇒ 影响面很小，**建议改口径**（padStart 的填充字符参数不算显示位实参），动 lint 时顺手做。⚠ 改之前先量一遍"会影响几个任务、几条" | 同上 |
| 1-33 | **1-27 留下的一半：三条运动上限接进守门**<br>**①错峰跨度：已完成（2026-10-26）** —— `tools/lint-motion-caps.mjs` 从源码字面量算 `items × stagger`（判据与 `waterfallOver()` 同口径 0.5s），`anim check` 每次都跑：默认 warn、`--strict` 进 errs、没有可判对象进 skipped；读不出元素个数（简写 / 函数参数）记 **unchecked** 而不是通过。验证 `tools/test-motion-caps.mjs` 27 项 + 夹具 `tasks/_motion-lab`<br>**②辉光峰值：已完成（2026-10-26）** —— 只认**显式声明** `halo: { peak: 0.62 }`（或 `halo: 0.62`），峰值 > 0.45 即报；不扫裸 `alpha`（分不清辉光与正文淡入，假阳性会淹掉真命中）。没有 halo 的场景**不算「没验」**（设计上没做辉光）<br>**③碰撞式转场 40–50%：已完成（2026-10-26）** —— `src/core/trans.js` 出 `VICTIM_RATIO_RANGE = [0.40, 0.50]` / `VICTIM_RATIO_DEFAULT`（区间中点，由常量算出）/ `planCollision({ enterDur, ratio })`（越界夹回 + 非空说明；`enterDur ≤ 0` ⇒ victimDur 0 + degenerate；NaN / ±Inf 当场抛）/ `victimSpan()`；`transitionPass(gl, { victimRatio })` 把比例喂 uniform `fadeAt`，**不传则行为逐像素不变**（Pass 源码与 HEAD 逐字节相同，773 B）。`src/kit/index.js` 与 `kit/world.js` 都已转发。验证 `tools/test-transition-collision.mjs` **30 项**（含 120 组扫描恒落 [40%,50%]、说明带原值/区间/出处）<br>⚠ 三条上限的数值本身仍是**外部经验值**（`docs/guides/MOTION.md` §0），要变成我方实测得拿一段 `anim cuts` 做 A/B（**2026-11-01 拍板：做**） | — |

> **1.A（画面能力）/ 1.B（画面 / 验证能力）/ 1.D（连贯 / 节奏）/ 1.E（参考拆解 EAC）四节已全部完成**，整节（含来源与许可证说明）迁入 [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)；本节只留还开着的条目。

### 1.C 素材能力（**还没做，也没有排期** —— 只是想清楚了一半）

| # | 事 | 现在能确定的 | 还不知道的 |
|---|---|---|---|
| 1-30 | **从已有素材里挑片段**（**2026-11-01 拍板：立项要做，排在 1-12 之后**）（裁切 / 拼接真实视频段，即 B-roll 那一层） | ① 我方的**结构性优势不能弄丢**：现在是"一次编码、无接缝、字幕画在后处理之后、每帧可 seek"；② 真做素材裁切时，"预烘焙视频段拼进成片"必撞的五条硬规则已经拆出来了（字幕必须在滤镜链**最后**、逐段抽帧后无损 `-c copy` 拼、每个接缝补 30ms 音频淡入淡出、overlay 用 `setpts=PTS-STARTPTS+T/TB` 落位、母版字幕按输出时间轴偏移）——我们**已经对了三条**，不会返工；③ 必须先决定**素材段的合成层级**（在 ffmpeg 层拼好当"底"、代码镜头合成上去？还是把素材当引擎里的一张图层？）—— 前者会失去"代码镜头逐帧可 seek"的便利 | 值不值得做（用户目前是"大量可视化的科普/介绍片"，不是实拍剪辑）；观众反馈里到底缺不缺"真实画面" |

> **还没做、也还没排期的一条**：**一条旁白出多语言版本**。现在 `VOICE` 一行换音色、`say`+`mix` 重跑即可；
> 多语言要重写整份 `SCENE` 文案与 `words` —— 先等 **1-23**（`variants` + `narration.json` 可指定）落地再谈，
> 否则会做两遍。**2026-11-01 拍板：立项要做**（前置 1-23 已落地；排在 1-12 之后）。

### 1.F 个人内容工厂（2026-10-25 定的主线，**按"周末能多出一支"排序**）

> 来源：[HANDOFF-directions.md](../archives/history/HANDOFF-directions.md)（这一轮的方向结论：硬约束 C-1~C-8、现状读数、外部证据、四阶段路线）。
> 判断口径只有两条：**每支片子的边际工时**（现在 3 小时/支，顺利时）与**画面下限**。
> 前三条（1-43 ~ 1-45）解决"等渲染"；1-46 ~ 1-49 解决"劣质感"；其后是复利与选题。

| # | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| 1-49 | **母题库**：`sodium` 积木 / `spectrum` 波形格阵 / `bikeshed` 会议室 抽进 `src/kit/motifs/` | 画面变化用 `hashes --accept --note` 记录 | 同 §5 Phase 2 |
| ~~1-74~~ | **已修（2026-11-11）**：`gl.clear()` 现在算一次「整帧覆盖绘制」（`src/core/gl.js` 的 `clear` 调 `_notePaint`）。背景守门原来只数 `Pass.render` —— 而 `AGENTS.md` §3 教场景写的第一句正是 `gl.clear(ctx.out, …)`，于是「只靠 clear 铺底」的模板（`outro`）被误判。引擎在 `beginPaint` **之前**那次兜底黑屏不会被数（那时 `paint` 为 null）。复现原状：`tasks/_gate-probe` 的 outro 段。**原始记录：** **`outro` 模板 + `world: 'auto'` 被背景守门判成「没铺底」**（2026-11-09 在做转场样片时撞到）：`outro` 自己 `gl.clear(ctx.out, P.bg)` 且声明 `outputs.visual = 'full-frame'`，但在配置档节点上同时写 `world: 'auto'` + `handlesTransition: true` 时，`check` 的「背景守门」把它列进 `missing`。换成 `title` 模板同样的写法就通过 ⇒ 怀疑是 `outro` 的清屏路径没被守门的计数器认到（或它与 `world` 铺底的顺序/目标不一致）。复现：`tasks/trans-showcase` 的 `e` 段改回 `type: 'outro'` 跑 `check --quick` |
| 1-56 | **绿幕 / 透明导出**（**2026-11-01 拍板：立项要做，排在 1-12 之后**）（2026-10-26 从 `REFERENCE-jizura.md` 拆出，**不排期**）：`video --alpha` 背景层出纯色、文字层单独出一条，后期合成用 | 判据：两条轨帧数与主片一致（ffprobe 复核）；`qtrle` 或 PNG 序列两种可选。对"一个人做片子"收益中等，先登记 | [`docs/reference/REFERENCE-jizura.md`](../reference/REFERENCE-jizura.md) §4 |

### 1.G 对标输入的缺口（2026-11-15 拆 `ConardLi/garden-skills` 得出）

> 来源：[REFERENCE-garden-skills.md](../reference/REFERENCE-garden-skills.md)。那套 skill 与我们是**同一条管线**
> （确定性 `render(t)` → 逐帧截图 → ffmpeg），架构上没有可抄的；下面五条是**它比我们多做的那一段**，
> 前两条是硬缺口（有证据），其余是判据颗粒度。
>
> **建议顺序**：1-76（输入端，其余判据都靠它才有外部参照）→ 1-77（半天）→ 1-78 → 1-75 → 1-79。

| # | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| ~~1-76~~ | **已做（2026-11-16）**：`anim ref <外片.mp4>` 落地 —— ①切点表（帧差孤立尖峰）②BPM 候选（网格拟合+容差比例+偏差 tie-break）③每段运动量 ④时间+空间热图 + ffmpeg tile 接触表。纯函数 `scripts/lib/ref-analysis.mjs`，命令 `scripts/cmd/ref.mjs`，离线回归 `tools/test-ref.mjs` 19 项进 CI（81/81）；已接进 SCENE-BRIEF §11.6 对标环节。⚠ 只认硬切，溶解转场检不出切点属正常。**原始需求**：参考片拆解器，吃别人的成片量出①切点表②BPM 候选③每段运动量④运动热图 | **不造新算法，只换输入源**：ffmpeg 抽帧（复用 `scripts/lib/media.mjs`）→ 复用 `scripts/cmd/rhythm.mjs` 与 `tools/lint-event-density.mjs` 的帧差代码 → 新增 `scripts/cmd/ref.mjs` + 纯 JS 回归夹具（判据可离线测，不用 GPU）。做完把它接进 [SCENE-BRIEF-TEMPLATE.md](../workflow/SCENE-BRIEF-TEMPLATE.md) §11 的"对标"环节。⚠ **现状证据**：`anim sheet` / `anim cuts` 走 `openSession({ task })` **只渲自己任务**；`grep -i "scenecut\|heat" tools/` **0 命中** | [REFERENCE-garden-skills.md](../reference/REFERENCE-garden-skills.md) §3.2 |
| ~~1-77~~ | **已做（2026-11-16 夜）**：`qa --expect-size/--expect-fps/--expect-duration/--audio required|none` 落地，`assessExpectations`（media.mjs 纯函数）+ `tools/test-qa-expect.mjs` 21 项进 CI。默认全 NOT CHECKED 不产生 fail（行为不变）；显式不符翻极性当门。**原始需求**：`qa` 的期望值校验 + NOT CHECKED 极性 —— `--expect-size/--expect-fps/--expect-duration/--audio required\|none`；**没传的规格打 NOT CHECKED，不算通过** | 沿用 `scripts/lib/media.mjs:270` 的 `LOUDNESS_TARGET`（表 + assess + 逐项说人话）写法。⚠ 默认行为必须仍是"只报读数"（`qa` 现在的设计原则，`--strict` 才当门）；只有显式传 `--expect-*` 才翻极性。`check` 侧**已经做对**（`pushSkipped`/`formatSkipped`，`tools/test-check-skipped.mjs` 已断言），这条只补 `qa`。**约半天** | 同上 §3.3 |
| ~~1-78~~ | **已做（2026-11-16 夜）**：`video --loop`（出片后量接缝）+ `qa --loop`（首末帧差 ≤2 无缝，--strict 当门）+ `scripts/lib/loop-seam.mjs` + `tools/test-loop-seam.mjs` 8 项 + MOTION §3.9（4–12s / 周期运动 / grain 要关）。夹具 `_loop-lab` 实证无缝（差 0.49）。**原始需求**：循环片一等公民：`video --loop` 构建旋钮 + `qa --loop` 验接缝（末帧 vs 首帧差 ≤ 阈值）+ `docs/guides/MOTION.md` 补 Loop 时长建议（4–12s） | 像素比对代码可从 `anim hashes` 复用。⚠ **现状证据**：`grep -r -- "--loop" scripts/` **0 命中**。理由不是审美 —— 循环片（bumper / 直播待机 / 官网 hero）是**唯一能把判据完全机器化**的产出形态 | 同上 §3.4 |
| ~~1-79~~ | **①已做（2026-11-17）②量过缓做**：①brief 增第 8 块 sound（对标/律动/和声/配器/能量曲线 + 声音 anti-list），七块→八块。②**重复率实测**：make-demo/promo/spectrum-audio 分别 157/831/215 行，乐器签名/音色各异（demo 无 buffer 参、promo 带 b、spectrum 另一套命名），duckCurve/peakingCoeffs 只在 promo；**共享 IO 早已在 media.mjs**（writeWav16/normalize）。音色差异大，现在抽 score.mjs 会拧巴 ⇒ **缓做**，等 ≥2 支片真要同一音色再抽。**原始需求**：声音方向写进 brief + 共享合成器 | ①`SCENE-BRIEF-TEMPLATE.md` §11 的 brief 增 `sound` 栏（声音对标 / 律动 / 和声 / 配器 / 曲线 + **"默认要避免的清单"**），半天；②把 `scripts/make-*-audio.mjs`（6 份，最大 36 KB）的共同部分提成 `scripts/lib/score.mjs`（鼓/贝斯/铺底/FM/侧链/混响/lo-fi），`task.config` 写 `score: './score.mjs'`。⚠ ②动手前**先量重复率**：各片音色差异大时抽出来反而拧巴。参照 `docs/guides/SFX.md` 的「语义规则：不再每个切点一声风」（同款亏已吃过一次，只修了摆位没修方向） | 同上 §3.5 |
| ~~1-75~~ | **已做（2026-11-17）**：top 8 套（print/paper/blueprint/terminal/noir/flat/mg-aurora/mg-lineart）辨识信号+最俗版本写进 STYLE.md §3.2；anim styles 加指针；brief 风格栏须声明翻掉哪几条俗套。**原始需求**：风格包补「辨识信号 / 最俗的版本」两节 —— 每套风格写 3–5 条辨识信号（**至少一条不在俗套里**）+ 3–4 条"这套最俗的版本长什么样"，写 brief 时必须声明翻掉了哪几条 | 纯文档，**不动代码**：先做 top 8 套写进 [STYLE.md](../spec/STYLE.md) §3，`anim styles` 输出加一行指针。⚠ 现状：`src/style/index.js` 的 7 个字段全是**机器参数**，没有一个字写"这套长什么样才叫像它"。补上后 [STYLE.md](../spec/STYLE.md) §6「风格由内容决定」才第一次有判据 | 同上 §3.1 |

### 1.H hallmark 对标（1-80～1-82）

拆 [REFERENCE-hallmark.md](../reference/REFERENCE-hallmark.md) 得出（网页 anti-slop skill，不同域，只学判据组织）：

| 编号 | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| ~~1-80~~ | **已做（2026-11-17）**：`anim waivers <task> [--add --judge --guard --reason]`，豁免留痕 judge+guard+reason 三字段（缺字段/理由太短/逐字复用都拒）；同判据豁 ≥3 次升 house style 警告。`scripts/lib/waivers.mjs` 纯函数 + `tools/test-waivers.mjs` 9 项；已知豁免点 layout.overlap/background.coverage/hashes.baseline 登记。记录存 tasks/<task>/waivers.json。**②已接 check（2026-11-20）**：`layout.allowOverlap` / `world: false` 两个**真的减少判据**的判定点逐条核对留痕（没记录报「无痕豁免」，reflex、`--strict` 当门；记录成立计入「判据分层」的 `(N waived)`）；`--segments` 限定段范围；`auditWaiverFile` / `auditExemptions` 纯函数 + 回归 35 项；新增 [WAIVERS.md](../workflow/WAIVERS.md)。端到端夹具 `tasks/_config-lab/waivers.json`。**原始需求**：豁免纪律：判据 id + guard 证据 + reason + 同一判据连续豁免计数（≥3 升 house style 警告） | 现在 `allowOverlap` / `--accept` / `world:false` 豁免无痕。统一成可记录块，report 统计连续豁免，≥3 次提示 house style | REFERENCE-hallmark.md §3① |
| ~~1-81~~ | **已做（2026-11-17）**：`anim variety <task> [--save --last 3 --strict]`，结构指纹（段数/总时长/段长CoV/转场分布/段长离散）五维 ≥4 同构报收敛；`scripts/lib/structure-fingerprint.mjs` 纯函数 + `tools/test-structure-fingerprint.mjs` 15 项。**单段连续片指纹退化 ⇒ 明说不适用（修了假阳性）**。历史存 out/_history/。**原始需求**：结构反收敛：结构指纹（段长 CoV / 切点类型分布 / 每段运动量向量）vs `out/_history/` 最近 3 支，>N 维同构报「结构收敛」 | 接上刚做的 `anim ref`（切点/运动量）+ 1-75（风格辨识信号）；先出纯函数 + 夹具 | REFERENCE-hallmark.md §3② |
| ~~1-82~~ | **已做（2026-11-17）**：`tools/lib/judge-tiers.mjs`（floor/reflex/finish 词表 + ANTI_PPT_TIERS + bucketByTier + tierSummary）；lint-anti-ppt 每条问题标 C1-C7 码、report 加分层行「Floor X FAIL · Reflex Y · Finish Z」、json 带 tiers/codes。**只改报告不动检测逻辑/退出码**；test-judge-tiers 9 项 + test-anti-ppt 20 项仍绿。**②已接 check（2026-11-20）**：`CHECK_TIERS`（floor/reflex/finish，**按当前的门**归类）+ `summarizeCheckFindings` / `formatTriggered`；`check` 收尾打「判据分层：Floor … FAIL · Reflex … (N waived) · Finish …」+ 触发清单 + 脚注，**只改报告、不动检测逻辑与退出码**；未登记代码默认 reflex。回归 29 项（`tools/test-judge-tiers.mjs`）。**原始需求**：判据分层 tier：每条判据标 `floor|reflex|finish`，report 分层计数（`Floor 0 FAIL · Reflex 2 (1 waived) · Finish 3`），与 `--strict` 语义对齐 | 先从 `lint-anti-ppt` / `check` 现有判据开始标，不动判据逻辑只改报告 | REFERENCE-hallmark.md §3③ |

### 1.I 首版即成片：天花板手艺、偷懒检测与独立审查（1-83～1-85）

> 解决「门只管地板不看天花板、入口引向纯模板偷懒、自评当终审」问题：

| 编号 | 事 | 状态 / 落地位置 | 出处 |
|---|---|---|---|
| ~~1-83~~ | **已做（2026-11-21）**：讲解片四步两停规范与手艺标杆 —— 新增 [CRAFT.md](../workflow/CRAFT.md)（几何/数值手艺规范）、[CRAFT-RUBRIC.md](../workflow/CRAFT-RUBRIC.md)（8 维评分表 + 防放水 + 派单模板）、[BAR.md](../workflow/BAR.md)（反面样本 `anti-light-seconds-t10.png` / `anti-optifine-t120.png`）；同步更新 [AGENTS.md](../../AGENTS.md) §0.6/§2/§9/§10、[SKILL.md](../../skills/ai-anim/SKILL.md)、[SCENE-BRIEF-TEMPLATE.md](../workflow/SCENE-BRIEF-TEMPLATE.md) §11、`scripts/cmd/new.mjs` | 已完成（2026-11-22 `8641e3d` 已补齐 oklab 3 帧正面标杆、CRAFT.md §8 防返工 6 条、anim cues 与 scene-harness 离线双预检） | 首版即成片计划第一阶段 |
| ~~1-84~~ | **已做（2026-11-21）**：结构化分镜校验 `anim brief <任务>`（`scripts/lib/brief-lint.mjs` + `scripts/cmd/brief.mjs`）与偷懒检测 `tools/lint-craft.mjs`（`tools/lib/craft-signals.mjs`，9 个 `CRAFT-*` 信号，默认只报不进 `check`，`CRAFT-TEXTONLY` 暂未接线）；离线单测 `test-brief-lint` + `test-craft` 进 CI | 已完成 | 首版即成片计划第二阶段 |
| ~~1-85~~ | **已做（2026-11-21）**：独立审查评审包 `anim review <任务>`（`scripts/cmd/review.mjs`）：三帧 `--samples auto` + board + cuts + `lint-craft` 读数 + 空白评分表 + 派单模板落 `out/<任务>/review/round-N/index.md` | 已完成 | 首版即成片计划第二阶段 |

### 1.J 叙事节奏与开头钩子评估（盘点 + 缺口 1-86～1-87）

> **2026-11-29 开头门专项落地**：新增 [OPENING.md](../workflow/OPENING.md) 的首秒异常/冲击、前三秒问题/收益与兑现契约，验证hook首段/零秒、实际timeline与cue范围；review双渲染器补固定帧和连续0–3s，四项独立评分与当前源码/素材/渲染上下文绑定，新契约完整正式video检查当前通过记录。注意力修复晚起势/先高后垮/低分假通过，C5首窗不再享受漏窗预算；C4/C5不再依赖rhythm.json才在check/review显示。1-86的中段转折/信息坡度、1-87其余成片指标统一落盘仍开放，不把开头专项当作整项完成。

> **2026-11-28 当前代码复核（静态盘点；1-86/1-87 本轮未实现，全仓 CI 回归 102/102 已另行跑通）**：`1-86` 仍只有简短 logline 与结构化视觉分镜等约束，尚无脚本/文案层前 3 秒悬念、中段转折和信息递进评估；本轮不实现这些叙事功能。`1-87` 已有部分汇总：`scripts/lib/rhythm.mjs` 的 `rhythmStructure()` 被 `check` / `review` 调用，能汇报静态 C4/C5；`tools/lint-anti-ppt.mjs` 的完整判据及 `anim rhythm --motion` 的逐帧静/动分析仍是独立路径，尚未全部汇总为统一验收输出。故 1-87 仍开放，不把部分接线写成收口完成。

> **2026-11-22 盘点**：当前引擎已具备「分镜前置门禁 → 画面手艺与独立审查 → 时间线/成片量化指标」三层叙事节奏与开头钩子评价标准，重点覆盖**视觉钩子、剪辑节奏与单段叙事推进**：
> - **分镜前置门禁（`anim brief` / `scripts/lib/brief-lint.mjs`）**：必填 `role: 'hook'` 与 `'close'`；`hook` / `mechanism` / `close` 三个主角段必须手写（`build: 'custom'`）；每段必填 `peak: { at, what }` 与 `relayTo`（除末段外）。
> - **画面手艺与独立审查（[CRAFT.md](../workflow/CRAFT.md) §5/§7/§8.3 · [CRAFT-RUBRIC.md](../workflow/CRAFT-RUBRIC.md) · [BAR.md](../workflow/BAR.md)）**：`hook` 第 1 秒直接抛反常现象或矛盾结果（严禁模板黑底居中大字淡入），`close` 回扣开场视觉母题闭环；每段唯一高光峰值且 `p15` 不提前剧透；独立审查 8 维普通段均分 ≥ 4.0 且无 ≤ 2 分，**`hook` / `close` 为硬门须 8 项全 ≥ 4 分**。
> - **节奏与过程钩子量化指标**：
>   - 镜头长度分布：`anim check` 静态腿 + `tools/lint-anti-ppt.mjs` C4，要求段长 `CoV ≥ 0.25`（防节拍器），每 30s 至少一段 ≥ 2.5s 呼吸镜头；
>   - 过程钩子：`tools/lint-anti-ppt.mjs` C5，每 10s 窗口至少 1 次强事件（≤ 1.2s 冲击段 / `light`·`material` 状态差 / `wipe·iris·glitch·pixel` 转场；默认漏 ≤ 25%，`--strict` 0 漏）；
>   - 画面活跃度与动静对比：`tools/lint-event-density.mjs`（已进 `check`：最长静止 ≤ 3.5s、稀薄 2s 窗口 ≤ 25%，对应 [RULES.md](../workflow/RULES.md) R1）+ C7 运动节奏（已进 `check`：帧间差 `CV ≥ 0.30` 防匀速漂移）+ `anim rhythm`（死静帧 ≥ 25% 且最长真空静 hold ≥ 1.0s）；
>   - 叙事推进与换气：[ANTI-PPT.md](../workflow/ANTI-PPT.md) C1–C3（硬状态差 + 接力物 + 禁纯淡出）、[SCENE-BRIEF-TEMPLATE.md](../workflow/SCENE-BRIEF-TEMPLATE.md) 每 20–40s 版面换气、[NARRATION.md](../spec/NARRATION.md) 旁白驱动段长与单段词锚点 ≤ 3。

| 编号 | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| 1-86 | **叙事节奏（开头专项已接线，中段仍开放）** | 前3秒契约、反例、专项rubric与自动证据见 [OPENING.md](../workflow/OPENING.md)，技术夹具 `_opening-lab` 和离线回归覆盖采集/评分生命周期。**剩余**：中段留存转折、信息递进坡度、真实叙事样片和发布后留存验证；技术夹具不证明观众留存 | 2026-11-22盘点；2026-11-29开头专项 |
| 1-87 | **节奏与过程钩子门禁收口（仍开放）** | check/review已对无rhythm.json任务汇报C4/C5；C5明确为未观测的结构候选，首窗缺失独立失败。**剩余**：完整反PPT判据与成片静/动结果统一落盘、区分已跑/跳过，保持存量退出码。不要将开头独立门当成所有成片量具已收口 | 2026-11-22盘点；2026-11-29专项 |

节奏双轨任务的 R1–R5 与 C4/C5 已接入 `check` / `review`。实测静动读数可用 `anim rhythm <任务> --motion`。详见 [节奏双轨 brief](../spec/BRIEF-rhythm-dual-track.md) §8。

---

### 1.K Remotion 生产验收（1-88）

> 剩下要做的（Machine B 跨驱动对照 + `nekohome-intro-ja` 的音色）已拆成可执行作业单：[HANDOVER-2026-11-28.md](../archives/HANDOVER-2026-11-28.md)。

| 编号 | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| 1-88 | **Remotion 生产验收矩阵与证据回填** | 按 [REMOTION-ACCEPTANCE.md](REMOTION-ACCEPTANCE.md) 持续收口：**2026-11-28 已完成 R1/R3/R4 与 M2 工程实测并建好 R5 对照包**（`example-config-only` `11.40–12.32s` 确认为 `outro` 有意留白且 `--tail 2.5 --strict` 过线；`_three-lab` 已登记 `Task-three-lab` 并通过 `check`/静帧/乱序/`samples=4` 片段/草稿；`regress-all --ci` `102/102` 退出码 `0`；`paperfold --noaudio` 无声视觉路径与确定性/续渲/保旧已验；`cross-gpu-bundle` 本机自检 `28/28` + `3/3` PASS）。**仍开放阻塞项**：① R2 真实音画 **两项均已解除** —— `paperfold`（`*-vo/mix.mp3` 是 gitignore 的派生产物，已用真 edge-tts + `say --pin-timing --bpm 100` 重建，时间线仍 `48.000s`，带音轨草稿 `qa --audio required --strict` 0 错 0 警，矩阵 §3.4）；`nekohome-intro-ja`（在装有 `D:\gptsov` 克隆音色的那台机器上验：`ja-vo/mix.mp3` 齐备、`total` 仍 `47.244s`、带音轨草稿 `qa --audio required --strict` 0 错 0 警、10 句字幕边界逐句实测，矩阵 §3.5。**未重跑 `say`**，因重合成会动 `slot`、段长一变整片要重出）；② R5 跨 GPU/驱动 **待第二环境回传**（[CROSS-GPU-REPRO.md](../guides/CROSS-GPU-REPRO.md)；对照包需按 `--init-baseline` 重新生成）；③ 正式成片全渲染未触发。 | 2026-11-28 生产验收收口；R2 两项续做（同日） |
| 1-89 | **干净克隆的音频资产盘点**（2026-11-28 审计）：`tasks/*/audio/*-vo.mp3`、`*-mix.mp3`、`*.wav` 不入库，而 `resolveAudioTracks()` 把缺文件判成 `null` ⇒ **渲染成功、成片无声、不报错**。实测 **41 个任务声明了 `audio:`，其中 22 个缺文件（29 个文件）**：可重建 VO/mix **10**（`benford`/`coastline`/`manhole`/`tube-map`/`nekoclicker-intro`，标准 `zh-CN-YunxiNeural`）、可重建配乐 **1**（`nekoclicker-intro` 的 `bed.wav` ← `scripts/make-demo-audio.mjs`）、**阻塞（克隆音色 `cotton-ja`）17**（`nekohome-intro-ja` + 15 个 `nuomi*`）、外部素材 **1**（`world-execute-me/audio/track.mp3`，版权曲目有意不入库）。盘点入口：`node tools/lint-audio-assets.mjs`（报告，`--strict` 当门，`--selftest` 6 项分类自检）。**没做**：没有批量重建那 5 个可重建任务 —— 它们的 `timing.json` 会随新 TTS 漂、段长变就得重出整片，属交付决定，先登记 | 判据：`--strict` 退出码 0 或"缺的都在 `blocked-voice`/`external-asset` 名单里且已说明"。真要接门，先给 `regress-all` 加 `unit:audio-assets`（用 `--selftest` 当用例），别直接让 22 条红灯进 `check` | 2026-11-28 整仓审计 |

### 1.L PR #17 合入后优化（MCP 跨 harness 评审与调度 + 沙丘试片）（1-90～1-92）

> 来源：2026-12-05 合入 PR #17（`a663ffc`）及收尾（`b2f92ef`）后的全量只读审计（38 文件），按 P0 → P1 → P2 依次推进。

| 编号 | 事 | 从哪接着做 / 怎么算做完 | 出处 |
|---|---|---|---|
| ~~1-90~~ | **已做（2026-12-05）**：**P0 · 跨平台与正确性修复（#1–#4）** —— ① 新增共享跨平台启动器 `tools/mcp/aianim/spawn-cmd.mjs`（Windows PATH/PATHEXT 解析 + `.cmd/.bat` 转 `cmd.exe /d /s /c` 逐字引号，消掉 `DEP0190` 并支持含空格路径），`dispatch-agent.mjs` 改用 `spawnCommand` + 可配超时（`ANIM_DISPATCHER_TIMEOUT_MS`）与 `terminate` 兜底；② `review-worker.mjs` 改用 `spawnCommand`（修复 `.cmd/.bat` `spawn EINVAL`）、`ANIM_REVIEW_ACTIVE` 防覆盖、`ffprobe` `streams` 判空、`stat().isFile()` 校验、JSON 解析报错带摘录、盲看/揭盲字段级缺漏提示与 `verify` 前超时校验；③ `review-broker.mjs` 修复 Windows 路径大小写敏感比对、未知 `requestId` 友好报错、`worker.json` 记录 PID 并在 `review_result` 实时探测 worker 崩溃退出；④ `tasks/dune-wind-bench-trial` `scenes/bench.js` 改用 `baseAt + ctx.f.lt` 修复 `--only` 错位，`task.config.mjs` 补齐真实 `state.diff` 满足 C5 过程钩子。回归：`review-contract.mjs`（含空格路径/无 `DEP0190`/Windows `.cmd`/大小写/`exit-err`/`bad-blind`/死 PID/未知 `requestId`）、`lint-anti-ppt.mjs dune-wind-bench-trial --strict` 与 `regress-all.mjs --ci` 均全绿 | — | 2026-12-05 PR #17 审计 P0 |
| ~~1-91~~ | **已做（2026-12-05）**：**P1 · 架构、性能与状态健壮性（#5–#8）** —— ⑤ `tasks/dune-wind-bench-trial/scenes/bench.js` 通过 `WeakMap`（按 `bridge` 引用计数共享）避免 5× 重复建 Three.js 场景、49 根刻度合并为单个 `InstancedMesh`、叶片复用同一几何与材质、补充完整几何/材质/贴图 `dispose()`、缓存 `lastRidge` 跳过未变期地形/法线重算、粉尘不可见时跳过矩阵更新；⑥ `tools/mcp/aianim/production.mjs` 开启 SQLite `WAL`、补充 `created_at`/`updated_at`（含旧库自动迁移）与 `order_events` 审计流水表（`dispatch_board` 附带 `events` 保留历史 `blocked` 记录）、统一 `withTx` 显式回滚并加固 `applyDispatchPlan` 对象/ID/正整数版本校验；⑦ `tools/mcp/aianim/server.mjs` `validArgs` 补 `minimum ?? -Infinity`/`maximum ?? Infinity`、单人模式不暴露 `production_*`、`--producer` 缺 ID 启动即退出 1；⑧ `tools/mcp/aianim/desktop-harness.mjs` 导出 `resolveDesktopLauncher` 支持环境变量覆盖路径及 `activation.record` 去空格选末版。回归：`review-contract.mjs`（模式隔离/WAL/历史流水/旧库迁移/env 覆盖）、实渲染出帧对照与 `regress-all.mjs --ci` 均全绿 | — | 2026-12-05 PR #17 审计 P1 |
| ~~1-92~~ | **已做（2026-12-05）**：**P2 · 试片手艺规范、音频瘦身与文档测试收口（#9–#10）** —— ⑨ `tasks/dune-wind-bench-trial` 导出共享 `world`、`task.config.mjs` 声明完整 `palette`、`scenes/bench.js` 全量改走 `ctx.P`（`api.color`/`css`）与 `ctx.type.writeLine`（按 `ctx.H/540` 响应式缩放，已具备无错位升 1080p 条件），`lint-craft.mjs --stills ... --strict` **100/100（0 警）**；3 轨 `.flac`（1.35 MB）转为 `.mp3`（`music.mp3` 267 KB / `voice.mp3` 200 KB / `mix.mp3` 267 KB，合计 ~734 KB，时长均为 17.0s）；⑩ `review-contract.mjs` 补三模式 `initialize`（`serverInfo.name` / `instructions`）与边界参数回归，`tools/mcp/aianim/{README,DISPATCH,REVIEW}.md` 去单机强绑定并补全 Node ≥ 22.13、`spawn-cmd.mjs`、SQLite `WAL`/`order_events`、环境变量与 `docs/workflow/INDEPENDENT-REVIEW.md` 双轨口径；监控 `AGENTS.md` §4 余量保持 `23687/24000 B`（剩 313 B）。回归：`review-contract.mjs`、`lint-craft --stills --strict`、`lint-anti-ppt --strict`、`lint-agents-size/refs`、`test-ci-coverage` 与 `regress-all.mjs --ci` 均全绿 | — | 2026-12-05 PR #17 审计 P2 |

## 2. 内容 / 片子

| 编号 | 事项 | 状态 / 下一步 |
|---|---|---|
| 2-2 | **`pv-kattachi` 歌词同步收尾**：尾段 4 句已按人声起音重排入库（`4fe3eec`，p90 563→525ms，判据 ≤400）。剩约 12 句「官方 LRC 与人声起音差 0.5–1.3s」，尾句「ずっと待っているわ」附近无干净起音 —— **需人工核听**，机器吸附不安全（`retime-lyrics` 模拟全吸更差）。草稿已覆盖旧全质量成片。 | **待用户拍板 A/B/C**：A 直接全质量重渲（本机约 5.75h）/ B（推荐）核听 12 句精修后一次性出全质量 / C `--samples 8` 换速度。入口 `node tools/lint-lyric-sync.mjs pv-kattachi`。详见 HANDOVER「2026-11-14 交接」。 |

> `2-1` 已完成，见 [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)。

---

## 3. 磁盘与临时件（确认成片没问题就可以删）

> **2026-10-16 复核：`out/` 曾合计 55 GB；当夜按用户拍板清掉了全部 `*.parts/` 等中间产物 ——
> 7 个任务、释放 29.4 GB，现在合计 27 GB。** 下面这张表是**清理后**的读数：
>
> `node scripts/anim.mjs clean <任务>` 的**默认档就是删这些**（`*.parts/`、裸帧、`concat.txt`、
> `_dumpframe` 这类诊断目录），**成片 / stills / hash 基线 / `NOTES.json` 一律不删**；`--all` 才连成片一起删。
> ⚠ 代价：**下次 `video --segments` 会全部重渲**（分块本来就是断点续渲用的）。

| 任务 | 目录（清理后） | 这一轮删掉的 |
|---|---|---|
| sodium | **8.1 GB** | 11.7 GB（`*.parts/` 33 块 + `_dumpframe/`） |
| optifine | **7.1 GB** | 11.5 GB（`*.parts/` 38 块） |
| beast | **4.0 GB** | 55 MB（`*.parts/` + `concat.txt`） |
| fidus | **2.0 GB** | 3.2 GB（`*.parts/` 15 块） |
| promo | **1.7 GB** | 2.5 GB（`*.parts/` 12 块） |
| example-config-only | **309 MB** | 566 MB（`*.parts/` 7 块） |
| `_calib` | 84 MB | 2.4 MB（`*.parts/` 7 块） |
| `_style-sampler` / `_nv12test` / demo / `_three-lab` / `_staging` | 1.4 GB / 594 MB / 483 MB / 432 MB / 322 MB | —（这一轮**没动**） |

**下面这些还可以删**（用户这一轮只选了"删 `*.parts/`"，所以它们都还在）：

| 路径 | 大小 / 说明 |
|---|---|

> **2026-10-16 深夜 · 第二轮清理（跟着 §1.B-25/26 那个小包走的）**：上面那张表里的
> `_style-sampler/`（1.4 GB）、`_staging/`（322 MB）、`_postlab/`（42 MB）、`_refs/`（24 MB）、
> `_docbackup-20261007/`（1.6 MB）、`sodium/_diag_*.png` + `bed.mono22k.wav`（25 MB）、以及 `out/` 根目录
> 散落的 `_dbg*.mjs` / `_measure.mjs` / `_b-smoke.mjs` / `_commit*.txt` / `_err.txt` —— **全部已删**，
> `out/` **27.6 GB → 25.9 GB（释放 1.77 GB）**。`_postlab` 的那两个读数脚本没有丢，已搬进
> `tools/probe-post-ab.mjs` 与 `tools/probe-post-ab2.mjs`（默认仍读 `out/_postlab`，可用环境变量 `POSTLAB`
> 覆盖；0-6 要用）。**没动的**：`_nv12test/`（594 MB）、`demo/`、`_three-lab/`、`_calib/`、`_probe*/`、
> `_ref/`、`_look/`、`check/`、`dev/`、`final/` —— 没核过它们还有没有用，**别顺手删**。
> 删之前都可以用 `node scripts/anim.mjs clean <任务>`（默认档）或手工删；`out/**` 不在版本控制里。
> **别删 `out/<任务>/NOTES.json`** —— 它是评论（"第 12.5 秒这里字幕太小"这类反馈）的唯一落点，`clean` 结构上就碰不到它。

---

## 4. 已经关掉的（历史遗留，别再翻）

整节（「第九轮 / 第十轮 / 第十一轮 / 第十二轮」的逐条销账、用户拍板不做的 0-1～0-7、以及 1-63 / 1-64 / 1-65 / 1-45b / C-1 / 1-49（部分））**逐字迁入** [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)。这一节原本记的就是「这些已经做掉了」——**别再翻出来当待办**。

---

## 5. 已完成（已归档）—— 指针

> 迁移规则见文首：做完一条就**逐字搬进** [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)，在这里留一行指针（不要静默删除）。

| 编号 | 现在在哪 |
|---|---|
| ~~P-3~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~0-3~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~0-5~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-2~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-4~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-5~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-6~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-10~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-12~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-14~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-17~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-18~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-19~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-20~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-21~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-22~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-24~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-26~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-29~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-35~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-36~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-37~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-38~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-39~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-41~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-42~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-45~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-47~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-48~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-50~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-51~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-53~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-58~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-59~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-60~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-62~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-67~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-68~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-69~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-70~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-71~~ | 已归档 → [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md) |
| ~~1-73~~ | **成片版本戳 `anim stamp`**（`ef76dd5`，2026-11-07）—— 本表从未登记过它，但已交付，见 [CHANGES-vs-upstream.md](../generated/CHANGES-vs-upstream.md)；2026-11-15 补指针 |

其余已归档编号（`1-8`、`1-11`、`1-13`、`1-15`、`1-23`、`1-34`、`1-43`、`1-44`、`1-46`、`1-52`、`1-54`、`1-55`、`1-57`、`1-61`、`1-63`~`1-66`、`1-72`、`1-45b`、`2-1`、`C-1`、`P-4`~`P-8`）同样在那份归档里，按编号搜即可。

> 正文里 `同 §5 Phase 1/2/3/4` 这种出处指的是 [`history/HANDOFF-directions.md`](../archives/history/HANDOFF-directions.md) §5，不是本节的编号。

---

## 已解决：亮底风格「底色与调色板不符」（2026-11-02 全量回归发现，同日修完）

三层原因（判据取点时刻 / 取点位置 / `palette.bg` 被 `...DEFAULT_PALETTE` 盖回去）与修法**逐字迁入** [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)；现在 `node tools/test-style-palette.mjs` 全绿（亮底 229 / 暗底 47 的分档也成立）。
