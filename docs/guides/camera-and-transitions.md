# 运镜、转场与相机接力

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

用时间函数组织机位与交接，让相邻镜头的背景、运动方向和内容换手连贯。

适用范围：legacy 场景 API。时间线字段、默认转场、`tin/tout` 和 `setXform` 的语义统一见[场景与时间线契约](../specs/scene-and-timeline.md)；本页只讲接入做法。下例时间、幅度和机位都是演示取值。

## 先确定要移动什么

| 需求 | 接入方式 |
|---|---|
| 世界中的点和线按机位移动，需要分层视差 | 用 `makeCam` 求机位，再用 `project/projectLine` 投影各层几何 |
| 已排好版的整层一起运动或做平面透视 | 用 `camXform` 生成参数，交给 `ctx.setXform` |
| 手写前景，需要统一背景与段间交接 | 用 `makeShot` 镜头骨架 |
| 两个透视 3D 镜头之间连续飞行 | 两侧提供纯函数机位，使用 relay 接力 |

整层变换不会自动产生分层视差。一次绘制不要既投影同一份几何，又给整层施加相同机位变换，否则会移动两次。

## 用关键帧定义一台 2D 世界摄影机

[`makeCam`](../../src/core/cam.js) 的关键帧形状为 `[t, { x, y }, zoom, rot?, ease?]`。`rot` 按弧度使用；缓动写在到达的关键帧上，控制前一关键帧到这一帧的插值。缩放按对数插值，段外保持端点机位。

```js
import { makeCam, projectLine, handheld } from '../../../src/core/cam.js';

export default {
  id: 'world-line',
  setup() {
    this.cam = makeCam([
      [0, { x: 0, y: 0 }, 0.8, 0],
      [2, { x: 180, y: 40 }, 1.8, -0.03, 'outExpo'],
    ]);
    this.path = [[-300, 100], [0, -100], [300, 80]];
  },
  render(ctx) {
    const { gl, W, H, P, lines, f } = ctx;
    gl.clear(ctx.out, P.ink);
    const cam = handheld(this.cam.at(f.t), f.t, f.idx, { amp: 0.4 });
    lines.begin();
    lines.polyline(projectLine(cam, W, H, this.path), 2, P.signal);
    lines.flush(ctx.out);
  },
};
```

全片共用的相机用 `f.t` 取机位；要让段内动作重新开始，才另行使用段内时间。`project` 投单点，`projectLine` 投折线；需要从屏幕位置反找世界点时，使用 `unproject`，它只对应无透视的可逆投影。

要让文字与图形一起变换，可在绘制完成时调用：

```js
ctx.setXform(camXform(cam, ctx.W, ctx.H, 0.0003));
```

这里需从相机模块导入 `camXform`。最后一个数是本例的平面透视强度；为 `0` 时是相似变换。它不是实体 3D，也不提供深度遮挡。更强的透视可能使地平线穿进画面，需按实际内容控制。

## 给运动添加拖影与手持

有方向的拖影可以在几何层重画多个时间样本，背景保持原样：

```js
const ts = smearTimes(this.cam, f.t, f.dt);
const alpha = smearAlpha(ts.length);
for (const tt of ts) {
  lines.polyline(projectLine(this.cam.at(tt), W, H, this.path), 2,
    [P.signal[0], P.signal[1], P.signal[2], alpha]);
}
```

此片段替换主例的单次 `polyline`，并从相机模块导入 `smearTimes/smearAlpha`。`smearAlpha` 的输入是样本份数；不要传当前索引。`f.dt` 由引擎提供，其子帧语义见[时间与场景契约](../specs/scene-and-timeline.md)，不要硬编码成显示帧间隔。

`handheld` 的平滑模式读取连续时间，`amp` 使用世界坐标单位。需要直接设置后处理抖动时用 `shakeSmooth(t, amp)`，其幅度是物理像素。二者不能直接共用同一幅度数值。逐帧白噪声只用于刻意的冲击，使用帧号播种；不要拿它模拟持续手持。镜头停稳时由调用方减小幅度。

## 把手写前景交给镜头骨架

先在任务配置中提供共享背景，然后在需要它的段使用 `world: 'auto'`。任务内的用法示例：

```js
import { worldPass } from '../../src/kit/index.js';
export const world = (ctx) => worldPass(ctx);
```

手写场景使用同一套 kit 出口：

```js
import { makeShot } from '../../../src/kit/index.js';

export default makeShot('moving-mark', {
  draw(ctx, { dx, dy }) {
    const { lines, W, H, P } = ctx;
    lines.begin();
    lines.seg(W * 0.3 + dx, H * 0.5 + dy,
      W * 0.7 + dx, H * 0.5 + dy, 3, P.signal);
    lines.flush(ctx.out);
  },
});
```

这个场景应放在配置了共享背景的时间线上，例如 `cut(mark, { dur: 4, world: 'auto' })`。骨架负责铺背景、交叠期处理上一帧、给前景入场偏移，并返回整片相机后处理。若没有共享背景，也没有提供场景自己的背景，单画前景不会得到完整的底。

