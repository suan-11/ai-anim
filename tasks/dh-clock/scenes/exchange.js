// @ts-check
/**
 * 05 · exchange —— 各自换底数再走一遍，两条路都收在十六。
 *
 * 内部时间线（internal = 11）：
 *   0.3  两个公开值交换位置（13 去右边、15 去左边）
 *   3.2  Alice 以十五为底走四跳：1→15→4→9→16
 *   3.4  Bob 以十三为底走六跳：1→13→16→4→1→13→16
 *   7.6  两条轨迹在十六重叠，两列读数最后一行都写成 ≡ 16
 *
 * 事实：15⁴ mod 17 = 16、13⁶ mod 17 = 16（素材包 exchange.json 的 sharedValues）。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat, lerp } from '../../../src/core/util.js';
import { clockPoint, drawFace, drawFaceLabels, trail, drawTrail, drawPanel } from './_clock.js';

const CX = 548;
const CY = 566;
const R = 372;

export default makeShot('exchange', {
  setup() {
    this.a = trail(15, 4);
    this.b = trail(13, 6);
  },
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const swap = prog(lt, 0.3, 2.2, 'inOutQuad');
    const ta = 3.2;
    const tb = 3.45;
    const hopA = 1.25;
    const hopB = 0.8;
    // 旁白在约 40.98s 说「十六」；段内 stretch 1.2 ⇒ lt≈8.65，两条路径必须在这之前走完。
    const meet = prog(lt, 8.55, 9.4, 'outQuad');

    lines.begin();
    drawFace(lines, ctx, { cx: CX, cy: CY, r: R, appear: 1 });
    drawPanel(lines, ctx, { x: 1040, y: 250, w: 830, h: 740 });
    // 两条轨迹走同一个圆，只靠线型分人：A 实线 / B 虚线，终点才是同一个像素。
    const runA = drawTrail(lines, ctx, this.a, {
      cx: CX, cy: CY, r: R, t0: ta, t: lt, hop: hopA, gap: 0.06, width: 4, color: P.signal,
    });
    const runB = drawTrail(lines, ctx, this.b, {
      cx: CX, cy: CY, r: R, t0: tb, t: lt, hop: hopB, gap: 0.06, width: 3.2, color: P.bone, dash: true,
    });

    const p16 = clockPoint(16, CX, CY, R);
    if (meet > 0) {
      lines.fillCircle(p16[0], p16[1], 40 * meet, withAlpha(P.signal, 0.16 * meet));
      lines.circle(p16[0], p16[1], 24 + 16 * (1 - meet), 3, withAlpha(P.signal, meet));
    }
    lines.flush(ctx.out);

    text.clear();
    drawFaceLabels(type, ctx, { cx: CX, cy: CY, r: R, appear: 1, skip: [16] });

    // 交换：B=15 去 Alice 的接收位（左），A=13 去 Bob 的接收位（右）。
    // 两人走不同高度的弧线，不在中线叠成一张牌；落位后与下方两列运算一一对应。
    const slotL = 1218;
    const slotR = 1648;
    const arc = Math.sin(Math.PI * swap) * 34;
    const x15 = lerp(slotR, slotL, swap);
    const x13 = lerp(slotL, slotR, swap);
    const y15 = 316 - arc;
    const y13 = 316 + arc;
    lines.begin();
    lines.seg(slotL + 52, 250, slotR - 52, 250, 1.2, withAlpha(P.ink, 0.3 * swap));
    lines.polyline([
      [lerp(slotL + 80, slotR - 80, sat(swap)), 242],
      [lerp(slotL + 80, slotR - 80, sat(swap)) + 12, 250],
      [lerp(slotL + 80, slotR - 80, sat(swap)), 258],
    ], 1.8, withAlpha(P.signal, 0.7 * swap));
    lines.fillRect(x15 - 46, y15 - 30, 92, 60, withAlpha(P.ink, 0.96));
    lines.rect(x15 - 46, y15 - 30, 92, 60, 2, withAlpha(P.signal, 0.95));
    lines.fillRect(x13 - 46, y13 - 30, 92, 60, withAlpha(P.ink, 0.96));
    lines.rect(x13 - 46, y13 - 30, 92, 60, 2, withAlpha(P.bone, 0.7));
    lines.flush(ctx.out);
    type.writeLine('15', x15, y15 + 12, { anchor: 'center', size: 34, family: 'mono', weight: 700, color: css(P.signal) });
    type.writeLine('13', x13, y13 + 12, { anchor: 'center', size: 34, family: 'mono', weight: 700, color: css(P.bone, 0.9) });
    type.writeLine('公开信道', 1434, 228, { anchor: 'center', size: 22, family: 'mono', color: css(P.ink, 0.62 * swap) });
    if (swap > 0.92) {
      type.writeLine('Alice 收到 B', slotL, 362, { anchor: 'center', size: 22, color: css(P.ember, sat((swap - 0.92) / 0.08)) });
      type.writeLine('Bob 收到 A', slotR, 362, { anchor: 'center', size: 22, color: css(P.ink, 0.82 * sat((swap - 0.92) / 0.08)) });
    }

    // 两列读数：左列属于收到 B=15 的 Alice，右列属于收到 A=13 的 Bob
    const colA = 1072;
    const colB = 1488;
    type.writeLine('Alice · B = 15 · 4 次', colA, 424, { anchor: 'left', size: 24, family: 'mono', color: css(P.ink, 0.66) });
    type.writeLine('Bob · A = 13 · 6 次', colB, 424, { anchor: 'left', size: 24, family: 'mono', color: css(P.ink, 0.66) });
    const rowsOf = (rows, col, base, t0, hop) => {
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const k = sat((lt - (t0 + (i - 1) * (hop + 0.06))) / 0.3);
        if (k <= 0) continue;
        const last = i === rows.length - 1;
        type.writeLine(
          `${r.from} × ${base} = ${r.product} ≡ ${r.residue}`,
          col, 468 + (i - 1) * 42,
          { anchor: 'left', size: last ? 28 : 23, family: 'mono', weight: last ? 700 : 400, color: css(last ? P.ember : P.ink, (last ? 0.98 : 0.72) * k) },
        );
      }
    };
    rowsOf(this.a, colA, 15, ta, hopA);
    rowsOf(this.b, colB, 13, tb, hopB);

    if (meet > 0) {
      type.writeLine('16', CX + (p16[0] - CX) * 1.22, CY + (p16[1] - CY) * 1.22 + 14, { anchor: 'center', size: 56, family: 'mono', weight: 800, color: css(P.signal, meet) });
      type.writeLine('两条路，同一个余数', colA, 718, { anchor: 'left', size: 26, color: css(P.ink, 0.78 * meet) });
      type.writeLine('共享值 16', colA, 766, { anchor: 'left', size: 38, family: 'mono', weight: 700, color: css(P.ember, meet) });
      // 指数也走一个 16 步周期：乘积 4×6=24 折回 8，两条结果才会落在同一余数。
      type.writeLine('4 × 6 = 24 ≡ 8 (mod 16)  ·  3⁸ ≡ 16 (mod 17)', colA, 852, { anchor: 'left', size: 22, family: 'mono', color: css(P.ink, 0.7 * meet) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.14, grain: 0.02 };
  },
});
