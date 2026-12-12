// 封面 / 章节（BACKLOG 1-53）的离线回归 —— 纯 JS，不需要 GPU、不需要浏览器。
//
// 钉两件事：
//   §1 planChapters 的三条规则（首段必是 00:00 / 短段并进上一章 / 起点取段自己的 start）；
//   §2 formatChapterTime 的边界（0 / 59.9 / 60 / 3599 / 负数）。
//
//   node tools/test-cover-chapters.mjs
import assert from 'node:assert/strict';

const {
  planChapters, formatChapterTime,
  parseCoverFit, parseCoverFocus, parseCoverRatios, resolveCoverFrame, coverOutPath,
} = await import('../scripts/anim.mjs');

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '\n          → ' + detail : '')); }
};

const seg = (id, start, end) => ({ id, start, end });

console.log('封面 / 章节（scripts/anim.mjs 的纯函数）回归：');

/* ── §1 planChapters ─────────────────────────────────────────── */
console.log('\n§1 planChapters（章节规划）');
{
  const rows = planChapters([
    seg('hook', 0, 6), seg('body', 6, 14), seg('outro', 14, 18),
  ], 4);
  check('三段都够长 ⇒ 三段各成一章', rows.length === 3, JSON.stringify(rows));
  check('第一章起点是 0', rows[0].start === 0);
  check('章节名取段 id', rows.map((r) => r.name).join(',') === 'hook,body,outro');
  check('起点取段自己的 start（不是累加）', rows[1].start === 6 && rows[2].start === 14);
}
{
  const rows = planChapters([
    seg('hook', 0, 2), seg('main', 2, 12), seg('blip', 12, 13.5), seg('tail', 13.5, 20),
  ], 4);
  check('首段短（2s）也必须是 00:00 的入口', rows[0].name === 'hook' && rows[0].start === 0);
  check('短段(1.5s)不单独成章', !rows.some((r) => r.name === 'blip'), JSON.stringify(rows.map((r) => r.name)));
  check('短段的时长并进上一章（main 10s → 11.5s）', Math.abs(rows.find((r) => r.name === 'main').dur - 11.5) < 1e-9,
    JSON.stringify(rows));
  check('并进后后面那章的起点仍是它自己的 start', rows.find((r) => r.name === 'tail').start === 13.5);
}
{
  const rows = planChapters([seg('only', 3, 9)], 4);
  check('单段：起点被拉到 0（否则平台不认章节）', rows.length === 1 && rows[0].start === 0, JSON.stringify(rows));
}
{
  check('空段表 ⇒ 空章节（不是抛错）', planChapters([]).length === 0);
  check('非数组 ⇒ 空章节（容错）', planChapters(null).length === 0);
  check('minDur 可调：--min 0 时短段也成章', planChapters([seg('a', 0, 1), seg('b', 1, 2)], 0).length === 2);
}

/* ── §2 formatChapterTime ────────────────────────────────────── */
console.log('\n§2 formatChapterTime（mm:ss）');
check('0 → 00:00', formatChapterTime(0) === '00:00');
check('59.9 → 00:59（向下取整，平台惯例）', formatChapterTime(59.9) === '00:59');
check('60 → 01:00', formatChapterTime(60) === '01:00');
check('3599 → 59:59', formatChapterTime(3599) === '59:59');
check('负数夹到 00:00（不让 "-1:-1" 出现在章节里）', formatChapterTime(-3) === '00:00');
check('NaN 夹到 00:00', formatChapterTime(NaN) === '00:00');

