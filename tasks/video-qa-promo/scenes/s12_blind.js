// @ts-check
/**
 * S12 · 第五把刀 `review_blind`
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, fillBox, prog, renderFrameWithText, rrect,
} from './_stage.js';

const QUESTIONS = [
  ['question', '核心问题是否一眼看懂？'],
  ['causality', '因果转折是否真实成立？'],
  ['mapping', '视觉隐喻是否对准概念？'],
  ['conclusion', '结尾结论是否可核实？'],
];

export default {
  id: 's12_blind',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const unblindK = easeOutCubic(prog(lt, 2.2, 3.2));
    const sealK = prog(lt, 4.0, 4.6);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's12_blind', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, '05 · review_blind', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('两阶段隔离盲审 · 先盲看后揭盲', STAGE.x + 235, STAGE.y);
      c.restore();

      const bodyY = STAGE.y + 72;
      const bodyH = STAGE.h - 76;

      // 左栏：盲审打包产物
      const w1 = 480;
      drawCard(c, STAGE.x, bodyY, w1, bodyH, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.cyan, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x + 24, bodyY + 24, 'STAGE 1 · prepare', PALETTE.cyan, 'rgba(159,232,255,0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '700 22px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('opening_0_3s.jpg (6×1)', STAGE.x + 24, bodyY + 84);
      c.fillText('contact_sheet.jpg (4×3)', STAGE.x + 24, bodyY + 126);
      c.fillStyle = PALETTE.ash;
      c.font = '600 17px "JetBrains Mono", monospace';
      c.fillText('SHA-256 防篡改封存', STAGE.x + 24, bodyY + 172);

      // 4x3 缩略网格示意
      const gx = STAGE.x + 24;
      const gy = bodyY + 228;
      for (let r = 0; r < 3; r++) {
        for (let col = 0; col < 4; col++) {
          rrect(c, gx + col * 108, gy + r * 72, 98, 60, 6);
          c.fillStyle = '#18202B';
          c.fill();
          c.strokeStyle = PALETTE.graphite;
          c.lineWidth = 1;
          c.stroke();
        }
      }
      c.restore();

      // 中栏：隔离盲审员（脚本/FACTS 全打黑条）
      const x2 = STAGE.x + w1 + 32;
      const w2 = 460;
      drawCard(c, x2, bodyY, w2, bodyH, { fill: PALETTE.ink2, border: PALETTE.ember, accent: PALETTE.ember, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, x2 + 24, bodyY + 24, 'ISOLATED REVIEWER', PALETTE.ember, 'rgba(255,176,32,0.12)');

      // 简笔盲审员 + 黑条眼罩
      const cx = x2 + w2 / 2;
      const cy = bodyY + 148;
      c.strokeStyle = PALETTE.bone;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cx, cy, 42, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#000000';
      fillBox(c, cx - 36, cy - 12, 72, 20);
      c.strokeStyle = PALETTE.ember;
      c.lineWidth = 2;
      c.beginPath();
      c.rect(cx - 36, cy - 12, 72, 20);
      c.stroke();

      // 遮罩条：脚本、FACTS.md 黑条涂抹
      c.fillStyle = PALETTE.ash;
      c.font = '600 17px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.fillText('创作意图 / 脚本 / FACTS：', x2 + 28, bodyY + 232);
      c.fillStyle = '#050608';
      fillBox(c, x2 + 28, bodyY + 266, w2 - 56, 36);
      fillBox(c, x2 + 28, bodyY + 314, w2 - 56, 36);
      c.fillStyle = PALETTE.ember;
      c.font = '700 16px "JetBrains Mono", monospace';
      c.fillText('[REDACTED · 仅看两张图]', x2 + 44, bodyY + 274);

      c.fillStyle = PALETTE.bone;
      c.font = '600 18px "Noto Sans SC", sans-serif';
      c.fillText('盲看产出：blind.json', x2 + 28, bodyY + 390);
      c.restore();

      // 右栏：揭盲 verify + 四问打勾 + SEALED
      const x3 = x2 + w2 + 32;
      const w3 = STAGE.x + STAGE.w - x3;
      drawCard(c, x3, bodyY, w3, bodyH, { fill: PALETTE.ink2, border: unblindK > 0.3 ? PALETTE.acid : PALETTE.graphite, accent: PALETTE.acid, alpha: 0.4 + 0.6 * unblindK });
      c.save();
      c.globalAlpha *= 0.4 + 0.6 * unblindK;
      drawPill(c, x3 + 24, bodyY + 24, 'STAGE 2 · verify', PALETTE.acid, 'rgba(25,195,125,0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '700 24px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('揭盲核对叙事四问', x3 + 24, bodyY + 76);

      for (let i = 0; i < QUESTIONS.length; i++) {
        const qy = bodyY + 132 + i * 94;
        const ok = unblindK > (i + 1) * 0.2;
        rrect(c, x3 + 24, qy, w3 - 48, 76, 8);
        c.fillStyle = ok ? 'rgba(25,195,125,0.10)' : 'rgba(255,255,255,0.03)';
        c.fill();
        c.strokeStyle = ok ? PALETTE.acid : PALETTE.graphite;
        c.lineWidth = 1.3;
        c.stroke();

        c.fillStyle = PALETTE.cyan;
        c.font = '700 17px "JetBrains Mono", monospace';
        c.fillText(QUESTIONS[i][0], x3 + 42, qy + 14);
        c.fillStyle = PALETTE.bone;
        c.font = '500 17px "Noto Sans SC", sans-serif';
        c.fillText(QUESTIONS[i][1], x3 + 42, qy + 42);

        if (ok) {
          c.fillStyle = PALETTE.acid;
          c.font = '800 22px "JetBrains Mono", monospace';
          c.textAlign = 'right';
          c.fillText('✓', x3 + w3 - 42, qy + 26);
          c.textAlign = 'left';
        }
      }

      if (sealK > 0.01) {
        drawStamp(c, x3 + w3 - 115, bodyY + bodyH - 56, 'SEALED', PALETTE.acid, sealK);
      }
      c.restore();
    });
  },
};
