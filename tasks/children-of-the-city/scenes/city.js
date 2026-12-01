import {
  W, H, PAPER, RED, MONO, skyline, slide,
  rect, shape, line, ellipse, wash, halo, text, film, frame, walker,
  skylineView, corridor, ripples,
} from './drawing.js';
import { mirrorHeart } from './mirror.js';
import { emptyStreet, towerEntry } from './empty-street.js';
import { puppetThreadFocus, puppetThreads, ribbonFlight, ribbonThreadFocus, threadStroke } from './threads.js';
import { prescriptGlyphs, whiteCloth } from './lyric-scenes.js';
import { loom } from './loom.js';
import { currentShot, currentThreadFocus } from './current.js';
import { followThread } from './thread-transition.js';
import { floatingLyrics, moveLyricPlane } from './floating-lyrics.js';
import { dispatchBackground, nightAssignment, nightCoffee, nightRoutine, roomExterior } from './room.js';

const center = W / 2;
const post = { bloom: 0, halation: 0, grain: 0, vignette: 0, ca: 0 };

function cityWater(c, t, p, beat, angle) {
  const low = angle === 'gutter';
  const street = angle === 'crossing';
  const level = 652;
  if (street) {
    corridor(c, t, { street: true, y: level - 76, x: 1010, speed: 0.51 });
  } else {
    skylineView(c, t, {
      horizon: level - 125, zoom: low ? 1.18 : 0.92, pan: 82 - p * 115,
      signal: 0.88 + beat * 0.12,
    });
  }
  ripples(c, t, level, 0.78, beat);
  rect(c, '#6c8c869b', 0, level - 2, W, 2.4);
  for (let i = 0; i < 5; i++) {
    const [a, b, d] = skyline[i + 7];
    const x = 245 + i * 338 + 75 * a - p * 105;
    const y = level - 102 - 116 * b;
    const tint = i === 2 ? '#de795e' : i % 2 ? '#97cfba' : '#d5cc9d';
    const flicker = 0.65 + 0.35 * Math.sin(t * (0.68 + d) + i * 1.77);
    c.save();
    c.globalAlpha = 0.58 + flicker * 0.41;
    halo(c, x, y, 58 + flicker * 19, tint + '9c');
    rect(c, tint, x - 16, y - 2.9, 32, 5.8);
    rect(c, '#f2ecce', x - 4, y - 2.1, 8, 4.2);
    for (let j = 0; j < 7; j++) {
      const v = j / 7;
      const bottom = level + 34 + (level - y) * (0.76 + 0.54 * v) + j * 19;
      const stretch = 24 + v * (76 + a * 30);
      const left = x + Math.sin(t * (3.2 + b) + j * 1.67) * (8 + v * 39) - stretch / 2;
      rect(c, tint + (j > 3 ? '48' : '83'), left, bottom, stretch, 2.9 + d * 2);
    }
    c.restore();
  }
}

