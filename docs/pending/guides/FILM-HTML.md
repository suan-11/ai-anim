# 单文件播放器：`anim film-html`

> 来源：[openfilm/openfilm](https://github.com/openfilm/openfilm) 的核心主张 ——
> **「一个 HTML 文件就是一支片子」**：agent 写片、本地就能播、发给谁都能播。
> 我们这边原本只有 `out/<任务>/<任务>.mp4`（要编码、要大文件）和 `npm run dev`（要 Vite）。

## 用法

```sh
node scripts/anim.mjs film-html <任务>                 # → out/<任务>/film.html
node scripts/anim.mjs film-html <任务> --no-audio      # 不带音轨（文件更小）
node scripts/anim.mjs film-html <任务> --max-audio 8   # 内联音轨上限（MB，默认 20）
node tools/probe-film-html.mjs out/<任务>/film.html    # 量具：能不能播、是不是在动
```

产物将**引擎、场景和时间线打进 HTML**；选中的音轨不超过 `--max-audio` 上限时以 base64 内联。
音轨超限时会复制为 HTML 同目录下的独立音频，分发时必须一起携带。
无需 Node 或 Vite；场景若还在 `setup()` 加载图片、字体等外部资源，这些资源也需另行保证可访问，不能一概视为自包含、离线可播。

播放器操作：`空格` 播放/暂停 · `←→` 逐帧 ·  拖进度条 · **`P` 截当前帧**（评审时指出哪一秒有问题不用录屏）。

## 为什么它是可信的

播放器使用引擎的实时渲染接口：

```js
engine.render(t, { preview: true, toScreen: true, samples: 1 });
```

`render(t)` 遵守时间纯函数契约（[`ENGINE.md`](../spec/ENGINE.md) §1），因此相同输入下可以任意 seek、暂停和逐帧重画。
播放器每帧用 1 个子帧，成片通常用多子帧求平均（真运动模糊）；此外，当前打包与任务加载仍有以下边界，不能据此承诺与成片完全一致：

- **音轨选择**：只读取字符串 `audio` 或对象中的 `audio.music`，不取 `audio.mix` / `audio.vo`。旁白、音效若只在混音中，播放器里不会听到。
- **旁白与字幕**：播放器向 `engine.load()` 传入了 `captions`，但没有传入 `narration`，因此依赖旁白表的字幕与场景数据不会与正常任务加载路径一致。
- **分析文件**：打包器从任务 `audio/` 目录取第一个 `.analysis.json`，未按选中音轨匹配；有多份分析时须核对。

实现见 [`tools/film-html.mjs`](../../tools/film-html.mjs) 与 [`src/player.js`](../../src/player.js)；需要核验完整音画与字幕时使用 `anim video`。

## 量具（`tools/probe-film-html.mjs`）

| 判据 | 为什么必须有 |
|---|---|
| 页面无 `pageerror` / `console.error` | 单文件最容易死在「打包后某个 import 找不到」 |
| `window.__film.total > 0` | 时间线没建起来时 total 是 0，页面看着正常但什么都不画 |
| 5 个时刻各截一张图，都不是纯黑/纯白 | 「能加载」≠「在画」 |
| `t` 与 `t + 1/60` 两帧不同 | 防止打包后时间被冻结成一张静帧 |

实测（KING PV，135s）：`total 134.94s · 5 个时刻都有画面 · 逐帧在动 · 7.3 MB（内联 5.1 MB 音轨）`。

## 它和 `video` 的分工

| 要什么 | 用哪个 |
|---|---|
| 上传 B站 / 剪进别的片子 | `anim video`（H.264 mp4，音画对齐，逐块复核） |
| 发给人看 / 嵌网页 / 评审 | `anim film-html`（浏览器里实时播；超限音轨须随 HTML 一起分发，音轨与旁白边界见上文） |
| 审节奏（改起来快） | `anim video --draft`（960×540 + samples=1） |

## 没从 OpenFilm 拿的部分（以及为什么）

- **Studio 的元素拖拽编辑**（在页面里点一个元素改文字/颜色/位置）：我们的场景是**即时模式**画布，
  没有「元素」这层对象模型，要做就得先把渲染改成保留模式 —— 那是换地基，不是加功能。
  我们保留了工作台的**参数面板 + 精确帧 + 拖动快路径**这条「改代码 → 立刻看图」的回路。
- **真实视频轨（带裁剪/裁切）**：`<video>` 逐帧 seek + drawImage 在浏览器里可以做，但**不保证确定性**
  （不同浏览器解码抖动），会把「成片逐像素 = 预览」这条契约打破。要做需要先设计量具。
- **`npx skills add` 的安装流程**：我们按同一套 skill 目录格式补了 `skills/ai-anim/SKILL.md`，
  但引擎靠本仓库跑（`npm install` + `node scripts/anim.mjs`），不打包成 npm 包发布。
