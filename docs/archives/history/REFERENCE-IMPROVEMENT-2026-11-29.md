# 四支参考片改进：封存说明

封存时间：2026-11-29 16:44（UTC+8）。

## 1. 本次范围

本地四支任务：

- `tasks/dh-clock`
- `tasks/gacha-prob`
- `tasks/reuleaux`
- `tasks/shepard-loop`

参考源只读，不覆盖、不修改：

- `out/_reference-source-pack/tasks/diffie-hellman-clock`
- `out/_reference-source-pack/tasks/gacha-probability`
- `out/_reference-source-pack/tasks/reuleaux-triangle`
- `out/_reference-source-pack/tasks/shepard-loop`

本轮以保留本地旁白、时间轴和既有风格为前提，只做局部改进，不整包复制参考任务。

## 2. 已完成

### 2.1 通用与工具修复

- `tools/scene-harness.mjs`
  - 与真实 `TextKit` 对齐：允许 `labelRow` 一次绘制多段颜色时传入非空字符串数组。
  - `alphaOfColor()` 对颜色数组取整行最大透明度，避免把透明文字误算成可见。
  - 修复后 `reuleaux` 由 36 条颜色误报回到 0 错误、0 警告。
  - 相关测试曾通过：`test-layout` 57 项、`test-harness-checks` 17 项。
- `vite.config.mjs`
  - 增加 Windows 盘符路径解析插件，修复 `import.meta.glob('/tasks/*')` 被展开成 `../../../d:/...` 后无法导入、页面启动超时的问题。
- `scripts/lib/cli/session.mjs`
  - Chrome 启动参数加入 `--no-proxy-server`，避免系统代理拦截本地私有 Vite。
- 四支任务的 `brief.mjs`
  - 均补充 `opening.version: 1` 契约。
  - `node scripts/anim.mjs brief <task>` 四支全部通过声明与时序校验。
- 四支任务最新离线复核
  - `node tools/scene-harness.mjs <task>` 均为 0 错误。
  - `reuleaux` 为 0 警告；其余三支仍有版面文字块偏多警告。

### 2.2 dh-clock

- 右栏改为深钴蓝读数板，文字反白，强调色改用较亮的 `P.ember`，解决浅纸细线框导致的明暗过平。
- `hook`：增加早段公开值、私密指数说明和 `p=17 · g=3`；公开牌从画面内缘入场，不再从画外锚点起步。
- `exchange`：
  - 15 从 Bob 侧交换到 Alice 侧，13 从 Alice 侧交换到 Bob 侧，采用不同高度弧线，避免中途重叠。
  - 修正 Alice/Bob 与两列运算的归属。
  - 两条轨迹使用同一半径，以实线/虚线区分双方，终点真正重合。
  - 增加 `4×6=24≡8 (mod 16) · 3⁸≡16 (mod 17)`，解释指数周期与共同余数。
- `dlog`：只单调枚举指数 0–4，不再先扫到 16 再回跳；命中行独立高亮，命中后显示完整表作为淡背景。
- `params / alice / bob`：补公开计算式与总式，填补右栏下部空白。
- `close`：深色盘面承载密度环与反白结论；文案改为“约 2²⁰⁴⁸ 量级”“至多枚举 16 个指数”，并补密钥派生与身份认证提示。
- 修正 Alice 第四跳说明中的乘积错误：`10×3=30≡13`。
- 旁白归一化后实测：`-14.3 LUFS`、采样峰值 `-3.6 dBFS`。
- 完整 `anim check dh-clock` 曾达到 `Floor 0 FAIL`，Remotion 与旧引擎抽样一致；之后只做了入场坐标与音频封装修改，未重跑完整 check。
- 最新评审包：`out/dh-clock/review/round-5` 已完整生成；`opening/review.json` 仍为 `pending`，未做独立评分。

### 2.3 gacha-prob

- 保留统一口径：独立 `10.7374%`、固定袋新袋 `0%`、PRD 重置后 `1.9491%`；保留常驻记分板和 h-riso 深墨板。
- `bag`：
  - 洗牌的 x/y 都按原槽到目标槽插值，两张牌走相反弧线，跨行不再瞬移。
  - `reveal` 真正控制命中卡显现。
  - 洗牌标签显示第 n/9 步与交换位置。
