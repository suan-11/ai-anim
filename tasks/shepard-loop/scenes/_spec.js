// @ts-check
/**
 * shepard-loop 共用几何：八层八度分量 + 对数频率轴 + 深色读数板。
 *
 * 全部数值来自素材包 `assets/shepard-loop-assets/`（README + signal.mjs + data/）：
 *   · 原点 27.5 Hz，第 q 层频率 f = 27.5 × 2^q，整组八层（q 从 0 到 8 = 27.5–7040 Hz）
 *   · 相对振幅 A(q) = sin⁴(π q / 8)，两端归零，q = 4（440 Hz）处为 1
 *   · 一个周期 7 秒：相位 phase = frac(t / 7)，第 b 层的八度位置 q = b + phase
 *
 * 相位一律吃**全片时间**（`f.t`），因为音频从成片 0 秒开始播，
 * 这样画面上的分量位置与听到的声音始终对得上；段内动效才用 `f.lt`。
 */
import { css, prog, lerp, sat, TAU } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';

export const LOW_HZ = 27.5;
export const OCT = 8;
export const PERIOD = 7;

/** 轴与主体的位置（1920×1080） */
export const AX = 396;       // 频率轴的 x
export const Y_BOT = 906;    // q = 0（27.5 Hz）
export const Y_TOP = 156;    // q = 8（7040 Hz）
export const SPAN = Y_BOT - Y_TOP;
export const BAR_MAX = 764;

export const fract = (x) => x - Math.floor(x);
export const phaseOf = (t) => fract(t / PERIOD);

/** 相对振幅 A(q) = sin⁴(πq/8)，两端为 0。 */
export function envelope(q) {
  if (q <= 0 || q >= OCT) return 0;
  const s = Math.sin((Math.PI * q) / OCT);
  return s * s * s * s;
}

/** 八度位置 → 屏幕 y（对数轴：每翻一倍频率等距）。 */
export const yOf = (q) => Y_BOT - (q / OCT) * SPAN;

/** 频率 → 八度位置 */
export const qOf = (hz) => Math.log2(hz / LOW_HZ);

/** 某时刻的八层分量（与 data/sweep-spectrum-60fps.csv 同口径）。 */
export function partials(t, phaseOverride) {
  const ph = phaseOverride ?? phaseOf(t);
  const rows = [];
  for (let b = 0; b < OCT; b++) {
    const q = b + ph;
    rows.push({ band: b, q, hz: LOW_HZ * 2 ** q, amp: envelope(q) });
  }
  return rows;
}

const HZ_LABEL = ['27.5', '55', '110', '220', '440', '880', '1760', '3520', '7040'];

/** 频率轴：一条竖线 + 九道刻度 + 五个读数。 */
export function drawAxis(lines, ctx, o = {}) {
  const { P } = ctx;
  const k = o.appear ?? 1;
  const dim = o.dim ?? 1;
  if (k <= 0) return;
  const top = yOf(lerp(0, OCT, sat(k)));
  lines.seg(AX, Y_BOT, AX, top, 2, withAlpha(P.bone, 0.42 * dim));
  for (let q = 0; q <= OCT; q += 1) {
    if (yOf(q) < top - 2) continue;
    const major = q % 2 === 0;
    lines.seg(AX - (major ? 16 : 9), yOf(q), AX, yOf(q), major ? 2 : 1.2, withAlpha(P.bone, (major ? 0.5 : 0.26) * dim));
    if (major) {
      // 横向极细参考线，把读数与刻度连起来
      lines.seg(AX, yOf(q), AX + BAR_MAX + 60, yOf(q), 1, withAlpha(P.ash, 0.1 * dim));
    }
  }
}

export function drawAxisLabels(type, ctx, o = {}) {
  const { P } = ctx;
  const k = o.appear ?? 1;
  const dim = o.dim ?? 1;
  if (k <= 0.3) return;
  for (let q = 0; q <= OCT; q += 2) {
    type.writeLine(HZ_LABEL[q], AX - 26, yOf(q) + 9, {
      anchor: 'right', size: 24, family: 'mono', color: css(P.ash, 0.82 * dim * sat((k - 0.3) / 0.7)),
    });
  }
  type.writeLine('Hz', AX - 26, Y_TOP - 34, {
    anchor: 'right', size: 22, family: 'mono', tracking: 2, color: css(P.ash, 0.6 * dim * sat((k - 0.3) / 0.7)),
  });
}

/**
 * 八条分量。长度 = 振幅 × maxLen，位置 = 八度位置，会随时间上移。
 * @param {{t:number, appear?:number, dim?:number, x?:number, maxLen?:number,
 *          thick?:number, highlight?:number, phase?:number, alpha?:number}} o
 */
