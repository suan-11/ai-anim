# AI 向 prose 盘点与 codification 审计（2026-12-11）

> 任务：盘点仓库里所有写给 AI 看的非结构化文字，尽可能换成可执行的代码 / 类型 / Lint / 测试，
> 再用实证回答「哪些文字真的值得占用上下文」。本文是审计结果 + 证据 + 复现命令。
> 本轮改动只加守门与指针，**不改任何规则的语义**；AGENTS.md 双守门（size / refs）全绿。

---

## 1. 盘点：有什么、在哪里、占谁的上下文

**关键区分：常驻 vs 按需。** 真正每次会话都注入的只有 AGENTS.md；其余 prose 都是按需读取，
不读就不占上下文。审计重点是常驻的 53 KB 与重复副本的漂移风险。

| 层 | 文件 | 体量 | 进上下文的方式 |
|---|---|---|---|
| **常驻契约** | `AGENTS.md`（唯一；全仓库无 CLAUDE.md / GEMINI.md / .cursorrules / .cursor / .qoder / copilot-instructions） | 52,873 → **53,360 B**（本轮 +487 B 指针） | 每次会话自动注入（65,536 B 硬预算，超了从尾部静默截断） |
| **按需 Skill** | `skills/ai-anim/SKILL.md`（AGENTS.md 的浓缩副本） | 5,618 B | 被调用时 |
| **按需 Skill** | `skills/motion-design/`（vendored LottieFiles，MIT）：SKILL.md + director/patterns/reference 16 篇 | 62,504 B（20 文件） | 被调用时 |
| **规格** | `docs/spec/` 9 篇（ENGINE 171 KB / STYLE 41 KB / NARRATION 32 KB / CAPTIONS 29 KB / LAYOUT 19 KB…） | 322,780 B | 改引擎/风格/旁白前读 |
| **指南** | `docs/guides/` 10 篇（COOKBOOK 93 KB / MOTION 48 KB / CONFIG-ONLY 42 KB…） | 236,714 B | 按效果查 |
| **流程判例** | `docs/workflow/` 13 篇（CRAFT / CRAFT-RUBRIC / BAR / RULES / DELIVERY / WAIVERS / OPENING…） | 186,340 B | 做片/审查时读 |
| **参考** | `docs/reference/` 20 篇（DIAGNOSIS 126 KB / PERF 32 KB / 外部 skill 拆解 8 篇…） | 541,872 B | 排错/对标时查 |
| **状态** | `docs/status/` 5 篇（HANDOVER / BACKLOG / REMOTION-ACCEPTANCE…） | 139,669 B | 交接/排期时读 |
| **生成物** | `docs/generated/`（CHANGES-vs-upstream + 30 张镜头卡） | ~100 KB |  freshness 由 `gen-*.mjs --check` 守 |
| **归档** | `docs/archives/` 6 篇 + `history/` 28 篇（死交接） | 63,578 + **680,664 B** | 约定「别当待办读」；refs 守门豁免其断链 |
| **任务内** | `tasks/**/*.md` 49 篇（26 份 FACTS.md 被 lint-fabricated-numbers 机器核对） | 369,943 B | 做该任务时 |
| **协议** | `tools/mcp/aianim/` DISPATCH / REVIEW / README + comfyui README | ~18 KB | 派单/审查时 |
| **评测** | `tools/eval/` README + prompts.json（10 题 6:4 Train/Test + 过拟合检测） | ~10 KB | 改 prose 规则时 |

docs/ 全部 123 篇 md 共 **2,277,706 B** —— 但它们是**图书馆**，不是常驻提示。
AGENTS.md §9 已明文分层（静态契约 / 专题参考 / 动态进度），本轮审计确认该分层与事实一致。

**已有的机器守门（盘点时点）**：19 个 `tools/lint-*.mjs` + 111 个 `tools/test-*.mjs` +
`regress-all.mjs` 约 160 项清单（CI 按前缀自动收，`test-ci-coverage` 守「CI 有没有在跑东西」）+
`check/verify/qa` 渲染级门 + 生成物 freshness 门 + git hooks。**这个仓库的 prose→code 程度已经很高**；
审计找的是剩下的缝。

---

## 2. 覆盖矩阵：每条规则现在由谁守

