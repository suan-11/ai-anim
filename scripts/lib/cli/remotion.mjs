import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync, rmdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { engineSig, stampPath, taskSig, writeStamp } from '../render-stamp.mjs';
import { evaluateRegisteredTask, readRegistry } from '../remotion-registry.mjs';
import { log, warn } from './log.mjs';
import { checkTimestamps, checkVideoFile, ffmpegCmd, runFfmpeg } from './media.mjs';
import { ROOT, taskOut } from './paths.mjs';
import { extractRenderer, REMOTION_SUPPORTED_CMDS } from './renderer.mjs';
import { lockRenderTask } from './session.mjs';
import { localBrowser, openRemotionSession, renderStills } from './remotion-api.mjs';
import { assertOpeningForRender } from '../opening-gate.mjs';
import { openingContentSignature } from '../opening.mjs';
import { createRenderSourceGuard, stageRenderOutput } from '../render-output.mjs';

const require = createRequire(import.meta.url);

export { extractRenderer, localBrowser };

export function getRegisteredTask(task) {
  const reg = readRegistry(ROOT);
  const meta = task ? reg.tasks[task] : null;
  if (!meta) {
    throw new Error(`任务 ${task ?? '（未指定）'} 未验证 Remotion 出片。当前支持 ${Object.keys(reg.tasks).join('、')}，旧任务使用 --renderer legacy。`);
  }
  return { meta, reg };
}

export function remotionCommand(command, renderer, args = []) {
  if (renderer !== 'remotion' || command === 'queue') return false;
  if (command === 'qa') {
    return true;
  }
  if (REMOTION_SUPPORTED_CMDS.has(command)) return true;
  throw new Error(`${command} 暂不支持 --renderer remotion`);
}

function parseArgs(command, args) {
  const still = command === 'still';
  const values = new Set(still ? ['t', 'out', 'scale', 'samples'] : ['from', 'to', 'out', 'scale', 'crf', 'samples', 'fps', 'vcodec']);
  const flags = new Set(still ? [] : ['draft', 'noaudio']);
  if (command === 'video') { flags.add('force'); flags.add('dry-run'); flags.add('require-opening'); flags.add('strict'); }
  const options = new Map();
  let task;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('-')) {
      if (task) throw new Error(`多余参数 ${arg}`);
      task = arg;
      continue;
    }
    const [flag, inline] = arg.split(/=(.*)/s, 2);
    const name = flag === '-o' ? 'out' : flag === '-t' ? 't' : flag.startsWith('--') ? flag.slice(2) : flag;
    if (options.has(name)) throw new Error(`${flag} 只能指定一次`);
    if (command === 'video' && name === 'segments') {
      const value = args[i + 1];
      options.set(name, inline ?? (value && !value.startsWith('-') ? args[++i] : '15'));
    } else if (flags.has(name) && inline === undefined) {
      options.set(name, true);
    } else if (values.has(name)) {
      const value = inline ?? args[++i];
      if (value == null || value.trim() === '' || value.startsWith('--')) {
        throw new Error(`${flag} 需要一个值`);
      }
      options.set(name, value);
    } else {
      throw new Error(`Remotion 的 ${command} 暂不支持 ${flag}。可使用 --renderer legacy 运行原有命令。`);
    }
  }
  const { meta } = getRegisteredTask(task);
  return { task, id: meta.composition, meta, options };
}

/** Remotion 的帧区间含末帧，CLI 参数表示秒的左闭右开区间。 */
export function videoFrameRange(from, to, fps, total) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || to <= from || to > total / fps) {
    throw new Error(`--from/--to 要指定影片内的非空时段（可用 0 到 ${total / fps}s）`);
  }
  const start = Math.round(from * fps);
  const end = Math.round(to * fps) - 1;
  if (start > end) throw new Error('指定的时间段不足一帧');
  return [start, end];
}

export function remotionVideoName(task, { short, draft, from, to, duration }) {
  const stem = short ? `shot_${from}-${to}` : task;
  const range = !short && (from !== 0 || to !== duration) ? `.${from}-${to}` : '';
  return `${stem}.remotion${draft ? '.draft' : ''}${range}.mp4`;
}

