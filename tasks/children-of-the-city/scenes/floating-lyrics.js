import { rng } from '../../../src/core/util.js';
import { H, W, slide } from './drawing.js';

const plane = { start: 18, end: 179.96 };
const lastLyricEnd = 229.98;

// Pick open space around the main action. The cue onset fixes the zone
// so a phrase can travel across a cut without jumping somewhere else.
const placements = [
  { end: 26.68, points: [[472, 348], [1440, 330], [530, 590], [1465, 570]] },
  { end: 52.9, points: [[493, 270], [1370, 244], [520, 504]] },
  { end: 65, points: [[471, 313], [1450, 329], [1340, 672]] },
  { end: 93.24, points: [[483, 239], [1424, 322], [973, 420]] },
  { end: 102.98, points: [[515, 297], [1388, 744], [497, 544]] },
  { end: 107, points: [[1396, 301]] },
  { end: 123.3, points: [[480, 347], [1440, 305], [1430, 580], [489, 650]] },
  { end: 137.61, points: [[484, 305], [1435, 294], [1370, 702], [523, 728]] },
  { end: 159.79, points: [[484, 334], [1445, 302], [491, 654], [1430, 657]] },
  { end: plane.end, points: [[493, 272], [1430, 317], [555, 511], [1367, 591]] },
];
// Give each sequence a mix of high and low anchors, clear of the main props.
const cueAnchors = {
  l02: [1400, 265],
  l03: [415, 795],
  l06: [1480, 789],
  l07: [455, 282],
  l08: [360, 790],
  l10: [1515, 760],
  l11: [760, 233],
  l12: [1450, 767],
  l14: [455, 779],
  l17: [590, 736],
  l20: [1410, 750],
  l22: [1430, 785],
  l24: [1405, 752],
  l27: [435, 726],
  l30: [390, 620],
  l32: [1355, 722],
  l34: [1440, 305],
  l37: [1490, 740],
  l38: [1530, 225],
  l39: [455, 265],
  l40: [495, 749],
  l41: [530, 343],
  l42: [1430, 724],
  l44: [1365, 752],
  l46: [440, 751],
};

// The scene and its lettering pass through this lens together.
export function moveLyricPlane(c, t) {
  const weight = slide((t - plane.start) / 0.65) * slide((plane.end - t) / 0.76);
  const zoom = 1 + weight * (0.021 + 0.006 * Math.sin(t * 0.69));
  c.translate(W / 2 + weight * 10 * Math.sin(t * 0.61), H / 2 + weight * 5 * Math.sin(t * 0.87));
  c.scale(zoom, zoom);
  c.translate(-W / 2, -H / 2);
}

function balanceLines(c, words) {
  const full = words.join(' ');
  if (c.measureText(full).width <= 735) return [full];
  const target = c.measureText(full).width / 2;
  let split = 1;
  while (split < words.length - 1 && c.measureText(words.slice(0, split).join(' ')).width < target) {
    split++;
  }
  const before = c.measureText(words.slice(0, split - 1).join(' ')).width;
  const after = c.measureText(words.slice(0, split).join(' ')).width;
  if (split > 1 && target - before < after - target) split--;
  return [words.slice(0, split).join(' '), words.slice(split).join(' ')];
}

export function floatingLyrics(c, t, cues) {
  if (t < plane.start || t >= plane.end) return;
  let index = cues.length - 1;
  while (index >= 0 && cues[index].t > t) index--;
  if (index < 0) return;

  const cue = cues[index];
  // The SRT ends 20 ms before the next onset.
  const end = Math.min(plane.end, cues[index + 1] ? cues[index + 1].t - 0.02 : lastLyricEnd);
  if (t >= end) return;
  const age = t - cue.t;
  const zone = placements.find(({ end: boundary }) => cue.t < boundary);
  const random = rng(331 + index * 691);
  const point = zone.points[Math.floor(random() * zone.points.length)];
  const [x, y] = cueAnchors[cue.id] ?? point;
  const angle = (0.071 + random() * 0.127) * (random() < 0.5 ? -1 : 1);
  const offsetX = (random() - 0.5) * 108;
  const offsetY = (random() - 0.5) * 86;
  const direction = random() < 0.5 ? -1 : 1;
  const drift = age / (end - cue.t);
  const lift = 1 - slide(age / 0.37);
  const size = (cue.text.length > 42 ? 52 : 54) + 10 * random();

  c.save();
  c.translate(x + offsetX + direction * 34 * drift, y + offsetY + 29 * lift - 22 * drift);
  c.rotate(angle + 0.043 * lift * direction + 0.019 * Math.sin(drift * Math.PI) * direction);
  c.scale(1 - 0.065 * lift, 1 - 0.065 * lift);
  c.font = `550 ${size}px Archivo, Arial, sans-serif`;
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 4;
  c.strokeStyle = '#10233de0';
  c.fillStyle = '#70bdff';
  const lines = balanceLines(c, cue.text.split(/\s+/));
  lines.forEach((line, i) => {
    c.globalAlpha = 0.93 * slide((age - i * 0.055) / 0.19) * slide((end - t) / 0.22);
    const baseline = (i - (lines.length - 1) / 2) * size * 1.08;
    c.strokeText(line, 0, baseline + 1);
    c.fillText(line, 0, baseline);
  });
  c.restore();
}
