// @ts-check
import path from "node:path";
import { flag, opt } from "../lib/cli/args.mjs";
import { ROOT, pickTask } from "../lib/cli/paths.mjs";

/**
 * `anim music <任务>` —— 谱面 → 音频（+ 精确拍网格的分析文件）。
 *
 * 实现全在 `scripts/lib/music/run.mjs`（CLI 侧，不进浏览器）。
 * 这条命令**不渲染画面**、也**不改 task.config.mjs**：换音乐、调 BPM 都不用重渲。
 */
async function cmdMusic() {
  const task = pickTask();
  const { runMusic } = await import("../lib/music/run.mjs");
  return runMusic(task, {
    taskDir: path.join(ROOT, 'tasks', task),
    font: opt('font'),
    name: opt('name'),
    sampleRate: opt('rate') ? Number(opt('rate')) : undefined,
    peakDb: opt('peak') === 'none' ? null : (opt('peak') ? Number(opt('peak')) : undefined),
    stems: flag('stems'),
    timing: flag('timing'),
  });
}
export { cmdMusic as run };
