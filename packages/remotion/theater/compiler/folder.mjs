// @ts-check
/**
 * Immutable WorldSnapshot state folder and O(log N) binary-search frame lookup.
 */
import { getStageLogic } from '../stages/registry.mjs';
import { resolveEventFrames } from './timing.mjs';
import { extractSfxForEvent } from './sfx-plan.mjs';

const DEFAULT_SLOTS = {
  left: { x: 0.16, y: 0.78 },
  center: { x: 0.5, y: 0.78 },
  right: { x: 0.86, y: 0.78 },
  'bottom-right': { x: 0.87, y: 0.8 },
  'bottom-left': { x: 0.14, y: 0.8 },
};

function resolveActorPos(event, prevActor) {
  if (Array.isArray(event.pos) && event.pos.length === 2) {
    return { x: Number(event.pos[0]), y: Number(event.pos[1]) };
  }
  if (typeof event.slot === 'string' && DEFAULT_SLOTS[event.slot]) {
    return { ...DEFAULT_SLOTS[event.slot] };
  }
  if (prevActor) return { x: prevActor.x, y: prevActor.y };
  return { ...DEFAULT_SLOTS.right };
}

/**
 * Create the initial immutable world state from a TheaterConfig.
 * @param {any} config
 */
export function createInitialWorldState(config) {
  const stageIds = Object.keys(config.stages ?? {});
  const stageStates = {};
  for (const id of stageIds) {
    const spec = config.stages[id];
    const logic = getStageLogic(spec?.kind ?? 'custom');
    stageStates[id] = logic.initialState(spec?.config ?? {});
  }
  return {
    activeStageId: stageIds[0] ?? null,
    sceneTransition: { kind: 'cut', fromStageId: null, startFrame: 0, durFrames: 0 },
    stageStates,
    actors: {},
    bubbles: {},
    props: {},
    caption: null,
    chapter: null,
    cutIn: null,
    hud: null,
    camera: { anchor: null, zoom: 1, x: 0.5, y: 0.5, shakeAmp: 0, shakeStartFrame: 0, shakeDurFrames: 0 },
  };
}

/**
 * Apply a single atomic event to an immutable WorldSnapshot.
 * @param {any} state
 * @param {any} event
 * @param {{ config: any, startFrame: number, frames: number, typingFrames: number, fps: number }} ctx
 */
