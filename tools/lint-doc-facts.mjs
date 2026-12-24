#!/usr/bin/env node
// 文档事实核对：代码里的清单 <-> 文档里的清单。
//
// 为什么存在（2026-10-17 实测）：TIMELINE_KEYS 已经从 12 个变成 13 个（新增 `focus`），
// 而 CONFIG-ONLY.md 还写着"只有这 12 个"、键表里也没有 focus；AGENTS.md §3.2 同理。
// 后果不是排版问题 —— `focus` 是**版面守门的主体声明**，配置档任务照文档办事就不会写它，
// 于是"一屏只让观众看一件事"这条检查对最常见的出片路径**永远 skipped**。而 skipped 不等于通过。
//
// 只查"时间线字段"这一项：它是 new Set([...]) 硬编码、最好解析，出错代价也最大。
// 后处理参数表 / 模板参数表**故意不查** —— 那两张表格式一改就假阳性，
// 一个动不动误报的守门，两周后就没人看了（这条同样是实测结论）。
//
// 判据：
//   A. 每个"声明点"必须覆盖全部 TIMELINE_KEYS —— 漏一个键就报
//   B. 文档里"只有这 N 个"的 N 必须等于 KEYS.length —— 数字对不上就报
//   C. 找不到声明点 = warn（**不** exit 1）—— 允许文档重构，但要在输出里看得见
//
//   node tools/lint-doc-facts.mjs            # 查
//   node tools/lint-doc-facts.mjs --selftest # 内置用例（判据自检）
import fs from "node:fs";
import { DOC_GUARDS_ENABLED, runDocGuard } from "./lib/doc-guards.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** 从 src/timeline.js 取出时间线字段的真值（唯一事实源）。 */
export function readTimelineKeys(root = ROOT) {
  const src = fs.readFileSync(path.join(root, "src/timeline.js"), "utf8");
  const m = src.match(/TIMELINE_KEYS\s*=\s*new Set\(\[([\s\S]*?)\]\)/);
  if (!m) throw new Error("src/timeline.js 里找不到 TIMELINE_KEYS = new Set([...])");
  // 只取被单引号包住的标识符；注释里的中文与反引号不参与
  return [...m[1].matchAll(/'([A-Za-z][\w]*)'/g)].map((x) => x[1]);
}

/** 收集一个"声明块"：从锚点行开始，连同紧随其后的表格。空行不打断，遇到非表格正文就停。 */
export function collectBlock(lines, anchorIdx) {
  const out = [];
  let started = false;
  for (let i = anchorIdx; i < lines.length; i++) {
    const l = lines[i];
    if (l.trimStart().startsWith("|")) { started = true; out.push(l); continue; }
    if (i === anchorIdx) { out.push(l); continue; }   // 锚点行本身（可能不在表格里）
    if (l.trim() === "") continue;                     // 锚点与表格之间的空行
    break;
  }
  return out.join("\n");
}