- `iid`：游标按离散落点前进，范围固定为 0–10，不再出现第 11 抽或斜穿台阶。
- `prd`：提前显示条件说明，补充“命中后计数重置”，分隔线移到矢量层。
- `_spec.js`：`drawPlate` 统一绘制眉标短线，`plateKicker` 只负责文字，避免 `flush` 后产生孤儿线。
- `compare`：标题线和结论线移到 `flush` 前，并明确“长期命中率 20%”。
- `close`：20% 与三列结论提前出现，给片尾留出阅读时间。
- 中断前一个子代理已给 `brief.mjs` 补充开头契约，封存保留。
- 修正对比句旁白顺序为“十点七四、零、一点九五”，与画面及记分板一致。
  - `node scripts/anim.mjs say gacha-prob --pin-timing` 成功，只重合成 1 句。
  - 六段 slot/start 与修改前完全一致，总长仍为 `69.60s`。
- 完整 `anim check gacha-prob` 曾达到 `Floor 0 FAIL`，双渲染器抽样一致；旁白实测 `-13.7 LUFS`。之后修改了对比句音频，未重跑完整 check。
- 最新评审包：`out/gacha-prob/review/round-4` **不完整**，不能当作完整评审证据；独立开头审查为 `pending`。

### 2.4 reuleaux

- 保留深墨读数板、零版面违规、4Hz 数字量化、3×插图与既有入场节奏。
- `width`：
  - 构造顶点随轮廓旋转，不再漂在轮廓外。
  - 只突出当前活动圆心和半径，已完成弧退回墨线。
  - 增加上下切点；卡尺未合拢时读数显示构造半径，合拢后才显示间距 1.000。
- `roll`：
  - 地面与轮子统一使用 `cameraX=pose.center.x`。
  - 上板刻线按板材料坐标移动，不再被坐标抵消成静止。
  - 读数改为同一姿态下真实轮心水平位移，不再用 `π×线性进度` 冒充瞬时位移。
  - 高度曲线峰位修正为 60°/180°/300°。
- `square`：
  - 不再把四段角部曲线按进度硬拼成假扫掠多边形。
  - 最终包络完整揭示后才显示 `98.77%`；转动中显示真实角度。
  - 轮心轨迹移到本体填充之后，避免被纸色盖掉。
- `drill`：插图轴心与主图使用同一 `pose.center`；尺寸说明改为 x/y 单轴偏移上限 `0.0774`。
- `close`：文案回扣“宽度处处相同”和“板等高 ≠ 轮心等高”。
- 旁白归一化后实测：`-14.2 LUFS`、采样峰值 `-3.2 dBFS`。
- 完整 `anim check reuleaux` 曾达到 `Floor 0 FAIL`，双渲染器抽样一致；之后只做了音频封装修改，未重跑完整 check。
- 最新完整评审包仍是旧版 `round-4`；`round-5` 只有 `opening/context.json`，**未形成新版完整评审包**。

### 2.5 shepard-loop

- 发现原 `shepard-bed-70s.wav` 前 35 秒与阶梯版逐字节一致，并非连续滑音。
- 已用参考包 `shepard-risset-sweep-35s.wav` 生成：
  - `audio/shepard-sweep-bed-70s.wav`
  - `audio/shepard-loop-sweep-mix.mp3`
- 新声床两个 35 秒半段 SHA256 均与连续滑音参考一致；`task.config.mjs` 已切换到新声床与新混音。
- 新混音实测 `-14.4 LUFS / -1.27 dBTP`，时长 `45.60s`。
- 段交叠由 0.5 调整为 0.6，与 `audio/timing` 的段起点一致，总长由 46.1s 校准为 45.6s。
- `layers`：固定 440 Hz 包络峰与动态“当前最响层”分开标记。
- `sweep`：补高端淡出、低端补入的方向箭头。
- `close`：区分“物理：每层都在升”和“听感：一直向上”。
- `steps`：曾尝试叠加绝对阶梯相位游标，复核后判断会误导为与连续声床逐拍同步，已撤回；只保留机制示意和 36ms 说明。
- `kicker` 不再在 `flush` 后补短线，消除运行期孤儿线警告。
- 完整 `anim check shepard-loop` 曾跑通双渲染器抽样，但当时因缺开头契约而红；补契约后未重跑完整 check。
- 尚未生成 `out/shepard-loop/review` 最新评审包，独立开头审查未开始。

