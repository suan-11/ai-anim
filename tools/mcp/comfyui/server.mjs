import { randomInt, randomUUID } from 'node:crypto';
import { open, readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { convertWorkflow } from './workflow-to-api.mjs';

const baseUrl = (process.env.COMFYUI_URL?.trim() || 'http://127.0.0.1:8188').replace(/\/+$/, '');
const workflows = path.resolve(process.env.COMFYUI_WORKFLOWS?.trim() || 'C:/AI/ComfyUI/user/default/workflows');
const outputDir = path.resolve(process.env.COMFYUI_OUTPUT?.trim() || 'C:/AI/ComfyUI/output');
const outputPrefix = outputDir.endsWith(path.sep) ? outputDir : outputDir + path.sep;
const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));
const string = { type: 'string' };
const positiveInt = { type: 'integer', minimum: 1 };
const imageFields = {
  prompt: string, negative: string, width: positiveInt, height: positiveInt, batch_size: positiveInt,
  seed: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER }, steps: positiveInt,
  cfg: { type: 'number' }, sampler: string, scheduler: string, checkpoint: string,
  workflow: string, free_after: { type: 'boolean', default: true },
};

async function request(route, body, timeout = 30000) {
  const options = { signal: AbortSignal.timeout(timeout) };
  if (body) Object.assign(options, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const res = await fetch(baseUrl + route, options);
  const raw = await res.text();
  if (!res.ok) throw new Error(raw || res.statusText);
  return raw ? JSON.parse(raw) : {};
}

async function status() {
  try {
    const { system, devices } = await request('/system_stats');
    const gpu = devices[0];
    return { running: true, comfyui_version: system.comfyui_version,
      vram_total_mb: gpu.vram_total / 1048576, vram_free_mb: gpu.vram_free / 1048576 };
  } catch {
    return { running: false, comfyui_version: null, vram_total_mb: null, vram_free_mb: null };
  }
}

async function listWorkflows() {
  const entries = await readdir(workflows, { withFileTypes: true });
  const files = entries.filter(e => e.isFile() && e.name.toLowerCase().endsWith('.json'));
  return Promise.all(files.map(async e => {
    const file = path.join(workflows, e.name);
    return { name: e.name, path: file, ui_format: true, size_bytes: (await stat(file)).size };
  }));
}

async function loadWorkflow(name, allowApi = false) {
  const file = path.resolve(workflows, name.endsWith('.json') ? name : name + '.json');
  const dir = path.dirname(file);
  if (dir !== workflows && !(allowApi && dir === path.resolve(fixtures))) {
    throw new Error('Expected a saved workflow name or path');
  }
  const graph = JSON.parse(await readFile(file, 'utf8'));
  if (allowApi && !graph.nodes) return { api: graph, warnings: [] };
  return convertWorkflow(graph);
}

async function freeVram() {
  await request('/free', { unload_models: true, free_memory: true });
  return { ok: true };
}

function configure(api, args) {
  const nodes = Object.values(api);
  const find = type => nodes.find(n => n.class_type === type)?.inputs;
  const sampler = find('KSampler');
  const loader = find('CheckpointLoaderSimple');
  const latent = find('EmptyLatentImage');
  const encoders = nodes.filter(n => n.class_type === 'CLIPTextEncode');
  const pos = api[sampler?.positive?.[0]] ?? encoders[0];
  const neg = api[sampler?.negative?.[0]] ?? encoders[1];
  if (!sampler || !loader || pos?.class_type !== 'CLIPTextEncode' || neg?.class_type !== 'CLIPTextEncode') {
    throw new Error('Expected an SDXL image workflow with positive and negative CLIP encoders');
  }
  if (!latent && ['width', 'height', 'batch_size'].some(k => k in args)) {
    throw new Error('Size and batch overrides require EmptyLatentImage');
  }
  pos.inputs.text = args.prompt;
  neg.inputs.text = args.negative ?? neg.inputs.text;
  sampler.seed = args.seed ?? randomInt(2 ** 48 - 1);
  sampler.steps = args.steps ?? sampler.steps;
  sampler.cfg = args.cfg ?? sampler.cfg;
  sampler.sampler_name = args.sampler ?? sampler.sampler_name;
  sampler.scheduler = args.scheduler ?? sampler.scheduler;
  loader.ckpt_name = args.checkpoint ?? loader.ckpt_name;
  if (latent) {
    for (const key of ['width', 'height', 'batch_size']) latent[key] = args[key] ?? latent[key];
  }
  return { prompt: pos.inputs.text, negative: neg.inputs.text, width: latent?.width ?? null,
    height: latent?.height ?? null, batch_size: latent?.batch_size ?? null, seed: sampler.seed,
    steps: sampler.steps, cfg: sampler.cfg, sampler: sampler.sampler_name,
    scheduler: sampler.scheduler, checkpoint: loader.ckpt_name };
}

async function describeImage(file, filename) {
  const handle = await open(file);
  try {
    const image = { path: file, filename, bytes: (await handle.stat()).size };
    const header = Buffer.alloc(24);
    const { bytesRead } = await handle.read(header);
    if (bytesRead === 24 && header.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
      image.width = header.readUInt32BE(16);
      image.height = header.readUInt32BE(20);
    }
    return image;
  } finally { await handle.close(); }
}

async function waitForImages(id) {
  const deadline = Date.now() + 600000;
  while (Date.now() < deadline) {
    const history = await request('/history/' + encodeURIComponent(id), undefined,
      Math.max(1, deadline - Date.now()));
    const entry = history[id];
    if (entry) {
      if (entry.status?.status_str !== 'success') throw new Error(JSON.stringify(entry.status ?? entry));
      const files = Object.values(entry.outputs).flatMap(o => o.images ?? []);
      const images = [];
      for (const { filename, subfolder, type } of files) {
        if (type !== 'output') continue;
        const file = path.resolve(outputDir, subfolder || '', filename);
        if (!file.startsWith(outputPrefix)) throw new Error('Unexpected output path: ' + file);
        images.push(await describeImage(file, filename));
      }
      if (!images.length) throw new Error('No output images in history');
      return images;
    }
    await sleep(Math.min(2000, Math.max(0, deadline - Date.now())));
  }
  throw new Error('Timed out waiting for /history after 600 seconds');
}

async function generate(args) {
  const start = Date.now();
  let prompt_id;
  let result;
  try {
    const { api } = await loadWorkflow(args.workflow ?? 'SDXL_T2I_batch4', true);
    const params = configure(api, args);
    ({ prompt_id } = await request('/prompt', { prompt: api, client_id: randomUUID() }));
    if (!prompt_id) throw new Error('No prompt_id in /prompt response');
    const images = await waitForImages(prompt_id);
    params.width ??= images[0].width ?? null;
    params.height ??= images[0].height ?? null;
    params.batch_size ??= images.length;
    result = { ok: true, images, params, prompt_id, elapsed_ms: Date.now() - start };
  } catch (error) {
    result = { ok: false, error: error.message, prompt_id };
  }
  if (args.free_after !== false && prompt_id) {
    try { await freeVram(); } catch (error) {
      if (result.ok) result = { ok: false, error: error.message, prompt_id };
      else console.error('/free:', error.message);
    }
  }
  return result;
}

function tool(name, description, run, properties = {}, required = []) {
  return { name, description, run, inputSchema: { type: 'object', properties, required, additionalProperties: false } };
}
const tools = [
  tool('comfyui_status', 'Read ComfyUI version and available VRAM (MiB).', status),
  tool('list_workflows', 'List saved UI workflow JSON files.', listWorkflows),
  tool('generate_image', 'Generate images using a saved SDXL workflow.', generate, imageFields, ['prompt']),
  tool('free_vram', 'Request model unloading and memory release.', freeVram),
  tool('convert_workflow', 'Convert a saved UI graph to API nodes.', a => loadWorkflow(a.workflow), { workflow: string }, ['workflow']),
];

function validate(args, schema) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Expected arguments object');
  for (const key of schema.required) if (!Object.hasOwn(args, key)) throw new Error('Missing ' + key);
  for (const [key, value] of Object.entries(args)) {
    const field = schema.properties[key];
    if (!Object.hasOwn(schema.properties, key) ||
        !(field.type === 'integer' ? Number.isSafeInteger(value) : typeof value === field.type) ||
        value < field.minimum || value > field.maximum) throw new Error('Invalid argument: ' + key);
  }
}

