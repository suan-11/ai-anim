// @ts-check
/**
 * 03 · bag —— 固定袋：10 张里 2 张命中，袋内洗牌后无放回。
 *
 * 段内时间线（lt，internal = 13s）：
 *   0.55  两张命中卡亮成朱红（它们从一开始就在袋里，不是抽出来的）
 *   2.05  Fisher–Yates 的九次交换依次执行（每次 0.5s，沿弧线换位）
 *   7.75  洗好的袋从左往右开抽，十张逐张翻面；第 6、9 张是命中
 *  10.20  板上读数落到 0%（新袋起手的十连不中）
 *  11.40  托盘下补一排 16 个小格：跨袋最长仍有 16 次连续未中
 *
 * 交换序列与最终顺序全部取自 data/fisher-yates-steps.json（i/j 原样照抄，不自己编）。
 */
import { makeShot } from '../../../src/kit/index.js';
import { css, prog, lerp, sat } from '../../../src/core/util.js';
import { withAlpha } from '../../../src/kit/index.js';
import { CARD, PLATE, TYPE, cardRect, drawCard, drawPlate, plateKicker, boardLines, boardText } from './_spec.js';

/** data/fisher-yates-steps.json 的 steps[].i / .j（索引从 0 开始，共九步，最后一步 i=j） */
const STEPS = [[9, 3], [8, 1], [7, 5], [6, 2], [5, 0], [4, 3], [3, 1], [2, 0], [1, 1]];
/** final：M5 M3 M6 M7 M8 H1 M1 M4 H2 M2 —— 命中卡在 0 基的 5 与 8 */
const HIT_IDS = [0, 1];

const SW0 = 2.05;
const SW_DT = 0.55;
const SW_DUR = 0.5;
const OPEN0 = 7.75;
const OPEN_DT = 0.17;
const FLIP_DUR = 0.4;

