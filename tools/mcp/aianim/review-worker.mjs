import { execFile } from 'node:child_process';
import { access, copyFile, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { ffprobeCmd } from '../../../scripts/lib/cli/media.mjs';
import { atomicJson, digest, readJson, root } from './review-broker.mjs';
import { spawnCommand } from './spawn-cmd.mjs';
import { terminate } from './terminate.mjs';

const dir = process.argv[2];
const job = await readJson(path.join(dir, 'job.json'));
const temp = await mkdtemp(path.join(tmpdir(), 'anim-blind-'));
const file = path.join(temp, 'candidate.mp4');
const text = value => typeof value === 'string' && value.trim().length > 0;
const checks = ['question', 'causality', 'mapping', 'conclusion'];

function invoke(peer, input) {
  const env = {};
  for (const key of ['PATH', 'SystemRoot', 'ComSpec', 'PATHEXT', 'TMP', 'TEMP', 'HOME', 'USERPROFILE',
    'LOCALAPPDATA', 'APPDATA', 'LANG', ...(peer.env ?? [])]) {
    if (process.env[key] !== undefined) env[key] = process.env[key];
  }
  env.ANIM_REVIEW_ACTIVE = '1';
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawnCommand(peer.command, peer.args, { cwd: temp, env, detached: process.platform !== 'win32',
        windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      return reject(Error(err.message));
    }
    const chunks = [];
    const errChunks = [];
    let bytes = 0;
    let errBytes = 0;
    let failure;
    let settled = false;
    function finish(err, value) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(value);
    }
    function abort(reason) {
      if (failure) return;
      failure = reason;
      if (child.pid) terminate(child);
    }
    const timer = setTimeout(() => abort('Reviewer timed out'), Math.max(1, job.deadline - Date.now() - 3000));
    child.stdout.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > 2 * 1024 * 1024) abort('Reviewer output exceeded 2 MiB');
      else chunks.push(chunk);
    });
    child.stderr.on('data', chunk => {
      errChunks.push(chunk);
      errBytes += chunk.length;
      while (errBytes > 4096 && errChunks.length > 1) errBytes -= errChunks.shift().length;
    });
    child.once('error', err => finish(Error(err.message)));
    child.once('close', code => {
      if (failure || code !== 0) {
        const stderrTail = Buffer.concat(errChunks).toString('utf8').slice(-4096).trim();
        const msg = failure || ('Reviewer exit code ' + code + (stderrTail ? ': ' + stderrTail : ''));
        return finish(Error(msg));
      }
      const raw = Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '');
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return finish(Error('Reviewer stdout must contain one JSON object'));
        }
        finish(null, parsed);
      } catch {
        const preview = raw.trim().slice(0, 200);
        finish(Error('Reviewer stdout must contain one JSON object' + (preview ? ': ' + preview : '')));
      }
    });
    child.stdin.on('error', () => {}); // Process exit/callback reports startup and pipe failures.
    child.stdin.end(JSON.stringify(input));
  });
}

