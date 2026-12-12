// @ts-check
/**
 * Canvas2D → RGBA8（保留预乘）→ SRGB8_ALPHA8（直通 alpha）。
 * Chrome 直接把 Canvas2D 上传到 sRGB 纹理时，每个子帧可能走一次很慢的格式转换。
 * 保留图层原来的纹理格式、过滤和方向，转换只在 GPU 上跑。每个 GL 共用一张中转纹理。
 */
const CONVERT = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D pixels, straight;
out vec4 fragColor;
void main() {
  vec4 c = texelFetch(pixels, ivec2(gl_FragCoord.xy), 0);
  // 空白区域无需三次反预乘查表。预乘数据的 alpha 为零时 RGB 也为零，启动时仍逐字节校准。
  if (c.a == 0.0) { fragColor = vec4(0.0); return; }
  ivec4 p = ivec4(c * 255.0 + 0.5);
  // 查表和目标都是 sRGB。采样解码，写回重新编码，后续仍在线性光里做双线性过滤。
  fragColor = vec4(texelFetch(straight, p.ra, 0).r,
                   texelFetch(straight, p.ga, 0).r,
                   texelFetch(straight, p.ba, 0).r, c.a);
}`;

/**
 * 反预乘在半整数处的舍入依赖浏览器，直接 rgb / alpha 会与原路径差 1 级。
 * 让原路径自己生成表。第 a 行第 x 列的红通道预乘后恰为 x（0 ≤ x ≤ a）。
 * 绿蓝通道覆盖所有原始色值，用于检查从上传到写回的整条路径。
 */
function calibrationCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('Canvas2D 校准画布不可用');
  const image = ctx.createImageData(256, 256);
  const bytes = image.data;
  for (let a = 0, i = 0; a < 256; a++) {
    for (let x = 0; x < 256; x++) {
      bytes[i++] = a ? Math.round(x * 255 / a) : 0;
      bytes[i++] = x;
      bytes[i++] = 255 - x;
      bytes[i++] = a;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export class CanvasUploader {
  /** @param {import('./gl.js').GL} gl */
  constructor(gl) {
    this.gl = gl;
    this.g = gl.ctx;
    this.width = this.height = 0;
    /** @type {boolean | undefined} 首次上传时才校准，失败后固定走原路径。 */
    this.enabled = undefined;
  }

  _texture() {
    const g = this.g;
    const tex = g.createTexture();
    if (!tex) throw new Error('校准纹理分配失败');
    g.bindTexture(g.TEXTURE_2D, tex);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
    return tex;
  }

  _init() {
    const g = this.g;
    this.program = this.gl.program('canvas_unpremultiply', CONVERT).program;
    g.useProgram(this.program);
    g.uniform1i(g.getUniformLocation(this.program, 'pixels'), 0);
    g.uniform1i(g.getUniformLocation(this.program, 'straight'), 1);
    this.fbo = g.createFramebuffer();
    if (!this.fbo) throw new Error('无法创建 sRGB 帧缓冲区');
    this.pixels = this._texture();
    this.straight = this._texture();
    const canvas = calibrationCanvas();
    g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, canvas);
    g.bindFramebuffer(g.FRAMEBUFFER, this.fbo);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.straight, 0);
    if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) return false;
    const ref = new Uint8Array(256 * 256 * 4);
    const got = new Uint8Array(ref.length);
    g.readPixels(0, 0, 256, 256, g.RGBA, g.UNSIGNED_BYTE, ref);
    const probe = this._texture();
    try {
      if (!this._convert(canvas, probe, false)) return false;
      g.readPixels(0, 0, 256, 256, g.RGBA, g.UNSIGNED_BYTE, got);
      // 不能把两次空回读当成通过。
      return ref[ref.length - 1] === 255 && ref.every((v, i) => v === got[i]);
    } finally {
      g.deleteTexture(probe);
    }
  }

  /** @param {HTMLCanvasElement} canvas @param {WebGLTexture} tex @param {boolean} allocated */
  _convert(canvas, tex, allocated) {
    const g = this.g;
    const { width, height } = canvas;
    g.activeTexture(g.TEXTURE0);
    if (!allocated) {
      g.bindTexture(g.TEXTURE_2D, tex);
      g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, width, height, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    }
    g.bindFramebuffer(g.DRAW_FRAMEBUFFER, this.fbo);
    g.framebufferTexture2D(g.DRAW_FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0);
    if (!allocated && g.checkFramebufferStatus(g.DRAW_FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) return false;

    g.bindTexture(g.TEXTURE_2D, this.pixels);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (width !== this.width || height !== this.height) {
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, canvas);
      this.width = width;
      this.height = height;
    } else {
      g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, canvas);
    }
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, this.straight);
    g.useProgram(this.program);
    g.bindVertexArray(this.gl.vao);
    g.viewport(0, 0, width, height);
    // 内部搬运不走 gl.blit，不能计入场景的整帧覆盖，也不能带子帧抖动。
    g.drawArrays(g.TRIANGLES, 0, 3);
    return true;
  }

  /** @param {HTMLCanvasElement} canvas @param {WebGLTexture} tex @param {boolean} allocated */
  upload(canvas, tex, allocated) {
    if (this.enabled === false) return false;
    const g = this.g;
    // 原生 GL 场景有自己的裁剪或写掩码时，照旧直接上传。
    if (g.isContextLost() || g.isEnabled(g.SCISSOR_TEST) || g.isEnabled(g.CULL_FACE) || g.isEnabled(g.RASTERIZER_DISCARD)
        || !g.getParameter(g.COLOR_WRITEMASK).every(Boolean)) return false;
    const unit = g.getParameter(g.ACTIVE_TEXTURE);
    const program = g.getParameter(g.CURRENT_PROGRAM);
    const vao = g.getParameter(g.VERTEX_ARRAY_BINDING);
    const viewport = g.getParameter(g.VIEWPORT);
    const draw = g.getParameter(g.DRAW_FRAMEBUFFER_BINDING);
    const read = g.getParameter(g.READ_FRAMEBUFFER_BINDING);
    const blend = g.isEnabled(g.BLEND), dither = g.isEnabled(g.DITHER);
    g.activeTexture(g.TEXTURE0);
    const tex0 = g.getParameter(g.TEXTURE_BINDING_2D);
    const sampler0 = g.getParameter(g.SAMPLER_BINDING);
    g.activeTexture(g.TEXTURE1);
    const tex1 = g.getParameter(g.TEXTURE_BINDING_2D);
    // 自定义 sampler 可能要求 mipmap，覆盖中转纹理的 NEAREST 设定。
    if (sampler0 || g.getParameter(g.SAMPLER_BINDING)) {
      g.activeTexture(unit);
      return false;
    }
    try {
      if (blend) g.disable(g.BLEND);
      if (dither) g.disable(g.DITHER);
      if (this.enabled === undefined) {
        try {
          this.enabled = this._init();
        } catch (error) {
          // 只降级可选的初始化。真正的图层上传异常仍由引擎报给场景。
          console.warn('[Layer2D] GPU 上传初始化失败', error);
          this.enabled = false;
        }
      }
      if (this.enabled && this._convert(canvas, tex, allocated)) return true;
      this.dispose();
      console.warn('[Layer2D] 无法使用 GPU 转换，改用浏览器直接上传。');
      return false;
    } finally {
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      g.bindFramebuffer(g.DRAW_FRAMEBUFFER, draw);
      g.bindFramebuffer(g.READ_FRAMEBUFFER, read);
      g.viewport(viewport[0], viewport[1], viewport[2], viewport[3]);
      g.useProgram(program);
      g.bindVertexArray(vao);
      if (blend) g.enable(g.BLEND);
      if (dither) g.enable(g.DITHER);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D, tex0);
      g.activeTexture(g.TEXTURE1);
      g.bindTexture(g.TEXTURE_2D, tex1);
      g.activeTexture(unit);
    }
  }

  dispose() {
    const g = this.g;
    this.enabled = false;
    if (this.fbo) g.deleteFramebuffer(this.fbo);
    if (this.pixels) g.deleteTexture(this.pixels);
    if (this.straight) g.deleteTexture(this.straight);
    this.fbo = this.pixels = this.straight = null;
  }
}
