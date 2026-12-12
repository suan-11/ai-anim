// @ts-check
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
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
 * 同一任务、同一组输入只打包和选择合成一次。每次 renderMedia 仍独立编码一个完整片段。
 * @param {{ compositionId: string, inputProps?: Record<string, unknown>, binariesDirectory?: string|null, forceDeviceScaleFactor?: number,
 *           onBrowserLog?: (log: any) => void }} opts
 */
export async function openRemotionSession({ compositionId, inputProps = {}, binariesDirectory = null, forceDeviceScaleFactor, onBrowserLog }) {
  const { bundle } = require('@remotion/bundler');
  const { openBrowser, selectComposition, renderStill, renderMedia } = require('@remotion/renderer');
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
    const serveUrl = await bundle({
      entryPoint: path.join(pkgDir, 'index.ts'), outDir,
      publicDir: path.join(ROOT, 'public'),
      webpackOverride: createWebpackOverride({ pkgDir, rootDir: ROOT }),
      enableCaching: true,
    });
    // 与 Remotion CLI 一样在启动时设置像素比。只传 renderMedia.scale 会改变小字号的栅格化。
    browser = await openBrowser('chrome', { browserExecutable, forceDeviceScaleFactor, logLevel: 'warn' });
    const shared = {
      serveUrl, inputProps, puppeteerInstance: browser, browserExecutable, binariesDirectory,
      timeoutInMilliseconds: renderSettings.timeoutInMilliseconds, logLevel: /** @type {const} */ ('warn'),
      ...(onBrowserLog ? { onBrowserLog } : {}),
    };
    const composition = await selectComposition({ ...shared, id: compositionId });
    return {
      composition, serveUrl, close,
      /** @param {{ frame: number, scale?: number, output?: string|null, inputProps?: Record<string, unknown> }} p */
      renderFrame({ frame, scale = 1, output = null, inputProps: overrideProps }) {
        return renderStill({
          ...shared, composition, frame, scale, output, imageFormat: 'png', overwrite: true,
          inputProps: overrideProps ?? inputProps,
        });
      },
      /** @param {{ output: string, start: number, end: number, scale: number, crf: number, onFrame?: (n: number) => void }} p */
      renderVideo({ output, start, end, scale, crf, onFrame }) {
        // 与 packages/remotion/remotion.config.ts 同档。音轨由 CLI 在所有片段拼完后统一封装。
        return renderMedia({
          ...shared, composition, outputLocation: output, frameRange: [start, end], scale, crf,
          imageFormat: renderSettings.imageFormat, concurrency: renderSettings.concurrency,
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
