# 渲染管线与合成语义

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

说明一帧如何从场景绘制成为可显示、可导出的图像，以及图层交接时必须保持的约束。

适用范围：`src/core/` 的 legacy WebGL2 引擎；Remotion 中经 EngineBridge 执行该引擎的内容也遵守内部绘制语义，但原生 Remotion 组件与最终输出倍率另见 [CLI 参考](../reference/cli.md)。

## 一帧的处理顺序

正常的 `Engine.render(t, opts)` 按以下顺序执行：

1. 按 `start <= t < end` 选择活跃段，按时间线顺序逐段绘制。
2. 每段取独立的 HDR 目标，先清成黑色；按配置绘制共享背景，再调用场景的 `render(ctx)`。
3. 提交该段已上传的 Canvas2D 图层，应用该段的整层变换，处理与前面活跃段的交接。场景必须把画面画进 `ctx.out`；兜底清黑不能代替背景。
4. 对合成结果应用已启用的 `style.view`。它作用于整个合成画面，交叠内容也包含在内。
5. 多子帧模式下，每个子帧独立完成上述绘制，再在线性光下累加、求平均；单子帧直接使用当前合成图。
6. 若 `engine.hud && !preview`，叠加调试 HUD。
7. 执行后处理，写入 `outRT`。
8. 若开启引擎字幕，在后处理之后叠加字幕。
9. `toScreen !== false` 时把结果编码为 sRGB 并显示；导出使用对应的回读接口。

HUD 会参与后处理。引擎字幕是独立的信息层，不参与泛光、颗粒与色差。场景文字属于场景内容，会随场景一起合成和后处理。

运动模糊是在后处理之前求平均，后处理不会给每个子帧各跑一次。累加 shader 对每个子帧像素检查 RGB：任一分量为 NaN、±Inf 或绝对值超过 `5e4` 时，将该像素的整个 RGB 置零后再累加。该过滤只属于多子帧累加路径；单子帧直接合成不经过它，因此两条路径可能呈现不同的异常画面。采样契约见 [运动模糊与采样](sampling.md)。

## 段间交接

**默认转场是 `push`。** 未指定 `transition` 时，`resolveTransitionMode()` 返回 `push`；需要交叉溶解必须显式写 `transition: 'mix'`。`mixTo()` 是可调用的混图工具，不能据此推断它是默认转场。

普通交接分支是否由引擎处理，取决于 `item.handlesTransition ?? scene.handlesTransition`：

| 条件 | 处理语义 |
|---|---|
| 没有前一活跃段 | 直接使用本段画面 |
| 有交叠且未声明自行处理 | 按本段的转场模式处理；默认推出旧画面 |
| 有交叠且声明 `handlesTransition: true` | 场景负责交接和整帧背景 |
| 显式 `transition: 'mix'` 且由引擎处理 | `under` 到本段画面按 `tin` 插值 |
| 显式 `transition: 'none'` 且由引擎处理 | 使用本段画面，不混合前段 |

时间线上的 `transition` 优先于场景对象上的同名字段；未知模式会抛错。可用模式由 [trans.js](../../src/core/trans.js) 的 `TRANSITION_MODES` 定义。`relay` 有独立的位姿混合和画面换手分支，即使场景自行处理普通转场，引擎仍可接管 relay 换手；其条件与场景字段见 [场景与时间线](scene-and-timeline.md)。

`ctx.under` 是同一采样时刻、前面活跃段已经合成出的 HDR 画面，不是前一个视频帧，也不是上一次 `render()` 的结果。时间线上显式 `handlesTransition: false` 时不向本段传入它。自行转场的场景仍须铺满背景，可以声明 `world: 'auto'` 使用任务共享背景。

`tin` 是本段在交叠窗中的入场进度；`tout` 是后一活跃段压进来的进度。它们不等同于普通段内进度，完整时间语义见 [场景与时间线](scene-and-timeline.md)。

## 坐标、尺寸与纹理方向

| 对象 | 单位与方向 |
|---|---|
| `gl.w / gl.h`、场景布局、Canvas2D | 逻辑像素，原点左上，y 向下 |
| `gl.pw / gl.ph`、RT 尺寸 | 物理像素；由逻辑尺寸乘输出倍率并取整 |
| `gl.scale` | 输出倍率；legacy 在物理分辨率上重新栅格化 |
| `gl_FragCoord` | 物理像素，y 向上 |
| `FRAG_PX` | `gl_FragCoord.xy / PX_SCALE`，逻辑像素，y 仍向上 |
| `vUv` | 归一化纹理坐标，y 向上 |
| `RES_LOGICAL` / `res` | 分别是逻辑尺寸 / 物理输出尺寸 |

