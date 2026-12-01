import {
  H, W, ellipse, facadeSeams, glassWindow, halo, line, rect, shape, skyline, slide, wash,
} from './drawing.js';
import { prescriptGlyphs, whiteCloth } from './lyric-scenes.js';

const wood = '#68544a';

function camera(c, x, y, zoom) {
  c.translate(W / 2, H / 2);
  c.scale(zoom, zoom);
  c.translate(-x, -y);
}

function paneRain(c, t, x, y, width, height) {
  c.save();
  c.beginPath();
  c.rect(x, y, width, height);
  c.clip();
  for (let i = 0; i < 30; i++) {
    const [a, b, d] = skyline[i];
    const px = x + a * width;
    const track = (b + t * (0.064 + d * 0.05)) % 1;
    const py = y + track * height;
    const length = 7 + 28 * d;
    line(c, i % 3 ? '#a7c3bc55' : '#a7c3bc2b', 0.8 + d, [[px, py], [px + 1.5 * d, py + length]]);
    if (d > 0.65) ellipse(c, '#91b2b0', px + 1.5 * d, py + length, 1.7, 2.7);
  }
  c.restore();
}

export function roomExterior(c, t, p, beat) {
  wash(c, 0, H, ['#172a32', '#304650', '#405957', '#192d35']);
  const zoom = 0.93 + 0.43 * p;
  c.save();
  camera(c, 925 + p * 127, 555 - 74 * p, zoom);
  rect(c, '#34484b', -340, -350, 2680, 1700);
  facadeSeams(c, [[-340, -350], [2340, -350], [2340, 1350], [-340, 1350]], 19, 7);
  for (let row = -1; row <= 2; row++) {
    for (let col = -1; col <= 3; col++) {
      const x = 234 + col * 612 + (row % 2) * 54;
      const y = 146 + row * 421;
      if (row === 0 && col === 1) continue;
      glassWindow(c, x, y, 376 - (col % 2) * 39, 253, row === 1 && col === 2, 0.32 + 0.2 * (row % 2));
      rect(c, '#17293090', x - 16, y - 10, 428, 8);
      rect(c, '#71817456', x - 19, y + 258, 426, 5);
    }
  }
  const x = 846;
  const y = 146;
  rect(c, '#1d2e33', x - 12, y - 11, 422, 293);
  rect(c, '#7b8270', x - 7, y - 5, 413, 282);
  rect(c, '#4b5752', x, y, 400, 274);
  const light = c.createLinearGradient(x + 16, y, x + 400, y + 257);
  light.addColorStop(0, '#596d67');
  light.addColorStop(0.55, '#9a8a6a');
  light.addColorStop(1, '#cfaa73');
  rect(c, light, x + 12, y + 10, 376, 247);
  for (let i = 0; i < 4; i++) {
    rect(c, '#3e4948a0', x + 12, y + 23 + i * 25, 376, 12);
  }
  shape(c, '#896d50b0', [[x + 10, y + 6], [x + 122, y + 6], [x + 82, y + 173], [x + 52, y + 259], [x + 10, y + 259]]);
  rect(c, '#34494c', x + 193, y + 6, 18, 254);
  rect(c, '#283d42', x - 24, y + 265, 457, 20);
  rect(c, '#a5b29a83', x - 18, y + 264, 449, 3);
  paneRain(c, t, x + 12, y + 9, 377, 249);
  const reflection = c.createLinearGradient(x + 370, y + 244, x + 358, y + 480);
  reflection.addColorStop(0, '#d8ad7155');
  reflection.addColorStop(1, '#caa16b00');
  shape(c, reflection, [[x + 208, y + 260], [x + 391, y + 260], [x + 420, y + 480], [x + 215, y + 480]]);
  c.restore();
  halo(c, 1210 - p * 84, 400 - p * 129, 420, beat > 0.77 ? '#c7946d2c' : '#c7946d25');
}

