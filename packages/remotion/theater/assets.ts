/**
 * Webpack require.context asset resolver for Theater tasks and shared theater SFX.
 * Never duplicates assets into public/; returns null on missing sprites for graceful SVG fallback.
 */

type AssetContext = {
  keys(): string[];
  (key: string): string;
};

declare const require: {
  context(directory: string, recursive: boolean, filter: RegExp): AssetContext;
};

let taskImagesCtx: AssetContext | null = null;
let taskAudioCtx: AssetContext | null = null;
let sharedSfxCtx: AssetContext | null = null;

try {
  taskImagesCtx = require.context('../../../tasks', true, /\/assets\/(?:chars|props)\/.*\.(png|webp|jpg|jpeg|svg)$/);
} catch {
  taskImagesCtx = null;
}

try {
  taskAudioCtx = require.context('../../../tasks', true, /\/audio\/(?:(?:bgm|sfx|theater-vo)\/.*|bgm)\.(mp3|wav|ogg|m4a)$/);
} catch {
  taskAudioCtx = null;
}

try {
  sharedSfxCtx = require.context('../../../assets/sfx/theater', false, /\.(mp3|wav|ogg)$/);
} catch {
  sharedSfxCtx = null;
}

function normalizeRel(rel: string): string {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '');
}

/**
 * Resolve a task-local image asset (e.g. './assets/chars/claude/idle.png').
 * Returns bundled URL or null when missing (triggers SVG placeholder fallback).
 */
export function resolveTaskAsset(taskId: string, relPath?: string | null): string | null {
  if (!relPath) return null;
  if (/^(https?:|data:|blob:)/.test(relPath)) return relPath;
  if (!taskImagesCtx) return null;
  const key = `./${taskId}/${normalizeRel(relPath)}`;
  if (!taskImagesCtx.keys().includes(key)) return null;
  return taskImagesCtx(key);
}

/**
 * Resolve a task-local audio file (e.g. './audio/bgm.mp3' or './audio/theater-vo/line-01.mp3').
 */
export function resolveTaskAudio(taskId: string, relPath?: string | null): string | null {
  if (!relPath) return null;
  if (/^(https?:|data:|blob:)/.test(relPath)) return relPath;
  if (!taskAudioCtx) return null;
  const key = `./${taskId}/${normalizeRel(relPath)}`;
  if (!taskAudioCtx.keys().includes(key)) return null;
  return taskAudioCtx(key);
}

/**
 * Resolve a short SFX clip by id: checks task-local `audio/sfx/<id>.*` first, then `assets/sfx/theater/<id>.*`.
 */
export function resolveTheaterSfx(sfxId: string, taskId?: string): string | null {
  if (!sfxId) return null;
  if (taskId && taskAudioCtx) {
    for (const ext of ['wav', 'mp3', 'ogg']) {
      const k = `./${taskId}/audio/sfx/${sfxId}.${ext}`;
      if (taskAudioCtx.keys().includes(k)) return taskAudioCtx(k);
    }
  }
  if (sharedSfxCtx) {
    for (const ext of ['wav', 'mp3', 'ogg']) {
      const k = `./${sfxId}.${ext}`;
      if (sharedSfxCtx.keys().includes(k)) return sharedSfxCtx(k);
    }
  }
  return null;
}
