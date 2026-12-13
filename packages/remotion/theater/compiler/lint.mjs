// @ts-check
/**
 * Static linter for Theater scripts: checks actors, poses, stages, anchors, assets, and SFX.
 * Zero React/DOM imports; safe to run in Node CLI in <0.1s.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { getStageLogic } from '../stages/registry.mjs';

function flattenEvents(events, out = []) {
  for (const ev of events ?? []) {
    if (!ev || typeof ev !== 'object') continue;
    if (ev.type === 'parallel' && Array.isArray(ev.events)) {
      flattenEvents(ev.events, out);
    } else {
      out.push(ev);
    }
  }
  return out;
}

/**
 * Validate a TheaterConfig and its compiled timeline.
 * @param {any} config
 * @param {any} compiled
 * @param {{ taskDir?: string, sfxDir?: string }} [opts]
 */
export function lintTheater(config, compiled, opts = {}) {
  const errors = [];
  const warnings = [];
  const cast = config?.cast ?? {};
  const stages = config?.stages ?? {};
  const flat = flattenEvents(config?.events ?? []);

  if (!config || config.engine !== 'theater') {
    errors.push('config.engine 必须为 "theater"');
  }
  if (Object.keys(stages).length === 0) {
    errors.push('config.stages 至少要声明一个舞台');
  }

  const usedPoses = new Set();

  for (let i = 0; i < flat.length; i++) {
    const ev = flat[i];
    const tag = `events[${i}] (${ev.type})`;

    // Check stage reference
    if (ev.type === 'scene' && (!ev.stage || !stages[ev.stage])) {
      errors.push(`${tag}: 引用了未声明的舞台 "${ev.stage}"`);
    }

    // Check actor reference
    if (ev.actor && !cast[ev.actor]) {
      errors.push(`${tag}: 引用了未声明的角色 "${ev.actor}"`);
    }

    // Check pose reference
    if (ev.actor && cast[ev.actor]) {
      const poseId = ev.pose ?? cast[ev.actor].defaultPose;
      if (poseId) {
        usedPoses.add(`${ev.actor}:${poseId}`);
        if (!cast[ev.actor].poses?.[poseId]) {
          warnings.push(`${tag}: 角色 "${ev.actor}" 未在 poses 中声明差分 "${poseId}"（将降级为 SVG 占位）`);
        }
      }
    }

    // Check overly long single bubble text
    if (ev.type === 'say' && typeof ev.text === 'string' && [...ev.text].length > 90) {
      warnings.push(`${tag}: 单句气泡超过 90 字（${[...ev.text].length} 字），建议拆句以保证可读性`);
    }
  }

  // Check named camera anchors against resolved stage logic
  for (const b of compiled?.beats ?? []) {
    const act = b.action;
    const list = act.type === 'parallel' ? (act.events ?? []) : [act];
    for (const ev of list) {
      if (ev.type === 'camera.focus' && ev.anchor) {
        const sid = b.state.activeStageId;
        const spec = sid ? stages[sid] : null;
        if (spec) {
          const logic = getStageLogic(spec.kind ?? 'custom');
          const resolved = logic.resolveAnchor(b.state.stageStates[sid], ev.anchor, {
            width: compiled.width,
            height: compiled.height,
          });
          if (!resolved) {
            warnings.push(`beat ${b.id}: 镜头焦点锚点 "${ev.anchor}" 在舞台 "${sid}" (${spec.kind}) 上未解析到坐标，将回退全屏视角`);
          }
        }
      }
    }
  }

  // Optional disk existence checks for sprites, bgm, and shared SFX
  if (opts.taskDir) {
    for (const key of usedPoses) {
      const [actorId, poseId] = key.split(':');
      const rel = cast[actorId]?.poses?.[poseId];
      if (rel) {
        const abs = path.resolve(opts.taskDir, rel);
        if (!existsSync(abs)) {
          warnings.push(`角色 "${actorId}" 的立绘差分 "${poseId}" 文件不存在：${rel}（渲染期自动降级 SVG 占位）`);
        }
      }
    }
    if (config?.bgm?.src) {
      const absBgm = path.resolve(opts.taskDir, config.bgm.src);
      if (!existsSync(absBgm)) {
        warnings.push(`BGM 文件不存在：${config.bgm.src}`);
      }
    }
  }

  if (opts.sfxDir) {
    const checked = new Set();
    for (const ev of compiled?.sfxEvents ?? []) {
      if (checked.has(ev.id)) continue;
      checked.add(ev.id);
      const candidates = [
        path.join(opts.sfxDir, `${ev.id}.wav`),
        path.join(opts.sfxDir, `${ev.id}.mp3`),
        path.join(opts.sfxDir, `${ev.id}.ogg`),
      ];
      const taskSfx = opts.taskDir
        ? [
            path.join(opts.taskDir, 'audio', 'sfx', `${ev.id}.wav`),
            path.join(opts.taskDir, 'audio', 'sfx', `${ev.id}.mp3`),
          ]
        : [];
      if (![...candidates, ...taskSfx].some((p) => existsSync(p))) {
        warnings.push(`音效 "${ev.id}" 在共享库与任务目录均未找到（播放时静默跳过）`);
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}
