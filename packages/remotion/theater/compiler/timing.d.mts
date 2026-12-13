export const DEFAULT_PACING: {
  readonly charsPerSec: number;
  readonly punctPauseSec: number;
  readonly minBeatSec: number;
  readonly holdAfterSec: number;
};

export function safeFadeInOut(durFrames: number, maxFade?: number): {
  fadeInEnd: number;
  fadeOutStart: number;
  canFade: boolean;
};

export function safeFadeOutStart(durFrames: number, maxFade?: number): number;

export function safeMusicFadeSec(
  durationSec: number,
  fadeIn?: number,
  fadeOut?: number,
): { fadeIn: number; fadeOut: number };