function evidence(items, duration) {
  return Array.isArray(items) && items.length > 0 && items.every(item => Number.isFinite(item?.second) &&
    item.second >= 0 && item.second <= duration && text(item.observation));
}
async function materials(name) {
  try { return await readFile(path.join(root, 'tasks', job.task, name), 'utf8'); }
  catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

async function review() {
  await copyFile(job.file, file);
  if (await digest(file) !== job.sha256) throw Error('Candidate changed since dispatch');
  const [probe, ...fixed] = ffprobeCmd();
  const { stdout } = await promisify(execFile)(probe, [...fixed, '-v', 'error', '-show_entries',
    'stream=codec_type:format=duration', '-of', 'json', file], { windowsHide: true, timeout: 30_000 });
  const meta = JSON.parse(stdout);
  const streams = Array.isArray(meta?.streams) ? meta.streams : [];
  const duration = Number(meta?.format?.duration);
  if (!(duration > 0 && Number.isFinite(duration) && streams.some(s => s.codec_type === 'video'))) throw Error('Video or duration unavailable');
  const audio = streams.some(s => s.codec_type === 'audio');
  const capable = job.peers.filter(h => !audio || h.audio);
  if (!capable.length) throw Error('No independent reviewer registered for direct audio and video');
  let peer;
  for (const candidate of capable) {
    try {
      await access(candidate.command, constants.X_OK);
      if (!(await stat(candidate.command)).isFile()) continue;
    } catch { continue; }
    peer = candidate;
    break;
  }
  if (!peer) throw Error('No executable available for the eligible reviewers');
  const base = { protocol: 'ai-anim.review/1', candidate: 'candidate.mp4', duration, audio,
    audience: job.audience, mediaHarness: peer.mediaHarness, sha256: job.sha256 };
  const notes = await invoke(peer, { ...base, phase: 'blind',
    instruction: '使用独立媒体工具按原速完整播放候选片。先原声画，再静音遮旁白字幕，有声音再单独试听。写出开头的问题、跟踪对象、首次困惑、因果和结论。在 evidence 记录一个影响节奏的时刻：你正看什么、何时看懂、下一句或切镜来得是否合适。缺少感知能力返回 pending 和 reason。stdout 只输出 JSON。',
    response: { status: 'observed 或 pending', cliVersion: '实际版本', model: '模型', session: '会话标识',
      playback: '实际播放工具和方式', watchedFull: true, mutedWithoutCaptions: true, listenedSeparately: audio,
      question: '开头问题', subject: '跟踪对象', confusion: '首个断点或未遇到', causality: '因果链', conclusion: '结论',
      evidence: [{ second: 0, observation: '实际所见或所听' }] } });
  const identity = { reviewer: peer.id, runtime: peer.runtime, mediaHarness: peer.mediaHarness, sha256: job.sha256 };
  await atomicJson(path.join(dir, 'blind.json'), { ...identity, notes }, true);
  if (notes?.status === 'pending') return { ...identity, status: 'pending', reason: notes.reason || 'Missing viewing capability' };
  const blindProblems = [];
  if (notes?.status !== 'observed') blindProblems.push('status');
  if (notes?.watchedFull !== true) blindProblems.push('watchedFull');
  if (notes?.mutedWithoutCaptions !== true) blindProblems.push('mutedWithoutCaptions');
  if (audio && notes?.listenedSeparately !== true) blindProblems.push('listenedSeparately');
  for (const key of ['cliVersion','model','session','playback','question','subject','confusion','causality','conclusion']) {
    if (!text(notes?.[key])) blindProblems.push(key);
  }
  if (!evidence(notes?.evidence, duration)) blindProblems.push('evidence');
  if (blindProblems.length) {
    throw Error('Blind record missing or invalid fields: ' + blindProblems.join(', '));
  }
  const [brief, facts] = await Promise.all([materials('brief.mjs'), materials('FACTS.md')]);
  if (await digest(file) !== job.sha256) throw Error('Blind reviewer changed the candidate');
  if (job.deadline - Date.now() <= 3000) throw Error('Review deadline expired before verify phase');
  const report = await invoke(peer, { ...base, phase: 'verify', blind: notes, brief, facts,
    instruction: '以封存的首次观看记录为准，结合提供的材料核对四项：question 开头能否指出问题与对象；causality 每个属性、数字、例子是否推进因果，观众能否在下一句或切镜前看懂关键变化；mapping 图线或数值能否映回原现象；conclusion 片尾能否回答开头的同一问。引用首看节奏证据，指出哪里适合压缩或留给观众观察。逐项给证据和时间码。影响理解的断点记 revise，缺依据记 pending。请仅输出 JSON。',
    response: { checks: Object.fromEntries(checks.map(k => [k, { status: 'pass/revise/pending',
      evidence: [{ second: 0, observation: '本项依据' }] }])) } });
  const badChecks = checks.filter(k => !(['pass','revise','pending'].includes(report?.checks?.[k]?.status) &&
    evidence(report.checks[k].evidence, duration))).map(k => k + ' (status/evidence)');
  if (badChecks.length) throw Error('Missing or invalid narrative verdict: ' + badChecks.join(', '));
  if (await digest(file) !== job.sha256 || await digest(job.file) !== job.sha256) throw Error('Candidate changed during review');
  const verdicts = checks.map(k => report.checks[k].status);
  const status = verdicts.includes('revise') ? 'revise' : verdicts.includes('pending') ? 'pending' : 'pass';
  return { ...identity, status, scope: 'narrative', notes, report };
}

try {
  let receipt;
  try { receipt = await review(); }
  catch (err) { receipt = { status: 'pending', reason: err.message, sha256: job.sha256 }; }
  await atomicJson(path.join(dir, 'result.json'), receipt, true);
} finally { await rm(temp, { recursive: true, force: true }); }
