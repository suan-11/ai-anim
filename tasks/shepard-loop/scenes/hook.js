// @ts-check
/**
 * 01 · hook —— 一根一直在升的线，撞到上边界就从下边界接回来。
 *
 * 段内时间线（lt，internal = 6）：
 *   0.25  斜线从左下开始生长，四秒内走满画面宽度
 *   1.4   读数板浮上来
 *   2.6   在「接缝」处标出：左边这条切掉、右边这条接上
 *   3.3   右侧读数「却到不了顶」
 *
 * 接缝的横向间距 = 一个八度在屏幕上的高度 ÷ 斜率：这条线不是比喻，
 * 它就是八层分量往上滑一整轮之后回到原位的路径。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import { drawPanel, kicker, Y_TOP, Y_BOT, SPAN, BAR_MAX } from './_spec.js';

const X0 = 296;
const X1 = 1152;
const SLOPE = 1.664;

const yAt = (x, k) => Y_BOT + k * SPAN - SLOPE * (x - X0);
const xEnter = (k) => X0 + (k * SPAN) / SLOPE;          // 从下边界接上来的位置
const xExit = (k) => X0 + (SPAN + k * SPAN) / SLOPE;    // 从上边界切掉的位置

export default makeShot('hook', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const grow = prog(lt, 0.25, 3.4, 'inOutQuad');
    const panel = prog(lt, 1.3, 2.0, 'outQuad');
    const seam = prog(lt, 2.4, 3.1, 'outQuad');
    const sub = prog(lt, 3.2, 3.9, 'outQuad');

    const xEnd = lerp(X0 + 30, X1, grow);

    lines.begin();
    drawPanel(lines, ctx, { x: 1250, y: 268, w: 570, h: 470, alpha: panel });

    // 上下两条边界：画面到头，不是声音到头
    lines.seg(X0, Y_TOP, X0 + (X1 - X0) * grow, Y_TOP, 2, withAlpha(P.bone, 0.42));
    lines.seg(X0, Y_BOT, X0 + (X1 - X0) * grow, Y_BOT, 2, withAlpha(P.bone, 0.42));

    for (let k = 0; k < 3; k++) {
      const a0 = Math.max(X0, xEnter(k));
      const a1 = Math.min(xEnd, xExit(k));
      if (a1 <= a0 + 1) continue;
      const y0 = yAt(a0, k);
      const y1 = yAt(a1, k);
      // 光束：宽窄三层叠出渐隐，替代一片死平的面
      lines.seg(a0, y0, a1, y1, 104, withAlpha(P.signal, 0.055));
      lines.seg(a0, y0, a1, y1, 40, withAlpha(P.signal, 0.16));
      lines.seg(a0, y0, a1, y1, k === 0 ? 9 : 8, withAlpha(P.signal, 1));
      // 沿线刻度：一格一格往上的音高
      for (let x = Math.ceil((a0 - X0) / 58) * 58 + X0; x < a1; x += 58) {
        const y = yAt(x, k);
        lines.seg(x - 6, y + 11, x + 6, y - 11, 2.6, withAlpha(P.bone, 0.5));
      }
    }

    // 接缝：一条线从上边界掉下去、另一条从下边界接上来
    if (seam > 0.02) {
      const xs = xExit(0);
      for (let y = Y_TOP; y < Y_BOT; y += 26) {
        lines.seg(xs, y, xs, Math.min(y + 13, Y_BOT), 1.6, withAlpha(P.signal, 0.4 * seam));
      }
      // 上端：切掉的箭头朝上出画；下端：接上的箭头朝上入画
      lines.polyline([[xs - 9, Y_TOP + 22], [xs, Y_TOP + 4], [xs + 9, Y_TOP + 22]], 2.6, withAlpha(P.signal, 0.8 * seam));
      lines.polyline([[xs - 9, Y_BOT + 0], [xs, Y_BOT - 18], [xs + 9, Y_BOT + 0]], 2.6, withAlpha(P.signal, 0.55 * seam));
    }
    lines.flush(ctx.out);

    text.clear();
    kicker(type, lines, ctx, '谢泼德音阶', 1298, 300, lt - 1.6, panel);
    type.writeLine('一直在升', 1298, 470, { size: 116, weight: 800, color: css(P.bone, panel), stagger: 0.05, from: 'up', t: lt - 1.6 });
    if (sub > 0.02) {
      type.writeLine('却到不了顶', 1298, 552, { size: 62, weight: 700, color: css(P.signal, sub) });
    }
    type.writeLine('八层同时升', 1298, 662, { size: 32, color: css(P.bone, 0.78 * panel) });
    type.writeLine('7 s 一轮', 1298, 708, { size: 30, family: 'mono', color: css(P.bone, 0.72 * panel) });

    if (seam > 0.4) {
      type.writeLine('切掉', xExit(0) + 16, Y_TOP - 12, { size: 24, family: 'mono', color: css(P.signal, 0.8 * seam) });
      type.writeLine('接上', xExit(0) + 18, Y_BOT + 32, { size: 24, family: 'mono', color: css(P.signal, 0.8 * seam) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.44, grain: 0.012 };
  },
});
