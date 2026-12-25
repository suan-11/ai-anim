#!/usr/bin/env node
// @ts-check
/**
 * 外部工具桥接器的纯逻辑回归（AE / Blender）—— 离线，不需要浏览器、AE 或 Blender。
 *
 *   node tools/test-bridges.mjs
 *
 * 测什么：
 *   - collectBridgeMeta 从磁盘读出的字段（用仓库里带旁白的 paperfold 当夹具）
 *   - AE: handoff schema / comp 尺寸帧率 / JSX 数据内嵌可被 eval、ES3 安全（无箭头函数 / let / const）
 *   - Blender: handoff schema / Python 语法（如果宿主有 python 就 py_compile 一次）
 *   - plate 解析：视频文件 / 帧序列目录 / 显式不存在 → 抛错
 *   - 时长缺失 → 抛错（不编默认时长）
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

/** 在桩 AE 环境里跑 build.jsx：验证逻辑分支（建合成 / 标记 / 文本层 / undo 组），不验证 AE 真机行为。 */
function runJsxStub(jsx) {
  const state = { markers: [], textLayers: [], otherLayers: [], imported: [], alerts: [], undo: 0, compArgs: null };
  const comp = {
    comment: "",
    markerProperty: {
      // AE 同一时刻只能有一个合成标记：后写覆盖前写。这里按 t 覆盖（不是数组追加）——
      // 段标记与拍点撞时刻时，覆盖会直接暴露为「段名/段长丢了」。
      setValueAtTime(t, m) {
        const rec = { t, label: m.comment, duration: m.duration };
        const i = state.markers.findIndex((x) => x.t === t);
        if (i >= 0) state.markers[i] = rec; else state.markers.push(rec);
      },
    },
    layers: {
      add(item) { const l = { name: "", item }; state.otherLayers.push(l); return l; },
      addText(text) {
        const l = {
          name: "", text, inPoint: 0, outPoint: 0, _doc: { text, fontSize: 0, fillColor: [0, 0, 0] },
          property(group) {
            if (group === "ADBE Text Properties") {
              return { property: () => ({ get value() { return l._doc; }, setValue(v) { l._doc = v; } }) };
            }
            if (group === "ADBE Transform Group") return { property: () => ({ setValue(v) { l._pos = v; } }) };
            throw new Error("unknown property group: " + group);
          },
        };
        state.textLayers.push(l);
        return l;
      },
    },
  };
  const project = {
    items: { addComp(name, w, h, par, dur, fps) { state.compArgs = { name, w, h, par, dur, fps }; return comp; } },
    importFile(io) { state.imported.push(io); return { mainSource: { conformFrameRate: 0 } }; },
  };
  const sandbox = {
    app: {
      project,
      beginUndoGroup() { state.undo++; },
      endUndoGroup() { state.undo++; },
      newProject() { state.newProject = true; },
    },
    MarkerValue: function (label) { this.comment = label; },
    ParagraphJustification: { CENTER_JUSTIFY: 2 },
    File: function (p) { this.path = p; this.exists = true; },
    ImportOptions: function (f) { this.file = f; this.sequence = false; },
    alert: (m) => state.alerts.push(String(m)),
    Math, JSON, Number, String, Array, Object, isNaN,
  };
  vm.runInNewContext(jsx, sandbox, { filename: "build.jsx" });
  return state;
}
import { collectBridgeMeta } from "../scripts/lib/bridges/meta.mjs";
import { buildAeHandoff, resolvePlate, renderAeJsx } from "../scripts/lib/bridges/ae.mjs";
import { buildBlenderHandoff, renderBlenderPy } from "../scripts/lib/bridges/blender.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log(`✓ ${msg}`); } else { fail++; console.error(`✗ ${msg}`); } };
const section = (msg) => console.log(`\n── ${msg} ──`);

section("collectBridgeMeta（夹具 tasks/paperfold）");
{
  const meta = collectBridgeMeta("paperfold", { root: ROOT });
  ok(meta.task === "paperfold", "task id");
  ok(Number.isFinite(meta.fps) && meta.fps > 0 && meta.width > 0 && meta.height > 0, `尺寸帧率 ${meta.width}×${meta.height}@${meta.fps}`);
  ok(meta.duration != null && meta.duration > 0, `时长 ${meta.duration}s`);
  ok(meta.frames === Math.round(meta.duration * meta.fps), `帧数 ${meta.frames}`);
  ok(meta.segments.length > 0, `段表 ${meta.segments.length} 段`);
  ok(meta.segments.every((s) => s.end >= s.start), "段 end ≥ start");
  ok(meta.lines.length > 0, `旁白句 ${meta.lines.length}`);
  ok(meta.lines.every((l) => l.text && l.end >= l.start), "旁白句有 text 且 end ≥ start");
  ok(meta.beats.length > 0 && meta.beats.length <= 400, `拍点 ${meta.beats.length} 个（≤400）`);
  ok(meta.sources.timing && meta.sources.narration && meta.sources.analysis === "bed.analysis.json", "sources 三项都记上了");
}

