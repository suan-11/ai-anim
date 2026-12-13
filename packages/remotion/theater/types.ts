import type React from 'react';

export type ActorSpec = {
  name: string;
  themeColor: string;
  defaultPose: string;
  poses: Record<string, string>;
  fullArt?: string;
  voicePitch?: number;
  voProfile?: string;
};

export type StageInstanceSpec = {
  kind: 'desktop-app' | 'corridor' | 'webgl-bridge' | 'custom' | string;
  config?: Record<string, any>;
};

export type SfxCue = {
  frame: number;
  id: string;
  volume: number;
  rate: number;
};

export type VoWindow = {
  id: string;
  src?: string;
  start: number;
  end: number;
};

export type ActorState = {
  id: string;
  pose: string;
  x: number;
  y: number;
  scale: number;
  facing: 'left' | 'right';
  fx: 'bounce' | 'shake' | 'petrify' | null;
  emote: { kind: 'sweat' | 'angry' | 'question' | 'sparkle' | 'mushroom' | string; startFrame: number } | null;
  enteredAtFrame: number;
  poseChangedAtFrame?: number;
  leaving: boolean;
};

export type BubbleState = {
  actor: string;
  text: string;
  style: 'normal' | 'shout' | 'thought' | string;
  typing: boolean;
  startFrame: number;
  typingFrames: number;
  endFrame: number;
};

export type PropState = {
  id: string;
  kind: string | null;
  custom: string | null;
  props: Record<string, any>;
  shownAtFrame: number;
  updatedAtFrame?: number;
  durFrames: number;
};

export type HudState = {
  visible: boolean;
  countdownSec: number;
  perf: string;
  lines: number;
  targetLines: number;
  skipOverlay: {
    label: string;
    fromSec: number;
    toSec: number;
    startFrame: number;
    endFrame: number;
  } | null;
};

export type CameraState = {
  anchor: string | null;
  zoom: number;
  x: number;
  y: number;
  shakeAmp: number;
  shakeStartFrame: number;
  shakeDurFrames: number;
};

export type WorldSnapshot = {
  activeStageId: string | null;
  sceneTransition: {
    kind: 'cut' | 'slide' | 'fade' | string;
    fromStageId: string | null;
    startFrame: number;
    durFrames: number;
  };
  stageStates: Record<string, any>;
  actors: Record<string, ActorState>;
  bubbles: Record<string, BubbleState>;
  props: Record<string, PropState>;
  caption: { text: string; startFrame: number; endFrame: number } | null;
  chapter: { kicker: string; title: string; subtitle?: string; startFrame: number; endFrame: number } | null;
  cutIn: { actor: string; label: string; accentColor: string; startFrame: number; endFrame: number } | null;
  hud: HudState | null;
  camera: CameraState;
};

export type CompiledBeat = {
  index: number;
  id: string;
  startFrame: number;
  endFrame: number;
  frames: number;
  action: Record<string, any>;
  prevState: WorldSnapshot;
  state: WorldSnapshot;
};

export type CameraKey = {
  frame: number;
  durFrames?: number;
  stageId: string | null;
  anchor: string | null;
  zoom: number;
  x: number;
  y: number;
};

export type CompiledTheater = {
  title: string;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  duration: number;
  pacing: {
    charsPerSec: number;
    punctPauseSec: number;
    minBeatSec: number;
    holdAfterSec: number;
  };
  cast: Record<string, ActorSpec>;
  stages: Record<string, StageInstanceSpec>;
  bgm: { src: string; volume: number; loop: boolean } | null;
  beats: CompiledBeat[];
  cameraKeys: CameraKey[];
  sfxEvents: SfxCue[];
  captions: Array<{ text: string; startFrame: number; endFrame: number }>;
  chapters: Array<{ kicker: string; title: string; startFrame: number; endFrame: number }>;
  voWindows: VoWindow[];
  segments: Array<{ id: string; startFrame: number; endFrame: number; startSec: number; endSec: number }>;
  warnings: string[];
};

export type StageViewProps<TState = any> = {
  taskId: string;
  stageId: string;
  state: TState;
  prevState: TState | null;
  world: WorldSnapshot;
  compiled: CompiledTheater;
  localFrame: number;
  beatFrames: number;
  globalFrame: number;
  fps: number;
  activeAction: Record<string, any> | null;
};

export type TheaterPropProps = {
  taskId: string;
  prop: PropState;
  globalFrame: number;
  fps: number;
  width: number;
  height: number;
  compiled: CompiledTheater;
};

export type CustomTheaterRegistry = {
  props?: Record<string, React.FC<TheaterPropProps>>;
  stages?: Record<string, React.FC<StageViewProps<any>>>;
};
