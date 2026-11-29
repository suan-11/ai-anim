// @ts-check
/**
 * 05 · steps —— 同一个八度，两种走法：阶梯版切十二级，滑音版一路斜上去。
 *
 * 段内时间线（lt，internal = 7）：
 *   0.4   上面那条台阶开始一级级上跳（十二级）
 *   0.6   下面那条斜线同步平滑爬升
 *   4.6   两条同时走到顶端
 *
 * 事实：每八度 12 个半音；半音边界有 36 毫秒余弦交叠；两版音频都是 7 秒走完一个八度。
 * 两条跑道各占一条横带，避免台阶与斜线叠在一起分不清。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, lerp } from '../../../src/core/util.js';
import { drawPanel, kicker } from './_spec.js';

const X0 = 300;
const X1 = 1180;
const N = 12;
// 上跑道（阶梯版）与下跑道（滑音版）
const A_BOT = 642, A_TOP = 372;
const B_BOT = 946, B_TOP = 676;

const stepX = (i) => lerp(X0, X1, i / N);
const stepY = (i) => lerp(A_BOT, A_TOP, i / N);

export default makeShot('steps', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const box = prog(lt, 0.1, 0.8, 'outQuad');
    const ramp = prog(lt, 0.4, 4.6, 'linear');
    const panel = prog(lt, 0.5, 1.1, 'outQuad');
    const done = prog(lt, 4.5, 5.1, 'outQuad');

    lines.begin();
    drawPanel(lines, ctx, { x: 1250, y: 286, w: 570, h: 400 + 112 * done, alpha: panel });

    // 两条跑道的基线 + 左侧一条短竖轴
    if (box > 0.02) {
      const w = (X1 - X0) * box;
      lines.seg(X0, A_BOT, X0 + w, A_BOT, 1.6, withAlpha(P.bone, 0.26));
      lines.seg(X0, A_TOP, X0 + w, A_TOP, 1, withAlpha(P.bone, 0.1));
      lines.seg(X0, B_BOT, X0 + w, B_BOT, 1.6, withAlpha(P.bone, 0.26));
      lines.seg(X0, B_TOP, X0 + w, B_TOP, 1, withAlpha(P.bone, 0.1));
      lines.seg(X0, A_TOP, X0, B_BOT, 1.6, withAlpha(P.bone, 0.3 * box));
      // 左右两端各一道「一个八度」的括线
      lines.seg(X0 - 12, A_BOT, X0 - 12, A_TOP, 2, withAlpha(P.signal, 0.5 * box));
      lines.seg(X0 - 12, B_BOT, X0 - 12, B_TOP, 2, withAlpha(P.signal, 0.5 * box));
    }

    // 下跑道：斜线（滑音版）—— 连成一条实心的坡，画面才有体量
    if (ramp > 0.001) {
      const xr = lerp(X0, X1, ramp);
      const yr = lerp(B_BOT, B_TOP, ramp);
      lines.fillPoly([[X0, B_BOT], [xr, yr], [xr, B_BOT]], withAlpha(P.signal, 0.3));
      lines.seg(X0, B_BOT, xr, yr, 6, withAlpha(P.signal, 0.95));
      lines.fillCircle(xr, yr, 8, withAlpha(P.signal, 1), 1);
    }

    // 上跑道：台阶（阶梯版）
    const reached = ramp * N;
    const pts = [[X0, A_BOT]];
    for (let i = 1; i <= N; i++) {
      if (i > reached + 1e-6) break;
      const g = Math.min(1, reached - (i - 1));
      pts.push([stepX(i), stepY(i - 1)]);
      pts.push([stepX(i), lerp(stepY(i - 1), stepY(i), g)]);
    }
    if (pts.length > 1) {
      // 台阶下的实心面（同一块"升上去的体积"），轮廓仍用浅色描边
      const [lx, ly] = pts[pts.length - 1];
      lines.fillPoly([...pts, [lx, A_BOT]], withAlpha(P.signal, 0.24));
      lines.polyline(pts, 4.2, withAlpha(P.bone, 0.98));
    }
    for (let i = 1; i <= N; i++) {
      if (i > reached) break;
      const x = stepX(i), y = stepY(i);
      lines.seg(x - 10, y, x + 14, y, 6, withAlpha(P.signal, 0.95));
    }
    // 台阶下落的一瞬：竖档上留一道细痕，读得出「跳」
    for (let i = 1; i <= N; i++) {
      if (i > reached) break;
      lines.seg(stepX(i), stepY(i - 1), stepX(i), stepY(i), 1.6, withAlpha(P.signal, 0.4));
    }

    // 这里只画「机制示意」，不冒充当前声床的节拍位置：两条跑道按同一进度演示
    // 12 级与连续斜线的差别；36ms 留在右栏文字与边界脉冲里解释。
    lines.flush(ctx.out);

    text.clear();
    kicker(type, lines, ctx, '两种走法', 1298, 300, lt - 0.8, panel);
    type.writeLine('12 半音', 1298, 466, { size: 96, weight: 800, color: css(P.signal, panel) });
    type.writeLine('一个八度切成十二级', 1298, 540, { size: 30, color: css(P.bone, 0.7 * panel) });

    const l1 = prog(lt, 1.0, 1.6, 'outQuad');
    type.writeLine('交叠 36 ms', 1298, 626, { size: 44, weight: 700, family: 'mono', color: css(P.bone, 0.92 * l1) });
    type.writeLine('边界只留这么一点', 1298, 686, { size: 26, color: css(P.bone, 0.55 * l1) });

    if (done > 0.55) {
      type.writeLine('两种走法，同一个八度', 1298, 748, { size: 26, family: 'mono', color: css(P.signal, 0.85 * done) });
    }

    // 跑道署名：贴在自己那条带的左端之外
    type.writeLine('阶梯版', X0 - 26, (A_BOT + A_TOP) / 2 - 16, { anchor: 'right', size: 30, family: 'mono', color: css(P.bone, 0.8 * box) });
    type.writeLine('滑音版', X0 - 26, (B_BOT + B_TOP) / 2 - 16, { anchor: 'right', size: 30, family: 'mono', color: css(P.signal, 0.9 * box) });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.5, grain: 0.01 };
  },
});
