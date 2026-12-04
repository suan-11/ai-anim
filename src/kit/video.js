// @ts-check
/**
 * `src/kit/video.js` —— **视频 plate**：把一段视频当「会动的素材图层」画进帧里。
 *
 * ## 为什么不是 `<video>`
 * 引擎的硬约束是「**每一帧都是时间的纯函数**」（AGENTS.md §4）：同一帧在抽帧、预览、成片里
 * 必须画出一模一样的东西，而且还可能被拆成多个子帧做运动模糊。
 * `<video>` 只能「播放 / 异步 seek」—— 播放是墙钟驱动的，seek 是异步的，两者都做不到这件事。
 *
 * ## 所以是「帧序列」
 * 视频里每一帧本来就是一个确定的时间点。导出前用 ffmpeg 把它摊成 PNG 序列
 * （`node tools/video-frames.mjs`），引擎按 `i = floor(t * fps)` 取第 i 张 —— 于是：
 *   · 任意 seek 都对（只要 t 对，帧就对）；
 *   · 多子帧求平均 = 真运动模糊（相邻两帧真的会混进来）；
 *   · 预览与成片逐像素一致；
 *   · 出问题时能用 Read 直接看某一帧。
 *
 * ## 素材长什么样
 * `assets/manifest.json` 里一条 `kind: 'video'`，`path` 指向**目录**（该目录下是  * `frame_0001.png…` + `frames.json`）：
 *
 * ```json
 * { "id": "comfy-desert-reel-saltflat-dawn-video",
 *   "path": "comfy/desert-reel/saltflat-dawn", "kind": "video",
 *   "license": "生成素材（本地 SDXL + MiniMax H3）", "source": "tools/pipeline/batch.mjs" }
 * ```
 *
 * ```js
 * import { loadVideoPlate, drawVideoPlate } from '../../../src/kit/video.js';
 * async setup(ctx) { this.plate = await loadVideoPlate(ctx, 'comfy-…-video'); }
 * render(ctx) {
 *   drawVideoPlate(ctx, this.plate, [0, 0, W, H], f.lt + 0.5);   // 入点偏移 = 从第 0.5s 开始播
 * }
 * ```
 *
 * 三条规矩（与 `assets.js` 一致）：**只能在 setup 里加载**（render 不许 IO）、
 * **失败画占位不崩**（缺帧 → 同一个虚线框 + `ctx.warnings`）、**同 id 只加载一次**。
 *
 * ⚠ 内存：一帧一张纹理。864×480 × 124 帧 ≈ 206MB 显存；三条 5s 的 clip ≈ 620MB。
 *   片子长 / 分辨率高就先用 `--width` 把帧压小（plate 本来会被放大填满画面）。
 * ⚠ 帧序列是**生成物**（`.gitignore` 挡住 `assets/comfy/<job>/frames/`），换机器 / 清过的工作区要重抽。
 */
import { loadManifest, imageToTex, drawAssetPlaceholder } from './assets.js';

/** id → plate | null（失败也缓存，避免每段重复报警告） */
const CACHE = new Map();

function warn(ctx, msg) {
  if (ctx && Array.isArray(ctx.warnings)) ctx.warnings.push(msg);
  else console.warn('[video] ' + msg);
}

const pad4 = (n) => String(n).padStart(4, '0');

/**
 * 加载视频 plate。
 * @param {any} ctx 场景 ctx（要 `ctx.gl` 与 `ctx.warnings`）
 * @param {string} id manifest 里的 id（`kind` 必须是 `'video'`）
 * @returns {Promise<null | { id: string, fps: number, count: number, w: number, h: number, frames: any[] }>}
 */
