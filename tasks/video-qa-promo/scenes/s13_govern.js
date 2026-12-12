// @ts-check
/**
 * S13 · 三层治理与证据豁免
 */
import timing from '../audio/timing.mjs';
import {
  PALETTE, STAGE, drawCard, drawPill, drawStamp, drawTopRail,
  easeOutCubic, prog, renderFrameWithText, rrect,
} from './_stage.js';

export default {
  id: 's13_govern',
  handlesTransition: true,
  render(ctx) {
    const { f } = ctx;
    const lt = f.lt / (ctx.params?.stretch ?? 1);
    const enterK = easeOutCubic(prog(lt, 0.0, 0.35));
    const step = lt < 2.6 ? 0 : (lt < 4.2 ? 1 : 2);
    const passK = prog(lt, 4.6, 5.2);

    return renderFrameWithText(ctx, () => {
      drawTopRail(ctx, 's13_govern', timing.scenes, timing.total, 1);
      const c = ctx.text.ctx;

      c.save();
      c.globalAlpha = enterK;
      drawPill(c, STAGE.x, STAGE.y + 4, 'GOVERNANCE', PALETTE.ember, 'rgba(255, 176, 32, 0.12)');
      c.fillStyle = PALETTE.bone;
      c.font = '800 38px "Noto Sans SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('三层判定 · 豁免必须写清证据', STAGE.x + 185, STAGE.y);
      c.restore();

      const bodyY = STAGE.y + 72;
      const bodyH = STAGE.h - 76;

      // 左栏：三层闸门（含诚实失败 external.invalid_report）
      const leftW = 740;
      const tiers = [
        { name: 'floor', tag: '红 · 永不可豁免', desc: 'decode.corrupt / spec.* / external.invalid_report (坏报告绝不假绿)', col: PALETTE.signal },
        { name: 'reflex', tag: '琥珀 · --strict 阻断 / 可写证据豁免', desc: 'black.mid_film / facts.unverified / rhythm.off_beat / external.warn', col: PALETTE.ember },
        { name: 'finish', tag: '灰 · 仅遥测 / 永不阻断', desc: 'black.fade_out / audio.loudness_offset / captions.cps_too_high', col: PALETTE.ash },
      ];
      for (let i = 0; i < tiers.length; i++) {
        const t = tiers[i];
        const ty = bodyY + i * 180;
        drawCard(c, STAGE.x, ty, leftW, 160, { fill: PALETTE.ink2, border: t.col, accent: t.col, alpha: enterK });
        c.save();
        c.globalAlpha = enterK;
        drawPill(c, STAGE.x + 26, ty + 24, t.name, t.col, 'rgba(255,255,255,0.05)');
        c.fillStyle = PALETTE.bone;
        c.font = '700 24px "Noto Sans SC", sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText(t.tag, STAGE.x + 150, ty + 28);
        c.fillStyle = PALETTE.ash;
        c.font = '500 18px "JetBrains Mono", "Noto Sans SC", sans-serif';
        c.fillText(t.desc, STAGE.x + 26, ty + 96);
        c.restore();
      }

      // 右栏：waivers.json 三步校验演示
      const rx = STAGE.x + leftW + 36;
      const rw = STAGE.x + STAGE.w - rx;
      const borderCol = step === 2 ? PALETTE.acid : PALETTE.signal;
      drawCard(c, rx, bodyY, rw, bodyH, { fill: PALETTE.ink2, border: borderCol, accent: borderCol, alpha: enterK });
      c.save();
      c.globalAlpha = enterK;
      drawPill(c, rx + 28, bodyY + 28, '.video-qa/waivers.json', PALETTE.cyan, 'rgba(159,232,255,0.10)');

      const cases = [
        { label: '写法①：reason: "ok"', status: '✕ 拒绝：理由 < 12 字符', col: PALETTE.signal },
        { label: '写法②：rule: "*" 通配符', status: '✕ 拒绝：external.* 禁用 *', col: PALETTE.signal },
        { label: '写法③：具体 rule + 完整原因', status: '✓ 合规：写入 waivers.json', col: PALETTE.acid },
      ];
      for (let i = 0; i < cases.length; i++) {
        const cy = bodyY + 84 + i * 114;
        const active = step >= i;
        rrect(c, rx + 28, cy, rw - 56, 94, 10);
        c.fillStyle = active ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.015)';
        c.fill();
        c.strokeStyle = active ? cases[i].col : PALETTE.graphite;
        c.lineWidth = active ? 2 : 1;
        c.stroke();

        c.fillStyle = PALETTE.bone;
        c.font = '700 20px "JetBrains Mono", "Noto Sans SC", sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText(cases[i].label, rx + 48, cy + 20);

        if (active) {
          c.fillStyle = cases[i].col;
          c.font = '700 18px "Noto Sans SC", sans-serif';
          c.fillText(cases[i].status, rx + 48, cy + 58);
        }
      }

      c.fillStyle = PALETTE.ash;
      c.font = '500 17px "Noto Sans SC", sans-serif';
      c.fillText('逐字复用理由触发 waiver.reused_reason · 同 judge ≥ 3 次标 house_style', rx + 28, bodyY + 440);

      if (passK > 0.01) {
        drawStamp(c, rx + rw - 120, bodyY + bodyH - 56, 'ARCHIVED', PALETTE.acid, passK);
      }
      c.restore();
    });
  },
};
