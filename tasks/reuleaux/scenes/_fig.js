// @ts-check
/**
 * reuleaux 共用件：纸面工程图的线、尺寸标注、深墨读数板、勒洛几何。
 *
 * 坐标约定：
 *   · 几何一律在「数学单位」里算（w = 1，y 向上），由 `mkMap` 投到屏幕上；
 *   · 屏幕坐标 y 向下，所以 `mkMap` 的 y 是取负的。
 *
 * 版面（1920×1080）：
 *   · 左舞台 x ∈ [100, 1240]，中心 (640, 560)；
 *   · 右侧深墨读数板（`PANEL`）—— 浅底片子的 p95−p5 全靠它撑起来；
 *   · 顶部 y 40–104 是字幕保留带，任何主体 / 标注都不许进。
 */
import { reuleauxGeometry } from '../assets/reuleaux-triangle-assets/geometry.mjs';
import { css, lerp, sat, TAU } from '../../../src/core/util.js';
import { withAlpha, labelRow } from '../../../src/kit/index.js';

/** 单位宽（w = 1）的几何体。 */
export const G = reuleauxGeometry(1);

/** 三档字号 + 一档微字（评审：同屏最多三档，主:标 ≥ 2.5）。 */
export const TYPE = { hero: 120, h1: 88, body: 30, label: 24, micro: 21 };

/** 右侧读数板（2026-11-29：540×430 → 610×470 并整体左移下移，把右栏的空白收掉）。 */
export const PANEL = { x: 1210, y: 200, w: 610, h: 434 };

/** 左舞台（2026-11-29：560 → 680，主体原来只占画幅 34%，缩着看）。 */
export const STAGE = { cx: 620, cy: 600, w: 680 };

/**
 * 主体（这个形状本身）的底色。
 * 浅纸上的 0.05 洗色等于没有 —— 图形内部和纸面同亮度，观众读到的是「一圈线」而不是「一个东西」，
 * 机器读数（16×9 空格）也把内部算成空白。0.12 是「铅笔铺的一层淡红」，仍在纸的调子内。
 */
export function subjectFill(P, alpha = 1) {
  return withAlpha(P.signal, 0.11 * alpha);
}

/**
 * 料块（方框里的「有料区」）的底色：中性灰而不是朱红，
 * 这样「料」与「扫掠过的朱红」才不会混成一锅。
 */
export function stockFill(P, alpha = 1) {
  return withAlpha(P.graphite, 0.22 * alpha);
}

/** 数学坐标 → 屏幕坐标。 */
export function mkMap(cx, cy, s) {
  return (p) => [cx + p.x * s, cy - p.y * s];
}

/** 绕原点旋转（数学坐标，逆时针）。 */
export function rot(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

/**
 * 勒洛三角形轮廓（数学坐标，闭合）。
 * @param {number} rotation 逆时针转角
 * @param {{x:number,y:number}} center 平移
 * @param {number} n 每段弧的采样数
 */
export function outline(rotation, center = { x: 0, y: 0 }, n = 22) {
  const pts = [];
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < n; k++) {
      const p = G.arcPoint(i, k / n, 1);
      const r = rot(p, rotation);
      pts.push({ x: r.x + center.x, y: r.y + center.y });
    }
  }
  return pts;
}

/** 单段弧的点（u ∈ [0,1]）。 */
export function arcPts(i, u0, u1, rotation, center = { x: 0, y: 0 }, n = 16) {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const u = lerp(u0, u1, k / n);
    const r = rot(G.arcPoint(i, u, 1), rotation);
    out.push({ x: r.x + center.x, y: r.y + center.y });
  }
  return out;
}

/** 投影成屏幕点列。 */
export function screenPts(map, pts) {
  return pts.map(map);
}

/** 画一条折线（数学点列 → 屏幕）。 */
export function stroke(lines, map, pts, width, color, closed = false) {
  lines.polyline(screenPts(map, pts), width, color, closed);
}

