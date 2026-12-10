#!/usr/bin/env node
// @ts-check
/**
 * tools/eval/score-task.mjs —— Prompt/Skill 评测打分与防过拟合比较器。
 *
 * 用法：
 *   node tools/eval/score-task.mjs --case <id> --task <taskName> [--with-chrome] [--json]
 *   node tools/eval/score-task.mjs --compare <before.json> <after.json> [--json]
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '../..');
export const DEFAULT_SUITE_PATH = path.join(__dirname, 'prompts.json');

/** 门禁名 → 仓库内实际脚本路径（用于校验与执行）。 */
export const GATE_SCRIPTS = {
  brief: 'scripts/cmd/brief.mjs',
  'lint-craft': 'tools/lint-craft.mjs',
  'lint-anti-ppt': 'tools/lint-anti-ppt.mjs',
  'lint-narration-dup': 'tools/lint-narration-dup.mjs',
  'lint-color-family': 'tools/lint-color-family.mjs',
  'lint-rhythm': 'tools/lint-rhythm.mjs',
  'scene-harness': 'tools/scene-harness.mjs',
  check: 'scripts/cmd/check.mjs',
};

/**
 * 读取并校验评测集 JSON。
 * @param {string} [suitePath]
 */
export function loadSuite(suitePath = DEFAULT_SUITE_PATH) {
  const raw = readFileSync(suitePath, 'utf8');
  const suite = JSON.parse(raw);
  if (suite?.schema !== 'anim.prompt-eval/1') {
    throw new Error(`Invalid suite schema: ${suite?.schema ?? 'missing'} (expected anim.prompt-eval/1)`);
  }
  if (!Array.isArray(suite.cases)) {
    throw new Error('Invalid suite: cases must be an array');
  }
  return suite;
}

/**
 * 纯函数：汇总一组评测结果（按全量、train、test 分别统计通过率）。
 * @param {Array<{ id: string, split?: 'train'|'test', passed: boolean }>} results
 * @param {{ cases?: Array<{ id: string, split: 'train'|'test' }> }} [suite]
 */
export function summarizeEvalRun(results, suite = null) {
  const splitById = new Map();
  if (suite && Array.isArray(suite.cases)) {
    for (const c of suite.cases) splitById.set(c.id, c.split);
  }

  const initBucket = () => ({ total: 0, passed: 0, passRate: 0 });
  const train = initBucket();
  const test = initBucket();
  let total = 0;
  let passed = 0;

  for (const r of Array.isArray(results) ? results : []) {
    const ok = Boolean(r?.passed);
    const split = r?.split ?? splitById.get(r?.id);
    total += 1;
    if (ok) passed += 1;
    if (split === 'train') {
      train.total += 1;
      if (ok) train.passed += 1;
    } else if (split === 'test') {
      test.total += 1;
      if (ok) test.passed += 1;
    }
  }

  const finalize = (b) => ({
    total: b.total,
    passed: b.passed,
    passRate: b.total > 0 ? b.passed / b.total : 0,
  });

  return {
    total,
    passed,
    passRate: total > 0 ? passed / total : 0,
    train: finalize(train),
    test: finalize(test),
  };
}

/**
 * 纯函数：检测是否出现过拟合（训练集上升但测试集未上升或下降）。
 * @param {{ train: { passRate: number }, test: { passRate: number } }} beforeSummary
 * @param {{ train: { passRate: number }, test: { passRate: number } }} afterSummary
 */
export function detectOverfit(beforeSummary, afterSummary) {
  const trainDelta = (afterSummary?.train?.passRate ?? 0) - (beforeSummary?.train?.passRate ?? 0);
  const testDelta = (afterSummary?.test?.passRate ?? 0) - (beforeSummary?.test?.passRate ?? 0);
  const overfit = trainDelta > 0 && testDelta <= 0;
  const warning = overfit
    ? `[OVERFIT WARNING] trainDelta=${(trainDelta * 100).toFixed(1)}% (> 0) while testDelta=${(testDelta * 100).toFixed(1)}% (<= 0). Roll back prompt/skill edits and re-check generalization.`
    : null;
  return { overfit, trainDelta, testDelta, warning };
}

