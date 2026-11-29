// @ts-check
/**
 * 01 · hook —— 两个公开数字在钟面上指向同一格。
 *
 * 内部时间线（lt，段内秒；internal = 6）：
 *   0.2  钟面从正上方顺时针长出来
 *   0.9  十三从左侧进入并落到自己的刻度
 *   1.15 十五从右侧进入并落到自己的刻度
 *   2.4  两条细弧从两个刻度出发，朝第十六格收
 *   4.0  两条弧同时抵达，第十六格亮起 → 右侧浮出大号 16
 *
 * 事实：13 = 3⁴ mod 17、15 = 3⁶ mod 17、双方都算出 16（assets/exchange.json）。
 * 画面文字只放标注，句子交给旁白与字幕。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, lerp, TAU } from '../../../src/core/util.js';
import { clockPoint, clockAngle, drawFace, drawFaceLabels, drawPanel } from './_clock.js';

const CX = 560;
const CY = 580;
const R = 380;

export default makeShot('hook', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const face = prog(lt, 0.2, 1.5, 'outQuad');
    const land13 = prog(lt, 0.9, 1.7, 'outQuad');
    const land15 = prog(lt, 1.15, 1.95, 'outQuad');
    const conv = prog(lt, 2.4, 4.0, 'inOutQuad');
    const hit = prog(lt, 3.95, 4.4, 'outQuad');

    const p13 = clockPoint(13, CX, CY, R);
    const p15 = clockPoint(15, CX, CY, R);
    const p16 = clockPoint(16, CX, CY, R);
    const x13 = lerp(40, p13[0], land13);
    const y13 = lerp(p13[1] + 140, p13[1], land13);
    const x15 = lerp(1840, p15[0], land15);
    const y15 = lerp(p15[1] + 180, p15[1], land15);

    lines.begin();
    drawFace(lines, ctx, { cx: CX, cy: CY, r: R, appear: face });
    drawPanel(lines, ctx, { x: 1060, y: 250, w: 790, h: 700 });

    // 两条细弧：从各自刻度顺时针走向第十六格
    if (conv > 0) {
      const arcTo = (fromRes, offset) => {
        let a0 = clockAngle(fromRes);
        let a1 = clockAngle(16);
        while (a1 <= a0) a1 += TAU;
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const ang = lerp(a0, a1, (i / 40) * conv);
          pts.push([CX + Math.cos(ang) * (R + offset), CY + Math.sin(ang) * (R + offset)]);
        }
        lines.polyline(pts, 2, withAlpha(P.signal, 0.8));
      };
      arcTo(13, -14);
      arcTo(15, 14);
    }

    // 筹码底块
    if (land13 > 0.02) {
      lines.fillRect(x13 - 44, y13 - 30, 88, 60, withAlpha(P.ink, 0.95));
      lines.rect(x13 - 44, y13 - 30, 88, 60, 2, withAlpha(P.signal, land13));
    }
    if (land15 > 0.02) {
      lines.fillRect(x15 - 44, y15 - 30, 88, 60, withAlpha(P.ink, 0.95));
      lines.rect(x15 - 44, y15 - 30, 88, 60, 2, withAlpha(P.signal, land15));
    }
    if (hit > 0) {
      lines.fillCircle(p16[0], p16[1], 34 * hit, withAlpha(P.signal, 0.14 * hit));
      const cx16 = CX + (p16[0] - CX) * 1.16;
      const cy16 = CY + (p16[1] - CY) * 1.16;
      lines.fillRect(cx16 - 62, cy16 - 32, 124, 64, withAlpha(P.ink, 0.97 * hit));
      lines.rect(cx16 - 62, cy16 - 32, 124, 64, 3, withAlpha(P.signal, hit));
    }
    lines.flush(ctx.out);

    text.clear();
    drawFaceLabels(type, ctx, { cx: CX, cy: CY, r: R, appear: face, skip: [13, 15, 16] });
    type.writeLine('13', x13, y13 + 12, { anchor: 'center', size: 40, family: 'mono', weight: 700, color: css(P.signal, land13) });
    type.writeLine('15', x15, y15 + 12, { anchor: 'center', size: 40, family: 'mono', weight: 700, color: css(P.signal, land15) });
    type.writeLine('公开值', x13, y13 - 48, { anchor: 'center', size: 22, color: css(P.bone, 0.6 * land13) });
    type.writeLine('公开值', x15, y15 - 48, { anchor: 'center', size: 22, color: css(P.bone, 0.6 * land15) });
    const ask = 1 - hit;
    if (ask > 0.02) {
      type.writeLine('两个公开值', 1224, 348, { anchor: 'left', size: 26, family: 'mono', tracking: 4, color: css(P.ink, 0.52 * ask) });
      type.writeLine('13   ·   15', 1224, 470, { anchor: 'left', size: 92, family: 'mono', weight: 800, color: css(P.ink, 0.95 * ask) });
      type.writeLine('会算出同一个数吗？', 1224, 566, { anchor: 'left', size: 32, color: css(P.ink, 0.72 * ask) });
      type.writeLine('各自还有不公开的指数', 1224, 622, { anchor: 'left', size: 24, color: css(P.ember, 0.92 * ask) });
      type.writeLine('p = 17  ·  g = 3', 1224, 776, { anchor: 'left', size: 30, family: 'mono', color: css(P.ink, 0.62 * ask) });
    }
    if (hit > 0) {
      type.writeLine('16', CX + (p16[0] - CX) * 1.16, CY + (p16[1] - CY) * 1.16 + 14, { anchor: 'center', size: 40, family: 'mono', weight: 800, color: css(P.signal, hit) });
      type.writeLine('16', 1224, 492, { anchor: 'left', size: 150, family: 'mono', weight: 800, color: css(P.ember, hit) });
      type.writeLine('共享值', 1224, 566, { anchor: 'left', size: 44, family: 'mono', color: css(P.ink, 0.9 * hit) });
      type.writeLine('各用私密指数，再算一次', 1224, 618, { anchor: 'left', size: 26, color: css(P.ink, 0.68 * hit) });
      type.writeLine('Alice 收 15 · a=4', 1224, 726, { anchor: 'left', size: 27, family: 'mono', color: css(P.ink, 0.8 * hit) });
      type.writeLine('Bob 收 13 · b=6', 1224, 782, { anchor: 'left', size: 27, family: 'mono', color: css(P.ink, 0.8 * hit) });
      type.writeLine('↓', 1652, 750, { anchor: 'center', size: 36, family: 'mono', color: css(P.ember, 0.95 * hit) });
      type.writeLine('16', 1660, 820, { anchor: 'center', size: 46, family: 'mono', weight: 800, color: css(P.ember, hit) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.1, grain: 0.02 };
  },
});
