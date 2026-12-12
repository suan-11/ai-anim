# NARRATION.md —— 口播（旁白）这一层，引擎还没有

> ## 📌 状态：**A / B / C 三档都已落地**
>
> A 档（`task.audio = { music, vo, mix }` 分轨 + `task.narration` 句子表 + `dur: { vo }`）、
> B 档（`anim say` / `anim mix`：TTS 入口、时长反推、闪避）、C 档（词级时间戳 → `type.karaoke`）
> 现在都在引擎里。**标题里的"引擎还没有"是这份文档写下时的状态，已经不成立。**
> §2、§3 保留历史缺口与绕行记录；当前能力与用法见 §1、§4 及后续专题。
> 每条现在长什么样、改法与证据见 [`docs/archives/history/STATUS-rounds-1-6.md`](../archives/history/STATUS-rounds-1-6.md)：
> A 档在第三轮（§11），**B / C 两档在第四轮（§12.2，含离线回归与真 TTS 通电的原始输出）**。
> 要做一支带旁白的片子，直接看 §4 的"已补什么"。

> 起因：`tasks/beast` 第一版是 63 秒塞 12 段（平均一段 5 秒），信息密度太高，观众读不完，
> 而且只有一条 120bpm 的循环音轨，听感单调。用户提出「用 TTS 生成语音，反过来决定片段长度」。
> **现状：旁白所需的 A / B / C 三档已经落地。** `anim say` 逐句合成并反推段长，`anim mix` 按时刻摆位并为音乐闪避，
> `task.narration` 提供句级与词级时间轴，供字幕与 `type.karaoke` 对齐使用；最终封装仍选择一条音轨。
> 这份文档说明当前接线、时长与验收规则，并保留当初在 `tasks/beast` 中绕行的来历。

---

## 1. 现状：引擎对声音的抽象

| 能力 | 现状 | 位置 |
|---|---|---|
| 音轨 | `task.audio = { music, vo, mix }`。分析源为 `music ?? mix ?? vo`，封装和浏览器预览优先用 `mix ?? music ?? vo`。预览若无法播放混音，会回退到分析源并记录警告。没有独立配乐时，分析命令会提示节拍取自旁白或混音。 | `src/tasks.js` / `src/app.js` |
| 节拍/包络 | `analyze` 从**分析源**测 bpm/拍/段落/包络，给 `f.beat` `f.a` | `scripts/anim.mjs analyze`、`src/core/audio.js` |
| 词级时间轴 | `anim say` 把驱动给的词级时间戳写进 `audio/narration.json` 的 `lines[].words`（**整片绝对时间**，秒），`type.karaoke` 直接吃它 | `scripts/lib/say.mjs`、`src/core/text.js` |
| 多轨混音 | `anim mix`：旁白摆到绝对时刻 + 闪避，混成**一条**轨（`audio/<任务>-mix.mp3`）；引擎侧仍然只认一条轨 | `scripts/lib/mix.mjs` |
| 闪避（说话时压音乐） | `anim mix` 里做（默认说话时音乐剩 22% ≈ −13 dB，起音快释放慢）；参数在 `DEFAULT_DUCK`，`narration.mjs` 导出 `DUCK` 可覆盖 | `scripts/lib/mix.mjs` |
| 口播时间轴（谁在第几秒说话） | `task.narration` → `ctx.narration`（`at` / `current` / `line` / `durOf` / `progress` / `typed` / `until` / `in`）；`cut(shot, { dur: { vo: 'line-id' } })` 按某句旁白定时长 | `src/core/narration.js`、`src/timeline.js` |
| TTS | `anim say`（CLI 侧，不进浏览器）；驱动约定与优先级见 §4 B 档 | `scripts/lib/say.mjs` |

**下面这段是 `tasks/beast` 那一轮的历史**：当时所有跟「人说话」有关的事都得在引擎外面手工做完，
最后塞回那一条 `audio` 里。**当时就是这么干的**（见第 3 节），代价是：镜头时长被旁白倒推、画面放慢系数要自己算、
音画对齐靠外部脚本、引擎完全不知道哪几秒有人在说话。

## 2. 缺口的三个具体后果（都在这支片子里真实发生过）

1. **镜头时长只能靠人估**。第一版按「12 段 × 5 秒」排，结果是每段 2–4 个信息块挤在 5 秒里。
   正确做法是先把话说出来、量出真实时长，再反推镜头长度 —— 这需要引擎接受「外部给的时长表」。
2. **配乐只能硬铺**。这条片子的旁白占了 77% 的时长，如果音乐不闪避，人声会被糊掉；
   而引擎只认一条轨，闪避必须先用 ffmpeg 混好再塞进去，等于绕过了引擎。