/** 构造各门禁的精确 CLI 参数（已在各自脚本核实）。 */
function buildGateCommand(gateName, taskName) {
  switch (gateName) {
    case 'brief':
      return { script: GATE_SCRIPTS.brief, args: ['scripts/anim.mjs', 'brief', taskName, '--json'] };
    case 'lint-craft':
      return { script: GATE_SCRIPTS['lint-craft'], args: ['tools/lint-craft.mjs', taskName, '--json', '--strict'] };
    case 'lint-anti-ppt':
      return { script: GATE_SCRIPTS['lint-anti-ppt'], args: ['tools/lint-anti-ppt.mjs', taskName, '--strict', '--json'] };
    case 'lint-narration-dup':
      return { script: GATE_SCRIPTS['lint-narration-dup'], args: ['tools/lint-narration-dup.mjs', taskName, '--json'] };
    case 'lint-color-family':
      return { script: GATE_SCRIPTS['lint-color-family'], args: ['tools/lint-color-family.mjs', '--task', taskName, '--json'] };
    case 'lint-rhythm':
      return { script: GATE_SCRIPTS['lint-rhythm'], args: ['tools/lint-rhythm.mjs', taskName, '--strict', '--json'] };
    case 'scene-harness':
      return { script: GATE_SCRIPTS['scene-harness'], args: ['tools/scene-harness.mjs', taskName, '--json'] };
    case 'check':
      return { script: GATE_SCRIPTS.check, args: ['scripts/anim.mjs', 'check', taskName, '--strict'] };
    default:
      throw new Error(`Unknown gate "${gateName}"`);
  }
}

function tryParseJson(text) {
  const trimmed = String(text ?? '').trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function runGate(gateName, taskName) {
  const { script, args } = buildGateCommand(gateName, taskName);
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });

  const exitCode = res.status ?? 1;
  const parsed = tryParseJson(res.stdout);
  let ok = exitCode === 0;
  let detail = '';

  if (gateName === 'lint-narration-dup') {
    // --json mode always exits 0; hits count determines pass/fail
    const hits = parsed?.summary?.hits ?? 0;
    ok = exitCode === 0 && hits === 0;
    detail = parsed?.summary ? `hits=${hits}, sentences=${parsed.summary.sentences}, skipped=${parsed.summary.skipped}` : `exit=${exitCode}`;
  } else if (gateName === 'brief') {
    ok = exitCode === 0 && (parsed ? Boolean(parsed.ok) : true);
    detail = parsed ? `errors=${parsed.errors?.length ?? 0}, warnings=${parsed.warnings?.length ?? 0}` : `exit=${exitCode}`;
  } else if (gateName === 'lint-craft') {
    detail = parsed ? `score=${parsed.score}, findings=${parsed.findings?.length ?? 0}` : `exit=${exitCode}`;
  } else if (gateName === 'lint-anti-ppt') {
    detail = parsed ? `problems=${parsed.problems?.length ?? 0}` : `exit=${exitCode}`;
  } else if (gateName === 'lint-color-family') {
    detail = parsed ? `bad=${parsed.bad ?? 0}/${parsed.total ?? 1}` : `exit=${exitCode}`;
  } else if (gateName === 'scene-harness') {
    const errs = parsed?.summary?.errors ?? (ok ? 0 : 1);
    detail = parsed?.summary ? `errors=${errs}, warnings=${parsed.summary.warnings ?? 0}` : `exit=${exitCode}`;
  } else {
    detail = `exit=${exitCode}`;
  }

  if (!ok && res.stderr && !detail) {
    detail = String(res.stderr).trim().split('\n')[0];
  }

  return { gate: gateName, script, ok, exitCode, detail };
}

function normalizeSummaryInput(raw, suite) {
  if (raw && raw.train && raw.test && typeof raw.train.passRate === 'number' && typeof raw.test.passRate === 'number') {
    return raw;
  }
  if (Array.isArray(raw)) return summarizeEvalRun(raw, suite);
  if (raw && Array.isArray(raw.results)) return summarizeEvalRun(raw.results, suite);
  throw new Error('Unrecognized summary JSON format (expected { train, test } or { results: [...] } or [...])');
}

