# 音效（SFX）：从 SoundDino 取，按出处记账

> 音效已接入 `anim mix --sfx`，可以与人声、BGM 一起混音，也可用于纯音乐片。
> 音效是「画面动作的听觉标点」；自动摆位按段落语义选声音，规则见后文。

## 一、站点事实（2026-10 实测，别凭印象改）

| 项 | 实测结果 |
|---|---|
| 分类页 | `https://sounddino.com/en/effects/<slug>/`（`<slug>` 如 `whoosh-transition`） |
| 曲目数据 | 每个 `<li class="playtrack">` 带 `data-id` / `data-duration` / `data-track="/mp3/xx/soundNN.mp3"` |
| 音频地址 | 同域静态文件，**直链可下**（实测 18–52 KB / 0.2–3.2s） |
| 单页容量 | 一个分类页一次能解析出 **200+ 条**（whoosh-transition 实测 243 条） |
| 授权 | 首页 FAQ：免费、**可商用**、**无需署名**、可直接下 MP3 |
| 配额 | 页脚匿名配额「Downloads left today **Sounds 5/5** · Music 5/5」 |
| 反爬 | 没有验证码，但**别并发轰炸**；直链也可能被限速 |

**两条纪律**（写进 `docs/workflow/RULES.md` 的 S3）：

1. **每次最多 5 条**（工具默认 `--max 5`），间隔 800ms —— 不顶站点配额、不做并发下载；
2. **每条都要记出处与许可**（manifest 里 id / source / license）—— 以后要换站、要商用、要发平台，
   没有这张账就得一条条回查。

## 二、用法

```sh
node tools/sfx-fetch.mjs --list --category whoosh-transition      # 先看目录（不下载）
node tools/sfx-fetch.mjs --pick 1,3,6 --category whoosh-transition --dir tasks/<任务>/audio/sfx
node tools/sfx-fetch.mjs --get 3525,3515 --dir tasks/<任务>/audio/sfx   # 按 id 精确取
```

产出：

```
tasks/<任务>/audio/sfx/
  whoosh-transition__3515__The-sound-of-the-wind-for-the-transition.mp3
  sfx.manifest.json        # 唯一索引：id / title / group / durationSec / bytes / sha1 / source / license
```

## 三、两个坑（实测）

- **页面上的 `data-duration` 是取整的**（0.21s 的素材标成 1s）→ 工具用**纯 JS 数 mp3 帧**算真实时长；
  沙箱里 node 不能 spawn `ffprobe`，这条是必须的（误差约 ±0.05s）。
- **对齐以解码后的 PCM 为准**：manifest 里的时长只用于「挑素材」；混音时 `mixSfx()` 将音效解码后，
  按 `round(at * sampleRate)` 落点，以采样数裁切并施加淡入淡出，不再依靠 `afade` / `adelay` 滤镜摆位（实现见 [`scripts/lib/mix.mjs`](../../scripts/lib/mix.mjs)）。

## 四、还没做的（下一步）

以下按现行实现更新状态（混音入口见 [`scripts/cmd/mix.mjs`](../../scripts/cmd/mix.mjs)）：

1. **已完成：`anim mix` 接入音效**。用 `--sfx auto` 语义摆位，或 `--sfx tasks/<任务>/audio/sfx.json` 读取 `{ items: [{ file, at, gain }] }`；音效在 PCM 中按采样位置叠加，再做整体峰归一，详见后文用法。
2. **候选清单已有查询入口**：`node tools/sfx-fetch.mjs --search <关键词>` 查询本地 `assets/sfx/catalog.json`；`--list --category <类别>` 读取站点分类页。已下载库存见 `assets/sfx/sfx.manifest.json`；当前没有 `anim sfx <任务> --list` 命令。
3. **与卡点对齐仍由编排决定**：`--sfx auto` 按段首及语义规则摆位，不会另做最近拍吸附；正式片子可在音效 JSON 中将 `at` 写为已核实的拍点或动作落点。

## 五、为什么不用别的站

