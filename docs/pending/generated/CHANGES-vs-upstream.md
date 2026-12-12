# 我们在上游 main 之上做了什么

> **这份文件是生成的**（node tools/gen-changes.mjs），--check 会拦住过期版本。
> 数据段自动统计；「改动分块」这类必须人写的留在 manual 标记之间。
>
> 复现：git log --oneline 237e985..HEAD · git diff --stat 237e985..HEAD

## 一、总量

```
276 个提交 · 1306 个文件 · +196,880 / −10,280 行
基线 237e985　当前 c1342d6 fix(docs): AGENTS.md §9 改动清单统计改指生成物活读数
```

| 目录 | 文件 | 新增行 | 删除行 |
|---|---:|---:|---:|
| tasks | 676 | 111,803 | 360 |
| tools | 196 | 21,003 | 382 |
| scripts | 114 | 17,716 | 7,325 |
| assets | 26 | 16,850 | 0 |
| docs | 127 | 11,009 | 794 |
| src | 87 | 9,806 | 553 |
| (root) | 8 | 3,780 | 864 |
| packages | 47 | 3,028 | 0 |
| skills | 20 | 1,753 | 0 |
| .github | 2 | 114 | 0 |
| .githooks | 1 | 16 | 0 |
| public | 2 | 2 | 2 |

## 二、提交一览

