# 架构决策记录

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

本目录存放架构决策记录：说明当时为什么这么定。一个决策一篇，按 `NNNN-短名.md` 命名，写明状态、背景、决定、后果和来源，起草时参照 `TEMPLATE.md`。决定产生的长期规则写到对应的规格或流程文档里，再链回这里。

## 决策索引

| 编号 | 决定 | 状态 |
|---|---|---|
| 0001 | [采用 Remotion，保留 legacy 回退](0001-remotion-with-legacy-fallback.md) | 已采用 |
| 0002 | [统一登记表与绝对切点量化](0002-task-registry-and-cut-quantization.md) | 已采用 |
| 0003 | [签名分块缓存与验收后原子发布](0003-signed-cache-and-atomic-publish.md) | 已采用 |
| 0004 | [验收覆盖真实出片路径，判据必须证明自己会失败](0004-verify-the-real-render-path.md) | 已采用 |
| 0005 | [线性空间合成与预乘边界](0005-linear-space-compositing.md) | 已采用 |
| 0006 | [Three.js 以独立 GL 上下文作为引擎图层](0006-threejs-separate-gl-context.md) | 已采用 |
| 0007 | [relay 逐子帧纯函数位姿](0007-relay-pure-pose.md) | 已采用 |
| 0008 | [NV12 出片与回读优化，按实际瓶颈决定](0008-nv12-readback.md) | 已采用 |
| 0009 | [按 bit / aigen 分档评估注意力曲线](0009-attention-dual-profiles.md) | 已采用（档位元数据保留；主仓评分已迁出） |
| 0010 | [整片介质属于风格层，默认关闭](0010-film-medium-in-style-layer.md) | 已采用 |
| 0011 | [规则优先成为代码，文字保留决策与陷阱](0011-rules-as-code.md) | 已采用 |
| 0012 | [冻结低收益基建，优先独立质检包与互动影片实验](0012-freeze-low-value-infra.md) | 已采用 |
| 0013 | [唯一待办账本与归档制度](0013-backlog-and-archive-policy.md) | 已采用 |

新增决策时，编号取现有最大编号加一，并在上表补一行。
