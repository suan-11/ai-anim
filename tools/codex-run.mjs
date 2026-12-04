#!/usr/bin/env node
// tools/codex-run.mjs —— 把重活丢给 Codex CLI（模型/推理强度取 ~/.codex/config.toml：
// 当前是 gpt-6.2-astra + high）。
// 存在的理由：直接调 codex exec 有三个坑 ——
//   ① stdin 在后台任务里永不关闭 → codex 卡在 "Reading additional input from stdin"（这里 stdio[0]='ignore'）
//   ② PowerShell 管道 / Out-String 会缓冲到进程结束才吐（这里边跑边流）
//   ③ codex.exe 不在 PATH，且路径随桌面版升级而变化（WindowsApps 目录还不能 scandir，只能顺着
//      config.toml 里 notify 的绝对路径往上找）
// 用法：
//   node tools/codex-run.mjs --sandbox read-only "分析 xxx"
//   node tools/codex-run.mjs --sandbox workspace-write "改 xxx 并跑测试"
//   node tools/codex-run.mjs --json "…"          # JSONL 事件流
//   node tools/codex-run.mjs -o out/codex.md "…" # 最终回答另存
// 除选项外的最后一个参数是提示词；其余原样透传给 \`codex exec\`。
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

function findCodex() {
  if (process.env.CODEX_EXE) return process.env.CODEX_EXE;

  const exeAt = (dir) => {
    for (const rel of ['codex.exe', path.join('app', 'resources', 'codex.exe'), path.join('resources', 'codex.exe')]) {
      const p = path.join(dir, rel);
      if (existsSync(p)) return p;
    }
    return null;
  };

  // 顺着 config.toml 里的 WindowsApps 绝对路径往上找（notify / mcp_servers 都指向 app\\resources\\...）
  let seed = null;
  try {
    const toml = readFileSync(path.join(homedir(), '.codex', 'config.toml'), 'utf8');
    const m = toml.match(/[A-Za-z]:\\\\[^"'\r\n]*WindowsApps[^"'\r\n]*/);
    if (m) seed = m[0].replace(/\\\\/g, '\\');
  } catch { /* 没有 config.toml 就只靠 CODEX_EXE */ }

  if (seed) {
    let dir = seed;
    for (let i = 0; i < 8; i += 1) {
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
      const hit = exeAt(dir);
      if (hit) return hit;
    }
  }

  throw new Error('找不到 codex.exe —— 用环境变量 CODEX_EXE 指定，或确认 Codex 桌面版已安装');
}

const argv = process.argv.slice(2);
if (!argv.length) {
  console.error('用法: node tools/codex-run.mjs [codex exec 选项] "提示词"');
  process.exit(2);
}

const exe = findCodex();
const started = Date.now();
console.error(`[codex-run] ${exe}`);

const child = spawn(exe, ['exec', '--skip-git-repo-check', ...argv], {
  stdio: ['ignore', 'pipe', 'pipe'],
  cwd: process.cwd(),
});

let out = '';
let err = '';
child.stdout.on('data', (d) => { out += d; process.stdout.write(d); });
child.stderr.on('data', (d) => { err += d; process.stderr.write(d); });
child.on('error', (e) => {
  console.error('[codex-run] 启动失败:', e.message);
  process.exit(1);
});
child.on('close', (code) => {
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.error(`[codex-run] 退出码 ${code}，用时 ${secs}s，stdout ${out.length}B，stderr ${err.length}B`);
  process.exit(code ?? 1);
});
