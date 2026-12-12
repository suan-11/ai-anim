// 独立进程让 Vite 的文件监听和模块转换不占用编码推流的事件循环。
import { createServer, normalizePath } from 'vite';

// 私有服务一次只渲染一个任务。保留引擎、当前任务和实际加载的共享模块的监听。
// 常驻预览仍需发现新任务，不能在全局 vite.config.mjs 套用这条过滤规则。
const root = normalizePath(process.cwd()) + '/';
const tasks = root + 'tasks/';
const deferred = new Set(['docs', 'packages', 'tools', 'scripts', 'skills', 'assets']);
const top = file => file.startsWith(root) ? file.slice(root.length).split('/', 1)[0] : '';
const watched = new Set([process.argv[2]]);
function taskOf(file) {
  return file.startsWith(tasks) ? file.slice(tasks.length).split('/', 1)[0] : '';
}
const vite = await createServer({
  logLevel: 'error',
  // 私有实例无需从首页向下扫描所有任务。three 仍由 vite.config.mjs 显式预打包。
  optimizeDeps: { entries: [] },
  server: {
    host: '127.0.0.1', port: 5300, strictPort: false,
    watch: { ignored: [file => {
      const normalized = normalizePath(file);
      if (deferred.has(top(normalized))) return true;
      const task = taskOf(normalized);
      return !!task && !watched.has(task);
    }] },
  },
  plugins: [{
    name: 'watch-loaded-tasks',
    enforce: 'pre',
    load(id) {
      const dir = top(id);
      if (deferred.delete(dir)) vite.watcher.add(root + dir);
      const task = taskOf(id);
      if (task && !watched.has(task)) {
        watched.add(task);
        vite.watcher.add(tasks + task);
      }
      return null;
    },
  }],
});
process.on('disconnect', () => process.exit());
await vite.listen();
const addr = vite.httpServer?.address();
if (!addr || typeof addr === 'string') throw new Error('私有 Vite 未取得监听端口');
process.send?.(addr.port);
