#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderReviewStill } from '../scripts/lib/review-frame.mjs';

const oldWindow = globalThis.window;
try {
  globalThis.window = { __anim: { still: (t, options) => ({ t, options }) } };
  const page = { evaluate: async (fn, arg) => fn(arg) };
  assert.deepEqual(await renderReviewStill(page, 1.25, { samples: '24', shutter: .4, tol: .015 }),
    { t: 1.25, options: { samples: 24, shutter: .4, tol: .015 } });
  assert.deepEqual(await renderReviewStill(page, 0, { samples: 'auto', shutter: .5, tol: null }),
    { t: 0, options: { samples: 'auto', shutter: .5, tol: undefined } });
} finally {
  if (oldWindow === undefined) delete globalThis.window; else globalThis.window = oldWindow;
}
const source = readFileSync(new URL('../scripts/cmd/review.mjs', import.meta.url), 'utf8');
assert.equal(source.split('renderReviewStill(').length - 1, 2, 'opening evidence and regular review frames must use the same rendering options');
console.log('PASS review frame: actual browser adapter forwards samples, shutter and tolerance for both review paths');
