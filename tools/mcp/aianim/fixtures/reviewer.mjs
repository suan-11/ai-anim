// Protocol fixture. This deterministic worker tests dispatch, never assesses an actual film.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
let raw = '';
for await (const chunk of process.stdin) raw += chunk;
const input = JSON.parse(raw);
assert.deepEqual(await readdir('.'), ['candidate.mp4']);
assert.equal(createHash('sha256').update(await readFile(input.candidate)).digest('hex'), input.sha256);
assert.equal(process.env.ANIM_REVIEW_ACTIVE, '1');
const evidence = [{ second: 0.1, observation: 'Fixture observation' }];
if (input.phase === 'blind') {
  assert.equal(Object.hasOwn(input, 'brief'), false);
  assert.equal(Object.hasOwn(input, 'facts'), false);
  if (process.argv[2] === 'exit-err') {
    process.stderr.write('simulated adapter failure\n');
    process.exit(2);
  }
  if (process.argv[2] === 'bad-blind') {
    console.log(JSON.stringify({ status: 'observed', cliVersion: 'fixture', watchedFull: false }));
  } else if (process.argv[2] === 'broken') console.log('incomplete');
  else console.log(JSON.stringify({ status: 'observed', cliVersion: 'fixture', model: 'fixture', session: String(process.pid),
    playback: 'synthetic protocol fixture', watchedFull: true, mutedWithoutCaptions: true, listenedSeparately: input.audio,
    question: 'fixture', subject: 'fixture', confusion: 'fixture', causality: 'fixture', conclusion: 'fixture', evidence }));
} else {
  assert.equal(input.brief, 'hidden brief');
  assert.equal(input.facts, 'hidden facts');
  assert.equal(input.blind.question, 'fixture');
  const keys = ['question', 'causality', 'mapping', 'conclusion'];
  console.log(JSON.stringify({ checks: Object.fromEntries(keys.map(k => [k,
    { status: process.argv[2] === 'revise' && k === 'mapping' ? 'revise' : 'pass', evidence }])) }));
}
