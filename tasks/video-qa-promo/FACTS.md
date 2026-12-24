# 《卡点》v2 宣传片事实表

## 本片规格
- 时长：80.0 s（40 小节 @ 120 BPM，实际按配音词点锁定）
- 帧率与分辨率：30 fps，1920x1080，17 个镜头
- 故意黑闪演示：0.5 s（S04，已登记 waivers.json）

## 产品与实测包体（出处：d:\video-qa-mcp package.json / npm pack --dry-run）
- 版本与协议：v0.3.0，MIT
- npm 包与体积：@suan-11/video-qa-mcp，59.8 kB（23 files，0 第三方 npm 依赖）
- 运行环境：Node.js ≥ 20 + ffmpeg / ffprobe
- 工具与生态：5 个 MCP 工具，8 种字幕/词点格式，4 套引擎夹具

## 核心检测阈值（出处：d:\video-qa-mcp\src\lib\*）
- 静止上限：3.5 s（density.static_span）；冻结上限：3.0 s（freeze.long_hold）
- 稀薄窗口占比上限：25%；同时变化面积上限：33%（1/3 规则）；帧差 CV 下限：0.30
- 静音判定：整轨峰值 ≤ -60 dB
- 节拍容差：35 ms；on-beat 比例下限：70%
- 字幕：最短 cue 0.4 s；加权 CPS 上限 25；语音频带 300–3400 Hz
- 响度目标：-14 LUFS；真峰值 -1.0 dBTP；LRA 11
- 豁免理由最短长度：12 字符
- 灰度缓冲与盲审：8 fps，480x270；首 3 秒 6x1 横条 + 4x3 宫格 + SHA-256

## 实测与演示夹具数据（出处：README.zh-CN.md & examples/*/FACTS.md）
- 真实 Remotion 样片实测：103.46 BPM，中位切点偏移 192.7 ms（48s @24fps / 13.9s @60fps）
- demo-before-after：15.1 fps、24.0 fps、1.59x、70%（反例：99%）
- Remotion 夹具：3.2x、98%、60fps
- raea 夹具：98.5%、4.5x
- Manim 夹具：99.9%、3.2x
- HyperFrames 夹具：120ms、3.2x

## 刻意未写内容及原因
- 不出现竞品星标、跑分对比或贬低性表述：遵循“引擎无关”定位与合规要求。
- 不伪造 Final 自指 SHA-256：片尾自证明确标注 `Candidate build: promo-rc1.mp4`，真实 RC1 哈希、gate 报告与盲审结果待 RC1 实跑后回填。
