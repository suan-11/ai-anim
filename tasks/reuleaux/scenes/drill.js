// @ts-check
/**
 * 05 · drill —— 方孔钻头：钻头只转，轴心必须绕圈。
 *
 * 段内时间线（lt，internal = 11s）：
 *   0.30  钻头（同一个形状）落进方孔，开始自转
 *   1.20→3.40  轴心轨迹（四段椭圆弧闭线）画出来，带方向箭头
 *   3.40→8.60  钻头沿轨迹走整整一圈
 *   8.60  摆幅尺寸线：中心 → 轨迹边界，0.0774 w
 *
 * 数据：`squarePose` 的轮心范围 ±(1/√3 − 1/2)w = ±0.0774w；方孔钻头 US4074778A。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat } from '../../../src/core/util.js';
import { G, TYPE, mkMap, outline, stroke, fill, drawPanel, panelText, dash, stockFill } from './_fig.js';

const CX = 620, CY = 600, S = 680;
const ROT_MAX = (2 * Math.PI) / 3;
const AMP = 1 / Math.sqrt(3) - 1 / 2;      // 0.07735 w
/** 右侧放大插图：真实尺度下环路直径只有 0.1548·560 ≈ 87 px，不放大看不见「轴在绕」。 */
const BOX = { x: 1216, y: 650, w: 340, h: 372 };
const ZK = 3;

