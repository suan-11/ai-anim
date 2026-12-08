# 运动人格与三条「审美判据」（可选声明，不僵化）

> 这套东西回答的是**「这一支片子怎么动」** —— 风格包管视觉（配色/字体/母题），这里管运动。
> 灵感与数值来源：[LottieFiles/motion-design-skill](https://github.com/LottieFiles/motion-design-skill)（MIT，已 vendor 在 `skills/motion-design/`）。

## 为什么需要

换风格只换**看**，不换**动**。于是同一支片子里每个镜头各弹各的：一个 overshoot 20%、下一个 2%，
观众说不出哪里不对，只觉得「不像一个人做的」。这一层只回答一件事：**属于哪种运动气质**，其余由它给**区间**。

## 用法：一个可选字段

```js
// task.config.mjs
motion: {
  personality: 'premium',   // premium / corporate / playful / energetic
  emotion: 'calm',          // 自由文本，只进报告
  intensity: 1,             // 整体缩放系数（0.7 = 这一档收 30%）
  exempt: ['overshoot'],    // 显式豁免；也可行内写 // motion:allow overshoot
},
```

| 人格 | 时长档 quick / standard / slow（秒） | 回弹上限 |
|---|---|---|
| `playful` | 0.12–0.3 / 0.24–0.5 / 0.4–0.8 | 20% |
| `premium` | 0.3–0.55 / 0.45–0.8 / 0.7–1.4 | 4% |
| `corporate` | 0.18–0.35 / 0.3–0.55 / 0.45–0.9 | 3% |
| `energetic` | 0.08–0.2 / 0.16–0.36 / 0.3–0.6 | 30% |

> 数值是把 skill 里的 UI 毫秒表**换算成秒并向外放宽** —— 参考区间，不是规格。

## 三条判据（默认只报不拦，`--strict` 才当门）

```sh
node tools/lint-motion-persona.mjs <任务> [--strict]   # 时长档 / 缓动族 / 回弹
node tools/lint-easing-direction.mjs <任务> [--strict] # 进 out* · 出 in* · 位移别线性
node tools/lint-concurrency.mjs <任务> [--strict]      # 一屏里有多少东西在动（1/3 规则，--cell / --cells / --area / --blocks）
```

| 判据 | 抓什么 | 豁免 |
|---|---|---|
| P1 时长档 | 场景里 `prog(t, a, b)` 字面量跨度太快 / 太慢的比例（>35% 才报；**可判的跨度 <4 处 ⇒ 退出码 2「判不了」**） | `exempt: ['duration']` |
| P2 缓动族 | 缓动名不属于这一档；**拼错的**单独点名（会静默退化成 linear） | `exempt: ['easing']` |
| P3 回弹 | `spring(elapsed, target, stiffness, damping)` 的预估 overshoot 超上限（**取第 3、4 参**）；参数是表达式时记「判不了」；`outBack/outElastic` 视为回弹族 | `exempt: ['overshoot']` |
| D1/D2/D3 | 位移配线性 / 入场用 ease-in / 出场用 ease-out（只做行内共现，不做语义分析） | 行内 `// motion:allow easing` |
| C1 同时运动 | 相邻帧变化面积占比**中位数 >0.33** 或运动主体数**中位数 >6**（默认参考线；从成片解帧算，成功读取任务段表时跳过切点 ±0.25s；独立 `--file` 无段表不排除切点） | `--area` / `--blocks` 分别覆盖面积 / 主体数上限 |

## 设计原则（改之前先读）

1. **可选**：人格判据不写 `motion` ⇒ 退出码 2（skipped），**不假装通过也不扣分**；
   人格判据的可判 `prog` 跨度 <4 处、或 spring 参数读不出字面量，均记入 `unjudged`；
   **有 `unjudged` 且没有超预算项时退出码 2**；若同时有超预算项，默认只报、`--strict` 退出码 1，判不了的项仍不是通过。
   缓动方向判据扫不到文件或 0 处 `prog` 时也为退出码 2；该判据不要求声明 `motion`；
2. **区间不是定值**：人格预算来自配置中的 `motion.personality`，`motion.intensity` 缩放时长区间与回弹上限，缓动族不缩放；
   `lint-motion-persona` CLI 只有 `--strict` / `--json`，没有阈值覆盖选项。同时运动判据另有 `--area` / `--blocks` 等开关（见上）；
3. **可豁免**：`motion.exempt` 或行内注释 —— 等距尺、机械感、匀速滚动屏用线性是**对的**。

## 自检

```sh
node tools/test-motion-persona.mjs    # 40 项（声明解析 / 区间缩放 / overshoot / 三个扫描器（含嵌套括号与四参 spring）/ 三类方向矛盾 / 豁免）
node tools/test-concurrency.mjs       # 14 项（栅格面积 / 连通分量 / 阈值 / 碎块不计）
```

两条都是纯 JS，不需要 GPU、不联网。

扫文件的口径（人格与缓动方向两个静态判据一致）：从 `tasks/<任务>/` **递归读取全部 `.js` / `.mjs` 文件**，
不限于 `scenes/` 或任务根目录；其中包含 `task.config.mjs`。
**纯配置档任务**（只有 `task.config.mjs`、没有 `scenes/`）因此也能扫到；
反过来，**有 `scenes/` 的任务也会读 `task.config.mjs`** —— 登记在那里的 `// motion:allow` 行不会丢。
