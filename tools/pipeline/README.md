# tools/pipeline —— 提示词批量出片

一条命令把「一串提示词」变成「静帧 + 视频 + 拼好的 reel + 可直接预览的 ai-anim 任务」。

## 什么时候用它

- 手里有 3~10 条镜头描述，要一次跑完，不想一个个贴进 ComfyUI 界面。
- 需要**可复现**：每条 clip 的 seed 来自 job 文件，同样的 job 再跑一遍是一样的图。
- 想要的是一条**能播的片子**（reel.mp4），而不是一堆散文件。

## 分工（重要）

| 产物 | 谁用 | 为什么 |
|---|---|---|
| `assets/comfy/<job>/<clip>.mp4` | ffmpeg 拼 `reel.mp4` | 成片/交付用；也可以被 ffmpeg 继续加工 |
| `assets/comfy/<job>/frames/<clip>/` | `tasks/<task>/` 里的视频 plate 场景 | 引擎不播 `<video>`，但**播帧序列**：`i = floor(t*fps)` 取一张（`src/kit/video.js`，见 `docs/spec/ENGINE.md` §7.5）。**生成物，`.gitignore` 挡住** |
| `assets/comfy/<job>/<clip>.png` | 没有帧序列时退回的静帧 plate | 静态贴图 + Ken Burns（`f.p` 解出来的缓推） |

## 用法

```sh
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs --stage videos   # 只补视频
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs --stage frames   # 只补帧序列（mp4 → PNG）
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs --only road-noon  # 只跑一条
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs --dry-run        # 只打计划，不连 ComfyUI
node tools/pipeline/batch.mjs status tools/pipeline/jobs/desert-reel.mjs
```

已存在的产物默认**跳过**（可续跑）；`--force` 重跑。串行提交，一次只占一个 ComfyUI 队列位。

## 四个 stage

`images`（SDXL 静帧）→ `videos`（H3 mp4）→ `frames`（mp4 → PNG 序列）→ 拼 reel / 生成任务 / 登记 manifest。
`--stage all`（默认）按这个顺序全跑，每一步都「产物已存在就跳过」。

**为什么要有 `frames` 这一档**：引擎不播 `<video>` —— 播放由墙钟驱动、seek 是异步的，都破坏「每帧是 `f.t` 的纯函数」
（`docs/spec/ENGINE.md` §1）。摊成 PNG 序列之后每一帧都是常数：可任意 seek、多子帧求平均 = 真运动模糊、预览与成片逐像素一致。
代价是**显存**（帧数 × 分辨率 × 4B）；`job.frames.width`（默认 960）就是控这个的旋钮。

```js
export default {
  name: 'desert-reel', task: '_desert-reel',
  frames: { fps: 24, width: 960 },   // 抽帧档；plate 会被放大铺满 1920×1080，不必抽到全分辨率
  clips: [/* … */],
};
```

## job 文件

`.mjs`（`export default {...}`）或 `.json` 都行：

| 字段 | 默认 | 说明 |
|---|---|---|
| `name` | 必填 | 产物目录 `assets/comfy/<name>/`，也进 ComfyUI 的 `filename_prefix` |
| `task` | 必填 | 生成的 ai-anim 任务目录 `tasks/<task>/` |
| `image.width` / `.height` | 1344 / 768 | SDXL 底图尺寸 |
| `image.steps` / `.cfg` / `.negative` | 26 / 6.5 / 通用负向 | SDXL 采样参数 |
| `video.mode` | `t2v` | `t2v` = 只按提示词生成；`i2v` = 拿本段静帧当第一帧（见下） |
| `video.seconds` | 5 | H3 目标秒数（图里表达式按 24fps 换成帧数，最小 5s） |
| `video.steps` | 4 | turbo LoRA 步数 |
| `video.megapixels` / `.aspect` | 0.4 / `16:9 (Widescreen)` | H3 分辨率档 |
| `clips[].mode` | 跟随 `video.mode` | 单条 clip 覆盖（例如只有一条要 i2v） |
| `clips[].id` | 必填 | 文件名与 manifest id 的一部分 |
| `clips[].prompt` | 必填 | 画面描述（图和视频共用） |
| `clips[].motion` | 无 | 只加给视频的运镜/运动描述 |
| `clips[].seed` | `id` 的 FNV-1a | 复现用；不写就按 id 稳定生成 |