export function applyAtomicEvent(state, event, ctx) {
  const { config, startFrame, frames, typingFrames } = ctx;
  if (!event || typeof event !== 'object') return state;

  let next = { ...state };

  // Clear transient single-beat overlays from previous beat unless explicitly kept
  if (event.type !== 'chapter' && next.chapter && next.chapter.endFrame <= startFrame) {
    next.chapter = null;
  }
  if (event.type !== 'cutIn' && next.cutIn && next.cutIn.endFrame <= startFrame) {
    next.cutIn = null;
  }
  if (event.type !== 'caption' && next.caption && next.caption.endFrame <= startFrame) {
    next.caption = null;
  }
  if (event.type !== 'say' && next.bubbles && Object.keys(next.bubbles).length > 0) {
    const kept = {};
    for (const [k, b] of Object.entries(next.bubbles)) {
      if (b && b.endFrame > startFrame) kept[k] = b;
    }
    next.bubbles = kept;
  }

  switch (event.type) {
    case 'chapter': {
      next.chapter = {
        kicker: event.kicker ?? '',
        title: event.title ?? '',
        subtitle: event.subtitle ?? '',
        startFrame,
        endFrame: startFrame + frames,
      };
      next.bubbles = {};
      return next;
    }

    case 'scene': {
      const target = event.stage;
      const prevStage = next.activeStageId;
      next.activeStageId = target;
      next.sceneTransition = {
        kind: event.transition ?? 'cut',
        fromStageId: prevStage,
        startFrame,
        durFrames: frames,
      };
      next.chapter = null;
      next.bubbles = {};
      if (event.resetCamera !== false) {
        next.camera = { anchor: null, zoom: 1, x: 0.5, y: 0.5, shakeAmp: 0, shakeStartFrame: 0, shakeDurFrames: 0 };
      }
      return next;
    }

    case 'hud.set': {
      next.hud = {
        ...(next.hud ?? {}),
        visible: event.visible !== false,
        countdownSec: event.countdownSec ?? next.hud?.countdownSec ?? 72 * 3600,
        perf: event.perf ?? next.hud?.perf ?? '— / 2.00×',
        lines: event.lines ?? next.hud?.lines ?? 0,
        targetLines: event.targetLines ?? next.hud?.targetLines ?? 30_000_000,
        skipOverlay: null,
      };
      return next;
    }

    case 'hud.skip': {
      const fromSec = event.fromSec ?? next.hud?.countdownSec ?? 72 * 3600;
      const toSec = event.toSec ?? Math.max(0, fromSec - 3600);
      next.hud = {
        ...(next.hud ?? { visible: true, perf: '— / 2.00×', lines: 0, targetLines: 30_000_000 }),
        visible: true,
        countdownSec: toSec,
        skipOverlay: {
          label: event.label ?? '×3600',
          fromSec,
          toSec,
          startFrame,
          endFrame: startFrame + frames,
        },
      };
      return next;
    }

    case 'actor.enter': {
      const spec = config.cast?.[event.actor];
      const pos = resolveActorPos(event, next.actors[event.actor]);
      next.actors = {
        ...next.actors,
        [event.actor]: {
          id: event.actor,
          pose: event.pose ?? spec?.defaultPose ?? 'idle',
          x: pos.x,
          y: pos.y,
          scale: Number.isFinite(event.scale) ? Number(event.scale) : 1,
          facing: event.facing ?? 'left',
          fx: event.fx ?? null,
          emote: null,
          enteredAtFrame: startFrame,
          leaving: false,
        },
      };
      return next;
    }

    case 'actor.leave': {
      if (!next.actors[event.actor]) return next;
      const actors = { ...next.actors };
      delete actors[event.actor];
      const bubbles = { ...next.bubbles };
      delete bubbles[event.actor];
      next.actors = actors;
      next.bubbles = bubbles;
      return next;
    }

    case 'actor.pose': {
      const existing = next.actors[event.actor];
      const spec = config.cast?.[event.actor];
      const base = existing ?? {
        id: event.actor,
        ...resolveActorPos(event, null),
        scale: 1,
        facing: 'left',
        enteredAtFrame: startFrame,
        leaving: false,
      };
      next.actors = {
        ...next.actors,
        [event.actor]: {
          ...base,
          pose: event.pose ?? base.pose ?? spec?.defaultPose ?? 'idle',
          fx: event.fx === 'clear' ? null : (event.fx ?? base.fx ?? null),
          facing: event.facing ?? base.facing,
          poseChangedAtFrame: startFrame,
        },
      };
      return next;
    }

    case 'actor.emote': {
      const existing = next.actors[event.actor];
      if (!existing) return next;
      next.actors = {
        ...next.actors,
        [event.actor]: {
          ...existing,
          emote: event.emote === 'clear' ? null : { kind: event.emote, startFrame },
        },
      };
      return next;
    }

    case 'say': {
      const actorId = event.actor;
      const spec = config.cast?.[actorId];
      const existing = next.actors[actorId];
      if (existing || spec) {
        const base = existing ?? {
          id: actorId,
          ...resolveActorPos(event, null),
          scale: 1,
          facing: 'left',
          fx: null,
          emote: null,
          enteredAtFrame: startFrame,
          leaving: false,
        };
        next.actors = {
          ...next.actors,
          [actorId]: {
            ...base,
            pose: event.pose ?? base.pose ?? spec?.defaultPose ?? 'idle',
            fx: event.fx === 'clear' ? null : (event.fx ?? base.fx ?? null),
          },
        };
      }
      const keptBubbles = {};
      for (const [k, b] of Object.entries(next.bubbles ?? {})) {
        if (b && b.endFrame > startFrame) keptBubbles[k] = b;
      }
      next.bubbles = {
        ...keptBubbles,
        [actorId]: {
          actor: actorId,
          text: String(event.text ?? ''),
          style: event.bubbleStyle ?? 'normal',
          typing: event.typing !== false,
          startFrame,
          typingFrames,
          endFrame: startFrame + frames,
        },
      };
      return next;
    }

    case 'camera.focus': {
      next.camera = {
        ...next.camera,
        anchor: event.anchor ?? null,
        zoom: Number.isFinite(event.zoom) ? Number(event.zoom) : 1.5,
        x: Number.isFinite(event.x) ? Number(event.x) : next.camera.x,
        y: Number.isFinite(event.y) ? Number(event.y) : next.camera.y,
      };
      return next;
    }

    case 'camera.reset': {
      next.camera = {
        ...next.camera,
        anchor: null,
        zoom: 1,
        x: 0.5,
        y: 0.5,
      };
      return next;
    }

    case 'camera.shake': {
      next.camera = {
        ...next.camera,
        shakeAmp: Number.isFinite(event.amp) ? Number(event.amp) : 12,
        shakeStartFrame: startFrame,
        shakeDurFrames: Math.max(1, frames),
      };
      return next;
    }

    case 'cutIn': {
      next.cutIn = {
        actor: event.actor,
        label: event.label ?? config.cast?.[event.actor]?.name ?? event.actor,
        accentColor: event.accentColor ?? config.cast?.[event.actor]?.themeColor ?? '#3b82f6',
        startFrame,
        endFrame: startFrame + frames,
      };
      next.bubbles = {};
      return next;
    }

    case 'prop.show': {
      const propId = event.id ?? event.kind ?? event.custom ?? `prop_${startFrame}`;
      next.props = {
        ...next.props,
        [propId]: {
          id: propId,
          kind: event.kind ?? null,
          custom: event.custom ?? null,
          props: event.props ?? {},
          shownAtFrame: startFrame,
          durFrames: frames,
        },
      };
      return next;
    }

    case 'prop.update': {
      const propId = event.id;
      if (!propId || !next.props[propId]) return next;
      next.props = {
        ...next.props,
        [propId]: {
          ...next.props[propId],
          props: { ...next.props[propId].props, ...(event.props ?? {}) },
          updatedAtFrame: startFrame,
        },
      };
      return next;
    }

    case 'prop.hide': {
      if (!event.id || !next.props[event.id]) return next;
      const props = { ...next.props };
      delete props[event.id];
      next.props = props;
      return next;
    }

    case 'caption': {
      if (event.clear === true && !event.text) {
        next.caption = null;
      } else {
        next.caption = {
          text: String(event.text ?? ''),
          startFrame,
          endFrame: startFrame + frames,
        };
      }
      return next;
    }

    case 'caption.clear': {
      next.caption = null;
      return next;
    }

    case 'wait':
    case 'sfx': {
      return next;
    }

    default: {
      // Delegate stage-namespaced events (e.g. `app.*`, `corridor.*`) to active stage logic
      const stageId = event.stage ?? next.activeStageId;
      if (stageId && config.stages?.[stageId]) {
        const spec = config.stages[stageId];
        const logic = getStageLogic(spec.kind ?? 'custom');
        const prevStageState = next.stageStates[stageId];
        const nextStageState = logic.reduce(prevStageState, event, {
          startFrame,
          frames,
          typingFrames,
          fps: ctx.fps,
          config,
          world: next,
        });
        if (nextStageState !== prevStageState) {
          next.stageStates = { ...next.stageStates, [stageId]: nextStageState };
        }
      }
      return next;
    }
  }
}

