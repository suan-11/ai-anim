// @ts-check
/**
 * scripts/lib/brief-lint.mjs —— 结构化分镜 `brief.mjs` 的纯函数校验。
 *
 * 为什么要有它：把"写一段好看的形容词交差"改成必须在动笔写代码前想清楚的几何事实
 * （主体、隐喻、三层运动、高光时刻、状态差、接力物、标注级文字、主角段手写）。
 */

export const BANNED_ADJECTIVES = [
  '高级', '大气', '简洁', '科技感', '酷炫', '精致', '现代', '炫酷', '震撼', '专业', '美观', '动感',
];

export const VALID_ROLES = new Set(['hook', 'mechanism', 'data', 'compare', 'close', 'bridge']);
export const CUSTOM_REQUIRED_ROLES = new Set(['hook', 'mechanism', 'close']);
export const MAX_TEMPLATE_RATIO = 0.4;
export const MAX_SAME_SHOT = 2;
export const MAX_ONSCREEN_CHARS = 18;

const isPlaceholder = (v) => typeof v === 'string' && v.includes('<填>');
const isBlankStr = (v) => typeof v !== 'string' || !v.trim() || isPlaceholder(v);
const isBlankPeakAt = (v) => {
  if (typeof v === 'number') return !Number.isFinite(v) || v < 0;
  return isBlankStr(v);
};

/** 找出文本命中的所有黑名单形容词（去重）。 */
export function findBannedAdjectives(text) {
  const s = String(text ?? '');
  return BANNED_ADJECTIVES.filter((w) => s.includes(w));
}

/**
 * 校验一份 `brief` 对象（纯函数）。
 * @param {any} brief
 * @param {{timeline?: any[]|null, cues?: {id:string, segment:string, at:number}[]|null, requireOpening?: boolean}} [context]
 * @returns {{
 *   errors: { code: string, seg: string|null, msg: string }[],
 *   warnings: { code: string, seg: string|null, msg: string }[],
 *   opening?: {status:string,events:{kind:string,segment:string,localTime:number,time:number|null,what:string}[]},
 *   stats: { totalSegs: number, customSegs: number, templateSegs: number, templateRatio: number, roles: Record<string, number> },
 * }}
 */
