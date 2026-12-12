# 绘图 API 参考

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

查询全屏 shader、Canvas2D 文字层与矢量批的接口、默认值和使用边界。

适用范围：legacy WebGL2 引擎，以及 Remotion EngineBridge 内执行同一场景代码的部分。本文数值均为当前实现的默认值；坐标、线性颜色与 alpha 合成统一见 [渲染管线](../specs/rendering-pipeline.md)。

## 选用入口

| 要画什么 | 接口 | 提交方式 |
|---|---|---|
| 全屏程序化图案 | `Pass`，从 [gl.js](../../src/core/gl.js) 导入 | `pass.render(gl, ctx.out, f.t, f.dt)` |
| 字形与 Canvas2D 图形 | `ctx.text`、`ctx.type` | 每帧 clear，绘制后 upload |
| 线、描边与填充面 | `ctx.lines`，类型为 `LineBatch` | begin，添加图元，flush |
| 已有图像或离屏结果 | `ctx.comp` | 见 [Compositor 接口](../specs/rendering-pipeline.md#compositor-图层接口) |

这些对象应在 setup 阶段准备、每帧复用。场景绘图使用自己的 `ctx.text / ctx.type`，不能用引擎 HUD 的文字层，也不能跨 Canvas 共享 `TextKit`。

## 调色板与工具函数

`ctx.P` 来自 [palette.js](../../src/core/palette.js) 的调色板对象。取色与缩放接口如下；颜色空间和 Canvas 转换的统一约定见 [渲染管线](../specs/rendering-pipeline.md#线性光与输出编码)。

| 入口 | 返回与约束 |
|---|---|
| `P[name]` | 名称对应的线性 RGB 数组，如 `P.signal` |
| `P.css(name, alpha=1)` | 名称对应的 CSS 色字符串；例如 `P.css('signal', 0.6)`；名称不存在时抛错 |
| `P.dim(name, k)` | 将该颜色各 RGB 分量乘 k，返回新数组；k 小于 1 变暗，大于 1 增亮，必须使用已有颜色名 |

`ctx.util` 暴露 [util.js](../../src/core/util.js) 的全部导出，`ctx.rng` 是其中 rng 的便捷引用。以下按绘图任务索引，随机与帧号的使用约束见 [确定性契约](../specs/determinism.md)。

| 任务 | 可用入口 |
|---|---|
| 夹取、插值与映射 | `clamp / sat / lerp / mix / invLerp / remap / smoothstep` |
| 时间曲线与解析落位 | `prog / keys / ease / spring` |
| 周期、往复与衰减脉冲 | `cycle / pingPong / pulse / hit / window01` |
| 稳定随机与连续噪声 | `rng / rngArray / hash1/2/3 / noise1/2/3 / fbm1/2` |
| 旋转、距离与沿折线路径 | `rot2 / dist2 / polylineLengths / pointAtLength` |
| 程序化颜色与颜色运算 | `hsv / mixColor / scaleColor / hexToLinear / css / srgbToLinear / linearToSrgb` |
| 帧号、栅格与读数格式 | `frameIdx / scaleGrid / pad / timecode / bar` |

## Pass：全屏 shader

```js
import { Pass } from '../../../src/core/gl.js';

// 场景 setup(ctx) 内创建一次
this.bg = new Pass(ctx.gl, `
  uniform vec3 ink;
  void main() { fragColor = vec4(ink, 1.0); }
`, { ink: ctx.P.ink }, { blend: false });

// 场景 render(ctx) 内更新并绘制
this.bg.set({ ink: ctx.P.ink });
this.bg.render(ctx.gl, ctx.out, ctx.f.t, ctx.f.dt);
```

### 构造、更新与缓存

`new Pass(gl, fragmentSource, uniforms={}, opts={})`：

| 入口 | 行为 |
|---|---|
| `pass.u.name.value = value` | 更新已有 uniform |
| `pass.set({ name: value })` | 批量更新；尚未存在的 uniform 会加入 JS 表 |
| `pass.declare(name, value)` | 显式加入 uniform 初值 |
| `pass.render(gl, target=null, time=0, dt=1/60)` | 编译尚未编译的程序、设置 uniform 并绘制；null 目标为画布 |
| `opts.key` | 默认由片段源码哈希生成；缓存还会比较最终源码，相同 key 且源码相同才复用，源码不同会删除旧程序并重新编译 |
| `opts.palette` | 默认使用 `gl.palette`，再回落全局调色板；可给带 `glsl()` 的调色板或 GLSL 字符串 |
| `opts.jitter` | 默认 true；重采样已有画面的 Pass 应显式 false，避免重复施加子像素偏移 |
| `opts.blend` / `pass.blendFn` | 混合方式见 [管线规格](../specs/rendering-pipeline.md#pass-与线段批的混合边界) |

独立 shader 应使用独立 key，避免不同 Pass 持有同 key 的不同程序版本。

### 可 seek 的噪声背景示例

以下场景只由传入时间驱动，参数为演示取值。布局坐标使用逻辑像素；颜色由当前调色板常量提供。

```js
import { Pass } from '../../../src/core/gl.js';

export default {
  id: 'noise-background',
  setup(ctx) {
    this.bg = new Pass(ctx.gl, `
      uniform float speed;
      void main() {
        vec2 p = (FRAG_PX - 0.5 * RES_LOGICAL) / RES_LOGICAL.y;
        float n = fbm(p * 3.0 + vec2(t * speed, -t * speed * 0.6));
        vec3 col = mix(C_INK, C_INK2, smoothstep(0.25, 0.8, n));
        col += C_SIGNAL * 0.06 * exp(-9.0 * dot(p, p));
        fragColor = vec4(col, 1.0);
      }
    `, { speed: 0.08 }, { key: 'noise_background', blend: false });
  },
  render(ctx) {
    this.bg.render(ctx.gl, ctx.out, ctx.f.t, ctx.f.dt);
  },
};
```

### Uniform 值类型

| JS 值 | 上传方式 |
|---|---|
| 有限 number | float |
| boolean | int，值为 0 或 1 |
| 长度 2 / 3 / 4 的数组或 Float32Array | vec2 / vec3 / vec4 |
| 长度 9 / 16 的数组或 Float32Array | mat3 / mat4，非转置 |
| 长度大于 16 的数组或 Float32Array | float 数组 |
| RT、Layer2D、`tex(handle)` 包装对象 | sampler2D，按 uniform 表顺序分配纹理单元 |

长度不在上述分支内的数组不会上传；例如需要传 6 个数时应拆成两个 vec3。GLSL 中不存在或被优化掉的 uniform 会跳过。值为 undefined 或非有限 number 时会警告并跳过上传，不应依赖其残留值。

### 已注入的 GLSL 名称

最终源码由版本、精度声明、调色板常量、`GLSL_COMMON` 与调用方片段组成。不要重新声明以下接口：

| 名称 | 含义 |
|---|---|
| `vUv`、`fragColor` | 输入 UV 与片元输出 |
| `t`、`dt` | 本次 render 传入的时间与步长 |
| `res`、`RES_LOGICAL`、`PX_SCALE`、`FRAG_PX` | 物理尺寸、逻辑尺寸、倍率与逻辑像素宏 |
| `PI`、`TAU` | 圆周常量 |
| `C_*`、`C_*_SRGB` | 调色板的线性值与显示值；具体常量由当前调色板生成 |

常用函数均在 [GLSL_COMMON](../../src/core/gl.js) 中：

| 类别 | 函数 |
|---|---|
| 数值与亮度 | `sat(float/vec3)`、`luma(vec3)`、`uStep(px)` |
| 边缘抗锯齿 | `aaFill(d,aa)`、`aaStroke(d,w,aa)`、`pxLine(d,a,b)` |
| 哈希与噪声 | `hash11/12/13/22/33`、`vnoise(vec2/vec3)`、`fbm(vec2)`、`curl2(p,e)` |
| 2D 距离场 | `sdCircle`、`sdBox`、`sdSegment`、`sdRound`、`sdRing`、`sdTri` |
| 距离场组合 | `smin`、`smax` |
| 3D 基础距离场 | `sdSphere`、`sdBox3`、`sdTorus`、`sdCapsule3` |
| 装饰与颜色 | `hatch(vec2,darkness)`、`engrave`、`heat`、`toSRGB`、`toLinear` |

`pxLine(d,a,b)` 用 `max(fwidth(d),1e-5) * PX_SCALE` 计算宽度尺度，再以 a/b 控制覆盖率过渡，使输出倍率变化时仍保持逻辑线宽的墨水浓度。

引擎关闭硬件 MSAA，shader 应自行处理边缘。基础 `hatch(vec2, ...)` 不提供运动表面的抗锯齿；3D 表面使用 [glsl3d.js](../../src/core/glsl3d.js) 的对应工具。`GLSL_COMMON.sdfNormal()` 当前把四个方向乘同一个距离再相加，结果为零向量，不能用来计算场景法线；raymarch 使用该模块的 `marchNormal()` 或 `marchNormalCD()`。

## Layer2D：Canvas2D 与 GPU 之间的图层

`new Layer2D(gl, w=gl.w, h=gl.h)`；`layer.ctx` 为 Canvas2D 上下文，`layer.type` 为该画布专属的 TextKit。

| 方法 | 行为 |
|---|---|
| `clear()` | 清为透明，同时允许下一次 upload；每帧先调用 |
| `fill(cssColor)` | 以 CSS 色铺满逻辑画布，允许再次 upload |
| `upload()` | 首次分配纹理，以后更新；同一次 clear/fill 之后只上传一次，返回 layer |
| `resize(scale)` | 改物理画布尺寸并设置逻辑坐标变换，重置上传状态与文字缓存 |
| `dispose()` | 释放纹理 |

在常规 Engine 场景中，引擎会在 `render()` 返回后自动合成已 upload 的 `ctx.text`。最小写法：

```js
const { text, type, P, f } = ctx;
text.clear();
type.writeLine('标题', ctx.W / 2, ctx.H / 2, {
  anchor: 'center', size: 96, color: css(P.bone),
  alpha: [0, 1], t: f.lt,
});
text.upload();
```

示例中的 `css` 从 [util.js](../../src/core/util.js) 导入。自己创建的额外 Layer2D 不属于自动提交层，需显式合成。若手动合成 `ctx.text`，当前 Engine 随后仍会再合成一次，半透明内容会重复叠加。

直接调用 `ctx.text.ctx.clearRect()` 不会重置 upload 的短路标记；下一帧仍应使用 `text.clear()`。首次 upload 之前不要采样该纹理。

## TextKit：排版与动画

### 基本排版

| 字段 | 默认值（代码） | 含义 |
|---|---|---|
| `size` | 64 | 逻辑像素；主要排版入口也接受语义字号 `hero/h1/h2/body/label/mono` |
| `weight` | 400 | 数值或 CSS 字重字符串 |
| `italic` | false | 斜体 |
| `family` | `'sans'` | `sans/mono/serif` 逻辑名，或 CSS 字体栈 |
| `tracking` | 0 | 字素之间附加的逻辑像素间距 |
| `align` | `'left'` | write 的整行左 / 中 / 右对齐 |
| `baseline` | `'alphabetic'` | Canvas2D 文字基线 |

风格可以替换逻辑字体栈与语义字号。基础字体栈见 [text.js](../../src/core/text.js) 的 `FAMILIES`，语义字号解析见 [tokens.js](../../src/style/tokens.js)。直接调用 `font(style)` 时应传数值字号；其他主要入口会先归一化语义字号。

| 方法 | 返回与约束 |
|---|---|
| `font(style={})` | CSS font 字符串，并设置 Canvas2D 状态 |
| `measure(text, style={})` | 整串宽度，包含额外 tracking |
| `layout(text, style={})` | `{clusters,cum,x}`；按字素簇拆分，x 为各簇相对横坐标，cum 末项是整行宽度 |
| `write(text,x,y,opts={})` | 返回 this，逐字素绘制一行 |
| `writeLine(text,x,y,opts={})` | `anchor` 默认 left，可为 center/right；转发为 write 的整行 align，返回行宽 |
| `clearCache()` | 清测量和布局缓存；字体或倍率变化后使用 |
| `setFamilies(fonts)` / `setTokens(tokens)` | 更新本实例的字体映射 / 语义字号 token |

`measure()` 的结果为 `ctx.measureText(text).width + max(0, clusters.length-1)*tracking`，其中 clusters 按字素簇分割。`layout()` 中，`cum[i]`（i 小于簇数）是原生前缀累计宽度，保留字体 kerning；`x[i] = cum[i] + i*tracking` 才是该簇的绘制位置。`cum[clusters.length]` 另外计入整行 tracking，因此用 cum 的内部项排字时不能漏掉 tracking。

### write 动画选项

| 字段 | 默认值（代码） | 语义 |
|---|---|---|
| `color` | `css([1,1,1])` | CSS 色或循环使用的 CSS 色数组 |
| `alpha` | 1 | 数值为常量；数组 `[a0,a1]` 按入场进度插值 |
| `blur` | 0 | 数值为常量虚焦；数组 `[b0,b1]` 按位移使用的缓动插值 |
| `stagger` | 0 | 字素间延迟，秒 |
| `staggerDur` | 0.45 | 每字入场时长，秒 |
| `t` | 0 | 调用方提供的动画时间，与 stagger 的时间尺度相同 |
| `from` | `'none'` | `up/down/left/right/scale/none` |
| `dist` | `size * 0.6` | 位移距离；scale 模式的起始比例为 `1 + dist/size` |

只有 `stagger > 0` 或 alpha/blur 为数组时，才计算 `k = clamp((t-i*stagger)/staggerDur,0,1)`；否则进度直接为 1。因此只写 `from: 'up'` 不会自行随时间播放。

位移缓动为 `e = 1-(1-k)^3`。非 none 的 from 会额外乘入 e 作为不透明度；alpha 数组按 k 线性插值，blur 数组按 e 插值。`from: 'up'` 初始位于下方，向上到达目标；`from: 'left'` 初始位于右方，向左到达目标。

虚焦通过逐字设置 Canvas2D `filter = 'blur(Npx)'` 实现；计算出的 blur 值小于 0.05 时不设置 filter，达到阈值且上下文支持 filter 时才启用，每个字绘制后复位为 none。

数值 alpha 与时间无关，`alpha: 0.6` 无须传 t；整行淡入用 `alpha: [0,1], t: f.lt`。当前 seed 选项未参与绘制。空格和换行仍占布局位置，但 write 不负责多行排版。

### 显影、词级高亮与多行

| 方法 | 选项与语义 |
|---|---|
| `reveal(text,x,y,opts)` | progress 必须为有限数并夹到 0..1；mode 默认 wipe，可为 trace/light；direction 默认 right，可为 left/up/down；beam 默认 0.32，须在 (0,1]；bounds 可指定裁切矩形 |
| `karaoke(text,words,x,y,t,opts={})` | words 为 `{w,start,end}[]`，起止为秒，与 t 使用同一时间轴；按顺序拼接 w 必须等于原文，且不拆字素簇 |
| `wrap(text,style={},maxWidth=1200)` | 返回行数组；中文逐字、拉丁按词，保留显式换行，避免避头标点落行首；过宽的单 token 不硬切 |
| `paragraph(text,x,y,style={},opts={})` | wrap 后逐行 write，返回行数；width 默认 1200，lineHeight 默认 `(style.size ?? 40)*1.35` |
| `writeOnPath(text,pts,style={},opts={})` | 沿折线按弧长排字，返回 `[x,y,angle,cluster][]`；pts 使用逻辑像素 |

reveal 的 wipe 按边缘裁切；trace 在横向时留下完整字素；light 只显示移动光束覆盖区域，扫过后消失。裁切状态仅限本次调用。

karaoke 的默认参数：base 为 `css([0.62,0.6,0.57])`，sung 为白色，dim 为 0.35，lead 为 0.25 秒，sweep 为 true。空白与标点同样应保留在 words 中；拼接不匹配时按原文 text 去重，同一 text 只 `console.warn` 一次，不抛异常。

每词在 `t >= start-lead` 时进入高亮状态；词内擦出进度为 `1-(1-clamp((t-start+lead)/max(0.04,end-start),0,1))^3`，0.04 的单位为秒。sweep 的裁切矩形为 `[x0-size, y-size*1.3, wordWidth*progress+size, size*2.6]`，左侧留一个字号的余量以免切掉斜体等伸出部分；x0 为该词起点。

`wordsOf(line,times)` 可按空白切出词骨架并补入 `[start,end]`，时间给少了会警告，未补项使用 0。

paragraph 除 width/lineHeight 外的 opts 也逐行传给 write；每行使用 `{...style,...opts}`，同名选项由 opts 覆盖。因此可直接传入 t、stagger、from、color 等动画与排版选项。

writeOnPath 的 opts：offset 默认 0，tilt 默认 0 弧度，color 默认白，alpha 默认 1；`perChar(cluster,index)` 可返回 `{dy,scale,alpha}`。路径之外的位置夹在端点，调用方应提供有效折线。字形在路径点平移、按切线角加 tilt 旋转后，以 `fillText(cluster,0,size*0.34)` 放置基线；返回的 angle 仅为路径切线角，不含 tilt。

## LineBatch：描边与填充

`new LineBatch(gl, capacity=20000)` 创建批；引擎共享的 `ctx.lines` 容量为 60000。以下默认值来自当前方法签名，宽度、半径、步进均为逻辑像素，角度为弧度，颜色为线性 RGB 或 RGBA。

| 方法 | 用法与默认值 |
|---|---|
| `begin()` | 清写入偏移，开始一批 |
| `seg(ax,ay,bx,by,width=1,color=[1,1,1])` | 胶囊线段 |
| `polyline(pts,width=1,color=[1,1,1],closed=false)` | 折线；pts 是 `[[x,y],...]` |
| `circle(cx,cy,r,width=1,color=[1,1,1],segs=48)` | 折线近似圆 |
| `rect(x,y,w,h,width=1,color=[1,1,1])` | 矩形描边 |
| `tick(x,y,len=8,width=1,color=[1,1,1],angle=0)` | 以 x/y 为中心的一条刻度；十字须画两条 |
| `band(x0,x1,y,h,color=[1,1,1])` | 以 y 为中心、高 h 的水平填充带 |
| `fillRect(x,y,w,h,color=[1,1,1],step=1)` | 用不重叠水平带填充矩形；非正宽高不画 |
| `fillPoly(pts,color=[1,1,1],step=1)` | 偶奇规则扫描线填充，支持单环或多环挖洞 |
| `fillCircle(cx,cy,r,color=[1,1,1],step=1)` | 扫描线填圆 |
| `fillSector(cx,cy,r0,r1,a0,a1,color=[1,1,1],step=1)` | 扇环；r0=0 为实心扇形，0 朝右，π/2 朝下 |
| `flush(target=null)` | 上传并绘制，返回本批图元数；null 画到画布 |
| `dispose()` | 释放缓冲与顶点数组 |

每批顺序是 `begin → 添加图元 → flush`；flush 后再画须重新 begin。未 begin 的图元会丢弃并计入诊断，容量满后追加图元会静默丢弃。填充先于描边，才能保持边缘层次。step 越细，扫描带越多；矩形实现将 step 下限夹到 0.5。

所有段共享引擎的 LineBatch，每段须及时 flush，不能留下未提交数据交给另一段。需要不同层次时可以一帧多次 begin/flush，无须每帧新建实例。

胶囊线段的包围盒在半线宽外增加 1.5 逻辑像素余量以容纳抗锯齿；填充用的 band 不增加这圈余量，避免相邻扫描带重复叠色。CPU 顶点数据采用预分配的 Float32Array：每图元 6 顶点，每顶点 13 个 float。按代码布局计算，capacity=60000 时数据区约 18.72 MB（十进制字节），flush 仅用 bufferSubData 上传实际写入部分；减少图元数也会减少每次上传量。

## 来源

- [旧 ENGINE](../archives/extracted/spec/ENGINE.md)：§3.3 的调色板与工具入口、§4 Pass、§5 Layer2D/TextKit、§6 LineBatch；§4.5 的混合契约集中于渲染管线。
- 核实实现：[gl.js](../../src/core/gl.js)、[text.js](../../src/core/text.js)、[fill.js](../../src/core/fill.js)、[tokens.js](../../src/style/tokens.js)、[engine.js](../../src/core/engine.js)、[palette.js](../../src/core/palette.js)、[util.js](../../src/core/util.js)。