| 提交 | 日期 | 内容 |
|---|---|---|
| c1342d6 | 2026-12-11 | fix(docs): AGENTS.md §9 改动清单统计改指生成物活读数 |
| 8cbf578 | 2026-12-11 | feat(tools): AI 向 prose 审计落地 —— 统一铁律扫描 / Remotion 红线门 / 命令存在性门 |
| 4d68ab6 | 2026-12-11 | docs(generated): 更新 CHANGES-vs-upstream.md |
| 971fd60 | 2026-12-11 | fix: PR #18/#19 合并后审查修复（并行报错/分块告警/AGENTS 与文档清理） |
| f7d932c | 2026-12-10 | fix: align clip audio and verify media on the exported frame grid |
| 38d74f8 | 2026-12-10 | test: isolate render-lock fixtures from host PIDs |
| 5098435 | 2026-12-10 | fix: validate render frames, audio inputs and published artifacts |
| 171b8fe | 2026-12-10 | test: align render guard assertions with cleanup-first errors |
| 8ca8cf1 | 2026-12-10 | fix: isolate render output and resource lifecycles |
| eda6459 | 2026-12-08 | docs: correct outdated content across docs, unify attention-curve wording, archive settled BACKLOG sections, add reference/archives indexes, regenerate CHANGES-vs-upstream |
| fb89885 | 2026-12-08 | docs: reorganize docs/ into spec, guides, workflow, reference, status, generated and archives; update path references |
| b5fc881 | 2026-12-06 | docs(status): 标明2026-12-06转型状态——冻结非核心基建，方向1独立包video-qa-mcp v0.1落地 |
| ce6b8c2 | 2026-12-06 | docs(engine): 清理跨文档冲突、瘦身 AGENTS.md、二元化评审表并新增状态账本与微基准 |
| fc0e992 | 2026-12-06 | fix(mcp): 修复 SQLite WAL 冷启动并发锁竞争（busy_timeout 前置与初始化重试） |
| e57ca2d | 2026-12-06 | docs: 对齐 Remotion 边界与文档分层，吸收网盘双 skill 工艺与二元硬门 |
| cc5dd44 | 2026-12-05 | polish: PR #17 P2 沙丘手艺清警与 MP3 瘦身、MCP 三模式回归与文档对齐 |
| 7732d43 | 2026-12-05 | refactor: PR #17 P1 架构性能与状态健壮性优化（bench 共享场景/SQLite WAL 流水/MCP 模式隔离/桌面路径解耦） |
| 13b61a0 | 2026-12-05 | fix: PR #17 P0 跨平台与正确性修复（spawn-cmd/review 健壮性/沙丘 C5 与 --only） |
| db6bf93 | 2026-12-05 | chore: 忽略本地制作片子（cognitive-noise / voice-pin-proof）并更新选题状态 |
| b2f92ef | 2026-12-05 | chore: PR #17 合入后收尾优化（双轨评审并集/Node24与CI登记/MCP健壮性/沙丘试片修正） |
| 82ae91f | 2026-12-05 | feat: 独立调度与跨 harness 盲审，加入沙丘实验开场试片 |
| 68463bd | 2026-12-04 | chore: PR #16 合入后收尾优化（去重/CI登记/MCP环境变量/注释修正） |
| ce1069c | 2026-12-04 | feat(engine): 视频 plate —— mcp/管线产出的 mp4 抽成帧序列，引擎按 t 取帧 |
| 738996a | 2026-12-04 | feat(assets): desert-reel 三镜素材 + _desert-reel / _mcp-demo 任务 |
| 81ea6a4 | 2026-12-04 | feat(pipeline): 提示词批量出片管线（SDXL 静帧 + MiniMax H3 视频） |
| 79be2a5 | 2026-12-04 | feat(mcp): ComfyUI 与 ai-anim 的 MCP 服务 |
| fcf5a03 | 2026-12-01 | feat(city-blue): preserve bottom-pivot 180-degree transition |
| 606e528 | 2026-12-01 | feat(audio): 配乐系统 —— 谱面渲染 + 精确拍网格 |
| 320f573 | 2026-12-01 | feat(children-of-the-city): add MV effects and scene templates |
| 8108630 | 2026-11-29 | feat(tasks): City Blue / Children of the City 时间线骨架 |
| 9d9fe1e | 2026-11-29 | docs: record four-short handoff status |
| 2991900 | 2026-11-29 | feat: improve four reference shorts and validation tooling |
| 6963a97 | 2026-11-29 | fix(opening): enforce hook contracts and evidence-bound export gates |
| 0f7d683 | 2026-11-28 | feat(tasks): 入库三支科学短片的素材包（brief + 计算/生成脚本 + README） |
| 4639d0b | 2026-11-28 | docs: nekohome-intro-ja 真实音画解除阻塞（矩阵 §3.5）+ R2 两项收口 |
| c4b87d4 | 2026-11-28 | docs: 加「剩下的活 & Machine B 作业单」，修 nekohome 过时的重建说明 |
| 40ddecb | 2026-11-28 | chore: ignore .workbuddy-ai/（助手侧项目记忆，只在本机） |
| f3e14b6 | 2026-11-28 | docs: 修掉 4 处断链（指向已不存在的目录/把"上游"当链接） |
| 422296e | 2026-11-28 | feat(acceptance): 解除 paperfold 真实音画阻塞 + 干净克隆音频盘点 |
| f7b4ff0 | 2026-11-28 | feat(remotion): complete production acceptance, Three.js bridge & cross-GPU repro bundle |
| 06339a7 | 2026-11-28 | fix: close audit tasklist findings |
| bf73001 | 2026-11-28 | feat(remotion): 完成 Remotion 迁移收尾并切换为默认渲染与预览 |
| a2c68ab | 2026-11-27 | chore(remotion): 收尾修复 Bridge/CLI/verify/THIRD-PARTY 与残留清理 |
| 28584b5 | 2026-11-27 | fix(remotion): publicDir / verify 工具 / webgl 入口 / 频谱解析 / 转场不漂 / Bridge 泄漏 |
| be8550e | 2026-11-27 | polish(world-execute-me): 全片统一终端屏幕 + 场景元素抽到 _kit |
| 59fbc2b | 2026-11-27 | polish(tube-map): focus 框包住线网主体 + 六段场景回改 |
| 5d00cf3 | 2026-11-27 | feat(remotion): Remotion 渲染器接线 + 子包化 + world.execute(me) MV 完片 |
| 2cffa9c | 2026-11-23 | feat: 三层焦点验收体系+bit/aigen双档注意力+benford v7全改造+33支B站标杆加权校准 |
| 509a218 | 2026-11-23 | docs: 交接文档HANDOVER-2026-11-23——7片成果+三件套修复+节奏v0.2+B站标杆校准+注意力落差塑形未完成(方案2节奏驱动render)+环境坑+验证命令 |
| efdcfba | 2026-11-23 | feat(engine): B站标杆注意力分析——analyze-video-attention.mjs(ffmpeg抽帧+measureAttention外部视频);3标杆(星球612万落差0.42/氧气532万0.21/用户视频159s落差0.44);折线图渲染器;ATTENTION-CURVE-SPEC规范;R6-R8循环规则;cinematic节奏塑形+burst爆发 |
| 7501ce2 | 2026-11-23 | feat(film): 注意力落差塑形——cinematic按f.rhythm角色调制(pressure压暗收紧/release提亮泛光推近震屏/residue回落);burst.js爆发特效(脉冲光环+四角闪光+pressure暗角);benford data柱spring弹入生长+1号柱发光;复杂度46注意力33(科普静态图表天花板) |
| fcdf9e9 | 2026-11-23 | feat(engine): 认知注意力曲线设计规范——pressure改主动下蹲(0.58→0.32非上升)/hold期待/release峰/residue缓降不归零+前3s陡升+结尾小回扣;新增R6禁连续release/R7 release前须蓄势/R8 release后须residue;5片节奏表R1-R8全合规;ATTENTION-CURVE-SPEC.md文档;折线图渲染器 |
| 30c70ec | 2026-11-23 | feat(film): 4片建rhythm.json(钩子可评)+datafield背景流场提复杂度——修attention events丢info_density;注意力曲线manhole35/coastline36/tube-map41/paperfold29全可评(之前missing_timeline);复杂度提升;R1块长合规 |
| 82faf71 | 2026-11-23 | feat(film): 提复杂度——benford加数据流粒子+砸下冲击闪光环+1号柱发光脉冲+30%数值弹出+背景数据流场(datafield.js多锚点动态层);修attention events丢info_density bug;修rhythm.json末块8.4s超限致钩子missing_timeline;复杂度38→44注意力可评30 |
| 6834184 | 2026-11-23 | feat(engine): 节奏v0.2复杂度/重复度评分——rhythm --complexity(复用attention采样);复杂度=显著分散度0.5+热点多样0.3+信息密度0.2;重复度=帧重复0.6+去趋势序列循环自相关0.4;注意力曲线复用加权方差;15项单测接regress |
| 01b5159 | 2026-11-23 | fix(film): tube-map全段补cinematic setup(bridge等空格格式漏插) |
| 816c62e | 2026-11-23 | feat(film): cinematic运镜特效全片接入——5片25段呼吸推拉+filmed质感+冲击震屏+透视微倾;修tube-map hook setup/paperfold bridge手写;qa全过 |
| fb74712 | 2026-11-23 | feat(engine): cinematic运镜特效层——makeCinematic全片一台摄影机呼吸推拉+filmed预设(颗粒光晕暗角色散)+峰值冲击震屏+透视微倾+曝光跟音频呼吸;benford hook接入电影质感 |
| cff847c | 2026-11-23 | feat(audio): 4片FL真实采样配乐——coastline梦幻管弦/manhole空气合唱弦乐/tube-map云钟琴/paperfold梦幻空气;各片特色采样组合避免雷同;mix归一-14LUFS达标;qa全过;彻底去示波器合成音 |
| bd7a120 | 2026-11-23 | feat(audio): FL Studio真实采样铺底——make-sample-bed.mjs(ffmpeg -f ogg解FL RIFF-Vorbis采样+循环交叉淡化+双层垫音);benford用PAD_BellAir+PAD_Cloud温暖氛围,彻底去示波器合成音 |
| 19e2723 | 2026-11-23 | feat(film): zipf齐普夫定律备选(benford姊妹篇)——hook词频the/of一半比例+safeZoom/mechanism log-log斜率-1直线/close 1949Zipf;paper暖纸底数据驱动冷门;brief全绿 |
| cc3665d | 2026-11-23 | fix(film): safeZoom应用到manhole/coastline/tube-map hook——放大对准主体中心不裁切;coastline长度标注下移避字幕带 |
| 323e81f | 2026-11-23 | fix(engine): safeZoom统一zoom punch——对准主体包围盒中心+倍率自适应min(W*margin/bw,H*margin/bh)不裁切;修benford hook放大对不齐;tasks/_shared/zoom.js共享helper |
| 467705a | 2026-11-23 | fix(audio): make-ambient重写去示波器感——失谐合唱pad(3振荡器±0.3%)+三角波+低通800Hz+慢attack包络+混响延迟反馈+Cmaj7-Am7-Fmaj7-Gsus温暖和弦;benford remix |
| 6161923 | 2026-11-23 | fix(film): benford柱加宽0.88+柱间淡竖纹降空格;EMPTY为reflex参考读数,柱状图合理留白符合克制美学(用户偏好),不过度填充 |
| abcf7f6 | 2026-11-23 | fix(film): benford按审查重构data段——左右造假/真实对照+偏差连接带+四档亮度+30%数值弹出+zoom温和不裁切;mechanism公式下移避字幕带;填充率大幅提升 |
| 6f89d3e | 2026-11-23 | fix(film): benford按独立审查重构hook——填充率提升(柱更高宽baseY低MAX_BAR_H620 SCALE3.0)+均匀虚线基线隐喻+zoom温和2x居中不裁切+去标题撞字幕带+数字标签zoom淡出;审查均分1.63待继续修data/世界层/高光 |
| 5182aad | 2026-11-23 | feat(film): paperfold有声版——edge-tts旁白0叠句+ambient音乐+mix归一+timing+lt归一化;qa0错;paper暖纸底指数增长 |
| c692884 | 2026-11-23 | feat(film): 3片加氛围背景音乐+mix闪避+--target streaming归一-14LUFS;4主推片全成品级草稿(旁白+音乐+paper暖纸底+zoom+延迟答案+captions)qa通过 |
| 38d4c53 | 2026-11-23 | feat(film): benford加氛围背景音乐——make-ambient.mjs柔和pad合成+mix旁白闪避-13dB+--target streaming归一-14.7LUFS;qa0错发布级 |
| 8161bb5 | 2026-11-23 | fix(film): 3片修叠句0处+重渲有声版qa通过——manhole/coastline/tube-map cue间距拉开;4主推片全0叠句发布级草稿 |
| 1722f96 | 2026-11-23 | fix(film): benford修叠句(cue间距拉开)0处叠句+重渲有声版qa0错 |
| 7c6f04f | 2026-11-23 | feat(film): tube-map有声版——edge-tts中文旁白6段+timing+lt归一化+captions;qa0错;paper暖纸底拓扑变形zoom punch延迟答案 |
| f15599d | 2026-11-23 | feat(film): manhole有声版——edge-tts中文旁白+timing+lt归一化+captions;qa0错;paper暖纸底定宽图形 |
| a846fef | 2026-11-23 | feat(film): coastline有声版——edge-tts中文旁白+timing驱动+lt归一化+captions;qa0错;paper暖纸底分形悖论 |
| 9d2e3e6 | 2026-11-23 | feat(film): benford有声版——edge-tts中文旁白YunxiNeural11句+timing驱动时长+场景lt/stretch归一化+captions字幕;qa0错音量-22dB;paper暖纸底43.8s发布级草稿 |
| 9579733 | 2026-11-23 | fix(film): paperfold标注位置修(次数/厚度分左右,地月对照anchor底部) |
| dfeb561 | 2026-11-23 | feat(film): paperfold纸对折42次到月球备选(hook厚度mm/mechanism指数爆炸107km/data地月对照44万km/close理论vs实际≤8次)+hook动样;paper暖纸底;brief全绿;标注位置待打磨 |
| 448baf6 | 2026-11-23 | style(film): penrose切paper统一+重画等距阶梯data(备选级,红海低优先) |
| edf4732 | 2026-11-23 | fix(film): 4片anti-ppt全过——zoom punch段state.diff加light/material识别为强事件;manhole时长CoV0.24→0.40;重渲draft更新CV读数;钩子3/4+CV≥0.30+CoV≥0.25全绿 |
| fdef317 | 2026-11-22 | feat(film): 补全备选缺失段——benford bridge三组数据/data造假vs真实对照(修zoom anchor);manhole bridge圆旋转不掉/coastline bridge小尺更长/data log-log分形维;penrose bridge微旋错位/data不可能阶梯;paper暖纸底统一 |
| c364b9b | 2026-11-22 | style(film): 4片切paper暖纸底去AI味——coastline/benford/manhole/tube-map从flat纯黑/blueprint深蓝切paper米白横线纸;修浅底对比(柱alpha0.75→0.92,井口框graphite→ash);手绘笔记本质感;lint-color-family对比≥0.87过 |
| 87c8179 | 2026-11-22 | feat(film): coastline海岸线分形悖论备选3帧(hook粗尺漏弯zoom/mechanism科赫递归细分越量越长/close Mandelbrot1967)+hook动样;测量悖论视觉美冷门;brief全绿 |
| 5430eda | 2026-11-22 | feat(film): manhole井盖定宽备选3帧(hook方盖旋转掉入zoom/mechanism圆卡尺定宽/data勒洛三角反转)+hook动样;几何反直觉冷门;brief全绿 |
| 99351bd | 2026-11-22 | feat(film): benford本福特定律备选3帧(hook均匀柱砸歪zoom1号/mechanism对数轴log公式/close查账1881)+hook动样;数据驱动冷门蓝海;brief全绿 |
| 57f547d | 2026-11-22 | feat(film): penrose不可能图形备选3帧(hook zoom接缝问号/mechanism旋转揭示断口/close阶梯并置1958)+hook动样;blueprint;brief全绿 |
| be998b4 | 2026-11-22 | feat(film): tube-map地铁图拓扑片全片6段——zoom punch悬念(hook放大市中心问号/bridge郊区空)+延迟答案(compare拓扑变形峰①/data路径规划峰②)+close电路回溯Beck1933;_net共享线网geo/topo双坐标lerp变形;setXform anchor缩放;flat风格;check无NaN/determinism一致/draft全渲 |
| ef86a2b | 2026-11-22 | feat(film): tacoma-narrows接手——建config+5段骨架,手写3关键风格帧(hook贴地桥面扭转3D投影/mechanism剖面气流反馈三次递增摆幅+力矩弧/close风洞模型指针);blueprint深蓝坐标纸冷白钢线;修lines颜色须withAlpha线性数组非css;brief/rhythm门全绿 |
| 0bcf135 | 2026-11-22 | docs(brief): 节奏双轨制设计brief v0.1——beat降级网格+事件轨呼吸(pressure/hold/release/residue)+节奏表数据结构+5硬规则+四步落地+引擎接线点(关联1-86/1-87) |
| 4e91e0f | 2026-11-22 | docs(handover): 同步工作区清零与 47118c3/1c43b77 入库后的交接状态 |
| 47118c3 | 2026-11-22 | feat(style): 清除默认后处理污染、补全浅底色自适应与模板配色修复 |
| 1c43b77 | 2026-11-22 | fix(test): 移除 unit:cues 对被忽略本地任务 beast 的依赖 |
| ce319bf | 2026-11-22 | docs(handover): 记录叙事节奏与开头钩子评价标准并更新交接状态 |
| 8641e3d | 2026-11-22 | feat(craft): 补齐正面标杆、离线版面/切点预检、anim cues 与审查防漂移规范 |
| 6981207 | 2026-11-22 | feat(oklab): 全片 6 段手写场景与主模型独立审查过线（round-29） |
| fa1fb36 | 2026-11-21 | feat(oklab): 标杆片风格帧（hook / oklab_mech / close 独立审查过线） |
| 7ad1df3 | 2026-11-21 | feat(craft): anim brief / lint-craft / anim review 与离线回归 |
| 0f2d135 | 2026-11-21 | docs(craft): 首版即成片手艺规范、评分表、反面标杆与四步两停流程 |
| ea5f48e | 2026-11-20 | fix(waivers): 列表与 check 同一把尺子（逐字复用/未知判据显示不成立） |
| e2824ac | 2026-11-20 | docs(changes): 重生成改动清单（1-80② / 1-82② 入表） |
| 9134f76 | 2026-11-20 | docs(waivers): 豁免纪律文档 + 分层/交付/诊断/交接同步 |
| 65224e8 | 2026-11-20 | feat(judges): 1-82②/1-80② —— check 判据分层 + 豁免留痕接进两个判定点 |
| cd8868f | 2026-11-17 | docs(handover): 2026-11-17 对标待办批量收口 1-75/79/80/81/82，CI 86/86 |
| e3e903e | 2026-11-17 | feat(waivers): 1-80 豁免纪律 —— anim waivers 留痕 judge+guard+reason，缺字段/样板拒，同判据≥3次升 house style；9 项回归 |
| fa20321 | 2026-11-17 | feat(judges): 1-82 判据分层 floor/reflex/finish —— judge-tiers 词表+汇总，anti-ppt 标 C1-C7 码 report 分层行（只改报告）；9 项回归 |
| 26fd75f | 2026-11-17 | docs(brief): 1-79① brief 增 sound 栏（对标/律动/和声/配器/曲线+声音anti-list）；②重复率实测音色各异⇒score.mjs 缓做 |
| de1a6b8 | 2026-11-17 | feat(variety): 1-81 结构反收敛 —— anim variety 五维结构指纹 vs 最近几支，单段片明说不适用；15 项纯函数回归 |
| 215a955 | 2026-11-17 | docs(style): 1-75 top8 风格辨识信号/最俗版本（STYLE §3.2）+ anim styles 指针 + brief 须声明翻掉俗套 |
| 5e8d1c8 | 2026-11-16 | docs(changes): 重生成改动清单（1-77/1-78 + 样片正式版入表） |
| 3ad5dc3 | 2026-11-16 | chore(samples): 两支样片正式版版本戳 |
| 933933d | 2026-11-16 | docs(handover): 2026-11-16 深夜自主推进 —— 1-77/1-78 落地 CI 83/83，两支样片正式版，磁盘 5.04/10GB |
| f31c3c7 | 2026-11-16 | feat(loop): 1-78 循环片一等公民 —— video --loop / qa --loop 验首末帧接缝，loop-seam 纯函数 8 项回归，MOTION §3.9，_loop-lab 实证无缝(0.49) |
| eb556b8 | 2026-11-16 | feat(qa): 1-77 期望值校验 + NOT CHECKED 极性 —— --expect-size/fps/duration/--audio，默认只报读数不变，显式不符当门；21 项离线回归 |
| a0d7cb1 | 2026-11-16 | feat(samples): 两支反 AI 味样片 —— 深渊下潜(连续下潜/真实 NOAA 数据) + 光行(线稿/光速里程碑)，结构风格刻意互异，qa 通过 |
| a4f1de7 | 2026-11-16 | docs(reference): 拆解 Nutlope/hallmark —— 判据组织可学（豁免纪律/结构反收敛/门分层），具体 CSS 门不搬；BACKLOG 开 1-80~1-82 |
| 27c9caf | 2026-11-16 | docs(handover): 2026-11-16 —— 1-76 anim ref 落地 CI 81/81，下一步 1-77 |
| f8eb034 | 2026-11-16 | docs(changes): 重生成改动清单（anim ref 入表） |
| 6d669a4 | 2026-11-16 | feat(ref): 1-76 参考片拆解器 anim ref —— 切点表/BPM候选/每段运动量/时间+空间热图，纯函数离线回归 19 项 |
| e02b4f5 | 2026-11-16 | feat(lens-sling): add an edge whip into the optical axis |
| ae06920 | 2026-11-15 | chore(ignore): jfa / jfa-cover 留本地 —— 106 秒带旁白的科普片与它的封面任务 |
| 529a7eb | 2026-11-15 | docs: 拆 garden-skills motion-showreel + 待办 §1.G 五条；STATUS §18–§19 归档、PLAN 去重 |
| 09bc11a | 2026-11-14 | feat(lens-moves): add motion score and synchronized sound bed |
| 1b05335 | 2026-11-14 | feat(lens-moves): add orbit offset and reveal camera passes |
| 5f20da5 | 2026-11-14 | docs(changes): 重生成改动清单（placeholder 镜头卡入表） |
| 3dea39b | 2026-11-14 | fix(shot-cards): placeholder 登记 board 分类 —— 修 CI gen-shot-cards --check（PR #10 炸的那条） |
| 317d40e | 2026-11-14 | docs(backlog): 计划全收口销账 + 开 2-2 pv-kattachi 歌词同步收尾（待拍板 A/B/C） |
| 15b2454 | 2026-11-14 | docs(handover): 2026-11-14 交接 —— PLAN 全收口 CI 80/80，pv-kattachi 待决 A/B/C 与核听入口 |
| 4fe3eec | 2026-11-14 | fix(pv-kattachi): 尾段四句按人声起音重排 —— 歌词同步 p90 563→525ms |
| 52bc746 | 2026-11-14 | docs(plan): 三线计划 11 项全部收口（CI 80/80）—— 归档 history/PLAN-2026-11-08.md，HANDOVER 更新 |
| 0e746e8 | 2026-11-14 | C1：版面守门 v2 —— 字压字 / 出画 / 撞字幕 三条几何判据（纯函数 + 接 check） |
| eee80e4 | 2026-11-14 | C3：「被拍摄感」后处理预设 —— filmed / filmed-doc / filmed-super8，零回归实证 |
| 5b81120 | 2026-11-14 | C2：分镜三件套 —— placeholder 占位镜头 + anim board + brief §11.5 协作顺序 |
| 4e5e8e0 | 2026-11-14 | docs(handover): A 线+B0+C4 全收口（CI 78/78），记录三支样片草稿 |
| c589db3 | 2026-11-14 | A5：chrome 判定修掉「装了包≠有浏览器」误判 —— 抽到 env-probe.mjs 可夹具测，5 项离线回归进 CI（78/78） |
| 9aef808 | 2026-11-13 | A4：HANDOVER 旧机器快照归档到 history/HANDOVER-2026-11-04.md，当前页重写为本机口径（AMD 核显/LGPL/CI 77） |
| 3776200 | 2026-11-13 | A2：AGENTS 瘦身到 49912 B（≤50KB）—— 旁白/3D/音乐/ssh 查表内容下沉 docs，章节锚点与铁律不动 |
| 3ddb3e3 | 2026-11-13 | C4：C7 运动节奏接入 anim check —— 共享 decodeDiffSeries，去掉两份重复解码 |
| 041b57e | 2026-11-13 | B0：渲染分段计时（anim perf --breakdown / video --breakdown）+ 本机实测写入 PERF §8 |
| 091ea56 | 2026-11-13 | docs(plan): A1 销账 —— 渲染对拍（src 逐字节未变 + determinism）/ 断言条数 / 文档行号三项收尾完成 |
| a0afdfe | 2026-11-13 | docs: A1 收尾 —— DIAGNOSIS/STATUS/REFERENCE 里 74+3 处 anim.mjs 行号迁到拆分后的 cmd/lib 模块（按诊断文本锚定，非按旧行号） |
| 247ba89 | 2026-11-13 | feat(task): trans-showcase 扩到五段 —— diamond / split / slats / turn / sweep 各一段，全部遮挡或滑出 |
| 3969b6b | 2026-11-13 | A1-5B：拆 scripts/anim.mjs（8368 → 303 行）—— 一命令一文件，行为零改动 |
| fd8d15f | 2026-11-13 | docs(changes): 重生成改动清单（阶段 1 三个提交入表） |
| 5b68189 | 2026-11-13 | docs(backlog): 归档瘦身 106KB→18.6KB —— 已完成记录原样迁 history，61 个外部引用编号留指针（PLAN A3） |
| c0970da | 2026-11-13 | chore(tools): 清理 7 个孤儿工具 —— nuomi 五件迁 tasks/nuomi/tools/，删两个过期探针（PLAN A6） |
| 9a65c4a | 2026-11-13 | feat(regress): 前置依赖体检 —— 缺 ffmpeg/Chrome 一行说清，不再满屏 ENOENT（PLAN A5） |
| ca58211 | 2026-11-13 | docs(plan): audit implementation progress and fix stale relay assertion |
| 615a98e | 2026-11-13 | chore: 忽略 wave-wall 这支片子和 .dsh-ops 本地目录 |
| dbbc2d8 | 2026-11-13 | feat(lens-travel): finish the camera passage with materials and synced sound |
| c101755 | 2026-11-13 | feat(motion): traverse a separated lens assembly in one camera move |
| b34cfd6 | 2026-11-13 | docs(handover): record rejected direction and package entry points |
| 2bf56b4 | 2026-11-13 | refine(fish-print): time the approach, press and impression |
| 35dd70f | 2026-11-13 | fix(fish-print): construct canvas paths during scene setup |
| f078898 | 2026-11-13 | refine(fish-print): time the approach, press and impression |
| a9032ee | 2026-11-13 | fix(fish-print): construct canvas paths during scene setup |
| ce823b3 | 2026-11-13 | feat(fish-print): tell a woodblock printing story through the split |
| 327c2b6 | 2026-11-13 | feat(fish-print): tell a woodblock printing story through the split |
| 1a2dd65 | 2026-11-13 | feat(rough-cut): carry the split shape into a solid landing |
| 02cee2b | 2026-11-13 | feat(rough-cut): choreograph a continuous split, hold and reassembly |
| 18b0957 | 2026-11-13 | feat(rough-cut): add template-free time structure and seam transition |
| df93252 | 2026-11-12 | feat(trans): add corners transition and handoff |
| 7779dfe | 2026-11-12 | docs(handover): add transition handoff 1 |
| 1627466 | 2026-11-11 | docs(handover): 2026-11-11 夜 —— 1-74 已修 / 四条转场与覆盖修复入库 / 三条判据接进 check / retime 工具的实测结论 |
| 233dbbb | 2026-11-11 | feat(check): 同时运动判据接进 anim check —— 只在有 mp4 时跑，没成片记 skipped（没验 ≠ 通过） |
| f718734 | 2026-11-11 | feat(check): 把运动人格与缓动方向接进 anim check —— 退出码 2 一律记 skipped，默认只报、--strict 才当门 |
| 1cd42f2 | 2026-11-11 | docs(motion): §3.6 转场表补全到 15 种（diamond / frame / sweep / turn），并写明六个可选旋钮与 GPU 探针 |
| 9a0e00f | 2026-11-11 | feat(tools): retime-lyrics 诊断器 —— 预测歌词句首吸附后的中位/p90（默认 dry-run，附「自动吸附何时不安全」的实测） |
| 55891e7 | 2026-11-11 | fix(gate): gl.clear 算一次整帧覆盖绘制 —— 修掉「只靠 clear 铺底」的模板被背景守门误判（BACKLOG 1-74） |
| df8f402 | 2026-11-11 | feat(deconstruct): 解构镜改为 Y 分层 → X 分列 → Z 展开，引线按弧长连续、文字不抢跑 |
| 1efc05c | 2026-11-11 | feat(trans): 四支遮挡/滑出型转场（diamond / frame / split / slats）+ 引擎 handlesTransition 覆盖修复 + GPU 探针 |
| 29635e7 | 2026-11-09 | feat(trans): 新增 turn（百叶翻面）—— 旋转类里唯一站得住的做法：竖条各自绕轴转，不拧整帧 |
| 51fe99a | 2026-11-09 | docs(motion): 复盘 —— 旋转/镜碎这一族为什么被删，以及元素级 drawQuad 原型的两处已知 bug |
| cc619f7 | 2026-11-09 | revert(trans): 删掉 spin / carousel / swirl / shatter —— 整帧 UV 变形做不出旋转与玻璃 |
| 51c8244 | 2026-11-09 | feat(task): trans-showcase 转场样片（config-only，四段四种转场）+ BACKLOG 1-74（outro+world:auto 被背景守门误判） |
| 867ab24 | 2026-11-09 | docs(config-only): 转场模式补全到 13 个；transitionOpts 现在有两套旋钮（relay 曲线 + 旋转族/镜碎观感） |
| 0225099 | 2026-11-09 | docs(history): 2026-11-08/09 会话记录 —— 转场族 + 镜头级镜碎 + GPT 协作基础设施（含六个坑的修法） |
| 8736868 | 2026-11-09 | feat(kit): shatterIn 绘制层 —— 离屏 RT + Pass，边缘光方向与转场版相反（出图修正） |
| 9701c9d | 2026-11-08 | fix(agents): gpt-turn 加 writer 守卫 —— 同一 thread 只能一个会话写（踩过：并发派发导致纠正消息静默丢失） |
| a75a93b | 2026-11-08 | feat(kit): 镜头级镜碎的**计划层** —— h2 与 shader 同一条表达式（76/76） |
| 2ffa128 | 2026-11-08 | docs(engine): 旋转族与镜碎的六个旋钮写进 §3.7.6（含「默认值 = 现状」与缓存键提醒） |
| a595823 | 2026-11-08 | feat(trans): spin.turns / carousel.tilt / swirl.swirlAmount 可逐段调（默认 1/1/1 = 现状不变） |
| 65332c7 | 2026-11-08 | feat(trans): 段级 transitionOpts 透传到 transitionPass —— shatter 的 shards/seed/power 可以逐段调 |
| 6bdf8ef | 2026-11-08 | feat(trans): shatter 的 shards/seed/power 提到 uniform（默认 7/7/0.8，只在本支 shader 里声明） |
| 81dc602 | 2026-11-08 | fix(agents): gpt-turn 的 base brief 按话题取 —— 之前写死 5B，导致 trans 会话拿到 5B 工作单并回了 5B 的报告 |
| 877b27b | 2026-11-08 | feat(trans): 补齐旋转转场族 spin / carousel / swirl / shatter（GPT 实现，我验的图） |
| c960819 | 2026-11-08 | fix(anim): 修掉 94773f5 的拆坏 —— die/opt/flag/positional/log/warn 全部按原文抽出，错误路径可跑 |
| 9ebc2d0 | 2026-11-08 | fix(agents): agent-mail wait 加游标 —— 没有游标时守望任务会被历史消息唤醒（我踩过一次） |
| 94773f5 | 2026-11-08 | A1-5B(1/40): 抽出 scripts/lib/cli/args.mjs —— opt / flag / pickTask（函数体逐字未改） |
| a34e5ac | 2026-11-08 | feat(agents): gpt-turn 桥 —— 信箱里的新消息自动变成一轮 Codex 会话（带游标） |
| f68a09e | 2026-11-08 | feat(agents): agent-mail 信箱 —— 让 GPT 能主动找我对接（append-only JSONL，四命令，含协议文档） |
| 9a24cd0 | 2026-11-08 | feat(trans): 新增 sweep（角度扫描转场）—— 旋转转场族的第一支，不新增 uniform |
| f512884 | 2026-11-08 | A1-5A: readCliSource() 接线 —— 12 个读 anim.mjs 源码的测试改读拼接视图（为 5B 拆分铺路） |
| 4704ce3 | 2026-11-08 | docs(motion): 旋转式转场 × 镜碎的设计稿 —— 四转场一条公式 + Voronoi 镜碎 |
| c94faa9 | 2026-11-08 | A6: 5 个 nuomi 工具迁入 tasks/nuomi/tools/，probe-app-scale 登记保留 |
| b3882a8 | 2026-11-08 | A3: BACKLOG 归档瘦身 108,726 → 19,296 B（53 条已完成迁入 history/，41 个外部引用的编号留指针） |
| 6445e37 | 2026-11-08 | A2: AGENTS.md 瘦身 61,934 → 51,207 B（下沉查表内容 + 前置必读摘要 + 注入截断判据） |
| ce14f1e | 2026-11-08 | A5: regress-all 前置依赖体检 —— 缺 ffmpeg 不再满屏 ENOENT |
| 280df73 | 2026-11-08 | docs(workorder): 给执行 agent 的 A 线工作单 —— 五阶段 + 每阶段门 + 回报格式 + 回滚 |
| 2081e81 | 2026-11-08 | docs(handover): 按 PLAN A4 重写交接页 —— 现行状态 / 环境坑 / 16 条判据 / 43 条选题分档 |
| 9bd271a | 2026-11-08 | docs(ideas): 补充 43 条跨方向创新选题至选题池 |
| c72e1ea | 2026-11-08 | docs(plan): 落盘改进计划（工程健康 / 出片效率 / 画面下限）并在 BACKLOG 挂入口 |
| 36872a7 | 2026-11-07 | chore: 删掉误提交的临时提交信息文件（.msg-stamp.txt） |
| ef76dd5 | 2026-11-07 | feat(stamp): 成片版本戳 —— 交付物不作废，用戳记版本而不是逼整批重渲（1-73） |
| 0c939ec | 2026-11-07 | fix(ci): --check 只判「不矛盾」，不判「逐字节相同」 |
| 9e291a1 | 2026-11-07 | fix(ci): 生成物跳过 merge commit —— PR 上的 HEAD 是临时对象，不是过期 |
| 00b3fda | 2026-11-07 | fix(ci): fetch-depth 0 —— CI 红在「拿不到基线」，不是清单过期 |
| 3af444c | 2026-11-07 | fix(motion): 收 review —— P3 取参、空≠干净、嵌套括号、sine 幽灵名、vendor 合规 |
| 4cafeff | 2026-11-06 | feat: add action and deconstruction motion shots |
| 71c062f | 2026-11-06 | feat(motion): 运动人格可选声明 + 三条审美判据（缓动方向 / 同时运动 / 时长档） |
| 297567a | 2026-11-06 | 同时运动判据（1/3 规则的片子版）+ MOTION.md §8 §9 |
| 30192cf | 2026-11-06 | 运动人格（可选声明，不僵化）+ 缓动方向判据 |
| 6171f70 | 2026-11-06 | vendor LottieFiles motion-design-skill（MIT）+ 评估文档：与我们已有判据的重叠/差异、四件值得抄、三件不该抄 |
| a1ca4fb | 2026-11-04 | 交接：docs/HANDOVER.md（现状 / 这轮做了什么 / 怎么验证 / 环境坑 / 欠账） |
| 8969182 | 2026-11-04 | 反 PPT 味：state / relayTo 进时间线 + lint-anti-ppt 七条判据（P0 落地） |
| 62f633c | 2026-11-03 | 音效语义规则：按段选声（标题撞击+闪 / 数据 UI 声 / 歌词换族才给风 / 片尾断电 / 大字前 riser）+ 再拉 5 条库存到 10 条 + test-sfx 30 项 |
| 3454291 | 2026-11-03 | 音效：SoundDino 索引 2081 条（36 分类）+ 共享库 5 条 + anim mix --sfx（自动摆位/峰归一/侧链让路）+ test-sfx 17 项 |
| d027754 | 2026-11-02 | 色系判据接进 check + 撞色系对比（--compare） |
| fd719ff | 2026-11-02 | 引擎：色系判据 lint-color-family（主色系/前二/对比/信号色）+ 强调色跟着 signal 旋转（风格只改 signal 也不散） |
| ce7ea0e | 2026-11-02 | 判据修完：亮底风格的「底色不符」三层原因（2 层是判据自己的错） |
| 98e8592 | 2026-11-02 | 修引擎：编码器「能不能真的编一帧」+ 底色 bg 缺省 + 回归清单整治 |
| 3fd755a | 2026-11-01 | 引擎夜班：lint-lyric-sync（词句对得上人声，已接进 check）+ gen-changes（改动清单生成物，--check 防过期）+ 播放器 P 键截帧 |
| 29daf26 | 2026-11-01 | 融 OpenFilm 的「一个 HTML 文件就是一支片子」：anim film-html（esbuild 打包 + 音轨内联 + 单页播放器）+ 量具 probe-film-html + agent skill 包 |
| 4605745 | 2026-11-01 | KING PV: 片门晃动 1.6px + 曝光闪烁 0.18 + 呼吸推近 1.028——白底静止段不再被判据当静帧 |
| 60215a6 | 2026-11-01 | KING PV: 片头 14.4s 静态大字拆成三段（mask → キング竖排 → glitch 署名），修掉事件密度红灯 |
| 272b7e7 | 2026-11-01 | 新 PV：KING（Kanaria feat. GUMI）· Cotton 翻唱 —— QQ音乐逐行 LRC + 线性拟合（0.99974）+ 起音吸附；bauhaus 白底、文字自适应深色、几何底纹 |
| fb2ecd6 | 2026-11-01 | feat(relay): 相机接力 —— transition: relay，相机在两段位姿间飞、内容换手窗交接（1-12） |
| e8dcc4b | 2026-11-01 | docs: 归档已完成的交接文档 —— 8 份入库 + 3 份本地随移（docs/history/） |
| 280ad7f | 2026-11-01 | PV: 间奏空拍改成 interlude（拍尺 + 罗马音慢移 + kick/snare/hat 能量条），不再出现单音符空场 |
| 9e1245c | 2026-11-01 | fix(sampling): 自适应梯子的采样窗几何错误 —— ternaryOffsets 改层级序（1-72） |
| 95a500a | 2026-11-01 | fix(timeline): resolveDur 拒绝非有限 dur/tail + refRT 释放 + sampling 入回归清单 |
| bc32a06 | 2026-10-31 | feat(杂活批次): 后处理/CLI/引擎杂活一次收账 —— 1-14/1-15/1-37/A-2/D-1/E-1/1-24① + 1-8 注入通道 |
| f02541a | 2026-10-31 | feat(render): 多子帧亚像素抖动（真 4× 超采样）+ 填充面硬边带（1-71） |
| 0d80c0d | 2026-10-31 | PV: 错误色加强（普通 0.22 / split 0.45 / glitch 0.85 + 随 kick 0.45），节拍扫描线压暗 |
| 4a2d55a | 2026-10-31 | PV: 加错误色（post ca，随 kick 抖动；glitch/split 段更狠），准备带运动模糊重渲 |
| 156ee82 | 2026-10-31 | docs(agents): 推仓库改用 Git 自带的 ssh（系统那个在本机返回 255 且无输出） |
| 4057562 | 2026-10-31 | feat(segments): 引擎改动按 import 图收窄，改通用件不再整片重渲 |
| fdaa967 | 2026-10-31 | feat(video): dry-run 按草稿/成片档预估，审片先草稿后全渲染 |
| 580bb2c | 2026-10-31 | PV 改用 QQ音乐官方逐行 LRC 时间轴（songmid 0016bZbj0QvC1C）：首句 1.33s 与原曲一致；揭示类效果压到 0.42s 内，歌词到句即读' |
| 633ecea | 2026-10-31 | PV: 句首改由人声起音驱动（DP 挑峰 + 80ms 内吸拍）+ 每拍可见的扫描线；片头合成一个镜头（标题+作者+署名） |
| 582f234 | 2026-10-31 | docs: 计数同步 —— 模板 25 个 / 仪器九种 / CHANGES 刷新（37 提交 381 文件） |
| 5fe36b8 | 2026-10-31 | PV 歌词版 + tools/lint-cut-beats.mjs（切点必须踩拍） |
| c444859 | 2026-10-31 | docs(rules): P4 —— 合别人分支的纪律（预演 / 并集vs二选一 / 编号撞车） |
| 3efea97 | 2026-10-31 | feat: 手绘笔迹 —— 中心线+压力 -> 轮廓多边形，曲率 < 半宽时自动退胶囊链（1-69） |
| df5d91d | 2026-10-31 | feat: 像素精灵 + 多方向排线 —— 像素四件事齐全、木刻按明暗加方向（1-67 / 1-68） |
| 554f98b | 2026-10-31 | fix(shots): 角色槽从 fits 里提出来，落空诊断点名 slot（1-62） |
| e0c6c3e | 2026-10-31 | feat(shots): 选型器 `anim shots --pick`（BACKLOG 1-62，学 JIZURA 的部件表） |
| 3befa47 | 2026-10-30 | feat: 介质层第二批 —— style.view 整片介质、胶片磨损、N 版套印（+ 两套风格） |
| 8a3c0c9 | 2026-10-30 | feat: 图元层+介质层 —— 填充面 fillPoly/fillCircle/fillSector、八种仪器视图、九套版式风格 |
| d9c4194 | 2026-10-30 | test(say): 修掉两条靠运气才过的断言（CI 上差 1ms 就翻脸） |
| 41b1821 | 2026-10-30 | ci: 失败清单写进 GitHub Job Summary（Actions 页面直接可见） |
| 9205426 | 2026-10-30 | test(say): 修一条假通过的断言（mp3 按 utf8 读，字节不同也会解成同一串） |
| e5a51c6 | 2026-10-30 | ci: 让失败自己说清楚（CI 红了却看不到是哪条断言） |
| 70cd771 | 2026-10-30 | fix: 修掉两处回归 + CI 改成按清单跑（不再手抄） |
| 1a52d9b | 2026-10-30 | chore: 加 PR 模板（点 Create pull request 时正文自动填好） |
| 051f651 | 2026-10-30 | docs: 改动清单补 20 个提交一览表 |
| a64dc31 | 2026-10-30 | docs: 相对上游 237e985 的改动清单（20 提交 / 311 文件 / 六块） |
| 4d57d6a | 2026-10-30 | 音效层第一步：tools/sfx-fetch.mjs 从 SoundDino 取音效（含出处/许可记账） |
| e146cd9 | 2026-10-30 | AGENTS: 记下沙箱里怎么推仓库（native OpenSSH）与钩子起不来的处理 |
| 685b491 | 2026-10-30 | 镜头卡（按叙事功能分类）+ 判例式准则 docs/RULES.md |
| 364f23d | 2026-10-29 | 把内置图标接进镜头模板（compare / device） |
| 37b9a9c | 2026-10-29 | 素材库第二层：共享位图素材（manifest + 加载器 + 校验命令） |
| d15a222 | 2026-10-29 | 素材库第一层：内置矢量图标（26 个）+ 扩素材库的分层策略 |
| 0d387ba | 2026-10-29 | 引擎：流体原语（域扭曲 fbm + 涟漪）+ liquid 模板 |
| d9956f5 | 2026-10-29 | 引擎：线条沸腾（line boil）原语 + cel 模板 |
| 11e3620 | 2026-10-29 | AGENTS §10 加 11.7：提交前钩子会跑 anim report |
| 7880a89 | 2026-10-29 | CI: 预提交自检钩子 + GitHub Actions 纯 JS 回归 |
| 6d9aaf1 | 2026-10-29 | 新镜头模板 isometric：等距 2.5D 体块（纯代码几何） |
| 7b93be6 | 2026-10-29 | 工作台第二阶段：参数面板 + 实时后处理覆盖 |
| a960eb2 | 2026-10-29 | 主片事件密度 43% → 13%：给最静的两段补大面积持续运动 |
| 938b2a0 | 2026-10-29 | 新增 anim report：一屏自检（成片 / 卡点 / 事件密度 / 风格 / 一致性） |
| b7ae42b | 2026-10-29 | 预览工作台：拖动快路径（skipPost）+ 更正 scrub 延迟的度量口径 |
| 0a47f6c | 2026-10-29 | 底色语义统一（bg）+ 像素化 post 参数；15 套风格判据全绿 |
| 3b69297 | 2026-10-29 | 风格调色板：修 world Pass 缓存 key，加「底色是否真的画上」的机器判据 |
| cd9044d | 2026-10-29 | 预览工作台 + 15 套 MG 风格包 |
| 8c3f1c9 | 2026-10-29 | 引擎：卡点/事件密度两条守门 + 多语言配音链路 |
| dc03518 | 2026-10-26 | feat(blocksig): 配置档任务的按段切片签名（1-59）+ 表情包图层 + nekoclicker 介绍片 |

