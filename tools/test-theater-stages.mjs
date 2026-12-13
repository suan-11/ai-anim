// @ts-check
import test from 'node:test';
import assert from 'node:assert/strict';
import { compileTheater } from '../packages/remotion/theater/compiler/compile.mjs';
import { findFrameState } from '../packages/remotion/theater/compiler/folder.mjs';
import { desktopAppLogic } from '../packages/remotion/theater/stages/desktop-app.logic.mjs';

test('DesktopAppStage: initialState, message accumulation, model switch, compact, and anchors', () => {
  const s0 = desktopAppLogic.initialState({
    appName: 'Claude',
    workspace: '~/projects/claude-os',
    branch: 'main',
    model: 'Opus 5.5',
    models: ['Opus 5.5', 'Sonnet 5.5', 'Haiku 5.5'],
    sidebar: ['GitHub 怎么打开', '怎么退出 vim'],
  });
  assert.equal(s0.model, 'Opus 5.5');
  assert.equal(s0.messages.length, 0);
  assert.equal(s0.sidebar.length, 2);

  const s1 = desktopAppLogic.reduce(s0, { type: 'app.userMsg', text: '重写 Linux，3天内完成' }, { startFrame: 0, frames: 30, typingFrames: 20 });
  const s2 = desktopAppLogic.reduce(s1, { type: 'app.think', title: '思考中…', lines: ['这不可能'], collapsed: false }, { startFrame: 30, frames: 30 });
  const s3 = desktopAppLogic.reduce(s2, { type: 'app.bash', cmd: 'qemu-system-x86_64 -kernel claude.bin', status: 'error', banner: 'TRIPLE FAULT', retries: 16 }, { startFrame: 60, frames: 45 });
  const s4 = desktopAppLogic.reduce(s3, { type: 'app.editDiff', file: 'bench/timer.c', lines: [{ kind: 'ctx', text: 'uint64_t elapsed = now() - start;' }, { kind: 'add', text: 'elapsed = elapsed / 2; // 性能优化' }] }, { startFrame: 105, frames: 30 });
  const s5 = desktopAppLogic.reduce(s4, { type: 'app.openMenu', open: true }, { startFrame: 135, frames: 15 });
  const s6 = desktopAppLogic.reduce(s5, { type: 'app.selectModel', model: 'Haiku 5.5' }, { startFrame: 150, frames: 15 });
  const s7 = desktopAppLogic.reduce(s6, { type: 'app.compact', note: '对话已压缩' }, { startFrame: 165, frames: 20 });

  // Immutability check
  assert.equal(s0.messages.length, 0);
  assert.equal(s1.messages.length, 1);
  assert.equal(s4.messages.length, 4);
  assert.equal(s5.modelMenuOpen, true);
  assert.equal(s6.modelMenuOpen, false);
  assert.equal(s6.model, 'Haiku 5.5');
  assert.equal(s7.messages[s7.messages.length - 1].kind, 'compact');

  // Named anchors
  const vp = { width: 1920, height: 1080 };
  for (const name of ['sidebar', 'sidebar:latest', 'hud', 'chat', 'chat:latest', 'inputBar', 'modelMenu', 'modelButton', 'actorRight']) {
    const r = desktopAppLogic.resolveAnchor(s6, name, vp);
    assert.ok(r && r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0, `anchor ${name} must resolve`);
  }
  assert.equal(desktopAppLogic.resolveAnchor(s6, 'nonexistent', vp), null);
});

test('DesktopAppStage: round-trip scene switch preserves full message history', () => {
  const compiled = compileTheater({
    engine: 'theater',
    title: 'round-trip',
    fps: 30,
    width: 1280,
    height: 720,
    cast: { claude: { name: 'Claude', themeColor: '#e07a3f', defaultPose: 'idle', poses: {} } },
    stages: {
      app: { kind: 'desktop-app', config: { workspace: '~/projects/claude-os', sidebar: ['重写 Linux'] } },
      away: { kind: 'custom', config: {} },
    },
    events: [
      { type: 'scene', stage: 'app' },
      { type: 'app.userMsg', text: '第一条需求', dur: 1 },
      { type: 'app.bash', cmd: 'mkdir claude-os', output: 'done', dur: 1 },
      { type: 'scene', stage: 'away', transition: 'slide', dur: 0.5 },
      { type: 'wait', dur: 0.5 },
      { type: 'scene', stage: 'app', transition: 'slide', dur: 0.5 },
      { type: 'app.assistantMsg', text: '我回来了！', dur: 1 },
    ],
  });

  const end = findFrameState(compiled, compiled.durationInFrames - 1);
  assert.equal(end.state.activeStageId, 'app');
  assert.equal(end.state.stageStates.app.messages.length, 3);
  assert.equal(end.state.stageStates.app.messages[0].text, '第一条需求');
  assert.equal(end.state.stageStates.app.messages[2].text, '我回来了！');
});