export function lintBrief(brief, context = {}) {
  /** @type {{ code: string, seg: string|null, msg: string }[]} */
  const errors = [];
  /** @type {{ code: string, seg: string|null, msg: string }[]} */
  const warnings = [];
  const err = (code, seg, msg) => errors.push({ code, seg, msg });
  const warn = (code, seg, msg) => warnings.push({ code, seg, msg });

  if (!brief || typeof brief !== 'object') {
    err('BRIEF-EMPTY', null, 'brief.mjs 必须默认导出一个对象');
    return { errors, warnings, stats: { totalSegs: 0, customSegs: 0, templateSegs: 0, templateRatio: 0, roles: {} } };
  }

  // 1. 顶层必填字段
  if (isBlankStr(brief.logline)) err('BRIEF-EMPTY', null, '缺少 logline（一句话立意），或仍包含未填占位符');
  else if ([...brief.logline.trim()].length > 30) {
    warn('BRIEF-LOGLINE-LEN', null, `logline 有 ${[...brief.logline.trim()].length} 字（建议 ≤30 字，观众看完能复述）`);
  }

  if (isBlankStr(brief.audience)) err('BRIEF-EMPTY', null, '缺少 audience（目标观众），或仍包含未填占位符');
  if (typeof brief.duration !== 'number' || !Number.isFinite(brief.duration) || brief.duration <= 0) {
    err('BRIEF-EMPTY', null, 'duration 必须是 > 0 的有限秒数');
  }

  // style
  const st = brief.style;
  if (!st || typeof st !== 'object') {
    err('BRIEF-EMPTY', null, '缺少 style 对象（{ name, signals, flipped }）');
  } else {
    if (isBlankStr(st.name)) err('BRIEF-EMPTY', null, 'style.name 未填写');
    if (!Array.isArray(st.signals) || !st.signals.length || st.signals.some(isBlankStr)) {
      err('BRIEF-EMPTY', null, 'style.signals 必须是非空数组，且不能含空项或 <填>（STYLE.md §3.2 辨识信号）');
    }
    if (!Array.isArray(st.flipped) || !st.flipped.length || st.flipped.some(isBlankStr)) {
      err('BRIEF-EMPTY', null, 'style.flipped 必须是非空数组，且不能含空项或 <填>（写明翻掉哪几条俗套）');
    }
  }

  // world
  const wd = brief.world;
  if (!wd || typeof wd !== 'object') {
    err('BRIEF-EMPTY', null, '缺少 world 对象（{ background, camera, motif }）');
  } else {
    for (const k of ['background', 'camera', 'motif']) {
      if (isBlankStr(wd[k])) err('BRIEF-EMPTY', null, `world.${k} 未填写`);
    }
  }

  // antiList
  if (!Array.isArray(brief.antiList) || brief.antiList.filter((x) => !isBlankStr(x)).length < 3) {
    err('BRIEF-ANTILIST', null, 'antiList 至少需要 3 条有效项（明确这支片子不要什么）');
  }

  // segments
  const segs = Array.isArray(brief.segments) ? brief.segments : [];
  if (!segs.length) {
    err('BRIEF-EMPTY', null, 'segments 不能为空');
    return { errors, warnings, stats: { totalSegs: 0, customSegs: 0, templateSegs: 0, templateRatio: 0, roles: {} } };
  }

  let customSegs = 0;
  let templateSegs = 0;
  /** @type {Record<string, number>} */
  const roles = {};
  /** @type {Record<string, number>} */
  const shotCounts = {};

  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const segLabel = !isBlankStr(s?.id) ? s.id.trim() : `#${i + 1}`;
    if (!s || typeof s !== 'object') {
      err('BRIEF-EMPTY', segLabel, '分段必须是对象');
      continue;
    }

    if (isBlankStr(s.id)) err('BRIEF-EMPTY', segLabel, '缺少段 id');

    if (!VALID_ROLES.has(s.role)) {
      err('BRIEF-ROLE', segLabel, `role "${s.role}" 不合法；可选：${[...VALID_ROLES].join(' | ')}`);
    } else {
      roles[s.role] = (roles[s.role] ?? 0) + 1;
    }

    if (isBlankStr(s.hero)) err('BRIEF-EMPTY', segLabel, '缺少 hero（具体视觉主角名词）');
    if (isBlankStr(s.metaphor)) err('BRIEF-EMPTY', segLabel, '缺少 metaphor（概念翻译成什么画面）');
    if (isBlankStr(s.stateDiff)) err('BRIEF-EMPTY', segLabel, '缺少 stateDiff（这一段的状态变化）');

    if (!s.motion || typeof s.motion !== 'object') {
      err('BRIEF-EMPTY', segLabel, '缺少 motion 对象（{ primary, secondary, ambient }）');
    } else {
      for (const mk of ['primary', 'secondary', 'ambient']) {
        if (isBlankStr(s.motion[mk])) err('BRIEF-EMPTY', segLabel, `motion.${mk} 未填写（三层运动缺一不可）`);
      }
    }

    if (!s.peak || typeof s.peak !== 'object') {
      err('BRIEF-EMPTY', segLabel, '缺少 peak 对象（{ at, what }）');
    } else {
      if (isBlankPeakAt(s.peak.at)) err('BRIEF-EMPTY', segLabel, 'peak.at 未填写（应给出对齐的 cue-id 或秒数）');
      if (isBlankStr(s.peak.what)) err('BRIEF-EMPTY', segLabel, 'peak.what 未填写（这一段唯一的高光揭晓是什么）');
    }

    // 除最后一段外，必须有接力物 relayTo
    if (i < segs.length - 1 && isBlankStr(s.relayTo)) {
      err('BRIEF-RELAY', segLabel, '除最后一段外，relayTo 不能为空（写明哪个对象活到下一镜）');
    }

    // onscreen 标注检查
    if (!Array.isArray(s.onscreen)) {
      err('BRIEF-EMPTY', segLabel, '缺少 onscreen 数组（无画面文字可写 []）');
    } else {
      for (const txt of s.onscreen) {
        if (isBlankStr(txt)) {
          err('BRIEF-EMPTY', segLabel, 'onscreen 里不能有空项或 <填>');
        } else {
          const len = [...txt.trim()].length;
          if (len > MAX_ONSCREEN_CHARS) {
            err('BRIEF-ONSCREEN-LEN', segLabel, `onscreen 标注「${txt.trim()}」有 ${len} 字（超过 ${MAX_ONSCREEN_CHARS} 字，句子请交给旁白与字幕）`);
          }
        }
      }
    }

    // 形容词黑名单
    const adjChecks = [
      ['hero', s.hero],
      ['metaphor', s.metaphor],
      ['motion.primary', s.motion?.primary],
      ['motion.secondary', s.motion?.secondary],
      ['motion.ambient', s.motion?.ambient],
    ];
    for (const [field, val] of adjChecks) {
      if (typeof val !== 'string') continue;
      const hits = findBannedAdjectives(val);
      if (hits.length) {
        err('BRIEF-ADJECTIVE', segLabel, `${field} 含禁用的空泛形容词「${hits.join('、')}」—— 请改写为具体几何或数值描述（CRAFT.md §1–§4）`);
      }
    }

    // build 检查
    if (s.build === 'custom') {
      customSegs++;
    } else if (s.build && typeof s.build === 'object' && !Array.isArray(s.build)) {
      templateSegs++;
      if (isBlankStr(s.build.shot) || isBlankStr(s.build.why)) {
        err('BRIEF-BUILD', segLabel, '使用模板时 build 必须写清 { shot, why }，且不能为空');
      } else {
        const sh = s.build.shot.trim();
        shotCounts[sh] = (shotCounts[sh] ?? 0) + 1;
      }
    } else {
      err('BRIEF-BUILD', segLabel, 'build 必须是 "custom" 或 { shot, why }');
    }

    if (CUSTOM_REQUIRED_ROLES.has(s.role) && s.build !== 'custom') {
      err('BRIEF-CUSTOM-REQUIRED', segLabel, `role="${s.role}" 属于主角段，build 必须为 "custom"（严禁套模板）`);
    }
  }

  // 跨段检查
  if (!roles.hook) err('BRIEF-NO-HOOK', null, 'segments 中至少要有一段 role="hook"');
  if (!roles.close) err('BRIEF-NO-CLOSE', null, 'segments 中至少要有一段 role="close"');
  const timing = lintBriefTiming(brief, context);
  errors.push(...timing.errors);
  warnings.push(...timing.warnings);

  const templateRatio = segs.length ? templateSegs / segs.length : 0;
  if (templateRatio > MAX_TEMPLATE_RATIO) {
    err('BRIEF-TEMPLATE-RATIO', null, `纯模板段占比 ${(templateRatio * 100).toFixed(0)}%（${templateSegs}/${segs.length}），超过上限 ${MAX_TEMPLATE_RATIO * 100}%`);
  }
  for (const [sh, cnt] of Object.entries(shotCounts)) {
    if (cnt > MAX_SAME_SHOT) {
      err('BRIEF-TEMPLATE-DUP', null, `模板 "${sh}" 出现了 ${cnt} 次（同一模板最多 ${MAX_SAME_SHOT} 次）`);
    }
  }

  return {
    errors,
    warnings,
    opening: timing.opening,
    stats: {
      totalSegs: segs.length,
      customSegs,
      templateSegs,
      templateRatio,
      roles,
    },
  };
}

