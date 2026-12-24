# 视频帧序列图层

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

把视频预先转换为帧序列，再按场景时间选择纹理，作为普通图层合成。

适用范围：legacy 场景 API 的视频 plate；不适用于 Remotion 的视频组件。以下抽帧命令需要 PATH 中可用的 ffmpeg 与 ffprobe；抽帧参数是工具设置，与成片帧率独立。

## 准备素材

播放中的 `<video>` 和异步 seek 无法直接满足任意时间取帧的要求。plate 使用固定图片序列，每次以 `floor(t * fps)` 选帧，不保存播放进度。

先用[抽帧工具](../../tools/video-frames.mjs)准备目录，下面的输入、输出路径为示例：

```sh
node tools/video-frames.mjs input.mp4 assets/my-clip/frames --fps 24 --width 960
```

工具生成编号从 `frame_0001.png` 开始的图片和同目录的 `frames.json`；该文件名是加载器固定请求的契约。代码默认设置为 `fps: 24`、`width: 960`、PNG；也支持 `--format jpg`。元数据已存在时默认跳过，指定 `--force` 才重新抽取；重抽会清理输出目录中旧的编号帧，所以每个素材使用独立目录。

已有[批量素材管线](../../tools/pipeline/batch.mjs)任务时，可用 `node tools/pipeline/batch.mjs run <job> --stage frames` 抽帧；该阶段从已存在的 MP4 生成每个 clip 的帧目录，缺 MP4 时跳过。管线还会按自身运行流程处理 reel、任务与素材清单回写，具体配置见[管线说明](../../tools/pipeline/README.md)。

在[素材清单](../../assets/manifest.json)的 `assets` 数组中登记一条记录：

```json
{
  "id": "my-clip",
  "path": "my-clip/frames",
  "kind": "video",
  "license": "填写本素材实际授权",
  "source": "填写可追溯的素材来源"
}
```

`path` 相对素材根目录，指向帧目录。清单读取器要求 `id/path/kind/license/source` 都存在；素材授权需按实际来源填写，不能沿用旧例子的生成素材声明。

元数据由工具生成，不必手写。加载器使用其中的 `count/fps/width/height/ext`，按顺序读取全部图片并上传为纹理。当前只支持 PNG 与 JPG 帧。

## 在 setup 加载，在 render 取帧

下面的代码放在任务的 `scenes/` 下，时间线把这个普通场景作为一段使用：

```js
import { loadVideoPlate, drawVideoPlate } from '../../../src/kit/video.js';

export default {
  id: 'video-plate',
  async setup(ctx) {
    this.plate = await loadVideoPlate(ctx, 'my-clip');
  },
  render(ctx) {
    const { gl, P, W, H, f, lines } = ctx;
    gl.clear(ctx.out, P.ink);
    lines.begin();
    drawVideoPlate(ctx, this.plate, [0, 0, W, H], f.lt + 0.5, { fit: 'cover' });
    lines.flush(ctx.out);
  },
};
```

这里的 `0.5` 是演示入点偏移，表示从素材的半秒处开始。每帧清背景使素材缺失时也有底色；`lines.begin/flush` 负责把失败时的占位框真正画出来。加载只能放在 `setup`，`render` 中不做 IO。

## 控制取帧和图层外观

| 接口 | 当前行为 |
|---|---|
| `loadVideoPlate(ctx, id)` | 成功返回 plate；清单、元数据或任一帧加载失败时记警告并返回 `null`。相同 id 的成功或失败结果都会缓存 |
| `drawVideoPlate(ctx, plate, rect, t, opts)` | 将当前纹理画进 `ctx.out`；成功返回 `true`，plate 为空时排入占位框线段并返回 `false` |
| `videoFrameAt(plate, t)` | 返回当前帧的纹理对象，plate 为空时返回 `null`；不是帧号 |
| `videoPlateDuration(plate)` | 返回 `count / fps` 秒；plate 为空时返回 `0` |

`t` 是素材时间，`rect` 是逻辑像素的 `[x, y, w, h]`。负时间夹到首帧，超过尾部夹到末帧；接口不自动循环。素材与成片帧率不同时仍按时间选取，源帧可能重复显示，多子帧是否混到相邻帧取决于采样时间是否跨过源帧边界。

默认将图片拉伸到 `rect`。`fit: 'cover'` 会保持比例、放大并居中。**当前实现没有把图像裁剪在局部 `rect` 内**：放大后的边缘可能盖住旁边内容。全屏使用时由画布边界截掉多余区域；局部窗口需要调用方另做遮罩，或先把素材处理成目标宽高比。

可用选项还有 `opacity`（代码默认值 `1`）、`mode` 与 `tint`，后两项转交合成器。更细的合成语义见[绘制实现](../../src/core/gl.js)。

## 控制加载成本与缺帧风险

全部源帧会常驻纹理。未计浏览器解码等额外占用时，RGBA8 的基础纹理空间约为 `帧数 × 宽 × 高 × 4` 字节；降低抽帧分辨率或帧率可以减少占用。不要用压缩后的 MP4 文件大小估计显存。

帧序列是可重建的生成物。换机器或清理工作区后，先检查实际帧目录是否完整；单有素材清单不代表视频可用。失败会退成占位框并记录 `ctx.warnings`，不能把没有抛异常当成素材已经加载成功。修复缺帧后需重新加载页面，避免继续命中已缓存的失败结果。

## 来源

- [旧 ENGINE §7.5](../archives/extracted/spec/ENGINE.md)：视频 plate 的用途、帧序列接入与成本提示。
- 实现核对：[视频 plate](../../src/kit/video.js)、[素材清单加载](../../src/kit/assets.js)、[抽帧工具](../../tools/video-frames.mjs)。
