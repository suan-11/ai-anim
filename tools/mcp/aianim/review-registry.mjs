import { randomUUID } from 'node:crypto';
import { link, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const idPattern = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const registry = () => path.resolve(process.env.ANIM_REVIEW_REGISTRY || path.join(homedir(), '.ai-anim', 'harnesses'));

function validate(entry) {
  for (const key of ['id', 'runtime', 'mediaHarness']) {
    if (typeof entry?.[key] !== 'string' || !idPattern.test(entry[key])) throw Error('Invalid harness field: ' + key);
  }
  if (entry.command !== undefined) {
    if (entry.video !== undefined && typeof entry.video !== 'boolean') throw Error('video must be a boolean');
    if (!path.isAbsolute(entry.command) || !Array.isArray(entry.args) || !entry.args.every(a => typeof a === 'string')) {
      throw Error('Reviewer requires an absolute executable and a string array of args');
    }
    if (typeof entry.audio !== 'boolean') throw Error('Declare direct listening capability with audio: true/false');
    if (entry.env !== undefined && !(Array.isArray(entry.env) && entry.env.every(k => /^[A-Z_][A-Z_0-9]*$/i.test(k)))) {
      throw Error('env must list environment variable names');
    }
  }
  return entry;
}

export async function harnesses() {
  let names;
  try { names = await readdir(registry()); }
  catch (err) { if (err.code === 'ENOENT') return []; throw err; }
  return Promise.all(names.filter(n => n.endsWith('.json')).sort().map(async name => {
    const entry = validate(JSON.parse(await readFile(path.join(registry(), name), 'utf8')));
    if (name !== entry.id + '.json') throw Error('Harness id disagrees with filename: ' + name);
    return entry;
  }));
}

export async function registerHarness(manifest) {
  const entry = validate(manifest);
  const dir = registry();
  await mkdir(dir, { recursive: true });
  const temp = path.join(dir, randomUUID() + '.tmp');
  await writeFile(temp, JSON.stringify(entry, null, 2), { flag: 'wx', mode: 0o600 });
  try { await link(temp, path.join(dir, entry.id + '.json')); }
  finally { await unlink(temp); }
  console.log('Registered ' + entry.id + ' in ' + dir);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv[2] !== 'register' || !process.argv[3]) throw Error('Usage: node review-registry.mjs register <manifest.json>');
    await registerHarness(JSON.parse((await readFile(process.argv[3], 'utf8')).replace(/^\uFEFF/, '')));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
