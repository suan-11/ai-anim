import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { StageViewProps } from '../types';
import { DesktopAppView } from './desktop-app.view';
import { CorridorView } from './corridor.view';
import { WebGLBridgeView } from './webgl-bridge.view';
import './desktop-app.logic.mjs';
import './corridor.logic.mjs';

const DefaultStageView: React.FC<StageViewProps> = ({ stageId, state }) => (
  <AbsoluteFill
    style={{
      background: 'linear-gradient(160deg, #1b1d26 0%, #12131a 100%)',
      color: '#e6e8ef',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <div style={{ opacity: 0.35, fontSize: 22 }}>
      Stage: {stageId} {state?.title ? `· ${state.title}` : ''}
    </div>
  </AbsoluteFill>
);

const VIEW_REGISTRY = new Map<string, React.FC<StageViewProps<any>>>([
  ['custom', DefaultStageView],
  ['desktop-app', DesktopAppView],
  ['corridor', CorridorView],
  ['webgl-bridge', WebGLBridgeView],
]);

export function registerStageView(kind: string, component: React.FC<StageViewProps<any>>): void {
  VIEW_REGISTRY.set(kind, component);
}

export function getStageView(kind: string): React.FC<StageViewProps<any>> {
  return VIEW_REGISTRY.get(kind) ?? DefaultStageView;
}