function room(c, t) {
  const wall = c.createLinearGradient(-400, 390, 2050, 615);
  wall.addColorStop(0, '#2a424d');
  wall.addColorStop(0.44, '#3b4b4b');
  wall.addColorStop(0.83, '#5a5548');
  wall.addColorStop(1, '#51433a');
  rect(c, wall, -900, -650, 3800, 2350);
  rect(c, '#26373d', -250, 654, 2430, 53);
  rect(c, '#7b81715a', -250, 652, 2430, 2.8);
  rect(c, '#202e38', 118, 107, 563, 483);
  rect(c, '#64756e', 132, 119, 536, 449);
  rect(c, '#21333e', 150, 136, 503, 414);
  c.save();
  c.beginPath(); c.rect(152, 138, 499, 407); c.clip();
  const dusk = c.createLinearGradient(0, 118, 0, 550);
  dusk.addColorStop(0, '#213746');
  dusk.addColorStop(1, '#597273');
  rect(c, dusk, 152, 138, 500, 414);
  for (let i = 0; i < 14; i++) {
    const [a, b, d] = skyline[i + 9];
    const x = 153 + i * 43;
    const y = 553 - b * (180 + 80 * d);
    rect(c, i % 2 ? '#314b51' : '#405b5f', x, y, 24 + a * 16, 553 - y);
    if (d > 0.51) rect(c, '#b8a479', x + 7, y + 17, 10, 4);
  }
  paneRain(c, t, 152, 138, 500, 413);
  for (let i = 0; i < 6; i++) {
    rect(c, '#24383fcc', 152, 143 + i * 35, 500, 17 + (5 - i) * 2.1);
    rect(c, '#b4be9d38', 152, 159 + i * 33, 500, 1.3);
  }
  c.restore();
  rect(c, '#273c44', 388, 133, 16, 415);
  rect(c, '#374950', 137, 331, 528, 11);
  rect(c, '#26383e', 90, 552, 623, 26);
  rect(c, '#92a09755', 102, 551, 604, 2.5);
  shape(c, '#29434d', [[-110, 76], [164, 75], [142, 249], [155, 407], [121, 603],
    [-136, 675], [-175, 420]]);
  line(c, '#789b9c79', 2.7, [[126, 84], [112, 252], [124, 411], [92, 615]]);

  rect(c, '#213036', -370, 1000, 2800, 260);
  rect(c, '#4b3d37', -370, 995, 2800, 46);
  const desk = c.createLinearGradient(244, 638, 1440, 1036);
  desk.addColorStop(0, '#4f5650');
  desk.addColorStop(0.44, wood);
  desk.addColorStop(1, '#946f50');
  rect(c, desk, -370, 639, 2800, 359);
  for (let i = 0; i < 37; i++) {
    const [a, b, d] = skyline[i + 6];
    const x = -139 + a * 1770;
    const y = 685 + b * 277;
    line(c, i % 3 ? '#311f2634' : '#ecbf8a34', 0.7 + d, [[x, y], [x + 72 + d * 268, y]]);
  }
  rect(c, '#b29b7790', -370, 997, 2800, 2.2);
  const amber = c.createLinearGradient(0, 470, 0, 994);
  amber.addColorStop(0, '#d7b37c55');
  amber.addColorStop(1, '#e2b57900');
  shape(c, amber, [[1509, 501], [1669, 501], [1903, 895], [1275, 895]]);
  shape(c, '#67858c29', [[137, 552], [630, 552], [997, 998], [90, 998]]);
  for (let i = 0; i < 3; i++) {
    const offset = i * 109;
    shape(c, '#b3bba730', [[124 + offset, 680], [182 + offset, 680],
      [408 + offset, 982], [321 + offset, 982]]);
  }
  ellipse(c, '#382e2a99', 1621, 693, 121, 34);
  ellipse(c, '#403e38', 1589, 678, 93, 27);
  ellipse(c, '#77725a', 1589, 674, 72, 19);
  rect(c, '#202e32', 1583, 473, 12, 201);
  rect(c, '#a49b76', 1585, 478, 3.2, 190);
  shape(c, '#58605a', [[1531, 407], [1647, 407], [1670, 501], [1508, 501]]);
  ellipse(c, '#d5b582', 1589, 500, 81, 13);
  line(c, '#bbb28b', 2, [[1508, 500], [1670, 500]]);
}