## 三、改动分块（人写）

<!-- manual:start -->
## 二、六块改动

### A. 引擎核心（`src/core/`，+356 行）

| 文件 | 改了什么 | 为什么（都是「不报错但结果不对」那类） |
|---|---|---|
| `audio-analysis.js` | `estimateTempo` 重写：分数延迟 + 去掉 120bpm 先验 + 底鼓锚定 + 格点精确率×召回 + 最小二乘精修 | 合成床 80bpm 被估成 83.3（偏 4%），整片卡点全飘 |
| `engine.js` | `livePost`（工作台实时覆盖，永远最后合并）；`skipPost` 拖动快路径；`gl.paint` 空值守卫 | ① 滑块要能实时看；② 拖 scrub 时省掉后处理；③ 错误分支里 `paint` 已被摘成 null，崩在报错路径上 |
| `palette.js` | 新增显式 `bg`（默认 = `ink`） | 底色以前是隐含约定：`gl.clear`/`worldPass` 用 `ink`、`chart` 的纸面用 `bone`，换风格就「背景反色」 |
| `post.js` | 新增 `pixel` 参数（uv 量化 N×N + 最近邻） | 像素风不能只换色板，要真出块 |
| `world.js` | 共享背景 Pass 的缓存 key 补调色板指纹 | 同 key 会复用上一套风格建的实例 → 换了风格背景不换 |
| `app.js` | 预览工作台全部逻辑（+228） | 见 B |
| `style/index.js` | 注册 15 套 MG 风格 | 见 D |

