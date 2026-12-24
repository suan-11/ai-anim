// @ts-check
/**
 * S10 · 第三把刀 `qa_captions`
 * 左栏严格列 8 类格式（.srt/.vtt 合并）；右栏 300-3400Hz 语音频带对齐演示。
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, fillBox, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

const FORMATS = [
  '.srt / .vtt',
  '.ass / .ssa',
  '@remotion/captions',
  'raea words.json',
  'transcribe --json',
  'Whisper JSON',
  'Deepgram JSON',
  'narration.json',
];

export default {
  id: 's10_qa_captions',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const fixK = easeOutCubic(prog(lt, 2.0, 3.6));
    const passK = prog(lt, 4.0, 4.5);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's10_qa_captions', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, '03 · qa_captions', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('8 类格式解析 · 300–3400Hz 音画对位', STAGE.x + 235, STAGE.y);
      c.restore();

      const bodyY = STAGE.y + 72;
      const bodyH = STAGE.h - 76;

      // 左栏：8 种字幕与词点格式
      const leftW = 540;
      drawCard(c, STAGE.x, bodyY, leftW, bodyH, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.cyan, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.ash;
      c.font = '600 17px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('原生支持 8 种字幕 / 词点格式', STAGE.x + 26, bodyY + 24);

      for (let i = 0; i < FORMATS.length; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const fx = STAGE.x + 26 + col * 248;
        const fy = bodyY + 68 + row * 106;
        drawCard(c, fx, fy, 232, 86, { fill: '#0E1319', border: PALETTE.graphite, accent: PALETTE.cyan });
        c.fillStyle = PALETTE.cyan;
        c.font = '700 18px "JetBrains Mono", monospace';
        c.textBaseline = 'middle';
        c.fillText(FORMATS[i], fx + 16, fy + 43);
      }
      c.restore();

      // 右栏：300-3400Hz 语音频带对齐轨道
      const rx = STAGE.x + leftW + 36;
      const rw = STAGE.x + STAGE.w - rx;
      drawCard(c, rx, bodyY, rw, bodyH, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.acid, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, rx + 28, bodyY + 24, '300–3400 Hz 语音频带包络', PALETTE.acid, 'rgba(25, 195, 125, 0.12)');
      drawPill(c, rx + 360, bodyY + 24, '加权 CPS ≤ 25', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');

      // 语音频带绿带
      const bandY = bodyY + 130;
      rrect(c, rx + 28, bandY, rw - 56, 120, 10);
      c.fillStyle = 'rgba(25, 195, 125, 0.12)';
      c.fill();
      c.strokeStyle = PALETTE.acid;
      c.lineWidth = 1.5;
      c.stroke();

      // 3 段语音块
      const speechBlocks = [
        [rx + 60, 210],
        [rx + 360, 250],
        [rx + 700, 260],
      ];
      for (const [bx, bw] of speechBlocks) {
        c.fillStyle = 'rgba(25, 195, 125, 0.45)';
        fillBox(c, bx, bandY + 28, bw, 64);
      }

      // 字幕轨道（带一条 silent_cue 拉齐到语音块）
      const cueY = bodyY + 300;
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "Noto Sans SC", sans-serif';
      c.fillText('字幕 Cue 轨', rx + 28, cueY - 26);

      // 正常 cue 1
      drawCard(c, rx + 60, cueY, 210, 56, { fill: 'rgba(159,232,255,0.14)', border: PALETTE.cyan });
      // 问题 silent_cue 移动对齐到第 2 段语音
      const badX = lerp(rx + 285, rx + 360, fixK);
      drawCard(c, badX, cueY, 240, 56, {
        fill: fixK > 0.85 ? 'rgba(25,195,125,0.16)' : 'rgba(255,59,48,0.18)',
        border: fixK > 0.85 ? PALETTE.acid : PALETTE.signal,
      });
      c.fillStyle = fixK > 0.85 ? PALETTE.acid : PALETTE.signal;
      c.font = '700 16px "JetBrains Mono", monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(fixK > 0.85 ? 'ALIGNED ✓' : 'silent_cue', badX + 120, cueY + 28);

      // 问题 unsubtitled_speech 补齐第 3 段
      if (fixK > 0.3) {
        drawCard(c, rx + 700, cueY, 260, 56, {
          fill: fixK > 0.85 ? 'rgba(25,195,125,0.16)' : 'rgba(255,176,32,0.18)',
          border: fixK > 0.85 ? PALETTE.acid : PALETTE.ember,
          alpha: fixK,
        });
        c.fillStyle = fixK > 0.85 ? PALETTE.acid : PALETTE.ember;
        c.fillText(fixK > 0.85 ? 'CAPTIONS OK ✓' : 'unsubtitled_speech', rx + 830, cueY + 28);
      }

      c.textAlign = 'left';
      c.fillStyle = PALETTE.ash;
      c.font = '500 18px "Noto Sans SC", sans-serif';
      c.fillText('最小 cue ≥ 0.4s · 重叠 / 越界 / 静音 cue / 漏字幕语音全检出', rx + 28, bodyY + 428);

      if (passK > 0.01) {
        drawStamp(c, rx + rw - 125, bodyY + bodyH - 60, 'PASS', PALETTE.acid, passK);
      }
      c.restore();
    });
  },
};
