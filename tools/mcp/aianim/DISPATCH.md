# 制作调度

独立调度会话接收用户授权的项目目标，决定怎样拆分、指派给谁、需要什么交付。每张工单有唯一执行端。参与者由本地注册目录（`~/.ai-anim/harnesses` 或 `ANIM_REVIEW_REGISTRY`）动态决定（例如可登记本机 Codex、DeepSeek Harness 或 WorkBuddy 等任意已注册身份）。调度者通过单独的 MCP 入口工作。

> 完整交付规范与单/多 CLI 双轨评审口径见 [外部独立评审](../../../docs/workflow/INDEPENDENT-REVIEW.md) 与 [跨 harness 评审](REVIEW.md)。

## 启动调度者

从仓库根目录运行下列命令。引号内写目标、项目名和本阶段允许的工作。每次启动新的只读 CLI 会话（默认调用 `codex`，可通过 `ANIM_DISPATCHER_CMD` 覆盖命令、通过 `ANIM_DISPATCHER_TIMEOUT_MS` 覆盖超时，默认 10 分钟；Windows 下经 [spawn-cmd.mjs](spawn-cmd.mjs) 无 `DEP0190` 安全启动 `.exe`/`.cmd`/`.bat` 且支持含空格路径）；任务状态持久化，下一次可以继续查看和改派。

```sh
node tools/mcp/aianim/dispatch-agent.mjs my-film "查看工单，汇总阻塞原因"
```

其他调度客户端也可以用 stdio 启动 `node tools/mcp/aianim/dispatcher-server.mjs`（需 Node.js ≥ 22.13）。该服务只提供 `dispatch_roster`、`dispatch_assign`、`dispatch_reassign`、`dispatch_board`。创建工单时填写项目、工单 ID、执行人、工作说明和验收交付物。给多个执行端分工时分别建单。调度者只在用户授权的阶段派单，风格帧、草稿和正式出片的确认点继续按仓库规章执行。

命令行调度会话读取指定项目的工单快照和注册名单，返回结构化的分工计划。本地调度程序核对执行人、工单和版本（`reassign` 须携带正整数 `revision`），在一个事务内写入整批操作；任一项无效则显式 `ROLLBACK`。只读查询使用空操作列表。

## 制作端

每个客户端连接 `node tools/mcp/aianim/server.mjs --producer <本端注册ID>`（必须携带注册 ID，缺省参数会在启动时立即退出码 1）。任务开始时及交付后读取 `production_inbox`；此工具只返回派给自己的工单。用 `production_report` 回报：

- `running` 表示已开工。
- `blocked` 附具体缺失项，交给调度者处理依赖或改派。
- `done` 附交付物或路径和验证结果。

每次回报携带收件箱的最新 `revision`。并发更新会拒绝过期版本。改派后只有新执行者可以更新工单。多次提交同一初始工单不会重复建单。两个 MCP 端点分别校验工具调用；制作端无法创建、领取别人的工单、转派或指定外审，调度端无法渲染或代报交付。

工单存放在 `out/_production/board.sqlite`（启用 `PRAGMA journal_mode=WAL` 降低多端读写锁竞争）。`orders` 表记录 `created_at` / `updated_at`，每次 `assign` / `report` / `reassign` 均追加写入 `order_events` 审计流水；调度者调用 `dispatch_board` 时每个工单自动附带完整 `events` 列表，改派后仍保留之前的 `blocked` 记录。已获制作指派的运行时及媒体工具链会从该项目后续外审候选中排除。

## 桌面客户端适配（可选）

`desktop-harness.mjs` 提供了面向 Windows 桌面版 DeepSeek Harness（`dsh headless -`）与 WorkBuddy（CodeBuddy 非交互入口）的默认路径探测封装：

- `node tools/mcp/aianim/desktop-harness.mjs version deepseek-harness` / `workbuddy`：检查本地可执行路径；把 `version` 改为 `register` 可写入注册表。
- 若桌面安装不在默认 `%LOCALAPPDATA%\Programs` 下，可用环境变量 `ANIM_DSH_DIR` / `ANIM_DSH_EXE` / `ANIM_DSH_CLI` 或 `ANIM_WORKBUDDY_DIR` / `ANIM_WORKBUDDY_CLI` 覆盖；其他外部 CLI 适配器请直接用 `node tools/mcp/aianim/review-registry.mjs register <manifest.json>` 登记。
- 这类桌面适配器初始登记为 `video: false`、`audio: false`，可先作为制作身份接工单；只有完成独立声画核对并实测过线后，才可将对应能力改标为可用。