| AGENTS.md 规则 | 执行机制 | 强度 |
|---|---|---|
| §4 铁律 1/2（Math.random / 墙钟） | `tools/lib/scan-determinism.mjs` 静态 error | harness 拦退出码；check 读数（finish 层） |
| §4 铁律 3（逐帧累积） | 同上，**按方法分级**（render/draw=error，setup=跳过，其余=warn） | 同上 |
| §4 铁律 4（`Math.floor(t*60)`） | 同上 warn + harness「同 t 不同 idx」双渲比对 | warn |
| §4 铁律 5（白噪声当手持） | `anim shake` 渲染测量 | 退出码 1 |
| §4 铁律 6（漏 `text.clear()`） | harness skeletonCheck 运行时（texts>0 且 clears=0） | harness error |
| §4 铁律 7（engine.text 误用） | **本轮新接线**：scan-determinism `engine-text`（仅 task 域） | harness 拦；check 读数 |
| §4 铁律 8（交叠段没铺底） | `check` 背景守门（渲染级） | check |
| §4.5 Remotion 四红线 | **本轮新增** `tools/lint-remotion-rules.mjs`（R1–R4 error / R5 warn） | CI 门 |
| §3.2 模板/参数拼错 | `shot()` / timeline 运行时抛错（带可用清单） | 当场抛 |
| §5 语义字号写错 | `resolveTypeSize` 抛错 | 当场抛 |
| §5 fade/shake/tonemap 语义陷阱 | **prose-only**（语义方向，静态判不了） | 靠 §0.5 摘要 + 看图 |
| §6.5 画面复述旁白 | `lint-narration-dup` + check 静态段 | 门 |
| §10 交付门（卡点/密度/版面/色系/反PPT/编造数字…） | 19+ lint + check/verify/qa，floor/reflex/finish 分层 | 分层门 |
| §10.13 豁免留痕 | waivers audit（judge+guard+reason） | floor |
| 手艺 / 叙事 / 开头 | L2 独立审查 + CRAFT-RUBRIC 8 维二元子项 | **prose + 判断，不可完全机器化** |
| prose 里的命令存在性 | **本轮新增** `tools/lint-doc-commands.mjs` | CI 门 |

---

## 3. 本轮 codification 改动（prose → code）

1. **`tools/lib/scan-determinism.mjs`（新）**：确定性铁律的**唯一静态表**。
   起因：同一条铁律有两个漂移的口径 —— scene-harness 的 FORBIDDEN（8 规则、递归、按方法分级）
   与 `check` 里的弱化副本（**只 4 个模式、只扫 scenes/ 第一层、配置档任务一个文件都扫不到**）。
   现在两处共用一份；并新增铁律 7 的 `engine-text` 规则（import core/text.js / engine.text，仅 task 域）。
2. **`scripts/cmd/check.mjs`**：`scanScenes` 换成共享表，递归扫 `scenes/**` + `task.config.mjs`。
   **门语义不变**（scene.determinism 仍是 finish 层「只报不拦」—— 改层要走判据分层纪律，不偷偷改）。
3. **`tools/scene-harness.mjs`**：删本地扫描器（~60 行），import 共享表，行为不变（demo 复跑验证）。
4. **`tools/lint-remotion-rules.mjs`（新）**：§4.5 四条 prose 红线变静态门 ——
   R1 随机/墙钟、R2 定时器/rAF、R3 CSS transition/animation/@keyframes（白名单 CSS 属性，
   `transitionSec`/`transitionBefore` 等领域键零误报）、R4 interpolate 双 clamp（按括号深度切参，
   跨行/嵌套可解析；options 非字面量 = warn，不猜）、R5 异步加载无 delayRender（文件级启发式 warn）。
   行内豁免 `// remotion:allow <kind>`；error 默认拦，warn 仅 --strict。
5. **`tools/lint-doc-commands.mjs`（新）**：prose 里**叫读者跑**的命令必须存在
   （anim 分发表键含简写属性 / tools 路径；叙述性提及不查；archives 豁免 —— 与 lint-agents-refs 同口径）。带 --selftest。
6. **测试**：`tools/test-scan-determinism.mjs`（26 断言）+ `tools/test-remotion-rules.mjs`（29 断言）
   + doc-commands 自测（5 断言）= **60 条变异夹具**：每条规则一个「必须红」+ 一个「不许打扰」。
7. **`tools/regress-all.mjs` +5 项**：unit:scan-determinism / unit:remotion-rules / unit:remotion-redlines /
   unit:doc-commands / unit:doc-commands-selftest（全部离线、自动进 CI；test-ci-coverage 8/8 绿）。
8. **修漂移**：`docs/reference/DIAGNOSIS.md:271` 叫读者跑已删除的 `probe-app-scale`（c0970da 删）——
   按删除提交自己的说明改写为现成覆盖（still --scale 2 + verify + probe-ribbon）。
