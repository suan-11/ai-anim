/**
 * Remotion 迁移 · 阶段 3：旧引擎 WebGL 桥。
 *
 * 思路：**不重写场景** —— paperfold 的五个镜头（hook/bridge/mechanism/data/close）
 * 连同共享背景、转场、后处理、字幕，全部由旧引擎 `Engine.render(t)` 原样画出；
 * Remotion 只负责帧时钟与取帧。这正好验证阶段 3 的核心命题：
 *   「复杂 WebGL 镜头能否由 Remotion 帧号驱动、任意 seek、可重复渲染」。
 *
 * 生命周期（对照 src/core/engine.js）：
 *   · 初始化：组件挂载时建离屏 canvas → new Engine() → engine.load(spec)（async，
 *     含 shader 编译 / 场景 setup / 字体加载），用 delayRender 挡住截帧直到就绪；
 *   · 每帧：engine.render(t, { samples: 1 }) → readPixels()（线性→sRGB）→ 画进可见 canvas；
 *   · 卸载：engine.dispose() + loseContext，避免 WebGL 上下文泄漏（Chrome 16 个上限）。
 *
 * 确定性：render(t) 是 t 的纯函数（AGENTS §0），samples=1 无子帧平均，
 * 同一 t 无论之前渲过什么帧结果一致 —— 随机跳帧验收由此成立。
 */
import React from 'react';
import { useDelayRender, useCurrentFrame, useVideoConfig, AbsoluteFill, cancelRender, useRemotionEnvironment, staticFile } from 'remotion';

export type EngineBridgeProps = {
  /** 任务 id（用于唯一缓存键，避免同 title 不同任务碰撞） */
  taskId?: string;
  /** 允许跳过不支持字段检查（例如仅作元数据声明、场景不读 lyrics 的桥） */
  allowUnsupported?: boolean;
  /** 任务模块（task.config.mjs 的命名空间），由入口显式 import */
  taskMod: any;
  /** 已解析的旁白表（字符串路径的 narration 由调用方读文件注入） */
  narrationData?: any;
  /** 音频分析结果（可选；paperfold 场景不读 f.a，缺省 SILENT 即可） */
  music?: any;
  /** 预计算音频特征 json（bed.analysis.json）—— 有它就不需要浏览器解码音频 */
  analysis?: any;
  /** 节奏表（tasks/<任务>/rhythm.json）—— cinematic/datafield 读 f.rhythm 做显著性塑形 */
  rhythm?: any;
  /** 每帧采样数：1 = 无运动模糊（确定性验收）；'auto' = 旧引擎自适应子帧 */
  samples?: number | 'auto';
  /** 快门（samples>1 时有效），对照旧引擎默认 0.5 */
  shutter?: number;
};

type EngineEntry = { refs: number; engine: any; ready: Promise<any> };
type BridgeState = { taskMod: any; key: string; lease: { released: boolean }; engine?: any; error?: string; settle?: () => void };

