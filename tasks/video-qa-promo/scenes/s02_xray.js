// @ts-check
/**
 * S02 · X 光扫描
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, clamp01, drawCard, drawPill, drawTopRail,
  easeOutCubic, fillBox, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

export default {
  id: 's02_xray',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.45));
    const scanK = easeOutCubic(prog(lt, 1.5, 2.7));
    const cardK = easeOutCubic(prog(lt, 2.5, 3.2));

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's02_xray', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      // 标题
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, 'X-RAY SCAN', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('出厂前透视扫描', STAGE.x + 165, STAGE.y);
      c.restore();

      // 左 7 列：画中画 before 样片
      const pipX = STAGE.x;
      const pipY = STAGE.y + 74;
      const pipW = 980;
      const pipH = 516;
      drawCard(c, pipX, pipY, pipW, pipH, { fill: '#0C1118', border: PALETTE.graphite, accent: PALETTE.cyan, alpha: enterK });

      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('sample: before_draft.mp4 · 画中画演示', pipX + 24, pipY + 26);

      // 画中画内页
      const vx = pipX + 24;
      const vy = pipY + 52;
      const vw = pipW - 48;
      const vh = pipH - 76;
      rrect(c, vx, vy, vw, vh, 10);
      c.fillStyle = '#0D2229';
      c.fill();

      // 样片虚假完美内容
      c.fillStyle = PALETTE.bone;
      c.font = '700 34px "Noto Sans SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('AI Render Engine v2', vx + vw / 2, vy + vh * 0.36);

      // 样片底部字幕条
      rrect(c, vx + 80, vy + vh - 86, vw - 160, 52, 8);
      c.fillStyle = 'rgba(0,0,0,0.65)';
      c.fill();
      c.fillStyle = PALETTE.bone;
      c.font = '600 22px "JetBrains Mono", sans-serif';
      c.fillText('Our engine is 99% faster in every benchmark!', vx + vw / 2, vy + vh - 60);

      // X 光扫描线 + 扫过的骨架红框
      const scanX = lerp(vx, vx + vw, scanK);
      if (scanK > 0.02) {
        // 匀速漂移红虚线标注
        if (scanX > vx + vw * 0.25) {
          c.strokeStyle = PALETTE.signal;
          c.lineWidth = 2.5;
          c.beginPath();
          c.moveTo(vx + 60, vy + 95);
          c.lineTo(Math.min(scanX - 10, vx + vw - 60), vy + 95);
          c.stroke();
          drawPill(c, vx + 60, vy + 55, '匀速慢漂 CV < 0.30', PALETTE.signal, 'rgba(11,13,16,0.9)', { h: 28, px: 10, font: '700 15px "JetBrains Mono", "Noto Sans SC", sans-serif' });
        }
        // 99% 红框问号
        if (scanX > vx + vw * 0.48) {
          c.strokeStyle = PALETTE.signal;
          c.lineWidth = 2.5;
          c.beginPath();
          c.rect(vx + 285, vy + vh - 82, 74, 44);
          c.stroke();
          drawPill(c, vx + 285, vy + vh - 122, '99% ?', PALETTE.signal, 'rgba(11,13,16,0.92)', { h: 28, px: 10, font: '700 16px "JetBrains Mono", sans-serif' });
        }

        // 竖直扫描光束
        c.fillStyle = PALETTE.cyan;
        fillBox(c, scanX - 2, vy, 4, vh);
      }
      c.restore();

      // 右 5 列：待机诊断卡
      const rx = pipX + pipW + 36;
      const rw = STAGE.x + STAGE.w - rx;
      drawCard(c, rx, pipY, rw, pipH, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.ember, alpha: 0.35 + 0.65 * cardK });
      c.save();
      c.globalAlpha = 0.35 + 0.65 * cardK;
      drawPill(c, rx + 28, pipY + 28, 'DIAGNOSIS CARD', PALETTE.ember, 'rgba(255, 176, 32, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '700 32px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('正在体检…', rx + 28, pipY + 86);

      const items = ['画面静止 / 黑闪', '运动节奏 / 变化面积', '字幕音画 / 事实数字'];
      for (let i = 0; i < items.length; i++) {
        const iy = pipY + 170 + i * 92;
        rrect(c, rx + 28, iy, rw - 56, 68, 10);
        c.fillStyle = 'rgba(255,255,255,0.03)';
        c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = PALETTE.graphite;
        c.stroke();
        c.fillStyle = PALETTE.ash;
        c.font = '600 20px "Noto Sans SC", sans-serif';
        c.textBaseline = 'middle';
        c.fillText(items[i], rx + 48, iy + 34);
        c.fillStyle = PALETTE.ember;
        c.textAlign = 'right';
        c.font = '700 18px "JetBrains Mono", monospace';
        c.fillText('SCANNING', rx + rw - 48, iy + 34);
        c.textAlign = 'left';
      }
      c.restore();
    });
  },
};