/** 填充多边形（数学点列 → 屏幕）。 */
export function fill(lines, map, pts, color) {
  lines.fillPoly(screenPts(map, pts), color);
}

/**
 * 深墨读数板：板底是 P.bone（墨色）压 0.9 —— 浅底片子的明度差基本全靠这一块。
 * 板内文字一律翻成 P.ink（纸色），这是 `docs/workflow/CRAFT.md` 里的「板内反色」。
 */
export function drawPanel(lines, ctx, alpha = 1, o = {}) {
  const { P } = ctx;
  const { x, y, w, h } = PANEL;
  lines.fillRect(x, y, w, h, withAlpha(P.bone, 0.92 * alpha));
  lines.rect(x, y, w, h, 1.5, withAlpha(P.ink, 0.22 * alpha));
  // 上下两条信号色短线：这块板全片只有一条，它就是「这里是读数」的记号
  lines.seg(x, y, x + 104, y, 5, withAlpha(P.signal, 0.92 * alpha));
  lines.seg(x, y + h, x + 104, y + h, 5, withAlpha(P.signal, 0.5 * alpha));
  // 板内一条纸色细线，把「眉标 / 数 / 说明」分开（没有说明行时不画，否则线下面空一块）
  if (o.divider !== false) {
    lines.seg(x + 52, y + 302, x + w - 52, y + 302, 1, withAlpha(P.ink, 0.20 * alpha));
  }
}

/**
 * 板内文字。**三行**：眉标（带单位） / 主数字 / 说明（正文 + 脚注合成一行）。
 *
 * 2026-11-29：原来是四行五次绘制，`check` 的版面守门在 6/6 段都报「一屏文字块过多」——
 * 眉标与单位、正文与脚注本来都是**一行读得完**的标注（`docs/spec/LAYOUT.md` §1「标注可以合并成一行」），
 * 用 `labelRow` 各合成一次绘制，板的记账从 5 块降到 3 块。
 *
 * @param {any} type @param {any} ctx
 * @param {{kicker:string, hero:string, body:string, foot?:string, alpha?:number, heroSize?:number, unit?:string}} o
 */
export function panelText(type, ctx, o) {
  const { P } = ctx;
  const a = o.alpha ?? 1;
  const { x, w } = PANEL;
  const y = PANEL.y;
  const avail = w - 104;
  const base = o.heroSize ?? TYPE.hero;
  const est = [...o.hero].length * 0.62 * base;
  const heroSize = est > avail ? Math.floor((base * avail) / est) : base;

  /** 一行放得下吗？放不下就一档一档缩（合并成一行之后必须自己量，别指望它刚好塞满）。 */
  const fit = (segs, gap, size, weight = 600, floor = 22, tracking = 0) => {
    // tracking 也要进测量：type.measure 不认 tracking，28 个字就会宽出 100 多像素
    // （实测「单位 w」被切在板边）。按字素补偿：每个字多 tracking 像素。
    const m = (s, sz) => type.measure(s, { size: sz, weight }) + tracking * [...s].length;
    let sz = size;
    while (sz > floor) {
      const total = segs.reduce((acc, s) => acc + m(s, sz), 0) + m(gap, sz) * Math.max(0, segs.length - 1);
      if (total <= avail) break;
      sz -= 2;
    }
    return sz;
  };

  // 单位标签：默认「单位 w」；传 '' 表示这一屏的读数不带 w（例如百分比）
  const unit = o.unit === undefined ? '单位 w' : o.unit;
  const compact = !o.body && !o.foot;          // 只有眉标 + 大数：内容整体下移，别在板底留一大块空
  const kickSegs = unit ? [o.kicker, unit] : [o.kicker];
  const kickSize = fit(kickSegs, '　　', TYPE.label, 600, 20, 4);
  labelRow(type, unit
    ? [{ s: o.kicker }, { s: unit, c: css(P.ink, 0.46 * a) }]
    : [{ s: o.kicker }], x + 52, y + (compact ? 150 : 86), {
    size: kickSize, weight: 600, tracking: 4, gap: '　　',
    color: css(P.ink, 0.78 * a),
  });
  type.writeLine(o.hero, x + 48, y + (compact ? 342 : 262), {
    size: heroSize, weight: 700, family: 'mono', color: css(P.ink, a),
  });
  if (!o.body && !o.foot) return;      // 只有眉标行 + 大数：没有说明行就整行不画
  const noteSegs = o.foot ? [o.body, o.foot] : [o.body];
  const noteSize = fit(noteSegs, '　·　', TYPE.body, 600, 18);
  labelRow(type, o.foot
    ? [{ s: o.body, c: css(P.ink, 0.94 * a) }, { s: o.foot, c: css(P.ink, 0.62 * a) }]
    : [{ s: o.body, c: css(P.ink, 0.94 * a) }], x + 52, y + 372, {
    size: noteSize, weight: 600, gap: '　·　', color: css(P.ink, 0.94 * a),
  });
}