/* ── §3 封面 4:3 原生支持（parseCoverRatios / resolveCoverFrame / coverOutPath）── */
console.log('\n§3 封面画幅与 4:3 B站首页规则');
{
  const both = parseCoverRatios(undefined, { srcW: 1920, srcH: 1080, hasOut: false });
  check('16:9 未传 --ratio 与 --out ⇒ 默认 both（native + 4:3）',
    both.length === 2 && both[0].kind === 'native' && both[1].label === '4:3',
    JSON.stringify(both));

  const already43 = parseCoverRatios(undefined, { srcW: 1440, srcH: 1080, hasOut: false });
  check('任务本身已是 4:3 ⇒ both 自动去重只出 1 张',
    already43.length === 1 && already43[0].kind === 'native',
    JSON.stringify(already43));

  const withOut = parseCoverRatios(undefined, { srcW: 1920, srcH: 1080, hasOut: true });
  check('显式传 --out 且未传 --ratio ⇒ 默认保持单文件 native 兼容',
    withOut.length === 1 && withOut[0].kind === 'native',
    JSON.stringify(withOut));

  const only43 = parseCoverRatios('4:3', { srcW: 1920, srcH: 1080, hasOut: false });
  check('--ratio 4:3 ⇒ 只出 4:3',
    only43.length === 1 && only43[0].label === '4:3' && only43[0].suffix === '_4x3',
    JSON.stringify(only43));

  const multi = parseCoverRatios('16:9,4:3,4:3', { srcW: 1920, srcH: 1080, hasOut: false });
  check('逗号多比例去重（16:9,4:3,4:3 ⇒ 2 项）',
    multi.length === 2 && multi[0].label === '16:9' && multi[1].label === '4:3',
    JSON.stringify(multi));

  let threw = false;
  try { parseCoverRatios('bad-ratio'); } catch { threw = true; }
  check('非法 --ratio 抛错', threw);

  let badFit = false;
  try { parseCoverFit('stretch'); } catch { badFit = true; }
  check('非法 --fit 抛错', badFit);

  check('parseCoverFocus 支持 left/center/right 与数值',
    parseCoverFocus('left') === 0 && parseCoverFocus('center') === 0.5 && parseCoverFocus('right') === 1 && parseCoverFocus('0.25') === 0.25);
  let badFocus = false;
  try { parseCoverFocus('1.5'); } catch { badFocus = true; }
  check('越界 --focus 抛错', badFocus);
}
{
  const cMid = resolveCoverFrame(1920, 1080, 4 / 3, { fit: 'cover', focus: 0.5 });
  check('16:9→4:3 cover center ⇒ 1440×1080 居中裁切 (sx=240)',
    cMid.outW === 1440 && cMid.outH === 1080 && cMid.sx === 240 && cMid.sw === 1440 && cMid.sh === 1080 && cMid.is4x3 === true,
    JSON.stringify(cMid));

  const cLeft = resolveCoverFrame(1920, 1080, 4 / 3, { fit: 'cover', focus: 0 });
  const cRight = resolveCoverFrame(1920, 1080, 4 / 3, { fit: 'cover', focus: 1 });
  check('16:9→4:3 cover left/right ⇒ sx=0 与 sx=480',
    cLeft.sx === 0 && cRight.sx === 480,
    JSON.stringify({ left: cLeft.sx, right: cRight.sx }));

  const cContain = resolveCoverFrame(1920, 1080, 4 / 3, { fit: 'contain' });
  check('16:9→4:3 contain ⇒ 1920×1440 保留完整 1920×1080 且偏上放置',
    cContain.outW === 1920 && cContain.outH === 1440 && cContain.dw === 1920 && cContain.dh === 1080 && cContain.dy > 0 && cContain.dy < 180 && cContain.is4x3 === true,
    JSON.stringify(cContain));

  const p43 = resolveCoverFrame(1080, 1920, 4 / 3, { fit: 'cover', focus: 0.5 });
  check('竖屏 9:16→4:3 cover ⇒ 1080×810 纵向居中裁切',
    p43.outW === 1080 && p43.outH === 810 && p43.sy === 555 && p43.is4x3 === true,
    JSON.stringify(p43));

  const nat = resolveCoverFrame(1920, 1080, null);
  check('native 16:9 ⇒ 原样 1920×1080 且 is4x3=false',
    nat.outW === 1920 && nat.outH === 1080 && nat.fit === 'native' && nat.is4x3 === false,
    JSON.stringify(nat));
}
{
  const r43 = { kind: 'ratio', label: '4:3', suffix: '_4x3', value: 4 / 3 };
  const rNat = { kind: 'native', label: 'native', suffix: '', value: null };
  check('默认命名：4:3 后缀插在扩展名前',
    coverOutPath('out/demo/cover_12.00.png', r43, { total: 2, hasOut: false }) === 'out/demo/cover_12.00_4x3.png');
  check('倍图命名：_4x3 插在 @2x 之前',
    coverOutPath('out/demo/cover_12.00@2x.png', r43, { total: 2, hasOut: false }) === 'out/demo/cover_12.00_4x3@2x.png');
  check('显式 --out + 单比例 4:3 ⇒ 直接写目标路径',
    coverOutPath('custom.png', r43, { total: 1, hasOut: true }) === 'custom.png');
  check('显式 --out + both ⇒ custom.png 与 custom_4x3.png',
    coverOutPath('custom.png', rNat, { total: 2, hasOut: true }) === 'custom.png' &&
    coverOutPath('custom.png', r43, { total: 2, hasOut: true }) === 'custom_4x3.png');
}

console.log(fail ? '\n✗ 有 ' + fail + ' 项失败' : '\n✓ 全部通过（' + pass + ' 项）');
process.exitCode = fail ? 1 : 0;
