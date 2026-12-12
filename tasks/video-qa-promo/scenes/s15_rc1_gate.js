// @ts-check
/**
 * S15 · RC1 门禁实测报告（风格帧 #3 · Close / Self-Verification）
 * - 明确标注 Candidate build: promo-rc1.mp4，绝不伪造 Final 自指哈希
 * - 左栏：真实 gate-report.rc1.json 结构化终审面板（S15 实测后替换为真实 JSON）
 * - 右栏：从 waived: 1 引出的 S04 0.5s 纯黑真实豁免单 + PASS 印章
 */
import timing from '../audio/timing.mjs';
import { RC1_DATA } from '../rc1-data.mjs';
import {
  PALETTE, STAGE, clamp01, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, lerp, prog, renderFrameWithText, rrect,
} from './_stage.js';

export default {
  id: 's15_rc1_gate',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    // 前 0.65s 缓动定格后完全静止（禁止匀速慢漂）
    const settleK = easeOutCubic(prog(lt, 0.0, 0.65));
    const scale = lerp(0.95, 1.0, settleK);
    const waiverK = easeOutCubic(prog(lt, 1.4, 2.1));
    const passK = prog(lt, 4.1, 4.7);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's15_rc1_gate', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.translate(STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2);
      c.scale(scale, scale);
      c.translate(-(STAGE.x + STAGE.w / 2), -(STAGE.y + STAGE.h / 2));
      c.globalAlpha = clamp01(settleK * 1.6);

      // 顶部构建横幅：诚实标注 RC1 候选版本
      drawCard(c, STAGE.x, STAGE.y, STAGE.w, 82, {
        fill: PALETTE.ink2,
        border: PALETTE.graphite,
        accent: PALETTE.cyan,
      });
      drawPill(c, STAGE.x + 22, STAGE.y + 26, 'CANDIDATE BUILD', PALETTE.cyan, 'rgba(159, 232, 255, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '700 26px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(RC1_DATA.file, STAGE.x + 230, STAGE.y + 42);

      c.fillStyle = PALETTE.ash;
      c.font = '500 18px "JetBrains Mono", monospace';
      const shaShow = RC1_DATA.ready ? `sha256: ${RC1_DATA.sha256.slice(0, 16)}…` : `sha256: ${RC1_DATA.sha256}`;
      c.fillText(shaShow, STAGE.x + 480, STAGE.y + 42);

      c.fillStyle = PALETTE.cyan;
      c.textAlign = 'right';
      c.fillText('1920×1080 · 30fps · 120 BPM · bilibili', STAGE.x + STAGE.w - 24, STAGE.y + 42);

      // 左栏：gate-report.rc1.json 面板 (x=120..1040)
      const bodyY = STAGE.y + 96;
      const bodyH = STAGE.h - 100;
      const leftW = 920;
      drawCard(c, STAGE.x, bodyY, leftW, bodyH, {
        fill: '#0E1218',
        border: PALETTE.graphite,
        accent: PALETTE.acid,
      });

      c.fillStyle = PALETTE.ash;
      c.font = '600 17px "JetBrains Mono", monospace';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('$ npx @suan-11/video-qa-mcp gate promo-rc1.mp4 --strict --platform bilibili', STAGE.x + 24, bodyY + 22);

      // 三层汇总卡片条
      const tiers = [
        { name: 'floor', val: String(RC1_DATA.floor), sub: '不可豁免', col: PALETTE.acid },
        { name: 'reflex', val: String(RC1_DATA.reflex), sub: '待处理警告', col: PALETTE.acid },
        { name: 'waived', val: String(RC1_DATA.waived), sub: 'S04 演示黑闪', col: PALETTE.ember },
        { name: 'finish', val: String(RC1_DATA.finish), sub: '仅遥测', col: PALETTE.ash },
      ];
      const tw = 196;
      const tgap = 24;
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        const tx = STAGE.x + 24 + i * (tw + tgap);
        const ty = bodyY + 66;
        const isWaived = t.name === 'waived' && waiverK > 0.2;
        rrect(c, tx, ty, tw, 108, 10);
        c.fillStyle = isWaived ? 'rgba(255, 176, 32, 0.12)' : 'rgba(255, 255, 255, 0.03)';
        c.fill();
        c.lineWidth = isWaived ? 2.2 : 1.25;
        c.strokeStyle = isWaived ? PALETTE.ember : PALETTE.graphite;
        c.stroke();

        c.fillStyle = PALETTE.ash;
        c.font = '600 16px "JetBrains Mono", monospace';
        c.fillText(t.name, tx + 16, ty + 14);
        c.fillStyle = t.col;
        c.font = '800 38px "JetBrains Mono", monospace';
        c.fillText(t.val, tx + 16, ty + 40);
        c.fillStyle = PALETTE.ash;
        c.font = '500 14px "Noto Sans SC", sans-serif';
        c.fillText(t.sub, tx + 16, ty + 84);
      }

      // 分项探针读数
      const rows = [
        { k: 'rhythm', v: `bpm=${RC1_DATA.bpm.toFixed(2)}  medianOffsetMs=${RC1_DATA.medianOffsetMs.toFixed(1)}  onBeatRatio=${RC1_DATA.onBeatRatio.toFixed(3)}`, ok: true },
        { k: 'safe_zone', v: `platform=${RC1_DATA.safeZonePlatform}  intrusions=${RC1_DATA.safeZoneIntrusions}  (top 10% / bot 12% clean)`, ok: true },
        { k: 'captions', v: `cues=${RC1_DATA.cues}  overlap=0  silent=0  maxCPS=${RC1_DATA.maxWeightedCps.toFixed(1)}`, ok: true },
        { k: 'facts', v: `verified=${RC1_DATA.factsVerified}  unverified=${RC1_DATA.factsUnverified}  (FACTS.md strict)`, ok: true },
      ];
      for (let i = 0; i < rows.length; i++) {
        const ry = bodyY + 190 + i * 72;
        rrect(c, STAGE.x + 24, ry, leftW - 48, 56, 8);
        c.fillStyle = 'rgba(255, 255, 255, 0.025)';
        c.fill();
        c.lineWidth = 1;
        c.strokeStyle = PALETTE.graphite;
        c.stroke();

        c.fillStyle = PALETTE.cyan;
        c.font = '700 18px "JetBrains Mono", monospace';
        c.textBaseline = 'middle';
        c.fillText(rows[i].k, STAGE.x + 42, ry + 28);

        c.fillStyle = PALETTE.bone;
        c.font = '500 16px "JetBrains Mono", monospace';
        c.fillText(rows[i].v, STAGE.x + 178, ry + 28);

        c.fillStyle = PALETTE.acid;
        c.font = '700 18px "JetBrains Mono", monospace';
        c.textAlign = 'right';
        c.fillText('PASS', STAGE.x + leftW - 42, ry + 28);
        c.textAlign = 'left';
      }

      // 右栏：S04 真实豁免单展示 (x=1072..1800)
      const rightX = STAGE.x + leftW + 32;
      const rightW = STAGE.x + STAGE.w - rightX;
      drawCard(c, rightX, bodyY, rightW, bodyH, {
        fill: PALETTE.ink2,
        border: waiverK > 0.2 ? PALETTE.ember : PALETTE.graphite,
        accent: PALETTE.ember,
        alpha: 0.35 + 0.65 * waiverK,
      });

      c.save();
      c.globalAlpha *= 0.35 + 0.65 * waiverK;
      drawPill(c, rightX + 24, bodyY + 24, '.video-qa/waivers.json', PALETTE.ember, 'rgba(255, 176, 32, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '700 24px "Noto Sans SC", sans-serif';
      c.textBaseline = 'top';
      c.fillText('唯一一条豁免：S04 演示黑闪', rightX + 24, bodyY + 72);

      const fields = [
        ['judge', 'black.mid_film'],
        ['guard', RC1_DATA.waiverGuard],
        ['reason', RC1_DATA.waiverReason],
      ];
      for (let i = 0; i < fields.length; i++) {
        const fy = bodyY + 118 + i * 86;
        rrect(c, rightX + 24, fy, rightW - 48, 70, 8);
        c.fillStyle = 'rgba(11, 13, 16, 0.72)';
        c.fill();
        c.lineWidth = 1;
        c.strokeStyle = PALETTE.graphite;
        c.stroke();

        c.fillStyle = PALETTE.ember;
        c.font = '700 15px "JetBrains Mono", monospace';
        c.fillText(fields[i][0], rightX + 40, fy + 14);
        c.fillStyle = PALETTE.bone;
        c.font = '500 17px "JetBrains Mono", "Noto Sans SC", sans-serif';
        c.fillText(fields[i][1], rightX + 40, fy + 40);
      }

      c.fillStyle = PALETTE.ash;
      c.font = '500 16px "Noto Sans SC", sans-serif';
      c.fillText('✓ 理由 ≥ 12 字符 · 未复用历史文案 · 仅覆盖 S04', rightX + 24, bodyY + 392);
      c.restore();

      if (passK > 0.01) {
        drawStamp(c, rightX + rightW - 120, bodyY + bodyH - 58, 'GATE PASS', PALETTE.acid, passK);
      }

      c.restore();
    });
  },
};