/**
 * Fold an entire event stream into immutable beat snapshots and side tracks.
 * @param {any} config
 * @param {{ fps: number, pacing: any, narrationMap?: Map<string, any> }} opts
 */
export function foldTimeline(config, opts) {
  const { fps, pacing, narrationMap } = opts;
  const events = Array.isArray(config.events) ? config.events : [];

  let world = createInitialWorldState(config);
  let cursor = 0;

  const beats = [];
  const cameraKeys = [
    { frame: 0, stageId: world.activeStageId, anchor: null, zoom: 1, x: 0.5, y: 0.5 },
  ];
  const sfxEvents = [];
  const captions = [];
  const chapters = [];
  const voWindows = [];

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (!ev || typeof ev !== 'object') continue;

    const activeStageSpec = world.activeStageId ? config.stages?.[world.activeStageId] : null;
    const stageLogic = activeStageSpec ? getStageLogic(activeStageSpec.kind ?? 'custom') : null;

    if (ev.type === 'parallel') {
      const collectParallelLeaves = (node, out = []) => {
        if (!node || typeof node !== 'object') return out;
        if (node.type === 'parallel' && Array.isArray(node.events)) {
          for (const sub of node.events) collectParallelLeaves(sub, out);
        } else {
          out.push(node);
        }
        return out;
      };

      const children = collectParallelLeaves(ev);
      if (children.length === 0) continue;

      const startFrame = cursor;
      const prevState = world;
      const childTimings = children.map((child) => {
        const cStageSpec = world.activeStageId ? config.stages?.[world.activeStageId] : null;
        const cLogic = cStageSpec ? getStageLogic(cStageSpec.kind ?? 'custom') : null;
        return resolveEventFrames(child, { fps, pacing, stageLogic: cLogic, narrationMap });
      });

      const blockTiming = resolveEventFrames(ev, { fps, pacing, stageLogic, narrationMap });
      const blockFrames = blockTiming.frames;

      for (let c = 0; c < children.length; c++) {
        const child = children[c];
        const t = childTimings[c];
        const effFrames = t.frames || blockFrames;
        world = applyAtomicEvent(world, child, {
          config,
          startFrame,
          frames: effFrames,
          typingFrames: t.typingFrames,
          fps,
        });
        if (t.voWindow) {
          voWindows.push({
            id: t.voWindow.id,
            src: t.voWindow.src,
            start: startFrame / fps,
            end: startFrame / fps + t.voWindow.dur,
          });
        }
        if (child.type === 'chapter') {
          chapters.push({
            kicker: child.kicker ?? '',
            title: child.title ?? '',
            startFrame,
            endFrame: startFrame + effFrames,
          });
        }
        if (child.type === 'caption' && child.text) {
          captions.push({ text: child.text, startFrame, endFrame: startFrame + effFrames });
        }
        if (child.type === 'camera.focus' || child.type === 'camera.reset' || child.type === 'scene') {
          cameraKeys.push({
            frame: startFrame,
            durFrames: Math.max(1, effFrames),
            stageId: world.activeStageId,
            anchor: world.camera.anchor,
            zoom: world.camera.zoom,
            x: world.camera.x,
            y: world.camera.y,
          });
        }
        sfxEvents.push(
          ...extractSfxForEvent(child, {
            startFrame,
            frames: effFrames,
            typingFrames: t.typingFrames,
            actorSpec: child.actor ? config.cast?.[child.actor] : null,
            fps,
          }),
        );
      }

      if (blockFrames > 0) {
        beats.push({
          index: beats.length,
          id: ev.id ?? `beat_${beats.length}`,
          startFrame,
          endFrame: startFrame + blockFrames,
          frames: blockFrames,
          action: ev,
          prevState,
          state: world,
        });
        cursor += blockFrames;
      }
      continue;
    }

    const timing = resolveEventFrames(ev, { fps, pacing, stageLogic, narrationMap });
    const startFrame = cursor;
    const prevState = world;
    world = applyAtomicEvent(world, ev, {
      config,
      startFrame,
      frames: timing.frames,
      typingFrames: timing.typingFrames,
      fps,
    });

    if (timing.voWindow) {
      voWindows.push({
        id: timing.voWindow.id,
        src: timing.voWindow.src,
        start: startFrame / fps,
        end: startFrame / fps + timing.voWindow.dur,
      });
    }
    if (ev.type === 'chapter') {
      chapters.push({
        kicker: ev.kicker ?? '',
        title: ev.title ?? '',
        startFrame,
        endFrame: startFrame + timing.frames,
      });
    }
    if (ev.type === 'caption' && ev.text) {
      captions.push({ text: ev.text, startFrame, endFrame: startFrame + timing.frames });
    }
    if (ev.type === 'camera.focus' || ev.type === 'camera.reset' || ev.type === 'scene') {
      cameraKeys.push({
        frame: startFrame,
        durFrames: Math.max(1, timing.frames || 1),
        stageId: world.activeStageId,
        anchor: world.camera.anchor,
        zoom: world.camera.zoom,
        x: world.camera.x,
        y: world.camera.y,
      });
    }

    sfxEvents.push(
      ...extractSfxForEvent(ev, {
        startFrame,
        frames: timing.frames,
        typingFrames: timing.typingFrames,
        actorSpec: ev.actor ? config.cast?.[ev.actor] : null,
        fps,
      }),
    );

    if (timing.frames > 0) {
      beats.push({
        index: beats.length,
        id: ev.id ?? `beat_${beats.length}`,
        startFrame,
        endFrame: startFrame + timing.frames,
        frames: timing.frames,
        action: ev,
        prevState,
        state: world,
      });
      cursor += timing.frames;
    }
  }

  // Ensure non-empty timeline (minimum 1 frame)
  if (beats.length === 0) {
    beats.push({
      index: 0,
      id: 'empty_0',
      startFrame: 0,
      endFrame: 1,
      frames: 1,
      action: { type: 'wait', dur: 1 / fps },
      prevState: world,
      state: world,
    });
    cursor = 1;
  }

  sfxEvents.sort((a, b) => a.frame - b.frame || a.id.localeCompare(b.id));

  return {
    durationInFrames: cursor,
    beats,
    cameraKeys,
    sfxEvents,
    captions,
    chapters,
    voWindows,
  };
}

