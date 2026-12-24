# 过夜作业单 · 四支科普草稿

> **这份文件只做一件事**：让一个**全新上下文的会话**在读完之后，能独立做完一支片子并把棒交下去。
> 你不是从头想创意的人 —— 分镜、风格、素材、话术都定好了，你负责把它实现出来并过门。
>
> 读到这份文件时，先做三件事：① 读 `state.json` 找 `status: "working"` 的那一支（没有就找第一个 `"pending"`）；
> ② 把它的 `heartbeat` 改成现在（之后每完成一个场景 / 一次渲染再改一次）；
> ③ 只做这一支，别碰同目录下别的片子，别改 `src/`。

---

## 0. 硬前提

- 工作目录 `D:/ai-anim`，**所有命令都在这里跑**。
- 渲染要靠 Chrome + ffmpeg（都已在 PATH）。渲染时**别并行开第二个渲染**（抢 GPU，两边都慢）。
- 旁白走本机选装的 RVC 音色 `dsvoice_e10`。驱动、`.venv-rvc` 与 `assets/rvc` **不随仓库分发**；缺少时先按本机选装层的 `tools/rvc/README.md` 准备，
  再将完整驱动命令（含 `--model dsvoice_e10`）设到当前 shell 的 `ANIM_TTS`。`narration.mjs` 里写 `export const VOICE = 'zh-CN-XiaoxiaoNeural'`
  （这是底嗓子，最终音色是模型），**不硬编码 `TTS`**，否则会覆盖 `ANIM_TTS`；接入协议与优先级见 `docs/spec/NARRATION.md` §4 B 档。
- **先 `say` 再渲染**。第一次 `say` 会自起 RVC 服务（加载模型十几秒）；渲染期间再起服务会和 Chrome 抢 GPU。
- 素材包在 `D:/Download/待制作选题/*.zip`，**解压到 `tasks/<task>/assets/`**，不要解到别处。
- ⚠ **渲染前必须把 TEMP/TMP 指到工作区**，否则 Remotion 的 ffmpeg 写不进 `%TEMP%`，报
  `Permission denied ... react-motion-render*\pre-encode.mp4`（画面全对也出不了片）：
  ```sh
  mkdir -p out/_tmp && export TEMP="D:/ai-anim/out/_tmp" && export TMP="$TEMP"
  ```
  同一个 shell 里跑 `video`；换 shell 要重设。

## 1. 四支片子（顺序固定）

| # | task | 题材 | 素材包 | 风格 | 目标时长 | 段数 |
|---|---|---|---|---|---|---|
| 1 | `dh-clock` | Diffie–Hellman：模 17 时钟上交换公开值 | `diffie-hellman-clock-assets.zip` | `h-blue` | ~55s | 7（已写好 3 段） |
| 2 | `shepard-loop` | 谢泼德音阶：为什么一直升却升不到顶 | `shepard-loop-assets.zip` | `mg-aurora` | ~40s | 5–6 |
| 3 | `gacha-prob` | 抽卡：独立 / 固定袋 / PRD 三种规则下的十连不中 | `gacha-probability-assets.zip` | `h-riso` | ~70s | 6 |
| 4 | `reuleaux` | 勒洛三角形：定宽曲线的机械用途 | `reuleaux-triangle-assets.zip` | `paper` | ~70s | 6 |

风格已按「四支连着发不能是同一张脸」错开，**不要再换**（要换先写进 `state.json` 的 notes 说明理由）。

## 2. 每一支的标准流程（照做，别跳）

```sh
# ① 建任务 + 解素材（已存在就跳过）
node scripts/anim.mjs new <task>
mkdir -p tasks/<task>/assets && cd tasks/<task>/assets && unzip -oq "D:/Download/待制作选题/<包>.zip" && cd -

# ② 分镜：先读素材包 README（事实与数字全在里面），写 tasks/<task>/brief.mjs
node scripts/anim.mjs brief <task>          # 必须全绿再往下

# ③ 旁白：写 narration.mjs（SCENES[].id 必须与 brief 的段 id 一一对应）
: "${ANIM_TTS:?先配置本机 RVC 驱动命令}"
node scripts/anim.mjs say <task> --tts "$ANIM_TTS" # 显式覆盖旧任务的 TTS；出 audio/timing.json + 旁白 mp3，有「叠句」警告就挪 cue

# ④ 场景：scenes/<段>.js；共用几何放 scenes/_<名字>.js
node scripts/anim.mjs still <task> -t 2,8,14   # 出 PNG，**用 Read 打开看**，看图再改

# ⑤ 体检
node scripts/anim.mjs check <task>

# ⑥ 草稿（不是成片）
node scripts/anim.mjs video <task> --draft --segments 10
```

### 时间闸（硬预算：每支 70 分钟，超时必交）

| 阶段 | 上限 | 到点怎么办 |
|---|---|---|
| brief + say | 15 min | 分镜一次过；cue 重叠只挪 cue，不改结构 |
| 写场景 | 30 min | 没写的段用最小可用版本（钟面/主图 + 一处读数），别留空 |
| still 修图 | 10 min | **最多两轮**；第二轮只修「看不清 / 压字 / 出画」 |
| 评审（必须） | 5 min | `anim review <task> --only hook,mechanism,close` + 派独立审查者 |
| 草稿渲染 | 10 min | `--draft --segments 10`；失败改 `--segments 20` 再来一次 |

- **每支只走一轮评审**。均分 ≥3.0：按清单改完直接交，不复评；均分 <3.0：允许改**结构**（面板/字号档/主体占比）后复评**一次**，仍不过也交。
- 到 70 分钟必须出草稿并交棒，**没改完的扣分项写进 notes**，不要为了过线拖到下一场。
- 全夜 06:50 停止开工（不够做完一支就只做分镜+风格帧），07:30 汇总。

