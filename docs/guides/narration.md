# 制作与修改旁白

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

从逐句文案生成时长表、接入任务时间线并完成混音，改词后尽量保留已有段落安排。

适用范围：已有任务目录中的 `narration.mjs`、`anim say` / `anim mix` 构建流程，以及消费生成表的 legacy 场景。默认值、求解公式与降级约束以[旁白规格](../specs/narration.md)为准；本页示例中的任务名 `demo`、场景和音频文件名需替换为实际任务内容。

## 1. 写逐句脚本

在任务目录创建 `narration.mjs`，推荐与 `task.config.mjs` 并排放置。下面是两个段落的起始写法；时间与语速是示例选择，合成后根据警告调整：

```js
// tasks/demo/narration.mjs
export const VOICE = 'zh-CN-YunxiNeural';
export const RATE = '-6%';
export const TAIL = 1.2;
export const MAX_STRETCH = 1.8;
export const BPM = 100;
export const OVERLAP = 'beat';

export const SCENES = [
  {
    id: 'hook',
    internal: 4.0,
    lines: [
      { cue: 0.4, text: '先看信号。' },
      { cue: 2.8, text: '变化发生在哪里？' },
    ],
  },
  {
    id: 'explain',
    internal: 5.0,
    lines: [
      { cue: 0.5, text: '把它拆开。' },
      { cue: 3.0, text: '每一层都有自己的节奏。' },
    ],
  },
];
```

`internal` 对应画面最后一次揭晓的内部时刻，`cue` 是开始说这句的内部时刻。场景动作应围绕这些内部时间编排，段长留给合成后的时长表决定。

脚本查找依次使用 `--script` 指定路径、任务根目录 `narration.mjs`、历史位置 `tools/narration.mjs`。`--script` 相对任务目录解析。CLI 从任务配置文本读取音频字段，所以把 `audio` 的路径写成对象内的字符串字面量，避免用运行时表达式隐藏音乐来源。

## 2. 确定拍长并合成

