// @ts-check
/**
 * S09 · 第二把刀 `qa_rhythm`
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, fillBox, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

export default {
  id: 's09_qa_rhythm',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const snapK = easeOutCubic(prog(lt, 1.8, 3.4));
    const passK = prog(lt, 4.0, 4.5);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's09_qa_rhythm', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, '02 · qa_rhythm', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('听底鼓起音 · 最小二乘节拍网格', STAGE.x + 210, STAGE.y);
      c.restore();

      const bodyY = STAGE.y + 72;
      const bodyH = STAGE.h - 76;
      drawCard(c, STAGE.x, bodyY, STAGE.w, bodyH, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.acid, alpha: enterK });

      c.save();
      c.globalAlpha = enterK;

      // 顶部实测数值条
      const offsetMs = lerp(192.7, 0.0, snapK);
      const onBeatPct = lerp(33, 100, snapK);
      drawPill(c, STAGE.x + 36, bodyY + 28, '样本: 103.46 BPM / 目标: 120.00 BPM', PALETTE.cyan, 'rgba(159, 232, 255, 0.08)');
      drawPill(c, STAGE.x + 560, bodyY + 28, `中位偏移: ${offsetMs.toFixed(1)} ms`, snapK > 0.85 ? PALETTE.acid : PALETTE.signal, 'rgba(255,255,255,0.05)');
      drawPill(c, STAGE.x + 880, bodyY + 28, `on-beat: ${Math.round(onBeatPct)}%`, snapK > 0.85 ? PALETTE.acid : PALETTE.ember, 'rgba(255,255,255,0.05)');

      // 中央波形 + 节拍网格 + 切点吸附
      const ax = STAGE.x + 70;
      const aw = STAGE.w - 140;
      const gridY = bodyY + 130;
      const gridH = 330;

      rrect(c, ax, gridY, aw, gridH, 12);
      c.fillStyle = '#0D1117';
      c.fill();

      for (let i = 0; i < 8; i++) {
        const bx = ax + 90 + i * (aw - 180) / 7;
        // 底鼓绿线
        c.fillStyle = PALETTE.acid;
        fillBox(c, bx - 1.5, gridY + 20, 3, gridH - 40);

        // 切点（从偏离状态吸附回 bx）
        const startOffset = (i % 2 === 0 ? 1 : -1) * (46 + (i % 3) * 16);
        const cx = bx + startOffset * (1 - snapK);
        c.fillStyle = snapK > 0.9 ? PALETTE.cyan : PALETTE.signal;
        fillBox(c, cx - 3, gridY + 46, 6, 92);

        // 底鼓脉冲柱
        const pulse = 36 + 28 * Math.abs(Math.sin(lt * 4 + i));
        c.fillStyle = 'rgba(25, 195, 125, 0.45)';
        fillBox(c, bx - 8, gridY + gridH - 36 - pulse, 16, pulse);
      }

      c.fillStyle = PALETTE.ash;
      c.font = '600 18px "JetBrains Mono", "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('支持：--timeline (scenes.json / index.html / timing.json) 或 FFmpeg scdet 自动提取硬切', STAGE.x + 70, bodyY + 492);

      if (passK > 0.01) {
        drawStamp(c, STAGE.x + STAGE.w - 135, bodyY + bodyH - 64, '0.0 ms PASS', PALETTE.acid, passK);
      }
      c.restore();
    });
  },
};
