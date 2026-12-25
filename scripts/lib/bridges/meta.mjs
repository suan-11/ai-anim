// @ts-check
/**
 * 桥接器共用的**离线元数据**收集（不开浏览器、不改渲染路径、不写任何任务文件）。
 *
 * 两个可选导出桥（`anim ae` / `anim blender`）只需要「这个任务是什么样」：
 * 尺寸/帧率/时长、段边界、旁白句表、拍点、可用的音轨与成片 plate。
 * 全部从磁盘上已经存在的东西读：`task.config.mjs`（静态解析）、`audio/timing.json`、
 * `audio/narration.json`、`audio/*.analysis.json`、`out/<task>/<task>.mp4`。
 *
 * 拿不到的东西如实留空（`null` / `[]`），不编默认时长 —— 编了会让外部的工程创建在错误时长上。
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { ROOT, finalVideo } from "../cli/paths.mjs";
import { parseTaskMeta } from "../../cmd/tasks.mjs";

const MEDIA_RE = /\.(mp3|wav|m4a|flac|ogg)$/i;
const MAX_BEATS = 400;

/** 仓库相对 posix 路径。 */
function relPosix(root, abs) {
  return path.relative(root, abs).split(path.sep).join("/");
}

function readJson(file) {
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return null; }
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function round3(v) { return Math.round(v * 1000) / 1000; }

/**
 * @param {string} task
 * @param {{ root?: string }} [opts]
 */
function collectBridgeMeta(task, { root = ROOT } = {}) {
  const dir = path.join(root, "tasks", task);
  const cfgFile = path.join(dir, "task.config.mjs");
  if (!existsSync(cfgFile)) throw new Error(`没有任务 "${task}"（缺 tasks/${task}/task.config.mjs）`);
  const cfgText = readFileSync(cfgFile, "utf8");

  const scenesDir = path.join(dir, "scenes");
  const sceneCount = existsSync(scenesDir)
    ? readdirSync(scenesDir).filter((f) => f.endsWith(".js")).length : 0;

  const audioDir = path.join(dir, "audio");
  const audioFiles = existsSync(audioDir)
    ? readdirSync(audioDir).filter((f) => MEDIA_RE.test(f)).sort() : [];

  const timing = readJson(path.join(audioDir, "timing.json"));
  const timingTotal = num(timing?.total);
  const config = parseTaskMeta({ id: task, cfgText, sceneCount, audio: audioFiles, timingTotal });

  const narration = readJson(path.join(audioDir, "narration.json"));
  /** @type {{ id: string, text: string, start: number, end: number }[]} */
  const lines = (Array.isArray(narration?.lines) ? narration.lines : [])
    .filter((l) => l && Number.isFinite(Number(l.start)) && String(l.text ?? "").trim() !== "")
    .map((l) => {
      const start = Number(l.start);
      const dur = num(l.dur) ?? 0;
      return { id: String(l.id ?? ""), text: String(l.text), start: round3(start), end: round3(start + Math.max(0, dur)) };
    });

  /** @type {{ id: string, start: number, end: number }[]} */
  const segments = (Array.isArray(timing?.scenes) ? timing.scenes : [])
    .filter((s) => s && Number.isFinite(Number(s.start)))
    .map((s) => {
      const start = Number(s.start);
      const len = num(s.slot) ?? num(s.dur) ?? 0;
      return { id: String(s.id ?? ""), start: round3(start), end: round3(start + Math.max(0, len)) };
    });

  // 拍点：任务自带 analysis.json 优先（analyze / music / bed 都会写），没有就由 timing 的 bpm/beat 推网格
  let analysis = null;
  let analysisFile = null;
  if (existsSync(audioDir)) {
    for (const f of readdirSync(audioDir).filter((n) => n.endsWith(".analysis.json")).sort()) {
      const j = readJson(path.join(audioDir, f));
      if (j && Array.isArray(j.beats) && j.beats.length) { analysis = j; analysisFile = f; break; }
    }
  }

  // 时长：timing.total → 旁白末句 → 段末 → 源音频分析时长；都没有就是 null（不编）
  const ends = [timingTotal, lines.at(-1)?.end ?? null, segments.at(-1)?.end ?? null, num(analysis?.duration)];
  const durationRaw = ends.reduce((m, v) => (v != null && v > (m ?? 0) ? v : m), null);
  const duration = durationRaw != null ? round3(durationRaw) : null;

  let beats = (analysis?.beats ?? []).map(num).filter((b) => b != null);
  const bpm = num(timing?.bpm) ?? num(analysis?.bpm);
  let beatsTruncated = false;
  if (!beats.length) {
    const step = num(timing?.beat) ?? (bpm ? 60 / bpm : null);
    if (step && step > 0) {
      const end = duration ?? 0;
      for (let t = 0; t < end; t += step) {
        if (beats.length >= MAX_BEATS) { beatsTruncated = true; break; }
        beats.push(round3(t));
      }
    }
  } else if (beats.length > MAX_BEATS) {
    beatsTruncated = true;
    beats = beats.slice(0, MAX_BEATS);
  }

  /** 取第一条存在的音轨，返回仓库相对 posix 路径或 null */
  const pickAudio = (cands) => {
    for (const name of cands) {
      const abs = path.join(audioDir, name);
      if (audioFiles.includes(name) && statSync(abs).isFile()) return `tasks/${task}/audio/${name}`;
    }
    return null;
  };
  const audio = {
    mix: pickAudio([`${task}-mix.mp3`, `${task}-mix.wav`, "mix.mp3", "mix.wav"]),
    music: pickAudio(["music.mp3", "music.wav", "music.flac", "music.m4a", "bed.mp3", "bed.wav"]),
    vo: pickAudio([`${task}-vo.mp3`, `${task}-vo.wav`, "vo.mp3", "vo.wav"]),
  };
  let mainAudio = audio.mix ?? audio.music ?? audio.vo;
  if (!mainAudio && audioFiles.length) mainAudio = `tasks/${task}/audio/${audioFiles[0]}`;

  const fps = config.fps ?? 60;
  const plate = finalVideo(task, { root, onBoth: () => {} });

  return {
    task,
    root,
    title: config.title ?? task,
    width: config.width ?? 1920,
    height: config.height ?? 1080,
    fps,
    duration,
    frames: duration != null ? Math.max(1, Math.round(duration * fps)) : null,
    style: config.style ?? null,
    captions: !!config.captions,
    segments,
    lines,
    beats,
    beatsTruncated,
    bpm,
    audio,
    mainAudio,
    media: {
      plate: plate ? relPosix(root, path.resolve(root, plate)) : null,
    },
    sources: {
      timing: !!timing,
      narration: !!narration,
      analysis: analysisFile,
    },
  };
}

/** 把 CLI 传进来的一段路径（仓库相对或绝对）落成绝对路径 + 仓库相对路径。 */
function toAbsPath(root, p) {
  if (!p) return null;
  return path.resolve(root, p);
}

function relPosixFrom(root, abs) { return relPosix(root, abs); }

export { collectBridgeMeta, toAbsPath, relPosixFrom, round3, MAX_BEATS };
