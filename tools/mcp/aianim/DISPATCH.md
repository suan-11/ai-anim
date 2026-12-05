# 制作调度

独立调度会话接收用户授权的项目目标，决定怎样拆分、指派给谁、需要什么交付。每张工单有唯一执行端。三个制作端的本机身份是 `codex-studio`、`deepseek-harness` 和 `workbuddy`。调度者通过单独的 MCP 入口工作。

## 启动调度者

从仓库根目录运行下列命令。引号内写目标、项目名和本阶段允许的工作。每次启动新的只读 Codex 会话；任务状态持久化，下一次可以继续查看和改派。

```powershell
node tools/mcp/aianim/dispatch-agent.mjs my-film "查看工单，汇总阻塞原因"
```

其他调度客户端也可以用 stdio 启动 `node tools/mcp/aianim/dispatcher-server.mjs`。该服务只提供 `dispatch_roster`、`dispatch_assign`、`dispatch_reassign`、`dispatch_board`。创建工单时填写项目、工单 ID、执行人、工作说明和验收交付物。给多个执行端分工时分别建单。调度者只在用户授权的阶段派单，风格帧、草稿和正式出片的确认点继续按仓库规章执行。

命令行调度会话读取指定项目的工单快照和注册名单，返回结构化的分工计划。本地调度程序核对执行人、工单和版本，在一个事务内写入整批操作。任一项无效则整批回滚。只读查询使用空操作列表。

## 制作端

每个客户端连接 `node tools/mcp/aianim/server.mjs --producer <本端注册ID>`。任务开始时及交付后读取 `production_inbox`；此工具只返回派给自己的工单。用 `production_report` 回报：

- `running` 表示已开工。
- `blocked` 附具体缺失项，交给调度者处理依赖或改派。
- `done` 附交付物或路径和验证结果。

每次回报携带收件箱的最新 `revision`。并发更新会拒绝过期版本。改派后只有新执行者可以更新工单。多次提交同一初始工单不会重复建单。两个 MCP 端点分别校验工具调用；制作端无法创建、领取别人的工单、转派或指定外审，调度端无法渲染或代报交付。

工单存放在 `out/_production/board.sqlite`。派单写入收件箱，活动制作 Agent 在下一次读取时接单；离线客户端的工单保留。本机端点依赖可信启动配置，不同客户端应分别配置身份。已获制作指派的运行时及媒体工具链会从该项目后续外审候选中排除。

## 本机发行版

DeepSeek Harness 桌面版自带 `dsh headless -`；WorkBuddy 桌面版自带 CodeBuddy 的非交互入口。可用 `node tools/mcp/aianim/desktop-harness.mjs version deepseek-harness` 或 `version workbuddy` 核实。如需在另一台 Windows 机器登记，将 `version` 改为 `register`。两个身份可接制作工单。外审的连续视频和直接听音能力初始均为未验证；本机测试时，DeepSeek 的隔离 profile 缺少模型凭据，WorkBuddy 的非交互入口要求登录。完成真实声画复核后再更新注册清单。
