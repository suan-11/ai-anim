// @ts-check
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { opt } from "../lib/cli/args.mjs";
import { collectRenderErrors, reportErrors } from "../lib/cli/gates.mjs";
import { die, log, warn } from "../lib/cli/log.mjs";
import { ROOT, pickTask, taskOut } from "../lib/cli/paths.mjs";
import { closeSession, getSession, openSession } from "../lib/cli/session.mjs";

/**
 * 解析 `--fit` 参数。
 * - `cover`（默认）：等比裁切填满目标画幅，零黑边、1:1 原生像素；
 * - `contain`：完整保留原画面，上下/左右铺暗化延展，适合全宽信息图。
 * @param {string | undefined} raw
 * @returns {'cover' | 'contain'}
 */
export function parseCoverFit(raw) {
  const s = String(raw ?? 'cover').trim().toLowerCase();
  if (s === '' || s === 'cover') return 'cover';
  if (s === 'contain') return 'contain';
  throw new Error(`--fit 仅支持 cover 或 contain，收到 "${raw}"`);
}

/**
 * 解析 `--focus` 裁切锚点（0..1，仅在 `--fit cover` 时生效）。
 * @param {string | number | undefined} raw
 * @returns {number}
 */
export function parseCoverFocus(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return 0.5;
  const s = String(raw).trim().toLowerCase();
  if (s === 'center' || s === 'mid' || s === 'middle') return 0.5;
  if (s === 'left' || s === 'top' || s === 'start') return 0;
  if (s === 'right' || s === 'bottom' || s === 'end') return 1;
  const n = Number(s);
  if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
  throw new Error(`--focus 应为 left | center | right 或 0..1 之间的数字，收到 "${raw}"`);
}

/**
 * 解析单个比例项（`native` 或 `W:H`）。
 * @param {string} token
 * @returns {{ kind: 'native' | 'ratio', label: string, suffix: string, value: number | null }}
 */
function parseRatioToken(token) {
  const t = token.trim().toLowerCase();
  if (t === 'native') return { kind: 'native', label: 'native', suffix: '', value: null };
  const m = /^(\d+(?:\.\d+)?)\s*[:x×/]\s*(\d+(?:\.\d+)?)$/.exec(t);
  if (!m) throw new Error(`无效的 --ratio 值 "${token}"（可用 both / native / 4:3 / 16:9 或 W:H）`);
  const w = Number(m[1]);
  const h = Number(m[2]);
  if (!(w > 0 && h > 0)) throw new Error(`无效的 --ratio 值 "${token}"（宽高必须大于 0）`);
  const cleanW = m[1].replace(/\.0+$/, '');
  const cleanH = m[2].replace(/\.0+$/, '');
  return {
    kind: 'ratio',
    label: `${cleanW}:${cleanH}`,
    suffix: `_${cleanW}x${cleanH}`,
    value: w / h,
  };
}

/**
 * 解析 `--ratio` 目标画幅列表（纯函数，供离线单测直接覆盖）。
 *
 * 默认策略：
 * - 未传 `--ratio` 且未显式传 `--out`：默认 `both`（原比例 + 4:3 B站首页版；若任务本身已是 4:3 自动去重只出一张）；
 * - 显式传了 `--out` 但未传 `--ratio`：默认 `native`（保持单文件外部脚本向后兼容）；
 * - 显式传了 `--ratio`：按传入项（支持逗号分隔如 `16:9,4:3` 或 `both` / `4:3` / `native`）生成并去重。
 *
 * @param {string | undefined} spec
 * @param {{ srcW?: number, srcH?: number, hasOut?: boolean }} [opts]
 * @returns {Array<{ kind: 'native' | 'ratio', label: string, suffix: string, value: number | null }>}
 */
