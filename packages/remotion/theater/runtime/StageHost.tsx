import React from 'react';
import { AbsoluteFill, interpolate } from 'remotion';
import { getStageView } from '../stages/registry';
import type { CompiledTheater, CustomTheaterRegistry, WorldSnapshot } from '../types';

type StageHostProps = {
  taskId: string;
  compiled: CompiledTheater;
  world: WorldSnapshot;
  prevWorld: WorldSnapshot | null;
  localFrame: number;
  beatFrames: number;
  globalFrame: number;
  fps: number;
  width: number;
  activeAction: Record<string, any> | null;
  customRegistry?: CustomTheaterRegistry;
};

function resolveStageComponent(kind: string, customRegistry?: CustomTheaterRegistry) {
  if (customRegistry?.stages?.[kind]) return customRegistry.stages[kind];
  return getStageView(kind);
}

export const StageHost: React.FC<StageHostProps> = ({
  taskId,
  compiled,
  world,
  prevWorld,
  localFrame,
  beatFrames,
  globalFrame,
  fps,
  width,
  activeAction,
  customRegistry,
}) => {
  const activeId = world.activeStageId;
  if (!activeId || !compiled.stages[activeId]) {
    return <AbsoluteFill style={{ backgroundColor: '#11131a' }} />;
  }

  const activeSpec = compiled.stages[activeId];
  const ActiveComp = resolveStageComponent(activeSpec.kind ?? 'custom', customRegistry);

  const trans = world.sceneTransition;
  const inTrans =
    trans
    && trans.kind !== 'cut'
    && trans.fromStageId
    && trans.fromStageId !== activeId
    && trans.durFrames > 0
    && globalFrame >= trans.startFrame
    && globalFrame < trans.startFrame + trans.durFrames;

  if (inTrans && trans.fromStageId && compiled.stages[trans.fromStageId]) {
    const p = interpolate(
      globalFrame,
      [trans.startFrame, trans.startFrame + trans.durFrames],
      [0, 1],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
    const FromSpec = compiled.stages[trans.fromStageId];
    const FromComp = resolveStageComponent(FromSpec.kind ?? 'custom', customRegistry);

    if (trans.kind === 'slide') {
      const outX = -p * width;
      const inX = (1 - p) * width;
      return (
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <AbsoluteFill style={{ transform: `translateX(${outX.toFixed(2)}px)` }}>
            <FromComp
              taskId={taskId}
              stageId={trans.fromStageId}
              state={world.stageStates[trans.fromStageId]}
              prevState={prevWorld?.stageStates[trans.fromStageId] ?? null}
              world={world}
              compiled={compiled}
              localFrame={localFrame}
              beatFrames={beatFrames}
              globalFrame={globalFrame}
              fps={fps}
              activeAction={null}
            />
          </AbsoluteFill>
          <AbsoluteFill style={{ transform: `translateX(${inX.toFixed(2)}px)` }}>
            <ActiveComp
              taskId={taskId}
              stageId={activeId}
              state={world.stageStates[activeId]}
              prevState={prevWorld?.stageStates[activeId] ?? null}
              world={world}
              compiled={compiled}
              localFrame={localFrame}
              beatFrames={beatFrames}
              globalFrame={globalFrame}
              fps={fps}
              activeAction={activeAction}
            />
          </AbsoluteFill>
        </AbsoluteFill>
      );
    }

    // fade transition
    return (
      <AbsoluteFill>
        <AbsoluteFill style={{ opacity: 1 - p }}>
          <FromComp
            taskId={taskId}
            stageId={trans.fromStageId}
            state={world.stageStates[trans.fromStageId]}
            prevState={prevWorld?.stageStates[trans.fromStageId] ?? null}
            world={world}
            compiled={compiled}
            localFrame={localFrame}
            beatFrames={beatFrames}
            globalFrame={globalFrame}
            fps={fps}
            activeAction={null}
          />
        </AbsoluteFill>
        <AbsoluteFill style={{ opacity: p }}>
          <ActiveComp
            taskId={taskId}
            stageId={activeId}
            state={world.stageStates[activeId]}
            prevState={prevWorld?.stageStates[activeId] ?? null}
            world={world}
            compiled={compiled}
            localFrame={localFrame}
            beatFrames={beatFrames}
            globalFrame={globalFrame}
            fps={fps}
            activeAction={activeAction}
          />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }

  return (
    <ActiveComp
      taskId={taskId}
      stageId={activeId}
      state={world.stageStates[activeId]}
      prevState={prevWorld?.stageStates[activeId] ?? null}
      world={world}
      compiled={compiled}
      localFrame={localFrame}
      beatFrames={beatFrames}
      globalFrame={globalFrame}
      fps={fps}
      activeAction={activeAction}
    />
  );
};