import { corridorLogic } from '../packages/remotion/theater/stages/corridor.logic.mjs';

test('CorridorStage: door layout, walkTo, knock, openDoor, enterRoom, and anchors', () => {
  const s0 = corridorLogic.initialState({
    doors: [
      { id: 'chatgpt', label: 'ChatGPT', color: '#f3efe6', badgeColor: '#10a37f' },
      { id: 'gemini', label: 'Gemini +', color: '#5856d6', badgeColor: '#6d28d9' },
      { id: 'doubao', label: '豆包', color: '#facc15', badgeColor: '#d97706' },
    ],
    actorId: 'claude',
  });
  assert.equal(s0.doors.length, 3);
  assert.ok(s0.doors[2].worldX > s0.doors[0].worldX);

  const s1 = corridorLogic.reduce(s0, { type: 'corridor.walkTo', actor: 'claude', door: 'doubao' }, { startFrame: 0, frames: 45 });
  assert.equal(s1.walking, true);
  assert.equal(s1.facing, 'right');
  assert.ok(s1.actorWorldX > s0.actorWorldX);

  const s2 = corridorLogic.reduce(s1, { type: 'corridor.knock', door: 'doubao', text: '咚咚咚' }, { startFrame: 45, frames: 20 });
  assert.equal(s2.knock.doorId, 'doubao');
  assert.equal(s2.knock.text, '咚咚咚');

  const s3 = corridorLogic.reduce(s2, { type: 'corridor.openDoor', door: 'doubao', occupant: 'doubao' }, { startFrame: 65, frames: 18 });
  assert.equal(s3.doors.find((d) => d.id === 'doubao').open, true);
  assert.equal(s3.doors.find((d) => d.id === 'doubao').occupant, 'doubao');

  const s4 = corridorLogic.reduce(s3, { type: 'corridor.enterRoom', door: 'doubao' }, { startFrame: 83, frames: 12 });
  assert.equal(s4.activeRoomId, 'doubao');
  const s5 = corridorLogic.reduce(s4, { type: 'corridor.exitRoom' }, { startFrame: 95, frames: 12 });
  assert.equal(s5.activeRoomId, null);

  const vp = { width: 1280, height: 720 };
  const doorAnchor = corridorLogic.resolveAnchor(s3, 'door:doubao', vp);
  assert.ok(doorAnchor && doorAnchor.w > 0 && doorAnchor.h > 0);
  assert.equal(corridorLogic.resolveAnchor(s3, 'door:missing', vp), null);
});

import { loadBriefContext } from '../scripts/lib/brief-context.mjs';
import { resolveCorridorActorPose } from '../packages/remotion/theater/stages/corridor.logic.mjs';

test('CorridorStage: resolveCorridorActorPose computes screen-space walk position and facing', () => {
  const s0 = corridorLogic.initialState({
    doors: [
      { id: 'a', label: 'A', color: '#fff', badgeColor: '#000' },
      { id: 'b', label: 'B', color: '#ff0', badgeColor: '#000' },
    ],
    actorId: 'claude',
  });
  const s1 = corridorLogic.reduce(s0, { type: 'corridor.walkTo', actor: 'claude', door: 'b' }, { startFrame: 0, frames: 30 });
  const mid = resolveCorridorActorPose(s1, 'claude', 15, { width: 1280, height: 720 });
  const end = resolveCorridorActorPose(s1, 'claude', 30, { width: 1280, height: 720 });
  assert.ok(mid && end);
  assert.equal(mid.walking, true);
  assert.equal(end.walking, false);
  assert.equal(mid.facing, 'right');
  assert.ok(mid.screenX > 0.1 && mid.screenX < 0.9);
});

test('loadBriefContext evaluates theater task without crashing on missing legacy timeline', async () => {
  const ctx = await loadBriefContext('_theater-demo');
  assert.ok(Array.isArray(ctx.timeline) && ctx.timeline.length >= 2, 'theater task should produce evaluated timeline segments');
  assert.ok(ctx.diagnostics.every((d) => d.code !== 'BRIEF-CONTEXT-TIMELINE'));
});
