// @ts-check
/**
 * 03 · alice —— 四跳走到十三。
 *
 * 内部时间线（internal = 7）：
 *   0.2  右侧亮出「私密指数 4」
 *   2.0  从一刻度出发，四段弧依次点亮：1→3→9→10→13
 *   4.6  第四跳落到十三，30 ≡ 13 高亮
 *   5.9  筹码十三离开钟面，沿右侧出画（接力给下一段）
 *
 * 事实：3⁴=81，81 mod 17 = 13（素材包 power-trails.json 的 alice-public）。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat, lerp } from '../../../src/core/util.js';
import { clockPoint, drawFace, drawFaceLabels, trail, drawTrail, drawPanel } from './_clock.js';

const CX = 560;
const CY = 580;
const R = 380;

export default makeShot('alice', {
  setup() {
    this.rows = trail(3, 4);
  },
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const rows = this.rows;
    const t0 = 1.95;

    lines.begin();
    drawFace(lines, ctx, { cx: CX, cy: CY, r: R, appear: 1 });
    drawPanel(lines, ctx, { x: 1060, y: 240, w: 790, h: 640 });
    const run = drawTrail(lines, ctx, rows, {
      cx: CX, cy: CY, r: R, t0, t: lt, hop: 0.44, gap: 0.08, width: 4, color: P.signal,
    });
    const p1 = clockPoint(1, CX, CY, R);
    const pEnd = clockPoint(rows[rows.length - 1].residue, CX, CY, R);
    lines.fillCircle(p1[0], p1[1], 7, withAlpha(P.bone, 0.45));
    if (run.done > 0.4) {
      lines.circle(pEnd[0], pEnd[1], 26 + 12 * (1 - run.done), 2, withAlpha(P.signal, run.done));
    }
    lines.flush(ctx.out);

    text.clear();
    drawFaceLabels(type, ctx, { cx: CX, cy: CY, r: R, appear: 1 });

    const rd = prog(lt, 0.2, 0.9, 'outQuad');
    type.writeLine('私密指数', 1100, 300, { anchor: 'left', size: 28, color: css(P.ink, 0.62 * rd) });
    type.writeLine('4', 1100, 384, { anchor: 'left', size: 140, family: 'mono', weight: 800, color: css(P.ember, 0.98 * rd) });
    type.writeLine('只在自己这边算', 1100, 448, { anchor: 'left', size: 26, color: css(P.ink, 0.6 * rd) });

    const hopNow = Math.max(0, run.hopIndex);
    for (let i = 1; i <= Math.min(hopNow, rows.length - 1); i++) {
      const r = rows[i];
      const k = sat((lt - (t0 + (i - 1) * 0.52)) / 0.3);
      const recent = i === hopNow;
      const y = 470 + (i - Math.max(1, hopNow - 2)) * 44;
      if (y < 455) continue;
      type.writeLine(
        `${r.from} × 3 = ${r.product}${r.product >= 17 ? ` ≡ ${r.residue}` : ''}`,
        1100, y,
        { anchor: 'left', size: recent ? 38 : 30, family: 'mono', weight: recent ? 700 : 400, color: css(recent ? P.ember : P.ink, (recent ? 0.98 : 0.7) * k) },
      );
    }

    // 四跳的总式常驻板底：前面的逐跳读数负责过程，这一行负责答案。
    type.writeLine('A = 3⁴ mod 17 = 13', 1100, 792, {
      anchor: 'left', size: 34, family: 'mono', weight: 700,
      color: css(P.ink, 0.58 * prog(lt, 3.4, 4.2, 'outQuad')),
    });
    if (run.done > 0.5) {
      const k = sat((run.done - 0.5) / 0.5);
      const out = prog(lt, 5.9, 6.7, 'inQuad');
      const chipX = lerp(pEnd[0] + 20, 1180, Math.min(1, k * 1.3)) + out * 820;
      const chipY = lerp(pEnd[1], 636, Math.min(1, k * 1.3));
      lines.begin();
      lines.fillRect(chipX - 58, chipY - 32, 116, 64, withAlpha(P.ink, 0.96));
      lines.rect(chipX - 58, chipY - 32, 116, 64, 3, withAlpha(P.signal, k));
      lines.flush(ctx.out);
      type.writeLine('13', chipX, chipY + 14, { anchor: 'center', size: 40, family: 'mono', weight: 800, color: css(P.signal, k) });
      type.writeLine('公开值 · 发给 Bob', 1150, 700, { anchor: 'left', size: 24, color: css(P.ink, 0.74 * k) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.12, grain: 0.02 };
  },
});
