# 配乐（谱面 → 音频 → 精确拍网格）

> 一句话：**配乐不是"找一首成品曲去 FFT"，是写一份谱子再把它渲染出来。**
> 谱子自己知道 BPM、每一拍、每一个鼓点和段落切点 —— 画面踩的拍子是**写出来的**，不是估出来的。

命令只有一条：

```sh
node scripts/anim.mjs music <任务> [--timing] [--stems] [--font x.sf2] [--name music]
```

它读 `tasks/<任务>/music.score.mjs`，产出三样东西（都不改 `task.config.mjs`）：

| 产物 | 是什么 | 进 git |
|---|---|---|
| `audio/<名字>.wav` | SoundFont 真实乐器渲染出来的音乐（48 kHz 立体声） | 否（`.gitignore` 里的 `tasks/*/audio/*.wav`） |
| `audio/<名字>.analysis.json` | 与 `anim analyze` 同形制的分析文件；包络从 PCM 量，**拍子/小节/鼓点/段落从谱面取** | **是** |
| `audio/timing.json`（`--timing`） | 从 `audio/narration.json` 的逐句 `start/dur` 按段落 cues 折出的旁白摆位表；要求配套编号逐句 WAV，详见下文 | **是** |

`--timing` 适用于已有逐句音频与准确时刻的任务：`audio/` 中须有形如 `01-01.wav`、匹配 `数字-数字.wav` 的文件，
数量必须与 `narration.json.lines` 一致。默认按文件名排序对应各句；句内的 `file` 可以覆盖对应文件名，
但当前实现仍先检查编号 WAV 数量，显式 `file` 不会跳过这项检查。谱面 `cues`（或 `brief.segments`）还须覆盖每句的 `start`，
否则会报未落入任何段。它不会替任意旁白表生成或补齐音频（实现见 [`buildTiming`](../../scripts/lib/music/run.mjs)）。

> `anim analyze` **不会**覆盖谱面网格：见到 `grid.provenance='score'` 就跳过（要强算设
> `ANIM_ANALYZE_FORCE=1`）。否则"重跑一次 analyze"会把写准的拍子换回 ±4% 的估计值，卡点悄悄变歪。

```sh
node scripts/anim.mjs music engine-pure-time --timing   # 渲染 + 分析 + 摆位表
node scripts/anim.mjs mix   engine-pure-time --duck-depth -8   # 旁白摆位 + 闪避 → audio/<任务>-mix.mp3
```

## 为什么不是"手搓合成器"

