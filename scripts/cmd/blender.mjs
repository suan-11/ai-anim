// @ts-check
/**
 * `anim blender <task>` —— Blender 桥接器：写 out/<task>/blender/{handoff.json, build_scene.py, README.md}。
 *
 * 离线、不渲染、不开浏览器；生成的 Python 在 Blender 里跑：
 *   blender --background --python out/<task>/blender/build_scene.py
 * 详见 scripts/lib/bridges/blender.mjs。
 *   --plate <视频|帧序列目录>   指定 plate（默认取 out/<task>/ 里的成片；帧序列只记录不进 VSE）
 *   --audio <文件>             指定音轨（默认 mix → music → vo）
 *   --no-beats                 不写拍点 marker
 *   -o/--out <dir>             输出目录（默认 out/<task>/blender）
 *   --json                     只打印 handoff.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { flag, opt } from "../lib/cli/args.mjs";
import { log, warn } from "../lib/cli/log.mjs";
import { ROOT, pickTask, taskOut } from "../lib/cli/paths.mjs";
import { collectBridgeMeta, relPosixFrom } from "../lib/bridges/meta.mjs";
import { buildBlenderHandoff } from "../lib/bridges/blender.mjs";

function cmdBlender() {
  const task = pickTask();
  const meta = collectBridgeMeta(task, { root: ROOT });
  const outDir = path.resolve(ROOT, opt("out", opt("o", taskOut(task, "blender"))));
  const { handoff, py, readme } = buildBlenderHandoff(meta, {
    plateArg: opt("plate", ""),
    audioArg: opt("audio", ""),
    outDir: relPosixFrom(ROOT, outDir),
    root: ROOT,
    includeBeats: !flag("no-beats"),
  });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "handoff.json"), JSON.stringify(handoff, null, 2) + "\n", "utf8");
  writeFileSync(path.join(outDir, "build_scene.py"), py, "utf8");
  writeFileSync(path.join(outDir, "README.md"), readme, "utf8");

  if (flag("json")) { log(JSON.stringify(handoff, null, 2)); return; }
  const c = handoff.comp;
  const pyRel = path.relative(ROOT, path.join(outDir, "build_scene.py"));
  log(`Blender 桥接器 → ${path.relative(ROOT, outDir)}`);
  log(`  场景 ${c.name} · ${c.width}×${c.height} · ${c.fps} fps · 1–${c.frames} 帧（${c.duration}s）`);
  log(`  段 ${handoff.segments.length} · 拍点 ${handoff.beats.times.length}${handoff.beats.truncated ? "（截断到 400）" : ""}`);
  log(`  plate: ${handoff.plate ? `${handoff.plate.source}（${handoff.plate.kind}${handoff.plate.kind === "sequence" ? "，只记录不进 VSE" : ""}）` : "无"}`);
  log(`  音轨: ${handoff.audio ? handoff.audio.source : "无"}`);
  log(`  在 Blender 里跑：blender --background --python ${pyRel}`);
  if (!meta.sources.timing) warn("⚠ 没找到 audio/timing.json：段边界标记为空");
  if (!handoff.plate) warn("⚠ 没有 plate：VSE 里只有音轨（标记仍然可用）");
}

export { cmdBlender as run };
