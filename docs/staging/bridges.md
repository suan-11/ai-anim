# AE / Blender 桥接器（可选导出）

创建日期：2026-12-24 ｜ 最后更新：2026-12-25

`anim ae <任务>` 与 `anim blender <任务>` 把任务的时间表离线导出给 After Effects 和 Blender：
**段边界、旁白句、拍点、尺寸/帧率/时长、plate 与音轨**写成一份 `handoff.json`，外加一个能在目标软件里直接跑的脚本。
它们**不渲染、不开浏览器、不改渲染路径**；引擎本体不依赖 AE 或 Blender。

## 两个命令

| 命令 | 产物（默认 `out/<任务>/` 下） | 在目标软件里 |
|---|---|---|
| `node scripts/anim.mjs ae <任务>` | `ae/handoff.json` · `ae/build.jsx` · `ae/README.md` | AE：文件 → 脚本 → 运行脚本文件… 选 `build.jsx` |
| `node scripts/anim.mjs blender <任务>` | `blender/handoff.json` · `blender/build_scene.py` · `blender/README.md` | `blender --background --python out/<任务>/blender/build_scene.py`（或在 Text Editor 里打开跑） |

选项（两边相同，另注除外）：

| 选项 | 作用 |
|---|---|
| `--plate <视频\|帧序列目录>` | 指定 plate；不写默认取 `out/<任务>/` 里的成片（没有就无 plate）。帧序列目录须含 `frame_0001.png` 与 `frames.json`（见[视频帧序列图层](../guides/video-plate.md)）；路径不存在或不是视频/帧序列就抛错 |
| `--audio <文件>` | （仅 Blender）指定音轨；不写按 mix → music → vo → 首个音频文件的顺序兜底 |
| `--no-beats` | 不写拍点 marker，只留段边界 |
| `-o` / `--out <dir>` | 换输出目录 |
| `--json` | 只把 `handoff.json` 打到 stdout |

## 进 AE 之后发生什么

`build.jsx` 是 ES3 ExtendScript（无箭头函数 / 无 `const`·`let`），**文件带 BOM**（AE 靠 BOM 把脚本认成 UTF-8，中文文本层才不会乱码）。
handoff 数据内嵌在脚本里（`var DATA = {…};`），不依赖旁文件。

脚本只做「搭建」：

- 建一个名为任务名的新合成：尺寸、帧率、时长 = 任务的。
- 加 markers：每段一条，label 是段 id、时长是段长；没写 `--no-beats` 时每拍一条 `beat N`。**AE 合成标记同一时刻只能有一个**（`setValueAtTime` 是覆盖不是追加），所以拍点落在段起点（±1ms）时生成脚本时已并成一条 `段id · beat N`，段长仍保留。
- plate：视频 → 直接 import；帧序列目录 → `ImportOptions.sequence = true` 当序列导入。铺到最底层。
- 旁白句：一句一个**可编辑文字层**，`inPoint`/`outPoint` 对准句子的起止；居中、落在高度 90% 处；白字不描边，字体优先 `MicrosoftYaHei`（旧版 AE 不支持该设置时退回默认字体）。
- 全程包在一次 `app.beginUndoGroup()` / `endUndoGroup()` 里，AE 里一步 Ctrl+Z 可撤；中途出错会 `alert` 后退出。
- 不渲染、不导出、不改已有工程里的同名合成（重复运行会再建一个同名 comp）。

## 进 Blender 之后发生什么

生成的 `build_scene.py`（内嵌数据写成 `DATA = json.loads(r"""…""")`，用 Blender 自带的 Python 跑）只做「搭建」：

- 场景名 `anim:<任务>`；分辨率、fps（非整数帧率用 `fps_base` 修正）、帧范围 `1..frames`。
- `timeline_markers`：段 id（按 `start × fps` 换算帧）、拍点 `beat N`。
- 没有相机就建一台 `anim_camera`。
- 序列编辑器（VSE）：音轨 → sound strip（第 2 轨）；视频 plate → movie strip（第 1 轨）；**帧序列 plate 只记录在 handoff 与 README 里，不进 VSE**。API 同时兼容 `strips`（Blender 4.4+）与旧的 `sequences`；某类 strip 建不了就打印跳过，不中断。
- 不渲染、不保存 `.blend`（自己 Ctrl+S）。

## handoff.json 形状

AE（`schema: "anim.ae-handoff/1"`）：

```json
{
  "schema": "anim.ae-handoff/1",
  "generator": "anim ae",
  "task": "paperfold",
  "title": "…",
  "comp": { "name": "paperfold", "width": 1920, "height": 1080, "fps": 24, "duration": 50, "frames": 1200 },
  "plate": { "kind": "video", "source": "out/paperfold/paperfold.mp4", "fps": 24, "frames": 1200 },
  "segments": [{ "id": "hook", "start": 0, "end": 3 }],
  "captions": [{ "id": "l1", "text": "…", "start": 0.2, "end": 2.8 }],
  "beats": { "bpm": 120, "times": [0, 0.5], "truncated": false },
  "audio": { "mix": null, "music": null, "vo": null },
  "sources": { "timing": "audio/timing.json", "narration": "audio/narration.json", "analysis": "audio/bed.analysis.json" }
}
```

（形状示例，值随任务变化；没 plate 时 `plate: null`。）Blender 版是 `schema: "anim.blender-handoff/1"`：同样的 `comp`/`segments`/`beats`/`sources`，`plate` 与 `audio` 只留 `{ kind, source }` / `{ source }`，没有 `captions`。

## 数据从哪来 / 边界

- **时长**：优先 `audio/timing.json` 的 `total`；其次旁白表末句 end、段表末段 end、音频分析 `duration` 的最大值；**全无就报错，不编默认时长**。
- 段边界来自 `audio/timing.json` 的 `scenes[]`，旁白来自 `audio/narration.json` 的 `lines[]`，拍点来自 `audio/<名字>.analysis.json` 的 `beats`（没有分析文件时用 timing 的 `beat` 或 `60/bpm` 网格）。
- 拍点超过 400 个截断，并把 `beats.truncated` 置真（避免标记过密）。
- 没有 `timing.json` 也能跑：段为空，命令会打警告。
- 只读任务元数据（`task.config.mjs` 的静态解析 + `audio/` 下的表），**不读场景代码**——场景里手写的时间点不会自动变成 marker。
- `out/<任务>/ae` 与 `out/<任务>/blender` 不是渲染产物，重渲不会动它们。

## 测试与已知边界

- `node tools/test-bridges.mjs`：离线回归测试——handoff 字段、plate/音轨解析与报错、JSX 的 ES3 约束与内嵌 JSON、在桩 AE 环境（`node:vm` + 桩 `app`/`MarkerValue`/`ImportOptions`）里实跑 jsx 并核对 marker 数 / 文本层 / undo 次数（桩的 `setValueAtTime` 按时间覆盖，模拟 AE 的同刻唯一标记；含段与拍点同在 1.0s 的冲突回归用例）；host 有 Python 时对生成的 `build_scene.py` 做 `py_compile`。
- Blender 5.3 真机实跑过：`blender --background --factory-startup --python out/paperfold/blender/build_scene.py` 打印场景就绪、stderr 为空。
- **AE 侧只在桩环境里验证过**，没在真机 AE 里跑过：字体回退、基线位置、不同版本的 ExtendScript 行为、同刻 marker 合并后的实际显示都要在目标机器上过一眼。
