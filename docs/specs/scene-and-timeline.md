# 场景与时间线

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

规定 legacy 任务怎样组织配置与加载字体、场景如何提交画面，以及时间线如何安排段落与交叠。

适用范围：[`Engine`](../../src/core/engine.js)、[`timeline.js`](../../src/timeline.js)、[`loadTask()`](../../src/tasks.js) 和通过这些接口加载的任务。本页默认值均指这些实现；Remotion 原生组件另有生命周期。

## 任务配置（TaskSpec）

任务发现入口是 `tasks/<任务>/task.config.mjs`，配置模块导出 `default` 对象。加载器使用 `import.meta.glob('/tasks/*/task.config.mjs')` 发现任务；任务目录中的场景和音频目录都按需存在，配置档时间线可以没有场景文件。任务名只接受字母、数字、下划线、点和连字符；新增任务后开发服务需要重新发现配置。

下表为 legacy 页面启动与任务加载实际消费的主要字段。尺寸和帧率的默认值来自页面与引擎；任务级设置可以被调用方显式覆盖。

| 字段 | 缺省与契约 |
|---|---|
| `title` | 显示名；页面未指定时使用任务名 |
| `width`、`height` | 逻辑尺寸，默认 `1920×1080` |
| `fps` | 输出帧率，默认 `60` |
| `scale` | 输出倍率，默认 `1`；legacy 页面把有效数值夹到 `0.25..4`，物理尺寸按逻辑尺寸乘倍率计算 |
| `duration` | 总时长；不指定时取时间线所有段 `end` 的最大值 |
| `palette` | 覆盖风格调色板；无覆盖时使用风格颜色 |
| `style` | 风格名或配置对象；缺省解析为 `print` |
| `timeline` | 必须最终产生非空段表；支持形状与展开条件见下文 |
| `world` | 共享背景对象或工厂；可写在默认对象中，也可作为具名导出；默认对象已有值时优先 |
| `audio`、`analysis` | 分析与成片音轨、预计算特征路径；选择规则统一见[音频规格](audio.md) |
| `lyrics` | 可选歌词 JSON 路径；无配置时为 `null`，加载失败也退回 `null` |
| `narration` | 可选内联旁白表或 JSON 路径；加载后向场景提供查询对象 |
| `captions` | 省略时沿用风格的字幕默认；默认 `print` 风格关闭，其他风格可默认启用；任务覆盖规则见[字幕层契约](captions.md) |
| `fonts` | 可选任务字体声明，支持下文的字符串、对象或混合数组 |

资源路径相对任务目录解析，包括音频、分析文件、歌词、旁白表和字体。不要把相对路径当成相对场景模块或当前页面地址。任务配置还可具名导出 `variants`，加载时选择的变体覆盖默认配置；普通对象逐键深合并，数组与原始值整体替换。

### 任务字体

[`loadTaskFonts()`](../../src/app.js) 接受单个字符串、单个声明对象或它们组成的数组：

| 声明 | 加载方式 |
|---|---|
| CSS 路径字符串 | 作为样式表加载，由样式表定义字体名称 |
| 字体文件路径字符串 | 自动生成 `@font-face`，默认名称为 `task-font-N` |
| `{ file, family, weight, style }` | `file` 为路径；非 CSS 文件按指定字体名、字重和样式生成 `@font-face` |

非 CSS 声明未指定 `family` 时，N 是本次加载中非 CSS 字体声明的顺序；CSS 条目不计入。`weight` 默认字符串 `'100 900'`，`style` 默认 `'normal'`。没有 `file` 的条目跳过；CSS 路径即使写在对象中，也由其自身样式表定义字体，不使用对象的 family、weight、style 生成字体规则。

legacy 页面在 `engine.load()` 和第一帧绘制之前 `await` 字体加载流程：等待样式表、`document.fonts.ready`，并对自动声明的字体显式请求字形。**流程等待完成不等于字体加载必然成功**：样式表失败会警告，字体请求失败可退回系统字体。场景通过 `type.write(..., { family: '字体名' })` 引用，未命中引擎逻辑字体映射的名称原样作为 CSS 字体栈使用。此机制不需要修改全局字体表。

