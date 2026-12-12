# 运镜、转场与相机接力

创建日期：2026-12-12 ｜ 最后更新：2026-12-12

用时间函数组织机位与交接，让相邻镜头的背景、运动方向和内容换手连贯。

适用范围：legacy 场景 API。时间线字段、默认转场、`tin/tout` 和 `setXform` 的语义统一见[场景与时间线契约](../specs/scene-and-timeline.md)；本页只讲接入做法。下例时间、幅度和机位都是演示取值。

## 先确定要移动什么

| 需求 | 接入方式 |
|---|---|
| 世界中的点和线按机位移动，需要分层视差 | 用 `makeCam` 求机位，再用 `project/projectLine` 投影各层几何 |
| 已排好版的整层一起平移、缩放或旋转 | 用 `ctx.setXform`；当前入口不支持 `camXform` 返回的透视矩阵 |
| 平面几何需要近大远小 | 用 `project/projectLine` 的 `k` 参数逐点投影；文字等整层内容不能据此自动透视 |
| 手写前景，需要统一背景与段间交接 | 用 `makeShot` 镜头骨架 |
| 两个透视 3D 镜头之间连续飞行 | 两侧提供纯函数机位，使用 relay 接力 |

整层变换不会自动产生分层视差。一次绘制不要既投影同一份几何，又给整层施加相同机位变换，否则会移动两次。

## 用关键帧定义一台 2D 世界摄影机

[`makeCam`](../../src/core/cam.js) 的关键帧形状为 `[t, { x, y }, zoom, rot?, ease?]`。`rot` 按弧度使用；缓动写在到达的关键帧上，控制前一关键帧到这一帧的插值。缩放按对数插值，段外保持端点机位。

缩放变化超过起点倍率乘 `pivotMin` 时，插值自动绕不动点进行，使平移与推近读成一次朝目标的运动。代码默认 `pivotMin: 0.04`、`zoomBase: 1`；后者统一乘到关键帧倍率上。需要混合两台机位时用 `mixCam(a, b, k)`：zoom 仍走对数插值，中心先归一到同一缩放尺度，避免推近途中漂移。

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

要让文字与图形整层平移、缩放或旋转，可在每次绘制时调用：

```js
ctx.setXform({
  x: Math.sin(ctx.f.t * 0.4) * 12,
  y: 0, scale: 1.04, rot: 0,
  anchor: [ctx.W / 2, ctx.H / 2], edge: 'clamp',
});
```

以上数值是演示取值。变换包含已铺入 `ctx.out` 的背景和随后提交的文字。`edge: 'clamp'` 会重复边缘像素，位移较大时可能出现拉丝；`edge: 'black'` 越界留黑。预留放大后的画面余量、限制位移与旋转范围，再检查运动两端，避免边缘进入可见区；余量大小取决于画幅与运动范围。