/** Remotion's resumable chunks live beside the output, without an extra `.remotion` suffix. */
export function remotionPartsDirectory(output) {
  const stem = path.basename(output).replace(/\.mp4$/i, '');
  return path.join(path.dirname(output), `${stem}.parts`);
}

/** Apply render-mode defaults while preserving an explicit --samples value. */
export function resolveSamples(meta, { draft = false, samplesOpt } = {}) {
  const defaultSamples = meta.samples ?? (meta.eval === 'config-only' ? 1 : 'auto');
  if (samplesOpt === undefined && draft && meta.eval !== 'config-only') return 1;
  return samplesOpt !== undefined ? (samplesOpt === 'auto' ? 'auto' : Number(samplesOpt)) : defaultSamples;
}

/** EngineBridge renders logical dimensions then scales the resulting bitmap. */
export function remotionScaleWarning(meta, scale) {
  return scale > 1 && meta.eval !== 'config-only'
    ? `Remotion 下 --scale ${scale} 只是放大位图，不是真 4K；要真 4K 用 --renderer legacy --scale ${scale}`
    : null;
}

/** 原生样片是硬切。长镜头也可切，遇到镜头边界则提前结束当前块。 */
export function nativeChunkRanges(first, last, framesPerChunk, segments) {
  const boundaries = segments.map((segment) => segment.startFrame).filter((frame) => frame > first && frame <= last);
  boundaries.push(last + 1);
  const chunks = [];
  let start = first;
  for (const boundary of boundaries) {
    while (start < boundary) {
      const next = Math.min(start + framesPerChunk, boundary);
      chunks.push([start, next - 1]);
      start = next;
    }
  }
  return chunks;
}

/**
 * 交叠感知的分块：切点只落在**硬切边界**（上一段 end == 下一段 start），
 * 交叠窗（overlap > 0）内部不许切 —— 转场帧依赖前后两段同帧合成，拆开就黑闪/丢转场。
 * 若窗口内没有硬切边界，整段作为一块（不强行按 framesPerChunk 切进交叠区）。
 * segments 需带 startFrame/endFrame。返回 [start, end] 含末帧的块列表。
 */
export function overlapAwareChunkRanges(first, last, framesPerChunk, segments) {
  const sorted = [...segments].sort((a, b) => a.startFrame - b.startFrame);
  // 交叠窗 [ovStart, ovEnd)：切点不许落在窗内（ovStart < cut < ovEnd）
  const overlapWindows = [];
  const hardCuts = new Set();
  for (let i = 1; i < sorted.length; i++) {
    const ovStart = sorted[i].startFrame, ovEnd = sorted[i - 1].endFrame;
    if (ovStart < ovEnd) overlapWindows.push([ovStart, ovEnd]);
    else if (ovStart === ovEnd) hardCuts.add(ovStart);
  }
  const inOverlap = (cut) => overlapWindows.some(([os, oe]) => cut > os && cut < oe);
  // 把候选切点移出交叠窗：优先拉到窗前（整窗进下一块）
  const safeCut = (cut) => {
    for (const [os, oe] of overlapWindows) {
      if (cut > os && cut < oe) return os;
    }
    return cut;
  };
  const boundaries = [...hardCuts].filter((f) => f > first && f <= last).sort((a, b) => a - b);
  boundaries.push(last + 1);
  const chunks = [];
  let start = first;
  for (const boundary of boundaries) {
    while (start < boundary) {
      let next = Math.min(start + framesPerChunk, boundary);
      next = safeCut(next);
      if (next <= start) {
        // 窗前拉回导致不前进：整窗吞进当前块（跳到窗尾）
        const win = overlapWindows.find(([os, oe]) => start >= os && start < oe);
        next = win ? Math.min(win[1], boundary) : Math.min(start + framesPerChunk, boundary);
      }
      chunks.push([start, next - 1]);
      start = next;
    }
  }
  return chunks;
}

let cachedBinariesDir;

