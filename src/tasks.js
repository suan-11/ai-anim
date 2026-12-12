// @ts-check
/**
 * 任务（一支片子 / 一段小动画）= 一个目录 tasks/<名字>/，里面有 task.config.mjs。
 *
 * task.config.mjs 直接 `export default { ... }`，字段见下方 TaskSpec。
 * 模板项目的 timeline 用 timeline.js 里的 seq()/cut() 拼，也可以手写数组。
 */

/** @type {Record<string, () => Promise<any>>} */
// 注意：glob 必须用「以 / 开头的绝对路径」写法，相对路径会被当成模块说明符而匹配不到任何文件。
const configs = import.meta.glob('/tasks/*/task.config.mjs');
const rhythmSources = import.meta.glob('/tasks/*/rhythm.json', { query: '?raw', import: 'default' });

export async function loadTaskRhythm(name) {
  return await rhythmSources[`/tasks/${name}/rhythm.json`]?.() ?? null;
}

import { normalizeAudio } from './core/task-media.js';
import { makeNarration } from './core/narration.js';
import { resolveStyle } from './style/index.js';
import { build } from './timeline.js';
// 深合并（变体用）：放 core/util.js 而不是这里 —— tasks.js 顶层是 Vite 专属的 import.meta.glob，
// Node 直接 import 会炸；纯函数要能被 tools/test-variants.mjs 直接测到。
import { deepMergeInto } from './core/util.js';

export { normalizeAudio };

/**
 * @typedef {Object} TaskSpec
 * @property {string} title
 * @property {number} [width]      逻辑宽（默认 1920）
 * @property {number} [height]     逻辑高（默认 1080）
 * @property {number} [fps]        帧率（默认 60）
 * @property {number} [scale]      输出倍率 1=1080p 2=4K
 * @property {number} [duration]   总时长；不填则取时间线最后一个 end
 * @property {Record<string,string>} [palette]  覆盖默认调色板
 * @property {string|{music?:string,vo?:string,mix?:string}} [audio]
 *                                   音频（相对任务目录）。两种写法：
 *                                   · 字符串：一条轨，分析节拍与封装成片都用它（老写法）；
 *                                   · 对象：**分轨**。`music` 只用来分析节拍，`mix`（或 `vo`）
 *                                     交给 ffmpeg 封装。做带旁白的片子必须这样写 ——
 *                                     从混音里测 bpm 会被人声带偏（见 docs/archives/history/IMPROVEMENTS-1-3.md P1-4）。
 * @property {string} [analysis]   预计算好的音频特征 json（CLI: npm run video 前会自动生成）
 * @property {string} [lyrics]     歌词 json（词级时间戳）
 * @property {string|{lines?: any[], source?: string}} [narration]
 *                                  口播/旁白表（`docs/spec/NARRATION.md` A 档）：场景里读 `ctx.narration`。
 *                                  形如 `{ lines: [{ id, text, start, dur }] }`（秒）。
 * @property {string|string[]} [fonts] 任务自己的字体，相对任务目录：`.css` 会作为样式表加载，
 *                                   字体文件（.woff2/.ttf/.otf）会自动包成 @font-face。
 *                                   有了它就不必改全局的 public/fonts/fonts.css（多个任务各用各的字体）。
 * @property {any[]} timeline      段列表（见 timeline.js 的 seq()）
 * @property {(ctx: any) => any} [world]  全片共用的背景：`(ctx) => Pass`。
 *                                   时间线里写 `cut(shot, { world: 'auto' })` 的段由**引擎**每帧先铺它，
 *                                   场景不必记得调用（「漏了就静默黑底」这个坑由此封死，见 docs/archives/history/IMPROVEMENTS-1-3.md P0-2）。
 *                                   `src/kit/world.js` 的 `worldPass(ctx, opts)` 就是一个现成的实现。
 */

/** 从 glob 的 key 里取出任务名：'/tasks/demo/task.config.mjs' -> 'demo' */
function nameOfKey(key) {
  const m = /\/tasks\/([^/]+)\/task\.config\.mjs$/.exec(key);
  return m ? m[1] : key;
}

/** 列出所有任务名。 */
export async function loadTaskList() {
  return Object.keys(configs).map(nameOfKey).sort();
}

