# 镜头目录与选型接口

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

供脚本读取镜头库、解释 JSON 载荷，并按 brief 做确定性选型。

适用范围：legacy 的 `src/shots/` 与 `anim shots`；默认值和失败行为来自当前实现。接入场景与时间线见[模板指南](../guides/shot-templates.md)。

## JavaScript 入口

从 [镜头库入口](../../src/shots/index.js)导入：

| 导出 | 当前契约 |
|---|---|
| `shot(name, opts = {})` | 返回普通 Scene；检查模板名与参数键，参数白名单来自工厂 `.defaults` |
| `SHOTS` | 模板名到工厂函数的映射；配置档节点也读此表 |
| `listShots()` | 按登记顺序返回目录条目，形状见下文；包含供 JS 选型使用的 `fits` 函数 |
| `titleShot` 等具名工厂 | 各模板工厂的直接出口；需要统一名称和参数键检查时用 `shot` |
| `eligibleShots(list, q)` | 只筛候选，不抽样 |
| `pickShot(list, q)` | 先筛后按权重抽一个 |
| `pickSequence(list, q, n)` | 逐次排除已选名字，生成同一序列内不重复的结果；候选不足抛错 |

工厂 `.defaults` 是默认值与参数键白名单，`.meta` 提供说明和参数展示顺序，`.spec` 声明参数类型、依赖与产出。`listShots()` 的参数类型优先来自 `spec.params`，无 spec 时回落 meta；默认值来自 defaults。`shot()` 会将非空 `spec.requires` 复制到场景，场景已有声明时不覆盖，供展开后的时间线审计使用。

下面放在任务目录中的模块里；数值为查询示例：

```js
import { listShots, eligibleShots, pickShot, pickSequence } from '../../src/shots/index.js';

const list = listShots();
const q = { slot: 'content', tags: ['data'], points: 5, seed: 7 };
const pool = eligibleShots(list, q);
const one = pickShot(list, q);
const sequence = pickSequence(list, { slot: 'content', hasMusic: false, seed: 3 }, 3);
// one: { name, w, tags, fitsNote, pool: [{ name, w }], seed }
```

`pickShot/pickSequence` 需要带 `fits` 函数的 JS 目录。不要把 JSON 载荷直接作为等价输入：函数不会序列化，缺 `fits` 的条目会跳过该条件筛选。

## 目录 JSON：anim.shots/1

```sh
node scripts/anim.mjs shots --json
node scripts/anim.mjs shots chart --json
```

载荷层级如下，表示结构而不是某个模板的固定参数：

```text
{
  schema: 'anim.shots/1', count, requireTokens?,
  shots: [{
    name, summary, notes,
    params: [{ name, type, desc, default, required }],
    requires?, outputs?, use?, energy?, avoid?, tags?, w?, fitsNote?
  }]
}
```

| 字段 | 语义 |
|---|---|
| `schema` | 载荷版本；字段名称或含义发生不兼容变化时同步修改 `SHOTS_SCHEMA`，增加可选字段可保持版本 |
| `count` | 本次 `shots` 条目数；可包含占位卡，不是成片模板数量 |
| `requireTokens` | 依赖令牌到说明的词表，来自 `SHOT_REQUIRES`；CLI 提供该词表，纯函数调用方不传时缺键 |
| `shots[].name/summary/notes` | 模板名、摘要与详细说明；名字可交给 `shot` 或配置档的 `type` |
| `params[].name/type/desc` | 参数名、类型声明字符串与说明；类型以 spec 为准，不能据此假定 `shot()` 已做所有值校验 |
| `params[].default/required` | `required: true` 表示默认值为 undefined，序列化时写为 `default: null`；显式 null 默认值仍是 `required: false` |
| `requires` | 依赖令牌数组；`[]` 表示已声明无外部依赖 |
| `outputs` | 声明产出；`visual` 为 `full-frame` 或 `transition`，`handlesTransition` 为是否由场景处理衔接 |
| `use/energy/avoid` | 用途、能量和不适用说明；use/avoid 供检索与判断，energy 也可作选型硬筛 |
| `tags/w/fitsNote` | 标签、抽样权重与人读适用条件；真正的 `fits(q)` 只保留在 JS 目录中 |

