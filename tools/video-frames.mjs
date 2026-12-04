#!/usr/bin/env node
/**
 * tools/video-frames.mjs —— 把一个 mp4 摊成「一帧一个 PNG」+ frames.json
 *
 * 为什么要摊开：ai-anim 的每一帧必须是时间的**纯函数**，而 <video> 只能"播放/异步 seek"，
 * 两者不兼容。摊成 PNG 序列之后，第 i 帧就是一个确定的图片，引擎按 i = round(t*fps) 取，
 * 于是：可任意 seek、多子帧能做真运动模糊、预览与成片逐像素一致。
 *
 * 用法：
 *   node tools/video-frames.mjs <in.mp4> <outDir> [--fps 24] [--width 960] [--format png|jpg] [--force]
 *
 * 产物：<outDir>/frame_0001.png … + <outDir>/frames.json { count, fps, width, height, source }
 *
 * 这些 PNG 是**生成物**（.gitignore 里挡掉了），别提交；重跑这条命令就能重建。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [input, outDir, ...rest] = process.argv.slice(2);
if (!input || !outDir) {
  console.error('用法：node tools/video-frames.mjs <in.mp4> <outDir> [--fps 24] [--width 960] [--format png|jpg] [--force]');
  process.exit(1);
}
const opt = { fps: 24, width: 960, format: 'png', force: false };
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a === '--fps') opt.fps = Number(rest[++i]);
  else if (a === '--width') opt.width = Number(rest[++i]);
  else if (a === '--format') opt.format = rest[++i];
  else if (a === '--force') opt.force = true;
  else { console.error('不认识的参数：' + a); process.exit(1); }
}
if (!(opt.fps > 0)) { console.error('--fps 必须是正数'); process.exit(1); }
if (!['png', 'jpg'].includes(opt.format)) { console.error('--format 只支持 png / jpg'); process.exit(1); }

const meta = path.join(outDir, 'frames.json');
if (fs.existsSync(meta) && !opt.force) {
  console.log('· 已存在，跳过（--force 重抽）：' + path.relative(process.cwd(), meta));
  process.exit(0);
}
fs.mkdirSync(outDir, { recursive: true });
// 先清掉上一轮的残帧：帧数变少时旧的会留在目录里，读 frames.json 的 count 看不出问题、但目录会越来越脏
for (const f of fs.readdirSync(outDir)) {
  if (/^frame_\d+\.(png|jpg)$/.test(f)) fs.rmSync(path.join(outDir, f));
}

const ext = opt.format === 'png' ? 'png' : 'jpg';
// -2 保证高度是偶数（yuv420 编码友好）；fps 先定下来，帧数 = 时长 × fps
const vf = 'fps=' + opt.fps + ',scale=' + opt.width + ':-2';
const args = ['-y', '-v', 'error', '-i', input, '-vf', vf];
if (opt.format === 'jpg') args.push('-q:v', '3');
args.push(path.join(outDir, 'frame_%04d.' + ext));
execFileSync('ffmpeg', args, { stdio: 'inherit' });

const frames = fs.readdirSync(outDir).filter((f) => /^frame_\d+\.(png|jpg)$/.test(f)).sort();
if (!frames.length) { console.error('✗ ffmpeg 没有抽出一帧（输入不是视频？）'); process.exit(1); }

// 实际尺寸从第一帧读，不猜（scale=960:-2 之后高度是算出来的）
const probe = execFileSync('ffprobe', [
  '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height',
  '-of', 'csv=p=0', path.join(outDir, frames[0]),
], { encoding: 'utf8' }).trim().split(',');
const [width, height] = probe.map(Number);

const info = {
  count: frames.length,
  fps: opt.fps,
  width, height,
  ext,
  source: path.basename(input),
};
fs.writeFileSync(meta, JSON.stringify(info, null, 2) + '\n');
console.log('· ' + frames.length + ' 帧  ' + width + '×' + height + '  ' + opt.fps + 'fps  -> ' + path.relative(process.cwd(), outDir));
