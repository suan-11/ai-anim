#!/usr/bin/env node
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planOpeningSamples, planPayoffEvidence, openingInSelection, evaluateOpeningReview, openingReviewTemplate, openingPolicy, openingSourceSignature, normalizeOpeningOptions, evidenceDigest, readOpeningReview } from '../scripts/lib/opening.mjs';
import { fileHash } from '../scripts/lib/render-stamp.mjs';

const times = planOpeningSamples({ duration: 12, fps: 60, events: [{ time: 0.43 }] });
for (const t of [0, 0.25, 0.5, 0.75, 1, 1.5, 2, 2.5]) assert(times.some(x => Math.abs(x.t - t) < 1e-6), `missing opening t=${t}`);
assert(times.some(x => x.frame === 26));
assert(times.some(x => x.frame === 25));
assert(times.some(x => x.frame === 27));
assert(planOpeningSamples({ duration: .2, fps: 30 }).every(x => x.frame < 6));
assert.equal(openingInSelection('mechanism,close', [{ id: 'hook', start: 0, end: 8 }]), false);
assert.equal(openingInSelection('hook,close', [{ id: 'hook', start: 0, end: 8 }]), true);
assert.equal(openingInSelection('hook', [{ id: 'hook', start: 0, end: 1 }, { id: 'close', start: 4, end: 6 }]), false, 'first-three-second gaps cannot count as complete opening evidence');
assert.notDeepEqual(normalizeOpeningOptions({ fps: 24 }), normalizeOpeningOptions({ fps: 1, noaudio: true }), 'FPS and audio state must bind the approval');
assert.equal(openingPolicy({ hasContract: true, phase: 'final', reviewStatus: 'pending' }).fail, true);
assert.equal(openingPolicy({ hasContract: true, phase: 'review', reviewStatus: 'pending' }).fail, false);
assert.equal(openingPolicy({ hasContract: false, legacy: true, phase: 'final', reviewStatus: 'missing' }).fail, false);
assert.equal(openingPolicy({ hasContract: false, phase: 'final', reviewStatus: 'missing' }).fail, true, 'unknown task identity cannot claim legacy compatibility');
assert.equal(openingPolicy({ hasContract: false, requireOpening: true, phase: 'final', reviewStatus: 'missing' }).fail, true);
assert.equal(openingPolicy({ hasContract: true, phase: 'check', errors: ['bad timing'] }).fail, true);
const manifest = { version: 1, source: 'abc', renderer: 'legacy', variant: '', style: '', originalDuration: 8, duration: 3, fps: 30, noaudio: false, samples: 'auto', scale: 1, shutter: .5, tol: null, frames: planOpeningSamples({ duration: 3, fps: 30 }).map(p => ({ ...p, file: `${p.frame}.png`, hash: '0123456789abcdef' })), clip: { file: 'opening.mp4', hash: '0123456789abcdef', frames: 90, audio: false } };
const payoffPlan = planPayoffEvidence({ duration: 8, fps: 30, events: [{ kind: 'payoff', time: 6 }] });
assert(payoffPlan && payoffPlan.stills.some(p => p.t === 6));
manifest.payoff = { time: payoffPlan.time, from: payoffPlan.from, to: payoffPlan.to, frames: payoffPlan.stills.map(p => ({ ...p, file: `payoff-${p.frame}.png`, hash: '0123456789abcdef' })), clip: { file: 'payoff.mp4', hash: '0123456789abcdef', frames: payoffPlan.frameCount, audio: false } };
manifest.digest = evidenceDigest(manifest);
const pending = openingReviewTemplate(manifest);
assert.equal(evaluateOpeningReview(pending, manifest).status, 'pending');
const pass = structuredClone(pending);
pass.reviewer = 'independent-reviewer'; pass.watched = true; pass.verdict = 'pass';
pass.payoff = { watched: true, at: 6, evidence: '同一色带恢复中点并定位到错误计算步骤，兑现开头承诺' };
for (const key of Object.keys(pass.ratings)) pass.ratings[key] = { score: 4, at: .5, evidence: '主体裂开揭出矛盾，随后镜头追向未解释的断口' };
assert.equal(evaluateOpeningReview(pass, manifest).status, 'passed');
for (const value of [undefined, null, {}, { watched: false, at: 6, evidence: '仍未观看' }, { watched: true, at: 0, evidence: '不在兑现片段中' }, { watched: true, at: 6, evidence: '' }]) {
  assert.notEqual(evaluateOpeningReview({ ...pass, payoff: value }, manifest).status, 'passed', 'a promise cannot pass without targeted visible payoff review');
}
assert.notEqual(evaluateOpeningReview(pass, manifest, { payoffTime: 5 }).status, 'passed', 'payoff evidence must match the actual brief event');
assert.notEqual(evaluateOpeningReview(pass, manifest, { originalDuration: 12 }).status, 'passed', 'manifest cannot self-authorize a shortened original film');
const truncated = structuredClone(manifest); truncated.duration = 1; truncated.clip.frames = 30; truncated.frames = truncated.frames.filter(p => p.frame < 30); truncated.digest = evidenceDigest(truncated);
assert.notEqual(evaluateOpeningReview({ ...pass, evidence: truncated.digest }, truncated).status, 'passed', 'a self-consistent one-second clip cannot approve an eight-second film opening');
const weak = structuredClone(pass); weak.ratings.impact.score = 3;
assert.equal(evaluateOpeningReview(weak, manifest).status, 'revise');
const stale = structuredClone(manifest); stale.source = 'changed'; stale.digest = evidenceDigest(stale);
assert.equal(evaluateOpeningReview(pass, stale).status, 'stale');
const thin = structuredClone(pass); thin.ratings.curiosity.evidence = '';
assert.notEqual(evaluateOpeningReview(thin, manifest).status, 'passed');
const unseen = structuredClone(pass); unseen.watched = false;
assert.notEqual(evaluateOpeningReview(unseen, manifest).status, 'passed');
const beyond = structuredClone(pass); beyond.ratings.clarity.at = 1.1;
assert.notEqual(evaluateOpeningReview(beyond, manifest).status, 'passed');
const unseenEndpoint = structuredClone(pass); unseenEndpoint.ratings.promise.at = 3;
assert.notEqual(evaluateOpeningReview(unseenEndpoint, manifest).status, 'passed', 't=3 is outside a [0,3) evidence clip');
const noMotion = { ...manifest, clip: null }; noMotion.digest = evidenceDigest(noMotion);
const fake = { ...pass, evidence: noMotion.digest };
assert.notEqual(evaluateOpeningReview(fake, noMotion).status, 'passed');
const single = structuredClone(manifest); single.frames = single.frames.slice(0, 1); single.digest = evidenceDigest(single);
assert.notEqual(evaluateOpeningReview({ ...pass, evidence: single.digest }, single).status, 'passed', 'one still cannot stand in for fixed opening coverage');
const missingTiming = structuredClone(manifest); delete missingTiming.duration; delete missingTiming.fps; missingTiming.digest = evidenceDigest(missingTiming);
const at100 = structuredClone(pass); at100.evidence = missingTiming.digest;
for (const rating of Object.values(at100.ratings)) rating.at = 100;
assert.notEqual(evaluateOpeningReview(at100, missingTiming).status, 'passed', 'missing duration/fps cannot bypass deadlines through NaN');
for (const value of [null, [], 5, 'bad', { reviewer: {} }, { ...pass, reviewer: {} }, { ...pass, reviewer: 42 }, { ...pass, ratings: [] }]) {
  assert.doesNotThrow(() => evaluateOpeningReview(value, manifest));
  assert.notEqual(evaluateOpeningReview(value, manifest).status, 'passed');
}
for (const mutation of [m => {m.fps = Infinity;}, m => {m.fps = 0;}, m => {m.duration = NaN;}, m => {m.duration = 3.01;}, m => {m.clip.frames = 1;}, m => {delete m.clip.frames;}, m => {m.frames[1].t = 100;}, m => {m.frames[1].frame = m.frames[0].frame;}, m => {m.frames[0].file = '../escape.png';}, m => {m.frames = {};}, m => {m.clip = [];}, m => {m.scale = 0;}, m => {delete m.originalDuration;}, m => {delete m.noaudio;}, m => {delete m.payoff;}, m => {m.payoff.frames = {};}, m => {m.payoff.frames[0] = null;}, m => {m.payoff.clip = [];}, m => {m.payoff.clip.file = m.clip.file;}, m => {m.payoff.frames[0].file = m.frames[0].file;}, m => {m.payoff.time = Infinity;}, m => {m.payoff.to += .1;}, m => {m.payoff.frames.pop();}]) {
  const invalid = structuredClone(manifest); mutation(invalid); invalid.digest = evidenceDigest(invalid);
  assert.doesNotThrow(() => evaluateOpeningReview({ ...pass, evidence: invalid.digest }, invalid));
  assert.notEqual(evaluateOpeningReview({ ...pass, evidence: invalid.digest }, invalid).status, 'passed');
}
for (const value of [null, [], 'bad', 42]) assert.doesNotThrow(() => evaluateOpeningReview(pass, value));
for (const value of [Infinity, NaN, 0, -1]) {
  assert.throws(() => planOpeningSamples({ duration: 3, fps: value }));
  assert.throws(() => planOpeningSamples({ duration: value, fps: 30 }));
}
const fractional = planOpeningSamples({ duration: 3, fps: 29.97, events: [{ time: 3 }] });
assert(fractional.every(p => p.t < 3 && p.frame < 90));
assert(fractional.some(p => p.frame === 29 && p.t < 1), 'one-second anchor must not land beyond its deadline');
for (const [duration, fps, time] of [[.2, 30, .1], [8, 29.97, 6.01], [8, 1, 7.9], [8, 60, .01]]) {
  const plan = planPayoffEvidence({ duration, fps, events: [{ kind: 'payoff', time }] });
  assert(plan && plan.frameCount > 0 && plan.fromFrame >= 0);
  assert(plan.stills.every(p => p.frame >= plan.fromFrame && p.frame < plan.fromFrame + plan.frameCount && p.t < duration));
}
const root = mkdtempSync(path.join(os.tmpdir(), 'anim-opening-'));
try {
  mkdirSync(path.join(root, 'tasks', 'fixture', 'scenes'), { recursive: true });
  writeFileSync(path.join(root, 'tasks', 'fixture', 'task.config.mjs'), 'export default {timeline: []};');
  const scene = path.join(root, 'tasks', 'fixture', 'scenes', 'hook.js');
  writeFileSync(scene, 'export default {};');
  const a = openingSourceSignature(root, 'fixture', { renderer: 'legacy' });
  writeFileSync(scene, 'export default {changed: true};');
  assert.notEqual(openingSourceSignature(root, 'fixture', { renderer: 'legacy' }), a);
  assert.notEqual(openingSourceSignature(root, 'fixture', { renderer: 'remotion' }), a);
  const defaults = { renderer: 'legacy', variant: '', style: '', samples: 'auto', shutter: .5, scale: 1, tol: null, fps: null, noaudio: false };
  assert.equal(openingSourceSignature(root, 'fixture'), openingSourceSignature(root, 'fixture', defaults), 'absent and explicit default render options must agree');
  assert.equal(openingSourceSignature(root, 'fixture', { ...defaults, samples: 24, shutter: '0.5', scale: '1' }), openingSourceSignature(root, 'fixture', { ...defaults, samples: '24' }));
  for (const [key, value] of Object.entries({ samples: '24', shutter: .4, scale: 2, tol: .01, style: 'paper', variant: 'other', fps: 24, noaudio: true })) assert.notEqual(openingSourceSignature(root, 'fixture', { ...defaults, [key]: value }), openingSourceSignature(root, 'fixture', defaults), key);
  const publicImage = path.join(root, 'public', 'image.png'); mkdirSync(path.dirname(publicImage), { recursive: true }); writeFileSync(publicImage, Buffer.from([0, 1, 2]));
  const beforePublic = openingSourceSignature(root, 'fixture'); writeFileSync(publicImage, Buffer.from([0, 1, 3])); assert.notEqual(openingSourceSignature(root, 'fixture'), beforePublic);
  const sharedDir = path.join(root, 'tasks', '_shared', 'fixture'); mkdirSync(sharedDir, { recursive: true });
  writeFileSync(scene, "import '../../_shared/fixture/kit.js'; export default {};");
  writeFileSync(path.join(sharedDir, 'kit.js'), "export const image = './shared.png';");
  const sharedImage = path.join(sharedDir, 'shared.png'); writeFileSync(sharedImage, Buffer.from([1]));
  const beforeShared = openingSourceSignature(root, 'fixture'); writeFileSync(sharedImage, Buffer.from([2])); assert.notEqual(openingSourceSignature(root, 'fixture'), beforeShared);
  const audio = path.join(root, 'audio', 'actual.wav'); mkdirSync(path.dirname(audio), { recursive: true }); writeFileSync(audio, Buffer.from([1]));
  writeFileSync(path.join(root, 'tasks', 'fixture', 'task.config.mjs'), "export default { audio: '../../audio/actual.wav', timeline: [] };");
  const beforeAudio = openingSourceSignature(root, 'fixture'); writeFileSync(audio, Buffer.from([2])); assert.notEqual(openingSourceSignature(root, 'fixture'), beforeAudio);
  const lock = path.join(root, 'package-lock.json');
  const beforeLock = openingSourceSignature(root, 'fixture'); writeFileSync(lock, '{"lockfileVersion":3}'); assert.notEqual(openingSourceSignature(root, 'fixture'), beforeLock, 'dependency-lock changes invalidate reviewed runtime');
  const migration = path.join(root, 'scripts', 'lib', 'opening-legacy-tasks.json'); mkdirSync(path.dirname(migration), { recursive: true });
  const beforePolicy = openingSourceSignature(root, 'fixture'); writeFileSync(migration, JSON.stringify({ schema: 'anim.opening-legacy/1', tasks: ['fixture'] })); assert.notEqual(openingSourceSignature(root, 'fixture'), beforePolicy, 'migration-policy changes are visible to lifecycle guards');
  for (const file of ['scripts/cmd/review.mjs', 'scripts/cmd/video.mjs', 'scripts/lib/cli/media.mjs']) {
    const full = path.join(root, file); mkdirSync(path.dirname(full), { recursive: true });
    const beforePipeline = openingSourceSignature(root, 'fixture'); writeFileSync(full, '// pipeline changed');
    assert.notEqual(openingSourceSignature(root, 'fixture'), beforePipeline, file + ' changes must invalidate approval');
  }
  const beforeUnrelated = openingSourceSignature(root, 'fixture'); mkdirSync(path.join(root, 'tasks', 'other'), { recursive: true }); writeFileSync(path.join(root, 'tasks', 'other', 'busy.png'), Buffer.from([3])); writeFileSync(path.join(root, 'audio', 'unrelated.wav'), Buffer.from([4])); assert.equal(openingSourceSignature(root, 'fixture'), beforeUnrelated);
  writeFileSync(path.join(root, 'tasks', 'fixture', 'render-stamp.json'), '{"at":"changed"}'); assert.equal(openingSourceSignature(root, 'fixture'), beforeUnrelated, 'render stamp cannot invalidate its own delivered evidence');

  const reviews = path.join(root, 'reviews');
  function writeRound(n, { failed = false } = {}) {
    const dir = path.join(reviews, `round-${n}`, 'opening'); mkdirSync(dir, { recursive: true });
    const m = structuredClone(manifest);
    for (const a of [...m.frames, m.clip, ...m.payoff.frames, m.payoff.clip]) { writeFileSync(path.join(dir, a.file), `real content ${a.file}`); a.hash = fileHash(path.join(dir, a.file)); }
    m.digest = evidenceDigest(m);
    const r = structuredClone(pass); r.evidence = m.digest; if (failed) r.ratings.impact.score = 2;
    writeFileSync(path.join(dir, 'evidence.json'), JSON.stringify(m)); writeFileSync(path.join(dir, 'review.json'), JSON.stringify(r));
    return { dir, m, r };
  }
  writeRound(1); const current = writeRound(12);
  assert.equal(readOpeningReview(reviews, 'abc').status, 'passed', 'actual numeric round directory must be read');
  writeFileSync(path.join(current.dir, current.m.frames[0].file), 'tampered');
  assert.equal(readOpeningReview(reviews, 'abc').status, 'stale', 'tampered latest evidence must not fall back to old pass');
  writeRound(12, { failed: true }); assert.equal(readOpeningReview(reviews, 'abc').status, 'revise');
  writeRound(12); rmSync(path.join(current.dir, current.m.frames[1].file)); assert.equal(readOpeningReview(reviews, 'abc').status, 'stale');
  writeRound(12); rmSync(path.join(current.dir, 'evidence.json')); assert.notEqual(readOpeningReview(reviews, 'abc').status, 'passed', 'latest failed capture must invalidate an older pass');
  writeRound(12); writeFileSync(path.join(current.dir, 'evidence.json'), JSON.stringify({ ...manifest, frames: {} })); assert.doesNotThrow(() => readOpeningReview(reviews, 'abc')); assert.notEqual(readOpeningReview(reviews, 'abc').status, 'passed');
  writeRound(12); writeFileSync(path.join(current.dir, 'review.json'), JSON.stringify({ ...pass, reviewer: {} })); assert.doesNotThrow(() => readOpeningReview(reviews, 'abc')); assert.notEqual(readOpeningReview(reviews, 'abc').status, 'passed');
  const rebound = writeRound(12); rebound.m.clip.frames = 1; rebound.m.digest = evidenceDigest(rebound.m); rebound.r.evidence = rebound.m.digest;
  writeFileSync(path.join(current.dir, 'evidence.json'), JSON.stringify(rebound.m)); writeFileSync(path.join(current.dir, 'review.json'), JSON.stringify(rebound.r));
  assert.equal(readOpeningReview(reviews, 'abc').status, 'incomplete', 'matching digest/review cannot bless an incomplete continuous clip');
  const missingFrame = writeRound(12); missingFrame.m.frames.splice(2, 1); missingFrame.m.digest = evidenceDigest(missingFrame.m); missingFrame.r.evidence = missingFrame.m.digest;
  writeFileSync(path.join(current.dir, 'evidence.json'), JSON.stringify(missingFrame.m)); writeFileSync(path.join(current.dir, 'review.json'), JSON.stringify(missingFrame.r));
  assert.equal(readOpeningReview(reviews, 'abc').status, 'incomplete', 'real files plus rebound review still need all fixed anchors');
  writeRound(12); assert.equal(readOpeningReview(reviews, 'different-source').status, 'stale');
  const alteredPayoff = writeRound(12); writeFileSync(path.join(alteredPayoff.dir, alteredPayoff.m.payoff.clip.file), 'tampered payoff bytes');
  assert.equal(readOpeningReview(reviews, 'abc').status, 'stale', 'targeted payoff video bytes are part of evidence integrity');
  writeRound(12);
  const context = { ...defaults, fps: 30, source: 'abc' };
  writeFileSync(path.join(current.dir, 'context.json'), JSON.stringify(context));
  assert.equal(readOpeningReview(reviews, 'abc').status, 'passed');
  writeFileSync(path.join(current.dir, 'context.json'), JSON.stringify({ ...context, samples: '24' })); assert.equal(readOpeningReview(reviews, 'abc').status, 'stale');
  writeFileSync(path.join(current.dir, 'context.json'), JSON.stringify(context));
  const newer = path.join(reviews, 'round-13', 'opening'); mkdirSync(newer, { recursive: true });
  writeFileSync(path.join(newer, 'context.json'), JSON.stringify({ ...context, renderer: 'remotion' }));
  assert.equal(readOpeningReview(reviews, 'abc').status, 'passed', 'incomplete other renderer round does not replace matching legacy evidence');
  writeFileSync(path.join(newer, 'context.json'), JSON.stringify(context));
  assert.equal(readOpeningReview(reviews, 'abc').status, 'incomplete', 'same-context failed capture cannot revive prior pass');
  writeFileSync(path.join(newer, 'context.json'), '{'); assert.equal(readOpeningReview(reviews, 'abc').status, 'invalid');
} finally { rmSync(root, { recursive: true, force: true }); }
console.log('PASS opening: fixed first-second coverage, timed evidence, ratings, source binding and delivery policy');
