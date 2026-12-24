#!/usr/bin/env node
/**
 * tools/film-html.mjs —— 把一支片子打成**一个 HTML 文件**（`anim film-html <任务>`）。
 *
 * 来源：OpenFilm「一个 HTML 文件就是一支片子」。我们这边是：
 *   · 引擎 + 场景 + 时间线**打成 IIFE**（esbuild）；
 *   · 音轨（可选）内联成 data URI；
 *   · 输出 `out/<任务>/film.html`，双击即可播放（无需 Node / Vite / 联网）。
 *
 * 播放器和成片走**同一条渲染路径**（`engine.render(t, { preview:true, toScreen:true })`），
 * 而 `render(t)` 是 t 的纯函数 —— 所以拖进度条、暂停、逐帧都不会和预览不一致。
 *
 * ⚠ 大音轨会小心：超过 --max-audio MB（默认 20）就不内联，改成同目录的 `<audio>` 相对路径，
 *   并在 stdout 说明（HTML 会变成「必须和音频文件放在一起」）。
 */
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { analysisPaths, normalizeAudio } from '../src/core/task-media.js';
import { resolveAudioTracks } from '../scripts/lib/cli/audio.mjs';
import { readRhythmSource } from '../scripts/lib/rhythm.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const argv = process.argv.slice(2);
const task = argv.find((a) => !a.startsWith('--'));
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
if (!task) { console.error('用法：node tools/film-html.mjs <任务> [--out 路径] [--max-audio 20] [--no-audio]'); process.exit(2); }

const dir = path.join(ROOT, 'tasks', task);
if (!existsSync(dir)) { console.error('✗ 没有任务 ' + task); process.exit(2); }
const outPath = path.resolve(ROOT, opt('out', path.join('out', task, 'film.html')));
const maxAudioMB = Number(opt('max-audio', '20'));
const noAudio = argv.includes('--no-audio');

const cfgPath = path.join(dir, 'task.config.mjs');
if (!existsSync(cfgPath)) { console.error('✗ 这个任务没有 task.config.mjs（单文件播放器只支持配置档）'); process.exit(2); }
const mod = await import(pathToFileURL(cfgPath).href);
const cfg = mod.default ?? mod.config;
if (!cfg?.timeline) { console.error('✗ 任务没有导出 timeline'); process.exit(2); }

const tracks = resolveAudioTracks(task, ROOT, { audio: cfg.audio ?? null, fallback: false });
const declared = normalizeAudio(cfg.audio);
const analysisPath = analysisPaths(cfg).map((p) => path.resolve(dir, p)).find((p) => existsSync(p));
const analysis = analysisPath ? JSON.parse(readFileSync(analysisPath, 'utf8')) : null;
if (cfg.analysis && !analysisPath) throw new Error(`找不到任务指定的分析表 ${cfg.analysis}，也没有同名分析表`);
if (analysisPath && !Array.isArray(analysis?.beats)) throw new Error(`分析表 ${analysisPath} 缺少 beats 数组`);
const narration = typeof cfg.narration === 'string'
  ? JSON.parse(readFileSync(path.resolve(dir, cfg.narration), 'utf8'))
  : cfg.narration ?? null;

// 音轨：内联 or 同目录
let audioUrl = '';
let audioNote = '无音轨';
const audioPath = tracks.packaging;
if (!noAudio && declared.packaging && audioPath !== path.resolve(dir, declared.packaging)) {
  console.warn(`⚠ 找不到播放音轨 ${declared.packaging}，${audioPath ? '改用 ' + path.basename(audioPath) : '将导出静音网页'}`);
}
if (audioPath && !noAudio) {
  const mb = statSync(audioPath).size / 1048576;
  if (mb <= maxAudioMB) {
    const formats = { '.wav': 'audio/wav', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg' };
    const mime = formats[path.extname(audioPath).toLowerCase()] ?? 'audio/mpeg';
    audioUrl = `data:${mime};base64,${readFileSync(audioPath).toString('base64')}`;
    audioNote = `内联音轨 ${mb.toFixed(1)} MB`;
  } else {
    const name = path.basename(audioPath);
    const destination = path.join(path.dirname(outPath), name);
    mkdirSync(path.dirname(outPath), { recursive: true });
    if (destination !== audioPath) copyFileSync(audioPath, destination);
    audioUrl = `./${encodeURIComponent(name)}`;
    audioNote = `音轨 ${mb.toFixed(1)} MB 超过内联上限（HTML 需与同目录的 ${name} 一起分发）`;
  }
}

const entry = `
import { mountFilm } from './src/player.js';
import { resolveStyle } from './src/style/index.js';
import { MusicData } from './src/core/audio.js';
import * as taskModule from ${JSON.stringify('./' + path.relative(ROOT, cfgPath).replace(/\\/g, '/'))};

const cfg = taskModule.default ?? taskModule.config;
const analysis = ${JSON.stringify(analysis)};
const music = analysis ? new MusicData(analysis, { url: ${JSON.stringify(path.basename(declared.analysis ?? ''))} }) : null;
mountFilm({
  cfg,
  styleResolved: resolveStyle(cfg),
  world: cfg.world ?? taskModule.world,
  music,
  audioUrl: ${JSON.stringify(audioUrl)},
  title: ${JSON.stringify(cfg.title ?? task)},
  rhythm: ${JSON.stringify(readRhythmSource(dir))},
  narration: ${JSON.stringify(narration)},
});
`;

const res = await build({
  stdin: { contents: entry, resolveDir: ROOT, sourcefile: 'film-entry.js' },
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: ['chrome110'],
  loader: { '.json': 'json' },
  logLevel: 'silent',
});
const js = res.outputFiles[0].text;

const html = [
  '<!doctype html>',
  '<html lang="zh">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>' + String(cfg.title ?? task).replace(/</g, '&lt;') + '</title>',
  '</head>',
  '<body>',
  '<div id="film"></div>',
  '<script>' + js + '</script>',
  '</body>',
  '</html>',
].join('\n');

mkdirSync(path.dirname(outPath), { recursive: true });
writeFileSync(outPath, html);
const sizeMB = (statSync(outPath).size / 1048576).toFixed(1);
console.log('✓ ' + path.relative(ROOT, outPath) + '  ' + sizeMB + ' MB  ·  ' + audioNote);
console.log('  双击就能播（空格 播放/暂停 · ←→ 逐帧 · 拖进度条）');