function clock(c, t) {
  const x = 926;
  const y = 313;
  ellipse(c, '#1f272794', x + 16, y + 14, 119, 120);
  ellipse(c, '#756b58', x, y, 119, 119);
  ellipse(c, '#343e3c', x, y, 111, 111);
  ellipse(c, '#acaa8b', x, y, 101, 101);
  ellipse(c, '#b7ac8b', x, y, 92, 92);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const point = (length) => [x + Math.sin(a) * length, y - Math.cos(a) * length];
    line(c, '#485654', i % 3 ? 1.9 : 3.3, [point(79), point(88)]);
  }
  const hand = Math.max(0, t - 18) * 6.2;
  line(c, '#465050', 4, [[x, y], [x + Math.sin(hand * 0.12) * 56, y - Math.cos(hand * 0.12) * 56]]);
  line(c, '#a1604b', 2.2, [[x, y], [x + Math.sin(hand) * 75, y - Math.cos(hand) * 75]]);
  ellipse(c, '#685341', x, y, 4, 4);
}

function glass(c, fill) {
  const x = 1351;
  const lip = 592;
  const base = 770;
  const surface = base - 14 - 136 * fill;
  ellipse(c, '#271e25a8', x + 43, base + 20, 103, 23);
  shape(c, '#b9cbb530', [[x - 76, lip], [x + 76, lip], [x + 56, base], [x - 59, base]]);
  shape(c, '#e9e5cb', [[x - 58 - fill * 12, surface], [x + 56 + fill * 12, surface],
    [x + 51, base - 8], [x - 53, base - 8]]);
  ellipse(c, '#efe9cd', x, surface, 57 + fill * 12, 11);
  line(c, '#cfd8bc93', 2.4, [[x - 76, lip], [x - 59, base], [x + 56, base], [x + 76, lip]]);
  ellipse(c, '#d2d8bb94', x, lip, 75, 12);
  line(c, '#f0e7c560', 2.3, [[x + 59, lip + 24], [x + 49, base - 21]]);
  line(c, '#c4d7c196', 1.4, [[x - 61, lip + 27], [x - 56, base - 32]]);
}

function milkCarton(c) {
  const x = 1470;
  const top = 618;
  ellipse(c, '#261b2480', x + 48, 767, 64, 17);
  rect(c, '#b9c6af', x, top + 30, 83, 115);
  rect(c, '#8caaa1', x + 61, top + 30, 22, 115);
  shape(c, '#c6c6af', [[x, top + 30], [x + 14, top + 4], [x + 66, top + 4], [x + 83, top + 30]]);
  rect(c, '#f0e6c6', x + 14, top, 52, 6);
  rect(c, '#6d8f8c', x, top + 101, 61, 28);
  rect(c, '#dbe1c6', x + 8, top + 69, 46, 2);
}

function rope(c, t) {
  const curl = slide((t - 23.99) / 0.89);
  const a = 710 + 26 * curl;
  const points = [[a, 827], [a - 82, 793], [a - 135, 796], [a - 147, 837],
    [a - 106, 881], [a - 13, 875], [a + 49, 913 + curl * 62], [a + 100, 936 + curl * 57]];
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  line(c, '#3b2f2d80', 12, points.map(([x, y]) => [x + 5, y + 5]));
  line(c, '#a46754', 6, points);
  line(c, '#9eaa94', 14, [[a - 7, 827], [a + 36, 827]]);
  line(c, '#859689', 13, [[a + 100, 936 + curl * 57], [a + 138, 936 + curl * 57]]);
  c.restore();
}

function form(c, t, test) {
  const open = slide((t - 30.96) / 1.15);
  const fall = test ? slide((t - 37.56) / 1.27) : 0;
  const progress = test ? slide((t - 39.85) / 4.98) : slide((t - 26.68) / 4.8);
  c.save();
  c.translate(1094, 793);
  c.scale(1, 0.71);
  for (let i = 3; i >= 0; i--) {
    const drop = i === 3 ? fall * 232 : 0;
    rect(c, '#271d26ab', -238 + i * 4, -167 + i * 15 + drop, 441, 349);
    rect(c, i === 0 ? '#cec3a0' : '#9a957a', -245 + i * 4, -177 + i * 14 + drop, 443, 347);
  }
  rect(c, '#7e8273', -209, -148, 160, 2.5);
  rect(c, '#929381', -211, -130, 101, 3);
  for (let i = 0; i < 7; i++) {
    const y = -96 + i * 31;
    c.strokeStyle = '#708278';
    c.lineWidth = 1.25;
    c.strokeRect(-207, y - 5, 12, 12);
    rect(c, '#76877c', -177, y, 264 + skyline[i][2] * 46, 1.7);
    if (i < progress * 7) line(c, '#9c5648', 2.7, [[-208, y + 2], [-202, y + 7], [-193, y - 5]]);
  }
  if (!test && open > 0) {
    c.save();
    c.translate(0, -165 - 72 * (1 - open));
    c.globalAlpha = open;
    whiteCloth(c, -260, 0, 499, 98);
    prescriptGlyphs(c, -218, 21, 425, 61, t, open);
    c.restore();
  }
  c.restore();
}

