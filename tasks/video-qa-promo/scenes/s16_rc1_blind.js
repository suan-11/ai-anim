// @ts-check
/**
 * S16 · RC1 隔离盲审实录
 * 展示真实 RC1 opening_0_3s.jpg + contact_sheet.jpg + blind.json 便签 + 叙事四问。
 */
import timing from '../audio/timing.mjs';
import { RC1_DATA } from '../rc1-data.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, prog, renderFrameWithText, rrect,
} from './_stage.js';

function loadImage(url) {
  return new Promise((resolve) => {
    if (!url || typeof Image === 'undefined') { resolve(null); return; }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export default {
  id: 's16_rc1_blind',
  handlesTransition: true,
  async setup() {
    this.openImg = await loadImage(RC1_DATA.openingStripUrl);
    this.sheetImg = await loadImage(RC1_DATA.contactSheetUrl);
  },
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.4));
    const sealK = prog(lt, 4.1, 4.7);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's16_rc1_blind', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, 'RC1 BLIND REVIEW', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('隔离盲审真实凭证（Candidate: promo-rc1.mp4）', STAGE.x + 235, STAGE.y);
      c.restore();

      const bodyY = STAGE.y + 72;
      const bodyH = STAGE.h - 76;

      // 左栏：真实接触表
      const leftW = 860;
      drawCard(c, STAGE.x, bodyY, leftW, bodyH, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.cyan, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;

      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText(`opening_0_3s.jpg (6×1) · requestId: ${RC1_DATA.blindRequestId}`, STAGE.x + 24, bodyY + 18);

      const stripY = bodyY + 46;
      const stripH = 104;
      rrect(c, STAGE.x + 24, stripY, leftW - 48, stripH, 8);
      c.fillStyle = '#0B0E14';
      c.fill();
      if (this.openImg && typeof c.drawImage === 'function') {
        c.drawImage(this.openImg, STAGE.x + 24, stripY, leftW - 48, stripH);
      }

      c.fillStyle = PALETTE.ash;
      c.fillText('contact_sheet.jpg (4×3)', STAGE.x + 24, bodyY + 166);
      const sheetY = bodyY + 194;
      const sheetH = bodyH - 216;
      rrect(c, STAGE.x + 24, sheetY, leftW - 48, sheetH, 8);
      c.fillStyle = '#0B0E14';
      c.fill();
      if (this.sheetImg && typeof c.drawImage === 'function') {
        c.drawImage(this.sheetImg, STAGE.x + 24, sheetY, leftW - 48, sheetH);
      }
      c.restore();

      // 右栏：blind.json 便签 + 叙事四问 + Release 说明
      const rx = STAGE.x + leftW + 32;
      const rw = STAGE.x + STAGE.w - rx;
      drawCard(c, rx, bodyY, rw, bodyH, { fill: PALETTE.ink2, border: PALETTE.acid, accent: PALETTE.acid, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, rx + 24, bodyY + 22, 'blind.json + result.json', PALETTE.acid, 'rgba(25,195,125,0.12)');

      c.fillStyle = PALETTE.ash;
      c.font = '600 15px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('impression:', rx + 24, bodyY + 74);

      c.fillStyle = PALETTE.bone;
      c.font = '500 18px "Noto Sans SC", sans-serif';
      const imp = String(RC1_DATA.blindImpression || '');
      const line1 = imp.slice(0, 34);
      const line2 = imp.slice(34, 68);
      c.fillText(line1, rx + 24, bodyY + 100);
      if (line2) c.fillText(line2, rx + 24, bodyY + 128);

      c.fillStyle = PALETTE.cyan;
      c.font = '600 16px "Noto Sans SC", sans-serif';
      c.fillText(`首3秒清晰度: ${String(RC1_DATA.blindHookClarity || '').slice(0, 30)}`, rx + 24, bodyY + 172);

      // 叙事四问 2×2 绿勾卡
      const qs = [
        ['question', RC1_DATA.blindChecks?.question],
        ['causality', RC1_DATA.blindChecks?.causality],
        ['mapping', RC1_DATA.blindChecks?.mapping],
        ['conclusion', RC1_DATA.blindChecks?.conclusion],
      ];
      for (let i = 0; i < qs.length; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const qx = rx + 24 + col * ((rw - 64) / 2 + 16);
        const qy = bodyY + 224 + row * 74;
        const qw = (rw - 64) / 2;
        rrect(c, qx, qy, qw, 58, 8);
        c.fillStyle = 'rgba(25,195,125,0.10)';
        c.fill();
        c.strokeStyle = PALETTE.acid;
        c.lineWidth = 1.3;
        c.stroke();
        c.fillStyle = PALETTE.bone;
        c.font = '700 18px "JetBrains Mono", monospace';
        c.textBaseline = 'middle';
        c.fillText(`${qs[i][0]}  ${qs[i][1] ? '✓' : '✕'}`, qx + 18, qy + 29);
      }

      c.fillStyle = PALETTE.ash;
      c.font = '500 16px "Noto Sans SC", sans-serif';
      c.textBaseline = 'top';
      c.fillText('Final 成片已复跑 gate 通过，双报告附于 GitHub Release', rx + 24, bodyY + 394);

      if (sealK > 0.01) {
        drawStamp(c, rx + rw - 115, bodyY + bodyH - 56, 'SEALED', PALETTE.acid, sealK);
      }
      c.restore();
    });
  },
};