export default makeShot('drill', {
  setup() {
    this.path = [];
    for (let k = 0; k <= 160; k++) {
      this.path.push(G.squarePose((ROT_MAX * k) / 160).center);
    }
  },

  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const inK = prog(lt, 0.1, 0.8, 'outQuad');
    const bitIn = prog(lt, 0.3, 1.1, 'outCubic');
    const pathK = prog(lt, 1.2, 3.4, 'inOutQuad');
    const travel = prog(lt, 3.4, 8.6, 'inOutQuad');
    const dimK = prog(lt, 8.6, 9.6, 'outQuad');

    const rot = ROT_MAX * travel;
    const pose = G.squarePose(rot);
    const map = mkMap(CX, CY, S);

    lines.begin();
    drawPanel(lines, ctx, inK, { divider: false });

    // —— 方孔（边长 1）：内部留料，四角是没被切到的角料
    const half = 0.5;
    const sq = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([x, y]) => map({ x, y }));
    lines.fillPoly(sq, stockFill(P, inK));
    lines.polyline(sq, 3.6, withAlpha(P.bone, 0.9 * inK), true);

    // —— 钻头：与方孔同宽的勒洛三角形，轴心跟着轨迹走
    if (bitIn > 0.01) {
      const shape = outline(pose.rotation, pose.center, 22);
      fill(lines, map, shape, withAlpha(P.ink, 0.92));
      stroke(lines, map, shape, 3.6, withAlpha(P.bone, 0.95), true);
      // 四个切点
      const cs = pose.contacts;
      for (const key of ['right', 'top', 'left', 'bottom']) {
        const p = map(cs[key]);
        lines.fillRect(p[0] - 5, p[1] - 5, 10, 10, withAlpha(P.signal, 0.95));
      }
      // 轴：中心小圈 + 三根辐条
      const c = map(pose.center);
      lines.circle(c[0], c[1], 22, 1.8, withAlpha(P.bone, 0.5));
      for (let i = 0; i < 3; i++) {
        const p = map(pose.vertices[i]);
        lines.seg(c[0], c[1], p[0], p[1], 1.3, withAlpha(P.bone, 0.35));
      }
      lines.fillCircle(c[0], c[1], 5.5, withAlpha(P.signal, 1));
    }

    // —— 轴心轨迹的底稿：整条闭环先淡淡地在，再一笔描实（同 width 段的做法）
    if (bitIn > 0.05 && pathK < 0.995) {
      lines.polyline(this.path.map(map), 1.6, withAlpha(P.signal, 0.20 * bitIn), true);
    }

    // —— 轴心轨迹（闭线，压在钻头之上）
    if (pathK > 0.02) {
      const n = Math.max(3, Math.round(160 * pathK));
      lines.polyline(this.path.slice(0, n).map(map), 3.0, withAlpha(P.signal, 0.95 * pathK));
      for (const u of [0.25, 0.5, 0.75]) {
        if (pathK < u + 0.03) continue;
        const i = Math.floor(160 * u);
        const a = map(this.path[i]);
        const b = map(this.path[Math.min(160, i + 5)]);
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        for (const sgn of [1, -1]) {
          lines.seg(b[0], b[1], b[0] - Math.cos(ang - sgn * 0.55) * 16, b[1] - Math.sin(ang - sgn * 0.55) * 16, 2.2, withAlpha(P.signal, 0.9 * pathK));
        }
      }
    }

    // —— 右侧放大插图：同一环路按 3× 重画，轴心的小点在上面走（这才是这一段的主角）
    if (pathK > 0.12) {
      const zmap = mkMap(BOX.x + BOX.w / 2, BOX.y + 176, S * ZK);
      const k2 = sat(pathK * 2);
      lines.fillRect(BOX.x, BOX.y, BOX.w, BOX.h, withAlpha(P.ink, 0.92 * k2));
      lines.rect(BOX.x, BOX.y, BOX.w, BOX.h, 1.4, withAlpha(P.bone, 0.34 * k2));
      // 四角界标：一眼看出这是「插图」而不是又一块板
      for (const [cx2, cy2] of [[BOX.x, BOX.y], [BOX.x + BOX.w, BOX.y], [BOX.x, BOX.y + BOX.h], [BOX.x + BOX.w, BOX.y + BOX.h]]) {
        const sx = cx2 === BOX.x ? 1 : -1;
        const sy = cy2 === BOX.y ? 1 : -1;
        lines.seg(cx2, cy2, cx2 + 18 * sx, cy2, 1.6, withAlpha(P.bone, 0.55 * k2));
        lines.seg(cx2, cy2, cx2, cy2 + 18 * sy, 1.6, withAlpha(P.bone, 0.55 * k2));
      }
      lines.polyline(this.path.map(zmap), 1.6, withAlpha(P.signal, 0.16 * k2), true);
      const n = Math.max(3, Math.round(160 * pathK));
      lines.polyline(this.path.slice(0, n).map(zmap), 3.4, withAlpha(P.signal, 0.95 * k2), pathK > 0.995);
      // 中心十字 + 沿环路走的轴心点（与主图钻头同一个 travel）
      const zc = zmap({ x: 0, y: 0 });
      lines.seg(zc[0] - 30, zc[1], zc[0] + 30, zc[1], 1, withAlpha(P.bone, 0.28 * k2));
      lines.seg(zc[0], zc[1] - 30, zc[0], zc[1] + 30, 1, withAlpha(P.bone, 0.28 * k2));
      // 与主图共用同一帧的 pose.center，而不是用 travel 另采一个离散点。
      const zp = zmap(pose.center);
      lines.fillCircle(zp[0], zp[1], 6, withAlpha(P.signal, k2));
      // 单轴偏移上限：这里量的是 x/y 各自 ±0.0774w，不是「半径」。
      if (dimK > 0.02) {
        const z0 = zmap({ x: 0, y: 0 });
        const zx = zmap({ x: AMP, y: 0 });
        lines.seg(z0[0], z0[1], zx[0], zx[1], 1.6, withAlpha(P.signal, 0.78 * dimK));
        lines.seg(zx[0], zx[1] - 6, zx[0], zx[1] + 6, 1.6, withAlpha(P.signal, 0.78 * dimK));
      }
      // 主图上的取景圈：告诉眼睛「这一段小环路，去右上那张图里看」
      const ringPts = [];
      for (let k = 0; k <= 64; k++) {
        const a = (k / 64) * Math.PI * 2;
        ringPts.push({ x: Math.cos(a) * 0.122, y: Math.sin(a) * 0.122 });
      }
      dash(lines, map, ringPts, 1.2, withAlpha(P.signal, 0.55 * k2), 7, 6);
    }

    // —— 摆幅尺寸线
    if (dimK > 0.02) {
      const a = map({ x: 0, y: AMP });
      const b = map({ x: 0, y: 0 });
      lines.seg(b[0], b[1], a[0], a[1], 1.8, withAlpha(P.signal, 0.75 * dimK));
      lines.seg(a[0] - 8, a[1], a[0] + 8, a[1], 1.8, withAlpha(P.signal, 0.75 * dimK));
      lines.seg(b[0] - 18, b[1], b[0] + 18, b[1], 1.2, withAlpha(P.bone, 0.45 * dimK));
    }

    lines.flush(ctx.out);

    // —— 文字
    text.clear();
    // 两行：板上只留「摆幅 + 一句话」，专利号挪到方孔的标注行（同 roll，三行会被守门读成三个入口）
    panelText(type, ctx, {
      kicker: '单轴偏移上限 · x / y 各 0.0774',
      hero: '0.0774',
      alpha: inK,
    });
    if (inK > 0.5) {
      if (pathK > 0.12) {
        const k2 = sat(pathK * 2);
        type.writeLine('轴心轨迹', BOX.x + 18, BOX.y + BOX.h - 16, {
          size: TYPE.micro, tracking: 3, color: css(P.bone, 0.7 * k2),
        });
        type.writeLine('放大 3×', BOX.x + BOX.w - 18, BOX.y + BOX.h - 16, {
          size: TYPE.micro, family: 'mono', anchor: 'right', color: css(P.signal, 0.85 * k2),
        });
      }
      type.writeLine('近方孔 · 边长 1.000 · US4074778A', 244, 988, {
        size: TYPE.micro, family: 'mono', color: css(P.bone, 0.6 * inK),
      });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.06, grain: 0.03 };
  },
});
