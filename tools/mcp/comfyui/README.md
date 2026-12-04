# comfyui-mcp

用 Node.js 24 启动本机 ComfyUI 的 MCP stdio 服务。客户端将 `command` 设为 `node`，将 `args` 设为只含 `tools/mcp/comfyui/server.mjs` 绝对路径的数组。每行传输一条 JSON-RPC 2.0 消息，协议版本为 `2024-11-05`。工具结果位于 `result.content[0].text`，其内容为 JSON 字符串。

服务默认连接 `http://127.0.0.1:8188`，从 `C:\AI\ComfyUI\user\default\workflows` 读取工作流，从 `C:\AI\ComfyUI\output` 读取生成文件的大小；可通过环境变量 `COMFYUI_URL`、`COMFYUI_WORKFLOWS`、`COMFYUI_OUTPUT` 分别覆盖默认地址、工作流目录与输出目录。

| 工具 | 用法 |
| --- | --- |
| `comfyui_status` | 查询运行状态、版本和显存，显存单位为 MiB。 |
| `list_workflows` | 列出已保存工作流的文件名、绝对路径、格式及字节数。 |
| `generate_image` | 必填 `prompt`。默认加载并转换 `SDXL_T2I_batch4`，可用 `negative`、`width`、`height`、`batch_size`、`seed`、`steps`、`cfg`、`sampler`、`scheduler`、`checkpoint` 覆盖参数。省略种子时生成随机种子。 |
| `convert_workflow` | `workflow` 接受已保存工作流的文件名、无扩展名的名称或绝对路径，返回 API 图和警告。 |
| `free_vram` | 请求 ComfyUI 卸载模型并释放显存。 |

`generate_image.workflow` 也接受本目录 `fixtures` 下 API JSON 的绝对路径。每两秒轮询一次历史记录，最长等待 600 秒。成功时返回图片路径、字节数、实际参数、耗时和任务 ID。默认在任务结束后请求释放显存；传入 `free_after: false` 可保留模型，稍后调用 `free_vram`。

尺寸和批量覆盖依赖 `EmptyLatentImage`。SDXL I2I 使用工作流保存的输入图和缩放设置。H3 工作流可用 `convert_workflow` 展开为 API 图，视频渲染待验证。未知节点会按输入名推断控件顺序，并将警告写入 stderr。

在仓库根目录运行以下命令可复现真实出图验收。第二条会提交一次 1024×1024、20 步的 SDXL 单图任务，核对磁盘 PNG，并调用 `free_vram`。

```powershell
node tools/mcp/comfyui/workflow-to-api.mjs "C:\AI\ComfyUI\user\default\workflows\SDXL_T2I_batch4.json" tools/mcp/comfyui/fixtures/sdxl_t2i.api.json
node tools/mcp/comfyui/fixtures/acceptance.mjs
```