function trainCar(c, x, i, t, beat, hull, glass, reflection) {
  const nose = i === 0 ? 88 : 0;
  const right = x + 358;
  const pulse = 0.7 + 0.19 * Math.sin(t * 6.2 - i * 0.9) + beat * 0.07;
  shape(c, '#060a17', [[x - nose, 594], [x, 466], [x + 24, 432],
    [right - 10, 432], [right + 4, 451], [right + 4, 715], [x - nose + 10, 715]]);
  shape(c, hull, [[x - nose, 583], [x + 12, 454], [x + 32, 433],
    [right - 9, 433], [right, 450], [right, 694], [x - nose + 5, 694]]);
  line(c, '#2a4674', 2.3, [[x - nose + 10, 579], [x + 23, 463], [x + 34, 449], [right - 12, 449]]);
  line(c, '#273956', 5, [[x - nose + 5, 629], [x + 63, 629], [x + 75, 618], [right - 7, 618]]);
  rect(c, '#050a17', x + 19, 661, 325, 29);
  rect(c, '#253b61', x + 25, 678, 315, 2);
  for (const wheel of [x + 78, right - 65]) {
    ellipse(c, '#060b18', wheel, 698, 29, 18);
    rect(c, '#315580', wheel - 12, 695, 24, 2);
  }
  for (let bay = 0; bay < 3; bay++) {
    const bx = x + 24 + bay * 108;
    const top = bay === 0 && i === 0 ? 491 : 479;
    const edge = [[bx, top + 13], [bx + 9, top], [bx + 83, top],
      [bx + 90, top + 12], [bx + 89, 583], [bx, 583]];
    shape(c, '#080f22', edge);
    shape(c, glass, [[bx + 5, top + 15], [bx + 11, top + 5], [bx + 81, top + 5],
      [bx + 85, top + 14], [bx + 84, 577], [bx + 5, 577]]);
    shape(c, '#8ed9fb27', [[bx + 59, top + 6], [bx + 73, top + 6],
      [bx + 20, 577], [bx + 6, 577]]);
    line(c, '#4eacd4a3', 2, [[bx + 12, top + 6], [bx + 79, top + 6]]);
    if ((i + bay) % 4 === 2) {
      ellipse(c, '#0d1c32', bx + 51, 535, 9, 13);
      ellipse(c, '#0d1c32', bx + 51, 573, 17, 25);
    }
    rect(c, '#203f6a', bx + 8, 598, 67, 2);
  }
  const accent = [[x - nose + 8, 644], [x + 93, 644], [x + 106, 631], [right - 13, 631]];
  c.save();
  c.globalAlpha = pulse;
  line(c, '#2363ff3f', 20, accent);
  line(c, '#348dff', 7.4, accent);
  line(c, '#9edfff', 2.1, accent);
  rect(c, '#4aa4fc', right - 22, 471, 3, 130);
  for (let j = 0; j < 5; j++) rect(c, j % 2 ? '#67c5fc' : '#2d62ed', x + 29 + j * 9, 670, 5, 3.2);
  c.restore();
  if (i === 0) {
    halo(c, x - 52, 608, 105, '#55b9ff8b');
    line(c, '#7de3ff', 4.3, [[x - 81, 609], [x - 27, 609], [x - 11, 590]]);
  }
  const slideX = 16 + Math.sin(t * 4.3 + i * 1.9) * 13;
  shape(c, reflection, [[x + 12, 732], [right - 24, 732],
    [right - 52 + slideX, 880], [x - 55 + slideX, 880]]);
  for (let streak = 0; streak < 4; streak++) {
    const y = 756 + streak * 22;
    const offset = Math.sin(t * 8 + i * 0.8 + streak * 1.7) * (9 + streak * 3);
    rect(c, streak < 2 ? '#559dff82' : '#2c74e54a', x + 36 + offset, y, 165 + 20 * streak, 2.6);
  }
}

function train(c, t, p, beat) {
  const shift = 5360 * (0.48 * p + 0.52 * slide(p));
  rect(c, '#101d31', 0, 0, W, H);
  c.save();
  c.globalAlpha = 0.46;
  skylineView(c, t, { horizon: 570, zoom: 0.92, power: 0.78, signal: 0 });
  c.restore();
  wash(c, 710, H, ['#172b39', '#111c2a', '#1b2831']);
  const hull = c.createLinearGradient(0, 432, 0, 703);
  hull.addColorStop(0, '#213658');
  hull.addColorStop(0.24, '#111d39');
  hull.addColorStop(0.63, '#0d142a');
  hull.addColorStop(1, '#1b2d4c');
  const glass = c.createLinearGradient(0, 473, 0, 585);
  glass.addColorStop(0, '#4682b3');
  glass.addColorStop(0.43, '#274e78');
  glass.addColorStop(1, '#142943');
  const reflection = c.createLinearGradient(0, 729, 0, 879);
  reflection.addColorStop(0, '#3880fd52');
  reflection.addColorStop(1, '#2455c000');
  for (let i = 0; i < 8; i++) {
    const x = W + 206 - shift + i * 382;
    if (x < -434 || x > W + 100) continue;
    trainCar(c, x, i, t, beat, hull, glass, reflection);
  }
  for (const y of [731, 749, 797]) rect(c, '#50799a7d', 0, y, W, 2);
  halo(c, 1480, 794, 149, '#276dfe5e');
  ellipse(c, '#518dff', 1480, 794, 7 + beat * 2.8, 7 + beat * 2.8);
}

