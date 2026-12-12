# 竖屏与版面排查

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

把使用风格栅格的 legacy 场景改为 1080×1920，并根据版面读数定位拥挤和字幕冲突。

适用范围：legacy 引擎的手写场景。画幅判定、默认栅格和守门阈值以[版面规格](../specs/layout.md)为准；原生 Remotion 组件的布局不由这里的文字绘制账检查。

## 先改画幅，再让坐标跟随栅格

任务配置设置 `width: 1080, height: 1920`。引擎会自动选择竖屏栅格并适配语义字号；场景里仍写死横屏坐标或数值字号的部分，需要按内容重新布置。

下面两份文件组成最小示例。配置放在任务目录，场景放在该任务的 `scenes/subject.js`。示例的时长、旁白时刻和矩形高度只是演示取值，不是布局阈值。

```js
// task.config.mjs
import { seq, cut } from '../../src/timeline.js';
import subject from './scenes/subject.js';

export default {
  title: '竖屏版面示例',
  width: 1080,
  height: 1920,
  style: 'flat',
  captions: true,
  narration: {
    lines: [
      { id: 'intro', text: '先看主体，再读标注。', start: 0.5, dur: 3 },
    ],
  },
  timeline: seq([
    cut(subject, { dur: 4, focus: 'center' }),
  ]),
};
```

```js
// scenes/subject.js
import { css } from '../../../src/core/util.js';

export default {
  id: 'subject',
  render(ctx) {
    const { gl, lines, text, type, P, W, grid: g } = ctx;
    gl.clear(ctx.out, [P.ink[0], P.ink[1], P.ink[2]]);

    // 主体在正文区域内；用栅格求边界，不沿用横屏绝对坐标。
    const top = g.top * 3;
    const bottom = g.contentBottom;
    lines.begin();
    lines.fillRect(g.pad, top, W - g.pad * 2, bottom - top, P.graphite);
    lines.flush(ctx.out);

    text.clear();
    type.writeLine('结构示意', g.pad, g.top, {
      size: 'label', color: css(P.ash),
    });
    type.writeLine('主体', W / 2, (top + bottom) / 2, {
      anchor: 'center', size: 'h2', color: css(P.bone),
    });
    text.upload();
  },
};
```

每帧清空并上传场景自己的文字层；上传后由引擎合成。字幕从旁白表取当前句，不在场景中再写一份。这个例子用于说明布局接线，实际镜头还需按叙事设计运动与揭晓时间。

