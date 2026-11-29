// @ts-check
/**
 * 04 · bob —— 六跳走到十五，两条轨迹第一次分叉。
 *
 * 内部时间线（internal = 7）：
 *   0.3  Alice 走过的四跳以淡线留在外圈（接力物），Bob 从同一格一出发
 *   0.4  六段弧依次点亮：1→3→9→10→13→5→15
 *   3.2  第五跳越过十三继续走到五，两条轨迹第一次分开
 *   4.4  落在十五；右侧并置两个公开值 13 / 15
 *
 * 事实：3⁶=729，729 mod 17 = 15；13 × 3 = 39 ≡ 5（素材包 bob-public 轨迹）。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat, lerp } from '../../../src/core/util.js';
import { clockPoint, drawFace, drawFaceLabels, trail, drawTrail, drawPanel } from './_clock.js';

const CX = 560;
const CY = 580;
const R = 380;

export default makeShot('bob', {
  setup() {
    this.rows = trail(3, 6);
    this.alice = trail(3, 4);
  },
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const rows = this.rows;
    const t0 = 0.35;

    lines.begin();
    drawFace(lines, ctx, { cx: CX, cy: CY, r: R, appear: 1 });
    drawPanel(lines, ctx, { x: 1060, y: 230, w: 790, h: 650 });
    // 上一段的轨迹留在外圈（淡）
    drawTrail(lines, ctx, this.alice, {
      cx: CX, cy: CY, r: R + 18, t0: -2, t: lt, hop: 0.44, gap: 0.08, width: 2, color: P.bone, alpha: 0.28,
    });
    const run = drawTrail(lines, ctx, rows, {
      cx: CX, cy: CY, r: R, t0, t: lt, hop: 0.44, gap: 0.08, width: 4, color: P.signal,
    });
    const pEnd = clockPoint(15, CX, CY, R);
    if (run.done > 0.4) {
      lines.circle(pEnd[0], pEnd[1], 26 + 12 * (1 - run.done), 2, withAlpha(P.signal, run.done));
    }
    lines.flush(ctx.out);

    text.clear();
    drawFaceLabels(type, ctx, { cx: CX, cy: CY, r: R, appear: 1 });

    const rd = prog(lt, 0.2, 0.8, 'outQuad');
    type.writeLine('Bob 的指数', 1100, 296, { anchor: 'left', size: 28, color: css(P.ink, 0.62 * rd) });
    type.writeLine('6', 1100, 376, { anchor: 'left', size: 140, family: 'mono', weight: 800, color: css(P.ember, 0.98 * rd) });
    type.writeLine('前四跳与 Alice 完全重合', 1100, 434, { anchor: 'left', size: 26, color: css(P.ink, 0.6 * rd) });

    // 分叉点的读数
    const fork = prog(lt, 2.9, 3.4, 'outQuad');
    if (fork > 0) {
      type.writeLine('13 × 3 = 39 ≡ 5', 1100, 500, { anchor: 'left', size: 46, family: 'mono', weight: 700, color: css(P.ember, fork) });
      type.writeLine('第五跳开始分开', 1100, 548, { anchor: 'left', size: 26, color: css(P.ink, 0.66 * fork) });
    }

    // 六跳的总式常驻板底，与 Alice 的四跳式形成同一格式。
    type.writeLine('B = 3⁶ mod 17 = 15', 1100, 800, {
      anchor: 'left', size: 34, family: 'mono', weight: 700,
      color: css(P.ink, 0.58 * prog(lt, 3.8, 4.6, 'outQuad')),
    });
    // 两个公开值并置
    const two = prog(lt, 4.3, 5.0, 'outQuad');
    if (two > 0) {
      const bx = 1100;
      lines.begin();
      lines.fillRect(bx, 560, 150, 72, withAlpha(P.ink, 0.95));
      lines.rect(bx, 560, 150, 72, 2, withAlpha(P.signal, two));
      lines.fillRect(bx + 186, 560, 150, 72, withAlpha(P.ink, 0.95));
      lines.rect(bx + 186, 560, 150, 72, 2, withAlpha(P.signal, two));
      lines.seg(bx + 158, 596, bx + 178, 596, 2, withAlpha(P.ink, 0.42 * two));
      lines.flush(ctx.out);
      type.writeLine('13', bx + 75, 610, { anchor: 'center', size: 44, family: 'mono', weight: 800, color: css(P.signal, two) });
      type.writeLine('15', bx + 261, 610, { anchor: 'center', size: 44, family: 'mono', weight: 800, color: css(P.signal, two) });
      type.writeLine('公开值', bx, 700, { anchor: 'left', size: 24, color: css(P.ink, 0.66 * two) });
      type.writeLine('私密指数 4 与 6 都没出门', bx, 736, { anchor: 'left', size: 24, color: css(P.ink, 0.52 * two) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.12, grain: 0.02 };
  },
});
