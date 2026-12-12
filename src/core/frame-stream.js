// 整帧在主线程只复制一次，转移所有权。新帧可立即重用原始的 NV12 和帧头缓冲。
// Chrome 连续发送跨线程 Blob 时可能报 Failed to load Blob: error code = 4 并断流。
// Blob 只在发送线程构建。帧和诊断共用一条消息队列，ACK 仍由主线程逐个计数。
const active = new Set();

export function openFrameStream(url, useWorker, events) {
  let worker;
  let socket;
  const connectDirect = () => {
    socket = new WebSocket(url);
    Object.assign(socket, events);
  };
  if (useWorker && typeof Worker !== 'undefined') {
    try { worker = new Worker(new URL('./frame-stream.worker.js', import.meta.url)); }
    catch { /* 不允许 Worker 时走原生 WebSocket */ }
  }
  if (!worker) {
    connectDirect();
  } else {
    let opened = false;
    active.add(worker);
    const release = () => { worker.terminate(); active.delete(worker); };
    worker.onmessage = ({ data }) => {
      if (data.type === 'open') { opened = true; events.onopen(); }
      else if (data.type === 'message') events.onmessage(data);
      else if (data.type === 'error') events.onerror(data);
      else if (data.type === 'close') { release(); events.onclose(data); }
    };
    worker.onerror = (error) => {
      release();
      // 加载脚本失败可以回退。连接一经建立就禁止重连，防止重复或错序写入。
      if (!opened) { connectDirect(); return; }
      events.onerror(error);
      events.onclose({ code: 1006, reason: error.message });
    };
    worker.postMessage(url);
  }
  return {
    send(text) { if (socket) socket.send(text); else worker.postMessage(text); },
    sendFrame(header, pixels) {
      const bytes = new Uint8Array(header.byteLength + pixels.byteLength);
      bytes.set(new Uint8Array(header.buffer, header.byteOffset, header.byteLength));
      bytes.set(pixels, header.byteLength);
      if (socket) socket.send(bytes);
      else worker.postMessage(bytes.buffer, [bytes.buffer]);
    },
  };
}