/** 从 src/shots/index.js 静态解析 REGISTRY，取出真实可用镜头模板数（不含占位卡 placeholderShot）。 */
export function readShotTemplateCount(root = ROOT) {
  const src = fs.readFileSync(path.join(root, "src/shots/index.js"), "utf8");
  const m = src.match(/const\s+REGISTRY\s*=\s*\[([\s\S]*?)\]/);
  if (!m) throw new Error("src/shots/index.js 里找不到 const REGISTRY = [...]");
  const body = m[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  const names = [...body.matchAll(/\b([A-Za-z][\w]*Shot)\b/g)]
    .map((x) => x[1])
    .filter((n) => n !== "placeholderShot");
  return names.length;
}

export const TEMPLATE_COUNT_FILES = ["AGENTS.md", "docs/spec/STYLE.md", "docs/guides/CONFIG-ONLY.md"];

export const TEMPLATE_COUNT_RES = [
  /(\d+)\s*个(?:参数化|镜头)?模板/g,
  /模板只有这\s*(\d+)\s*个/g,
  /镜头模板（A 档，(\d+)\s*个）/g,
];

const HISTORICAL_BEFORE_RE = /(?:早期|原来|以前|最初|从\s*\d+\s*个变\s*|20\d{2}-\d{2}[^。；\n]{0,16})$/;

/** 找出非历史语境下与 expectedCount 不符的模板数声明。 */
export function findStaleTemplateCounts(text, expectedCount) {
  const stale = [];
  for (const re of TEMPLATE_COUNT_RES) {
    for (const m of text.matchAll(re)) {
      const idx = m.index ?? 0;
      const before = text.slice(Math.max(0, idx - 24), idx);
      const after = text.slice(idx + m[0].length, idx + m[0].length + 6);
      if (HISTORICAL_BEFORE_RE.test(before) || after.startsWith("时期")) continue;
      const n = Number(m[1]);
      if (n !== expectedCount) stale.push({ phrase: m[0], found: n });
    }
  }
  return stale;
}

export const ANTI_REGRESSION = [
  { file: "scripts/cmd/new.mjs", forbidden: "align 是逐字生效" },
  { file: "docs/guides/THREE.md", forbidden: "别加依赖" },
];

export function hasForbiddenPhrase(text, forbidden) {
  return text.includes(forbidden);
}

/** 文档里的"声明点"。锚点是**宽松**的：只要求那一行提到这件事，不要求固定句式。 */
export const SITES = [
  { file: "AGENTS.md", anchor: /\*\*时间线字段\*\*/, label: "AGENTS.md §3.2 的时间线字段" },
  { file: "docs/guides/CONFIG-ONLY.md", anchor: /属于时间线的键|时间线的键只有/, label: "CONFIG-ONLY.md 的键表" },
];

/**
 * B：数字声明。**只认这一个语境** —— 泛化的「那 N 个」会误吃「那 3 个面」「11 个模板」
 * （第一版就是这么误报的；一个会误报的守门等于没有）。
 */
export const NUM_RES = [
  /属于时间线的键只有这\s*(\d+)\s*个/g,
  /那\s*(\d+)\s*个键/g,
];

export function check(root = ROOT) {
  if (!DOC_GUARDS_ENABLED) {
    runDocGuard("lint-doc-facts 正式检查（整项）", () => {});
    return { ok: null, skipped: true, lines: [], warns: [] };
  }
  const keys = readTimelineKeys(root);
  const out = [];
  const warns = [];
  let ok = true;

  for (const site of SITES) {
    const p = path.join(root, site.file);
    if (!fs.existsSync(p)) { warns.push("找不到 " + site.file); continue; }
    const lines = fs.readFileSync(p, "utf8").split("\n");
    const idx = lines.findIndex((l) => site.anchor.test(l));
    if (idx < 0) { warns.push(site.file + "：找不到声明锚点 —— 文档改过结构？这一项**没判**"); continue; }
    const block = collectBlock(lines, idx);
    const missing = keys.filter((k) => !block.includes("`" + k + "`"));
    if (missing.length) {
      ok = false;
      out.push("✗ " + site.label + "：漏了 " + missing.map((m) => "`" + m + "`").join(" / ") + "（代码有 " + keys.length + " 个）");
    } else {
      out.push("✓ " + site.label + "：" + keys.length + "/" + keys.length + " 个键都在");
    }
  }

  // B：数字声明
  for (const site of SITES) {
    const p = path.join(root, site.file);
    if (!fs.existsSync(p)) continue;
    const text = fs.readFileSync(p, "utf8");
    for (const re of NUM_RES) for (const m of text.matchAll(re)) {
      const n = Number(m[1]);
      if (n !== keys.length) {
        ok = false;
        out.push("✗ " + site.file + "：写着「" + m[0] + "」，但代码里 TIMELINE_KEYS 是 " + keys.length + " 个");
      }
    }
  }

  // C：镜头模板数量一致性（非历史语境）
  const shotCount = readShotTemplateCount(root);
  for (const rel of TEMPLATE_COUNT_FILES) {
    const p = path.join(root, rel);
    if (!fs.existsSync(p)) { warns.push("找不到 " + rel); continue; }
    const text = fs.readFileSync(p, "utf8");
    const stale = findStaleTemplateCounts(text, shotCount);
    if (stale.length) {
      ok = false;
      const list = [...new Set(stale.map((s) => `「${s.phrase}」`))].join(" / ");
      out.push(`✗ ${rel}：写着 ${list}，但 src/shots/index.js 的镜头模板是 ${shotCount} 个`);
    } else {
      out.push(`✓ ${rel}：模板数声明与代码一致（${shotCount} 个）`);
    }
  }

  // D：防回退检查（已修复的误导文案不得再出现）
  for (const rule of ANTI_REGRESSION) {
    const p = path.join(root, rule.file);
    if (!fs.existsSync(p)) { warns.push("找不到 " + rule.file); continue; }
    const text = fs.readFileSync(p, "utf8");
    if (hasForbiddenPhrase(text, rule.forbidden)) {
      ok = false;
      out.push(`✗ ${rule.file}：出现已废除表述「${rule.forbidden}」`);
    } else {
      out.push(`✓ ${rule.file}：不含已废除表述「${rule.forbidden}」`);
    }
  }

  out.unshift("TIMELINE_KEYS = " + keys.length + " 个：" + keys.join(" ") + "；SHOTS = " + shotCount + " 个");
  return { ok, lines: out, warns };
}

// ── 自测：验证判据本身（不依赖仓库当前状态）────────────────────────────
function selftest() {
  const cases = [];
  const push = (name, cond) => cases.push([name, !!cond]);

  push("collectBlock 会带上紧跟的表格", (() => {
    const b = collectBlock(["声明：", "", "| a |", "| b |", "", "正文"], 0);
    return b.includes("| a |") && b.includes("| b |") && !b.includes("正文");
  })());
  push("collectBlock 遇到非表格正文就停", !collectBlock(["声明", "正文第一行", "继续"], 0).includes("继续"));
  push("认出「属于时间线的键只有这 13 个」", [..."属于时间线的键只有这 13 个".matchAll(NUM_RES[0])].map((m) => m[1])[0] === "13");
  push("认出「那 13 个键」", [..."因为它不属于那 13 个键".matchAll(NUM_RES[1])].map((m) => m[1])[0] === "13");
  push("不误吃「11 个模板」", [..."11 个模板一览".matchAll(NUM_RES[0])].length === 0);
  push("不误吃「那 3 个面」", [..."盒子只画朝镜头那 3 个面的棱".matchAll(NUM_RES[1])].length === 0);
  push("能解析出 TIMELINE_KEYS 且含 focus", (() => { const k = readTimelineKeys(); return k.includes("focus") && k.length >= 13; })());
  push("能静态解析出 SHOTS 模板数且 >= 29", readShotTemplateCount() >= 29);
  push("认出过期的「25 个模板」", findStaleTemplateCounts("配置档有 25 个模板可用", 29).length === 1);
  push("放行正确的「29 个参数化模板」", findStaleTemplateCounts("A 档镜头库有 29 个参数化模板", 29).length === 0);
  push("不误报历史括号「2026-10 从 8 个变 11 个」", findStaleTemplateCounts("（2026-10 从 8 个变 11 个）", 29).length === 0);
  push("不误报「早期 11 个模板时期」", findStaleTemplateCounts("因为早期 11 个模板时期每支片子都是副本", 29).length === 0);
  push("不误报「8 个老镜头模板」", findStaleTemplateCounts("8 个老镜头模板是冻结副本", 29).length === 0);
  push("防回退：能检出已废除表述", hasForbiddenPhrase("这里写着 别加依赖", "别加依赖") && !hasForbiddenPhrase("按画面需要选择", "别加依赖"));

  let bad = 0;
  for (const [n, v] of cases) { console.log((v ? "PASS  " : "FAIL  ") + n); if (!v) bad++; }
  console.log(bad ? "\n" + bad + " 项失败" : "\n✓ 全部通过（" + cases.length + " 项）");
  process.exit(bad ? 1 : 0);
}

if (process.argv[1]?.endsWith("lint-doc-facts.mjs")) {
  if (process.argv.includes("--selftest")) selftest();
  const { ok, skipped, lines, warns } = check(ROOT);
  if (skipped) process.exit(0);
  console.log(lines.join("\n"));
  for (const w of warns) console.log("⚠ " + w);
  if (!ok) {
    console.log("\n修法：把代码里新增/删掉的键同步到两处 —— AGENTS.md §3.2 的「时间线字段」格，和 docs/guides/CONFIG-ONLY.md 的键表与那个数字。");
    process.exit(1);
  }
  if (warns.length) console.log("\n（有 ⚠ 项没判 —— 没跑不等于通过）");
}
