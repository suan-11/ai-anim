// @ts-check
/**
 * 03 · sweep —— 八层一起往上滑；到顶的那层振幅归零，底端同时接上一层新的。
 *
 * 段内时间线（lt，internal = 8）：
 *   0.2   相位条浮出，八条分量开始同步上滑（位置吃全片时间 f.t，与音频同相位）
 *   1.2   撞上七秒边界：最上一层的条缩到零，最下一层从零长出来
 *   3.8   读数板标出「顶端归零 / 底端接上」
 *
 * 事实：周期 7 秒；每 7 秒整组恰好移动一个八度（q → q+1），形状不变。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat, lerp } from '../../../src/core/util.js';
import {
  AX, BAR_MAX, drawAxis, drawAxisLabels, drawStack, drawPanel, kicker,
  partials, envelope, yOf, PERIOD, phaseOf,
} from './_spec.js';

const SX = 330;
const SX2 = 1140;
const SY = 962;

export default makeShot('sweep', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const ph = phaseOf(f.t);

    const axis = prog(lt, 0.1, 0.8, 'outQuad');
    const bars = prog(lt, 0.2, 1.0, 'outQuad');
    const strip = prog(lt, 0.3, 1.0, 'outQuad');
    const panel = prog(lt, 0.6, 1.2, 'outQuad');
    const note = prog(lt, 3.6, 4.3, 'outQuad');

    const rows = partials(f.t);
    // 顶端要归零的那层 / 底端刚接上的那层
    let top = 0, bot = 0;
    rows.forEach((r, i) => {
      if (r.q > rows[top].q) top = i;
      if (r.q < rows[bot].q) bot = i;
    });

    lines.begin();
    drawPanel(lines, ctx, { x: 1250, y: 280, w: 570, h: 392 + 116 * note, alpha: panel });
    drawAxis(lines, ctx, { appear: axis, dim: 0.9 });
    drawStack(lines, ctx, { t: f.t, appear: bars });

    // 顶端/底端的交接：不是装饰横线，而是一出一进两条同方向的箭头。
    // 当某一端振幅趋零时箭头最亮 —— 观众看到的是「这层淡出，下一层从底下补上」。
    const hand = prog(lt, 0.9, 1.6, 'outQuad');
    if (hand > 0.02) {
      const yT = yOf(rows[top].q);
      const yB = yOf(rows[bot].q);
      const exit = 1 - sat(rows[top].amp * 3);
      const entry = 1 - sat(rows[bot].amp * 3);
      // 高端：条尾继续向上，穿出 7040 Hz 刻度
      lines.seg(AX + BAR_MAX + 20, yT, AX + BAR_MAX + 20, yT - 22, 3, withAlpha(P.signal, hand * (0.35 + 0.65 * exit)));
      lines.polyline([
        [AX + BAR_MAX + 10, yT - 14], [AX + BAR_MAX + 20, yT - 28], [AX + BAR_MAX + 30, yT - 14],
      ], 3, withAlpha(P.signal, hand * (0.35 + 0.65 * exit)));
      // 低端：条尾从 27.5 Hz 下方补入，箭头也指向频率升高的上方
      lines.seg(AX + BAR_MAX + 20, yB + 20, AX + BAR_MAX + 20, yB - 2, 3, withAlpha(P.signal, hand * (0.35 + 0.65 * entry)));
      lines.polyline([
        [AX + BAR_MAX + 10, yB + 6], [AX + BAR_MAX + 20, yB - 8], [AX + BAR_MAX + 30, yB + 6],
      ], 3, withAlpha(P.signal, hand * (0.35 + 0.65 * entry)));
    }

    // 相位条：0 → 7 s，游标跟 phase 走
    if (strip > 0.02) {
      const y = SY;
      lines.seg(SX, y, SX + (SX2 - SX) * strip, y, 1.6, withAlpha(P.bone, 0.32));
      for (let i = 0; i <= PERIOD; i++) {
        const x = lerp(SX, SX2, i / PERIOD);
        if (x > SX + (SX2 - SX) * strip) break;
        const big = i === 0 || i === PERIOD;
        lines.seg(x, y - (big ? 12 : 6), x, y + (big ? 12 : 6), big ? 2.2 : 1.4, withAlpha(P.bone, big ? 0.6 : 0.3));
      }
      const px = lerp(SX, SX2, ph);
      lines.seg(px, y - 26, px, y + 16, 3, withAlpha(P.signal, 0.95 * strip));
      lines.fillCircle(px, y - 26, 6, withAlpha(P.signal, 0.95 * strip), 1);
    }
    lines.flush(ctx.out);

    text.clear();
    drawAxisLabels(type, ctx, { appear: axis, dim: 0.9 });
    kicker(type, lines, ctx, '换位', 1298, 306, lt - 0.9, panel);
    type.writeLine('7 s', 1298, 500, { size: 150, weight: 800, family: 'mono', color: css(P.signal, panel) });
    type.writeLine('一个八度', 1298, 592, { size: 44, weight: 700, color: css(P.bone, 0.9 * panel) });

    if (note > 0.55) {
      type.writeLine('高端淡出 · 低端补入', 1298, 654, { size: 30, color: css(P.bone, 0.82 * note) });
      type.writeLine('形状始终不变', 1298, 714, { size: 26, family: 'mono', color: css(P.signal, 0.8 * note) });
    }
    // 相位条两端的读数
    type.writeLine('0', SX - 4, SY + 26, { size: 24, family: 'mono', color: css(P.bone, 0.5 * strip) });
    type.writeLine('7 s', SX2 + 8, SY + 26, { size: 24, family: 'mono', color: css(P.bone, 0.5 * strip) });
    type.writeLine('一个周期 = 7 s', (SX + SX2) / 2, SY - 40, { anchor: 'center', size: 26, family: 'mono', color: css(P.signal, 0.75 * strip) });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.52, grain: 0.01 };
  },
});