function findSystemBinary(cmdName, explicitPath) {
  if (explicitPath && existsSync(explicitPath)) {
    try { return realpathSync(explicitPath); } catch { return explicitPath; }
  }
  const locator = process.platform === 'win32' ? 'where.exe' : 'which';
  const r = spawnSync(locator, [cmdName], { encoding: 'utf8', timeout: 5000, windowsHide: true });
  if (r.status !== 0) return null;
  for (const rawLine of String(r.stdout ?? '').split(/\r?\n/)) {
    const p = rawLine.trim();
    if (p && existsSync(p)) {
      try { return realpathSync(p); } catch { return p; }
    }
  }
  return null;
}

function canRunFfmpeg(binPath, cwd) {
  if (!binPath || !existsSync(binPath)) return false;
  const r = spawnSync(binPath, ['-version'], { cwd, timeout: 5000, windowsHide: true });
  return r.status === 0;
}

function canRunRemotionBin(binPath, cwd) {
  if (!binPath || !existsSync(binPath)) return false;
  const r = spawnSync(binPath, [], { cwd, encoding: 'utf8', timeout: 5000, windowsHide: true });
  // 健康的 remotion 合成器二进制在无参数时返回 1 且 stderr 含 "No input"；ACL/DLL 失败会返回 NTSTATUS 且无 stderr。
  return r.status === 0 || (r.status === 1 && String(r.stderr ?? '').includes('No input'));
}

/**
 * 探测 Remotion 内置 ffmpeg/remotion 是否可用；不可用时（如工作区 ACL 阻断 PE 启动或缺失运行时）
 * 同步 ffmpeg/ffprobe/remotion 及动态库到可执行目录并返回，健康环境返回 null（零开销）。
 */