**当前不能用 `ctx.setXform(camXform(..., k))` 接入整层透视。** `camXform` 的透视分支返回 `proj`，但引擎 setter 没有传入它；`p/q` 也不足以实现旧文所述透视，见[整段变换限制](../specs/scene-and-timeline.md#整段变换)。底层矩阵函数支持 `proj` 不等于场景入口已经接通。`camXform` 自身还会在地平线进入保护范围、数值求解或自检失败时退回平面变换。

需要平面几何透视时，直接使用 `project(cam, W, H, x, y, k)` 或 `projectLine(cam, W, H, pts, k)`。正 `k` 使下缘放大、上缘缩小；分母接近零时投影会夹取，强度应按内容控制。这不提供实体遮挡，也不能自动变换已排好的文字层。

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

此片段替换主例的单次 `polyline`，并从相机模块导入 `smearTimes/smearAlpha`。`smearAlpha` 的输入是样本份数；不要传当前索引。`camVelocity(this.cam, f.t, f.dt)` 用中心差分返回 `{ vx, vy, speed, dir }`，速度单位为世界单位/秒，可用于决定拖影或冲击方向。`f.dt` 由引擎提供，其子帧语义见[时间与场景契约](../specs/scene-and-timeline.md)，不要硬编码成显示帧间隔。

`handheld` 的平滑模式读取连续时间，`amp` 使用世界坐标单位。需要直接设置后处理抖动时用 `shakeSmooth(t, amp)`，其幅度是物理像素。二者不能直接共用同一幅度数值。镜头停稳时由调用方减小幅度。

刻意做震屏、砸字或故障冲击时，可使用 `handheld(cam, f.t, f.idx, { mode: 'grain', amp })`。该模式用 `f.idx` 播种，使同一输出帧的子帧共享抖动值；幅度仍是世界单位。它会逐帧跳变，不用于持续手持。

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

底层 `transitionPass(gl, opts)` 应在 `setup` 中创建并复用。其默认值均来自 legacy 实现：

| 参数或入口 | 含义与代码默认值 |
|---|---|
| `push` / `blur` | 位移与方向拖尾强度，默认 `0.36` / `0.085`；实际效果取决于模式 shader |
| `fadeAt` | 旧帧退出的交叠进度；由 `transitionFadeAt(mode)` 给默认值，push 为 `0.55`，其他模式不同 |
| `victimRatio` | 同一退出进度的比例写法；夹到 `0.40..0.50`，计划与夹取说明在 `pass.collision`。该区间是外部经验值，不代表本项目实测最优值 |
| `bands` | slats 平移条数，默认 `8` |
| `cols` / `stagger` | turn 翻面竖条数与错峰，默认 `10` / `0.35` |
| `cameraDir(t, dt)` | 相机运动的屏幕方向单位向量；差分步长默认 `0.05` 秒，用于对齐退出与入场方向 |

`fadeAt` 与 `victimRatio` **互斥**，同时提供会抛错；模式和退出比例可以一起指定。转场 shader 的 alpha 表示旧帧剩余覆盖量。`split/slats` 依靠几何边界退出，不读取 `fadeAt`；不要对掩码或几何退出再叠全局淡出，避免中段发灰。`bands` 与 `cols/stagger` 各管平移和翻面，不互相代用。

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

探针上下文只有 `f: { t, lt, p, idx }`、`W/H/P/params`，不是完整的渲染上下文。`relayPose/cameraPose` 不应依赖 `gl/out/music`，也不能在探针中绘制或修改相机状态；共享的纯函数 `homeAt(t)` 可同时供探针和绘制使用。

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

`blendPose(a, b, e)` 对 look 三轴做线性插值，对 dist 与 `tan(fov/2)` 做几何插值，对 yaw 走最短角路径，对 pitch/roll 做线性插值。相机位置由混合后的注视点、距离和朝向反推，使飞行能绕主体摆动；例如 dist 从 1 到 4 的中点为 2，yaw 从 170° 到 −170° 经 180° 一侧经过。`e` 越界夹到 `[0,1]`，非有限值抛错。内容权重由 `relayHandover` 在换手窗内做 smoothstep，与相机运动曲线分别计算。

接力只支持两段交叠。缺少任一侧位姿或出现三段以上重叠时，引擎会发出“回落 push”警告，**但当前实现不能保证自动回落**：若当前段未自行处理转场（有效的 `handlesTransition` 为假值），后续仍把 `relay` 传给 `_pushTransition()`，该方法会抛错，可能中断渲染。使用 relay 应确保两侧提供有效位姿，并避免三段以上重叠；relay 成功时的内容换手由引擎独立执行，不要求场景声明 `handlesTransition: true`。实现限制与依据见 [ADR 0007](../adr/0007-relay-pure-pose.md#后果)。

没有上一段成帧时无法执行内容换手。文字仍跟随所属画面一起混合，后处理也不会逐字段插值；不要期待 relay 自动接管文字排版或正交与透视相机互转。

## 来源

- [旧 ENGINE §3.7.5–§3.7.7](../archives/extracted/spec/ENGINE.md)：2D 世界摄影机、转场与相机接力。
- 实现核对：[相机](../../src/core/cam.js)、[转场](../../src/core/trans.js)、[世界背景与预设](../../src/kit/world.js)、[镜头骨架](../../src/kit/shot.js)、[接力函数](../../src/core/relay.js)、[接力入口](../../src/kit/index.js)、[引擎分支](../../src/core/engine.js)。
