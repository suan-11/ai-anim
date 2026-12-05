import { spawn } from 'node:child_process';
import { statSync } from 'node:fs';
import path from 'node:path';

function isFileSync(filePath) {
  try { return statSync(filePath).isFile(); }
  catch { return false; }
}

/**
 * Resolve a CLI executable path on Windows using PATHEXT/PATH without shell expansion.
 * @param {string} cmd
 * @param {Record<string, string | undefined>} [env]
 */
export function resolveCommand(cmd, env = process.env) {
  if (typeof cmd !== 'string' || !cmd.length) throw Error('Command must be a non-empty string');
  if (/[\r\n\0]/.test(cmd)) throw Error('Invalid control character in command');
  if (process.platform !== 'win32') return cmd;

  const pathext = env.PATHEXT || process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD';
  const exts = pathext.split(';').map(e => e.trim().toLowerCase()).filter(Boolean);
  const hasSep = /[\\/:]/.test(cmd);
  const hasExt = Boolean(path.extname(cmd));

  if (hasSep) {
    if (isFileSync(cmd)) return cmd;
    if (!hasExt) {
      for (const ext of exts) {
        if (isFileSync(cmd + ext)) return cmd + ext;
      }
    }
    return cmd;
  }

  const rawPath = env.PATH || env.Path || process.env.PATH || process.env.Path || '';
  for (const rawDir of rawPath.split(';')) {
    const dir = rawDir.trim().replace(/^"(.*)"$/, '$1');
    if (!dir) continue;
    if (hasExt) {
      const candidate = path.join(dir, cmd);
      if (isFileSync(candidate)) return candidate;
    } else {
      for (const ext of exts) {
        const candidate = path.join(dir, cmd + ext);
        if (isFileSync(candidate)) return candidate;
      }
      const exact = path.join(dir, cmd);
      if (isFileSync(exact)) return exact;
    }
  }
  return cmd;
}

/**
 * Spawn an executable safely across platforms, handling Windows .cmd/.bat shims without shell: true (avoids DEP0190).
 * @param {string} cmd
 * @param {string[]} [args]
 * @param {import('node:child_process').SpawnOptions} [options]
 */
export function spawnCommand(cmd, args = [], options = {}) {
  if (!Array.isArray(args) || args.some(a => typeof a !== 'string' || /[\r\n\0]/.test(a))) {
    throw Error('Invalid control character in command argument');
  }
  if (process.platform !== 'win32') return spawn(cmd, args, options);

  const resolved = resolveCommand(cmd, options.env);
  if (/\.(cmd|bat)$/i.test(resolved)) {
    const tokens = [resolved, ...args];
    for (const token of tokens) {
      if (token.includes('"')) throw Error('Unsupported double-quote in Windows .cmd/.bat argument');
    }
    const line = '"' + tokens.map(token => `"${token}"`).join(' ') + '"';
    const comspec = options.env?.ComSpec || process.env.ComSpec || 'cmd.exe';
    return spawn(comspec, ['/d', '/s', '/c', line], {
      ...options,
      shell: false,
      windowsVerbatimArguments: true,
    });
  }
  return spawn(resolved, args, { ...options, shell: false });
}
