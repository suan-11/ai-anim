import { W, H, RED, facadeSeams, glassWindow, halo, line, rect, shape, skyline, slide, walker, wash } from './drawing.js';

const facades = ['#294349', '#314a4d', '#355452', '#233b43'];
const streetY = 748;

function layerOfBlocks(c, distance, y, depth) {
  const pitch = depth * 340;
  const first = Math.floor(distance / pitch);
  for (let offset = -1; offset <= Math.ceil(W / pitch) + 1; offset++) {
    const i = first + offset;
    const [a, b, d, e] = skyline[(i + skyline.length) % skyline.length];
    const x = i * pitch - distance;
    const width = pitch * (0.83 + d * 0.12);
    const top = y - depth * (241 + 247 * b);
    rect(c, depth < 0.7 ? '#456264' : facades[i & 3], x, top, width, y - top);
    if (depth < 0.7) continue;
    facadeSeams(c, [[x, top], [x + width, top], [x + width, y], [x, y]],
      Math.floor((y - top) / 29), 4 + (i & 1));
    rect(c, '#5c7770', x + 6, top, width - 6, Math.max(2, 5 * depth));
    rect(c, '#1e363f', x + width * 0.86, top + 4, width * 0.14, y - top - 4);
    rect(c, '#172f34', x + 19, y - 116, width * 0.78, 116);
    const door = 42 + d * 42;
    rect(c, '#56716b', x + 22, y - 105, door, 105);
    rect(c, '#1c343e', x + 26, y - 101, door - 8, 101);
    rect(c, '#9cad8c', x + 31 + door * 0.61, y - 50, 4, 15);
    const bay = x + door + 54;
    const lit = e > 0.64;
    glassWindow(c, bay - 4, y - 113, width - door - 71, 88, lit, d);
    rect(c, '#7691884f', bay + 2, y - 104, width - door - 85, 2.6);
    if (a > 0.5) {
      shape(c, '#71877a', [[bay - 11, y - 123], [x + width - 15, y - 123],
        [x + width - 28, y - 112], [bay - 18, y - 112]]);
    }
    for (let row = 0; row < 5; row++) {
      const wy = top + 29 + row * 47;
      if (wy > y - 144) break;
      for (let col = 0; col < 4; col++) {
        const key = skyline[(i * 3 + row * 9 + col + 64) % skyline.length][0];
        const wx = x + 21 + col * (width * 0.72) / 4;
        glassWindow(c, wx, wy, 27 + 4 * a, 28, key > 0.67, key);
      }
    }
    if (lit) {
      halo(c, bay + 22, y - 62, 134, '#c6c68e57');
      const reflection = c.createLinearGradient(bay, y, bay, y + 134);
      reflection.addColorStop(0, '#c9c39568');
      reflection.addColorStop(1, '#c9c39500');
      shape(c, reflection, [[bay + 10, y + 3], [bay + 64, y + 3], [bay + 93, y + 134], [bay - 25, y + 134]]);
    }
    if (i % 5 === 2) {
      halo(c, x + width - 24, y - 150, 90, '#f16c526e');
      rect(c, RED, x + width - 35, y - 154, 18, 6);
    }
  }
}

export function emptyStreet(c, elapsed, beat) {
  const speed = 67 * elapsed + 150 * Math.sin(elapsed * 0.093);
  const perspectiveY = streetY + 16 * Math.sin(elapsed * 0.165);
  wash(c, 0, H, ['#22383f', '#547075', '#567470', '#253d44']);
  halo(c, 1280 - 41 * Math.sin(elapsed * 0.11), 381, 550, '#a2c2b16d');
  layerOfBlocks(c, speed * 0.28 + 198, perspectiveY - 184, 0.53);
  layerOfBlocks(c, speed * 0.52 + 77, perspectiveY - 83, 0.66);
  wash(c, perspectiveY, H, ['#385355', '#203840', '#142932']);
  layerOfBlocks(c, speed + 170, perspectiveY, 1);
  rect(c, '#738c80', 0, perspectiveY, W, 2.5);
  rect(c, '#2a4144', 0, perspectiveY + 36, W, 6);
  rect(c, '#819e9352', 0, perspectiveY + 43, W, 2);
  for (let i = 0; i < 64; i++) {
    const [a, b, d] = skyline[i];
    const x = ((a * W - speed * (1.1 + d * 0.39)) % W + W) % W;
    const y = perspectiveY + 52 + 246 * b;
    const length = 13 + 145 * b * d;
    rect(c, i % 12 === 0 ? '#c7746265' : '#91b7a56a', x, y,
      length * (0.78 + 0.21 * Math.sin(elapsed * 3 + a * 37)), 1.2 + d * 1.7);
  }
  const lamppostPitch = 669;
  const district = Math.floor(speed / lamppostPitch);
  for (let i = district - 1; i <= district + 4; i++) {
    const x = i * lamppostPitch - speed + 276;
    const top = perspectiveY - 373 + (i % 3) * 14;
    const ground = perspectiveY + 79;
    if (x < -145 || x > W + 125) continue;
    line(c, '#21373e', 8, [[x, ground], [x, top + 30], [x + 13, top + 4], [x + 66, top]]);
    line(c, '#81a192', 1.8, [[x - 3, ground], [x - 3, top + 28], [x + 11, top + 3], [x + 64, top - 1]]);
    rect(c, '#34535a', x + 49, top - 6, 45, 12);
    halo(c, x + 70, top + 14, 110 + beat * 10, '#d0d9ad69');
    rect(c, '#c3cca9', x + 55, top + 5, 36, 4);
  }
  const rail = -(speed * 1.37 % 557);
  for (let x = rail - 557; x < W + 557; x += 557) {
    line(c, '#213438', 13, [[x, 916], [x, 1029]]);
    line(c, '#6a8b7f75', 3, [[x - 3, 915], [x - 3, 1026]]);
  }
  line(c, '#193038', 8, [[0, 921], [W, 921]]);
  line(c, '#597e77', 2, [[0, 917], [W, 917]]);
}

