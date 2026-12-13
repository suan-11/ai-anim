// @ts-nocheck
/**
 * 自动生成文件 — 请勿手工编辑。
 * 来源：packages/remotion/registry.json（运行 node tools/gen-remotion-registry.mjs 更新）。
 */
import React from 'react';
import { TheaterPlayer } from './theater/runtime/TheaterPlayer';
import { compileTheater } from './theater/compiler/compile.mjs';
import './theater/stages/registry';

import * as tmod_0 from "../../tasks/_theater-demo/task.config.mjs";
import * as custom_0 from "../../tasks/_theater-demo/custom/registry.tsx";

const tspec_0 = (tmod_0 as any).default ?? tmod_0;
const tcompiled_0 = compileTheater(tspec_0);
const Theater_0: React.FC<{ previewAudio?: boolean }> = ({ previewAudio = true }) => (
  <TheaterPlayer taskId="_theater-demo" compiled={tcompiled_0} customRegistry={(custom_0 as any).default ?? custom_0} previewAudio={previewAudio} />
);

export type GeneratedTheaterEntry = {
  task: string;
  id: string;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  component: React.FC<{ previewAudio?: boolean }>;
};

export const THEATERS: GeneratedTheaterEntry[] = [
  {
    task: "_theater-demo",
    id: "Task-theater-demo",
    width: tcompiled_0.width,
    height: tcompiled_0.height,
    fps: tcompiled_0.fps,
    durationInFrames: tcompiled_0.durationInFrames,
    component: Theater_0,
  },
];
