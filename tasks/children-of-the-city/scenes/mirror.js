import { W, H, RED, halo, line, rect, shape, skyline, slide, wash } from './drawing.js';

const origin = [14, 19];
const rim = Array.from({ length: 20 }, (_, i) => {
  const angle = i / 20 * Math.PI * 2;
  const x = Math.sin(angle) ** 3 * 318;
  const y = -17 * (13 * Math.cos(angle) - 5 * Math.cos(2 * angle)
    - 2 * Math.cos(3 * angle) - Math.cos(4 * angle));
  return [x, y + 13];
});
const ring = rim.map(([x, y], i) => {
  const scale = 0.31 + 0.29 * skyline[i][0];
  return [origin[0] + (x - origin[0]) * scale, origin[1] + (y - origin[1]) * scale];
});
const fragments = rim.flatMap((point, i) => {
  const j = (i + 1) % rim.length;
  return [[origin, ring[i], ring[j]], [ring[i], point, rim[j]], [ring[i], rim[j], ring[j]]];
}).map((points, i) => {
  const x = points.reduce((total, point) => total + point[0], 0) / points.length;
  const y = points.reduce((total, point) => total + point[1], 0) / points.length;
  const [a, b, d] = skyline[i];
  return { points, x, y, a, b, d };
});

function polygon(c, points) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
  c.closePath();
}

function reflection(c, t, drift) {
  const sky = c.createLinearGradient(-330, -230, 370, 335);
  sky.addColorStop(0, '#6a9296');
  sky.addColorStop(0.28, '#b3c5b1');
  sky.addColorStop(0.55, '#4f6e74');
  sky.addColorStop(1, '#253e47');
  rect(c, sky, -400, -370, 800, 760);
  const offset = Math.sin(t * 0.72) * 42 + drift;
  for (let i = 0; i < 20; i++) {
    const [left, top, lit] = skyline[i];
    const x = 42 * i - 420 + offset;
    const y = 42 - 220 * top;
    const width = 29 + left * 11;
    rect(c, i % 3 ? '#28434b' : '#3c5d63', x, y, width, 385);
    shape(c, '#72938d', [[x, y], [x + width, y], [x + width + 7, y - 7], [x + 7, y - 7]]);
    if (lit > 0.35) {
      for (let row = 0; row < 4; row++) {
        rect(c, row === 1 && i === 11 ? RED : '#b6c8a488', x + 7 + row % 2 * 5, y + 13 + row * 17, 8, 3);
      }
    }
  }
  const sweep = -540 + ((t - 137.61) * 171) % 1130;
  shape(c, '#e8efce45', [[sweep - 96, 350], [sweep + 36, 350], [sweep + 405, -350], [sweep + 287, -350]]);
  line(c, '#e7f2d99a', 4, [[sweep + 41, 350], [sweep + 410, -350]]);
}

export function mirrorHeart(c, t, p, beat) {
  wash(c, 0, H, ['#17272f', '#3f555c', '#58736e', '#223941']);
  halo(c, W * 0.5 - Math.sin(p * 5) * 175, 507, 671, '#afd3b172');
  const crack = slide((t - 140.12) / 0.78);
  const pulse = slide((t - 142.26) / 0.25);
  c.save();
  c.translate(W / 2 + 39 * Math.sin(p * 3), 471 - 18 * slide(p));
  c.rotate(-0.045 + 0.09 * p);
  const size = 0.91 + 0.12 * slide(p) + beat * 0.028;
  c.scale(size, size);

  if (crack <= 0) {
    c.save();
    polygon(c, rim);
    c.clip();
    reflection(c, t, 0);
    c.restore();
    line(c, '#b7c7ba', 10, [...rim, rim[0]]);
    line(c, '#f0f0d3', 2.5, [...rim, rim[0]]);
  } else {
    const age = Math.max(0, t - 141.21);
    const burst = 1 - Math.exp(-5.5 * age);
    const drift = Math.max(0, t - 141.41);
    c.lineJoin = 'round';
    for (const shard of fragments) {
      const { points, x, y, a, b, d } = shard;
      const separation = (31 + 61 * a) * burst + (15 + 25 * b) * drift + 29 * pulse;
      const angle = Math.atan2(y - origin[1], x - origin[0]);
      const dx = Math.cos(angle) * separation;
      const dy = Math.sin(angle) * separation + drift * drift * (3 + d * 5);
      c.save();
      c.translate(x + dx, y + dy);
      c.rotate((d - 0.5) * (burst * 0.88 + drift * 0.21));
      c.translate(-x, -y);
      c.save();
      polygon(c, points);
      c.clip();
      reflection(c, t, (a - 0.5) * (crack * 9 + burst * 62));
      if (a < 0.27 || a > 0.73) {
        rect(c, a < 0.27 ? '#122b3739' : '#d6e7c94d', -670, -600, 1340, 1200);
      }
      c.restore();
      const edge = (a > 0.69 ? 0.84 : 0.57) * crack;
      c.globalAlpha = edge;
      line(c, a > 0.69 ? '#f3f3d7' : '#9fb9b1', 1.15 + burst * 1.7, [...points, points[0]]);
      c.restore();
    }
    const glint = Math.exp(-Math.max(t - 141.21, 0) * 7) * burst;
    if (glint > 0.002) {
      c.globalAlpha = glint;
      halo(c, ...origin, 196, '#edf1cfff');
      c.globalAlpha = 1;
    }
    for (let i = 0; i < 27 && burst > 0; i++) {
      const [a, b, d] = skyline[i + 22];
      const angle = 2 * Math.PI * a;
      const radius = (112 + 194 * b) * burst + (47 + d * 35) * drift;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius + 9 * drift ** 2;
      shape(c, i % 7 === 0 ? '#c77e67' : '#c2d0bc', [[x, y], [x + 4 + d * 7, y - 10 * b], [x + 2, y + 5]]);
    }
  }
  c.restore();
}
