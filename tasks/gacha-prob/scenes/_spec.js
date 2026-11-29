// @ts-check
/**
 * gacha-prob 共用几何：十个卡位 + 右侧深墨板 + 三档字号。
 *
 * 版面（1920×1080，六段共用，机位不动）：
 *   · 卡位 5×2：x 210–1138，y 280–774（单卡 168×236，间距 22）—— 主图包络 928×494 ≈ 画面 22%
 *   · 深墨板：x 1176–1812，y 248–728（板底 = P.bone 0.92，板上文字一律 P.ink = 纸色）
 *   · 字幕保留带在 y 40–104 / x 595–1325，主体与标注都不伸进去
 *
 * 为什么板底要 0.92 而不是 0.45：h-riso 是浅底风格，P.bone 是**深墨**、P.ink 才是纸色，
 * 与深底风格正好相反。0.45 的深墨压在奶油纸上只会得到中灰，p95−p5 立刻掉下来
 * （PLAYBOOK §4.5 的 0.40–0.45 是给深底风格的读数，浅底要把 alpha 提到接近实墨）。
 */
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';

/* ------------------------------------------------------------------ 版面常量 */

export const CARD = { w: 168, h: 236, gap: 22, x: 210, y: 280, cols: 5 };
export const PLATE = { x: 1176, y: 248, w: 636, h: 480 };

export const TYPE = { hero: 136, body: 30, label: 26 };

/** 第 i 张卡（0–9）的矩形。 */
export function cardRect(i) {
  const r = Math.floor(i / CARD.cols);
  const c = i % CARD.cols;
  return {
    x: CARD.x + c * (CARD.w + CARD.gap),
    y: CARD.y + r * (CARD.h + CARD.gap),
    w: CARD.w,
    h: CARD.h,
  };
}

/* ------------------------------------------------------------------ 深墨板 */

/**
 * 深墨板：实墨底 + 上下两条朱红短线。
 * 板上文字用 `inkOnPlate()`（P.ink = 纸色），不要再用 P.bone。
 */
export function drawPlate(lines, ctx, o) {
  const { P } = ctx;
  const { x, y, w, h } = o;
  const a = o.alpha ?? 1;
  if (a <= 0.01) return;
  lines.fillRect(x, y, w, h, withAlpha(P.bone, 0.92 * a));
  // 套印的第二色：上下各一道朱红短线，位置故意不齐（riso 的套不准）
  lines.seg(x + 2, y, x + 104, y, 5, withAlpha(P.signal, 0.95 * a));
  lines.seg(x + w - 108, y + h, x + w + 1, y + h, 5, withAlpha(P.signal, 0.72 * a));
  lines.rect(x, y, w, h, 1.5, withAlpha(P.bone, 0.4 * a));
  // 眉标下的朱红短线归矢量层。以前写在 plateKicker 里，六段都在 flush 之后调用，
  // 线条会被文字层覆盖（不报错但根本不显示）。这里随板一起画，位置与眉标固定对齐。
  lines.seg(x + 48, y + 96, x + 140, y + 96, 3, withAlpha(P.signal, 0.7 * a));
}

/** 板上的眉标（纯文字；短线由 drawPlate 在矢量层画，避免 flush 后成孤儿）。 */
export function plateKicker(type, lines, ctx, str, x, y, t, alpha = 1) {
  const { P } = ctx;
  if (alpha <= 0.02) return;
  void lines; void t;
  type.writeLine(str, x, y, {
    size: TYPE.label, weight: 700, family: 'mono', tracking: 6, color: css(P.ink, 0.92 * alpha),
  });
}

/* ------------------------------------------------------------------ 卡片 */

/**
 * 一张卡。
 * @param {{x:number,y:number,w:number,h:number, face?:'back'|'miss'|'hit',
 *          flip?:number, alpha?:number, dim?:number, index?:number, glow?:number}} o
 *   `flip` 0 = 背面朝前，1 = 正面（用 |cos| 压宽度，读起来是绕竖轴翻过来）
 */
