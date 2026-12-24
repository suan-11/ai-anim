import React from 'react';
import { AbsoluteFill, Easing, interpolate } from 'remotion';
import { getStageLogic } from '../stages/registry.mjs';
import type { CompiledTheater, WorldSnapshot } from '../types';

type CameraRigProps = {
  compiled: CompiledTheater;
  world: WorldSnapshot;
  globalFrame: number;
  width: number;
  height: number;
  children: React.ReactNode;
};

type ResolvedPose = {
  cx: number;
  cy: number;
  zoom: number;
};

function resolveKeyPose(
  key: { stageId: string | null; anchor: string | null; zoom: number; x: number; y: number },
  compiled: CompiledTheater,
  world: WorldSnapshot,
  width: number,
  height: number,
): ResolvedPose {
  const zoom = Math.max(1, Number.isFinite(key.zoom) ? key.zoom : 1);
  let cx = Number.isFinite(key.x) ? key.x : 0.5;
  let cy = Number.isFinite(key.y) ? key.y : 0.5;

  if (key.anchor && key.stageId && compiled.stages[key.stageId]) {
    const spec = compiled.stages[key.stageId];
    const logic = getStageLogic(spec.kind ?? 'custom');
    const stageState = world.stageStates[key.stageId];
    const rect = logic.resolveAnchor(stageState, key.anchor, { width, height });
    if (rect) {
      cx = rect.x + rect.w / 2;
      cy = rect.y + rect.h / 2;
    } else {
      // Unknown anchor falls back cleanly to full viewport
      return { cx: 0.5, cy: 0.5, zoom: 1 };
    }
  }
  return { cx, cy, zoom };
}

export const CameraRig: React.FC<CameraRigProps> = ({
  compiled,
  world,
  globalFrame,
  width,
  height,
  children,
}) => {
  const keys = compiled.cameraKeys;
  let activeIdx = 0;
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].frame <= globalFrame) activeIdx = i;
    else break;
  }

  const curKey = keys[activeIdx] ?? { frame: 0, durFrames: 1, stageId: world.activeStageId, anchor: null, zoom: 1, x: 0.5, y: 0.5 };
  const prevKey = activeIdx > 0 ? keys[activeIdx - 1] : curKey;

  const targetPose = resolveKeyPose(curKey, compiled, world, width, height);
  const sameStage = prevKey.stageId === curKey.stageId;
  const fromPose = sameStage ? resolveKeyPose(prevKey, compiled, world, width, height) : targetPose;

  const dur = Math.max(1, curKey.durFrames ?? 12);
  const moveEnd = curKey.frame + Math.min(dur, 18);
  const t = curKey.frame === moveEnd
    ? 1
    : interpolate(
        globalFrame,
        [curKey.frame, moveEnd],
        [0, 1],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.22, 1, 0.36, 1) },
      );

  const zoom = fromPose.zoom + (targetPose.zoom - fromPose.zoom) * t;
  const cx = fromPose.cx + (targetPose.cx - fromPose.cx) * t;
  const cy = fromPose.cy + (targetPose.cy - fromPose.cy) * t;

  // Clamp camera center so zoomed viewport never exposes black margins
  const halfVisX = 0.5 / zoom;
  const halfVisY = 0.5 / zoom;
  const clampedX = Math.max(halfVisX, Math.min(1 - halfVisX, cx));
  const clampedY = Math.max(halfVisY, Math.min(1 - halfVisY, cy));

  const tx = (0.5 - clampedX) * width * zoom;
  const ty = (0.5 - clampedY) * height * zoom;

  // Deterministic damped harmonic shake (zero white noise)
  let shakeX = 0;
  let shakeY = 0;
  const cam = world.camera;
  if (cam.shakeAmp > 0 && globalFrame >= cam.shakeStartFrame && globalFrame < cam.shakeStartFrame + cam.shakeDurFrames) {
    const p = interpolate(
      globalFrame,
      [cam.shakeStartFrame, cam.shakeStartFrame + cam.shakeDurFrames],
      [0, 1],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
    const decay = Math.exp(-4.2 * p) * cam.shakeAmp;
    shakeX = Math.sin((globalFrame - cam.shakeStartFrame) * 1.9) * decay;
    shakeY = Math.cos((globalFrame - cam.shakeStartFrame) * 2.5) * decay * 0.65;
  }

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#0e0f14' }}>
      <AbsoluteFill
        style={{
          transform: `translate(${(tx + shakeX).toFixed(2)}px, ${(ty + shakeY).toFixed(2)}px) scale(${zoom.toFixed(4)})`,
          transformOrigin: 'center center',
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