3. **踩拍子会踩错**。`analyze` 从**混音**里测出的是 **136bpm**（人声干扰），而实际配乐是 96bpm。
   `f.beat` / `f.beatPhase` 因此是错的 —— 本片里底部那条母题带的呼吸只能写死 0.625 秒（=96bpm）。
   引擎需要「节拍从哪条轨来」和「最终音轨是哪条」分开。

## 3. 这次的绕行方案（可复制的做法）

全部放在 `tasks/beast/tools/`，**没有改 `src/`**：

```
narration.mjs   旁白脚本：每个镜头一组 { cue（镜头内部时刻）, text }；音色、语速、尾部留白也在这里
say.mjs         edge-tts 逐句合成 → ffprobe 量真实时长 → 解出每段的 stretch 与 slot → 写 timing.json/.mjs
bed.mjs         音乐床：96bpm 纯合成，按小节分段编排（避免两分钟一条循环听腻）
mix.mjs         把每句旁白摆到绝对时刻 + 用旁白自己的包络做闪避 → audio/beast-vo.mp3（引擎只认这一条）
```

关键规则（`say.mjs` 里实现的；**这套逻辑现在已经收进引擎**，见 §4 B 档。
`tasks/beast/tools/` 那份仍在原位 —— 它也是 `anim say` 认的历史位置）：

```
need     = max_i(cue_i + dur_i) + TAIL                 # 这一段的旁白最早能结束在哪
stretch  = clamp(need / internal, 1, MAX_STRETCH)       # 画面放慢到「念到哪、画面走到哪」
slot     = ceil(max(internal*stretch, max_i(cue_i*stretch + dur_i)) + TAIL 到整拍)
```

场景侧只有一行改动：`const t = f.lt / (ctx.params?.stretch ?? 1)` —— 于是**整段画面的节奏
都是旁白算出来的**，改旁白就改节奏。段长/起点/旁白时刻全部来自 `audio/timing.mjs`，
`task.config.mjs` 只负责把它们摆到时间线上。

叠句检查是必须的：相邻两句不许叠，判据 `本句时长 ≤ (下一句 cue − 本句 cue) × MAX_STRETCH − 0.3`。
第一版 10 处叠句就是这么查出来的（把话缩短、或把 cue 往后挪）。

产物：`tasks/beast/FACTS.md`（文案出处）+ `tasks/beast/SCRIPT.md`（屏幕上每一句 + 旁白），
成片 `out/beast/beast.mp4`（127.5s / 12 段 / 每段 8.75–13.1s）。

## 4. 引擎补了什么（按投入产出排序）

> 三档**都已落地**。每条下面写的是"现在是什么命令 / 文件 / 约定"。

### A 档 · 数据模型（不改渲染）—— ✅ 已落地
- `task.audio` 可以写成 `{ music, vo, mix }`：`music` 只用来 `analyze`（节拍），
  `vo` 是口播，`mix` 是交给 ffmpeg 的最终轨。**这一条一次解决了第 2、3 个后果。**
- `task.narration: './narration.json'`（句子级：文本、绝对起点、时长）→ 场景里能拿到
  `ctx.narration.at(t)` / `ctx.narration.current(t)`（另有 `line(id)` / `durOf(id)` /
  `progress` / `typed` / `until` / `in`），字幕与「说到哪亮哪」就不用自己在外面算。
  实现在 `src/core/narration.js`。
- `dur: { vo: 'line-id' }`：`cut()` 直接按某句旁白的时长定时长，省掉外部倒推（`src/timeline.js`）。

### B 档 · TTS 入口与闪避 —— ✅ 已落地
- 新命令
  `node scripts/anim.mjs say <任务> [--voice X] [--rate X] [--script 文件] [--bpm N] [--tail 1.2] [--max-stretch 1.9] [--force] [--dry-run] [--tts "<命令>"] [--no-vo]`
  与 `node scripts/anim.mjs mix <任务> [--music 文件] [--out 文件] [--vo-only] [--bitrate 192k]`。
  实现分别在 `scripts/lib/say.mjs`、`scripts/lib/mix.mjs`（CLI 侧、不进浏览器）。
  > ⚠ **段间交叠（转场）在命令行上没有开关**：`--overlap` 读的是脚本里的 `OVERLAP`，
  > CLI 并不转发它（写了也不生效）。要改就在 `narration.mjs` 里
  > `export const OVERLAP = 0.6;`（默认 `'beat'` = 一拍），**改完重跑 `say`** ——
  > `say` 结尾打印的那段 `cut(..., { overlap })` 就是按它算出来的。
  > `--vo-only` 是 `mix` 的：只重出旁白轨、不碰音乐（改完旁白想单独听一遍时用它）。
