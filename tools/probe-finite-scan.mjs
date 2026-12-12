// 检查 GPU 扫描的边界、负值、NaN/Inf 和回退，逐字段对照原始 FLOAT 全图读回。
import assert from 'node:assert/strict';
import { openProbePage } from './lib/probe-page.mjs';

const { page, close } = await openProbePage({ task: 'demo', port: 5443 });
try {
  const results = await page.evaluate(async () => {
    const { RT } = await import('/src/core/gl.js');
    const engine = window.__animEngine, g = engine.gl.ctx;
    const cases = [];
    for (const [w, h] of [[17, 19], [8, 8], [1, 1], [1920, 1080]]) {
      const rt = new RT(engine.gl, w, h);
      const write = (x, y, rgb, alpha = 0x3c00) => {
        g.bindTexture(g.TEXTURE_2D, rt.tex);
        g.texSubImage2D(g.TEXTURE_2D, 0, x, y, 1, 1, g.RGBA, g.HALF_FLOAT, new Uint16Array([...rgb, alpha]));
      };
      const check = (label, clean) => {
        const fast = engine._finiteRGB(rt);
        if (fast !== clean) throw new Error(`${w}×${h} ${label} 预检结果 ${fast}`);
        const actual = engine.scanNonFinite(rt);
        // 裁剪状态禁止 GPU 预检，强制走原来的整图读回。
        g.enable(g.SCISSOR_TEST);
        const expected = engine.scanNonFinite(rt);
        g.disable(g.SCISSOR_TEST);
        if (g.getError() !== g.NO_ERROR) throw new Error('扫描发生 GL 错误');
        cases.push({ label, actual, expected });
      };
      write(0, 0, [0x7a1a, 0xfa1a, 0x8000], 0x7e00); // ±49984，alpha 不参与扫描
      check('正常和阈值下界', true);
      if (engine.scanNonFinite(rt, { huge: 10 }).bad !== 1) throw new Error('自定义阈值失效');
      for (const [i, v] of [0x7e00, 0x7c00, 0xfc00, 0x7a1b, 0xfa1b].entries()) {
        const rgb = [0x3c00, 0x3800, 0xbc00];
        rgb[i % 3] = v;
        write(w - 1, h - 1, rgb);
        check(['NaN', '+Inf', '-Inf', '50016', '-50016'][i], false);
      }
      write(Math.min(w - 1, 7), Math.min(h - 1, 8), [0x7e00, 0xfc00, 0x7bff]);
      check('多通道和跨块', false);
      engine.gl.clear(rt, [0, 0, 0], 0);
      check('再次清零', true);
      rt.dispose();
    }
    return cases;
  });
  for (const { label, actual, expected } of results) assert.deepEqual(actual, expected, label);
  console.log(`✓ ${results.length} 次 GPU 预检和 CPU 逐像素结果一致，自定义阈值通过`);
} finally {
  await close();
}