9. **AGENTS.md 最小指针编辑**（+487 B，双守门绿）：头部过期统计「221 处 / 61 文件」改为指向
   lint-agents-refs 的活读数；§4 / §4.5 / §8 各加一行执行机制指针。**铁律表本身一字未动**。
10. **`skills/ai-anim/SKILL.md`**：L1 门清单补 `lint-remotion-rules` 一行。

---

## 4. 实证证据

### A. 变异证明：新门真的会红（60/60 断言通过）

守门自己要有能红的证明（与 `test-gates-meta` 同纪律）。每个新判据都有违规夹具（必须抓到、
分级正确、行号/方法归因正确）与合法夹具（注释 immunity、setup 预计算、双 clamp、领域键、
豁免只认自己的 kind）。**prose 不会红，代码会** —— 这是「换成代码」的直接收益。

### B. 全语料普查：现行体制下的语料是干净的

用统一铁律表静态扫（脚本见附录；口径 = scene-harness）：

| 语料 | 规模 | 命中 |
|---|---|---|
| 全部任务的 `scenes/**` + `task.config.mjs` | 130 个任务目录 / **490 个文件** | **0** |
| `src/shots/` + `src/kit/`（渲染代码） | 64 个文件 | **0** |
| `src/core/`（引擎 plumbing） | 全部 .js | 2 条 warn，**均合法**：`audio.js:86` constructor 里的 IO 等待、`gl.js:1354` 缓冲写游标 `this.offset += 6`（不在 render/draw，方法感知正确降级） |
| `packages/remotion/` 渲染代码 | 22 个文件 | **0 error / 0 warn**（7 处 interpolate 全带双 clamp；delayRender 已接线） |

**解读**：铁律 prose + harness 门的组合已经产出干净语料。prose 的价值在**写时预防**
（agent 写代码前知道规则），lint 的价值在**审时拦截**（写错了会红）。普查证明组合有效；
变异测试证明新门不是摆设。**诚实划界**：本普查不能归因「prose 与执法各占多少功」——
那需要消融实验（见 §6 建议）。

### C. 漂移普查：没有守门的 prose 真的会烂

- **命令存在性**：全部 docs（含归档）157 个 md 里 **638 处 anim 命令引用 + 476 处 tools 引用**，
  漂移 2 处：归档 1 处（约定容忍）+ **活文档 DIAGNOSIS.md 1 处（已修）**。
  常驻门现在扫 172 个活 md，0 漂移。
- **prose 里的统计数字**：AGENTS.md 头部自称「实测 221 处 / 61 个文件」，
  lint-agents-refs 活读数 **269 处 / 92 个文件** —— 写进 prose 的数字过期了，工具读数活着。
  本轮已把该数字改为指向工具（**数字不进 prose，让工具报**）。

这两处是「哪些文字不值得占上下文」的实锤：**复述机器事实的文字会腐烂，且腐烂时不报错。**

### D. 上下文经济学：常驻 53 KB 花在哪

AGENTS.md 分节字节（size lint 读数）：最肥 5 节 = §5 工具 6,604 / §6 音乐 5,582 / §9 路由 5,546 /
§7 命令 4,762 / §10 门 4,117。铁律表末尾在 **20,645 B**，处于注入器 24,000 B 截断安全区内
（size lint 自己守这条）—— **最坏情况下被截断，铁律也活着**。
查表内容（参数全表 / 命令全集 / 诊断词释义 / 镜头卡）早已下沉 docs + `anim help` + 生成物，
本轮没有发现新的可下沉大块：常驻文件里剩下的基本都是决策知识。

---

## 5. 结论：哪些文字真的值得占用上下文

**三类，判据是「机器能不能替它报错」：**

1. **值得常驻**（写时预防 + 决策路由，机器只能事后拦）：
   §4 铁律表、§0.5 五个默认值陷阱（fade 是黑掉的量 / maxSamples 只往下压 / --only 平移 / prog 的 b 是结束时刻 / shake 物理像素）、
   §0.6 四步两停、§10 门清单、§9「改东西去哪」路由、§1 会改变决策的命令。
   证据：普查干净语料是这些知识写时生效的结果；lint 再强也是在代码写完之后才红。
