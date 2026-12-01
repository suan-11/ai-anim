import { rng } from '../../../src/core/util.js';

export const W = 1920;
export const H = 1080;
export const PAPER = '#e0eeeb';
export const RED = '#f4674f';
export const MINT = '#9bc9c0';

const random = rng(119);
export const skyline = Array.from({ length: 64 }, () => [
  random(), random(), random(), random(), random(),
]);
const scratches = Array.from({ length: 94 }, () => [
  random() * W, random() * H, random(), random(),
]);

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const slide = (x) => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};

export function rect(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

export function shape(c, color, points) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

export function line(c, color, width, points) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

export function ellipse(c, color, x, y, rx, ry) {
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

export function wash(c, y, bottom, colors) {
  const gradient = c.createLinearGradient(0, y, 0, bottom);
  colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color));
  rect(c, gradient, 0, y, W, bottom - y);
}

export function halo(c, x, y, r, tint) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, tint);
  gradient.addColorStop(1, '#ffffff00');
  rect(c, gradient, x - r, y - r, 2 * r, 2 * r);
}

export function text(c, value, x, y, size, {
  color = PAPER, weight = 500, family = 'Archivo, Arial, sans-serif', align = 'center',
} = {}) {
  c.font = `${weight} ${size}px ${family}`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(value, x, y);
}

export const MONO = '"IBM Plex Mono", Consolas, monospace';

export function film(c, t, strength = 1) {
  for (const [x, y, speed, phase] of scratches) {
    c.globalAlpha = (0.07 + phase * 0.12) * strength;
    const py = (y + t * (70 + speed * 440)) % H;
    const px = x + (H - py) * 0.11 - 55;
    line(c, phase > 0.9 ? PAPER : MINT, 0.7 + phase, [[px, py], [px - 8, py + 17 + speed * 24]]);
  }
  c.globalAlpha = 1;
}

export function frame(c) {
  wash(c, 860, H, ['#0b121500', '#101719d1', '#101719']);
  rect(c, '#101719', 0, 0, W, 38);
  rect(c, '#101719', 0, H - 42, W, 42);
}

function wallPoint(corners, across, down) {
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  return [0, 1].map((axis) => {
    const top = topLeft[axis] + across * (topRight[axis] - topLeft[axis]);
    const bottom = bottomLeft[axis] + across * (bottomRight[axis] - bottomLeft[axis]);
    return top + down * (bottom - top);
  });
}

export function facadeSeams(c, corners, floors, bays = 3) {
  for (let row = 1; row < floors; row++) {
    const down = row / floors;
    line(c, '#122d3745', 1.6, [wallPoint(corners, 0, down), wallPoint(corners, 1, down)]);
    if (row % 3 === 1) {
      line(c, '#9db7a62f', 1, [wallPoint(corners, 0, down - 0.006), wallPoint(corners, 1, down - 0.006)]);
    }
  }
  for (let col = 1; col < bays; col++) {
    const across = col / bays + 0.016;
    line(c, '#adc3ae20', 1.3, [wallPoint(corners, across, 0), wallPoint(corners, across, 1)]);
  }
  const edge = [wallPoint(corners, 0.81, 0), corners[1], corners[2], wallPoint(corners, 0.81, 1)];
  shape(c, '#132e3422', edge);
}

export function glassWindow(c, x, y, width, height, lit, seed = 0) {
  rect(c, '#1d353e', x, y, width, height);
  rect(c, '#a1b8a253', x, y, width, Math.max(1, height * 0.105));
  const inset = Math.max(1, width * 0.12);
  const glass = lit ? (seed > 0.65 ? '#b3bd96' : '#879f85') : '#476366';
  rect(c, glass, x + inset, y + height * 0.19, width - 2 * inset, height * 0.66);
  if (height >= 12 && width > 11) {
    const offset = width * (seed > 0.58 ? 0.64 : 0.47);
    rect(c, '#203f436f', x + offset, y + height * 0.14, Math.max(1, width * 0.073), height * 0.73);
    if (seed > 0.37) {
      rect(c, '#c7dac346', x + inset + 1, y + height * 0.25, Math.max(1, offset - inset - 2), height * 0.23);
    }
    rect(c, '#081f2866', x + inset, y + height * 0.7, width - 2 * inset, height * 0.17);
  }
  rect(c, '#7e99865b', x, y + height, width, Math.max(1, height * 0.065));
}