`shots` 顺序等于 `SHOTS/REGISTRY` 登记顺序；参数顺序等于工厂 `meta.params` 顺序。目录只从模板声明生成，不含时钟、随机或环境读数，同一输入得到相同载荷。`requires/outputs` 缺键代表模板没有 spec，不能解释成空依赖；可选元数据缺键也不妨碍模板加载。

机器调用按退出码判断成功。未知模板时 stdout 为空，stderr 输出以 `✗` 开头的错误并列出可用项，退出码为 1。编码保存由调用方负责，应按 UTF-8 写入；不要把某一种 PowerShell 版本的重定向编码当成跨版本保证。

Node 工具可从 [shots 命令模块](../../scripts/cmd/shots.mjs)导入 `shotsCatalog(list, requireTokens?)` 与 `SHOTS_SCHEMA`；[CLI 主入口](../../scripts/anim.mjs)也转发导出它们，`IS_MAIN` 门避免 import 时执行命令。

## 选型 brief 与结果

查询对象 `q` 的字段对应 CLI 如下：

| JS 字段 | CLI | 含义 |
|---|---|---|
| `slot` | `--slot` | `opening/content/ending/transition` |
| `chars` | `--chars` | 主文本字数 |
| `rows` | `--rows` | 引文或指标行数 |
| `points` | `--points` | 数据点、事件、节点或层数 |
| `hasMusic` | `--music/--no-music` | false 排除需要音乐的模板；缺省不设此限制 |
| `hasScreenshot` | `--shot/--no-shot` | true 排除模拟界面的 device 模板；有真截图时优先用真图 |
| `energy` | `--energy` | 按能量名称精确硬筛；取值查询 `SHOT_ENERGY` |
| `tags` | `--tags a,b` | 标签数组，任一命中即可；封闭词表见 `SHOT_TAGS` |
| `exclude` | `--exclude a,b` | 排除模板名数组 |
| `seed` | `--seed` | 确定性抽样种子，代码默认 1 |

词表从[选型模块](../../src/shots/pick.js)导出，入口模块也转发：

- `SHOT_TAGS` 的气质词为 `calm/pop/graphic/editorial/emotional/tech/handmade`，职能词为 `title/data/flow/structure/process/music/ending/transition`。
- `SHOT_SLOTS` 为 `opening/content/ending/transition`。
- `SHOT_ENERGY` 为 `低/中低/中/中高/高/none`；none 用于占位卡，不能据此把占位卡加入成片候选。

已有名称是查询契约，扩展时不改既有含义。非法 slot 或 tag 会直接点名词表；数值字段检查是否能转为有限数。energy 未命中会筛空，不会自动纠正名称。use/avoid 是选片信息与检索文本，不进入 check 守门；energy 在选型时可用作硬筛，也不会自行改变模板画面。

缺省条件通常不设限，slot 除外：角色从 tags 派生，含 ending 为收尾，含 transition 为转场，其余为正文；未给 slot 只放行正文。opening 与 content 共用正文候选池。筛选按 `energy → tags → exclude → slot → fits` 执行，筛空会抛错并说明首个归零阶段及此前候选。

工厂的 `w` 只影响权重，不改变绘制；`fits` 决定是否适合查询。`tags/w/fits` 的选型声明不进入画面渲染。同一 JS 目录和同一查询得到相同结果；`pickSequence` 通过逐次扩大 exclude 保证不重复。

```sh
node scripts/anim.mjs shots --pick --slot content --tags data --points 5 --seed 7 --json
node scripts/anim.mjs shots --pick --slot content --no-music --n 3 --seed 7 --json
```

选型 JSON 为 `{ schema: 'anim.shots.pick/1', query: { ...q, n }, pick: [...] }`，每个结果形状见上例注释。选型只返回名字和依据，不创建场景或修改时间线。

## 来源

- [旧 ENGINE §14.1、§14.9、§14.10 与文末速查](../archives/extracted/spec/ENGINE.md)：模板导出、JSON 契约与确定性选型。
- 实现核对：[登记与目录](../../src/shots/index.js)、[选型](../../src/shots/pick.js)、[shots 命令](../../scripts/cmd/shots.mjs)、[日志与退出码](../../scripts/lib/cli/log.mjs)、[CLI 入口](../../scripts/anim.mjs)。
