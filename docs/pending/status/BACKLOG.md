# BACKLOG —— 还没做的事（唯一的待办清单）

> **2026-12-06 · 转型期基建冻结说明**：当前优先推进独立包 `@suan-11/video-qa-mcp`（方向 1，落地于 `d:\video-qa-mcp`）及互动双栖影片验证（方向 4）。以下非核心基建项暂标为**暂停 / 冻结**，直到新方向跑出外部反馈后再重估：`1-88 R5`（跨 GPU 复现包双机回传）、`1-7ⓑ`（WebCodecs 编码器实验）、`1-89`（历史克隆音色补齐）。

> **历史记录（2026-11-15）· 新增 §1.G「对标输入的缺口」五条（1-75～1-79）**：拆 [REFERENCE-garden-skills.md](../reference/REFERENCE-garden-skills.md) 得出，建议顺序 1-76 → 1-77 → 1-78 → 1-75 → 1-79。

> **2026-11-14 · 改进计划已全部收口**：[`history/PLAN-2026-11-08.md`](../archives/history/PLAN-2026-11-08.md) 三线 11 项（A1–A6 / B0 / C1–C4）全完成，CI 80/80，计划归档 `history/PLAN-2026-11-08.md`。当时唯一开放的内容欠账是 `pv-kattachi` 歌词同步（见 §2）。

> **2026-11-08 · 已完成条目已归档**：带 `~~删除线~~` 或明确写「已完成 / 已拍板完成」的条目（含顶部按日期堆叠的历史批次说明、§4「已经关掉的」整节）**逐字迁入** [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)；本文只留 §0 拍板区、仍开放的条目、磁盘清理现状与维护规则。已迁走的编号见 §5。

> **刚接手？先读 [`HANDOVER.md`](HANDOVER.md)**：现状 / 这轮做了什么 / 怎么验证 / 环境坑 / 欠账。

> **这份文件是仓库里唯一的待办 / 待拍板清单。**
> 各轮改进记录（[`history/IMPROVEMENTS-1-3.md`](../archives/history/IMPROVEMENTS-1-3.md)、
> [`history/IMPROVEMENTS-4-5.md`](../archives/history/IMPROVEMENTS-4-5.md)）与 [`STATUS.md`](STATUS.md)
> 记录的是**已经做完**的事；它们各自有一个"没做的 / 留给下一轮"小节，那是**当时**的状态，
> **现在以本文为准**（本文已经逐条核对过代码与文档，把后来做掉的划掉了）。
>
> **维护规则**：只有本文是待办；做完一条就逐字归档，并在主表保留**原编号、完成日期、一行摘要和归档链接**（不要静默删除）；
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
| 1-7 | **渲染提速的下一刀（2026-10-17 重估；ⓐ 已落地，剩 ⓑ/ⓒ）** | **ⓐ R8/RG8 回读已做（2026-10-17，0-8）**：`readNV12()` 的 Y/UV 平面改成 R8/RG8 直接回读，总回读 **10.37 → 3.11MB/帧**、紧凑化循环删除；实测 `_calib` 720 帧 **47.8s → 44.5s（15.1 → 16.2 fps，1.07×；三次 44.3–44.6s）**，`probe-r8` / `probe-nv12` / `verify` / `hashes` 全绿（PERF.md §5.2/§5.4a/§5.6）。**剩下**：ⓑ **WebCodecs**（浏览器内编码 38.7ms/帧、传输 3.11MB→27KB（314×），粗算 81→47ms = 1.7×，**2026-12-06 已冻结，待新方向外部反馈后重估**；代价：放弃 CRF、`--segments`/音轨/`verify` 全要适配编码分片 + `-c copy` 封装）；ⓒ 渲染侧本身（独显 `--gpu high` 对填充重段已实测 2.15×，这个已经能用）。旧②「GPU 编码 8bit 回读」与旧③「PBO」仍关（只值 1.5% / 6%） | [`PERF.md`](../reference/PERF.md) §5.2/§5.3/§5.4/§5.6 · `src/core/gl.js` 的 `RT.format` / `readNV12` |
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
| 1-74 | 已修（2026-11-11） | gl.clear 整帧覆盖计数修复；原始记录见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) | — |
| 1-56 | **绿幕 / 透明导出**（**2026-11-01 拍板：立项要做，排在 1-12 之后**）（2026-10-26 从 `REFERENCE-jizura.md` 拆出，**不排期**）：`video --alpha` 背景层出纯色、文字层单独出一条，后期合成用 | 判据：两条轨帧数与主片一致（ffprobe 复核）；`qtrle` 或 PNG 序列两种可选。对"一个人做片子"收益中等，先登记 | [`docs/reference/REFERENCE-jizura.md`](../reference/REFERENCE-jizura.md) §4 |