export default makeShot('bag', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const plateIn = prog(lt, 0.05, 0.6, 'outQuad');
    const reveal = prog(lt, 0.55, 1.35, 'outQuad');
    const openIn = prog(lt, 10.15, 11.0, 'outQuad');
    const extra = prog(lt, 11.4, 12.6, 'outQuad');

    /* ---- 洗牌：从 steps 回放，位置是时间的纯函数 ---- */
    const at = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; // at[slot] = 卡 id
    const flight = new Map();                   // id → {x, y, lift}
    for (let n = 0; n < STEPS.length; n++) {
      const [i, j] = STEPS[n];
      if (i === j) continue;
      const t0 = SW0 + n * SW_DT;
      const p = prog(lt, t0, t0 + SW_DUR, 'inOutQuad');
      if (p <= 0) continue;
      const idA = at[i];
      const idB = at[j];
      if (p >= 1) {
        at[i] = idB;
        at[j] = idA;
        continue;
      }
      const A = cardRect(i);
      const B = cardRect(j);
      const arc = Math.sin(Math.PI * p) * 44;
      // 两张牌一上一下错开弧线：只用 lift 给 y 会跨行跳位，必须把目标 y 也插值。
      flight.set(idA, { x: lerp(A.x, B.x, p), y: lerp(A.y, B.y, p) - arc, lift: Math.sin(Math.PI * p) });
      flight.set(idB, { x: lerp(B.x, A.x, p), y: lerp(B.y, A.y, p) + arc, lift: Math.sin(Math.PI * p) });
    }
    const slotOf = new Array(10);
    for (let s = 0; s < 10; s++) slotOf[at[s]] = s;

    lines.begin();
    drawPlate(lines, ctx, { ...PLATE, alpha: plateIn });

    // 托盘
    lines.seg(CARD.x - 18, CARD.y + 2 * CARD.h + CARD.gap + 18,
      CARD.x + 5 * CARD.w + 4 * CARD.gap + 18, CARD.y + 2 * CARD.h + CARD.gap + 18,
      3, withAlpha(P.bone, 0.55 * plateIn));

    for (let id = 0; id < 10; id++) {
      const slot = slotOf[id];
      const base = cardRect(slot);
      const fl = flight.get(id);
      const x = fl ? fl.x : base.x;
      const y = fl ? fl.y : base.y;

      const isHit = HIT_IDS.includes(id);
      // 命中卡不是抽出来的：洗牌结束、开抽之前就把袋里的两张标红。
      // 未命中卡：到开抽时才翻面，翻面后是空卡。
      const tk = OPEN0 + slot * OPEN_DT;
      const k = prog(lt, tk, tk + FLIP_DUR, 'inOutQuad');
      const face = isHit ? (reveal > 0.35 ? 'hit' : 'back') : (k < 0.5 ? 'back' : 'miss');
      const lift = s2(fl && fl.lift);

      drawCard(lines, ctx, {
        ...base,
        x,
        y,
        face,
        flip: isHit ? 0 : k,
        alpha: 1,
        dim: lerp(0.82, 1, s2(1 - lift)),
      });

      // 交换途中：两张卡各自拖一根细线回到原位
      if (fl && fl.lift > 0.02) {
        const a = cardRect(slotOf[id]);
        lines.seg(a.x + a.w / 2, a.y + a.h / 2, x + base.w / 2, y + base.h / 2, 1.6,
          withAlpha(P.bone, 0.22 * fl.lift));
      }

      // 命中卡翻出来的那一下：一圈外扩的朱红框
      if (isHit) {
        const hk = prog(lt, tk, tk + 0.55, 'outQuad');
        if (hk > 0.02 && hk < 1) {
          const g = 6 + 26 * hk;
          lines.rect(x - g, y - g, base.w + g * 2, base.h + g * 2, 2.4,
            withAlpha(P.signal, 0.75 * (1 - hk)));
        }
      }
    }

    // 跨袋的 16 次连续未中：托盘下一排小格
    if (extra > 0.02) {
      for (let i = 0; i < 16; i++) {
        const k = sat((extra - i * 0.045) / 0.35);
        if (k <= 0.01) continue;
        lines.fillRect(CARD.x + i * 26, 840, 16 * k, 14, withAlpha(P.bone, 0.55 * k));
      }
    }
    // 袋里还剩几张：无放回的意思就是这一排小格越抽越少
    // ⚠ 必须在 lines.flush 之前画 —— 放到 text 段里就是「写了但没画」，画面不报错
    if (lt > 1.2) {
      const k = sat((lt - 1.2) / 0.5);
      const drawn = Math.max(0, Math.min(10, Math.floor((lt - OPEN0) / OPEN_DT) + 1));
      for (let i = 0; i < 10; i++) {
        const x = PLATE.x + 48 + i * 32;
        // 板底是深墨，小格必须用纸色画；描边比 4px 细就会被网点直接抹掉
        if (i >= drawn) lines.fillRect(x, 478, 24, 24, withAlpha(P.ink, 0.88 * k));
        else lines.rect(x, 478, 24, 24, 4, withAlpha(P.ink, 0.55 * k));
      }
    }
    const board = { active: 'bag', rows: { iid: 0.1073741824, bag: lt > 10.15 ? 0 : null }, alpha: plateIn };
    boardLines(lines, ctx, board);
    lines.flush(ctx.out);

    text.clear();
    plateKicker(type, lines, ctx, '固定袋', PLATE.x + 48, PLATE.y + 74, lt - 0.15, plateIn);
    type.writeLine('10 张 · 2 张命中', PLATE.x + 48, 400, {
      size: TYPE.body, weight: 700, color: css(P.ink, 0.9 * plateIn),
    });
    type.writeLine('袋内洗牌 · 无放回', PLATE.x + 48, 442, {
      size: TYPE.label, family: 'mono', tracking: 2, color: css(P.ink, 0.72 * plateIn),
    });


    // 洗牌进度：第 n 步 / 共 9 步
    const out = 1 - prog(lt, 10.0, 10.5, 'outQuad');
    if (out > 0.01 && lt > 1.6) {
      const n = Math.min(9, Math.max(1, Math.floor((lt - SW0) / SW_DT) + 1));
      const done = lt > SW0 + 8 * SW_DT + SW_DUR;
      const [si, sj] = STEPS[n - 1];
      // Fisher–Yates 的每一步都能读：i 位与 [0,i] 中抽到的 j 位交换；最后一步 i=j 是收尾。
      type.writeLine(done ? '洗好 · 开抽' : `第 ${n}/9 步 · ${si + 1}↔${sj + 1}`, PLATE.x + 48, 560, {
        size: TYPE.body, weight: 700, family: 'mono', color: css(P.ink, 0.9 * out),
      });
    }
    if (openIn > 0.01) {
      type.writeLine('0%', PLATE.x + 48, 668, {
        size: TYPE.hero, weight: 800, family: 'mono', color: css(P.ink, openIn),
      });
      type.writeLine('新袋起手 · 十连不中', PLATE.x + 48, 700, {
        size: TYPE.label, color: css(P.ink, 0.86 * openIn),
      });
    }
    if (extra > 0.3) {
      type.writeLine('跨袋最长 16 连不中', CARD.x + 436, 856, {
        size: TYPE.label, color: css(P.bone, 0.8 * extra),
      });
    }
    boardText(type, ctx, board);
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.05, grain: 0.02 };
  },
});

/** 平滑一下 0–1 的过渡量（换位时的 lift 可能落在区间外） */
function s2(x) {
  return x ? sat(x) : 0;
}
