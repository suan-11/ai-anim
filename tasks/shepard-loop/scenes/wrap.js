// @ts-check
/**
 * 04 · wrap —— 七秒之后，八层的频率与振幅全部回到原样。
 *
 * 段内时间线（lt，internal = 7）：
 *   0.3   实心的八条分量（现在）与虚线框（七秒前的那张图）同时出现
 *   2.0   相位条上出现两个游标：现在 / 七秒前，始终停在同一个位置
 *   4.4   两条游标合并，标出「同一状态」
 *
 * 事实：周期 7 秒 = 整组移动一个八度；因为振幅只取决于 q，所以 q+1 落在同一包络上。
 * 虚线框不是回忆，它就是同一个相位——两次采样点在相位上完全重合。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import {
  AX, BAR_MAX, drawAxis, drawAxisLabels, drawStack, drawPanel, kicker,
  partials, envelope, yOf, PERIOD, phaseOf,
} from './_spec.js';

const SX = 330;
const SX2 = 1140;
const SY = 962;

/** 虚线矩形（Bar 的轮廓），用来画「七秒前那张图」 */
function dashedRect(lines, x, y, w, h, col) {
  const dash = 12, gap = 8;
  const edges = [
    [[x, y], [x + w, y]],
    [[x + w, y], [x + w, y + h]],
    [[x + w, y + h], [x, y + h]],
    [[x, y + h], [x, y]],
  ];
  for (const [[ax, ay], [bx, by]] of edges) {
    const len = Math.hypot(bx - ax, by - ay);
    for (let d = 0; d < len; d += dash + gap) {
      const d1 = Math.min(d + dash, len);
      lines.seg(
        lerp(ax, bx, d / len), lerp(ay, by, d / len),
        lerp(ax, bx, d1 / len), lerp(ay, by, d1 / len),
        1.4, col,
      );
    }
  }
}

export default makeShot('wrap', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const ph = phaseOf(f.t);

    const axis = prog(lt, 0.1, 0.8, 'outQuad');
    const live = prog(lt, 0.3, 1.3, 'outQuad');
    const ghost = prog(lt, 1.6, 2.6, 'outQuad');
    const strip = prog(lt, 1.8, 2.5, 'outQuad');
    const same = prog(lt, 4.2, 4.9, 'outQuad');
    const panel = prog(lt, 0.6, 1.2, 'outQuad');

    const rows = partials(f.t);

    lines.begin();
    drawPanel(lines, ctx, { x: 1250, y: 282, w: 570, h: 392 + 122 * same, alpha: panel });
    drawAxis(lines, ctx, { appear: axis, dim: 0.9 });
    drawStack(lines, ctx, { t: f.t, appear: live, dim: 1 });

    // 七秒前的那张图：同一个相位，所以框线与实条完全重合
    if (ghost > 0.02) {
      rows.forEach((r, i) => {
        const y = yOf(r.q);
        const len = r.amp * BAR_MAX;
        if (len < 6) return;
        lines.rect(AX + 36, y - 16, len, 27, 1.3, withAlpha(P.signal, 0.6 * ghost));
      });
    }

    // 相位条
    if (strip > 0.02) {
      const y = SY;
      lines.seg(SX, y, SX + (SX2 - SX) * strip, y, 1.6, withAlpha(P.bone, 0.3));
      for (let i = 0; i <= PERIOD; i++) {
        const x = lerp(SX, SX2, i / PERIOD);
        if (x > SX + (SX2 - SX) * strip) break;
        lines.seg(x, y - 6, x, y + 6, 1.4, withAlpha(P.bone, 0.26));
      }
      // 括线：整条尺 = 一整轮（时间无关的几何，任何一帧都一样）
      const bx1 = lerp(SX, SX2, strip);
      lines.seg(SX, y - 44, bx1, y - 44, 1.6, withAlpha(P.signal, 0.5 * strip));
      lines.seg(SX, y - 44, SX, y - 28, 1.8, withAlpha(P.signal, 0.6 * strip));
      lines.seg(bx1, y - 44, bx1, y - 28, 1.8, withAlpha(P.signal, 0.6 * strip));
    }
    lines.flush(ctx.out);

    text.clear();
    drawAxisLabels(type, ctx, { appear: axis, dim: 0.9 });
    kicker(type, lines, ctx, '周期', 1298, 306, lt - 0.9, panel);
    type.writeLine('0 s = 7 s', 1298, 462, { size: 88, weight: 800, family: 'mono', color: css(P.signal, panel) });
    const l1 = prog(lt, 1.2, 1.8, 'outQuad');
    type.writeLine('八层的频率与振幅', 1298, 560, { size: 32, color: css(P.bone, 0.82 * l1) });
    type.writeLine('全部回到原样', 1298, 610, { size: 32, color: css(P.bone, 0.82 * l1) });
    if (same > 0.02) {
      type.writeLine('同一状态', 1298, 700, { size: 56, weight: 700, color: css(P.signal, same) });
      type.writeLine('所以可以原样再来一遍', 1298, 768, { size: 26, color: css(P.bone, 0.55 * same) });
    }
    // 相位条两端的读数
    type.writeLine('0 s', SX, SY + 30, { size: 24, family: 'mono', color: css(P.bone, 0.5 * strip) });
    type.writeLine('7 s', SX2 + 8, SY + 30, { size: 24, family: 'mono', color: css(P.bone, 0.5 * strip) });
    type.writeLine('一整轮 = 一个八度', (SX + SX2) / 2, SY - 58, { anchor: 'center', size: 26, family: 'mono', color: css(P.signal, 0.8 * strip) });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.5, grain: 0.01 };
  },
});
