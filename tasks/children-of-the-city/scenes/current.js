import { H, RED, W, ellipse, halo, line, rect, shape, skyline, slide, wash } from './drawing.js';
import { threadStroke } from './threads.js';

function wake(c, x, y, t, phase, color) {
  for (let i = 0; i < 5; i++) {
    const age = (t * 0.68 + i * 0.19) % 1;
    c.globalAlpha = (1 - age) * phase * 0.58;
    c.beginPath();
    c.ellipse(x - age * 27, y + age * 29, 25 + age * 185, 4 + age * 39, 0, 0, Math.PI * 2);
    c.lineWidth = 1.3 + 1.25 * (1 - age);
    c.strokeStyle = color;
    c.stroke();
  }
  c.globalAlpha = 1;
}

function gutter(c, t, current) {
  wash(c, 0, H, ['#1a2d34', '#394d4e', '#2b454b', '#142931']);
  rect(c, '#34484b', -300, -100, 2550, 480);
  rect(c, '#536562', -300, 299, 2550, 71);
  for (let i = 0; i < 15; i++) {
    const x = -200 + i * 179;
    const shade = skyline[i][0];
    line(c, '#172d36a4', 4, [[x, 298], [x, 349], [x + 17, 374]]);
    rect(c, shade > 0.42 ? '#6475704f' : '#80948938', x + 10, 313, 137, 3);
  }
  rect(c, '#172e35', -300, 364, 2550, 24);
  rect(c, '#959a8066', -300, 385, 2550, 3.2);
  halo(c, 1408, 530, 473, '#8bb4aa78');
  halo(c, 780, 483, 465, '#a6a6833a');
  for (let i = 0; i < 62; i++) {
    const [a, b, d] = skyline[i];
    const baseline = 396 + b * 612;
    const range = 2380;
    const x = ((a * range + t * (25 + d * 41) + current * d * 97) % range) - 265;
    const width = 17 + d * 111 + b * 45;
    c.globalAlpha = (0.41 + 0.28 * Math.sin(t * 2.7 + a * 26)) * (0.89 - b * 0.25);
    rect(c, i % 8 === 2 ? '#b68167' : '#829e93', x, baseline, width, 1.1 + 1.9 * b);
  }
  c.globalAlpha = 1;
}

function drain(c, t, pull) {
  const x = 1450;
  const y = 564;
  ellipse(c, '#172d36', x, y, 147, 53);
  ellipse(c, '#677d72', x, y - 3, 134, 44);
  ellipse(c, '#1d3038', x, y - 4, 123, 38);
  for (let i = -5; i <= 5; i++) {
    const local = i * 20;
    const span = 34 * Math.sqrt(1 - (local / 124) ** 2);
    line(c, '#63746b', 3.2, [[x + local, y - 4 - span], [x + local + 7, y - 4 + span]]);
  }
  wake(c, x - 27, y + 31, t, 0.27 + pull * 0.66, '#9bb6a7');
}

function paperBoat(c, t, x, y, sink) {
  const rock = Math.sin(t * 3.8) * 0.053;
  const collapse = slide((sink - 0.29) / 0.62);
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.rect(-280, -195, 560, 220);
  c.clip();
  c.translate(11 * sink, 119 * sink);
  c.rotate(rock + collapse * 0.65);
  const fold = 1 - collapse * 0.23;
  shape(c, '#819a8d', [[-153, -17], [-94, 37], [98, 38], [158, -1], [47, 6], [-64, -8]]);
  shape(c, '#c1cbb0', [[-153, -17], [-73, -22], [-12, -86 * fold], [47, 6], [153, -1], [86, 29], [-94, 31]]);
  shape(c, '#eef0ce', [[-73, -22], [-12, -86 * fold], [2, -25], [47, 6], [-42, 3]]);
  shape(c, '#9eaf9a', [[-12, -86 * fold], [2, -25], [85, -16], [47, 6]]);
  line(c, '#6b8b82', 1.8, [[-153, -17], [-42, 3], [47, 6], [153, -1]]);
  line(c, '#e7dcc1', 1.5, [[-94, 27], [86, 25]]);
  c.globalAlpha = 1 - collapse * 0.8;
  line(c, RED, 3.5, [[-35, -26], [1, -24], [46, 4]]);
  ellipse(c, '#f2ae86', 1, -24, 3.3, 2.1);
  c.restore();
}

function flow(t, p) {
  const elapsed = t - 123.49;
  const pull = slide((elapsed - 1.05) / 3.92);
  const sink = slide((elapsed - 2.61) / 1.7);
  const after = slide((elapsed - 4.08) / 1.28);
  const x = 750 + 570 * pull + 52 * p;
  const y = 652 - 72 * pull + Math.sin(elapsed * 4.3) * (6 - after * 4);
  const carry = slide((elapsed - 4.29) / 3.64);
  const taut = slide((elapsed - 6.72) / 1.12);
  return { elapsed, pull, sink, after, x, y, carry, taut };
}

function driftingThread({ elapsed, after, x, y, carry, taut }, u) {
  const wave = Math.sin(u * 19 * carry - elapsed * 3.4) * after * (1 - taut * 0.93) * (5 + 22 * u);
  return [x - 12 + u * (36 + carry * 721), y + 34 + u * 44 * carry * (1 - taut) + wave];
}

export function currentThreadFocus(t, p) {
  const state = flow(t, p);
  const [x, y] = driftingThread(state, 0.21);
  const [nx, ny] = driftingThread(state, 0.24);
  const scale = 1.055 + p * 0.105;
  return [
    W * 0.5 + (x - W * 0.5 - 113 * p) * scale,
    538 + (y - 538) * scale,
    Math.atan2(ny - y, nx - x),
  ];
}

export function currentShot(c, t, p) {
  const state = flow(t, p);
  const { elapsed, pull, sink, after, x, y, carry } = state;
  wash(c, 0, H, ['#16282f', '#2e4145', '#213c44', '#172c34']);
  c.save();
  c.translate(W / 2, 538);
  c.scale(1.055 + p * 0.105, 1.055 + p * 0.105);
  c.translate(-W / 2 - 113 * p, -538);
  gutter(c, elapsed, pull);
  drain(c, elapsed, pull);
  halo(c, x, y - 8, 161, '#d5816257');
  wake(c, x, y + 10, elapsed + 0.41, 0.61 + sink * 0.31, '#a7bdac');
  ellipse(c, '#122d364e', x - 16, y + 14, 153 - 63 * sink, 18);
  paperBoat(c, elapsed, x, y, sink);
  if (carry > 0) {
    const points = Array.from({ length: 46 }, (_, i) => driftingThread(state, i / 45));
    c.globalAlpha = after * 0.92;
    threadStroke(c, points, 2.6 + carry * 3, true);
    c.globalAlpha = 1;
  }
  c.restore();
}
