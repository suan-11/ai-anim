// @ts-check
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from './paths.mjs';
import { createWebpackOverride, renderSettings } from '../../../packages/remotion/webpack-override.mjs';

const require = createRequire(import.meta.url);

export function localBrowser() {
  if (process.env.ANIM_REMOTION_BROWSER_EXECUTABLE) return process.env.ANIM_REMOTION_BROWSER_EXECUTABLE;
  if (process.platform !== 'win32') return undefined;
  const edge = process.env.ANIM_CHANNEL === 'msedge';
  const relative = edge ? 'Microsoft/Edge/Application/msedge.exe' : 'Google/Chrome/Application/chrome.exe';
  return [process.env.ProgramW6432, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    .filter(Boolean).map((root) => path.join(root, relative)).find(existsSync);
}

/**
 * 非连续时刻各自截帧。一次只保留一批 PNG，按请求顺序发布，即使有同名文件也不会抢写。
 * 整批结束后再传播错误，防止关闭会话时还有页面在渲染。
 * @template {{ frame: number, scale: number }} T
 * @param {{renderFrame: (p: {frame: number, scale: number}) => Promise<{buffer: Buffer | null}>}} session
 * @param {T[]} requests
 * @param {(request: T, buffer: Buffer) => void | Promise<void>} publish
 */
export async function renderStills(session, requests, publish) {
  const limit = renderSettings.concurrency;
  for (let i = 0; i < requests.length; i += limit) {
    const batch = requests.slice(i, i + limit);
    const results = await Promise.allSettled(batch.map(async ({ frame, scale }) => session.renderFrame({ frame, scale })));
    for (const [j, result] of results.entries()) {
      if (result.status === 'rejected') throw result.reason;
      const { buffer } = result.value;
      if (!buffer?.length) throw new Error(`Remotion 在帧 ${batch[j].frame} 生成了空 PNG`);
      await publish(batch[j], buffer);
    }
  }
}

/**
 * 同一浏览器的标签会轮流抢前台，拖慢 Remotion 的逐帧就绪等待。仅对本会话中新建的
 * 空白渲染页请求独立的无头窗口，帧号分配、截图和关闭仍全部交给 Remotion。
 * Remotion 4.0.404 暂无窗口选项。缺少连接接口或浏览器不支持时沿用原调用。
 */
export function separateRenderWindows(browser) {
  const connection = browser.connection;
  if (typeof connection?.send !== 'function') return;
  const send = connection.send.bind(connection);
  let enabled = true;
  // 只读连接无法替换方法，Reflect.set 返回 false 时继续使用原接口。
  Reflect.set(connection, 'send', async (method, ...args) => {
    const params = args[0];
    if (enabled && method === 'Target.createTarget' && params?.url === 'about:blank' && params.newWindow == null) {
      try { return await send(method, { ...params, newWindow: true }, ...args.slice(1)); }
      catch (err) {
        if (!/newWindow|not supported|invalid parameters|unsupported/i.test(String(err))) throw err;
        enabled = false;
      }
    }
    return send(method, ...args);
  });
}

/**
 * 同一任务、同一组输入只打包和选择合成一次。每次 renderMedia 仍独立编码一个完整片段。
 * @param {{ compositionId: string, inputProps?: Record<string, unknown>, binariesDirectory?: string|null, forceDeviceScaleFactor?: number,
 *           onBrowserLog?: (log: any) => void }} opts
 */
export async function openRemotionSession({ compositionId, inputProps = {}, binariesDirectory = null, forceDeviceScaleFactor, onBrowserLog }) {
  const { bundle } = require('@remotion/bundler');
  const { openBrowser, selectComposition, renderStill, renderFrames, renderMedia } = require('@remotion/renderer');
  const pkgDir = path.join(ROOT, 'packages', 'remotion');
  const browserExecutable = localBrowser() ?? null;
  const tempRoot = path.resolve(tmpdir());
  const outDir = mkdtempSync(path.join(tempRoot, 'ai-anim-remotion-'));
  const cleanBundle = () => {
    if (path.dirname(outDir) !== tempRoot || !path.basename(outDir).startsWith('ai-anim-remotion-')) return;
    try { rmSync(outDir, { recursive: true, force: true }); }
    catch (err) { console.warn('无法清理 Remotion 临时目录', outDir, err); }
  };
  process.once('exit', cleanBundle);
  let browser;
  const close = async () => {
    try { await browser?.close({ silent: true }); }
    finally {
      process.off('exit', cleanBundle);
      cleanBundle();
    }
  };
  try {
    // 打包和浏览器互不依赖。失败时先等两边结束，保证临时目录和浏览器都可回收。
    // Chrome 启动时同步设置像素比。只传 renderMedia.scale 会改变小字号的栅格化。
    const [built, opened] = await Promise.allSettled([
      bundle({
        entryPoint: path.join(pkgDir, 'index.ts'), outDir,
        publicDir: path.join(ROOT, 'public'),
        webpackOverride: createWebpackOverride({ pkgDir, rootDir: ROOT }),
        enableCaching: true,
      }),
      openBrowser('chrome', { browserExecutable, forceDeviceScaleFactor, logLevel: 'warn' }),
    ]);
    if (opened.status === 'fulfilled') browser = opened.value;
    if (built.status === 'rejected') throw built.reason;
    if (opened.status === 'rejected') throw opened.reason;
    const serveUrl = built.value;
    const shared = {
      serveUrl, inputProps, puppeteerInstance: browser, browserExecutable, binariesDirectory,
      timeoutInMilliseconds: renderSettings.timeoutInMilliseconds, logLevel: /** @type {const} */ ('warn'),
      ...(onBrowserLog ? { onBrowserLog } : {}),
    };
    const composition = await selectComposition({ ...shared, id: compositionId });
    if (browserExecutable) separateRenderWindows(browser);
    return {
      composition, serveUrl, close,
      /** @param {{ frame: number, scale?: number, output?: string|null, inputProps?: Record<string, unknown> }} p */
      renderFrame({ frame, scale = 1, output = null, inputProps: overrideProps }) {
        return renderStill({
          ...shared, composition, frame, scale, output, imageFormat: 'png', overwrite: true,
          inputProps: overrideProps ?? inputProps,
        });
      },
      /**
       * 连续无损帧复用页面。回调可能乱序，必须按原片帧号写入，不能按完成顺序编号。
       * @param {{ fromFrame: number, count: number, scale?: number, outputForFrame: (frame: number) => string }} p
       */
      async renderSequence({ fromFrame, count, scale = 1, outputForFrame }) {
        const end = fromFrame + count - 1;
        const seen = new Set();
        await renderFrames({
          ...shared, composition, frameRange: [fromFrame, end], scale, imageFormat: 'png', muted: true,
          // 无损帧的页面和像素缓冲占用较大。两页并行在原生与 WebGL 样片上均快于四页。
          concurrency: Math.min(2, renderSettings.concurrency), outputDir: null,
          onStart() {}, onFrameUpdate() {},
          onFrameBuffer(buffer, frame) {
            if (!Number.isInteger(frame) || frame < fromFrame || frame > end || seen.has(frame) || !buffer.length) {
              throw new Error(`Remotion 连续帧异常，收到帧 ${frame}，预期 ${fromFrame}–${end} 各一张 PNG`);
            }
            writeFileSync(outputForFrame(frame), buffer);
            seen.add(frame);
          },
        });
        if (seen.size !== count) throw new Error(`Remotion 连续帧不完整，收到 ${seen.size}/${count} 帧`);
      },
      /** @param {{ output: string, start: number, end: number, scale: number, crf: number, onFrame?: (n: number) => void, pages?: number }} p */
      renderVideo({ output, start, end, scale, crf, onFrame, pages }) {
        // 与 packages/remotion/remotion.config.ts 同档。音轨由 CLI 在所有片段拼完后统一封装。
        const concurrency = Math.min(pages ?? Infinity, renderSettings.concurrency, end - start + 1);
        return renderMedia({
          ...shared, composition, outputLocation: output, frameRange: [start, end], scale, crf,
          imageFormat: renderSettings.imageFormat, concurrency,
          codec: 'h264', muted: true, overwrite: true,
          onProgress: ({ renderedFrames }) => onFrame?.(renderedFrames),
        });
      },
    };
  } catch (err) {
    await close().catch(() => {});
    throw err;
  }
}
