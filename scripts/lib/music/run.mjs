// @ts-check
/**
 * `anim music <任务>`：谱面 → 音频 → **带精确拍网格的分析文件** →（可选）旁白摆位表。
 *
 * 一条命令把"配乐"接进片子，顺序固定：
 *   ① 读 `tasks/<任务>/music.score.mjs`（或 .json）—— 谱面里自带 BPM 与段落切点；
 *   ② 渲染 `audio/<名字>.wav`（SoundFont，真实乐器，不是振荡器）；
 *   ③ 写 `audio/<名字>.analysis.json`：包络从 PCM 量，**拍子/打击/段落从谱面取**（grid.provenance=score）；
 *   ④ `--timing`：把 `narration.json` 的逐句实测时刻折成 `audio/timing.json`，
 *      这样 `anim mix`（闪避）与 `tools/lint-beat-align.mjs`（卡点）都能直接用；
 *   ⑤ 打印时长/峰值/切点离拍偏差 —— **谱子写歪了当场能看见**。
 *
 * ⚠ 不改 `task.config.mjs`：audio 字段的接线仍由人/agent 决定（一条片子可能同时有 vo、mix、多个音轨）。
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { encodeWav } from './engine.mjs';
import { resolveFont } from './font.mjs';
import { renderScore, renderStems, DEFAULT_PEAK_DB } from './render.mjs';
import { buildAnalysis } from './analysis.mjs';

export const DEFAULT_BPM = 120;

/** 谱面来源：优先 .mjs（能 import brief 算切点），其次 .json。 */
export function findScoreFile(taskDir) {
  for (const name of ['music.score.mjs', 'music.score.js', 'music.score.json']) {
    const p = path.join(taskDir, name);
    if (existsSync(p)) return p;
  }
  return null;
}

/** 读谱面。.mjs 走 import（每次带时间戳，改完立刻生效）。 */
export async function loadScore(file) {
  if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
  const mod = await import(`${pathToFileURL(file).href}?v=${Date.now()}`);
  const score = mod.default;
  if (!score || typeof score !== 'object') throw new Error(`${path.basename(file)} 没有默认导出一个谱面对象`);
  // 段落切点允许从谱面旁边导出：cues = [{ id, at, dur }]，进 analysis 的 sections 与卡点报告
  if (Array.isArray(mod.cues)) score.cues = mod.cues;
  return score;
}

/**
 * 旁白摆位表：`narration.json`（逐句实测 start/dur）→ `audio/timing.json`（mix 与卡点读它）。
 *
 * 形制与 `anim say` 写出来的那份一致：scenes[{id,start,dur,lines[{id,file,offset,dur}]}] + total。
 * 为什么不要求重跑 `say`：这三支的 VO 是外部 TTS+RVC 做好的、逐句裁过静音并已对轴，
 * 再合成一遍只会换掉用户已经认可的声音。
 */
export function buildTiming({ narration, taskDir, cues, duration }) {
  const lines = narration?.lines ?? [];
  if (!lines.length) throw new Error('narration.json 里没有 lines —— 没有可摆位的旁白');
  const files = readdirSync(path.join(taskDir, 'audio'))
    .filter((f) => /^\d+-\d+\.wav$/i.test(f))
    .sort();
  if (files.length !== lines.length) {
    throw new Error(
      `audio/ 里有 ${files.length} 个逐句 wav（形如 01-01.wav），narration.json 有 ${lines.length} 句 —— 对不上。\n`
      + `  要么补齐/删掉多余的文件，要么在 narration.json 的每一句里显式写 \"file\"。`,
    );
  }
  const scenes = cues.map((cue, i) => {
    const end = i + 1 < cues.length ? cues[i + 1].at : duration;
    const inScene = lines
      .map((line, index) => ({ line, index }))
      .filter(({ line }) => line.start >= cue.at - 1e-6 && line.start < end - 1e-6)
      .map(({ line, index }) => ({
        id: line.id ?? `line-${index}`,
        file: `audio/${line.file ?? files[index]}`,
        offset: Math.round((line.start - cue.at) * 1000) / 1000,
        dur: line.dur,
        text: line.text,
      }));
    return { id: cue.id, start: cue.at, dur: Math.round((end - cue.at) * 1000) / 1000, lines: inScene };
  });
  const placed = scenes.reduce((n, s) => n + s.lines.length, 0);
  if (placed !== lines.length) {
    const stray = lines.filter((l) => !scenes.some((s) => s.lines.some((x) => x.id === l.id))).map((l) => l.id);
    throw new Error(`有 ${lines.length - placed} 句旁白没落进任何段（id：${stray.join(', ')}）—— 检查 narration.json 的 start 是否越界`);
  }
  return { total: duration, scenes, note: '由 anim music --timing 从 narration.json 折出（未重新合成 TTS）' };
}