section("AE 桥接器");
{
  const meta = collectBridgeMeta("paperfold", { root: ROOT });
  const { handoff, jsx, readme } = buildAeHandoff(meta, { root: ROOT });
  ok(handoff.schema === "anim.ae-handoff/1", "schema = anim.ae-handoff/1");
  ok(handoff.comp.name === "paperfold" && handoff.comp.fps === meta.fps, "comp 名与帧率");
  ok(handoff.comp.frames === meta.frames && handoff.comp.duration === meta.duration, "comp 时长/帧数");
  ok(Array.isArray(handoff.segments) && handoff.segments.length === meta.segments.length, "segments 透传");
  ok(Array.isArray(handoff.captions) && handoff.captions.length === meta.lines.length, "captions = 旁白句");
  ok(handoff.beats.times.length === meta.beats.length, "beats 透传");
  ok(handoff.plate === null || handoff.plate.kind === "video" || handoff.plate.kind === "sequence", "plate 字段形状");

  // DATA 必须可以被 JS 解析，而且里面没有会把 ExtendScript 咬死的东西
  const m = /var DATA = (\{[\s\S]*?\n\});\n/.exec(jsx);
  ok(!!m, "jsx 内嵌 var DATA = {...}");
  let data = null;
  try { data = m ? JSON.parse(m[1]) : null; } catch { data = null; }
  ok(!!data && data.comp.fps === meta.fps && data.captions.length === meta.lines.length, "内嵌 DATA 是合法 JSON 且与 handoff 同源");
  const code = jsx.slice(jsx.indexOf("\n(function ()"));
  ok(!/=>/.test(code), "代码段没有箭头函数（ES3）");
  ok(!/\b(const|let)\s+[A-Za-z_$]/.test(code), "代码段没有 const/let（ES3）");
  ok(/addComp\(/.test(code) && /markerProperty/.test(code) && /addText\(/.test(code), "建合成 / 标记 / 文本层都在");
  ok(/^# AE 桥接器/.test(readme), "README 头部");
  ok(meta.bpm == null || readme.includes(`bpm = ${meta.bpm}`), `README 正确打印 bpm（${meta.bpm}）`);
  ok(handoff.plate != null || readme.includes("没有"), "无 plate 时 README 讲清楚");
}

section("Blender 桥接器");
{
  const meta = collectBridgeMeta("paperfold", { root: ROOT });
  const { handoff, py, readme } = buildBlenderHandoff(meta, { root: ROOT });
  ok(handoff.schema === "anim.blender-handoff/1", "schema = anim.blender-handoff/1");
  ok(handoff.comp.frames === meta.frames && handoff.comp.fps === meta.fps, "comp 时长/帧率");
  ok(handoff.audio && handoff.audio.source.endsWith(".mp3"), `音轨 ${handoff.audio?.source}`);
  ok(py.includes('DATA = json.loads(r"""') && py.includes("timeline_markers.new") && py.includes("sequence_editor_create"), "Python 脚本骨架");
  ok(py.includes("getattr(editor, \"strips\", None)") && py.includes("getattr(editor, \"sequences\", None)"), "VSE strips/sequences 两代都试");
  ok(/^# Blender 桥接器/.test(readme), "README 头部");
  const tmp = mkdtempSync(path.join(os.tmpdir(), "anim-bridge-"));
  try {
    const pyFile = path.join(tmp, "build_scene.py");
    writeFileSync(pyFile, py, "utf8");
    let pyOk = false, pyErr = "";
    try {
      execFileSync("python", ["-m", "py_compile", pyFile], { stdio: "pipe" });
      pyOk = true;
    } catch (e) {
      pyErr = String(e?.code ?? e?.message ?? e).split("\n")[0];
    }
    if (pyOk) ok(true, "py_compile 通过");
    else if (/ENOENT|EPERM|EACCES|not recognized|找不到/.test(pyErr)) console.log(`· 宿主没有 python 或沙箱不许 spawn（${pyErr}），跳过 py_compile`);
    else ok(false, `py_compile 失败：${pyErr}`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

section("plate 解析");
{
  const meta = collectBridgeMeta("paperfold", { root: ROOT });
  const tmp = mkdtempSync(path.join(os.tmpdir(), "anim-plate-"));
  try {
    const vid = path.join(tmp, "clip.mp4");
    writeFileSync(vid, "");
    const pv = resolvePlate(meta, vid, ROOT);
    ok(pv && pv.kind === "video" && pv.source.endsWith("clip.mp4"), "视频文件 → video");
    ok(pv.path.includes("/") && !pv.path.includes("\\"), "jsx 里的路径是 posix 形态");

    const seq = path.join(tmp, "frames");
    mkdirSync(seq);
    writeFileSync(path.join(seq, "frames.json"), JSON.stringify({ count: 2, fps: 30, width: 1920, height: 1080 }));
    writeFileSync(path.join(seq, "frame_0001.png"), "");
    writeFileSync(path.join(seq, "frame_0002.png"), "");
    const ps = resolvePlate(meta, seq, ROOT);
    ok(ps && ps.kind === "sequence" && ps.fps === 30 && ps.frames === 2 && ps.path.endsWith("frame_0001.png"), "帧序列目录 → sequence（取到第一帧与 fps）");

    const { jsx } = buildAeHandoff(meta, { root: ROOT, plateArg: seq });
    ok(jsx.includes("io.sequence = true") && jsx.includes("frame_0001.png"), "sequence plate 写进 jsx 且带 io.sequence");
    const st = runJsxStub(jsx);
    ok(st.imported.length === 1 && st.imported[0].sequence === true && st.otherLayers.length === 1, "桩环境：导入帧序列并加了一层 plate");

    let threw = false;
    try { buildAeHandoff(meta, { root: ROOT, plateArg: path.join(tmp, "missing.mp4") }); } catch { threw = true; }
    ok(threw, "显式 --plate 不存在 → 抛错");

    let threw2 = false;
    try { buildBlenderHandoff(meta, { root: ROOT, audioArg: path.join(tmp, "missing.mp3") }); } catch { threw2 = true; }
    ok(threw2, "显式 --audio 不存在 → 抛错");

    const bad = path.join(tmp, "note.txt");
    writeFileSync(bad, "");
    let threw3 = false;
    try { resolvePlate(meta, bad, ROOT); } catch { threw3 = true; }
    ok(threw3, "非视频/非序列目录的 --plate → 抛错");
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

section("AE jsx 桩环境实跑（不验证 AE 真机，只验证脚本逻辑分支）");
{
  const meta = collectBridgeMeta("paperfold", { root: ROOT });
  const { handoff, jsx } = buildAeHandoff(meta, { root: ROOT });
  const st = runJsxStub(jsx);
  ok(st.alerts.length === 0, "无 alert（脚本没有抛异常）");
  ok(!!st.compArgs && st.compArgs.name === "paperfold" && st.compArgs.fps === meta.fps && st.compArgs.dur === meta.duration, "addComp 参数正确");
  ok(st.markers.length === handoff.segments.length + handoff.beats.times.length, `marker 数 ${st.markers.length} = 段 ${handoff.segments.length} + 拍点 ${handoff.beats.times.length}`);
  ok(st.textLayers.length === handoff.captions.length, `文本层 ${st.textLayers.length} = 旁白句 ${handoff.captions.length}`);
  const first = st.textLayers[0];
  ok(!!first && first._doc.text === handoff.captions[0].text && first.inPoint === handoff.captions[0].start
    && Math.abs(first.outPoint - handoff.captions[0].end) < 1e-9, "第一句的文本 / inPoint / outPoint");
  ok(!!first && first._doc.fontSize > 0 && Array.isArray(first._pos) && first._pos.length === 2, "字号与位置都写了");
  ok(st.undo === 2, "undo 组开合各一次");
}

section("AE 标记同刻冲突（拍点落在段起点）");
{
  const fake = {
    task: "coincide", title: "coincide", width: 1920, height: 1080, fps: 30, duration: 12, frames: 360,
    segments: [{ id: "intro", start: 0, end: 1 }, { id: "hit", start: 1.0, end: 4 }],
    lines: [], beats: [1.0, 2.0], beatsTruncated: false, bpm: 120,
    audio: {}, mainAudio: null, media: { plate: null }, sources: {}, root: ROOT,
  };
  const { handoff, jsx } = buildAeHandoff(fake);
  const st = runJsxStub(jsx);
  ok(st.alerts.length === 0, "冲突用例没有 alert");
  ok(st.markers.length === 3, `段 2 + 拍点 2 有 1 个同刻冲突 → 合并后 ${st.markers.length} 个标记`);
  const at1 = st.markers.filter((m) => Math.abs(m.t - 1) < 1e-9);
  ok(at1.length === 1, "1.0s 只有一个合成标记（桩模拟覆盖）");
  ok(!!at1[0] && at1[0].label.includes("hit") && at1[0].label.includes("beat 1"), `同刻标记合并了段与拍点：${at1[0]?.label}`);
  ok(!!at1[0] && at1[0].duration === 3, `段长保留：${at1[0]?.duration}`);
  const at0 = st.markers.find((m) => m.t === 0);
  ok(!!at0 && at0.label === "intro" && at0.duration === 1, "未冲突的段标记不变");
  const at2 = st.markers.find((m) => Math.abs(m.t - 2) < 1e-9);
  ok(!!at2 && at2.label === "beat 2", "未冲突的拍点标记不变");
  ok(handoff.beats.times.length === 2 && handoff.segments.length === 2, "handoff 仍保留原始段表与拍点表");
}

section("缺失时长 / 纯生成");
{
  const bare = {
    task: "x", title: "x", width: 1920, height: 1080, fps: 30, duration: null, frames: null,
    segments: [], lines: [], beats: [], beatsTruncated: false, bpm: null,
    audio: {}, mainAudio: null, media: { plate: null }, sources: {}, root: ROOT,
  };
  let a = false, b = false;
  try { buildAeHandoff(bare); } catch { a = true; }
  try { buildBlenderHandoff(bare); } catch { b = true; }
  ok(a && b, "时长缺失时两个桥都抛错（不编默认时长）");

  const fake = { ...bare, duration: 12, frames: 360, segments: [{ id: "s1", start: 0, end: 12 }], lines: [{ id: "l1", text: "测试", start: 1, end: 2 }], beats: [0.5, 1.5], beatsTruncated: true, bpm: 120 };
  const fr = buildAeHandoff(fake);
  ok(fr.handoff.comp.frames === 360 && fr.jsx.includes("测试"), "无 plate 也能出 handoff 与 jsx");
  ok(fr.readme.includes("bpm = 120"), "AE README 从 handoff.beats.bpm 读取 bpm");
  const bl = buildBlenderHandoff(fake, { outDir: "out/custom/blender" });
  ok(bl.handoff.audio === null && bl.py.includes('"frames": 360'), "无音轨也能出 Blender 脚本");
  ok(bl.readme.includes("out/custom/blender/build_scene.py"), "Blender README 反映自定义 outDir");
  ok(bl.py.includes("frame=max(1, 1 + int(round(float(b) * fps)))"), "Blender 拍点 marker 钳位到 ≥1 帧");
  const noBeats = buildAeHandoff(fake, { includeBeats: false });
  ok(noBeats.handoff.beats.times.length === 0 && noBeats.handoff.beats.truncated === false, "AE --no-beats 清空拍点并清零 truncated");
  const blNoBeats = buildBlenderHandoff(fake, { includeBeats: false });
  ok(blNoBeats.handoff.beats.times.length === 0 && blNoBeats.handoff.beats.truncated === false, "Blender --no-beats 清空拍点并清零 truncated");

  // bpm 网格超过 400 拍时必须正确标记 beatsTruncated = true
  const tmpRoot = mkdtempSync(path.join(os.tmpdir(), "anim-meta-grid-"));
  try {
    mkdirSync(path.join(tmpRoot, "tasks", "longgrid", "audio"), { recursive: true });
    writeFileSync(path.join(tmpRoot, "tasks", "longgrid", "task.config.mjs"), "export default { title: 'long', width: 1920, height: 1080, fps: 30 };\n");
    writeFileSync(path.join(tmpRoot, "tasks", "longgrid", "audio", "timing.json"), JSON.stringify({ total: 300, bpm: 120, scenes: [{ id: "s1", start: 0, slot: 300 }] }));
    const gm = collectBridgeMeta("longgrid", { root: tmpRoot });
    ok(gm.beats.length === 400 && gm.beatsTruncated === true, "bpm 推网格超 400 拍时截断到 400 并置 beatsTruncated=true");
  } finally { rmSync(tmpRoot, { recursive: true, force: true }); }
}

console.log(`\n${fail ? `✗ ${fail} 项失败` : `✓ ${pass} 项全部通过`}（共 ${pass + fail} 项）`);
process.exit(fail ? 1 : 0);
