export type AnchorRect = { x: number; y: number; w: number; h: number };

export type StageLogic<TState = any> = {
  id: string;
  initialState: (cfg?: Record<string, any>) => TState;
  reduce: (state: TState, action: Record<string, any>, ctx?: Record<string, any>) => TState;
  estimateDuration?: (action: Record<string, any>, pacing?: Record<string, any>, fps?: number) => number | { totalSec: number; typingSec?: number } | null;
  resolveAnchor: (state: TState, anchorId: string, viewport: { width: number; height: number }) => AnchorRect | null;
};

export function registerStageLogic<TState = any>(logic: StageLogic<TState>): StageLogic<TState>;
export function getStageLogic(kind: string): StageLogic<any>;
export function hasStageLogic(kind: string): boolean;