/**
 * O(log N) binary lookup of the active beat & immutable WorldSnapshot at `frame`.
 * Safely clamps out-of-range frames to [0, durationInFrames - 1].
 * @param {{ durationInFrames: number, beats: any[] }} compiled
 * @param {number} frame
 */
export function findFrameState(compiled, frame) {
  const beats = compiled.beats;
  const maxFrame = Math.max(0, compiled.durationInFrames - 1);
  const clamped = Math.max(0, Math.min(maxFrame, Math.floor(Number.isFinite(frame) ? frame : 0)));

  let lo = 0;
  let hi = beats.length - 1;
  let hit = beats.length - 1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const b = beats[mid];
    if (clamped < b.startFrame) {
      hi = mid - 1;
    } else if (clamped >= b.endFrame) {
      lo = mid + 1;
    } else {
      hit = mid;
      break;
    }
  }

  const beat = beats[hit];
  const localFrame = Math.max(0, clamped - beat.startFrame);
  const beatFrames = Math.max(1, beat.frames);
  const localP = beatFrames <= 1 ? 1 : Math.min(1, localFrame / (beatFrames - 1));

  return {
    beat,
    beatIndex: hit,
    state: beat.state,
    prevState: beat.prevState,
    localFrame,
    beatFrames,
    localP,
  };
}
