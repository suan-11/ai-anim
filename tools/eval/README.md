# Prompt & Skill Eval Suite (`anim.prompt-eval/1`)

This directory holds a 10-task Prompt/Skill evaluation suite with a strict **6:4 Train/Test split** (`prompts.json`) and a deterministic scoring & overfit-detection runner (`score-task.mjs`).

## Split Structure

- **Train (6 cases)**: `train-2d-mechanism`, `train-three-sculpt`, `train-glsl-sdf`, `train-narration-cues`, `train-relay-cut`, `train-opening-hook`
- **Test (4 cases)**: `test-compare-chart`, `test-three-instanced`, `test-paper-style`, `test-rhythm-sync`

## Train/Test Hill-Climbing Rules

When iterating on `AGENTS.md`, `docs/workflow/CRAFT.md`, or `skills/`:

1. **Only inspect `train` failures** while diagnosing root causes and drafting edits. Do **not** inspect `test` failure details or tune rules/examples specifically for `test` cases.
2. **Verify generalization on `test`** after applying edits by re-running the full 10-case suite and saving the before/after summaries.
3. **Rollback immediately on `[OVERFIT WARNING]`**: run `--compare <before.json> <after.json>`. Whenever `trainDelta > 0 && testDelta <= 0`, `score-task.mjs` emits `[OVERFIT WARNING]` and exits non-zero — treat the edit as overfit and roll it back.

## Running `score-task.mjs`

### Score a single case against a generated task (L1 deterministic gates only, no Chrome):

```sh
node tools/eval/score-task.mjs --case train-2d-mechanism --task <taskName>
node tools/eval/score-task.mjs --case train-2d-mechanism --task <taskName> --json
```

### Include Chrome render gate (`scripts/anim.mjs check --strict`):

```sh
node tools/eval/score-task.mjs --case train-2d-mechanism --task <taskName> --with-chrome
```

### Compare before/after run summaries for overfitting:

```sh
node tools/eval/score-task.mjs --compare before.json after.json
```

`before.json` / `after.json` can either be pre-aggregated summaries (`{ train: { passRate }, test: { passRate } }`) or `{ results: [{ id, split, passed }] }`.

## L1 Deterministic Gates

- `brief`: `node scripts/anim.mjs brief <task> --json`
- `lint-craft`: `node tools/lint-craft.mjs <task> --json --strict`
- `lint-anti-ppt`: `node tools/lint-anti-ppt.mjs <task> --strict --json`
- `lint-narration-dup`: `node tools/lint-narration-dup.mjs <task> --json`
- `lint-color-family`: `node tools/lint-color-family.mjs --task <task> --json`
- `lint-rhythm`: `node tools/lint-rhythm.mjs <task> --strict --json`
- `scene-harness`: `node tools/scene-harness.mjs <task> --json`
- `check` (`--with-chrome` only): `node scripts/anim.mjs check <task> --strict`
