import { spawn } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { stripVTControlCharacters } from 'node:util';
import { pathToFileURL } from 'node:url';

import { reviewTools, runReviewTool, root as productionRoot } from './review-broker.mjs';
import { productionTools, productionCall } from './production.mjs';
import { terminate } from './terminate.mjs';

const root = path.resolve(import.meta.dirname, '../../..');
const cli = 'scripts/anim.mjs';
const taskPattern = /^(?!\.)[A-Za-z0-9_.-]+$/;
const task = { type: 'string', pattern: taskPattern.source };
const times = { type: 'array', minItems: 1, items: { type: 'number', minimum: 0 } };
const videoOptions = {
  draft: { type: 'boolean', default: true },
  segments: { type: 'integer', minimum: 1, default: 10 },
};

function tool(name, description, properties, minutes, required = Object.keys(properties)) {
  const inputSchema = { type: 'object', properties, required, additionalProperties: false };
  return { name, description, inputSchema, minutes };
}

const engineCatalog = [
  ...reviewTools(tool, task),
  tool('list_tasks', '列出引擎任务及元数据', {}, 5),
  tool('check', '试渲染并提取警告与错误', { task }, 5),
  tool('scene_harness', '离线预检版面与切点', { task }, 5),
  tool('still', '按秒数渲染 PNG 单帧', { task, times }, 10),
  tool('say', '生成任务旁白与时间表', { task }, 15),
  tool('mix', '混合任务音轨', { task }, 15),
  tool('video', '渲染视频，默认生成分段草稿', { task, ...videoOptions }, 30, ['task']),
];

function excerpt(value) {
  const marker = '\n… [输出已截断] …\n';
  return value.length <= 8000 ? value : value.slice(0, 1200) + marker + value.slice(-(6800 - marker.length));
}

function run(args, deadline) {
  return new Promise(resolve => {
    const child = spawn('node', args, {
      cwd: root, windowsHide: true, detached: process.platform !== 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let output = '';
    let error;
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk; output += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { output += chunk; });
    child.on('error', cause => { error = cause.message; });
    const timer = setTimeout(() => {
      error = 'timeout';
      if (child.pid) terminate(child);
    }, Math.max(1, deadline - Date.now()));
    child.on('close', code => {
      clearTimeout(timer);
      const status = { ok: !error && code === 0, exit_code: code };
      if (error) status.error = error;
      resolve({ status, stdout, output: stripVTControlCharacters(output) });
    });
  });
}

async function listTasks(deadline) {
  const first = await run([cli, 'tasks', '--json'], deadline);
  if (first.status.error) return { ...first.status, raw: excerpt(first.output) };
  if (first.status.ok) {
    try {
      const data = JSON.parse(first.stdout);
      const tasks = Array.isArray(data) ? data : data?.tasks;
      if (Array.isArray(tasks)) return tasks;
    } catch { /* Older engines print the human-readable table. */ }
  }
  const { status, output, stdout } = await run([cli, 'tasks'], deadline);
  const tasks = [];
  for (const line of stdout.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z0-9_.-]+)(?:\s+(.*))?$/.exec(line);
    if (match) tasks.push({ id: match[1], description: match[2] ?? '' });
  }
  return { ...status, tasks, raw: excerpt(output) };
}

async function artifacts(taskName, extension) {
  const dir = path.join(root, 'out', taskName);
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true, recursive: extension === '.png' }); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const files = [];
  for (const entry of entries) {
    if (!entry.isFile() || path.extname(entry.name).toLowerCase() !== extension) continue;
    const filename = path.join(entry.parentPath, entry.name);
    const info = await stat(filename);
    files.push({ path: filename, bytes: info.size, mtime: info.mtimeMs });
  }
  return files.sort((a, b) => b.mtime - a.mtime);
}

async function execute(def, args) {
  const start = Date.now();
  const deadline = start + def.minutes * 60_000;
  const name = def.name;
  if (name.startsWith('review_')) return runReviewTool(name, args);
  if (name === 'list_tasks') return listTasks(deadline);
  const command = name === 'scene_harness' ? ['tools/scene-harness.mjs', args.task] : [cli, name, args.task];
  let previous;
  if (name === 'still') {
    previous = new Map((await artifacts(args.task, '.png')).map(file => [file.path, file.mtime]));
    command.push('-t', args.times.join(','));
  }
  if (name === 'video') {
    if (args.draft ?? true) command.push('--draft');
    command.push('--segments', String(args.segments ?? 10));
  }
  const { status, output } = await run(command, deadline);
  const tail = excerpt(output);
  if (name === 'check') {
    const lines = output.split(/[\r\n]+/).map(line => line.trim());
    const warnings = lines.filter(line => /^(?:⚠|警告|非有限值|背景)/.test(line));
    const errors = lines.filter(line => /^(?:❌|✗|✘|错误|失败|error\b|fatal\b)/iu.test(line));
    return { ...status, warnings, errors, raw_tail: tail };
  }
  if (name === 'scene_harness') return { ...status, output: tail };
  if (name === 'still') {
    const images = (await artifacts(args.task, '.png')).filter(file => previous.get(file.path) !== file.mtime);
    if (status.ok && !images.length) Object.assign(status, { ok: false, error: 'No PNG produced' });
    return { ...status, images, elapsed_ms: Date.now() - start, ...(!status.ok && { output_tail: tail }) };
  }
  if (name === 'video' && status.ok) {
    const files = await artifacts(args.task, '.mp4');
    const file = files.find(item => output.includes(path.basename(item.path))) ?? files[0];
    if (file) status.video_path = file.path;
  }
  return { ...status, output_tail: tail };
}

