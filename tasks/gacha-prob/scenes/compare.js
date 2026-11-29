// @ts-check
/**
 * 05 · compare —— 三条规则摆在同一根零线上，同一种起点。
 *
 * 段内时间线（lt，internal = 11s）：
 *   0.55  三条横条从同一根零线往右长（各差 0.6s）
 *   4.20  旁白「十点七四、一点九五、零」：三条读数依次落地
 *   8.60  底下补一把刻度（0 / 5% / 10%），0 那一行同时补一个「不可能」的判定
 *
 * ⚠ 口径（2026-11-29 重写）：三条都按「本轮起点」算 ——
 *   独立 10.7374% / 固定袋新袋第一张 0% / PRD 计数重置后 1.9491%。
 *   上一版把「长期序列随机起点」那一列混进来（2.28 / 0.61），同一个问题出现两套答案，
 *   这是用户说「不知道在讲什么」的主因，已整片删掉。
 */
import { makeShot } from '../../../src/kit/index.js';
import { css, prog, sat } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';
import { PLATE, TYPE, drawPlate, plateKicker, dashed, boardLines, boardText } from './_spec.js';

const X0 = 316;
const SPAN = 780;
const MAX = 0.1073741824;
const Y = [386, 546, 706];
const BAR_H = 84;

const ROWS = [
  { name: '独立抽取', v: 0.1073741824, at: 0.55 },
  { name: '固定袋', v: 0, at: 1.15, tag: '不可能' },
  { name: '线性 PRD', v: 0.019490520950219904, at: 1.75 },
];

const BOARD_STATE = {
  active: null,
  rows: { iid: 0.1073741824, bag: 0, prd: 0.019490520950219904 },
};

export default makeShot('compare', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const plateIn = prog(lt, 0.05, 0.6, 'outQuad');
    const gridIn = prog(lt, 8.6, 9.6, 'outQuad');
    const kickerIn = prog(lt, 0.05, 0.5, 'outQuad');
    const verdictIn = prog(lt, 4.4, 5.0, 'outQuad');

    lines.begin();
    drawPlate(lines, ctx, { ...PLATE, alpha: plateIn });
    // 标题下的短线和结论下的短线也都属于矢量层，必须赶在 flush 之前画。
    if (kickerIn > 0.01) lines.seg(X0, 280, X0 + 392, 280, 2.4, withAlpha(P.signal, 0.8 * kickerIn));
    if (verdictIn > 0.01) lines.seg(PLATE.x + 48, PLATE.y + 352, PLATE.x + 300, PLATE.y + 352, 3, withAlpha(P.signal, 0.65 * verdictIn));

    // 零线（三条共用一把尺子）
    lines.seg(X0, Y[0] - 52, X0, Y[2] + BAR_H + 28, 2.6, withAlpha(P.bone, 0.55 * plateIn));

    if (gridIn > 0.01) {
      for (const v of [0.05, 0.10]) {
        const x = X0 + (v / MAX) * SPAN;
        dashed(lines, x, Y[0] - 52, x, Y[2] + BAR_H + 28, 1.6, withAlpha(P.bone, 0.26 * gridIn), 8, 12);
      }
    }

    ROWS.forEach((r, i) => {
      const k = prog(lt, r.at, r.at + 0.95, 'outQuad');
      if (k <= 0.01) return;
      // 每行都先画一条浅轨道：0 那一行没有长度，靠轨道才看得出「这里本该有东西」
      lines.seg(X0, Y[i] + BAR_H / 2, X0 + SPAN, Y[i] + BAR_H / 2, 1.4, withAlpha(P.bone, 0.16 * plateIn));
      if (r.v <= 0) {
        // 零：一根朱红竖标，长度本身是零
        lines.seg(X0, Y[i] - 6, X0, Y[i] + BAR_H + 6, 5, withAlpha(P.signal, 0.95 * k * plateIn));
        return;
      }
      const w = Math.max(6, (r.v / MAX) * SPAN * k);
      lines.fillRect(X0, Y[i], w, BAR_H, withAlpha(P.bone, 0.88 * plateIn));
      lines.seg(X0 + w - 4, Y[i], X0 + w - 4, Y[i] + BAR_H, 4, withAlpha(P.ink, 0.75 * plateIn));
    });

    boardLines(lines, ctx, { ...BOARD_STATE, alpha: plateIn });
    lines.flush(ctx.out);

    text.clear();

    type.writeLine('长期命中率 20% · 十连不中', X0, 262, {
      size: TYPE.label, weight: 700, family: 'mono', tracking: 3, color: css(P.bone, 0.8 * plateIn),
    });

    ROWS.forEach((r, i) => {
      const k = prog(lt, r.at, r.at + 0.6, 'outQuad');
      if (k <= 0.01) return;
      const label = `${(r.v * 100).toFixed(2)}%`;
      // 三条的名称一律放在条的上方（零那一行也不例外，否则读起来像换了种排版）
      type.writeLine(r.name, X0 + 4, Y[i] - 22, {
        size: TYPE.label, weight: 700, color: css(P.bone, 0.9 * k),
      });
      if (r.v <= 0) {
        // 零：读数与判定都贴在零线右侧
        type.writeLine(label, X0 + 28, Y[i] + 52, {
          size: TYPE.body, weight: 700, family: 'mono', color: css(P.signal, 0.98 * k),
        });
        type.writeLine(r.tag ?? '', X0 + 132, Y[i] + 52, {
          size: TYPE.label, weight: 700, color: css(P.signal, 0.9 * k),
        });
        return;
      }
      const w = (r.v / MAX) * SPAN * k;
      const tw = label.length * TYPE.body * 0.56;
      const inside = X0 + w + 22 + tw > PLATE.x - 24;
      type.writeLine(label, inside ? X0 + w - 20 : X0 + w + 22, Y[i] + 44, {
        size: TYPE.body, weight: 700, family: 'mono',
        anchor: inside ? 'right' : 'left',
        color: inside ? css(P.ink, 0.95 * k) : css(P.bone, 0.95 * k),
      });
    });

    if (gridIn > 0.01) {
      for (const [v, lab] of [[0, '0'], [0.05, '5%'], [0.10, '10%']]) {
        type.writeLine(lab, X0 + (v / MAX) * SPAN, Y[2] + BAR_H + 66, {
          size: TYPE.label, family: 'mono', anchor: v === 0 ? 'left' : 'center', color: css(P.bone, 0.6 * gridIn),
        });
      }
    }

    // 板：把「同一起点」这四个字讲成一句话
    plateKicker(type, lines, ctx, '同一把尺子', PLATE.x + 48, PLATE.y + 74, lt - 0.15, plateIn);
    type.writeLine('都从这一轮的开始算', PLATE.x + 48, PLATE.y + 158, {
      size: TYPE.body, weight: 700, color: css(P.ink, 0.92 * plateIn),
    });
    type.writeLine('二 · 新袋第一张', PLATE.x + 48, PLATE.y + 216, {
      size: TYPE.label, color: css(P.ink, 0.7 * plateIn),
    });
    type.writeLine('三 · 计数重置之后', PLATE.x + 48, PLATE.y + 252, {
      size: TYPE.label, color: css(P.ink, 0.7 * plateIn),
    });
    if (verdictIn > 0.01) {
      type.writeLine('三个数可以直接比', PLATE.x + 48, PLATE.y + 330, {
        size: TYPE.label, weight: 700, family: 'mono', tracking: 3,
        color: css(P.ink, 0.9 * verdictIn),
      });
    }

    boardText(type, ctx, { ...BOARD_STATE, alpha: plateIn });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.05, grain: 0.02 };
  },
});
