# 旁白时间轴与混音契约

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

规定旁白如何驱动镜头时长、句词对齐和最终音轨，避免画面、字幕与声音各自维护时间。

适用范围：`anim say` / `anim mix` 的 Node 构建流程，以及 legacy 核心的 `task.narration` 查询接口；下列数值均为当前代码默认值或求解参数，不代表外部 TTS 服务的固定行为。操作步骤见[旁白制作指南](../guides/narration.md)。

## 旁白是唯一的时间源

带旁白任务由脚本声明段内揭晓时刻与逐句起点，逐句合成后测量发声时长，再生成镜头时长表。任务时间线使用生成的 `slot`、`stretch` 和总时长，场景使用同一份 `stretch` 换算内部时间。不要另写一套平均分配的镜头时长。

`cue` 和 `internal` 是未拉伸的段内秒数；`dur` 是合成音频的实际发声时长，求解器不会拉伸人声。`offset = cue × stretch` 是句子相对段起点的摆位，`start` 是整片绝对时间。词表写入最终旁白表后也使用整片绝对时间，查询时配 `f.t`。

`narration.source` 只记录来源，不决定播放或封装哪条音轨；实际声音由任务的 `audio` 配置选择。

## 分析源与封装源分离

`audio` 分轨的用途是让节拍分析读取音乐、成片封装读取已完成的混音；它不会自动把音乐与旁白相加。完整选择顺序以[音频规格](audio.md#分析轨与成片音轨)为准。带音乐和旁白却漏配 `audio.mix`，会造成封装只选音乐。

`anim mix` 在构建阶段把逐句音频摆到时长表指定的绝对时刻，再根据人声包络给音乐闪避，产出一条混音轨。浏览器中的旁白时间轴提供查询，不承担多轨混音。

当前闪避默认深度 `depth = 0.78`：人声包络稳定压下时，音乐的闪避增益趋近 `0.22`（约 `−13 dB`），还会另乘音乐床总增益 `bedGain = 0.78`。包络按 `15ms` 窗口取峰值，以门限 `0.02` 判定发声，起音系数 `0.35`、释放系数 `0.06`，使音乐快速让路、较慢恢复。这些是混音代码默认参数，可通过指南中的命令覆盖深度和音乐床增益。

## 脚本与默认值

脚本形状为 `SCENES: [{ id, internal, lines: [{ cue, text, on? }], reveal? }]`。`SCENES` 必须非空；每段必须有 `id`、正数 `internal` 和非空 `lines`，每句必须有非空 `text` 与非负 `cue`。即使使用词锚，也要保留显式 `cue` / `internal`，供降级时使用。

| 导出字段 | 当前默认值 | 含义 |
|---|---|---|
| `VOICE` | `'zh-CN-XiaoxiaoNeural'` | 合成音色 |
| `RATE` | `'+0%'` | 传给驱动的语速字符串 |
| `TAIL` | `1.0` 秒 | 段内末尾时长余量 |
| `MAX_STRETCH` | `1.9` | 正常求解时的画面放慢上限 |
| `BPM` / `BEAT` | 无声明值 | `BPM` 换算为拍长；两者同在时脚本读取 `BPM` |
| `OVERLAP` | `'beat'` | 相邻段交叠一拍；也可显式给秒数 |
| `TTS` | 自动选择驱动 | 可由命令行与环境变量覆盖 |

命令行可覆盖音色、语速、拍速、尾部余量与放慢上限。`OVERLAP` 由脚本提供，当前 `say` CLI 不转发 `--overlap`。

### 拍长解析的实际顺序

拍长用于 `slot` 向上取整和默认交叠，并非任意选一个分析文件就能代替：

1. 正数 `--bpm` 优先。
2. 已声明 `audio.music` 时，优先读取该音乐对应分析文件的有效 `bpm`。分析文件位于任务 `audio/` 下，名称为音乐文件去扩展名后加 `.analysis.json`。
3. 若分析文件比音乐旧超过代码容差 `1` 秒，则忽略该分析；若分析缺失或不可用，也进入回退。此时采用脚本 `BPM` / `BEAT`，没有声明则使用代码兜底拍长 `0.6` 秒，并发出警告。有效分析与脚本声明差异超过 `0.3%` 时采用分析值并警告。
4. 未声明 `music` 时，当前实现依次尝试单轨字符串或 `mix ?? vo` 的分析、扫描 `audio/` 的其他分析，最后用 `0.6` 秒兜底。扫描排除名称以 `-vo.analysis.json` 结尾的文件，并警告所选来源；这不能保证扫描结果一定是音乐。此分支当前不会采用脚本 `BPM` / `BEAT`，需要确定拍长时显式传 `--bpm`。

不要把从人声或混音估计的拍速当成独立音乐轨的可靠拍速。

## slot、stretch 与 TAIL 的计算

对每段，令 `b` 为选定拍长，`ov` 为交叠秒数，`I = internal`，`d_i` 为第 `i` 句的发声时长。无钉住旧表时，当前 `solveTiming()` 使用：

```text
need        = max_i(cue_i + d_i) + TAIL
wantStretch = need / I
stretch     = min(MAX_STRETCH, max(1, wantStretch))
finish      = max(I × stretch, max_i(cue_i × stretch + d_i)) + TAIL
slot        = ceil(finish / b - 0.000001) × b
```

第一段 `start = 0`；后续段起点按上一段 `start + slot − ov` 推进；总时长为末段 `start + slot`。`ov` 缺省或为 `'beat'` 时使用一拍。输出中的段 `start/slot/stretch`、逐句 `offset/start`、绝对词起止时间及 `total/overlap` 收口到三位小数；`internal` 与 `beat` 不在这一收口范围内。任务应直接消费表中值。

`MAX_STRETCH` 限制画面放慢程度，不保证旁白自动放得下原先的画面安排。需要系数超过上限时，求解器仍按 `finish` 计算容纳声音的 `slot`，同时发出警告；应缩短文案或调整 `internal` 与段内节奏。

同段相邻两句以实际求解结果检查叠句：若下一句的 `cue × stretch` 早于上一句的 `cue × stretch + dur`，则报警。当前实现使用浮点容差，没有旧文档中额外的固定句间缓冲。警告不会阻止写表，必须由作者处理；跨段交叠还须检查绝对句子表。

**TAIL 只保证求解得到的段末时长余量。** 它不约束场景运动，不保证静止画面，也不保证转场没有占用留白。需要静止停留时，场景必须显式停止内容运动，并核对交叠区间。

### 钉住旧时长表

`--pin-timing` 按段 `id` 查找旧表。旧 `slot`、`stretch` 为正数时，用旧系数计算：

```text
pinFinish = max(internal × oldStretch,
                max_i(cue_i × oldStretch + dur_i)) + TAIL
```

若 `pinFinish <= oldSlot + 0.000001`，沿用旧 `stretch` 与 `slot`；否则只对该段重新求解，并报告超出的时长。新增或改名的段正常求解，旧表中已删除的段不参与。

钉住的是段时长与放慢系数。所有段的 `start` 仍按当前顺序、交叠与各段 `slot` 重新累计：前段变长时，后段即使保留自己的 `slot`，起点也会移动。段顺序或 `OVERLAP` 变化也会重排起点。换音色或语速后仍按是否放得下决定能否钉住，不保证整片时间不变。

## 发声时长与失败句

句长采用尾部静音检测结果，不会直接把文件尾部静音全部算作说话。当前检测默认门限为 `−45dB`、最短静音为 `0.15` 秒；末段静音延续到距文件结尾 `0.08` 秒以内时，以该静音起点加 `0.12` 秒收尾余量作为发声终点。有可用真词表时，句长还须覆盖最后一个词的结束时刻加 `0.05` 秒，最终夹到文件总时长以内。这些都是测量参数，和段级 `TAIL` 分工不同。

逐句缓存由文本、音色、语速和驱动命令共同决定。合成失败或写出空音频时继续处理其余句子，然后补跑失败句。当前每次逐句处理最多调用驱动 `5` 次，带词表与不带词表的尝试共用预算；整批后默认最多补跑 `2` 轮，每轮前等待 `2000ms`，补跑会重新进入逐句处理。批后轮数与等待分别可通过 `ANIM_SAY_RETRY_PASS`、`ANIM_SAY_RETRY_WAIT`（毫秒）调整；句内退避由 `ANIM_SAY_RETRY_BACKOFF` 控制，默认以 `600ms` 为基数递增。只要仍有失败，命令以失败状态退出，不更新时长表与旁白表，成功音频保留供重跑使用。

`buildLineResult()` 拒绝非有限值和 `dur <= 0` 的结果；`solveTiming()` 也会拒绝不大于零的句长。**失败句绝不能作为零时长成功句进入求解器。** 旧表保留不代表本次合成已经成功。

## 词级时间戳与词锚

驱动的词表为 `[{ w, start, end }]`，原始时间相对单句音频起点。合成流程校验时间并尝试按原文顺序对齐；最终 `words[].w` 应依次拼回整句文本。缺少或无效词表时，生成按字符权重分配的近似时间戳，并标记 `approx: true`、输出说明。

写入时长表和旁白表时，只给词时间加上句子绝对起点，不乘画面的 `stretch`；音频本身保持原速。`ctx.narration.at(f.t)` 和需要时的 `type.karaoke` 都使用这张绝对词表。按字数计算的 `typed()` / `typedText` 不是词级识别结果。

### 锚点形状与约束

| 位置 | 形状 | 含义 |
|---|---|---|
| 句子 `on` | `{ line?, word, edge?, affinity? }` | 本句 `cue` 等于被锚句已解出的 `cue` 加词边界时刻；`line` 默认上一句 |
| 段 `reveal` | `{ at: { line, word, edge?, affinity? } }` | `internal` 等于指定句已解出的 `cue` 加词边界时刻；必须显式给 `line` |

`line` 是段内从 `0` 开始的句子下标。第一句不能写 `on`，后句只能锚前面已解出的句子；每段 `on + reveal` 总数上限为代码参数 `3`，越界抛错。词名必须等于词表中的完整 `w`，重复词取第一个，找不到则抛错并列出可用词。锚点只改写 `cue` / `internal`，不会直接创建时间线切点。

先解词锚、再解 `stretch` / `slot`。因此词锚遵循段内时间换算，不能额外许诺为所有画面动作提供样本级同步。

`edge` 使用 `'start'` 或 `'end'`，默认 `'end'`。令 `f` 为 `affinity` 对应系数，代码默认 `0.5`，`'left' = 0`、`'right' = 1`，也可直接给 `0..1`：

```text
end 边界   = word.end + max(next.start − word.end, 0) × f
start 边界 = word.start − max(word.start − prev.end, 0) × (1 − f)
```

没有相邻词时停顿为零；非法亲和值会抛错。

被锚句词表为空或为近似切分时，锚点降级：对应句退回显式 `cue`，对应段退回显式 `internal`。日志与 `anchors.json` 的 `degraded[]` 都记录原因。**此时改词不会自动重排锚点。** 同文件的 `anchors[]` 记录成功锚点、采用的亲和与解出时刻；当前这份诊断文件不按 `--table` 隔离。

## 运行时旁白表

`task.narration` 接受 JSON 路径、内联 `{ source?, lines }` 或句子数组；路径由任务加载流程读取。句子可提供 `id`、`text`、绝对 `start`、`dur` 和可选 `words`，缺少句子起点或时长时可由词表补出；缺少 `id` 时自动命名为 `L1`、`L2` 等。

核心按起点排序，计算 `end`、`gapToNext`、说话总时长与占比，并对叠句、负起点、非正句长和超出全片时长发出警告。这些是诊断，不是严格拒绝所有坏数据的输入校验；当前 `gap` / `tail` 也不构成自动留白守门。

`ctx.narration` 与 `f.narration` 是同一查询接口：

| 接口 | 返回语义 |
|---|---|
| `current(t)` / `at(t)` | 当前句；区间为 `[start, end)`；`at` 另带句进度、剩余秒数与按字符分配的文本进度 |
| `recent(t, hold)` | 最近结束且距结束不超过 `hold` 的句子；代码默认 `hold = 1.2` 秒 |
| `line(id)` / `durOf(id)` | 按标识查句子或句长；找不到为 `null` |
| `progress(t)` / `until(t)` | 当前句进度或剩余秒数；没有当前句时为 `null` |
| `typed(t)` | 已加载非空旁白表时按句内时间比例截取文本，当前无句时为空串；未配置旁白或表为空时返回 `null` |
| `in(t, id)` / `in(t, a, b)` | 当前是否在说该句 / 是否落在 `[a, b)` |

### at 返回字段

`at(t)` 找不到当前句时返回 `null`；找到时返回归一后的句子字段，加上本次查询的进度字段：

| 字段 | 含义 |
|---|---|
| `id` / `text` | 句标识与完整文本 |
| `start` / `dur` / `end` | 整片绝对起点、句长与 `start + dur`，单位为秒 |
| `gap` | 输入给定的留白秒数，默认 `0` |
| `gapToNext` | 下一句 `start − end`；末句为 `Infinity`，负值表示叠句 |
| `index` | 按起点排序后的句序号，从 `0` 起 |
| `words` | 可选的 `[{ w, start, end, approx? }]` 绝对词表；没有非空词数组时省略 |
| `wordsApprox` | 有词表时提供；任一词标记 `approx` 则为 `true` |
| `t` | 调用 `at(t)` 时传入的时间 |
| `p` | `clamp((t − start) / dur, 0, 1)`；非正句长的分支使用 `1` |
| `remain` | `max(0, end − t)`，剩余秒数 |
| `charIndex` | `min(text.length, floor(p × text.length))` |
| `typedText` | `text.slice(0, charIndex)` |
| `restText` | `text.slice(charIndex)` |

`charIndex`、`typedText`、`restText` 和 `typed()` 按 JavaScript 字符串长度（UTF-16 码元数）等分句长，不读取词表，也不代表实测朗读位置；还可能切开一个字素簇。需要词级对齐时读取 `words`，显示调用与警告行为见[绘图参考](../reference/drawing-api.md#显影词级高亮与多行)。

`dur: { vo: 'line-id' }` 只取该句时长；可加非负有限秒数 `tail`。它不会采用该句的绝对起点，也不自动加入段级 `TAIL`；不存在的句标识直接抛错。

## 显式响度归一化

`anim mix` 默认完成混音后只测量、报告 LUFS、dBTP 与 LRA，**不会额外运行响度归一化**。基础混音本身仍包含增益、峰值处理与软削波，命令也会重新输出音频；“只报读数”指响度处理阶段，不是保证不重写已有混音文件。

只有显式 `--target` 才请求 loudnorm。当前预设来自混音代码与共享响度常量：

| `--target` | 整合响度 LUFS | 真峰上限 dBTP | LRA 目标 LU |
|---|---:|---:|---:|
| `streaming` | -14 | -1 | 11 |
| `cinema` | -23 | -2 | 15 |
| 数字 | 指定数字 | 使用 streaming 值 | 使用 streaming 值 |
| `off` 或省略 | 不进行响度归一化 | — | — |

这些是仓库预设，不是对所有发布平台的统一保证。预设名错误或目标超出 loudnorm 合法范围会报错；`--lra` 只应与启用归一化的 `--target` 一起使用。

归一化先测量，再尽可能使用两遍 loudnorm 和 `linear=true`。`linear` 只是请求：真峰余量不足或 LRA 超目标时，ffmpeg 可能采用 `dynamic`。真峰、LRA 或门限读数不完整时会说明单遍回退；门限 `≤ −70` 也按未测得处理。量不出整合响度或已在代码容差内时跳过处理；整合响度容差为 `±1 LU`，真峰仍须不超目标。

当测得的 LRA 为 `0` 时，ffmpeg 也会退回 `dynamic`；对于本来没有可测动态的恒定电平材料，在真峰余量与 LRA 条件满足时，这一分支的效果与常数增益相同，不能仅凭 `dynamic` 字样认定原有动态被削。日志会将它与余量不足导致的动态处理分别说明。

处理通过临时文件成功后替换 MP3，并重新测量报告前后读数、实际处理类型与达标情况。旁存 WAV 是 loudnorm 前的基础混音，不是归一化后 MP3 的无损副本；归一化失败或跳过时应读日志，不能仅凭命令返回成功认定已达标。

## 来源

- [旧 NARRATION](../archives/extracted/spec/NARRATION.md)：§1、§3–§5（时间源、分轨、测时与求解），§6–§6.3（词锚与降级），§7–§7.3（响度契约），§8–§8.1（钉住时长与命名表）。
- 核实实现：[`say.mjs`](../../scripts/lib/say.mjs)、[`say` 命令入口](../../scripts/cmd/say.mjs)、[`mix.mjs`](../../scripts/lib/mix.mjs)、[`mix` 命令入口](../../scripts/cmd/mix.mjs)、[`media.mjs`](../../scripts/lib/media.mjs)、[`narration-anchors.mjs`](../../scripts/lib/narration-anchors.mjs)。
- 核实运行时：[`narration.js`](../../src/core/narration.js)、[`tasks.js`](../../src/tasks.js)、[`timeline.js`](../../src/timeline.js)、[`text.js`](../../src/core/text.js)；操作契约对照 [`AGENTS.md`](../../AGENTS.md) §6.5。
