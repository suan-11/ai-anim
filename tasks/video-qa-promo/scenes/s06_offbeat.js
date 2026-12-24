// @ts-check
/**
 * S06 · 病灶④ 切点不踩拍 (rhythm.off_beat)
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, fillBox, prog, renderFrameWithText,
} from './_stage.js';

export default {
  id: 's06_offbeat',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const diffK = easeOutCubic(prog(lt, 0.9, 1.8));
    const ngK = prog(lt, 2.0, 2.55);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's06_offbeat', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, 'SYMPTOM 04', PALETTE.ember, 'rgba(255, 176, 32, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('病灶④ · 切点不踩拍', STAGE.x + 170, STAGE.y);
      c.restore();

      const pipX = STAGE.x;
      const pipY = STAGE.y + 74;
      const pipW = 980;
      const pipH = 516;
      drawCard(c, pipX, pipY, pipW, pipH, { fill: '#0E1319', border: PALETTE.graphite, accent: PALETTE.ember, alpha: enterK });

      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('sample: paperfold.audio.remotion.draft.mp4 (README v0.3.0 实测)', pipX + 28, pipY + 24);

      // 画中画时间轴（6 个切点 vs 鼓点绿线）
      const ax = pipX + 56;
      const aw = pipW - 112;
      const beatY = pipY + 310;
      const cutY = pipY + 170;

      c.fillStyle = PALETTE.acid;
      c.font = '600 16px "Noto Sans SC", sans-serif';
      c.fillText('底鼓节拍网格 (103.46 BPM)', ax, beatY + 46);
      c.fillStyle = PALETTE.signal;
      c.fillText('视频硬切点 (scdet)', ax, cutY - 40);

      for (let i = 0; i < 6; i++) {
        const bx = ax + 60 + i * (aw - 120) / 5;
        const offsetPx = (i % 2 === 0 ? 1 : -1) * (32 + (i % 3) * 14) * diffK;
        const cx = bx + offsetPx;

        c.fillStyle = PALETTE.acid;
        fillBox(c, bx - 1.5, beatY - 40, 3, 72);

        c.fillStyle = PALETTE.signal;
        fillBox(c, cx - 2, cutY, 4, 72);

        if (diffK > 0.1) {
          c.strokeStyle = PALETTE.signal;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(bx, cutY + 86);
          c.lineTo(cx, cutY + 86);
          c.stroke();
        }
      }

      if (diffK > 0.3) {
        drawPill(c, pipX + pipW / 2 - 115, pipY + 245, '中位偏移 192.7 ms', PALETTE.signal, 'rgba(11,13,16,0.92)', {
          h: 36,
          font: '700 18px "JetBrains Mono", "Noto Sans SC", monospace',
        });
      }

      if (ngK > 0.01) {
        drawStamp(c, pipX + pipW * 0.5, pipY + 440, 'NG · OFF-BEAT', PALETTE.signal, ngK);
      }
      c.restore();

      const rx = pipX + pipW + 36;
      const rw = STAGE.x + STAGE.w - rx;
      drawCard(c, rx, pipY, rw, pipH, { fill: PALETTE.ink2, border: PALETTE.ember, accent: PALETTE.ember, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, rx + 28, pipY + 28, 'reflex', PALETTE.ember, 'rgba(255, 176, 32, 0.14)');
      c.fillStyle = PALETTE.ember;
      c.font = '700 22px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('rhythm.off_beat', rx + 28, pipY + 78);

      c.fillStyle = PALETTE.bone;
      c.font = '700 34px "Noto Sans SC", sans-serif';
      c.fillText('剪辑切点未踩拍', rx + 28, pipY + 118);

      drawCard(c, rx + 28, pipY + 190, rw - 56, 148, { fill: 'rgba(11,13,16,0.75)', border: PALETTE.graphite });
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "Noto Sans SC", sans-serif';
      c.fillText('触发条件', rx + 46, pipY + 208);
      c.fillStyle = PALETTE.cyan;
      c.font = '700 22px "JetBrains Mono", monospace';
      c.fillText('中位偏移 > 35 ms', rx + 46, pipY + 246);
      c.fillText('或 on-beat < 70%', rx + 46, pipY + 284);
      c.restore();
    });
  },
};
