// @ts-check
/**
 * 07 · close —— 玩具的十六格，变成实际的两千多位。
 *
 * 内部时间线（internal = 6）：
 *   0.3  左边只剩一枚小钟面（17 个余数、试 16 次）
 *   1.2  右边长出一圈刻度，数量按指数增长
 *   3.4  刻度密到糊成一条实心环：试遍它不再是「十六次」这个量级
 *
 * 事实：玩具参数 p=17（余数 0..16，需试 16 次）；实际部署的有限域 DH 常用 2048 位模数。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat, lerp, TAU, hash1 } from '../../../src/core/util.js';
import { drawFace, drawFaceLabels } from './_clock.js';

export default makeShot('close', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const shunt = prog(lt, 0.2, 1.2, 'outQuad');
    const grow = prog(lt, 1.0, 3.6, 'inQuad');
    const solid = prog(lt, 3.4, 4.2, 'outQuad');

    // 左：玩具钟面缩到三分之一
    const LX = lerp(640, 430, shunt);
    const LY = 566;
    const LR = lerp(380, 150, shunt);

    // 右：刻度环，数量从 17 指数增长到 2048
    const RX = 1340;
    const RY = 470;
    const RR = 300;
    const n = Math.round(17 * Math.pow(2048 / 17, Math.pow(grow, 2.4)));

    lines.begin();
    drawFace(lines, ctx, { cx: LX, cy: LY, r: LR, appear: 1 });
    if (grow > 0) {
      const dense = n > 900;
      // 深钴蓝盘面：把右侧从「一圈发丝线」撑成一块有体量的主体，也给反白读数一个底。
      lines.fillCircle(RX, RY, RR - 6, withAlpha(P.bone, 0.93 * sat(grow * 2)));
      lines.circle(RX, RY, RR, 1, withAlpha(P.ink, 0.36));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU - Math.PI / 2;
        const len = dense ? 8 + 20 * hash1(i + 7) : 11;
        const x0 = RX + Math.cos(a) * (RR - len);
        const y0 = RY + Math.sin(a) * (RR - len);
        const x1 = RX + Math.cos(a) * (RR + len * 0.7);
        const y1 = RY + Math.sin(a) * (RR + len * 0.7);
        lines.seg(x0, y0, x1, y1, dense ? 1.3 : 1.6, withAlpha(dense ? P.ember : P.bone, dense ? 0.7 : 0.5));
      }
    }
    lines.flush(ctx.out);

    text.clear();
    drawFaceLabels(type, ctx, { cx: LX, cy: LY, r: LR, appear: 1, labelR: LR + 30, dim: 0.5 });

    type.writeLine('玩具', LX, LY + LR + 92, { anchor: 'center', size: 24, color: css(P.bone, 0.5) });
    type.writeLine('模 17', LX, LY + LR + 132, { anchor: 'center', size: 44, family: 'mono', weight: 700, color: css(P.bone, 0.85) });
    type.writeLine('至多枚举 16 个指数', LX, LY + LR + 176, { anchor: 'center', size: 23, family: 'mono', color: css(P.bone, 0.5) });

    lines.begin();
    lines.seg(220, 1002, 1700, 1002, 1.5, withAlpha(P.bone, 0.4));
    lines.flush(ctx.out);
    if (grow > 0) {
      type.writeLine('实际', RX, RY - RR - 46, { anchor: 'center', size: 26, color: css(P.bone, 0.5) });
      type.writeLine('2048 位模数', RX, RY + RR + 118, { anchor: 'center', size: 96, family: 'mono', weight: 700, color: css(P.bone, 0.85 * sat(grow * 2)) });
      type.writeLine('约 2²⁰⁴⁸ 量级 · 规模示意', RX, RY + RR + 166, { anchor: 'center', size: 22, family: 'mono', color: css(P.bone, 0.55 * sat(grow * 2)) });
      type.writeLine('共享值还需密钥派生与身份认证', RX, 1000, { anchor: 'center', size: 23, color: css(P.bone, 0.58 * sat(grow * 2)) });
    }

    if (solid > 0) {
      type.writeLine('试不完', RX, RY - 6, { anchor: 'center', size: 60, color: css(P.ink, 0.9 * solid) });
      type.writeLine('10⁶¹⁶ 量级', RX, RY + 56, { anchor: 'center', size: 42, family: 'mono', weight: 700, color: css(P.ember, solid) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.12, grain: 0.02 };
  },
});
