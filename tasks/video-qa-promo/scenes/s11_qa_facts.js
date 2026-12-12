// @ts-check
/**
 * S11 · 第四把刀 `qa_facts`（风格帧 #2 · Mechanism）
 * - 左栏：4 引擎源文件（.tsx / index.html / render.json / scene.py）
 * - 中栏：FACTS.md 真值账本（3.2x / 98% / 98.5% / 99.9% 命中变绿，反例 99% 撞表弹红）
 * - 右栏：两个特性特写卡片（计数器 0%→42%→98.5% 折叠；Manim 布局参数 font_size=48 / buff=0.5 灰掉忽略）
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, clamp01, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutBack, easeOutCubic, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

const SOURCES = [
  { eng: 'Remotion', file: 'Video.tsx', snippet: 'speedup = "3.2x", pass = "98%"', val: '3.2x', ok: true },
  { eng: 'HyperFrames', file: 'index.html', snippet: 'data-composition-variables: "120ms"', val: '120ms', ok: true },
  { eng: 'raea', file: 'render.json', snippet: 'frames: "0%" -> "42%" -> "98.5%"', val: '98.5%', ok: true },
  { eng: 'Manim', file: 'scene.py', snippet: 'Text("99.9%"), font_size=48', val: '99.9%', ok: true },
];

const FACTS_ROWS = [
  { key: 'Remotion Speedup', val: '3.2x' },
  { key: 'Remotion Pass Rate', val: '98%' },
  { key: 'raea Throughput', val: '98.5%' },
  { key: 'Manim Accuracy', val: '99.9%' },
];

export default {
  id: 's11_qa_facts',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.45));
    const zoomK = easeOutCubic(prog(lt, 2.7, 3.3));
    const passK = prog(lt, 4.7, 5.2);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's11_qa_facts', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      // 标题行
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, '04 · qa_facts', PALETTE.cyan, 'rgba(159, 232, 255, 0.10)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('FACTS.md 唯一真值对账', STAGE.x + 195, STAGE.y);
      c.restore();

      const bodyY = STAGE.y + 68;
      const bodyH = STAGE.h - 74;

      // 左栏：4 个引擎源文件卡片 (x=120..560)
      const leftW = 440;
      const srcH = 120;
      const srcGap = 14;
      for (let i = 0; i < SOURCES.length; i++) {
        const s = SOURCES[i];
        const k = easeOutBack(prog(lt, 0.15 + i * 0.12, 0.55 + i * 0.12));
        const sy = bodyY + i * (srcH + srcGap);
        drawCard(c, STAGE.x, sy, leftW, srcH, {
          fill: PALETTE.ink2,
          border: PALETTE.graphite,
          accent: PALETTE.cyan,
          alpha: k,
        });
        if (k > 0.1) {
          c.save();
          c.globalAlpha = k;
          c.fillStyle = PALETTE.ash;
          c.font = '600 15px "Noto Sans SC", sans-serif';
          c.textAlign = 'left';
          c.textBaseline = 'top';
          c.fillText(s.eng, STAGE.x + 18, sy + 14);

          c.fillStyle = PALETTE.cyan;
          c.font = '700 18px "JetBrains Mono", monospace';
          c.fillText(s.file, STAGE.x + 18, sy + 40);

          c.fillStyle = PALETTE.bone;
          c.font = '500 15px "JetBrains Mono", monospace';
          c.fillText(s.snippet, STAGE.x + 18, sy + 76);

          // 抽取出的数值胶囊
          drawPill(c, STAGE.x + leftW - 96, sy + 16, s.val, PALETTE.acid, 'rgba(25, 195, 125, 0.12)', {
            h: 26,
            px: 10,
            font: '700 15px "JetBrains Mono", monospace',
          });
          c.restore();
        }
      }

      // 中栏：FACTS.md 账本卡片 (x=600..1130)
      const midX = STAGE.x + leftW + 42;
      const midW = 530;
      drawCard(c, midX, bodyY, midW, bodyH, {
        fill: PALETTE.ink2,
        border: PALETTE.graphite,
        accent: PALETTE.acid,
        alpha: enterK,
      });

      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.bone;
      c.font = '700 24px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('FACTS.md', midX + 24, bodyY + 22);
      c.fillStyle = PALETTE.ash;
      c.font = '500 16px "Noto Sans SC", sans-serif';
      c.fillText('唯一可信真值来源 · 严格模式', midX + 164, bodyY + 27);

      // 4 条真值行
      for (let i = 0; i < FACTS_ROWS.length; i++) {
        const row = FACTS_ROWS[i];
        const ry = bodyY + 74 + i * 78;
        const matchK = easeOutCubic(prog(lt, 1.0 + i * 0.25, 1.45 + i * 0.25));
        rrect(c, midX + 22, ry, midW - 44, 62, 10);
        c.fillStyle = matchK > 0.5 ? 'rgba(25, 195, 125, 0.10)' : 'rgba(255, 255, 255, 0.03)';
        c.fill();
        c.lineWidth = 1.5;
        c.strokeStyle = matchK > 0.5 ? PALETTE.acid : PALETTE.graphite;
        c.stroke();

        c.fillStyle = PALETTE.bone;
        c.font = '600 18px "JetBrains Mono", monospace';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(row.key, midX + 40, ry + 31);

        c.fillStyle = PALETTE.cyan;
        c.font = '700 22px "JetBrains Mono", monospace';
        c.textAlign = 'right';
        c.fillText(row.val, midX + midW - 86, ry + 31);

        if (matchK > 0.3) {
          c.fillStyle = PALETTE.acid;
          c.font = '800 20px "JetBrains Mono", monospace';
          c.fillText('✓', midX + midW - 40, ry + 31);
        }
      }

      // 反例 99% 撞击弹红框
      const badK = prog(lt, 1.8, 2.5);
      const bounce = badK < 0.5 ? easeOutCubic(badK * 2) : 1 - 0.15 * Math.sin((badK - 0.5) * Math.PI * 2);
      const badY = bodyY + 404;
      rrect(c, midX + 22, badY, midW - 44, 92, 10);
      c.fillStyle = 'rgba(255, 59, 48, 0.10)';
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = PALETTE.signal;
      c.stroke();

      c.fillStyle = PALETTE.signal;
      c.font = '700 20px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText(`99%  ✕  UNVERIFIED (弹回)`, midX + 40 + (1 - bounce) * 14, badY + 18);
      c.fillStyle = PALETTE.ash;
      c.font = '500 16px "Noto Sans SC", sans-serif';
      c.fillText('未登记事实表的数字直接拦截（reflex）', midX + 40, badY + 54);
      c.restore();

      // 飞线连线（左栏 → 中栏）
      for (let i = 0; i < 4; i++) {
        const lk = easeOutCubic(prog(lt, 0.7 + i * 0.22, 1.15 + i * 0.22));
        if (lk <= 0.01) continue;
        const x0 = STAGE.x + leftW;
        const y0 = bodyY + i * (srcH + srcGap) + srcH / 2;
        const x1 = lerp(x0, midX + 22, lk);
        const y1 = lerp(y0, bodyY + 74 + i * 78 + 31, lk);
        c.save();
        c.strokeStyle = PALETTE.acid;
        c.lineWidth = 2;
        c.globalAlpha = 0.75 * lk;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
        c.restore();
      }

      // 右栏：两个特性过滤卡片 (x=1172..1800)
      const rightX = midX + midW + 42;
      const rightW = STAGE.x + STAGE.w - rightX;

      // 上卡片：raea 计数器折叠
      const topH = 248;
      drawCard(c, rightX, bodyY, rightW, topH, {
        fill: PALETTE.ink2,
        border: zoomK > 0.2 ? PALETTE.cyan : PALETTE.graphite,
        accent: PALETTE.cyan,
        alpha: enterK,
      });
      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.cyan;
      c.font = '700 20px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('特性① · 计数器中间帧折叠', rightX + 22, bodyY + 20);

      c.fillStyle = PALETTE.ash;
      c.font = '500 17px "JetBrains Mono", monospace';
      c.fillText('0%  →  42%  →  98.5%', rightX + 22, bodyY + 66);

      if (zoomK > 0.05) {
        c.globalAlpha = zoomK;
        c.fillStyle = PALETTE.ash;
        c.font = '500 16px "Noto Sans SC", sans-serif';
        c.fillText('自动折叠连续数字动画，仅核验终值：', rightX + 22, bodyY + 114);
        drawPill(c, rightX + 22, bodyY + 152, '终值 98.5%  ✓  0 误报', PALETTE.acid, 'rgba(25, 195, 125, 0.14)', {
          h: 38,
          px: 14,
          font: '700 18px "JetBrains Mono", "Noto Sans SC", monospace',
        });
      }
      c.restore();

      // 下卡片：Manim 布局参数忽略
      const botY = bodyY + topH + 24;
      const botH = bodyH - topH - 24;
      drawCard(c, rightX, botY, rightW, botH, {
        fill: PALETTE.ink2,
        border: zoomK > 0.2 ? PALETTE.acid : PALETTE.graphite,
        accent: PALETTE.acid,
        alpha: enterK,
      });
      c.save();
      c.globalAlpha = enterK;
      c.fillStyle = PALETTE.acid;
      c.font = '700 20px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('特性② · 自动过滤布局/样式数值', rightX + 22, botY + 20);

      const ignLines = [
        { code: 'font_size = 48', tag: '样式参数已忽略' },
        { code: 'buff = 0.5', tag: '排版间距已忽略' },
        { code: '# 注释: 999%', tag: '源码注释已忽略' },
      ];
      for (let i = 0; i < ignLines.length; i++) {
        const yy = botY + 72 + i * 54;
        c.fillStyle = 'rgba(138, 145, 153, 0.55)';
        c.font = '500 17px "JetBrains Mono", monospace';
        c.fillText(ignLines[i].code, rightX + 24, yy);
        // 灰色删除线
        if (zoomK > 0.1) {
          const tw = c.measureText(ignLines[i].code).width;
          c.strokeStyle = PALETTE.ash;
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(rightX + 24, yy + 10);
          c.lineTo(rightX + 24 + tw * zoomK, yy + 10);
          c.stroke();
          c.fillStyle = PALETTE.ash;
          c.font = '500 14px "Noto Sans SC", sans-serif';
          c.fillText(ignLines[i].tag, rightX + 260, yy + 2);
        }
      }
      c.restore();

      if (passK > 0.01) {
        drawStamp(c, rightX + rightW - 108, botY + botH - 52, 'PASS 4/4', PALETTE.acid, passK);
      }
    });
  },
};
