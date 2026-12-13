#!/usr/bin/env node
// @ts-check
/**
 * 0.1s pure-Node static inspector & storyboard table printer for Theater tasks.
 * Usage: node tools/theater-inspect.mjs <task> [--json]
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../scripts/lib/cli/paths.mjs';
import { compileTheater } from '../packages/remotion/theater/compiler/compile.mjs';
import { lintTheater } from '../packages/remotion/theater/compiler/lint.mjs';

// Load registered stage logics if available
async function loadBuiltinStageLogics() {
  const stageDir = path.join(ROOT, 'packages', 'remotion', 'theater', 'stages');
  for (const name of ['desktop-app.logic.mjs', 'corridor.logic.mjs']) {
    const file = path.join(stageDir, name);
    if (existsSync(file)) {
      await import(pathToFileURL(file).href);
    }
  }
}

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const task = args.find((a) => !a.startsWith('-'));

if (!task) {
  console.error('用法：node tools/theater-inspect.mjs <任务名> [--json]');
  process.exit(1);
}

const taskDir = path.join(ROOT, 'tasks', task);
const cfgPath = path.join(taskDir, 'task.config.mjs');
if (!existsSync(cfgPath)) {
  console.error(`找不到任务配置：${path.relative(ROOT, cfgPath)}`);
  process.exit(1);
}

await loadBuiltinStageLogics();
const mod = await import(pathToFileURL(cfgPath).href);
const spec = mod.default ?? mod;
const compiled = compileTheater(spec);
const sfxDir = path.join(ROOT, 'assets', 'sfx', 'theater');
const report = lintTheater(spec, compiled, { taskDir, sfxDir });

const summary = {
  task,
  title: compiled.title,
  width: compiled.width,
  height: compiled.height,
  fps: compiled.fps,
  durationInFrames: compiled.durationInFrames,
  durationSec: Number(compiled.duration.toFixed(2)),
  beatCount: compiled.beats.length,
  chapterCount: compiled.chapters.length,
  sfxCount: compiled.sfxEvents.length,
  voCount: compiled.voWindows.length,
  chapters: compiled.chapters.map((c) => ({
    kicker: c.kicker,
    title: c.title,
    startSec: Number((c.startFrame / compiled.fps).toFixed(2)),
    endSec: Number((c.endFrame / compiled.fps).toFixed(2)),
  })),
  segments: compiled.segments,
  ok: report.ok,
  errors: report.errors,
  warnings: report.warnings,
};

if (asJson) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log(`🎬 ${summary.title} (${task})`);
  console.log(`   画幅 ${summary.width}×${summary.height} @ ${summary.fps}fps | 总时长 ${summary.durationSec}s (${summary.durationInFrames} 帧)`);
  console.log(`   节拍 ${summary.beatCount} | 章节 ${summary.chapterCount} | 音效点 ${summary.sfxCount} | VO ${summary.voCount}`);
  if (summary.chapters.length) {
    console.log('   章节：');
    for (const c of summary.chapters) {
      console.log(`     · [${c.startSec}s–${c.endSec}s] ${c.kicker} ${c.title}`);
    }
  }
  if (report.warnings.length) {
    console.log(`   ⚠ 警告 (${report.warnings.length})：`);
    for (const w of report.warnings) console.log(`     - ${w}`);
  }
  if (report.errors.length) {
    console.log(`   ✗ 错误 (${report.errors.length})：`);
    for (const e of report.errors) console.log(`     - ${e}`);
  } else {
    console.log('   ✓ 静态体检通过（0 error）');
  }
}

process.exit(report.ok ? 0 : 1);