引擎只保证"每一帧是时间的纯函数"，它没有音色库。`scripts/make-ambient.mjs` 那类手搓 pad 能出声，
但那是振荡器，不是乐器：没有采样、没有演奏法、没有混响空间。配乐走的是
[`dsh-any-audio`](https://github.com/cloudoyx/any-audio)（MIT）的谱面编译器 + SoundFont 合成器
（`spessasynth_core`），只借它的"谱面 → 乐器"这一层，工程仍然在 `tasks/<任务>/` 里。

```
package.json 里两个依赖：
  dsh-any-audio@0.5.2   谱面编译（score.js）+ 渲染（synth.js）+ WAV 编码
  spessasynth_core      SF2 / SF3 / DLS 合成（它自己的依赖）
```

## 音源

查找顺序（`scripts/lib/music/font.mjs`）：

1. `--font <文件>` 或环境变量 `ANIM_MUSIC_FONT`；
2. `~/.dsh/anyaudio/fonts/` 里第一个 `.sf2/.sf3/.dls` —— **装 AnyAudio 插件时用的是同一个目录**；
3. `C:\\Windows\\System32\\drivers\\gm.dls`（Windows 自带 GM 波表，零下载兜底，音色旧，别用于交付）。

仓库里**不放音源**（GeneralUser GS 的许可证允许随软件使用，但不允许再分发采样）。
本机已装 GeneralUser GS（32 MB，sha256 `9575028c…88cfe`），够配乐用。

## 谱面格式

`music.score.mjs` 默认导出一个对象（也可以叫 `music.score.json`，纯数据版）：

```js
import { at, BEAT, n, arp, chordAt, hit } from '../../scripts/lib/music/compose.mjs';
import brief from './brief.mjs';

export const cues = brief.segments.map(({ id, at, dur }) => ({ id, at, dur }));  // 进 analysis.sections

export default {
  title: '…',
  bpm: 120,                      // 一拍 0.5s、一小节 2s；**改了它，切点就不在拍上了**
  durationSec: 42,               // 必须等于片子时长（短了片尾静音，长了被裁）
  effects: { reverb: 1 },
  tracks: [
    // 每轨都要写 source 之外的三件：instrument（SF2 音色）、gainDb、音符
    { name: 'glass', instrument: 'kalimba', gainDb: -11, pan: -0.12, reverb: 0.35,
      notes: arp(at(0), ['D4', 'A4', 'F4', 'A4'], BEAT / 2, { count: 10 }) },
    { name: 'perc', instrument: 'kit', drums: true, gainDb: -10,      // 鼓组固定占 MIDI 通道 9
      notes: [hit(at(0), 'kick', 84), hit(at(1), 'snare', 78)] },
  ],
};
```

- 音符：`[起始秒, 时值秒, 音高, 力度]`；音高可写 MIDI 号或音名（`D4` / `F#4` / `Bb2`），和弦写数组；
  第五项是演奏法（`strum-down` / `strum-up`；VST3 音源还有 `sus/pm/ls/hp`，本项目没接 VST3）。
- **本例的时刻用 `at(小节, 拍)` 算**（[`compose.mjs`](../../scripts/lib/music/compose.mjs)）。该工具固定 `BPM = 120`、每小节 4 拍，`at` 的小节和拍均从 0 开始；`BEAT = 0.5s`、`BAR = 2s`，不会随谱面的 `bpm` 自动改变。换 BPM 或拍号时须按实际节拍另算时刻与时值，并另行核对谱面网格；不能直接沿用这些常量。
- 鼓件名见 `dsh-any-audio` 的 `DRUM_MAP`：`kick` `snare` `snare-rim` `hat-closed` `hat-open` `crash` `ride` `taiko`
  `tom-low/mid/high` `cowbell` `shaker` `tambourine` `triangle` `low-drum` `gong`（写错会抛，不会静默）。
- 一份谱**只能有一条鼓轨**（通道 9 是固定的）；太鼓之类的并进同一轨，音高写鼓件名。
- 轨道字段：`gainDb` / `pan`(-1..1) / `reverb` / `chorus` / `humanize:{timingMs,velocity}`；
  整段强弱用 `automation:[{ track, controller:'expression', points:[[秒, 0..127]] }]`。
- 一个 score 最多 16 轨。

## 卡点：为什么这三支能到 0 ms

1. **BPM 选在切点上**：120 BPM 一拍 0.5s，所以 5 / 10 / 12 / 15 / 20 / 27 / 30 / 31 / 33 / 36 / 41 这些
   切点**全都落在拍上**（`engine-pure-time` 7/7、`engine-single-html` 6/6、`engine-anti-ppt` 6/6，实测 0 ms）。
2. **每个切点砸一记重音**：kick / taiko / 低频长音。切镜头和换乐句听起来是同一件事。
3. **`analysis.json` 的网格带出处**：`grid.provenance = 'score'`。`tools/lint-beat-align.mjs` 见到它就
   **直接用谱面网格**，不再"从起音重建"（那一步是为只有成品音频的片子准备的，估计误差实测可到 4%）。
   谱面网格存在时，起音太少也不再算"没有节拍"（`engine-anti-ppt` 只有 7 个强起音，以前会被判退出码 2）。
4. `check` 的卡点门（`§10.11.5`）现在能跑：它要 `audio/timing.json` 才判，而 `--timing` 提供了它。

```sh
node tools/lint-beat-align.mjs engine-anti-ppt
# 卡点检测（谱面网格）—— tasks\engine-anti-ppt\audio\music.wav
#   谱面网格 120.00 BPM（一拍 0.5000s，82 拍）· 起音重建 120.07 BPM（旁证，不用它判）
```

## 三条音轨别弄混

`src/tasks.js:normalizeAudio()`：

| 字段 | 作用 |
|---|---|
| `audio.music` | 驱动 `ctx.music` / `f.beat` / bpm —— 卡点靠它，`analysis.json` 也从它算 |
| `audio.vo` | 旁白 |
| `audio.mix` | 打包进 mp4 的那一条 |

**打包取的是 `mix ?? music ?? vo`。** 只写 `music` 而不给 `mix`，成片里会只剩音乐、旁白整个消失，而且不报错。

## 混音

```sh
node scripts/anim.mjs mix <任务> [--duck-depth -8] [--bed-gain 0.9] [--target streaming]
```

- `--duck-depth`：旁白出现时音乐压多少 dB（默认 −13，给信息密集的口播片调的）。**稀疏的器乐床压 −13
  会让人声一进来音乐就"没了"、说完又弹回来**（泵浦感）；这三支用 −8。
- `--target streaming`：两遍 loudnorm 贴 −14 LUFS / −1 dBTP。线性放不下时会压动态（日志会点名 `dynamic`）——
  这是"换响度"的代价，不是 bug。
- 输出 `audio/<任务>-mix.mp3`（wav 备查），把 `audio.mix` 指过去。

## 已知边界

- 音色是 **GM 近似**（中国乐器是映射，不是真采样）；要更真就装别的 SF2/SF3 或接 VST3（未接）。
- **没有逐音符包络**：起音/衰减由音源预设决定；断奏写短音符留缝，连奏让时值接上。
- 画面上"卡点"只保证**切点在拍上**；乐句呼吸、和声走向仍要人听。
- `audio/*.wav` 不进 git —— **谱面才是源**。换机器：`npm i` + 装音源 + `anim music <任务> --timing` 即可复现。

---

## 成品曲拍号核验与频谱分离纪律

- **先验真实拍号与落点**：成品曲不要默认 4/4（遇到 5/4、7/4 或中段变速时，先通过起音自相关核验真实小节时长与首重拍 `BAR0` 落点）。
- **拍栅格 vs 频谱通量分离**：相机重量、切点与重拍微幅呼吸（FOV 2–3.5°）**只由已验证的拍/小节栅格脉冲驱动**（约 120ms 指数衰减），禁止用原始高频/低频频谱通量（`lowFlux`）或任意正弦波连续顶镜头；原始频谱通量仅驱动灯光、自发光、着色器与粒子。
- **混音与衔接参数参考**：口播下 BGM 常规闪避 `-12 ~ -16 dB`（稀疏器乐床可用 `-8 dB`），流媒体目标 `-14 LUFS`（±1.5 LU）、true peak `<= -1.0 dBFS`、首尾 15ms/120ms 淡入淡出防爆音；章节切换在口播 cue `±150ms` 内优先吸附最近拍点。
