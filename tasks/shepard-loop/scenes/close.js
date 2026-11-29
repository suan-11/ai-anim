// @ts-check
/**
 * 06 · close —— 分量堆收成一根竖条：横档还在上移，整组形状没变。
 *
 * 段内时间线（lt，internal = 5）：
 *   0.3   八条分量向中轴收拢（长度从 560 收到 70）
 *   2.8   整条压暗，只留一根还在上移的亮线
 *   3.2   右下角补一行轴端读数
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import { AX, BAR_MAX, drawAxis, drawAxisLabels, drawStack, drawPanel, kicker, yOf, Y_TOP, Y_BOT, OCT, phaseOf } from './_spec.js';

export default makeShot('close', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const ph = phaseOf(f.t);

    const shrink = prog(lt, 0.3, 2.6, 'inOutQuad');
    const dim = prog(lt, 2.8, 3.5, 'inOutQuad');
    const line = prog(lt, 3.1, 3.9, 'outQuad');
    const panel = prog(lt, 0.4, 1.0, 'outQuad');
    const l1 = prog(lt, 1.0, 1.6, 'outQuad');
    const l2 = prog(lt, 3.0, 3.6, 'outQuad');

    const maxLen = lerp(BAR_MAX, 330, shrink);
    const stackA = 1 - 0.7 * dim;

    lines.begin();
    drawPanel(lines, ctx, { x: 1250, y: 288, w: 570, h: 404 + 110 * l2, alpha: panel });
    drawAxis(lines, ctx, { appear: 1, dim: 0.8 - 0.35 * dim });
    // 收拢后的一根竖列：给这条「只剩升」的画面一点体量
    if (shrink > 0.3) {
      const w = 396 * (1 - 0.4 * dim);
      lines.fillRect(AX + 8, Y_TOP, w, Y_BOT - Y_TOP, withAlpha(P.signal, 0.06 * shrink));
      lines.fillRect(AX + 8, Y_TOP, w * 0.5, Y_BOT - Y_TOP, withAlpha(P.signal, 0.04 * shrink));
      lines.seg(AX + 8, Y_TOP, AX + 8, Y_BOT, 2, withAlpha(P.signal, 0.32 * shrink));
      lines.seg(AX + 8 + w, Y_TOP, AX + 8 + w, Y_BOT, 2, withAlpha(P.signal, 0.32 * shrink));
      // 列内的一条细刻度，读得出「横档在往上走」
      for (let q = 0; q <= OCT; q += 1) {
        lines.seg(AX + 8, yOf(q), AX + 8 + w, yOf(q), 1.2, withAlpha(P.bone, 0.16 * shrink));
      }
    }
    drawStack(lines, ctx, { t: f.t, appear: 1, maxLen, alpha: stackA, thick: lerp(36, 24, shrink) });

    // 还在升的那根亮线：贴着中轴往上走，到顶就绕回底部
    if (line > 0.02) {
      const x = AX + 30;
      const q = ph * OCT;
      const yA = yOf(q);
      const yB = yOf(Math.min(OCT, q + 2.4));
      lines.seg(x, yA, x, yB + 16, 5.5, withAlpha(P.signal, 1 * line));
      lines.fillCircle(x, yA, 7, withAlpha(P.signal, line), 1);
      // 箭头在上升方向（屏幕上方），即 y 更小的那一端
      lines.polyline([[x - 11, yB + 22], [x, yB], [x + 11, yB + 22]], 3.2, withAlpha(P.signal, 0.95 * line));
    }
    lines.flush(ctx.out);

    text.clear();
    drawAxisLabels(type, ctx, { appear: 1, dim: 0.8 - 0.35 * dim });
    kicker(type, lines, ctx, '结论', 1298, 306, lt - 0.7, panel);
    type.writeLine('没有顶', 1298, 482, { size: 124, weight: 800, color: css(P.bone, panel), stagger: 0.06, from: 'up', t: lt - 0.6 });

    type.writeLine('物理：每层都在升', 1298, 574, { size: 32, color: css(P.signal, 0.95 * l1) });
    type.writeLine('听感：一直向上', 1298, 626, { size: 32, color: css(P.bone, 0.82 * l1) });

    if (l2 > 0.02) {
      type.writeLine('27.5 → 7040 Hz · 七秒循环', 1298, 706, { size: 26, family: 'mono', color: css(P.bone, 0.62 * l2) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.5, grain: 0.012 };
  },
});