export function parseCoverRatios(spec, opts = {}) {
  const srcW = opts.srcW ?? 1920;
  const srcH = opts.srcH ?? 1080;
  const hasOut = !!opts.hasOut;
  const srcRatio = srcW > 0 && srcH > 0 ? srcW / srcH : 16 / 9;
  const raw = spec == null || String(spec).trim() === ''
    ? (hasOut ? 'native' : 'both')
    : String(spec).trim().toLowerCase();

  if (raw === 'both') {
    /** @type {Array<{ kind: 'native' | 'ratio', label: string, suffix: string, value: number | null }>} */
    const list = [{ kind: 'native', label: 'native', suffix: '', value: null }];
    if (Math.abs(srcRatio - 4 / 3) >= 0.02) {
      list.push({ kind: 'ratio', label: '4:3', suffix: '_4x3', value: 4 / 3 });
    }
    return list;
  }

  const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error(`无效的 --ratio 值 "${spec}"`);
  /** @type {Array<{ kind: 'native' | 'ratio', label: string, suffix: string, value: number | null }>} */
  const out = [];
  const seen = new Set();
  for (const part of parts) {
    const item = parseRatioToken(part);
    const key = item.kind === 'native' ? 'native' : `${Math.round((item.value ?? 0) * 10000)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * 计算目标画幅下的输出像素尺寸、源裁切盒与目标绘制盒（纯函数）。
 *
 * - `cover`：1:1 原生像素裁切，零放大模糊、零黑边（1920×1080 → 4:3 为 1440×1080；1080×1920 → 4:3 为 1080×810）；
 * - `contain`：保留完整原画面（1920×1080 → 4:3 为 1920×1440），居中偏上放置为下沿压字留白。
 *
 * @param {number} srcW
 * @param {number} srcH
 * @param {number | null | undefined} targetRatio
 * @param {{ fit?: 'cover' | 'contain', focus?: number }} [opts]
 */
export function resolveCoverFrame(srcW, srcH, targetRatio, opts = {}) {
  const fit = opts.fit ?? 'cover';
  const focus = Math.max(0, Math.min(1, opts.focus ?? 0.5));
  if (!(srcW > 0 && srcH > 0)) throw new Error(`源画幅非法：${srcW}×${srcH}`);
  const srcRatio = srcW / srcH;

  if (!targetRatio || Math.abs(srcRatio - targetRatio) < 0.005) {
    return {
      outW: srcW,
      outH: srcH,
      sx: 0,
      sy: 0,
      sw: srcW,
      sh: srcH,
      dx: 0,
      dy: 0,
      dw: srcW,
      dh: srcH,
      fit: /** @type {'native' | 'cover' | 'contain'} */ ('native'),
      is4x3: Math.abs(srcRatio - 4 / 3) < 0.02,
    };
  }

  let outW, outH, sx, sy, sw, sh, dx, dy, dw, dh;
  if (fit === 'cover') {
    if (srcRatio > targetRatio) {
      outH = srcH;
      outW = Math.max(1, Math.round(srcH * targetRatio));
      sw = Math.min(srcW, outW);
      sh = srcH;
      sx = Math.round((srcW - sw) * focus);
      sy = 0;
    } else {
      outW = srcW;
      outH = Math.max(1, Math.round(srcW / targetRatio));
      sw = srcW;
      sh = Math.min(srcH, outH);
      sx = 0;
      sy = Math.round((srcH - sh) * focus);
    }
    dx = 0; dy = 0; dw = outW; dh = outH;
  } else {
    if (srcRatio > targetRatio) {
      outW = srcW;
      outH = Math.max(1, Math.round(srcW / targetRatio));
      dx = 0;
      dy = Math.round((outH - srcH) * 0.34);
    } else {
      outH = srcH;
      outW = Math.max(1, Math.round(srcH * targetRatio));
      dx = Math.round((outW - srcW) * 0.5);
      dy = 0;
    }
    sx = 0; sy = 0; sw = srcW; sh = srcH;
    dw = srcW; dh = srcH;
  }

  return {
    outW,
    outH,
    sx,
    sy,
    sw,
    sh,
    dx,
    dy,
    dw,
    dh,
    fit: /** @type {'native' | 'cover' | 'contain'} */ (fit),
    is4x3: Math.abs(outW / outH - 4 / 3) < 0.02,
  };
}

/**
 * 计算单张封面的输出路径（纯函数）。
 * @param {string} baseOut 默认或用户指定的输出路径（如 `out/demo/cover_12.00@2x.png` 或 `custom.png`）
 * @param {{ kind: 'native' | 'ratio', label: string, suffix: string, value: number | null }} item
 * @param {{ total?: number, hasOut?: boolean, srcRatio?: number }} [opts]
 * @returns {string}
 */
export function coverOutPath(baseOut, item, opts = {}) {
  const total = opts.total ?? 1;
  const hasOut = !!opts.hasOut;
  const srcRatio = opts.srcRatio ?? (16 / 9);

  if (hasOut && total === 1) return baseOut;
  if (item.kind === 'native') return baseOut;
  if (!hasOut && total === 1 && item.value && Math.abs(item.value - srcRatio) < 0.005) {
    return baseOut;
  }

  const ext = path.extname(baseOut) || '.png';
  const stem = ext ? baseOut.slice(0, -ext.length) : baseOut;
  // 若带 `@2x` 等倍图后缀，把 `_4x3` 插在 `@2x` 之前（cover_12.00_4x3@2x.png）
  const scaleSuffix = /(@\d+(?:\.\d+)?x)$/.exec(stem);
  if (scaleSuffix) {
    return stem.slice(0, -scaleSuffix[1].length) + item.suffix + scaleSuffix[1] + ext;
  }
  return stem + item.suffix + ext;
}

/**
 * `anim cover <任务> -t <秒>` —— 出封面（BACKLOG 1-53 + 原生 4:3 B站首页支持）。
 *
 * 与 `still` 的区别只有一层：still 出来的是"片子里的那一帧"，cover 在它上面再压
 * 底部渐变压暗 + 主标题（支持 `\n` 双行）+ 一条信号色短线 + 副标。字体用的是引擎那套
 * （Noto Sans SC / 拱形 Archivo / Plex Mono），所以封面与成片的字是同一家人。
 *
 * 默认同时产出原比例封面（16:9）与 4:3 B站首页推荐封面（避开底部 ~16% 播放量/时长安全区）：
 *
 *   node scripts/anim.mjs cover <任务> -t 12 --title "把信号拆开" --sub "SPECTRUM · 72s"
 *   node scripts/anim.mjs cover <任务> -t 12 --title "…" --ratio 4:3 --fit cover --focus center
 *   node scripts/anim.mjs cover <任务> -t 12 --title "…" --ratio 4:3 --fit contain
 *   node scripts/anim.mjs cover <任务> -t 12 --title "…" --ratio 16:9 --scale 2
 */
async function cmdCover() {
  const task = pickTask();
  const t = Number(opt('t', '6'));
  if (!Number.isFinite(t)) die('-t 需要给一个秒数，例如 -t 12');
  const title = opt('title', undefined);
  const sub = opt('sub', undefined);
  if (!title && !sub) die('封面至少要 --title 或 --sub（否则就是一张 still，用 still 更直接）');
  const scale = Number(opt('scale', '0')) || undefined;
  const scrim = opt('scrim', undefined);
  const ratioOpt = opt('ratio', opt('aspect', undefined));
  const outOpt = opt('out', opt('o', undefined));

  let fit, focus;
  try {
    fit = parseCoverFit(opt('fit', 'cover'));
    focus = parseCoverFocus(opt('focus', 'center'));
  } catch (err) {
    die(err instanceof Error ? err.message : String(err));
  }

  // 4K 封面不要覆盖 1080p 那张：文件名带上 @2x（--out 显式给了就照给的写）
  const tag = scale && scale > 1 ? `@${scale}x` : '';
  const baseOut = path.resolve(ROOT, outOpt ?? taskOut(task, `cover_${t.toFixed(2)}${tag}.png`));
  mkdirSync(path.dirname(baseOut), { recursive: true });

  await openSession({ task, scale });
  try {
    const info = getSession().info;
    const srcW = info.pw || (info.width * (info.scale || 1));
    const srcH = info.ph || (info.height * (info.scale || 1));
    const srcRatio = srcW / srcH;

    let ratioItems;
    try {
      ratioItems = parseCoverRatios(ratioOpt, { srcW, srcH, hasOut: Boolean(outOpt) });
    } catch (err) {
      die(err instanceof Error ? err.message : String(err));
    }

    const frames = ratioItems.map((item) => ({
      key: item.label,
      outPath: coverOutPath(baseOut, item, { total: ratioItems.length, hasOut: Boolean(outOpt), srcRatio }),
      ...resolveCoverFrame(srcW, srcH, item.value, { fit, focus }),
    }));

    const t0 = Date.now();
    const r = await getSession().page.evaluate(
      ([tt, o]) => /** @type {any} */ (window).__anim.cover(tt, o),
      [
        t,
        {
          title,
          sub,
          scrim: scrim === undefined ? undefined : Number(scrim),
          frames: frames.map(({ key, outW, outH, sx, sy, sw, sh, dx, dy, dw, dh, fit: fMode, is4x3 }) => ({
            key, outW, outH, sx, sy, sw, sh, dx, dy, dw, dh, fit: fMode, is4x3,
          })),
        },
      ],
    );

    const results = Array.isArray(r.outputs) ? r.outputs : [{ png: r.png, width: srcW, height: srcH }];
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      const out = results[i];
      mkdirSync(path.dirname(f.outPath), { recursive: true });
      writeFileSync(f.outPath, Buffer.from(String(out.png).split(',')[1], 'base64'));
      const ratioTag = f.is4x3 ? '4:3 B站首页' : (f.key === 'native' ? `${info.width}:${info.height}` : f.key);
      const fitNote = f.fit === 'native' ? '' : `, fit=${f.fit}`;
      log(`封面 [${ratioTag}] → ${path.relative(ROOT, f.outPath)}  (${f.outW}×${f.outH}${info.scale > 1 ? ' ×' + info.scale : ''}${fitNote}, t=${t}s, 子帧 ${r.samples}, ${elapsed}s)`);
    }

    reportErrors(getSession().info);
    const rerr = await collectRenderErrors({ take: false });
    if (rerr.count) {
      warn(`\n⚠ 封面那一帧有场景异常（${rerr.count} 帧）—— 封面是**错帧卡片**，不是画面`);
      for (const line of rerr.text.slice(0, 4)) warn('  · ' + line);
      process.exitCode = 1;
    }
  } finally { await closeSession(); }
}

export { cmdCover as run };
