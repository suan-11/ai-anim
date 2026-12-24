#!/usr/bin/env node
/** Adapter integration with real temporary files. --media also checks actual ffmpeg/ffprobe output. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { captureOpening, prepareOpeningEvidence } from '../scripts/lib/opening-evidence.mjs';
import { evaluateOpeningReview, planPayoffEvidence, readOpeningReview } from '../scripts/lib/opening.mjs';
import { fileHash } from '../scripts/lib/render-stamp.mjs';
import { ffprobeCmd } from '../scripts/lib/cli/media.mjs';

const root = mkdtempSync(path.join(tmpdir(), 'anim-opening-capture-'));
const timeline = [{ id: 'hook', start: 0, end: 3 }, { id: 'mechanism', start: 3, end: 5 }, { id: 'close', start: 5, end: 6 }];
const options = { outDir: root, originalTimeline: timeline, selectedTimeline: timeline,
  duration: 6, fps: 12, source: 'capture-fixture-only', renderer: 'legacy',
  events: [{ kind: 'impact', time: .5 }, { kind: 'payoff', time: 4.5 }], renderFrame: async () => { throw new Error('unexpected render'); } };
const evidenceFile = path.join(root, 'opening', 'evidence.json');
const reviewFile = path.join(root, 'opening', 'review.json');
const hasTemp = () => readdirSync(path.join(root, 'opening')).some(f => f.startsWith('.clip-frames'));
const context = { renderer: 'legacy', variant: '', style: '', source: options.source };
const previous = () => { prepareOpeningEvidence(root, context); writeFileSync(evidenceFile, 'old evidence'); writeFileSync(reviewFile, 'old review'); };
try {
  previous();
  assert.equal((await captureOpening({ ...options, only: 'mechanism', selectedTimeline: [{ id: 'mechanism', start: 0, end: 2 }] })).status, 'skipped');
  assert.equal(readFileSync(evidenceFile, 'utf8'), 'old evidence', 'unrelated local review does not invalidate opening');
  assert.equal((await captureOpening({ ...options, only: 'hook', duration: 3, selectedTimeline: timeline.slice(0, 1) })).status, 'skipped');
  assert.equal(existsSync(evidenceFile), false, 'attempt without original payoff cannot retain prior approval');
  assert.equal(existsSync(reviewFile), false);
  previous();
  const gap = [{ id: 'hook', start: 0, end: 1 }, { id: 'close', start: 4, end: 6 }];
  assert.equal((await captureOpening({ ...options, originalTimeline: gap })).status, 'skipped');
  assert.equal(existsSync(evidenceFile), false, 'gapped original timeline invalidates attempted evidence');
  assert.equal(readOpeningReview(path.dirname(root), options.source).status, 'missing');
  previous();
  await assert.rejects(captureOpening({ ...options, duration: 1 }), /未覆盖原片/);
  assert.equal(existsSync(evidenceFile), false);
  previous();
  await assert.rejects(captureOpening({ ...options, errors: ['hook exploded'] }), /hook exploded/);
  assert.equal(existsSync(evidenceFile), false);
  assert.equal(existsSync(reviewFile), false);
  previous();
  await assert.rejects(captureOpening(options), /unexpected render/);
  assert.equal(existsSync(evidenceFile), false);
  await assert.rejects(captureOpening({ ...options, renderSequence: async ({ fromFrame, count, outputForFrame }) => {
    assert.equal(fromFrame, 0);
    assert.equal(count, 36);
    writeFileSync(outputForFrame(0), 'partial');
    throw new Error('sequence stopped');
  } }), /sequence stopped/);
  assert(!hasTemp() && !existsSync(evidenceFile) && !existsSync(reviewFile));
  const fractional = [{ id: 'hook', start: 0, end: 3 }, { id: 'mechanism', start: 3, end: 5.2 }];
  await assert.rejects(captureOpening({ ...options, originalTimeline: fractional, selectedTimeline: fractional,
    duration: 5.2, events: [{ kind: 'payoff', time: 5.1 }] }), /unexpected render/,
    'a fractional last-frame interval must reach the renderer rather than reject valid coverage');

  if (process.argv.includes('--media')) {
    // This is a moving-color media fixture, never a semantic or retention review.
    const crc32 = bytes => {
      let value = 0xffffffff;
      for (const byte of bytes) {
        value ^= byte;
        for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
      }
      return (value ^ 0xffffffff) >>> 0;
    };
    function png(frame) {
      const chunk = (name, data) => {
        const type = Buffer.from(name), length = Buffer.alloc(4), checksum = Buffer.alloc(4);
        length.writeUInt32BE(data.length); checksum.writeUInt32BE(crc32(Buffer.concat([type, data])));
        return Buffer.concat([length, type, data, checksum]);
      };
      const header = Buffer.alloc(13); header.writeUInt32BE(8, 0); header.writeUInt32BE(4, 4); header[8] = 8; header[9] = 2;
      const rows = Buffer.alloc(4 * (1 + 8 * 3));
      for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
        const i = y * 25 + 1 + x * 3; rows[i] = frame * 3 % 256; rows[i + 1] = x * 30; rows[i + 2] = y * 60;
      }
      return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
    }
    const audio = path.join(root, 'source.wav');
    const pcm = Buffer.alloc(6 * 8000 * 2), wav = Buffer.alloc(44);
    for (let i = 0; i < pcm.length / 2; i++) pcm.writeInt16LE(Math.round(Math.sin(i * Math.PI * 2 * 440 / 8000) * 8000), i * 2);
    wav.write('RIFF'); wav.writeUInt32LE(36 + pcm.length, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28);
    wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(pcm.length, 40);
    writeFileSync(audio, Buffer.concat([wav, pcm]));
    const captured = [];
    const renderFrame = async (frame, output) => { captured.push(frame); writeFileSync(output, png(frame)); };
    const result = await captureOpening({ ...options, audio, renderFrame });
    assert.equal(result.status, 'pending');
    assert.equal(result.manifest.originalDuration, 6);
    assert.equal(result.manifest.duration, 3);
    assert.equal(result.manifest.clip.frames, 36);
    assert.equal(result.manifest.clip.audio, true);
    const plan = planPayoffEvidence({ duration: 6, fps: 12, events: options.events });
    assert.equal(result.manifest.payoff.clip.frames, plan.frameCount);
    assert.equal(captured.length, 36 + plan.frameCount, '定点图直接取自连续帧，每个片段只渲染一遍');
    assert(captured.includes(plan.fromFrame) && captured.includes(plan.fromFrame + plan.frameCount - 1));
    assert.equal(evaluateOpeningReview(JSON.parse(readFileSync(reviewFile, 'utf8')), result.manifest).status, 'pending');
    for (const artifact of [...result.manifest.frames, result.manifest.clip, ...result.manifest.payoff.frames, result.manifest.payoff.clip]) assert.equal(fileHash(path.join(root, 'opening', artifact.file)), artifact.hash);
    const probe = file => {
      const [bin, ...prefix] = ffprobeCmd();
      const r = spawnSync(bin, [...prefix, '-v', 'error', '-show_streams', '-of', 'json', file], { encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout).streams;
    };
    for (const name of ['opening.mp4', 'payoff.mp4']) {
      const streams = probe(path.join(root, 'opening', name));
      const video = streams.find(s => s.codec_type === 'video');
      assert.equal(video.width, 8); assert.equal(video.height, 4); assert.equal(video.r_frame_rate, '12/1');
      assert(streams.some(s => s.codec_type === 'audio'));
    }
    const ranges = [];
    const silent = await captureOpening({ ...options, audio: path.join(root, 'must-not-open.wav'), noaudio: true,
      renderer: 'remotion', async renderSequence({ fromFrame, count, outputForFrame }) {
        ranges.push([fromFrame, count]);
        for (let f = fromFrame + count - 1; f >= fromFrame; f--) writeFileSync(outputForFrame(f), png(f));
      },
    });
    assert.deepEqual(ranges, [[0, 36], [plan.fromFrame, plan.frameCount]]);
    for (const still of [...silent.manifest.frames, ...silent.manifest.payoff.frames]) {
      assert.deepEqual(readFileSync(path.join(root, 'opening', still.file)), png(still.frame));
    }
    assert.equal(silent.manifest.noaudio, true); assert.equal(silent.manifest.clip.audio, false);
    assert(!probe(path.join(root, 'opening', 'opening.mp4')).some(s => s.codec_type === 'audio'));
    assert(!hasTemp());
    await assert.rejects(captureOpening({ ...options, renderFrame: async (frame, file) => {
      if (file.includes('.clip-frames')) throw new Error('clip capture failed');
      writeFileSync(file, png(frame));
    } }), /clip capture failed/);
    assert(!hasTemp());
    assert(!existsSync(evidenceFile) && !existsSync(reviewFile));
  }
} finally { rmSync(root, { recursive: true, force: true }); }
console.log('PASS opening capture: original-film coverage, payoff timing, failed attempt invalidation' + (process.argv.includes('--media') ? ', real media frames/FPS/audio/dimensions' : ' (media not requested)'));
