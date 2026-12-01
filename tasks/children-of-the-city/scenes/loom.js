import { H, RED, W, ellipse, halo, line, rect, shape, skylineView, slide, wash } from './drawing.js';
import { prescriptGlyphs } from './lyric-scenes.js';
import { threadStroke } from './threads.js';

const center = W / 2;
const left = 472;
const right = 1448;

function crossbeam(c, y, height, x = 410, width = 1100) {
  rect(c, '#1c3138', x, y + 7, width, height);
  rect(c, '#506765', x, y, width, height);
  rect(c, '#91a197', x, y, width, 2.8);
  rect(c, '#2d464b', x, y + height * 0.64, width, height * 0.36);
}

function roller(c, x, y, width, tint, rotation) {
  const barrel = c.createLinearGradient(0, y - 16, 0, y + 22);
  barrel.addColorStop(0, '#8a9b8e');
  barrel.addColorStop(0.34, tint);
  barrel.addColorStop(1, '#263f46');
  rect(c, barrel, x, y - 16, width, 38);
  const lap = (rotation * 110) % 30;
  rect(c, '#abb9a64d', x + 6, y - 11 + lap, width - 12, 1.6);
  for (const end of [x, x + width]) {
    ellipse(c, '#172c35', end, y + 2, 16, 22);
    ellipse(c, '#6e857d', end, y + 2, 10, 15);
    ellipse(c, '#293f44', end, y + 2, 4, 6);
  }
}

function gantry(c) {
  for (const x of [351, 1507]) {
    shape(c, '#293f46', [[x, 306], [x + 59, 306], [x + 67, 883], [x - 17, 883]]);
    shape(c, '#516a68', [[x + 9, 310], [x + 35, 310], [x + 32, 877], [x - 1, 877]]);
    line(c, '#8a9e91', 2.4, [[x + 10, 320], [x - 1, 869]]);
    shape(c, '#1d333b', [[x - 17, 873], [x + 66, 873], [x + 124, 917], [x - 63, 917]]);
    for (const y of [346, 461, 676, 841]) {
      ellipse(c, '#718b83', x + 20, y, 5, 6);
      ellipse(c, '#273d45', x + 20, y, 2.5, 3.2);
    }
  }
  crossbeam(c, 293, 24, 331, 1261);
  crossbeam(c, 354, 16);
  line(c, '#344f52', 10, [[351, 830], [491, 661]]);
  line(c, '#344f52', 10, [[1565, 830], [1430, 661]]);
}

function cloth(c, t, p, advance) {
  const bounds = [[500, 687], [1420, 687], [1467, 895], [453, 895]];
  c.save();
  c.beginPath();
  c.moveTo(...bounds[0]);
  bounds.slice(1).forEach((point) => c.lineTo(...point));
  c.closePath();
  c.clip();
  rect(c, '#ffffff', 446, 682, 1030, 219);
  shape(c, '#dae8e851', [[500, 687], [1420, 687], [1426, 723], [495, 723]]);
  for (let i = 0; i <= 42; i++) {
    const u = i / 42;
    line(c, '#d9e4e481', 1.15, [[500 + u * 920, 688], [453 + u * 1014, 895]]);
  }
  for (let i = -1; i < 17; i++) {
    rect(c, '#dce7e795', 452, 686 + i * 14 + advance % 14, 1016, 1.3);
  }
  for (let row = -1; row < 3; row++) {
    const y = 712 + row * 88 + advance % 88;
    const reveal = slide((p - (row === -1 ? 0.2 : 0.08)) * 2.1);
    prescriptGlyphs(c, center - 312, y, 624, 63, t + row * 0.72, reveal);
  }
  c.restore();
  roller(c, 454, 897, 1012, '#607a77', advance / 45);
}

