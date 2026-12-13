// @ts-check
/**
 * Deterministic timing resolver for Theater Engine events.
 * Supports text/typing auto-estimation, explicit `dur`, and reserved `vo` audio overrides.
 */

export const DEFAULT_PACING = Object.freeze({
  charsPerSec: 14,
  punctPauseSec: 0.18,
  minBeatSec: 0.9,
  holdAfterSec: 0.65,
});

const PUNCT_RE = /[，。！？、；：,.!?;:…—]/g;

/** Instantaneous state-only events (0 frames unless `dur` or `hold` is explicitly provided). */
const INSTANT_TYPES = new Set([
  'actor.pose',
  'actor.emote',
  'hud.set',
  'prop.update',
  'prop.hide',
  'sfx',
  'caption.clear',
]);

/** Default durations (in seconds) for non-text visual events when `dur` is omitted. */
const DEFAULT_DUR_SEC = {
  chapter: 1.8,
  scene: 0.35,
  wait: 0.6,
  'hud.skip': 1.4,
  'actor.enter': 0.45,
  'actor.leave': 0.35,
  'camera.focus': 0.55,
  'camera.reset': 0.45,
  'camera.shake': 0.4,
  cutIn: 1.35,
  'prop.show': 0.5,
  caption: 1.8,
};

/**
 * Count visible characters and punctuation pauses to estimate natural reading + typing time.
 * @param {string} text
 * @param {typeof DEFAULT_PACING} pacing
 */
export function estimateTextSec(text, pacing = DEFAULT_PACING) {
  const s = String(text ?? '');
  const visible = s.replace(/\s+/g, '');
  const charCount = [...visible].length;
  const punctMatches = s.match(PUNCT_RE);
  const punctCount = punctMatches ? punctMatches.length : 0;
  const cps = Math.max(1, Number(pacing.charsPerSec ?? DEFAULT_PACING.charsPerSec));
  const punctPause = Number(pacing.punctPauseSec ?? DEFAULT_PACING.punctPauseSec);
  const holdAfter = Number(pacing.holdAfterSec ?? DEFAULT_PACING.holdAfterSec);
  const minBeat = Number(pacing.minBeatSec ?? DEFAULT_PACING.minBeatSec);

  const typingSec = charCount / cps + punctCount * punctPause;
  const totalSec = Math.max(minBeat, typingSec + holdAfter);
  return { typingSec, totalSec, charCount };
}

/**
 * Resolve an event's exact integer frame count, typing frame count, and optional VO window metadata.
 * @param {any} event
 * @param {{ fps: number, pacing?: Partial<typeof DEFAULT_PACING>, stageLogic?: any, narrationMap?: Map<string, { dur: number, src?: string }> }} opts
 */
