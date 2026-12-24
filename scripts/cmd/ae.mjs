// @ts-check
/**
 * `anim ae <task>` —— AE 桥接器：写 out/<task>/ae/{handoff.json, build.jsx, README.md}。
 *
 * 离线、不渲染、不开浏览器：只读任务元数据。详见 scripts/lib/bridges/ae.mjs。
 *   --plate <视频|帧序列目录>   指定 plate（默认取 out/<task>/ 里的成片）
 *   --no-beats                 不写拍点 marker（只要段边界）
 *   -o/--out <dir>             输出目录（默认 out/<task>/ae）
 *   --json                     只打印 handoff.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { flag, opt } from "../lib/cli/args.mjs";
import { log, warn } from "../lib/cli/log.mjs";
import { ROOT, pickTask, taskOut } from "../lib/cli/paths.mjs";
import { collectBridgeMeta } from "../lib/bridges/meta.mjs";
import { buildAeHandoff } from "../lib/bridges/ae.mjs";

function cmdAe() {
  const task = pickTask();
  const meta = collectBridgeMeta(task, { root: ROOT });
  const { handoff, jsx, readme } = buildAeHandoff(meta, {
    plateArg: opt("plate", ""),
    root: ROOT,
    includeBeats: !flag("no-beats"),
  });
  const outDir = path.resolve(ROOT, opt("out", opt("o", taskOut(task, "ae"))));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "handoff.json"), JSON.stringify(handoff, null, 2) + "\n", "utf8");
  // BOM：AE 的 ExtendScript 靠它把文件认成 UTF-8（中文文本层不然是乱码）
  writeFileSync(path.join(outDir, "build.jsx"), "\uFEFF" + jsx, "utf8");
  writeFileSync(path.join(outDir, "README.md"), readme, "utf8");

  if (flag("json")) { log(JSON.stringify(handoff, null, 2)); return; }
  const c = handoff.comp;
  const beats = handoff.beats.times.length;
  log(`AE 桥接器 → ${path.relative(ROOT, outDir)}`);
  log(`  合成 ${c.name} · ${c.width}×${c.height} · ${c.fps} fps · ${c.duration}s / ${c.frames} 帧`);
  log(`  段 ${handoff.segments.length} · 旁白 ${handoff.captions.length} 句 · 拍点 ${beats}${handoff.beats.truncated ? "（截断到 400）" : ""}`);
  log(`  plate: ${handoff.plate ? `${handoff.plate.source}（${handoff.plate.kind}）` : "无（--plate 指定，或先出成片再重跑）"}`);
  log("  写入了 build.jsx · handoff.json · README.md");
  if (!meta.sources.timing) warn("⚠ 没找到 audio/timing.json：段边界标记为空（旁白表仍可用）");
  if (!handoff.plate) warn("⚠ 没有 plate：合成里只有标记与文本层");
}

export { cmdAe as run };
