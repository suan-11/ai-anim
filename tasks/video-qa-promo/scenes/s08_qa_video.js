// @ts-check
/**
 * S08 · 第一把刀 `qa_video`
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, fillBox, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

const CHECKS = [
  { name: 'decode / spec', desc: '单遍解码 + 规格核对' },
  { name: 'blackdetect', desc: '中段黑闪 d=0.25' },
  { name: 'freezedetect', desc: '静止 / 冻结 ≤ 3.5s' },
  { name: '8fps 480×270 灰度', desc: '1/3 面积 + 匀速 CV ≥ 0.30' },
  { name: 'EBU R128 + bilibili', desc: '-14 LUFS + 顶10%底12%安全区' },
];

export default {
  id: 's08_qa_video',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const scanK = easeOutCubic(prog(lt, 0.7, 3.6));
    const passK = prog(lt, 4.0, 4.5);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's08_qa_video', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, '01 · qa_video', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('一次 ffmpeg 解码 · 全身体检', STAGE.x + 195, STAGE.y);
      c.restore();

      const bodyY = STAGE.y + 72;
      const bodyH = STAGE.h - 76;
      const leftW = 940;

      // 左栏：单遍扫描 5 项体检
      drawCard(c, STAGE.x, bodyY, leftW, bodyH, { fill: PALETTE.ink2, border: PALETTE.graphite, accent: PALETTE.cyan, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;

      for (let i = 0; i < CHECKS.length; i++) {
        const cy = bodyY + 26 + i * 98;
        const lit = scanK >= (i + 0.4) / CHECKS.length;
        rrect(c, STAGE.x + 28, cy, leftW - 56, 80, 10);
        c.fillStyle = lit ? 'rgba(25, 195, 125, 0.10)' : 'rgba(255,255,255,0.03)';
        c.fill();
        c.lineWidth = 1.5;
        c.strokeStyle = lit ? PALETTE.acid : PALETTE.graphite;
        c.stroke();

        c.fillStyle = lit ? PALETTE.cyan : PALETTE.ash;
        c.font = '700 22px "JetBrains Mono", "Noto Sans SC", sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(CHECKS[i].name, STAGE.x + 52, cy + 30);

        c.fillStyle = PALETTE.bone;
        c.font = '500 18px "Noto Sans SC", sans-serif';
        c.fillText(CHECKS[i].desc, STAGE.x + 52, cy + 60);

        c.fillStyle = lit ? PALETTE.acid : PALETTE.ash;
        c.font = '700 20px "JetBrains Mono", monospace';
        c.textAlign = 'right';
        c.fillText(lit ? 'OK ✓' : 'WAIT', STAGE.x + leftW - 52, cy + 43);
      }

      // 扫描进度线
      const scanY = lerp(bodyY + 24, bodyY + bodyH - 24, scanK);
      if (scanK > 0.01 && scanK < 0.99) {
        c.fillStyle = PALETTE.cyan;
        fillBox(c, STAGE.x + 18, scanY, leftW - 36, 3);
      }
      c.restore();

      // 右栏：JSON 结果翻转
      const rx = STAGE.x + leftW + 36;
      const rw = STAGE.x + STAGE.w - rx;
      drawCard(c, rx, bodyY, rw, bodyH, { fill: '#0E1218', border: passK > 0.2 ? PALETTE.acid : PALETTE.graphite, accent: PALETTE.acid, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.ash;
      c.font = '600 17px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('qa_video output', rx + 28, bodyY + 26);

      const fixed = scanK > 0.9;
      const jsonLines = [
        `{`,
        `  "ok": ${fixed ? 'true' : 'false'},`,
        `  "tiers": {`,
        `    "floor":  { "active": 0 },`,
        `    "reflex": { "active": ${fixed ? '0' : '3'} },`,
        `    "finish": { "active": 0 }`,
        `  },`,
        `  "safeZone": "bilibili: 0"`,
        `}`,
      ];
      for (let i = 0; i < jsonLines.length; i++) {
        c.fillStyle = i === 4 ? (fixed ? PALETTE.acid : PALETTE.ember) : PALETTE.cyan;
        c.font = '600 20px "JetBrains Mono", monospace';
        c.fillText(jsonLines[i], rx + 32, bodyY + 78 + i * 40);
      }

      if (passK > 0.01) {
        drawStamp(c, rx + rw - 120, bodyY + bodyH - 64, 'PASS', PALETTE.acid, passK);
      }
      c.restore();
    });
  },
};