function pen(c) {
  const x = 1356;
  const y = 844;
  rect(c, '#251d26a0', x + 6, y + 3, 145, 9);
  rect(c, '#192e31', x, y - 4, 144, 11);
  rect(c, '#a6a28a', x + 8, y - 1, 127, 1.6);
  shape(c, '#bfa681', [[x - 14, y + 1.5], [x, y - 3], [x, y + 6]]);
}

export function nightRoutine(c, t) {
  const lookMilk = slide((t - 22.09) / 0.55);
  const lookRope = slide((t - 23.86) / 0.63);
  const lookPaper = slide((t - 25.53) / 0.68);
  const lookClock = slide((t - 18.61) / 3.5) * (1 - lookMilk);
  c.save();
  camera(c, 883 + 42 * lookClock + 252 * lookMilk - 299 * lookRope + 226 * lookPaper,
    458 - 47 * lookClock + 168 * lookMilk + 107 * lookRope - 23 * lookPaper,
    1.015 + 0.13 * lookClock + 0.28 * lookMilk + 0.13 * lookPaper);
  room(c, t);
  clock(c, t);
  rope(c, t);
  form(c, t, false);
  milkCarton(c);
  glass(c, t >= 22.27 ? 1 : 0);
  pen(c);
  c.restore();
}

export function nightAssignment(c, t, p, test) {
  const drift = test ? 164 * p : -69 + 139 * p;
  c.save();
  camera(c, 1112 + drift, test ? 780 + 61 * p : 701 + 39 * p, (test ? 1.36 : 1.22) + 0.09 * p);
  room(c, t);
  clock(c, t);
  rope(c, t);
  form(c, t, test);
  milkCarton(c);
  glass(c, 1);
  pen(c);
  c.restore();
}

export function dispatchBackground(c, t, p) {
  c.save();
  camera(c, 1098 + 65 * p, 638 + 71 * p, 1.29 + 0.11 * p);
  room(c, t);
  rope(c, t);
  milkCarton(c);
  glass(c, 1);
  c.restore();
}

export function nightCoffee(c, t, p) {
  const elapsed = t - 103.32;
  c.save();
  camera(c, 1160 + p * 47, 666 - p * 51, 1.82 + p * 0.17);
  room(c, t);
  form(c, 26.68, false);
  const x = 1175;
  const y = 710;
  ellipse(c, '#201e25a1', x + 36, y + 98, 192, 52);
  ellipse(c, '#b7ad91', x, y + 76, 162, 55);
  ellipse(c, '#807463', x, y + 76, 128, 44);
  ellipse(c, '#baae90', x + 123, y + 23, 49, 31);
  ellipse(c, '#6c5946', x + 123, y + 23, 33, 21);
  shape(c, '#c3b395', [[x - 133, y], [x + 133, y], [x + 97, y + 96], [x - 98, y + 96]]);
  ellipse(c, '#ddd0aa', x, y, 133, 59);
  ellipse(c, '#523e38', x, y + 3, 118, 46);
  ellipse(c, '#765640', x - 18, y + 4, 93, 40);
  c.globalAlpha = 0.4 + p * 0.36;
  for (let i = 0; i < 3; i++) {
    const points = Array.from({ length: 37 }, (_, j) => {
      const u = j / 36;
      return [x + (i - 1) * 43 + Math.sin(u * 6.9 - elapsed * 2.7 + i * 0.77) * (15 + u * 37),
        y - 10 - u * (261 + 49 * p)];
    });
    line(c, i === 1 ? '#d49a7c' : '#c9c6ac94', i === 1 ? 4.2 : 2.2, points);
  }
  c.restore();
}
