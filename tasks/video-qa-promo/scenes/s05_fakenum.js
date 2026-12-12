// @ts-check
/**
 * S05 · 病灶③ 编造数字 (facts.unverified_number)
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

export default {
  id: 's05_fakenum',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const flyK = prog(lt, 0.9, 1.8);
    const bounceK = prog(lt, 1.8, 2.5);
    const ngK = prog(lt, 2.1, 2.65);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's05_fakenum', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, 'SYMPTOM 03', PALETTE.ember, 'rgba(255, 176, 32, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('病灶③ · 字幕编造数字', STAGE.x + 170, STAGE.y);
      c.restore();

      const pipX = STAGE.x;
      const pipY = STAGE.y + 74;
      const pipW = 920;
      const pipH = 516;
      drawCard(c, pipX, pipY, pipW, pipH, { fill: '#0E1319', border: PALETTE.graphite, accent: PALETTE.signal, alpha: enterK });

      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('examples/demo-before-after/generate-demo.mjs (before)', pipX + 28, pipY + 24);

      // 字幕条截图
      rrect(c, pipX + 44, pipY + 170, pipW - 88, 124, 12);
      c.fillStyle = 'rgba(0,0,0,0.68)';
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = PALETTE.graphite;
      c.stroke();

      c.fillStyle = PALETTE.bone;
      c.font = '700 28px "JetBrains Mono", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('Our engine is 99% faster in every benchmark!', pipX + pipW / 2, pipY + 232);

      // 飞向 FACTS.md 撞弹的 99% 胶囊
      const startX = pipX + 320;
      const targetX = pipX + pipW + 30;
      const curX = bounceK > 0 ? lerp(targetX, startX + 180, easeOutCubic(bounceK)) : lerp(startX, targetX, easeOutCubic(flyK));
      const curY = pipY + 345 - Math.sin(flyK * Math.PI) * 35;
      drawPill(c, curX, curY, bounceK > 0.1 ? '99%  ✕  UNVERIFIED' : '99%', PALETTE.signal, 'rgba(255, 59, 48, 0.16)', {
        h: 42,
        font: '800 22px "JetBrains Mono", sans-serif',
      });

      if (ngK > 0.01) {
        drawStamp(c, pipX + pipW * 0.5, pipY + 440, 'NG · FAKE NUM', PALETTE.signal, ngK);
      }
      c.restore();

      // 右栏：FACTS.md + 诊断卡
      const rx = pipX + pipW + 36;
      const rw = STAGE.x + STAGE.w - rx;
      drawCard(c, rx, pipY, rw, pipH, { fill: PALETTE.ink2, border: PALETTE.signal, accent: PALETTE.signal, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, rx + 28, pipY + 28, 'facts.unverified_number', PALETTE.signal, 'rgba(255, 59, 48, 0.14)');
      c.fillStyle = PALETTE.bone;
      c.font = '700 26px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('FACTS.md (demo)', rx + 28, pipY + 84);

      const facts = ['15.1 fps · baseline', '24.0 fps · optimized', '1.59x · speedup', '70% · memory reduction'];
      for (let i = 0; i < facts.length; i++) {
        const fy = pipY + 140 + i * 74;
        rrect(c, rx + 28, fy, rw - 56, 58, 8);
        c.fillStyle = 'rgba(25, 195, 125, 0.08)';
        c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = PALETTE.acid;
        c.stroke();
        c.fillStyle = PALETTE.cyan;
        c.font = '600 19px "JetBrains Mono", monospace';
        c.textBaseline = 'middle';
        c.fillText(facts[i], rx + 46, fy + 29);
      }

      c.fillStyle = PALETTE.signal;
      c.font = '700 20px "Noto Sans SC", sans-serif';
      c.textBaseline = 'top';
      c.fillText('✕ "99%" 在事实表中查无此人', rx + 28, pipY + 448);
      c.restore();
    });
  },
};
