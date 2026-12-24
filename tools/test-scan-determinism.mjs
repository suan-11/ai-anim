// 回归：确定性铁律的静态表（tools/lib/scan-determinism.mjs，AGENTS.md §4）。
//
// 这张表是 scene-harness 与 `check` 共用的唯一口径。这里用**变异夹具**证明每一条真的会响：
// 违规写法必须被抓到（error/warn 分级正确）、合法写法与注释必须不被打扰。
// 「守门自己要有能红的证明」—— 与 tools/test-gates-meta.mjs 同一条纪律。
//
//   node tools/test-scan-determinism.mjs
import { scanText, FORBIDDEN, stripComments, methodAt } from './lib/scan-determinism.mjs';

let fails = 0;
const say = (ok, msg) => { if (!ok) fails++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${msg}`); };
const scan = (src, opts) => scanText(src, 'fixture.js', opts);
const kinds = (out) => out.map((f) => `${f.kind}:${f.level}`);

console.log('铁律 1/2：随机与墙钟（error）');
{
  const out = scan('export default {\n  render(ctx) {\n    const a = Math.random();\n    const b = Date.now();\n    const c = performance.now();\n    const d = new Date();\n  },\n};\n');
  say(out.length === 4, `四种写法各抓一条（实际 ${out.length}）`);
  say(out.every((f) => f.level === 'error'), '全部是 error 级');
  say(out[0].line === 3 && out[1].line === 4, `行号正确（${out[0].line}/${out[1].line}，期望 3/4）`);
  say(out[0].method === 'render', `归因到所在方法（${out[0].method}）`);
}

console.log('\n注释 immunity：解释"为什么不用"不算违规');
{
  const src = [
    '// 不要用 Math.random()，用 rng(seed)',
    '/* Date.now() 也不行 */',
    'export default { render(ctx) { const x = ctx.f.t; } };',
  ].join('\n');
  say(scan(src).length === 0, '行注释与块注释里的提及都不报');
  const withBlock = '/*\n Math.random()\n*/\nconst a = Math.random();\n';
  const out = scan(withBlock);
  say(out.length === 1 && out[0].line === 4, `块注释后的真违规行号不漂（${out[0]?.line}，期望 4）`);
}

console.log('\n铁律 4：Math.floor(t*60) 按帧抖帧（warn）');
{
  const out = scan('render(ctx) {\n  const j = Math.floor(ctx.f.t * 60);\n}\n');
  say(out.length === 1 && out[0].kind === 'frameflip' && out[0].level === 'warn', '抓到且是 warn 级');
  say(scan('const j = ctx.f.idx;').length === 0, '正确写法 f.idx 不打扰');
}

console.log('\n铁律 3：逐帧累积（按方法分级）');
{
  const inRender = scan('export default {\n  render(ctx) {\n    this.x += ctx.f.dt * 5;\n  },\n};\n');
  say(inRender.length === 1 && inRender[0].level === 'error', 'render 里 this.x += 是 error');
  const inDraw = scan('export default {\n  draw(ctx) {\n    this.x = this.x + 1;\n  },\n};\n');
  say(inDraw.length === 1 && inDraw[0].level === 'error', 'draw 里 this.x = this.x + … 也是 error');
  const inSetup = scan('export default {\n  setup(ctx) {\n    this.x += 1;\n  },\n};\n');
  say(inSetup.length === 0, 'setup 里的预计算不报');
  const inHelper = scan('export default {\n  helper() {\n    this.x += 1;\n  },\n};\n');
  say(inHelper.length === 1 && inHelper[0].level === 'warn', '其余方法里是 warn（判不准意图）');
}

console.log('\n异步 / 定时器（warn）');
{
  const out = scan('render(ctx) {\n  setTimeout(() => {}, 10);\n  requestAnimationFrame(tick);\n}\n');
  say(out.length === 2 && out.every((f) => f.kind === 'async' && f.level === 'warn'), 'setTimeout 与 rAF 各一条 warn');
}

console.log('\n铁律 7：引擎 text 误用（仅 task 域）');
{
  const imp = "import { TextKit } from '../../../src/core/text.js';\n";
  say(scan(imp, { scope: 'task' }).some((f) => f.kind === 'engine-text' && f.level === 'error'), '任务里 import core/text.js 报 error');
  say(scan(imp).length === 0, '不带 scope（引擎自身代码）不报');
  say(scan('const t = engine.text;', { scope: 'task' }).some((f) => f.kind === 'engine-text'), 'engine.text 也报');
  say(scan('const t = ctx.text;', { scope: 'task' }).length === 0, 'ctx.text 不打扰');
}

console.log('\n干净场景零打扰 + 表的完整性');
{
  const clean = [
    "import { css } from '../../../src/core/util.js';",
    'export default {',
    '  id: "ok",',
    '  setup(ctx) { this.pts = ctx.rng(7); },',
    '  render(ctx) {',
    '    const { f, lines, text, type, comp } = ctx;',
    '    text.clear();',
    '    type.write("hi", 100, 100, { t: f.lt });',
    '    text.upload();',
    '    comp.draw(ctx.gl, text, ctx.out, { premult: false });',
    '  },',
    '};',
  ].join('\n');
  say(scan(clean, { scope: 'task' }).length === 0, '标准场景骨架一条不报');
  const covered = new Set(FORBIDDEN.map((f) => f.kind));
  for (const k of ['random', 'wallclock', 'frameflip', 'accumulate', 'async', 'engine-text']) {
    say(covered.has(k), `铁律表里有 ${k} 这一条`);
  }
}

console.log('\n工具函数自身');
{
  say(stripComments('a // b\nc').split('\n')[0].length === 'a // b'.length, 'stripComments 保持行长（行号/列号不漂）');
  say(methodAt(['export default {', '  render(ctx) {', '    x();'], 2) === 'render', 'methodAt 认两格缩进的方法');
}

console.log(fails ? `\n✗ ${fails} 项失败` : '\n✓ 全部通过：每条铁律能红，合法写法不打扰');
process.exit(fails ? 1 : 0);