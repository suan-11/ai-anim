import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = new URL('../packages/remotion/shots/EngineBridge.tsx', import.meta.url);
const { outputText } = ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
    jsx: ts.JsxEmit.React,
    esModuleInterop: true,
  },
});

const engines = [];
class Engine {
  constructor() { engines.push(this); }
  disposed = 0;
  lost = 0;
  timeline = [];
  errors = [];
  hud2d = { type: { load: async () => {} } };
  gl = { ctx: { getExtension: () => ({ loseContext: () => this.lost++ }) } };
  load() { return new Promise((resolve, reject) => { this.resolve = resolve; this.reject = reject; }); }
  dispose() { this.disposed++; }
}

let effect;
let setState;
let nextHandle = 0;
const pendingHandles = new Set();
const react = {
  createElement: () => null,
  useEffect: () => {},
  useLayoutEffect: (fn) => { effect = fn; },
  useMemo: (fn) => fn(),
  useRef: (current) => ({ current }),
  useState: () => [null, setState],
};
const remotion = {
  useCurrentFrame: () => 0,
  useVideoConfig: () => ({ width: 320, height: 180, fps: 24 }),
  useRemotionEnvironment: () => ({ isRendering: false }),
  useDelayRender: () => ({
    delayRender: () => { pendingHandles.add(++nextHandle); return nextHandle; },
    continueRender: (handle) => assert.ok(pendingHandles.delete(handle), 'each render delay is released once'),
  }),
  staticFile: (file) => file,
};
const modules = {
  react, remotion, '@/engine/engine': { Engine }, '@/engine/palette': { makePalette() {} },
  '@/engine/style': { resolveStyle() {} }, '@/engine/timeline': { isConfigNode: () => false },
  '@/engine/narration': {}, '@/engine/audio': {},
};
const component = {};
vm.runInNewContext(outputText, {
  exports: component,
  require: (name) => { assert.ok(name in modules, name); return modules[name]; },
  document: { createElement: () => ({}) },
}, { filename: 'EngineBridge.tsx' });

function mount(taskMod) {
  const bridge = { state: null };
  setState = (value) => { bridge.state = value; };
  component.EngineBridge({ taskId: 'fixture', taskMod });
  bridge.unmount = effect();
  return bridge;
}

const flush = () => new Promise(resolve => setImmediate(resolve));
const taskMod = { default: { timeline: [] } };
const first = mount(taskMod);
const second = mount(taskMod);
await flush();
assert.equal(engines.length, 1, 'concurrent mounts share one pending engine');
second.unmount();
engines[0].resolve();
await flush();
assert.equal(second.state, null);
assert.equal(first.state.engine, engines[0]);
assert.equal(engines[0].disposed, 0, 'unmounting a waiter does not dispose the live engine');
first.unmount();
assert.equal(first.state.lease.released, true, 'previous React state cannot revive a released engine');
assert.equal(engines[0].disposed, 1);
assert.equal(engines[0].lost, 1);

const cancelled = mount(taskMod);
await flush();
cancelled.unmount();
engines[1].resolve();
await flush();
assert.equal(engines[1].disposed, 1);
assert.equal(engines[1].lost, 1);

const failing = mount(taskMod);
await flush();
engines[2].reject(new Error('injected load failure'));
await flush();
assert.match(failing.state.error, /injected load failure/);
assert.equal(engines[2].disposed, 1);
assert.equal(engines[2].lost, 1);
failing.unmount();

const retry = mount(taskMod);
await flush();
assert.equal(engines.length, 4, 'failed entries are eligible for retry');
retry.unmount();
engines[3].resolve();
await flush();
assert.equal(pendingHandles.size, 0);
console.log('✓ EngineBridge initialization, concurrent mounts, cancellation, failure, and retry');