export function drawCard(lines, ctx, o) {
  const { P } = ctx;
  const { x, y, w, h } = o;
  const flip = o.flip ?? 0;
  const a = o.alpha ?? 1;
  const dim = o.dim ?? 1;
  if (a <= 0.01 || dim <= 0.01) return;

  const cw = Math.max(2, w * Math.abs(Math.cos(Math.PI * flip)));
  const cx = x + w / 2;
  const x0 = cx - cw / 2;
  const face = o.face ?? 'back';

  if (face === 'back') {
    lines.fillRect(x0, y, cw, h, withAlpha(P.bone, 0.26 * a * dim));
    lines.rect(x0, y, cw, h, 7, withAlpha(P.bone, 0.92 * a * dim));
    if (cw > w * 0.45) {
      // 卡背的两道压痕：一条竖线 + 一个短横，压住「这是一叠牌」的读法
      lines.seg(cx, y + 26, cx, y + h - 26, 3, withAlpha(P.bone, 0.6 * a * dim));
      lines.seg(x0 + 26, y + h * 0.5, x0 + cw - 26, y + h * 0.5, 3, withAlpha(P.bone, 0.5 * a * dim));
    }
  } else if (face === 'miss') {
    // 空卡：纸色面 + 中间一道抹掉的横线（「这里本来该有东西」）
    lines.fillRect(x0, y, cw, h, withAlpha(P.ink, 0.98 * a * dim));
    lines.rect(x0, y, cw, h, 6, withAlpha(P.bone, 0.85 * a * dim));
    if (cw > w * 0.55) {
      lines.seg(x0 + 38, y + h * 0.5, x0 + cw - 38, y + h * 0.5, 6, withAlpha(P.bone, 0.55 * a * dim));
    }
  } else {
    // 命中卡：整块朱红
    lines.fillRect(x0, y, cw, h, withAlpha(P.signal, 0.95 * a * dim));
    lines.rect(x0, y, cw, h, 6, withAlpha(P.bone, 0.8 * a * dim));
    if (cw > w * 0.55) {
      lines.rect(x0 + 12, y + 12, cw - 24, h - 24, 2.4, withAlpha(P.ink, 0.5 * a * dim));
      lines.seg(x0 + 34, y + h * 0.5, x0 + cw - 34, y + h * 0.5, 6, withAlpha(P.ink, 0.9 * a * dim));
    }
  }

  // 翻面途中那道亮边
  if (flip > 0.02 && flip < 0.98) {
    const e = Math.sin(Math.PI * flip) * 1.0;
    lines.fillRect(cx - 3, y, 6, h, withAlpha(P.signal, 0.55 * e * a));
  }
}

/** 十张卡一起画。`state(i)` 给出每张的 {face, flip, dim}。 */
export function drawTray(lines, ctx, state, o = {}) {
  const { P } = ctx;
  const a = o.alpha ?? 1;
  for (let i = 0; i < 10; i++) {
    const r = cardRect(i);
    const s = state(i) ?? {};
    drawCard(lines, ctx, { ...r, alpha: (s.alpha ?? 1) * a, ...s });
    if (s.index !== false && (s.flip ?? 0) < 0.4) {
      // 卡背的编号：01–10，只用来说明「这是第几张」
      // （字号走 label 档，网点吃小字，不再往下压）
    }
  }
  // 卡位底下的基准线：让十张卡像插在一只托盘里
  if (o.tray !== false) {
    lines.seg(CARD.x - 18, CARD.y + 2 * CARD.h + CARD.gap + 18, CARD.x + 5 * CARD.w + 4 * CARD.gap + 18,
      CARD.y + 2 * CARD.h + CARD.gap + 18, 2.4, withAlpha(P.bone, 0.3 * a));
  }
}

/* ------------------------------------------------------------------ 读数 */

/** 百分比读数：`pct(0.1073741824) === '10.74%'`。 */
export function pct(v, digits = 2) {
  return `${(v * 100).toFixed(digits)}%`;
}

/** 滚动中的读数（0 → 目标值），确定性，只吃进度。 */
export function rolling(v, k, digits = 2) {
  return pct(v * sat(k), digits);
}

/** 虚线（网点会吃掉 1px 线，所以用 2.2px + 8/10 的节距）。 */
export function dashed(lines, x0, y0, x1, y1, w, color, dash = 12, gap = 10) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 1) return;
  const nx = (x1 - x0) / len;
  const ny = (y1 - y0) / len;
  for (let s = 0; s < len; s += dash + gap) {
    const e = Math.min(s + dash, len);
    lines.seg(x0 + nx * s, y0 + ny * s, x0 + nx * e, y0 + ny * e, w, color);
  }
}

/** 水平基准线 + 端点刻度（曲线段与柱状段共用）。 */
export function baseLine(lines, ctx, x0, x1, y, alpha = 1) {
  const { P } = ctx;
  lines.seg(x0, y, x1, y, 2.6, withAlpha(P.bone, 0.55 * alpha));
  for (let x = x0; x <= x1 + 1; x += (x1 - x0) / 10) {
    lines.seg(x, y, x, y + 12, 1.8, withAlpha(P.bone, 0.4 * alpha));
  }
}

