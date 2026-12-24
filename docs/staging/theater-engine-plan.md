# Theater Engine Implementation Plan

创建日期：2026-12-13 ｜ 最后更新：2026-12-13

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Remotion-based Theater Engine (event-sourced deterministic script compiler, pluggable stage runtime with `DesktopAppStage` + `CorridorStage` + `WebGLStageAdapter`, built-in comedy props, offline event-SFX mixer, CLI/registry integration, and a 20s end-to-end sample episode) inside `d:\ai-anim`.

**Architecture:** Author episodes as declarative event streams in `tasks/<task>/task.config.mjs` + `script.mjs`; a zero-DOM pure-JS compiler (`packages/remotion/theater/compiler/`) resolves timing (text-driven by default, `vo`-ready), folds immutable per-beat world & stage snapshots, and extracts throttled SFX/caption/chapter tracks; Remotion's `<TheaterPlayer>` binary-searches the compiled timeline at $O(\log N)$ per frame to drive `CameraRig`, pluggable `.view.tsx` stages, `ActorLayer` (with graceful SVG fallback), `BubbleLayer`, `OverlayLayer`, and `TheaterAudioLayer`.

**Tech Stack:** Node.js >=22.13 (ESM `.mjs`), TypeScript 5.9, React 18.3, Remotion 4.0.404 (`@remotion/cli`, `@remotion/media`, `@remotion/transitions`), ffmpeg/ffprobe, existing `scripts/lib/mix.mjs` PCM utilities.

**Spec:** [`docs/staging/theater-engine-design.md`](theater-engine-design.md)

## Global Constraints

- **Determinism redlines:** Every `.ts`/`.tsx` under `packages/remotion/theater/` MUST pass `node tools/lint-remotion-rules.mjs --strict` (no `Math.random`/`Date.now`, no `setTimeout`/`rAF`, no CSS `transition`/`animation`/`@keyframes`, every `interpolate()` passes `{ extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }`, async loads wrapped in `delayRender()`).
- **Typecheck & registry gates:** Must pass `npm --workspace @ai-anim/remotion run typecheck` and `node tools/gen-remotion-registry.mjs --check`. The compiler, stages, registry, and mixer suites run in CI through `node tools/regress-all.mjs --ci`.
- **Zero-JSX compiler boundary:** All files under `packages/remotion/theater/compiler/` and `*.logic.mjs` MUST be pure ESM `.mjs` with zero React/DOM/webpack imports so Node CLI (`scripts/anim.mjs`, `tools/theater-inspect.mjs`) executes them directly.
- **No `public/` duplication:** Task sprites and SFX live in `tasks/<task>/assets/` and `assets/sfx/theater/`; Remotion resolves them via `require.context`, never copied into `public/`.
- **Docs boundary:** During ongoing docs migration ([`CONTRIBUTING.md`](../../CONTRIBUTING.md)), any new/edited docs go strictly under `docs/staging/` with `创建日期：YYYY-MM-DD ｜ 最后更新：YYYY-MM-DD`.
- **Default parameters pinned by spec:** `width = 1920`, `height = 1080`, `fps = 30`, `pacing = { charsPerSec: 14, punctPauseSec: 0.18, minBeatSec: 0.9, holdAfterSec: 0.65 }`, `bgm = { volume: 0.35, loop: true }`.

## Review Focus

1. **Nested or empty `parallel` blocks and zero-duration actions (`actor.pose`, `hud.set`):** A `parallel` block containing zero-duration state mutations alongside a timed `say` must advance the timeline by the max child duration without dropping instantaneous mutations or producing 0-frame deadlocks. (Pinned in Task 1 tests.)
2. **Stage state persistence across round-trip scene switches (`desktop-app` → `corridor` → `desktop-app`):** Switching away from `desktop-app` to `corridor` and returning later MUST preserve prior messages, sidebar items, and HUD counters rather than resetting to `initialState()`. (Pinned in Task 1 & Task 4 tests.)
3. **Unknown/missing actor pose PNG, missing SFX id, or invalid `camera.focus` anchor:** Must never throw at render time; `compileTheater()` / `lintTheater()` reports structured warnings while runtime renders a labeled SVG actor fallback, skips missing SFX cleanly, and falls back to full viewport camera. (Pinned in Task 1, Task 3 & Task 8 tests.)
4. **High-frequency typing SFX throttling & deterministic pitch:** Long Chinese/English dialogue (80+ chars) must never emit >1 `type-blip` per 3 frames, and re-compiling the same script must yield byte-identical `sfxEvents` timestamps and `rate` values. (Pinned in Task 1 & Task 7 tests.)
5. **Parallel chunk seeking & boundary frames (`frame === 0`, exact beat boundaries, `frame === durationInFrames - 1`):** `findFrameState()` and `CameraRig` interpolation must return valid, non-NaN snapshots at frame `0`, beat cut frames, and the final frame without off-by-one flashes. (Pinned in Task 1 & Task 8 tests.)

---

## File Structure Map

