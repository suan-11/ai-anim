# 字幕设计依据与核实边界

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

保留归档原文记录的字幕设计来源，并区分实现选择、原文核实记录与尚未确认的外部结论。

适用范围：解释本仓库引擎字幕的信息分工、断行及逐词高亮默认选择；不作为所有视频类型、所有语言或原生 Remotion 字幕组件的通用研究结论。本页未重新访问外部文献，外部核实状态均转述[归档原文](../archives/extracted/spec/CAPTIONS.md)的记录。运行时行为以[字幕规格](../specs/captions.md)为准。

## 简体中文 timed-text 规范

原文记录曾核读 [Netflix Chinese (Simplified) Timed Text Style Guide](https://partnerhelp.netflixstudios.com/hc/en-us/articles/215986007-Chinese-Simplified-Timed-Text-Style-Guide)，并摘录下列要求：

| 原文记录的规范条目 | 本仓库的采用范围与边界 |
|---|---|
| 每行 `16` 字，最多两行 | 引擎将其用于基础断行预算；长句不截断的实现允许超过期望行数，不等于严格符合平台规范 |
| 成人节目最多每秒 `9` 字 | 导出工具据此设置语速提示；当前计算规则见[字幕指南](../guides/captions.md#理解导出结果)，不是引擎输入拒绝条件 |
| 删除与画面文字相同或已被对白覆盖的冗余 forced narrative | 仓库把它作为避免重复信息的参考；forced narrative 的原始适用对象不能直接扩张为“所有逐句字幕都应删除” |
| 避免与画面文字重叠，连续字幕位置稳定 | 仓库采用保留带与固定字幕盒边缘；实际盒子仍可能超出估计矩形 |

原文另记录规范的标点排版约定没有全部采用：导出仍保留原文标点。不能仅因使用相同行宽预算，就宣称完整通过该外部规范。以上外部条目需要引用时，应再次检查当前原文及其上下文。

## 逐词高亮的依据

原文记录的书目信息为 Cojean & Martin（2021），*Reducing the split-attention effect of subtitles during video learning: might the use of occasional keywords be an effective solution?*，*L'Année psychologique*，121(4)，417–442；链接为 [DOI](https://dx.doi.org/10.3917/anpsy1.214.0417)与 [HAL PDF](https://hal.science/hal-03616023v1/file/cojean_martin_2021.pdf)。

原文称已核到书目和标题，将研究方向描述为“偶尔出现的关键词”字幕增强可能不利于学习；同时明确没有逐项核对样本量、效应量和实验细节。本页保留这条设计依据的记录，不把方向性描述当作本次已独立验证的研究结论。

“12 分钟、96 人”仍为**未核到**，不得作为事实转述。也不能由上述记录推出“字幕本身有害”，或断言引擎的逐词 karaoke 与研究中的实验处理完全等同。当前默认关闭逐词高亮，是代码中的设计选择；其开关与适用条件见[字幕规格](../specs/captions.md#33-显示窗口)。

## 观察性视频分析

原文引用 [WritePanda 的视频字幕观察文章](https://www.writepanda.ai/blog/youtube-videos-dont-burn-captions-study/)，用来支持区分画面标注与旁白字幕、避免多个阅读位置争夺注意力。原文也标注它是从业者观察性测量，不是控制实验。

本页不沿用历史帧数、视频数量或频道样本统计；也不把文章中的长视频做法扩张为所有平台都应关闭字幕。选择字幕轨或直接画入视频，仍须考虑播放方式与可访问性需求，做法见[字幕指南](../guides/captions.md#1-选择字幕交付方式)。

## 代码中记录的设计理由

[字幕层](../../src/core/captions.js)和[风格栅格](../../src/style/index.js)记录了以下实现理由；这是本仓库自己的设计解释，不是外部实验结果：

- 字幕在后处理之后合成，以优先保持文字可读性。
- 默认顶部保留带避开底部已有的说明条、出处、模板读数和页脚；改变位置时须同时让出新区域。
- 话音结束后的停留窗口用于给观众继续阅读的时间。

具体时序、位置与保留矩形限制只有[字幕规格](../specs/captions.md)一处正文，不能从这些理由推导出“任何字幕都不会碰撞”或“停留时间适合所有语速”。

## 来源

- [归档 CAPTIONS](../archives/extracted/spec/CAPTIONS.md)：§2 外部依据；§3.1 绘制取舍；§3.4 逐词高亮；§4 顶部保留带理由；附录外部依据核实状态。
- 现行实现与注释核对：[字幕层](../../src/core/captions.js)、[风格栅格](../../src/style/index.js)、[导出命令](../../scripts/cmd/subs.mjs)。
