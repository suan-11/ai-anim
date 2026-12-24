// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../scripts/lib/cli/paths.mjs';
import { mixTheaterAudio } from '../scripts/lib/theater-mix.mjs';
import { STARTER_SFX_IDS, generateStarterSfx } from '../tools/gen-theater-sfx.mjs';

test('starter SFX generator creates all 10 deterministic WAV files + catalog.json', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'theater-sfx-gen-'));
  try {
    const res1 = generateStarterSfx(tmp);
    const res2 = generateStarterSfx(tmp);
    assert.equal(res1.files.length, 10);
    assert.deepEqual(res1.files, res2.files);
    assert.ok(existsSync(path.join(tmp, 'catalog.json')));
    for (const id of STARTER_SFX_IDS) {
      const f = path.join(tmp, `${id}.wav`);
      assert.ok(existsSync(f), `missing ${id}.wav`);
      const buf = readFileSync(f);
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('mixTheaterAudio mixes throttled SFX deterministically with soft clipping and skips missing ids', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'theater-mix-test-'));
  try {
    const sfxDir = path.join(tmp, 'sfx');
    generateStarterSfx(sfxDir);

    const sfxEvents = [];
    for (let i = 0; i < 15; i++) {
      sfxEvents.push({ frame: i * 4, id: 'type-blip', volume: 0.45, rate: 0.96 + (i % 5) * 0.03 });
    }
    sfxEvents.push({ frame: 20, id: 'knock', volume: 0.85, rate: 1.0 });
    sfxEvents.push({ frame: 30, id: 'nonexistent-sfx', volume: 0.7, rate: 1.0 });

    const compiled = {
      fps: 30,
      duration: 3.0,
      durationInFrames: 90,
      bgm: null,
      sfxEvents,
      voWindows: [],
    };

    const outA = path.join(tmp, 'mix-a.wav');
    const outB = path.join(tmp, 'mix-b.wav');
    const rA = await mixTheaterAudio({ task: 'test', compiled, outPath: outA, sfxDir, root: ROOT });
    const rB = await mixTheaterAudio({ task: 'test', compiled, outPath: outB, sfxDir, root: ROOT });

    assert.equal(rA.placedSfx, 16);
    assert.equal(rA.skippedSfx.length, 1);
    assert.equal(rA.skippedSfx[0].id, 'nonexistent-sfx');
    assert.ok(rA.peak <= 0.99, `peak ${rA.peak} should be clamped <= 0.99`);
    assert.ok(rA.peak > 0.05, 'mixed WAV should contain non-silent audio');

    const bufA = readFileSync(outA);
    const bufB = readFileSync(outB);
    assert.equal(Buffer.compare(bufA, bufB), 0, 'two offline mix runs must be byte-identical');
    assert.equal(bufA.subarray(0, 4).toString('ascii'), 'RIFF');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

import { computeVoDuckGain } from '../scripts/lib/theater-mix.mjs';

test('computeVoDuckGain applies smooth attack/release ramp instead of hard click step', () => {
  const windows = [{ start: 1.0, end: 2.0 }];
  const before = computeVoDuckGain(0.5, windows);
  const midAttack = computeVoDuckGain(0.925, windows);
  const inside = computeVoDuckGain(1.5, windows);
  const midRelease = computeVoDuckGain(2.175, windows);
  const after = computeVoDuckGain(2.8, windows);
  assert.equal(before, 1);
  assert.ok(midAttack < 1 && midAttack > 0.28, `midAttack=${midAttack} should smoothly ramp`);
  assert.ok(Math.abs(inside - 0.28) < 1e-6);
  assert.ok(midRelease < 1 && midRelease > 0.28, `midRelease=${midRelease} should smoothly ramp`);
  assert.equal(after, 1);
});
