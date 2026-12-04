import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { open, readFile, stat } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const fixture = fileURLToPath(new URL('./sdxl_t2i.api.json', import.meta.url));
const server = fileURLToPath(new URL('../server.mjs', import.meta.url));
const child = spawn(process.execPath, [server], { stdio: ['pipe', 'pipe', 'inherit'] });
const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
const exited = new Promise(resolve => child.once('exit', resolve));
let id = 0;
function write(message) {
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
}
async function call(method, params) {
  write({ id: ++id, method, params });
  const { value } = await lines.next();
  const message = JSON.parse(value);
  assert.equal(message.jsonrpc, '2.0');
  assert.equal(message.id, id);
  assert.ok(message.result, JSON.stringify(message));
  return message.result;
}
async function invoke(name, args = {}) {
  const result = await call('tools/call', { name, arguments: args });
  assert.ok(!result.isError, result.content[0].text);
  return JSON.parse(result.content[0].text);
}
try {
  assert.deepEqual(await call('initialize', {}), { protocolVersion: '2024-11-05',
    capabilities: { tools: {} }, serverInfo: { name: 'comfyui-mcp', version: '0.1.0' } });
  write({ method: 'notifications/initialized' });
  const { tools } = await call('tools/list');
  assert.deepEqual(tools.map(t => t.name).sort(),
    ['comfyui_status', 'convert_workflow', 'free_vram', 'generate_image', 'list_workflows']);
  const status = await invoke('comfyui_status');
  assert.equal(status.running, true);
  console.log('Handshake, tools/list and status passed', status);
  assert.deepEqual(await call('ping'), {});
  const files = await invoke('list_workflows');
  assert.equal(files.length, 4);
  for (const { name } of files) {
    const { api, warnings } = await invoke('convert_workflow', { workflow: name });
    for (const node of Object.values(api)) {
      for (const input of Object.values(node.inputs)) {
        if (Array.isArray(input)) assert.ok(api[input[0]], 'Missing source ' + input[0]);
      }
    }
    if (name === 'SDXL_T2I_batch4.json') assert.deepEqual(api, JSON.parse(await readFile(fixture, 'utf8')));
    console.log(name, Object.keys(api).length, 'nodes, warnings:', warnings);
  }
  try {
    const result = await invoke('generate_image', { workflow: fixture,
      prompt: 'a red cube on white, product photo', width: 1024, height: 1024, batch_size: 1,
      steps: 20, free_after: false });
    console.log(JSON.stringify(result));
    assert.equal(result.images.length, 1);
    const [image] = result.images;
    assert.equal((await stat(image.path)).size, image.bytes);
    const file = await open(image.path);
    try {
      const header = Buffer.alloc(24);
      await file.read(header);
      assert.equal(header.readUInt32BE(16), 1024);
      assert.equal(header.readUInt32BE(20), 1024);
    } finally { await file.close(); }
  } finally {
    const before = await invoke('comfyui_status');
    assert.equal((await invoke('free_vram')).ok, true);
    // /free queues a release on ComfyUI's worker thread.
    let after;
    for (let i = 0; i < 10; i++) {
      await new Promise(resolve => setTimeout(resolve, 500));
      after = await invoke('comfyui_status');
      if (after.vram_free_mb > before.vram_free_mb) break;
    }
    console.log('free_vram MiB:', before.vram_free_mb, '->', after.vram_free_mb);
  }
  child.stdin.end();
  assert.equal((await lines.next()).done, true);
  assert.equal(await exited, 0);
} finally {
  child.kill();
}
