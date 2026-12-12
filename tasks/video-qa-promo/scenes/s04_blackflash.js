// @ts-check
/**
 * S04 · 病灶② 中段黑闪（自豁免伏笔）
 * 动态读取 timing.json 中 s04_blackflash 第 1 句结尾与第 2 句开头的中点，
 * 插入真实 0.52s 纯黑无字窗口（触发 blackdetect -> waivers.json 合规豁免）。
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, prog, renderFrameWithText,
} from './_stage.js';

const s04Row = timing.scenes.find((s) => s.id === 's04_blackflash');
const stretch = s04Row?.stretch ?? 1;
const l0EndLocal = s04Row?.lines?.[0] ? (s04Row.lines[0].offset + s04Row.lines[0].dur) : 1.75;
const l1StartLocal = s04Row?.lines?.[1] ? s04Row.lines[1].offset : l0EndLocal + 0.65;
const blackMidLocal = (l0EndLocal + l1StartLocal) / 2;
const blackA = blackMidLocal - 0.26;
const blackB = blackMidLocal + 0.26;

export default {
  id: 's04_blackflash',
  handlesTransition: true,
  render(ctx) {
    const { f, gl, text } = ctx;
    // 真实物理段内时间 f.lt 对齐旁白空档
    if (f.lt >= blackA && f.lt <= blackB) {
      gl.clear(ctx.out, [0, 0, 0]);
      text.clear();
      return { bloom: 0, grain: 0, vignette: 0 };
    }

    const lt = f.lt / stretch;
    const afterBlack = f.lt > blackB;
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const ngK = afterBlack ? prog(f.lt, blackB + 0.05, blackB + 0.50) : 0;

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's04_blackflash', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, 'SYMPTOM 02', PALETTE.ember, 'rgba(255, 176, 32, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('病灶② · 中段黑闪（自豁免演示）', STAGE.x + 170, STAGE.y);
      c.restore();

      const pipX = STAGE.x;
      const pipY = STAGE.y + 74;
      const pipW = 980;
      const pipH = 516;
      drawCard(c, pipX, pipY, pipW, pipH, {
        fill: '#0E1319',
        border: afterBlack ? PALETTE.signal : PALETTE.graphite,
        accent: afterBlack ? PALETTE.signal : PALETTE.cyan,
        alpha: enterK,
      });

      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.bone;
      c.font = '700 32px "Noto Sans SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(afterBlack ? '刚才 0.5s 为真实纯黑帧' : '正常播放中…', pipX + pipW / 2, pipY + pipH * 0.42);

      c.fillStyle = PALETTE.ash;
      c.font = '600 19px "JetBrains Mono", monospace';
      c.fillText(`blackdetect: ${blackA.toFixed(2)}s -> ${blackB.toFixed(2)}s (0.52s)`, pipX + pipW / 2, pipY + pipH * 0.56);

      if (ngK > 0.01) {
        drawStamp(c, pipX + pipW / 2, pipY + pipH * 0.78, 'NG · BLACK', PALETTE.signal, ngK);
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
      c.fillText('black.mid_film', rx + 28, pipY + 78);

      c.fillStyle = PALETTE.bone;
      c.font = '700 34px "Noto Sans SC", sans-serif';
      c.fillText('中段出现纯黑帧', rx + 28, pipY + 118);

      drawCard(c, rx + 28, pipY + 190, rw - 56, 118, { fill: 'rgba(11,13,16,0.75)', border: PALETTE.graphite });
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "Noto Sans SC", sans-serif';
      c.fillText('检测机制', rx + 46, pipY + 208);
      c.fillStyle = PALETTE.cyan;
      c.font = '700 21px "JetBrains Mono", monospace';
      c.fillText('blackdetect d=0.25 pix_th=0.10', rx + 46, pipY + 246);

      if (afterBlack) {
        drawPill(c, rx + 28, pipY + 344, '已记入 .video-qa/waivers.json', PALETTE.acid, 'rgba(25, 195, 125, 0.12)', {
          h: 38,
          font: '700 17px "JetBrains Mono", "Noto Sans SC", monospace',
        });
      }
      c.restore();
    });
  },
};