## 3. 子代理执行情况

- 四个只读分析子代理完成了源码/画面对照，结论用于本轮修改。
- 一个抽卡实施子代理及四个验收子代理均因账号 429 频率限制失败，未交付其承诺的 check、评审或草稿。
- `finish-gacha` 中断前只改了 `brief.mjs` 的开头契约，已保留。
- 封存中的全部其余代码、音频与验证工作由主会话完成；没有把失败子代理结果记为完成。

## 4. 未完成与不能据此宣称通过的事项

1. **没有生成基于最新源码的草稿或正式视频。** 工作区旧草稿不能当作本轮交付物。
2. 四支片子的独立开头评分均为 `pending`，没有独立审查者签名，不能宣称开头门通过。
3. 最新完整评审包不齐：
   - `dh-clock round-5` 完整。
   - `gacha-prob round-4` 不完整。
   - `reuleaux` 只有旧版完整评审包。
   - `shepard-loop` 尚无评审包。
4. 最后几处修改后未重跑完整 `check`：dh 入场坐标、gacha 对比句音频、两支旁白归一化、sheppard 眉标孤儿线修复。
5. 仍有版面警告：dh/gacha/shepard 文字块偏多；dh 另有主体区文字与个别出画警告。
6. 四支均报告字幕跨场景切换、镜头时长 CoV 偏低；dh/reuleaux/gacha 还有卡点与拍不对齐提示。未处理，也未写豁免。
7. 抽卡对比句新 VO 已生成且时间轴未漂移，但尚未做带新旁白的整片试听与视频验证。
8. 未对参考任务重新渲染，参考对照主要是源码、数据、既有静帧与画面对照。

## 5. 接下来按顺序做

1. 先跑最新离线检查与分镜：
   ```sh
   node tools/scene-harness.mjs dh-clock
   node tools/scene-harness.mjs gacha-prob
   node tools/scene-harness.mjs reuleaux
   node tools/scene-harness.mjs shepard-loop
   node scripts/anim.mjs brief dh-clock
   node scripts/anim.mjs brief gacha-prob
   node scripts/anim.mjs brief reuleaux
   node scripts/anim.mjs brief shepard-loop
   ```
2. 重新生成完整评审包，不再使用不完整轮次：
   ```sh
   node scripts/anim.mjs review dh-clock
   node scripts/anim.mjs review gacha-prob
   node scripts/anim.mjs review reuleaux
   node scripts/anim.mjs review shepard-loop
   ```
3. 调用频率恢复后，由与主模型同级别的独立审查者真实观看每支 `opening/opening.mp4` 和 `payoff.mp4`，再填写各自的 `opening/review.json`；不得为了命令变绿而填分。
4. 重跑完整检查：
   ```sh
   node scripts/anim.mjs check dh-clock
   node scripts/anim.mjs check gacha-prob
   node scripts/anim.mjs check reuleaux
   node scripts/anim.mjs check shepard-loop
   ```
5. 处理明确的出画、遮挡与误导性读数；对文字块偏多、字幕跨切点、卡点和 CoV 警告逐项决定修正或留痕豁免。
6. 用户看最新关键帧后，再出草稿：
   ```sh
   node scripts/anim.mjs video dh-clock --draft --segments 10
   node scripts/anim.mjs video gacha-prob --draft --segments 10
   node scripts/anim.mjs video reuleaux --draft --segments 10
   node scripts/anim.mjs video shepard-loop --draft --segments 10
   ```
7. 对草稿做 `ffprobe` 与 `anim qa`，用户确认后才进入正式渲染；本封存不包含发布上线。

## 6. 打包内容

桌面压缩包按以下结构封存：

```text
README-交付说明.md
tasks/dh-clock/
tasks/gacha-prob/
tasks/reuleaux/
tasks/shepard-loop/
shared/   # 本轮涉及的共享工具与 Remotion 注册文件
```

四支任务目录包含场景、配置、分镜、旁白、timing、素材和音频。`shared/` 只用于放回同一 `ai-anim` 仓库，**压缩包不是可脱离引擎独立运行的完整项目**。