function validArgs(schema, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return false;
  if (!schema.required.every(key => Object.hasOwn(args, key))) return false;
  return Object.entries(args).every(([key, value]) => {
    if (!Object.hasOwn(schema.properties, key)) return false;
    switch (key) {
      case 'task': return typeof value === 'string' && taskPattern.test(value);
      case 'times': return Array.isArray(value) && value.length > 0 && value.every(t => Number.isFinite(t) && t >= 0);
      case 'draft': return typeof value === 'boolean';
      case 'segments': return Number.isSafeInteger(value) && value > 0;
      default: {
        const field = schema.properties[key];
        if (field.type === 'integer') {
          return Number.isSafeInteger(value) && value >= (field.minimum ?? -Infinity) && value <= (field.maximum ?? Infinity);
        }
        return field.type === 'string' && typeof value === 'string' && value.trim().length >= (field.minLength ?? 1)
          && value.length <= (field.maxLength ?? Infinity) && (!field.pattern || new RegExp(field.pattern).test(value));
      }
    }
  });
}

function reply(id, fields) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, ...fields }) + '\n');
}

async function handle(line, catalog, dispatcher, producer) {
  let msg;
  try { msg = JSON.parse(line); }
  catch { return reply(null, { error: { code: -32700, message: 'Parse error' } }); }
  if (msg?.jsonrpc !== '2.0' || typeof msg.method !== 'string' ||
      ('id' in msg && msg.id !== null && !['string', 'number'].includes(typeof msg.id))) {
    return reply(null, { error: { code: -32600, message: 'Invalid Request' } });
  }
  if (!Object.hasOwn(msg, 'id')) return;
  const fail = (code, message) => reply(msg.id, { error: { code, message } });
  let result;
  switch (msg.method) {
    case 'initialize':
      result = { protocolVersion: '2024-11-05', capabilities: { tools: {} },
        serverInfo: { name: dispatcher ? 'aianim-dispatcher' : 'aianim-mcp', version: '0.1.0' },
        ...(dispatcher || producer ? {
          instructions: dispatcher ? '仅调度。查看 roster 和 board 后拆单、派单或改派，制作由受派方完成。'
            : '参与制作时先查 production_inbox，只执行派给本端的工单。用 production_report 报告开工、阻塞和交付。',
        } : {}) };
      break;
    case 'ping': result = {}; break;
    case 'tools/list': result = { tools: catalog.map(({ minutes, ...definition }) => definition) }; break;
    case 'tools/call': {
      const def = catalog.find(item => item.name === msg.params?.name);
      if (!def) return fail(-32602, 'Unknown tool');
      const args = msg.params.arguments === undefined ? {} : msg.params.arguments;
      if (!validArgs(def.inputSchema, args)) return fail(-32602, 'Invalid arguments for ' + def.name);
      let data;
      try {
        data = /^(dispatch_|production_)/.test(def.name)
          ? await productionCall(def.name, args, { dispatcher, caller: process.env.ANIM_REVIEW_CALLER, root: productionRoot })
          : await execute(def, args);
      }
      catch (error) { data = { ok: false, error: error.message }; }
      result = { content: [{ type: 'text', text: JSON.stringify(data) }], isError: data.ok === false };
      break;
    }
    default: return fail(-32601, 'Method not found');
  }
  reply(msg.id, { result });
}

export async function serve({ dispatcher = false, producer = false } = {}) {
  const orders = dispatcher ? productionTools(tool, task, true)
    : producer ? productionTools(tool, task, false) : [];
  const engine = producer ? engineCatalog.filter(t => t.name !== 'review_request') : engineCatalog;
  const catalog = dispatcher ? orders : [...engine, ...orders];
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of input) {
    if (line.trim()) void handle(line, catalog, dispatcher, producer).catch(error => console.error(error));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const producer = process.argv[2] === '--producer';
  if (producer) {
    const callerId = process.argv[3]?.trim() ?? '';
    if (!callerId) {
      console.error('Usage: node tools/mcp/aianim/server.mjs --producer <registered-harness-id>');
      process.exit(1);
    }
    process.env.ANIM_REVIEW_CALLER = callerId;
  }
  await serve({ producer });
}