- Freesound：质量高但要 OAuth + 下载计数严格，脚本化成本高；
- 各类「免费音效包」：许可条款参差，**没有 manifest 就没法商用记账**；
- SoundDino 的取舍：授权清晰（可商用 / 无需署名）、直链稳定、单页可枚举 —— 适合脚本化。
  代价是**配额小**（5/天），所以我们走「少量多次 + 记 id」，而不是一次抓一仓库。

## 音效库与自动摆位（2026-11-03）

### 索引：先建目录，再挑着下

```sh
node tools/sfx-fetch.mjs --index                     # 默认 36 个动效常用分类
node tools/sfx-fetch.mjs --index --categories glitch,whoosh-transition
node tools/sfx-fetch.mjs --search whoosh --limit 30   # 在索引里搜
node tools/sfx-fetch.mjs --list --category glitch     # 列某分类（带序号）
node tools/sfx-fetch.mjs --pick 1,3,6 --category glitch --dir assets/sfx
```

索引存在 `assets/sfx/catalog.json`（**只有元数据**：id / 标题 / 分类 / 时长 / 路径，不进音频，可以放心进仓库）。
当前：**2081 条 / 36 个分类**（whoosh 243、glitch 119、click 121、sci-fi 111、countdown 74、siren 70…）。

### 下载：诚实地用配额

站点页脚写着「Downloads left today Sounds 5/5」—— 所以 `--max` 默认 5、`--gap` 默认 800ms。
**一天拉 5 条，别去顶限额**（`docs/workflow/RULES.md` S3）。下下来的东西连同 `sfx.manifest.json` 落盘，
每条记 id / 标题 / 分类 / 字节 / sha1 / 时长 / 出处 / 许可 / 日期。

现有库存（`assets/sfx/`，10 条）；下表仅列其中最初的 5 条，完整文件表见下文「库里的 10 条」：

| 类别 | 文件 | 时长 |
|---|---|---|
| whoosh | `whoosh-transition__73722__Sound16.mp3` | 0.29s |
| click | `click__84724__Short-click-of-a-computer-mouse.mp3` | 0.16s |
| click（错误提示） | `click__35602__Click-on-the-error-warning-sound-clip.mp3` | 0.60s |
| glitch | `glitch__2734__Very-short-glitch-sound.mp3` | 0.55s |
| energy | `energy__28978__Sound-for-an-arcade-game-energy-power-2-.mp3` | 0.97s |

### 用起来：`anim mix --sfx`

```sh
node scripts/anim.mjs mix <任务> --sfx auto            # 按段落语义摆位：标题撞击/闪光、数据 UI 声、收尾断电等
node scripts/anim.mjs mix <任务> --sfx whoosh,click     # 按均匀间隔摆（试听用）
node scripts/anim.mjs mix <任务> --sfx tasks/<任务>/audio/sfx.json   # 正式片子写表（路径相对仓库根）
```

`audio/sfx.json` 的形状（`file` 可以是类别名，也可以是路径；相对文件路径以任务目录为基准）：

```json
{ "items": [
  { "file": "whoosh", "at": 12.4 },
  { "file": "glitch", "at": 28.0, "gain": 1.2 },
  { "file": "../../assets/sfx/click__84724__Short-click-of-a-computer-mouse.mp3", "at": 3.2, "gain": 0.9 }
] }
```

三条实现细节（都是实测调出来的，别随手改）：

1. **峰归一**：每个素材先归一到峰值 0.7 再乘 `gain`。不同来源音量能差两三个数量级，不归一就一定「有的听不见」。
2. **侧链让路**：音效出现的前 220ms，把已混好的音乐压下约 6 dB（余弦形），出来再恢复。
   不做这一步时，切点 whoosh 只比音乐高 17% RMS —— **数字上在，耳朵里不在**。
3. **纯音乐片子也能混**：没有 `audio/timing.json`（没旁白）时，`--sfx` 在场就按「音乐 + 音效」出轨；
   以前这条路径直接抛错，而音效恰恰最缺在这种片子上。

### 判据

```sh
node tools/test-sfx.mjs    # 17 项：库查找 / 自动摆位 / 混音位置与越界记账 / 侧链 / 索引完整
```

