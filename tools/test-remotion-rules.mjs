// 回归：Remotion 确定性红线（tools/lint-remotion-rules.mjs，AGENTS.md §4.5）。
//
// 红线以前只有 prose。这里用变异夹具证明 lint 真的会响：每条红线一个"必须红"的夹具
// 加一个"不许打扰"的正确写法；并钉死已知的误报形状（transitionSec / transitionBefore 这类
// 领域键不是 CSS 属性）。真实 corpus 的门在 regress-all 的 unit:remotion-redlines。
//
//   node tools/test-remotion-rules.mjs
import { scanRemotion } from './lint-remotion-rules.mjs';

let fails = 0;
const say = (ok, msg) => { if (!ok) fails++; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${msg}`); };
const scan = (src, file = 'shots/Fixture.tsx') => scanRemotion([{ file, src }]).issues;
const rules = (out) => out.map((i) => `${i.rule}:${i.level}`);

console.log('R4：interpolate 必须双 clamp');
{
  const noOpts = 'const o = interpolate(frame, [0, 30], [0, 1]);';
  say(rules(scan(noOpts)).includes('R4:error'), '不给 options ⇒ error');
  const halfClamp = "const o = interpolate(frame, [0, 30], [0, 1], { extrapolateLeft: 'clamp' });";
  const half = scan(halfClamp);
  say(half.length === 1 && half[0].level === 'error' && /extrapolateRight/.test(half[0].why), '只给左 clamp ⇒ error 且点名缺右');
  const both = "const o = interpolate(frame, [0, 30], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });";
  say(scan(both).length === 0, '双 clamp 不打扰');
  const nonLiteral = 'const o = interpolate(frame, [0, 30], [0, 1], OPTS);';
  say(rules(scan(nonLiteral)).includes('R4:warn'), 'options 是变量 ⇒ warn（静态验不了，不猜）');
  const multiline = [
    'const o = interpolate(',
    '  frame, [0, 30], [0, 1],',
    "  { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },",
    ');',
  ].join('\n');
  say(scan(multiline).length === 0, '跨行调用也能解析（按括号深度切参）');
  const nested = "const o = interpolate(interpolate(frame, [0, 30], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }), [0, 1], [0, 2]);";
  say(rules(scan(nested)).includes('R4:error'), '嵌套调用里外层缺 options 也被抓到');
  const colors = "const c = interpolateColors(frame, [0, 30], ['red', 'blue'], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });";
  say(scan(colors).length === 0, 'interpolateColors 双 clamp 不打扰');
  say(rules(scan("const c = interpolateColors(frame, [0, 30], ['red', 'blue']);")).includes('R4:error'), 'interpolateColors 缺 options 也报');
}

console.log('\nR3：CSS 动画禁止，领域键不误报');
{
  say(rules(scan("style={{ transition: 'all 0.3s ease' }}")).includes('R3:error'), 'transition: 值 ⇒ error');
  say(rules(scan('style={{ transitionDuration: 300 }}')).includes('R3:error'), 'transitionDuration ⇒ error');
  say(rules(scan('const css = "@keyframes spin { }";')).includes('R3:error'), '@keyframes ⇒ error');
  say(scan("style={{ transition: 'none' }}").length === 0, "transition: 'none' 不打扰");
  say(scan('style={{ animation: \'none\' }}').length === 0, "animation: 'none' 不打扰");
  const domain = [
    'const defaultProps = { transitionSec: 0.25, sfxVolume: 0.35 };',
    'type Item = { transitionBefore: { kind: string; frames: number } | null };',
    'interface Props { transitions?: string[]; transitionSec?: number }',
    'const x = item.transitionBefore?.kind;',
  ].join('\n');
  say(scan(domain).length === 0, 'transitionSec / transitionBefore / transitions?: 等领域键零误报');
}

console.log('\nR1/R2：随机、墙钟、定时器');
{
  say(rules(scan('const a = Math.random();')).includes('R1:error'), 'Math.random ⇒ error');
  say(rules(scan('const a = Date.now();')).includes('R1:error'), 'Date.now ⇒ error');
  say(rules(scan('const a = performance.now();')).includes('R1:error'), 'performance.now ⇒ error');
  say(rules(scan('const a = new Date();')).includes('R1:error'), 'new Date ⇒ error');
  say(rules(scan('setTimeout(() => {}, 10);')).includes('R2:error'), 'setTimeout ⇒ error');
  say(rules(scan('requestAnimationFrame(tick);')).includes('R2:error'), 'rAF ⇒ error');
  say(rules(scan('setInterval(tick, 100);')).includes('R2:error'), 'setInterval ⇒ error');
}

console.log('\nR5：异步加载要挡 delayRender（warn，仅组件文件）');
{
  const noDelay = 'export const C = () => { useEffect(() => { fetch("/x").then(r => r.json()); }, []); return null; };';
  say(rules(scan(noDelay)).includes('R5:warn'), 'tsx 里 fetch 无 delayRender ⇒ warn');
  const withDelay = 'const { delayRender, continueRender } = useDelayRender();\n' + noDelay;
  say(scan(withDelay).length === 0, '有 delayRender 不打扰');
  say(scan(noDelay, 'assets.ts').length === 0, '.ts（非组件）不适用 R5');
}

console.log('\n注释 immunity 与行内豁免');
{
  say(scan('// setTimeout(() => {}, 10);\n/* Math.random() */').length === 0, '注释里的违规不报');
  say(scan('setTimeout(() => {}, 10); // remotion:allow timer').length === 0, '// remotion:allow timer 豁免该行');
  say(scan("const o = interpolate(frame, [0, 30], [0, 1]); // remotion:allow interpolate").length === 0, 'interpolate 豁免有效');
  say(scan('setTimeout(() => {}, 10); // remotion:allow random').length === 1, '豁免只认自己的 kind，不互相顶替');
}

console.log('\n行号与归因');
{
  const out = scan('const a = 1;\n\nconst b = Math.random();\n');
  say(out.length === 1 && out[0].line === 3 && out[0].where === 'shots/Fixture.tsx', `行号/文件正确（${out[0]?.line}）`);
}

console.log(fails ? `\n✗ ${fails} 项失败` : '\n✓ 全部通过：每条红线能红，正确写法与领域键不打扰');
process.exit(fails ? 1 : 0);