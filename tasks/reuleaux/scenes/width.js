// @ts-check
/**
 * 02 · width —— 三段 60° 弧怎么拼出「宽度处处相同」。
 *
 * 段内时间线（lt，internal = 13s）：
 *   0.35  三个顶点落下（A / B / C）
 *   0.95→4.5  三段弧依次长出来，每段跟着一条「从圆心出发的半径」（长度恒等于边长 w）
 *   4.7   轮廓定稿，构造线退到 0.28
 *   5.2→6.4  上下卡尺合拢，贴住两条支撑线
 *   6.4→12.6  图形原地转 137°，卡尺跟着一起滑，间距读数不动
 *
 * 数学依据：`parallelSupports(π/2, rotation)` 的 separation 恒为 1（assets/README「构造和夹线」）。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat } from '../../../src/core/util.js';
import {
  G, TYPE, mkMap, outline, arcPts, stroke, drawPanel, panelText, dimV, dash, dot, subjectFill,
} from './_fig.js';

const CX = 620, CY = 600, S = 680;
const ROT_MAX = 2.4;      // ≈137°，足够看清卡尺滑了两个周期
const ROT0 = 6.4, ROT1 = 12.6;

export default makeShot('width', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const inK = prog(lt, 0.05, 0.7, 'outQuad');
    const rot = ROT_MAX * prog(lt, ROT0, ROT1, 'inOutQuad');
    const map = mkMap(CX, CY, S);
    const sup = G.parallelSupports(Math.PI / 2, rot);
    // 构造线与轮廓必须用同一个旋转角；否则图形转到后段，顶点会留在原地漂在轮廓外。
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const vertexAt = (v) => ({ x: v.x * cr - v.y * sr, y: v.x * sr + v.y * cr });
    const vertices = G.vertices.map(vertexAt);

    // 三段弧各自的生长进度
    const grow = (i) => prog(lt, 0.95 + i * 1.2, 2.05 + i * 1.2, 'outCubic');
    const grown = grow(0) >= 1 && grow(1) >= 1 && grow(2) >= 1;
    const constructA = grown ? 0.5 : 1;      // 构造线定稿后退出焦点
    const caliperA = prog(lt, 0.9, 2.2, 'outQuad');     // 出场：先在，开着
    const caliperK = prog(lt, 5.2, 6.4, 'outCubic');    // 合拢

    lines.begin();
    drawPanel(lines, ctx, inK);

    // —— 构造：三个顶点 + 顶点间的直边（虚线，作底）
    if (inK > 0.05) {
      const tri = [vertices[0], vertices[1], vertices[2], vertices[0]];
      dash(lines, map, tri, 1.8, withAlpha(P.bone, 0.42 * constructA * inK), 9, 7);
      for (let i = 0; i < 3; i++) {
        const p = map(vertices[i]);
        dot(lines, p, 6.5, withAlpha(P.bone, 0.8 * constructA * inK));
        lines.circle(p[0], p[1], 12, 1.4, withAlpha(P.bone, 0.35 * constructA * inK));
      }
    }

    // —— 三段弧
    if (grown) {
      lines.fillPoly(outline(rot, { x: 0, y: 0 }, 24).map(map), subjectFill(P));
    } else if (inK > 0.02) {
      // 底稿：整条轮廓先淡淡地在那儿，三段弧再一笔一笔描实。
      // （不这么做，段首两秒只有一条半弧和一堆纸 —— 实测 16×9 空格 65%，
      //   观众看到的是「一张空纸在慢慢长东西」，而不是「这里有个图形正在被画出来」）
      const ghost = outline(rot, { x: 0, y: 0 }, 26);
      lines.fillPoly(ghost.map(map), subjectFill(P, 0.9 * inK));
      stroke(lines, map, ghost, 2.2, withAlpha(P.bone, 0.3 * inK), true);
    }
    const solid = grown || rot > 0 ? 1 : 0;
    for (let i = 0; i < 3; i++) {
      const g = solid ? 1 : grow(i);
      if (g <= 0) continue;
      const pts = arcPts(i, 0, g, rot, { x: 0, y: 0 }, 26);
      const w = solid ? 3.6 : 3.4;
      stroke(lines, map, pts, w, withAlpha(P.bone, 0.95));
      // 只给「当前正在长」的那一段画圆心与半径，已完成的段退回墨线。
      if (!solid && g > 0.01 && g < 0.995) {
        stroke(lines, map, pts, w * 1.9, withAlpha(P.signal, 0.22));
        const center = map(vertices[i]);
        const tip = map(pts[pts.length - 1]);
        const start = map(arcPts(i, 0, 0, rot, { x: 0, y: 0 }, 2)[1]);
        lines.seg(center[0], center[1], tip[0], tip[1], 1.6, withAlpha(P.signal, 0.7));
        lines.seg(center[0], center[1], start[0], start[1], 1.2, withAlpha(P.signal, 0.38));
        lines.fillCircle(center[0], center[1], 4, withAlpha(P.signal, 0.85));
        lines.fillCircle(tip[0], tip[1], 5, withAlpha(P.signal, 0.9));
      }
    }

    // —— 卡尺：上下两条支撑线（间距恒为 1）+ 端头夹口
    if (caliperA > 0.01) {
      const span = 1 - caliperK;
      // 开的时候**上下对称**退让：原来两条一起往上抬，下面的线就切进图形里了
      const yMax = sup.max + span * 0.05;
      const yMin = sup.min - span * 0.05;    // 合拢时正好间距 1.000
      const x0 = 252, x1 = 998;
      for (const [y, dir] of [[yMax, -1], [yMin, 1]]) {
        const a = map({ x: 0, y }), b = map({ x: 0, y });
        const yS = a[1];
        lines.seg(x0, yS, x1, yS, 3.2, withAlpha(P.signal, 0.92 * caliperA));
        // 夹口：两端折一小段，读起来像卡尺而不是一条横线
        lines.seg(x0, yS, x0, yS + dir * 10, 3.2, withAlpha(P.signal, 0.92 * caliperA));
        lines.seg(x1, yS, x1, yS + dir * 10, 3.2, withAlpha(P.signal, 0.92 * caliperA));
        lines.seg(x0, yS, x0, yS - dir * 10, 1.2, withAlpha(P.bone, 0.3 * caliperA));
        lines.seg(x1, yS, x1, yS - dir * 10, 1.2, withAlpha(P.bone, 0.3 * caliperA));
      }
      // 尺寸线（竖直双箭头）—— 它的长度从头到尾不变
      const dm = dimV(lines, map, yMin, yMax, 0.62, withAlpha(P.bone, 0.5 * caliperA));
      lines.seg(map({ x: 0.56, y: yMax })[0], map({ x: 0.56, y: yMax })[1],
        map({ x: 0.68, y: yMax })[0], map({ x: 0.68, y: yMax })[1], 1, withAlpha(P.bone, 0.28 * caliperA));
      lines.seg(map({ x: 0.56, y: yMin })[0], map({ x: 0.56, y: yMin })[1],
        map({ x: 0.68, y: yMin })[0], map({ x: 0.68, y: yMin })[1], 1, withAlpha(P.bone, 0.28 * caliperA));
      this._dm = dm;
    }

    // 旋转时把上下两个切点也画出来：间距之所以不变，是「一个顶点 + 对边一段弧」
    // 在两条支撑线之间轮换，而不是形状整体缩放。
    if (caliperK > 0.72) {
      const a = map(sup.positive);
      const b = map(sup.negative);
      dot(lines, a, 5.5, withAlpha(P.signal, 0.9));
      dot(lines, b, 5.5, withAlpha(P.signal, 0.9));
      lines.seg(a[0], a[1], b[0], b[1], 1, withAlpha(P.bone, 0.22));
    }
    lines.flush(ctx.out);

    // —— 文字
    text.clear();
    panelText(type, ctx, {
      kicker: caliperK > 0.72 ? '两平行线间距' : '构造半径',
      hero: caliperK > 0.72 ? '1.000' : 'R = w',
      body: '旋转全过程不变',
      foot: '任意方向 · 三段 60° 弧',
      alpha: inK,
    });
    if (inK > 0.5) {
      if (caliperK > 0.4 && this._dm) {
        type.writeLine('1.000', this._dm.x + 18, this._dm.y + 8, {
          size: TYPE.label, family: 'mono', color: css(P.bone, 0.85 * sat((caliperK - 0.4) * 3)),
        });
      }
      if (!grown && lt > 1.2) {
        type.writeLine('R = w', 700, 250, {
          size: TYPE.micro, family: 'mono', color: css(P.signal, 0.9 * (1 - sat((lt - 4.4) / 0.6))),
        });
      }
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.06, grain: 0.03 };
  },
});
