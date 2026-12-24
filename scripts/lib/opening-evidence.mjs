// @ts-check
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileHash } from './render-stamp.mjs';
import { evidenceDigest, openingInSelection, openingReviewTemplate, openingTimelineWindow, planOpeningSamples, planPayoffEvidence } from './opening.mjs';
import { audioMuxArgs, checkVideoFile, pickVideoEncoder, runFfmpeg } from './cli/media.mjs';

/** A failed new attempt must never leave this round's previous approval usable. */
export function prepareOpeningEvidence(outDir, context) {
  const dir = path.join(outDir, 'opening');
  mkdirSync(dir, { recursive: true });
  invalidateOpeningEvidence(outDir);
  writeFileSync(path.join(dir, 'context.json'), JSON.stringify(context));
  return dir;
}

export function invalidateOpeningEvidence(outDir) {
  for (const file of ['evidence.json', 'review.json']) rmSync(path.join(outDir, 'opening', file), { force: true });
}

/** Renderer adapters capture original-film frames at the effective export cadence. */
export async function captureOpening({ outDir, originalTimeline, selectedTimeline, only, duration, fps, source, renderer, variant = '', style = '', events = [], renderFrame, renderSequence, audio = null, noaudio = false, samples = 'auto', scale = 1, shutter = .5, tol = null, errors = [] }) {
  const context = { renderer, variant, style, source, fps, noaudio, samples, scale, shutter, tol };
  if (!openingInSelection(only, originalTimeline)) {
    const selected = new Set(String(only ?? '').split(',').map(id => id.trim()));
    if (!only || selected.has(originalTimeline?.[0]?.id)) prepareOpeningEvidence(outDir, context);
    return { status: 'skipped', reason: '原片前三秒不连续，或--only未保留全部参与段；平移后的开头不能算原片证据' };
  }
  const dir = prepareOpeningEvidence(outDir, context);
  const original = openingTimelineWindow(originalTimeline);
  const payoff = planPayoffEvidence({ duration: original.originalDuration, fps, events });
  if (!payoff) return { status: 'skipped', dir, reason: '尚无可核验的实际兑现时刻，不能只凭分镜文字通过开头审查' };
  // --only rebases later shots. Every payoff shot must retain its original time.
  if (only) {
    const needed = originalTimeline.filter(segment => segment.start < payoff.to && segment.end > payoff.from);
    if (!needed.every(segment => selectedTimeline?.some(selected => selected.id === segment.id &&
      Math.abs(selected.start - segment.start) < 1e-7 && Math.abs(selected.end - segment.end) < 1e-7))) {
      return { status: 'skipped', dir, reason: '--only未保留兑现处原片时间；请全片review，或保留兑现前全部参与段' };
    }
  }
  // Last encoded frame may extend up to one frame beyond a fractional timeline end.
  // Compare available frame indices, not the quantized clip end against raw seconds.
  const availableFrames = Math.ceil(duration * fps - 1e-7);
  if (!Number.isFinite(duration) || !Number.isSafeInteger(availableFrames) ||
      availableFrames < Math.max(Math.ceil(original.duration * fps - 1e-7), payoff.fromFrame + payoff.frameCount)) {
    throw new Error('渲染器范围未覆盖原片前三秒与兑现处，不能使用缩短后的时长生成通过证据');
  }
  const packaging = noaudio ? null : audio;
  const artifact = file => ({ file, hash: fileHash(path.join(dir, file)) });
  const captureClip = async (name, fromFrame, count, points, prefix) => {
    const temp = mkdtempSync(path.resolve(dir, '.clip-frames-'));
    const outputForFrame = frame => path.join(temp, `${String(frame - fromFrame).padStart(6, '0')}.png`);
    try {
      if (renderSequence) {
        await renderSequence({ fromFrame, count, outputForFrame });
      } else {
        for (let frame = fromFrame; frame < fromFrame + count; frame++) await renderFrame(frame, outputForFrame(frame));
      }
      // 定点帧全部位于连续片段内。保留编码前同一张 PNG，避免重绘和二次解码。
      const frames = points.map(point => {
        const file = `${prefix}${String(point.frame).padStart(5, '0')}.png`;
        copyFileSync(outputForFrame(point.frame), path.join(dir, file));
        return { ...point, ...artifact(file) };
      });
      const silent = path.join(dir, packaging ? '.silent.mp4' : name);
      const encoder = pickVideoEncoder(process.env.ANIM_VCODEC || 'libx264');
      await runFfmpeg(['-y', '-v', 'error', '-framerate', String(fps), '-i', path.join(temp, '%06d.png'),
        '-frames:v', String(count), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', encoder,
        ...(encoder === 'libx264' ? ['-crf', '18', '-preset', 'veryfast'] : []), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent]);
      const clipFile = path.join(dir, name);
      if (packaging) await runFfmpeg(audioMuxArgs(silent, packaging, fromFrame / fps, clipFile));
      const problems = await checkVideoFile(clipFile, count, { fps, count: true });
      if (problems.length) throw new Error(problems.join('；'));
      return { frames, clip: { ...artifact(name), frames: count, audio: !!packaging } };
    } finally {
      if (path.dirname(temp) === path.resolve(dir) && path.basename(temp).startsWith('.clip-frames-')) {
        rmSync(temp, { recursive: true, force: true });
      }
      rmSync(path.join(dir, '.silent.mp4'), { force: true });
    }
  };
  try {
    if (errors.length) throw new Error('开头场景加载异常：' + errors.join('；'));
    const { frames, clip } = await captureClip('opening.mp4', 0, Math.max(1, Math.ceil(original.duration * fps - 1e-7)),
      planOpeningSamples({ duration: original.duration, fps, events }), 'at-');
    const payoffCapture = await captureClip('payoff.mp4', payoff.fromFrame, payoff.frameCount, payoff.stills, 'payoff-at-');
    const manifest = { version: 1, ...context, duration: original.duration, originalDuration: original.originalDuration,
      createdAt: new Date().toISOString(), frames, clip,
      payoff: { time: payoff.time, from: payoff.from, to: payoff.to, ...payoffCapture } };
    manifest.digest = evidenceDigest(manifest);
    writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify(manifest, null, 2) + String.fromCharCode(10));
    writeFileSync(path.join(dir, 'review.json'), JSON.stringify(openingReviewTemplate(manifest), null, 2) + String.fromCharCode(10));
    return { status: 'pending', dir, manifest };
  } catch (error) {
    invalidateOpeningEvidence(outDir);
    throw error;
  }
}