export function drawStack(lines, ctx, o) {
  const { P } = ctx;
  const t = o.t ?? 0;
  const x = o.x ?? AX + 30;
  const maxLen = o.maxLen ?? BAR_MAX;
  const thick = o.thick ?? 26;
  const k = o.appear ?? 1;
  const dim = o.dim ?? 1;
  const alpha = o.alpha ?? 1;
  const hi = o.highlight ?? -1;
  const rows = partials(t, o.phase);
  rows.forEach((r, i) => {
    const grow = sat((k - i * 0.055) / 0.5);
    if (grow <= 0.001) return;
    const len = r.amp * maxLen * grow;
    const y = yOf(r.q);
    if (len < 1.5) {
      // 归零的那一层留一道极短的根，让人看见"它还在，只是没音量"
      lines.seg(x, y, x + 7, y, thick * 0.55, withAlpha(P.ash, 0.3 * alpha * dim));
      return;
    }
    const isHi = i === hi;
    const col = P.signal;
    const a = (isHi ? 1 : 0.82) * alpha * dim;
    // 一层软光晕 + 一条实条：深底上靠这两层撑住亮度台阶
    lines.fillRect(x, y - thick * 0.9, len, thick * 1.8, withAlpha(col, a * (isHi ? 0.16 : 0.07)));
    lines.fillRect(x, y - thick / 2, len, thick, withAlpha(col, a * (isHi ? 0.55 : 0.4)));
    lines.seg(x, y, x + len, y, isHi ? thick * 0.3 : thick * 0.2, withAlpha(col, Math.min(1, a * 1.5)));
    // 线头：一小段更亮的方块，读得出"这一层的边界"
    const hw = Math.min(len, isHi ? 18 : 12);
    lines.fillRect(x + len - hw, y - thick / 2 - 3, hw, thick + 6, withAlpha(P.signal, a * (isHi ? 1 : 0.5)));
  });
}

/** 包络曲线：把八条分量的振幅端点连成弧。 */
export function drawEnvelope(lines, ctx, o = {}) {
  const { P } = ctx;
  const k = o.appear ?? 1;
  const dim = o.dim ?? 1;
  const x = o.x ?? AX + 30;
  const maxLen = o.maxLen ?? BAR_MAX;
  if (k <= 0.01) return;
  const n = 96;
  const pts = [];
  for (let i = 0; i <= n * k; i++) {
    const q = (i / n) * OCT;
    pts.push([x + envelope(q) * maxLen, yOf(q)]);
  }
  if (pts.length > 2) lines.polyline(pts, 3, withAlpha(P.signal, 0.8 * dim * (o.alpha ?? 1)));
}

/**
 * 图注块：深底 + 左侧一条信号竖线 + 右上短刻线，**不描四边**。
 *
 * 这支片子的底本身就是深海军，四边全框的卡片会跟主图平分注意力（上一轮评审的
 * 「一屏两主角」），所以读数改成贴在主图右侧的注释：看起来是图上的一块标签，
 * 而不是第二块画面。板高只按内容给，别拉满。
 */
export function drawPanel(lines, ctx, o) {
  const { P } = ctx;
  const { x, y, w, h } = o;
  const a = o.alpha ?? 1;
  if (a <= 0.01) return;
  lines.fillRect(x, y, w, h, withAlpha(P.ink, 0.72 * a));
  lines.rect(x, y, w, h, 1, withAlpha(P.bone, 0.12 * a));
  // 左侧强调竖线：图注的"引线"，比四边框轻得多
  lines.seg(x, y + 8, x, y + h - 8, 4, withAlpha(P.signal, 0.9 * a));
  lines.seg(x, y, x + 54, y, 2, withAlpha(P.signal, 0.55 * a));
}

/** 板内眉标：只发文字。旧版在 flush 后补一条短线，运行期会被计为孤儿线。 */
export function kicker(type, lines, ctx, str, x, y, t, alpha = 1) {
  const { P } = ctx;
  if (alpha <= 0.01) return;
  void lines; void t;
  type.writeLine(str, x, y, {
    size: 23, weight: 600, family: 'mono', tracking: 7, color: css(P.signal, 0.9 * alpha),
  });
}

/** 呼吸用的极光斑（低频大面积，撑住 p95-p5 的暗端） */
export function aurora(lines, ctx, o = {}) {
  const { P } = ctx;
  const t = o.t ?? 0;
  const a = o.alpha ?? 1;
  // 用一圈同心椭圆近似软光斑；确定性，不依赖帧间状态
  for (let i = 0; i < 5; i++) {
    const r = 300 + i * 130;
    const wob = Math.sin(t * 0.35 + i * 0.8) * 26;
    const cx = 300 + wob * 0.6;
    const cy = 940 + wob;
    lines.fillCircle(cx, cy, r, withAlpha(P.signal, (0.016 + 0.009 * (4 - i)) * a), 48);
  }
}

export { css, prog, lerp, sat, TAU };
