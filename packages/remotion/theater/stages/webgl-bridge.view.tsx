import React from 'react';
import { AbsoluteFill } from 'remotion';
import { EngineBridge } from '../../shots/EngineBridge';
import type { StageViewProps } from '../types';

/**
 * Adapter stage letting any Theater scene cut into an existing legacy WebGL2 EngineBridge task.
 */
export const WebGLBridgeView: React.FC<StageViewProps> = ({ state, stageId }) => {
  if (!state?.taskMod) {
    return (
      <AbsoluteFill
        style={{
          background: '#0d0f17',
          color: '#94a3b8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'monospace',
          fontSize: 20,
        }}
      >
        WebGLBridge Stage ({stageId}): pass taskMod via custom stage config
      </AbsoluteFill>
    );
  }

  return (
    <EngineBridge
      taskId={state.taskId ?? stageId}
      taskMod={state.taskMod}
      narrationData={state.narrationData}
      analysis={state.analysis}
      rhythm={state.rhythm}
      samples={state.samples ?? 1}
      shutter={state.shutter}
      allowUnsupported={state.allowUnsupported ?? true}
    />
  );
};
