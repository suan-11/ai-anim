# 过夜自动化 · 执行记忆

## 2026-11-29 · reuleaux（第 4 支 / 最后一支）

- 接手时 `tasks/reuleaux/` 与 70.8s 草稿已存在（上一场 01:08–01:47 做完），但 close 段几乎空白、
  drill 段主角（轴心闭环）在真实尺度下看不见、square 百分比读数挂着「单位 w」。
  本轮只做这一支的补强 + 收尾，未动 `src/`。
- **本轮最重要的发现（会再撞）**：`packages/remotion/bridges.generated.tsx` 是在
  `anim say` 生成 `audio/narration.json` **之前**生成的 → 该任务的 Bridge 没有 `narrationData` →
  Remotion 出片里旁白时间线为空 → **整片 0 句字幕**（而 `check` 仍报「字幕层已开 / ✓ 没发现问题」）。
  修法：`node tools/gen-remotion-registry.mjs` 重生成桥接，再出片即恢复。**新建任务一律在 say 之后重生成一次。**
- 其余三处修改：close 的读数板原来 1.55s 就淡出（后 6 秒是空纸，σ 0.04）→ 留到最后一帧（σ 0.197）；
  drill 加右上「轴心轨迹 · 放大 3×」插图 + 主图取景虚线圈；`_fig.js` 的 `panelText` 加 `unit` 参数。
- `anim review <task> --only …` 会回退 legacy 引擎，本机绑 5357 端口 `EACCES` 失败 —— 改用整片 `anim review`（Remotion）。
- **独立审查者两次派单（round-1 上一场 / round-2 本场）都不返回结论**（20+ 分钟 running，无输出，最后手动 stop）。
  只有自查 ≈3.6。这是四支共同的缺口，下一场先解决派单链路。
- 交付：`out/reuleaux/reuleaux.remotion.draft.mp4`（70.8s / 960×540 / 30fps / RVC 旁白 + 字幕），check 0 floor。
- 第 4 支 = 末支，按 PLAYBOOK §5 **没有挂下一场**，`SUMMARY.md` 已更新。

## 2026-11-29 上午 · reuleaux 清欠账（用户追加"把没解决的问题解决了"）

- 三条欠账全部清零：lint-craft 空格 **12 帧 → 0 条（100/100）**、版面守门 **6/6 → 0/6 段**、
  独立审查者 **超时 → 分段并行 3 分钟返回**（前三段 3.25 / 后三段 3.17，复评三段 3.96）。
- **派单链路根因**：单次给审查者 18 帧 + 24 张图会跑不完；拆成「每路 3 段 9 帧 + 只读 2 份文档 + 8 分钟纪律」
  后就正常。以后一律分段并行。
- 两条会再撞的机制：
  - 读数板**三行以上**会被版面守门当成「三个入口」（主体之外 ≤2）——压成两行（`body`/`foot` 省略）即过；
    `labelRow` 合并后必须自己量宽，`type.measure` 不认 `tracking`，要按字素补。
  - 浅纸上的 0.05 洗色**等于没有**：图形内部会被 16×9 空格判据算成空白。主体 0.11 朱红 / 料块 0.22 石墨才够。
- 仍欠：音频 −12.7 LUFS（`mix --vo-only --target -14` 未生效）；节奏 CoV 0.18 与卡点 3/5（段长由旁白决定，无音乐轨）。
