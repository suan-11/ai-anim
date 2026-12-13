#!/usr/bin/env node
// @ts-check
/**
 * Deterministic procedural starter SFX generator for Theater Engine.
 * Produces 10 lightweight CC0/MIT UI & comedy WAV files under assets/sfx/theater/ + catalog.json.
 * Usage: node tools/gen-theater-sfx.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from '../scripts/lib/cli/paths.mjs';

const SR = 44100;

export const STARTER_SFX_IDS = Object.freeze([
  'type-blip',
  'mouse-click',
  'knock',
  'door-open',
  'cutin-whoosh',
  'alert-error',
  'pop',
  'confetti',
  'fast-forward',
  'petrify',
]);

/** Deterministic pseudo-noise in [-1, 1] from integer sample index. */
function detNoise(i, seed = 1) {
  let x = (i * 374761393 + seed * 668265263) | 0;
  x = ((x ^ (x >> 13)) * 1274126177) | 0;
  return (((x ^ (x >> 16)) >>> 0) / 0xffffffff) * 2 - 1;
}

/** Encode mono Float32Array samples into PCM16 WAV Buffer. */
export function encodeWavMono(samples, sampleRate = SR) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 4, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 4, 'ascii');
  buf.write('fmt ', 12, 4, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 4, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

function synth(durSec, fn) {
  const n = Math.max(1, Math.round(durSec * SR));
  const out = new Float32Array(n);
  const fade = Math.min(180, Math.floor(n * 0.15));
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = i / n;
    let v = fn(t, p, i);
    if (i < fade) v *= i / fade;
    if (i > n - fade) v *= (n - i) / fade;
    out[i] = v;
  }
  return out;
}

const RECIPES = {
  'type-blip': () => synth(0.055, (t, p) => Math.sin(2 * Math.PI * (640 + 220 * p) * t) * Math.exp(-36 * t) * 0.45),
  'mouse-click': () => synth(0.045, (t, _p, i) => (Math.sin(2 * Math.PI * 1650 * t) * 0.5 + detNoise(i, 3) * 0.35) * Math.exp(-85 * t) * 0.5),
  knock: () => synth(0.32, (t, _p, i) => {
    let v = 0;
    for (const hit of [0.0, 0.1, 0.2]) {
      const dt = t - hit;
      if (dt >= 0 && dt < 0.08) {
        v += (Math.sin(2 * Math.PI * 190 * dt) * 0.8 + detNoise(i, 7) * 0.25) * Math.exp(-42 * dt);
      }
    }
    return v * 0.7;
  }),
  'door-open': () => synth(0.28, (t, p) => Math.sin(2 * Math.PI * (220 + 480 * p * p) * t) * Math.exp(-6 * t) * 0.4),
  'cutin-whoosh': () => synth(0.32, (t, p, i) => {
    const env = Math.sin(Math.PI * p);
    return (detNoise(i, 11) * 0.35 + Math.sin(2 * Math.PI * (140 + 620 * (1 - p)) * t) * 0.4) * env * 0.65;
  }),
  'alert-error': () => synth(0.28, (t) => {
    const f = t < 0.13 ? 340 : 240;
    const sq = Math.sin(2 * Math.PI * f * t) >= 0 ? 1 : -1;
    return (sq * 0.3 + Math.sin(2 * Math.PI * f * t) * 0.4) * Math.exp(-4 * t) * 0.55;
  }),
  pop: () => synth(0.09, (t, p) => Math.sin(2 * Math.PI * (300 + 680 * p) * t) * Math.exp(-24 * t) * 0.6),
  confetti: () => synth(0.42, (t, _p, i) => {
    const burst = detNoise(i, 19) * Math.exp(-16 * t) * 0.5;
    const chime = (Math.sin(2 * Math.PI * 880 * t) + Math.sin(2 * Math.PI * 1320 * t)) * Math.exp(-7 * t) * 0.28;
    return burst + chime;
  }),
  'fast-forward': () => synth(0.36, (t, p) => Math.sin(2 * Math.PI * (320 + 980 * p) * t) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 24 * t)) * 0.45),
  petrify: () => synth(0.35, (t, p, i) => (Math.sin(2 * Math.PI * (260 - 160 * p) * t) * 0.55 + detNoise(i, 29) * 0.25) * Math.exp(-7 * t) * 0.65),
};

/**
 * Generate all 10 deterministic starter theater SFX WAV files + catalog.json into `outDir`.
 * @param {string} [outDir]
 */
export function generateStarterSfx(outDir = path.join(ROOT, 'assets', 'sfx', 'theater')) {
  mkdirSync(outDir, { recursive: true });
  const files = [];
  const catalog = {
    schema: 'theater.sfx-catalog/1',
    license: 'MIT',
    source: 'procedural (tools/gen-theater-sfx.mjs)',
    items: [],
  };

  for (const id of STARTER_SFX_IDS) {
    const samples = RECIPES[id]();
    const buf = encodeWavMono(samples, SR);
    const file = path.join(outDir, `${id}.wav`);
    writeFileSync(file, buf);
    files.push(`${id}.wav`);
    catalog.items.push({ id, file: `${id}.wav`, sampleRate: SR, durationSec: Number((samples.length / SR).toFixed(3)) });
  }

  writeFileSync(path.join(outDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  return { outDir, files, catalog };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = generateStarterSfx();
  console.log(`✓ 已生成 ${res.files.length} 个剧场入门音效 → ${path.relative(ROOT, res.outDir)}`);
}
