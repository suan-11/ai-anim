import { H, PAPER, RED, W, ellipse, halo, line, shape, slide, walker, wash } from './drawing.js';

const center = W / 2;

function cubic(a, b, c, d, u) {
  const v = 1 - u;
  return [0, 1].map((axis) => a[axis] * v ** 3 + 3 * b[axis] * v ** 2 * u
    + 3 * c[axis] * v * u ** 2 + d[axis] * u ** 3);
}

function sampleCurve(points, start = 0, end = 1, steps = 34) {
  return Array.from({ length: steps + 1 }, (_, i) => cubic(...points, start + (end - start) * i / steps));
}

export function threadStroke(c, points, width, primary = false) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  line(c, primary ? '#712e2d79' : '#0e262ea1', width * 2.25, points);
  line(c, primary ? '#be5949' : '#84a195', width, points);
  line(c, primary ? '#ffc09a' : '#d2dec1', Math.max(0.8, width * 0.24), points);
  c.restore();
}

function puppetPose(t) {
  const tension = slide((t - 105.25) / 2) * (1 - slide((t - 108.2) / 0.85));
  const snap = t - 108.32;
  const rebound = snap > 0 ? Math.sin(snap * 8) * Math.exp(-snap * 1.8) : 0;
  const actorX = center + Math.sin(t * 1.28) * (7 + 13 * tension) - rebound * 30;
  return { tension, actorX };
}

function cordGeometry(t, i, { tension, actorX }) {
  const primary = i === 5;
  const offset = i - 5;
  const anchor = [center + offset * 153 - (primary ? 118 : 0), 36];
  const target = [actorX + offset * 12 + (primary ? 47 : 0), 510 + Math.abs(offset) * 21];
  const sag = (1 - tension) * (36 + Math.abs(offset) * 5);
  const sway = Math.sin(t * 3.6 + i * 0.6) * (6 + sag * 0.29);
  const cord = [anchor, [anchor[0] + sag + sway, 193], [target[0] - sag - sway, target[1] - 111], target];
  const severed = t - (108.32 + (primary ? 0 : 0.14 + Math.abs(offset) * 0.083));
  const split = 0.56 + (i % 3) * 0.065;
  return { primary, offset, anchor, target, sway, cord, severed, split };
}

function brokenCord(i, { offset, anchor, target, sway, cord, severed, split }) {
  const breakAt = cubic(...cord, split);
  const pull = 1 - Math.exp(-severed * 4.8);
  const recoil = Math.sin(severed * 19 - i * 0.2) * Math.exp(-severed * 2.7);
  const topEnd = [breakAt[0] + recoil * 66 + offset * 8 * pull,
    breakAt[1] - pull * (149 + 13 * Math.abs(offset)) + recoil * 26];
  const bottomEnd = [breakAt[0] + (85 + offset * 17) * pull + recoil * 53,
    breakAt[1] + pull * (target[1] - breakAt[1] + 58) + recoil * 21];
  return {
    breakAt,
    upper: [anchor, [anchor[0] + sway, 107], [topEnd[0] - 27 * recoil, topEnd[1] - 53], topEnd],
    lower: [bottomEnd, [bottomEnd[0] + 103 * pull, bottomEnd[1] + 76 * pull],
      [target[0] - sway, target[1] + 74 * pull - 86 * (1 - pull)], target],
  };
}

export function puppetThreadFocus(t) {
  const { upper } = brokenCord(5, cordGeometry(t, 5, puppetPose(t)));
  const [x, y] = cubic(...upper, 0.52);
  const [nx, ny] = cubic(...upper, 0.55);
  return [x, y, Math.atan2(ny - y, nx - x)];
}