function drawer(c, x, y, w, h, open, selected) {
  rect(c, '#111f25', x, y, w, h);
  rect(c, '#587476', x + 3, y + 3, w - 6, h - 6);
  shape(c, '#7f9590', [[x + 3, y + 3], [x + w - 3, y + 3], [x + w + open, y + 3 + open], [x - open, y + 3 + open]]);
  rect(c, '#2f4c52', x - open, y + 7 + open, w + 2 * open, h - 10);
  rect(c, '#14272e', x + w * 0.34, y + open + h * 0.64, w * 0.32, 5);
  rect(c, selected ? RED : '#aab4a1', x + w * 0.44, y + open + h * 0.36, w * 0.12, 7);
}

function archive(c, t, p, beat, mode) {
  const stamp = mode === 'stamp';
  if (stamp) {
    dispatchBackground(c, t, p);
  } else {
    wash(c, 0, H, ['#151f25', '#314c51', '#516967', '#15272e']);
    halo(c, 820 + p * 360, 405, 660, '#8dbbb680');
  }
  if (mode === 'shelf' || mode === 'return') {
    const scroll = p * (mode === 'return' ? -385 : 420);
    for (let row = 0; row < 7; row++) {
      for (let col = -2; col < 10; col++) {
        const x = col * 230 + scroll;
        const y = 80 + row * 129;
        const selected = row === 3 && col === (mode === 'return' ? 5 : 3);
        const open = selected ? 54 * slide((p - 0.18) / 0.49) : 2;
        drawer(c, x, y, 225, 122, open, selected);
      }
    }
    return;
  }

  const mask = mode === 'persona';
  const sweep = slide((p - 0.12) / 0.65);
  const angle = stamp ? 0 : -0.16 + sweep * 0.28;
  const cardWidth = mask ? 470 : 640;
  const cardHeight = mask ? 584 : 423;
  c.save();
  if (stamp) {
    c.translate(1174 - p * 177, 664 - 25 * p);
    c.scale(1, 0.83);
  } else {
    c.translate(930 + (mask ? 290 * (0.5 - p) : 160 * (p - 0.5)), 515);
  }
  c.rotate(angle);
  if (stamp) rect(c, '#392d2896', -cardWidth / 2 + 25, -cardHeight / 2 + 23, cardWidth + 116, cardHeight + 91);
  for (let i = 5; i >= 0; i--) {
    rect(c, i === 0 ? '#c2c9ac' : '#788d81', -cardWidth / 2 + 27 * i, -cardHeight / 2 + 22 * i, cardWidth, cardHeight);
    rect(c, '#536c67', -cardWidth / 2 + 27 * i, cardHeight / 2 + 22 * i - 3, cardWidth, 3);
  }
  for (let i = 0; i < 5; i++) {
    rect(c, '#687b72', 14, 8 + i * 24, cardWidth * (0.24 + skyline[i][0] * 0.14), 4);
  }
  const boxX = -cardWidth / 2 + 36;
  rect(c, '#93a58d', boxX, -cardHeight / 2 + 46, cardWidth * 0.39, cardHeight - 92);
  ellipse(c, '#556c67', boxX + cardWidth * 0.18, -37, 48, 64);
  shape(c, '#556c67', [[boxX + 5, 133], [boxX + 23, 66], [boxX + cardWidth * 0.35, 42], [boxX + cardWidth * 0.38, 132]]);
  rect(c, '#334f4e', 14, -cardHeight / 2 + 55, cardWidth * 0.33, 8);
  rect(c, '#56716b', 14, -cardHeight / 2 + 75, cardWidth * 0.27, 6);
  if (stamp) {
    const left = -cardWidth / 2 - 20;
    const top = -cardHeight / 2 + 18;
    const height = 127;
    c.save();
    c.translate(0, 294 * slide((p - 0.09) / 0.6));
    whiteCloth(c, left, top, cardWidth + 42, height);
    prescriptGlyphs(c, left + 73, top + 24, cardWidth - 103, height - 47, t, 0.7 + 0.3 * slide(p * 2.3));
    c.restore();
  }
  if (mask) {
    const impression = slide((p - 0.22) / 0.18);
    c.globalAlpha = impression;
    c.save();
    c.translate(cardWidth * 0.24, 31);
    c.rotate(-0.36);
    c.strokeStyle = '#a33d33';
    c.lineWidth = 7;
    c.strokeRect(-120, -34, 236, 68);
    text(c, 'PRE-WRITTEN', -2, -10, 27, { color: '#a33d33', family: MONO, weight: 600 });
    text(c, 'PERSONA', -2, 16, 25, { color: '#a33d33', family: MONO, weight: 600 });
    c.restore();
    c.globalAlpha = 1;
  }
  if (mask) {
    const glow = 0.59 + beat * 0.41;
    c.globalAlpha = glow;
    halo(c, boxX + 82, -47, 113, '#f36a4aa0');
    rect(c, RED, boxX + 66, -49, 30, 4);
    c.globalAlpha = 1;
  }
  c.restore();
}