先在任务配置中声明已有的音乐轨；只做旁白时可以暂不声明音乐。音乐分析的做法见[音频规格](../specs/audio.md#分析产物与加载)。纯旁白或需要固定拍长时，显式指定 `--bpm`，避免依赖扫描兜底。

```sh
node scripts/anim.mjs say demo --bpm 100 --dry-run
node scripts/anim.mjs say demo --bpm 100
```

`--dry-run` 仍会调用 TTS 或复用缓存、写逐句音频并测量时长；它省去的是时长表、旁白表、词锚诊断文件与整条旁白轨的写出。不要把它当成无写入预览。

读完打印的时长表再继续：叠句就缩短文案或后移 `cue`；超过放慢上限就调整文案与内部安排；拍长来源错误就修正音乐分析或明确给 `--bpm`。`say` 正常写出后的说话占比按发声句长之和除以总时长计算，超过代码提示阈值 `80%` 时会提醒加留白或砍内容；这是内容密度提示，不是所有片子的统一验收标准。`mix` 也打印占比，但其分子按摆入的完整逐句音频长度累计，可能包含文件尾部静音，不能将两者视为同一测量。没有这些警告也不代表尾部画面已静止，留白语义见[TAIL 契约](../specs/narration.md#slotstretch-与-tail-的计算)。

常用覆盖方式：

```sh
node scripts/anim.mjs say demo --voice zh-CN-YunxiNeural --rate -6%
node scripts/anim.mjs say demo --tail 1.2 --max-stretch 1.8
node scripts/anim.mjs say demo --script ./narration.mjs --no-vo
node scripts/anim.mjs say demo --force
```

`--no-vo` 保留逐句合成和写表，跳过整条旁白轨；`--force` 强制重新合成，否则文本、音色、语速、驱动不变的句子复用缓存。合成仍失败时先处理日志中点名的句子，再重跑同一命令；旧表可能仍在磁盘上，不要把它当作本次成功结果。

### TTS 驱动

默认先寻找可使用仓库 [`tts-edge.py`](../../tools/tts-edge.py) 的 Python / `edge_tts` 环境，再尝试 PATH 上的 `edge-tts`。自定义驱动的选择优先级为 `--tts`、脚本导出 `TTS`、环境变量 `ANIM_TTS`，然后才是上述自动选择。

```sh
node scripts/anim.mjs say demo --tts "python tools/tts-edge.py" --bpm 100
```

驱动需接受 `--voice`、`--rate`、`--text`、`--write-media`；可选的 `--write-words` 输出 JSON 词表 `[{ w, start, end }]`，时间相对单句音频。仅支持音频的驱动可以继续使用，但词表会降为明确标记的近似切分，词锚随之降级。

PATH 上的 `edge-tts` 7.x 裸 CLI 的 `--write-subtitles` 默认输出 `SentenceBoundary`，属于整句字幕，不能当作真词级时间戳；它也不支持本流程的 `--write-words`，因此会触发降级。仓库驱动显式使用 `edge_tts` 的 `WordBoundary` 生成词表。需要词锚时先确认日志得到真词表，而不是只确认音频合成成功。

## 3. 将生成结果接到任务

默认产物均位于任务 `audio/` 中：

| 产物 | 用途 |
|---|---|
| `vo/<段>-<句序号>.mp3` | 逐句音频与缓存；句序号从 1 开始 |
| `timing.json` / `timing.mjs` | 段 `start/slot/stretch/internal`、逐句摆位与总时长 |
| `narration.json` | 整片绝对时间的句词表 |
| `<任务>-vo.mp3` / 对应 WAV | 合并后的纯旁白轨 |
| `anchors.json` | 使用词锚时的求解与降级诊断 |

假设任务名为 `demo`，现有两个场景导出分别对应脚本的 `hook`、`explain`，已有音乐床为 `music.wav`，配置可以这样接：

```js
// tasks/demo/task.config.mjs
import { seq, cut } from '../../src/timeline.js';
import timing from './audio/timing.mjs';
import hook from './scenes/hook.js';
import explain from './scenes/explain.js';

const scenes = { hook, explain };

export default {
  title: '旁白示例',
  width: 1920, height: 1080, fps: 60,
  duration: timing.total,
  audio: {
    music: './audio/music.wav',
    vo: './audio/demo-vo.mp3',
    mix: './audio/demo-mix.mp3',
  },
  narration: './audio/narration.json',
  captions: true,
  timeline: seq(timing.scenes.map((s, i) => cut(scenes[s.id], {
    id: s.id,
    at: s.start,
    dur: s.slot,
    overlap: i === 0 ? 0 : timing.overlap,
    params: { stretch: s.stretch },
  }))),
};
```

这里用表里的绝对 `start` 放置段落；如果用顺序累加，则后续段仍须使用同一份 `timing.overlap`，避免时间线与旁白摆位产生两套结果。场景必须存在，脚本段名也须与映射一致。

场景内部按同一个系数读时间：

```js
const t = ctx.f.lt / (ctx.params?.stretch ?? 1);
// 接下来把画面动作写成 t 的函数。
```

字幕交给 `captions: true`，画面只放标注。需要按旁白句驱动其他逻辑时，使用 `ctx.narration.at(ctx.f.t)`；词级显示与句查询共享这张表，具体接口见[旁白规格](../specs/narration.md#运行时旁白表)。

需要逐词显示时，在场景 `render(ctx)` 中直接消费词表；下面使用示例坐标与颜色，实际位置应避开自动字幕带：

```js
const { f, text, type } = ctx;
const line = ctx.narration.at(f.t) ?? ctx.narration.recent(f.t, 1.2);
text.clear();
if (line?.words) {
  type.karaoke(line.text, line.words, 200, 800, f.t, {
    size: 84, base: '#9e9991', sung: '#ffffff',
  });
}
text.upload();
```

词表与传入时间都使用整片时钟，不能把这里的 `f.t` 换成段内 `f.lt`。`recent()` 让刚结束的句子短暂保留；完整选项、词表拼接要求及不匹配警告行为见[绘图参考](../reference/drawing-api.md#显影词级高亮与多行)。

没有 TTS 时也可内联手写表，例如 `narration: { lines: [{ id: 'intro', text: '示例', start: 0, dur: 2 }] }`，并写 `cut(scene, { dur: { vo: 'intro', tail: 1 } })`；这只计算段长，段起点仍须自行与旁白绝对时间对齐。

## 4. 混音并显式选择响度处理

```sh
node scripts/anim.mjs mix demo
node scripts/anim.mjs mix demo --music ./audio/music.wav --duck-depth -8 --bed-gain 0.9
node scripts/anim.mjs mix demo --target streaming
node scripts/anim.mjs mix demo --target cinema --lra 8
node scripts/anim.mjs mix demo --target -16
```

第一条只报告响度，不额外执行 loudnorm；需要响度归一化时显式给 `--target`。预设值、动态处理回退和重测规则见[响度契约](../specs/narration.md#显式响度归一化)。

`--music` 相对任务目录；未给时先取配置中的 `music`，再尝试 `mix` 或单轨配置，找不到则报错。不要把已有带旁白的混音当音乐床再次混入，最好显式保留独立音乐轨。音乐过短不会自动循环，过长则按时长表裁掉尾部。

`--duck-depth` 使用负 dB，`--bed-gain` 当前 CLI 接受大于 `0` 且不超过 `1` 的增益。它们覆盖[默认闪避参数](../specs/narration.md#分析源与封装源分离)；当前不要依赖脚本导出的 `DUCK` 来改变混音，入口没有接入该字段。只试听或重出纯旁白可以使用：

```sh
node scripts/anim.mjs mix demo --vo-only
node scripts/anim.mjs mix demo --target streaming --out out/_staging/demo-mix.mp3 --bitrate 192k
```

`--out` 相对当前工作目录，指定的是 MP3；基础混音 WAV 仍写到任务 `audio/`。`--vo-only` 走纯旁白输出，不执行音乐混合或 `--target` 响度流程；与命名表合用时显式给独立 `--out`，避免默认路径覆盖任务级旁白轨。

## 5. 改词后局部重解

修改脚本中的一句后：

```sh
node scripts/anim.mjs say demo --bpm 100 --pin-timing
node scripts/anim.mjs mix demo
```

逐句缓存负责省去未改句子的合成；`--pin-timing` 负责尝试保留旧段长。读取日志中“钉住”和“重解”的段名，比较输出时长表。若前段放不下而变长，后续起点仍会跟着移动；不能直接承诺只影响一个渲染块。适用条件见[钉住旧时长表](../specs/narration.md#钉住旧时长表)。

找不到或读不出旧表时，命令会说明并正常求解。换音色或语速也必须重新合成相应句子、测时并检查表；场景代码结构可以复用，时间线是否保持取决于新声音是否放得下。

## 6. 保存另一份表

语言或剪辑版本使用独立表名，并对同一表执行混音：

```sh
node scripts/anim.mjs say demo --script ./narration-en.mjs --bpm 100 --table en
node scripts/anim.mjs say demo --script ./narration-en.mjs --bpm 100 --table en --pin-timing --pin-table en
node scripts/anim.mjs mix demo --table en --target streaming
```

先准备对应语言的脚本；`--table` 只控制输出命名，不会翻译文案或自动选择语言。使用简单的字母数字、下划线、短横线或点作为表名，避免经当前字符过滤后与其他名字碰撞。

命名表生成 `audio/en.timing.json`、`en.timing.mjs`、`en.narration.json`，逐句音频放在 `audio/vo/en/`，纯旁白为 `audio/en-vo.mp3`；`mix --table en` 读取该表，默认写 `audio/en-mix.mp3` 和对应 WAV。默认时长表与旁白表不会被这组输出覆盖；词锚诊断仍共用一份，详见[词锚契约](../specs/narration.md#词级时间戳与词锚)。

任务切换时同步修改这些接线：

```js
import timing from './audio/en.timing.mjs';
// 配置对象内：
// duration: timing.total,
// narration: './audio/en.narration.json',
// audio: { music: './audio/music.wav', vo: './audio/en-vo.mp3', mix: './audio/en-mix.mp3' },
```

只改 `narration` 路径会切换句词数据，不能同时切换场景时长和成片音轨。当前 `--pin-timing` 默认读取默认 `timing.json`，即便同时给了 `--table en`；要钉住英文表必须明确给 `--pin-table en`。

## 7. 需要词锚时再加

先成功生成一次真词表，查看其完整 `w` 值，再修改脚本。假设被锚句词表中确有完整词条 `'信号'`，可写：

```js
{
  id: 'hook',
  internal: 4.0,                         // 降级时保留这个值
  reveal: { at: { line: 0, word: '信号', edge: 'end' } },
  lines: [
    { cue: 0.4, text: '先看信号。' },
    {
      cue: 2.8,                        // 降级时保留这个值
      text: '变化发生在哪里？',
      on: { line: 0, word: '信号', edge: 'end', affinity: 'right' },
    },
  ],
}
```

词表可能把标点并入词条，必须以实际 `w` 为准。重跑 `say` 后检查锚点解算及叠句日志，不能直接认为这个示例间隔一定合适。若日志报告近似词表或锚点降级，当前结果仍使用手写秒数，先修驱动或词表再指望改词自动跟随；完整亲和、数量和链式锚定约束见[词锚规格](../specs/narration.md#锚点形状与约束)。

## 8. 验证入口

修改旁白构建或接线后，按需要选择下面的验证入口；这些是维护工具，会生成夹具或音频，严格只读复查时不要运行：

| 命令 | 验证什么与前置条件 |
|---|---|
| `node tools/test-say.mjs` | 用假驱动离线验证求解、缓存、失败补跑、词表与词锚、混音摆位；需要 ffmpeg / ffprobe，不需要联网或 GPU |
| `node tools/test-karaoke.mjs` | 纯 JavaScript 验证词时间与字符区间的处理，不需要 GPU |
| `node tools/test-pin-timing.mjs` | 验证钉住旧表的纯函数条件 |
| `node tools/test-pin-timing-e2e.mjs` | 用假驱动验证改短句子时钉表、改长句子时局部重解；需要 ffmpeg / ffprobe，会暂时修改仓库内测试任务并在收尾恢复脚本与时间表 |
| `node tools/test-mix-loudnorm.mjs` | 验证目标解析、响度处理分支与处理后实测；需要 ffmpeg 的 loudnorm 滤镜，退出码 `2` 表示环境不满足而跳过，不算通过 |
| `node tools/probe-tts-edge.mjs` | 联网验证真实 TTS 和词表，需要可用驱动；推荐安装 `edge-tts` Python 包并使用仓库驱动。无法完成时会说明跳过或失败，不能代替离线求解验证 |

离线测试和联网探针各自回答的问题不同：假驱动验证时间计算，真实驱动探针确认当前环境能否合成并得到真词表。

## 来源

- [旧 NARRATION](../archives/extracted/spec/NARRATION.md)：§3–§4（脚本、合成、混音与场景接线），§5（测时后的检查），§6–§6.3（词锚），§7.2、§7.5（显式响度命令与验证入口），§8–§8.1（局部重解与命名表）。
- 核实命令与构建：[`say` 入口](../../scripts/cmd/say.mjs)、[`say.mjs`](../../scripts/lib/say.mjs)、[`mix` 入口](../../scripts/cmd/mix.mjs)、[`mix.mjs`](../../scripts/lib/mix.mjs)、[`media.mjs`](../../scripts/lib/media.mjs)、[`narration-anchors.mjs`](../../scripts/lib/narration-anchors.mjs)。
- 核实接线与时钟：[`tasks.js`](../../src/tasks.js)、[`timeline.js`](../../src/timeline.js)、[`narration.js`](../../src/core/narration.js)；操作契约对照 [`AGENTS.md`](../../AGENTS.md) §6.5。
