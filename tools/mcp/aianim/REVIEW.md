# 跨 harness 评审

> **双轨适用**：本协议是具备第二套可用 Agent CLI 与独立媒体 harness 时的**外部盲看与揭盲核对通道**；单 CLI 环境（仅一套主机 CLI 可用时）按 [`docs/workflow/CRAFT-RUBRIC.md`](../../../docs/workflow/CRAFT-RUBRIC.md) §四由同档只读子代理（`Model: "inherit"`）先盲看可用媒体/帧再核对叙事四问，总则见 [外部独立评审](../../../docs/workflow/INDEPENDENT-REVIEW.md)。

创作 CLI 和外审 CLI 各自连接同一个 aianim MCP 程序（Node.js ≥ 22.13）。每个连接通过 `ANIM_REVIEW_CALLER` 绑定自己的身份。A 可以请 B 审片，B 制作的另一部片也可以请 A 审。一次请求只派一个外审，盲看与揭盲是两次独立进程调用。这个工具产出**叙事判定**。整片交付还要按[外审规章](../../../docs/workflow/INDEPENDENT-REVIEW.md)核对开头和手艺评分。

## 注册本机 harness

在仓库根目录运行：

```sh
node tools/mcp/aianim/review-registry.mjs register tools/mcp/aianim/examples/codex-studio.json
```

示例清单登记了一个仅作创作端的身份。每个能接审或参与制作的外部 CLI 另建一份 JSON 清单。下面是字段示例，路径、运行时、媒体能力按实际环境填写：

```json
{
  "id": "screening-room",
  "runtime": "external-cli",
  "mediaHarness": "screening-player",
  "audio": true,
  "command": "<node可执行文件绝对路径>",
  "args": ["<适配器脚本绝对路径>"],
  "env": ["REVIEW_PROFILE"]
}
```

用同一个 `register <清单路径>` 命令注册。默认目录为 `~/.ai-anim/harnesses`，也可给注册命令和所有 MCP 连接设置相同的 `ANIM_REVIEW_REGISTRY`。重复注册同一 ID 会报错。更新已有清单可直接编辑注册目录中对应的 JSON。每次派单重新读取注册表，已派任务保留当时选定的配置。注册是本机管理命令，MCP 请求只能选择已登记的程序。

`runtime` 填底层 Agent CLI 家族名，同一个 CLI 的别名和不同模型共用这个标识。`mediaHarness` 标明实际用于感知连续声画的工具链。配置中提供该工具链的访问方式，把新会话、禁用共享记忆和隔离配置落实到所登记的适配器中。只有实测能直接听音轨才填 `audio: true`。这两个身份和能力字段依赖本机登记者如实填写。

## 接入与派单

多端制作工单见[制作调度](DISPATCH.md)。注册项可用 `video: false` 标记连续看视频尚未验证，这样仍可作为制作身份，外审时不会被选中。

在现有 aianim MCP 的服务环境中设置 `ANIM_REVIEW_CALLER=<已注册ID>`，然后重启该 stdio 连接（制作端也可直接以 `--producer <已注册ID>` 启动）。两端都配置接单命令后就可以双向调用。连接方法见 [aianim MCP](README.md)。

| 工具 | 行为 |
| --- | --- |
| `review_harnesses({})` | 返回本连接身份、已注册的 CLI、媒体 harness 和音频能力 |
| `review_request` | 输入任务名、相对于 `out/<task>/` 的候选 MP4、目标受众、请求 UUID；可选 `reviewer`。返回任务状态，外审在独立后台进程里执行 |
| `review_result({requestId})` | 原派单方查询状态。完成后返回首看笔记、每项判定及时间码（若 worker 崩溃退出且未落盘立即返回 `pending`，不空等超时） |

一次 MCP 调用的参数示例：

```json
{
  "name": "review_request",
  "arguments": {
    "task": "my-film",
    "candidate": "my-film-draft.mp4",
    "audience": "第一次接触这个现象的普通观众",
    "requestId": "b7b179b1-a896-474a-af38-bb9634471bc9"
  }
}
```

客户端给每次新请求生成一个 UUID，网络重试沿用同一值。省略 `reviewer` 时，从同时满足 CLI 不同、媒体 harness 不同、音轨能力足够且可执行文件可用的条目里按 ID 选第一个。点名时只匹配该条目。收到 `running` 时用同一 UUID 查询。即使最初的 MCP 连接关闭，后台仍可完成。无匹配、播放能力不足、协议出错、worker 异常退出或总时限（默认 30 分钟，可用 `ANIM_REVIEW_TIMEOUT_MS` 覆盖）耗尽，均返回 `pending` 和原因；报错会标出具体缺漏的 `blind` / `verify` 字段或截尾 `stderr`。解决后用新 UUID 复审。影片内容或请求参数改变也要换 UUID。

## 接单程序约定

`command` 使用可执行文件绝对路径，`args` 为固定参数；通过 [spawn-cmd.mjs](spawn-cmd.mjs) 启动，支持 Windows 下 `.exe` 与 `.cmd`/`.bat` 包装脚本（不经 `shell: true` 展开）。两阶段的输入均为 stdin 中一个 UTF-8 JSON 对象（`ANIM_REVIEW_ACTIVE=1` 强制注入且不可被 `peer.env` 覆盖）。程序以退出码 0 和 stdout 中的单个非数组 JSON 对象作答。每次派单在系统临时目录提供匿名的 `candidate.mp4`。MCP 身份和创作会话不通过请求传递。CLI 若默认加载团队记忆或全局插件，适配器须使用单独的评审配置。所选 CLI 服务须获准接收候选素材。

- **blind** 只收到候选、哈希、时长、音轨情况、受众、媒体工具链、固定指令和返回结构。完整观看和分轨复核后填写实际 CLI 版本、模型、会话、播放方法和带秒数的观察。无法感知时回 `{"status":"pending","reason":"具体缺失项"}`。
- **verify** 在盲看返回已封存后启动。输入附带原始盲看记录、当前任务的分镜和事实表（缺失为 null）。回复中 `checks` 的四个键为 `question`、`causality`、`mapping`、`conclusion`，各项都要有状态和有效时间码。任何一项 `revise` 即打回，有待核对项则为 `pending`，四项通过才是叙事 `pass`。
- 适配器可直接登记支持 stdin 提示、stdout 纯 JSON 结果的 CLI，也可登记一个小包装程序，在内部启动另一套 CLI 并接它的播放工具。例如具备 `exec --ephemeral --skip-git-repo-check --sandbox read-only -` 的 CLI 在配置真实声画通道后，即可接入互审（不可与创作者同 `runtime`）。
- `out/_harness-reviews/<UUID>/` 存放派单（`job.json` / `worker.json`）、封存的 `blind.json` 和最终 `result.json`。正式评审报告引用此 UUID 和候选 SHA-256。再次查询已判定任务会复核候选哈希。工具校验记录和媒体身份，实际感知能力由接单端保证。

## 离线验收

`node tools/mcp/aianim/fixtures/review-contract.mjs`（CI 清单中的 `unit:mcp-review`）使用 FFmpeg 生成一秒带声片，在临时注册表中启动多角色测试进程。覆盖三模式 `initialize`/`tools/list` 隔离、并发重试、自审与同媒体工具排除、缺音频能力、无效回复/非零退出 `stderr`、`worker` 死 PID 探测、Windows `.cmd` / 含空格路径 / 大小写任务路径、SQLite `WAL` 与 `order_events` 流水、叙事打回与文件变更失效。测试适配器只用于协议验收。
