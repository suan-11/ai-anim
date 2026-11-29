// @ts-check
/** dh-clock 共用几何：模 17 钟面 + 模幂轨迹 + 数字筹码。
 *
 * 坐标一律「钟面坐标」：`clockPoint(residue, cx, cy, r)` 给出该余数的屏幕坐标。
 * 0 在正上方、顺时针递增（与素材包 `data/clock-points.json` 同口径，但这里直接算，不读 JSON，
 * 避免场景在浏览器里依赖文件解析）。
 *
 * 轨迹规则（与 `assets/.../math.mjs` 一致）：从 1 起步（指数 0），每跳把当前余数乘底数再取模。
 */
import { sat, smoothstep, prog, css, TAU, lerp } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';

export const MOD = 17;
export const ORDER = 16;
export const GEN = 3;

/** 余数 → 钟面坐标。0 在正上方，顺时针。 */
export function clockPoint(residue, cx, cy, r) {
  const a = (residue / MOD) * TAU - Math.PI / 2;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
}

/** 余数 → 角度（弧度，0 指 +x，y 向下）。 */
export function clockAngle(residue) {
  return (residue / MOD) * TAU - Math.PI / 2;
}

/** 模幂轨迹：返回每跳的 [from, to] 余数序列，以及取模前的乘积。 */
export function trail(base, exponent) {
  const rows = [{ step: 0, from: null, product: null, residue: 1 }];
  let cur = 1;
  for (let i = 1; i <= exponent; i++) {
    const product = cur * base;
    const residue = product % MOD;
    rows.push({ step: i, from: cur, product, residue });
    cur = residue;
  }
  return rows;
}

/** 采样圆弧（顺时针，角度递增）。 */
function arcPts(cx, cy, r, a0, a1, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/**
 * 画钟面：外圈 + 17 道刻度（只画线，标注另用 `drawFaceLabels`）。
 * @param {{cx:number, cy:number, r:number, appear?:number}} o
 */
export function drawFace(lines, ctx, o) {
  const { cx, cy, r, appear = 1 } = o;
  const { P } = ctx;
  // 外圈：按进度长出来
  const sweep = sat(appear);
  if (sweep > 0) {
    const a0 = -Math.PI / 2;
    const a1 = a0 + TAU * sweep;
    lines.polyline(arcPts(cx, cy, r, a0, a1, Math.max(2, Math.round(120 * sweep))), 2.5, withAlpha(P.bone, 0.72));
  }
  // 内圈细线（读数用）
  if (sweep > 0.98) {
    lines.polyline(arcPts(cx, cy, r - 22, 0, TAU, 96), 1, withAlpha(P.bone, 0.16));
  }
  for (let i = 0; i < MOD; i++) {
    const a = clockAngle(i);
    const k = sat((sweep - i / MOD) * 6);
    if (k <= 0) continue;
    const [x0, y0] = clockPoint(i, cx, cy, r - 16);
    const [x1, y1] = clockPoint(i, cx, cy, r + 8);
    lines.seg(x0, y0, x1, y1, 2, withAlpha(P.bone, 0.58 * k));
  }
}

/** 钟面的余数标注（文字层）。 */
export function drawFaceLabels(type, ctx, o) {
  const { cx, cy, r, appear = 1, labelR, dim = 0.72, skip = [] } = o;
  const { P } = ctx;
  const lr = labelR ?? r + 44;
  for (let i = 0; i < MOD; i++) {
    const k = sat((sat(appear) - i / MOD) * 6);
    if (k <= 0) continue;
    if (skip.includes(i)) continue;
    const [lx, ly] = clockPoint(i, cx, cy, lr);
    type.writeLine(String(i), lx, ly + 8, {
      anchor: 'center', size: 24, family: 'mono',
      color: css(P.bone, dim * k),
    });
  }
}

/**
 * 画一条模幂轨迹。**每一跳是一条向内收的弦**（不是沿圆周的弧）——
 * 沿圆周画会把四跳/六跳糊成一个整圆，看不出"走的是哪条路"。
 * @param {{cx:number,cy:number,r:number,t0:number,t:number,hop?:number,gap?:number,
 *          width?:number,color:number[],alpha?:number,bow?:number,dots?:boolean}} o
 * @returns {{headX:number, headY:number, done:number, hopIndex:number}}
 */
export function drawTrail(lines, ctx, rows, o) {
  const { cx, cy, r, t0, t } = o;
  const hop = o.hop ?? 0.42;
  const gap = o.gap ?? 0.06;
  const width = o.width ?? 3;
  const color = o.color;
  const alpha = o.alpha ?? 1;
  const bow = o.bow ?? 0.16;
  const dots = o.dots !== false;

  const quad = (A, C, B, p) => {
    const pts = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * p;
      const v = 1 - u;
      pts.push([
        v * v * A[0] + 2 * v * u * C[0] + u * u * B[0],
        v * v * A[1] + 2 * v * u * C[1] + u * u * B[1],
      ]);
    }
    return pts;
  };
  const ctrl = (A, B) => {
    const mx = (A[0] + B[0]) / 2;
    const my = (A[1] + B[1]) / 2;
    const k = 1 - bow * 2;
    return [cx + (mx - cx) * k, cy + (my - cy) * k];
  };

  let head = clockPoint(rows[0].residue, cx, cy, r);
  let hopIndex = -1;
  for (let i = 1; i < rows.length; i++) {
    const a = t0 + (i - 1) * (hop + gap);
    const p = sat((t - a) / hop);
    if (p <= 0) break;
    const A = clockPoint(rows[i].from, cx, cy, r);
    const B = clockPoint(rows[i].residue, cx, cy, r);
    const C = ctrl(A, B);
    const pts = quad(A, C, B, p);
    const live = p < 1;
    const col = withAlpha(color, alpha * (live ? 0.95 : 0.62));
    if (o.dash) {
      // 同一曲线按 3 小段实 / 2 小段空走：两条轨迹同半径时仍能一眼分出双方。
      for (let k = 0; k < pts.length - 1; k++) {
        if (Math.floor(k / 3) % 2 === 1) continue;
        lines.seg(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], width + (live ? 1 : 0), col);
      }
    } else {
      lines.polyline(pts, width + (live ? 1 : 0), col);
    }
    head = pts[pts.length - 1];
    hopIndex = i;
    if (dots) {
      lines.fillCircle(B[0], B[1], 5.5, withAlpha(color, alpha * (live ? 0.9 : 0.65)));
      lines.circle(B[0], B[1], 10, 1, withAlpha(color, alpha * 0.35));
    }
    if (p < 1) break;
  }
  return { headX: head[0], headY: head[1], hopIndex, done: sat((t - (t0 + (rows.length - 2) * (hop + gap))) / hop) };
}

