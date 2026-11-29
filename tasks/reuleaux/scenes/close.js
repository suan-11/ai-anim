// @ts-check
/**
 * 06 · close —— 辅助线退掉，只剩这个形状和一句「宽度处处相同」。
 *
 * 段内时间线（lt，internal = 8s）：
 *   0.00→1.60  读数板退场，图形从舞台中心移到画面正中并放大一点
 *   0.30→4.00  方孔缺口残影、切点、尺寸线依次淡出
 *   3.60  一行标注落下
 *   5.20  最后合上一对平行线，间距 1.000 —— 回扣整片
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat, lerp } from '../../../src/core/util.js';
import { G, TYPE, mkMap, outline, stroke, drawPanel, panelText, dash, dimV, subjectFill } from './_fig.js';

const CX0 = 600, CX1 = 628, CY = 606;
const S0 = 660, S1 = 740;

export default makeShot('close', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    // 板留到最后一帧：这一段的落点是「板上读数收成 πw」，不是一张空纸
    // （评审实测：板一退，close 的 σ 掉到 0.04，整段像被清空了）
    const panelK = 1;
    const moveK = prog(lt, 0.15, 2.0, 'inOutCubic');
    const cx = lerp(CX0, CX1, moveK);
    const s = lerp(S0, S1, moveK);
    const rot = 0.34 * lt + 0.12;
    const map = mkMap(cx, CY, s);

    const lineK = prog(lt, 3.6, 4.5, 'outCubic');
    const dimK = prog(lt, 2.6, 3.6, 'outCubic');
    const pairK = (i) => prog(lt, 1.4 + i * 0.45, 2.3 + i * 0.45, 'outCubic');
    const sup = G.parallelSupports(Math.PI / 2, rot);

    lines.begin();
    if (panelK > 0.01) drawPanel(lines, ctx, panelK);

    const shape = outline(rot, { x: 0, y: 0 }, 26);
    lines.fillPoly(shape.map(map), subjectFill(P));
    stroke(lines, map, shape, 4.2, withAlpha(P.bone, 0.95), true);

    // 收尾：三对平行线，相隔 60°，每一对的间距都是 1.000 —— 「宽度处处相同」的字面解释
    if (pairK(1) > 0.01) {
      const dirs = [Math.PI / 2 + Math.PI / 3, Math.PI / 2, Math.PI / 2 - Math.PI / 3];
      dirs.forEach((na, i) => {
        const sp = G.parallelSupports(na, rot);
        const nx = Math.cos(na), ny = Math.sin(na);
        const tx = -ny, ty = nx;
        const isMain = i === 1;
        const pk = isMain ? pairK(2) : pairK(i === 0 ? 0 : 1);
        if (pk <= 0.01) return;
        const grow = (1 - pk) * 0.18;
        const col = isMain ? withAlpha(P.signal, 0.55 * pk) : withAlpha(P.bone, 0.26 * pk);
        for (const d of [sp.max + grow, sp.min - grow]) {
          const u = 0.40;          // 只贴住图形：0.66 在 740 的尺度上会拉出一整页的星形构造线
          const a = map({ x: nx * d + tx * u, y: ny * d + ty * u });
          const b = map({ x: nx * d - tx * u, y: ny * d - ty * u });
          lines.seg(a[0], a[1], b[0], b[1], isMain ? 2.4 : 1.6, col);
        }
        if (isMain && dimK > 0.02) {
          const dm = dimV(lines, map, sp.min, sp.max, 0.62, withAlpha(P.bone, 0.45 * dimK));
          this._dm = dm;
        }
      });
    }
    lines.flush(ctx.out);

    text.clear();
    if (panelK > 0.02) {
      panelText(type, ctx, {
        kicker: '周长',
        hero: 'πw',
        body: '与同宽的圆相同',
        foot: '板等高 ≠ 轮心等高',
        alpha: panelK,
      });
    }
    if (lineK > 0.01) {
      type.writeLine('宽度处处相同', 132, 190, {
        size: TYPE.label, tracking: 6, color: css(P.bone, 0.55 * lineK),
      });
      if (this._dm) {
        type.writeLine('1.000', this._dm.x + 16, this._dm.y + 8, {
          size: TYPE.micro, family: 'mono', color: css(P.bone, 0.7 * dimK),
        });
      }
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.06, grain: 0.03 };
  },
});
