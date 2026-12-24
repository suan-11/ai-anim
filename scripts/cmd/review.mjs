// @ts-check
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { flag, opt } from "../lib/cli/args.mjs";
import { planBoard } from "../lib/cli/board.mjs";
import { makeTileSheet } from "../lib/cli/frame-diff.mjs";
import { collectRenderErrors, reportErrors } from "../lib/cli/gates.mjs";
import { die, log, warn } from "../lib/cli/log.mjs";
import { ROOT, pickTask, taskOut } from "../lib/cli/paths.mjs";
import { getRegisteredTask } from "../lib/cli/remotion.mjs";
import { openRemotionSession, renderStills } from "../lib/cli/remotion-api.mjs";
import { closeSession, getSession, openSession } from "../lib/cli/session.mjs";
import { writeContactSheet } from "../lib/cli/sheet.mjs";
import { evaluateRegisteredTask } from "../lib/remotion-registry.mjs";
import { readTaskRhythm, rhythmReportLines, rhythmStructure } from "../lib/rhythm.mjs";
import { attentionStep, attentionSummary, attentionVideoPath, collectAttention, writeAttentionReport } from "../lib/attention.mjs";
import { resolveAudioTracks } from '../lib/cli/audio.mjs';
import { checkOpeningGate } from '../lib/opening-gate.mjs';
import { captureOpening, invalidateOpeningEvidence, prepareOpeningEvidence } from '../lib/opening-evidence.mjs';
import { OPENING_CRITERIA, openingContentSignature } from '../lib/opening.mjs';
import { renderReviewStill } from '../lib/review-frame.mjs';

/**
 * 找出下一轮 review 目录名（round-1, round-2, ...）。
 */
function nextRoundNum(reviewRoot, explicit) {
  if (explicit != null && Number.isFinite(Number(explicit)) && Number(explicit) > 0) {
    return Math.floor(Number(explicit));
  }
  if (!existsSync(reviewRoot)) return 1;
  let mx = 0;
  for (const e of readdirSync(reviewRoot, { withFileTypes: true })) {
    const m = /^round-(\d+)$/.exec(e.name);
    if (m && e.isDirectory()) mx = Math.max(mx, Number(m[1]));
  }
  return mx + 1;
}

/**
 * `anim review <任务> [--only a,b] [--round N] [--samples auto]`
 * 生成独立审查评审包（out/<任务>/review/round-N/）：
 *   1. 每段 0.15 / 0.50 / 0.85 三帧 PNG（默认 samples=auto，与成片运动模糊一致）
 *   2. board.png 分镜总览 + cuts/ 切点接触表（无内部切点时跳过）
 *   3. lint-craft --json --stills 读数 + 可选事件密度读数
 *   4. index.md：图片路径表 + 机器读数 + 8 维空白评分表 + 已填好路径的审查者派单模板
 */
