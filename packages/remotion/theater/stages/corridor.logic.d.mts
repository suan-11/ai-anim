import type { StageLogic } from './registry.mjs';
export const corridorLogic: StageLogic<any>;
export const webglBridgeLogic: StageLogic<any>;
export function resolveCorridorActorPose(
  state: any,
  actorId: string,
  globalFrame: number,
  viewport: { width: number; height: number },
): { screenX: number; walking: boolean; facing: 'left' | 'right' } | null;
