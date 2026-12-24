// @ts-check
/**
 * _stage.js —— 《卡点》v2 共享视觉体系与版面原语。
 *
 * 严格遵守 B 站横版安全区（--platform bilibili：顶 10% / 底 12% / 左右各 5%）：
 *   y =   0..108  顶部净空
 *   y = 112..150  贯穿全片的 40 齿孔时间轴 + 红播放头 + 波形包络
 *   y = 174..844  主舞台（x = 120..1800，左右留白 6.25%）
 *   y = 864..934  单行硬字幕保留带
 *   y = 950..1080 底部净空
 */

export const PALETTE = {
  ink: '#0B0D10',
  ink2: '#13171D',
  ink3: '#192029',
  graphite: '#2B323D',
  ash: '#8A9199',
  bone: '#F2F4F6',
  signal: '#FF3B30',   // floor / NG / playhead
  ember: '#FFB020',    // reflex / warning
  acid: '#19C37D',     // PASS / verified
  cyan: '#9FE8FF',     // code / data / SHA
};

export const SAFE = {
  top: 108,
  bot: 950,
  left: 115,
  right: 1805,
};

export const RAIL = {
  x: 120,
  y: 112,
  w: 1680,
  h: 38,
  sprockets: 40,
};

export const STAGE = {
  x: 120,
  y: 174,
  w: 1680,
  h: 616,
};

export function clamp01(x) {
  return x <= 0 ? 0 : x >= 1 ? 1 : x;
}

export function prog(t, a, b) {
  return clamp01((t - a) / Math.max(1e-6, b - a));
}

export function easeOutCubic(x) {
  const k = clamp01(x);
  return 1 - Math.pow(1 - k, 3);
}

export function easeOutBack(x) {
  const k = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
}

export function lerp(a, b, k) {
  return a + (b - a) * k;
}

