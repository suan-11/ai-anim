// 一个 Worker 只服务一次推流，服务端关连接后由页面回收。
self.onmessage = ({ data: url }) => {
  const socket = new WebSocket(url);
  socket.onopen = () => self.postMessage({ type: 'open' });
  socket.onmessage = ({ data }) => self.postMessage({ type: 'message', data });
  socket.onerror = () => self.postMessage({ type: 'error' });
  socket.onclose = ({ code, reason }) => self.postMessage({ type: 'close', code, reason });
  self.onmessage = ({ data }) => socket.send(typeof data === 'string' ? data : new Blob([data]));
};