export function walker(c, from, to = from, progress = 0, { umbrella = true, facingAway = false } = {}) {
  const [x0, y0, initialScale] = from;
  const dx = to[0] - x0;
  const dy = to[1] - y0;
  const scale = initialScale + (to[2] - initialScale) * progress;
  const distance = Math.hypot(dx, dy * 1.4);
  const cycles = distance / ((initialScale + to[2]) * 21);
  const gait = progress * cycles;
  const moving = cycles > 0;
  const side = !facingAway && moving;
  const facing = dx < 0 && side ? -1 : 1;
  const oscillation = moving ? Math.sin(gait * Math.PI * 2) : 0;
  const bob = moving ? -2.8 * Math.sin(gait * Math.PI * 2) ** 2 : 0;
  c.save();
  c.translate(x0 + dx * progress, y0 + dy * progress);
  c.scale(scale, scale);
  ellipse(c, '#0914166d', 0, 7, 33, 6);

  const stance = 0.59;
  for (const foot of [-1, 1]) {
    const offset = foot < 0 ? 0 : 0.5;
    const cycle = Math.floor(gait + offset);
    const phase = gait + offset - cycle;
    const swing = clamp01((phase - stance) / (1 - stance));
    // A planted shoe keeps the same path coordinate until the next swing.
    const contact = moving ? (cycle - offset + stance / 2 + slide(swing)) / cycles : 0;
    const relative = moving ? (contact - progress) / scale : 0;
    const lift = moving ? Math.sin(Math.PI * swing) * 9 : 0;
    const ankleX = foot * (side ? 3.5 : 8) + dx * relative;
    const ankleY = foot * (side ? 2 : 0) + dy * relative - lift - 3;
    const kneeX = foot * 6 + dx * relative * 0.47 + (side ? facing : foot * 0.5) * lift * 0.35;
    const kneeY = -24 + dy * relative * 0.36 - lift * 0.43;
    const tint = foot < 0 ? '#a6b7ad' : '#d6dfcd';
    c.lineCap = 'round';
    line(c, tint, 10, [[foot * 7, -49 + bob], [kneeX, kneeY], [ankleX, ankleY]]);
    line(c, foot < 0 ? '#a8b8a6' : '#e3e6d3', 7, [
      [ankleX - 2 * facing, ankleY + 1], [ankleX + (side ? 7 * facing : 3), ankleY + 1],
    ]);
  }

  c.translate(0, bob);
  c.scale(facing, 1);
  c.rotate(side ? 0.08 + 0.023 * oscillation : 0.026 * oscillation);
  const headShade = c.createLinearGradient(-11, -136, 13, -120);
  headShade.addColorStop(0, '#dde4cb');
  headShade.addColorStop(0.61, '#e9ebd6');
  headShade.addColorStop(1, '#b7cbbb');
  c.beginPath();
  c.moveTo(-7, -119);
  c.quadraticCurveTo(-15, -125, -11, -135);
  c.quadraticCurveTo(-9, -143, 1, -142);
  c.quadraticCurveTo(10, -142, 10, -132);
  if (side) c.lineTo(12.6, -127);
  c.quadraticCurveTo(9, -124, 6, -120);
  c.quadraticCurveTo(0, -116, -7, -119);
  c.closePath();
  c.fillStyle = headShade;
  c.fill();
  c.beginPath();
  c.moveTo(-8, -117);
  c.quadraticCurveTo(-18, -115, -22, -106);
  c.quadraticCurveTo(-18, -74, -29 - oscillation * 4, -40);
  c.quadraticCurveTo(-10, -37, 1, -46);
  c.quadraticCurveTo(12, -40, 24 - oscillation * 5, -44);
  c.quadraticCurveTo(16, -74, 18, -106);
  c.quadraticCurveTo(12, -113, 6, -116);
  c.closePath();
  const coatShade = c.createLinearGradient(-25, -103, 24, -40);
  coatShade.addColorStop(0, '#f1f0d9');
  coatShade.addColorStop(0.52, '#dce6d2');
  coatShade.addColorStop(1, '#9eb9b0');
  c.fillStyle = coatShade;
  c.fill();
  if (facingAway) {
    line(c, '#acc3b68e', 2.4, [[-14, -109], [1, -104], [14, -109]]);
    line(c, '#94ae9e96', 1.35, [[1, -104], [0, -73], [2 - oscillation * 3, -46]]);
  } else {
    shape(c, '#b6cbb9', [[-8, -118], [1, -108], [-4, -100], [-11, -110]]);
    shape(c, '#edf0d9', [[6, -115], [12, -110], [7, -101], [1, -108]]);
    line(c, '#9eb7a594', 1.5, [[1, -108], [0, -76], [3 - oscillation * 3, -47]]);
    line(c, '#a8bdab9f', 1.1, [[7, -79], [14, -81]]);
  }
  line(c, '#f5f0d8b5', 1.5, [[-18, -98], [-20, -67], [-26 - oscillation * 3, -43]]);
  line(c, '#b8ccba', 8.5, [[-16, -103], [-23 + oscillation * 4, -86], [-19 + oscillation * 6, -75]]);
  if (!umbrella) {
    line(c, '#dce5cf', 7.2, [[14, -104], [21 - oscillation * 4, -87], [18 - oscillation * 5, -73]]);
    ellipse(c, '#e6e7cf', 18 - oscillation * 5, -73, 3, 4);
  }
  if (umbrella) {
    const shaft = 14 + oscillation * 2;
    line(c, '#d7e5cb', 7.5, [[14, -105], [23, -90], [shaft, -85]]);
    line(c, '#9db8ac', 2, [[shaft, -79], [shaft + 1, -163]]);
    c.beginPath();
    c.moveTo(-62, -149);
    c.quadraticCurveTo(5, -218, 72, -149);
    c.quadraticCurveTo(51, -155, 29, -148);
    c.quadraticCurveTo(8, -156, -13, -149);
    c.quadraticCurveTo(-39, -155, -62, -149);
    const canopy = c.createLinearGradient(-57, -150, 57, -173);
    canopy.addColorStop(0, '#223d47');
    canopy.addColorStop(0.46, '#335762');
    canopy.addColorStop(1, '#1b3640');
    c.fillStyle = canopy;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = '#abc4b6';
    c.stroke();
    c.beginPath();
    c.moveTo(-13, -149);
    c.quadraticCurveTo(-14, -172, 5, -183);
    c.quadraticCurveTo(28, -178, 29, -148);
    c.strokeStyle = '#83a69e';
    c.lineWidth = 1;
    c.stroke();
  }
  c.restore();
}

