// @ts-check
/**
 * 01 · hook —— 三角形滚过去，平板和水杯一动不动。
 *
 * 段内时间线（lt，internal = 8s）：
 *   0.15  地面与平板落下
 *   0.25→6.6  三角形滚过 1.2 个宽（从舞台左侧滚到右侧）
 *   2.35  轮心轨迹（朱红）开始长出来 —— 它自己在颠
 *   3.05  水杯落在板上，水面线画出来；水杯与水线全程不动
 *   4.9   板上读数锁在 0.000
 *
 * 关键对照：轮心在起伏（朱红曲线），板底与水杯水面是两条绝对平行的直线。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat } from '../../../src/core/util.js';
import { G, TYPE, mkMap, outline, stroke, drawPanel, panelText, dimH, num, subjectFill } from './_fig.js';

const GROUND = 886;          // 地面 y（屏幕）
const S = 560;               // 1 个宽 = 560px
const X0 = 380;              // θ=0 时数学原点的屏幕 x
const THETA_MAX = 1.05;      // 滚过 1.05 个宽 → 轮心向右 588px
const ROLL0 = 0.25;
const ROLL1 = 6.6;

export default makeShot('hook', {
  setup() {
    // 轮心高度曲线（数学坐标）：θ ∈ [0, 2.4]，用来画「它在颠」的轨迹
    this.centers = [];
    for (let i = 0; i <= 240; i++) {
      const th = (i / 240) * 2.4;
      const p = G.rollPose(th);
      this.centers.push({ th, x: p.center.x, y: p.center.y });
    }
  },

  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const inK = prog(lt, 0.05, 0.75, 'outQuad');
    const theta = THETA_MAX * prog(lt, ROLL0, ROLL1, 'inOutQuad');
    const pose = G.rollPose(theta);
    const map = mkMap(X0, GROUND, S);

    const boardY = GROUND - S;          // 板底（数学 y = w = 1）
    const cupK = prog(lt, 3.05, 3.75, 'outCubic');
    const drinkK = prog(lt, 3.55, 4.35, 'outQuad');
    const traceK = prog(lt, 2.35, 4.3, 'linear');

    lines.begin();
    drawPanel(lines, ctx, inK);

    // —— 地面 + 刻度尺（每 0.1w 一道，每 0.5w 加长）
    lines.seg(96, GROUND, 1200, GROUND, 2.4, withAlpha(P.bone, 0.55 * inK));
    for (let i = 0; i <= 19; i++) {
      const x = 96 + i * (S / 10);
      const big = i % 5 === 0;
      lines.seg(x, GROUND, x, GROUND + (big ? 18 : 9), big ? 2 : 1.4, withAlpha(P.bone, (big ? 0.62 : 0.32) * inK));
    }

    // —— 平板（板底恒在 y = w）
    const bx0 = 96, bx1 = 1196;
    lines.fillRect(bx0, boardY - 30, bx1 - bx0, 30, withAlpha(P.bone, 0.13 * inK));
    lines.seg(bx0, boardY - 30, bx1, boardY - 30, 2, withAlpha(P.bone, 0.5 * inK));
    lines.seg(bx0, boardY, bx1, boardY, 4.4, withAlpha(P.bone, 0.92 * inK));
    for (const x of [bx0, bx1]) lines.seg(x, boardY - 34, x, boardY + 4, 3, withAlpha(P.bone, 0.82 * inK));

    // —— 勒洛三角形
    const shape = outline(pose.rotation, pose.center, 24);
    lines.fillPoly(shape.map(map), subjectFill(P, inK));
    stroke(lines, map, shape, 3.6, withAlpha(P.bone, 0.95 * inK), true);
    // 轮心十字
    const c = map(pose.center);
    lines.seg(c[0] - 8, c[1], c[0] + 8, c[1], 1.6, withAlpha(P.bone, 0.6));
    lines.seg(c[0], c[1] - 8, c[0], c[1] + 8, 1.6, withAlpha(P.bone, 0.6));

    // —— 轮心轨迹：它自己在颠（朱红）
    const n = Math.max(2, Math.round(240 * sat(theta / 2.4)));
    if (traceK > 0.01 && n > 1) {
      const pts = [];
      for (let i = 0; i < n; i++) pts.push(map({ x: this.centers[i].x, y: this.centers[i].y }));
      lines.polyline(pts, 2.8, withAlpha(P.signal, 0.9));
      const head = pts[pts.length - 1];
      lines.fillCircle(head[0], head[1], 6.5, withAlpha(P.signal, 0.95));
    }

    // —— 水杯（坐在板上，全程不动）
    const cw = 108, ch = 122;
    const cupX = 880 - cw / 2;
    const cupTop = boardY - 30 - ch;
    if (cupK > 0.01) {
      const k = cupK;
      const drop = (1 - k) * 26;
      lines.fillRect(cupX, cupTop + drop, cw, ch, withAlpha(P.ink, 1));
      lines.rect(cupX, cupTop + drop, cw, ch, 2.6, withAlpha(P.bone, 0.85 * k));
      const wy = cupTop + drop + ch * 0.42;
      const waterH = (cupTop + drop + ch - 3 - wy) * sat(drinkK);
      if (waterH > 0.5) lines.fillRect(cupX + 3, wy, cw - 6, waterH, withAlpha(P.signal, 0.15));
      if (drinkK > 0.05) lines.seg(cupX + 3, wy, cupX + cw - 3, wy, 2.6, withAlpha(P.signal, 0.9 * sat(drinkK)));
      // 杯底与板面的接触线
      lines.seg(cupX, cupTop + ch + drop, cupX + cw, cupTop + ch + drop, 3, withAlpha(P.bone, 0.7 * k));
    }
    // 水面基准线：横贯舞台，与板底严格平行
    if (drinkK > 0.05) {
      const wy = cupTop + ch * 0.42;
      lines.seg(140, wy, 1196, wy, 1.2, withAlpha(P.signal, 0.28 * sat(drinkK)));
    }

    // —— 底部横向尺寸：任意方向的投影都是 1.000（就是"等宽"本身）
    let xmin = 1e9, xmax = -1e9;
    for (const p of shape) { xmin = Math.min(xmin, p.x); xmax = Math.max(xmax, p.x); }
    const dm = dimH(lines, map, xmin, xmax, (GROUND - 980) / S, withAlpha(P.bone, 0.45 * inK));

    lines.flush(ctx.out);

    // —— 文字
    text.clear();
    panelText(type, ctx, {
      kicker: '板面起伏',
      hero: num(0.0, 3),
      body: '水杯水面保持水平',
      foot: `轮心 ${pose.center.y.toFixed(4)} · 板底 1.000`,
      alpha: inK,
    });
    type.writeLine('1.000', dm.x, dm.y - 12, {
      size: TYPE.micro, family: 'mono', anchor: 'center', color: css(P.bone, 0.7 * inK),
    });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.06, grain: 0.03 };
  },
});
