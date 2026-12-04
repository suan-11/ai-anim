import { css } from '../../../src/core/util.js';
import { loadAsset } from '../../../src/kit/assets.js';

// 一张照片当整帧底图：不走 shader，直接采样纹理。
// 每一帧仍然只是 f.t / f.lt 的纯函数 —— 缓推由 f.p 算出来，没有任何累积状态。
export default {
  id: 'mcpPlate',

  async setup(ctx) {
    this.bg = await loadAsset(ctx, 'comfy-saltflat');   // 加载只能在 setup；失败会画占位并记 warning
  },

  render(ctx) {
    const { f, gl, P, lines, text, type, comp, W, H } = ctx;
    gl.clear(ctx.out, [0, 0, 0]);

    const bg = this.bg;
    if (bg) {
      // cover 裁到 16:9，再按 z 缓推；中心从偏左漂到偏右（4% 位移，看得出呼吸感但不晃）
      const z = 1 + 0.08 * f.p;
      const ar = W / H;
      let uw = Math.min(bg.w, bg.h * ar), uh = uw / ar;
      uw /= z; uh /= z;
      const cx = 0.48 + 0.04 * f.p;
      const du = uw / bg.w, dv = uh / bg.h;
      const u0 = Math.min(Math.max(cx - du / 2, 0), 1 - du);
      const v0 = Math.min(Math.max(0.5 - dv / 2, 0), 1 - dv);
      comp.draw(gl, bg, ctx.out, {
        rect: [0, 0, W, H],
        uvRect: [u0, v0, du, dv],
      });
    }

    // 底部压一层平滑渐变暗带（2D 图层的 createLinearGradient，只吃常量、不读时间/IO）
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
    type.write('ComfyUI → assets/manifest.json → ai-anim', 148, H - 130, {
      size: 34, weight: 700, family: 'mono', color: css(P.bone), t: f.lt, stagger: 0.014, from: 'up',
    });
    type.write('单张静帧 · 3s · 60fps · Ken Burns 由 f.p 解出（无累积状态）', 150, H - 78, {
      size: 20, weight: 500, family: 'mono', color: css(P.ash), t: f.lt + 0.18, stagger: 0.006, from: 'up',
    });
    text.upload();
    comp.draw(gl, text, ctx.out, { premult: false });

    const fadeIn = 1 - Math.min(1, f.lt / 0.8);
    const fadeOut = Math.max(0, (f.lt - 2.4) / 0.6);
    return { bloom: 0.12, grain: 0.03, vignette: 0.2, fade: Math.max(fadeIn, fadeOut) };
  },
};
