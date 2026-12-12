// @ts-check
/** Opening evidence and delivery policy. Measurements never imply audience retention. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { engineSig, fileHash, taskSig, sigOf, STAMP_FILE } from './render-stamp.mjs';
import { dependencyReader, taskLocalDeps } from './task-deps.mjs';
import { parseImports, stripComments } from './engine-graph.mjs';
import { resolveAudioTracks } from './cli/audio.mjs';

export const OPENING_CRITERIA = {
  clarity: { deadline: 1, label: '首秒辨认主体与异常' },
  curiosity: { deadline: 3, label: '前三秒产生具体未解问题' },
  impact: { deadline: 1, label: '首秒可读且有因果的视觉冲击' },
  promise: { deadline: 3, label: '继续看的收益与后文兑现相符' },
};
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function planOpeningSamples({ duration, fps, events = [] }) {
  if (!Number.isFinite(duration) || !Number.isFinite(fps) || !(duration > 0) || !(fps > 0) || !Number.isSafeInteger(Math.ceil(Math.min(3, duration) * fps))) throw new Error('opening evidence needs positive finite duration and fps');
  const window = Math.min(3, duration);
  const maxFrame = Math.max(0, Math.ceil(window * fps - 1e-7) - 1);
  // Fixed anchors are on/before their deadline; every still is inside the continuous clip.
  const frames = new Set([0, .25, .5, .75, 1, 1.5, 2, 2.5, 3].map(t => Math.min(maxFrame, Math.floor(t * fps + 1e-7))));
  for (const e of events) {
    if (!Number.isFinite(e?.time) || e.time < 0 || e.time > window) continue;
    const f = Math.round(e.time * fps);
    for (const delta of [-1, 0, 1]) frames.add(Math.max(0, Math.min(maxFrame, f + delta)));
  }
  return [...frames].sort((a, b) => a - b).map(frame => ({ frame, t: frame / fps }));
}

/** A promise needs a targeted visible payoff, not just the segment's 15/50/85% stills. */
export function planPayoffEvidence({ duration, fps, events = [] }) {
  const time = events.find(e => e?.kind === 'payoff')?.time;
  if (!Number.isFinite(time) || !Number.isFinite(duration) || !Number.isFinite(fps) || !(fps > 0) || !(duration > 0) || time < 0 || time >= duration) return null;
  const totalFrames = Math.ceil(duration * fps - 1e-7);
  if (!Number.isSafeInteger(totalFrames) || totalFrames <= 0) return null;
  const fromFrame = Math.max(0, Math.floor((time - .5) * fps + 1e-7));
  const endFrame = Math.min(totalFrames, Math.max(fromFrame + 1, Math.ceil((time + .75) * fps - 1e-7)));
  const frames = [...new Set([time - .25, time, time + .25].map(t => Math.min(endFrame - 1, Math.max(fromFrame, Math.round(t * fps)))))].sort((a, b) => a - b);
  return { time, fromFrame, frameCount: endFrame - fromFrame, from: fromFrame / fps, to: endFrame / fps, stills: frames.map(frame => ({ frame, t: frame / fps })) };
}

/** Authoritative opening window comes from the original film, never a rebased --only session. */
export function openingTimelineWindow(timeline) {
  if (!Array.isArray(timeline) || !timeline.length) return { originalDuration: null, duration: null, complete: false };
  const segments = timeline.map(s => ({ ...s, start: s.start ?? s.startSec, end: s.end ?? s.endSec }));
  if (segments.some(s => !Number.isFinite(s.start) || !Number.isFinite(s.end) || s.start < 0 || s.end <= s.start)) return { originalDuration: null, duration: null, complete: false };
  const originalDuration = Math.max(...segments.map(s => s.end));
  const duration = Math.min(3, originalDuration);
  let covered = 0;
  for (const segment of segments.slice().sort((a, b) => a.start - b.start)) {
    if (segment.start >= duration) break;
    if (segment.start > covered + 1e-6) return { originalDuration, duration, complete: false };
    covered = Math.max(covered, segment.end);
  }
  return { originalDuration, duration, complete: covered >= duration - 1e-6 };
}

