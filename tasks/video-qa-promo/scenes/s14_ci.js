// @ts-check
/**
 * S14 · 零依赖与一条命令进 CI
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, prog, renderFrameWithText, rrect,
} from './_stage.js';

export default {
  id: 's14_ci',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const runK = prog(lt, 1.8, 3.2);
    const passK = prog(lt, 3.6, 4.3);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's14_ci', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, 'ZERO DEPS · CI', PALETTE.acid, 'rgba(25, 195, 125, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('零依赖 · 纯本地 · 一条命令接进 CI', STAGE.x + 210, STAGE.y);
      c.restore();

      const bodyY = STAGE.y + 72;
      const bodyH = STAGE.h - 76;

      // 左栏：59.8 kB 零依赖规格卡
      const leftW = 600;
      drawCard(c, STAGE.x, bodyY, leftW, bodyH, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.cyan, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;

      const specs = [
        ['dependencies', '{}  (0 第三方依赖)'],
        ['npm pack', '59.8 kB · 23 files'],
        ['Runtime', 'Node.js ≥ 20 + ffmpeg / ffprobe'],
        ['Network / Keys', '纯本地运行 · 零云端密钥'],
      ];
      for (let i = 0; i < specs.length; i++) {
        const sy = bodyY + 28 + i * 116;
        rrect(c, STAGE.x + 28, sy, leftW - 56, 96, 10);
        c.fillStyle = 'rgba(255,255,255,0.03)';
        c.fill();
        c.strokeStyle = PALETTE.graphite;
        c.lineWidth = 1.25;
        c.stroke();

        c.fillStyle = PALETTE.ash;
        c.font = '600 17px "JetBrains Mono", monospace';
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText(specs[i][0], STAGE.x + 48, sy + 18);

        c.fillStyle = i === 1 ? PALETTE.acid : PALETTE.cyan;
        c.font = '700 24px "JetBrains Mono", "Noto Sans SC", sans-serif';
        c.fillText(specs[i][1], STAGE.x + 48, sy + 52);
      }
      c.restore();

      // 右栏：真实 gate CLI 输出
      const rx = STAGE.x + leftW + 36;
      const rw = STAGE.x + STAGE.w - rx;
      drawCard(c, rx, bodyY, rw, bodyH, { fill: '#0E1218', border: runK > 0.8 ? PALETTE.acid : PALETTE.graphite, accent: PALETTE.acid, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.ash;
      c.font = '600 16px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('GitHub Actions / Local Workflow', rx + 28, bodyY + 24);

      const cmdLines = [
        '$ npx @suan-11/video-qa-mcp gate out.mp4 \\',
        '    --strict --platform bilibili \\',
        '    --timeline scenes.json --captions subs.srt \\',
        '    --facts FACTS.md --waivers waivers.json',
      ];
      for (let i = 0; i < cmdLines.length; i++) {
        c.fillStyle = PALETTE.cyan;
        c.font = '600 19px "JetBrains Mono", monospace';
        c.fillText(cmdLines[i], rx + 28, bodyY + 76 + i * 36);
      }

      if (runK > 0.15) {
        const outLines = [
          'PASS gate out.mp4 (floor=0, reflex=0, waived=1, finish=0)',
          '  [video]    PASS (floor=0, reflex=0)',
          '  [rhythm]   PASS (floor=0, reflex=0)',
          '  [captions] PASS (floor=0, reflex=0)',
          '  [facts]    PASS (floor=0, reflex=0)',
          'Exit code: 0',
        ];
        c.globalAlpha = runK;
        for (let i = 0; i < outLines.length; i++) {
          c.fillStyle = i === 0 || i === 5 ? PALETTE.acid : PALETTE.bone;
          c.font = '600 18px "JetBrains Mono", monospace';
          c.fillText(outLines[i], rx + 28, bodyY + 266 + i * 38);
        }
      }

      if (passK > 0.01) {
        drawStamp(c, rx + rw - 125, bodyY + bodyH - 58, 'CI EXIT 0', PALETTE.acid, passK);
      }
      c.restore();
    });
  },
};
