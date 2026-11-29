// @ts-check
/**
 * 03 · roll —— 滚一整圈前进 πw，轮心却在起伏。
 *
 * 相机跟着轮子走：轮子固定在画面 x = 560，地面刻度与平板一起向左滑 ——
 * 这样「走了多远」由尺子读出来，而不是靠轮子跑出画面。
 *
 * 段内时间线（lt，internal = 12s）：
 *   0.15  地面 / 平板落位
 *   0.30→7.8  顺时针滚满一整圈（θ：0 → 2π），地面刻度与平板同步左移
 *   0.30→7.8  下方高度曲线跟着长满三个波峰
 *   7.9   最高 0.5774 / 最低 0.4226 两条基准线亮起
 *
 * 数据：整转一圈轮心前进 πw = 3.1416w；轮心高度 ∈ [(1−1/√3)w, w/√3]（assets/data/rolling.json 同口径）。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat, TAU } from '../../../src/core/util.js';
import { G, TYPE, mkMap, outline, stroke, drawPanel, panelText, subjectFill } from './_fig.js';

const GROUND = 764;
const S = 560;
const WHEEL_X = 560;
const H_LO = 0.40, H_HI = 0.60;      // 曲线的纵轴范围（比实际区间留了余量）
const GX0 = 150, GX1 = 1140, GY0 = 812, GY1 = 992;
const ROLL0 = 0.3, ROLL1 = 7.8;

export default makeShot('roll', {
  setup() {
    this.rows = [];
    for (let i = 0; i <= 240; i++) {
      const th = (i / 240) * TAU;
      const p = G.rollPose(th);
      this.rows.push({ th, x: p.center.x, y: p.center.y });
    }
  },

  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const inK = prog(lt, 0.05, 0.75, 'outQuad');
    const theta = TAU * prog(lt, ROLL0, ROLL1, 'linear');
    const pose = G.rollPose(theta);
    // 相机锁定轮心：地面/平板都按同一个 cameraX 平移。以前地面用 groundContact、
    // 轮子用 center，两套坐标互相打架，板上的刻线甚至被完全抵消成静止。
    const cameraX = pose.center.x;
    const sc = (mx) => WHEEL_X + (mx - cameraX) * S;
    const map = mkMap(WHEEL_X - cameraX * S, GROUND, S);

    // —— 地面 + 刻度尺（0.1w 细、0.5w 粗）
    const k0 = Math.floor((cameraX - 1.6) / 0.1) - 1;
    const k1 = Math.ceil((cameraX + 1.3) / 0.1) + 1;
    lines.begin();
    drawPanel(lines, ctx, inK, { divider: false });
    lines.seg(96, GROUND, 1200, GROUND, 2.4, withAlpha(P.bone, 0.55 * inK));
    for (let k = k0; k <= k1; k++) {
      const x = sc(k * 0.1);
      if (x < 92 || x > 1204) continue;
      const big = k % 5 === 0;
      lines.seg(x, GROUND, x, GROUND + (big ? 18 : 9), big ? 2 : 1.4, withAlpha(P.bone, (big ? 0.5 : 0.22) * inK));
      if (k % 10 === 0 && big) {
        lines.seg(x, GROUND + 18, x, GROUND + 34, 1, withAlpha(P.bone, 0.2 * inK));
      }
    }

    // —— 平板：底板恒在 y = w，随滚一起滑
    const bx0 = sc(cameraX - 2.2), bx1 = sc(cameraX + 2.2);
    const boardY = GROUND - S;
    lines.fillRect(Math.max(bx0, 100), boardY - 28, Math.min(bx1, 1196) - Math.max(bx0, 100), 28, withAlpha(P.bone, 0.13 * inK));
    lines.seg(Math.max(bx0, 96), boardY, Math.min(bx1, 1200), boardY, 4.4, withAlpha(P.bone, 0.92 * inK));
    lines.seg(Math.max(bx0, 96), boardY - 28, Math.min(bx1, 1200), boardY - 28, 1.8, withAlpha(P.bone, 0.45 * inK));
    // 板上的刻线按板自身的材料坐标走（板 travel = 2πw），相机跟轮心只取 modulo，
    // 这样它真的在画面里滑动，而不是被两个同向坐标抵消成静止。
    for (let k = -3; k <= 3; k++) {
      const x = WHEEL_X + (((pose.boardTravel - cameraX) % 0.5) + k * 0.5) * S;
      if (x > 110 && x < 1196) lines.seg(x, boardY - 28, x, boardY, 2, withAlpha(P.bone, 0.32 * inK));
    }

    // —— 轮子
    const shape = outline(pose.rotation, pose.center, 22);
    lines.fillPoly(shape.map(map), subjectFill(P, inK));
    stroke(lines, map, shape, 3.6, withAlpha(P.bone, 0.95 * inK), true);
    const c = map(pose.center);
    lines.fillCircle(c[0], c[1], 6, withAlpha(P.signal, 0.95));
    // 板底恒高：一条贴住板底的朱红细线 + 左侧短界标
    lines.seg(100, boardY, 1200, boardY, 1.2, withAlpha(P.signal, 0.35 * inK));

    // —— 高度曲线
    const cx = (th) => GX0 + (th / TAU) * (GX1 - GX0);
    const cy = (h) => GY1 - ((h - H_LO) / (H_HI - H_LO)) * (GY1 - GY0);
    lines.seg(GX0, GY1, GX1, GY1, 1.6, withAlpha(P.bone, 0.4 * inK));
    lines.seg(GX0, GY0, GX0, GY1, 1.6, withAlpha(P.bone, 0.4 * inK));
    const hMin = 1 - 1 / Math.sqrt(3), hMax = 1 / Math.sqrt(3);
    const base = prog(lt, 7.9, 8.8, 'outQuad');
    for (const [h, label] of [[hMax, '0.5774'], [hMin, '0.4226']]) {
      if (base <= 0.01) continue;
      const y = cy(h);
      const pts = [];
      for (let x = GX0; x <= GX1; x += 24) pts.push([x, y]);
      lines.polyline(pts, 1, withAlpha(P.signal, 0.32 * base));
      void label;
    }
    // 已滚过的段（实线）+ 未滚过的段（浅虚线，让「还有多长」看得见）
    const n = Math.max(2, Math.round(240 * sat(theta / TAU)));
    if (n > 1) {
      const pts = this.rows.slice(0, n).map((r) => [cx(r.th), cy(r.y)]);
      lines.polyline(pts, 2.8, withAlpha(P.signal, 0.95));
      const head = pts[pts.length - 1];
      lines.fillCircle(head[0], head[1], 6, withAlpha(P.signal, 1));
    }
    // 三个波峰的小刻度：顶点朝上时最高，峰位是 60° / 180° / 300°（不是 0/120/240° 的谷位）
    for (let i = 0; i < 3; i++) {
      const th = Math.PI / 3 + i * (TAU / 3);
      if (theta > th) {
        lines.seg(cx(th), cy(hMax) - 10, cx(th), cy(hMax) + 6, 1.4, withAlpha(P.bone, 0.35));
      }
    }

    lines.flush(ctx.out);

    // —— 文字
    text.clear();
    // 读数按 4 Hz 台阶跳（连续滑动会在 24 子帧的运动模糊里印成两个数字 —— 实测 2.6388 重影）。
    // 轮子本身不量化；板上显示的是同一姿态下真实的轮心水平位移，不是 π×进度。
    const shownTheta = TAU * prog(Math.floor(lt * 4) / 4, ROLL0, ROLL1, 'linear');
    const shown = G.rollPose(shownTheta).center.x;
    // 两行：信息行（三个事实合成一行）+ 大数。三行会被版面守门读成「三个入口」。
    panelText(type, ctx, {
      kicker: '轮心前进 · 板底恒 1.000',
      hero: shown.toFixed(4),
      alpha: inK,
    });
    if (inK > 0.5) {
      type.writeLine('轮心高度', GX0, GY0 - 16, {
        size: TYPE.micro, color: css(P.bone, 0.6 * inK),
      });
      if (base > 0.2) {
        type.writeLine('0.5774', GX1 - 4, cy(hMax) - 8, {
          size: TYPE.micro, family: 'mono', anchor: 'right', color: css(P.signal, 0.85 * base),
        });
        type.writeLine('0.4226', GX1 - 4, cy(hMin) + 20, {
          size: TYPE.micro, family: 'mono', anchor: 'right', color: css(P.signal, 0.85 * base),
        });
      }
      type.writeLine('θ 0 → 2π', GX1, GY1 + 26, {
        size: TYPE.micro, family: 'mono', anchor: 'right', color: css(P.bone, 0.5 * inK),
      });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.06, grain: 0.03 };
  },
});
