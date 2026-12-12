// 在同一台机器隔离测量 legacy 的三个阶段。用于估算理想流水线吞吐，不包含 CLI 启动。
// node tools/probe-render-pipeline.mjs [1|auto] [重复次数]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { WebSocketServer } from 'ws';
import { openProbePage } from './lib/probe-page.mjs';
import { ffmpegCmd } from '../scripts/lib/cli/media.mjs';
import { legacyVideoFilter } from '../scripts/lib/render-output.mjs';

const samples = process.argv[2] === 'auto' ? 'auto' : 1;
const rounds = Number(process.argv[3] ?? 3);
assert(['auto', '1'].includes(process.argv[2] ?? '1') && Number.isSafeInteger(rounds) && rounds > 0);
const count = 60;
const params = { from: 1, to: 2, fps: 60, samples, scanNf: 30, inflight: 4 };
const { page, close } = await openProbePage({ task: 'demo', scale: 1, port: 5438 });
const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
const frames = [];
const bytes = 1920 * 1080 * 3 / 2;

// 用同一段真实 NV12，保留 stdin 管道、翻转和无声草稿的 x264 参数。丢弃编码输出。
async function encode() {
  const [bin, ...args] = ffmpegCmd();
  const start = performance.now();
  const ff = spawn(bin, [...args, '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'nv12', '-s', '1920x1080', '-r', '60', '-i', 'pipe:0',
    '-vf', legacyVideoFilter(), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', '20', '-tune', 'grain',
    '-x264-params', 'aq-mode=3', '-f', 'null', '-'], { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] });
  const [[code]] = await Promise.all([once(ff, 'close'), pipeline(Readable.from(frames), ff.stdin)]);
  assert.equal(code, 0);
  return (performance.now() - start) / count;
}

try {
  await once(server, 'listening');
  const ws = `ws://127.0.0.1:${server.address().port}`;
  // 从首帧到末帧计时，排除启动和收尾。Node 收到即应答，保留真实推流的进程间竞争。
  async function stream(capture) {
    const received = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('采集原始帧超时')), 120000).unref();
      server.once('connection', client => {
        let n = 0, first = 0, last = 0;
        client.on('error', reject);
        client.on('close', () => { clearTimeout(timer); reject(new Error('采集未完成')); });
        client.on('message', (data, binary) => {
          if (!binary) {
            if (n !== count || String(data) !== JSON.stringify({ done: count })) return reject(new Error(String(data)));
            client.close();
            resolve((last - first) / (count - 1));
            return;
          }
          last = performance.now();
          if (n === 0) first = last;
          n++;
          if (data.length !== bytes + 12 || n > count) return reject(new Error('推流原始帧异常'));
          if (capture) frames.push(data.subarray(12));
          client.send('ack');
        });
      });
    });
    const [ms] = await Promise.all([received, page.evaluate(p => window.__anim.stream(p), { ...params, ws, worker: true })]);
    return ms;
  }
  // 先预热并采集原始帧。只保留 60 帧（约 178 MiB），各轮均重放这组输入。
  await stream(true);
  assert.equal(frames.length, count);
  const rows = [];
  for (let i = 0; i < rounds; i++) {
    const time = await page.evaluate(({ count, params }) => {
      const e = window.__animEngine;
      const hist = {};
      let scanMs = 0;
      const scan = e.scanNonFinite;
      e.scanNonFinite = function (...args) {
        const t = performance.now();
        const result = scan.apply(this, args);
        scanMs += performance.now() - t;
        return result;
      };
      try {
        const start = performance.now();
        for (let n = 0; n < count; n++) {
          const { samples } = e.render(params.from + n / params.fps, {
            samples: params.samples, scanNf: n % params.scanNf === 0, toScreen: false, seeked: true,
          });
          hist[samples] = (hist[samples] ?? 0) + 1;
          e.readNV12();
        }
        if (e.renderErrors.length) throw new Error(JSON.stringify(e.renderErrors));
        return { pageMs: (performance.now() - start) / count, scanMs: scanMs / count, hist };
      } finally { e.scanNonFinite = scan; }
    }, { count, params });
    // 浏览器 → Node，二进制帧带真实大小的帧头，收到即应答，排除 ffmpeg。
    server.once('connection', client => {
      let received = 0;
      client.on('message', (data, binary) => {
        if (!binary || data.length !== bytes + 12) return client.terminate();
        client.send('ack');
        if (++received === count) client.close();
      });
    });
    const transportMs = await page.evaluate(async ({ count, ws, params }) => {
      const { openFrameStream } = await import('/src/core/frame-stream.js');
      const pixels = window.__animEngine.readNV12();
      const frameBytes = pixels.length + 12;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('独立传输超时')), 60000);
        let start, sent = 0, received = 0;
        const pump = () => {
          while (sent < count && sent - received < params.inflight) {
            // 固定帧重放也走生产的整包转移路径。复制代替 GPU 填充，以免把读回算两遍。
            const packet = new Uint8Array(frameBytes);
            packet[0] = sent++;
            packet.set(pixels, 12);
            socket.sendFrame(packet);
          }
        };
        const socket = openFrameStream(ws, true, {
          onopen() { start = performance.now(); pump(); },
          onerror() { reject(new Error('WebSocket 错误')); },
          onclose() { clearTimeout(timer); reject(new Error('WebSocket 提前断开')); },
          onmessage({ data }) {
            if (data !== 'ack') return;
            if (++received === count) { clearTimeout(timer); resolve((performance.now() - start) / count); }
            else pump();
          },
        });
      });
    }, { count, params, ws });
    rows.push({ ...time, transportMs, encodeMs: await encode(), streamedMs: await stream(false) });
  }
  const median = key => {
    const v = rows.map(row => row[key]).sort((a, b) => a - b);
    return (v[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / 2;
  };
  const stages = ['pageMs', 'transportMs', 'encodeMs'].map(median);
  const streamedMs = median('streamedMs');
  console.log(JSON.stringify({
    samples, count, rows, medianMs: stages, idealFps: 1000 / Math.max(...stages),
    streamedMs, streamedFps: 1000 / streamedMs,
  }, null, 2));
} finally {
  for (const client of server.clients) client.terminate();
  server.close();
  await close();
}
