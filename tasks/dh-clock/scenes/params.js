// @ts-check
/**
 * 02 · params —— 钟面长出来，底数三让指针一次跨两格。
 *
 * 内部时间线（internal = 7）：
 *   0.2  外圈从正上方顺时针扫出，十七道刻度依次长出
 *   1.8  指针停在一；右侧读出模数十七与底数三
 *   3.6  指针从一跳向三，弧上浮出「1 × 3 = 3」
 *   4.4  落在三，停稳
 *
 * 事实：g=3、p=17，3 的幂从 1 起步，每跳乘 3 取模（assets/data/power-trails.json）。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, lerp, sat, TAU } from '../../../src/core/util.js';
import { clockPoint, clockAngle, drawFace, drawFaceLabels, drawPanel } from './_clock.js';

const CX = 560;
const CY = 580;
const R = 380;

export default makeShot('params', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const face = prog(lt, 0.15, 1.7, 'inOutQuad');
    const jump = prog(lt, 3.55, 4.25, 'inOutQuad');
    const settle = prog(lt, 4.2, 4.6, 'outQuad');

    // 指针角度：1 → 3（顺时针）
    let a0 = clockAngle(1);
    let a1 = clockAngle(3);
    while (a1 <= a0) a1 += TAU;
    const ang = lerp(a0, a1, jump);
    const headX = CX + Math.cos(ang) * R;
    const headY = CY + Math.sin(ang) * R;

    lines.begin();
    drawFace(lines, ctx, { cx: CX, cy: CY, r: R, appear: face });
    drawPanel(lines, ctx, { x: 1060, y: 250, w: 790, h: 620 });

    // 已走过的弧
    if (jump > 0.01) {
      const pts = [];
      for (let i = 0; i <= 30; i++) {
        const a = lerp(a0, ang, i / 30);
        pts.push([CX + Math.cos(a) * R, CY + Math.sin(a) * R]);
      }
      lines.polyline(pts, 4, withAlpha(P.signal, 0.9));
    }
    // 指针：圆心到当前刻度
    if (face > 0.5) {
      lines.seg(CX, CY, headX, headY, 2, withAlpha(P.signal, 0.55));
      lines.fillCircle(headX, headY, 9, withAlpha(P.signal, 0.95));
      lines.circle(CX, CY, 12, 1.5, withAlpha(P.bone, 0.45));
    }
    if (settle > 0) {
      lines.circle(headX, headY, 22 + 14 * settle, 2, withAlpha(P.signal, 1 - settle * 0.6));
    }
    lines.flush(ctx.out);

    text.clear();
    drawFaceLabels(type, ctx, { cx: CX, cy: CY, r: R, appear: face });

    // 右侧读数
    const rd = prog(lt, 1.2, 1.9, 'outQuad');
    type.writeLine('模数', 1120, 320, { anchor: 'left', size: 28, color: css(P.ink, 0.62 * rd) });
    type.writeLine('17', 1120, 400, { anchor: 'left', size: 116, family: 'mono', weight: 800, color: css(P.ink, 0.98 * rd) });
    type.writeLine('底数', 1460, 320, { anchor: 'left', size: 28, color: css(P.ink, 0.62 * rd) });
    type.writeLine('3', 1460, 400, { anchor: 'left', size: 116, family: 'mono', weight: 800, color: css(P.ember, 0.98 * rd) });

    const rule = prog(lt, 2.0, 2.6, 'outQuad');
    type.writeLine('每跳：乘底数，再除以十七取余数', 1120, 500, { anchor: 'left', size: 30, color: css(P.ink, 0.75 * rule) });

    // 第一跳的产品
    if (jump > 0.15) {
      const k = sat((jump - 0.15) / 0.5);
      type.writeLine('1 × 3 = 3', 1120, 596, { anchor: 'left', size: 52, family: 'mono', weight: 700, color: css(P.ember, k) });
      type.writeLine('余数 3', 1120, 648, { anchor: 'left', size: 30, family: 'mono', color: css(P.ink, 0.7 * k) });
    }
    // 把规则写成可复用的公开公式，右下不再是一整块空纸。
    type.writeLine('公开计算式', 1120, 748, { anchor: 'left', size: 24, color: css(P.ink, 0.52 * rd) });
    type.writeLine('A = 3ᵃ mod 17', 1120, 806, { anchor: 'left', size: 40, family: 'mono', weight: 700, color: css(P.ink, 0.86 * rd) });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.1, grain: 0.02 };
  },
});
