// @ts-check
/**
 * 04 · square —— 塞进方框里转 120°，四边同时贴着，扫过 98.77%。
 *
 * 段内时间线（lt，internal = 13s）：
 *   0.45  方框落下
 *   1.20→8.20  图形逆时针转 120°（一个完整的姿态周期）
 *   1.20→8.20  扫掠区跟着长：四段角部曲线按顺序被走过，剩下四个角的缺口
 *   9.40  98.77% 定住，四个缺口描一遍虚线
 *
 * 数据：`squareSweepCorner(i,u)` 给出四段角部边界；覆盖率 `2√3 + π/6 − 3 ≈ 0.98772`。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat } from '../../../src/core/util.js';
import { G, TYPE, mkMap, outline, stroke, drawPanel, panelText, dash, stockFill, dimH } from './_fig.js';

const CX = 620, CY = 600, S = 760;
const ROT_MAX = (2 * Math.PI) / 3;   // 120°：姿态回到等价位置
const ROT0 = 1.2, ROT1 = 8.2;
const COVER = 2 * Math.sqrt(3) + Math.PI / 6 - 3;

export default makeShot('square', {
  setup() {
    // 角部边界（数学坐标）：每段 0..1 采样，和 README 的编号一致
    this.corners = [];
    for (let i = 0; i < 4; i++) {
      const pts = [];
      for (let k = 0; k <= 20; k++) pts.push(G.squareSweepCorner(i, k / 20));
      this.corners.push(pts);
    }
    // 轮心轨迹（四段椭圆弧组成的闭线），一个 120° 周期
    this.path = [];
    for (let k = 0; k <= 120; k++) this.path.push(G.squarePose((ROT_MAX * k) / 120).center);
    // 最终扫掠边界：四段角部曲线首尾相连。不是「转到哪就算到哪」的透视叠加，
    // 它只在收尾完整显影；中段另用当前姿态与切点解释运动。
    this.boundary = this.corners.flat();
  },

  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const frameK = prog(lt, 0.45, 1.15, 'outQuad');
    const q = prog(lt, ROT0, ROT1, 'inOutQuad');
    const rot = ROT_MAX * q;
    const pose = G.squarePose(rot);
    const map = mkMap(CX, CY, S);
    const endK = prog(lt, 8.9, 9.7, 'outQuad');

    lines.begin();
    drawPanel(lines, ctx, frameK);

    // —— 方框（边长 = 1）
    const half = 0.5;
    const sq = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([x, y]) => map({ x, y }));
    lines.fillPoly(sq, stockFill(P, frameK));
    lines.polyline(sq, 3.2, withAlpha(P.bone, 0.85 * frameK), true);

    // —— 最终扫掠包络：从段首淡淡铺底，收尾才完整描边。
    // 不再把四段角部曲线按转动进度硬拼成多边形：那不是历史姿态的并集，还会提前显示大面积红色。
    if (frameK > 0.2) {
      const env = 0.05 + 0.17 * endK;
      lines.fillPoly(this.boundary.map(map), withAlpha(P.signal, env));
      lines.polyline(this.boundary.map(map), 1.6 + 1.2 * endK, withAlpha(P.signal, 0.26 + 0.62 * endK), true);
    }

    // —— 图形本体
    const shape = outline(pose.rotation, pose.center, 22);
    lines.fillPoly(shape.map(map), withAlpha(P.ink, 0.92));
    stroke(lines, map, shape, 3.6, withAlpha(P.bone, 0.95), true);

    // —— 轮心轨迹：必须压在本体之后画，否则会被 0.92 纸色填充整段盖掉。
    if (q > 0.01) {
      const n = Math.max(2, Math.round(120 * q));
      const pts = this.path.slice(0, n).map(map);
      lines.polyline(pts, 2.2, withAlpha(P.signal, 0.72));
    }
    // 四个切点
    const cs = pose.contacts;
    for (const key of ['right', 'top', 'left', 'bottom']) {
      const p = map(cs[key]);
      lines.fillRect(p[0] - 6, p[1] - 6, 12, 12, withAlpha(P.signal, 0.95));
    }
    // 轮心
    const c = map(pose.center);
    lines.fillCircle(c[0], c[1], 5.5, withAlpha(P.signal, 1));

    // —— 方框的边长尺寸线（原来那行「边长 1.000」浮在半空，尺寸数没有尺寸线是不成立的）
    if (frameK > 0.5) {
      const dy = (CY - 1024) / S;      // 屏幕 y = 1024 → 数学坐标
      this._dim = dimH(lines, map, -half, half, dy, withAlpha(P.bone, 0.45 * frameK));
      for (const sx of [-half, half]) {
        const p = map({ x: sx, y: -half });
        lines.seg(p[0], p[1] + 8, p[0], 1024 - 6, 1, withAlpha(P.bone, 0.3 * frameK));
      }
    }

    // —— 收尾：四个缺口描一遍
    if (endK > 0.02) {
      for (let i = 0; i < 4; i++) {
        const sliver = this.corners[i];
        dash(lines, map, sliver, 1.4, withAlpha(P.signal, 0.9 * endK), 5, 5);
      }
    }

    lines.flush(ctx.out);

    // —— 文字
    text.clear();
    // 转动过程中只报真实转过的角度；包络完整揭示后才报 98.77% 覆盖面积。
    // 以前用一个独立的 outQuad 假计数，形状已快铺满却写 77.73%。
    const areaOn = endK > 0.55;
    panelText(type, ctx, {
      kicker: areaOn ? '扫过方框面积' : '已转角度',
      hero: areaOn ? `${(COVER * 100).toFixed(2)}%` : `${(rot * 180 / Math.PI).toFixed(0)}°`,
      body: areaOn ? '转 120° 的结果' : '四边始终同时相切',
      foot: areaOn ? '缺口 1.23%' : '一个姿态周期',
      alpha: frameK,
      unit: '',          // 读数是百分比/角度，不带「单位 w」
    });
    if (frameK > 0.5) {
      if (this._dim) {
        type.writeLine('边长 1.000', this._dim.x, this._dim.y - 12, {
          size: TYPE.micro, family: 'mono', anchor: 'center', color: css(P.bone, 0.62 * frameK),
        });
      }
      if (endK > 0.3) {
        const p = map({ x: 0.5, y: 0.5 });
        type.writeLine('缺口 1.23%', p[0] + 60, p[1] + 4, {
          size: TYPE.micro, family: 'mono', color: css(P.signal, 0.9 * endK),
        });
      }
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.06, grain: 0.03 };
  },
});
