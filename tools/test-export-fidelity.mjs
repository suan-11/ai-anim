#!/usr/bin/env node
// @ts-check
/** Execute real command bodies with I/O adapters: no browser/encoder or approval fixtures. */
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import * as adapters from '../scripts/lib/render-output.mjs';
import { resolveAudioTracks as readAudioTracks } from '../scripts/lib/cli/audio.mjs';
import { blockSignature } from '../scripts/lib/blocksig.mjs';
import { renderStills, separateRenderWindows } from '../scripts/lib/cli/remotion-api.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'anim-export-fidelity-'));
const noop = () => {};
const rawCode = fs.readFileSync(new URL('../scripts/cmd/video.mjs', import.meta.url), 'utf8');
const code = rawCode.split('\n').filter(l => !l.startsWith('import ') && !l.startsWith('export ')).join('\n');
let source = 'source-A', renderCalls = 0, onOpen = noop, onRender = noop, onWorker = noop;
let args = [], approvedOptions, stampedOutputs = [];
const workerRanges = [];
const options = new Map();
const output = path.join(root, 'out', 'fixture.mp4');
const info = { width: 320, height: 180, pw: 640, ph: 360, scale: 2, fps: 24, duration: 4, timeline: [{id:'hook', start:0, end:4}] };
const engineCode=fs.readFileSync(new URL('../src/core/engine.js',import.meta.url),'utf8');
const selectionCode=engineCode.slice(engineCode.indexOf('    const only = spec.only'),engineCode.indexOf('    // 懒加载并按需 setup。'));
const select=new Function('spec',selectionCode);
for (const [only,full] of [['hook,close',true],['hook',false],['close',false],[null,true]]) {
  const engine={duration:6,timeline:[{id:'hook',start:0,end:4},{id:'close',start:4,end:6}],errors:[]};
  select.call(engine,{only});
  assert.equal(engine.selectionIsFull,full,'actual engine selection classifies '+only);
}
const context = vm.createContext({
  ...fs, ...adapters, path, ROOT: root, process, console, Buffer, setTimeout, clearTimeout, setInterval, clearInterval,
  pickTask: () => 'fixture', opt: (k,d) => options.has(k) ? options.get(k) : d, flag: k => options.has(k), rest: [],
  checkFfmpeg: async () => true, warmVideoEncoder: noop, openSession: async (o) => onOpen(o), closeSession: async () => {}, getSession: () => ({info}), lockRenderTask: () => noop,
  resolveAudioTracks: () => ({}), openingContentSignature: () => source,
  assertOpeningForRender: async (_, opts) => { approvedOptions = opts; return {contentSource: source}; },
  log: noop, warn: noop, die: message => { throw new Error(message); }, taskOut: (_,file) => path.join('out',file),
  mb: String, signedExitCode: String, checkVideoFile: async () => [], checkTimestamps: async () => [], collectRenderErrors: async () => ({count:0,text:[]}),
  stampEngineSig: () => 'engine', stampTaskSig: () => 'task', stampPath: () => path.join(root,'stamp.json'), writeStamp: (_,__,record) => { stampedOutputs.push(record); return record; },
  conflictingParallelFlags: () => [], availableParallelism: () => 4, totalmem: () => 10*2**30,
  planParallelChunks: () => 2, planParallelConcurrency: () => ({n:1,capCpu:2,capMem:3,capChunks:2}), children: new Set(),
  spawn: (_, actualArgs, {env}) => {
    workerRanges.push(JSON.parse(env.ANIM_RENDER_FRAME_RANGE));
    onWorker();
    args.push(actualArgs); const p = new EventEmitter();
    fs.writeFileSync(actualArgs[actualArgs.indexOf('--out') + 1], 'worker output');
    queueMicrotask(() => p.emit('close',0)); return p;
  },
  runFfmpeg: async actualArgs => {
    const target=actualArgs.at(-1);
    assert(path.isAbsolute(target) && !path.relative(root,target).startsWith('..'),'media adapter only writes explicit temporary outputs');
    fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,'encoded output');
  },
  audioMuxArgs: (_,__,___,target) => [target],
});
vm.runInContext(code, context, {filename:'scripts/cmd/video.mjs'});
context.injectedRender = async ({out}) => { renderCalls++; onRender(); fs.writeFileSync(out,'new delivery'); return {code:0,frames:96,samplesHist:'1',elapsed:10,shake:null}; };
vm.runInContext('renderToFile = injectedRender; reportIntermediates = () => {}; reportShake = () => {}; reportErrors = () => {};',context);
let checks=0;
async function checkEncoderProbe() {
  // 模拟有 NVENC 但不接受小画幅的机器。两种尺寸在同一个进程内不能互用探测结果。
  const source = fs.readFileSync(new URL('../scripts/lib/cli/media.mjs', import.meta.url), 'utf8')
    .split('\n').filter(line => !line.startsWith('import ') && !line.startsWith('export {')).join('\n')
    .replace('export async function warmVideoEncoder', 'async function warmVideoEncoder');
  const attempts = [];
  const run = (bin, args) => {
    if (args.includes('-encoders')) return { status: 0, stdout: ' V..... libx264 H.264\n V....D h264_nvenc NVENC\n V..... libopenh264 H.264' };
    const name = args[args.indexOf('-c:v') + 1];
    const size = args[args.indexOf('-i') + 1].match(/s=(\d+x\d+)/)[1];
    attempts.push([name, size]);
    return { status: name === 'h264_nvenc' && size === '64x64' ? 1 : 0 };
  };
  const media = vm.createContext({
    process: { env: {}, platform: 'linux' }, warn: noop, die: msg => { throw new Error(msg); },
    spawnSync: run, execFile(bin, args, opts, done) {
      const result = run(bin, args);
      done(result.status ? new Error('invalid size') : null, result.stdout ?? '', '');
      return {};
    },
  });
  vm.runInContext(source, media, { filename: 'scripts/lib/cli/media.mjs' });
  await media.warmVideoEncoder('libx264');
  assert.equal(media.pickVideoEncoder('libx264', '1920x1080'), 'libx264');
  await media.warmVideoEncoder('h264_nvenc');
  assert.equal(media.pickVideoEncoder('h264_nvenc', '1920x1080'), 'h264_nvenc');
  assert.equal(media.pickVideoEncoder('h264_nvenc', '64x64'), 'libopenh264');
  assert.equal(media.pickVideoEncoder('h264_nvenc', '1920x1080'), 'h264_nvenc');
  assert.deepEqual(attempts, [['libx264', '64x64'], ['h264_nvenc', '1920x1080'], ['h264_nvenc', '64x64'], ['libopenh264', '64x64']]);
}

