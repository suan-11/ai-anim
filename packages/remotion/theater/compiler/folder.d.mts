import type { CompiledBeat, CompiledTheater, WorldSnapshot } from '../types';

export function findFrameState(
  compiled: CompiledTheater,
  frame: number,
): {
  beat: CompiledBeat;
  beatIndex: number;
  state: WorldSnapshot;
  prevState: WorldSnapshot | null;
  localFrame: number;
  beatFrames: number;
  localP: number;
};
