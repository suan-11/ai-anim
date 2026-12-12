import assert from 'node:assert/strict';
import { measureAttention, reduceAttentionFrame } from '../src/core/attention.js';
import { attentionStep, attentionSummary, collectAttention, planAttention, summarizeAttentionBlocks } from '../scripts/lib/attention.mjs';
import { renderAttentionReport } from '../scripts/lib/attention-report.mjs';

const frame = (patches = [], background = 24) => {
  const width = 160, height = 90;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const patch = patches.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
      const color = patch?.color ?? [background, background, background];
      rgba.set([...color, 255], (y * width + x) * 4);
    }
  }
  return { width, height, rgba };
};
const left = { x: 16, y: 27, w: 15, h: 15, color: [238, 238, 238] };
const right = { ...left, x: 129 };
const leftRect = { x: 0, y: 0.12, w: 0.36, h: 0.6 };
const rightRect = { ...leftRect, x: 0.64 };
const single = frame([left]);
const plain = measureAttention(frame());
assert.equal(plain.concentration, null);
assert.equal(plain.hotspot, null);
assert.ok(plain.heat.every((value) => value === 0));
const exposure = measureAttention(frame([], 180), { previous: frame() });
assert.equal(exposure.concentration, null, 'uniform exposure changes have no spatial fixation');

const on = measureAttention(single, { focus: leftRect });
const off = measureAttention(single, { focus: rightRect });
assert.ok(on.focusShare > 0.95);
assert.equal(off.focusShare, 0);
assert.deepEqual(on.hotspot, off.hotspot, 'target must not bias the measured hotspot');
assert.equal(measureAttention(single).focusShare, null);
assert.ok(on.hotspot.x < 0.25 && on.hotspot.y < 0.5);
assert.ok(measureAttention(frame([right])).hotspot.x > 0.75);
assert.ok(measureAttention(frame([left, right])).concentration < on.concentration * 0.7);
assert.ok(measureAttention(single, { previous: frame() }).strength > on.strength);
assert.ok(Math.max(...on.heat) === 255);
assert.equal(on.heatWidth * on.heatHeight, on.heat.length);
assert.deepEqual(measureAttention(single, { focus: leftRect }), on);
const isoluminant = measureAttention(frame([{ ...left, color: [110, 0, 8] }]));
assert.ok(isoluminant.hotspot.x < 0.25, 'color contrast is visible even at nearly equal luma');

const raw = Uint8Array.of(255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 255, 255);
assert.deepEqual([...reduceAttentionFrame(raw, 2, 2, { flipY: true }).rgba.slice(0, 4)], [0, 0, 255, 255]);
assert.deepEqual([...reduceAttentionFrame(raw, 2, 2, { longEdge: 1 }).rgba], [128, 0, 128, 255]);
assert.equal(measureAttention(reduceAttentionFrame(raw, 2, 2)).heat.length, 4);

assert.equal(attentionStep(), 0.25);
for (const invalid of [0, 'x', Infinity, -0.5]) assert.throws(() => attentionStep(invalid), /采样步长/);
const info = {
  duration: 7.5, rhythmOffset: 4,
  timeline: [{ start: 0, end: 3.11 }, { start: 3, end: 7.5 }],
  rhythm: { blocks: [{ t_start: 0, t_end: 5.1, beat_role: 'pressure' }, { t_start: 5.1, t_end: 12, beat_role: 'hold' }] },
};
const plan = planAttention(info, 0.5);
assert.equal(plan.times[0], 0);
assert.equal(plan.times.at(-1), 7);
assert.ok(plan.times.includes(3.11));
assert.equal(plan.times.filter((t) => t === 3).length, 1);
assert.ok(plan.times.some((t) => Math.abs(t - 1.1) < 1e-9));
assert.deepEqual(plan.events.map((event) => event.role), ['pressure', 'hold']);
assert.equal(plan.events[1].end, 7.5);
const evidence = await collectAttention({ info, page: { evaluate: async (_, { times }) => times.map((t) => ({ t })) } },
  { task: 'fixture', step: 0.5 });
assert.equal(evidence.schema, 'anim.attention/1');
assert.deepEqual(evidence.timeline.map(({ start, end }) => [start, end]), [[0, 3.11], [3, 7.5]]);
assert.equal(evidence.samples[0].role, 'pressure');
assert.ok(!('rhythmScore' in evidence));
assert.match(attentionSummary({ samples: [on, plain] }), /1\/2.+主体内显著性/);
const summaries = summarizeAttentionBlocks([
  { start: 0, end: 2, role: 'pressure' }, { start: 2, end: 4, role: 'hold' }, { start: 4, end: 5, role: 'residue' },
], [
  { ...on, t: 0 }, { ...off, t: 1 }, { ...plain, t: 2 }, { ...on, t: 2.5 },
]);
assert.deepEqual(summaries.map(({ samples, measured, focused, inside }) => [samples, measured, focused, inside]), [
  [2, 2, 2, 1], [2, 1, 1, 1], [0, 0, 0, 0],
]);
assert.equal(summaries[0].lowestFocusTime, 1);
assert.equal(summaries[0].meanFocusShare, on.focusShare / 2);
assert.equal(summaries[1].lowestFocusTime, 2.5);
assert.equal(summaries[2].meanFocusShare, null);
assert.equal(summaries[2].lowestFocusTime, null);

const html = renderAttentionReport({ task: '</script><script>oops()</script>', samples: [] });
assert.ok(html.includes('\\u003c/script>'));
assert.ok(!html.includes('<script>oops()'));
assert.match(html, /不代表叙事吸引力或真实观众留存率/);
assert.doesNotMatch(html, /rhythmScore|注意力节奏评分/);
console.log('PASS 注意力采样：像素信号、分块聚合与报告');