async function checkWindowFallback() {
  // 独立窗口仅影响本会话的新空白页。老浏览器拒绝该参数时只探测一次。
  const calls = [];
  const connection = { async send(...args) {
    calls.push(args);
    if (args[1]?.newWindow) throw new Error('Invalid parameters: newWindow');
    return 'ok';
  } };
  separateRenderWindows({ connection });
  const open = 'Target.createTarget', blank = { url: 'about:blank' };
  await connection.send('Browser.getVersion');
  await connection.send(open, { ...blank, newWindow: false });
  await connection.send(open, { url: 'about:other' });
  assert.equal(await connection.send(open, blank, 123), 'ok');
  await connection.send(open, blank);
  assert.deepEqual(calls, [
    ['Browser.getVersion'], [open, { ...blank, newWindow: false }], [open, { url: 'about:other' }],
    [open, { ...blank, newWindow: true }, 123], [open, blank, 123], [open, blank],
  ]);
  separateRenderWindows({});
  separateRenderWindows({ connection: Object.freeze({ send: noop }) });
  const broken = { async send(_, params) { if (params.newWindow) throw new Error('browser closed'); } };
  separateRenderWindows({ connection: broken });
  await assert.rejects(broken.send(open, blank), /browser closed/);
  check(!('newWindow' in blank), 'Remotion 仅改新建空白页，不支持独立窗口时回退，其他错误照常传播');
}

async function checkParallelParts(rmContext) {
  const gib = 1024 ** 3, hd = 1920 * 1080;
  assert.equal(rmContext.remotionVideoPages(hd, 16, 16 * gib), 4);
  assert.equal(rmContext.remotionVideoPages(hd, 4, 16 * gib), 2);
  assert.equal(rmContext.remotionVideoPages(hd, 16, gib / 2), 1);
  assert.equal(rmContext.remotionVideoPages(hd * 4, 16, 6 * gib), 1);
  const parallelOutput = path.join(root, 'out', 'parallel.mp4');
  const progress = [], started = [], finished = [];
  const savedFfmpeg = rmContext.runFfmpeg;
  let active = 0, peak = 0, concat = '', fail = false;
  rmContext.runFfmpeg = async args => {
    concat = fs.readFileSync(args[args.indexOf('-i') + 1], 'utf8');
    await savedFfmpeg(args);
  };
  const parts = {
    task: 'fixture', id: 'test', ranges: [[0,2],[3,5],[6,8],[9,11]], fps: 24, scale: 1, crf: 20, samples: 1,
    sourceGuard: adapters.createRenderSourceGuard(() => 'fixed'), concurrency: 2, force: true,
    progress: n => progress.push(n), verify: async () => [],
    render: async (file, start, end, report) => {
      started.push(start);
      peak = Math.max(peak, ++active);
      try {
        report(1);
        if (fail && !start) throw new Error('part failed');
        if (!start || fail) await new Promise(resolve => setTimeout(resolve, 20));
        report(3);
        report(2); // 迟到的进度不能倒退
        fs.writeFileSync(file, String(start));
        finished.push(start);
      } finally { active--; }
    },
    publish: async (file, produce, verify) => { await produce(file); await verify(file); },
  };
  await rmContext.renderParts(parallelOutput, parts);
  assert.equal(finished[0], 3);
  assert.equal(progress.at(-1), 12);
  assert(progress.every((n, i) => !i || n > progress[i - 1]));
  assert.deepEqual(concat.match(/f\d+-\d+\.mp4/g), ['f0-2.mp4','f3-5.mp4','f6-8.mp4','f9-11.mp4']);
  check(peak === 2, 'Remotion 按内存和 CPU 限制页面，分块并行、进度单调、按帧序合并');
  fail = true;
  started.length = finished.length = 0;
  fs.writeFileSync(parallelOutput, 'previous');
  await assert.rejects(rmContext.renderParts(parallelOutput, parts), /part failed/);
  assert.deepEqual(started, [0,3]);
  assert.deepEqual(finished, [3]);
  assert.equal(fs.readFileSync(parallelOutput, 'utf8'), 'previous');
  assert(!fs.readdirSync(path.dirname(parallelOutput), { recursive: true }).some(p => p.includes('_staging-remotion-')));
  rmContext.runFfmpeg = savedFfmpeg;
  check(active === 0, 'Remotion 失败时停止领新块，等待在途块完成并保留旧成片');
}

