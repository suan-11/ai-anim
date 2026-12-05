// Local Windows desktop distributions. Use their noninteractive CLI without opening GUI windows.
import { spawn } from 'node:child_process';
import { access, mkdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHarness } from './review-registry.mjs';

const [action, id] = process.argv.slice(2);
const programs = path.join(process.env.LOCALAPPDATA ?? '', 'Programs');
const script = fileURLToPath(import.meta.url);

async function launcher() {
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA) throw Error('Requires the Windows desktop installation');
  if (id === 'deepseek-harness') {
    const install = path.join(programs, 'DeepSeek Harness');
    const exe = path.join(install, 'DeepSeek Harness.exe');
    await access(exe);
    await access(path.join(install, 'resources', 'app.asar'));
    const cli = path.join(install, 'resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js');
    const profile = path.join(homedir(), '.ai-anim', 'profiles', id);
    if (action === 'run') await mkdir(profile, { recursive: true });
    return { runtime: 'dsh', exe, prefix: ['--expose-internals', cli],
      args: ['headless', '--permission-mode', 'read-only', '--approval-policy', 'never', '-'],
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: profile } };
  }
  if (id === 'workbuddy') {
    const install = path.join(programs, 'WorkBuddy');
    const activation = await readFile(path.join(install, 'activation.record'), 'utf8');
    const version = activation.split(/\r?\n/).find(line => /^\d+\.\d+\.\d+$/.test(line));
    if (!version) throw Error('Cannot identify active WorkBuddy installation');
    const cli = path.join(install, 'versions', version, 'resources/app.asar.unpacked/cli/dist/codebuddy-lite-wb.mjs');
    await access(cli);
    return { runtime: 'codebuddy', exe: process.execPath, prefix: [cli],
      args: ['-p', '--no-session-persistence', '--setting-sources', 'local', '--strict-mcp-config',
        '--tools', 'Read', '--allowedTools', 'Read', '--permission-mode', 'dontAsk', '--output-format', 'text'],
      env: process.env };
  }
  throw Error('Expected deepseek-harness or workbuddy');
}

try {
  const cli = await launcher();
  if (action === 'register') {
    await registerHarness({ id, runtime: cli.runtime, mediaHarness: id + '-headless', video: false, audio: false,
      command: process.execPath, args: [script, 'run', id] });
  } else if (action === 'run' || action === 'version') {
    const proc = spawn(cli.exe, [...cli.prefix, ...(action === 'run' ? cli.args : ['--version'])],
      { stdio: 'inherit', env: cli.env, windowsHide: true });
    process.exitCode = await new Promise((resolve, reject) => {
      proc.once('error', reject);
      proc.once('close', code => resolve(code ?? 1));
    });
  } else throw Error('Usage: desktop-harness.mjs register|version|run deepseek-harness|workbuddy');
} catch (err) { console.error(err.message); process.exitCode = 1; }