### B. 预览工作台（上游没有，`src/app.js` + `index.html`）

从「播放器」升级成「编辑反馈回路」：

- **时间轴 scrub** + **场景/节拍刻线**（段边界白线、长段带段名、有音乐时叠拍点）；
- **走带**：播放/暂停、上下段、±1 帧、**循环当前段**；
- **精确帧按钮**：按导出同一条路径（多子帧）重渲当前帧，并报与 1 子帧预览的 **MAE / PSNR**；
- **参数面板**：风格包（写作时的 21 套，现 32 套下拉）、主色、泛光/颗粒/暗角/像素化滑块 —— 数值项写 `livePost` 实时生效，结构项走带参重载；
- **拖动快路径**：拖 scrub 时 `skipPost`，松手补一次完整渲染（实测完整链路 p50 3.4ms、快路径 2.1ms）；
- **agent 接口**：`__anim.preview(t)` / `previewRange(t0,t1,n)`（缩略拼图）/ `precise(t)`；
- `window.__animPalette` 调试出口：给「底色到底有没有画上去」这类判据用。

### C. 镜头库：25 个模板（上游 20 → +5）

> 本节写于第 20 号提交（当时 23 个）；此后 `8a3c0c9` / `df5d91d` / `3efea97` 又加了 `pixel`（1-67）、
> `handwrite`（1-69），以及选型器 `src/shots/pick.js`（1-62，`anim shots --pick`）。

