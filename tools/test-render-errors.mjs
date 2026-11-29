#!/usr/bin/env node
import assert from 'node:assert/strict';
import { collectRenderErrors, readRenderErrors } from '../scripts/lib/cli/gates.mjs';

await assert.rejects(collectRenderErrors(), /渲染异常.*未核验/);
for (const page of [null, {}, { evaluate: async () => { throw new Error('browser disconnected'); } },
  { evaluate: async () => null }, { evaluate: async () => ({ count: -1, text: [] }) },
  { evaluate: async () => ({ count: 0, text: ['contradiction'] }) },
  { evaluate: async () => ({ count: 2, text: [] }) }]) {
  await assert.rejects(readRenderErrors(page), /渲染异常.*未核验/);
}
const oldWindow = globalThis.window;
try {
  const calls = [];
  globalThis.window = { __anim: {
    renderErrors: () => { calls.push('read'); return { count: 0, text: [], bySegment: [] }; },
    takeRenderErrors: () => { calls.push('take'); return { count: 2, text: ['[hook] render failed'] }; },
  } };
  const page = { evaluate: async (fn, arg) => fn(arg) };
  assert.deepEqual(await readRenderErrors(page, { take: false }), { count: 0, text: [], bySegment: [] });
  assert.equal((await readRenderErrors(page)).count, 2);
  assert.deepEqual(calls, ['read', 'take']);
  globalThis.window.__anim = {};
  await assert.rejects(readRenderErrors(page), /渲染异常.*未核验/);
} finally {
  if (oldWindow === undefined) delete globalThis.window;
  else globalThis.window = oldWindow;
}
console.log('PASS render errors: missing session, disconnected page and malformed status fail closed; actual read/take API preserved');
