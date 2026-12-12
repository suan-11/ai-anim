// @ts-nocheck
/**
 * 自动生成文件 — 请勿手工编辑。
 * 来源：packages/remotion/registry.json（运行 node tools/gen-remotion-registry.mjs 更新）。
 */
import React from 'react';
import { EngineBridge } from './shots/EngineBridge';
import { evaluateTask } from '@/rm/task-eval';
import { makeNarration } from '@/engine/narration';

import * as mod_0 from "../../tasks/_three-lab/task.config.mjs";
import * as mod_1 from "../../tasks/dh-clock/task.config.mjs";
import narr_1 from "../../tasks/dh-clock/audio/narration.json";
import * as mod_2 from "../../tasks/gacha-prob/task.config.mjs";
import narr_2 from "../../tasks/gacha-prob/audio/narration.json";
import * as mod_3 from "../../tasks/j-lens/task.config.mjs";
import narr_3 from "../../tasks/j-lens/audio/narration.json";
import analysis_3 from "../../tasks/j-lens/audio/music.analysis.json";
import * as mod_4 from "../../tasks/nekohome-intro-ja/task.config.mjs";
import narr_4 from "../../tasks/nekohome-intro-ja/audio/ja-sub-zh.narration.json";
import analysis_4 from "../../tasks/nekohome-intro-ja/audio/bed.analysis.json";
import * as mod_5 from "../../tasks/reuleaux/task.config.mjs";
import narr_5 from "../../tasks/reuleaux/audio/narration.json";
import * as mod_6 from "../../tasks/shepard-loop/task.config.mjs";
import narr_6 from "../../tasks/shepard-loop/audio/narration.json";

const spec_0 = (mod_0 as any).default ?? mod_0;
const eval_0 = evaluateTask("_three-lab", mod_0, {  });
const Bridge_0: React.FC<{ samples?: number | 'auto'; shutter?: number }> = ({ samples = "auto", shutter }) => (
  <EngineBridge
    taskId="_three-lab"
    taskMod={mod_0}
    samples={samples}
    shutter={shutter ?? (samples === 1 ? undefined : 0.5)}
  />
);

const spec_1 = (mod_1 as any).default ?? mod_1;
const narrData_1 = makeNarration(narr_1, { duration: spec_1.duration });
const eval_1 = evaluateTask("dh-clock", mod_1, { narrationData: narrData_1 });
const Bridge_1: React.FC<{ samples?: number | 'auto'; shutter?: number }> = ({ samples = "auto", shutter }) => (
  <EngineBridge
    taskId="dh-clock"
    taskMod={mod_1}
    narrationData={narrData_1}
    samples={samples}
    shutter={shutter ?? (samples === 1 ? undefined : 0.5)}
  />
);

const spec_2 = (mod_2 as any).default ?? mod_2;
const narrData_2 = makeNarration(narr_2, { duration: spec_2.duration });
const eval_2 = evaluateTask("gacha-prob", mod_2, { narrationData: narrData_2 });
const Bridge_2: React.FC<{ samples?: number | 'auto'; shutter?: number }> = ({ samples = "auto", shutter }) => (
  <EngineBridge
    taskId="gacha-prob"
    taskMod={mod_2}
    narrationData={narrData_2}
    samples={samples}
    shutter={shutter ?? (samples === 1 ? undefined : 0.5)}
  />
);

const spec_3 = (mod_3 as any).default ?? mod_3;
const narrData_3 = makeNarration(narr_3, { duration: spec_3.duration });
const eval_3 = evaluateTask("j-lens", mod_3, { narrationData: narrData_3, music: analysis_3 });
const Bridge_3: React.FC<{ samples?: number | 'auto'; shutter?: number }> = ({ samples = "auto", shutter }) => (
  <EngineBridge
    taskId="j-lens"
    taskMod={mod_3}
    narrationData={narrData_3}
    analysis={analysis_3}
    samples={samples}
    shutter={shutter ?? (samples === 1 ? undefined : 0.5)}
  />
);