```text
packages/remotion/
  tsconfig.json                           # Modify: include theater/**/*.ts, theater/**/*.tsx, theaters.generated.tsx
  Root.tsx                                # Modify: mount THEATERS from ./theaters.generated
  theaters.generated.tsx                  # Generated: auto-generated Theater compositions (via gen-remotion-registry)
  theater/
    types.ts                              # Create: shared TypeScript types for config, events, snapshots, stages, props
    assets.ts                             # Create: require.context resolvers for task sprites, task audio, shared theater SFX
    compiler/
      timing.mjs                          # Create: text/typing/VO duration calculation + integer frame quantization
      sfx-plan.mjs                        # Create: typing throttle + deterministic pitch + event SFX extraction
      folder.mjs                          # Create: immutable WorldSnapshot state reducer + O(log N) binary lookup
      lint.mjs                            # Create: static linter (missing assets, unknown actors/poses/anchors, long lines)
      compile.mjs                         # Create: compileTheater(config, opts) entry point
    stages/
      registry.mjs                        # Create: pure-JS stage logic registry (desktop-app, corridor, webgl-bridge, custom)
      registry.tsx                        # Create: React stage view registry
      desktop-app.logic.mjs               # Create: DesktopAppStage pure reducer + named anchors + duration estimator
      desktop-app.view.tsx                # Create: DesktopAppStage high-fidelity UI + virtual cursor
      corridor.logic.mjs                  # Create: CorridorStage pure reducer + door/actor/room anchors
      corridor.view.tsx                   # Create: CorridorStage horizontal scroll + doors + interior room view
      webgl-bridge.view.tsx               # Create: EngineBridge adapter stage
    runtime/
      CameraRig.tsx                       # Create: 2D focus-anchor camera, corridor follow-cam, deterministic shake
      ActorLayer.tsx                      # Create: PNG sprite + SVG fallback + spring enter/leave + bounce/shake/petrify/emotes
      BubbleLayer.tsx                     # Create: frame-driven typewriter speech bubbles + smart edge clamping
      OverlayLayer.tsx                    # Create: global HUD (with ×3600 skip), CutInCard, ChapterCard, SubtitleBar, Props + Escape Hatch
      StageHost.tsx                       # Create: active stage router + cut/slide/fade transitions
      TheaterAudioLayer.tsx               # Create: BGM + preview EventSfxTrack + reserved VO ducking
      TheaterPlayer.tsx                   # Create: top-level Remotion composition player
      props/
        index.ts                          # Create: built-in prop registry
        Chalkboard.tsx                    # Create: chalkboard formula reveal prop
        DisclaimerScroll.tsx              # Create: scrolling legal disclaimer list + counter prop
        Notepad.tsx                       # Create: spiral notepad + animated red circle doodle prop
        ErrorStorm.tsx                    # Create: cascading compiler error cards stack prop
        Confetti.tsx                      # Create: deterministic confetti burst prop
        CounterBadge.tsx                  # Create: comic badge counter (e.g. "比喻 ×4" / "99+ @grok") prop
        CutInCard.tsx                     # Create: diagonal full-screen character cut-in card

scripts/lib/
  remotion-registry.mjs                   # Modify: support kind:'theater' + eval:'theater' + syncTheaters()
  theater-mix.mjs                         # Create: offline PCM mixer for BGM + sfxEvents[] (+ reserved vo) -> theater-mix.wav
  cli/remotion.mjs                        # Modify: auto-run theater-mix on full-length theater `anim video`

tools/
  gen-remotion-registry.mjs               # Modify: auto-detect spec.engine==='theater' or --theater flag + sync theaters.generated.tsx
  theater-inspect.mjs                     # Create: 0.1s pure Node static inspector & storyboard table printer
  gen-theater-sfx.mjs                     # Create: deterministic procedural WAV generator for starter assets/sfx/theater/*.wav
  test-theater-compiler.mjs               # Create: compiler + timing + folding + lookup + lint + edge-case tests
  test-theater-registry.mjs               # Create: registry + theaters.generated + theater-inspect tests
  test-theater-stages.mjs                 # Create: desktop-app & corridor logic/anchor/persistence tests
  test-theater-mix.mjs                    # Create: offline PCM event-SFX mixing & determinism tests

assets/sfx/theater/                       # Generated/Committed: procedural starter SFX pack + catalog.json
tasks/_theater-demo/                      # Create: 20s end-to-end sample episode covering all features
```

---

### Task 1: Pure-JS Theater Compiler Core (`compiler/` & `stages/registry.mjs`)

**Files:**
- Create: `packages/remotion/theater/compiler/timing.mjs`
- Create: `packages/remotion/theater/compiler/sfx-plan.mjs`
- Create: `packages/remotion/theater/compiler/folder.mjs`
- Create: `packages/remotion/theater/compiler/lint.mjs`
- Create: `packages/remotion/theater/compiler/compile.mjs`
- Create: `packages/remotion/theater/stages/registry.mjs`
- Test: `tools/test-theater-compiler.mjs`

**Interfaces:**
- Consumes: none (pure Node ESM).
- Produces:
  - `compileTheater(config, opts?)` in `packages/remotion/theater/compiler/compile.mjs` -> `{ width, height, fps, durationInFrames, duration, beats, timeline, cameraKeys, sfxEvents, captions, chapters, voWindows, segments, warnings }`
  - `findFrameState(compiled, frame)` in `packages/remotion/theater/compiler/folder.mjs` -> `{ beat, beatIndex, state, prevState, localFrame, beatFrames, localP }`
  - `lintTheater(config, compiled, opts?)` in `packages/remotion/theater/compiler/lint.mjs` -> `{ ok, errors, warnings }`
  - `getStageLogic(kind)` / `registerStageLogic(logic)` in `packages/remotion/theater/stages/registry.mjs` -> `{ id, initialState, reduce, estimateDuration?, resolveAnchor }`
  - `DEFAULT_PACING` in `packages/remotion/theater/compiler/timing.mjs` -> `{ charsPerSec: 14, punctPauseSec: 0.18, minBeatSec: 0.9, holdAfterSec: 0.65 }`

- [ ] **Step 1: Write the failing test `tools/test-theater-compiler.mjs`**

