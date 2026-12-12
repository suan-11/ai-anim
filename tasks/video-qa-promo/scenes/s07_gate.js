// @ts-check
/**
 * S07 · 转折：闸门落下
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, clamp01, drawCard, drawPill, drawTopRail,
  easeOutBack, easeOutCubic, fillBox, lerp, prog, renderFrameWithText,
} from './_stage.js';

const ENGINES = ['Remotion', 'HyperFrames', 'raea', 'Manim', 'Motion Canvas', 'FFmpeg / 扩散'];

export default {
  id: 's07_gate',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const zoomK = easeOutCubic(prog(lt, 0.0, 0.6));
    const scale = lerp(1.06, 1.0, zoomK);
    const gateK = easeOutBack(prog(lt, 0.9, 1.55));

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's07_gate', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.translate(STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2);
      c.scale(scale, scale);
      c.translate(-(STAGE.x + STAGE.w / 2), -(STAGE.y + STAGE.h / 2));
      c.globalAlpha = clamp01(zoomK * 1.5);

      // 左侧六大引擎队列
      for (let i = 0; i < ENGINES.length; i++) {
        const ey = STAGE.y + 36 + i * 96;
        drawCard(c, STAGE.x + 20, ey, 430, 72, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.cyan });
        c.fillStyle = PALETTE.bone;
        c.font = '700 24px "JetBrains Mono", "Noto Sans SC", sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(ENGINES[i], STAGE.x + 52, ey + 36);

        // 汇流箭头线
        c.strokeStyle = PALETTE.graphite;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(STAGE.x + 450, ey + 36);
        c.lineTo(STAGE.x + 860, STAGE.y + STAGE.h / 2);
        c.stroke();
      }

      // 中央红色金属交付闸门
      const gateX = STAGE.x + 860;
      const gateY = lerp(STAGE.y - 300, STAGE.y + 36, gateK);
      drawCard(c, gateX, gateY, 170, STAGE.h - 72, { fill: 'rgba(255, 59, 48, 0.14)', border: PALETTE.signal, borderWidth: 3 });
      c.fillStyle = PALETTE.signal;
      c.font = '800 34px "JetBrains Mono", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('GATE', gateX + 85, gateY + (STAGE.h - 72) / 2 - 20);
      c.font = '700 20px "Noto Sans SC", sans-serif';
      c.fillText('交付门禁', gateX + 85, gateY + (STAGE.h - 72) / 2 + 24);

      // 右侧结论面板
      const rx = gateX + 220;
      const rw = STAGE.x + STAGE.w - rx;
      drawCard(c, rx, STAGE.y + 150, rw, 350, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.signal });
      drawPill(c, rx + 36, STAGE.y + 188, 'ENGINE-AGNOSTIC', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 42px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('渲染器随便换', rx + 36, STAGE.y + 248);
      c.fillStyle = PALETTE.signal;
      c.fillText('门禁只有一道', rx + 36, STAGE.y + 312);

      c.fillStyle = PALETTE.ash;
      c.font = '500 20px "Noto Sans SC", sans-serif';
      c.fillText('5 个 MCP 工具 · 交付前统一把关', rx + 36, STAGE.y + 408);

      c.restore();
    });
  },
};