/** 读取配置与变体，供音轨、分析和旁白预加载。 */
export async function loadTaskConfig(name, { variant = null } = {}) {
  // 允许任务名里带引号/斜杠之类的意外输入，直接拒绝比默默跑挂好
  if (!/^[\w.-]+$/.test(name)) throw new Error(`任务名不合法：${name}`);
  const key = Object.keys(configs).find((k) => nameOfKey(k) === name);
  const loader = key ? configs[key] : null;
  if (!loader) {
    const list = await loadTaskList();
    throw new Error(
      `没有任务 "${name}"。可用：${list.join(', ') || '(空)'}\n` +
      `（如果是刚新建的任务目录：dev 服务需要重启一次才能看到新任务；用 CLI 渲染则不受影响。）`,
    );
  }
  const mod = await loader();
  const spec = { ...(mod.default ?? mod.config ?? mod) };
  const variantName = variant == null ? null : (String(variant).trim() || null);
  // 变体（BACKLOG 1-23）：export const variants = { 名字: {…覆盖…} }，CLI 的 --variant 选一个。
  // 深合并规则只有一条：普通对象逐键递归合并，**数组与原始值整体替换**
  //（timeline / palette 这类不适合把两个数组拼起来；要拼就在变体里写全）。
  // 未知变体名直接抛错并列出可用的 —— 与镜头模板参数拼错同一个口径：写错不许静默。
  const variants = (mod.variants && typeof mod.variants === 'object') ? mod.variants : null;
  if (variants) spec.variants = variants;
  if (variantName) {
    const patch = variants && Object.hasOwn(variants, variantName) && variants[variantName];
    if (!patch) {
      const known = Object.keys(variants ?? {}).join(' / ') || '（这个任务没有 export const variants）';
      throw new Error('任务 "' + name + '" 没有变体 "' + variantName + '"。可用：' + known);
    }
    deepMergeInto(spec, patch);
    spec.variantName = variantName;
  }
  /**
   * `export const world = (ctx) => Pass` 是**具名导出**，而这里只拿 `default` ——
   * 所以必须显式带过来，否则时间线里的 `{ world: 'auto' }` 永远解析不到东西
   * （症状：声明了共享背景却依然黑底，而且不报错。第一版就是漏了这一行。）
   * 兼容 `export default { ..., world }` 的写法。
   */
  if (spec.world == null && mod.world != null) spec.world = mod.world;
  spec.audioTracks = normalizeAudio(spec.audio);
  return spec;
}

/** 分析和外部旁白就绪后，归一旁白并展开时间线。 */
export function prepareTask(name, config, { music = null, narrationSource = null, narrationData = null } = {}) {
  const spec = { ...config };
  const narration = typeof spec.narration === 'string' ? narrationSource : spec.narration;
  spec.narrationData = narrationData ?? makeNarration(narration, { duration: spec.duration });
  if (spec.narrationData?.warnings?.length) {
    for (const w of spec.narrationData.warnings) console.warn(`[旁白] ${w}`);
  }
  /**
   * 风格包（`docs/spec/STYLE.md`）：`style: 'paper'` 一行换掉整片观感。
   *
   * 解析放在这里（而不是引擎里）的理由与时间线一样：**报错要带任务名**。
   * 写法不合法时给出可用风格清单，别让人去翻源码。
   * 不写 `style` 时得到的是 `print` —— 它的色板/字体/post 都等于引擎从前的默认值，
   * 所以老任务一个像素都不会变。
   */
  try {
    spec.styleResolved = resolveStyle(spec);
  } catch (err) {
    throw new Error(
      `tasks/${name}/task.config.mjs 的 style 不合法：\n  ${err && err.message ? err.message : err}`,
    );
  }
  if (spec.timeline) {
    try {
      spec.timeline = build(spec.timeline, {
        beats: music?.beats, downbeats: music?.downbeats, bpm: music?.bpm,
        narration: spec.narrationData,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`tasks/${name}/task.config.mjs 的时间线不合法：\n${msg}`);
    }
  }
  if (!Array.isArray(spec.timeline) || !spec.timeline.length) {
    throw new Error(`tasks/${name} 的 timeline 是空的。至少给一段：timeline: [cut(hello, { dur: 4 })]`);
  }
  return spec;
}

/** 兼容原有调用方。媒体已由调用方预加载，audio 仍指向分析源，分轨信息留在 audioTracks。 */
export async function loadTask(name, { music = null, variant = null, narrationData = null } = {}) {
  const config = await loadTaskConfig(name, { variant });
  const task = prepareTask(name, config, {
    music, narrationData: typeof config.narration === 'string' ? narrationData : null,
  });
  if (task.audioTracks.analysis) task.audio = task.audioTracks.analysis;
  return task;
}