需要在已有场景中手动组织相同步骤时，可以使用 `makeWorldKit(ctx)`；每次绘制先调用 `openFrame(ctx)`，再画前景，最后返回同一 kit 出口的 `cameraPost(f.t, post)`。`core/trans` 还提供 `makeTransitionKit` 和另一组相机预设；它与 kit 预设的幅度不同，一支片子选定一组后保持 import 来源一致。

镜头模板已经包含完整画面，接入见[镜头模板指南](shot-templates.md)，不要嵌套到该骨架的 `draw` 中。

## 把转场交给引擎或场景

一般场景在时间线上显式选择转场即可，例如 `cut(next, { dur: 4, overlap: 0.6, transition: 'wipe' })`。若场景或骨架已经接管转场，要改由引擎执行模式，应显式设 `handlesTransition: false`。两种职责和 `ctx.under` 的关系见[时间线契约](../specs/scene-and-timeline.md)。

文字密集时，让旧内容先离开再引入新内容，避免长时间叠两屏字。`mix` 是两张完整画面的交叉溶解；`wipe/iris` 适合按遮罩显露；`split/slats` 让画面分片退出；`turn` 是条片翻面。完整模式集合由[转场模块](../../src/core/trans.js)维护，不在本页复制登记表。

底层 `transitionPass(gl, opts)` 应在 `setup` 中创建并复用。旧帧退出进度可用 `fadeAt` 或 `victimRatio`，**两者互斥**，同时提供会抛错。不要对按遮罩退出的转场再手动叠一层全局淡出，避免中段发灰。条片平移的 `bands` 与条片翻面的 `cols/stagger` 是不同参数，不互相代用。

## 让两个 3D 镜头共用一次相机接力

relay 在交叠中混合两侧的机位，随后在换手窗内混合内容。它要求两侧都能在当前时间给出自己的机位。三种 3D 的选择与基本接入见[3D 指南](3d.md)。

手写 `camera3` 场景需要声明 `relayPose(ctx)`，返回 `{ pos, target, fov, roll }`，并在绘制时消费接力机位：

```js
import { camera3, project3, clipSegment } from '../../../src/core/cam.js';
import { relayPose3 } from '../../../src/kit/index.js';

const homeAt = (t) => ({
  pos: [Math.sin(t * 0.2), 1, 5], target: [0, 0, 0], fov: 40, roll: 0,
});

export default {
  id: 'relay-line',
  relayPose(ctx) { return homeAt(ctx.f.t); },
  render(ctx) {
    const { gl, W, H, f, P, lines } = ctx;
    gl.clear(ctx.out, P.ink);
    const cam = camera3({ ...relayPose3(ctx, homeAt(f.t)), H });
    const a = project3(cam, W, H, -1, 0, 0);
    const b = project3(cam, W, H, 1, 0, 0);
    lines.begin();
    if (clipSegment(a, b, 0.1)) lines.seg(a.x, a.y, b.x, b.y, 3, P.signal);
    lines.flush(ctx.out);
  },
};
```

给 raymarch 使用时，同样把这里得到的 `cam` 经 `cam3Uniforms` 传入 Pass。

`makeThreeShot` 自动提供探针；动态相机应写 `cameraPose(ctx)` 返回同一形状的纯函数机位，保证探针与 `update` 的 home 状态一致。接力期间桥会在 `update` 后用混合位姿驱动相机，因此该时刻相机的最终位置由接力决定。

在后一段的时间线设置：

```js
cut(next, {
  dur: 5,
  overlap: 1.2,
  transition: 'relay',
  transitionOpts: { move: 'glide', handover: [0.35, 0.65] },
});
```

时长为演示值；`move: 'glide'` 与换手窗 `[0.35, 0.65]` 是代码默认设置，换手窗使用交叠进度。另有 `move: 'whip'` 的加速曲线；未知名字会抛错。不要缓存两端探针结果，机位应在每个子帧按当前时间重新计算。

公开接入返回的是相机入参形状；底层 `Pose` 使用 `look/dist/yaw/pitch/fov/roll`，需经 `poseFromCamera3/poseToCamera3` 换算。角度约定为 yaw、pitch、fov 用度，roll 用弧度；不要把底层 Pose 直接传给 `camera3`。

接力只处理两段交叠。缺一侧探针或出现更深的重叠层时，会记录警告并回落；没有上一段成帧时无法执行内容换手。文字仍跟随所属画面一起混合，后处理也不会逐字段插值；不要期待 relay 自动接管文字排版或正交与透视相机互转。

## 来源

- [旧 ENGINE §3.7.5–§3.7.7](../archives/extracted/spec/ENGINE.md)：2D 世界摄影机、转场与相机接力。
- 实现核对：[相机](../../src/core/cam.js)、[转场](../../src/core/trans.js)、[世界背景与预设](../../src/kit/world.js)、[镜头骨架](../../src/kit/shot.js)、[接力函数](../../src/core/relay.js)、[接力入口](../../src/kit/index.js)、[引擎分支](../../src/core/engine.js)。
