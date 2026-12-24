// @ts-check
/**
 * video-qa-promo —— 《卡点》v2 结构化分镜。
 * 校验：node scripts/anim.mjs brief video-qa-promo --require-opening
 */
import timing from './audio/timing.mjs';

const S = (id) => {
  const row = timing.scenes.find((x) => x.id === id);
  if (!row) throw new Error(`timing.mjs 缺少段 ${id}`);
  return row;
};

export default {
  title: '卡点：AI 视频出厂前的最后一道门禁',
  logline: '卡住废片放行好片：零依赖跨引擎视频质检与盲审门禁',
  audience: '用 Remotion/Manim/HyperFrames/AI 做视频的开发者与创作者',
  duration: timing.total,
  style: {
    name: 'flat',
    signals: [
      '墨黑底（#0B0D10）零杂波，红（floor）/琥珀（reflex）/灰（finish）直接映射三层判定',
      '顶部 y=10%–14% 四十齿孔时间轴 + 红播放头 + 实时音频包络贯穿全片',
      'B站横版安全区净空约束：顶部 10% 与底部 12% 留白，硬字幕居中 y=864–934',
    ],
    flipped: [
      '翻掉全片居中大字硬切 PPT（全部概念落在时间轴与画中画解剖视口中）',
      '翻掉伪造 Final 自指 SHA-256（改为 RC1 实测报告与隔离盲审真实产物）',
      '翻掉底端 12% 堆叠 HUD 压字幕（时间轴上移至 y=10%–14% 避开平台控件）',
    ],
  },
  world: {
    background: 'flat 墨黑底（#0B0D10）纯色摄影棚背景，三色语义严格对应 floor/reflex/finish',
    camera: '缓动推拉并在 ≤0.8s 内停稳，全片禁止匀速漂移',
    motif: '顶部 y=10%–14% 四十齿孔时间轴 + 红色播放头 + 迷你音频包络贯穿全片',
  },
  opening: {
    version: 1,
    anomaly: {
      at: 0.3,
      what: '顶部齿孔时间轴划出，3×2 六个 AI 渲染窗弹出并全数亮起绿勾 DONE',
    },
    impact: {
      at: 0.9,
      what: '六窗陆续浮现 STATIC 4.5s、BLACK 1.0s、99%? 等真实隐患角标，与绿勾形成反差',
    },
    question: {
      at: 1.85,
      what: '右上角从 RENDER 6/6 DONE 翻红为 QA GATE: 0/6 CHECKED，渲染完成不等于能直接发',
    },
    promise: {
      at: 2.55,
      what: '展示出厂前最后一道门禁：用 5 个 MCP 工具在交付前把关',
    },
    payoff: {
      segment: 's11_qa_facts',
      at: 2.5,
      what: '跨引擎抽取文案数字与 FACTS.md 核对，过滤布局参数与计数器中间帧，仅放行可核实内容',
    },
  },
  segments: [
    {
      id: 's01_hook', role: 'hook', at: S('s01_hook').start, dur: S('s01_hook').slot,
      hero: '顶部 40 齿孔时间轴与 3×2 六个 AI 渲染预览窗',
      metaphor: '六个渲染完成的窗口挂着不同病灶角标，揭示快不等于能看',
      motion: { primary: '时间轴 0.45s 划出，六窗错峰弹出并在 0.9s 后亮起隐患角标', secondary: '右上状态胶囊在 1.75s 从绿转红', ambient: '顶部波形包络随 120 BPM 微脉动' },
      peak: { at: 2.0, what: '六窗隐患角标全显且右上角切换为 QA GATE: 0/6 CHECKED' },
      stateDiff: '黑底展开顶部时间轴与六个带隐患标签的渲染窗口',
      relayTo: 'top-rail', onscreen: ['AI 批量交片', '0/6 CHECKED'], build: 'custom',
    },
    {
      id: 's02_xray', role: 'bridge', at: S('s02_xray').start, dur: S('s02_xray').slot,
      hero: '居中画中画 before 样片与竖直 X 光扫描线',
      metaphor: '扫描线切开看似合格的成片，显影出匀速漂移线与未核实数字红框',
      motion: { primary: '六窗收拢为画中画，扫描线 0.6s 缓动横扫', secondary: '右侧空白诊断卡弹出', ambient: '顶部播放头按拍推进' },
      peak: { at: 3.2, what: '扫描线扫过画中画显影匀速与 99% 红框标注' },
      stateDiff: '由六窗转为单画中画并透视出异常标注',
      relayTo: 'top-rail', onscreen: ['X 光扫描', '正在体检'], build: 'custom',
    },
    {
      id: 's03_static', role: 'data', at: S('s03_static').start, dur: S('s03_static').slot,
      hero: '画中画幻灯片与越界变红的 3.5s 加速计时器',
      metaphor: '静止超过三秒半触发 density.static_span 并砸下 NG 印章',
      motion: { primary: '计时器从 0.0s 加速走到 3.5s 变红，NG 印章弹簧砸下', secondary: '右栏诊断卡定稿阈值', ambient: '顶部时间轴高亮当前段' },
      peak: { at: 2.2, what: '3.5s 越界瞬间砸下 NG 印章' },
      stateDiff: '静止画面被计时器标红并定稿诊断卡',
      relayTo: 'top-rail', onscreen: ['static_span', '> 3.5s'], build: 'custom',
    },
    {
      id: 's04_blackflash', role: 'data', at: S('s04_blackflash').start, dur: S('s04_blackflash').slot,
      hero: '0.5s 全屏真纯黑窗口与 black.mid_film 诊断卡',
      metaphor: '刻意保留半秒真黑闪，为片尾演示合规证据豁免埋下真实伏笔',
      motion: { primary: '1.76–2.26s 切全屏纯黑，回亮后砸 NG 印章', secondary: '右栏亮出待豁免角标', ambient: '纯黑期仅保留低频脉冲' },
      peak: { at: 2.5, what: '纯黑回亮砸下 black.mid_film 印章' },
      stateDiff: '正常播放跌入 0.5s 纯黑再回亮标记待豁免',
      relayTo: 'top-rail', onscreen: ['black.mid_film', '0.5s 纯黑'], build: 'custom',
    },
    {
      id: 's05_fakenum', role: 'data', at: S('s05_fakenum').start, dur: S('s05_fakenum').slot,
      hero: '99% 字幕截图与 FACTS.md 撞表弹回动画',
      metaphor: '未登记事实表的数字飞向真值表时被弹开标红',
      motion: { primary: '99% 胶囊飞向右侧 FACTS.md 撞击弹回', secondary: 'NG 印章与 facts.unverified_number 卡片定稿', ambient: '顶部波形同步推进' },
      peak: { at: 2.5, what: '99% 撞击 FACTS.md 弹回标红 UNVERIFIED' },
      stateDiff: '编造数字与事实表对账失败并拦截',
      relayTo: 'top-rail', onscreen: ['facts.unverified', '99% 查无此人'], build: 'custom',
    },
    {
      id: 's06_offbeat', role: 'data', at: S('s06_offbeat').start, dur: S('s06_offbeat').slot,
      hero: '画中画错位剪辑轴与 192.7 ms 偏移标尺',
      metaphor: '切点与绿色底鼓网格错开近两百毫秒，触发 rhythm.off_beat',
      motion: { primary: '红色偏移箭头拉出 192.7 ms 标注', secondary: 'NG 印章与诊断卡定稿', ambient: '主片时间轴仍严丝合缝踩拍' },
      peak: { at: 2.6, what: '192.7 ms 红色偏移标尺全显并盖 NG 章' },
      stateDiff: '画中画切点与鼓点脱离并标定阈值',
      relayTo: 'top-rail', onscreen: ['rhythm.off_beat', '192.7 ms'], build: 'custom',
    },
    {
      id: 's07_gate', role: 'bridge', at: S('s07_gate').start, dur: S('s07_gate').slot,
      hero: '六大视频引擎标签与红色金属交付闸门',
      metaphor: '不论哪个渲染器出片，交付前都必须经过同一道门禁',
      motion: { primary: '镜头 0.6s 缓动拉远停稳，红色闸门重重落下', secondary: '六引擎标签依次排列在闸门前', ambient: '顶部时间轴全程同步' },
      peak: { at: 2.0, what: '红色闸门落下卡住交付通道' },
      stateDiff: '由局部病灶拉远为跨引擎统一交付闸门',
      relayTo: 'top-rail', onscreen: ['六大引擎', '交付门禁'], build: 'custom',
    },
    {
      id: 's08_qa_video', role: 'mechanism', at: S('s08_qa_video').start, dur: S('s08_qa_video').slot,
      hero: '单遍扫描线与六项体检指标实时 JSON 面板',
      metaphor: '一次 ffmpeg 解码同时完成黑场、静帧、运动、响度与 B 站安全区检查',
      motion: { primary: '扫描线扫过样本轴依次点亮五项检查', secondary: '右侧 JSON reflex 从 3 翻绿为 0', ambient: '8fps 480×270 灰度网格示意图微动' },
      peak: { at: 6.5, what: '右侧 JSON 翻绿且 PASS 灯亮起' },
      stateDiff: '一遍扫描把 reflex 异常清零并亮绿灯',
      relayTo: 'top-rail', onscreen: ['01 · qa_video', '8fps 480x270'], build: 'custom',
    },
    {
      id: 's09_qa_rhythm', role: 'mechanism', at: S('s09_qa_rhythm').start, dur: S('s09_qa_rhythm').slot,
      hero: '底鼓起音脉冲线与最小二乘节拍网格吸附动画',
      metaphor: '先听底鼓重建节拍网格，再把偏移 192.7 ms 的切点吸回 0.0 ms',
      motion: { primary: '绿色节拍网格展开，切点吸附归零', secondary: 'BPM 读数定格 120.00 / 100% on-beat', ambient: '鼓点柱按拍点脉冲' },
      peak: { at: 5.5, what: '所有切点吸附归零 0.0 ms 并亮 PASS' },
      stateDiff: '错位切点被吸附对齐到最小二乘网格',
      relayTo: 'top-rail', onscreen: ['02 · qa_rhythm', '0.0 ms 偏移'], build: 'custom',
    },
    {
      id: 's10_qa_captions', role: 'mechanism', at: S('s10_qa_captions').start, dur: S('s10_qa_captions').slot,
      hero: '8 类字幕格式卡与 300–3400Hz 语音频带对位轨',
      metaphor: '把有字无声与有声无字的异常 cue 揪出并拉齐到语音频带上',
      motion: { primary: '8 类格式卡片点亮，异常 cue 标红后对齐语音频带', secondary: '加权 CPS 上限 25 标尺显示', ambient: '语音包络绿带平缓流动' },
      peak: { at: 6.0, what: '两条异常 cue 对齐绿带并亮 PASS' },
      stateDiff: '孤立字幕与漏字幕语音段完成音画对位',
      relayTo: 'top-rail', onscreen: ['03 · qa_captions', '8 种格式'], build: 'custom',
    },
    {
      id: 's11_qa_facts', role: 'mechanism', at: S('s11_qa_facts').start, dur: S('s11_qa_facts').slot,
      hero: '四引擎源文件飞线对账 FACTS.md 与两个过滤特写卡',
      metaphor: '可见文案数字精确对账，同时把计数器中间帧与布局参数过滤干净',
      motion: { primary: '四条连线飞入 FACTS.md 逐行打勾，反例 99% 弹红；2.7s 展开右栏两张特性卡', secondary: 'Manim 布局数值被灰色删除线划掉', ambient: '顶部时间轴持续走位' },
      peak: { at: 4.8, what: '右栏计数器终值折叠与布局过滤特写全显并盖 PASS 4/4 章' },
      stateDiff: '多格式源码数字对账完成且过滤零误报',
      relayTo: 'top-rail', onscreen: ['04 · qa_facts', 'FACTS.md'], build: 'custom',
    },
    {
      id: 's12_blind', role: 'mechanism', at: S('s12_blind').start, dur: S('s12_blind').slot,
      hero: '两张匿名接触表、黑条遮罩盲审员与叙事四问清单',
      metaphor: '让不知情的隔离审片员只看首 3 秒横条与 12 宫格先盲审，再揭盲核对',
      motion: { primary: '视频打包出 6×1 与 4×3 两张图与 SHA-256，揭盲后四问逐项打勾', secondary: '火漆 SEALED 盖章', ambient: '顶部播放头稳步推进' },
      peak: { at: 6.2, what: '叙事四问全勾并盖下 SEALED 火漆' },
      stateDiff: '盲审信息隔离封箱并在揭盲后核验封存',
      relayTo: 'top-rail', onscreen: ['05 · review_blind', 'SEALED'], build: 'custom',
    },
    {
      id: 's13_govern', role: 'compare', at: S('s13_govern').start, dur: S('s13_govern').slot,
      hero: '三层判定闸门与 waivers.json 证据豁免校验单',
      metaphor: '红线与坏报告绝不放水，合规豁免必须写清规则与 ≥12 字证据',
      motion: { primary: '前 2.5s 三色闸门落下，后 3.5s 演示短理由与通配符被拒后合规归档', secondary: 'external.invalid_report 亮红提示诚实失败', ambient: '顶部时间轴同步走位' },
      peak: { at: 6.2, what: '合规豁免单绿勾归档到 .video-qa/waivers.json' },
      stateDiff: '展示从拒收无效豁免到合规写证据归档',
      relayTo: 'top-rail', onscreen: ['三层判定', 'waivers.json'], build: 'custom',
    },
    {
      id: 's14_ci', role: 'data', at: S('s14_ci').start, dur: S('s14_ci').slot,
      hero: '59.8 kB 零依赖规格卡与终端 gate --strict 实跑输出',
      metaphor: '纯本地一条命令即可接入工作流与 CI，不联网、不要云端密钥',
      motion: { primary: '左卡逐项点亮 0 依赖与 59.8 kB，右终端输出 PASS gate 与 CI 绿勾', secondary: 'node_modules 图标划掉', ambient: '终端光标稳步闪烁' },
      peak: { at: 5.5, what: '终端输出 PASS gate 且 CI 状态变绿' },
      stateDiff: '零依赖规格与一行 CI 命令完成落地',
      relayTo: 'top-rail', onscreen: ['59.8 kB · 0 依赖', 'PASS gate'], build: 'custom',
    },
    {
      id: 's15_rc1_gate', role: 'close', at: S('s15_rc1_gate').start, dur: S('s15_rc1_gate').slot,
      hero: 'promo-rc1.mp4 候选片真跑 gate 报告面板与 S04 豁免单',
      metaphor: '用真实候选片 RC1 报告自证，S04 黑闪的唯一豁免正出自本片前面',
      motion: { primary: '前 0.65s 缓动定格，1.4s 高亮 waived:1 展开右侧 S04 豁免单', secondary: '4.1s 右下盖上 GATE PASS 印章', ambient: '顶部时间轴接近终点' },
      peak: { at: 5.2, what: 'gate-report.rc1.json 与 S04 真实豁免单同时定格并盖章 GATE PASS' },
      stateDiff: '由工具能力切换为本片 RC1 真实门禁报告',
      relayTo: 'top-rail', onscreen: ['promo-rc1.mp4', 'GATE PASS'], build: 'custom',
    },
    {
      id: 's16_rc1_blind', role: 'close', at: S('s16_rc1_blind').start, dur: S('s16_rc1_blind').slot,
      hero: 'RC1 真实 6×1/4×3 接触表与隔离盲审员 blind.json 便签',
      metaphor: '展示 RC1 盲审真实产物与修订记录，证明连自己的片子都不放水',
      motion: { primary: '左展两张真实接触表，右揭盲审便签并逐项打勾四问', secondary: '底注 Final 已复跑 gate 附于 Release', ambient: '顶部时间轴进入倒数第二段' },
      peak: { at: 6.0, what: '真实盲审便签与 SEALED 封存同时显现' },
      stateDiff: 'RC1 门禁之后叠加隔离盲审真实凭证',
      relayTo: 'top-rail', onscreen: ['RC1 隔离盲审', '双报告附 Release'], build: 'custom',
    },
    {
      id: 's17_cta', role: 'close', at: S('s17_cta').start, dur: S('s17_cta').slot,
      hero: '红 NG 章、绿 PASS 灯与三行接入命令终卡',
      metaphor: '卡住废片，放行好片，闸门抬起交付开源命令',
      motion: { primary: 'NG 与 PASS 并排亮起，主口号与三行安装命令依次定格', secondary: '末尾 0.5s 柔和淡出', ambient: '顶部播放头走到终点' },
      peak: { at: 4.5, what: '主口号与开源接入命令完整定格' },
      stateDiff: '自证收束为明确的开源接入行动号召',
      relayTo: '', onscreen: ['卡住废片，放行好片', 'MIT · v0.3.0'], build: 'custom',
    },
  ],
  antiList: [
    '绝不伪造 Final 自指 SHA-256，片尾明确标注 Candidate build: promo-rc1.mp4',
    '全片禁止匀速慢漂推拉（防 motion.uniform_drift），所有相机变化 ≤0.8s 缓动停稳',
    '底部 12% 与顶部 10% 严格净空，零高对比边缘侵入 B 站安全区',
    '画面内只放简短标注词，绝不复述旁白完整句子（防两条字幕）',
  ],
};
