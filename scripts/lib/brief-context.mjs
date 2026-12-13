// @ts-check
/** Node-only 分镜上下文。只读文件、复用任务求值，不开 Chrome、不生成配音、不写任务。 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeNarration } from '../../src/core/narration.js';
import { evaluateTask, normalizeAudio } from '../../packages/remotion/task-eval.mjs';
import { compileTheater } from '../../packages/remotion/theater/compiler/compile.mjs';
import { ROOT } from './cli/paths.mjs';
import { lintBrief } from './brief-lint.mjs';
import { parseConfigTextFallback } from './remotion-registry.mjs';
import { blankJsComments } from './js-source.mjs';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const importFile = (file) => import(`${pathToFileURL(file).href}?m=${statSync(file).mtimeMs}`);

/**
 * @param {string} task
 * @param {{root?:string,timeline?:any[]|null,requireOpening?:boolean}} [opts]
 * @returns {Promise<{timeline:any[]|null,cues:{id:string,segment:string,at:number}[]|null,fps:number|null,requireOpening:boolean,diagnostics:any[]}>}
 */
export async function loadBriefContext(task, opts = {}) {
  const dir = path.join(opts.root ?? ROOT, 'tasks', task);
  const diagnostics = [];
  let timeline = Array.isArray(opts.timeline) && opts.timeline.length ? opts.timeline : null;
  let mod = null, spec = null, narration = null, timing = null;
  let fps = null;
  const cfgPath = path.join(dir, 'task.config.mjs');
  // 有调用方给的实际时间线时，不再 import 场景模块；避免 --only 和变体被基础配置覆盖。
  if (!timeline && existsSync(cfgPath)) {
    try { mod = await importFile(cfgPath); spec = mod.default ?? mod.config ?? mod; }
    catch (e) { diagnostics.push({ code: 'BRIEF-CONTEXT-CONFIG', seg: null, msg: `配置导入失败，实际时间线未校验：${e.message}` }); }
  } else if (timeline && existsSync(cfgPath)) {
    // 只提取旁白路径，不执行场景模块，也不拿基础配置时间线覆盖 renderer 的结果。
    spec = parseConfigTextFallback(readFileSync(cfgPath, 'utf8'));
    const code = blankJsComments(readFileSync(cfgPath, 'utf8'));
    const literal = /(?:^|[,{\s])fps\s*:\s*([0-9]+(?:[.][0-9]+)?)(?=\s*[,}])/.exec(code);
    // Renderer callers pass the evaluated fps; only use a literal/default as the standalone fallback.
    fps = literal ? Number(literal[1]) : /\bfps\s*:/.test(code) ? null : 60;
  }
  if (mod) fps = Number(spec?.fps ?? 60);
  const narrationPath = typeof spec?.narration === 'string'
    ? path.resolve(dir, spec.narration) : path.join(dir, 'audio', 'narration.json');
  if (spec?.narration && typeof spec.narration === 'object') narration = spec.narration;
  else if (existsSync(narrationPath)) {
    try { narration = json(narrationPath); }
    catch (e) { diagnostics.push({ code: 'BRIEF-CONTEXT-CUES', seg: null, msg: `旁白 cue 表读取失败：${e.message}` }); }
  }
  for (const filename of ['timing.mjs', 'timing.json']) {
    const file = path.join(dir, 'audio', filename);
    if (!existsSync(file)) continue;
    try { const m = filename.endsWith('.mjs') ? await importFile(file) : json(file); timing = m.default ?? m; }
    catch (e) { diagnostics.push({ code: 'BRIEF-CONTEXT-CUES', seg: null, msg: `audio/${filename} 读取失败：${e.message}` }); }
    break;
  }
  if (!timeline && mod) {
    try {
      if (spec?.engine === 'theater') {
        const compiled = compileTheater(spec);
        fps = compiled.fps;
        timeline = compiled.segments.map((s) => ({ ...s, start: s.startSec ?? s.startFrame / compiled.fps, end: s.endSec ?? s.endFrame / compiled.fps }));
      } else {
        const audio = normalizeAudio(spec?.audio);
        const candidates = [spec?.analysis];
        if (audio.analysis) {
          candidates.push(audio.analysis.replace(/\.[^./\\]+$/, '.analysis.json'));
          candidates.push(path.join('audio', path.basename(audio.analysis).replace(/\.[^./\\]+$/, '.analysis.json')));
        }
        const af = candidates.filter((f) => typeof f === 'string').map((f) => path.resolve(dir, f)).find(existsSync);
        const analysis = af ? json(af) : null;
        const evaluated = evaluateTask(task, mod, { narrationData: makeNarration(narration), music: analysis });
        fps = evaluated.fps;
        timeline = evaluated.segments.map((s) => ({ ...s, start: s.startSec ?? s.startFrame / evaluated.fps, end: s.endSec ?? s.endFrame / evaluated.fps }));
      }
    } catch (e) { diagnostics.push({ code: 'BRIEF-CONTEXT-TIMELINE', seg: null, msg: `实际时间线求值失败，未验证时序：${e.message}` }); }
  }
  if (!timeline) diagnostics.push({ code: 'BRIEF-TIMELINE-UNVERIFIED', seg: null, msg: '尚无可求值的实际时间线；当前只验证分镜声明，不能当成交付时序通过' });

  const cues = narration || timing ? [] : null;
  const cueKeys = new Set();
  const add = (id, segment, at) => {
    if (typeof id !== 'string' || !id.trim() || !segment || typeof at !== 'number' || !Number.isFinite(at)) return;
    const key = JSON.stringify([id, segment, at]);
    if (!cueKeys.has(key)) { cues.push({ id, segment, at }); cueKeys.add(key); }
  };
  const timingScenes = Array.isArray(timing?.scenes) ? timing.scenes : [];
  for (const scene of timingScenes) {
    for (const [i, line] of (Array.isArray(scene.lines) ? scene.lines : []).entries()) {
      const actual = timeline?.find((s) => s.id === scene.id);
      const baseStart = actual ? (actual.start ?? actual.startSec) : scene.start;
      const absolute = typeof line.start === 'number' ? line.start
        : (typeof scene.start === 'number' && typeof line.offset === 'number' ? scene.start + line.offset : null);
      const local = typeof absolute === 'number' && typeof baseStart === 'number' ? absolute - baseStart : null;
      add(`${scene.id}:line-${i + 1}`, scene.id, local);
      add(line.id ?? line.cueId, scene.id, local);
    }
  }
  const ownership = timeline ?? timingScenes.map((s) => ({ id: s.id, start: s.start, end: s.start + s.slot }));
  const ordered = ownership.slice().sort((a, b) => (b.start ?? b.startSec) - (a.start ?? a.startSec));
  const lines = Array.isArray(narration) ? narration : narration?.lines;
  for (const [i, line] of (Array.isArray(lines) ? lines : []).entries()) {
    const t = typeof line.start === 'number' ? line.start : line.words?.[0]?.start;
    const segment = ordered.find((s) => t >= (s.start ?? s.startSec) && t < (s.end ?? s.endSec));
    if (segment) add(String(line.id ?? `L${i + 1}`), segment.id, t - (segment.start ?? segment.startSec));
  }
  return { timeline, cues, fps: Number.isFinite(fps) && fps > 0 ? fps : null, requireOpening: !!opts.requireOpening, diagnostics };
}

