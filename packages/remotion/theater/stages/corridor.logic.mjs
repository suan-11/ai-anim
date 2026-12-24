// @ts-check
/**
 * Pure-JS state machine and named anchor resolver for CorridorStage (2D horizontal hallway).
 */
import { registerStageLogic } from './registry.mjs';

const DOOR_SPACING = 620;
const FIRST_DOOR_X = 640;

export const corridorLogic = {
  id: 'corridor',

  initialState(cfg = {}) {
    const rawDoors = Array.isArray(cfg.doors) && cfg.doors.length
      ? cfg.doors
      : [
          { id: 'chatgpt', label: 'ChatGPT', color: '#f3efe6', badgeColor: '#10a37f', icon: '🖼' },
          { id: 'gemini', label: 'Gemini +', color: '#5856d6', badgeColor: '#6d28d9', icon: '✨' },
          { id: 'deepseek', label: 'DeepSeek', color: '#2563eb', badgeColor: '#1d4ed8', icon: '🐋' },
          { id: 'grok', label: 'X · Grok', color: '#1f2128', badgeColor: '#11131a', icon: '✖' },
          { id: 'doubao', label: '豆包', color: '#facc15', badgeColor: '#d97706', icon: '🫘' },
        ];

    const doors = rawDoors.map((d, i) => ({
      id: d.id ?? `door_${i}`,
      label: d.label ?? `Room ${i + 1}`,
      color: d.color ?? '#e5e7eb',
      badgeColor: d.badgeColor ?? '#2563eb',
      icon: d.icon ?? '🖼',
      roomBg: d.roomBg ?? '#222336',
      worldX: FIRST_DOOR_X + i * DOOR_SPACING,
      open: false,
      openAtFrame: 0,
      occupant: null,
    }));

    const startDoor = doors[0];
    const startX = startDoor ? startDoor.worldX - 180 : 460;

    return {
      wallColor: cfg.wallColor ?? '#2d2b40',
      floorColor: cfg.floorColor ?? '#1b1929',
      actorId: cfg.actorId ?? 'claude',
      doors,
      actorWorldX: startX,
      prevActorWorldX: startX,
      cameraWorldX: startDoor ? startDoor.worldX : 640,
      prevCameraWorldX: startDoor ? startDoor.worldX : 640,
      walkStartFrame: 0,
      walkDurFrames: 1,
      walking: false,
      facing: 'right',
      knock: null,
      activeRoomId: null,
    };
  },

  estimateDuration(event) {
    if (event.type === 'corridor.walkTo') return { totalSec: 1.4, typingSec: 0 };
    if (event.type === 'corridor.knock') return { totalSec: 0.75, typingSec: 0 };
    if (event.type === 'corridor.openDoor' || event.type === 'corridor.closeDoor') return { totalSec: 0.45, typingSec: 0 };
    if (event.type === 'corridor.enterRoom' || event.type === 'corridor.exitRoom') return { totalSec: 0.4, typingSec: 0 };
    return null;
  },

  reduce(state, action, ctx = {}) {
    if (!action || typeof action.type !== 'string' || !action.type.startsWith('corridor.')) {
      return state;
    }
    const startFrame = ctx.startFrame ?? 0;
    const frames = Math.max(1, ctx.frames ?? 1);

    switch (action.type) {
      case 'corridor.walkTo': {
        const door = state.doors.find((d) => d.id === action.door);
        if (!door) return state;
        const targetX = door.worldX - 175;
        const facing = targetX >= state.actorWorldX ? 'right' : 'left';
        return {
          ...state,
          actorId: action.actor ?? state.actorId,
          prevActorWorldX: state.actorWorldX,
          actorWorldX: targetX,
          prevCameraWorldX: state.cameraWorldX,
          cameraWorldX: door.worldX,
          walkStartFrame: startFrame,
          walkDurFrames: frames,
          walking: true,
          facing,
          knock: null,
          activeRoomId: null,
        };
      }

      case 'corridor.knock': {
        return {
          ...state,
          walking: false,
          knock: {
            doorId: action.door,
            text: action.text ?? '咚咚咚',
            startFrame,
            endFrame: startFrame + frames,
          },
        };
      }

      case 'corridor.openDoor': {
        const doors = state.doors.map((d) =>
          d.id === action.door
            ? { ...d, open: true, openAtFrame: startFrame, occupant: action.occupant ?? d.occupant }
            : d,
        );
        return { ...state, walking: false, knock: null, doors };
      }

      case 'corridor.closeDoor': {
        const doors = state.doors.map((d) =>
          d.id === action.door ? { ...d, open: false, occupant: null } : d,
        );
        return { ...state, walking: false, knock: null, doors };
      }

      case 'corridor.enterRoom': {
        return { ...state, walking: false, knock: null, activeRoomId: action.door ?? null };
      }

      case 'corridor.exitRoom': {
        return { ...state, walking: false, knock: null, activeRoomId: null };
      }

      default:
        return state;
    }
  },

  resolveAnchor(state, anchorId, viewport) {
    const w = viewport?.width || 1280;
    if (anchorId.startsWith('door:')) {
      const id = anchorId.slice('door:'.length);
      const door = state?.doors?.find((d) => d.id === id);
      if (!door) return null;
      const screenX = 0.5 + (door.worldX - state.cameraWorldX) / w;
      return { x: Math.max(0.05, Math.min(0.8, screenX - 0.12)), y: 0.22, w: 0.24, h: 0.62 };
    }
    if (anchorId.startsWith('actor:')) {
      const screenX = 0.5 + (state.actorWorldX - state.cameraWorldX) / w;
      return { x: Math.max(0.05, Math.min(0.85, screenX - 0.1)), y: 0.45, w: 0.2, h: 0.45 };
    }
    if (anchorId.startsWith('room:')) {
      const id = anchorId.slice('room:'.length);
      const door = state?.doors?.find((d) => d.id === id);
      if (!door) return null;
      return { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
    }
    return null;
  },
};

export const webglBridgeLogic = {
  id: 'webgl-bridge',
  initialState(cfg = {}) {
    return { ...cfg };
  },
  reduce(state) {
    return state;
  },
  resolveAnchor() {
    return { x: 0, y: 0, w: 1, h: 1 };
  },
};

/**
 * Pure screen-space actor pose resolver for CorridorStage so ActorLayer stays synchronized with corridor.walkTo.
 * @param {any} state
 * @param {string} actorId
 * @param {number} globalFrame
 * @param {{ width: number, height: number }} viewport
 */
export function resolveCorridorActorPose(state, actorId, globalFrame, viewport) {
  if (!state || state.activeRoomId || state.actorId !== actorId) return null;
  const w = viewport?.width || 1280;
  const dur = Math.max(1, state.walkDurFrames ?? 1);
  const rawP = state.walking
    ? Math.max(0, Math.min(1, (globalFrame - (state.walkStartFrame ?? 0)) / dur))
    : 1;
  // Smooth cubic ease-in-out matching CorridorView camera scroll
  const t = rawP < 0.5 ? 4 * rawP * rawP * rawP : 1 - Math.pow(-2 * rawP + 2, 3) / 2;
  const camWorldX = (state.prevCameraWorldX ?? state.cameraWorldX) + ((state.cameraWorldX ?? 0) - (state.prevCameraWorldX ?? state.cameraWorldX)) * t;
  const actorWorldX = (state.prevActorWorldX ?? state.actorWorldX) + ((state.actorWorldX ?? 0) - (state.prevActorWorldX ?? state.actorWorldX)) * t;
  const screenX = Math.max(0.08, Math.min(0.92, 0.5 + (actorWorldX - camWorldX) / w));
  const isWalkingNow = Boolean(state.walking && globalFrame >= state.walkStartFrame && globalFrame < state.walkStartFrame + dur);
  return {
    screenX,
    walking: isWalkingNow,
    facing: state.facing ?? 'right',
  };
}

registerStageLogic(corridorLogic);
registerStageLogic(webglBridgeLogic);
