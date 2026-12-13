// @ts-check
/**
 * Deterministic event-level SFX planner with typing-blip throttling.
 */

export const TYPING_MIN_STRIDE_FRAMES = 3;

/**
 * Normalize shorthand `event.sfx` into cue objects.
 * @param {any} raw
 * @param {number} baseFrame
 * @param {number} fps
 */
function normalizeExplicitSfx(raw, baseFrame, fps) {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const item of arr) {
    if (typeof item === 'string') {
      out.push({ frame: baseFrame, id: item, volume: 0.7, rate: 1.0 });
    } else if (item && typeof item === 'object' && typeof item.id === 'string') {
      const offsetFrames = Number.isFinite(item.atSec) ? Math.round(Number(item.atSec) * fps) : 0;
      out.push({
        frame: Math.max(0, baseFrame + offsetFrames),
        id: item.id,
        volume: Number.isFinite(item.volume) ? Number(item.volume) : 0.7,
        rate: Number.isFinite(item.rate) ? Number(item.rate) : 1.0,
      });
    }
  }
  return out;
}

/**
 * Extract all deterministic SFX events for a single scheduled event.
 * @param {any} event
 * @param {{ startFrame: number, frames: number, typingFrames: number, actorSpec?: any, fps: number }} ctx
 */
export function extractSfxForEvent(event, ctx) {
  const { startFrame, typingFrames, actorSpec, fps } = ctx;
  const out = [];

  if (!event || typeof event !== 'object') return out;

  // Standalone sfx event
  if (event.type === 'sfx' && typeof event.id === 'string') {
    out.push({
      frame: startFrame,
      id: event.id,
      volume: Number.isFinite(event.volume) ? Number(event.volume) : 0.75,
      rate: Number.isFinite(event.rate) ? Number(event.rate) : 1.0,
    });
  }

  // Explicit sfx attached to any event
  if (event.sfx) {
    out.push(...normalizeExplicitSfx(event.sfx, startFrame, fps));
  }

  // Automatic semantic SFX defaults (unless silenced with `sfx: false`)
  if (event.sfx !== false) {
    if (event.type === 'cutIn' && !event.sfx) {
      out.push({ frame: startFrame, id: 'cutin-whoosh', volume: 0.75, rate: 1.0 });
    } else if (event.type === 'hud.skip' && !event.sfx) {
      out.push({ frame: startFrame, id: 'fast-forward', volume: 0.65, rate: 1.0 });
    } else if (event.type === 'corridor.knock' && !event.sfx) {
      out.push({ frame: startFrame, id: 'knock', volume: 0.8, rate: 1.0 });
    } else if (event.type === 'corridor.openDoor' && !event.sfx) {
      out.push({ frame: startFrame, id: 'door-open', volume: 0.65, rate: 1.0 });
    } else if (event.type === 'app.cursorClick' && !event.sfx) {
      out.push({ frame: startFrame, id: 'mouse-click', volume: 0.65, rate: 1.0 });
    } else if (event.type === 'actor.pose' && event.fx === 'petrify' && !event.sfx) {
      out.push({ frame: startFrame, id: 'petrify', volume: 0.7, rate: 1.0 });
    } else if (event.type === 'prop.show' && event.kind === 'confetti' && !event.sfx) {
      out.push({ frame: startFrame, id: 'confetti', volume: 0.75, rate: 1.0 });
    } else if (event.type === 'app.bash' && event.status === 'error' && !event.sfx) {
      out.push({ frame: startFrame, id: 'alert-error', volume: 0.75, rate: 1.0 });
    }
  }

  // Throttled typing blips (deterministic pitch curve, >= TYPING_MIN_STRIDE_FRAMES apart)
  const isTyped =
    event.sfx !== false
    && event.typing !== false
    && !event.vo
    && typingFrames > 0
    && typeof event.text === 'string'
    && (event.type === 'say' || event.type === 'app.userMsg' || event.type === 'app.assistantMsg');

  if (isTyped) {
    const visibleChars = [...event.text.replace(/\s+/g, '')].length;
    if (visibleChars > 0) {
      const pitchBase = Number.isFinite(actorSpec?.voicePitch) ? Number(actorSpec.voicePitch) : 1.0;
      const desiredCount = Math.max(1, Math.min(visibleChars, Math.ceil(visibleChars / 2)));
      const rawStep = typingFrames / desiredCount;
      const stride = Math.max(TYPING_MIN_STRIDE_FRAMES, Math.ceil(rawStep));
      let idx = 0;
      for (let off = 0; off < typingFrames; off += stride) {
        const jitter = 0.96 + ((idx * 37 + visibleChars * 13) % 9) * 0.01;
        out.push({
          frame: startFrame + off,
          id: event.type === 'app.userMsg' ? 'mouse-click' : 'type-blip',
          volume: event.type === 'app.userMsg' ? 0.32 : 0.36,
          rate: Number((pitchBase * jitter).toFixed(4)),
        });
        idx++;
      }
    }
  }

  return out;
}