**收尾动作（缺一不可）**：
1. 更新 `state.json`：这一支 `status: "draft-ok"`（或 `"failed"`）、`draftPath`、`notes` 写 3 行以内（做到了什么 / 哪里还欠）。
2. 给**下一支**挂一场会话（见 §5）。已经是第 4 支 → 写 `SUMMARY.md` 后停。
3. 不要在最后一场渲染完后重新开始改画面。

## 3. 铁律（写错不报错，成片随机出错）

1. 不用 `Math.random()` → `rng(seed)`；2. 不用 `Date.now()` → `f.t` / `f.lt`；3. 不逐帧累积；
4. `prog(t, a, b)` 的 `b` 是**结束时刻**不是时长；5. 每帧先 `text.clear()`，最后 `text.upload()`；
6. 声明 `handlesTransition` 就必须铺整帧背景（用 `makeShot` + `world: 'auto'` 最省事）；
7. 任何 2 秒窗口都要有可见演进，最长静止 ≤3.5s；
8. 画面文字**只放标注**（名词 / 数字 / 单位），每项 ≤18 字，句子交给旁白与字幕；
9. 段内时间一律 `lt = f.lt / (ctx.params?.stretch ?? 1)`，卡点用 `narration.mjs` 里写的 cue 秒数。

## 4. 事实纪律

- 数字只能来自素材包的 `README.md` / `data/*.json`，**不许自己算一个新的**，也不许四舍五入成「大概」。
- 收尾段可以给现实规模的量级（如「2048 位模数」），但必须是该领域标准值，别编。
- 素材包 README 里已经写好的措辞（「密钥协商」「共享值」这类术语）直接用，别改叫法。

## 4.5 版面底线（dh-clock 评审实测出来的，四支都要守）

第一支按「纸面 + 线稿 + 右栏文字」的做法被独立评审判成 anti-light-seconds：**空格 74%、p95−p5 = 0.03、
主体只占 16%**，三段均分 2.88/2.50/2.38 全不过线。修法已经固化，照抄：

1. **右半区必须有「板」，而且是深板**：`drawPanel(lines, ctx, {x, y, w, h})`（在 `tasks/dh-clock/scenes/_clock.js` 里，
   可直接复制到新任务）。**板底用 `P.bone` 0.40–0.45（深），板内文字翻成 `P.ink`（纸色）**，否则纸面片子的
   p95−p5 只有 0.03，深度维度最高 3 分（dh-clock round-2 实测）。1px 边框 + 上下两条信号色短线。
2. **主图占画面 22–30%**：钟面/主环的半径按 1920×1080 算，本体包络别低于 550px 直径。
3. **三档字号，别再细分**：hero 120–150（主数字）、body 28–32（说明）、label 22–26（单位/眉标）。
   主数字与标注的字号比 ≥2.5。
4. **面板里的内容要填满**：面板高度 ≈ 内容高度 + 80px，宁可面板短一点，也不要「板大招空」。
5. 每段峰值只留**一个**最大的数字；同屏出现两个 40px 以上的数字 = 没有主角。

## 5. 怎么挂下一场（链式唤醒）

在**这一支做完之后**，用 `automation_update` 建一条一次性任务，时间 = 现在 + 2 分钟：

```
mode: create
name: overnight-<下一支 task>
scheduleType: once
scheduledAt: <现在+2min，ISO 8601 带时区>
prompt: 读 D:/ai-anim/tasks/_shared/overnight/PLAYBOOK.md 和同目录 state.json，
        做 status 为 "pending" 的第一支（<下一支 task>）：按 PLAYBOOK §2 的六步做完，
        收尾按 §2 的「收尾动作」更新 state 并挂再下一支。只做这一支。
        工作目录 D:/ai-anim。
```

⛔ 只挂 **一支**。别一次挂四支（那就退回成定时档，会撞车）。

## 6. 失败与兜底

- 某一步连续失败 3 次（同一个错）→ 不要硬耗：把这一支标 `"failed"`，`notes` 写清哪一步、报错原文、试过什么，然后直接挂下一支。
- 看门狗（每小时一次）发现 `working` 的心跳超过 55 分钟没动 → 它会接手；你如果正好也在跑，**以心跳为准**，别同时渲。
- 已经渲到一半的 `--draft --segments 10` 可以续跑（分块复用），别从头来。

## 7. 已知坑（这几条都真踩过）

- **字幕保留带在屏幕顶部**（y 40–104、x 595–1325），主体和标注不要伸进去。
- `h-riso` 是双色网点套印，**小字会被网点吃掉** —— 正文字号别低于 24，密集表格避开这一套。
- `mg-aurora` 是深底泛光，频谱类画面很吃香，但**别把正文压到背景上**，前景要有自己的暗底块。
- `reuleaux` 与已发布的 `tasks/manhole` 部分重叠（那支把「勒洛也能当井盖」当过反转）—— 用户已明确要求**按素材包原样做**，别再纠结角度，重点放在方框扫掠、滚板、方孔钻头。
- `shepard-loop` 自带 35s 真实音频（5×7s 周期）：**音频就是节拍源**，`task.audio` 里挂上，画面按 7 秒周期取相位，别自己编拍子。
- `brief` 校验会拦 `hook`/`mechanism`/`close` 用模板、拦黑名单形容词（高级/大气/科技感…）、拦屏字超 18 字。
- 写完一个场景就 `still` 看一眼，**别一次写五段再渲** —— 错了五段一起改最费时间。
