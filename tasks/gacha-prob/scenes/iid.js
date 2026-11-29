// @ts-check
/**
 * 02 · iid —— 独立抽取：每抽把「还没中」的可能乘一遍 0.8。
 *
 * 段内时间线（lt，internal = 12s）：
 *   0.45  十级台阶依次落下（每级 0.34s），0.8⁰ = 1 落到 0.8¹⁰ = 0.1074
 *   4.05  板上读数从 1.0000 滚到 0.1074（旁白「十次都不中，百分之十点七」）
 *   5.80  一枚朱红游标沿台阶走一遍，把「第几抽」与「剩多少」逐格对起来
 *
 * 数值来自 data/summary.json → rates[2].iid：miss10 = 0.1073741824，miss5 = 0.32768。
 */
import { makeShot } from '../../../src/kit/index.js';
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';
import { PLATE, TYPE, drawPlate, plateKicker, dashed, boardLines, boardText } from './_spec.js';

const X0 = 250;
const X1 = 1130;
const Y_TOP = 330;
const Y_BOT = 782;
const STEP = (X1 - X0) / 10;

const MISS = 0.2;
const vAt = (k) => (1 - MISS) ** k;          // (1-p)^k
const yAt = (v) => Y_BOT - v * (Y_BOT - Y_TOP);
const xAt = (k) => X0 + k * STEP;

const FINAL = 0.1073741824;                   // vAt(10)

export default makeShot('iid', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const plateIn = prog(lt, 0.05, 0.6, 'outQuad');
    const roll = prog(lt, 4.05, 5.25, 'outQuad');
    const walk = prog(lt, 5.8, 10.4, 'linear');

    lines.begin();
    drawPlate(lines, ctx, { ...PLATE, alpha: plateIn });

    // 参考线：1.0（起点）与 0.1074（终点）
    dashed(lines, X0, yAt(1), X1 + 26, yAt(1), 1.8, withAlpha(P.bone, 0.22 * plateIn), 10, 12);
    dashed(lines, X0, yAt(FINAL), X1 + 26, yAt(FINAL), 1.8, withAlpha(P.signal, 0.34 * plateIn), 10, 12);
    lines.seg(X0, Y_BOT, X1, Y_BOT, 2.6, withAlpha(P.bone, 0.55 * plateIn));

    // 台阶
    for (let k = 0; k < 10; k++) {
      const t0 = 0.45 + k * 0.34;
      const kk = prog(lt, t0, t0 + 0.5, 'outQuad');
      if (kk <= 0.01) continue;
      const xa = xAt(k);
      const xb = xa + STEP * kk;
      // 台阶下的墨量：让整块图形有体量，而不是一根折线浮在纸上
      lines.fillRect(xa, yAt(vAt(k)), xb - xa, Y_BOT - yAt(vAt(k)), withAlpha(P.bone, 0.2 * plateIn));
      lines.seg(xa, yAt(vAt(k)), xb, yAt(vAt(k)), 8, withAlpha(P.bone, 0.92 * plateIn));
      if (kk > 0.9) {
        const vk = prog(lt, t0 + 0.3, t0 + 0.62, 'outQuad');
        lines.seg(xAt(k + 1), yAt(vAt(k)), xAt(k + 1),
          lerp(yAt(vAt(k)), yAt(vAt(k + 1)), vk), 8, withAlpha(P.bone, 0.92 * plateIn));
        // 每一级的落点：一个小方块，让「乘了一次」有实体
        lines.fillRect(xAt(k + 1) - 5, yAt(vAt(k + 1)) - 5, 10, 10,
          withAlpha(P.bone, 0.85 * plateIn * sat((vk - 0.4) / 0.6)));
      }
    }

    // 游标：台阶是离散事件，游标只能停在某一级落点上。
    // 以前用小数在台阶里横移、再斜着插值，既穿过楼梯又会在最后一级写成第 11 抽。
    const walked = Math.min(10, Math.floor(walk * 10 + 1e-9));
    if (walk > 0.001) {
      const cx = xAt(walked);
      const cy = yAt(vAt(walked));
      lines.seg(cx, Y_TOP - 20, cx, Y_BOT, 1.6, withAlpha(P.signal, 0.34));
      lines.fillCircle(cx, cy, 11, withAlpha(P.signal, 0.95));
      lines.fillCircle(cx, cy, 20, withAlpha(P.signal, 0.16));
      if (walk < 0.999) {
        const rx = Math.min(cx + 26, X1 - 210);
        const ry = cy - 46;
        lines.fillRect(rx - 8, ry - 6, 226, 40, withAlpha(P.ink, 0.92));
        lines.seg(rx - 8, ry - 6, rx - 8, ry + 34, 3, withAlpha(P.signal, 0.85));
      }
    }
    const board = { active: 'iid', rows: { iid: FINAL }, alpha: plateIn };
    boardLines(lines, ctx, board);
    lines.flush(ctx.out);

    text.clear();
    plateKicker(type, lines, ctx, '独立抽取', PLATE.x + 48, PLATE.y + 74, lt - 0.15, plateIn);

    // 起点与终点的两个读数（只标两处，中间不标）
    type.writeLine('100%', X0 - 10, yAt(1) - 34, {
      size: TYPE.body, family: 'mono', color: css(P.bone, 0.92 * plateIn),
    });
    if (roll > 0.4) {
      // 贴着横轴右侧放，不要压在最后几级台阶上
      type.writeLine('10.74%', X1, Y_BOT + 40, {
        size: TYPE.body, weight: 700, family: 'mono', anchor: 'right',
        color: css(P.signal, 0.95 * sat((roll - 0.4) / 0.6)),
      });
    }

    // 读数跟着台阶走：只显示已经完整落下的台阶数 0–10（不会出现 10.7 抽）
    const shownIdx = Math.min(10, Math.floor(10 * prog(lt, 0.45, 3.85, 'linear') + 1e-9));
    const shown = vAt(shownIdx) * 100;   // 板上只讲百分数
    type.writeLine(`${shown.toFixed(2)}%`, PLATE.x + 48, PLATE.y + 228, {
      size: TYPE.hero, weight: 800, family: 'mono', color: css(P.ink, plateIn),
    });
    type.writeLine('每抽都乘 0.8', PLATE.x + 48, PLATE.y + 306, {
      size: TYPE.body, weight: 700, color: css(P.ink, 0.88 * plateIn),
    });
    type.writeLine('0.8¹⁰', PLATE.x + 48, PLATE.y + 366, {
      size: TYPE.label, family: 'mono', tracking: 3, color: css(P.ink, 0.78 * plateIn),
    });

    // 游标读数：已过多少次未中 / 还剩多少；0 次要如实写 0，不冒充「第 1 抽」。
    if (walk > 0.002 && walk < 0.999) {
      const v = vAt(walked);
      const cx = xAt(walked);
      const cy = yAt(v);
      const rx = Math.min(cx + 26, X1 - 210);
      const ry = cy - 46;
      type.writeLine(`已过${walked}抽 · ${(v * 100).toFixed(1)}%`, rx, ry + 22, {
        size: 22, weight: 700, family: 'mono', color: css(P.bone, 0.95),
      });
    }
    boardText(type, ctx, board);
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.05, grain: 0.02 };
  },
});