function parseArgs(argv) {
  const flags = new Set();
  const opts = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--compare') {
      opts.compare = [argv[i + 1], argv[i + 2]];
      i += 2;
    } else if (a.startsWith('--') && i + 1 < argv.length && !argv[i + 1].startsWith('--') && !['--with-chrome', '--json'].includes(a)) {
      opts[a.slice(2)] = argv[i + 1];
      i += 1;
    } else if (a.startsWith('--')) {
      flags.add(a.slice(2));
    } else {
      positional.push(a);
    }
  }
  return { flags, opts, positional };
}

function runCli() {
  const { flags, opts } = parseArgs(process.argv.slice(2));
  const asJson = flags.has('json');

  if (opts.compare) {
    const [beforePath, afterPath] = opts.compare;
    if (!beforePath || !afterPath) {
      console.error('Usage: node tools/eval/score-task.mjs --compare <before.json> <after.json> [--json]');
      process.exit(2);
    }
    const suite = loadSuite();
    const before = normalizeSummaryInput(JSON.parse(readFileSync(path.resolve(beforePath), 'utf8')), suite);
    const after = normalizeSummaryInput(JSON.parse(readFileSync(path.resolve(afterPath), 'utf8')), suite);
    const cmp = detectOverfit(before, after);

    if (asJson) {
      console.log(JSON.stringify({ before, after, ...cmp }, null, 2));
    } else {
      const fmt = (n) => `${(n * 100).toFixed(1)}%`;
      console.log(`Train: ${fmt(before.train.passRate)} -> ${fmt(after.train.passRate)} (delta ${(cmp.trainDelta * 100).toFixed(1)}%)`);
      console.log(`Test:  ${fmt(before.test.passRate)} -> ${fmt(after.test.passRate)} (delta ${(cmp.testDelta * 100).toFixed(1)}%)`);
      if (cmp.overfit) {
        console.log(cmp.warning);
      } else {
        console.log('OK: No overfit detected.');
      }
    }
    if (cmp.overfit) process.exitCode = 1;
    return;
  }

  const caseId = opts.case;
  const taskName = opts.task;
  if (!caseId || !taskName) {
    console.error('Usage:');
    console.error('  node tools/eval/score-task.mjs --case <id> --task <taskName> [--with-chrome] [--json]');
    console.error('  node tools/eval/score-task.mjs --compare <before.json> <after.json> [--json]');
    process.exit(2);
  }

  const suite = loadSuite();
  const evalCase = suite.cases.find((c) => c.id === caseId);
  if (!evalCase) {
    console.error(`Unknown case id "${caseId}" in ${DEFAULT_SUITE_PATH}`);
    process.exit(2);
  }

  const taskConfig = path.join(ROOT, 'tasks', taskName, 'task.config.mjs');
  if (!existsSync(taskConfig)) {
    console.error(`Task not found: ${path.relative(ROOT, taskConfig)}`);
    process.exit(2);
  }

  const gatesToRun = [...evalCase.requiredGates];
  if (flags.has('with-chrome') && !gatesToRun.includes('check')) {
    gatesToRun.push('check');
  }

  const gateResults = gatesToRun.map((g) => runGate(g, taskName));
  const passed = gateResults.every((g) => g.ok);
  const score = gateResults.length ? gateResults.filter((g) => g.ok).length / gateResults.length : 1;

  const payload = {
    schema: suite.schema,
    id: evalCase.id,
    split: evalCase.split,
    category: evalCase.category,
    task: taskName,
    withChrome: flags.has('with-chrome'),
    passed,
    score: Number(score.toFixed(4)),
    gates: gateResults,
  };

  if (asJson) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(`Eval [${evalCase.split}] ${evalCase.id} -> task=${taskName}`);
    for (const g of gateResults) {
      console.log(`  ${g.ok ? '✓' : '✗'} ${g.gate.padEnd(20)} (${g.detail})`);
    }
    console.log(passed ? `\n✓ PASSED (${gateResults.length}/${gateResults.length})` : `\n✗ FAILED (${gateResults.filter((g) => g.ok).length}/${gateResults.length})`);
  }

  if (!passed) process.exitCode = 1;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli();
}