### 1.G 对标输入的缺口（已销账）

> 原始记录逐字归档至 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md)；编号保留如下。

| 编号 | 完成 / 销账日期 | 一行摘要与归档 |
|---|---|---|
| 1-75 | 2026-11-17 | top 8 风格辨识信号与最俗版本已补齐；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-76 | 2026-11-16 | 参考片拆解器 anim ref 已落地；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-77 | 2026-11-16 | qa 期望值与 NOT CHECKED 极性已落地；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-78 | 2026-11-16 | 循环片构建与接缝校验已落地；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-79 | 2026-11-17 | 声音 brief 已补齐，共享合成器量过后缓做；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |

### 1.H hallmark 对标（已销账）

> 原始记录逐字归档至 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md)；编号保留如下。

| 编号 | 完成 / 销账日期 | 一行摘要与归档 |
|---|---|---|
| 1-80 | 2026-11-17；2026-11-20 接线 | 豁免留痕与 check 两个判定点已接线；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-81 | 2026-11-17 | 结构指纹与反收敛报告已落地；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-82 | 2026-11-17；2026-11-20 接线 | 判据分层报告已接入 anti-ppt 与 check；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |

### 1.I 首版即成片（已销账）

> 原始记录逐字归档至 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md)；编号保留如下。

| 编号 | 完成 / 销账日期 | 一行摘要与归档 |
|---|---|---|
| 1-83 | 2026-11-21；2026-11-22 补齐 | 四步两停、手艺规范与正反标杆已补齐；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-84 | 2026-11-21 | 结构化分镜与偷懒检测已落地；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-85 | 2026-11-21 | 独立审查评审包 anim review 已落地；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |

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

> **R2 已解除，R5 自 2026-12-06 冻结**；11 月的 Machine B 与音色处置步骤仅作冻结作业参考：[HANDOVER-2026-11-28.md](../archives/HANDOVER-2026-11-28.md)。

| 编号 | 事 | 从哪接着做 | 出处 |
|---|---|---|---|
| 1-88 | **Remotion 生产验收矩阵与证据回填** | 按 [REMOTION-ACCEPTANCE.md](REMOTION-ACCEPTANCE.md) 持续收口：**2026-11-28 已完成 R1/R3/R4 与 M2 工程实测并建好 R5 对照包**（`example-config-only` `11.40–12.32s` 确认为 `outro` 有意留白且 `--tail 2.5 --strict` 过线；`_three-lab` 已登记 `Task-three-lab` 并通过 `check`/静帧/乱序/`samples=4` 片段/草稿；`regress-all --ci` `102/102` 退出码 `0`；`paperfold --noaudio` 无声视觉路径与确定性/续渲/保旧已验；`cross-gpu-bundle` 本机自检 `28/28` + `3/3` PASS）。**当前状态（2026-12-06 冻结口径）**：① R2 真实音画 **两项均已解除** —— `paperfold`（`*-vo/mix.mp3` 是 gitignore 的派生产物，已用真 edge-tts + `say --pin-timing --bpm 100` 重建，时间线仍 `48.000s`，带音轨草稿 `qa --audio required --strict` 0 错 0 警，矩阵 §3.4）；`nekohome-intro-ja`（在装有 `D:\gptsov` 克隆音色的那台机器上验：`ja-vo/mix.mp3` 齐备、`total` 仍 `47.244s`、带音轨草稿 `qa --audio required --strict` 0 错 0 警、10 句字幕边界逐句实测，矩阵 §3.5。**未重跑 `say`**，因重合成会动 `slot`、段长一变整片要重出）；② R5 跨 GPU/驱动 **已冻结（2026-12-06），尚未收到第二环境回传；待新方向外部反馈后重估**（[CROSS-GPU-REPRO.md](../guides/CROSS-GPU-REPRO.md)；对照包需按 `--init-baseline` 重新生成）；③ 正式成片全渲染未触发。 | 2026-11-28 生产验收收口；R2 两项续做（同日） |
| 1-89 | **历史克隆音色补齐已冻结（2026-12-06）；干净克隆的音频资产盘点**（2026-11-28 审计）：`tasks/*/audio/*-vo.mp3`、`*-mix.mp3`、`*.wav` 不入库，而 `resolveAudioTracks()` 把缺文件判成 `null` ⇒ **渲染成功、成片无声、不报错**。实测 **41 个任务声明了 `audio:`，其中 22 个缺文件（29 个文件）**：可重建 VO/mix **10**（`benford`/`coastline`/`manhole`/`tube-map`/`nekoclicker-intro`，标准 `zh-CN-YunxiNeural`）、可重建配乐 **1**（`nekoclicker-intro` 的 `bed.wav` ← `scripts/make-demo-audio.mjs`）、**阻塞（克隆音色 `cotton-ja`）17**（`nekohome-intro-ja` + 15 个 `nuomi*`）、外部素材 **1**（`world-execute-me/audio/track.mp3`，版权曲目有意不入库）。盘点入口：`node tools/lint-audio-assets.mjs`（报告，`--strict` 当门，`--selftest` 6 项分类自检）。**没做**：没有批量重建那 5 个可重建任务 —— 它们的 `timing.json` 会随新 TTS 漂、段长变就得重出整片，属交付决定，先登记 | 判据：`--strict` 退出码 0 或"缺的都在 `blocked-voice`/`external-asset` 名单里且已说明"。真要接门，先给 `regress-all` 加 `unit:audio-assets`（用 `--selftest` 当用例），别直接让 22 条红灯进 `check` | 2026-11-28 整仓审计 |