## 场景的生命周期

场景通常导出普通对象，至少实现同步 `render(ctx)`。可选 `id`、`setup(ctx)`、`dispose()`、`handlesTransition`、`stateful`、`integrates`。

- 加载时每个时间线条目获得独立的 Canvas2D 图层，并调用一次可异步的 `setup(ctx)`；适合建立 shader、几何、固定随机数据和加载资源。
- `setup()` 的上下文用于准备资源，当前实现没有传入输出目标，也不是“本段首帧”的上下文；不要在这里绘制首帧或依赖段内进度。
- 每次求值调用 `render(ctx)`，将完整画面绘制进 `ctx.out`。必须允许任意 seek、重复和乱序求值，见[确定性契约](determinism.md)。
- `dispose()` 用于释放资源，引擎销毁时调用。

支持 `() => import('./scenes/x.js')` 的懒加载入口，并会解包模块 `default`；解包后若是类构造器，再以 `new` 实例化。也可直接传场景实例。[`scene.js`](../../src/core/scene.js) 导出可选的 `Scene` 基类，不要求继承。当前加载器先把函数入口当作普通函数调用，因此不要直接传 ES class 构造器；应传实例，或让懒加载模块默认导出该类。

每个时间线条目都分配独立文字层，条目数量增加时，Canvas 与已上传纹理的存储开销随之增长；层的物理尺寸还随 `scale` 增大。复用同一个场景对象不会让这些文字层共用一份存储，单份 RGBA 像素大小也不能当成 Canvas 与 GPU 的总内存。

不要把场景对象的 `post` 属性当成生效入口：引擎读取的是时间线 `item.post` 和 `render()` 返回对象。

## 帧上下文

`ctx.f` 中的时间以秒为单位，布局以逻辑像素为单位：

