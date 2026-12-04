#!/usr/bin/env node
/**
 * tools/pipeline/batch.mjs —— 提示词批量出片（SDXL 底图 + MiniMax H3 视频 → reel + ai-anim 任务）
 *
 * 设计约束（AGENTS.md）：
 *   · 零依赖，只用 Node 内置模块；Windows 路径一律走 node:path。
 *   · seed 只来自 job（缺省用 id 的稳定哈希）—— 产物必须可复现。
 *   · 只往 assets/comfy/<name>/、tasks/<task>/、assets/manifest.json 里写，别的一概不动。
 *
 * 用法：
 *   node tools/pipeline/batch.mjs run    <job.mjs|job.json> [--only a,b] [--stage images|videos|all] [--force] [--dry-run]
 *   node tools/pipeline/batch.mjs status <job.mjs|job.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const FIXTURES = path.join(ROOT, 'tools', 'mcp', 'comfyui', 'fixtures');
const OUT_ROOT = path.join(ROOT, 'assets', 'comfy');
const MANIFEST = path.join(ROOT, 'assets', 'manifest.json');
const COMFY = process.env.COMFYUI_URL ?? 'http://127.0.0.1:8188';
const COMFY_OUT = process.env.COMFYUI_OUTPUT ?? 'C:\\AI\\ComfyUI\\output';

const IMAGE_TIMEOUT = 900e3;
const VIDEO_TIMEOUT = 3600e3;

const log = (...a) => console.log(...a);
const fail = (msg) => { console.error('✗ ' + msg); process.exit(1); };

// ---------------------------------------------------------------- job / args

async function loadJob(file) {
  const abs = path.resolve(process.cwd(), file);
  if (!fs.existsSync(abs)) fail('找不到 job 文件：' + abs);
  if (abs.endsWith('.mjs') || abs.endsWith('.js')) return (await import(pathToFileURL(abs).href)).default;
  return JSON.parse(fs.readFileSync(abs, 'utf8'));
}

function parseArgs(argv) {
  const out = { cmd: argv[0], job: argv[1], only: null, stage: 'all', force: false, dry: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--only') out.only = (argv[++i] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--stage') out.stage = argv[++i];
    else if (a === '--force') out.force = true;
    else if (a === '--dry-run') out.dry = true;
    else fail('不认识的参数：' + a);
  }
  return out;
}

/** id → 稳定 seed（FNV-1a），保证同 id 每次都一样 */
function seedOf(clip) {
  if (Number.isFinite(clip.seed)) return clip.seed >>> 0;
  let h = 2166136261;
  for (const ch of String(clip.id)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------------------------------------------------------------- comfy I/O

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

async function comfyApi(p, body) {
  let res;
  try {
    res = await fetch(COMFY + p, body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
      : {});
  } catch {
    fail('ComfyUI 未运行（' + COMFY + '）——先启动 ComfyUI 再来。');
  }
  const text = await res.text();
  if (!res.ok) fail('ComfyUI ' + p + ' → HTTP ' + res.status + '：' + text.slice(0, 400));
  return text ? JSON.parse(text) : {};
}

async function submit(graph) {
  const body = await comfyApi('/prompt', { prompt: graph, client_id: 'aianim-batch' });
  const errs = body.node_errors ?? {};
  if (Object.keys(errs).length) fail('ComfyUI 拒绝了这张图：' + JSON.stringify(errs).slice(0, 600));
  return body.prompt_id;
}

async function waitFor(promptId, timeoutMs, label) {
  const t0 = Date.now();
  let last = 0;
  for (;;) {
    const hist = await comfyApi('/history/' + promptId);
    const entry = hist[promptId];
    if (entry) {
      const st = entry.status?.status_str;
      if (st !== 'success') fail(label + ' 执行失败：' + JSON.stringify(entry.status).slice(0, 600));
      return { outputs: entry.outputs ?? {}, wall: (Date.now() - t0) / 1000 };
    }
    const el = Date.now() - t0;
    if (el > timeoutMs) fail(label + ' 超时（' + Math.round(timeoutMs / 1000) + 's）');
    if (el - last > 20000) { last = el; log('    … ' + label + ' ' + Math.round(el / 1000) + 's'); }
    await new Promise((r) => setTimeout(r, 2000));
  }
}

/** 从 history outputs 里挑第一个产物（图或视频），返回绝对路径 */
function firstArtifact(outputs) {
  for (const node of Object.values(outputs)) {
    const items = node?.images;
    if (!Array.isArray(items) || !items.length) continue;
    const it = items[0];
    const abs = path.join(COMFY_OUT, it.subfolder ?? '', it.filename);
    if (fs.existsSync(abs)) return { abs, meta: it.metadata ?? {} };
  }
  return null;
}

// ---------------------------------------------------------------- graph patch

function imageGraph(job, clip) {
  const g = readJson(path.join(FIXTURES, 'sdxl_t2i.api.json'));
  g['10'].inputs.text = clip.prompt;
  g['11'].inputs.text = job.image?.negative ?? 'text, watermark, blurry';
  g['12'].inputs.seed = seedOf(clip);
  g['12'].inputs.steps = job.image?.steps ?? 26;
  g['12'].inputs.cfg = job.image?.cfg ?? 6.5;
  g['13'].inputs.width = job.image?.width ?? 1344;
  g['13'].inputs.height = job.image?.height ?? 768;
  g['13'].inputs.batch_size = 1;
  g['7'].inputs.filename_prefix = 'batch/' + job.name + '/' + clip.id;
  return g;
}

function videoGraph(job, clip) {
  const g = readJson(path.join(FIXTURES, 'minimax_h3_t2v.api.json'));
  // 权重名必须和磁盘上的一致（workflow 里存的是另一批文件名，这就是要改写的原因）
  g['140:128'].inputs.clip_name = 'qwen3vl_32b_minimax_h3_int8_convrot.safetensors';
  g['140:134'].inputs.lora_name = 'minimax_h3_fl2v_turbo_4step_v1.0_768p_comfyui_bf16.safetensors';
  g['140:139'].inputs.value = true;
  g['140:138'].inputs.value = job.video?.steps ?? 4;
  g['140:133'].inputs.value = job.video?.seconds ?? 5;
  g['140:129'].inputs.noise_seed = seedOf(clip);
  g['140:131'].inputs.prompt = [clip.prompt, clip.motion].filter(Boolean).join(' ');
  g['115'].inputs.megapixels = job.video?.megapixels ?? 0.4;
  g['115'].inputs.aspect_ratio = job.video?.aspect ?? '16:9 (Widescreen)';
  g['92'].inputs.filename_prefix = 'video/' + job.name + '/' + clip.id;
  return g;
}

// ---------------------------------------------------------------- stages

function clipsOf(job, only) {
  const all = job.clips ?? [];
  if (!only) return all;
  const miss = only.filter((id) => !all.some((c) => c.id === id));
  if (miss.length) fail('--only 里有不存在的 clip：' + miss.join(', '));
  return all.filter((c) => only.includes(c.id));
}

const targetOf = (job, clip, ext) => path.join(OUT_ROOT, job.name, clip.id + ext);

async function runImages(job, clips, opts) {
  fs.mkdirSync(path.join(OUT_ROOT, job.name), { recursive: true });
  for (const [i, clip] of clips.entries()) {
    const dst = targetOf(job, clip, '.png');
    const tag = '[' + (i + 1) + '/' + clips.length + '] image  ' + clip.id.padEnd(14);
    if (fs.existsSync(dst) && !opts.force) { log(tag + ' skip（已存在）'); continue; }
    if (opts.dry) { log(tag + ' dry-run  seed=' + seedOf(clip) + '  ' + job.image?.width + '×' + job.image?.height); continue; }
    const id = await submit(imageGraph(job, clip));
    const { outputs, wall } = await waitFor(id, IMAGE_TIMEOUT, clip.id + ' image');
    const art = firstArtifact(outputs);
    if (!art) fail(clip.id + ' 没有产出文件');
    fs.copyFileSync(art.abs, dst);
    log(tag + ' ' + wall.toFixed(1) + 's  -> ' + path.relative(ROOT, dst));
  }
}

async function runVideos(job, clips, opts) {
  fs.mkdirSync(path.join(OUT_ROOT, job.name), { recursive: true });
  for (const [i, clip] of clips.entries()) {
    const dst = targetOf(job, clip, '.mp4');
    const tag = '[' + (i + 1) + '/' + clips.length + '] video  ' + clip.id.padEnd(14);
    if (fs.existsSync(dst) && !opts.force) { log(tag + ' skip（已存在）'); continue; }
    if (opts.dry) { log(tag + ' dry-run  seed=' + seedOf(clip) + '  ' + (job.video?.seconds ?? 5) + 's'); continue; }
    const id = await submit(videoGraph(job, clip));
    const { outputs, wall } = await waitFor(id, VIDEO_TIMEOUT, clip.id + ' video');
    const art = firstArtifact(outputs);
    if (!art) fail(clip.id + ' 没有产出视频');
    fs.copyFileSync(art.abs, dst);
    log(tag + ' ' + wall.toFixed(1) + 's  ' + (art.meta.width ?? '?') + '×' + (art.meta.height ?? '?') + '  -> ' + path.relative(ROOT, dst));
  }
}

function ffprobeDuration(file) {
  try {
    const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' });
    return Number.parseFloat(out.trim());
  } catch { return NaN; }
}

function buildReel(job, clips) {
  const dir = path.join(OUT_ROOT, job.name);
  const have = clips.map((c) => targetOf(job, c, '.mp4')).filter((p) => fs.existsSync(p));
  if (!have.length) { log('· 一段视频都没有，跳过 reel'); return; }
  const listFile = path.join(process.env.TEMP ?? '/tmp', 'aianim-reel-' + job.name + '.txt');
  fs.writeFileSync(listFile, have.map((p) => "file '" + p.replace(/'/g, "'\\''") + "'").join('\n') + '\n');
  const reel = path.join(dir, 'reel.mp4');
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile,
    '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', reel,
  ], { stdio: 'inherit' });
  fs.rmSync(listFile, { force: true });
  const durs = have.map((p) => ffprobeDuration(p)).filter((d) => Number.isFinite(d));
  log('· reel  ' + path.relative(ROOT, reel) + '  ' + have.length + ' 段  ' + durs.map((d) => d.toFixed(2)).join(' + ') + ' = ' + ffprobeDuration(reel).toFixed(2) + 's');
}

// ---------------------------------------------------------------- ai-anim task

function sceneSource(job, clip) {
  const assetId = 'comfy-' + job.name + '-' + clip.id;
  return [
    "import { css } from '../../../src/core/util.js';",
    "import { loadAsset } from '../../../src/kit/assets.js';",
    '',
    '// 由 tools/pipeline/batch.mjs 生成：整帧贴 ComfyUI 出的静帧 + Ken Burns 缓推。',
    '// 每一帧都只是 f.t / f.p 的纯函数 —— 缓推由进度解出来，没有任何累积状态。',
    'export default {',
    "  id: '" + job.name + '-' + clip.id + "',",
    '',
    '  async setup(ctx) {',
    "    this.bg = await loadAsset(ctx, '" + assetId + "');",
    '  },',
    '',
    '  render(ctx) {',
    '    const { f, gl, P, text, type, comp, W, H } = ctx;',
    '    gl.clear(ctx.out, [0, 0, 0]);',
    '    const bg = this.bg;',
    '    if (bg) {',
    '      const z = 1 + 0.06 * f.p;',
    '      const ar = W / H;',
    '      let uw = Math.min(bg.w, bg.h * ar), uh = uw / ar;',
    '      uw /= z; uh /= z;',
    '      const cx = 0.5 + 0.03 * f.p;',
    '      const du = uw / bg.w, dv = uh / bg.h;',
    '      const u0 = Math.min(Math.max(cx - du / 2, 0), 1 - du);',
    '      const v0 = Math.min(Math.max(0.5 - dv / 2, 0), 1 - dv);',
    '      comp.draw(gl, bg, ctx.out, { rect: [0, 0, W, H], uvRect: [u0, v0, du, dv] });',
    '    }',
    '    // 底部平滑暗带（2D 图层的 createLinearGradient，只吃常量，不读时间/IO）',
    '    text.clear();',
    '    {',
    '      const c = text.ctx;',
    '      const g = c.createLinearGradient(0, H - 340, 0, H);',
    "      g.addColorStop(0, 'rgba(0,0,0,0)');",
    "      g.addColorStop(0.55, 'rgba(0,0,0,0.35)');",
    "      g.addColorStop(1, 'rgba(0,0,0,0.72)');",
    '      c.fillStyle = g;',
    '      c.fillRect(0, H - 340, W, 340);',
    '    }',
    '    type.write(' + JSON.stringify(clip.id) + ', 148, H - 120, {',
    "      size: 30, weight: 700, family: 'mono', color: css(P.bone), t: f.lt, stagger: 0.012, from: 'up',",
    '    });',
    '    text.upload();',
    '    comp.draw(gl, text, ctx.out, { premult: false });',
    "    const fadeIn = 1 - Math.min(1, f.lt / 0.6);",
    "    const fadeOut = Math.max(0, (f.lt - (f.end - f.start - 0.6)) / 0.6);",
    '    return { bloom: 0.1, grain: 0.025, vignette: 0.18, fade: Math.max(fadeIn, fadeOut) };',
    '  },',
    '};',
    '',
  ].join('\n');
}

function writeTask(job, clips) {
  const dir = path.join(ROOT, 'tasks', job.task);
  fs.mkdirSync(path.join(dir, 'scenes'), { recursive: true });
  const usable = clips.filter((c) => fs.existsSync(targetOf(job, c, '.png')));
  if (!usable.length) { log('· 没有静帧，跳过 task 生成'); return; }
  const imports = usable.map((c, i) => "import c" + i + " from './scenes/" + c.id + ".js';").join('\n');
  const cuts = usable.map((c, i) => 'cut(c' + i + ', { dur: ' + (job.video?.seconds ?? 5) + ' })').join(',\n    ');
  const cfg = [
    '// 由 tools/pipeline/batch.mjs 生成 —— 先 node scripts/anim.mjs still ' + job.task + ' 看单帧。',
    "import { seq, cut } from '../../src/timeline.js';",
    imports,
    '',
    'export default {',
    "  title: '" + job.name + " · batch plates',",
    '  width: 1920, height: 1080, fps: 60, scale: 1,',
    "  style: 'flat',",
    '  timeline: seq([',
    '    ' + cuts + ',',
    '  ]),',
    '};',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'task.config.mjs'), cfg);
  for (const c of usable) fs.writeFileSync(path.join(dir, 'scenes', c.id + '.js'), sceneSource(job, c));
  log('· task  tasks/' + job.task + '/  ' + usable.length + ' 段');
}

function registerAssets(job, clips) {
  if (!fs.existsSync(MANIFEST)) fail('缺 assets/manifest.json');
  const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  m.assets ??= [];
  let added = 0;
  for (const c of clips) {
    if (!fs.existsSync(targetOf(job, c, '.png'))) continue;
    const id = 'comfy-' + job.name + '-' + c.id;
    if (m.assets.some((a) => a.id === id)) continue;
    m.assets.push({
      id,
      path: 'comfy/' + job.name + '/' + c.id + '.png',
      kind: 'plate',
      license: 'AI 生成（本地 SDXL + MiniMax H3，无第三方版权）',
      source: 'tools/pipeline/batch.mjs，job ' + job.name + '，seed ' + seedOf(c),
    });
    added++;
  }
  if (added) {
    fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + '\n');
    log('· manifest  追加 ' + added + ' 条');
  }
}

// ---------------------------------------------------------------- main

async function main() {
  const argv = process.argv.slice(2);
  const opts = parseArgs(argv);
  if (!opts.cmd || !opts.job) fail('用法：node tools/pipeline/batch.mjs <run|status> <job> [--only a,b] [--stage images|videos|all] [--force] [--dry-run]');
  const job = await loadJob(opts.job);
  if (!job.name) fail('job 缺 name');
  const clips = clipsOf(job, opts.only);

  if (opts.cmd === 'status') {
    log(job.name + '  ' + clips.length + ' clips -> assets/comfy/' + job.name + '/');
    for (const c of clips) {
      const png = fs.existsSync(targetOf(job, c, '.png'));
      const mp4 = fs.existsSync(targetOf(job, c, '.mp4'));
      log('  ' + c.id.padEnd(16) + (png ? 'png ✓' : 'png ·') + '  ' + (mp4 ? 'mp4 ✓' : 'mp4 ·'));
    }
    return;
  }
  if (opts.cmd !== 'run') fail('不认识的子命令：' + opts.cmd);

  log('job ' + job.name + '  ' + clips.length + ' clips  stage=' + opts.stage + (opts.dry ? '  [dry-run]' : ''));
  if (opts.stage === 'images' || opts.stage === 'all') await runImages(job, clips, opts);
  if (opts.stage === 'videos' || opts.stage === 'all') await runVideos(job, clips, opts);
  if (opts.dry) { log('· dry-run 到此为止（没有连 ComfyUI）'); return; }

  buildReel(job, clips);
  writeTask(job, clips);
  registerAssets(job, clips);
  log('✓ 完成。下一步：node scripts/anim.mjs still ' + job.task + ' -t 1.5');
}

await main();