Test cases to assert (using `node:assert/strict` and `node:test`):
1. `estimateEventFrames`: Chinese text `"只要把版本号改成 14 就好啦~"` with default pacing (`charsPerSec: 14, punctPauseSec: 0.18, minBeatSec: 0.9, holdAfterSec: 0.65`, `fps: 30`) produces deterministic integer frames >= `Math.round(0.9 * 30)`; explicit `dur: 2.5` overrides text estimate (`75` frames); `vo: { id: 'l1', dur: 3.2 }` overrides text estimate (`96` frames) and emits a `voWindows` entry `{ id: 'l1', start, end }`.
2. `parallel` & zero-duration events (Review Focus #1): a `parallel` block with instantaneous `{ type: 'actor.pose', actor: 'a', pose: 'cry' }` + timed `{ type: 'say', actor: 'a', text: '测试', dur: 2 }` advances timeline by `60` frames, applies `pose === 'cry'` from the first frame of the block, and an empty `parallel: { type: 'parallel', events: [] }` produces 0 frames without throwing.
3. State folding & round-trip stage persistence (Review Focus #2): switching `stageA` → `stageB` → `stageA` preserves `stageStates.stageA` mutated before the switch.
4. High-frequency typing SFX throttling & determinism (Review Focus #4): an 84-char `say` emits `type-blip` events spaced >= `3` frames apart with deterministic `rate` multiplied by `actor.voicePitch`; compiling twice returns deep-equal `sfxEvents`.
5. Binary lookup boundary frames (Review Focus #5): `findFrameState(compiled, 0)`, exact beat cut frames, and `findFrameState(compiled, compiled.durationInFrames - 1)` all return valid non-null states with `0 <= localP <= 1` and zero `NaN` fields.
6. Linter warnings vs errors (Review Focus #3): missing pose file on disk emits a `warning` (not error) when `taskDir` is provided; referencing an undeclared `actor` emits an `error`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tools/test-theater-compiler.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `compile.mjs`.

- [ ] **Step 3: Implement `stages/registry.mjs` and `compiler/{timing,sfx-plan,folder,lint,compile}.mjs`**

- `stages/registry.mjs`: `Map` registry pre-seeded with a fallback `custom` no-op logic (`initialState: (c) => c ?? {}`, `reduce: (s) => s`, `resolveAnchor: () => null`); `registerStageLogic(logic)` and `getStageLogic(kind)`.
- `compiler/timing.mjs`: `DEFAULT_PACING`, `estimateTextSec(text, pacing)` counting non-whitespace chars + Chinese/ASCII punctuation pauses (`/[，。！？、；：,.!?;:]/g`), `resolveEventFrames(event, { fps, pacing, stageLogic, narrationMap })` returning `{ frames, typingFrames, voWindow }`.
- `compiler/sfx-plan.mjs`: `extractSfxForEvent(event, { startFrame, typingFrames, actorSpec, fps })` emitting throttled `type-blip` cues (min stride 3 frames, deterministic pitch `voicePitch * (0.96 + ((i * 37) % 9) * 0.01)`) plus explicit `event.sfx` cues normalized to `{ frame, id, volume, rate }`.
- `compiler/folder.mjs`: immutable `WorldSnapshot` fold across `events[]` (supporting `chapter`, `scene`, `parallel`, `wait`, `hud.set`, `hud.skip`, `actor.enter/leave/pose/emote`, `say`, `camera.focus/reset/shake`, `cutIn`, `prop.show/update/hide`, `caption`, `sfx`, and delegating `<ns>.*` to active stage logic); `findFrameState(compiled, frame)` using binary search over `compiled.beats` clamped to `[0, durationInFrames - 1]`.
- `compiler/lint.mjs`: pure static checks on `config` + `compiled` + optional `taskDir` / `sfxDir` (`existsSync` checks for pose PNGs and SFX ids).
- `compiler/compile.mjs`: `compileTheater(config, opts)` orchestrating timing + folder + track extraction + `segments` derivation (one segment per `chapter` or `scene` switch, `{ id, startFrame, endFrame, startSec, endSec }`) so existing `scripts/lib/cli/remotion.mjs` gates work natively.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tools/test-theater-compiler.mjs`
Expected: PASS (all 6 test suites green).

- [ ] **Step 5: Commit**

```powershell
git add packages/remotion/theater/compiler packages/remotion/theater/stages/registry.mjs tools/test-theater-compiler.mjs
git commit -m "feat(theater): add pure-JS event-sourced compiler, state folder, and static linter"
```

---

### Task 2: Remotion Registry, Auto-Generated Compositions & `theater-inspect` CLI

**Files:**
- Modify: `scripts/lib/remotion-registry.mjs:14-18,169-279,287-346`
- Modify: `tools/gen-remotion-registry.mjs:1-60`
- Modify: `packages/remotion/Root.tsx:1-50,150-200`
- Create: `packages/remotion/theaters.generated.tsx` (generated by `syncBridges` / `syncTheaters`)
- Create: `tools/theater-inspect.mjs`
- Test: `tools/test-theater-registry.mjs`

**Interfaces:**
- Consumes: `compileTheater`, `lintTheater` from Task 1.
- Produces:
  - `THEATERS: GeneratedTheaterEntry[]` in `packages/remotion/theaters.generated.tsx`
  - `renderTheatersSource(registry, root)` & `syncTheaters(root, opts)` in `scripts/lib/remotion-registry.mjs`
  - `evaluateRegisteredTask(taskName, meta, root)` handling `meta.eval === 'theater'`
  - CLI `node tools/theater-inspect.mjs <task> [--json]`

- [ ] **Step 1: Write the failing test `tools/test-theater-registry.mjs`**

Test cases (in an isolated temp root dir created via `mkdtempSync`):
1. `registerTask('mini-skit', { kind: 'theater', eval: 'theater' }, tmpRoot)` writes `kind: 'theater'`, `eval: 'theater'`, `samples: 1` into `registry.json` and generates deterministic `packages/remotion/theaters.generated.tsx` importing `../../tasks/mini-skit/task.config.mjs`.
2. `registerTask('mini-skit', {}, tmpRoot)` auto-detects `spec.engine === 'theater'` and defaults to `kind: 'theater', eval: 'theater', samples: 1`.
3. `evaluateRegisteredTask('mini-skit', { eval: 'theater' }, tmpRoot)` returns `{ width, height, fps, durationInFrames, segments, compiled }` matching `compileTheater(spec)`.
4. `syncBridges(tmpRoot, { checkOnly: true })` checks both `bridges.generated.tsx` and `theaters.generated.tsx`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tools/test-theater-registry.mjs`
Expected: FAIL (`kind "theater" 不合法` / `syncTheaters` missing).

- [ ] **Step 3: Update `remotion-registry.mjs`, `gen-remotion-registry.mjs`, `Root.tsx`, and create `tools/theater-inspect.mjs`**

- In `scripts/lib/remotion-registry.mjs`:
  - Add `'theater'` to `VALID_KINDS` and `VALID_EVALS`; export `THEATERS_REL = path.join('packages', 'remotion', 'theaters.generated.tsx')`.
  - Add `renderTheatersSource(registry, root)` generating `THEATERS` array (importing `TheaterPlayer` and `compileTheater`; optionally importing `../../tasks/<task>/custom/registry.tsx` if present on disk).
  - Have `syncBridges()` sync both `bridges.generated.tsx` and `theaters.generated.tsx` (keeping backward-compatible return shape `{ ok, changed, stale }`).
  - In `registerTask()`, auto-detect `files.spec?.engine === 'theater'` → default `kind: 'theater'`, `eval: 'theater'`, `samples: 1`.
  - In `evaluateRegisteredTask()`, when `meta.eval === 'theater'`, call `compileTheater(spec, { taskDir })` and return `{ width, height, fps, durationInFrames, duration, segments, compiled, audio: normalizeAudio(spec?.bgm?.src ?? spec?.audio), narrationData: null, rhythm: null, analysis: null }`.
- In `tools/gen-remotion-registry.mjs`: accept optional `--theater` flag on `--add <task>`.
- In `packages/remotion/Root.tsx`: import `{ THEATERS }` from `./theaters.generated` and render `<Composition key={t.id} id={t.id} component={t.component} ... />`.
- Create `tools/theater-inspect.mjs`: loads `tasks/<task>/task.config.mjs`, runs `compileTheater` + `lintTheater`, prints human-readable duration/chapter/beat/SFX summary (or `--json`), exits non-zero only on `errors.length > 0`.

- [ ] **Step 4: Run registry tests + existing registry test**

Run: `node --test tools/test-theater-registry.mjs; node tools/test-remotion-registry.mjs; node tools/gen-remotion-registry.mjs --check`
Expected: All PASS; `theaters.generated.tsx` generated and verified up-to-date.

- [ ] **Step 5: Commit**

```powershell
git add scripts/lib/remotion-registry.mjs tools/gen-remotion-registry.mjs packages/remotion/Root.tsx packages/remotion/theaters.generated.tsx tools/theater-inspect.mjs tools/test-theater-registry.mjs
git commit -m "feat(theater): integrate theater kind/eval into Remotion registry and add theater-inspect CLI"
```

---

### Task 3: Theater Assets & Remotion Runtime Core (`runtime/` + `types.ts` + `assets.ts`)

**Files:**
- Create: `packages/remotion/theater/types.ts`
- Create: `packages/remotion/theater/assets.ts`
- Create: `packages/remotion/theater/runtime/CameraRig.tsx`
- Create: `packages/remotion/theater/runtime/ActorLayer.tsx`
- Create: `packages/remotion/theater/runtime/BubbleLayer.tsx`
- Create: `packages/remotion/theater/runtime/OverlayLayer.tsx`
- Create: `packages/remotion/theater/runtime/StageHost.tsx`
- Create: `packages/remotion/theater/runtime/TheaterAudioLayer.tsx`
- Create: `packages/remotion/theater/runtime/TheaterPlayer.tsx`
- Create: `packages/remotion/theater/stages/registry.tsx` (placeholder mapping until Tasks 4 & 5 populate real stages)
- Create: `packages/remotion/theater/runtime/props/index.ts` (placeholder mapping until Task 6 populates props)
- Modify: `packages/remotion/tsconfig.json:62-88`

**Interfaces:**
- Consumes: `compileTheater`, `findFrameState` (Task 1), `getStageLogic` (Task 1), `MusicLayer` from `packages/remotion/audio/MusicLayer.tsx`.
- Produces:
  - `<TheaterPlayer taskId compiled customRegistry? previewAudio? />` in `packages/remotion/theater/runtime/TheaterPlayer.tsx`
  - `resolveTaskAsset(taskId, relPath): string | null` and `resolveTheaterSfx(sfxId, taskId?): string | null` in `packages/remotion/theater/assets.ts`
  - `StageViewProps<TState>` & `registerStageView(kind, Component)` in `packages/remotion/theater/stages/registry.tsx`

- [ ] **Step 1: Define `types.ts` and `assets.ts`**

- `types.ts`: export strict TypeScript interfaces matching Task 1 compiler output (`TheaterConfig`, `ActorSpec`, `TheaterEvent`, `WorldSnapshot`, `CompiledTheater`, `CustomTheaterRegistry`, `StageViewProps`).
- `assets.ts`: use webpack `require.context` (gracefully wrapped in `try/catch` for Node/empty dirs) for `../../../tasks` (`/\/assets\/.*\.(png|webp|jpg|jpeg|svg)$/` and `/\/audio\/.*\.(mp3|wav|ogg|m4a)$/`) and `../../../assets/sfx/theater` (`/\.(mp3|wav|ogg)$/`). Never throw on missing sprite — return `null` so `ActorLayer` renders SVG fallback.

- [ ] **Step 2: Implement Runtime components adhering strictly to Remotion redlines**

- `CameraRig.tsx`: interpolates between adjacent `cameraKeys` with `interpolate(..., { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })`, resolves named anchors via `getStageLogic(stageKind).resolveAnchor(...)`, clamps pan to canvas bounds so zoom never reveals black void, applies deterministic damped-harmonic shake (`Math.sin(f * 1.9) * Math.exp(-decay * p) * amp`).
- `ActorLayer.tsx`: renders each active actor; if `resolveTaskAsset(taskId, posePath)` returns URL, renders `<Img>`, else renders a crisp chibi-silhouette SVG fallback card displaying `actor.name`, `actor.themeColor`, and `pose` badge; applies `spring()` enter/leave, deterministic walking bounce, speaking micro-bob, `filter: grayscale(1) contrast(1.1)` for `petrify`, and crisp SVG emote badges (`sweat`, `angry`, `question`, `sparkle`, `mushroom`).
- `BubbleLayer.tsx`: frame-driven Chinese/ASCII typewriter slicing (`Math.floor(localP * chars.length)`), speech tail anchored toward speaking actor, auto-flip if near top/right viewport edge.
- `OverlayLayer.tsx`: renders persistent top `HUD` bar (countdown clock, perf multiplier, line count, plus animated `×3600` fast-forward modal during `hud.skip`), `ChapterCard` (black screen + kicker + serif/sans title), bottom translucent `SubtitleBar`, built-in prop router (`props/index.ts`), and `customRegistry.props[kind]` escape hatch.
- `StageHost.tsx`: mounts active stage view from `stages/registry.tsx` (or `customRegistry.stages[kind]`), supports `cut`, `slide`, and `fade` transitions purely via `interpolate` + clamp.
- `TheaterAudioLayer.tsx`: renders `MusicLayer` for `bgm` (passing `voWindows` for automatic ducking) and mounts `<Sequence from={ev.frame} durationInFrames={...}><Audio playbackRate={ev.rate} volume={ev.volume} /></Sequence>` when `previewAudio` is enabled (disabled automatically when offline mix is packaged).
- `TheaterPlayer.tsx`: binds `useCurrentFrame()` → `findFrameState(compiled, frame)` and composes `CameraRig` → `StageHost` + `ActorLayer` + `BubbleLayer` + `OverlayLayer` + `TheaterAudioLayer`.

- [ ] **Step 3: Update `packages/remotion/tsconfig.json`**

Add `theaters.generated.tsx` and the new `theater/**/*.ts(x)` files to `tsconfig.json` (or add `"include": ["theater/**/*.ts", "theater/**/*.tsx"]` alongside existing `"files"`).

- [ ] **Step 4: Run TypeScript typecheck & Remotion redline linter**

Run: `npm --workspace @ai-anim/remotion run typecheck; node tools/lint-remotion-rules.mjs --strict`
Expected: Zero TS errors and zero lint errors/warnings.

- [ ] **Step 5: Commit**

```powershell
git add packages/remotion/theater/types.ts packages/remotion/theater/assets.ts packages/remotion/theater/runtime packages/remotion/theater/stages/registry.tsx packages/remotion/tsconfig.json
git commit -m "feat(theater): implement Remotion runtime shell, camera rig, actor SVG fallback, and audio layer"
```

---

### Task 4: First-Party Stage #1 — `DesktopAppStage`

**Files:**
- Create: `packages/remotion/theater/stages/desktop-app.logic.mjs`
- Create: `packages/remotion/theater/stages/desktop-app.view.tsx`
- Modify: `packages/remotion/theater/stages/registry.mjs` (register `desktopAppLogic`)
- Modify: `packages/remotion/theater/stages/registry.tsx` (register `DesktopAppView`)
- Test: `tools/test-theater-stages.mjs`

**Interfaces:**
- Consumes: `registerStageLogic` (Task 1), `StageViewProps` / `registerStageView` (Task 3).
- Produces:
  - `desktopAppLogic` handling `app.userMsg`, `app.assistantMsg`, `app.think`, `app.bash`, `app.editDiff`, `app.openMenu`, `app.selectModel`, `app.sidebarAdd`, `app.compact`, `app.approval`, `app.cursorMove`, `app.cursorClick`.
  - Named anchors: `sidebar`, `sidebar:latest`, `hud`, `chat`, `chat:latest`, `inputBar`, `modelMenu`, `modelButton`, `actorRight`.

- [ ] **Step 1: Write the failing test `tools/test-theater-stages.mjs` (DesktopApp suite)**

Assert:
1. `desktopAppLogic.initialState(cfg)` seeds sidebar items, active model (`'Opus 5.5'`), empty message log, and default cursor coords.
2. Sequential `app.userMsg` → `app.think` → `app.bash` (with `status: 'error', banner: 'TRIPLE FAULT'`) → `app.editDiff` → `app.openMenu` → `app.selectModel` (`'Haiku 5.5'`) accumulates messages immutably without mutating earlier snapshots.
3. `app.compact` marks earlier messages compacted and appends a compact divider.
4. `resolveAnchor(state, 'modelMenu', { width: 1920, height: 1080 })` and all documented named anchors return valid in-bounds `{ x, y, w, h }`; unknown anchor returns `null`.
5. End-to-end compile through `compileTheater`: switching `desktop-app` → `corridor` (stub) → `desktop-app` retains all earlier `app.*` messages (Review Focus #2).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tools/test-theater-stages.mjs`
Expected: FAIL (`desktop-app.logic.mjs` not found).

- [ ] **Step 3: Implement `desktop-app.logic.mjs` and `desktop-app.view.tsx`**

- `desktop-app.logic.mjs`: pure reducer + `estimateDuration` for typing/bash progress + normalized `resolveAnchor` geometry matching the view's exact CSS layout grid (`sidebarWidth = 280/1920`, `topBarHeight = 52/1080`, `inputBarHeight = 128/1080`).
- `desktop-app.view.tsx`: high-contrast dark desktop client UI modeled on modern AI coding apps — left sidebar with scrollable history + bottom plan badge, workspace header (`~/projects/claude-os`, branch pill), scrollable message viewport auto-pinned to latest message via deterministic transform offset (no DOM scroll mutation), collapsible thinking card, terminal bash card (supports animated progress bar and red `TRIPLE FAULT` alert state), green/red code diff block, model selector dropdown overlay, bottom input box with `自动接受编辑` pill, and SVG virtual cursor with Bezier interpolation + click ripple.

- [ ] **Step 4: Run tests, typecheck, and redline lint**

Run: `node --test tools/test-theater-stages.mjs; npm --workspace @ai-anim/remotion run typecheck; node tools/lint-remotion-rules.mjs --strict`
Expected: All PASS.

- [ ] **Step 5: Commit**

```powershell
git add packages/remotion/theater/stages/desktop-app.logic.mjs packages/remotion/theater/stages/desktop-app.view.tsx packages/remotion/theater/stages/registry.mjs packages/remotion/theater/stages/registry.tsx tools/test-theater-stages.mjs
git commit -m "feat(theater): add DesktopAppStage logic, named anchors, and high-fidelity UI view"
```

---

### Task 5: First-Party Stage #2 — `CorridorStage` & `WebGLStageAdapter`

**Files:**
- Create: `packages/remotion/theater/stages/corridor.logic.mjs`
- Create: `packages/remotion/theater/stages/corridor.view.tsx`
- Create: `packages/remotion/theater/stages/webgl-bridge.view.tsx`
- Modify: `packages/remotion/theater/stages/registry.mjs` (register `corridorLogic`, `webglBridgeLogic`)
- Modify: `packages/remotion/theater/stages/registry.tsx` (register `CorridorView`, `WebGLBridgeView`)
- Modify: `tools/test-theater-stages.mjs` (add Corridor test suite)

**Interfaces:**
- Consumes: `registerStageLogic` (Task 1), `EngineBridge` (`packages/remotion/shots/EngineBridge.tsx`).
- Produces:
  - `corridorLogic` handling `corridor.walkTo`, `corridor.knock`, `corridor.openDoor`, `corridor.closeDoor`, `corridor.enterRoom`, `corridor.exitRoom`.
  - Named anchors: `door:<id>`, `actor:<id>`, `room:<id>`.
  - `WebGLBridgeView` stage view allowing `{ kind: 'webgl-bridge', config: { taskId, ... } }` scenes inside a theater script.

- [ ] **Step 1: Add Corridor assertions to `tools/test-theater-stages.mjs`**

Assert:
1. `corridorLogic.initialState({ doors: [...] })` lays out doors at deterministic horizontal world coordinates (`doorSpacing = 620`).
2. `corridor.walkTo` interpolates `actorX` from previous X to target door X, sets `walking: true` during the beat and updates `facing` (`left`/`right`).
3. `corridor.knock` records knock text (`'咚咚咚'`) and door id; `corridor.openDoor` opens door with occupant; `corridor.enterRoom` / `corridor.exitRoom` toggles `activeRoomId` cleanly.
4. `resolveAnchor(state, 'door:doubao', viewport)` returns accurate world-to-viewport anchor coordinates; unknown door returns `null`.

- [ ] **Step 2: Run test to verify new Corridor suite fails**

Run: `node --test tools/test-theater-stages.mjs`
Expected: FAIL on Corridor assertions.

- [ ] **Step 3: Implement `corridor.logic.mjs`, `corridor.view.tsx`, and `webgl-bridge.view.tsx`**

- `corridor.logic.mjs`: pure reducer + horizontal world layout + follow-camera world offset (`cameraWorldX`) + named anchor resolver.
- `corridor.view.tsx`: striped dark wallpaper + floor baseboard + framed wall art tiles + colored doors with top nameplate badges (`ChatGPT`, `Gemini+`, `DeepSeek`, `X·Grok`, `豆包`), animated door swing revealing warm interior doorway, bouncing comic knock SFX text (`咚咚咚`), and interior room backdrop mode when `activeRoomId` is set.
- `webgl-bridge.view.tsx`: thin adapter wrapping `<EngineBridge>` with optional stage config (`samples = 1` default for theater speed).

- [ ] **Step 4: Run tests, typecheck, and redline lint**

Run: `node --test tools/test-theater-stages.mjs; npm --workspace @ai-anim/remotion run typecheck; node tools/lint-remotion-rules.mjs --strict`
Expected: All PASS.

- [ ] **Step 5: Commit**

```powershell
git add packages/remotion/theater/stages/corridor.logic.mjs packages/remotion/theater/stages/corridor.view.tsx packages/remotion/theater/stages/webgl-bridge.view.tsx packages/remotion/theater/stages/registry.mjs packages/remotion/theater/stages/registry.tsx tools/test-theater-stages.mjs
git commit -m "feat(theater): add CorridorStage and WebGLStageAdapter"
```

---

### Task 6: Built-In Comedy Props & `CutInCard`

**Files:**
- Create: `packages/remotion/theater/runtime/props/CutInCard.tsx`
- Create: `packages/remotion/theater/runtime/props/Chalkboard.tsx`
- Create: `packages/remotion/theater/runtime/props/DisclaimerScroll.tsx`
- Create: `packages/remotion/theater/runtime/props/Notepad.tsx`
- Create: `packages/remotion/theater/runtime/props/ErrorStorm.tsx`
- Create: `packages/remotion/theater/runtime/props/Confetti.tsx`
- Create: `packages/remotion/theater/runtime/props/CounterBadge.tsx`
- Modify: `packages/remotion/theater/runtime/props/index.ts`
- Modify: `packages/remotion/theater/runtime/OverlayLayer.tsx` (wire `CutInCard` & prop registry)
- Modify: `packages/remotion/tsconfig.json` (ensure all prop files are included)

**Interfaces:**
- Consumes: `resolveTaskAsset` (Task 3), `TheaterPropProps` from `types.ts`.
- Produces: built-in prop kinds `'chalkboard' | 'disclaimerScroll' | 'notepad' | 'errorStorm' | 'confetti' | 'counterBadge'` + `CutInCard` for `cutIn` events.

- [ ] **Step 1: Implement `CutInCard.tsx` and the 6 built-in comedy props**

All animation strictly frame-driven (`interpolate` with clamp + `spring`):
- `CutInCard`: diagonal full-bleed colored slash band (`skewY(-4deg)`), sliding character card (`fullArt` PNG or SVG fallback), bold slanted character name label.
- `Chalkboard`: dark green wooden-framed board with progressive line reveal (`Linux 7.0 × 2 = Linux 14.0 ✓`).
- `DisclaimerScroll`: parchment/warning toast list with frame-driven vertical scroll and live counter badge (`11/37` → `37/37`).
- `Notepad`: spiral-bound paper card + bold text + optional SVG animated red hand-drawn circle (`strokeDashoffset`).
- `ErrorStorm`: deterministic seeded cascade of stacked red Rust/compiler error toast cards piling up in bottom-right corner (zero `Math.random()`, uses deterministic hash).
- `Confetti`: deterministic particle burst from left/right edges using closed-form ballistic parabola `y(t) = v0*t + 0.5*g*t^2`.
- `CounterBadge`: comic pop-in pill counter (`比喻 ×4` or stacked `@grok 这是真的吗?` badges).

- [ ] **Step 2: Register all props in `runtime/props/index.ts` and connect `CutInCard` in `OverlayLayer.tsx`**

- [ ] **Step 3: Run typecheck & strict Remotion redline lint**

Run: `npm --workspace @ai-anim/remotion run typecheck; node tools/lint-remotion-rules.mjs --strict`
Expected: Zero errors and zero warnings across all prop components.

- [ ] **Step 4: Commit**

```powershell
git add packages/remotion/theater/runtime/props packages/remotion/theater/runtime/OverlayLayer.tsx packages/remotion/tsconfig.json
git commit -m "feat(theater): add CutInCard and built-in comedy prop library"
```

---

### Task 7: Starter Theater SFX Pack, Offline Event-SFX Mixer & CLI Video Integration

**Files:**
- Create: `tools/gen-theater-sfx.mjs`
- Create: `assets/sfx/theater/` (procedural CC0/MIT starter WAV pack + `catalog.json`)
- Create: `scripts/lib/theater-mix.mjs`
- Modify: `scripts/lib/cli/remotion.mjs:550-575`
- Test: `tools/test-theater-mix.mjs`

**Interfaces:**
- Consumes: `compileTheater` output (`sfxEvents`, `voWindows`, `duration`, `fps`), ffmpeg/PCM helpers from `scripts/lib/cli/media.mjs` & `scripts/lib/mix.mjs`.
- Produces:
  - `mixTheaterAudio({ task, compiled, config, outPath, root })` in `scripts/lib/theater-mix.mjs` -> `{ outPath, durationSec, placedSfx, skippedSfx }`
  - Starter SFX IDs in `assets/sfx/theater/`: `type-blip`, `mouse-click`, `knock`, `door-open`, `cutin-whoosh`, `alert-error`, `pop`, `confetti`, `fast-forward`, `petrify`.

- [ ] **Step 1: Write the failing test `tools/test-theater-mix.mjs`**

Assert:
1. `node tools/gen-theater-sfx.mjs` generates all 10 deterministic starter `.wav` files + `assets/sfx/theater/catalog.json` (with `license: 'MIT'`, `source: 'procedural'`).
2. `mixTheaterAudio(...)` mixes a 3s compiled timeline containing 15 throttled `type-blip` events (with varying `rate`) + 1 `knock` + 1 missing SFX id into a valid 44.1kHz stereo WAV file (`placedSfx === 16`, `skippedSfx.length === 1`), with peak amplitude clamped safely (`<= 0.99`, no clipping) and byte-identical output across two runs (Review Focus #4).

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tools/test-theater-mix.mjs`
Expected: FAIL (`theater-mix.mjs` missing).

- [ ] **Step 3: Implement `tools/gen-theater-sfx.mjs`, generate starter SFX pack, implement `scripts/lib/theater-mix.mjs`, and wire into `scripts/lib/cli/remotion.mjs`**

- `tools/gen-theater-sfx.mjs`: pure-JS deterministic PCM synthesis producing clean, pleasant short UI/comedy SFX WAVs (44.1kHz mono/stereo, 40ms–450ms each, soft envelope fade-in/out to prevent clicks).
- `scripts/lib/theater-mix.mjs`: decodes BGM (looped/trimmed to `compiled.duration`) + each referenced SFX WAV (with simple linear-interpolation resampling when `ev.rate !== 1`), sums into stereo `Float32Array` buffers with soft-clip limiter (`tanh` knee above 0.92), writes PCM16 WAV to `out/<task>/theater-mix.wav`.
- `scripts/lib/cli/remotion.mjs`: for `meta.kind === 'theater'` when running `anim video` (and `!options.has('noaudio')`), pass `previewAudio: false` in `inputProps`, run `mixTheaterAudio(...)` to produce `out/<task>/theater-mix.wav`, and pass it as `audioTrack` to ffmpeg muxing.

- [ ] **Step 4: Run mixer test & existing CLI tests**

Run: `node --test tools/test-theater-mix.mjs; node tools/test-remotion-cli.mjs`
Expected: All PASS.

- [ ] **Step 5: Commit**

```powershell
git add tools/gen-theater-sfx.mjs assets/sfx/theater scripts/lib/theater-mix.mjs scripts/lib/cli/remotion.mjs tools/test-theater-mix.mjs
git commit -m "feat(theater): add starter procedural SFX pack and offline event-SFX PCM mixer"
```

---

### Task 8: End-to-End 20s Sample Episode (`tasks/_theater-demo/`) & Visual Verification

**Files:**
- Create: `tasks/_theater-demo/task.config.mjs`
- Create: `tasks/_theater-demo/script.mjs`
- Create: `tasks/_theater-demo/custom/registry.tsx` (demonstrates TSX escape hatch prop)
- Modify: `packages/remotion/registry.json` & `packages/remotion/theaters.generated.tsx` (via `node tools/gen-remotion-registry.mjs --add _theater-demo`)

**Interfaces:**
- Consumes: entire Theater Engine (Tasks 1–7).
- Produces: verifiable 20s 1280×720@30fps demo episode exercising:
  1. `chapter` black card (`DAY 1 / 72 小时重写 Linux`)
  2. `DesktopAppStage`: user prompt typing + thinking block + `TRIPLE FAULT` bash error + `ErrorStorm` prop + `camera.focus('modelMenu')` + model switch
  3. `CorridorStage`: `claude` walking to `doubao` door + knock (`咚咚咚`) + `CutInCard` + door open + `Chalkboard` prop (`Linux 7.0 × 2 = Linux 14.0 ✓`) + `claude` petrify + custom TSX escape hatch badge
  4. Missing-pose SVG fallback verified cleanly (no PNG required to render the sample)
  5. Event SFX + offline mix verified on MP4 output

- [ ] **Step 1: Author `tasks/_theater-demo/{task.config.mjs, script.mjs, custom/registry.tsx}` and register via CLI**

Run: `node tools/gen-remotion-registry.mjs --add _theater-demo`
Expected: `✓ 已登记 _theater-demo → Task-theater-demo（同步 packages/remotion/theaters.generated.tsx）`

- [ ] **Step 2: Run 0.1s static inspection & full lint/typecheck suite**

Run:
```powershell
node tools/theater-inspect.mjs _theater-demo
npm --workspace @ai-anim/remotion run typecheck
node tools/lint-remotion-rules.mjs --strict
node tools/gen-remotion-registry.mjs --check
```
Expected: All exit 0; `theater-inspect` prints chapter/beat summary (~18–22s) and missing-pose warnings (0 errors).

- [ ] **Step 3: Render key stills & inspect visually with `read_file`**

Run: `node scripts/anim.mjs still _theater-demo -t 0.5,3.5,8.0,12.5,16.5`
Then open every generated PNG under `out/_theater-demo/stills/` with `read_file` to visually verify:
- Frame 0.5s: Chapter black card legible, centered, clean typography.
- Frame 3.5s: DesktopAppStage sidebar + chat + bash block + SVG fallback actor legible, no overflow.
- Frame 8.0s: Zoomed focus / error storm clean, no black borders exposed.
- Frame 12.5s: CorridorStage doors + walking actor + CutInCard diagonal layout crisp.
- Frame 16.5s: Chalkboard formula + petrified actor + custom escape hatch prop + bottom subtitle bar clean.

- [ ] **Step 4: Render draft MP4 with offline SFX mix & verify with ffprobe**

Run: `node scripts/anim.mjs video _theater-demo --draft`
Expected: Produces `out/_theater-demo/_theater-demo.remotion.draft.mp4` with valid video + mixed audio streams (ffprobe verified by `anim video`).

- [ ] **Step 5: Run full regression check & commit**

Run:
```powershell
node --test tools/test-theater-compiler.mjs tools/test-theater-registry.mjs tools/test-theater-stages.mjs tools/test-theater-mix.mjs
node tools/test-remotion-registry.mjs
node tools/test-remotion-rules.mjs
```
Then commit:
```powershell
git add tasks/_theater-demo packages/remotion/registry.json packages/remotion/theaters.generated.tsx docs/staging/theater-engine-design.md docs/staging/theater-engine-plan.md
git commit -m "feat(theater): add _theater-demo end-to-end sample episode and verify render pipeline"
```

---

## Self-Review Notes

- **Spec coverage:** Every section of `docs/staging/theater-engine-design.md` maps directly to a task: compiler & timing & VO reservation (Task 1), registry & `theaters.generated.tsx` & `theater-inspect` (Task 2), runtime shell & SVG fallback & `require.context` assets (Task 3), `DesktopAppStage` (Task 4), `CorridorStage` + `WebGLStageAdapter` (Task 5), `CutInCard` + 6 comedy props + escape hatch (Task 6), starter SFX + offline PCM mixer + CLI muxing (Task 7), E2E visual + MP4 verification (Task 8).
- **Type & interface consistency:** `compileTheater`, `findFrameState`, `lintTheater`, `getStageLogic`, `registerStageLogic`, `StageViewProps`, `resolveTaskAsset`, `resolveTheaterSfx`, `mixTheaterAudio` match identically across every task's `Interfaces` block.
- **Review Focus coverage:** All 5 high-risk edge cases (empty/zero-dur parallel, round-trip stage state persistence, missing assets/anchors fallback, SFX throttling/determinism, boundary frame lookup) are explicitly pinned in unit/visual tests.