export function resolveEventFrames(event, opts) {
  const fps = Math.max(1, Number(opts?.fps ?? 30));
  const pacing = { ...DEFAULT_PACING, ...(opts?.pacing ?? {}) };
  const holdSec = Number.isFinite(event?.hold) ? Math.max(0, Number(event.hold)) : 0;

  if (!event || typeof event !== 'object') {
    return { frames: 0, typingFrames: 0, voWindow: null };
  }

  // Parallel blocks are resolved recursively by their caller; fallback here if called directly.
  if (event.type === 'parallel') {
    const children = Array.isArray(event.events) ? event.events : [];
    let maxFrames = 0;
    for (const child of children) {
      const r = resolveEventFrames(child, opts);
      if (r.frames > maxFrames) maxFrames = r.frames;
    }
    const frames = Number.isFinite(event.dur)
      ? Math.max(0, Math.round(Number(event.dur) * fps))
      : maxFrames + Math.round(holdSec * fps);
    return { frames, typingFrames: 0, voWindow: null };
  }

  // 1. VO override (reserved voiceover path)
  if (event.vo) {
    const voId = typeof event.vo === 'string' ? event.vo : event.vo.id;
    const fromMap = voId && opts?.narrationMap ? opts.narrationMap.get(voId) : null;
    const voDur = Number.isFinite(event.vo?.dur)
      ? Number(event.vo.dur)
      : Number.isFinite(fromMap?.dur)
        ? Number(fromMap.dur)
        : null;
    if (voDur != null && voDur > 0) {
      const totalSec = voDur + holdSec;
      const frames = Math.max(1, Math.round(totalSec * fps));
      const typingFrames = event.text ? Math.max(1, Math.min(frames, Math.round(voDur * 0.85 * fps))) : 0;
      return {
        frames,
        typingFrames,
        voWindow: { id: voId ?? 'vo', dur: voDur, src: event.vo?.src ?? fromMap?.src },
      };
    }
  }

  // 2. Explicit `dur` override
  if (Number.isFinite(event.dur)) {
    const durSec = Math.max(0, Number(event.dur));
    const totalFrames = Math.round((durSec + holdSec) * fps);
    const hasTyping = typeof event.text === 'string' && event.typing !== false && (event.type === 'say' || event.type === 'app.userMsg' || event.type === 'app.assistantMsg');
    const typingFrames = hasTyping
      ? Math.max(1, Math.min(totalFrames, Math.round(durSec * 0.72 * fps)))
      : 0;
    return { frames: totalFrames, typingFrames, voWindow: null };
  }

  // 3. Stage plugin custom estimator
  if (opts?.stageLogic && typeof opts.stageLogic.estimateDuration === 'function') {
    const est = opts.stageLogic.estimateDuration(event, pacing, fps);
    if (est != null) {
      const sec = typeof est === 'number' ? est : Number(est.totalSec ?? 0);
      const tSec = typeof est === 'object' && Number.isFinite(est.typingSec) ? Number(est.typingSec) : 0;
      const frames = Math.max(0, Math.round((sec + holdSec) * fps));
      const typingFrames = tSec > 0 ? Math.max(1, Math.min(frames, Math.round(tSec * fps))) : 0;
      return { frames, typingFrames, voWindow: null };
    }
  }

  // 4. Instantaneous state mutations
  if (INSTANT_TYPES.has(event.type) || (event.type === 'caption' && event.clear === true && !event.text)) {
    const frames = Math.round(holdSec * fps);
    return { frames, typingFrames: 0, voWindow: null };
  }

  // 5. Scene cut with transition='cut' is instant unless dur/hold specified
  if (event.type === 'scene' && (event.transition === 'cut' || event.transition === undefined)) {
    return { frames: Math.round(holdSec * fps), typingFrames: 0, voWindow: null };
  }

  // 6. Text-driven events (`say`, `caption`, etc.)
  if (typeof event.text === 'string' && event.text.length > 0 && (event.type === 'say' || event.type === 'caption')) {
    const { typingSec, totalSec } = estimateTextSec(event.text, pacing);
    const frames = Math.max(1, Math.round((totalSec + holdSec) * fps));
    const typingFrames = event.type === 'say' && event.typing !== false
      ? Math.max(1, Math.min(frames, Math.round(typingSec * fps)))
      : 0;
    return { frames, typingFrames, voWindow: null };
  }

  // 7. Built-in default visual event durations
  const baseSec = DEFAULT_DUR_SEC[event.type] ?? 0.5;
  const frames = Math.max(0, Math.round((baseSec + holdSec) * fps));
  return { frames, typingFrames: 0, voWindow: null };
}

/**
 * Guard Remotion interpolate() fade-in/fade-out frame boundaries so inputRange is strictly increasing even for short beats.
 * @param {number} durFrames
 * @param {number} [maxFade]
 */
export function safeFadeInOut(durFrames, maxFade = 8) {
  const d = Math.max(1, Math.floor(durFrames));
  if (d <= 1) return { fadeInEnd: 0, fadeOutStart: 1, canFade: false };
  const fade = Math.max(1, Math.min(maxFade, Math.floor(d / 2)));
  const fadeOutStart = Math.min(d - 1, Math.max(fade, d - fade));
  return { fadeInEnd: fade, fadeOutStart, canFade: true };
}

/**
 * Guard a single fade-out start frame so `start < durFrames` whenever `durFrames > 1`.
 * @param {number} durFrames
 * @param {number} [maxFade]
 */
export function safeFadeOutStart(durFrames, maxFade = 6) {
  const d = Math.max(1, Math.floor(durFrames));
  if (d <= 1) return 0;
  return Math.max(0, Math.min(d - 1, d - Math.min(maxFade, Math.floor(d / 2))));
}

/**
 * Clamp BGM fadeIn / fadeOut seconds so `fadeIn + fadeOut < durationSec` (prevents non-monotonic MusicLayer inputRange).
 * @param {number} durationSec
 * @param {number} [fadeIn]
 * @param {number} [fadeOut]
 */
export function safeMusicFadeSec(durationSec, fadeIn = 0.5, fadeOut = 0.8) {
  const dur = Math.max(0.05, Number(durationSec) || 0.05);
  const sum = fadeIn + fadeOut;
  if (sum < dur * 0.9) return { fadeIn, fadeOut };
  const ratio = (dur * 0.8) / Math.max(0.001, sum);
  return {
    fadeIn: Number((fadeIn * ratio).toFixed(4)),
    fadeOut: Number((fadeOut * ratio).toFixed(4)),
  };
}