export function towerEntry(c, p) {
  const center = W / 2;
  const step = slide((p - 0.06) / 0.84);
  const sill = 734;
  wash(c, 0, H, ['#2b454c', '#486460', '#38545a', '#152c31']);
  c.save();
  const zoom = 1 + 0.23 * p;
  c.translate(center + 85 * (1 - p), sill);
  c.scale(zoom, zoom);
  c.translate(-center, -sill);
  halo(c, center, 468, 648, '#92b4a278');
  layerOfBlocks(c, 1154 + p * 40, sill, 0.66);
  shape(c, '#253d43', [[492, sill], [575, 33], [1270, 33], [1404, sill]]);
  const mainWall = [[575, 33], [1187, 33], [1250, sill], [544, sill]];
  const sideWall = [[1187, 33], [1338, 116], [1404, sill], [1250, sill]];
  shape(c, '#364f52', mainWall);
  shape(c, '#273e43', sideWall);
  facadeSeams(c, mainWall, 21, 8);
  facadeSeams(c, sideWall, 14, 3);
  line(c, '#7a9388', 3, [[1187, 40], [1250, sill]]);
  for (let row = 0; row < 8; row++) {
    const y = 62 + row * 67;
    const left = 593 - row * 4.5;
    const width = 558 + row * 9;
    rect(c, '#6a8176', left - 12, y - 6, width + 18, 3);
    for (let col = 0; col < 7; col++) {
      const x = left + col * width / 7;
      const seed = skyline[row * 7 + col][0];
      glassWindow(c, x, y + 11, width * 0.105, 34, seed > 0.7, seed);
    }
  }
  wash(c, sill, H, ['#526a65', '#243e45', '#162d34']);
  const doorway = 200 + p * 24;
  const doorLeft = center - doorway / 2;
  halo(c, center, sill - 21, 273, '#c8cda481');
  const light = c.createLinearGradient(center, sill, center, H);
  light.addColorStop(0, '#c1caa062');
  light.addColorStop(1, '#c1caa000');
  shape(c, light, [[doorLeft + 10, sill], [doorLeft + doorway - 10, sill], [center + 230, 991], [center - 230, 991]]);
  rect(c, '#192e34', doorLeft - 19, sill - 186, doorway + 38, 186);
  rect(c, '#91a799', doorLeft - 11, sill - 178, doorway + 22, 178);
  rect(c, '#2a4848', doorLeft + 4, sill - 157, doorway - 8, 157);
  shape(c, '#a5b596', [[doorLeft + 7, sill - 151], [doorLeft + doorway - 7, sill - 151], [center + 57, sill - 127], [center - 59, sill - 127]]);
  shape(c, '#6e8776', [[doorLeft + 8, sill], [doorLeft + doorway - 8, sill], [center + 57, sill - 54], [center - 57, sill - 54]]);
  rect(c, '#9cad93', doorLeft - 34, sill - 187, doorway + 68, 7);
  rect(c, '#aabc9d', doorLeft + 5, sill - 168, doorway - 10, 4);
  rect(c, '#a1b5a2', doorLeft - 2, sill + 1, doorway + 4, 3);
  c.globalAlpha = 1 - slide((p - 0.79) / 0.17);
  walker(c, [center + 175, 916, 1.64], [center, 702, 0.71], step, { umbrella: false, facingAway: true });
  c.globalAlpha = 1;
  c.restore();
}
