// @ts-check
/**
 * Main entry point for compiling a declarative TheaterConfig into a deterministic timeline.
 */
import { DEFAULT_PACING } from './timing.mjs';
import { foldTimeline } from './folder.mjs';
import '../stages/desktop-app.logic.mjs';
import '../stages/corridor.logic.mjs';

/**
 * Derive coarse scene/chapter segments compatible with `scripts/lib/cli/remotion.mjs`.
 * @param {any[]} beats
 * @param {number} fps
 * @param {number} durationInFrames
 */
function buildSegments(beats, fps, durationInFrames) {
  if (!beats.length) {
    return [{ id: 'scene_0', startFrame: 0, endFrame: durationInFrames, startSec: 0, endSec: durationInFrames / fps }];
  }
  const segments = [];
  let segStart = 0;
  let segId = beats[0].state.chapter ? 'chapter_0' : (beats[0].state.activeStageId ?? 'scene_0');
  let prevKey = segId;

  for (let i = 1; i < beats.length; i++) {
    const b = beats[i];
    const key = b.action.type === 'chapter'
      ? `chapter_${i}`
      : (b.state.activeStageId ?? prevKey);
    if (key !== prevKey) {
      segments.push({
        id: segId,
        startFrame: segStart,
        endFrame: b.startFrame,
        startSec: segStart / fps,
        endSec: b.startFrame / fps,
      });
      segStart = b.startFrame;
      segId = key;
      prevKey = key;
    }
  }
  segments.push({
    id: segId,
    startFrame: segStart,
    endFrame: durationInFrames,
    startSec: segStart / fps,
    endSec: durationInFrames / fps,
  });
  return segments;
}

/**
 * Compile a TheaterConfig into a deterministic, frame-indexed timeline.
 * @param {any} config
 * @param {{ narrationMap?: Map<string, any> }} [opts]
 */
export function compileTheater(config, opts = {}) {
  if (!config || typeof config !== 'object') {
    throw new Error('compileTheater 需要传入有效的 TheaterConfig 对象');
  }

  const width = Number.isFinite(config.width) ? Number(config.width) : 1920;
  const height = Number.isFinite(config.height) ? Number(config.height) : 1080;
  const fps = Number.isFinite(config.fps) ? Number(config.fps) : 30;
  const pacing = { ...DEFAULT_PACING, ...(config.pacing ?? {}) };

  const folded = foldTimeline(config, {
    fps,
    pacing,
    narrationMap: opts.narrationMap,
  });

  const segments = buildSegments(folded.beats, fps, folded.durationInFrames);

  return {
    title: config.title ?? 'Untitled Theater',
    width,
    height,
    fps,
    durationInFrames: folded.durationInFrames,
    duration: folded.durationInFrames / fps,
    pacing,
    cast: config.cast ?? {},
    stages: config.stages ?? {},
    bgm: config.bgm
      ? {
          src: config.bgm.src,
          volume: Number.isFinite(config.bgm.volume) ? Number(config.bgm.volume) : 0.35,
          loop: config.bgm.loop !== false,
        }
      : null,
    beats: folded.beats,
    cameraKeys: folded.cameraKeys,
    sfxEvents: folded.sfxEvents,
    captions: folded.captions,
    chapters: folded.chapters,
    voWindows: folded.voWindows,
    segments,
    warnings: [],
  };
}
