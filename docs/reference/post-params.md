# 后处理参数参考

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

查询场景返回对象、时间线段 post 与风格 post 可使用的参数和代码默认值。

适用范围：legacy 的 `Post`，以及 Remotion EngineBridge 调用的同一后处理链。原生 Remotion 组件不自动应用此表。默认值来自 [DEFAULT_POST](../../src/core/post.js)，实际效果还取决于风格、场景与段级覆盖；覆盖顺序和固定执行顺序见 [渲染管线](../specs/rendering-pipeline.md#后处理顺序与参数来源)。

## 曝光与调色

| 参数 | 类型 | 默认值（代码） | 语义 |
|---|---|---|---|
| `exposure` | number | 1 | 线性曝光乘子，0 为零输入，2 为输入翻倍 |
| `shoulder` | number | 0.92 | 软肩起点；超过该值的分量以指数曲线压缩。只在 tonemap 为 off 时使用 |
| `tonemap` | `'off'/'agx'/'aces'` | `'off'` | off 用 shoulder，其他两种分别使用 AgX 或 ACES 拟合；未知值当前回落到 off 分支 |
| `invert` | number | 0 | 原色与 `1-c` 的插值量；1 完全反相 |
| `saturation` | number | 1 | 围绕 Rec.709 亮度插值；0 灰度，1 原饱和度 |
| `contrast` | number | 1 | 围绕线性中灰 0.18 缩放 |
| `lift` | number | 0 | 对比处理后的非负 RGB 上直接加值 |
| `tint` | number[3] | `[1,1,1]` | 线性 RGB 乘子 |
| `vignette` | number | 0.25 | 按距锚点半径压暗，0 关闭；不是“四角一定全黑”的开关 |
| `flash` | number | 0 | 调色后直接加到 RGB 的白量 |
| `fade` | number | 0 | 黑掉的比例，执行 `c *= 1-fade`；0 正常，1 将当前 RGB 乘成零 |

**fade 是黑掉的量。开场从黑淡入应写 `1 - prog(...)`。**

```js
import { prog } from '../../../src/core/util.js';

// 场景 render(ctx) 的返回对象
return { fade: 1 - prog(ctx.f.lt, 0, 1) };
```

这里的 0 和 1 是段内的开始、结束时刻，单位为秒。收尾淡黑则用 `prog(t, T-1, T)`，T 为所选时间轴的结束时刻。fade 之后仍有 grain 和 dither，字幕也在后处理之外；需要输出完全一致的纯黑像素时，还需考虑这些后续层。

## 泛光

| 参数 | 类型 | 默认值（代码） | 语义 |
|---|---|---|---|
| `bloom` | number | 0.25 | 泛光图加回场景的强度，0 关闭贡献 |
| `bloomThreshold` | number | 0.9 | 亮部提取阈值，以 RGB 最大分量判断；有软阈值过渡 |
| `bloomRadius` | number | 1 | 各级泛光模糊半径倍率 |
| `bloomKaris` | boolean | true | 首级亮部降采样采用 Karis 加权，抑制孤立极亮像素支配平均 |
| `halation` | number | 0 | 偏红、扩散更宽的光晕强度，0 关闭贡献 |

泛光在曝光与调色前生成；调整 exposure 不能改变亮部是否最初通过 bloomThreshold。亮部提取后生成多级模糊图，再与原图相加，结构见 [post.js](../../src/core/post.js)。

正文是否发光由实际线性色与阈值共同决定，不能仅凭颜色名字判断。需要清晰文字时，保持其亮度低于亮部提取范围，并单独提高信号元素的 HDR 强度；本文不把旧标定样本的观感数值当作通用阈值。

## 取样、运镜与模糊

| 参数 | 类型 | 默认值（代码） | 语义与单位 |
|---|---|---|---|
| `center` | number[2] 或 null | null | zoom、径向模糊、色差的锚点；逻辑像素、y 向下；null 为画面中心 |
| `zoom` | number | 1 | 以 center 为锚点，>1 推近，0 会引入无效除法，应避免 |
| `shake` | number[2] | `[0,0]` | 物理像素的采样偏移，shader 执行 `uv += shake/outSize`；正 dx 向右取样，画面向左移；正 dy 向上取样，画面向下移 |
| `pixel` | number | 未列入 DEFAULT_POST；运行回落为 0 | 每个像素块占用的物理像素边长；>0.5 时启用 UV 网格吸附 |
| `ca` | number | 0 | 径向 RGB 色差，0 关闭 |
| `blur` | number | 0 | 径向抽样的弱模糊系数，0 无贡献 |
| `radialBlur` | number | 0 | 向 center 收缩的径向抽样系数，0 无贡献 |

shake 同一数值在倍率 2 时，只相当于倍率 1 下的一半逻辑位移；需要相同布局位移时乘 `gl.scale`。center 则始终使用逻辑像素。

blur 与 radialBlur 可以同时贡献同一条径向采样路径；只要任一大于零，就不会执行 ca。它不是通用的各向同性高斯模糊。连续手持偏移应来自平滑的时间函数，逐帧白噪声更适合冲击震动。

## 颗粒、抖动与胶片磨损

| 参数 | 类型 | 默认值（代码） | 语义与单位 |
|---|---|---|---|
| `grain` | number | 0.025 | 噪声幅度；在显示编码前加入 RGB，振幅由 sRGB 亮度衰减，暗部更明显 |
| `grainScale` | `'screen'/'design'/'auto'` | `'auto'` | screen 按物理像素；design 按逻辑栅格；auto 在物理宽度高于逻辑宽度时选 design，否则选 screen |
| `dither` | `'rpdf'/'tpdf'/'off'` | `'tpdf'` | 量化前噪声；rpdf 为矩形分布，tpdf 为两个均匀噪声之和，off 关闭；未知值当前按 rpdf |
| `weave` | number | 0 | 按行的水平采样漂移；幅度以物理像素计算，内部乘 2，并叠加两个时间波形 |
| `flicker` | number | 0 | 只压暗的曝光起伏，幅度随参数增加 |
| `scratch` | number | 0 | 慢漂移的竖向划痕；亮底变暗、暗底变亮，位置与生死由整片 t 决定 |

grain 与 dither 共用 grainScale 选择的栅格；噪声 seed 由输出帧号产生。weave、flicker、scratch 的时间来自 `Post.render()` 的整片时间参数，和随机逐帧累积无关。

这些参数多数直接透传到 shader，本文的 0/1 语义不代表实现会自动夹取范围。不要传 NaN、Infinity 或会造成零除的值。

## preset 预设

`preset` 是引擎合并阶段的配置键，不是直接传给 Post shader 的 uniform。不写时不应用预设；未知名称会抛错。可用名称及当前参数组合如下：

| 名称 | grain | halation | vignette | ca | weave | flicker | scratch |
|---|---|---|---|---|---|---|---|
| `filmed` | 0.06 | 0.35 | 0.42 | 0.0015 | 0.15 | 0.04 | 0.02 |
| `filmed-doc` | 0.04 | 0.2 | 0.3 | 0.001 | 0.08 | 0.02 | 0.01 |
| `filmed-super8` | 0.12 | 0.5 | 0.55 | 0.003 | 0.4 | 0.12 | 0.08 |

这些是 [POST_PRESETS](../../src/core/post-presets.js) 的配置值，不是观感保证或强制制作标准。使用 `return { preset: 'filmed', grain: 0.04 }` 可以在该预设上显式覆盖；涉及风格和段级 post 时，按 [合并契约](../specs/rendering-pipeline.md#后处理顺序与参数来源) 判断最终值。

## 来源

- [旧 ENGINE](../archives/extracted/spec/ENGINE.md)：§8 参数表；去除历史事故、机器标定读数与过期默认值。
- 核实实现：[post.js](../../src/core/post.js)、[post-presets.js](../../src/core/post-presets.js)、[engine.js](../../src/core/engine.js)、[util.js](../../src/core/util.js)。
