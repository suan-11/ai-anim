#!/usr/bin/env node
// @ts-check
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GATE_SCRIPTS, detectOverfit, loadSuite, summarizeEvalRun } from './eval/score-task.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;
const ok = (cond, msg) => {
  assert.ok(cond, msg);
  passed++;
  console.log('  ✓ ' + msg);
};

console.log('test-eval-suite:');

// 1. Suite structure and 6:4 Train/Test split
const suite = loadSuite();
ok(suite.schema === 'anim.prompt-eval/1', 'prompts.json schema is anim.prompt-eval/1');
ok(suite.cases.length === 10, 'prompts.json has exactly 10 cases');

const trainCases = suite.cases.filter((c) => c.split === 'train');
const testCases = suite.cases.filter((c) => c.split === 'test');
ok(trainCases.length === 6, 'prompts.json has exactly 6 train cases');
ok(testCases.length === 4, 'prompts.json has exactly 4 test cases');

const expectedTrainIds = [
  'train-2d-mechanism',
  'train-three-sculpt',
  'train-glsl-sdf',
  'train-narration-cues',
  'train-relay-cut',
  'train-opening-hook',
];
const expectedTestIds = [
  'test-compare-chart',
  'test-three-instanced',
  'test-paper-style',
  'test-rhythm-sync',
];

assert.deepEqual(trainCases.map((c) => c.id), expectedTrainIds);
ok(true, 'train case IDs match specification');
assert.deepEqual(testCases.map((c) => c.id), expectedTestIds);
ok(true, 'test case IDs match specification');

const allIds = suite.cases.map((c) => c.id);
ok(new Set(allIds).size === 10, 'all 10 case IDs are unique and disjoint');

// 2. Every gate name maps to an existing script file in repo
const gateNames = new Set([
  ...Object.keys(suite.gates ?? {}),
  ...suite.cases.flatMap((c) => c.requiredGates ?? []),
]);
ok(gateNames.size >= 5, 'at least 5 distinct gate names are defined');
for (const g of gateNames) {
  const rel = GATE_SCRIPTS[g];
  ok(Boolean(rel) && existsSync(path.join(ROOT, rel)), `gate "${g}" maps to existing script ${rel}`);
}

for (const c of suite.cases) {
  ok(typeof c.category === 'string' && c.category.length > 0, `${c.id} has category`);
  ok(typeof c.prompt === 'string' && c.prompt.length > 10, `${c.id} has prompt`);
  ok(Array.isArray(c.requiredGates) && c.requiredGates.length > 0, `${c.id} has requiredGates`);
  ok(Array.isArray(c.binaryChecks) && c.binaryChecks.length > 0, `${c.id} has binaryChecks`);
}

// 3. summarizeEvalRun math
{
  const sampleResults = [
    { id: 'train-2d-mechanism', passed: true },
    { id: 'train-three-sculpt', passed: true },
    { id: 'train-glsl-sdf', passed: true },
    { id: 'train-narration-cues', passed: false },
    { id: 'train-relay-cut', passed: false },
    { id: 'train-opening-hook', passed: false },
    { id: 'test-compare-chart', passed: true },
    { id: 'test-three-instanced', passed: true },
    { id: 'test-paper-style', passed: false },
    { id: 'test-rhythm-sync', passed: false },
  ];
  const s = summarizeEvalRun(sampleResults, suite);
  assert.equal(s.total, 10);
  assert.equal(s.passed, 5);
  assert.equal(s.passRate, 0.5);
  assert.equal(s.train.total, 6);
  assert.equal(s.train.passed, 3);
  assert.equal(s.train.passRate, 0.5);
  assert.equal(s.test.total, 4);
  assert.equal(s.test.passed, 2);
  assert.equal(s.test.passRate, 0.5);
  ok(true, 'summarizeEvalRun computes total, train, and test passRates accurately');

  const empty = summarizeEvalRun([], suite);
  assert.equal(empty.passRate, 0);
  assert.equal(empty.train.passRate, 0);
  assert.equal(empty.test.passRate, 0);
  ok(true, 'summarizeEvalRun handles empty results safely');
}

// 4. detectOverfit positive and negative cases
{
  const before = { train: { passRate: 3 / 6 }, test: { passRate: 2 / 4 } };

  // Positive: trainDelta > 0 && testDelta === 0
  const afterFlatTest = { train: { passRate: 5 / 6 }, test: { passRate: 2 / 4 } };
  const posFlat = detectOverfit(before, afterFlatTest);
  ok(posFlat.overfit === true, 'detectOverfit flags trainDelta > 0 && testDelta == 0');
  ok(typeof posFlat.warning === 'string' && posFlat.warning.includes('[OVERFIT WARNING]'), 'detectOverfit emits [OVERFIT WARNING]');

  // Positive: trainDelta > 0 && testDelta < 0
  const afterDropTest = { train: { passRate: 4 / 6 }, test: { passRate: 1 / 4 } };
  const posDrop = detectOverfit(before, afterDropTest);
  ok(posDrop.overfit === true, 'detectOverfit flags trainDelta > 0 && testDelta < 0');

  // Negative: both improve
  const afterBothUp = { train: { passRate: 5 / 6 }, test: { passRate: 3 / 4 } };
  const negUp = detectOverfit(before, afterBothUp);
  ok(negUp.overfit === false && negUp.warning === null, 'detectOverfit allows trainDelta > 0 && testDelta > 0');

  // Negative: neither improves
  const negSame = detectOverfit(before, before);
  ok(negSame.overfit === false && negSame.warning === null, 'detectOverfit allows trainDelta == 0 && testDelta == 0');
}

console.log(`\n✓ ${passed} assertions passed`);
