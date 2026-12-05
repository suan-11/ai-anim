// Local Windows desktop distributions. Use their noninteractive CLI without opening GUI windows.
import { spawn } from 'node:child_process';
import { access, mkdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerHarness } from './review-registry.mjs';

const script = fileURLToPath(import.meta.url);
const semverLine = /^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/;

export async function resolveDesktopLauncher(id, action = 'version', env = process.env) {
  const localAppData = env.LOCALAPPDATA ?? '';
  const programs = localAppData ? path.join(localAppData, 'Programs') : '';

  if (id === 'deepseek-harness') {
    const hasOverride = Boolean(env.ANIM_DSH_DIR || (env.ANIM_DSH_EXE && env.ANIM_DSH_CLI));
    if (!hasOverride && (process.platform !== 'win32' || !localAppData)) {
      throw Error('Requires Windows desktop installation (or set ANIM_DSH_DIR / ANIM_DSH_EXE + ANIM_DSH_CLI, or use review-registry.mjs register)');
    }
    const install = env.ANIM_DSH_DIR || path.join(programs, 'DeepSeek Harness');
    const exe = env.ANIM_DSH_EXE || path.join(install, 'DeepSeek Harness.exe');
    const cli = env.ANIM_DSH_CLI || path.join(install, 'resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js');
    try {
      await access(exe);
      if (env.ANIM_DSH_CLI) await access(cli);
      else await access(path.join(install, 'resources', 'app.asar'));
    } catch (err) {
      throw Error(`DeepSeek Harness not found (${err.message}). Set ANIM_DSH_DIR or ANIM_DSH_EXE/ANIM_DSH_CLI, or register a custom manifest via review-registry.mjs register`);
    }
    const profile = path.join(homedir(), '.ai-anim', 'profiles', id);
    if (action === 'run') await mkdir(profile, { recursive: true });
    return {
      runtime: 'dsh',
      exe,
      prefix: ['--expose-internals', cli],
      args: ['headless', '--permission-mode', 'read-only', '--approval-policy', 'never', '-'],
      env: { ...env, ELECTRON_RUN_AS_NODE: '1', DSH_HOME: profile },
    };
  }

  if (id === 'workbuddy') {
    let cli = env.ANIM_WORKBUDDY_CLI;
    if (cli) {
      try { await access(cli); }
      catch (err) {
        throw Error(`WorkBuddy CLI not found at ANIM_WORKBUDDY_CLI (${err.message}), or register via review-registry.mjs register`);
      }
    } else {
      const install = env.ANIM_WORKBUDDY_DIR || (process.platform === 'win32' && programs ? path.join(programs, 'WorkBuddy') : '');
      if (!install) {
        throw Error('Requires Windows WorkBuddy installation (or set ANIM_WORKBUDDY_DIR / ANIM_WORKBUDDY_CLI, or use review-registry.mjs register)');
      }
      let activation;
      try { activation = await readFile(path.join(install, 'activation.record'), 'utf8'); }
      catch (err) {
        throw Error(`WorkBuddy activation.record unreadable (${err.message}). Set ANIM_WORKBUDDY_DIR/ANIM_WORKBUDDY_CLI or register via review-registry.mjs register`);
      }
      const versions = activation.split(/\r?\n/).map(line => line.trim()).filter(line => semverLine.test(line));
      const version = versions.at(-1);
      if (!version) throw Error('Cannot identify active WorkBuddy installation from activation.record; set ANIM_WORKBUDDY_CLI or use review-registry.mjs register');
      cli = path.join(install, 'versions', version, 'resources/app.asar.unpacked/cli/dist/codebuddy-lite-wb.mjs');
      try { await access(cli); }
      catch (err) {
        throw Error(`WorkBuddy CLI not found for version ${version} (${err.message}). Set ANIM_WORKBUDDY_CLI or register via review-registry.mjs register`);
      }
    }
    return {
      runtime: 'codebuddy',
      exe: process.execPath,
      prefix: [cli],
      args: ['-p', '--no-session-persistence', '--setting-sources', 'local', '--strict-mcp-config',
        '--tools', 'Read', '--allowedTools', 'Read', '--permission-mode', 'dontAsk', '--output-format', 'text'],
      env,
    };
  }

  throw Error('Expected deepseek-harness or workbuddy');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [action, id] = process.argv.slice(2);
  try {
    const cli = await resolveDesktopLauncher(id, action);
    if (action === 'register') {
      await registerHarness({
        id,
        runtime: cli.runtime,
        mediaHarness: id + '-headless',
        video: false,
        audio: false,
        command: process.execPath,
        args: [script, 'run', id],
      });
    } else if (action === 'run' || action === 'version') {
      const proc = spawn(cli.exe, [...cli.prefix, ...(action === 'run' ? cli.args : ['--version'])],
        { stdio: 'inherit', env: cli.env, windowsHide: true });
      process.exitCode = await new Promise((resolve, reject) => {
        proc.once('error', reject);
        proc.once('close', code => resolve(code ?? 1));
      });
    } else throw Error('Usage: desktop-harness.mjs register|version|run deepseek-harness|workbuddy');
  } catch (err) { console.error(err.message); process.exitCode = 1; }
}
