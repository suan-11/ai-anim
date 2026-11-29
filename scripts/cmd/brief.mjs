// @ts-check
import { existsSync } from "node:fs";
import path from "node:path";
import { flag } from "../lib/cli/args.mjs";
import { log, warn } from "../lib/cli/log.mjs";
import { ROOT, pickTask } from "../lib/cli/paths.mjs";
import { loadTaskBrief } from "../lib/brief-context.mjs";

/**
 * `anim brief <任务> [--json] [--require-opening]` —— 分镜与实际时间线/cue 对照。
 */
async function cmdBrief() {
  const task = pickTask();
  const asJson = flag('json');
  const briefPath = path.join(ROOT, 'tasks', task, 'brief.mjs');
  if (!existsSync(briefPath)) {
    const msg = `找不到 ${path.relative(ROOT, briefPath)} —— 请先编写结构化分镜（可用 anim new 创建模板）`;
    if (asJson) {
      log(JSON.stringify({ task, ok: false, errors: [{ code: 'BRIEF-MISSING', seg: null, msg }], warnings: [] }, null, 2));
    } else {
      warn(`✗ ${msg}`);
    }
    process.exitCode = 1;
    return;
  }

  const loaded = await loadTaskBrief(task, { requireOpening: flag('require-opening') || flag('strict') });
  const { brief, context, ...res } = loaded;
  const ok = res.errors.length === 0;

  if (asJson) {
    log(JSON.stringify({ task, ok, ...res }, null, 2));
    if (!ok) process.exitCode = 1;
    return;
  }

  log(`分镜校验：${task}`);
  if (!res.stats) {
    for (const e of res.errors) log(`  ✗ [${e.code}] ${e.msg}`);
    process.exitCode = 1;
    return;
  }
  log(`  · 立意：${brief?.logline ?? '—'}（${brief?.duration ?? '?'}s · 风格 ${brief?.style?.name ?? '?'}）`);
  log(`  · 世界：背景=${brief?.world?.background ?? '—'} | 摄影机=${brief?.world?.camera ?? '—'} | 母题=${brief?.world?.motif ?? '—'}`);
  log(`  · 分段：共 ${res.stats.totalSegs} 段（手写 ${res.stats.customSegs} · 模板 ${res.stats.templateSegs}，模板占比 ${(res.stats.templateRatio * 100).toFixed(0)}%）`);
  log(`  · 开头契约：${res.opening?.status ?? 'unverified'}（声明与时序校验；叙事效果仍需独立审查）`);
  log('');
  const segs = Array.isArray(brief?.segments) ? brief.segments : [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i] ?? {};
    const b = s.build === 'custom' ? 'custom' : (s.build?.shot ? `tpl:${s.build.shot}` : '?');
    const os = Array.isArray(s.onscreen) ? s.onscreen.join(' / ') : '—';
    log(`  ${String(i + 1).padStart(2)}. [${s.role ?? '?'}] ${String(s.id ?? '?').padEnd(12)} (${b})  主角=${s.hero ?? '?'}  接力→${s.relayTo || '—'}  屏字=[${os}]`);
  }

  if (res.warnings.length) {
    log('\n提示：');
    for (const w of res.warnings) log(`  ⚠ [${w.code}]${w.seg ? ` (${w.seg})` : ''} ${w.msg}`);
  }
  if (!ok) {
    log('\n不合格项：');
    for (const e of res.errors) log(`  ✗ [${e.code}]${e.seg ? ` (${e.seg})` : ''} ${e.msg}`);
    log(`\n✗ 分镜校验未通过（${res.errors.length} 条错误）—— 请先改完再写场景代码`);
    process.exitCode = 1;
  } else {
    log(res.warnings.length
      ? '\n✓ 分镜声明无错误；仍有未验证/待补项，不能当成交付通过。可先手写 3 个风格帧段（hook / mechanism / close）'
      : '\n✓ 分镜与开头时序校验通过 —— 可以开始手写 3 个风格帧段（hook / mechanism / close）；效果需看渲染后评分');
  }
}

export { cmdBrief as run };