export function skylineView(c, t, { horizon = 690, zoom = 1, pan = 0, signal = 1, power = 0.7 } = {}) {
  wash(c, 0, H, ['#162124', '#385356', '#759691', '#233e42']);
  halo(c, 1120 + pan * 0.3, horizon - 80, 660, '#a2cbbd79');
  c.save();
  c.translate(960 + pan, horizon);
  c.scale(zoom, zoom);
  for (let layer = 0; layer < 3; layer++) {
    const count = 22 - layer * 5;
    const pitch = [120, 160, 218][layer];
    const shift = [-60, 22, -78][layer] + Math.sin(t * 0.12) * (layer + 1) * 24;
    for (let i = 0; i < count; i++) {
      const [a, b, d, e] = skyline[i + layer * 22];
      const x = (i - count * 0.5) * pitch + shift;
      const w = pitch * (0.53 + a * 0.34);
      const height = 118 + b * (225 + layer * 54);
      const y = -height + layer * 72;
      const side = w * 0.28;
      const left = (x * zoom + 960 + pan);
      if (left > W + 30 || left + (w + side) * zoom < -30) continue;
      const front = [[x, y], [x + w, y], [x + w, y + height + 212], [x, y + height + 212]];
      const flank = [[x + w, y], [x + w + side, y - 24], [x + w + side, 252], [x + w, 252]];
      rect(c, ['#4b686b', '#355155', '#243e47'][layer], x, y, w, height + 212);
      shape(c, ['#5d7b78', '#456263', '#355257'][layer], flank);
      shape(c, ['#76928c', '#5a7674', '#416268'][layer], [
        [x, y], [x + side, y - 24], [x + w + side, y - 24], [x + w, y],
      ]);
      if (d > 0.62) {
        line(c, '#20363b', 3, [[x + w * 0.51, y], [x + w * 0.51, y - 57 - e * 50]]);
      }
      if (layer > 0) {
        const floors = Math.floor(height / 35);
        facadeSeams(c, front, Math.floor((height + 212) / 35), d > 0.42 ? 3 : 2);
        facadeSeams(c, flank, Math.floor((252 - y) / 45), 2);
        rect(c, '#8faca163', x, y + 4, w, 2.2);
        for (let row = 0; row < floors; row++) {
          const wy = y + 20 + row * 34;
          for (let col = 0; col < 4; col++) {
            const gate = Math.sin(i * 4.9 + row * 9.1 + col * 2.3 + Math.floor(t * 0.52) * 0.7);
            const px = x + 11 + col * (w - 22) / 4;
            const seed = skyline[(i + col * 11 + row * 3) % skyline.length][2];
            const lit = gate > 1 - power * 1.52;
            glassWindow(c, px, wy, w * (0.094 + 0.04 * a), 9 + layer * 4, lit, seed);
          }
        }
      }
      if (layer === 2 && i === 7 && signal > 0.01) {
        c.globalAlpha = signal;
        const sx = x + w * 0.31;
        halo(c, sx, y + 67, 92, '#ff553bc4');
        rect(c, RED, sx - 12, y + 63, 24, 7);
        c.globalAlpha = 1;
      }
    }
  }
  c.restore();
}