- 旁白脚本的约定位置：`tasks/<任务>/narration.mjs`（**推荐**），找不到时回退到历史位置
  `tasks/<任务>/tools/narration.mjs`（`tasks/beast` 就在这里，所以它不用搬家）。
  导出 `VOICE` / `RATE` / `TAIL` / `MAX_STRETCH` / `BPM`（或 `BEAT`）/ `OVERLAP`（默认 `'beat'`）/
  `DUCK`（可选）/ `TTS`（可选）/ `SCENES`。
  `SCENES` 每项 `{ id, internal, lines: [{ cue, text }] }`，`cue` 与 `internal` 都是**镜头内部时间**。
- 算法（与 `tasks/beast/tools/say.mjs` 那版一致，那版被验证过）：
  `need = max(cue_i + dur_i) + TAIL`；`stretch = clamp(need / internal, 1, MAX_STRETCH)`；
  `slot = 把 max(internal*stretch, max(cue_i*stretch + dur_i)) + TAIL 向上取整到整拍`；
  段起点按 `slot − OVERLAP` 累加。场景里只写一行 `const t = f.lt / (ctx.params?.stretch ?? 1)`。
- **节拍源不再写死**（beast 那版写死了 96）：一拍从哪来，优先级是
  `--bpm` > `narration.mjs` 的 `BPM`/`BEAT` > `task.audio` 里那条 **music 轨**的分析文件
  (`audio/<音轨名去掉扩展名>.analysis.json`，即 `analyze` 的产物）> 兜底 0.6s **并明确警告**。
  ⚠ 找不到时**不会**随便扫一个 `*.analysis.json` 就用：beast 的 `audio/` 里那份
  `beast-vo.analysis.json`（从**人声**测出的 136bpm）正是 P1-4 要躲开的污染数据。
  只有在"没有声明 music 轨"时才允许扫描兜底，而且会点名警告（第四轮试算时真抓到过这一次）。
- **每句的时长是"说到哪算到哪"，不是文件时长**：`edge-tts` 每条音频尾巴上挂着约 **0.9s 静音**
  （实测 1.872s 的文件里 0.934–1.872 全静音），直接用 ffprobe 的文件时长会把静音算进句子长度
  （beast 那张表就这样：`affix-1` 记 4.68s，实际说到 3.88s；27 句共 21.6s）。
  `scripts/lib/media.mjs` 的 `probeSpeechEnd()` 用 `silencedetect` 取末尾那段静音的起点 +0.12s 当收尾，
  并把裁掉的量打印出来。
- 产物（`anim say` 写）：`audio/vo/<段>-<n>.mp3`（逐句，带 sha1 缓存：文本+音色+语速+驱动不变就跳过）、
  `audio/timing.json` + `audio/timing.mjs`（每段 `start/slot/stretch/internal` 与每句 `offset`，
  字段与 beast 那版兼容）、`audio/narration.json`（**整片时间**的句子表，含可选的 `words`）、
  `audio/<任务>-vo.mp3`（只有旁白的一条轨）。
  `anim say` 还会打印一张时长表、叠句警告、`MAX_STRETCH` 顶到上限的警告、说话占比，
  以及可以直接粘进 `task.config.mjs` 的 `cut(...)` 片段。
- **一句失败不让整批白跑**（`docs/status/BACKLOG.md` 1-6）。逐句合成的偶发失败（edge-tts 的服务端抖动、
  或"退出码 0 却写出 0 字节"）现在是**失败也继续**：
  ① 第 1 遍逐句合成，失败的句子先记进待补跑清单，**其余照常合成完**；
  ② 整批跑完之后**只补跑清单里那几句**（默认隔 2s、最多 2 轮；缓存会把已成功的一句不落地跳过）；
  ③ 收尾仍有失败 ⇒ **逐句点名**（段名 + 第几句 + 原句 + 原因）、**不写** `timing.{json,mjs}` 与
  `narration.json`、命令以 **1** 退出。已经合成好的句子留在缓存里，把问题处理掉直接重跑同一条命令
  即可（成功的那几句不会再合成一遍）。
  ⚠ **失败的句子绝不许按 `dur = 0` 混进时长表** —— 那会让 `solveTiming()` 把 slot 静默算错、
  画面与旁白错位。守门在 `say.mjs` 的 `buildLineResult()`：`dur <= 0` / 非有限值一律当失败返回。
  一条句子在批量那一遍总共最多试 `MAX_TRIES_PER_LINE`（5）次；这个数字与报告里印的是**同一个出处**。
- `anim mix` 按 `timing.json` 把每句摆到绝对时刻，用旁白**自己的包络**做闪避
  （默认说话时音乐剩 22% ≈ −13 dB，起音快释放慢），输出 `audio/<任务>-mix.mp3`
  （外加一份 wav 备查）；默认只报响度，显式 `--target` 才开启响度归一化（完整规则见 §7）。同时打印说话占比、闪避深度、以及该写进 `task.config.mjs` 的那行
  `audio: { music, vo, mix }`。闪避参数集中在 `DEFAULT_DUCK`（在 `narration.mjs` 里导出 `DUCK` 可以覆盖）。
- TTS 驱动的约定（`scripts/lib/say.mjs` 的 `resolveTts()`）：
  `<驱动> --voice V --rate R --text 文本 --write-media 输出.mp3 [--write-words 输出.words.json]`。
  优先级 `--tts` > `narration.mjs` 的 `TTS` > 环境变量 `ANIM_TTS` > 仓库自带的 `tools/tts-edge.py`
  > PATH 上的 `edge-tts`。
- **一个实测事实**：`edge-tts` 7.x 命令行的 `--write-subtitles` 给的是**整句**（默认 `SentenceBoundary`），
  **拿不到词级时间戳**；所以仓库自带 `tools/tts-edge.py`（薄薄包一层 `edge_tts` 库，
  用 `boundary="WordBoundary"`），它才会写 `--write-words` 那个 JSON（`[{w,start,end}]`，秒）。
  驱动不支持时 `anim say` 会**自动退化**成"按字数加权近似切分"，并且**在输出里逐步标出来**
  （`timing.json` 里那些词的 `approx: true`）—— 不许静默。
- 离线回归：`node tools/test-say.mjs`（用 `tools/stub-tts.mjs` 这个假驱动，时长可算 →
  不需要联网、不需要 GPU；夹具任务建在**系统临时目录** `%TEMP%/anim-saytest`，
  所以它跟正在跑的渲染互不干扰）。**批量容错也在这一份里验**：靠 `stub-tts.mjs` 的
  `--fail "<子串>" [--fail-cmd always|zeroremaining] [--fail-n N]` 注入失败
  （`zeroremaining` = 退出码 0 却写 0 字节；`--fail-n N` = 前 N 次调用失败、之后成功）。
  真 TTS 通电：`node tools/probe-tts-edge.mjs`（要联网）。
- ⚠ **"换音色不用重渲画面"要说准**：与音色解耦的是**代码结构**（`slot`/`stretch` 落在 `timing.mjs` 里，
  场景代码一个字都不用改）；但如果新音色把某句念长了/短了，`slot` 就会变 → 段长变 → **片子要重出**。
  这不是 bug，是"镜头长度由旁白决定"的直接后果。

### C 档 · 音画同源：词级时间戳 → karaoke —— ✅ 已落地
- `anim say` 会把驱动给的词级时间戳写进 `narration.json` 的 `lines[].words`
  （**整片绝对时间**，秒），即"句子表"和"歌词表"合成**一张表**：
  `docs/guides/COOKBOOK.md` §4.2 里那个 `lyrics.json` 例子，等价于 `task.narration` 指向的表里的
  `lines[].words`；`task.narration` 也接受只给 `lines[].words` 而不给 `start`/`dur` 的表
  （缺的起点/时长由词级时间戳推）。
- 场景里这样用（时间用整片时间 `f.t`，与 `words` 的时钟一致）：

  ```js
  const l = ctx.narration.at(f.t);          // 或 ctx.narration.line('<段>-1')
  if (l?.words) type.karaoke(l.text, l.words, x, y, f.t, { size: 84, base: css(P.ash), sung: css(P.signal) });
  ```

- `src/core/text.js` 的 `type.karaoke` 修了一个**从来没被用出来过的 bug**：它把 `words[].start/end`
  同时当成"字符下标"和"秒"用了，于是按文档的用法（秒）画出来时**每个词都叠在行首**、
  sweep 的裁剪宽度是 0。现在字符区间由 `w` 顺序累加推出、`start/end` 只当秒用；
  `words` 拼起来不等于 `text` 时会 `console.warn` **一次**（不抛异常）。
  回归在 `tools/test-karaoke.mjs`（纯 JS，不需要 GPU）。
- P1-4 的另一半（节拍被人声带偏）也修掉了：`task.audio` 分轨之后节拍从 `music` 轨测
  （证据见 `history/STATUS-rounds-1-6.md` §11.10），`anim say` 取一拍也不再写死 BPM（优先级见上面 B 档）。

## 5. 验收标准（这次用的，现在各由什么自动检查）

1. **不许有叠句警告** —— ✅ 自动：`anim say` 每次都会把 `solveTiming` 算出的叠句警告打出来
   （`⚠ [段名] 叠句：…`）；`node tools/test-say.mjs` 里也有一条判据专门验它**必须报**
   （夹具里故意写了一句会叠的）。
2. **每个镜头的最后一句旁白说完之后，在该段内预留至少 `TAIL` 秒画面**（验收取 ≥1.0s）—— ✅ 自动检查的是**时长留白**：
   `scripts/lib/say.mjs` 的 `solveTiming()` 用末句结束与画面内部时长的较大值加 `TAIL` 计算 `slot`，并打印起点/时长/放慢系数；
   `tools/test-say.mjs` 逐段核对末句结束到 `start + slot` 的余量 ≥ `TAIL`。**它不约束场景运动，也不保证画面静止**；
   要做静止 hold，须在场景中显式停止内容运动，并另行验收画面；有交叠时还要核对转场是否占用这段留白。
3. **说话占比打印出来** —— ✅ 自动：`anim say` 与 `anim mix` 都打印
   （形如 `说话 98.4s / 127.5s = 77%`）；`anim say` 在超过 80% 时会多打一句警告。
   高于 ~80% 就该考虑加留白或砍内容。
4. **换音色之后要重跑到什么程度** —— ⚠ 这条原来的判据（"画面文件的哈希不变，证明时长表与音色解耦"）
   **是错的**，现在说准：与音色解耦的是**代码结构**（`slot`/`stretch` 落在 `timing.mjs` 里，
   场景代码一个字都不用改）；但新音色把某句念长了/短了 → `slot` 就变 → 段长变 → **片子要重出**。
   这不是 bug，是"镜头长度由旁白决定"的直接后果。**没有**自动检查。
5. **成片验收** —— 帧数 = `时长 × fps`：✅ 自动，CLI 出片收尾会自己用 ffprobe 复核
   （分块模式逐块复核；不符就报错并删掉废文件）。同参数重渲一遍**逐比特相同**：
   **没有**自动检查（实测结论记在 `history/STATUS-rounds-1-6.md` §11.6）。

## 6. 词锚定：说到哪个词，就切到哪（BACKLOG 1-17）—— ✅ 已落地

> 秒数是**猜的**：`cue: 0.6` 在改词、换音色、调语速之后全部悄悄失效，而且不报错。
> 词锚把"什么时刻发生"改成"哪个词的哪个边界" —— 改词重跑 `say`，锚点跟着词走。

写法（`narration.mjs` 新增两个键，其余照旧）：

```js
export const SCENES = [
  {
    id: 'hook', internal: 4.2,
    lines: [
      { cue: 0.6, text: '先看一句话。' },
      {
        cue: 2.6,                                  // 降级时的回退值（见下）
        text: '这串「嗷呜啊」，叫「兽语」。',
        on: { word: '兽语', edge: 'end' },         // 上一句说到「兽语」的末尾时，切到我这句
      },
    ],
  },
  {
    id: 'reveal-shot', internal: 5.0,
    reveal: { at: { line: 1, word: '揭晓', edge: 'end' } },  // 画面最后一次揭晓：锚在第 2 句的「揭晓」上
    lines: [/* … */],
  },
];
```

* **句上 `on`**：`{ line?, word, edge?, affinity? }` —— 本句的 cue 锚在**另一句**（`line` 默认
  上一句；`line` 是**段内 0 起**的句子下标，与 `timing.json` 的 `index` 同口径）某词的边界。
  on 链只许"后面的句子锚前面已解出的"—— 往回锚没有解，直接抛。
* **段上 `reveal`**：`{ at: { line, word, edge? } }` —— 画面最后一次揭晓的 `internal` 锚在
  本段某句某词边界（`line` 必须显式写，没有"默认上一句"）。
* **求解顺序**：锚点 → 段内时刻 → 才轮到 `solveTiming` 的 `stretch` / `slot`
  （段内偏移乘 `stretch` 那件事 `solveTiming` 自己做了）。解出的锚点会逐条打印
  （`· 锚点 [段-句] on：第 N 句的「词」end 边（affinity 0.5，词内 1.521s） → 段内 2.021s`），
  并写进 `audio/anchors.json`（没写锚点就不写这个文件）。
* **锚名必须与词级时间戳一字不差**：词表是逐字符的就写单个字（`'兽'`），多字词表可以把
  整段连起来写（`'兽语'`）。同一个词出现多次时锚的是**第一个**。写错 → **抛错并列出该句
  所有可用词**，让你一眼改对。

### 6.1 左右亲和（`affinity`）：词间停顿归谁

词与词之间有停顿时，"词的 end" 到底停在哪？不写清楚就会被静默归错 —— 所以必须显式：

| 写法 | 时刻落在 | 语义 |
|---|---|---|
| `'left'`（=0） | 停顿的**左**沿 | end 边：停在词的原生终点，一点不借；start 边：把整个前停顿借进来 |
| `'right'`（=1） | 停顿的**右**沿 | end 边：吃进整个词间停顿；start 边：停在词的原生起点 |
| 0.5（默认）/ 数字 0..1 | 对半 / 按比例 | 词间停顿对半分（或按比例分给后词） |

数值口径：`wordTime('end') = end + max(后词.start − end, 0) × f`；`wordTime('start') = start − max(start − 前词.end, 0) × (1 − f)`
（`f` 从 `affinity` 解出）。句首/句尾没有相邻词，停顿按 0 处理。实际采用的取向**写进
`anchors.json` 的 `anchors[].affinity`**，不许静默。写错的值（不认识的字符串、超出 0..1）
直接抛 —— 拼错就静默取默认，等于让错锚"看起来工作正常"。

### 6.2 降级：拿不到真词级时间戳就回秒，而且要说明白

被锚的句子 `words` 为空（驱动没写词表）或 `approx: true`（按字数近似切分）→ **不解锚**：
该句退回显式 `cue`、该段退回显式 `internal`，并进 `anchors.json` 的 `degraded[]` 与 `say`
的日志（`⚠ [段-句] on 锚点降级：… —— 这句退回显式 cue 2.6s`）。近似切分的时间不是
"那个词真的说到哪"，锚上去会静默错位 —— 宁可退回秒。降级警告里永远带着那句提醒：
**改词不会自动重排**。

⚠ **诚实边界**：`anim say` 的第一次合成必须真的拿到词级时间戳（`tools/tts-edge.py`
  走 `WordBoundary`，`edge-tts` 裸命令只会写整句字幕）。第一次 TTS 不出词级时间戳时，
  **锚点等于没写** —— 全部降级、`say` 打警告、时间表落在你手写的秒数上。这不是 bug，
  是"锚点跟词走"的前提本来就成立不了。

### 6.3 每段 ≤3 个锚

每段锚点（`on` + `reveal`）总数上限 **3**，超了直接抛：

```
[hook] 这段一共写了 4 个锚点（on 3 个 + reveal 1 个，上限 3 个）—— 锚点太多就变成
另一种猜秒数：锚只说"在哪个词上做什么"，说不了"接下来几秒是谁的"，删掉几个，
把明确的节奏留给 cue。
```

锚点只表达"在哪个词上做什么"，永远表达不了"持续 3 秒"—— 那种节奏留给 `cue` 和
`stretch`（否则 `stretch` 失去唯一解）。要表达一段延续感，用 `dur: { vo }` / `TAIL`，不是堆锚点。

离线回归：`node tools/test-say.mjs` §9（正常锚定 / 词名写错 / approx 降级 / >3 抛 /
亲和三取向 / 跨句锚，共 34 项判据）。

## 7. 响度归一化：`anim mix --target`（**默认关**）—— ✅ 已落地

**响度目标、显式开启方式、动态处理与验收口径以本节为主**；配乐生成与混音入口见 [`MUSIC.md`](../guides/MUSIC.md)。

`anim mix` 的**默认行为是只报响度、不做响度归一化**（`scripts/lib/mix.mjs` 的 `runMix()` 默认分支）。
这一节记的是「显式开口子」之后的用法：**不传 `--target` 时一个字节都不变**，
传了才走两遍式 loudnorm 并打印 `before → after`。

### 7.1 为什么必须「显式」，而不是默认归一化

让默认路径也归一化，等于**把所有已交付片子的音轨重新编码一遍** —— `tasks/<任务>/audio/<任务>-mix.mp3`
被 `task.config.mjs` 直接引用，是要跟着成片一起交付的东西：多一代有损、读数变、老片子全部重出。
所以取舍是：**默认保持原样，把「贴靶子」变成一条要人开口的命令**。

这条约束有回归钉着：`tools/test-mix-loudnorm.mjs` ④ 用同一份夹具混两次，断言 mp3 **逐字节相同**，
并且返回值里 `target === null`、`after === null`、`normalized === false`。

### 7.2 命令

```sh
# 只报数字（默认；与改动前完全一样）
node scripts/anim.mjs mix <任务>

# 贴平台靶子（−14 LUFS / −1 dBTP / LRA 11）
node scripts/anim.mjs mix <任务> --target streaming

# 投展 / 送广播那一组（−23 LUFS / −2 dBTP / LRA 15）
node scripts/anim.mjs mix <任务> --target cinema

# 只把整合响度贴到 −16，真峰仍取 −1（数字写法的常用形态）
node scripts/anim.mjs mix <任务> --target -16

# 顺带改 LRA（只在开了 target 时才有意义；单独给 --lra 会直接抛错）
node scripts/anim.mjs mix <任务> --target cinema --lra 8

# ⚠ 先写到 out/_staging/ 试一遍，别一上来就覆写已交付的音轨
node scripts/anim.mjs mix <任务> --target streaming --out out/_staging/x-mix.mp3
```

输出长这样（数字是《把信号拆开》真跑出来的）：

```
  归一化前 -21.2 LUFS / -2.99 dBTP / LRA 6.4  （靶子 -14 LUFS / -1 dBTP / LRA 11）
  · 归一化计划：两遍 loudnorm，但线性放不下：线性要提 7.23 dB ⇒ 真峰 -2.99 → 4.24 dBTP，
    超过上限 -1 —— 这一遍会压动态换响度（音乐会被推来推去）
  · 归一化：-21.2 LUFS / -2.99 dBTP → -14.4 LUFS / -1.20 dBTP（两遍 loudnorm，dynamic）
    靶子 -14 LUFS / -1 dBTP / LRA 11 → ✓ 达标：达标（-14 LUFS / -1 dBTP）
```

`--target` 接受四种写法：`streaming` / `cinema` / `off`（显式关）/ 一个数字（= 整合响度贴到它，
真峰与 LRA 仍取 streaming 那一组）。写错**直接抛**，不会静默回落到默认靶子；靶子超出 loudnorm
的合法范围（如 `i = -3`）也在进 ffmpeg 之前就拦住。

### 7.3 为什么是**两遍式**、为什么坚持 `linear=true`

loudnorm 的第一遍是**测量**（`-f null -`，只读不写），第二遍才用第一遍的 `measured_*` 算增益。
不带 `measured_*` 就只能边看边压 —— 那是**压动态换响度**，口播 + 音乐床的片子会听到
「音乐被推来推去」。`linear=true` 时它只乘一个**常数增益**，动态一点不动。

但 `linear=true` 只是**请求**。下面这些边界都在 `planLoudnorm()` 里显式分支、日志里点名
（**没有静默路径**），而且每一条都是量出来的：

| 情况 | 实际走哪条 | 日志怎么说 |
|---|---|---|
| 增益放得进真峰余量、`measured_LRA ≤ LRA`、且 `measured_LRA > 0` | 两遍 + **linear** | `· 归一化：… （两遍 loudnorm，linear）` |
| 增益放不进真峰余量（例：−21.2 → −14 要提 7.2 dB，真峰只有 −3 dBTP） | ffmpeg 自己退回 **dynamic** | 计划里先预告「会压动态换响度」，实际走了 dynamic 再报一次 |
| `measured_LRA = 0`（恒定电平：纯测试音、压得很平的床） | 也退回 **dynamic** | 明说「这段没有可测的动态，效果与常数增益相同」，**不是**「动态被削了」 |
| 读数不完整（真峰 / LRA / 门限拿不到，或门限是 −70 那个「没量到」哨兵值） | 退回**单遍** | 明说「这一遍是压动态换响度」 |
| 已经达标（±1 LU 且真峰不超）/ 量不出响度（静音） | **不动音轨** | `· 归一化：跳过 —— …`（带读数与容差） |

> `measured_LRA = 0 → dynamic` 这一条是**量出来的**，不是猜的：同一段 −20 dBFS 正弦、只改
> `measured_LRA`，0 → dynamic，而 0.001 / 0.01 / 0.1 / 0.5 → 全是 linear。判据钉在
> `tools/test-mix-loudnorm.mjs` ③。

归一化之后**一定会重新量一遍**（不信 loudnorm 的自报），再用实测读数给「是否达标」的结论 ——
计划说 linear ≠ 真的没压动态，这件事只能靠重测 + 第二遍打印的 `normalization_type` 一起核。

### 7.4 与 `scripts/master-spectrum-audio.mjs` 的关系

那个脚本是这条命令的**前身**：它把两遍式 loudnorm 手抄了一遍（还多走一趟「写临时文件再 copy 回来」），
只服务于一支片子。现在 `anim mix --target streaming` 做的是同一件事，而且：

* 靶子来自 `media.mjs` 的 `LOUDNESS_TARGET`（**不抄数字**），换靶子只改一处；
* 两遍之间的 `measured_*` 直接来自同一次运行的测量，不会出现「量的是 A、压的是 B」；
* 失败时用临时文件 + 改名落地，原音轨在成功之前一直是完整的那一份。

所以 **`scripts/master-spectrum-audio.mjs` 可以删掉**，等价的一行是：

```sh
node scripts/anim.mjs mix spectrum --target streaming
```

（原来那个脚本会先把结果写 `…mastered.mp3` 再 copy 回去；`--target` 直接原地覆写，收尾还会
重新量一遍、把 `before → after` 与判据一起打出来。⚠ 仓库里另外 5 个 `scripts/make-*-audio.mjs`
是**配乐床合成器**，不是母带处理 —— 那些不在此列，别混为一谈。）

### 7.5 回归与读数

```sh
node tools/test-mix-loudnorm.mjs      # 53 项；没有 ffmpeg 时 exit 2（「跳过」，不算通过）
```

覆盖三件事：① 靶子解析与 `planLoudnorm` 的每条出口；② 合成一段**已知响度**的 997Hz 测试音 →
归一化 → 再量，落在 ±1 LU 内；③ **默认路径逐字节不变**（同一份输入混两次，mp3 相同）。
夹具与产物一律写 `os.tmpdir()`，不往仓库里写任何文件。它也挂在 `tools/regress-all.mjs` 的
`unit:mix-loudnorm` 上（`allowSkip: true`）。


---

## 8. 改一句词不重排全片：`anim say --pin-timing`（BACKLOG 1-23）—— ✅ 已落地

**问题**：`say` 每次都重解 `slot`/`stretch`。改一句词 → 那句时长变 → 它那段 `slot` 变 → 后面每段的起点全挪 →
`task.config.mjs` 里的 `timing.scenes[i].slot` 全变 → **整片重渲**（哪怕只改了一个字）。

**做法**：把上一版 `audio/timing.json` 当"钉子"。同 `id` 且新旁白**仍放得下**该段原来的 `slot`，
就沿用它的 `stretch` 与 `slot` —— 时间线一个数都不动，于是：

- TTS 只重合成**改过的那句**（逐句 sha1 缓存本来就在）；
- 成片靠 `--segments` 的块级判断（1-45）只重渲**真正变了的那一块**；
- 放不下（话变长）才重解那一段，并在日志与 `warnings` 里说清**哪一段、长了多少**，其余段照旧钉住。

```sh
node scripts/anim.mjs say <任务> --pin-timing      # 改词之后跑这一条
```

判据（`tools/test-pin-timing.mjs` 15 项纯函数 + `tools/test-pin-timing-e2e.mjs` 9 项端到端）：

| 情形 | 期望 |
|---|---|
| 同 id、改短或等长 | `slot` / `stretch` **逐位相等**，`total` 不变，日志「钉住 N 段」 |
| 同 id、改长到放不下 | 只重解这一段（`slot` 变大），警告「放不进原来的 slot（长了 X s）」，其余段仍钉住 |
| 段被删 / 改名（id 没了） | 当新段解；`pinned` 里的陌生 id 不影响 |
| 没有上一版 timing | 明说「没有可钉的东西」，按正常流程解 |

> **它不是什么**：不会让"换了音色/语速"的时间线保持不变（那本来就会变），也不会跳过 TTS ——
> 改过的那句**必须**重新合成。它省的只是"其余段的时长被顺带改动"。

离线复现用的假驱动：`tools/fake-tts.mjs`（按文本长度生成等长低音量正弦，协议与 `tools/tts-edge.py` 一致）。
⚠ 它**不能**用纯静音：`say` 按"说到哪算到哪"剔尾部静音，全静音会被量成 0.12s 下限，
"文本变长 ⇒ 时长变长"这条前提就不成立了（第一版正是这么栽的，端到端测试当场抓住）。

### 8.1 表写到另一份：`--table`（1-23③）

```sh
node scripts/anim.mjs say <任务> --table en          # → audio/en.timing.json / en.narration.json / en.timing.mjs
node scripts/anim.mjs say <任务> --table en --pin-timing --pin-table en   # 钉住 en 那一份再改词
```

默认那三份**一个字节都不动**（实测：跑完对比 `audio/timing.json` 的 SHA256 未变）。
于是"另一份表"只是 `task.config.mjs` 里那行字符串：

```js
narration: './audio/en.narration.json',   // 用哪份就指哪份
```

用途三个：**多语言**（同一支片子、不同旁白）、**剪短版**（少几句）、**回放旧表**（零 TTS 成本）。
表名走字符白名单（只留字母数字下划线短横线点），防止 `--table ../..` 这种写法写穿任务目录。
