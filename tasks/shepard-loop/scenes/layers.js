// @ts-check
/**
 * 02 · layers —— 一个音其实是八条八度分量，长短按 A(q) = sin⁴(πq/8)。
 *
 * 段内时间线（lt，internal = 7）：
 *   0.2   频率轴长出来
 *   0.5   八条分量依次伸出（每条错峰 0.14s）
 *   3.9   包络曲线把它们串成一条弧
 *   4.2   最长的那条（440 Hz）单独点亮
 *
 * 事实：八层（q = 0…8）覆盖 27.5–7040 Hz；q = 4 即 440 Hz，是包络的峰。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat } from '../../../src/core/util.js';
import {
  AX, Y_BOT, Y_TOP, BAR_MAX, drawAxis, drawAxisLabels, drawStack, drawEnvelope,
  drawPanel, kicker, partials, envelope, yOf, LOW_HZ,
} from './_spec.js';

export default makeShot('layers', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const axis = prog(lt, 0.15, 1.1, 'outQuad');
    const bars = prog(lt, 0.5, 2.2, 'outQuad');
    const env = prog(lt, 3.9, 5.0, 'inOutQuad');
    const peak = prog(lt, 4.1, 5.0, 'outQuad');
    const panel = prog(lt, 0.8, 1.5, 'outQuad');
    const l1 = prog(lt, 1.3, 1.9, 'outQuad');
    const l2 = prog(lt, 4.3, 4.9, 'outQuad');

    // 峰值那一层：q 最接近 4 的那条（包络在 440 Hz 取 1）
    const rows = partials(f.t);
    let hi = 0;
    rows.forEach((r, i) => { if (Math.abs(r.q - 4) < Math.abs(rows[hi].q - 4)) hi = i; });

    lines.begin();
    drawPanel(lines, ctx, { x: 1250, y: 278, w: 570, h: 400 + 112 * l2, alpha: panel });
    drawAxis(lines, ctx, { appear: axis });
    drawStack(lines, ctx, { t: f.t, appear: bars, highlight: peak > 0.3 ? hi : -1 });
    drawEnvelope(lines, ctx, { appear: env, alpha: 0.9 });

    // 固定包络峰（q=4 → 440 Hz）与「此刻最响的移动层」是两件事，各自用不同标记：
    // 包络峰是一条不动的位置线，亮条与指引线才跟着当前相位移动。
    if (env > 0.02) {
      const yP = yOf(4);
      lines.seg(AX - 18, yP, AX + BAR_MAX - 118, yP, 1.4, withAlpha(P.bone, 0.42 * env));
      lines.fillCircle(AX - 18, yP, 4, withAlpha(P.bone, 0.7 * env), 1);
    }
    if (peak > 0.02) {
      const q = rows[hi].q;
      const y = yOf(q);
      const x1 = AX + 30 + envelope(q) * BAR_MAX;
      lines.seg(x1, y, 1250 - 18, y, 1.8, withAlpha(P.signal, 0.7 * peak));
      lines.fillCircle(x1, y, 6, withAlpha(P.signal, 1 * peak), 1);
    }
    lines.flush(ctx.out);

    text.clear();
    drawAxisLabels(type, ctx, { appear: axis });
    kicker(type, lines, ctx, '分量结构', 1298, 300, lt - 0.9, panel);
    const heroA = prog(lt, 0.9, 1.5, 'outQuad');
    type.writeLine('8 层八度', 1298, 470, { size: 100, weight: 800, color: css(P.bone, heroA) });

    type.writeLine('27.5 → 7040 Hz', 1298, 560, { size: 34, family: 'mono', color: css(P.signal, 0.9 * l1) });
    type.writeLine('两端振幅趋零', 1298, 614, { size: 30, color: css(P.bone, 0.62 * l1) });

    if (l2 > 0.02) {
      type.writeLine('固定包络峰 440 Hz', 1298, 700, { size: 38, weight: 700, family: 'mono', color: css(P.signal, l2) });
      type.writeLine(`当前最响 ${rows[hi].hz.toFixed(0)} Hz`, 1298, 754, { size: 26, family: 'mono', color: css(P.bone, 0.62 * l2) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.5, grain: 0.01 };
  },
});