/** 最近一拍与偏差（毫秒）。 */
export function cueOffsets(cues, bpm) {
  const beatSec = 60 / bpm;
  return cues.map((cue) => {
    const k = Math.round(cue.at / beatSec);
    const grid = k * beatSec;
    // 毫秒取到 0.001：q 浮点误差不该在报告里变成 99.99999999999964
    return { id: cue.id, at: cue.at, grid, offMs: Math.round((cue.at - grid) * 1e6) / 1000, beats: k };
  });
}

/**
 * @param {string} task
 * @param {{ taskDir: string, font?: string, sampleRate?: number, peakDb?: number, stems?: boolean,
 *           timing?: boolean, name?: string, json?: boolean, log?: (s:string)=>void }} opts
 */
export async function runMusic(task, opts) {
  const log = opts.log ?? console.log;
  const taskDir = opts.taskDir;
  const scoreFile = findScoreFile(taskDir);
  if (!scoreFile) {
    throw new Error(`tasks/${task}/ 里没有 music.score.mjs（或 .json）——
  先写一份谱面（格式见 docs/guides/MUSIC.md），再跑 anim music ${task}`);
  }
  const score = await loadScore(scoreFile);
  const brief = existsSync(path.join(taskDir, 'brief.mjs'))
    ? (await import(pathToFileURL(path.join(taskDir, 'brief.mjs')).href)).default
    : null;
  const bpm = Number(score.bpm) > 0 ? Number(score.bpm) : DEFAULT_BPM;
  if (bpm !== 120) {
    // 卡点判据（tools/lint-beat-align.mjs）按固定拍长拟合；BPM 写错会让切点全歪。
    log(`  · 谱面 BPM ${bpm}（默认 120；改它之前确认切点还落在拍上）`);
  }
  const name = opts.name ?? score.name ?? 'music';
  const outWav = path.join(taskDir, 'audio', `${name}.wav`);
  const outAnalysis = path.join(taskDir, 'audio', `${name}.analysis.json`);
  mkdirSync(path.join(taskDir, 'audio'), { recursive: true });

  const font = resolveFont({ explicit: opts.font });
  log(`· 音源 ${path.basename(font.file)}${font.kind === 'windows-gm' ? '（Windows 自带 GM 波表，兜底音色）' : ''}`);

  const declared = Number(score.durationSec);
  const filmDur = brief?.duration ?? declared;
  if (brief?.duration && declared && Math.abs(brief.duration - declared) > 0.01) {
    log(`  ⚠ 谱面 durationSec = ${declared}s，片子 ${brief.duration}s —— 音乐会被裁或被静音补齐`);
  }
  const durationSec = Number.isFinite(declared) && declared > 0 ? declared : filmDur;

  const t0 = Date.now();
  const rendered = await renderScore(score, {
    fontPath: font.file,
    sampleRate: opts.sampleRate ?? 48000,
    peakDb: opts.peakDb ?? DEFAULT_PEAK_DB,
    durationSec,
  });
  writeFileSync(outWav, encodeWav({ sampleRate: rendered.sampleRate, channels: rendered.channels }));

  const cues = (Array.isArray(score.cues) && score.cues.length
    ? score.cues
    : (brief?.segments ?? []).map((s) => ({ id: s.id, at: s.at, dur: s.dur }))
  ).slice().sort((a, b) => a.at - b.at);

  const analysis = buildAnalysis({
    compiled: rendered.compiled,
    channels: rendered.channels,
    sampleRate: rendered.sampleRate,
    bpm,
    sections: cues.map((c) => ({ t: c.at, name: c.id })),
  });
  writeFileSync(outAnalysis, JSON.stringify(analysis));

  const stems = opts.stems ? await renderStems(rendered.compiled, {
    fontPath: font.file,
    sampleRate: rendered.sampleRate,
    masterGain: rendered.appliedGain,
    durationSec,
  }) : null;
  if (stems) {
    const dir = path.join(taskDir, 'audio', 'stems');
    mkdirSync(dir, { recursive: true });
    for (const [trackName, channels] of stems) {
      const safe = trackName.replace(/[^\w\u4e00-\u9fa5.-]+/g, '-');
      writeFileSync(path.join(dir, `${safe}.wav`), encodeWav({ sampleRate: rendered.sampleRate, channels }));
    }
    log(`  分轨 ${stems.size} 条 → audio/stems/`);
  }

  let timing = null;
  const narrationFile = path.join(taskDir, 'audio', 'narration.json');
  if (opts.timing) {
    if (!existsSync(narrationFile)) throw new Error('  --timing 需要 audio/narration.json（逐句 start/dur）');
    const narration = JSON.parse(readFileSync(narrationFile, 'utf8'));
    timing = buildTiming({ narration, taskDir, cues, duration: durationSec });
    writeFileSync(path.join(taskDir, 'audio', 'timing.json'), JSON.stringify(timing, null, 2));
  }

  const rel = (p) => path.relative(taskDir, p).replace(/\\/g, '/');
  const rows = cueOffsets(cues, bpm);
  const worst = rows.slice().sort((a, b) => Math.abs(b.offMs) - Math.abs(a.offMs))[0];

  log(`✓ ${rel(outWav)}  ${rendered.durationSec.toFixed(2)}s  ${rendered.compiled.tracks.length} 轨 ${rendered.notes} 音`);
  log(`  峰值 ${rendered.peakDb.toFixed(1)} dBFS / RMS ${rendered.rmsDb.toFixed(1)} dBFS`
    + `  （合成 ${((Date.now() - t0) / 1000).toFixed(1)}s）`);
  log(`  拍网格 ${bpm} BPM · ${analysis.beats.length} 拍 · ${analysis.kicks.length} kick / ${analysis.snares.length} snare / ${analysis.hats.length} hat（来自谱面）`);
  if (rows.length) {
    log(`  切点离拍：${rows.filter((r) => Math.abs(r.offMs) <= 30).length}/${rows.length} 在 ±30ms 内（最差 ${worst.id} ${worst.offMs >= 0 ? '+' : ''}${worst.offMs.toFixed(0)}ms）`);
    for (const r of rows) {
      log(`    ${String(r.id).padEnd(12)} ${r.at.toFixed(3)}s  第 ${r.beats} 拍  ${r.offMs >= 0 ? '+' : ''}${r.offMs.toFixed(0)}ms${Math.abs(r.offMs) > 30 ? '  ⚠' : ''}`);
    }
  }
  log(`  ✓ 分析 ${rel(outAnalysis)}（grid.provenance=score —— 拍子不是估的）`);
  if (timing) log(`  ✓ 旁白摆位 ${timing.scenes.length} 段 / ${timing.scenes.reduce((n, s) => n + s.lines.length, 0)} 句 → audio/timing.json`);
  log(`  下一步：task.config.mjs 写 audio: { music: './${rel(outWav)}', vo: ... }` + (timing ? '；然后 anim mix ' + task : ''));

  return { ok: true, file: outWav, analysisFile: outAnalysis, durationSec: rendered.durationSec, bpm, rows, timing };
}
