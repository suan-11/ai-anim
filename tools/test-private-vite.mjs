// 独立启动两个 CLI 私有服务，确认端口避让与按需加载的跨任务文件监听。
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = mkdtempSync(path.join(tmpdir(), 'anim-private-vite-'));
const children = [];
async function start() {
  const child = fork(new URL('../scripts/lib/cli/private-vite.mjs', import.meta.url), ['demo'], {
    cwd: root, stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true,
  });
  children.push(child);
  const [port] = await once(child, 'message', { signal: AbortSignal.timeout(15000) });
  return port;
}
function write(folder, value) {
  const dir = path.join(root, folder);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'helper.js'), `export const value = '${value}';`);
}
try {
  const folders = ['tasks/demo', 'tasks/_shared', 'scripts'];
  for (const folder of folders) write(folder, 'before');
  const port = await start();
  assert.notEqual(await start(), port);
  for (const folder of folders) {
    const get = async () => {
      const res = await fetch(`http://127.0.0.1:${port}/${folder}/helper.js`);
      assert.equal(res.status, 200);
      return res.text();
    };
    assert.match(await get(), /'before'/);
    // 首次导入后，留给文件监听器的异步注册时间。后续仍请求同一 URL，不能绕过 Vite 缓存。
    await delay(300);
    write(folder, 'after');
    for (let i = 0; i < 30 && !(await get()).includes("'after'"); i++) await delay(100);
    assert.match(await get(), /'after'/, folder);
  }
  console.log('✓ 私有 Vite 端口与当前任务、跨任务和按需载入模块的更新检测通过');
} finally {
  for (const child of children) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    const exit = once(child, 'exit');
    child.kill();
    await exit;
  }
  if (path.dirname(root) === tmpdir() && path.basename(root).startsWith('anim-private-vite-')) {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
}
