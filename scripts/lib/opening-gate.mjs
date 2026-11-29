// @ts-check
import path from 'node:path';
import { loadTaskBrief } from './brief-context.mjs';
import { ROOT, taskOut } from './cli/paths.mjs';
import { normalizeOpeningOptions, openingContentSignature, openingPolicy, openingSourceSignature, openingTaskIdentity, openingTimelineWindow, readOpeningReview } from './opening.mjs';

/** Shared by check/review and BOTH video renderers. No browser, no writes. */
export async function checkOpeningGate(task, { root = ROOT, timeline, renderer = 'legacy', variant = '', style = '', samples = 'auto', shutter = .5, scale = 1, tol = null, fps = null, noaudio = false, requireOpening = false, strict = false, phase = 'check' } = {}) {
  const identity = openingTaskIdentity(root, task);
  let data = await loadTaskBrief(task, { root, timeline, requireOpening: requireOpening || strict || !identity.legacy });
  const hasContract = data.brief?.opening != null;
  if (hasContract && !requireOpening && !strict && identity.legacy) data = await loadTaskBrief(task, { root, timeline, requireOpening: true });
  const window = openingTimelineWindow(data.context?.timeline ?? timeline);
  const required = hasContract || !identity.legacy || requireOpening || strict;
  if (Array.isArray(data.context?.timeline ?? timeline) && !window.complete) (required ? data.errors : data.warnings).push({ code: 'OPENING-TIMELINE-GAP', seg: null, msg: '原片前三秒必须连续有画面，不能用--only或短证据略过时间线空档' });
  const options = normalizeOpeningOptions({ renderer, variant, style, samples, shutter, scale, tol, fps: fps ?? data.context?.fps, noaudio });
  if (required && (!Number.isFinite(options.fps) || options.fps <= 0)) data.errors.push({ code: 'OPENING-FPS-UNVERIFIED', seg: null, msg: '开头证据尚未绑定实际渲染帧率' });
  const contentSource = openingContentSignature(root, task, options);
  const source = openingSourceSignature(root, task, options);
  const reviewRoot = root === ROOT ? path.resolve(root, taskOut(task, 'review')) : path.join(root, 'out', task, variant, 'review');
  const payoffTime = data.opening?.events?.find(event => event.kind === 'payoff')?.time ?? null;
  const review = readOpeningReview(reviewRoot, source, { ...options, originalDuration: window.originalDuration, payoffTime });
  const policy = openingPolicy({ hasContract, legacy: identity.legacy, requireOpening, strict, phase, errors: data.errors, reviewStatus: review.status });
  const lines = [`开头0–3s · 分镜 ${data.errors.length ? '需修改' : data.exists ? '已校验（含未核验项见下）' : '未提供'} · 独立审查 ${review.status}`];
  for (const item of [...data.errors, ...data.warnings]) lines.push(`[${item.code}] ${item.seg ? item.seg + ': ' : ''}${item.msg}`);
  for (const reason of review.reasons ?? []) lines.push(reason);
  if (!hasContract) lines.push(identity.legacy ? '已登记存量任务缺少opening契约；默认仅报告，--require-opening/--strict启用新门' : '新任务必须提供opening契约；复制任务或删除opening不能降级为存量兼容');
  lines.push('视觉注意力/结构候选是辅助读数；开头有效性须独立审查，真实留存须发布后实测。');
  return { ...policy, ...data, source, contentSource, options, identity, originalDuration: window.originalDuration, review, lines, hasContract, ok: data.errors.length === 0, fail: policy.fail };
}

export async function assertOpeningForRender(task, options = {}) {
  const result = await checkOpeningGate(task, { ...options, phase: 'final' });
  for (const line of result.lines) console.log('  · ' + line);
  if (result.fail) throw new Error('开头交付门未通过：先 anim brief，再 anim review 并完成 opening/review.json 独立评分；草稿用 --draft。');
  return result;
}