const check = (condition,message) => {assert.ok(condition,message);checks++;console.log('  ✓ '+message);};
try {
  fs.mkdirSync(path.dirname(output),{recursive:true});
  options.set('out',output);options.set('fps','24');options.set('scale','2');options.set('noaudio',true);
  fs.writeFileSync(output,'old delivery');
  onOpen=()=>{source='source-B';};
  await assert.rejects(()=>context.cmdVideo(),/来源|源签名|基线/);
  check(renderCalls===0 && fs.readFileSync(output,'utf8')==='old delivery','加载与评审之间改源会在渲染前阻断，旧成片保留');
  source='source-A';onOpen=noop;onRender=()=>{source='source-B';};
  await assert.rejects(()=>context.cmdVideo(),/未发布|基线/);
  check(fs.readFileSync(output,'utf8')==='old delivery','单进程渲染期间改源不会覆盖旧成片');
  source='source-A';onRender=noop;await context.cmdVideo();
  check(fs.readFileSync(output,'utf8')==='new delivery','来源不变且产物验证通过后发布');
  check(approvedOptions.fps===24 && approvedOptions.noaudio===true,'正式门收到实际fps与noaudio状态');
  fs.writeFileSync(output,'approved master');
  options.delete('out'); options.set('draft',true);
  await context.cmdVideo();
  check(fs.readFileSync(output,'utf8')==='approved master' && fs.existsSync(output.replace('.mp4','.draft.mp4')),'legacy 草稿默认写入独立文件');
  options.delete('draft'); options.set('out',output);
  const audioRoot = path.join(root,'tasks','fixture','audio');
  const analysis = path.join(audioRoot,'track.analysis.json');
  fs.mkdirSync(audioRoot,{recursive:true});
  context.resolveAudioTracks=()=>({analysisSource:path.join(audioRoot,'track.wav')});
  context.analyzeTaskAudio=async()=>{fs.writeFileSync(analysis,'{}');source='prepared-audio';return {file:analysis};};
  onOpen=()=>assert.ok(fs.existsSync(analysis),'analysis is available before the browser loads');
  await context.cmdVideo();
  check(fs.readFileSync(output,'utf8')==='new delivery','首次准备音频分析后采集源签名，正式发布成功');
  context.resolveAudioTracks=()=>({});onOpen=noop;source='source-A';
  fs.writeFileSync(output,'approved master');
  const normalEncoder = context.renderToFile;
  context.renderToFile=async(args)=>({...await normalEncoder(args),code:51});
  await assert.rejects(()=>context.cmdVideo(),/ffmpeg 退出码 51/);
  check(fs.readFileSync(output,'utf8')==='approved master' && !fs.readdirSync(path.dirname(output)).some(f=>f.startsWith('.anim-publish-')),'真实编码失败分支走清理并保留旧成片');
  context.renderToFile=normalEncoder;
  const approve = context.assertOpeningForRender;
  context.assertOpeningForRender = async () => { throw new Error('opening pending'); };
  info.only=['hook'];info.selectionIsFull=true;
  await assert.rejects(()=>context.cmdVideo(),/opening pending/);
  check(true,'--only选中全部实际段仍须经过正式开头门');
  info.only=null;delete info.selectionIsFull;context.assertOpeningForRender=approve;
  check(!fs.readdirSync(path.dirname(output)).some(f=>f.startsWith('.anim-publish-')),'成功与失败的暂存目录均已清理');
  fs.writeFileSync(output,'old delivery');
  fs.writeFileSync(path.join(audioRoot,'base.wav'),'base');
  fs.writeFileSync(path.join(audioRoot,'alt.wav'),'alt');
  const baseConfig = path.join(path.dirname(audioRoot),'task.config.mjs');
  fs.writeFileSync(baseConfig, "export default {audio:'./audio/base.wav'};");
  const audioConfig = { tracks:{music:null,vo:null,mix:'./audio/alt.wav',split:false}, analysis:null };
  options.set('variant','alt'); options.delete('noaudio');
  context.resolveAudioTracks=readAudioTracks;
  context.analyzeTaskAudio=async(_, request)=>{
    assert.equal(path.basename(request.tracks.analysisSource),'alt.wav');
    assert.equal(path.basename(request.analysisFile),'alt.analysis.json');
    fs.writeFileSync(request.analysisFile,'{}');
    source='variant-analysis';
    return {file:request.analysisFile};
  };
  onOpen=async({prepareAudio})=>{
    await prepareAudio(audioConfig);
    info.audioConfig=audioConfig;
  };
  const actualRender=context.renderToFile;
  context.renderToFile=async(args)=>{
    assert.equal(path.basename(args.audioFile),'alt.wav');
    assert.equal(args.withAudio,true);
    return actualRender(args);
  };
  await context.cmdVideo();
  check(fs.existsSync(path.join(audioRoot,'alt.analysis.json')),'变体预检按实际音轨准备分析并传给封装');
  context.renderToFile=actualRender;
  context.resolveAudioTracks=()=>({}); onOpen=noop; delete info.audioConfig;
  options.delete('variant'); options.set('noaudio',true); source='source-A';
  fs.writeFileSync(output,'old delivery');

  const usualRender=context.injectedRender;
  context.renderToFile=async({out})=>{fs.writeFileSync(out,'error card');return {code:0,frames:96,renderErrors:[{id:'hook',t:0,message:'scene failure'}]};};
  context.collectRenderErrors=async()=>{throw Object.assign(new Error('render error collection unavailable'),{code:'RENDER_ERRORS_UNAVAILABLE'});};
  await assert.rejects(()=>context.cmdVideo(),e=>e.code==='RENDER_ERRORS_UNAVAILABLE');
  check(fs.readFileSync(output,'utf8')==='old delivery','渲染错误读取失败抛出时清理暂存并保留旧成片');
  context.renderToFile=usualRender;
  await assert.rejects(()=>context.cmdVideo(),e=>e.code==='RENDER_ERRORS_UNAVAILABLE');
  check(fs.readFileSync(output,'utf8')==='old delivery','即使WebSocket未报告异常，也必须实际读回渲染异常状态后才能发布');
  context.renderToFile=usualRender;context.collectRenderErrors=async()=>({count:0,text:[]});

  context.engineAtoms=()=>({global:'engine',atoms:new Map()});
  context.sceneFileIndex=()=>({all:['tasks/fixture/scenes/hook.js'],shared:[],byId:new Map()});
  context.entryEngineDeps=()=>({unresolved:[],deps:new Map()});context.blockSignature=blockSignature;
  const sourceContext=vm.createContext({...fs,path,process,ROOT:root,opt:(k,d)=>options.has(k)?options.get(k):d});
  const sourceCode=fs.readFileSync(new URL('../scripts/lib/cli/sources.mjs',import.meta.url),'utf8')
    .split('\n').filter(l=>!l.startsWith('import ')&&!l.startsWith('export ')).join('\n');
  vm.runInContext(sourceCode,sourceContext);
  context.segmentManifest=(...values)=>sourceContext.segmentManifest(...values);
  const packaging = path.join(audioRoot, 'alt.wav');
  let seek, muxSeek;
  const muxArgs = context.audioMuxArgs;
  context.resolveAudioTracks=()=>({packaging});
  context.audioMuxArgs=(_,__,start,target)=>{muxSeek=start;return [target];};
  context.renderToFile=async (inputs)=>{seek=inputs.audioFrom;return actualRender(inputs);};
  info.only=['later']; info.onlyDuration=4; info.rhythmOffset=2;
  options.delete('noaudio'); options.set('from','0.25'); options.set('out',path.join(root,'out','selected.mp4'));
  await context.cmdVideo();
  check(seek===2.25,'Legacy 单进程选段音轨加回原片起点');
  options.set('segments','2');
  await context.cmdVideo();
  check(muxSeek===2.25,'Legacy 分块选段封装使用同一个音频起点');
  delete info.only; delete info.onlyDuration; delete info.rhythmOffset;
  options.delete('from'); options.delete('segments'); options.set('noaudio',true); options.set('out',output);
  context.renderToFile=actualRender;context.audioMuxArgs=muxArgs;context.resolveAudioTracks=()=>({});
  fs.writeFileSync(output,'old delivery');

  const segmentOptions={task:'fixture',info,out:output,from:0,to:4,fps:24,samples:'auto',shutter:.5,audioFile:null,withAudio:false};
  source='source-A';onRender=()=>{source='source-B';};
  await assert.rejects(()=>context.renderSegments({...segmentOptions,sourceGuard:adapters.createRenderSourceGuard(()=>source)}),/未发布|基线/);
  check(!fs.readdirSync(output.replace('.mp4','.parts')).some(f=>f.endsWith('.mp4')),'legacy分块渲中改源会删除该块，不能在续跑时复用');
  source='source-A';onRender=noop;
  await context.renderSegments({...segmentOptions,sourceGuard:adapters.createRenderSourceGuard(()=>source)});
  const segmentCalls=renderCalls;
  await context.renderSegments({...segmentOptions,sourceGuard:adapters.createRenderSourceGuard(()=>source)});
  check(renderCalls===segmentCalls,'legacy同来源分块保留续跑复用');
  source='source-B';await context.renderSegments({...segmentOptions,sourceGuard:adapters.createRenderSourceGuard(()=>source)});
  check(renderCalls===segmentCalls+1,'legacy缓存的普通块签名未变化时，评审来源不同仍强制重渲');
  let beforeStyle=renderCalls;options.set('style','paper');
  await context.renderSegments({...segmentOptions,sourceGuard:adapters.createRenderSourceGuard(()=>source)});
  check(renderCalls===beforeStyle+1,'改变style须重渲旧风格块，不能拼入新风格批准产物');
  let beforeScale=renderCalls;info.scale=.5;options.delete('scale');
  await context.renderSegments({...segmentOptions,sourceGuard:adapters.createRenderSourceGuard(()=>source)});
  check(renderCalls===beforeScale+1,'缓存绑定实际scale，隐式草稿缩放不能复用正式尺寸块');
  beforeScale=renderCalls;info.scale=2;options.set('scale','2');options.delete('style');
  await context.renderSegments({...segmentOptions,sourceGuard:adapters.createRenderSourceGuard(()=>source)});
  check(renderCalls===beforeScale,'回到已验证的正式尺寸与风格时复用对应的缓存');
  options.set('force',true);
  context.renderToFile=async({out})=>{fs.writeFileSync(out,'mixed revisions');return {code:0,frames:96,changedSources:['hook.js changed and restored']};};
  await assert.rejects(()=>context.renderSegments({...segmentOptions,sourceGuard:adapters.createRenderSourceGuard(()=>source)}),/发生过改动/);
  check(!fs.readdirSync(output.replace('.mp4','.parts')).some(f=>f.startsWith('.anim-publish-')),'legacy分块检测到临时变动后清理半成品并保留已验证缓存');
  context.renderToFile=usualRender;options.delete('force');

  const resume = { ...segmentOptions, out: path.join(root,'out','resume.mp4'), to: 6.06,
    info: { ...info, timeline: [{id:'a',start:0,end:2.02},{id:'b',start:2.02,end:4.04},{id:'c',start:4.04,end:6.06}] } };
  const rendered = [];
  options.set('segments','2.02');
  let abortAtSecond = true;
  context.renderToFile=async({out,frameRange})=>{
    if(abortAtSecond && frameRange.first===48) throw Error('interrupted');
    fs.writeFileSync(out,options.get('style')??'A');
    rendered.push(frameRange.first);
    return {frames:frameRange.end-frameRange.first,code:0,elapsed:10};
  };
  await assert.rejects(()=>context.renderSegments(resume),/interrupted/);
  abortAtSecond = false;
  const resumed = await context.renderSegments(resume);
  check(resumed.frames===145 && rendered.join(',')==='0,48,97','断点复用首块，三个分块覆盖整段 145 帧');
  options.set('style','paper'); abortAtSecond = true;
  await assert.rejects(()=>context.renderSegments(resume),/interrupted/);
  options.delete('style'); abortAtSecond = false;
  const beforeRetry = rendered.length;
  await context.renderSegments(resume);
  const inputs = fs.readFileSync(resume.out.replace('.mp4','.parts/concat.txt'),'utf8').split('\n').filter(line=>line.startsWith('file ')).map(line=>line.slice(6,-1));
  check(rendered.length===beforeRetry && inputs.every(file=>fs.readFileSync(file,'utf8')==='A'),'切回 A 后只拼接 A 的缓存，保留中断前写出的 B 块');
  context.renderToFile=usualRender;options.delete('segments');

  options.set('segments','2'); options.set('draft',true);
  options.set('out',path.join(root,'out','draft-cache.mp4'));
  source='draft-audio-60'; await context.cmdVideo();
  const beforeDraft=renderCalls;
  source='draft-audio-120'; await context.cmdVideo();
  const afterDraft=renderCalls;
  await context.cmdVideo();
  check(afterDraft>beforeDraft && renderCalls===afterDraft,'草稿按源签名重渲变更后的分析数据，未改动时复用');
  options.delete('draft');
  const beforeStamps=stampedOutputs.length;
  await context.cmdVideo();
  check(stampedOutputs.length===beforeStamps+1 && stampedOutputs.at(-1).video==='out/draft-cache.mp4','完整分块导出写入已发布文件的版本戳');
  options.delete('segments'); options.set('out',output);

  args=[];options.set('style','paper');options.set('variant','v2');options.set('tol','7');
  const guard=adapters.createRenderSourceGuard(()=>source);
  await context.renderParallel({task:'fixture',info,out:output,from:0,to:4,fps:24,samples:'auto',shutter:.5,audioFile:null,withAudio:false,sourceGuard:guard});
  const nonIntegral = { ...info, timeline:[{id:'a',start:0,end:3.5},{id:'b',start:3.5,end:6.06}] };
  let allTimestamps;
  context.planParallelConcurrency=()=>({n:2,capCpu:2,capMem:3,capChunks:2});
  context.checkTimestamps=async(_,fps,total,opts)=>{ allTimestamps={fps,total,opts}; return []; };
  workerRanges.length=0;
  const savedArgs = args.length;
  await context.renderParallel({task:'fixture',info:nonIntegral,out:output,from:0,to:6.06,fps:23,samples:'auto',shutter:.5,withAudio:false,sourceGuard:guard});
  check(workerRanges.map(r=>r.end-r.first).join(',')==='81,58' && allTimestamps.total===139 && allTimestamps.opts.all,'并行子段使用全局整数帧区间，拼接检查全帧 PTS');
  args.length=savedArgs;
  context.planParallelConcurrency=()=>({n:1,capCpu:2,capMem:3,capChunks:2});
  context.checkTimestamps=async()=>[];
  check(args.length>0 && args.every(a=>a[a.indexOf('--style')+1]==='paper' && a[a.indexOf('--variant')+1]==='v2'),'并行真实调用链保留style与variant');
  check(args.every(a=>a[a.indexOf('--renderer')+1]==='legacy' && a[a.indexOf('--fps')+1]==='24' && a[a.indexOf('--scale')+1]==='2'),'并行子任务固定原渲染器、实际fps和物理缩放');
  check(args.every(a=>a[a.indexOf('--tol')+1]==='7'),'并行子任务保留tol');
  check(args.every(a=>a[1]==='shot'),'并行中间件走shot，即使整段覆盖全片也不会以静音参数重复走正式门');
  options.delete('variant');
  fs.writeFileSync(output,'old parallel delivery');source='source-A';onWorker=()=>{source='source-B';};options.set('parallel','2');
  await assert.rejects(()=>context.cmdVideo(),/未发布|基线/);
  check(fs.readFileSync(output,'utf8')==='old parallel delivery','并行worker期间改源阻断父进程发布并保留旧成片');
  source='source-A';onWorker=noop;options.delete('parallel');
  {
    const gateCalls=[];
    const savedGateFailureLines=context.gateFailureLines;
    context.gateFailureLines=(payload,meta)=>{ gateCalls.push({payload,meta}); return [payload.title, ...(payload.problems||[])]; };
    const savedCheckVideo=context.checkVideoFile;
    const freshGuard=adapters.createRenderSourceGuard(()=>source);
    context.checkVideoFile=async(_,__,opts)=>opts?.what?.startsWith('第 ')?['chunk probe failed']:[];
    await assert.rejects(()=>context.renderParallel({task:'fixture',info,out:output,from:0,to:4,fps:24,samples:'auto',shutter:.5,audioFile:null,withAudio:false,sourceGuard:freshGuard}),/第 1 段的产物验收不通过/);
    check(gateCalls.at(-1)?.meta?.expected===96,'并行分块验收失败传入 r.expect，不抛 ReferenceError');
    context.checkVideoFile=async(_,__,opts)=>(opts?.what?.endsWith('块')||opts?.what==='拼接结果')?[]:['final mux failed'];
    context.renderToFile=async({out})=>{fs.writeFileSync(out,'seg');return {code:0,frames:96,elapsed:10};};
    await assert.rejects(()=>context.renderSegments({...segmentOptions,audioFile:'mix.wav',withAudio:true,sourceGuard:freshGuard}),/产物验收不通过/);
    check(gateCalls.at(-1)?.meta?.audioMux===true,'分块封装验收失败向 gateFailureLines 传入 audioMux');
    context.checkVideoFile=savedCheckVideo;
    context.renderToFile=usualRender;
    context.gateFailureLines=savedGateFailureLines;
  }
  const encoderBody=rawCode.slice(rawCode.indexOf('  const pw = info.pw, ph = info.ph;',rawCode.indexOf('async function renderToFile')), rawCode.indexOf('  const ffCmd = ffmpegCmd();'));
  const encoder= new Function('info','out','fps','withAudio','from','audioFile','opt','pickVideoEncoder','die','warn','legacyVideoFilter',encoderBody+'; return args;');
  const encoderArgs=encoder(info,output,24,false,0,null,(_,d)=>d,(_, size)=> {
    check(size === '640x360', '编码器实编探测拿到物理尺寸');
    return 'libx264';
  },m=>{throw Error(m);},noop,adapters.legacyVideoFilter);
  check(encoderArgs[encoderArgs.indexOf('-s')+1]==='640x360' && !/scale=/.test(encoderArgs[encoderArgs.indexOf('-vf')+1]),'legacy编码保留physical尺寸，不把scale 2降回logical');
  const streamBody=rawCode.slice(rawCode.indexOf('  const started = await getSession().page.evaluate'),rawCode.indexOf('  if (started.err)'));
  let streamOptions;
  const stream=new Function('getSession','from','to','fps','samples','shutter','wsUrl','scanNf','breakdown','opt','legacyStreamOptions','const frameRange=null;return (async()=>{'+streamBody+'})();');
  await stream(()=>({page:{evaluate:async(_,value)=>{streamOptions=value;return {ok:true};}}}),0,4,24,'auto',.5,'ws:test',30,false,(k,d)=>k==='tol'?'7':d,adapters.legacyStreamOptions);
  check(streamOptions.tol===7,'实际stream调用将tol下发给页面');

  // The Remotion command uses its real parse/evaluate/gate/render/publish chain.
  const remotionCode = fs.readFileSync(new URL('../scripts/lib/cli/remotion.mjs', import.meta.url),'utf8')
    .split('\n').filter(l=>!l.startsWith('import ') && !l.startsWith('export {')).join('\n')
    .replaceAll('export function ','function ').replaceAll('export async function ','async function ')
    .replace('createRequire(import.meta.url)','(() => {})');
  let onEval=noop,onCli=noop,onVerify=noop,cliCalls=0,remotionApproval;
  const sessions = [];
  const rmOutput=path.join(root,'out','remotion.mp4');
  const meta={composition:'fixture-comp',eval:'task-eval',samples:1};
  const rmContext=vm.createContext({
    ...fs,...adapters,path,os,createHash,ROOT:root,process,console,Buffer,log:noop,warn:noop,lockRenderTask:()=>noop,
    localBrowser: () => undefined, renderStills,
    openRemotionSession: async (options) => {
      const run = { options, frames: [], videos: [], closed: 0 };
      sessions.push(run);
      return {
        async renderFrame({ frame, scale }) {
          run.frames.push([frame, scale]);
          return { buffer: Buffer.from(`frame-${frame}`) };
        },
        async renderVideo({ output, start, end, scale, crf, onFrame }) {
          run.videos.push([start, end, scale, crf]);
          cliCalls++;
          onCli();
          fs.writeFileSync(output, 'remotion delivery');
          onFrame?.(end - start + 1);
        },
        async close() { run.closed++; },
      };
    },
    readRegistry:()=>({tasks:{fixture:meta}}),openingContentSignature:()=>source,
    evaluateRegisteredTask:async()=>{onEval();return {fps:24,width:320,height:180,durationInFrames:96,segments:[{id:'hook',startFrame:0,endFrame:96}]};},
    assertOpeningForRender:async(_,value)=>{remotionApproval=value;return {contentSource:source};},
    taskOut:(_,file)=>path.join('out',file),checkVideoFile:async()=>{onVerify();return [];},checkTimestamps:async()=>[],
    engineSig:()=> 'engine',taskSig:()=> 'task',stampPath:()=>path.join(root,'stamp.json'),writeStamp:()=>({}),
    runFfmpeg:async actualArgs=>{fs.writeFileSync(actualArgs.at(-1),'stitched');},
  });
  vm.runInContext(remotionCode,rmContext,{filename:'scripts/lib/cli/remotion.mjs'});
  rmContext.resolveRemotionBinariesDir = () => null;
  await checkEncoderProbe();
  await checkWindowFallback();
  await checkParallelParts(rmContext);
  const rmArgs=['fixture','--out',rmOutput,'--samples','1','--fps','24','--noaudio'];
  source='source-A';fs.writeFileSync(rmOutput,'old remotion');onEval=()=>{source='source-B';};
  await assert.rejects(()=>rmContext.runRemotion('video',rmArgs),/来源|源签名|基线/);
  check(cliCalls===0 && fs.readFileSync(rmOutput,'utf8')==='old remotion','Remotion在加载到评审之间改源也会在打包前阻断');
  source='source-A';onEval=noop;onCli=()=>{source='source-B';};
  await assert.rejects(()=>rmContext.runRemotion('video',rmArgs),/未发布|基线/);
  check(fs.readFileSync(rmOutput,'utf8')==='old remotion','Remotion非分块渲中改源保留旧成片');
  source='source-A';onCli=noop;await rmContext.runRemotion('video',rmArgs);
  check(fs.readFileSync(rmOutput,'utf8')==='remotion delivery' && remotionApproval.fps===24 && remotionApproval.noaudio,'Remotion成功路径发布且门收到有效fps/noaudio');
  check(remotionApproval.timeline[0].start===0 && remotionApproval.timeline[0].end===4,'原生Remotion仅帧号的时间线按实际fps换算后交给正式出片门');
  const beforeMismatch=cliCalls;
  await assert.rejects(()=>rmContext.runRemotion('video',rmArgs.map(v=>v==='24'?'12':v)),/固定为 24 fps/);
  check(cliCalls===beforeMismatch,'Remotion明确拒绝与composition不同的fps');
  fs.writeFileSync(rmOutput,'old remotion');source='source-A';onCli=()=>{source='source-B';};
  await assert.rejects(()=>rmContext.runRemotion('video',[...rmArgs,'--segments','2']),/未发布|基线/);
  check(fs.readFileSync(rmOutput,'utf8')==='old remotion','Remotion分块源变动不能发布块或覆盖旧成片');
  const beforeChunks = sessions.length;
  source='source-A';onCli=noop;await rmContext.runRemotion('video',[...rmArgs,'--segments','2']);
  check(sessions.length === beforeChunks + 1, 'Remotion 分块只打开一次会话');
  assert.deepEqual(sessions.at(-1).videos, [[0,47,1,16],[48,95,1,16]]);
  const renderedChunks=cliCalls;await rmContext.runRemotion('video',[...rmArgs,'--segments','2']);
  check(cliCalls===renderedChunks,'同一来源的Remotion分块仍可断点复用');
  check(sessions.length === beforeChunks + 1, '全命中缓存不打开浏览器');
  fs.writeFileSync(rmOutput,'approved old');let firstVerify=true;
  onVerify=()=>{if(firstVerify){firstVerify=false;source='source-B';}};
  await assert.rejects(()=>rmContext.runRemotion('video',[...rmArgs,'--segments','2']),/未发布|基线/);
  check(fs.readFileSync(rmOutput,'utf8')==='approved old','校验缓存期间改源不能静默复用并发布');
  onVerify = noop;
  const beforeStills = sessions.length;
  await rmContext.runRemotion('still', ['fixture','-t','1,0,4','--scale','0.5','--samples','8','-o',path.join(root,'stills')]);
  const stills = sessions.at(-1);
  check(sessions.length === beforeStills + 1 && stills.options.inputProps.samples === 8 && stills.options.forceDeviceScaleFactor === .5,
    'Remotion 多张图复用一次打包和浏览器，保留采样与启动像素比');
  assert.deepEqual(stills.frames, [[24,.5],[0,.5],[95,.5]]);
  assert.equal(fs.readFileSync(path.join(root, 'stills', 'f_0004.000.png'), 'utf8'), 'frame-95');
  const jobs = [3, 1, 3, 0, 6, 2, 4, 7, 5].map(frame => ({ frame, scale: .5 }));
  let active = 0, peak = 0;
  const written = [];
  const renderFrame = async ({ frame }) => {
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setTimeout(resolve, 8 - frame));
    active--;
    return { buffer: Buffer.from([frame]) };
  };
  await renderStills({ renderFrame }, jobs, (request, bytes) => {
    assert.equal(request.frame, bytes[0]);
    written.push(request.frame);
  });
  assert.deepEqual(written, jobs.map(job => job.frame));
  check(peak > 1 && peak <= 4, '非连续时刻有界并行，乱序完成和重复帧按请求顺序写入');
  await assert.rejects(renderStills({ renderFrame: async item => {
    if (item.frame === 1) throw new Error('bad still');
    return renderFrame(item);
  } }, jobs, noop), /bad still/);
  check(active === 0, '出错时等待同批渲染完成再关闭会话');
  await assert.rejects(renderStills({ renderFrame: async () => ({ buffer: null }) }, jobs, noop), /空 PNG/);
  await rmContext.runRemotion('video', [...rmArgs, '--draft', '--dry-run']);
  assert.deepEqual(sessions.at(-1).videos, [[0,9,.5,20]]);
  check(sessions.at(-1).options.inputProps.samples === 1 && fs.readFileSync(rmOutput,'utf8') === 'approved old', '测速沿用草稿档且不覆盖成片');
  onCli = () => { throw new Error('render failed'); };
  await assert.rejects(() => rmContext.runRemotion('shot', rmArgs), /render failed/);
  check(sessions.every(s => s.closed === 1), '渲染成功、渲染失败、来源校验失败都只关闭一次会话');
} finally {fs.rmSync(root,{recursive:true,force:true});}
console.log('✓ export fidelity: '+checks+' checks');