要让 shader 像素坐标和 JS 布局对齐，用 `p = FRAG_PX` 后再做 `p.y = RES_LOGICAL.y - p.y`。`uStep(px)` 把逻辑像素步长换为 UV 步长。

`Layer2D` 的 Canvas2D 已设置倍率变换，绘制时继续用逻辑像素。上传关闭 `UNPACK_FLIP_Y_WEBGL`；`Compositor.draw()` 负责相应的纹理翻转，调用方不要再翻一次。后处理的位移与锚点采用不同单位，按 [后处理参数](../reference/post-params.md) 查表。

## 线性光与输出编码

场景、段间合成、运动模糊与后处理在**线性光**下运算。默认 RT 使用 `RGBA16F`；最终 `outRT` 使用 `RGBA8`，存储内容仍是线性值，存储格式本身不代表已经编码成 sRGB。

- 调色板 `P` 的 RGB 是线性值，可以直接供线段批和 shader 使用，也允许 HDR 分量大于 1。
- Canvas2D 接受 CSS 显示色。用 `css(P.bone)` 等转换线性色，不要直接把线性分量拼成 CSS 颜色。
- `Layer2D` 上传到 `SRGB8_ALPHA8`，采样时由硬件解码回线性光。
- 屏幕路径在 `gl.blitPass` 调用 `toSRGB()`；RGBA 导出路径在 `engine.readPixels()` 做同样的显示编码。
- `engine.readLinearPixels()` 只用于检查线性值，不应直接拿来保存普通图片。
- `engine.readNV12()` 在显示编码后生成 BT.709 limited NV12，供 legacy 视频推流使用。

不要在场景 shader 末尾提前调用 `toSRGB()`：那会把显示值重新当作线性值参与后续合成，并在输出时再编码一次。

## Pass 与线段批的混合边界

`Pass` 的默认 `blend: true` 使用直通 alpha：RGB 按 `SRC_ALPHA, ONE_MINUS_SRC_ALPHA` 混合。写背景或需要完全覆盖目标的处理级应使用 `{ blend: false }`，否则旧目标内容会参与结果。

`pass.blendFn = 'add'` 是纯加法，`'max'` 取分量最大值；这些分支要求 `pass.blend = true`，主要供累加与误差处理使用。它们和 `Compositor.draw()` 的图层混合模式属于不同入口。

`LineBatch` 的片元输出已经乘过 alpha，使用 `ONE, ONE_MINUS_SRC_ALPHA` 混合。线段颜色的第四分量是真实不透明度，不能用压低 RGB 代替半透明。

## Compositor 图层接口

`comp.draw(gl, source, target, opts)` 先快照目标，再读取快照与源图层，最后写回目标，避免同时采样当前 framebuffer 附件。自定义 Pass 也不得把同一纹理同时作为输入与输出。快照用的 work/alt 交替使用；它们与内部 sink 在各自被使用时检查物理输出尺寸，不匹配就释放并重建。

| `opts` | 默认值（代码） | 含义 |
|---|---|---|
| `mode` | `'normal'` | 下表的字符串或数字编号；未知字符串回落为 normal |
| `opacity` | `1` | 源 alpha 的乘子，合成时夹到 0..1 |
| `tint` | `[1,1,1]` | 源线性 RGB 的乘子 |
| `rect` | `[0,0,gl.w,gl.h]` | 目标矩形 `[x,y,w,h]`，逻辑像素，y 向下 |
| `uvRect` | `[0,0,1,1]` | 源采样区域 `[u0,v0,du,dv]` |
| `premult` | `false` | 源 RGB 是否已经乘过 alpha；为 true 时先除回直通色 |

`Layer2D` 最终提供直通 alpha 的 `SRGB8_ALPHA8` 纹理，合成时使用 `premult: false`。当前优先由 [`CanvasUploader`](../../src/core/canvas-upload.js) 保留预乘像素上传到 `RGBA8` 中转纹理，再在 GPU 上转换为该最终纹理；首次使用会与浏览器原生上传路径作字节校准，失败时回退直接上传。不能把内部中转步骤的预乘设置当成最终纹理的 alpha 表示。外部纹理仍须按实际 alpha 表示选择。