/** 筹码：圆角标签块 + 数字。 */
export function drawChip(lines, type, ctx, o) {
  const { x, y, text, color, alpha = 1, scale = 1, size = 34 } = o;
  const { P } = ctx;
  const w = o.w ?? 84;
  const h = o.h ?? 56;
  const ww = w * scale;
  const hh = h * scale;
  lines.fillRect(x - ww / 2, y - hh / 2, ww, hh, withAlpha(P.ink, 0.92 * alpha));
  lines.rect(x - ww / 2, y - hh / 2, ww, hh, 2, withAlpha(color, alpha));
  type.writeLine(String(text), x, y + size * 0.36 * scale, {
    anchor: 'center', size: size * scale, family: 'mono', weight: 700,
    color: css(color, alpha),
  });
}

/** 指数轴：0..24 的刻度条，当前位置有游标。 */
export function drawRuler(lines, type, ctx, o) {
  const { x, y, w, t, t0, appear = 1 } = o;
  const { P } = ctx;
  const n = 24;
  const span = w / n;
  lines.seg(x, y, x + w * sat(appear), y, 2, withAlpha(P.bone, 0.4));
  for (let i = 0; i <= n; i++) {
    const k = sat((appear - i / n) * 6);
    if (k <= 0) continue;
    const big = i % 4 === 0;
    lines.seg(x + i * span, y, x + i * span, y - (big ? 16 : 8), big ? 2 : 1, withAlpha(P.bone, 0.5 * k));
    if (big) {
      type.writeLine(String(i), x + i * span, y + 30, { anchor: 'center', size: 20, family: 'mono', color: css(P.bone, 0.5 * k) });
    }
  }
  const p = prog(t, t0, t0 + 1.2, 'outQuad');
  if (p > 0) {
    const cx = x + span * lerp(0, n, p);
    lines.seg(cx, y - 46, cx, y + 12, 3, withAlpha(P.signal, 0.95));
    lines.fillCircle(cx, y - 52, 7, withAlpha(P.signal, 0.95));
  }
}

/** 产品标注：`3 × 13 = 39 ≡ 5` 一行写完（不拆行，避免等宽字宽度估算出错）。 */
export function drawProduct(ctx, o) {
  const { type, P } = ctx;
  const { x, y, a, b, product, residue, alpha = 1, align = 'left', size = 26 } = o;
  const txt = residue === undefined ? `${a} × ${b} = ${product}` : `${a} × ${b} = ${product} ≡ ${residue}`;
  type.writeLine(txt, x, y, { anchor: align, size, family: 'mono', color: css(P.bone, 0.8 * alpha) });
}

/**
 * 读数面板：把所有右栏文字收进"一块板"。
 *
 * 为什么必须要有：h-blue 的底色是纸，字直接浮在纸上时整屏像"一条线 + 几个点"
 * （独立评审实测：空格 74%、p95-p5 = 0.03，判成 anti-light-seconds）。一块 1px 边框 +
 * 0.05 淡底就能把右半区从"空白"变成"信息区"，同时给文字一个明确的边界。
 */
export function drawPanel(lines, ctx, o) {
  const { x, y, w, h, alpha = 1 } = o;
  const { P } = ctx;
  // 深钴蓝读数板：浅纸上的细线框撑不住亮度台阶（评审实测 p95−p5 只有 0.05）。
  // 板上的字统一改用 P.ink（纸色），强调色用更亮的 P.ember；钟面外仍用 P.bone。
  lines.fillRect(x, y, w, h, withAlpha(P.bone, 0.93 * alpha));
  lines.rect(x, y, w, h, 1.2, withAlpha(P.ink, 0.18 * alpha));
  lines.seg(x, y, x + 84, y, 5, withAlpha(P.signal, 0.95 * alpha));
  lines.seg(x, y + h, x + 84, y + h, 5, withAlpha(P.ember, 0.72 * alpha));
}

/** 全片统一的三档字号（评审要求：同屏最多三档，主:标 ≥ 2.5）。 */
export const TYPE = { hero: 150, h1: 116, h2: 52, body: 32, label: 26, micro: 22 };