进 CI（`regress-all --ci` 的 `unit:sfx`）。库里**找不到类别必须抛**，不是静默返回 null ——
否则「我加的音效没响」会变成永远查不出来的那种 bug。


## 语义规则：不再每个切点一声风（2026-11-03 晚）

`--sfx auto` 现在读**段表的语义**选声音（`scripts/lib/sfx-rules.mjs`，纯函数、可离线断言）。

| 段是什么 | 声音 | 为什么 |
|---|---|---|
| `title` / `bigtype` / `kinetic` / `punch` 段首 | `destruction`（裁 0.55s）+ `camera-flash`；非首段还追加 `riser-in` | 大字砸下来 = 撞 + 闪 |
| `outro` 段首 | `power-outage` | 收尾是「世界关灯」，不是「切镜头」 |
| `chart` / `counter` / `compare` / `timeline` / `scan` 段首 | `digital-click`；非首段另加 `whoosh` | 数据出现那一下是 UI 声，同时保留切换声 |
| 其它切点 | `whoosh`（库里最短那条） | 画面被甩走，耳朵里该有一声风 |
| 大字段之前 | 追加 `riser`（长 whoosh 的尾巴 1.2s，**结束在切点上**） | 冲上去先吸气 |

**歌词镜头另有一套**（`params.mode`，PV 用）：句子句相连，**不能每句一声风**。
按「表演方式的族」判：

| mode | 族 | 声音 |
|---|---|---|
| `karaoke` / `ticker` | sing | 换族时 `whoosh`；同族延续**不放** |
| `mask` / `vertical` / `big` / `stack` | display | 同上 |
| `glitch` / `shatter` | fx | 中间段的 `glitch` 每次放 `glitch`；`shatter` 换族时放 `whoosh`，同族延续不放 |
| 第一条段 | — | `destruction` + `camera-flash` |
| 最后一条段 | — | `power-outage` |

实测 KING PV（46 段 / 135s）：

```
· 音效语义摆位：36 条（destruction×1 camera-flash×1 glitch×6 whoosh×27 power-outage×1）
```

对比上一版「45 个切点全 whoosh」：声音从「一直在响」变成**有结构**（开场撞、换唱段风、故障段故障声、收尾断电）。

### 两个数字上的坑（都踩过）

1. **撞击别给满**：`destruction` 的增益从 1.15 降到 0.95 —— 峰归一之后线性归一被压下去，整条轨掉 3 dB（-16.4 LUFS）。
2. **没旁白就别压床**：`bedGain 0.78` 是给「说话让路」用的，纯音乐片子用上它白掉 2.2 dB。现在 `voiced === 0` 时床增益固定 1.0。

### 库里的 10 条（10 个类别）

当前为 **10 个 MP3、8 个下载分类**（whoosh-transition 与 click 各 2 条）；声音角色可复用同一素材，数量以 `assets/sfx/sfx.manifest.json` 与实际文件为准。

| 角色 | 文件 | 时长 |
|---|---|---|
| whoosh / riser | `whoosh-transition__73722__Sound16.mp3`（短）/ `whoosh-transition__79283__vzhuh-active-in-space.mp3`（11s，riser 用它的尾巴） | 0.29s / 11.15s |
| click | `click__84724__Short-click-of-a-computer-mouse.mp3` | 0.16s |
| 错误提示 | `click__35602__Click-on-the-error-warning-sound-clip.mp3` | 0.60s |
| glitch | `glitch__2734__Very-short-glitch-sound.mp3` | 0.55s |
| energy | `energy__28978__Sound-for-an-arcade-game-energy-power-2-.mp3` | 0.97s |
| flash | `camera-flash__7876__Camera-flash-sound.mp3` | 0.81s |
| UI 点击 | `digital-click__78237__button-digital-sharp-noisy.mp3` | 0.24s |
| 断电 | `power-outage__2730__The-sound-where-the-lights-went-out-all-.mp3` | 3.11s |
| 撞击 | `destruction__30869__Explosion-with-destruction.mp3` | 5.72s（裁 0.55s 当一记用） |

`test-sfx` 现在 30 项，含 12 项语义断言（标题有撞击、图表是 UI 声、片尾断电、换族才给风、同族不给……）。