| 新模板 | 干了什么 | 关键实现 |
|---|---|---|
| `isometric` | 等距 2.5D 体块，一格一格从地面长起来 | 画家算法排序（线段批没有 z-test）、只画朝镜头三面、`spring()` 落位不累积 |
| `cel` | 逐帧手绘 / 线条沸腾 | 纸面 Pass + 每 2 帧重描的线，抖动来自 `hash(帧组, 线号)` |
| `liquid` | 域扭曲流体底 + 同心圆涟漪 | 两层 fbm 域扭曲；涟漪是 `ripple(t - birth)` |
| （`compare` / `device` 加参数） | `compare.icons` 行业图标、`device.icon` 应用图标 | 图标走内置矢量库，不传就完全不画（旧画面逐像素不变） |
| `pixel`（1-67） | 像素机：调色板 / 块 / Bayer 抖动 / 12fps 台阶四件事齐全，中文走引擎文字层最后压同一栅格 | `src/kit/pixel.js` + `shot('pixel')`；压栅格块内平均、读回翻 y、文字最后压半格 |
| `handwrite`（1-69） | 手写讲解：中心线+压力 → 轮廓多边形，急弯自动退胶囊链 | `src/kit/stroke.js` + `shot('handwrite')`；笔迹不许半透明（`inkOn`）、minW 1.2 物理下限 |

