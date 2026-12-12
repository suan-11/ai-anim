// @ts-check
/** node tools/probe-frame-output.mjs — 验证 Remotion 显示像素、legacy 推流帧头和在途帧上限。 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { WebSocketServer } from 'ws';
import { openProbePage } from './lib/probe-page.mjs';

const { page, close } = await openProbePage({ task: 'demo', port: 5428 });
const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
const options = { inflight: 2, from: 1, to: 1.1, fps: 60, samples: 'auto', worker: true };
try {
  await once(server, 'listening');
  const expected = await page.evaluate(async (options) => {
    const engine = window.__animEngine;
    const { gl } = engine;
    const { ctx: g, pw: w, ph: h } = gl;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
    // 同一个 outRT 先呈现、再读回，避免用第二次渲染引入栅格噪声。
    const checkCanvas = (label) => {
      gl.drawDisplayFrame(engine.outRT, ctx);
      const actual = ctx.getImageData(0, 0, w, h).data;
      const expected = engine.readPixels();
      const stride = w * 4;
      for (let y = 0; y < h; y++) {
        const src = (h - 1 - y) * stride;
        for (let x = 0; x < stride; x++) {
          if (actual[y * stride + x] !== expected[src + x]) {
            throw new Error(`${label} 显示像素不同，x=${x >> 2} y=${y} 通道=${x % 4}`);
          }
        }
      }
    };
    for (const t of [1, 5.41, 12.79, 1]) {
      engine.render(t, { samples: 'auto', seeked: true, toScreen: false });
      checkCanvas(`t=${t}`);
    }
    const ramp = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) ramp.set([i, 255 - i, (37 * i) & 255, 255], i * 4);
    g.bindTexture(g.TEXTURE_2D, engine.outRT.tex);
    g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 256, 1, g.RGBA, g.UNSIGNED_BYTE, ramp);
    checkCanvas('256 级色阶');
    assert(g.getError() === g.NO_ERROR, '显示路径出现 GL 错误');

    // 保留真实的渲染和回读，仅用手动 ack 的接收方模拟慢编码器。
    const WebSocketImpl = window.WebSocket, WorkerImpl = window.Worker;
    const hashes = [];
    const read = engine.readNV12;
    for (const bad of [new Uint8Array(12), new Uint8Array(w * h * 1.5 + 12)]) {
      let invalid = false;
      try { read.call(engine, bad); } catch (err) { invalid = err instanceof RangeError; }
      assert(invalid, 'NV12 读回必须拒绝长度不符的视图');
    }
    const messages = [], frames = [];
    let socket;
    try {
      // 模拟禁止 Worker 的网页，验证回退仍受 ACK 约束。
      window.Worker = class { constructor() { throw new Error('Worker unavailable'); } };
      window.WebSocket = class {
        constructor() { socket = this; }
        send(message) { messages.push(message); }
      };
      engine.readNV12 = function (destination) {
        assert(destination.byteOffset === 12 && destination.byteLength === w * h * 1.5, '读回区间必须紧接在帧头之后');
        const pixels = read.call(this, destination);
        assert(pixels === destination, '读回应返回指定视图');
        const direct = read.call(this);
        assert(direct.buffer !== destination.buffer && direct.every((v, i) => v === destination[i]), '帧内写入与独立 NV12 读回不符');
        const [dx, dy] = this.lastPost.shake ?? [0, 0];
        frames.push({ header: [this.lastSamples, dx, dy], pixels: pixels.slice() });
        return pixels;
      };
      window.__anim.stream({ ...options, ws: 'ws://localhost' });
      socket.onopen();
      assert(messages.length === 2, '初始在途帧数应为 2');
      socket.onmessage({ data: 'other' });
      assert(messages.length === 2, '只有 ack 可以释放名额');
      for (let ack = 1; ack <= 6; ack++) {
        socket.onmessage({ data: 'ack' });
        assert(frames.length === Math.min(6, ack + 2), `第 ${ack} 个 ack 后在途帧数不符`);
      }
      assert(messages.length === 7 && JSON.parse(messages[6]).done === 6, '应只在末帧后发送一次完成消息');
      // 延后读取，确保每个包都有独立的帧头与像素，后续帧不会改写已排队的数据。
      for (const [i, { header, pixels }] of frames.entries()) {
        const data = await new Response(messages[i]).arrayBuffer();
        hashes.push([...new Uint8Array(await crypto.subtle.digest('SHA-256', data))]);
        const view = new DataView(data);
        assert(data.byteLength === 12 + w * h * 1.5, `帧 ${i} 长度错误`);
        header.forEach((v, k) => assert(view.getFloat32(4 * k, true) === Math.fround(v), `帧 ${i} 头字段 ${k} 错误`));
        const payload = new Uint8Array(data, 12);
        for (let j = 0; j < pixels.length; j++) {
          if (payload[j] !== pixels[j]) throw new Error(`帧 ${i} NV12 字节 ${j} 错误`);
        }
      }
      assert(!engine.renderErrors.length, '场景渲染有异常');
    } finally {
      window.Worker = WorkerImpl;
      window.WebSocket = WebSocketImpl;
      engine.readNV12 = read;
    }
    return hashes;
  }, options);

  // 真实 Worker 在独立全局中使用 WebSocket。主线程禁止直连，确保这次没有回退。
  const received = [];
  const finished = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Worker 推流超时')), 30000).unref();
    server.once('connection', client => {
      client.on('error', reject);
      client.on('message', (data, binary) => {
        if (binary) {
          received.push([...createHash('sha256').update(data).digest()]);
          client.send('ack');
        } else {
          clearTimeout(timer);
          client.close();
          resolve(String(data));
        }
      });
      client.on('close', () => { clearTimeout(timer); reject(new Error('Worker 提前结束')); });
    });
  });
  const ws = 'ws://127.0.0.1:' + server.address().port;
  const [done] = await Promise.all([finished, page.evaluate(o => {
    window.WebSocket = class { constructor() { throw new Error('意外回退到主线程'); } };
    window.__anim.stream(o);
  }, { ...options, ws })]);
  assert.deepEqual(JSON.parse(done), { done: 6 });
  assert.deepEqual(received, expected, 'Worker 输出帧头、NV12 和顺序应与回退路径一致');
  console.log('✓ 显示画布、256 级色阶、6 帧 Worker 和回退路径的 NV12、帧头与在途上限通过');
} finally {
  for (const client of server.clients) client.terminate();
  server.close();
  await close();
}
