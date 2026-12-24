import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { findFrameState } from '../compiler/folder.mjs';
import type { CompiledTheater, CustomTheaterRegistry } from '../types';
import { CameraRig } from './CameraRig';
import { StageHost } from './StageHost';
import { ActorLayer } from './ActorLayer';
import { BubbleLayer } from './BubbleLayer';
import { OverlayLayer } from './OverlayLayer';
import { TheaterAudioLayer } from './TheaterAudioLayer';

export type TheaterPlayerProps = {
  taskId: string;
  compiled: CompiledTheater;
  customRegistry?: CustomTheaterRegistry;
  previewAudio?: boolean;
};

export const TheaterPlayer: React.FC<TheaterPlayerProps> = ({
  taskId,
  compiled,
  customRegistry,
  previewAudio = true,
}) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();

  const hit = findFrameState(compiled, frame);
  const world = hit.state;
  const prevWorld = hit.prevState;

  return (
    <AbsoluteFill style={{ backgroundColor: '#0e0f14', overflow: 'hidden' }}>
      <CameraRig
        compiled={compiled}
        world={world}
        globalFrame={frame}
        width={width}
        height={height}
      >
        <StageHost
          taskId={taskId}
          compiled={compiled}
          world={world}
          prevWorld={prevWorld}
          localFrame={hit.localFrame}
          beatFrames={hit.beatFrames}
          globalFrame={frame}
          fps={fps}
          width={width}
          activeAction={hit.beat.action}
          customRegistry={customRegistry}
        />
        <ActorLayer
          taskId={taskId}
          compiled={compiled}
          world={world}
          globalFrame={frame}
          fps={fps}
          width={width}
          height={height}
        />
        <BubbleLayer
          compiled={compiled}
          world={world}
          globalFrame={frame}
          fps={fps}
          width={width}
          height={height}
        />
      </CameraRig>

      <OverlayLayer
        taskId={taskId}
        compiled={compiled}
        world={world}
        globalFrame={frame}
        fps={fps}
        width={width}
        height={height}
        customRegistry={customRegistry}
      />

      <TheaterAudioLayer
        taskId={taskId}
        compiled={compiled}
        previewAudio={previewAudio}
      />
    </AbsoluteFill>
  );
};
