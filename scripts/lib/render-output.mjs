// @ts-check
/** Keep a render tied to the source loaded before its browser/config, then publish atomically. */
import { mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { createFileHashCache } from './render-stamp.mjs';

export function createRenderSourceGuard(readSignature) {
  const hashFile = createFileHashCache();
  const expected = readSignature(hashFile);
  if (typeof expected !== 'string' || !expected) throw new Error('无法取得渲染源签名，未开始出片');
  const assertUsing = (hash) => {
    if (readSignature(hash) !== expected) throw new Error('源码或素材自加载前基线发生变化，当前渲染未发布；请以当前版本重新发起渲染。');
  };
  const assertCurrent = () => assertUsing(hashFile);
  const assertForPublish = () => assertUsing(createFileHashCache());
  return { expected, assertCurrent, assertForPublish, bindOpening(approval) {
    if (approval.contentSource !== expected) throw new Error('开头评审来源与加载前源签名不一致，未开始渲染。');
    assertCurrent();
  } };
}

/** A failed/changed render may never replace an existing delivery, even briefly. */
export function stageRenderOutput(output, assertCurrent = () => {}) {
  mkdirSync(path.dirname(output), { recursive: true });
  const directory = mkdtempSync(path.join(path.dirname(output), '.anim-publish-'));
  const pending = path.join(directory, path.basename(output));
  return { pending, publish() {
    // No await between the final source check and same-volume atomic rename.
    assertCurrent();
    renameSync(pending, output);
  }, cleanup() { rmSync(directory, { recursive: true, force: true }); } };
}

export function legacyVideoName(task, { short, draft, from, to, duration, partialSelection }) {
  if (short) return `shot_${from}-${to}.mp4`;
  const range = from !== 0 || to < duration ? `.${from}-${to}` : '';
  return `${task}${draft ? '.draft' : ''}${partialSelection ? '.only' : ''}${range}.mp4`;
}

export function segmentCacheKey({ signature, source, origin, first, end, only }) {
  return createHash('sha256').update(JSON.stringify([signature, source ?? null, origin, first, end, only ?? null])).digest('hex').slice(0, 24);
}

/** Child workers must receive effective values; neither implicit routing nor task defaults suffice. */
export function parallelWorkerArgs({ root, task, file, from, to, fps, samples, shutter, scale, scanNf, value = () => null, nfStop = false }) {
  // A worker produces a silent intermediate. Even a single full-range job is a shot,
  // not a second final export with a different (muted) approval context.
  const args = [path.join(root, 'scripts', 'anim.mjs'), 'shot', task, '--renderer', 'legacy',
    '--from', String(from), '--to', String(to), '--fps', String(fps),
    '--samples', String(samples), '--shutter', String(shutter), '--scale', String(scale),
    '--noaudio', '--out', file];
  for (const key of ['style', 'variant', 'vcodec', 'crf', 'cq', 'preset', 'x264', 'tol', 'gpu', 'bitrate', 'quality']) {
    const v = value(key);
    if (v != null) args.push(`--${key}`, String(v));
  }
  args.push('--scan-nf', String(scanNf));
  if (nfStop) args.push('--nf-stop');
  return args;
}

/** NV12 already has physical dimensions and BT.709 conversion; scale must not undo true 4K. */
export function legacyVideoFilter() {
  return 'vflip,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=limited';
}

export function legacyStreamOptions({ from, to, fps, samples, shutter, ws, tol = null, inflight = 4, scanNf, breakdown, frameRange = null }) {
  return { from, to, fps, ws, worker: true, samples: samples === 'auto' ? 'auto' : Number(samples), shutter,
    ...(tol == null ? {} : { tol: Number(tol) }), ...(frameRange ? { frameRange } : {}), inflight: Number(inflight), scanNf, breakdown: !!breakdown };
}
