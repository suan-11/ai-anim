// @ts-check
/**
 * 01 · hook —— 十张卡一张张翻过来，全是空的。
 *
 * 段内时间线（lt，internal = 7s）：
 *   0.32  第 1 张开始翻，每 0.19s 一张，2.9s 十张全翻完
 *   3.15  板上读数从 0 滚到 10.74%（旁白「这不一定是运气差」在这里）
 *   4.55  一道朱红短线从卡位右缘接到板上，把「十张」与「一个数」连起来
 *
 * 十张卡都是「未中」：空卡（纸色面 + 中间一道抹掉的横线），
 * 命中卡在整片里只有 bag 一段出现两次，所以这里的全空是视觉上的定调。
 */
import { makeShot } from '../../../src/kit/index.js';
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';
import { CARD, PLATE, TYPE, cardRect, drawCard, drawPlate, plateKicker, pct, boardLines, boardText } from './_spec.js';

const FLIP0 = 0.32;
const FLIP_DT = 0.19;
const FLIP_DUR = 0.32;
const TARGET = 0.1073741824; // (1 - 0.2)^10，data/summary.json → rates[2].iid.miss10

export default makeShot('hook', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const plateIn = prog(lt, 0.05, 0.65, 'outQuad');
    const roll = prog(lt, 3.15, 4.35, 'outQuad');
    const dimK = prog(lt, 3.0, 4.2, 'outQuad');
    const link = prog(lt, 4.55, 5.5, 'inOutQuad');
    // 记分板：这一行（规则一）随读数落定一起填上，剩下两行空着 —— 这就是全片的目录
    const boardIn = prog(lt, 4.2, 5.1, 'outQuad');

    lines.begin();
    drawPlate(lines, ctx, { ...PLATE, alpha: plateIn });

    // 十张卡：全部未中
    for (let i = 0; i < 10; i++) {
      const r = cardRect(i);
      const t0 = FLIP0 + i * FLIP_DT;
      const k = prog(lt, t0, t0 + FLIP_DUR, 'inOutQuad');
      drawCard(lines, ctx, {
        ...r,
        face: k < 0.5 ? 'back' : 'miss',
        flip: k,
        dim: lerp(1, 0.72, dimK),
      });
    }

    // 托盘底线
    lines.seg(CARD.x - 18, CARD.y + 2 * CARD.h + CARD.gap + 18,
      CARD.x + 5 * CARD.w + 4 * CARD.gap + 18, CARD.y + 2 * CARD.h + CARD.gap + 18,
      3, withAlpha(P.bone, 0.55 * plateIn));

    // 卡位 → 读数板：一根折线引线（40px 的直连读起来像一道污迹，所以绕到读数的高度再进板）
    if (link > 0.01) {
      const y0 = CARD.y + CARD.h + CARD.gap * 0.5;
      const y1 = PLATE.y + 190;
      const k = sat(link * 1.4);
      const pts = [
        [1138, y0],
        [lerp(1138, 1166, k), y0],
        [1166, lerp(y0, y1, sat((link - 0.25) / 0.5))],
        [lerp(1166, PLATE.x + 2, sat((link - 0.7) / 0.3)), lerp(y0, y1, sat((link - 0.25) / 0.5))],
      ];
      lines.polyline(pts, 2.4, withAlpha(P.signal, 0.85));
      lines.fillCircle(1166, y1, 5, withAlpha(P.signal, 0.9 * sat((link - 0.9) / 0.1)));
    }
    if (boardIn > 0.01) boardLines(lines, ctx, { active: 'iid', rows: { iid: TARGET }, alpha: boardIn });
    lines.flush(ctx.out);

    text.clear();
    plateKicker(type, lines, ctx, '十连不中', PLATE.x + 48, PLATE.y + 74, lt - 0.2, plateIn);
    type.writeLine(pct(TARGET * sat(roll), 2), PLATE.x + 48, PLATE.y + 228, {
      size: TYPE.hero, weight: 800, family: 'mono', color: css(P.ink, plateIn),
    });
    type.writeLine('独立抽取 · 长期命中率 20%', PLATE.x + 48, PLATE.y + 306, {
      size: TYPE.body, weight: 700, color: css(P.ink, 0.88 * plateIn),
    });
    type.writeLine('0.8¹⁰ ≈ 10.74%', PLATE.x + 48, PLATE.y + 366, {
      size: TYPE.label, family: 'mono', tracking: 2, color: css(P.ink, 0.8 * plateIn),
    });
    if (boardIn > 0.01) boardText(type, ctx, { active: 'iid', rows: { iid: TARGET }, alpha: boardIn });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.06, grain: 0.02 };
  },
});
