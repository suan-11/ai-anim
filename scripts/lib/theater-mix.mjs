// @ts-check
/**
 * Deterministic offline PCM audio mixer for Theater Engine full-length exports.
 * Mixes BGM (+ reserved VO ducking) + high-frequency event SFX into a single WAV track,
 * preventing Chrome from decoding hundreds of concurrent <Audio> tags during long renders.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ffmpegCmd } from './cli/media.mjs';
import { ROOT } from './cli/paths.mjs';

const TARGET_SR = 44100;

/**
 * Decode a local PCM16 WAV directly in JS (fast path, zero ffmpeg spawn),
 * or fall back to ffmpeg decoding for MP3/OGG/M4A/non-44.1k WAV.
 * Returns stereo `{ L: Float32Array, R: Float32Array }`.
 * @param {string} filePath
 */
function decodeAudioToStereo44k(filePath) {
  const buf = readFileSync(filePath);
  if (
    buf.length >= 44
    && buf.subarray(0, 4).toString('ascii') === 'RIFF'
    && buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    const fmt = buf.readUInt16LE(20);
    const channels = buf.readUInt16LE(22);
    const sr = buf.readUInt32LE(24);
    const bits = buf.readUInt16LE(34);
    if (fmt === 1 && bits === 16 && sr === TARGET_SR && (channels === 1 || channels === 2)) {
      // Find 'data' chunk
      let off = 12;
      while (off + 8 <= buf.length) {
        const id = buf.subarray(off, off + 4).toString('ascii');
        const size = buf.readUInt32LE(off + 4);
        if (id === 'data') {
          const start = off + 8;
          const end = Math.min(buf.length, start + size);
          const frameBytes = channels * 2;
          const n = Math.floor((end - start) / frameBytes);
          const L = new Float32Array(n);
          const R = new Float32Array(n);
          for (let i = 0; i < n; i++) {
            const p = start + i * frameBytes;
            const lv = buf.readInt16LE(p) / 32768;
            const rv = channels === 2 ? buf.readInt16LE(p + 2) / 32768 : lv;
            L[i] = lv;
            R[i] = rv;
          }
          return { L, R };
        }
        off += 8 + size + (size % 2);
      }
    }
  }

  // Fallback via ffmpeg -> raw f32le stereo 44.1kHz
  const ff = ffmpegCmd();
  const res = spawnSync(ff[0], [
    ...ff.slice(1),
    '-v', 'error',
    '-i', filePath,
    '-ar', String(TARGET_SR),
    '-ac', '2',
    '-f', 'f32le',
    'pipe:1',
  ], { maxBuffer: 256 * 1024 * 1024 });

  if (res.status !== 0 || !res.stdout) {
    throw new Error(`ffmpeg 解码音频失败：${filePath}`);
  }
  const raw = res.stdout;
  const n = Math.floor(raw.length / 8);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = raw.readFloatLE(i * 8);
    R[i] = raw.readFloatLE(i * 8 + 4);
  }
  return { L, R };
}

