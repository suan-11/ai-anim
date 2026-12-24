// @ts-check
/**
 * node tools/probe-canvas-upload.mjs [--bench]
 * 同一张 Canvas 分别走原生上传和 GPU 转换，直接比 sRGB 存储字节，排除两次绘制的栅格噪声。
 * --bench 另测 demo 的完整 render + NV12 回读。计时只做读数，不设机器相关的速度门槛。
 */
import { openProbePage } from './lib/probe-page.mjs';

const { page, close } = await openProbePage({ task: 'demo', port: 5426 });
try {
  const result = await page.evaluate(async (bench) => {
    const { GL, Layer2D } = await import('/src/core/gl.js');
    const { CanvasUploader } = await import('/src/core/canvas-upload.js');
    const gl = new GL(document.createElement('canvas')).resize(517, 291);
    const g = gl.ctx;
    const layer = new Layer2D(gl);
    const other = new Layer2D(gl, 256, 256);
    const ref = g.createTexture(), fbo = g.createFramebuffer();
    const assert = (ok, message) => { if (!ok) throw new Error(message); };
    const read = (texture, w, h) => {
      g.bindFramebuffer(g.READ_FRAMEBUFFER, fbo);
      g.framebufferTexture2D(g.READ_FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, texture, 0);
      assert(g.checkFramebufferStatus(g.READ_FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE, '纹理不可读');
      const bytes = new Uint8Array(w * h * 4);
      g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, bytes);
      return bytes;
    };
    const checks = [];
    function compare(l, name) {
      const { width, height } = l.canvas;
      gl.jitter = [0.375, -0.125];
      gl.beginPaint(null, l);
      g.viewport(1, 2, 43, 57);
      g.activeTexture(g.TEXTURE3);
      const draw = g.getParameter(g.DRAW_FRAMEBUFFER_BINDING);
      const input = g.getParameter(g.READ_FRAMEBUFFER_BINDING);
      const blend = g.isEnabled(g.BLEND);
      l.upload();
      assert(gl.paint.any === 0 && gl.paint.full === 0, '内部转换误计为场景绘制');
      gl.paint = null;
      assert(g.getParameter(g.DRAW_FRAMEBUFFER_BINDING) === draw && g.getParameter(g.READ_FRAMEBUFFER_BINDING) === input
        && g.getParameter(g.ACTIVE_TEXTURE) === g.TEXTURE3 && g.getParameter(g.TEXTURE_BINDING_2D) === l.tex
        && String(g.getParameter(g.VIEWPORT)) === '1,2,43,57' && g.isEnabled(g.BLEND) === blend
        && !g.getParameter(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL) && !g.getParameter(g.UNPACK_FLIP_Y_WEBGL), '上传改变了 GL 状态');
      g.bindTexture(g.TEXTURE_2D, ref);
      g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, l.canvas);
      const expected = read(ref, width, height), actual = read(l.tex, width, height);
      assert(g.getError() === g.NO_ERROR, `${name} GL 错误`);
      const diff = expected.findIndex((v, i) => actual[i] !== v);
      assert(diff < 0, `${name} 字节 ${diff} 期望 ${expected[diff]}，得到 ${actual[diff]}`);
      checks.push(name);
    }

    const ramp = other.ctx.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) ramp.data.set([i & 255, (37 * i) & 255, 255 - (i & 255), i >> 8], i * 4);
    other.ctx.putImageData(ramp, 0, 0);
    compare(other, '256×256 个通道值与透明度组合');
    assert(gl.canvasUploader.enabled, '当前设备未启用 GPU 转换，无法验证加速路径');
    const saved = read(other.tex, 256, 256);
    layer.clear();
    layer.ctx.font = '65px sans-serif';
    layer.ctx.fillStyle = 'rgba(27,182,97,0.53)';
    layer.ctx.fillText('Canvas 字形', 17.2, 98.5);
    layer.ctx.beginPath();
    layer.ctx.arc(206, 92.3, 50.2, 0, 2 * Math.PI);
    layer.ctx.fill();
    compare(layer, '非整坐标字形与曲线');
    g.disable(g.BLEND);
    layer.clear().fill('#8013fa8a');
    compare(layer, '同尺寸第二帧');
    layer.clear();
    compare(layer, '清空无残影');
    assert(read(other.tex, 256, 256).every((v, i) => v === saved[i]), '中转纹理污染另一个图层');
    layer.resize(0.5);
    layer.fill('#13467991');
    compare(layer, '缩放和奇数宽高');
    g.enable(g.SCISSOR_TEST);
    g.scissor(0, 0, 1, 1);
    layer.clear().fill('#736789a2');
    compare(layer, '带裁剪状态回退');
    g.disable(g.SCISSOR_TEST);
    layer.clear().fill('#3778eabc');
    compare(layer, '恢复加速');
    // 模拟不支持 sRGB 帧缓冲区的设备，验证首次与后续上传都走原路径。
    gl.canvasUploader.dispose();
    gl.canvasUploader = new CanvasUploader(gl);
    const status = g.checkFramebufferStatus;
    g.checkFramebufferStatus = () => g.FRAMEBUFFER_UNSUPPORTED;
    try { layer.clear().fill('#8156bb8a').upload(); } finally { g.checkFramebufferStatus = status; }
    assert(gl.canvasUploader.enabled === false, '校准失败仍启用了加速');
    compare(layer, '校准失败首帧');
    layer.clear().fill('#f7714532');
    compare(layer, '校准失败后续帧');
    g.deleteTexture(ref);
    g.deleteFramebuffer(fbo);
    layer.dispose(); other.dispose(); gl.dispose();

    const engine = window.__animEngine;
    const info = { gpu: engine.gl.rendererLabel, checks };
    if (!bench) return info;
    const uploader = engine.gl.canvasUploader;
    function frame(t) {
      const start = performance.now();
      const { samples } = engine.render(t, { samples: 'auto', seeked: true, toScreen: false });
      const bytes = engine.readNV12();
      return { samples, bytes, ms: performance.now() - start };
    }
    frame(1);
    assert(uploader.enabled, 'demo 未启用 GPU 转换');
    // 两种方式各自预热，再按真实出片顺序连续渲染，避免逐帧切换影响计时。
    const frames = 12;
    const batch = (enabled) => {
      uploader.enabled = enabled;
      frame(1.1);
      const rows = [];
      let ms = 0, samples = 0;
      for (let i = 0; i < frames; i++) {
        const f = frame(1 + i / engine.fps);
        rows.push({ samples: f.samples, bytes: f.bytes.slice() });
        ms += f.ms;
        samples += f.samples;
      }
      return { ms, samples, rows };
    };
    const direct = batch(false), gpu = batch(true);
    for (const [i, row] of gpu.rows.entries()) {
      const ref = direct.rows[i];
      assert(row.samples === ref.samples && row.bytes.every((v, j) => v === ref.bytes[j]), `demo 第 ${i} 帧不一致`);
    }
    return { ...info, frames, samples: gpu.samples, directMs: direct.ms, gpuMs: gpu.ms, speedup: direct.ms / gpu.ms };
  }, process.argv.includes('--bench'));
  console.log(result);
} finally {
  await close();
}