/** --only rebases time: it must preserve all original first-three-second participants and coverage. */
export function openingInSelection(only, originalTimeline) {
  const window = openingTimelineWindow(originalTimeline);
  if (!window.complete) return false;
  if (!only) return true;
  const selected = new Set(String(only).split(',').map(s => s.trim()));
  return originalTimeline.filter(s => (s.start ?? s.startSec) < window.duration).every(s => selected.has(String(s.id)));
}

function filesIn(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (['node_modules', '.git', 'out', '.cache', 'dist'].includes(e.name)) return [];
    if (e.name === STAMP_FILE || e.name === 'STATE.md') return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? filesIn(p) : [p];
  });
}
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const within = (dir, file) => { const rel = path.relative(dir, file); return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel); };
const SOURCE = /[.](?:[cm]?js|tsx?|jsx|json|css|html)$/i;
const ASSET = /[.](?:png|jpe?g|svg|webp|gif|avif|ico|glb|gltf|bin|mp3|wav|ogg|m4a|flac|mp4|webm|woff2?|ttf|otf)$/i;

/** Equivalent CLI/default spellings must bind the same render; irrelevant options never enter it. */
export function normalizeOpeningOptions(options = {}) {
  return { renderer: options.renderer ?? 'legacy', variant: options.variant ?? '', style: options.style ?? '',
    samples: String(options.samples ?? 'auto'), shutter: Number(options.shutter ?? .5), scale: Number(options.scale ?? 1),
    tol: options.tol == null ? null : Number(options.tol), fps: options.fps == null ? null : Number(options.fps), noaudio: options.noaudio === true };
}

/** Frozen migration allowlist: a copied/new task ID never inherits compatibility by deleting opening. */
export function openingTaskIdentity(root, task) {
  try {
    const file = path.join(root, 'scripts', 'lib', 'opening-legacy-tasks.json');
    const data = JSON.parse(readFileSync(file, 'utf8'));
    if (data?.schema !== 'anim.opening-legacy/1' || !Array.isArray(data.tasks) || data.tasks.some(t => typeof t !== 'string' || !t.trim()) || new Set(data.tasks).size !== data.tasks.length) return { legacy: false, reason: '存量任务清单格式不合法，不能申请兼容' };
    return { legacy: data.tasks.includes(task), reason: data.tasks.includes(task) ? '已登记存量任务' : '未登记为存量的新任务' };
  } catch { return { legacy: false, reason: '没有有效存量任务清单，按新任务验收' }; }
}

