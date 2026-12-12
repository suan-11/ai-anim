import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { deepMergeInto } from '../src/core/util.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({
  root,
  server: { middlewareMode: true, hmr: false, watch: null },
  logLevel: 'silent',
});

try {
  const { loadTaskConfig, prepareTask } = await server.ssrLoadModule('/src/tasks.js');
  const variant = await loadTaskConfig('_info-lab', { variant: 'paper' });
  assert.equal(prepareTask('_info-lab', variant).timeline.length, 2);
  const base = await loadTaskConfig('_info-lab');
  assert.equal(base.variantName, undefined);
  assert.equal(base.timeline.kind, 'seq');
  assert.equal(prepareTask('_info-lab', base).timeline.length, 3);
  assert.equal(base.timeline.kind, 'seq');

  const split = await loadTaskConfig('dune-wind-bench-trial');
  assert.equal(split.audioTracks.analysis, './audio/music.mp3');
  assert.equal(split.audioTracks.packaging, './audio/mix.mp3');
  assert.equal(split.audio.mix, './audio/mix.mp3');

  const config = {
    narration: './narration.json',
    timeline: [{ type: 'title', dur: { vo: 'cue' } }, { type: 'chart', dur: { beat: 2 } }],
  };
  const narrationSource = { lines: [{ id: 'cue', start: 0.1, dur: 1.3, text: '字幕' }] };
  const music = { bpm: 120, beats: [0, 0.37, 0.97, 1.2] };
  const task = prepareTask('fixture', config, { narrationSource, music });
  assert.equal(task.narrationData.lines[0].text, '字幕');
  assert.equal(task.timeline[0].end, 1.3);
  assert.ok(Math.abs(task.timeline[1].end - 2.27) < 1e-9);
  assert.throws(() => prepareTask('fixture', config, { music }), /找不到这句旁白/);
  const alternate = prepareTask('fixture', config, { narrationSource, music: { bpm: 120 } });
  assert.ok(Math.abs(alternate.timeline[1].end - 2.3) < 1e-9);

  const defaults = { palette: { signal: '#fff', bone: '#eee' } };
  const patched = deepMergeInto({ ...defaults }, { palette: { signal: '#000' } });
  assert.deepEqual(patched.palette, { signal: '#000', bone: '#eee' });
  assert.equal(defaults.palette.signal, '#fff');
  console.log('PASS task loading: raw config, independent variants, split audio, narration and beat timings');
} finally {
  await server.close();
}
