#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { segmentCheckTimes } from '../scripts/lib/check-samples.mjs';
import { openingTimelineWindow } from '../scripts/lib/opening.mjs';

const options = { duration: 12, fps: 24, events: [{ time: .625 }] };
const first = segmentCheckTimes({ start: 0, end: 10 }, options);
for (const time of [0, .25, .5, .75, 1, 1.5, 5, 8.5, .625]) assert(first.includes(time), 'missing ' + time);
assert.deepEqual(segmentCheckTimes({ start: 0, end: 10 }, { ...options, quick: true }), [5]);
assert.deepEqual(segmentCheckTimes({ start: 0, end: 10 }, { ...options, opening: false }), [1.5, 5, 8.5]);
assert.deepEqual(segmentCheckTimes({ start: 10, end: 12 }, options), [10.3, 11, 11.7]);
assert(first.every(t => t >= 0 && t < 10));
assert.equal(new Set(first).size, first.length);
const source = readFileSync(new URL('../scripts/cmd/check.mjs', import.meta.url), 'utf8');
const theaterStart = source.indexOf('if (isTheaterCheck) {');
const legacyStart = source.indexOf('await openSession({ task, only:', theaterStart);
const referenceStart = source.indexOf('remScale = info.scale || 1;', legacyStart);
const remotionStart = source.indexOf('const remSession = await openRemotionSession(', referenceStart);
assert(theaterStart >= 0 && legacyStart > theaterStart && referenceStart > legacyStart && remotionStart > referenceStart,
  'check must include the Theater, legacy and Remotion reference paths');
for (const [label, start, end] of [
  ['Theater', theaterStart, legacyStart],
  ['legacy', legacyStart, referenceStart],
  ['Remotion reference', referenceStart, remotionStart],
]) {
  assert.match(source.slice(start, end), /\bsegmentCheckTimes\s*\(/, label + ' must use the shared sample planner');
}
// Execute the real check-to-gate call: native Remotion provides frame boundaries only.
const gateStart = source.indexOf('    const openingGate = await checkOpeningGate(task,');
assert(gateStart >= 0);
const gateEnd = source.indexOf('    for (const line of openingGate.lines)', gateStart);
assert(gateEnd > gateStart);
const invokeGate = new Function('checkOpeningGate', 'task', 'renderer', 'info', 'remEval', 'remMeta', 'opt', 'flag', 'strict',
  'return (async()=>{' + source.slice(gateStart, gateEnd) + 'return openingGate;})();');
const nativeSegments = [{ id: 'hook', startFrame: 0, endFrame: 96 }];
const runGate = (segments) => invokeGate(async (_, opts) => opts, 'fixture', 'remotion', {},
  { fps: 24, segments }, {}, (_, fallback) => fallback, () => false, false);
const nativeOptions = await runGate(nativeSegments);
assert.deepEqual(nativeOptions.timeline.map(({ start, end }) => ({ start, end })), [{ start: 0, end: 4 }]);
assert(openingTimelineWindow(nativeOptions.timeline).complete, 'native frame-only opening must not be reported as a timeline gap');
const secondsOptions = await runGate([{ ...nativeSegments[0], startSec: 0, endSec: 4.01 }]);
assert.equal(secondsOptions.timeline[0].end, 4.01, 'explicit seconds keep their original meaning');
console.log('PASS check samples: Theater, legacy and Remotion use the shared planner; quick stays smoke only');
