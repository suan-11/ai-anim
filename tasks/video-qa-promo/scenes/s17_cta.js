// @ts-check
/**
 * S17 · CTA 终卡
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawTopRail,
  easeOutCubic, prog, renderFrameWithText, rrect,
} from './_stage.js';

export default {
  id: 's17_cta',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const slot = ctx.params?.slot ?? 7.5;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.45));
    const fadeOut = prog(f.lt, slot - 0.5, slot);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's17_cta', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK * (1 - fadeOut);

      // 中央主卡（底部严格止步于 y <= 844）
      drawCard(c, STAGE.x + 140, STAGE.y + 32, STAGE.w - 280, STAGE.h - 64, {
        fill: PALETTE.ink2,
        border: PALETTE.graphite,
        accent: PALETTE.acid,
      });

      // 并排 NG / PASS 徽标
      drawPill(c, STAGE.x + 690, STAGE.y + 84, 'NG 拦截废片', PALETTE.signal, 'rgba(255,59,48,0.14)', {
        h: 36,
        font: '700 18px "JetBrains Mono", "Noto Sans SC", sans-serif',
      });
      drawPill(c, STAGE.x + 870, STAGE.y + 84, 'PASS 放行好片', PALETTE.acid, 'rgba(25,195,125,0.14)', {
        h: 36,
        font: '700 18px "JetBrains Mono", "Noto Sans SC", sans-serif',
      });

      // 主口号
      c.fillStyle = PALETTE.bone;
      c.font = '800 58px "Noto Sans SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.fillText('卡住废片，放行好片。', STAGE.x + STAGE.w / 2, STAGE.y + 150);

      // 三行接入命令
      const cmds = [
        'npx @suan-11/video-qa-mcp',
        'claude mcp add video-qa -- npx -y @suan-11/video-qa-mcp',
        'github.com/suan-11/video-qa-mcp',
      ];
      for (let i = 0; i < cmds.length; i++) {
        const cy = STAGE.y + 236 + i * 70;
        rrect(c, STAGE.x + 280, cy, STAGE.w - 560, 54, 10);
        c.fillStyle = '#0B0E14';
        c.fill();
        c.strokeStyle = i === 0 ? PALETTE.acid : PALETTE.graphite;
        c.lineWidth = 1.4;
        c.stroke();

        c.fillStyle = PALETTE.cyan;
        c.font = '700 22px "JetBrains Mono", monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(cmds[i], STAGE.x + STAGE.w / 2, cy + 27);
      }

      // 底部元信息
      c.fillStyle = PALETTE.ash;
      c.font = '600 19px "JetBrains Mono", "Noto Sans SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.fillText('MIT · v0.3.0 · 59.8 kB · 零第三方依赖', STAGE.x + STAGE.w / 2, STAGE.y + 472);

      c.restore();
    }, { fade: fadeOut });
  },
};
