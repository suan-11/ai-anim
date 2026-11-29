// @ts-check
/**
 * 06 · close —— 十张卡收成一列、再收成一块板，板上只剩 20%。
 *
 * 段内时间线（lt，internal = 8s）：
 *   0.15  十张卡离开卡位，向中间收成一列窄卡
 *   1.50  卡片逐张熄掉
 *   2.20  深墨板从右栏移到画面中间并放大（板是整片唯一没有换过的东西）
 *   3.20  板上读数从 0 滚到 20%（旁白「两成没变，变的是规则」）
 *   4.60  一条朱红细线在板上慢慢扫过，三条规则名依次亮起
 */
import { makeShot } from '../../../src/kit/index.js';
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';
import { PLATE, TYPE, cardRect, drawCard, drawPlate, plateKicker } from './_spec.js';

/** 收尾的板放大到 960×500（占画面 23.1%），否则收尾只剩「一块空板 + 一句口号」 */
const TO = { x: 480, y: 280, w: 960, h: 500 };
/** 三列结局：规则名 + 读数，一一对齐；数值同 compare 段（本轮起点口径） */
const COLS = [
  { at: 5.30, s: '独立抽取', v: 10.74 },
  { at: 6.15, s: '固定袋', v: 0, tag: '不可能' },
  { at: 7.00, s: '线性 PRD', v: 1.95 },
];

export default makeShot('close', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const morph = prog(lt, 2.2, 3.3, 'inOutQuad');
    // 旁白在段内约 0.6s 说「两成没变」、1.8s 说「变的是规则」：读数必须同步到位，
    // 三列证据在 2.8–5.8s 依次点亮，片尾仍留约 3.8s 给读者看三个数。
    const roll = prog(lt, 0.6, 1.8, 'outQuad');
    const sweep = prog(lt, 2.8, 5.8, 'inOutQuad');

    const plate = {
      x: lerp(PLATE.x, TO.x, morph),
      y: lerp(PLATE.y, TO.y, morph),
      w: lerp(PLATE.w, TO.w, morph),
      h: lerp(PLATE.h, TO.h, morph),
    };
    const fade = 1 - prog(lt, 2.3, 3.0, 'inOutQuad');

    lines.begin();
    drawPlate(lines, ctx, { ...plate, alpha: 1 });

    // 收拢中的十张卡
    if (fade > 0.01) {
      for (let i = 0; i < 10; i++) {
        const r = cardRect(i);
        const p = prog(lt, 0.15 + i * 0.04, 1.35 + i * 0.04, 'inOutQuad');
        const a = fade * (1 - prog(lt, 1.5 + i * 0.055, 2.15 + i * 0.055, 'inOutQuad'));
        if (a <= 0.01) continue;
        drawCard(lines, ctx, {
          x: lerp(r.x, 628, p),
          y: lerp(r.y, 316 + i * 40, p),
          w: lerp(r.w, 196, p),
          h: lerp(r.h, 120, p),
          face: 'miss',
          flip: 0,
          alpha: a,
          dim: lerp(1, 0.55, p),
        });
      }
    }

    // 板上朱红扫线：从左往右长，扫到哪一列，哪一列的读数就落地
    const x0 = plate.x + 48;
    const x1 = plate.x + plate.w - 48;
    lines.seg(x0, plate.y + 372, x0, plate.y + 372, 3.2, withAlpha(P.signal, 0.85));
    if (sweep > 0.001) {
      lines.seg(x0, plate.y + 372, lerp(x0, x1, sweep), plate.y + 372, 3.2, withAlpha(P.signal, 0.85));
    }
    COLS.forEach((c, i) => {
      const k = sat((sweep - i * 0.26) / 0.28);
      if (k <= 0.02) return;
      const cx = x0 + i * ((x1 - x0) / 3);
      lines.seg(cx, plate.y + 360, cx, plate.y + 378, 2.6, withAlpha(P.signal, 0.9 * k));
    });
    lines.flush(ctx.out);

    text.clear();
    plateKicker(type, lines, ctx, '命中率', plate.x + 48, plate.y + 76, lt - 2.6, 1);
    type.writeLine(`${Math.round(lerp(0, 20, roll))}%`, plate.x + 48, plate.y + 232, {
      size: TYPE.hero, weight: 800, family: 'mono', color: css(P.ink, 1),
    });
    type.writeLine('变的是规则', plate.x + 48, plate.y + 300, {
      size: TYPE.body, weight: 700, color: css(P.ink, 0.9 * sat((roll - 0.6) / 0.4)),
    });

    // 三列结局：读数在上、规则名在下（这是「规则到底差多少」的证据，不是口号）
    COLS.forEach((c, i) => {
      const k = sat((sweep - i * 0.26) / 0.28);
      if (k <= 0.02) return;
      const cx = x0 + i * ((x1 - x0) / 3);
      type.writeLine(`${c.v.toFixed(2)}%`, cx, plate.y + 428, {
        size: 46, weight: 800, family: 'mono', color: css(P.ink, 0.95 * k),
      });
      type.writeLine(c.tag ? `${c.s} · ${c.tag}` : c.s, cx, plate.y + 466, {
        size: TYPE.label, weight: 700, color: css(P.ink, 0.72 * k),
      });
    });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.05, grain: 0.02 };
  },
});