如果用了 `makeShot()`，把 `focus` 放在时间线段上；该工厂不会从参数对象转发 `focus`。手写普通场景也可以按[主体声明](../specs/layout.md#声明主体区)在场景对象上给默认值。

## 留出字幕位置，按内容组织标注

图形和内容文字的下沿先依据 `g.contentBottom` 规划，再检查实际字高、动画位移与字幕底衬。字幕带取 `g.captionBand`；竖屏的 `position: 'bottom'` 是在带内向上叠放，不是贴画幅底边。

柱形图的标注优先放在对应柱顶的空白处，避免写到基线下方后侵入字幕带。调整位置时同时比较 x 与 y；横向错开的元素不一定冲突，但视觉复核必须覆盖长句和多行字幕。

几个语义相连、能一眼读完的标签可以排成一行。需要统一锚点、分隔符和动画参数时，用已核对的 `labelRow()`：

```js
import { labelRow } from '../../../src/kit/index.js';

// 放在 render 中，text.clear() 之后、text.upload() 之前。
labelRow(ctx.type, [
  { s: '低频' },
  { s: '中频' },
  { s: '高频' },
], ctx.W / 2, ctx.grid.top, {
  anchor: 'center', size: 'label', color: css(ctx.P.ash),
});
```

`labelRow(type, items, x, y, opts)` 将 `{ s, c? }` 拼成一个字符串，只调用一次 `writeLine`，返回整行宽度。各段可以有颜色，但共用不透明度与动画参数。

| 参数 | 默认值与用法 |
|---|---|
| `items` | `[{ s, c? }]`；`s` 是文字，省略 `c` 时使用 `opts.color` |
| `anchor` | 默认 `'left'`；可选 `'left'` / `'center'` / `'right'`，`x` 分别表示整行左边、中心或右边，不必再手算半行宽度 |
| `gap` | 默认 `'　·　'`，即全角空格夹间隔号；可改成 `' \| '` 等分隔符 |
| 其余样式 | `size`、`weight`、`family`、`color`、`alpha`、`stagger` 等传给 `writeLine` |

没有语义关联、或需要分别揭晓的信息，按时间分开呈现，别硬拼成一行。代码或协议字段需要逐段绘制时，可用同一 kit 出口的 `codeRow(type, [{ s, c }], x, y, opts)`：它逐段调用 `write`，支持分段颜色并留下多条文字绘制记录。当前 `codeRow()` 仍共用一份 `opts`；各段要有独立入场时刻或动画参数，应分别调用 `write` / `writeLine`，自行安排位置与时间。

同一基线的多个绘制调用本来就可能被聚类成一块；是否使用 `labelRow()`，不应只依据守门数字。完整聚类规则见[版面规格](../specs/layout.md#文字如何合成一块)。

## 读报告，再定位画面

以下命令用于实际改片时的检查。显式选择 legacy 可确保查看本页所述的绘制账。

```sh
node scripts/anim.mjs check <任务> --renderer legacy --quick
node scripts/anim.mjs check <任务> --renderer legacy --strict
node scripts/anim.mjs still <任务> --renderer legacy -t 1,2.5
```

先用快速检查排除直接异常，再进行完整检查。单帧命令中的时刻是示例，替换成报告点名的整片时刻，并实际打开生成的图像。完整检查仍是离散采样；有问题的入场、字幕换行或交叠时刻需要额外查看。

| 现象 | 排查与修改 |
|---|---|
| 没有主体声明 | 检查时间线段是否有有效 `focus`；用工厂创建场景时尤其检查声明位置。`skipped` 表示这一部分没有判定 |
| 总文字块或主体外位置超限 | 先减少同时出现的读数；合并有关联的标注，延后次要说明。保留区中的文字仍可能计入总块数 |
| 主体区内字块过多 | 核对 `focus` 是否框住真正主体；移开无关标注，调整揭晓时间。不能仅缩小矩形来掩盖拥挤 |
| “主体区 0 块字” | 查看图形本身和整帧非文字绘制读数；次数不带坐标，不能证明图形位于主体区或画面没有遮挡 |
| 撞字幕或压进字幕保留带 | 把标注和图形移出字幕实际占用区域；检查字幕最多行数出现时的画面。没有警告也要看图，当前碰撞矩形不是字形实测边界 |
| 出画或越安全边距 | 检查硬编码横屏坐标、长文字和动画位移，改用 `ctx.grid` 与当前 `W/H`；出画检查只看块左上界，右下侧裁切仍可能漏报 |
| 页脚也被计入主体外位置 | 版式保留区按画幅高度比例判定，与竖屏页脚栅格不是同一套区域；先重组信息，不要假定页脚天然豁免 |
| 改成竖屏后字号没有变化 | 检查是否写了数值 `size`；语义字号才读取已适配的风格 token |
| 报告选中一帧看似正常，仍怀疑其他时刻拥挤 | 对照采样点超限数，额外查看已知问题时刻；每段摘要优先选块数最多的一帧，不汇总所有时刻的违规 |

竖屏继续遵守同一套主体与数量约束。宽度变窄时，优先重新组织阅读顺序和内容占位；守门无法替代对图形遮挡、字幕底衬与视觉主次的人工判断。

## 来源

- [待提炼的 LAYOUT](../archives/extracted/spec/LAYOUT.md)：§1 标注合并，§2 版面守门，§3 主体声明，§5 能力边界，§6.5 竖屏做法与字幕冲突。
- 做法核对：[竖屏夹具配置](../../tasks/_portrait-lab/task.config.mjs)、[标题场景](../../tasks/_portrait-lab/scenes/hero.js)、[柱图场景](../../tasks/_portrait-lab/scenes/bars.js)：栅格、语义字号与时间线声明。
- API 核对：[风格适配](../../src/style/index.js)、[主体与聚类判据](../../src/layout.js)、[标注行](../../src/kit/layout.js)、[镜头工厂](../../src/kit/shot.js)、[引擎合成](../../src/core/engine.js)。
- 命令与读数核对：[check](../../scripts/cmd/check.mjs)、[still](../../scripts/cmd/still.mjs)、[CLI 守门格式化](../../scripts/lib/cli/gates.mjs)、[渲染器选路](../../scripts/lib/cli/renderer.mjs)。
