// @ts-check
import { existsSync } from 'node:fs';
import path from 'node:path';
import { opt } from '../lib/cli/args.mjs';
import { decodePngRgba, ffmpegFrame, pixelDiff } from '../lib/cli/frame-diff.mjs';
import { log, warn } from '../lib/cli/log.mjs';
import { probeVideo } from '../lib/cli/media.mjs';
import { ROOT, pickTask, taskOut } from '../lib/cli/paths.mjs';
import { getRegisteredTask } from '../lib/cli/remotion.mjs';
import { openRemotionSession } from '../lib/cli/remotion-api.mjs';
import { closeSession, getSession, openSession } from '../lib/cli/session.mjs';
import { evaluateRegisteredTask } from '../lib/remotion-registry.mjs';

function rejectVerify(message) {
  throw Object.assign(new Error(message), { readable: true });
}

/** Turn both requested times and automatic anchors into indices on the exported frame grid. */
export function pickVerifyFrames(items, { fps, origin, frames, times }) {
  const indices = new Set();
  const add = (index) => {
    if (Number.isInteger(index) && index >= 0 && index < frames) indices.add(index);
  };
  const frameAt = (t) => Math.round((t - origin) * fps);
  if (times !== undefined) {
    for (const raw of String(times).split(',')) {
      const t = Number(raw);
      const index = frameAt(t);
      if (!raw.trim() || !Number.isFinite(t) || t < 0 || index < 0 || index >= frames) {
        rejectVerify(`--times 中的 ${JSON.stringify(raw)} 不对应成片中的帧（成片从 ${origin}s 起，共 ${frames} 帧）。`);
      }
      add(index);
    }
  } else {
    add(0);
    add(frames - 1);
    for (const item of items) {
      const start = Number(item.start ?? item.startSec);
      const end = Number(item.end ?? item.endSec);
      const cut = Math.ceil((start - origin) * fps - 1e-7);
      add(cut - 1);
      add(cut);
      add(frameAt((start + end) / 2));
      add(Math.ceil((end - origin) * fps - 1e-7) - 1);
    }
  }
  return [...indices].sort((a, b) => a - b).map(index => ({ index, t: origin + index / fps }));
}

export function verifyFrameCount(actual, expected, full) {
  if (full && actual !== expected) {
    rejectVerify(`完整成片应有 ${expected} 帧，实际 ${actual} 帧。验收片段请用 --file 指定文件，并用 --from 指定起点。`);
  }
}

/** Recover a scale that rounds to the dimensions recorded in the video. */
function verifyScale(width, height, video, round, offset, requested) {
  const { width: pw, height: ph } = video;
  const lower = Math.max((pw - offset) / width, (ph - offset) / height);
  const upper = Math.min((pw + 1 - offset) / width, (ph + 1 - offset) / height);
  const byWidth = pw / width;
  const inferred = round(width * byWidth) === pw && round(height * byWidth) === ph ? byWidth : (lower + upper) / 2;
  const scale = requested === undefined ? inferred : Number(requested);
  if (!Number.isFinite(scale) || scale < 0.25 || scale > 4 || round(width * scale) !== pw || round(height * scale) !== ph) {
    rejectVerify(`成片尺寸 ${pw}×${ph} 与任务 ${width}×${height} 的渲染倍率不匹配。`);
  }
  return scale;
}

async function compareFrames(file, video, probes, readReference, { flip, limit, samples }) {
  const { width, height } = video;
  let failures = 0;
  log(`比对 ${probes.length} 帧（成片抽帧与该帧时刻重渲，samples=${samples}）：`);
  for (const probe of probes) {
    const { index, t } = probe;
    const label = `第 ${String(index).padStart(5)} 帧  t=${t.toFixed(4)}`;
    try {
      const reference = await readReference(probe);
      const encoded = await ffmpegFrame(file, index, width, height, { flip });
      if (!encoded) throw new Error('ffmpeg 抽帧失败');
      const d = pixelDiff(reference, encoded);
      const ok = d.mean < limit;
      if (!ok) failures++;
      log(`  ${label}  ${ok ? '✓ 一致' : '✗ 不一致'}`
        + `  max ${String(d.max).padStart(3)}  mean ${d.mean.toFixed(2).padStart(6)}`
        + `  >16 ${(d.over16 * 100).toFixed(3)}%  >64 ${(d.over64 * 100).toFixed(3)}%`
        + `  （判据 mean<${limit}）`);
    } catch (error) {
      failures++;
      warn(`  ${label}  ✗ ${error?.message ?? error}`);
    }
  }
  if (failures) {
    warn(`\n✗ ${failures}/${probes.length} 帧验收失败。核对产物版本、切片区间、--samples 与 --scale。`);
    process.exitCode = 1;
  } else {
    log(`\n✓ 抽查的 ${probes.length} 帧全部与对应时刻的重渲结果一致`);
  }
}