function disposeEngine(engine: any) {
  try { engine.dispose(); }
  finally { engine.gl?.ctx?.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** Small JSON/FNV fingerprint for render inputs that affect the cached engine. */
function dataFingerprint(value: unknown): string {
  let text: string;
  try { text = JSON.stringify(value) ?? String(value); }
  catch { text = String(value); }
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${text.length}:${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

const engineCache = new WeakMap<object, Map<string, EngineEntry>>();

export const EngineBridge: React.FC<EngineBridgeProps> = ({
  taskId, allowUnsupported = false, taskMod, narrationData, music, analysis, rhythm, samples = 1, shutter,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { delayRender, continueRender } = useDelayRender();
  const { isRendering } = useRemotionEnvironment();
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [state, setState] = React.useState<BridgeState | null>(null);

  // ⚠ 缓存键要覆盖所有初始化期会影响画面的输入；同 taskId 不同旁白/音乐分析/节奏/快门不可串用。
  const cacheKey = React.useMemo(() => [
    taskId ?? taskMod?.default?.title ?? 'task', `${width}x${height}`, fps, allowUnsupported,
    samples === 'auto' ? 'auto' : 'fixed', `shutter=${shutter ?? 'default'}`,
    `narration=${dataFingerprint(narrationData)}`,
    `analysis=${dataFingerprint(analysis)}`,
    `rhythm=${dataFingerprint(rhythm)}`,
    `music=${dataFingerprint(music)}`,
  ].join('@'), [taskId, taskMod, width, height, fps, allowUnsupported, samples, shutter, narrationData, analysis, rhythm, music]);
  React.useLayoutEffect(() => {
    const lease = { released: false };
    let settled = false;
    const handle = delayRender('engine-init');
    const settle = () => {
      if (!settled) {
        settled = true;
        continueRender(handle);
      }
    };
    let cache = engineCache.get(taskMod);
    if (!cache) {
      cache = new Map();
      engineCache.set(taskMod, cache);
    }
    const entries = cache;
    const init = async () => {
      let engine;
      try {
        const { Engine } = await import('@/engine/engine');
        const { makePalette } = await import('@/engine/palette');
        const { resolveStyle } = await import('@/engine/style');
        const { build, isConfigNode } = await import('@/engine/timeline');
        const { makeNarration } = await import('@/engine/narration');
        const { MusicData } = await import('@/engine/audio');

        const spec = taskMod.default ?? taskMod;
        if (!allowUnsupported) {
          if (spec.fonts) {
            throw new Error(`EngineBridge 暂不支持任务级 fonts（${JSON.stringify(spec.fonts)}），请改用 --renderer legacy`);
          }
          if (spec.lyrics) {
            throw new Error(`EngineBridge 暂不支持 lyrics（${JSON.stringify(spec.lyrics)}），请改用 --renderer legacy`);
          }
        }
        const styleResolved = resolveStyle(spec);
        const palette = makePalette({ ...(styleResolved?.palette ?? {}), ...(spec.palette ?? {}) });

        // 音乐：优先预计算 analysis（与 CLI still 同口径），否则调用方给的 music，再否则 SILENT
        const musicObj = analysis?.beats ? new MusicData(analysis, {}) : (music ?? null);

        // 内联旁白与注入旁白统一归一，时间线 build 与 engine.load 共用一份（防止内联旁白字幕丢失）
        const nd = narrationData ?? (spec.narration && typeof spec.narration !== 'string'
          ? makeNarration(spec.narration, { duration: spec.duration }) : null);

        // 时间线：与 src/tasks.js 同一条选路（配置档/seq 走 build，已展开数组原样）
        let timeline = spec.timeline;
        const laidOut = Array.isArray(timeline) && !timeline.some(isConfigNode);
        if (!laidOut) {
          timeline = build(timeline, {
            ...(musicObj ? { beats: musicObj.beats, downbeats: musicObj.downbeats, bpm: musicObj.bpm } : {}),
            narration: nd,
          });
        }

        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        engine = new Engine(canvas, { width, height, scale: 1, fps, palette });
        // HUD 默认开（engine.js:133 this.hud=true）——离屏导出必须关，否则画面带调试读数。
        engine.hud = false;

        await engine.load({
          timeline,
          title: spec.title,
          duration: spec.duration,
          music: musicObj,
          rhythm: rhythm ?? null,
          narration: nd,
          worldPass: taskMod.world ?? spec.world ?? null,
          styleResolved,
          captions: spec.captions ?? null,
        });
        // 字体就绪（与 app.js 同一步：第一帧之前加载，否则拍到方框）
        await engine.hud2d.type.load([staticFile('fonts/fonts.css')]).catch(() => {});
        for (const it of engine.timeline) it._layer?.type?.clearCache?.();

        if (engine.errors.length) {
          throw new Error('引擎装载错误：' + engine.errors.join('；'));
        }
        return engine;
      } catch (error) {
        if (engine) disposeEngine(engine);
        throw error;
      }
    };

    let entry = entries.get(cacheKey);
    if (!entry) {
      const pending: EngineEntry = { refs: 0, engine: null, ready: init() };
      pending.ready = pending.ready.then(engine => {
        if (pending.refs === 0) {
          entries.delete(cacheKey);
          disposeEngine(engine);
        } else {
          pending.engine = engine;
        }
        return engine;
      }, error => {
        entries.delete(cacheKey);
        throw error;
      });
      entries.set(cacheKey, pending);
      entry = pending;
    }
    const acquired = entry;
    acquired.refs++;
    void acquired.ready.then(engine => {
      if (lease.released) return;
      setState({ taskMod, key: cacheKey, lease, engine, settle });
    }, cause => {
      if (lease.released) return;
      const error = cause instanceof Error ? cause : new Error(String(cause));
      if (isRendering) {
        settled = true;
        cancelRender(error);
      } else {
        setState({ taskMod, key: cacheKey, lease, error: error.message });
        settle();
      }
    });
    return () => {
      lease.released = true;
      settle();
      acquired.refs--;
      if (acquired.refs === 0 && acquired.engine) {
        entries.delete(cacheKey);
        disposeEngine(acquired.engine);
      }
    };
    // The key covers initialization inputs. The task module also identifies its cache.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskMod, cacheKey]);

  const current = state && !state.lease.released && state.taskMod === taskMod && state.key === cacheKey ? state : null;

  // 每帧绘制：t = frame / fps，纯函数求值。
  React.useEffect(() => {
    const cv = canvasRef.current;
    const engine = current?.engine;
    if (!current || !engine || !cv || current.lease.released) return;
    const t = frame / fps;
    const prevErrors = engine.renderErrors?.length ?? 0;
    engine.render(t, { samples, shutter, seeked: true, preview: false });
    if ((engine.renderErrors?.length ?? 0) > prevErrors) {
      const e = engine.renderErrors[engine.renderErrors.length - 1];
      cancelRender(new Error(`[EngineBridge] render error @t=${t.toFixed(3)}s (${e.id ?? 'scene'}): ${e.message}`));
      return;
    }
    const buf = engine.readPixels(); // Uint8Array RGBA，行序自下而上，已 sRGB 编码
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(width, height);
    const row = width * 4;
    for (let y = 0; y < height; y++) {
      const src = (height - 1 - y) * row;
      img.data.set(buf.subarray(src, src + row), y * row);
    }
    ctx.putImageData(img, 0, 0);
    current.settle?.();
  }, [frame, fps, width, height, samples, shutter, current]);

  if (current?.error) {
    return (
      <AbsoluteFill style={{ background: '#200', color: '#f88', justifyContent: 'center', alignItems: 'center', fontFamily: 'monospace', fontSize: 24, padding: 40 }}>
        EngineBridge 初始化失败：{current.error}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <canvas ref={canvasRef} width={width} height={height} style={{ width: '100%', height: '100%' }} />
    </AbsoluteFill>
  );
};