export function corridor(c, t, {
  x = 960, y = 400, speed = 0.7, street = false, red = 0.7, stride = t,
} = {}) {
  wash(c, 0, H, ['#23383d', '#526e6c', '#2a4345', '#17272e']);
  halo(c, x, y, 520, '#a9cbc177');
  shape(c, '#193036', [[0, H], [x - 62, y], [x + 64, y], [W, H]]);
  shape(c, '#2c4143', [[0, H], [x - 72, y], [x - 48, y], [580, H]]);
  shape(c, '#2c4143', [[1340, H], [x + 48, y], [x + 73, y], [W, H]]);
  for (const side of [-1, 1]) {
    line(c, '#678580', 2, [[x, y], [960 + side * 476, H]]);
    line(c, '#354f52', 2, [[x, y], [960 + side * 206, H]]);
  }
  const spacing = 1.15;
  const offset = (stride * speed) % spacing;
  for (let i = 10; i >= 0; i--) {
    const z = 0.82 + (i + 1) * spacing - offset;
    const k = 1 / z;
    const floor = y + 825 * k;
    const top = y - (street ? 690 : 525) * k;
    const inner = 500 * k;
    const outer = 1180 * k;
    const slant = 165 * k;
    if (street) {
      const rx = x + Math.sin(i * 1.9) * 300 * k;
      rect(c, '#9dc0ad33', rx - 85 * k, floor, 170 * k, 5 * k);
    } else {
      line(c, '#567475', 4 * k, [[x - inner, floor], [x + inner, floor]]);
      line(c, '#87a39b', 8 * k, [[x - inner, top], [x + inner, top]]);
    }
    for (const side of [-1, 1]) {
      const xi = x + side * inner;
      const xo = x + side * outer;
      const wall = [[xi, top], [xo, top - slant], [xo, floor + slant], [xi, floor]];
      shape(c, street ? '#253e44' : '#2a4449', wall);
      if (k > 0.18) facadeSeams(c, wall, 7, 5);
      line(c, '#6a8783', 4 * k, [[xi, top], [xi, floor]]);
      for (let n = 0; n < 4; n++) {
        const a = (n + 1) * 0.16;
        const py = top + (floor - top) * a;
        line(c, '#54716f', 2.8 * k, [[xi, py], [xo, py - slant * (1 - 2 * a)]]);
        const lit = (i + n + (side + 1) * 2) % 4 === 1;
        for (let bay = 0; bay < 3; bay++) {
          const u = 0.11 + bay * 0.272;
          const window = [wallPoint(wall, u, a + 0.019), wallPoint(wall, u + 0.19, a + 0.019),
            wallPoint(wall, u + 0.19, a + 0.068), wallPoint(wall, u, a + 0.068)];
          shape(c, '#173138', window);
          const glass = [wallPoint(wall, u + 0.014, a + 0.024), wallPoint(wall, u + 0.178, a + 0.024),
            wallPoint(wall, u + 0.178, a + 0.056), wallPoint(wall, u + 0.014, a + 0.056)];
          shape(c, lit && bay !== 1 ? '#9faf95' : '#5c7c75', glass);
          line(c, '#a3bbaa70', 2 * k, [window[3], window[2]]);
        }
      }
    }
    if (i % 4 === 1) {
      const px = x + 450 * k;
      c.globalAlpha = red;
      halo(c, px, top + 105 * k, 93 * k, '#f5523eaa');
      rect(c, RED, px - 8 * k, top + 100 * k, 16 * k, 10 * k);
      c.globalAlpha = 1;
    }
  }
}

export function ripples(c, t, y, strength, pulse) {
  wash(c, y, H, ['#182e33', '#294c50', '#233c42', '#17262d']);
  halo(c, 890, y + 87, 490, '#87c6bb59');
  halo(c, 1180, y + 107, 245, '#fb634e67');
  for (let i = 0; i < 80; i++) {
    const [a, b, d, r] = skyline[i % skyline.length];
    const age = (b + t * (0.09 + d * 0.09)) % 1;
    const py = y + age ** 1.6 * (H - y);
    const px = a * W + Math.sin(t * 2.8 + r * 33) * age * 47;
    const width = 10 + age * (38 + 270 * r);
    c.globalAlpha = (0.35 + d * 0.4) * strength * Math.sin(age * Math.PI);
    rect(c, i % 11 === 0 ? RED : MINT, px - width * 0.5, py, width, 1 + age * d * 6);
  }
  for (let i = 0; i < 12; i++) {
    const age = (t * 0.73 + i / 12) % 1;
    c.globalAlpha = (1 - age) * strength * (0.42 + pulse * 0.2);
    const px = 1170 + Math.sin(i * 2.1 + t) * (21 + age * 103);
    rect(c, RED, px - age * 54, y + 18 + age * (H - y - 33), 19 + age * 108, 2 + age * 5);
  }
  c.globalAlpha = 1;
}
