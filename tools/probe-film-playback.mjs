/** node tools/probe-film-playback.mjs — 用同一份分轨任务验证三种 HTML 播放模式。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchBrowser, ROOT } from './lib/probe-page.mjs';

const task = 'dune-wind-bench-trial';
const dir = path.join(ROOT, 'out', '_film-playback');
const audioDir = path.join(ROOT, 'tasks', task, 'audio');
const mix = readFileSync(path.join(audioDir, 'mix.mp3'));
const score = JSON.parse(readFileSync(path.join(audioDir, 'music.analysis.json'), 'utf8'));
const narration = JSON.parse(readFileSync(path.join(audioDir, 'narration.json'), 'utf8'));
mkdirSync(dir, { recursive: true });
const modes = { inline: [], external: ['--max-audio', '0'], silent: ['--no-audio'] };
const browser = await launchBrowser();
try {
  for (const [mode, args] of Object.entries(modes)) {
    const file = path.join(dir, `${mode}.html`);
    execFileSync(process.execPath, ['tools/film-html.mjs', task, '--out', file, ...args], { cwd: ROOT });
    const page = await browser.newPage({ viewport: { width: 320, height: 540 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(file).href);
    await page.waitForFunction(() => window.__film && (!window.__film.audio || window.__film.audio.readyState >= 1));
    const meta = await page.evaluate(() => {
      const { audio, engine, total } = window.__film;
      return { src: audio?.src, beats: engine.music.beats, lines: engine.captions?.lines.map(l => l.text),
        total, fps: engine.fps, fits: document.documentElement.scrollWidth <= innerWidth };
    });
    assert.deepEqual(meta.beats, score.beats);
    assert.deepEqual(meta.lines, narration.lines.map(l => l.text));
    assert.ok(meta.fits && meta.total > 0 && meta.fps === 24);
    if (mode === 'inline') assert.ok(meta.src === 'data:audio/mpeg;base64,' + mix.toString('base64'));
    if (mode === 'external') assert.ok(readFileSync(fileURLToPath(meta.src)).equals(mix));
    if (mode === 'silent') assert.equal(meta.src, undefined);

    const checkTime = async (expected) => {
      const [t, sound] = await page.evaluate(() => [window.__film.t, window.__film.audio?.currentTime]);
      assert.ok(Math.abs(expected - t) < 1e-6, `${mode}: 画面 ${t}，期望 ${expected}`);
      if (mode !== 'silent') assert.ok(Math.abs(t - sound) < 0.002, `${mode}: 画面 ${t}，音频 ${sound}`);
    };
    await page.evaluate(() => { window.__film.t = 4.8; });
    await checkTime(4.8);
    await page.locator('#seek').focus();
    await page.keyboard.press('ArrowRight');
    await checkTime(4.8 + 1 / meta.fps);
    await page.keyboard.press('ArrowLeft');
    await checkTime(4.8);
    await page.locator('#seek').fill('500');
    await checkTime(meta.total / 2);
    await page.evaluate(() => { window.__film.t = window.__film.total; });
    await page.locator('#play').click();
    await page.waitForFunction(() => window.__film.t > 0 && window.__film.t < window.__film.total / 2, null, { timeout: 5000 });
    if (mode !== 'silent') {
      await page.waitForFunction(() => window.__film.audio.currentTime > 0 && !window.__film.audio.paused);
    }
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.evaluate(() => !window.__film.audio || window.__film.audio.paused));
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`PASS ${mode} · 混音选择、拍点、字幕、窄屏、跳转、逐帧、重播`);
  }
} finally {
  await browser.close();
}