/** 水平尺寸线（带两端箭头与界标），标签居中放在线上方。 */
export function dimH(lines, map, x0, x1, y, color, label) {
  const a = map({ x: x0, y });
  const b = map({ x: x1, y });
  lines.seg(a[0], a[1], b[0], b[1], 1.6, color);
  // 两端界标（45° 斜线，制图习惯）
  for (const p of [a, b]) {
    lines.seg(p[0] - 9, p[1] + 9, p[0] + 9, p[1] - 9, 2, color);
  }
  return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
}

/** 竖直尺寸线：两端箭头，标签横排在右侧。 */
export function dimV(lines, map, y0, y1, x, color) {
  const a = map({ x, y: y0 });
  const b = map({ x, y: y1 });
  lines.seg(a[0], a[1], b[0], b[1], 1.6, color);
  const dir = a[1] < b[1] ? 1 : -1;
  for (const p of [a, b]) {
    lines.seg(p[0], p[1], p[0] - 7, p[1] + 11 * dir, 1.8, color);
    lines.seg(p[0], p[1], p[0] + 7, p[1] + 11 * dir, 1.8, color);
  }
  return { x: a[0], y: (a[1] + b[1]) / 2 };
}

/** 虚线折线（按弧长切段）—— 构造线 / 基准线都用它，避免和轮廓混淆。 */
export function dash(lines, map, pts, width, color, on = 9, off = 7) {
  const sp = screenPts(map, pts);
  const period = on + off;
  let phase = 0;
  for (let i = 1; i < sp.length; i++) {
    const [x0, y0] = sp[i - 1];
    const [x1, y1] = sp[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 1e-9) continue;
    let t = 0;
    while (t < len - 1e-9) {
      const p = phase % period;
      const remain = p < on ? on - p : period - p;
      const step = Math.min(remain, len - t);
      if (p < on) {
        lines.seg(
          lerp(x0, x1, t / len), lerp(y0, y1, t / len),
          lerp(x0, x1, (t + step) / len), lerp(y0, y1, (t + step) / len),
          width, color,
        );
      }
      t += step;
      phase += step;
    }
  }
}

/** 纸面上的小方块切点标记。 */
export function contactMark(lines, p, color, size = 9) {
  lines.fillRect(p[0] - size / 2, p[1] - size / 2, size, size, color);
}

/** 圆点。 */
export function dot(lines, p, r, color) {
  lines.fillCircle(p[0], p[1], r, color);
}

/** 从 a 到 b 的引线（折两折，避免斜线压在图形上）。 */
export function leader(lines, map, a, b, color) {
  const p = map(a), q = map(b);
  lines.polyline([[p[0], p[1]], [(p[0] + q[0]) / 2, p[1]], [(p[0] + q[0]) / 2, q[1]], [q[0], q[1]]], 1.6, color);
  dot(lines, [p[0], p[1]], 4, color);
}

/** 把 0..1 的数字滚成字符串（千分位不要，保留 3–4 位）。 */
export function num(v, digits = 3) {
  return v.toFixed(digits);
}

export { TAU, sat, lerp, css, withAlpha };
