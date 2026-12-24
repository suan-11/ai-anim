// @ts-check
/**
 * tools/lib/scan-determinism.mjs —— 确定性铁律（AGENTS.md §4）的**唯一一张静态表**。
 *
 * 以前这张表住在 tools/scene-harness.mjs 里，而 `check` 另有一份弱化副本
 * （只 4 个模式、只扫 scenes/ 第一层、配置档任务一个文件都扫不到）—— 同一条铁律两个口径。
 * 现在两处共用这一份：
 *   · tools/scene-harness.mjs —— 写场景子代理的提交前自查（静态 error 拦退出码）；
 *   · scripts/cmd/check.mjs   —— 体检的静态阶段（只报不拦，tier=finish，见 tools/lib/judge-tiers.mjs）。
 *
 * 边界（诚实划界）：纯字面量扫描，不做数据流分析；注释被抹掉（注释里提到 Math.random
 * 是在解释"为什么不用它"），模板字符串**保留**（GLSL 住在里面，而 GLSL 里不会有 this.x += 这种 JS 写法）。
 */
import { readFileSync } from 'node:fs';

/** 把注释去掉再扫：注释换成等长空格（行号不变）。 */
export function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:\\])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length));
}

/** 这一行属于哪个方法（只认顶格/两格缩进的方法名，够用了） */
export function methodAt(lines, idx) {
  for (let i = idx; i >= 0; i--) {
    const m = /^\s{0,2}(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(/.exec(lines[i]);
    if (m) return m[1];
  }
  return null;
}

/**
 * level: 'error' | 'warn' | 'accum'。
 * 'accum' 按所在方法降级：render/draw 里 = error，setup 里 = 跳过（预计算是正常的），其余 = warn。
 * scope: 'task' = 只对任务代码（tasks/**）生效；不写 = 任何渲染代码都适用。
 * @type {Array<{ re: RegExp, level: string, kind: string, msg: string, scope?: string }>}
 */
export const FORBIDDEN = [
  { re: /Math\.random\s*\(/g, level: 'error', kind: 'random', msg: 'Math.random() —— 一帧会被拆成多个子帧乱序渲染，每子帧都调一次 ⇒ 画面抖动。用 rng(seed) 在 setup 里预计算' },
  { re: /\bDate\.now\s*\(/g, level: 'error', kind: 'wallclock', msg: 'Date.now() —— 时间只能来自 f.t / f.lt' },
  { re: /\bperformance\.now\s*\(/g, level: 'error', kind: 'wallclock', msg: 'performance.now() —— 时间只能来自 f.t / f.lt' },
  { re: /\bnew Date\s*\(/g, level: 'error', kind: 'wallclock', msg: 'new Date() —— 时间只能来自 f.t / f.lt' },
  { re: /Math\.floor\s*\([^)]*\*\s*60\s*\)/g, level: 'warn', kind: 'frameflip', msg: 'Math.floor(t*60) 按帧抖帧 —— 一帧内所有子帧会取到不同值（双重曝光）。逐帧抖动要用 f.idx；手持感用 shakeSmooth(f.t, amp)' },
  { re: /\bthis\.[\w$]+\s*\+=/g, level: 'accum', kind: 'accumulate', msg: '逐帧累积状态（this.x += …）—— 子帧乱序、可任意 seek，累积值没有意义。把位置写成时间的函数：x = f(t - birth)' },
  { re: /\bthis\.[\w$]+\s*=\s*this\.[\w$]+\s*\+/g, level: 'accum', kind: 'accumulate', msg: '逐帧累积状态（this.x = this.x + …）—— 同上' },
  { re: /\b(?:setTimeout|setInterval|requestAnimationFrame)\s*\(/g, level: 'warn', kind: 'async', msg: 'render 里起异步 / 定时器 —— render 必须是同步的纯函数，异步改状态会让每一帧都不一样' },
  { re: /from\s+['"][^'"]*core\/text\.js['"]/g, level: 'error', kind: 'engine-text', scope: 'task', msg: '直接 import 引擎的文字层 —— 每一段要用自己的 ctx.text / ctx.type（引擎的 text 是 HUD 层，写进去的字不进这一段的帧）' },
  { re: /\bengine\.text\b/g, level: 'error', kind: 'engine-text', scope: 'task', msg: '用了 engine.text —— 要用 ctx.text（AGENTS.md §4 铁律 7）' },
];

/**
 * 纯扫描：给源码文本，返回 findings（带 文件:行号 + 所在方法）。
 * @param {string} src
 * @param {string} rel 报告里用的相对路径
 * @param {{ scope?: string }} [opts]
 */
export function scanText(src, rel, opts = {}) {
  const code = stripComments(src);
  const lines = code.split('\n');
  const rawLines = src.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const f of FORBIDDEN) {
      if (f.scope && f.scope !== opts.scope) continue;
      f.re.lastIndex = 0;
      let m;
      while ((m = f.re.exec(line))) {
        const method = methodAt(lines, i);
        let level = f.level;
        // `this.x += ` 在 setup 里是正常的预计算；在 render/draw 里才是逐帧累积。
        if (level === 'accum') level = method === 'render' || method === 'draw' ? 'error' : method === 'setup' ? 'skip' : 'warn';
        if (level === 'skip') continue;
        out.push({
          file: rel, line: i + 1, col: m.index + 1, level, kind: f.kind, method,
          message: f.msg, snippet: rawLines[i].trim().slice(0, 120),
        });
      }
    }
  }
  return out;
}

/** 扫一个文件（读不了就抛，由调用方决定怎么报）。 */
export function scanSource(file, rel, opts = {}) {
  return scanText(readFileSync(file, 'utf8'), rel, opts);
}