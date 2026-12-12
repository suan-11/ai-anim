// @ts-check
/**
 * S03 · 病灶① PPT 罚站 (density.static_span)
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, fillBox, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

export default {
  id: 's03_static',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const timerSec = lerp(0.0, 4.2, easeOutCubic(prog(lt, 0.2, 1.55)));
    const over = timerSec > 3.5;
    const ngK = prog(lt, 1.55, 2.05);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's03_static', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      // 标题
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, 'SYMPTOM 01', PALETTE.ember, 'rgba(255, 176, 32, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('病灶① · PPT 罚站', STAGE.x + 170, STAGE.y);
      c.restore();

      // 左 7 列：画中画静止幻灯片 + 加速计时器
      const pipX = STAGE.x;
      const pipY = STAGE.y + 74;
      const pipW = 980;
      const pipH = 516;
      drawCard(c, pipX, pipY, pipW, pipH, { fill: '#0E1319', border: over ? PALETTE.signal : PALETTE.graphite, accent: over ? PALETTE.signal : PALETTE.ember, alpha: enterK });

      c.save();
      c.globalAlpha = enterK;
      // 幻灯片假内容（静止不动）
      const sx = pipX + 48;
      const sy = pipY + 64;
      rrect(c, sx, sy, pipW - 96, pipH - 128, 10);
      c.fillStyle = '#141B24';
      c.fill();
      c.fillStyle = 'rgba(242,244,246,0.45)';
      fillBox(c, sx + 48, sy + 54, 420, 26);
      c.fillStyle = 'rgba(138,145,153,0.32)';
      fillBox(c, sx + 48, sy + 120, 680, 14);
      fillBox(c, sx + 48, sy + 160, 600, 14);
      fillBox(c, sx + 48, sy + 200, 640, 14);

      // 加速计时器读数
      const tColor = over ? PALETTE.signal : PALETTE.cyan;
      drawCard(c, pipX + pipW - 260, pipY + 26, 230, 88, { fill: 'rgba(11,13,16,0.92)', border: tColor });
      c.fillStyle = PALETTE.ash;
      c.font = '600 14px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.fillText('连续静止计时（加速）', pipX + pipW - 242, pipY + 40);
      c.fillStyle = tColor;
      c.font = '800 36px "JetBrains Mono", monospace';
      c.fillText(`${timerSec.toFixed(1)} s`, pipX + pipW - 242, pipY + 64);

      if (ngK > 0.01) {
        drawStamp(c, pipX + pipW * 0.5, pipY + pipH * 0.62, 'NG · STATIC', PALETTE.signal, ngK);
      }
      c.restore();

      // 右 5 列：诊断卡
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
      c.fillText('density.static_span', rx + 28, pipY + 78);

      c.fillStyle = PALETTE.bone;
      c.font = '700 34px "Noto Sans SC", sans-serif';
      c.fillText('画面连续静止过久', rx + 28, pipY + 118);

      drawCard(c, rx + 28, pipY + 190, rw - 56, 110, { fill: 'rgba(11,13,16,0.75)', border: PALETTE.graphite });
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "Noto Sans SC", sans-serif';
      c.fillText('触发阈值', rx + 46, pipY + 208);
      c.fillStyle = PALETTE.cyan;
      c.font = '700 26px "JetBrains Mono", monospace';
      c.fillText('连续近静止 > 3.5 s', rx + 46, pipY + 244);

      // 附带点出另外两个运动/密度病灶
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "Noto Sans SC", sans-serif';
      c.fillText('同类画面病灶一并拦截：', rx + 28, pipY + 340);
      drawPill(c, rx + 28, pipY + 378, 'motion.uniform_drift (CV < 0.30)', PALETTE.ash, 'rgba(255,255,255,0.04)', { h: 34, font: '600 16px "JetBrains Mono", monospace' });
      drawPill(c, rx + 28, pipY + 424, 'motion.crowded_area (> 33%)', PALETTE.ash, 'rgba(255,255,255,0.04)', { h: 34, font: '600 16px "JetBrains Mono", monospace' });
      c.restore();
    });
  },
};
