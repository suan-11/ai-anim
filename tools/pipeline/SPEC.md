# tools/pipeline/batch.mjs —— 提示词批量出片（SDXL 底图 + MiniMax H3 视频 → 成片/素材）

## 背景（实现前必须知道的事实）

- 本机 ComfyUI 在 `http://127.0.0.1:8188`（已安装 ComfyUI 0.47.0，torch 2.11.0+cu128，RTX 4060 Ti 16GB，64GB 内存）。
- 已有两份 **API 格式**图（由 `config` 的 UI 图转换而来，直接 POST 即可）：
  - `tools/mcp/comfyui/fixtures/sdxl_t2i.api.json` —— SDXL 文生图（节点 `EmptyLatentImage` 管 width/height/batch_size）。
  - `tools/mcp/comfyui/fixtures/minimax_h3_t2v.api.json` —— MiniMax H3 文生视频（**带音轨**）。
- H3 图的文件名与磁盘上实际权重**不一致**，必须由脚本改写（这就是为什么要写这个工具）：
  - `"140:128"` CLIPLoader → `clip_name = "qwen3vl_32b_minimax_h3_int8_convrot.safetensors"`
  - `"140:134"` LoraLoaderModelOnly → `lora_name = "minimax_h3_fl2v_turbo_4step_v1.0_768p_comfyui_bf16.safetensors"`
  - `"140:138"` PrimitiveInt（turbo 步数）→ job.video.steps，默认 4
  - `"140:139"` PrimitiveBoolean（是否走 turbo LoRA）→ 默认 true
  - `"140:133"` PrimitiveFloat（目标秒数）→ job.video.seconds，默认 5；图里 `"140:132"` 的表达式把秒数换成帧数（24fps，最小值 5s）
  - `"140:129"` RandomNoise → `noise_seed = clip.seed`
  - `"140:131"` MiniMaxH3ImageToVideo → `prompt = clip.prompt + " " + (clip.motion ?? "")`
  - `"115"` ResolutionSelector → `megapixels`（默认 0.4）/ `aspect_ratio`（默认 "16:9 (Widescreen)"）
  - `"92"` SaveVideo → `filename_prefix`
- 提交：`POST /prompt` body `{ prompt: <api图>, client_id: <string> }` → `{ prompt_id, number, node_errors }`。
  轮询：`GET /history/<prompt_id>`，空对象 `{}` = 还没完成；完成后 `history[prompt_id].outputs` 里是产物，`status.status_str === "success"`。
  队列：`GET /queue`。显存/挂载：`GET /system_stats`。
- 产物落在 `C:\\AI\\ComfyUI\\output\\<filename_prefix 目录>\\*.png|*.mp4`（`/history` 的 outputs 里带 `filename`/`subfolder`，按它拼绝对路径，别猜）。
- **引擎（ai-anim）不能播视频**：`src/` 里没有任何视频解码。所以 mp4 的归宿是「用 ffmpeg 拼成 reel」，ai-anim 任务只用生成的 PNG 当静帧。

## 要做的事

写一个零依赖（Node 24 内置 fetch/fs）的 ESM 脚本 `tools/pipeline/batch.mjs`：

```
node tools/pipeline/batch.mjs run <job.mjs|job.json> [--only a,b] [--stage images|videos|all] [--force] [--dry-run]
node tools/pipeline/batch.mjs status <job.mjs|job.json>
```

job 文件形如（同时支持 `export default {...}` 的 .mjs 和纯 .json）：

```js
export default {
  name: 'saltflat',                 // 产物目录名 assets/comfy/saltflat/，也进 ComfyUI 的 filename_prefix
  task: '_h3-batch',                // 生成的 ai-anim 任务目录 tasks/<task>/
  image: { width: 1344, height: 768, steps: 26, cfg: 6.5, negative: 'text, watermark, people, blurry' },
  video: { seconds: 5, steps: 4, megapixels: 0.4, aspect: '16:9 (Widescreen)' },
  clips: [
    { id: 'saltflat', prompt: '...', motion: 'slow push in, dust drifting', seed: 1001 },
  ],
};
```

### run 的行为（顺序、幂等、可续跑）

1. 读 job，解析出 `assets/comfy/<name>/`。`--dry-run` 只打印计划（每个 clip 的最终 prompt/seed/尺寸/是否已存在产物），**不发任何 POST**。
2. `--stage images`：逐 clip 出底图 → `assets/comfy/<name>/<clip>.png`（已存在且无 `--force` 就跳过并打印 skip）。
3. `--stage videos`：逐 clip 出视频 → `assets/comfy/<name>/<clip>.mp4`（同上跳过规则）。**串行**，一次只提交一个，避免显存打架。
4. 所有 clip 的 mp4 齐了以后：ffmpeg 拼 `assets/comfy/<name>/reel.mp4` —— 统一重编码 `-c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac`，分辨率取第一个 clip 的，其余 `scale=<w>:<h>:force_original_aspect_ratio=decrease,pad`；用 `concat` demuxer + 中间 `list.txt`（放系统临时目录，别污染仓库）。打印每段时长与 reel 总时长（ffprobe）。
5. 写 ai-anim 任务 `tasks/<task>/`：`task.config.mjs` + 每个 clip 一个 `scenes/<clip>.js`（整帧贴 PNG + Ken Burns 缓推，写法照抄 `tasks/_mcp-demo/scenes/plate.js`：`loadAsset` + `comp.draw(..., { rect, uvRect })`，K en Burns 一律由 `f.p` 解出，**不许任何逐帧累积**），段长 = `video.seconds`，最后用 `seq([cut(...)])` 串起来。
6. 往 `assets/manifest.json` **追加**每个 PNG 一条记录（id `comfy-<name>-<clip>`，path `comfy/<name>/<clip>.png`，kind `plate`，license/source 都要有）；已存在的 id 不重复追加。**不许重排或删除既有条目**。

### 硬约束

- 只用 Node 内置模块，不装依赖；Windows 路径用 `node:path`。
- 不给 `Date.now()` 生成 seed：seed 只能来自 job 里的 `seed`（缺省用 `id` 的稳定哈希），因为产物要可复现。
- 轮询要有超时（图 900s / 视频 3600s）与超时后的清晰报错；`node_errors` 非空立刻打印并 `process.exit(1)`。
- ComfyUI 连不上（fetch 抛）→ 打印「ComfyUI 未运行（http://127.0.0.1:8188）」并退出 1，不要抛原始异常栈。
- 除 `assets/manifest.json` 追加与 `tasks/<task>/`、`assets/comfy/<name>/` 之外，**不改仓库里任何别的文件**。
- 进度输出：每个 clip 一行 `[1/3] image  saltflat  ... 12.4s  -> assets/comfy/saltflat/saltflat.png`；视频同理。不要打印整段 JSON。

## 交付前自检（必须真的跑）

```
node --check tools/pipeline/batch.mjs
node tools/pipeline/batch.mjs run tools/pipeline/jobs/saltflat.mjs --dry-run     # 必须不动网络、只打计划
```

另外写一份 `tools/pipeline/README.md`：job 字段表 + 两个用法示例 + 「H3 权重名要和 workflow 对齐」这个坑。

## 仓库规矩（AGENTS.md 摘要，必须遵守）

- 这是确定性动画引擎：场景里禁止 `Math.random()` / `Date.now()` / 逐帧累积状态。
- 别新增 npm 依赖；别改 `src/` 里的引擎。
- 渲染期间不要写文件（本次不需要渲染，忽略）。
