# 使用镜头模板

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

查询当前镜头库，选择适合内容的整镜头，再用参数接入时间线。

适用范围：legacy 场景与配置档节点；本文的模板 API 来自 `src/shots/`，不等同于 Remotion 组件。模板适合辅助段、过渡段与快速试片；讲解片主角段的手写要求见[操作契约](../../AGENTS.md)。示例数据仅作画面演示。

## 先查清单和参数

模板清单、参数名与默认值统一从 CLI 查询，不在本页维护固定数量或重复参数表：

```sh
node scripts/anim.mjs shots
node scripts/anim.mjs shots chart
node scripts/anim.mjs shots --use 转场
node scripts/anim.mjs shots chart --json
```

列表给出用途与能量；详情还给出不适用的情况和参数。`--use` 会检索模板名、摘要、用途、能量、不适用说明与标签，搜到一个模板也可能是因为它的说明写着“别用于这种情况”，选用前读详情。

`placeholder` 是分镜占位卡，**不计入成片模板**。它可能出现在清单与 JSON 的 `count` 中，该字段表示本次输出条目数，不是成片模板数量。占位卡不参与 `--pick` 选型；交付前应逐段换成实际镜头。

## 选一种接入写法

### 直接写配置档

无需单独建立场景文件，任务配置可以写成：

```js
export default {
  title: '示例片',
  timeline: [
    { type: 'title', title: '三个方案', sub: '— figure —', dur: 3 },
    { type: 'chart', id: 'results', values: [0.3, 0.7, 0.95],
      title: '示意比较', sub: '— figure —', dur: 5 },
    { type: 'outro', title: '完', dur: 3 },
  ],
};
```

`type` 指定模板，`id` 指定段名；其余时间线字段与参数分流规则见[场景与时间线契约](../specs/scene-and-timeline.md)。显式写在 `params` 中的模板参数优先于同名顶层模板参数。段的 `post`、时长与转场属于时间线设置。

### 在场景文件取模板

需要在代码中引用场景、混用手写镜头时，从镜头库取普通场景对象：

```js
// tasks/<任务>/scenes/results.js
import { shot } from '../../../src/shots/index.js';

export default shot('chart', {
  id: 'results',
  values: [0.3, 0.7, 0.95],
  title: '示意比较',
  sub: '— figure —',
});
```

随后在任务配置中导入，交给 `cut(results, { dur: 5 })`。同一条时间线可以混用模板场景、手写场景与配置档节点。

`shot(name, opts)` 对模板名和参数键做检查：未知模板或拼错参数名会抛错并列出可用项。数组长度、数值与文案仍需按详情里的画面要求准备；参数存在不代表任意内容都适合版面。`opts.id` 用于覆盖模板自己的段名。

## 模板已经是一段完整画面

镜头模板负责背景、内容与自身后处理，不应把模板的 `render` 塞进 `makeShot().draw()`。后者是给手写前景用的镜头骨架；模板自己的清屏或全屏 Pass 会盖掉外层骨架铺的背景。

按 `outputs.visual` 区分整帧镜头与转场镜头。`whip` 需要上一段的成帧，并与上一段实际交叠：

```js
// 时间线中的一项：前面需要已有镜头
{ type: 'whip', dur: 1, overlap: 0.5 }
```

这些时长是示例。模板自带 `handlesTransition`，不要随意改成 `false`。单独预览它时没有上一段可甩，不能据此判断转场完整效果。通用转场用法见[运镜与转场](camera-and-transitions.md)。

## 检查外部依赖

JSON 详情的 `requires` 告诉你镜头依赖什么。`music` 表示会读取音频；`analyze` 表示需要预计算分析；`under` 表示需要上一段的成帧。词义也随 JSON 的 `requireTokens` 提供。

`wave/pulse/grid` 会读音乐。任务配置音频后，先用下列命令生成分析：

```sh
node scripts/anim.mjs analyze <任务>
```

没有音频时，音频响应不会产生预期变化，不能理解为“模板无法加载”或“整帧一定黑”。波形按整片时间读对应位置的音乐。交叠依赖要在时间线中检查，仅在源码中见到 `overlap` 字样不足以证明成立。

## 按条件选择，再写进时间线

不确定用哪一款时，可先筛候选、再按权重作确定性选择：

```sh
node scripts/anim.mjs shots --pick --slot content --tags data --points 5 --seed 7
node scripts/anim.mjs shots --pick --slot content --no-music --n 3 --seed 7
```

示例中的点数、序列长度和 seed 是查询输入。对同一份镜头库与同一查询，结果一致；改变 seed 或用 `--exclude chart` 可以重选。`--n` 请求同一序列内不重复，候选不足会报错。

角色槽使用 `opening/content/ending/transition`。未给角色槽时，收尾与转场模板不会进入候选池；`--tags` 中多个标签任一命中即可。`--music/--no-music` 声明音频条件，`--shot/--no-shot` 声明是否有真截图。缺省条件通常不设限，因此未配置音频时应主动给 `--no-music`。

选型只返回名字和候选依据，不创建场景、不修改时间线。选完仍须写成 `{ type: '名字', ... }` 或 `shot('名字', opts)`；候选为空时按错误里的筛空步骤放宽条件。

## 让工具读取目录

使用 `node scripts/anim.mjs shots --json` 读取 `anim.shots/1` 载荷；选型加 `--json` 则得到 `anim.shots.pick/1`。机器调用按退出码判断成功，不解析人读表格。

参数的 `required: true` 表示没有默认值。它与视觉上是否重要无关。`requires/outputs` 缺字段表示尚未声明，不能当成空依赖；`fitsNote` 是人读条件摘要，真正筛选函数不会进入 JSON。模板工厂的 `.defaults/.meta/.spec` 分别提供默认值、说明与声明，不在指南中复制这些表。

## 来源

- [旧 ENGINE §14.1–§14.10](../archives/extracted/spec/ENGINE.md)：整镜头 API、使用边界、配置档、依赖与选型。
- 实现核对：[镜头登记与参数检查](../../src/shots/index.js)、[选型](../../src/shots/pick.js)、[占位卡](../../src/shots/placeholder.js)、[CLI](../../scripts/cmd/shots.mjs)、[时间线](../../src/timeline.js)。