async function cmdVerify(opts = {}) {
  const renderer = opts.renderer ?? 'legacy';
  const task = pickTask();
  const requestedFile = opt('file', opt('o'));
  const defaultFile = taskOut(task, renderer === 'remotion' ? `${task}.remotion.mp4` : `${task}.mp4`);
  const file = path.resolve(ROOT, requestedFile ?? defaultFile);
  if (!existsSync(file)) rejectVerify(`没有找到成片 ${path.relative(ROOT, file)}。先跑 video，或用 --file 指定。`);

  const video = await probeVideo(file, { count: true });
  if (!video.ok) rejectVerify(`成片探测失败：${video.reasons.join('；')}`);
  const { frames, width, height } = video;
  const fps = Number(opt('fps', video.fps));
  const from = Number(opt('from', '0'));
  const limit = Number(opt('tol', '18'));
  const requestedScale = opt('scale');
  if (!Number.isInteger(frames) || frames < 1 || !width || !height || !Number.isFinite(fps) || fps <= 0) {
    rejectVerify('无法确认成片的帧数、尺寸或帧率。');
  }
  if (!Number.isFinite(from) || from < 0 || (!requestedFile && from !== 0)) {
    rejectVerify('--from 要用非负秒数，从非零时刻验收片段时同时提供 --file。');
  }
  if (!Number.isFinite(limit) || limit <= 0) rejectVerify('--tol 要用正数。');
  log(`验收 ${path.relative(ROOT, file)}  ${width}×${height} @${fps}fps  ${frames} 帧`);
  const times = opt('times');

  if (renderer === 'remotion') {
    if (opt('only') || opt('variant') || opt('style')) {
      rejectVerify('Remotion 的 verify 暂不支持 --only / --variant / --style。请改用 --renderer legacy。');
    }
    const { meta } = getRegisteredTask(task);
    const evaluated = await evaluateRegisteredTask(task, meta);
    const originFrame = Math.round(from * evaluated.fps);
    verifyFrameCount(frames, evaluated.durationInFrames, !requestedFile);
    if (Math.abs(fps - evaluated.fps) > 0.01 || originFrame + frames > evaluated.durationInFrames) {
      rejectVerify('成片帧率或帧区间与 Remotion 任务不匹配。');
    }
    const scale = verifyScale(evaluated.width, evaluated.height, video, Math.floor, 0, requestedScale);
    const raw = opt('samples', String(meta.samples ?? ((meta.eval === 'config-only' || meta.kind === 'theater') ? 1 : 'auto')));
    const samples = raw === 'auto' ? raw : Number(raw);
    if ((meta.eval === 'config-only' || meta.kind === 'theater') && samples !== 1) rejectVerify('该 Remotion 任务只支持 --samples 1');
    const probes = pickVerifyFrames(evaluated.segments, { fps: evaluated.fps, origin: originFrame / evaluated.fps, frames, times });
    const inputProps = meta.kind === 'theater'
      ? { previewAudio: false }
      : (meta.eval === 'config-only' ? {} : { samples });
    const session = await openRemotionSession({ compositionId: meta.composition, inputProps });
    try {
      await compareFrames(file, video, probes, async ({ index }) => {
        const { buffer } = await session.renderFrame({ frame: originFrame + index, scale, output: null });
        if (!buffer?.length) throw new Error('Remotion 重渲失败');
        return decodePngRgba(buffer, width, height);
      }, { flip: false, limit, samples });
    } finally {
      await session.close();
    }
    return;
  }

  const sessionOptions = { task, only: opt('only') };
  if (requestedScale !== undefined && (!Number.isFinite(Number(requestedScale)) || Number(requestedScale) < 0.25 || Number(requestedScale) > 4)) {
    rejectVerify('--scale 只接受 0.25 到 4。');
  }
  await openSession({ ...sessionOptions, scale: requestedScale === undefined ? undefined : Number(requestedScale) });
  try {
    let { info } = getSession();
    verifyFrameCount(frames, Math.max(1, Math.round(info.duration * fps)), !requestedFile);
    if (info.pw !== width || info.ph !== height) {
      const scale = verifyScale(info.width, info.height, video, Math.round, 0.5, requestedScale);
      await closeSession();
      await openSession({ ...sessionOptions, scale });
      info = getSession().info;
      if (info.pw !== width || info.ph !== height) rejectVerify('重渲尺寸与成片不一致。');
    }
    const probes = pickVerifyFrames(info.timeline, { fps, origin: from, frames, times });
    const samples = opt('samples', '1');
    await compareFrames(file, video, probes, async ({ t }) => {
      const r = await getSession().page.evaluate(
        ([tt, s]) => /** @type {any} */ (window).__anim.framePixels(tt, { samples: s === 'auto' ? 'auto' : Number(s) }),
        [t, samples],
      );
      return Buffer.from(r.pixels, 'base64');
    }, { flip: true, limit, samples });
  } finally {
    await closeSession();
  }
}

export { cmdVerify as run };