/**
 * 统一读取与校验入口；不存在或加载失败也返回结构化结果，交付方决定兼容/strict 策略。
 * @param {string} task
 * @param {{root?:string,timeline?:any[]|null,requireOpening?:boolean}} [opts]
 */
export async function loadTaskBrief(task, opts = {}) {
  const file = path.join(opts.root ?? ROOT, 'tasks', task, 'brief.mjs');
  const base = { task, path: file, exists: existsSync(file), brief: null, context: null };
  if (!base.exists) return { ...base, ok: false, errors: [{ code: 'BRIEF-MISSING', seg: null, msg: '没有 brief.mjs，开头契约与分镜尚未验证' }], warnings: [], stats: null, opening: { status: 'missing', events: [] } };
  let brief;
  try { const m = await importFile(file); brief = m.default ?? m.brief ?? m; }
  catch (e) { return { ...base, ok: false, errors: [{ code: 'BRIEF-LOAD', seg: null, msg: `brief.mjs 导入失败：${e.message}` }], warnings: [], stats: null, opening: { status: 'invalid', events: [] } }; }
  // 预生产无实际 renderer 时间线时保留未验证提示；新版契约一旦进入实际渲染验收就不能跳过。
  const requireOpening = !!opts.requireOpening || (brief?.opening != null && Array.isArray(opts.timeline) && opts.timeline.length > 0);
  const context = await loadBriefContext(task, { ...opts, requireOpening });
  const res = lintBrief(brief, context);
  (requireOpening ? res.errors : res.warnings).push(...context.diagnostics);
  return { ...base, brief, context, ...res, ok: res.errors.length === 0 };
}
