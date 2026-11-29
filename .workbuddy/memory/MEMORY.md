# ai-anim 项目长期备注

- 四支参考任务：`tasks/dh-clock`、`tasks/gacha-prob`、`tasks/reuleaux`、`tasks/shepard-loop`；参考源只读，位于 `out/_reference-source-pack/`。
- 新任务先写 `brief.mjs` 的 `opening.version:1` 契约，再跑 `anim brief`；首秒事件必须早于 1s，设问与承诺必须早于 3s。
- shepard-loop 声床必须用连续 `shepard-risset-sweep-35s.wav`，不要用 `shepard-steps-35s.wav`；当前配置是 `shepard-sweep-bed-70s.wav` + `shepard-loop-sweep-mix.mp3`，总长 45.6s，overlap 0.6。
- `anim mix --vo-only --target -14` 对本项目 VO 不生效；需要时直接对 VO 跑 ffmpeg loudnorm，并复测 LUFS/时长。
- Windows 下 Vite `import.meta.glob('/tasks/*')` 可能展开成盘符相对路径；`vite.config.mjs` 已有仅解析真实存在文件的插件。Chrome 访问私有 Vite 需 `--no-proxy-server`，已写入 `session.mjs`。
- `scene-harness` 接受 `labelRow` 的非空颜色字符串数组；不要把它退化成多段文字块。
- `anim say <task> --pin-timing` 可只改一句旁白并钉住 slot；改后必须核对 timing 的 slot/start。
- 提交钩子可能跑超过 2 分钟，提交命令要给足超时；不要跳过钩子。
- 2026-11-29 封存欠账：四支最新草稿/正式视频未出，独立开头评分 pending，gacha round-4 评审包不完整，reuleaux/shepard 无最新完整评审包。详见 `docs/history/REFERENCE-IMPROVEMENT-2026-11-29.md`。