const route = [[-94, 735], [389, 735], [389, 606], [640, 606], [640, 380], [1014, 380], [1014, 494], [1253, 494], [1253, 270], [1576, 270], [1576, 398], [2010, 398]];

function network(c, p, pulse) {
  wash(c, 0, H, ['#203338', '#334f52', '#446162', '#23363d']);
  halo(c, 1110, 460, 790, '#8ab8aa75');
  c.save();
  c.translate(30 - p * 96, -p * 50);
  c.scale(1.08, 1.08);
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 17; col++) {
      const [a, b, d] = skyline[(row * 9 + col) % skyline.length];
      const x = col * 132 - 130;
      const y = row * 109 - 55;
      rect(c, a > 0.6 ? '#587675' : '#344e50', x + 6, y + 7, 105 + 15 * b, 74 + 19 * d);
      rect(c, '#78928a', x + 15, y + 15, 26 + a * 43, 5);
      if (d > 0.54) line(c, '#577b76', 2, [[x + 15, y + 32], [x + 90, y + 32], [x + 90, y + 65]]);
    }
  }
  line(c, '#263e43', 25, route);
  line(c, '#926c60', 8, route);
  const step = Math.min(route.length - 1.000001, p * (route.length - 1));
  const i = Math.floor(step);
  const k = step - i;
  const [x0, y0] = route[i];
  const [x1, y1] = route[i + 1];
  const x = x0 + (x1 - x0) * k;
  const y = y0 + (y1 - y0) * k;
  threadStroke(c, [...route.slice(0, i + 1), [x, y]], 12, true);
  halo(c, x, y, 128 + pulse * 37, '#f46847cc');
  ellipse(c, PAPER, x, y, 9, 9);
  c.restore();
}

function searchlight(c, t, p, beat) {
  const lamp = [1532, 302];
  const spot = 114 + 822 * slide(p * 1.35);
  const streetY = 778;
  const width = 192 - 86 * slide((p - 0.5) * 2);
  skylineView(c, t, { horizon: 684, zoom: 1.04, power: 0.51, pan: -29 - p * 121 });
  rect(c, '#14282c70', 0, 38, W, 720);
  wash(c, 707, H, ['#283e43', '#15272d']);
  rect(c, '#79908a', 0, streetY + 22, W, 3);
  const beam = c.createLinearGradient(lamp[0], lamp[1], spot, streetY);
  beam.addColorStop(0, '#d7e1bdb8');
  beam.addColorStop(1, '#bed9ba3d');
  shape(c, beam, [[lamp[0] - 11, lamp[1]], [lamp[0] + 11, lamp[1]], [spot + width, streetY], [spot - width, streetY]]);
  halo(c, lamp[0], lamp[1], 110, '#e0edb093');
  halo(c, spot, streetY, 146, '#bbdfb97c');
  ellipse(c, '#a6beb293', spot, streetY, width, 18 + beat * 5);
  ellipse(c, PAPER, lamp[0], lamp[1], 9, 6);
  ellipse(c, RED, lamp[0] + 16, lamp[1] - 23, 4, 4);
  walker(c, [center - 7, streetY + 3, 1.48]);
}