## T2V 还是 I2V（连戏的关键）

`t2v` 和 `i2v` 都是从提示词出发，区别在**起点**：

| | 起点 | 后果 |
|---|---|---|
| `t2v` | 纯噪声 | 三镜各自成片，同一片盐湖的天空颜色对不上 —— 剪在一起像三个地方 |
| `i2v` | 本段的 `<clip>.png` | 视频第一帧**就是**那张静帧，静帧与视频、视频与视频之间是同一个世界 |

`i2v` 的做法是把 `assets/comfy/<job>/<clip>.png` 拷进 ComfyUI 的 `input/`（文件名 `aianim-<job>-<clip>.png`，可用 `COMFYUI_INPUT` 覆盖），再填进 I2V 图的 `LoadImage` 节点。所以 **`i2v` 必须先有静帧**（`--stage images` 或全跑）；没有就直接报错，不会悄悄退回 t2v。

```sh
node tools/pipeline/batch.mjs run tools/pipeline/jobs/desert-reel.mjs --stage images          # 先出静帧
node tools/pipeline/batch.mjs run tools/pipeline/jobs/desert-reel.mjs --stage videos --force  # 再让每段从自己的静帧起步
```

## 生成的场景长什么样

有帧序列 → 视频 plate（真在动）：

```js
async setup(ctx) { this.video = await loadVideoPlate(ctx, 'comfy-desert-reel-saltflat-dawn-video'); }
render(ctx) { drawVideoPlate(ctx, this.video, [0, 0, W, H], f.lt, { fit: 'cover' }); }
```

没有帧序列 → 退回静帧 + Ken Burns（**不报错**，只在 `check` 的 warnings 里露一句）。
两段时长都取自 mp4 的真实长度（`ffprobe`），所以切点跟素材一样长。

## 它到底改了什么文件

只有三处，别的一概不动：`assets/comfy/<name>/`、`tasks/<task>/`、`assets/manifest.json`（**追加**条目，不重排不删）。
`i2v` 模式下还会往 ComfyUI 的 `input/` 拷一份静帧（`aianim-<job>-<clip>.png`）—— 那是 ComfyUI 的目录，不是仓库。

## 坑（真踩过）

1. **H3 workflow 里的权重名和磁盘上的不一致**。`MiniMax_H3_T2V.json` 里写着 `qwen3vl_32b_minimax_h3_nvfp4_awq` 和 `…turbo_8step_v1.0`，本机装的是 `…int8_convrot` 与 `…turbo_4step_v1.0_768p`。脚本在 `videoGraph()` 里强制改写这几个字段 —— 换机器时要重新对一遍 `C:\AI\ComfyUI\models` 下的文件名。
2. **一次 H3 5 秒 ≈ 4 分钟**（RTX 4060 Ti 16GB，20GB UNET 必然 offload）。3 条 clip 就是十几分钟，别在渲染 ai-anim 的同时排队，两边会抢显存。
3. **同一个 job 不要重复提交**。ComfyUI 的队列只认 `prompt_id`，没有幂等键；脚本靠「产物已存在就跳过」保证续跑不重复，别自己再手点一次。
4. 产物路径一律从 `/history` 的 `outputs[].images[].filename + subfolder` 拼（默认根是 `C:\AI\ComfyUI\output`，可用 `COMFYUI_OUTPUT` 覆盖），**不要猜**。

## 相关

- ComfyUI 的 MCP 封装（`generate_image` 等）在 `tools/mcp/comfyui/`；本工具**不经 MCP**，直接打 HTTP API，因为要提交任意 API 图（H3 的那种 23 节点图不是 SDXL 能表达的）。
- 设计说明见 `tools/pipeline/SPEC.md`。