async function cmdReview(opts = {}) {
  const renderer = opts.renderer ?? 'legacy';
  const task = pickTask();
  const only = opt('only', undefined);
  const samples = opt('samples', 'auto');
  const shutter = Number(opt('shutter', '0.5'));
  const scale = Number(opt('scale', '0')) || undefined;
  const fpsOverride = opt('fps', null) == null ? null : Number(opt('fps', null));
  if (fpsOverride !== null && (!Number.isFinite(fpsOverride) || fpsOverride <= 0)) die('--fps须为正有限数');
  const tol = opt('tol', null) == null ? null : Number(opt('tol', null));
  if (tol !== null && (!Number.isFinite(tol) || tol <= 0)) die('--tol须为正有限数');
  if (renderer === 'remotion' && tol !== null) die('Remotion review暂不支持--tol，请使用--renderer legacy。');
  const noaudio = flag('noaudio');
  const attentionInterval = flag('attention') ? attentionStep(opt('attention-step', undefined)) : null;
  const defaultAttVid = renderer === 'remotion' ? `${task}.remotion.mp4` : `${task}.mp4`;
  const videoPath = attentionInterval === null ? null
    : attentionVideoPath(ROOT, opt('video', undefined), only ? null : taskOut(task, defaultAttVid));
  // Capture BEFORE evaluate/bundle/openSession, so a loaded old scene cannot bind to newer source.
  const beforeSession = openingContentSignature(ROOT, task, { renderer });

  const reviewRoot = path.resolve(ROOT, taskOut(task, 'review'));
  const roundNum = nextRoundNum(reviewRoot, opt('round', null));
  const outDir = path.join(reviewRoot, `round-${roundNum}`);
  const framesDir = path.join(outDir, 'frames');
  mkdirSync(framesDir, { recursive: true });

  /** @type {{ id: string, start: number, end: number, dur: number, frames: { frac: number, t: number, file: string }[] }[]} */
  const segRows = [];
  /** @type {{ t: number, label: string, file: string }[]} */
  const cutRows = [];
  let boardFile = null;
  let rhythmNotes = [];
  let attention = null;
  let renderErrorCount = 0;
  let openingGate = null;
  let openingEvidence = null;
  const openingOptions = { renderer, variant: opt('variant', ''), style: opt('style', ''), noaudio, fps: fpsOverride, samples, shutter, scale, tol };
  // Mark a new full review before loading/bundling. A failed load cannot reuse an older pass.
  if (!only) prepareOpeningEvidence(outDir, { ...openingOptions, source: beforeSession });
  const recordOpening = async (timeline, fps, duration, { renderFrame, renderSequence, sampleMode, renderScale, runtimeErrors = [] }) => {
    if (beforeSession !== openingContentSignature(ROOT, task, { renderer })) {
      throw new Error('加载场景期间源码/素材已变化，请停止编辑后重跑review');
    }
    Object.assign(openingOptions, { samples: String(sampleMode), shutter, scale: renderScale, fps });
    openingGate = await checkOpeningGate(task, { ...openingOptions, timeline: only ? undefined : timeline,
      requireOpening: flag('require-opening'), strict: flag('strict'), phase: 'review' });
    for (const line of openingGate.lines) log('  · ' + line);
    if (openingGate.fail) process.exitCode = 1;
    log('  · 采集原片开头0–3s与兑现处固定时间帧、连续短片');
    openingEvidence = await captureOpening({ outDir, only, selectedTimeline: timeline, originalTimeline: only ? openingGate.context?.timeline : timeline,
      duration, fps, source: openingGate.source, ...openingOptions, events: openingGate.opening?.events ?? [],
      renderFrame, renderSequence, audio: resolveAudioTracks(task).packaging, samples: sampleMode, scale: renderScale, shutter,
      tol: openingOptions.tol, errors: runtimeErrors });
    if (openingEvidence.status === 'skipped') warn('  · 开头审查 skipped：' + openingEvidence.reason);
    if (openingGate.contentSource !== openingContentSignature(ROOT, task, { renderer })) {
      invalidateOpeningEvidence(outDir);
      throw new Error('采集开头时源码/素材发生变化，请在停止改动后重跑review');
    }
  };

  if (renderer === 'remotion') {
    if (only || opt('variant', null) || opt('style', null)) {
      die('Remotion 的 review 暂不支持 --only / --variant / --style。请改用 --renderer legacy。');
    }
    const { meta } = getRegisteredTask(task);
    const evalRes = await evaluateRegisteredTask(task, meta);
    if (fpsOverride !== null && fpsOverride !== evalRes.fps) die('Remotion review暂不支持覆盖帧率；请使用--renderer legacy或任务原帧率。');
    const timeline = evalRes.segments.map((s) => ({
      id: s.id,
      start: s.startSec ?? (s.startFrame / evalRes.fps),
      end: s.endSec ?? (s.endFrame / evalRes.fps),
      note: s.note ?? null,
      state: s.state ?? null,
      transition: s.transition ?? null,
      overlap: s.overlap ?? 0,
      handlesTransition: !!s.handlesTransition,
      params: s.params ?? {},
    }));
    if (!timeline.length) {
      warn('时间线为空，无法生成评审包');
      return;
    }
    const taskRhythm = readTaskRhythm(task);
    if (taskRhythm) {
      rhythmNotes = rhythmReportLines(taskRhythm);
    }
    rhythmNotes.push(...rhythmStructure(timeline, { strict: flag('strict') }).lines);

    const remScale = scale || 1;
    const defaultSamples = meta.samples ?? ((meta.eval === 'config-only' || meta.kind === 'theater') ? 1 : 'auto');
    const remSamplesRaw = opt('samples', String(defaultSamples));
    const remSamples = (meta.eval === 'config-only' || meta.kind === 'theater') ? 1 : (remSamplesRaw === 'auto' ? 'auto' : Number(remSamplesRaw));
    const inputProps = meta.kind === 'theater'
      ? { previewAudio: false }
      : (meta.eval === 'config-only' ? {} : { samples: remSamples, shutter });
    log(`生成评审包（Remotion）：${task} · round-${roundNum}（${timeline.length} 段，samples=${remSamples}）→ ${path.relative(ROOT, outDir)}`);

    const tmpDir = path.join(outDir, '.tmp-sheets');
    mkdirSync(tmpDir, { recursive: true });
    const remSession = await openRemotionSession({
      compositionId: meta.composition,
      inputProps,
    });
    try {
      await recordOpening(timeline, evalRes.fps, evalRes.durationInFrames / evalRes.fps, {
        sampleMode: remSamples, renderScale: remScale,
        renderSequence: range => remSession.renderSequence({ ...range, scale: remScale }),
      });
      // 1) 每段 0.15 / 0.50 / 0.85 三帧
      const frameAt = t => Math.min(evalRes.durationInFrames - 1, Math.round(t * evalRes.fps));
      const stills = [];
      for (let i = 0; i < timeline.length; i++) {
        const s = timeline[i];
        const dur = Math.max(0.05, s.end - s.start);
        const safeId = String(s.id ?? `seg${i + 1}`).replace(/[^\w.-]+/g, '_');
        const row = { id: String(s.id ?? `seg${i + 1}`), start: s.start, end: s.end, dur, frames: [] };
        for (const frac of [0.15, 0.5, 0.85]) {
          const t = s.start + dur * frac;
          const frame = frameAt(t);
          const tag = String(Math.round(frac * 100)).padStart(2, '0');
          const fname = `${String(i + 1).padStart(2, '0')}_${safeId}_p${tag}.png`;
          const fpath = path.join(framesDir, fname);
          stills.push({ frame, scale: remScale, file: fpath, id: row.id, tag, t });
          row.frames.push({ frac, t, file: fpath });
        }
        segRows.push(row);
      }
      await renderStills(remSession, stills, ({ file, id, tag, t, frame }, buffer) => {
        writeFileSync(file, buffer);
        log(`  [${id}] p=${tag}% t=${t.toFixed(2)}s (f=${frame}) → ${path.relative(ROOT, file)}`);
      });

      // 2) board.png（ffmpeg tile，不用 drawtext）
      const sheetFrames = async (times, scale, prefix) => {
        const jobs = times.map((time, i) => ({ frame: frameAt(time), scale, file: path.join(tmpDir, `${prefix}_${i}.png`) }));
        await renderStills(remSession, jobs, ({ file }, buffer) => writeFileSync(file, buffer));
        return jobs.map(job => job.file);
      };
      const { times: bTimes } = planBoard(timeline, { at: 0.5 });
      if (bTimes.length) {
        const bFiles = await sheetFrames(bTimes, Math.min(1, 480 / evalRes.width), 'board');
        boardFile = path.join(outDir, 'board.png');
        await makeTileSheet(bFiles, boardFile, { cols: Math.min(4, timeline.length), cellWidth: 420 });
        log(`  ✓ board → ${path.relative(ROOT, boardFile)}`);
      }

      // 3) cuts 切点接触表
      const cuts = [...new Set(
        timeline.map((it) => Number(it.start ?? 0)).filter((t) => t > 0.001).map((t) => Math.round(t * 1000) / 1000),
      )].sort((a, b) => a - b);
      if (cuts.length) {
        const cutsDir = path.join(outDir, 'cuts');
        mkdirSync(cutsDir, { recursive: true });
        const win = 1.5, n = 7, step = (win * 2) / (n - 1);
        const cScale = Math.min(1, 360 / evalRes.width);
        for (let ci = 0; ci < cuts.length; ci++) {
          const c = cuts[ci];
          const before = timeline.filter((it) => c - 0.001 >= it.start && c - 0.001 < it.end).map((it) => it.id);
          const after = timeline.filter((it) => Math.abs(it.start - c) < 0.02).map((it) => it.id);
          const times = Array.from({ length: n }, (_, idx) => Math.max(0, c - win + step * idx));
          const cFiles = await sheetFrames(times, cScale, `cut_${ci}`);
          const cfile = path.join(cutsDir, `cut_${c.toFixed(3)}s.png`);
          await makeTileSheet(cFiles, cfile, { cols: n, cellWidth: 320 });
          cutRows.push({ t: c, label: `${before.join('+') || '—'} → ${after.join('+') || '—'}`, file: cfile });
        }
        log(`  ✓ cuts → ${cuts.length} 个切点`);
      } else {
        log('  · cuts：无内部切点，已跳过');
      }
    } catch (error) {
      invalidateOpeningEvidence(outDir);
      throw error;
    } finally {
      await remSession.close();
      rmSync(tmpDir, { recursive: true, force: true });
    }

    if (attentionInterval !== null) {
      log('  · 采集注意力曲线（旧引擎会话）');
      await openSession({ task, scale });
      try {
        const loadErrors = reportErrors(getSession().info);
        if (!loadErrors.length) {
          attention = await collectAttention(getSession(), { task, step: attentionInterval });
        }
      } finally {
        await closeSession();
      }
    }
  } else {
    await openSession({ task, scale, only });
    try {
      const info = getSession().info;
      if (info.rhythm) {
        rhythmNotes = rhythmReportLines(info.rhythm);
      }
      if (!only) rhythmNotes.push(...rhythmStructure(info.timeline, { strict: flag('strict') }).lines);
      const timeline = info.timeline ?? [];
      if (!timeline.length) {
        warn('时间线为空，无法生成评审包');
        return;
      }

      log(`生成评审包：${task} · round-${roundNum}（${timeline.length} 段，samples=${samples}）→ ${path.relative(ROOT, outDir)}`);
      const reviewFps = fpsOverride ?? info.fps;
      await recordOpening(timeline, reviewFps, info.duration, {
        sampleMode: samples, renderScale: info.scale, runtimeErrors: reportErrors(info),
        async renderFrame(frame, output) {
          const r = await renderReviewStill(getSession().page, frame / reviewFps, { samples, shutter, tol });
          writeFileSync(output, Buffer.from(String(r.png).split(',')[1], 'base64'));
        },
      });

      // 1) 每段 0.15 / 0.50 / 0.85 三帧
      for (let i = 0; i < timeline.length; i++) {
        const s = timeline[i];
        const start = Number(s.start ?? 0);
        const end = Number(s.end ?? start);
        const dur = Math.max(0.05, end - start);
        const safeId = String(s.id ?? `seg${i + 1}`).replace(/[^\w.-]+/g, '_');
        const row = { id: String(s.id ?? `seg${i + 1}`), start, end, dur, frames: [] };

        for (const frac of [0.15, 0.5, 0.85]) {
          const t = start + dur * frac;
          const r = await renderReviewStill(getSession().page, t, { samples, shutter, tol });
          const tag = String(Math.round(frac * 100)).padStart(2, '0');
          const fname = `${String(i + 1).padStart(2, '0')}_${safeId}_p${tag}.png`;
          const fpath = path.join(framesDir, fname);
          writeFileSync(fpath, Buffer.from(String(r.png).split(',')[1], 'base64'));
          row.frames.push({ frac, t, file: fpath });
          log(`  [${row.id}] p=${tag}% t=${t.toFixed(2)}s (子帧 ${r.samples}) → ${path.relative(ROOT, fpath)}`);
        }
        segRows.push(row);
      }

      // 2) board.png
      const { times: bTimes, labels: bLabels } = planBoard(timeline, { at: 0.5 });
      if (bTimes.length) {
        boardFile = path.join(outDir, 'board.png');
        await writeContactSheet(bTimes, boardFile, { cols: Math.min(4, timeline.length), cell: 420, samples: 1, labels: bLabels });
        log(`  ✓ board → ${path.relative(ROOT, boardFile)}`);
      }

      // 3) cuts 切点接触表（无内部切点时跳过）
      const cuts = [...new Set(
        timeline.map((it) => Number(it.start ?? 0)).filter((t) => t > 0.001).map((t) => Math.round(t * 1000) / 1000),
      )].sort((a, b) => a - b);

      if (cuts.length) {
        const cutsDir = path.join(outDir, 'cuts');
        mkdirSync(cutsDir, { recursive: true });
        const win = 1.5, n = 7, step = (win * 2) / (n - 1);
        for (const c of cuts) {
          const before = timeline.filter((it) => c - 0.001 >= it.start && c - 0.001 < it.end).map((it) => it.id);
          const after = timeline.filter((it) => Math.abs(it.start - c) < 0.02).map((it) => it.id);
          const times = Array.from({ length: n }, (_, idx) => Math.max(0, c - win + step * idx));
          const cfile = path.join(cutsDir, `cut_${c.toFixed(3)}s.png`);
          await writeContactSheet(times, cfile, { samples: 1, shutter, marks: [c] });
          cutRows.push({ t: c, label: `${before.join('+') || '—'} → ${after.join('+') || '—'}`, file: cfile });
        }
        log(`  ✓ cuts → ${cuts.length} 个切点`);
      } else {
        log('  · cuts：无内部切点，已跳过');
      }

      const loadErrors = reportErrors(info);
      if (attentionInterval !== null && !loadErrors.length) {
        log('  · 采集注意力曲线');
        attention = await collectAttention(getSession(), { task, step: attentionInterval });
      }
      const rerr = await collectRenderErrors({ take: false });
      renderErrorCount = rerr.count;
      if (rerr.count) {
        invalidateOpeningEvidence(outDir);
        openingEvidence = { status: 'failed', reason: '渲染存在场景异常，开头证据不计通过' };
        warn(`\n⚠ 刚渲染的帧里有场景异常：${rerr.count} 帧`);
        for (const line of rerr.text.slice(0, 6)) warn('  · ' + line);
        process.exitCode = 1;
      }
    } catch (error) {
      invalidateOpeningEvidence(outDir);
      throw error;
    } finally {
      await closeSession();
    }
  }
  if (attention && !renderErrorCount) writeAttentionReport(path.join(outDir, 'attention'), attention, { videoPath });

  // 4) 跑 lint-craft --json --stills
  const craftArgs = [path.join(ROOT, 'tools', 'lint-craft.mjs'), task, '--stills', framesDir, '--json'];
  if (only) craftArgs.push('--only', only);
  const craftRes = spawnSync(process.execPath, craftArgs, { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
  let craftData = null;
  try { craftData = JSON.parse(craftRes.stdout ?? ''); } catch { craftData = null; }

  // 5) 可选：事件密度（只有已有 timing.json 且存在 mp4 时跑；否则记 skipped）
  let densityNote = 'skipped（仅在同时存在 audio/timing.json 与成片 mp4 时采集）';
  const hasTiming = existsSync(path.join(ROOT, 'tasks', task, 'audio', 'timing.json'));
  const taskOutDir = path.join(ROOT, 'out', task);
  const mp4Candidates = existsSync(taskOutDir)
    ? readdirSync(taskOutDir).filter((f) => f.endsWith('.mp4') && !/^part_|_stitched|^smoke-/.test(f))
    : [];
  const remMp4 = `${task}.remotion.mp4`;
  const mp4 = renderer === 'remotion' && mp4Candidates.includes(remMp4)
    ? remMp4
    : mp4Candidates.sort((a, b) => statSync(path.join(taskOutDir, b)).size - statSync(path.join(taskOutDir, a)).size)[0] ?? null;
  if (hasTiming && mp4) {
    const dRes = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'lint-event-density.mjs'), task, '--file', path.join(taskOutDir, mp4), '--json'], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
    try {
      const dj = JSON.parse(dRes.stdout ?? '');
      densityNote = `最长静止 ${Number(dj.staticSpan).toFixed(1)}s · 稀薄窗口 ${(Number(dj.thinShare) * 100).toFixed(0)}%` + (dj.problems?.length ? `（⚠ ${dj.problems.join('；')}）` : '（✓）');
    } catch {
      densityNote = 'skipped（lint-event-density 未输出 JSON）';
    }
  }

  // 6) 生成 index.md
  const idxPath = path.join(outDir, 'index.md');
  const lines = [];
  lines.push(`# 评审包：${task} · round-${roundNum}`);
  lines.push('');
  lines.push(`- **生成时间**：${new Date().toISOString()}`);
  lines.push(`- **范围**：${only ? `--only ${only}` : '全片'}（${segRows.length} 段 · samples=${samples}）`);
  lines.push(`- **渲染异常帧**：${renderErrorCount}`);
  lines.push(`- **事件密度**：${densityNote}`);
  for (const note of openingGate?.lines ?? []) lines.push('- ' + note);
  for (const note of rhythmNotes) lines.push(`- ${note}`);
  if (attentionInterval !== null) {
    lines.push(attention && !renderErrorCount
      ? `- 注意力曲线 · ${attentionSummary(attention)} · [曲线与热图](attention/attention.html) · [JSON](attention/attention.json)`
      : '- 注意力曲线未生成（场景装载或渲染异常）');
  }
  lines.push('');
  lines.push('## 开头0–3秒独立审查（须看连续短片）');
  lines.push('');
  if (openingEvidence?.manifest) {
    lines.push(`- 连续短片：[opening/opening.mp4](opening/opening.mp4)（导出帧率${openingEvidence.manifest.fps}fps；${openingEvidence.manifest.clip.audio ? '含任务音轨' : '无音轨'}）`);
    const payoff = openingEvidence.manifest.payoff;
    lines.push(`- 兑现短片：[opening/payoff.mp4](opening/payoff.mp4)（原片${payoff.from.toFixed(3)}–${payoff.to.toFixed(3)}s；声明兑现${payoff.time.toFixed(3)}s）。真实观看后填写review.payoff的watched、原片秒数at与画面依据。`);
    for (const f of payoff.frames) lines.push(`  - 兑现t=${f.t.toFixed(3)}s：[PNG](opening/${f.file})`);
    lines.push('- 证据：[evidence.json](opening/evidence.json)；填写本轮 [review.json](opening/review.json)，不要改证据签名。');
    lines.push('- 固定帧及声明事件前后帧：');
    for (const f of openingEvidence.manifest.frames) lines.push(`  - t=${f.t.toFixed(3)}s：[PNG](opening/${f.file})`);
    lines.push('');
    lines.push('| 开头专项 | 最迟出现 | 通过条件 |');
    lines.push('|---|---:|---|');
    for (const criterion of Object.values(OPENING_CRITERIA)) lines.push(`| ${criterion.label} | ${criterion.deadline}s | ≥4分，附秒数与具体画面依据 |`);
    lines.push('');
    lines.push('先只看首秒，再连续看0–3s与兑现短片（有音轨时核听声音）；不是要求首秒揭晓答案。禁止用闪白、乱抖、夸张假数字替代主体变化；实际兑现必须回答开头同一个问题。未填写/未看任一短片/签名过期都不算通过。');
  } else {
    lines.push('- ' + (openingEvidence?.reason ?? '未采集开头证据'));
  }
  lines.push('');
  lines.push('## 一、图片路径表（审查者必须用 Read 逐张看图；跨 CLI 外审时盲看后核对）');
  lines.push('');
  if (boardFile) lines.push(`- **分镜总览 board**：\`${boardFile.replace(/\\/g, '/')}\``);
  if (cutRows.length) {
    for (const c of cutRows) {
      lines.push(`- **切点 t=${c.t.toFixed(2)}s**（${c.label}）：\`${c.file.replace(/\\/g, '/')}\``);
    }
  } else {
    lines.push('- **切点接触表**：skipped（本范围无内部切点）');
  }
  lines.push('');
  lines.push('| 段名 | 时长 | 入场 15% | 中段 50% | 收尾 85% |');
  lines.push('|---|---:|---|---|---|');
  for (const s of segRows) {
    const f = s.frames;
    lines.push(`| ${s.id} | ${s.dur.toFixed(2)}s | \`${f[0].file.replace(/\\/g, '/')}\` | \`${f[1].file.replace(/\\/g, '/')}\` | \`${f[2].file.replace(/\\/g, '/')}\` |`);
  }

  lines.push('');
  lines.push('## 二、机器读数（`lint-craft`）');
  lines.push('');
  if (!craftData) {
    lines.push(`- skipped（lint-craft 执行异常：${(craftRes.stderr ?? '').trim() || '无输出'}）`);
  } else {
    lines.push(`- **参考分**：${craftData.score}/100 · **命中条数**：${craftData.findings?.length ?? 0}`);
    if (craftData.findings?.length) {
      for (const f of craftData.findings) lines.push(`- ⚠ **[${f.code}]** ${f.msg}`);
    } else {
      lines.push('- ✓ 未发现静态/像素偷懒信号');
    }
    if (craftData.pixelFrames?.length) {
      lines.push('');
      lines.push('| 帧 | 空格占比 (上限55%) | 亮度范围 p95-p5 (下限0.25) | 众数亮度 |');
      lines.push('|---|---:|---:|---:|');
      for (const pf of craftData.pixelFrames) {
        lines.push(`| ${path.basename(pf.file)} | ${(pf.emptyRatio * 100).toFixed(0)}% | ${pf.lumRange.toFixed(2)} | ${pf.modeLum.toFixed(2)} |`);
      }
    }
  }

  lines.push('');
  lines.push('## 三、空白评分表（按 `docs/workflow/CRAFT-RUBRIC.md` 填写，起评 3 分）');
  lines.push('');
  lines.push('| 段名 (role) | 1.隐喻 | 2.填充 | 3.层级 | 4.深度 | 5.运动 | 6.连续 | 7.风格 | 8.高光 | 均分 | 过线? | 4-5分点名依据 |');
  lines.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---:|---|');
  for (const s of segRows) {
    const role = openingGate?.brief?.segments?.find(b => b.id === s.id)?.role ?? '未声明';
    lines.push(`| ${s.id} (${role}) | | | | | | | | | | | |`);
  }

  lines.push('');
  lines.push('## 四、审查者派单模板（已填入本轮路径，直接复制派单）');
  lines.push('');
  lines.push('> **派单模型硬规**：单 CLI 独立审查者须运行在**不低于创作主模型**的档位（在主/规划上下文用 `Model: "inherit"` 派单，禁止降级到轻量执行模型），详见 `docs/workflow/CRAFT-RUBRIC.md` §四。');
  lines.push('');
  lines.push('```text');
  lines.push('你是这支动画片子的独立画面审查者。你的任务是挑毛病，不是夸赞，也不要修改任何代码或文件。');
  lines.push('例外：可填写本轮opening/review.json；须真实看过opening.mp4、payoff.mp4与固定帧，按docs/workflow/OPENING.md给开头四项评分并确认实际兑现。未亲看对应短片不得把watched或payoff.watched设为true；4项均≥4、每项有秒数和画面依据，且payoff有原片时间与具体兑现依据才能pass。');
  lines.push('');
  lines.push('请依次阅读以下文件（使用文件读取工具真实查看每张 PNG 图像，严禁凭空猜测；先看画面并按 docs/workflow/INDEPENDENT-REVIEW.md §3 核对叙事四问，再读文字说明）：');
  lines.push(`1. 评分标准：${path.join(ROOT, 'docs', 'workflow', 'CRAFT-RUBRIC.md').replace(/\\/g, '/')}`);
  lines.push(`2. 正反标杆：${path.join(ROOT, 'docs', 'workflow', 'BAR.md').replace(/\\/g, '/')} 及其中引用的正反面样本 PNG`);
  lines.push(`3. 本轮评审包：${idxPath.replace(/\\/g, '/')}`);
  if (boardFile) lines.push(`   - [board] ${boardFile.replace(/\\/g, '/')}`);
  for (const c of cutRows) {
    lines.push(`   - [cut t=${c.t.toFixed(2)}s ${c.label}] ${c.file.replace(/\\/g, '/')}`);
  }
  for (const s of segRows) {
    for (const f of s.frames) lines.push(`   - ${f.file.replace(/\\/g, '/')}`);
  }
  lines.push('');
  lines.push('执行纪律：');
  lines.push('- 默认每项从 3 分起评；给出 4 分或 5 分时，必须在表格末尾点名画面上具体是哪个元素做到了。');
  lines.push('- 每段必须与 docs/workflow/BAR.md 的反面样本做一次「更像哪一张」的成对比较。');
  lines.push('- 如果机器读数（lint-craft）报了 CRAFT-EMPTY / CRAFT-FLAT / CRAFT-FONT 等发现，必须在对应维度扣分并写进问题清单。');
  lines.push('- 切点连续性必检：逐张核验 cuts/*.png 切点前后帧，检查跨段母题/接力物位置与 post.zoom 是否出现单帧回弹跳变（有跳变须在第 6 维「连续性」扣分并列出切点时刻）。');
  lines.push('- 复审冻结纪律（第 2/3 轮适用）：上一轮已过线且源码未改动的段直接沿用原分，除非本轮发现跨切点连续性回归或被改动段波及；禁止为凑意见对已过线未改段重新挑刺，审查上限 3 轮。');
  lines.push('- 严格按 docs/workflow/CRAFT-RUBRIC.md 第三节的格式输出：① 成对比较 ② 逐段评分表 ③ 按时间码排序的几何级修改清单（叙事阻断优先列出）。');
  lines.push('```');
  lines.push('');
  lines.push('### 跨 CLI 外部独立评审提示（多 CLI / 独立媒体 harness 轨道）');
  lines.push('');
  lines.push('若配置了第二套外部 Agent CLI 与独立媒体 harness，按 `docs/workflow/INDEPENDENT-REVIEW.md` 先完成候选盲看并封存笔记后再提供本索引，产出 `independent-review.md` 与 `opening/review.json`。');
  lines.push('');
  // Opening capture finishes before the rest of the package; later frames/lints must not
  // leave apparently usable evidence from an earlier source revision.
  if (beforeSession !== openingContentSignature(ROOT, task, { renderer })) {
    invalidateOpeningEvidence(outDir);
    throw new Error('生成评审包期间源码/素材发生变化，请停止编辑后重跑review');
  }
  writeFileSync(idxPath, lines.join('\n') + '\n', 'utf8');
  log(`\n✓ 评审包已生成：${path.relative(ROOT, idxPath)}`);
  log('  下一步：派独立审查者按 index.md 模板看图打分（跨 CLI 外审请先按 docs/workflow/INDEPENDENT-REVIEW.md 盲看再给本索引）。');
}

export { cmdReview as run };
