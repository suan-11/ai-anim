import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { link, mkdir, readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { harnesses, idPattern } from './review-registry.mjs';
import { participants } from './production.mjs';

export const root = path.resolve(process.env.ANIM_REVIEW_ROOT || path.resolve(import.meta.dirname, '../../..'));
const jobs = path.join(root, 'out', '_harness-reviews');
const worker = fileURLToPath(new URL('./review-worker.mjs', import.meta.url));
const caller = () => process.env.ANIM_REVIEW_CALLER;
const samePath = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; }
  catch (err) { return err.code === 'EPERM'; }
}
function reviewTimeoutMs() {
  const value = Number(process.env.ANIM_REVIEW_TIMEOUT_MS);
  return Number.isFinite(value) && value > 0 ? value : 30 * 60_000;
}
const uuid = { type: 'string', pattern: '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' };
const shortText = maxLength => ({ type: 'string', minLength: 1, maxLength });
export function reviewTools(tool, task) {
  return [
    tool('review_harnesses', '列出已注册 harness 和当前客户端身份', {}, 1),
    tool('review_request', '向独立 harness 派发盲审与揭盲复核。使用稳定 UUID 重试，可省略 reviewer 自动匹配', {
      task, candidate: shortText(512), audience: shortText(160), requestId: uuid,
      reviewer: { type: 'string', pattern: idPattern.source },
    }, 1, ['task', 'candidate', 'audience', 'requestId']),
    tool('review_result', '读取本客户端评审任务的状态、封存记录与报告', { requestId: uuid }, 1),
  ];
}
export async function digest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
export async function atomicJson(file, data, exclusive = false) {
  const temp = file + '.' + randomUUID() + '.tmp';
  await writeFile(temp, JSON.stringify(data, null, 2), { flag: 'wx', mode: 0o600 });
  try {
    if (exclusive) await link(temp, file);
    else await rename(temp, file);
  } finally { await unlink(temp).catch(err => { if (err.code !== 'ENOENT') throw err; }); }
}
export const readJson = async file => JSON.parse(await readFile(file, 'utf8'));

async function result(dir) {
  let job;
  try { job = await readJson(path.join(dir, 'job.json')); }
  catch (err) {
    if (err.code === 'ENOENT') throw Error('Unknown review requestId: ' + path.basename(dir));
    throw err;
  }
  if (job.author !== caller()) throw Error('Review belongs to a different caller');
  const readReceipt = async () => {
    try { return await readJson(path.join(dir, 'result.json')); }
    catch (err) { if (err.code !== 'ENOENT') throw err; return null; }
  };
  let receipt = await readReceipt();
  if (!receipt) {
    let workerMeta = null;
    try { workerMeta = await readJson(path.join(dir, 'worker.json')); }
    catch (err) { if (err.code !== 'ENOENT') throw err; }
    if (workerMeta?.pid && !isProcessAlive(workerMeta.pid)) {
      receipt = await readReceipt();
      if (!receipt) return { requestId: job.requestId, status: 'pending', reason: 'Review worker exited without writing a sealed result' };
    }
  }
  if (receipt) {
    if (receipt.status === 'pass' || receipt.status === 'revise') {
      if (participants(root, job.task).some(p => p.runtime === receipt.runtime || p.media === receipt.mediaHarness))
        return { requestId: job.requestId, status: 'pending', reason: 'Reviewer also assigned to production on this project' };
      const current = await digest(job.file).catch(() => null);
      if (current !== job.sha256) return { requestId: job.requestId, status: 'pending', reason: 'Reviewed file changed or unavailable', reviewedSha256: job.sha256 };
    }
    return { requestId: job.requestId, ...receipt };
  }
  if (Date.now() > job.deadline) return { requestId: job.requestId, status: 'pending', reason: 'Worker deadline expired without a sealed result' };
  return { requestId: job.requestId, status: 'running' };
}

async function candidateFile(task, candidate) {
  if (path.isAbsolute(candidate) || path.extname(candidate).toLowerCase() !== '.mp4') throw Error('Expected an MP4 path relative to out/<task>');
  const out = await realpath(path.join(root, 'out'));
  const dir = await realpath(path.join(out, task));
  const file = await realpath(path.resolve(dir, candidate));
  const relative = path.relative(dir, file);
  if (!samePath(dir, path.join(out, task)) || !relative || relative === '..' || relative.startsWith('..' + path.sep) ||
      path.isAbsolute(relative) || path.extname(file).toLowerCase() !== '.mp4' || !(await stat(file)).isFile()) {
    throw Error('Candidate outside task or invalid file');
  }
  return file;
}

export async function runReviewTool(name, args) {
  const all = await harnesses();
  const author = all.find(h => h.id === caller());
  if (name === 'review_harnesses') return { caller: author?.id ?? null, harnesses: all.map(h => ({
    id: h.id, runtime: h.runtime, mediaHarness: h.mediaHarness, reviews: Boolean(h.command) && h.video !== false,
    video: Boolean(h.command) && h.video !== false, audio: h.audio ?? false,
  })) };
  if (!author) throw Error('Bind MCP server ANIM_REVIEW_CALLER to a registered harness');
  const dir = path.join(jobs, args.requestId);
  if (name === 'review_result') return result(dir);
  if (process.env.ANIM_REVIEW_ACTIVE) throw Error('An external review cannot dispatch nested reviews');
  const file = await candidateFile(args.task, args.candidate);
  const identity = { author: author.id, task: args.task, file, sha256: await digest(file),
    audience: args.audience, reviewer: args.reviewer ?? null };
  await mkdir(dir, { recursive: true });
  const jobFile = path.join(dir, 'job.json');
  const crew = participants(root, args.task);
  const independent = all.filter(h => h.command && h.video !== false && h.runtime !== author.runtime && h.mediaHarness !== author.mediaHarness &&
    !crew.some(p => p.runtime === h.runtime || p.media === h.mediaHarness) &&
    (!args.reviewer || h.id === args.reviewer));
  const job = { ...identity, peers: independent, requestId: args.requestId, deadline: Date.now() + reviewTimeoutMs() };
  try { await atomicJson(jobFile, job, true); }
  catch (err) {
    if (err.code !== 'EEXIST') throw err;
    const existing = await readJson(jobFile);
    if (Object.keys(identity).some(key => existing[key] !== identity[key])) throw Error('Request UUID already bound to different input');
    return result(dir);
  }
  const pending = reason => atomicJson(path.join(dir, 'result.json'), { status: 'pending', reason });
  if (!independent.length) {
    const target = all.find(h => h.id === args.reviewer);
    await pending(target?.video === false ? target.id + ': continuous video review has not been verified'
      : 'No video-capable reviewer with a different runtime and media harness');
  }
  else {
    try {
      const child = spawn(process.execPath, [worker, dir], { detached: true, windowsHide: true, stdio: 'ignore' });
      await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject); });
      await atomicJson(path.join(dir, 'worker.json'), { pid: child.pid, startedAt: Date.now() });
      child.unref();
    } catch (err) { await pending(err.message); }
  }
  return result(dir);
}