export async function loadVideoPlate(ctx, id) {
  if (CACHE.has(id)) return CACHE.get(id);

  let entry = null;
  try {
    const m = await loadManifest(ctx);
    entry = (m.assets ?? []).find((a) => a.id === id) ?? null;
  } catch (err) {
    warn(ctx, '素材库读不了：' + (err && err.message ? err.message : err));
    CACHE.set(id, null);
    return null;
  }
  if (!entry) {
    warn(ctx, '素材库里没有 id=' + id);
    CACHE.set(id, null);
    return null;
  }
  if (entry.kind !== 'video') {
    warn(ctx, '素材 ' + id + ' 的 kind 是 "' + entry.kind + '"，视频 plate 要 "video"');
    CACHE.set(id, null);
    return null;
  }

  const dir = String(entry.path).replace(/\/+$/, '');
  const base = new URL('../../assets/' + dir + '/', import.meta.url);
  let meta;
  try {
    const res = await fetch(new URL('frames.json', base).href);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    meta = await res.json();
  } catch (err) {
    warn(
      ctx,
      '视频 plate ' + id + ' 缺 frames.json（' + (err && err.message ? err.message : err) + '）—— ' +
        '先跑 node tools/video-frames.mjs 抽帧，这一段会退回占位框',
    );
    CACHE.set(id, null);
    return null;
  }

  const count = Number(meta.count) || 0;
  const fps = Number(meta.fps) || 24;
  const ext = meta.ext === 'jpg' ? 'jpg' : 'png';
  if (!count) {
    warn(ctx, '视频 plate ' + id + ' 的 frames.json 里 count=0');
    CACHE.set(id, null);
    return null;
  }

  // 并发加载，但分批 —— 一次性 124 个 Image 同时解码会把内存顶到峰值
  const frames = new Array(count);
  const BATCH = 16;
  for (let start = 0; start < count; start += BATCH) {
    const jobs = [];
    for (let i = start; i < Math.min(start + BATCH, count); i++) {
      const im = new Image();
      im.src = new URL('frame_' + pad4(i + 1) + '.' + ext, base).href;
      jobs.push(
        new Promise((resolve) => {
          im.onload = () => resolve({ i, tex: imageToTex(ctx, im) });
          im.onerror = () => resolve({ i, tex: null });
        }),
      );
    }
    for (const got of await Promise.all(jobs)) {
      if (!got.tex) {
        warn(ctx, '视频 plate ' + id + ' 第 ' + (got.i + 1) + ' 帧读不到：' + dir + '/frame_' + pad4(got.i + 1) + '.' + ext);
        CACHE.set(id, null);
        return null;
      }
      frames[got.i] = got.tex;
    }
  }

  const plate = { id, fps, count, w: Number(meta.width) || frames[0].w, h: Number(meta.height) || frames[0].h, frames };
  CACHE.set(id, plate);
  return plate;
}

/**
 * 这一时刻该取第几帧（纯函数，clamp 到 [0, count-1]）。
 * @param {{ fps: number, count: number }} plate @param {number} t 秒（相对 plate 的入点）
 */
export function videoFrameAt(plate, t) {
  if (!plate) return null;
  const i = Math.floor(t * plate.fps);
  return plate.frames[Math.max(0, Math.min(plate.count - 1, i))];
}

/**
 * 画当前帧。`rect = [x, y, w, h]` 直接铺满（**拉伸**，不做等比）——
 * 调用方给的 rect 应该已经是目标画幅的比例；plate 分辨率一般低于成片，全屏铺满是有意的。
 * 可用 `opts.fit = 'cover'` 改成等比裁切（画面不变形，边上会裁掉一点）。
 * @param {any} ctx @param {any} plate loadVideoPlate 的返回值 @param {number[]} rect @param {number} t
 */
export function drawVideoPlate(ctx, plate, rect, t, opts = {}) {
  const { gl, comp } = ctx;
  if (!plate) {
    drawAssetPlaceholder(ctx, rect);
    return false;
  }
  const fr = videoFrameAt(plate, t);
  const [x, y, w, h] = rect;
  let box = [x, y, w, h];
  if (opts.fit === 'cover') {
    const sc = Math.max(w / plate.w, h / plate.h);
    const dw = plate.w * sc, dh = plate.h * sc;
    box = [x + (w - dw) / 2, y + (h - dh) / 2, dw, dh];
  }
  comp.draw(gl, fr, ctx.out, {
    rect: box,
    opacity: opts.opacity ?? 1,
    ...(opts.mode ? { mode: opts.mode } : {}),
    ...(opts.tint ? { tint: opts.tint } : {}),
  });
  return true;
}

/** plate 的时长（秒），用来算「播到尾巴就停在最后一帧」 */
export function videoPlateDuration(plate) {
  return plate ? plate.count / plate.fps : 0;
}