export function fmtTime(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s - m * 60;
  return `${String(m).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export function fillBox(c, x, y, w, h) {
  if (typeof c.fillRect === 'function') {
    c.fillRect(x, y, w, h);
    return;
  }
  c.beginPath();
  c.rect(x, y, w, h);
  c.fill();
}

export function rrect(c, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  if (typeof c.quadraticCurveTo !== 'function') {
    if (typeof c.roundRect === 'function') {
      c.beginPath();
      c.roundRect(x, y, w, h, rr);
      return;
    }
    c.beginPath();
    c.rect(x, y, w, h);
    return;
  }
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr);
  c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr);
  c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
}

export function drawCard(c, x, y, w, h, opts = {}) {
  const {
    radius = 12,
    fill = PALETTE.ink2,
    border = PALETTE.graphite,
    borderWidth = 1.5,
    accent = null,
    alpha = 1,
  } = opts;
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha *= alpha;
  rrect(c, x, y, w, h, radius);
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = borderWidth;
  c.strokeStyle = border;
  c.stroke();
  if (accent) {
    c.beginPath();
    c.moveTo(x + radius, y + 1);
    c.lineTo(x + w - radius, y + 1);
    c.lineWidth = 3;
    c.strokeStyle = accent;
    c.stroke();
  }
  c.restore();
}

export function drawPill(c, x, y, label, color, bg = 'rgba(255,255,255,0.06)', opts = {}) {
  const {
    font = '600 17px "JetBrains Mono", "Noto Sans SC", monospace',
    px = 12,
    h = 30,
    border = color,
    alpha = 1,
  } = opts;
  c.save();
  c.globalAlpha *= alpha;
  c.font = font;
  const tw = c.measureText(label).width;
  const w = Math.ceil(tw + px * 2);
  rrect(c, x, y, w, h, 7);
  c.fillStyle = bg;
  c.fill();
  c.lineWidth = 1.25;
  c.strokeStyle = border;
  c.stroke();
  c.fillStyle = color;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillText(label, x + px, y + h / 2 + 0.5);
  c.restore();
  return w;
}

export function drawStamp(c, cx, cy, label, color, k = 1) {
  if (k <= 0.01) return;
  const s = lerp(1.55, 1.0, easeOutBack(k));
  c.save();
  c.globalAlpha *= clamp01(k * 1.4);
  c.translate(cx, cy);
  c.rotate(-0.14);
  c.scale(s, s);
  c.font = '800 32px "JetBrains Mono", "Noto Sans SC", sans-serif';
  const tw = c.measureText(label).width;
  const w = tw + 34;
  const h = 50;
  rrect(c, -w / 2, -h / 2, w, h, 8);
  c.fillStyle = 'rgba(11, 13, 16, 0.90)';
  c.fill();
  c.lineWidth = 3.5;
  c.strokeStyle = color;
  c.stroke();
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, 0, 1);
  c.restore();
}

/**
 * 绘制贯穿全片的顶部 40 齿孔时间轴（y = 112..150，避开 B 站顶/底安全区）。
 */
export function drawTopRail(ctx, activeId, scenes, totalDur, sweepK = 1) {
  const { f, text } = ctx;
  const c = text.ctx;
  const total = Math.max(1, totalDur || 80);
  const k = easeOutCubic(sweepK);
  const railRightW = 230;
  const trackX = RAIL.x;
  const trackW = (RAIL.w - railRightW) * k;

  c.save();
  // 轨道底框
  rrect(c, trackX, RAIL.y, Math.max(40, trackW), RAIL.h, 8);
  c.fillStyle = 'rgba(19, 23, 29, 0.92)';
  c.fill();
  c.lineWidth = 1.25;
  c.strokeStyle = PALETTE.graphite;
  c.stroke();

  if (k > 0.15) {
    c.save();
    rrect(c, trackX, RAIL.y, Math.max(40, trackW), RAIL.h, 8);
    c.clip();

    // 40 齿孔（上下缘小孔）
    const spStep = (RAIL.w - railRightW) / RAIL.sprockets;
    c.fillStyle = 'rgba(138, 145, 153, 0.35)';
    for (let i = 0; i < RAIL.sprockets; i++) {
      const sx = trackX + i * spStep + spStep * 0.32;
      fillBox(c, sx, RAIL.y + 4, 8, 4);
      fillBox(c, sx, RAIL.y + RAIL.h - 8, 8, 4);
    }

    // 17 个镜头切点刻度 & 当前段高亮
    if (Array.isArray(scenes)) {
      for (const sc of scenes) {
        const u0 = sc.start / total;
        const u1 = (sc.start + sc.slot) / total;
        const x0 = trackX + u0 * (RAIL.w - railRightW);
        const sw = Math.max(2, (u1 - u0) * (RAIL.w - railRightW));
        if (sc.id === activeId) {
          c.fillStyle = 'rgba(159, 232, 255, 0.14)';
          fillBox(c, x0, RAIL.y + 10, sw, RAIL.h - 20);
        }
        c.fillStyle = 'rgba(138, 145, 153, 0.45)';
        fillBox(c, x0, RAIL.y + 9, 1.5, RAIL.h - 18);
      }
    }

    // 迷你确定性波形（纯 f.t 函数）
    const bars = 96;
    const bw = (RAIL.w - railRightW) / bars;
    c.fillStyle = 'rgba(159, 232, 255, 0.32)';
    for (let i = 0; i < bars; i++) {
      const u = i / bars;
      const beatWave = Math.abs(Math.sin((u * total * 2) * Math.PI));
      const mod = 0.45 + 0.55 * Math.abs(Math.sin(i * 1.37 + 0.4));
      const bh = 3 + beatWave * mod * 11;
      fillBox(c, trackX + i * bw + 3, RAIL.y + RAIL.h / 2 - bh / 2, Math.max(2, bw * 0.45), bh);
    }

    // 红色播放头
    const playX = trackX + clamp01(f.t / total) * (RAIL.w - railRightW);
    c.fillStyle = PALETTE.signal;
    fillBox(c, playX - 1.5, RAIL.y + 2, 3, RAIL.h - 4);
    c.beginPath();
    c.moveTo(playX - 6, RAIL.y);
    c.lineTo(playX + 6, RAIL.y);
    c.lineTo(playX, RAIL.y + 7);
    c.closePath();
    c.fill();

    c.restore();
  }

  // 右侧时间码 & BPM 铭牌
  const badgeX = RAIL.x + RAIL.w - railRightW + 14;
  drawCard(c, badgeX, RAIL.y, railRightW - 14, RAIL.h, {
    radius: 8,
    fill: PALETTE.ink2,
    border: PALETTE.graphite,
    alpha: clamp01(k * 1.5),
  });
  c.fillStyle = PALETTE.bone;
  c.font = '600 17px "JetBrains Mono", monospace';
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillText(fmtTime(f.t), badgeX + 14, RAIL.y + RAIL.h / 2 + 0.5);
  c.fillStyle = PALETTE.cyan;
  c.textAlign = 'right';
  c.fillText('120 BPM', RAIL.x + RAIL.w - 14, RAIL.y + RAIL.h / 2 + 0.5);

  c.restore();
}

export function renderFrameWithText(ctx, drawFn, post = {}) {
  const { gl, P, text, comp } = ctx;
  gl.clear(ctx.out, [P.ink[0], P.ink[1], P.ink[2]]);
  text.clear();
  drawFn(ctx);
  text.upload();
  comp.draw(gl, text, ctx.out, { premult: false });
  return { bloom: 0.14, grain: 0.012, ...post };
}