function warp(c, shed, reed, front) {
  for (let i = 0; i <= 44; i++) {
    const near = i % 2 === 0;
    if (near !== front) continue;
    const x = left + (right - left) * i / 44;
    const y = 526 + (near ? -shed : shed);
    const lower = center + (x - center) * 0.942;
    const points = [[x, 370], [x + (near ? -1.2 : 1.2), 433],
      [x, y], [lower, reed - 8], [lower, 691]];
    if (i === 22) {
      threadStroke(c, points, 5.2, true);
    } else {
      line(c, near ? '#c0d2b9d9' : '#7d9e91b3', near ? 1.9 : 1.7, points);
    }
  }
}

export function loom(c, t, p, beat) {
  const elapsed = t - 113.4;
  const cycle = elapsed / 1.04;
  const row = Math.floor(cycle);
  const phase = cycle - row;
  const side = row % 2 ? -1 : 1;
  const step = slide((phase - 0.16) / 0.51);
  const strike = slide((phase - 0.68) / 0.15) * (1 - slide((phase - 0.83) / 0.17));
  const opening = slide(phase / 0.16) * (1 - slide((phase - 0.67) / 0.13));
  const shed = side * opening * (25 + beat * 5);
  const reed = 607 + 35 * strike;
  const shuttleX = side === 1 ? left + step * (right - left) : right - step * (right - left);
  const advance = row * 18 + slide((phase - 0.8) / 0.19) * 18;
  const entryPhase = (1 - slide(elapsed / 1.27)) * Math.PI / 2;
  const swing = Math.sin(cycle * Math.PI + entryPhase);
  const pendulum = [center + 285 * swing, 472 - 65 * Math.abs(swing)];
  skylineView(c, t, { horizon: 232, zoom: 0.95, power: 0.32, pan: 68 - p * 130 });
  wash(c, 233, H, ['#17272e', '#385351', '#293f43', '#162c34']);
  rect(c, '#506962', 0, 226, W, 8);
  halo(c, pendulum[0], 469, 595, '#c2cfa77d');

  c.save();
  c.translate(center + 30 * Math.sin(p * Math.PI), 572);
  c.scale(1 + 0.12 * p, 1 + 0.12 * p);
  c.translate(-center, -572);
  gantry(c);
  cloth(c, t, p, advance);
  roller(c, left - 26, 360, right - left + 52, '#4d716b', cycle);
  crossbeam(c, 558, 16, left - 54, right - left + 108);
  warp(c, shed, reed, false);

  const anchorX = side === 1 ? left - 11 : right + 11;
  const bend = Math.sin(step * Math.PI) * 18;
  threadStroke(c, [[anchorX, 549], [(anchorX + shuttleX) / 2, 543 + bend], [shuttleX, 527]], 5.2, true);
  shape(c, '#80483f', [[shuttleX - 37, 529], [shuttleX - 24, 519], [shuttleX + 27, 519],
    [shuttleX + 37, 526], [shuttleX + 25, 538], [shuttleX - 25, 538]]);
  line(c, '#eaa081', 2.4, [[shuttleX - 30, 529], [shuttleX - 22, 522], [shuttleX + 26, 522]]);
  ellipse(c, '#f39e7d', shuttleX + 4, 529, 15, 3.8);
  warp(c, shed, reed, true);
  crossbeam(c, reed, 15, left - 29, right - left + 58);
  for (let i = 0; i <= 44; i++) {
    const x = left + i * (right - left) / 44;
    line(c, '#a9bcaaad', 1.4, [[x, reed + 2], [x, reed + 21]]);
  }
  roller(c, 485, 684, 950, '#70867a', advance / 31);

  const pivot = [center, 274];
  line(c, '#2c444a', 15, [pivot, pendulum]);
  line(c, '#c0c5a7', 4, [pivot, pendulum]);
  ellipse(c, '#29424a', pendulum[0], pendulum[1], 48, 38);
  ellipse(c, '#aaa689', pendulum[0] - 3, pendulum[1] - 4, 37, 29);
  ellipse(c, '#cfccaa', pendulum[0] - 11, pendulum[1] - 11, 20, 14);
  ellipse(c, RED, pendulum[0], pendulum[1] + 13, 7, 3);
  c.restore();
}