export function resolveRemotionBinariesDir(opts = {}) {
  const useCache = opts.useCache ?? Object.keys(opts).length === 0;
  if (useCache && cachedBinariesDir !== undefined) return cachedBinariesDir;
  const env = opts.env ?? process.env;
  const platform = opts.platform ?? process.platform;
  const arch = opts.arch ?? process.arch;
  const probeFfmpeg = opts.canRunFfmpeg ?? canRunFfmpeg;
  const probeRemotion = opts.canRunRemotionBin ?? canRunRemotionBin;
  const locateSysBin = opts.findSystemBinary ?? findSystemBinary;
  const tmpBase = opts.tmpdir ?? os.tmpdir();
  const homeBase = opts.homedir !== undefined ? opts.homedir : os.homedir();
  const logFn = opts.log ?? log;

  const exe = (n) => (platform === 'win32' ? `${n}.exe` : n);
  const pkgCandidates = platform === 'win32'
    ? ['@remotion/compositor-win32-x64-msvc']
    : platform === 'darwin'
      ? (arch === 'arm64' ? ['@remotion/compositor-darwin-arm64'] : ['@remotion/compositor-darwin-x64'])
      : (arch === 'arm64'
        ? ['@remotion/compositor-linux-arm64-gnu', '@remotion/compositor-linux-arm64-musl']
        : ['@remotion/compositor-linux-x64-gnu', '@remotion/compositor-linux-x64-musl']);

  let bundledDir = null;
  if (opts.bundledDir !== undefined) {
    if (opts.bundledDir && existsSync(opts.bundledDir)) bundledDir = opts.bundledDir;
  } else {
    for (const pkg of pkgCandidates) {
      try {
        const d = require(pkg)?.dir;
        if (d && existsSync(d)) { bundledDir = d; break; }
      } catch { /* 忽略未安装的平台包 */ }
    }
  }
  if (!bundledDir) {
    if (useCache) cachedBinariesDir = null;
    return null;
  }

  const bundledFfmpeg = path.join(bundledDir, exe('ffmpeg'));
  const bundledFfprobe = path.join(bundledDir, exe('ffprobe'));
  const bundledRemotion = path.join(bundledDir, exe('remotion'));
  if (probeFfmpeg(bundledFfmpeg, bundledDir) && probeRemotion(bundledRemotion, bundledDir)) {
    if (useCache) cachedBinariesDir = null;
    return null;
  }

  const ffParts = opts.ffmpegParts ?? ffmpegCmd();
  const explicitFfmpeg = ffParts.length === 1 && path.isAbsolute(ffParts[0]) ? ffParts[0] : null;
  const sysFfmpeg = locateSysBin(exe('ffmpeg'), explicitFfmpeg);
  const srcFfmpeg = probeFfmpeg(sysFfmpeg, undefined) ? sysFfmpeg : bundledFfmpeg;
  const explicitProbe = env.ANIM_FFPROBE && existsSync(env.ANIM_FFPROBE) ? env.ANIM_FFPROBE : null;
  const srcFfprobe = locateSysBin(exe('ffprobe'), explicitProbe) ?? bundledFfprobe;

  const sharedLibs = readdirSync(bundledDir).filter((f) => /\.(dll|dylib)$/i.test(f) || /\.so(\.|$)/.test(f));
  const envDir = env.ANIM_REMOTION_BINARIES_DIR ? path.resolve(env.ANIM_REMOTION_BINARIES_DIR) : null;
  const candidates = [
    envDir,
    tmpBase ? path.join(tmpBase, 'ai-anim-remotion-bin') : null,
    platform === 'win32' && env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, 'ai-anim-remotion-bin') : null,
    homeBase ? path.join(homeBase, '.cache', 'ai-anim-remotion-bin') : null,
  ].filter(Boolean);

  const syncCopy = (dir, src, dstName, created) => {
    if (!src || !existsSync(src)) return;
    const dst = path.join(dir, dstName);
    const srcStat = statSync(src);
    if (existsSync(dst)) {
      const dstStat = statSync(dst);
      if (dstStat.size === srcStat.size && dstStat.mtimeMs >= srcStat.mtimeMs) return;
    } else {
      created.push(dst);
    }
    rmSync(dst, { force: true });
    // 必须 copyFileSync 而非硬链接：若工作区 ACL 阻断可执行初始化，硬链接会共享源文件的安全描述符。
    copyFileSync(src, dst);
  };

  for (const rawDir of [...new Set(candidates.map((d) => path.resolve(d)))]) {
    const dir = rawDir;
    const isUserDir = Boolean(envDir && dir === envDir);
    const existedBefore = existsSync(dir);
    const createdFiles = [];
    const cleanupFailed = () => {
      if (!isUserDir && !existedBefore) {
        rmSync(dir, { recursive: true, force: true });
      } else {
        for (const f of createdFiles) rmSync(f, { force: true });
      }
    };
    try {
      mkdirSync(dir, { recursive: true });
      for (const lib of sharedLibs) syncCopy(dir, path.join(bundledDir, lib), lib, createdFiles);
      syncCopy(dir, srcFfmpeg, exe('ffmpeg'), createdFiles);
      syncCopy(dir, srcFfprobe, exe('ffprobe'), createdFiles);
      syncCopy(dir, bundledRemotion, exe('remotion'), createdFiles);
      if (probeFfmpeg(path.join(dir, exe('ffmpeg')), dir) && probeRemotion(path.join(dir, exe('remotion')), dir)) {
        logFn(`ℹ Remotion 内置二进制不可用，已切换可用二进制目录（${dir}）`);
        if (useCache) cachedBinariesDir = dir;
        return dir;
      }
      cleanupFailed();
    } catch {
      try { cleanupFailed(); } catch { /* 忽略清理失败 */ }
    }
  }

  if (useCache) cachedBinariesDir = null;
  return null;
}

async function renderFile(output, render, assertCurrent = () => {}) {
  mkdirSync(path.dirname(output), { recursive: true });
  // AstrBot 跳过 _staging…，并在出片与验证结束后才读正式路径。
  const staging = mkdtempSync(path.join(path.dirname(output), '_staging-remotion-'));
  const pending = path.join(staging, path.basename(output));
  try {
    await render(pending);
    assertCurrent();
    renameSync(pending, output);
  } finally {
    try {
      rmSync(pending, { force: true });
      rmdirSync(staging);
    } catch (err) {
      warn(`无法清理 Remotion 临时文件 ${staging}：${err.message}`);
    }
  }
}

function frameProgress(total) {
  let last = -1;
  let at = 0;
  return (done) => {
    if (done <= last || done > total) return;
    const now = Date.now();
    if (last < 0 || done === total || now - at >= 1000) {
      log(`渲染中 ${done}/${total} 帧`);
      last = done;
      at = now;
    }
  };
}

