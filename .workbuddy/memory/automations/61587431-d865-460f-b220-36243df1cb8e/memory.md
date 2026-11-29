# 过夜自动化 · 执行记忆

## 2026-11-29 · gacha-prob（第 3 支）

- 做完：6 段全手写（hook/iid/bag/prd/compare/close），check 0 错，草稿
  `out/gacha-prob/gacha-prob.remotion.draft.mp4`（69.6s / 960x540 / 30fps / RVC 旁白）。
- **关键陷阱（下次带 h-riso 或任何 view 风格一定会再撞）**：`src/style/panels.js` 里
  `h-riso.view.paper/ink/accent` 写的是十六进制**字符串**，而 `Pass.set()` 只认数字/数组/纹理，
  字符串被静默跳过 → uniform 保持 0 → **整帧印成黑纸**（亮度 0.037，只有字幕可见，check 也报 ✓）。
  兜法：在 task.config 里显式重写 `style.view`，用 `hexToLinear('#f3ecd8')` 等转成线性 RGB。
  未改 `src/`（按作业单要求）。
- 网点（halftone cell 4）的实测下限：`amount: 1` + `passes: 2` 时 30px 正文与 4px 线条**全被吃掉**；
  用 `passes: 1, amount: 0.62` 才把正文救回来，代价是网点变成"淡印刷"。
- 版面读数：修完后 Remotion 亮度 0.68–0.74 / σ 0.20（h-riso 是浅底，亮度高是正常的）。
- 未做：`anim review` 的独立评审结论未落进 notes 前就交了（时间闸）；prd 段 10.6s 前板上半区偏空。
- 链式唤醒：已把 `reuleaux` 挂成一次性会话。
- 独立评审（round-1）均分 3.4：hook 3.4 / iid 3.5 / close 3.3，按清单改完未复评（PLAYBOOK：≥3.0 直接改完交）。
  评审指出的三条已落地：close 板 840x440→960x500 并补三列结局读数；iid 板上读数改成跟已落级数走（原来出现「六级台阶+板上 1.0000」）；
  26px 轴标签升 30px / alpha 0.92、游标读数垫纸色块移出折线、hook 的「0.8¹⁰」红字改纸色、卡→板的 40px 直连改折线引线。
- `anim review --only` 会误报「21–60s 没有场景」的空档 —— 筛选子集的假警报，全片时间线是完整的。
- 评审包的 9 帧 + board 留在 `out/gacha-prob/review/round-1/`，下一场要复评可直接用。

## 2026-11-29 · gacha-prob 返工（用户：整片下来不知道在讲什么）

- 根因不是画面质量，是**口径**：原版四段各用一套起点（独立 / 新袋 / 重置后 / 随机起点），
  观众要自己换三次尺子；而且 hook 从没把问题说出口。
- 改法：全片只留 README「本轮起点」一列 → 10.74% / 0% / 1.95%，随机起点那列整片删；
  旁白编号「规则一二三」；右栏板下常驻三行**记分板**（`_spec.js: boardLines/boardText`），
  每讲完一条填一行，compare 就是它长大；iid 全片改百分数（不再出现 0.1074）。
- 教训（可复用到任何多机制对比片）：**一屏只能有一把尺子**。多个口径要讲，就得先讲清
  「这是另一个问题」，否则观众只记住「数在乱跳」。常驻一个进度构件，比每段都重新起头有效。
- 踩坑：`lines.*` 只要写在 `text.clear()` 之后就永远不会被画（不报错）。bag 的十个小格就这么丢过一次。