function encodeWavStereo(L, R, sampleRate = TARGET_SR) {
  const n = L.length;
  const dataSize = n * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 4, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 4, 'ascii');
  buf.write('fmt ', 12, 4, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 4, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  let peak = 0;
  for (let i = 0; i < n; i++) {
    // Soft-clip knee above 0.92 -> never clips harshly and stays <= 0.99
    let lv = L[i];
    let rv = R[i];
    if (Math.abs(lv) > 0.92) lv = Math.sign(lv) * (0.92 + 0.07 * Math.tanh((Math.abs(lv) - 0.92) / 0.07));
    if (Math.abs(rv) > 0.92) rv = Math.sign(rv) * (0.92 + 0.07 * Math.tanh((Math.abs(rv) - 0.92) / 0.07));
    lv = Math.max(-0.99, Math.min(0.99, lv));
    rv = Math.max(-0.99, Math.min(0.99, rv));
    const ap = Math.max(Math.abs(lv), Math.abs(rv));
    if (ap > peak) peak = ap;
    buf.writeInt16LE(Math.round(lv * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(rv * 32767), 44 + i * 4 + 2);
  }
  return { buf, peak };
}

function resolveSfxPath(id, taskDir, sfxDir) {
  const candidates = [];
  if (taskDir) {
    for (const ext of ['wav', 'mp3', 'ogg']) {
      candidates.push(path.join(taskDir, 'audio', 'sfx', `${id}.${ext}`));
    }
  }
  if (sfxDir) {
    for (const ext of ['wav', 'mp3', 'ogg']) {
      candidates.push(path.join(sfxDir, `${id}.${ext}`));
    }
  }
  return candidates.find((p) => existsSync(p)) ?? null;
}

/**
 * Compute smooth trapezoidal BGM ducking gain (linear attack/release ramps) for a given timestamp.
 * @param {number} t
 * @param {Array<{ start: number, end: number }>} voWindows
 * @param {{ duckLevel?: number, attack?: number, release?: number }} [opts]
 */
export function computeVoDuckGain(t, voWindows, opts = {}) {
  const duckLevel = opts.duckLevel ?? 0.28;
  const attack = Math.max(0.001, opts.attack ?? 0.15);
  const release = Math.max(0.001, opts.release ?? 0.35);
  let gain = 1;
  for (const w of voWindows ?? []) {
    if (t <= w.start - attack || t >= w.end + release) continue;
    let g = duckLevel;
    if (t < w.start) {
      const p = (t - (w.start - attack)) / attack;
      g = 1 - (1 - duckLevel) * p;
    } else if (t > w.end) {
      const p = (t - w.end) / release;
      g = duckLevel + (1 - duckLevel) * p;
    }
    if (g < gain) gain = g;
  }
  return gain;
}

/**
 * Mix BGM + event SFX (+ reserved VO windows) for a compiled Theater timeline into a stereo WAV file.
 * @param {{ task: string, compiled: any, outPath: string, root?: string, sfxDir?: string }} opts
 */
export async function mixTheaterAudio(opts) {
  const { task, compiled, outPath } = opts;
  const root = opts.root ?? ROOT;
  const taskDir = path.join(root, 'tasks', task);
  const sfxDir = opts.sfxDir ?? path.join(root, 'assets', 'sfx', 'theater');

  const fps = compiled.fps || 30;
  const durationSec = Math.max(0.1, compiled.duration || compiled.durationInFrames / fps);
  const totalSamples = Math.ceil(durationSec * TARGET_SR);

  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  const voWindows = compiled.voWindows ?? [];

  // 1. Mix BGM (looped if shorter than episode, ducked during voWindows)
  if (compiled.bgm?.src) {
    const bgmPath = path.resolve(taskDir, compiled.bgm.src);
    if (existsSync(bgmPath)) {
      const bgm = decodeAudioToStereo44k(bgmPath);
      const gainBase = Number.isFinite(compiled.bgm.volume) ? compiled.bgm.volume : 0.35;
      const loop = compiled.bgm.loop !== false;
      const fadeInN = Math.round(0.5 * TARGET_SR);
      const fadeOutN = Math.round(0.8 * TARGET_SR);
      const nBgm = bgm.L.length;
      if (nBgm > 0) {
        for (let i = 0; i < totalSamples; i++) {
          if (!loop && i >= nBgm) break;
          const srcIdx = i % nBgm;
          let g = gainBase;
          if (i < fadeInN) g *= i / fadeInN;
          if (i > totalSamples - fadeOutN) g *= (totalSamples - i) / fadeOutN;
          if (voWindows.length) {
            g *= computeVoDuckGain(i / TARGET_SR, voWindows);
          }
          L[i] += bgm.L[srcIdx] * g;
          R[i] += bgm.R[srcIdx] * g;
        }
      }
    }
  }

  // 2. Mix reserved VO tracks if present
  for (const vo of voWindows) {
    if (!vo.src) continue;
    const voPath = path.resolve(taskDir, vo.src);
    if (!existsSync(voPath)) continue;
    const decoded = decodeAudioToStereo44k(voPath);
    const startIdx = Math.max(0, Math.round(vo.start * TARGET_SR));
    for (let i = 0; i < decoded.L.length && startIdx + i < totalSamples; i++) {
      L[startIdx + i] += decoded.L[i];
      R[startIdx + i] += decoded.R[i];
    }
  }

  // 3. Mix event SFX with deterministic linear-interpolation pitch resampling
  const sfxCache = new Map();
  let placedSfx = 0;
  const skippedSfx = [];

  for (const ev of compiled.sfxEvents ?? []) {
    let decoded = sfxCache.get(ev.id);
    if (decoded === undefined) {
      const p = resolveSfxPath(ev.id, taskDir, sfxDir);
      decoded = p ? decodeAudioToStereo44k(p) : null;
      sfxCache.set(ev.id, decoded);
    }
    if (!decoded) {
      skippedSfx.push({ id: ev.id, frame: ev.frame, why: 'file not found' });
      continue;
    }

    const rate = Math.max(0.4, Math.min(2.5, Number.isFinite(ev.rate) ? ev.rate : 1.0));
    const vol = Number.isFinite(ev.volume) ? ev.volume : 0.7;
    const startIdx = Math.max(0, Math.round((ev.frame / fps) * TARGET_SR));
    const srcLen = decoded.L.length;
    const outLen = Math.floor(srcLen / rate);

    for (let i = 0; i < outLen && startIdx + i < totalSamples; i++) {
      const pos = i * rate;
      const i0 = Math.floor(pos);
      const frac = pos - i0;
      const i1 = Math.min(srcLen - 1, i0 + 1);
      const lv = decoded.L[i0] * (1 - frac) + decoded.L[i1] * frac;
      const rv = decoded.R[i0] * (1 - frac) + decoded.R[i1] * frac;
      L[startIdx + i] += lv * vol;
      R[startIdx + i] += rv * vol;
    }
    placedSfx++;
  }

  mkdirSync(path.dirname(outPath), { recursive: true });
  const { buf, peak } = encodeWavStereo(L, R, TARGET_SR);
  writeFileSync(outPath, buf);

  return { outPath, durationSec, placedSfx, skippedSfx, peak };
}
