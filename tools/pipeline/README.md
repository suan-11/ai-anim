# tools/pipeline —— 提示词批量出片

一条命令把「一串提示词」变成「静帧 + 视频 + 拼好的 reel + 可直接预览的 ai-anim 任务」。

## 什么时候用它

- 手里有 3~10 条镜头描述，要一次跑完，不想一个个贴进 ComfyUI 界面。
- 需要**可复现**：每条 clip 的 seed 来自 job 文件，同样的 job 再跑一遍是一样的图。
- 想要的是一条**能播的片子**（reel.mp4），而不是一堆散文件。

## 分工（重要）

| 产物 | 谁用 | 为什么 |
|---|---|---|
| `assets/comfy/<job>/<clip>.mp4` | ffmpeg 拼 `reel.mp4` | ai-anim 引擎**不播视频**（`src/` 里没有任何视频解码路径），mp4 只能当素材拼片 |
| `assets/comfy/<job>/<clip>.png` | `tasks/<task>/` 里的 plate 场景 | 引擎能吃静态贴图，Ken Burns 由 `f.p` 解出来 |

## 用法

```sh
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs --stage videos   # 只补视频
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs --only road-noon  # 只跑一条
node tools/pipeline/batch.mjs run    tools/pipeline/jobs/desert-reel.mjs --dry-run        # 只打计划，不连 ComfyUI
node tools/pipeline/batch.mjs status tools/pipeline/jobs/desert-reel.mjs
```

已存在的产物默认**跳过**（可续跑）；`--force` 重跑。串行提交，一次只占一个 ComfyUI 队列位。

## job 文件

`.mjs`（`export default {...}`）或 `.json` 都行：

| 字段 | 默认 | 说明 |
|---|---|---|
| `name` | 必填 | 产物目录 `assets/comfy/<name>/`，也进 ComfyUI 的 `filename_prefix` |
| `task` | 必填 | 生成的 ai-anim 任务目录 `tasks/<task>/` |
| `image.width` / `.height` | 1344 / 768 | SDXL 底图尺寸 |
| `image.steps` / `.cfg` / `.negative` | 26 / 6.5 / 通用负向 | SDXL 采样参数 |
| `video.seconds` | 5 | H3 目标秒数（图里表达式按 24fps 换成帧数，最小 5s） |
| `video.steps` | 4 | turbo LoRA 步数 |
| `video.megapixels` / `.aspect` | 0.4 / `16:9 (Widescreen)` | H3 分辨率档 |
| `clips[].id` | 必填 | 文件名与 manifest id 的一部分 |
| `clips[].prompt` | 必填 | 画面描述（图和视频共用） |
| `clips[].motion` | 无 | 只加给视频的运镜/运动描述 |
| `clips[].seed` | `id` 的 FNV-1a | 复现用；不写就按 id 稳定生成 |

## 它到底改了什么文件

只有三处，别的一概不动：`assets/comfy/<name>/`、`tasks/<task>/`、`assets/manifest.json`（**追加**条目，不重排不删）。

## 坑（真踩过）

1. **H3 workflow 里的权重名和磁盘上的不一致**。`MiniMax_H3_T2V.json` 里写着 `qwen3vl_32b_minimax_h3_nvfp4_awq` 和 `…turbo_8step_v1.0`，本机装的是 `…int8_convrot` 与 `…turbo_4step_v1.0_768p`。脚本在 `videoGraph()` 里强制改写这几个字段 —— 换机器时要重新对一遍 `C:\AI\ComfyUI\models` 下的文件名。
2. **一次 H3 5 秒 ≈ 4 分钟**（RTX 4060 Ti 16GB，20GB UNET 必然 offload）。3 条 clip 就是十几分钟，别在渲染 ai-anim 的同时排队，两边会抢显存。
3. **同一个 job 不要重复提交**。ComfyUI 的队列只认 `prompt_id`，没有幂等键；脚本靠「产物已存在就跳过」保证续跑不重复，别自己再手点一次。
4. 产物路径一律从 `/history` 的 `outputs[].images[].filename + subfolder` 拼（默认根是 `C:\AI\ComfyUI\output`，可用 `COMFYUI_OUTPUT` 覆盖），**不要猜**。

## 相关

- ComfyUI 的 MCP 封装（`generate_image` 等）在 `tools/mcp/comfyui/`；本工具**不经 MCP**，直接打 HTTP API，因为要提交任意 API 图（H3 的那种 23 节点图不是 SDXL 能表达的）。
- 设计说明见 `tools/pipeline/SPEC.md`。
