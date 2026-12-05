# aianim-mcp

通过 MCP 客户端调用 ai-anim 的任务列表、预检、渲染和音频命令。服务器使用 Node.js 24 内置模块，从脚本自身的位置定位仓库。子进程在仓库根目录执行，使用 PATH 中的 `node` 和引擎现有的运行环境。

## 连接

在支持 stdio 的 MCP 客户端中添加以下配置。仓库位置有变化时，更新脚本的绝对路径。

```json
{
  "mcpServers": {
    "aianim": {
      "command": "node",
      "args": ["C:/Users/bqj10/Desktop/ai-anim/tools/mcp/aianim/server.mjs"]
    }
  }
}
```

协议版本为 `2024-11-05`。stdin 和 stdout 每行传输一条 UTF-8 JSON-RPC 2.0 消息，服务器诊断使用 stderr。客户端先发送 `initialize` 和 `notifications/initialized`，再调用 `tools/list` 或 `tools/call`。初始化通知无响应，`ping` 返回空对象。

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"still","arguments":{"task":"_style-sampler","times":[1.5]}}}
```

## 工具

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

## 跨 harness 评审

多 Agent 制作使用[独立调度者](DISPATCH.md)。制作端通过 `--producer <注册ID>` 绑定身份，只接收和回报本人的工单。

`review_harnesses` 查看注册表，`review_request` 自动选取或点名独立评审，`review_result` 读取带时间码的盲看笔记和叙事判定。注册、连接身份、两阶段协议和回归命令见 [跨 harness 评审](REVIEW.md)。

## 本地验收

使用 Node.js 24 的临时 stdio 客户端，逐条解析响应并核对请求 ID。已验证语法检查、初始化、初始化通知、工具枚举、ping，以及 `list_tasks`、`still`、`check`、`scene_harness` 的真实调用。`_style-sampler` 的 1.5 秒帧写到 `out/_style-sampler/stills/f_0001.500.png`。`check` 的警告数按规定的行首统计，引擎跳过的审计可在原始输出中查看。

`say`、`mix`、`video` 的真实调用、旧 CLI 文本回退及超时终止路径均待验证。