export function puppetThreads(c, t, beat, primaryWidth = 12) {
  const pose = puppetPose(t);
  const { tension, actorX } = pose;
  wash(c, 0, H, ['#172930', '#314d55', '#58756d', '#20383e']);
  halo(c, actorX, 508, 675, '#b6cba889');
  const front = [];
  for (let i = 0; i < 11; i++) {
    const geometry = cordGeometry(t, i, pose);
    const { primary, cord, severed } = geometry;
    const width = primary ? primaryWidth : 2.9 + (i % 3) * 0.58;
    if (severed < 0) {
      const points = sampleCurve(cord);
      threadStroke(c, points, width, primary);
      if (primary) front.push(points.slice(-8));
      continue;
    }
    const { breakAt, upper, lower: lowerCurve } = brokenCord(i, geometry);
    threadStroke(c, sampleCurve(upper), width * 0.83, primary);
    const lower = sampleCurve(lowerCurve);
    if (primary) {
      front.push(lower);
      const hit = Math.exp(-severed * 13);
      c.save();
      c.globalAlpha = hit;
      halo(c, ...breakAt, 106, '#f67851c2');
      for (let j = 0; j < 8; j++) {
        const angle = j * Math.PI / 4 + severed * 4;
        const radius = 13 + severed * (107 + j * 15);
        const px = breakAt[0] + Math.cos(angle) * radius;
        const py = breakAt[1] + Math.sin(angle) * radius;
        ellipse(c, j % 2 ? PAPER : RED, px, py, 3.6, 2.2);
      }
      c.restore();
    } else {
      c.save();
      c.globalAlpha = 1 - 0.8 * slide(severed / 1.5);
      threadStroke(c, lower, width * 0.62);
      c.restore();
    }
  }
  walker(c, [actorX, 849, 2.95], undefined, 0, { umbrella: false });
  for (const points of front) {
    threadStroke(c, points, 8 + tension * 2, true);
    const [x, y] = points.at(-1);
    ellipse(c, '#ffd4a5', x, y, 5 + beat * 1.4, 4);
  }
}

function ribbonPath(wrap, beat) {
  const guide = [[-165, 658], [494, 31], [1251, 919], [2120, 264]];
  return sampleCurve(guide, 0, 1, 84).map(([x, y], i) => {
    const u = i / 84;
    const falloff = Math.sin(Math.PI * u);
    const twist = wrap - u * 10.65;
    const height = (72 + 55 * beat) * falloff;
    return [x, y + Math.sin(twist) * height];
  });
}

export function ribbonThreadFocus(t, beat) {
  const path = ribbonPath((t - 131.56) * 2.15, beat);
  const [x, y] = path[46];
  const [nx, ny] = path[47];
  return [x, y, Math.atan2(ny - y, nx - x)];
}

export function ribbonFlight(c, t, beat) {
  const elapsed = t - 131.56;
  const unfold = slide(elapsed / 1.17);
  const focus = 330 + 1280 * slide(elapsed / 6.05);
  const wrap = elapsed * 2.15;
  wash(c, 0, H, ['#1b2d34', '#3f5356', '#58736a', '#253e43']);
  halo(c, focus, 502, 655, '#dba98c86');
  const path = ribbonPath(wrap, beat);
  if (unfold < 1) {
    c.save();
    c.globalAlpha = 1 - unfold;
    threadStroke(c, path, 5.5, true);
    c.restore();
  }
  if (unfold === 0) return;
  c.save();
  c.globalAlpha = unfold;
  const edgeA = [];
  const edgeB = [];
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    const prev = path[Math.max(0, i - 1)];
    const next = path[Math.min(path.length - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const length = Math.hypot(dx, dy);
    const depth = Math.cos(wrap * 0.83 - i * 0.141);
    const extent = 2.5 + unfold * (4.5 + 48 * Math.abs(depth) * (0.62 + 0.38 * Math.sin(Math.PI * i / 84)));
    edgeA.push([x - dy * extent / length, y + dx * extent / length]);
    edgeB.push([x + dy * extent / length, y - dx * extent / length]);
  }
  line(c, '#6c493e88', 16, path.map(([x, y]) => [x + 36, y + 128]));
  for (let i = 0; i < path.length - 1; i++) {
    const u = i / 84;
    const twist = Math.cos(wrap * 0.83 - i * 0.141);
    const distance = (path[i][0] - focus) / 185;
    const heat = Math.exp(-distance * distance);
    const r = Math.round((twist < 0 ? 109 : 174) + heat * 58 + Math.abs(twist) * 24);
    const g = Math.round((twist < 0 ? 44 : 74) + heat * 34);
    const b = Math.round((twist < 0 ? 46 : 58) + heat * 26);
    shape(c, `rgb(${r},${g},${b})`, [edgeA[i], edgeA[i + 1], edgeB[i + 1], edgeB[i]]);
    if (i % 2 === 0) {
      line(c, u < 0.4 ? '#ed96754d' : '#ffb58b59', 1.1, [edgeA[i], edgeB[i]]);
    }
  }
  line(c, '#f3b496dd', 2.2, edgeA);
  line(c, '#b06150cf', 2.7, edgeB);
  threadStroke(c, path.map(([x, y], i) => [x, y + 127 + Math.sin(i * 0.28 - wrap * 1.8) * 17]), 3.3);
  c.restore();
}
