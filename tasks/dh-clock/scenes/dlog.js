// @ts-check
/**
 * 06 · dlog —— 旁人只能一格一格试回去。
 *
 * 内部时间线（internal = 7）：
 *   0.2  钟面上圈出两个公开值 13 与 15
 *   3.0  右侧指数—余数对照表开始逐行填，扫描条往下走
 *   4.4  停在指数四那一行（余数十三），钟面同步点亮
 *
 * 事实：3ⁿ mod 17 的完整映射见素材包 data/group-order.csv（指数 0..16）。
 */
import { makeShot, withAlpha } from '../../../src/kit/index.js';
import { css, prog, sat, lerp } from '../../../src/core/util.js';
import { clockPoint, drawFace, drawFaceLabels, trail, drawPanel } from './_clock.js';

const CX = 520;
const CY = 560;
const R = 372;

/** 指数 → 余数（3 的幂 mod 17），从素材包 group-order.csv 的规律直接算。 */
const POWER = [1, 3, 9, 10, 13, 5, 15, 11, 16, 14, 8, 7, 4, 12, 2, 6, 1];

export default makeShot('dlog', {
  draw(ctx) {
    const { f, lines, text, type, comp, gl, P } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);

    const mark = prog(lt, 0.2, 1.0, 'outQuad');
    // 本例只枚举到指数 4：扫描不能先扫到 16 再倒回 4，也不能把没试过的行提前填满。
    const scan = prog(lt, 3.0, 5.45, 'linear');
    const stop = prog(lt, 5.45, 5.8, 'outQuad');
    const tested = Math.min(4, Math.floor(scan * 5 + 1e-9));

    lines.begin();
    drawFace(lines, ctx, { cx: CX, cy: CY, r: R, appear: 1 });
    drawPanel(lines, ctx, { x: 1020, y: 180, w: 830, h: 720 });
    // 两个公开值
    if (mark > 0) {
      for (const res of [13, 15]) {
        const p = clockPoint(res, CX, CY, R);
        lines.circle(p[0], p[1], 26, 2, withAlpha(P.signal, 0.8 * mark));
      }
    }
    // 查表命中的余数
    if (stop > 0) {
      const p = clockPoint(13, CX, CY, R);
      lines.fillCircle(p[0], p[1], 30 * stop, withAlpha(P.signal, 0.18 * stop));
      lines.circle(p[0], p[1], 24, 3, withAlpha(P.signal, stop));
    }
    // 表格的格线
    const tx = 1080;
    const tw = 660;
    const rowH = 34;
    const ty = 236;
    const filled = 1 + tested;
    lines.seg(tx, ty - 12, tx + tw, ty - 12, 2, withAlpha(P.ink, 0.42));
    // 只画出实际试过的五行；后面的空行不提前泄露答案。
    for (let i = 0; i < filled; i++) {
      const y = ty + i * rowH;
      lines.seg(tx, y + rowH - 12, tx + tw, y + rowH - 12, 1, withAlpha(P.ink, 0.18));
    }
    // 命中行：先铺一块浅底，红线从行外掠过，不再穿过数字。
    if (stop > 0.01) {
      lines.fillRect(tx - 10, ty + 4 * rowH - 9, tw + 20, rowH, withAlpha(P.ember, 0.16 * stop));
      lines.seg(tx - 10, ty + 4 * rowH - 9, tx - 10, ty + 5 * rowH - 9, 4, withAlpha(P.ember, 0.9 * stop));
    }
    if (scan > 0) {
      const row = tested;
      const cy = ty + row * rowH + rowH / 2;
      lines.seg(tx - 14, cy, tx + tw + 14, cy, 2.2, withAlpha(P.ember, 0.85 * (1 - 0.45 * stop)));
    }
    lines.flush(ctx.out);

    text.clear();
    drawFaceLabels(type, ctx, { cx: CX, cy: CY, r: R, appear: 1, skip: [13, 15] });

    // 左：被圈出的两个公开值
    if (mark > 0) {
      // 13 落在钟面最左缘，居中会扫出画幅：改成从刻度向外右对齐/左对齐。
      const l13 = clockPoint(13, CX, CY, R - 30);
      const l15 = clockPoint(15, CX, CY, R - 30);
      type.writeLine('公开 13', l13[0] + 12, l13[1] + 8, { anchor: 'left', size: 26, family: 'mono', color: css(P.bone, 0.8 * mark) });
      type.writeLine('公开 15', l15[0] + 12, l15[1] + 8, { anchor: 'left', size: 26, family: 'mono', color: css(P.bone, 0.8 * mark) });
    }

    // 右：表头
    type.writeLine('指数', tx, 212, { anchor: 'left', size: 22, family: 'mono', color: css(P.ink, 0.58) });
    type.writeLine('余数', tx + tw, 212, { anchor: 'right', size: 22, family: 'mono', color: css(P.ink, 0.58) });

    for (let i = 0; i < filled; i++) {
      const y = ty + i * rowH + 24;
      const hit = i === 4;
      const k = hit ? Math.max(0.35, stop) : sat(scan * 1.2);
      type.writeLine(String(i), tx + 8, y, { anchor: 'left', size: hit ? 30 : 24, family: 'mono', weight: hit ? 700 : 400, color: css(hit ? P.ember : P.ink, (hit ? 0.98 : 0.72) * k) });
      type.writeLine(String(POWER[i]), tx + tw - 8, y, { anchor: 'right', size: hit ? 30 : 24, family: 'mono', weight: hit ? 700 : 400, color: css(hit ? P.ember : P.ink, (hit ? 0.98 : 0.72) * k) });
    }

    if (stop > 0.02) {
      // 命中后把完整表作为背景填补右栏，明确「表是完整的，本例只试到 4」。
      for (let i = 5; i < POWER.length; i++) {
        const y = ty + i * rowH + 22;
        type.writeLine(String(i), tx + 18, y, { anchor: 'left', size: 18, family: 'mono', color: css(P.ink, 0.22 * stop) });
        type.writeLine(String(POWER[i]), tx + tw - 18, y, { anchor: 'right', size: 18, family: 'mono', color: css(P.ink, 0.22 * stop) });
      }
      type.writeLine('完整表 0–16 · 本例枚举到 4', tx, 828, { anchor: 'left', size: 26, color: css(P.ink, 0.76 * stop) });
      type.writeLine('13 ↔ 指数 4', tx, 880, { anchor: 'left', size: 52, family: 'mono', weight: 800, color: css(P.ember, stop) });
    }
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    return { bloom: 0.1, grain: 0.02 };
  },
});