const spec_4 = (mod_4 as any).default ?? mod_4;
const narrData_4 = makeNarration(narr_4, { duration: spec_4.duration });
const eval_4 = evaluateTask("nekohome-intro-ja", mod_4, { narrationData: narrData_4, music: analysis_4 });
const Bridge_4: React.FC<{ samples?: number | 'auto'; shutter?: number }> = ({ samples = "auto", shutter }) => (
  <EngineBridge
    taskId="nekohome-intro-ja"
    taskMod={mod_4}
    narrationData={narrData_4}
    analysis={analysis_4}
    samples={samples}
    shutter={shutter ?? (samples === 1 ? undefined : 0.5)}
  />
);

const spec_5 = (mod_5 as any).default ?? mod_5;
const narrData_5 = makeNarration(narr_5, { duration: spec_5.duration });
const eval_5 = evaluateTask("reuleaux", mod_5, { narrationData: narrData_5 });
const Bridge_5: React.FC<{ samples?: number | 'auto'; shutter?: number }> = ({ samples = "auto", shutter }) => (
  <EngineBridge
    taskId="reuleaux"
    taskMod={mod_5}
    narrationData={narrData_5}
    samples={samples}
    shutter={shutter ?? (samples === 1 ? undefined : 0.5)}
  />
);

const spec_6 = (mod_6 as any).default ?? mod_6;
const narrData_6 = makeNarration(narr_6, { duration: spec_6.duration });
const eval_6 = evaluateTask("shepard-loop", mod_6, { narrationData: narrData_6 });
const Bridge_6: React.FC<{ samples?: number | 'auto'; shutter?: number }> = ({ samples = "auto", shutter }) => (
  <EngineBridge
    taskId="shepard-loop"
    taskMod={mod_6}
    narrationData={narrData_6}
    samples={samples}
    shutter={shutter ?? (samples === 1 ? undefined : 0.5)}
  />
);

export type GeneratedBridgeEntry = {
  task: string;
  id: string;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  component: React.FC<{ samples?: number | 'auto'; shutter?: number }>;
};

export const BRIDGES: GeneratedBridgeEntry[] = [
  {
    task: "_three-lab",
    id: "Task-three-lab",
    width: eval_0.width,
    height: eval_0.height,
    fps: eval_0.fps,
    durationInFrames: eval_0.durationInFrames,
    component: Bridge_0,
  },
  {
    task: "dh-clock",
    id: "Task-dh-clock",
    width: eval_1.width,
    height: eval_1.height,
    fps: eval_1.fps,
    durationInFrames: eval_1.durationInFrames,
    component: Bridge_1,
  },
  {
    task: "gacha-prob",
    id: "Task-gacha-prob",
    width: eval_2.width,
    height: eval_2.height,
    fps: eval_2.fps,
    durationInFrames: eval_2.durationInFrames,
    component: Bridge_2,
  },
  {
    task: "j-lens",
    id: "Task-j-lens",
    width: eval_3.width,
    height: eval_3.height,
    fps: eval_3.fps,
    durationInFrames: eval_3.durationInFrames,
    component: Bridge_3,
  },
  {
    task: "nekohome-intro-ja",
    id: "Task-nekohome-intro-ja",
    width: eval_4.width,
    height: eval_4.height,
    fps: eval_4.fps,
    durationInFrames: eval_4.durationInFrames,
    component: Bridge_4,
  },
  {
    task: "reuleaux",
    id: "Task-reuleaux",
    width: eval_5.width,
    height: eval_5.height,
    fps: eval_5.fps,
    durationInFrames: eval_5.durationInFrames,
    component: Bridge_5,
  },
  {
    task: "shepard-loop",
    id: "Task-shepard-loop",
    width: eval_6.width,
    height: eval_6.height,
    fps: eval_6.fps,
    durationInFrames: eval_6.durationInFrames,
    component: Bridge_6,
  },
];