### 1.L PR #17 合入后优化（已销账）

> 原始记录逐字归档至 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md)；编号保留如下。

| 编号 | 完成 / 销账日期 | 一行摘要与归档 |
|---|---|---|
| 1-90 | 2026-12-05 | P0 跨平台启动与评审正确性修复已完成；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-91 | 2026-12-05 | P1 Three.js 共享与 MCP 状态健壮性优化已完成；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |
| 1-92 | 2026-12-05 | P2 手艺、音频与文档测试收口已完成；详见 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md) |

## 2. 内容 / 片子

| 编号 | 事项 | 状态 / 下一步 |
|---|---|---|
| 2-2 | **`pv-kattachi` 歌词同步收尾**：尾段 4 句已按人声起音重排入库（`4fe3eec`，p90 563→525ms，判据 ≤400）。剩约 12 句「官方 LRC 与人声起音差 0.5–1.3s」，尾句「ずっと待っているわ」附近无干净起音 —— **需人工核听**，机器吸附不安全（`retime-lyrics` 模拟全吸更差）。草稿已覆盖旧全质量成片。 | **待用户拍板 A/B/C**：A 直接全质量重渲（本机约 5.75h）/ B（推荐）核听 12 句精修后一次性出全质量 / C `--samples 8` 换速度。入口 `node tools/lint-lyric-sync.mjs pv-kattachi`。详见 HANDOVER「2026-11-14 交接」。 |

> `2-1` 已完成，见 [history/BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)。

---

## 3. 磁盘与临时件（2026-10-16 历史快照）

> 当时的磁盘读数与清理记录逐字迁入 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md)，不代表当前磁盘占用或删除授权；当前清理口径见 [DELIVERY.md](../workflow/DELIVERY.md)。

---

## 4. 已经关掉的（历史指针）

> 本节原始说明逐字迁入 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md)；更早的逐条销账仍在 [BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)，勿作为待办。

---

## 5. 已完成（已归档）—— 指针

> 迁移规则见文首：新增销账记录**逐字搬进** [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md)，主表保留编号、日期、摘要和指针；以下 2026-10 归档索引保持不变。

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

## 已解决：亮底风格「底色与调色板不符」（历史指针）

> 2026-11-02 同日修完；原始说明逐字迁入 [BACKLOG-done-2026-12.md](../archives/BACKLOG-done-2026-12.md)，更早的原因与修法仍在 [BACKLOG-done-2026-10.md](../archives/history/BACKLOG-done-2026-10.md)。