下表中 `d` 是目标 RGB，`s` 是已乘 tint 的直通源 RGB，`a = clamp(sourceAlpha * opacity, 0, 1)`。输出 alpha 为 1，`rect` 外保留原目标。

| 模式 / 编号 | RGB 公式 |
|---|---|
| `normal` / 0 | `mix(d, s, a)` |
| `add` / 1 | `d + s*a` |
| `screen` / 2 | `1 - (1-d)*(1-s*a)` |
| `multiply` / 3 | `d * mix(1, s, a)` |
| `max` / 4 | `max(d, s*a)` |
| `min` / 5 | `min(d, mix(1, s, a))` |
| `overlay` / 6 | 以目标分量 0.5 为界，分别算 `2*d*s` 或 `1-2*(1-d)*(1-s)`，再按 a 与 d 插值 |

辅助方法：

| 方法 | 语义 |
|---|---|
| `blitBack(gl, from, target)` | 整幅覆盖拷贝；`from === target` 时不执行 |
| `copyOver(gl, source, target, opacity=1)` | 把 RGB 作为直通色按 opacity 混入目标；它不是无条件覆盖，也不会先清目标 |
| `mixTo(gl, a, b, k, target)` | RGB 插值；k=0 取 a，k=1 取 b |

用 `copyOver(..., 1/n)` 求平均时，目标必须先清零；否则会把旧内容带进平均值。把结果用于下一次采样前，也要确保目标不是当前输入纹理。

## 后处理顺序与参数来源

泛光金字塔当前为 4 级：首级宽高分别取物理尺寸右移一位并至少为 1，后续逐级同样减半。halation 从首级亮部图另走一支，先乘 `[1.0,0.34,0.16]` 染色，再以 `bloomRadius*2` 模糊；合成时还会乘偏红的 `[1.0,0.42,0.22]`。泛光自最小级向上合并，各级累加系数为 `0.75`。Post 在物理尺寸变化时释放并重建这条链。以上数值为 legacy Post 的代码配置，Bridge 内调用同一实现时亦适用。

亮部提取、泛光金字塔与偏红的 halation 先生成并叠回场景，之后才执行最终采样和调色。最终级的顺序固定为：

`weave → pixel → zoom/shake → 模糊或色差 → exposure → tonemap/shoulder → invert → saturation → contrast → lift → tint → vignette → flicker → scratch → flash → fade → grain → dither`

`blur` 或 `radialBlur` 生效时，色差分支不会执行；`tonemap` 选择 AgX 或 ACES 时，`shoulder` 不会执行。参数默认值、fade 淡入写法与所有单位统一见 [后处理参数](../reference/post-params.md)。

后处理是全帧一组参数，不对每段单独处理后再混图。无 preset 时，每个活跃段依次执行：

```text
当前累计 post → 本段 render 返回值 → style.post → 本段 item.post
```

累计起点为 `DEFAULT_POST`。同名字段由右侧覆盖，因此普通参数里段级 `post` 优先于场景返回值；交叠时后绘制段继续覆盖累计值，未覆盖字段可以沿用前一活跃段的值。各对象按字段浅合并，数组整体替换。

启用 preset 时，先按上述方式得到 base，再以 preset 参数覆盖 base，最后将本段场景返回的显式字段覆盖回来。preset 名称的选择顺序为场景返回值、段级 `post`、风格 `post`。这是独立的优先级分支，不能套用普通参数的“段级最高”。开发预览的 `livePost` 最后覆盖，不是常规导出配置。

多子帧时只挑选其中一份 post，在平均图上执行一次；当前实现选择采样偏移最接近 `0.125` 的子帧参数，不会对参数求平均。需要跨切点一致的调色，应在风格或时间线里给出稳定的共同基线。

## 来源

- [旧 ENGINE](../archives/extracted/spec/ENGINE.md)：§2 渲染管线、§4.5 混合、§7 图层合成、§8 后处理执行与色彩语义；§7.5 的操作见[视频图层指南](../guides/video-plate.md)。
- 核实实现：[engine.js](../../src/core/engine.js)、[gl.js](../../src/core/gl.js)、[post.js](../../src/core/post.js)、[post-presets.js](../../src/core/post-presets.js)、[trans.js](../../src/core/trans.js)。