/** 左栏小标题（规则名），返回宽度方便对齐。 */
export function ruleName(type, ctx, str, x, y, alpha = 1) {
  const { P } = ctx;
  return type.writeLine(str, x, y, {
    size: TYPE.label, weight: 700, family: 'mono', tracking: 4, color: css(P.bone, 0.9 * alpha),
  });
}

/* ------------------------------------------------------------------ 记分板 */

/**
 * 常驻记分板：右栏板正下方三行，一行对应一条规则。
 *
 * 为什么要有它（2026-11-29 重写）：上一版每一段各给一个数、各换一次口径，
 * 观众看完不知道「现在讲到第几条、这个数回答的是哪个问题」。三行编号 + 逐段填行
 * 就是那条一直没画出来的主线；compare 段那三根横条只是它长大。
 *
 * 口径：三行都是「本轮起点」（新袋第一张 / 计数重置后 / 独立），不混随机起点。
 */
export const BOARD = { x: 1176, y: 792, w: 636, rh: 50, rows: 3 };
export const BOARD_MAX = 0.13;           // 满格取 13%：10.74% 落在 83%，柱子才读得成「柱子」而不是一条横线
export const BOARD_ROWS = [
  { key: 'iid', no: '一', name: '独立抽取' },
  { key: 'bag', no: '二', name: '固定袋' },
  { key: 'prd', no: '三', name: '线性 PRD' },
];

/**
 * 记分板的矢量层（轨道、方块、柱子）。文字层用 `boardText()`，两者参数一致。
 * 之所以拆两半：本任务的场景都是「先 lines.flush 再 text.upload」，混着画会画到错误的图层。
 * @param {{ active?: string|null, rows?: Record<string, number|null|undefined>, alpha?: number }} o
 *   `rows` 里缺席或 null = 还没讲到（显示 —）；0 是有效值（固定袋就是 0）
 */
export function boardLines(lines, ctx, o = {}) {
  const { P } = ctx;
  const a = o.alpha ?? 1;
  if (a <= 0.01) return;
  const rows = o.rows ?? {};
  const x = BOARD.x;

  lines.seg(x, BOARD.y, x + BOARD.w, BOARD.y, 1.8, withAlpha(P.bone, 0.35 * a));

  BOARD_ROWS.forEach((r, i) => {
    const top = BOARD.y + 8 + i * BOARD.rh;
    const v = rows[r.key];
    const filled = v !== null && v !== undefined;
    const active = o.active === r.key;

    lines.fillRect(x, top, 26, 26, withAlpha(active ? P.signal : P.bone, (active ? 0.95 : 0.16) * a));

    const tx = x + 210;
    const tw = 300;
    lines.seg(tx, top + 13, tx + tw, top + 13, 1.6, withAlpha(P.bone, 0.18 * a));
    if (filled) {
      const w = Math.max(v > 0 ? 4 : 2, (v / BOARD_MAX) * tw);
      lines.fillRect(tx, top + 6, w, 14, withAlpha(v === 0 ? P.ink : P.bone, (v === 0 ? 0.9 : 0.86) * a));
      if (v === 0) lines.seg(tx, top + 3, tx, top + 23, 3.4, withAlpha(P.signal, 0.95 * a));
    }
  });
}

/** 记分板的文字层。 */
export function boardText(type, ctx, o = {}) {
  const { P } = ctx;
  const a = o.alpha ?? 1;
  if (a <= 0.01) return;
  const rows = o.rows ?? {};
  const x = BOARD.x;

  type.writeLine('十连不中 · 同一起点', x, BOARD.y - 22, {
    size: 26, weight: 700, family: 'mono', tracking: 4, color: css(P.bone, 0.9 * a),
  });

  BOARD_ROWS.forEach((r, i) => {
    const top = BOARD.y + 8 + i * BOARD.rh;
    const v = rows[r.key];
    const filled = v !== null && v !== undefined;
    const active = o.active === r.key;
    const dim = filled || active ? 1 : 0.45;

    type.writeLine(r.no, x + 13, top + 20, {
      size: 22, weight: 700, anchor: 'center',
      color: css(active ? P.ink : P.bone, (active ? 0.98 : 0.72) * a),
    });
    type.writeLine(r.name, x + 40, top + 20, {
      size: TYPE.label, weight: active ? 700 : 400, color: css(P.bone, dim * a),
    });
    type.writeLine(filled ? pct(v, 2) : '—', x + BOARD.w, top + 22, {
      size: TYPE.body, weight: 700, family: 'mono', anchor: 'right',
      color: css(v === 0 ? P.signal : P.bone, (active ? 0.98 : 0.85) * dim * a),
    });
  });
}

export { css, prog, lerp, sat, withAlpha };