// 每页至少预算 512 MiB，并给系统预留 1 GiB。缩小截图时仍要按原尺寸为 WebGL 留空间。
export function remotionVideoPages(pixels, cores = os.availableParallelism(), free = os.freemem()) {
  const gib = 1024 ** 3;
  const perPage = Math.max(gib / 2, pixels * 512);
  return Math.max(1, Math.min(4, Math.floor(cores / 2), Math.floor((free - gib) / perPage)));
}

async function renderParts(output, { task, id, ranges, fps, scale, crf, samples, force, progress, verify, render, publish, sourceGuard, concurrency }) {
  // Use the BEFORE-load baseline approved by the gate, never take a new baseline here.
  sourceGuard.assertCurrent();
  const sources = sourceGuard.expected;
  const browser = localBrowser();
  const browserInfo = browser && existsSync(browser) ? [browser, statSync(browser).mtimeMs] : [browser ?? 'auto'];
  const key = createHash('sha256').update(JSON.stringify([
    1, process.platform, process.arch, sources, browserInfo, id, ranges, fps, scale, crf, samples,
  ])).digest('hex').slice(0, 20);
  const cache = path.join(remotionPartsDirectory(output), key);
  // 编码可以乱序完成，拼接顺序只取决于时间线。新块仍要逐个验片和核对发布来源。
  const files = ranges.map(([start, end]) => ({
    part: path.join(cache, `f${start}-${end}.mp4`), frames: end - start + 1,
  }));
  // 续跑时将页面集中分配给缺失的块。全部命中时并行验片，损坏的块在同一队列补渲。
  if (!force) {
    const missing = files.filter(({ part }) => !existsSync(part)).length;
    if (missing) concurrency = Math.min(concurrency, missing);
  }
  log(`分 ${ranges.length} 块渲染（Remotion，最多 ${concurrency} 块并行，已验证分块可续跑）`);
  let next = 0, completed = 0;
  let failure;
  async function runLane() {
    while (!failure && next < files.length) {
      const index = next++;
      const { part, frames } = files[index];
      const [start, end] = ranges[index];
      let reported = 0;
      const advance = done => {
        if (done <= reported || done > frames) return;
        completed += done - reported;
        reported = done;
        progress(completed);
      };
      try {
        if (!force && existsSync(part) && (await verify(part, frames, true)).length === 0) {
          sourceGuard.assertCurrent();
          log(`  复用分块 ${start}–${end}`);
        } else {
          await renderFile(part, async (pending) => {
            await render(pending, start, end, advance, concurrency);
            const issues = await verify(pending, frames, true);
            if (issues.length) throw new Error(issues.join('\n'));
          }, sourceGuard.assertForPublish);
        }
        advance(frames);
      } catch (error) {
        // 停止领取新块，等其他在途块退出后再关闭唯一的浏览器。先前通过校验的块可续用。
        failure ??= error instanceof Error ? error : new Error(String(error));
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, runLane));
  if (failure) throw failure;

  await renderFile(output, (pending) => publish(
    pending,
    async (target) => {
      const list = path.join(path.dirname(pending), 'concat.txt');
      const escape = (file) => file.split(path.sep).join('/').replaceAll("'", "'\\''");
      try {
        writeFileSync(list, files.map(({ part, frames }) => `file '${escape(part)}'\nduration ${(frames / fps).toFixed(9)}`).join('\n') + '\n');
        await runFfmpeg(['-y', '-loglevel', 'error', '-copyts', '-f', 'concat', '-safe', '0', '-i', list,
          '-c', 'copy', '-movflags', '+faststart', target]);
      } finally {
        rmSync(list, { force: true });
      }
    },
    async (target) => {
      const issues = await verify(target, completed, true);
      if (issues.length) throw new Error(issues.join('\n'));
    },
  ), sourceGuard.assertForPublish);
}

export async function runRemotion(command, args) {
  const parsed = parseArgs(command, args);
  const release = lockRenderTask(parsed.task);
  // 首个需要重渲的块才打包、打开 Chrome。整片命中缓存时不启动渲染器。
  let session, opening;
  const getSession = async (inputProps, scale) => {
    // 并行分块可能同时首次请求浏览器，先共享打开中的 Promise。
    opening ??= openRemotionSession({
      compositionId: parsed.id, inputProps, forceDeviceScaleFactor: scale,
      binariesDirectory: command === 'still' ? null : resolveRemotionBinariesDir(),
    });
    session = await opening;
    return session;
  };
  try {
    await renderRemotion(command, parsed, getSession);
  } finally {
    try { await session?.close(); } finally { release(); }
  }
}

async function renderRemotion(command, { task, id, meta, options }, getSession) {
  const sourceGuard = createRenderSourceGuard(hashFile => openingContentSignature(ROOT, task, { renderer: 'remotion', hashFile }));
  // parseArgs reads the registry before the baseline; reject a meta value from an older version.
  if (JSON.stringify(getRegisteredTask(task).meta) !== JSON.stringify(meta)) throw new Error('Remotion登记信息在加载期间变动，未开始渲染。');
  const { fps, width, height, durationInFrames, segments, audio: parsedAudio, compiled: theaterCompiled } = await evaluateRegisteredTask(task, meta);
  const still = command === 'still';
  const draft = options.has('draft');
  const scale = Number(options.get('scale') ?? (draft ? 0.5 : 1));
  if (!Number.isFinite(scale) || scale < 0.25 || scale > 4) throw new Error('--scale 只接受 0.25 到 4');
  const scaleWarning = remotionScaleWarning(meta, scale);
  if (scaleWarning) warn(scaleWarning);
  // samples：config-only 固定 1；task-eval 任务默认 auto，草稿未显式指定时降到 1 以便快速预览。
  const samplesOpt = options.get('samples');
  const samples = resolveSamples(meta, { draft, samplesOpt });
  if (samples !== 'auto' && (!Number.isInteger(samples) || samples < 1)) throw new Error('--samples 要给正整数或 auto');
  if (meta.eval === 'config-only' && samples !== 1) throw new Error('该 Remotion 任务只支持 --samples 1');
  if (options.has('fps') && Number(options.get('fps')) !== fps) throw new Error(`该 Remotion 任务固定为 ${fps} fps`);
  if (options.has('vcodec') && options.get('vcodec') !== 'libx264') throw new Error('该 Remotion 任务只支持 libx264');
  const duration = durationInFrames / fps;
  const inputProps = meta.kind === 'theater'
    ? { previewAudio: false }
    : (meta.eval !== 'config-only' && samples !== 'auto' ? { samples } : {});
  const out = (...parts) => path.resolve(ROOT, options.get('out') ?? taskOut(task, ...parts));
  if (still) {
    const values = String(options.get('t') ?? '1').split(',');
    const times = values.map(Number);
    if (values.some((t) => t.trim() === '') || times.some((t) => !Number.isFinite(t) || t < 0 || t > duration)) {
      throw new Error(`-t 需要给影片内（0 到 ${duration}s）的时刻，例如 -t 0,1.5,3`);
    }
    const outDir = out('stills');
    const progress = frameProgress(times.length);
    progress(0);
    const session = await getSession(inputProps, scale);
    const requests = times.map((time, index) => ({ time, index, scale,
      frame: Math.min(durationInFrames - 1, Math.round(time * fps)),
    }));
    await renderStills(session, requests, async ({ frame, index, time }, buffer) => {
      const suffix = options.has('out') ? '' : '.remotion';
      const output = path.join(outDir, `f_${time.toFixed(3).padStart(8, '0')}${suffix}.png`);
      await renderFile(output, pending => writeFileSync(pending, buffer));
      progress(index + 1);
      log(`  t=${time.toFixed(3)}s  帧 ${frame}  ${path.relative(ROOT, output)}`);
    });
    return;
  }

  const short = command === 'shot';
  const from = Number(options.get('from') ?? 0);
  const to = Number(options.get('to') ?? (short ? Math.min(duration, from + 4) : duration));
  const [first, last] = videoFrameRange(from, to, fps, durationInFrames);
  if (!short && !draft && !options.has('dry-run') && first === 0 && last === durationInFrames - 1) {
    const approval = await assertOpeningForRender(task, { renderer: 'remotion', timeline: segments.map(s => ({ ...s, start: s.startSec ?? s.startFrame / fps, end: s.endSec ?? s.endFrame / fps })),
      samples: String(samples), scale, fps, noaudio: options.has('noaudio'), requireOpening: options.has('require-opening'), strict: options.has('strict') });
    sourceGuard.bindOpening(approval);
  }
  const total = last - first + 1;
  const crf = Number(options.get('crf') ?? (draft || short ? 20 : 16));
  if (!Number.isInteger(crf) || crf < 0 || crf > 51) throw new Error('--crf 只接受 0 到 51 的整数');
  const output = out(remotionVideoName(task, { short, draft, from, to, duration }));
  if (path.extname(output).toLowerCase() !== '.mp4') throw new Error('--out 必须指定 .mp4 文件');
  const segmentSeconds = options.get('segments');
  if (options.has('force') && segmentSeconds === undefined) throw new Error('--force 必须与 --segments 一起使用');
  const segmentSize = Math.round(Number(segmentSeconds) * fps);
  if (segmentSeconds !== undefined && (!Number.isSafeInteger(segmentSize) || segmentSize < 1)) {
    throw new Error('--segments 要给至少一帧的正数秒数');
  }
  const progress = frameProgress(total);
  const size = [Math.floor(width * scale), Math.floor(height * scale)];
  if (size.some((n) => n % 2 !== 0)) throw new Error(`H.264 输出宽高必须为偶数（收到 ${size.join('×')}）`);

  const pixels = Math.max(width * height, size[0] * size[1]);
  const pageBudget = remotionVideoPages(pixels);
  const render = async (output, start, end, onFrame, lanes = 1) => {
    sourceGuard.assertCurrent();
    const session = await getSession(inputProps, scale);
    const pages = end - start + 1 < 12 ? 1 : Math.floor(pageBudget / lanes);
    await session.renderVideo({ output, start, end, scale, crf, onFrame, pages });
  };

  // --dry-run：渲 10 帧测速，估全片时间，不出片
  if (options.has('dry-run')) {
    const probeFrames = Math.min(10, total);
    const probeEnd = first + probeFrames - 1;
    const temporary = stageRenderOutput(path.join(ROOT, 'out', '_remotion-migration', '.tmp', `dryrun-${task}.mp4`));
    try {
      log(`dry-run：测 ${probeFrames} 帧（${first}–${probeEnd}）…`);
      const t0 = Date.now();
      await render(temporary.pending, first, probeEnd);
      const sec = (Date.now() - t0) / 1000;
      const fpsRate = probeFrames / sec;
      const estMin = (total / fpsRate) / 60;
      log(`  测速 ${fpsRate.toFixed(2)} fps（${sec.toFixed(1)}s / ${probeFrames} 帧）`);
      log(`  全片 ${total} 帧 ≈ ${estMin.toFixed(1)} 分钟（${size.join('×')} @${fps}fps crf${crf}）`);
    } finally { temporary.cleanup(); }
    return;
  }

  let audioTrack = null;
  let audioMuxArgs = null;
  if (meta.kind === 'theater' && theaterCompiled && !options.has('noaudio')) {
    const hasTheaterAudio = Boolean(theaterCompiled.bgm?.src) || (theaterCompiled.sfxEvents?.length ?? 0) > 0 || (theaterCompiled.voWindows?.length ?? 0) > 0;
    if (hasTheaterAudio) {
      const { mixTheaterAudio } = await import('../theater-mix.mjs');
      const mixOut = path.resolve(ROOT, taskOut(task, 'theater-mix.wav'));
      const mixRes = await mixTheaterAudio({ task, compiled: theaterCompiled, outPath: mixOut, root: ROOT });
      audioTrack = mixRes.outPath;
      ({ audioMuxArgs } = await import('./media.mjs'));
      log(`  小剧场离线混音完成：${mixRes.placedSfx} 条音效 → ${path.relative(ROOT, mixRes.outPath)}`);
    }
  } else if (!short && (meta.audio || parsedAudio?.packaging) && !options.has('noaudio')) {
    const { resolveAudioTracks } = await import('./audio.mjs');
    const tracks = resolveAudioTracks(task);
    if (tracks.packaging) {
      audioTrack = tracks.packaging;
      ({ audioMuxArgs } = await import('./media.mjs'));
    } else if (meta.audio) {
      warn('· 任务声明了音频但找不到 mix 轨 —— 成片无声。检查 tasks/' + task + '/audio/');
    }
  }

  log(`Remotion ${draft ? '草稿 ' : ''}${from}→${to}s，${size.join('×')} @${fps}fps，共 ${total} 帧`);
  progress(0);
  const verify = async (file, count, timestamps = false) => {
    // PTS 只需解包，和逐帧解码计数并行，仍逐项检查每个缓存块和拼接结果。
    const [issues, timing] = await Promise.all([
      checkVideoFile(file, count, { what: 'Remotion 出片', count: true, fps, width: size[0], height: size[1] }),
      timestamps ? checkTimestamps(file, fps, count, { all: true }) : [],
    ]);
    return issues.length ? issues : timing;
  };
  // 音轨在暂存目录内封装完再原子发布到 output，失败时不破坏旧成片、也不留 .silent.mp4。
  // 两条路径返回后，renderFile 都会在 rename 前调用 assertForPublish 重读全部内容。
  const publish = async (pending, produceSilent, verifySilent) => {
    if (!audioTrack) {
      await produceSilent(pending);
      await verifySilent(pending);
      return;
    }
    const silent = path.join(path.dirname(pending), 'silent.mp4');
    try {
      await produceSilent(silent);
      await verifySilent(silent);
      sourceGuard.assertCurrent();
      await runFfmpeg(audioMuxArgs(silent, audioTrack, first / fps, pending));
      const issues = await verify(pending, total);
      if (issues.length) throw new Error(issues.join('\n'));
    } finally {
      rmSync(silent, { force: true });
    }
  };
  if (segmentSeconds !== undefined) {
    // config-only 与 theater 硬切用 nativeChunkRanges；task-eval 任务有交叠 → 避开转场窗
    const ranges = (meta.eval === 'config-only' || meta.eval === 'theater')
      ? nativeChunkRanges(first, last, segmentSize, segments)
      : overlapAwareChunkRanges(first, last, segmentSize, segments);
    const concurrency = Math.min(ranges.length, pageBudget, 3);
    await renderParts(output, { task, id, ranges, fps, scale, crf, samples, force: options.has('force'), progress, verify, render, publish, sourceGuard, concurrency });
  } else {
    await renderFile(output, (pending) => publish(
      pending,
      (target) => render(target, first, last, progress),
      async (target) => {
        const issues = await verify(target, total);
        if (issues.length) throw new Error(issues.join('\n'));
      },
    ), sourceGuard.assertForPublish);
  }
  if (audioTrack) {
    log(`音轨：${path.basename(audioTrack)}（mix）→ ${path.relative(ROOT, output)}`);
  }
  progress(total);
  log(`成片 → ${path.relative(ROOT, output).split(path.sep).join('/')}`);

  // 版本戳只代表完整正式成片；草稿、shot 与显式 --from/--to 截段不能覆盖交付记录。
  if (command === 'video' && !draft && !options.has('from') && !options.has('to')) {
    try {
      const stamp = writeStamp(ROOT, task, {
        engine: engineSig(ROOT),
        scene: taskSig(ROOT, task),
        video: path.relative(ROOT, output).split(path.sep).join('/'),
        frames: total,
        fps: Number(fps),
        draft: false,
        scale,
        samples: String(samples),
        files: statSync(output).size,
        renderer: 'remotion',
      });
      log(`  版本戳 ${path.relative(ROOT, stampPath(ROOT, task)).split(path.sep).join('/')}（引擎 ${stamp.engine} · 场景 ${stamp.scene}）`);
    } catch (e) {
      warn(`  ⚠ 版本戳没写成（${e && e.message ? e.message : e}）—— 不影响出片`);
    }
  }
}
