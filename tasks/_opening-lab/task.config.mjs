// Technical review fixture, not a finished film or a retention benchmark.
import { seq, cut } from '../../src/timeline.js';
import { css } from '../../src/core/util.js';

function scene(id) {
  return { id, render(ctx) {
    const { gl, out, lines, text, type, P, f } = ctx;
    gl.clear(out, [0.012, 0.019, 0.028]);
    text.clear();
    const t = id === 'hook' ? f.lt : id === 'mechanism' ? f.lt + 3.4 : f.lt + 4.6;
    const reveal = Math.max(0, Math.min(1, (t - .15) / .45));
    const extent = 95 + 55 * reveal;
    lines.begin();
    lines.fillRect(64, 105, 510, 158, [.023, .04, .055]);
    lines.seg(320, 88, 320, 276, 2, [.25, .32, .38]);
    lines.fillCircle(245, 155, 46, [.1, .55, .7]);
    lines.fillCircle(245 + extent, 223, 46, [.95, .24, .05]);
    lines.seg(245, 155, 245 + extent, 223, 3, [.7, .48, .1]);
    lines.seg(64, 292, 64 + 510 * Math.min(1, t / 5.2), 292, 3, [.9, .32, .04]);
    lines.flush(out);
    const label = t < 1 ? '同一参照' : t < 3 ? '为什么偏离？' : '沿连接线追查';
    type.writeLine(label, 64, 60, { size: 27, family: 'sans', color: css(P.bone) });
    type.writeLine('OPENING / ENGINE FIXTURE', 64, 325, { size: 13, family: 'mono', color: css(P.ash) });
    text.upload();
    ctx.comp.draw(gl, text, out, { premult: false });
    return { bloom: 0, grain: 0, zoom: 1 + .004 * Math.sin(f.t) };
  } };
}

export default { title: '开头证据技术夹具', width: 640, height: 360, fps: 24, captions: false,
  style: { name: 'noir', post: { grain: 0, bloom: 0 } },
  timeline: seq([
    cut(scene('hook'), { dur: 3.4, world: false, state: { diff: ['position', 'light'] }, relayTo: 'connector' }),
    cut(scene('mechanism'), { dur: 1.2, world: false, state: { diff: ['shape'] }, relayTo: 'connector' }),
    cut(scene('close'), { dur: .6, world: false, state: { diff: ['position'] } }),
  ]),
};
