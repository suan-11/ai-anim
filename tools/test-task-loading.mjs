import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { MusicData } from '../src/core/audio.js';
import { analysisPaths } from '../src/core/task-media.js';
import { build, cut } from '../src/timeline.js';
import { deepMergeInto } from '../src/core/util.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({
  root,
  server: { middlewareMode: true, hmr: false, watch: null },
  logLevel: 'silent',
});

try {
  const { loadTask, loadTaskConfig, prepareTask } = await server.ssrLoadModule('/src/tasks.js');
  const variant = await loadTaskConfig('_info-lab', { variant: 'paper' });
  assert.equal(prepareTask('_info-lab', variant).timeline.length, 2);
  const base = await loadTaskConfig('_info-lab');
  assert.equal(base.variantName, undefined);
  assert.equal(base.timeline.kind, 'seq');
  assert.equal(prepareTask('_info-lab', base).timeline.length, 3);
  assert.equal(base.timeline.kind, 'seq');

  await assert.rejects(() => loadTaskConfig('_info-lab', { variant: 'toString' }), /没有变体/);
  const split = await loadTaskConfig('dune-wind-bench-trial');
  assert.equal(split.audioTracks.analysis, './audio/music.mp3');
  assert.equal(split.audioTracks.packaging, './audio/mix.mp3');
  assert.equal(split.audio.mix, './audio/mix.mp3');

  assert.deepEqual(analysisPaths(split), ['audio/music.analysis.json']);
  assert.deepEqual(analysisPaths({ audio: './source/bed.wav', analysis: './custom.json' }),
    ['./custom.json', 'source/bed.analysis.json', 'audio/bed.analysis.json']);
  assert.deepEqual(analysisPaths({}), []);
  const beatTable = 'data:application/json,' + encodeURIComponent(JSON.stringify({ beats: [0, 0.37, 0.97, 1.2] }));
  const silent = await MusicData.load('', { analysisUrl: analysisPaths({ analysis: beatTable }) });
  assert.equal(silent.hasAudio, false);
  assert.equal(silent.timeOfBeat(2), 0.97);
  const fallback = await MusicData.load('', { analysisUrl: ['data:application/json,{}', beatTable] });
  assert.deepEqual(fallback.beats, silent.beats);
  await assert.rejects(() => MusicData.load('', { analysisUrl: 'data:application/json,{}' }), /beats/);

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

  // 直接写 cut 数组也要等旁白和实测拍点，不能把缺少 start/end 的节点交给 Engine.load。
  const scene = { id: 'one', render() {} };
  const cuts = [cut(scene, { dur: { vo: 'cue' } }), cut(scene, { dur: { beat: 2 }, overlap: 0.1 })];
  const hand = prepareTask('fixture', { ...config, timeline: cuts }, { narrationSource, music });
  assert.equal(hand.timeline[0].end, 1.3);
  assert.ok(Math.abs(hand.timeline[1].start - 1.2) < 1e-9);
  assert.ok(Math.abs(hand.timeline[1].end - 2.17) < 1e-9);
  assert.equal(cuts[0].start, undefined);

  // 单文件播放器直接调用 build()。绝对秒、交叠和段上的附加字段都要保留。
  const timed = [{ id: 'x', scene, start: 1, end: 2.42, note: 'first' }, { id: 'y', scene, start: 2.3, end: 2.7 }];
  for (const items of [build(timed), prepareTask('fixture', { timeline: timed }).timeline]) {
    assert.deepEqual(items, timed);
    assert.notEqual(items[0], timed[0], '引擎附加的 _layer 不能写回模块缓存');
  }
  assert.throws(() => build([timed[0], cuts[1]]), /不能混写/);
  const timingOnly = [{ id: 'intro', start: 1, end: 3 }];
  assert.throws(() => prepareTask('fixture', { timeline: timingOnly }), /时间线不合法/);
  assert.deepEqual(build(timingOnly, {}, { allowTimingOnly: true }), timingOnly);
  const compat = await loadTask('dune-wind-bench-trial', { narrationData: task.narrationData });
  assert.equal(compat.audio, split.audioTracks.analysis);
  assert.equal(compat.audioTracks.packaging, './audio/mix.mp3');
  assert.equal(compat.narrationData, task.narrationData);
  assert.equal((await loadTaskConfig('dune-wind-bench-trial')).audio.mix, './audio/mix.mp3');

  const defaults = { palette: { signal: '#fff', bone: '#eee' } };
  const patched = deepMergeInto({ ...defaults }, { palette: { signal: '#000' } });
  assert.deepEqual(patched.palette, { signal: '#000', bone: '#eee' });
  assert.equal(defaults.palette.signal, '#fff');
  console.log('PASS task loading: raw config, independent variants, split audio, narration and beat timings');
} finally {
  await server.close();
}
