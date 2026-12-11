# aianim-mcp

通过 MCP 客户端调用 ai-anim 的任务列表、预检、渲染、音频、调度与跨 harness 评审命令。服务器使用 **Node.js ≥ 22.13** 内置模块（含 `node:sqlite`，CI 运行在 Node 24），从脚本自身位置定位仓库；引擎 CLI 子进程在仓库根目录执行，使用 `PATH` 中的 `node`。

## 连接与启动模式

在支持 stdio 的 MCP 客户端中添加以下配置（仓库位置有变化时更新脚本绝对路径）。按启动入口与参数分为三种隔离模式：

| 模式 | 启动参数 | `serverInfo.name` | `initialize.instructions` | 暴露工具 |
|---|---|---|---|---|
| **单人创作**（默认） | `tools/mcp/aianim/server.mjs` | `aianim-mcp` | 不附加 | 引擎 7 项 + 外审 3 项（无 `production_*`） |
| **多端制作** | `tools/mcp/aianim/server.mjs --producer <注册ID>` | `aianim-mcp` | 提示先查 `production_inbox` 并用 `production_report` 回报 | 引擎 7 项 + `review_harnesses`/`review_result` + `production_inbox`/`production_report`（缺 ID 启动即退出 1） |
| **独立调度** | `tools/mcp/aianim/dispatcher-server.mjs` | `aianim-dispatcher` | 仅调度原则 | 仅 `dispatch_roster`、`dispatch_assign`、`dispatch_reassign`、`dispatch_board` |

```json
{
  "mcpServers": {
    "aianim": {
      "command": "node",
      "args": ["<仓库绝对路径>/tools/mcp/aianim/server.mjs"]
    }
  }
}
```

协议版本为 `2024-11-05`。stdin 和 stdout 每行传输一条 UTF-8 JSON-RPC 2.0 消息，服务器诊断使用 stderr。客户端先发送 `initialize` 和 `notifications/initialized`，再调用 `tools/list` 或 `tools/call`。初始化通知无响应，`ping` 返回空对象。

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"still","arguments":{"task":"_style-sampler","times":[1.5]}}}
```

## 引擎工具

从成功响应中读取 `JSON.parse(result.content[0].text)`。任务名允许 ASCII 字母、数字、下划线、点和连字符，首字符不能是点。

| 工具 | 参数 | 返回内容 | 超时 |
| --- | --- | --- | --- |
| `list_tasks` | 无 | 完整任务数组。旧 CLI 回退为含 `tasks`、`raw` 和命令状态的对象 | 5 分钟 |
| `check` | `task` | 命令状态、按行首提取的 `warnings` 和 `errors`、`raw_tail` | 5 分钟 |
| `scene_harness` | `task` | 命令状态、离线版面检查的 `output` | 5 分钟 |
| `still` | `task`、非空非负秒数数组 `times` | 本次渲染期间任务输出目录内新增或更新的 PNG，含绝对路径、字节数及毫秒时间戳，以及 `elapsed_ms` | 10 分钟 |
| `say` | `task` | 命令状态、`output_tail`。引擎会写入任务旁白和时间表 | 15 分钟 |
| `mix` | `task` | 命令状态、`output_tail`。引擎会写入混音音轨 | 15 分钟 |
| `video` | `task`，可选布尔值 `draft` 和正整数 `segments` | 命令状态、`output_tail`，找到成片时带绝对路径 `video_path`。默认草稿、每段 10 秒 | 30 分钟 |

子进程的原始输出合并 stdout 和 stderr，展示上限为 8000 字符，超长时保留开头和结尾。非零退出返回 `isError: true`、`ok: false` 和实际退出码。超时终止进程树并返回 `error: "timeout"`。客户端自身的请求时限也需覆盖预期渲染时长。

## 环境变量

| 变量 | 用途 | 默认值 |
|---|---|---|
| `ANIM_REVIEW_CALLER` | 绑定当前连接的已注册 harness ID（`--producer` 会自动写入） | 未绑定 |
| `ANIM_REVIEW_REGISTRY` | harness 注册清单目录 | `~/.ai-anim/harnesses` |
| `ANIM_REVIEW_ROOT` | 覆盖产物根目录（测试夹具用） | 仓库根目录 |
| `ANIM_REVIEW_TIMEOUT_MS` | 外部盲看+揭盲 worker 超时（毫秒） | `1800000`（30 分钟） |
| `ANIM_DISPATCHER_CMD` | `dispatch-agent.mjs` 启动的调度 CLI 命令（支持 `.cmd`/`.bat`） | `codex` |
| `ANIM_DISPATCHER_TIMEOUT_MS` | `dispatch-agent.mjs` 超时（毫秒） | `600000`（10 分钟） |
| `ANIM_DSH_DIR` / `ANIM_DSH_EXE` / `ANIM_DSH_CLI` | 覆盖 DeepSeek Harness 桌面安装路径 | Windows `%LOCALAPPDATA%\Programs\DeepSeek Harness` |
| `ANIM_WORKBUDDY_DIR` / `ANIM_WORKBUDDY_CLI` | 覆盖 WorkBuddy 桌面安装路径或 CLI 脚本 | Windows `%LOCALAPPDATA%\Programs\WorkBuddy` |

## 跨 harness 评审与调度

- 多 Agent 分工调度见 [制作调度](DISPATCH.md)。
- 跨 CLI 独立评审协议（双轨制下与单 CLI 子代理轨并存，总则见 [外部独立评审](../../../docs/workflow/INDEPENDENT-REVIEW.md)）见 [跨 harness 评审](REVIEW.md)。

## 离线契约回归

运行 `node tools/mcp/aianim/fixtures/review-contract.mjs`（已登记为 `tools/regress-all.mjs --ci` 中的 `unit:mcp-review`）验收三模式 `initialize`/`tools/list` 隔离、`list_tasks`/边界参数、跨 harness 盲看封存与揭盲、Windows `.cmd` / 含空格路径无 `DEP0190` 启动、worker 异常退出即时探测、SQLite `WAL` 模式与 `order_events` 审计流水及桌面路径覆盖逻辑。