/** Trace local literal asset references without importing Vite task modules or scanning other tasks. */
function openingDependencies(root, task, localDeps, reader) {
  const repo = path.resolve(root), taskDir = path.join(repo, 'tasks', task);
  const files = new Set(filesIn(taskDir));
  const shared = localDeps.map(rel => path.join(repo, ...rel.split('/')));
  // Computed filenames in a shared helper can select its companion binary assets.
  for (const file of shared) {
    files.add(file);
    // Only immediate companions: a helper in tasks/_shared must not scan unrelated films.
    for (const entry of readdirSync(path.dirname(file), { withFileTypes: true })) if (entry.isFile() && ASSET.test(entry.name)) files.add(path.join(path.dirname(file), entry.name));
  }
  const pending = [...files].filter(f => SOURCE.test(f)), seen = new Set();
  while (pending.length) {
    const file = pending.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    let code; try { code = stripComments(reader.read(file)); } catch { continue; }
    const literals = [...code.matchAll(/['"`]([^'"`\r\n]+)['"`]/g)].map(m => m[1]);
    for (const spec of new Set([...parseImports(code).paths, ...literals])) {
      if (!/^(?:[.][.]?\/|\/)/.test(spec) || /[$]\{/.test(spec)) continue;
      const localSpec = spec.replace(/[?#].*$/, '');
      const candidate = localSpec.startsWith('/') ? path.resolve(repo, 'public', '.' + localSpec) : path.resolve(path.dirname(file), localSpec);
      if (!within(repo, candidate)) continue;
      const resolved = reader.resolve(file, localSpec) ?? candidate;
      if (seen.has(resolved) || !within(repo, resolved)) continue;
      try {
        const stat = statSync(resolved);
        if (stat.isDirectory()) { for (const asset of filesIn(resolved)) files.add(asset); continue; }
        if (!stat.isFile()) continue;
      } catch { files.add(resolved); continue; }
      files.add(resolved);
      if (SOURCE.test(resolved) && !seen.has(resolved)) pending.push(resolved);
    }
  }
  const tracks = resolveAudioTracks(task, repo);
  for (const file of [tracks.music, tracks.vo, tracks.mix, tracks.analysisSource, tracks.packaging]) if (file) files.add(file);
  return [...files];
}

/** Content-only guard can be taken before evaluating config or opening a browser. */
export function openingContentSignature(root, task, { renderer = 'legacy', hashFile = fileHash } = {}) {
  // 一次签名里，场景和素材共用同一份跨任务依赖。下次检查重新遍历，能发现新增的 import。
  const reader = dependencyReader();
  const localDeps = taskLocalDeps(root, task, reader);
  const assets = [...openingDependencies(root, task, localDeps, reader), ...filesIn(path.join(root, 'public'))];
  const remotion = renderer === 'remotion'
    ? filesIn(path.join(root, 'packages', 'remotion')).filter(f => /[.](tsx?|jsx?|mjs|json|css)$/.test(f)) : [];
  return hash({ task: taskSig(root, task, hashFile, localDeps), engine: engineSig(root, hashFile), assets: sigOf(root, assets, hashFile),
    remotion: sigOf(root, remotion, hashFile), runtime: sigOf(root, ['package.json', 'package-lock.json'].map(file => path.join(root, file)), hashFile),
    pipeline: sigOf(root, ['scripts/cmd/review.mjs', 'scripts/cmd/video.mjs', 'scripts/lib/opening.mjs',
      'scripts/lib/opening-gate.mjs', 'scripts/lib/opening-evidence.mjs', 'scripts/lib/review-frame.mjs',
      'scripts/lib/render-output.mjs', 'scripts/lib/cli/session.mjs', 'scripts/lib/cli/private-vite.mjs', 'scripts/lib/cli/media.mjs', 'scripts/lib/cli/sources.mjs',
      'scripts/lib/cli/audio.mjs', 'scripts/lib/cli/renderer.mjs', 'scripts/lib/cli/gates.mjs',
      ...(renderer === 'remotion' ? ['scripts/lib/cli/remotion.mjs', 'scripts/lib/cli/remotion-api.mjs'] : []),
    ].map(file => path.join(root, file)), hashFile),
    migrationPolicy: hashFile(path.join(root, 'scripts', 'lib', 'opening-legacy-tasks.json')) });
}

/** Bind review to task assets, shared engine, renderer and presentation options. */
export function openingSourceSignature(root, task, options = {}) {
  const normalized = normalizeOpeningOptions(options);
  return hash({ content: openingContentSignature(root, task, normalized), options: normalized });
}

export function evidenceDigest(manifest) {
  if (!isObject(manifest)) return '';
  const { digest, createdAt, ...payload } = manifest;
  return hash(payload);
}

export function openingReviewTemplate(manifest) {
  return { version: 1, evidence: manifest.digest, reviewer: '', watched: false, verdict: 'pending',
    ratings: Object.fromEntries(Object.keys(OPENING_CRITERIA).map(k => [k, { score: null, at: null, evidence: '' }])),
    payoff: { watched: false, at: null, evidence: '' }, issues: [] };
}

function manifestProblems(manifest, expected = {}) {
  if (!isObject(manifest)) return ['开头证据清单必须为对象'];
  const m = manifest, reasons = [];
  if (m.version !== 1 || typeof m.source !== 'string' || !m.source.trim() || !['legacy', 'remotion'].includes(m.renderer) || typeof m.variant !== 'string' || typeof m.style !== 'string') reasons.push('开头证据版本、来源或渲染上下文不完整');
  if (!Number.isFinite(m.duration) || m.duration <= 0 || m.duration > 3 || !Number.isFinite(m.fps) || m.fps <= 0 || !Number.isSafeInteger(Math.ceil(m.duration * m.fps))) reasons.push('开头证据须有0–3秒内的正有限时长与帧率');
  if (!Number.isFinite(m.originalDuration) || m.originalDuration <= 0 || Math.abs(m.duration - Math.min(3, m.originalDuration)) > 1e-7 || (expected.originalDuration != null && Math.abs(m.originalDuration - expected.originalDuration) > 1e-7)) reasons.push('开头证据必须完整覆盖原片前三秒（短片覆盖全长），不能使用--only缩短后的时长');
  if (typeof m.noaudio !== 'boolean' || (m.noaudio && m.clip?.audio === true) || (expected.fps != null && Math.abs(m.fps - expected.fps) > 1e-7) || (expected.noaudio != null && m.noaudio !== expected.noaudio)) reasons.push('开头证据帧率或音频开关与实际导出不符');
  const sample = String(m.samples ?? '');
  if (!(sample === 'auto' || /^[1-9][0-9]*$/.test(sample)) || !Number.isFinite(m.scale) || m.scale <= 0 || !Number.isFinite(m.shutter) || m.shutter < 0 || !('tol' in m) || (m.tol !== null && (!Number.isFinite(m.tol) || m.tol <= 0))) reasons.push('开头证据采样或缩放参数不合法');
  const validArtifact = a => isObject(a) && typeof a.file === 'string' && a.file.length > 0 && !path.isAbsolute(a.file) && !/[:\\]/.test(a.file) && a.file.split('/').every(p => p && p !== '.' && p !== '..') && typeof a.hash === 'string' && /^[a-f0-9]{16,64}$/.test(a.hash);
  if (!validArtifact(m.clip) || !Number.isSafeInteger(m.clip.frames) || m.clip.frames <= 0 || typeof m.clip.audio !== 'boolean' || m.clip.frames !== Math.max(1, Math.ceil(m.duration * m.fps - 1e-7))) reasons.push('缺少完整连续开头短片或连续帧数不符');
  if (!Array.isArray(m.frames) || !m.frames.length) reasons.push('缺少固定时间帧');
  else {
    const frames = new Set(), names = new Set();
    let previous = -1;
    for (const frame of m.frames) {
      if (!validArtifact(frame) || !Number.isSafeInteger(frame.frame) || frame.frame < 0 || frame.frame <= previous || !Number.isFinite(frame.t) || frame.t < 0 || frame.t >= m.duration || Math.abs(frame.t - frame.frame / m.fps) > 1e-7 || frames.has(frame.frame) || names.has(frame.file) || frame.file === m.clip?.file) { reasons.push('固定帧编号、时间、文件或哈希不合法'); break; }
      frames.add(frame.frame); names.add(frame.file); previous = frame.frame;
    }
    if (!reasons.length && planOpeningSamples({ duration: m.duration, fps: m.fps }).some(p => !frames.has(p.frame))) reasons.push('缺少前三秒必需固定时间帧');
  }
  const payoff = m.payoff;
  const openingFrames = Array.isArray(m.frames) ? m.frames : [];
  const plan = planPayoffEvidence({ duration: m.originalDuration, fps: m.fps, events: [{ kind: 'payoff', time: payoff?.time }] });
  if (!isObject(payoff) || !plan || !Number.isFinite(payoff.from) || !Number.isFinite(payoff.to) || Math.abs(payoff.from - plan.from) > 1e-7 || Math.abs(payoff.to - plan.to) > 1e-7 || (expected.payoffTime != null && Math.abs(payoff.time - expected.payoffTime) > 1e-7)) reasons.push('缺少与原片实际兑现时刻绑定的定点证据');
  else {
    if (!validArtifact(payoff.clip) || payoff.clip.frames !== plan.frameCount || payoff.clip.audio !== m.clip?.audio || payoff.clip.file === m.clip?.file || openingFrames.some(f => f?.file === payoff.clip?.file)) reasons.push('兑现连续短片缺失或范围、音轨不符');
    if (!Array.isArray(payoff.frames) || payoff.frames.length !== plan.stills.length || payoff.frames.some((frame, i) => !validArtifact(frame) || frame.frame !== plan.stills[i]?.frame || !Number.isFinite(frame.t) || Math.abs(frame.t - plan.stills[i]?.t) > 1e-7 || frame.file === payoff.clip?.file || frame.file === m.clip?.file || openingFrames.some(f => f?.file === frame.file) || payoff.frames.slice(0, i).some(f => f?.file === frame.file))) reasons.push('兑现事件前后固定帧缺失或时刻、文件不符');
  }
  if (typeof m.digest !== 'string' || !/^[a-f0-9]{64}$/.test(m.digest)) reasons.push('开头证据签名不合法');
  return reasons;
}

export function evaluateOpeningReview(review, manifest, expected = {}) {
  const reasons = [];
  const incomplete = manifestProblems(manifest, expected);
  if (incomplete.length) return { status: 'incomplete', reasons: incomplete };
  if (!review || (isObject(review) && review.verdict === 'pending')) return { status: 'pending', reasons: ['独立开头审查尚未完成'] };
  if (!isObject(review)) return { status: 'invalid', reasons: ['开头评分必须为对象'] };
  if (review.version !== 1 || review.evidence !== manifest.digest || manifest.digest !== evidenceDigest(manifest)) {
    return { status: 'stale', reasons: ['评分与当前证据签名不一致'] };
  }
  if (typeof review.reviewer !== 'string' || !review.reviewer.trim() || review.watched !== true) reasons.push('审查者须具名并确认已看连续开头短片');
  for (const [key, criterion] of Object.entries(OPENING_CRITERIA)) {
    const rating = isObject(review.ratings) && isObject(review.ratings[key]) ? review.ratings[key] : null;
    if (!Number.isInteger(rating?.score) || rating.score < 4 || rating.score > 5) reasons.push(`${criterion.label}须为4–5分`);
    if (typeof rating?.evidence !== 'string' || !rating.evidence.trim()) reasons.push(`${criterion.label}缺少画面依据`);
    const lastVisibleTime = Math.min(criterion.deadline, (manifest.clip.frames - 1) / manifest.fps);
    if (!Number.isFinite(rating?.at) || rating.at < 0 || rating.at > lastVisibleTime) reasons.push(`${criterion.label}证据时间须在已采集画面0–${lastVisibleTime}s内`);
  }
  if (!isObject(review.payoff) || review.payoff.watched !== true || !Number.isFinite(review.payoff.at) || review.payoff.at < manifest.payoff.from || review.payoff.at >= manifest.payoff.to || typeof review.payoff.evidence !== 'string' || !review.payoff.evidence.trim()) reasons.push('须实际观看兑现短片，并填写片段内时间及与开头同一问题的可见兑现依据');
  if (review.verdict !== 'pass') reasons.push('审查者尚未给出pass结论');
  if (!Array.isArray(review.issues) || review.issues.length) reasons.push('开头问题清单必须清零后重新审查');
  return { status: reasons.length ? 'revise' : 'passed', reasons };
}

/** Only frozen known legacy IDs keep warning semantics; unknown/new IDs always gate delivery. */
export function openingPolicy({ hasContract = false, legacy = false, requireOpening = false, strict = false, phase = 'check', errors = [], reviewStatus = 'missing' }) {
  const required = hasContract || !legacy || requireOpening || strict;
  const reviewRequired = phase === 'final' ? required : phase === 'check' && strict;
  return { required, reviewRequired, fail: (required && errors.length > 0) || (reviewRequired && reviewStatus !== 'passed') };
}

/** Find latest matching evidence. Never fall back to an older pass after a new failed review. */
export function readOpeningReview(reviewRoot, source, { renderer = 'legacy', variant = '', style = '', originalDuration = null, fps = null, noaudio = null, payoffTime = null } = {}) {
  if (!existsSync(reviewRoot)) return { status: 'missing', reasons: ['尚无开头评审包'] };
  const rounds = readdirSync(reviewRoot, { withFileTypes: true }).filter(e => e.isDirectory() && /^round-[0-9]+$/.test(e.name))
    .sort((a, b) => Number(b.name.slice(6)) - Number(a.name.slice(6)));
  for (const round of rounds) {
    const dir = path.join(reviewRoot, round.name, 'opening');
    if (!existsSync(dir)) continue;
    const file = path.join(dir, 'evidence.json');
    let context = null;
    const contextFile = path.join(dir, 'context.json');
    if (existsSync(contextFile)) {
      try { context = JSON.parse(readFileSync(contextFile, 'utf8')); } catch { return { status: 'invalid', reasons: ['开头渲染上下文JSON损坏'], dir }; }
      if (!isObject(context) || typeof context.renderer !== 'string' || typeof context.variant !== 'string' || typeof context.style !== 'string') return { status: 'invalid', reasons: ['开头渲染上下文不完整'], dir };
      if (context.renderer !== renderer || context.variant !== variant || context.style !== style) continue;
    }
    // A newer incomplete capture is evidence of a failed round, never permission to reuse old pass.
    if (!existsSync(file)) return { status: 'incomplete', reasons: ['最新一轮开头证据未完成，需重跑review'], dir };
    let m;
    try { m = JSON.parse(readFileSync(file, 'utf8')); } catch { return { status: 'invalid', reasons: ['开头证据JSON损坏'], dir }; }
    if (!isObject(m)) return { status: 'invalid', reasons: ['开头证据清单必须为对象'], dir };
    if (m.renderer !== renderer || (m.variant ?? '') !== variant || (m.style ?? '') !== style) {
      if (context) return { status: 'invalid', reasons: ['开头证据与本轮渲染上下文不符'], dir };
      continue;
    }
    const problems = manifestProblems(m, { originalDuration, fps, noaudio, payoffTime });
    if (problems.length) return { status: 'incomplete', reasons: problems, dir };
    if (context && context.source !== m.source) return { status: 'stale', reasons: ['开头证据与本轮来源签名不符'], dir };
    if (context && hash(normalizeOpeningOptions(context)) !== hash(normalizeOpeningOptions(m))) return { status: 'stale', reasons: ['开头证据与本轮渲染参数不符'], dir };
    if (m.digest !== evidenceDigest(m)) return { status: 'stale', reasons: ['开头证据签名不一致'], dir };
    if (m.source !== source) return { status: 'stale', reasons: ['源码、素材或渲染配置已变更，需重跑review'], dir };
    const artifacts = [...(m.frames ?? []), m.clip, ...(m.payoff?.frames ?? []), m.payoff?.clip].filter(Boolean);
    if (artifacts.some(a => !a.file || fileHash(path.join(dir, a.file)) !== a.hash || a.hash === 'missing')) return { status: 'stale', reasons: ['开头证据缺失或内容变更'], dir };
    let review = null;
    try { review = JSON.parse(readFileSync(path.join(dir, 'review.json'), 'utf8')); } catch { /* pending, never pass */ }
    return { ...evaluateOpeningReview(review, m), dir, manifest: m };
  }
  return { status: 'missing', reasons: ['没有此渲染器/变体的开头评审包'] };
}