function drawCity(c, f, shot) {
  const { t, p } = f;
  const beat = Math.max(f.a?.kick ?? 0, 0.3 * Math.exp(-5 * (f.beatPhase || 0)));
  if (shot === 'strings' && t >= 112.16) {
    const near = slide((t - 112.16) / 1.24);
    followThread(c, near, puppetThreadFocus(t), Math.PI / 2, 4.85,
      (ctx) => puppetThreads(ctx, t, beat, 12 - 5.73 * near));
    return;
  }
  if (shot === 'loom' && t < 114.67) {
    const near = 1 - slide((t - 113.4) / 1.27);
    const focus = [center + 30 * Math.sin(p * Math.PI), 572 + (461 - 572) * (1 + 0.12 * p), Math.PI / 2];
    followThread(c, near, focus, Math.PI / 2, 4.85, (ctx) => loom(ctx, t, p, beat));
    return;
  }
  if (shot === 'current' && t >= 130.43) {
    const near = slide((t - 130.43) / 1.13);
    followThread(c, near, currentThreadFocus(t, p), 0, 2.92, (ctx) => currentShot(ctx, t, p));
    return;
  }
  if (shot === 'ribbon' && t < 132.81) {
    const near = 1 - slide((t - 131.56) / 1.25);
    followThread(c, near, ribbonThreadFocus(t, beat), 0, 2.92, (ctx) => ribbonFlight(ctx, t, beat));
    return;
  }
  switch (shot) {
    case 'skyline': {
      const power = 0.14 + 0.42 * slide(p) + beat * 0.15;
      skylineView(c, t, {
        horizon: 689, zoom: 0.95 + p * 0.18,
        power, pan: 53 - p * 105, signal: 0.82 + beat * 0.18,
      });
      break;
    }
    case 'approach': roomExterior(c, t, p, beat); break;
    case 'routine': nightRoutine(c, t); break;
    case 'desk': nightAssignment(c, t, p, false); break;
    case 'test': nightAssignment(c, t, p, true); break;
    case 'stamp': archive(c, t, p, beat, 'stamp'); break;
    case 'archive': archive(c, t, p, beat, 'shelf'); break;
    case 'persona':
    case 'persona-reprise': archive(c, t, p, beat, 'persona'); break;
    case 'return': archive(c, t, p, beat, 'return'); break;
    case 'stars':
    case 'gutter':
    case 'gutter-wide':
    case 'crossing': cityWater(c, t, p, beat, shot); break;
    case 'current': currentShot(c, t, p); break;
    case 'train': train(c, t, p, beat); break;
    case 'route': network(c, p, beat); break;
    case 'loom': loom(c, t, p, beat); break;
    case 'coffee': nightCoffee(c, t, p); break;
    case 'strings': puppetThreads(c, t, beat); break;
    case 'ribbon':
    case 'pulse': ribbonFlight(c, t, beat); break;
    case 'heart': mirrorHeart(c, t, p, beat); break;
    case 'searchlight': searchlight(c, t, p, beat); break;
    case 'empty-street': emptyStreet(c, f.lt, beat); break;
    case 'tower-entry': towerEntry(c, p); break;
  }
}

function openingTitle(c, t) {
  const visible = slide((t - 0.38) / 0.9) * (1 - slide((t - 6.47) / 1.56));
  c.globalAlpha = visible;
  wash(c, 38, 622, ['#1022299e', '#1022298f', '#10222900']);
  text(c, 'CHILDREN', center, 317, 153, { weight: 800 });
  text(c, 'OF THE CITY', center, 459, 153, { weight: 800 });
  text(c, 'MILI', center, 566, 27, { family: MONO, weight: 600 });
  c.globalAlpha = 1;
}

export default {
  id: 'city-mv',
  render({ gl, out, comp, text: layer, f, params, lyrics }) {
    const cues = lyrics?.lines ?? [];
    const c = layer.ctx;
    const shot = params.shot;
    gl.clear(out, [0.04, 0.07, 0.08]);
    layer.clear();
    c.save();
    moveLyricPlane(c, f.t);
    drawCity(c, f, shot);
    floatingLyrics(c, f.t, cues);
    film(c, f.t, 0.85);
    c.restore();
    frame(c);
    if (shot === 'skyline') openingTitle(c, f.t);
    if (shot === 'empty-street') {
      const opacity = slide((f.p - 0.95) / 0.05) * 0.97;
      rect(c, `rgba(12, 21, 25, ${opacity})`, 0, 0, W, H);
    }
    layer.upload();
    comp.draw(gl, layer, out, { premult: false });
    return post;
  },
};