/**
 * 时间只接受段内有限秒数或精确 cue-id，不从自由文本里猜数字。
 * 缺上下文与验证通过分开：写分镜时可以尚未生成配音；交付 requireOpening 会关闭这个缺口。
 */
function lintBriefTiming(brief, context) {
  const errors = [], warnings = [];
  const err = (code, seg, msg) => errors.push({ code, seg, msg });
  const warn = (code, seg, msg) => warnings.push({ code, seg, msg });
  const unverified = context.requireOpening ? err : warn;
  const segs = brief.segments.filter((s) => s && typeof s === 'object');
  const ids = new Set();
  for (const s of segs) {
    if (ids.has(s.id)) err('BRIEF-ID-DUP', s.id, `分段 id "${s.id}" 重复，cue 与画面不能唯一对应`);
    ids.add(s.id);
    if (s.at != null && (typeof s.at !== 'number' || !Number.isFinite(s.at) || s.at < 0)) {
      err('BRIEF-TIME', s.id, 'at 必须是非负有限的整片秒数');
    }
    if (s.dur != null && (typeof s.dur !== 'number' || !Number.isFinite(s.dur) || s.dur <= 0)) {
      err('BRIEF-TIME', s.id, 'dur 必须是正的有限秒数');
    }
  }
  const hook = segs.find((s) => s.role === 'hook');
  if (hook && segs[0] !== hook) err('BRIEF-HOOK-FIRST', hook.id, '开场 hook 必须是 segments 第一段，后置钩子不能代替开头');
  if (hook?.at != null && hook.at !== 0) err('BRIEF-HOOK-START', hook.id, '开场 hook 的 at 必须为 0，不能在片头之后才开始');
  for (let i = 1; i < segs.length; i++) {
    if (Number.isFinite(segs[i].at) && Number.isFinite(segs[i - 1].at) && segs[i].at < segs[i - 1].at) {
      err('BRIEF-TIMELINE-ORDER', segs[i].id, 'segments 的 at 必须按实际播放顺序递增');
    }
  }

  const suppliedTimeline = Array.isArray(context.timeline) && context.timeline.length > 0;
  const rows = suppliedTimeline ? context.timeline : segs;
  const timeline = new Map();
  let lastStart = -Infinity;
  for (const s of rows) {
    if (!s || typeof s !== 'object') { err('BRIEF-TIME', null, '实际时间线分段必须是对象'); continue; }
    const start = s.start ?? s.startSec ?? s.at;
    const end = s.end ?? s.endSec ?? (Number.isFinite(start) && Number.isFinite(s.dur) ? start + s.dur : undefined);
    if (suppliedTimeline && (!Number.isFinite(start) || start < 0 || !Number.isFinite(end) || end <= start)) {
      err('BRIEF-TIME', s.id, '已解析时间线必须给出有效的 start/end 秒区间');
    }
    if (suppliedTimeline && timeline.has(s.id)) err('BRIEF-ID-DUP', s.id, '实际时间线包含重复 id，无法唯一绑定分镜');
    if (Number.isFinite(start) && start < lastStart) err('BRIEF-TIMELINE-ORDER', s.id, '实际时间线未按 start 排序');
    if (Number.isFinite(start)) lastStart = start;
    timeline.set(s.id, { start, duration: Number.isFinite(end) && Number.isFinite(start) ? end - start : s.dur });
  }
  if (suppliedTimeline) {
    const first = context.timeline[0] ?? {};
    if (hook && (first.id !== hook.id || (first.start ?? first.startSec) !== 0)) {
      err('BRIEF-HOOK-START', hook.id, '实际播放时间线必须由 hook 在 0 秒开始，不能有前置标题或空档');
    }
    const actualOrder = context.timeline.map((s) => s?.id).filter((id) => ids.has(id));
    const expectedOrder = segs.map((s) => s.id).filter((id) => timeline.has(id));
    if (actualOrder.some((id, i) => id !== expectedOrder[i])) err('BRIEF-TIMELINE-ORDER', null, '分镜段顺序与实际播放时间线不一致');
    for (const s of segs) if (!timeline.has(s.id)) err('BRIEF-SEGMENT-MISSING', s.id, '分镜段在实际播放时间线中不存在');
  }

  const cuesKnown = Array.isArray(context.cues);
  const cues = cuesKnown ? context.cues : [];
  const unresolvedBounds = new Set();
  function resolveAt(at, segment, label) {
    let local = null;
    if (typeof at === 'number') {
      if (!Number.isFinite(at) || at < 0) { err('BRIEF-TIME', segment, `${label}.at 必须是非负有限秒数`); return null; }
      local = at;
    } else if (!isBlankStr(at)) {
      if (!cuesKnown) { unverified('BRIEF-CUE-UNVERIFIED', segment, `${label}.at="${at}" 尚无 cue 表可验证（先生成配音时间表，或先用段内秒数）`); return null; }
      const matches = cues.filter((c) => c.id === at && c.segment === segment);
      if (!matches.length) {
        const elsewhere = cues.some((c) => c.id === at);
        err(elsewhere ? 'BRIEF-CUE-SEGMENT' : 'BRIEF-CUE-UNKNOWN', segment, elsewhere ? `${label}.at="${at}" 属于其他段` : `${label}.at 引用不存在的 cue "${at}"`);
        return null;
      }
      if (matches.length !== 1) { err('BRIEF-CUE-AMBIGUOUS', segment, `${label}.at="${at}" 在当前段不唯一`); return null; }
      local = matches[0].at;
      if (typeof local !== 'number' || !Number.isFinite(local) || local < 0) { err('BRIEF-TIME', segment, `${label} 对应 cue 的段内时刻无效`); return null; }
    } else return null;
    const row = timeline.get(segment);
    if (Number.isFinite(row?.duration)) {
      if (local >= row.duration) { err('BRIEF-TIME-RANGE', segment, `${label}.at=${local}s 超出本段 [0, ${row.duration})s`); return null; }
    } else if (!unresolvedBounds.has(segment)) {
      unresolvedBounds.add(segment);
      unverified('BRIEF-TIME-UNVERIFIED', segment, '尚无已解析时间线或 dur，未验证本段事件是否落在镜头内');
    }
    return { localTime: local, time: Number.isFinite(row?.start) ? row.start + local : (segment === hook?.id ? local : null) };
  }
  for (const s of segs) {
    if (s.peak && !isBlankPeakAt(s.peak.at)) resolveAt(s.peak.at, s.id, 'peak');
  }

  const opening = { status: 'missing', events: [] };
  const op = brief.opening;
  if (op == null) {
    (context.requireOpening ? err : warn)('BRIEF-OPENING-MISSING', hook?.id ?? null, '缺少 opening 首秒冲击/前三秒悬念/兑现位置契约；旧分镜保留兼容，不能据此宣称开头过线');
    return { errors, warnings, opening };
  }
  if (!op || typeof op !== 'object' || Array.isArray(op) || op.version !== 1) {
    err('BRIEF-OPENING', hook?.id ?? null, 'opening 必须是 version: 1 的对象');
    opening.status = 'invalid';
    return { errors, warnings, opening };
  }
  let unresolved = false;
  for (const [kind, deadline] of [['anomaly', 1], ['impact', 1], ['question', 3], ['promise', 3]]) {
    const ev = op[kind];
    if (!ev || typeof ev !== 'object' || Array.isArray(ev) || isBlankPeakAt(ev.at) || isBlankStr(ev.what)) {
      err('BRIEF-OPENING', hook?.id ?? null, `opening.${kind} 必须写 { at, what }（具体可见变化/观众问题/继续观看的收益）`);
      continue;
    }
    const resolved = resolveAt(ev.at, hook?.id, `opening.${kind}`);
    if (!resolved) { unresolved = true; continue; }
    if (resolved.time > deadline || (deadline === 3 && resolved.time >= 3)) err('BRIEF-OPENING-LATE', hook?.id ?? null, `opening.${kind} 在 ${resolved.time}s，必须在整片前 ${deadline}s 内建立（前三秒证据范围为[0,3)，不含3秒端点）`);
    opening.events.push({ kind, segment: hook?.id, ...resolved, what: ev.what });
  }
  const pay = op.payoff;
  if (!pay || typeof pay !== 'object' || isBlankStr(pay.segment) || !ids.has(pay.segment) || isBlankPeakAt(pay.at) || isBlankStr(pay.what)) {
    err('BRIEF-OPENING-PAYOFF', hook?.id ?? null, 'opening.payoff 必须写 { segment, at, what }，segment 要指向存在的分镜段');
  } else {
    const resolved = resolveAt(pay.at, pay.segment, 'opening.payoff');
    if (!resolved) unresolved = true;
    else {
      opening.events.push({ kind: 'payoff', segment: pay.segment, ...resolved, what: pay.what });
      const setup = opening.events.filter((e) => ['question', 'promise'].includes(e.kind));
      if (resolved.time != null && setup.some((e) => e.time != null && resolved.time <= e.time)) {
        err('BRIEF-OPENING-PAYOFF', pay.segment, 'payoff 必须发生在问题与观看承诺建立之后，不能先揭完答案再制造悬念');
      }
    }
  }
  opening.status = errors.length ? 'invalid' : (unresolved || unresolvedBounds.size || !suppliedTimeline ? 'unverified' : 'declared');
  return { errors, warnings, opening };
}