async function dispatch(method, params) {
  switch (method) {
    case 'initialize': return { protocolVersion: '2024-11-05', capabilities: { tools: {} },
      serverInfo: { name: 'comfyui-mcp', version: '0.1.0' } };
    case 'ping': return {};
    case 'tools/list': return { tools: tools.map(({ run, ...definition }) => definition) };
    case 'tools/call': {
      const target = tools.find(t => t.name === params?.name);
      if (!target) throw Object.assign(new Error('Unknown tool'), { code: -32602 });
      let value;
      try {
        const args = params.arguments ?? {};
        validate(args, target.inputSchema);
        value = await target.run(args);
      } catch (error) { value = { ok: false, error: error.message }; }
      return { content: [{ type: 'text', text: JSON.stringify(value) }], ...(value.ok === false && { isError: true }) };
    }
    default: throw Object.assign(new Error('Unknown method'), { code: -32601 });
  }
}
function send(message) {
  // Some readline clients also split on Unicode line/paragraph separators.
  const json = JSON.stringify({ jsonrpc: '2.0', ...message })
    .replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
  process.stdout.write(json + '\n');
}
async function handleLine(line) {
  let message;
  try { message = JSON.parse(line); } catch {
    send({ id: null, error: { code: -32700, message: 'Parse error' } });
    return;
  }
  if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    send({ id: null, error: { code: -32600, message: 'Invalid request' } });
    return;
  }
  if (!Object.hasOwn(message, 'id')) return;
  try { send({ id: message.id, result: await dispatch(message.method, message.params) }); }
  catch (error) { send({ id: message.id, error: { code: error.code ?? -32603, message: error.message } }); }
}
let pending = '';
process.stdin.setEncoding('utf8').on('data', chunk => {
  const lines = (pending + chunk).split('\n');
  pending = lines.pop();
  for (const line of lines) void handleLine(line);
});