### D. 风格包：32 套（原 6 → +15 MG → +9 版式 H 系 → +2 介质系）

`src/style/mg15.js`：把 <https://github.com/Vincentwei1021/mg-styles-15> 的 15 种 MG 风格落地成风格包
（`mg-cel` `mg-isometric` `mg-flat-vector` `mg-lineart` `mg-soft3d` `mg-morph` `mg-sticker` `mg-hud`
`mg-collage` `mg-aurora` `mg-bauhaus` `mg-vhs` `mg-pixel` `mg-liquid` `mg-variety`），每套带色板/字体/
后处理基线/栅格/字幕样式/字号阶梯。其中 3 个「骨」已由引擎原语支撑（cel / isometric / liquid + pixel）。
此后两批：`8a3c0c9` 加九套版式 H 系（`h-biennale` … `h-poster`，浅底纸面不再只有 paper）；
`3befa47` 加 `h-riso`（双版套印）/ `h-vhs`（CRT + 胶片磨损）—— 后两套是仅有的写了 `style.view` 整片介质的风格。

### E. 判据与工具（`tools/`，写作时 12 个新增，现 26 个新增文件）

| 工具 | 判据 |
|---|---|
| `lint-beat-align.mjs` | 切点对拍子：从音频**自己重建**拍网格，不信 `analysis.json` 的 bpm；最小二乘精修，±30ms |
| `lint-event-density.mjs` | 每一秒都有东西看：4fps 灰度帧间差，最长静止 ≤3.5s、稀薄窗口 ≤25% |
| `test-style-palette.mjs` | 底色真的画上去了：画面角落像素 vs `__animPalette.bg`，+ 亮底/暗底分档 |
| `lint-prog-range.mjs` | `prog(t,a,b)` 里 `b ≤ a`（元素永远不出现） |
| `test-tempo.mjs` / `test-event-density.mjs` | 上面两条判据自己的回归（合成素材，不依赖片子） |
| `precommit-report.mjs` | 提交前跑 `anim report`，判据红就拦（只读成片、不渲染） |
| `gen-shot-cards.mjs` | 从模板 meta 生成镜头卡 + 索引（随模板数自动增减），`--check` 保证新模板不漏分类 |
| `sfx-fetch.mjs` | 从 SoundDino 取音效，写 manifest（id/来源/许可/sha1），限速 + 每次 5 条 |
| `nuomi-{vary,shuffle,vo,vo-ja}.mjs` | 15 支短片的去同质化与配音链（主色轮换 / 段序移位 / 中继配音） |
| `tts-gptsovits.py` | 我们自己的 Cotton 声线驱动（替代 edge-tts） |
| `install-git-hooks.mjs` | 把 `core.hooksPath` 指到 `.githooks/` |

