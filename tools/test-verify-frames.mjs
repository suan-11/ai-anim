import assert from 'node:assert/strict';
import { pickVerifyFrames, verifyFrameCount } from '../scripts/cmd/verify.mjs';
import { pixelDiff } from '../scripts/lib/cli/frame-diff.mjs';

const items = [{ start: 0, end: 2 }, { start: 2, end: 4 }];
assert.deepEqual(pickVerifyFrames(items, { fps: 24, origin: 0, frames: 96, times: '0.025,0.0416666667' }),
  [{ index: 1, t: 1 / 24 }]);
assert.deepEqual(pickVerifyFrames(items, { fps: 24, origin: 2.005, frames: 24, times: '2.03' }),
  [{ index: 1, t: 2.005 + 1 / 24 }]);
assert.throws(() => pickVerifyFrames(items, { fps: 24, origin: 2, frames: 24, times: '1,2' }), /不对应/);
assert.throws(() => pickVerifyFrames(items, { fps: 24, origin: 0, frames: 96, times: ',' }), /不对应/);
const auto = pickVerifyFrames(items, { fps: 24, origin: 0, frames: 96 });
assert.deepEqual(auto.map(({ index }) => index), [0, 24, 47, 48, 72, 95]);
assert.throws(() => verifyFrameCount(30, 96, true), /实际 30 帧/);
assert.doesNotThrow(() => verifyFrameCount(30, 96, false));
assert.throws(() => pixelDiff(Buffer.alloc(16), Buffer.alloc(4)), /尺寸不一致/);
assert.throws(() => pixelDiff(Buffer.alloc(0), Buffer.alloc(0)), /尺寸不一致/);
console.log('✓ verify: frame grid, ranges, full video coverage, and buffer dimensions');