| 字段 | 语义 |
|---|---|
| `t` | 当前求值的整片时间；多子帧时为子帧时间 |
| `lt` | `t - start` |
| `p` | `sat(lt / max(1e-6, end - start))` |
| `start`、`end` | 本段半开区间的起止 |
| `fps` | 输出帧率 |
| `dt` | 引擎提供的步长；单、多子帧的不同语义见[采样规格](sampling.md#fdt-的实际含义) |
| `idx`、`seed` | 输出帧号与稳定种子；子帧共享，使用约束见[确定性规格](determinism.md#随机与帧号) |
| `params` | 段参数，与 `ctx.params` 引用相同；按只读数据使用 |
| `beat`、`bar`、`beatPhase`、`a` | 节拍和音频快照，见[音频规格](audio.md) |
| `rhythm` | 配置节奏表时的当前事件块；未配置为 `null` |
| `tin`、`tout`、`under` | 下文定义的交叠进度与下层画面 |

当前主渲染路径给场景的 `f.preview`、`f.seeked` 均为 `false`；不应据此让场景改变动画求值。调用方渲染选项的同名字段不能当作已经完整透传的场景 API。

常用的 `ctx` 成员：

| 成员 | 用途与边界 |
|---|---|
| `gl`、`comp`、`P` | GL、合成器和线性调色板；`P.css()`、`P.dim()` 等颜色辅助接口见[绘图 API 参考](../reference/drawing-api.md) |
| `out`、`clear(color)` | 当前 HDR 输出目标；`clear()` 默认清成 `[0, 0, 0]` |
| `W`、`H` | 逻辑宽高，亦可读 `gl.w`、`gl.h` |
| `text`、`type` | 本条目的文字图层与排版工具；每次求值先 `text.clear()` |
| `lines` | 引擎共享的线段批；每次绘制遵守 `begin()`、绘制、`flush(out)` 顺序 |
| `music`、`lyrics` | 音乐查询与可选歌词数据 |
| `narration`、`captions` | 旁白查询与字幕避让信息；空配置时提供安全查询对象；旁白方法与返回字段见[旁白规格](narration.md#运行时旁白表)，字幕接口见[字幕层契约](captions.md) |
| `style`、`grid` | 已解析风格与按画幅适配的栅格 |
| `focus` | 段上的声明优先于场景声明，无声明为 `null` |
| `world` | 当前段解析出的背景对象；已在主渲染路径的场景绘制前铺入 |
| `params`、`item`、`start`、`end` | 段参数、时间线条目及范围 |
| `under` | 与 `f.under` 相同 |
| `util`、`rng` | 全部数学工具导出及稳定随机流入口；插值、解析运动、路径、噪声和颜色能力见[绘图 API 参考](../reference/drawing-api.md) |
| `warnings` | 与 `engine.warnings` 共用的运行期警告数组；需要按帧诊断时向此处追加，避免每帧 `console.warn`；`anim check` 会在试渲染后收集并去重报告 |
| `xform`、`setXform(o)` | 主合成路径中的段级变换对象及 setter，见下文 |
| `renderShot(id, t2, o)` | 渲染另一段在整片时间 `t2` 的画面，并贴入本段 |

引擎会在场景返回后自动提交已上传的 `ctx.text` 图层。最小绘制只需 `text.clear()` → 排版 → `text.upload()`；若场景又手动 `comp.draw()` 同一层，引擎仍会再次合成，半透明文字和图形会重复叠加。绘图接口另查 [`gl.js`](../../src/core/gl.js) 与 [`text.js`](../../src/core/text.js)。

`renderShot(id, t2, { x, y, w, h, opacity })` 默认覆盖整幅、透明度为 1，矩形使用逻辑像素。每次调用执行一次单段渲染，不做嵌套运动模糊，也不使用该段返回的后处理；子帧内调用时每个子帧都承担这次渲染。被引用段继续调用段间引用会抛错，目标必须在当前已加载的时间线内。

## 整段变换

主合成路径在每个条目上复用一个变换对象，并以 `ctx.xform` 暴露；`ctx.setXform(o)` 更新并返回这个对象。每次场景求值前，引擎把 `on` 设为 `false`、`edge` 设为 `'clamp'`，其余字段可能仍保留前次值，不能把读到旧数值视为本次已启用变换。需要变换的每次求值都调用 setter，它会为省略参数重新填默认值；仅修改对象字段不能代替这个启用步骤。该接口不在 `setup()` 或段间引用的单段渲染路径中提供。

引擎在文字层提交后用外部目标重采样整张 `ctx.out`，包含已经铺好的共享背景，因此它本身不能制造分层视差。

| 参数 | 默认值 | 已实现语义 |
|---|---|---|
| `x`、`y` | `0` | 逻辑像素位移，y 向下 |
| `scale` | `1` | 围绕锚点缩放，要求为有限正数 |
| `rot` | `0` | 弧度；屏幕坐标下正值顺时针 |
| `anchor` | 画面中心 | 缩放、旋转锚点，逻辑像素 `[x, y]` |
| `edge` | `'clamp'` | 越界采样夹到边缘；`'black'` 越界留黑 |

`p`、`q` 虽被 setter 接收和校验，但当前矩阵实现不足以支持旧文档所述透视契约；`proj` 没有被 setter 传入。不要以它们作为可用的场景透视接口。非法位移、缩放、旋转或锚点会记入 `engine.errors`，这不等于引擎一定中止绘制。

镜头设计、分层位移、自定义转场以及变换越界时的画面余量处理见[摄影机与转场指南](../guides/camera-and-transitions.md)。

## 时间线构造与展开

从 [`timeline.js`](../../src/timeline.js) 导入构造器：

| 构造器 | 作用 |
|---|---|
| `cut(scene, opts)` | 声明一段；`dur` 缺省为 4 秒，`overlap` 缺省为 0，`params` 缺省为空对象 |
| `seq(items, { start = 0 })` | 从 `start` 顺序安排各项 |
| `par(overlap, items)` | 这一组从当前游标减去组重叠量开始；各项共享初始游标，组结束取最晚结束时间 |
| `at(a, b, scene, opts)` | 等价于 `cut(scene, { ...opts, at: a, dur: b - a })`；此便捷形式的 a、b 使用秒数 |

`build(plan, music)` 把这些节点展开为 `{ id, scene, start, end, ... }`：普通段起点为 `max(0, cursor - overlap)`；显式 `at` 优先；下一段游标更新为本段 `start + dur`。因此指定 `at` 也会移动后续游标，不是独立的标签。最后按 `start` 排序，重复段名添加 `_2` 等后缀。

`cut()` 的默认段名依次参考：显式 `opts.id`、场景字符串、懒加载源码中的场景文件名、函数名、解包后的对象 `id`、实例构造名，最后为 `'scene'`。配置档节点使用模板生成的默认 `id`，也可显式覆盖。

legacy 页面先用 `loadTaskConfig()` 读取配置并应用变体，再加载分析数据和外部旁白表，最后由 `prepareTask()` 归一旁白、解析风格并统一调用 `build()`；`{ beat }`、`{ bar }` 与 `{ vo }` 因而在媒体数据就绪后求值。`loadTask()` 保留为兼容入口，由调用方传入已加载的音乐和旁白数据。

裸 `cut()` 数组会自动展开，不要求外包 `seq()`。若顶层数组的每项都有数值 `start`、`end` 和非空 `scene`，`build()` 则复制每个条目并按 `start` 排序，保留原来的绝对时刻及附加字段，不重新排程。已经排好绝对时间的段不能与配置档、`cut()`、`seq()` 或 `par()` 等待排程节点混写；直接给引擎的最终段表仍须已有 `start`、`end`。

### 时间的单位与解析

| 字段 | 接受的形式 | 实现语义 |
|---|---|---|
| `at`、`seq.start` | 秒数、`{ beat: n }`、`{ bar: n }` | 解析成绝对时刻；一个 bar 按 4 拍处理 |
| `dur` | 秒数、`{ beat: n }`、`{ bar: n }` | 拍长度为 `beatTime(n) - beatTime(0)`，不是从当前段起点向后数 n 拍 |
| `dur` | `{ vo: 'line-id', tail?: 秒数 }` | 该句旁白自身时长加尾部；无此句或无表时抛错，`tail` 要求有限且非负 |
| `overlap` | 秒数 | 直接从游标减去，不解析拍对象 |

时间线拍表内的分数拍线性插值，超过表尾按最后拍间隔外推；负拍号按向下取整的拍号和 BPM 周期计算。无拍表时按 `beat * 60 / bpm`，无 BPM 时用 120。数字 `dur` 必须有限，最终段长还须满足引擎校验。

### 配置档节点

对象含字符串 `type` 且 `scene == null` 时为配置档节点。它调用 `shot(type, 模板参数)` 产生场景，再按同一时间线规则布局。模板参数名或模板名错误会抛出包含节点位置的错误。

保留给时间线的键是：`type`、`id`、`dur`、`at`、`overlap`、`params`、`post`、`maxSamples`、`handlesTransition`、`note`、`world`、`worldPass`、`focus`、`carry`、`transition`、`transitionOpts`、`state`、`relayTo`。其余键都是模板参数；显式 `params` 中的同名值优先，`id` 也会传给模板。这里的 `params` 被模板消费，不会原样成为展开段的 `ctx.params`。

新增时间线字段时，必须同步维护 [`timeline.js`](../../src/timeline.js) 的 `TIMELINE_KEYS`，并检查 `cut()`、`configToCut()` 和 `build()` 是否完整透传。白名单遗漏会把字段当作模板参数而报错；透传遗漏则可能让声明在展开后静默消失。

配置档可与 `cut()`、`seq()`、`par()` 等待排程节点混用；与已展开绝对段表的边界见[时间线构造与展开](#时间线构造与展开)。模板清单与参数应通过 `node scripts/anim.mjs shots [名字]` 查询，不在本页固定数量。

## 交叠与转场

活动段满足 `start <= t < end`。没有活动段的时间渲成黑；首尾相接是硬切，`overlap` 让后段提前开始。设当前活动段为 A、排序中前一活动段为 P、后一活动段为 N：

```js
tin  = P ? sat((t - A.start) / Math.max(1e-3, P.end - A.start)) : 1;
tout = N ? sat((t - N.start) / Math.max(1e-3, A.end - N.start)) : 0;
```

典型两段交叠中，A 的 `tin` 在 A 开始时为 0，到 P 结束时趋近 1；没有前段时为 1。`tout` 表示下一段压入多少，没有下一活动段时为 0。不要把交叠端点颠倒成“P 结束才开始入场”。

`ctx.under` 是此前活动段在**相同求值时间**的合成画面，不是上一输出帧。当前实现只要存在下层且段没有显式 `handlesTransition: false` 就会传入；它不要求有效 `handlesTransition` 为真。显式 false 时下层交给引擎转场，不交给场景。

有效 `handlesTransition` 为 `item.handlesTransition ?? scene.handlesTransition`。为真时由场景负责衔接；否则引擎使用 `transition`。段声明优先于场景声明，未声明默认 **`push`**；`mix` 为交叉溶解，`none` 不做交叠混合，直接使用当前层。其他合法模式来自 [`TRANSITION_MODES`](../../src/core/trans.js)：`wipe`、`iris`、`sweep`、`diamond`、`frame`、`corners`、`seam`、`turn`、`split`、`slats`、`glitch`、`pixel`、`dissolve`、`relay`；名称错误会抛错。

`relay` 在双方提供位姿且只有两段交叠时由引擎接管换手，可独立于 `handlesTransition` 生效；具体相机协议与做法见[摄影机与转场指南](../guides/camera-and-transitions.md)。

## 背景与后处理入口

段的 `world: 'auto'`（或构造时 `worldPass: true`）使用任务级 `world` 工厂解析出的共享 Pass；对象使用该段背景，段级函数按需求值；`false` 或不写时由场景铺底。共享背景在主场景 `render()` 前画入同一输出目标，场景再次清屏会覆盖它。声明自己处理转场的场景也必须铺满整帧。

`render()` 可返回后处理参数对象。没有预设时，每段按以下顺序浅合并：

```text
此前累计 post（起始 DEFAULT_POST）→ 本段 render 返回对象 → style.post → 本段 item.post
```

所以当前段级 `post` 优先于场景返回值；多段交叠并不是“最后一个返回对象整份替换”，未覆盖字段可继承前面活动段的值，且全帧共用最终结果，不按交叠进度平均参数。

若启用 `preset`，[`applyPostPreset()`](../../src/core/post-presets.js) 在上述结果上覆盖预设参数，再用本段返回对象中除 `preset` 外的显式字段覆盖回来。预设名选择顺序是场景返回值、段 `post`、风格 `post`；此分支中场景显式字段可以重新胜出。开发预览若设置 `livePost`，它最后覆盖。

运动模糊只选一份子帧 post：实现选择偏移 `u` 距离 `+0.125` 最近的已采样子帧，不平均参数，也不是选离帧中心最近的子帧。

采样上限统一见[采样规格](sampling.md#判停与上限)。`Engine.validate()` 返回 `{ problems, gaps }`，检查段起止、加载结果、不到一帧的段长和时间覆盖空档；声明与绘制错误还需结合运行期错误信息判断。

## 来源

- [旧 ENGINE §3.1–3.6、§9、§12.4、§12.6](../archives/extracted/spec/ENGINE.md)。
- 核实实现：[`engine.js`](../../src/core/engine.js)、[`scene.js`](../../src/core/scene.js)、[`timeline.js`](../../src/timeline.js)、[`tasks.js`](../../src/tasks.js)、[`app.js`](../../src/app.js)、[`text.js`](../../src/core/text.js)、[`post-presets.js`](../../src/core/post-presets.js)。
