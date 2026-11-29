// @ts-check
/**
 * 04 · prd —— 线性 PRD：第 N 抽命中率 min(1, C·N)，C ≈ 0.05570404。
 *
 * 段内时间线（lt，internal = 13s）：
 *   0.55  十八根柱子依次升起，高度 = min(1, C·N)
 *   4.40  第一根亮成朱红（旁白「首抽五点五七」）
 *   6.20  第十根亮起（旁白「第十抽五十五点七」）
 *   8.90  第十八根顶到满格（旁白「第十八抽，必定出」）
 *  10.60  板上落到 1.95%：重置后的十连不中 —— 与「每抽都在涨」并不矛盾
 *
 * 数值来自 data/summary.json → rates[2].prd：c = 0.05570404294978186、
 * tenthHitChanceGivenNineMisses = 0.5570404294978186、guaranteedAttempt = 18、
 * miss10AfterReset = 0.019490520950219904。
 */
import { makeShot } from '../../../src/kit/index.js';
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';
import { PLATE, TYPE, drawPlate, plateKicker, dashed, boardLines, boardText } from './_spec.js';

const X0 = 286;
const X1 = 1108;
const Y_BOT = 762;
const Y_TOP = 322;
const N = 18;
const SLOT = (X1 - X0) / N;
const BAR_W = 30;

const C = 0.05570404294978186;
const pAt = (n) => Math.min(1, C * n);
const yAt = (v) => Y_BOT - v * (Y_BOT - Y_TOP);
const xAt = (n) => X0 + (n - 0.5) * SLOT;

/** 高亮时刻：第一根 / 第十根 / 第十八根 */
const HI = [[4.4, 1], [6.2, 10], [8.9, 18]];

export default makeShot('prd', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const plateIn = prog(lt, 0.05, 0.6, 'outQuad');
    const heroIn = prog(lt, 10.6, 11.5, 'outQuad');
    const explainIn = prog(lt, 5.8, 6.4, 'outQuad');

    lines.begin();
    drawPlate(lines, ctx, { ...PLATE, alpha: plateIn });

    // 100% 线（第 18 抽必定出）
    dashed(lines, X0, yAt(1), X1, yAt(1), 3.2, withAlpha(P.bone, 0.5 * plateIn), 12, 10);
    lines.seg(X0, Y_BOT, X1, Y_BOT, 2.6, withAlpha(P.bone, 0.55 * plateIn));

    for (let n = 1; n <= N; n++) {
      const t0 = 0.55 + (n - 1) * 0.17;
      const k = prog(lt, t0, t0 + 0.4, 'outQuad');
      if (k <= 0.01) continue;
      const v = pAt(n);
      const h = v * (Y_BOT - Y_TOP) * k;
      const hi = HI.some(([t, idx]) => idx === n && lt >= t);
      const x = xAt(n) - BAR_W / 2;
      lines.fillRect(x, Y_BOT - h, BAR_W, h, withAlpha(hi ? P.signal : P.bone, (hi ? 0.95 : 0.8) * plateIn));
      if (hi) {
        // 高亮柱：顶上一道纸色细线，避免整根朱红糊成一块
        lines.seg(x, Y_BOT - h, x + BAR_W, Y_BOT - h, 3, withAlpha(P.ink, 0.9));
      }
    }
    const board = {
      active: 'prd',
      alpha: plateIn,
      rows: { iid: 0.1073741824, bag: 0, prd: lt > 10.6 ? 0.019490520950219904 : null },
    };
    if (explainIn > 0.01) {
      lines.seg(PLATE.x + 48, PLATE.y + 302, PLATE.x + 548, PLATE.y + 302, 1.4,
        withAlpha(P.ink, 0.26 * explainIn));
    }
    boardLines(lines, ctx, board);
    lines.flush(ctx.out);

    text.clear();
    plateKicker(type, lines, ctx, '线性 PRD', PLATE.x + 48, PLATE.y + 74, lt - 0.15, plateIn);

    const rows = [
      { at: 1.0, s: '首抽 5.57%' },
      { at: 6.2, s: '第 10 抽 55.70%' },
      { at: 8.9, s: '第 18 抽 100%' },
    ];
    rows.forEach((r, i) => {
      const k = prog(lt, r.at, r.at + 0.5, 'outQuad');
      if (k <= 0.01) return;
      type.writeLine(r.s, PLATE.x + 48, PLATE.y + 140 + i * 46, {
        size: TYPE.body, weight: 700, family: 'mono', tracking: 1, color: css(P.ink, 0.95 * k),
      });
    });
    if (explainIn > 0.01) {
      type.writeLine('第 10 抽 = 前九抽都不中时', PLATE.x + 48, PLATE.y + 272, {
        size: TYPE.label, color: css(P.ink, 0.72 * explainIn),
      });
      type.writeLine('命中后计数重置 · 下一轮再涨', PLATE.x + 48, PLATE.y + 332, {
        size: 24, color: css(P.ink, 0.7 * explainIn),
      });
    }
    if (heroIn > 0.01) {
      type.writeLine('重置后十连不中', PLATE.x + 48, PLATE.y + 372, {
        size: TYPE.label, color: css(P.ink, 0.72 * heroIn),
      });
      type.writeLine('1.95%', PLATE.x + 48, PLATE.y + 448, {
        size: TYPE.hero, weight: 800, family: 'mono', color: css(P.ink, heroIn),
      });
    }

    // 横轴：只标第 1 / 10 / 18 抽
    for (const n of [1, 10, 18]) {
      type.writeLine(String(n), xAt(n), Y_BOT + 34, {
        size: TYPE.label, family: 'mono', anchor: 'center', color: css(P.bone, 0.7 * plateIn),
      });
    }
    type.writeLine('必出', X1 - 6, yAt(1) - 16, {
      size: TYPE.label, family: 'mono', anchor: 'right', color: css(P.bone, 0.8 * plateIn),
    });
    boardText(type, ctx, board);
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.05, grain: 0.02 };
  },
});