2. **值得按需 prose**（判断/审美，不可机器化）：
   CRAFT / BAR / RULES / CRAFT-RUBRIC / OPENING / INDEPENDENT-REVIEW，以及 motion-design 的
   情感映射 / Disney 原则 / 三支柱。证据：motion-design 里**可判定的子集早已 codified** ——
   「位移别线性 / 进出方向」↔ `lint-easing-direction` D1–D3、「stagger ≤500ms」↔ `lint-motion-caps`（0.5s）、
   「1/3 元素同动」↔ `lint-concurrency`、「人格档案」↔ `motion-persona` + lint；
   剩下的情感/叙事部分 lint-craft 只能抓「偷懒信号」，8 维评分仍须独立审查者。**判断类 prose 是 rubric 的载体，不是规则的冗余。**
3. **不值得占 prose**（查表 / 统计 / 命令全集 / 复述机器事实）：
   已下沉 docs / anim help / 生成物；本轮再下沉 2 处过期统计 + 1 条死命令，并加了防再腐烂的门。
   **prose 里每多一个手抄数字/命令，就多一个会静默过期的点。**

**总判断**：这个仓库的 prose 纪律（写入判据 / 锚点 / 双守门 / 生成物 freshness / 归档隔离）已经很好，
常驻文件里腐烂点极少（本轮只找到 ~500 B）。**下一步的最大杠杆不是继续压缩 prose，而是把已有类型注解接进编译器**（见 §6）。

---

## 6. 剩余欠账（建议，本轮未做 —— 不偷偷改门）

1. **302 个 `// @ts-check` 文件从未被编译器验证**：全仓库无 checkJs/allowJs、无根 tsconfig；
   `packages/remotion` 已是 strict TS + CI typecheck（现成模板）。这是**最大的未用执法杠杆**：
   建议从 `tools/lib/` + `scripts/lib/` 起步分批接 `tsc --checkJs`，先量错误数再定门。
2. **`scene.determinism` 在 check 里是 finish 层（只报不拦）**，而 harness 拦 ——
   引擎地基级别的判据值得评估升 floor；改层必须走判据分层纪律（judge-tiers + WAIVERS），本轮只统一口径、不动门。
3. **skills/ai-anim ↔ AGENTS.md 是无同步门的重复副本**：命令存在性已被新门覆盖一半；
   红线措辞的 freshness 可考虑 lint 或退化为指针。
4. **prose 语义编辑的消融实验**：`tools/eval/`（10 题 6:4 Train/Test + OVERFIT WARNING）是现成工具。
   未来若要删改 AGENTS.md 的规则语义（而非加指针），应跑 before/after 全套；
   本轮只加指针与守门、未动语义，故未跑。

---

## 7. 复现

```sh
node tools/test-scan-determinism.mjs        # 26 断言：铁律表能红、合法不打扰
node tools/test-remotion-rules.mjs          # 29 断言：红线能红、领域键零误报
node tools/lint-doc-commands.mjs --selftest # 5 断言
node tools/lint-remotion-rules.mjs          # 真实 corpus：22 文件 0 违规
node tools/lint-doc-commands.mjs            # 172 个活 md：0 漂移
node tools/regress-all.mjs --only unit:     # 含 5 个新项
node tools/lint-agents-size.mjs && node tools/lint-agents-refs.mjs   # 双守门
node tools/scene-harness.mjs demo           # 集成后行为不变
node out/_audit-census.mjs                  # 一次性普查（scratch，不入库；脚本见附录）
```

### 附录：普查脚本（out/ 被清理后可照此重建）

```js
// out/_audit-census.mjs —— 统一铁律表扫全部任务 + 引擎源码（只读，不写仓库）
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { scanText } from '../tools/lib/scan-determinism.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const walk = (d, out = []) => {
  if (!existsSync(d)) return out;
  for (const f of readdirSync(d)) {
    const p = path.join(d, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (f.endsWith('.js') || f.endsWith('.mjs')) out.push(p);
  }
  return out;
};
let n = 0, hits = [];
for (const t of readdirSync(path.join(ROOT, 'tasks'))) {
  const dir = path.join(ROOT, 'tasks', t);
  if (!statSync(dir).isDirectory()) continue;
  const files = walk(path.join(dir, 'scenes'));
  const cfg = path.join(dir, 'task.config.mjs');
  if (existsSync(cfg)) files.push(cfg);
  for (const p of files) { n++; hits.push(...scanText(readFileSync(p, 'utf8'), p, { scope: 'task' })); }
}
console.log(`任务侧 ${n} 文件，命中 ${hits.length}`);
for (const h of hits) console.log(`  ${h.file}:${h.line} [${h.kind}/${h.level}]`);
// src/shots+kit 与 src/core 同法（不带 scope），分开统计。
```