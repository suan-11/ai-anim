import { css } from '../../../src/core/util.js';
import { loadAsset } from '../../../src/kit/assets.js';
import { loadVideoPlate, drawVideoPlate } from '../../../src/kit/video.js';

// 由 tools/pipeline/batch.mjs 生成：整帧播 ComfyUI 视频的帧序列（按 t 取帧，任意 seek 都对）。
// 每一帧都只是 f.t / f.p / f.lt 的纯函数 —— 没有任何累积状态。
export default {
  id: 'desert-reel-saltflat-dawn',

  async setup(ctx) {
    this.video = await loadVideoPlate(ctx, 'comfy-desert-reel-saltflat-dawn-video');
    if (!this.video) this.bg = await loadAsset(ctx, 'comfy-desert-reel-saltflat-dawn');   // 帧序列没抽就退回静帧
  },

  render(ctx) {
    const { f, gl, P, text, type, comp, W, H } = ctx;
    gl.clear(ctx.out, [0, 0, 0]);
    if (this.video) {
      drawVideoPlate(ctx, this.video, [0, 0, W, H], f.lt, { fit: 'cover' });
    } else if (this.bg) {
      comp.draw(gl, this.bg, ctx.out, { rect: [0, 0, W, H] });
    }
    // 底部平滑暗带（2D 图层的 createLinearGradient，只吃常量，不读时间/IO）
    text.clear();
    {
      const c = text.ctx;
      const g = c.createLinearGradient(0, H - 340, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0.72)');
      c.fillStyle = g;
      c.fillRect(0, H - 340, W, 340);
    }
    type.write("saltflat-dawn", 148, H - 120, {
      size: 30, weight: 700, family: 'mono', color: css(P.bone), t: f.lt, stagger: 0.012, from: 'up',
    });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });
    const fadeIn = 1 - Math.min(1, f.lt / 0.6);
    const fadeOut = Math.max(0, (f.lt - (f.end - f.start - 0.6)) / 0.6);
    return { bloom: 0.1, grain: 0.025, vignette: 0.18, fade: Math.max(fadeIn, fadeOut) };
  },
};
