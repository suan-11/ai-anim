// @ts-check
/**
 * S01 · 亮轴 + 六窗交片（风格帧 #1 · Hook）
 * - 0.00–0.45s: 顶部 40 齿孔时间轴划出 + 音频波形生成
 * - 0.15–1.35s: 3×2 弹出 6 个 AI 渲染窗口（draft_v1..v6.mp4），进度条冲满 100% 亮绿勾
 * - 0.85–1.75s: 6 个窗口陆续浮现真实隐患标签（STATIC 4.5s / BLACK 1.0s / 99%? / OFF-BEAT / SILENT / CROWDED）
 * - 1.75–3.80s: 顶部右侧状态徽章从「6 支 AI 成片 · 100%」切换为「0 道质检 · 隐患 6」
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, clamp01, drawCard, drawPill, drawTopRail,
  easeOutBack, easeOutCubic, fillBox, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

const CARDS = [
  { file: 'draft_v1.mp4', kind: '人像讲解', issue: 'STATIC 4.5s', color: PALETTE.ember, mode: 'portrait' },
  { file: 'draft_v2.mp4', kind: '3D 动画', issue: 'BLACK 1.0s', color: PALETTE.signal, mode: 'cube' },
  { file: 'draft_v3.mp4', kind: '幻灯演示', issue: 'UNIFORM CV 0.18', color: PALETTE.ember, mode: 'slides' },
  { file: 'draft_v4.mp4', kind: '数据图表', issue: '99%? 未核实', color: PALETTE.signal, mode: 'chart' },
  { file: 'draft_v5.mp4', kind: '音画混剪', issue: 'OFF-BEAT 192ms', color: PALETTE.ember, mode: 'wave' },
  { file: 'draft_v6.mp4', kind: '全屏特效', issue: 'CROWDED > 33%', color: PALETTE.signal, mode: 'burst' },
];

function drawPreviewArtwork(c, x, y, w, h, mode, t, issueK) {
  c.save();
  rrect(c, x, y, w, h, 8);
  c.fillStyle = '#0D1117';
  c.fill();
  c.clip();

  if (mode === 'portrait') {
    c.fillStyle = 'rgba(159, 232, 255, 0.14)';
    c.beginPath();
    c.arc(x + w * 0.5, y + h * 0.40, 20, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(x + w * 0.5, y + h * 0.96, 38, Math.PI, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(242, 244, 246, 0.55)';
    fillBox(c, x + 28, y + h - 22, w - 56, 5);
  } else if (mode === 'cube') {
    if (issueK > 0.45 && issueK < 0.85) {
      // 闪出半秒黑场示意
      c.fillStyle = '#000000';
      fillBox(c, x, y, w, h);
    } else {
      c.strokeStyle = PALETTE.cyan;
      c.lineWidth = 2;
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      c.beginPath();
      c.rect(cx - 26, cy - 22, 42, 42);
      c.rect(cx - 12, cy - 32, 42, 42);
      c.stroke();
    }
  } else if (mode === 'slides') {
    c.fillStyle = 'rgba(242, 244, 246, 0.25)';
    fillBox(c, x + 24, y + 22, w * 0.48, 9);
    c.fillStyle = 'rgba(138, 145, 153, 0.30)';
    fillBox(c, x + 24, y + 42, w * 0.72, 6);
    fillBox(c, x + 24, y + 56, w * 0.62, 6);
    fillBox(c, x + 24, y + 70, w * 0.68, 6);
  } else if (mode === 'chart') {
    const vals = [0.35, 0.55, 0.48, 0.92];
    const bw = 22;
    for (let i = 0; i < vals.length; i++) {
      const bh = vals[i] * (h - 34);
      c.fillStyle = i === 3 ? 'rgba(255, 59, 48, 0.65)' : 'rgba(159, 232, 255, 0.45)';
      fillBox(c, x + 42 + i * 44, y + h - 16 - bh, bw, bh);
    }
  } else if (mode === 'wave') {
    c.strokeStyle = 'rgba(159, 232, 255, 0.55)';
    c.lineWidth = 2;
    c.beginPath();
    for (let px = 0; px <= w - 24; px += 6) {
      const yy = y + h * 0.5 + Math.sin(px * 0.12 + t * 4) * 18 * Math.sin((px / (w - 24)) * Math.PI);
      if (px === 0) c.moveTo(x + 12 + px, yy);
      else c.lineTo(x + 12 + px, yy);
    }
    c.stroke();
  } else if (mode === 'burst') {
    c.strokeStyle = 'rgba(255, 176, 32, 0.45)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + t * 0.5;
      c.beginPath();
      c.moveTo(x + w * 0.5, y + h * 0.5);
      c.lineTo(x + w * 0.5 + Math.cos(a) * 52, y + h * 0.5 + Math.sin(a) * 38);
      c.stroke();
    }
  }

  c.restore();
}

export default {
  id: 's01_hook',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    // 开头 0–3s 严格按真实时间 f.lt 驱动，避免被段 stretch 拖慢导致首秒起势滞后
    const t = f.lt;
    const railK = clamp01(0.45 + prog(t, 0.0, 0.25) * 0.55);
    const headerK = clamp01(0.60 + prog(t, 0.0, 0.20) * 0.40);
    const warnK = easeOutCubic(prog(t, 1.35, 1.75));
    const gateBarK = easeOutCubic(prog(t, 2.05, 2.55));

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's01_hook', timing.scenes, timing.total, railK);
      const c = ctx.text.ctx;

      // 主舞台顶部标题与简洁标注（不复述旁白）
      c.save();
      c.globalAlpha = headerK;
      c.fillStyle = PALETTE.bone;
      c.font = '800 46px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('AI 批量交片', STAGE.x, STAGE.y);

      c.fillStyle = warnK > 0.5 ? PALETTE.ember : PALETTE.ash;
      c.font = '600 20px "Noto Sans SC", sans-serif';
      c.fillText(
        warnK > 0.5 ? '6 条全部 100% 渲染完成 · 0 道出厂门禁拦下 6 处隐患' : '6 条并发渲染 · 出厂前未过门禁',
        STAGE.x,
        STAGE.y + 54,
      );

      // 右上状态胶囊：随 6 窗真实进度计数，并在 1.55s 翻红告警
      let doneCount = 0;
      for (let i = 0; i < CARDS.length; i++) {
        if (t >= 0.08 + i * 0.04) doneCount++;
      }
      const pillX = STAGE.x + STAGE.w - 318;
      if (warnK < 0.5) {
        drawPill(
          c,
          pillX,
          STAGE.y + 10,
          `RENDER ${doneCount}/6 DONE ✓`,
          PALETTE.acid,
          'rgba(25, 195, 125, 0.14)',
        );
      } else {
        drawPill(
          c,
          pillX,
          STAGE.y + 10,
          'QA GATE: 0/6 CHECKED',
          PALETTE.signal,
          'rgba(255, 59, 48, 0.16)',
        );
      }
      c.restore();

      // 3×2 渲染窗口栅格（紧致排布，为底部 2.1s 门禁收益条留出完整安全净空）
      const cols = 3;
      const cardW = 396;
      const cardH = 198;
      const gapX = 32;
      const gapY = 16;
      const gridW = cols * cardW + (cols - 1) * gapX;
      const gridX = STAGE.x + (STAGE.w - gridW) / 2;
      const gridY = STAGE.y + 88;

      for (let i = 0; i < CARDS.length; i++) {
        const card = CARDS[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        // 0.00–0.32s 六窗快速到位，首帧即可见参照结构
        const popStart = i * 0.025;
        const popK = clamp01(0.35 + easeOutBack(prog(t, popStart, popStart + 0.22)) * 0.65);

        const cx = gridX + col * (cardW + gapX);
        const cy = gridY + row * (cardH + gapY);
        // 0.50–0.90s 首秒内触发 6 窗红/琥珀病灶反转，0.9s 全量成形
        const issueK = easeOutCubic(prog(t, 0.48 + i * 0.045, 0.70 + i * 0.045));

        c.save();
        const sc = lerp(0.94, 1.0, popK);
        c.translate(cx + cardW / 2, cy + cardH / 2);
        c.scale(sc, sc);
        c.translate(-(cx + cardW / 2), -(cy + cardH / 2));
        c.globalAlpha = clamp01(popK * 1.3);

        const borderCol = issueK > 0.35 ? card.color : PALETTE.graphite;
        drawCard(c, cx, cy, cardW, cardH, {
          fill: PALETTE.ink2,
          border: borderCol,
          accent: issueK > 0.35 ? card.color : PALETTE.acid,
        });

        // 卡片顶栏：文件名 + 类型
        c.fillStyle = PALETTE.cyan;
        c.font = '600 17px "JetBrains Mono", monospace';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(card.file, cx + 18, cy + 24);

        c.fillStyle = PALETTE.ash;
        c.font = '500 15px "Noto Sans SC", sans-serif';
        c.textAlign = 'right';
        c.fillText(card.kind, cx + cardW - 18, cy + 24);

        // 中央缩略画面
        drawPreviewArtwork(c, cx + 16, cy + 40, cardW - 32, 98, card.mode, t, issueK);

        // 底部进度条 / 隐患标签
        const barW = cardW - 32;
        const barY = cy + 148;
        c.fillStyle = 'rgba(255,255,255,0.08)';
        fillBox(c, cx + 16, barY, barW, 5);
        const fillP = easeOutCubic(prog(t, popStart, popStart + 0.24));
        c.fillStyle = PALETTE.acid;
        fillBox(c, cx + 16, barY, barW * fillP, 5);

        if (issueK > 0.05) {
          drawPill(c, cx + 16, cy + 160, card.issue, card.color, 'rgba(11, 13, 16, 0.94)', {
            h: 26,
            px: 10,
            font: '700 14px "JetBrains Mono", "Noto Sans SC", monospace',
            alpha: issueK,
          });
          c.fillStyle = PALETTE.acid;
          c.font = '700 16px "JetBrains Mono", monospace';
          c.textAlign = 'right';
          c.fillText('100% ✓', cx + cardW - 18, cy + 173);
        } else {
          c.fillStyle = PALETTE.acid;
          c.font = '600 15px "JetBrains Mono", monospace';
          c.textAlign = 'left';
          c.fillText('DONE ✓', cx + 16, cy + 173);
        }

        c.restore();
      }

      // 2.05–2.55s 底部出厂门禁路线条（在前 3 秒内明确给出「5 个 MCP 工具把关」的观看收益）
      if (gateBarK > 0.01) {
        const barX = gridX;
        const barY = gridY + 2 * cardH + gapY + 18;
        const barW = gridW;
        const barH = 74;

        c.save();
        c.globalAlpha = gateBarK;
        c.translate(0, lerp(16, 0, gateBarK));
        drawCard(c, barX, barY, barW, barH, {
          fill: 'rgba(17, 21, 28, 0.96)',
          border: PALETTE.cyan,
          accent: PALETTE.cyan,
        });

        const leadW = drawPill(c, barX + 18, barY + 20, '出厂门禁 · 5 MCP 工具', PALETTE.cyan, 'rgba(159, 232, 255, 0.14)', {
          h: 34,
          px: 14,
          font: '700 16px "JetBrains Mono", "Noto Sans SC", monospace',
        });

        const steps = [
          { label: '① 黑场/静帧', col: PALETTE.bone },
          { label: '② 节奏卡点', col: PALETTE.bone },
          { label: '③ 字幕安全区', col: PALETTE.bone },
          { label: '④ FACTS.md 核数', col: PALETTE.ember },
          { label: '⑤ 隔离盲审', col: PALETTE.acid },
        ];
        let sx = barX + 18 + leadW + 14;
        for (const st of steps) {
          const sw = drawPill(c, sx, barY + 22, st.label, st.col, 'rgba(255, 255, 255, 0.04)', {
            h: 30,
            px: 11,
            font: '600 15px "JetBrains Mono", "Noto Sans SC", monospace',
          });
          sx += sw + 10;
        }

        c.fillStyle = PALETTE.acid;
        c.font = '700 16px "Noto Sans SC", sans-serif';
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        c.fillText('逐项实测拦截 →', barX + barW - 20, barY + barH / 2);
        c.restore();
      }
    });
  },
};
