// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  THEATERS_REL,
  evaluateRegisteredTask,
  readRegistry,
  registerTask,
  renderTheatersSource,
  syncBridges,
  writeRegistry,
} from '../scripts/lib/remotion-registry.mjs';

function makeTmpTheaterRoot() {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'ai-anim-theater-reg-'));
  mkdirSync(path.join(tmp, 'packages', 'remotion'), { recursive: true });
  writeRegistry({ schema: 'remotion.registry/1', tasks: {} }, tmp);

  const taskDir = path.join(tmp, 'tasks', 'mini-skit');
  mkdirSync(taskDir, { recursive: true });
  writeFileSync(
    path.join(taskDir, 'task.config.mjs'),
    `export default {
  engine: 'theater',
  title: '迷你小剧场',
  width: 1280,
  height: 720,
  fps: 30,
  cast: {
    claude: { name: 'Claude', themeColor: '#e07a3f', defaultPose: 'idle', poses: {} },
  },
  stages: {
    main: { kind: 'custom', config: {} },
  },
  events: [
    { type: 'scene', stage: 'main' },
    { type: 'say', actor: 'claude', text: '测试台词', dur: 1.5 },
  ],
};\n`,
    'utf8',
  );
  return tmp;
}

test('registerTask auto-detects engine:theater and generates deterministic theaters.generated.tsx', async () => {
  const tmp = makeTmpTheaterRoot();
  try {
    const res = await registerTask('mini-skit', {}, tmp);
    assert.equal(res.entry.kind, 'theater');
    assert.equal(res.entry.eval, 'theater');
    assert.equal(res.entry.samples, 1);
    assert.equal(res.entry.composition, 'Task-mini-skit');

    const theatersFile = path.join(tmp, THEATERS_REL);
    assert.ok(existsSync(theatersFile), 'theaters.generated.tsx should exist');
    const srcA = await renderTheatersSource(readRegistry(tmp), tmp);
    const srcB = await renderTheatersSource(readRegistry(tmp), tmp);
    assert.equal(srcA, srcB);
    assert.ok(srcA.includes('Task-mini-skit'));
    assert.ok(srcA.includes('TheaterPlayer'));
    assert.ok(srcA.includes('../../tasks/mini-skit/task.config.mjs'));

    const checkOk = await syncBridges(tmp, { checkOnly: true });
    assert.equal(checkOk.ok, true);

    writeFileSync(theatersFile, '// stale\n', 'utf8');
    const checkStale = await syncBridges(tmp, { checkOnly: true });
    assert.equal(checkStale.ok, false);
    assert.equal(checkStale.stale, true);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('evaluateRegisteredTask compiles theater task via compileTheater', async () => {
  const tmp = makeTmpTheaterRoot();
  try {
    await registerTask('mini-skit', { kind: 'theater', eval: 'theater' }, tmp);
    const meta = readRegistry(tmp).tasks['mini-skit'];
    const evaluated = await evaluateRegisteredTask('mini-skit', meta, tmp);
    assert.equal(evaluated.width, 1280);
    assert.equal(evaluated.height, 720);
    assert.equal(evaluated.fps, 30);
    assert.equal(evaluated.durationInFrames, 45);
    assert.ok(Array.isArray(evaluated.segments) && evaluated.segments.length >= 1);
    assert.ok(evaluated.compiled && evaluated.compiled.beats.length >= 1);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