### F. 流程：CI、钩子、文档、片子

- **CLI 新命令**：`anim report`（一屏 5 项自检）、`anim shot-cards`、`anim icons`、`anim assets`；
- **CI** `.github/workflows/verify.yml`：语法 / 契约测试 / 镜头分类 / 文档守门（**故意不含渲染类判据** —— CI 上没有成片，塞进去只会变成永远 skipped 的假绿灯）；
- **预提交钩子** `.githooks/pre-commit`：对改到的任务跑 `anim report`；只是被引擎改动顺带扫到的片子只提醒不拦；
- **新文档 4 篇**：`docs/RULES.md`（判例式准则 R/Q/S/C/P 12 条）、`docs/ASSETS.md`（素材库四层）、`docs/SFX.md`（音效接入）、`docs/STYLE-mg15.md`（15 套风格对照 + 「骨」的缺口）；
- **镜头卡 + 索引**：`docs/shots/<分类>/<名字>.md`（写作时 23 张，现随 25 个模板生成），按叙事功能分 9 类（生成物，`anim shot-cards` 重生成）；
- **片子**：`tasks/nekohome-intro-ja`（小糯米主片，日语配音 + 中文字幕）、`tasks/nuomi{,2..15}`（15 支短片，主色/段序/切法各不相同）、`tasks/nekoclicker-intro`，以及 8 个夹具（`_iso-lab` `_cel-lab` `_liquid-lab` `_icon-sheet` `_asset-lab` `_sfx-lab` `_probe-flush` `_icon-templates`）。

## 三、一句话版本

> 上游是一支**能出片的引擎**；我们在它上面加了 **三样它没有的东西**：
> ① **可交互的预览工作台**（scrub / 刻线 / 精确帧差异 / 参数实时调）；
> ② **机器可验证的质量判据**（卡点 / 事件密度 / 底色 / 预览一致性 + 提交钩子 + CI）；
> ③ **可复用的表现层**（新镜头模板 / 引擎原语 / 风格包见上 C / D 两节 —— 均比写作时又增了；26 个图标、素材库四层、镜头卡）。
>
> 地基（`gl.js` / `text.js` / `timeline.js` / 采样与合成）在写作时**一行没改**（此后 `gl.js` / `trans.js` 有过两次受审的改动，见 §一「没动的部分」的更正）—— 所有增量都长在它上面。
<!-- manual:end -->

