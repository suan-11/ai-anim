import assert from 'node:assert/strict';
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { ffmpegCmd } from '../../../../scripts/lib/cli/media.mjs';
import { resolveDesktopLauncher } from '../desktop-harness.mjs';
import { applyDispatchPlan, productionCall } from '../production.mjs';
import { atomicJson } from '../review-broker.mjs';
import { spawnCommand } from '../spawn-cmd.mjs';

const base = await mkdtemp(path.join(tmpdir(), 'anim-review-test-'));
const server = path.resolve(import.meta.dirname, '../server.mjs');
const registry = path.resolve(import.meta.dirname, '../review-registry.mjs');
const adapter = path.resolve(import.meta.dirname, 'reviewer.mjs');
const candidate = path.join(base, 'out', 'test', 'demo.mp4');
const env = { ...process.env, ANIM_REVIEW_ROOT: base, ANIM_REVIEW_REGISTRY: path.join(base, 'registry') };
const args = (overrides = {}) => ({ task: 'test', candidate: 'demo.mp4', audience: 'fixture',
  requestId: randomUUID(), ...overrides });

function rpc(caller, method, params) {
  return new Promise((resolve, reject) => {
    const command = caller === 'dispatcher' ? [path.resolve(import.meta.dirname, '../dispatcher-server.mjs')]
      : caller.startsWith('maker-') ? [server, '--producer', caller.slice(6)] : [server];
    const child = execFile(process.execPath, command, { env: { ...env, ANIM_REVIEW_CALLER: caller },
      timeout: 12_000, windowsHide: true }, (err, stdout) => {
      if (err) return reject(err);
      try {
        const message = JSON.parse(stdout);
        if (message.error) throw Error(message.error.message);
        resolve(message.result);
      } catch (error) { reject(error); }
    });
    child.stdin.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) + '\n');
  });
}
async function call(caller, name, args) {
  const response = await rpc(caller, 'tools/call', { name, arguments: args });
  const data = JSON.parse(response.content[0].text);
  if (response.isError) throw Error(data.error);
  return data;
}
async function submit(caller, input) {
  let response = await call(caller, 'review_request', input);
  const deadline = Date.now() + 20_000;
  while (response.status === 'running' && Date.now() < deadline) {
    await sleep(100);
    response = await call(caller, 'review_result', { requestId: input.requestId });
  }
  assert.notEqual(response.status, 'running');
  return response;
}
try {
  await mkdir(path.dirname(candidate), { recursive: true });
  const task = path.join(base, 'tasks', 'test');
  await mkdir(task, { recursive: true });
  await writeFile(path.join(task, 'brief.mjs'), 'hidden brief');
  await writeFile(path.join(task, 'FACTS.md'), 'hidden facts');
  const [ffmpeg, ...ffArgs] = ffmpegCmd();
  execFileSync(ffmpeg, [...ffArgs, '-v','error','-f','lavfi','-i','color=s=64x64:r=4:d=1','-f','lavfi','-i',
    'sine=duration=1','-c:v','mpeg4','-c:a','aac','-shortest',candidate], { windowsHide: true });
  for (const [id,runtime,mediaHarness,audio,mode] of [
    ['a','alpha','media-a',true,'pass'], ['b','beta','media-b',true,'revise'],
    ['alias','alpha','alias',true,'pass'], ['shared','gamma','media-a',true,'pass'],
    ['silent','delta','media-d',false,'pass'], ['broken','broken','media-e',true,'broken'],
    ['exit-err','exit-err','media-f',true,'exit-err'], ['bad-blind','bad-blind','media-g',true,'bad-blind'],
    ['aa-installed','desktop','desktop-media',false,'unverified']]) {
    const manifest = path.join(base, id + '.json');
    await writeFile(manifest, JSON.stringify({ id,runtime,mediaHarness,audio,command:process.execPath,args:[adapter,mode],
      ...(mode === 'unverified' && { video: false }) }));
    execFileSync(process.execPath, [registry, 'register', manifest], { env, windowsHide: true });
  }
  const soloInit = await rpc('a', 'initialize', {});
  assert.equal(soloInit.serverInfo.name, 'aianim-mcp');
  assert.equal(soloInit.instructions, undefined);
  const makerInit = await rpc('maker-a', 'initialize', {});
  assert.equal(makerInit.serverInfo.name, 'aianim-mcp');
  assert.match(makerInit.instructions, /production_inbox/);
  assert.match(makerInit.instructions, /production_report/);
  const dispInit = await rpc('dispatcher', 'initialize', {});
  assert.equal(dispInit.serverInfo.name, 'aianim-dispatcher');
  assert.match(dispInit.instructions, /仅调度/);
  const soloTools = (await rpc('a','tools/list',{})).tools.map(t => t.name);
  assert.equal(soloTools.length, 10);
  assert.equal(soloTools.includes('production_inbox'), false);
  assert.equal(soloTools.includes('production_report'), false);
  await assert.rejects(call('a', 'production_inbox', {}), /Unknown tool/);
  await assert.rejects(call('a', 'video', { task: 'test', segments: 0 }), /Invalid arguments/);
  const entries = (await call('a','review_harnesses',{})).harnesses;
  assert.equal(entries.length, 9);
  assert.equal(entries.find(h => h.id === 'aa-installed').reviews, false);
  assert.match((await submit('a',args({reviewer:'aa-installed'}))).reason, /not been verified/);
  for (const reviewer of ['a', 'alias', 'shared', 'silent']) assert.equal((await submit('a',args({reviewer}))).status, 'pending');
  const request = args();
  await Promise.all([call('a','review_request',request), call('a','review_request',request)]);
  const completed = await submit('a',request);
  assert.equal(completed.status,'revise',JSON.stringify(completed));
  assert.equal(completed.reviewer,'b');
  const sealed = JSON.parse(await readFile(path.join(base,'out','_harness-reviews',request.requestId,'blind.json'),'utf8'));
  assert.deepEqual(completed.notes, sealed.notes);
  assert.equal((await submit('b',args({reviewer:'a'}))).status,'pass');
  await assert.rejects(call('b','review_result',{requestId:request.requestId}), /different caller/);
  await assert.rejects(call('a','review_request',{...request,audience:'changed'}), /different input/);
  await assert.rejects(call('a','review_request',args({candidate:'../../escape.mp4'})));
  await assert.rejects(call('a','review_request',args({requestId:'../invalid'})), /Invalid arguments/);
  await assert.rejects(call('a','review_result',{requestId:randomUUID()}), err =>
    /Unknown review requestId/.test(err.message) && !err.message.includes('job.json'));
  assert.match((await submit('a',args({reviewer:'broken'}))).reason,/JSON/);
  const errRes = await submit('a',args({reviewer:'exit-err'}));
  assert.equal(errRes.status,'pending');
  assert.match(errRes.reason,/exit code 2/);
  assert.match(errRes.reason,/simulated adapter failure/);
  const badBlindRes = await submit('a',args({reviewer:'bad-blind'}));
  assert.equal(badBlindRes.status,'pending');
  assert.match(badBlindRes.reason,/watchedFull/);
  // Dead worker detection: capture an already-exited PID and confirm review_result stops reporting running.
  const deadPid = await new Promise((resolve, reject) => {
    const p = execFile(process.execPath, ['-e', 'process.exit(0)'], { windowsHide: true }, err => {
      if (err) reject(err);
      else resolve(p.pid);
    });
  });
  const deadId = randomUUID();
  const deadDir = path.join(base, 'out', '_harness-reviews', deadId);
  await mkdir(deadDir, { recursive: true });
  await atomicJson(path.join(deadDir, 'job.json'), { author: 'a', task: 'test', requestId: deadId, deadline: Date.now() + 60_000 });
  await atomicJson(path.join(deadDir, 'worker.json'), { pid: deadPid, startedAt: Date.now() });
  const deadRes = await call('a', 'review_result', { requestId: deadId });
  assert.equal(deadRes.status, 'pending');
  assert.match(deadRes.reason, /exited without writing/);
  // Space-in-path + zero DEP0190 regression via spawnCommand.
  const spaceDir = path.join(base, 'space dir');
  await mkdir(spaceDir, { recursive: true });
  const argFile = path.join(spaceDir, 'file with space.json');
  await writeFile(argFile, '{"ok":true}');
  const spawnUrl = new URL('../spawn-cmd.mjs', import.meta.url).href;
  let cmdPath;
  if (process.platform === 'win32') {
    cmdPath = path.join(spaceDir, 'echo args.cmd');
    await writeFile(cmdPath, '@echo off\r\necho ARG1=%~1\r\necho ARG2=%~2\r\n');
    const sp = spawnSync(process.execPath, ['--input-type=module', '-e',
      `import {spawnCommand} from ${JSON.stringify(spawnUrl)};
       const c=spawnCommand(${JSON.stringify(cmdPath)},[${JSON.stringify(argFile)},'hello world'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
       let o=''; c.stdout.on('data',d=>o+=d); c.on('close',code=>{ process.stdout.write(o); process.exit(code); });`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    assert.equal(sp.status, 0, sp.stderr);
    assert.equal(/DEP0190/.test(sp.stderr), false, sp.stderr);
    assert.match(sp.stdout, /ARG1=.*file with space\.json/);
    assert.match(sp.stdout, /ARG2=hello world/);
    // Also verify end-to-end .cmd reviewer in review_request and mixed-case task path on Windows.
    const wrapCmd = path.join(spaceDir, 'wrap reviewer.cmd');
    await writeFile(wrapCmd, `@echo off\r\n"${process.execPath}" "${adapter}" "%~1"\r\n`);
    const cmdManifest = path.join(base, 'win-cmd.json');
    await writeFile(cmdManifest, JSON.stringify({ id: 'win-cmd', runtime: 'win-cmd', mediaHarness: 'win-cmd-media',
      audio: true, command: wrapCmd, args: ['pass'] }));
    execFileSync(process.execPath, [registry, 'register', cmdManifest], { env, windowsHide: true });
    assert.equal((await submit('a', args({ task: 'TEST', reviewer: 'win-cmd' }))).status, 'pass');
  } else {
    cmdPath = path.join(spaceDir, 'echo args.mjs');
    await writeFile(cmdPath, `#!/usr/bin/env node\nconsole.log('ARG1=' + process.argv[2]); console.log('ARG2=' + process.argv[3]);\n`);
    await chmod(cmdPath, 0o755);
    const r = await new Promise((resolve, reject) => {
      const c = spawnCommand(cmdPath, [argFile, 'hello world'], { stdio: ['ignore', 'pipe', 'pipe'] });
      let o = ''; c.stdout.on('data', d => o += d);
      c.on('error', reject); c.on('close', code => resolve({ code, o }));
    });
    assert.equal(r.code, 0);
    assert.match(r.o, /ARG1=.*file with space\.json/);
    assert.match(r.o, /ARG2=hello world/);
  }
  const order = { task:'test', id:'narration', assignee:'b', brief:'Draft one line', deliverable:'One line of text' };
  const dispatch = (name, data) => call('dispatcher', name, data);
  const send = (who, revision, state) => call('maker-' + who, 'production_report',
    { task:order.task, id:order.id, revision, state, note:'fixture evidence' });
  const managerTools = (await rpc('dispatcher','tools/list',{})).tools.map(t => t.name);
  assert.equal(managerTools.length, 4);
  assert.ok(managerTools.every(t => t.startsWith('dispatch_')));
  const makerTools = (await rpc('maker-b','tools/list',{})).tools.map(t => t.name);
  assert.ok(makerTools.includes('production_inbox') && makerTools.includes('production_report'));
  assert.equal(makerTools.includes('review_request'), false);
  const missingProducer = spawnSync(process.execPath, [server, '--producer'], { encoding: 'utf8', windowsHide: true });
  assert.equal(missingProducer.status, 1);
  assert.match(missingProducer.stderr, /--producer/);
  await assert.rejects(call('maker-b','dispatch_assign',order),/Unknown tool/);
  await assert.rejects(call('maker-b','production_report',{task:'test',id:'narration',revision:0,state:'running',note:'x'}),/Invalid arguments/);
  await assert.rejects(call('maker-b','review_request',args()),/Unknown tool/);
  await assert.rejects(dispatch('video',{task:'test'}),/Unknown tool/);
  await assert.rejects(dispatch('production_report',{}),/Unknown tool/);
  await Promise.all([dispatch('dispatch_assign',order),dispatch('dispatch_assign',order)]);
  assert.equal((await call('maker-a','production_inbox',{})).length,0);
  assert.equal((await call('maker-b','production_inbox',{}))[0].revision,1);
  await assert.rejects(send('a',1,'running'),/unavailable/);
  await send('b',1,'running');
  await assert.rejects(send('b',1,'done'),/Stale revision/);
  await send('b',2,'blocked');
  await dispatch('dispatch_reassign',{task:'test',id:order.id,assignee:'a',revision:3,reason:'fixture reassignment'});
  await assert.rejects(send('b',4,'running'),/unavailable/);
  await send('a',4,'running');
  await send('a',5,'done');
  const boardRows = await dispatch('dispatch_board',{task:'test'});
  assert.equal(boardRows[0].state,'done');
  assert.ok(boardRows[0].created_at && boardRows[0].updated_at);
  assert.equal(boardRows[0].events.length, 6);
  assert.deepEqual(boardRows[0].events.map(e => `${e.action}:${e.state}`),
    ['assign:assigned','report:running','report:blocked','reassign:assigned','report:running','report:done']);
  assert.equal(boardRows[0].events[2].note, 'fixture evidence');
  const dbCheck = new DatabaseSync(path.join(base, 'out', '_production', 'board.sqlite'));
  try { assert.equal(dbCheck.prepare('PRAGMA journal_mode').get().journal_mode, 'wal'); }
  finally { dbCheck.close(); }
  assert.equal((await submit('a',args({reviewer:'b'}))).status,'pending');
  assert.match((await call('a','review_result',{requestId:request.requestId})).reason, /assigned to production/);
  const prevReg = process.env.ANIM_REVIEW_REGISTRY;
  process.env.ANIM_REVIEW_REGISTRY = env.ANIM_REVIEW_REGISTRY;
  try {
    await assert.rejects(applyDispatchPlan(base, 'guard', [null]), /Invalid dispatch operation/);
    await assert.rejects(applyDispatchPlan(base, 'guard', [{ kind: 'assign', id: 123, assignee: 'a', brief: 'x', deliverable: 'y' }]), /Invalid order id/);
    await assert.rejects(applyDispatchPlan(base, 'guard', [{ kind: 'reassign', id: 'o1', assignee: 'a', revision: 0, reason: 'r' }]), /positive integer revision/);
    const legacyRoot = path.join(base, 'legacy-root');
    await mkdir(path.join(legacyRoot, 'out', '_production'), { recursive: true });
    const legacyDb = new DatabaseSync(path.join(legacyRoot, 'out', '_production', 'board.sqlite'));
    legacyDb.exec(`CREATE TABLE orders(task TEXT, id TEXT, assignee TEXT NOT NULL, brief TEXT NOT NULL, deliverable TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'assigned', revision INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '', PRIMARY KEY(task,id));
      INSERT INTO orders(task,id,assignee,brief,deliverable) VALUES('old','o1','a','b','d');`);
    legacyDb.close();
    const migrated = await productionCall('dispatch_board', { task: 'old' }, { dispatcher: true, root: legacyRoot });
    assert.equal(migrated.length, 1);
    assert.equal(migrated[0].created_at, '');
    assert.deepEqual(migrated[0].events, []);
  } finally {
    if (prevReg === undefined) delete process.env.ANIM_REVIEW_REGISTRY;
    else process.env.ANIM_REVIEW_REGISTRY = prevReg;
  }
  const wbDir = path.join(base, 'wb-override');
  const wbCli = path.join(wbDir, 'versions', '1.2.3-rc.1', 'resources', 'app.asar.unpacked', 'cli', 'dist', 'codebuddy-lite-wb.mjs');
  await mkdir(path.dirname(wbCli), { recursive: true });
  await writeFile(path.join(wbDir, 'activation.record'), '1.0.0\n  1.2.3-rc.1  \n');
  await writeFile(wbCli, '// stub');
  assert.equal((await resolveDesktopLauncher('workbuddy', 'version', { ANIM_WORKBUDDY_DIR: wbDir })).prefix[0], wbCli);
  const dshDir = path.join(base, 'dsh-override');
  await mkdir(dshDir, { recursive: true });
  const dshExe = path.join(dshDir, 'dsh.exe');
  const dshCli = path.join(dshDir, 'cli.js');
  await writeFile(dshExe, 'stub');
  await writeFile(dshCli, '// stub');
  assert.equal((await resolveDesktopLauncher('deepseek-harness', 'version', { ANIM_DSH_EXE: dshExe, ANIM_DSH_CLI: dshCli })).exe, dshExe);
  await assert.rejects(resolveDesktopLauncher('workbuddy', 'version', { ANIM_WORKBUDDY_DIR: path.join(base, 'missing-wb') }), /review-registry\.mjs register/);
  const rollback = `import {applyDispatchPlan} from ${JSON.stringify(new URL('../production.mjs',import.meta.url).href)};
    await applyDispatchPlan(process.env.ANIM_REVIEW_ROOT,'rollback',[
      {kind:'assign',id:'one',assignee:'a',brief:'first',deliverable:'output'},
      {kind:'assign',id:'two',assignee:'missing',brief:'second',deliverable:'output'}]);`;
  assert.throws(() => execFileSync(process.execPath,['--input-type=module','-e',rollback],{env,stdio:'pipe'}));
  assert.deepEqual(await dispatch('dispatch_board',{task:'rollback'}),[]);
  console.log('PASS dedicated dispatcher: assignment, isolation, blocked, reassignment, ownership, version conflicts and completion');
  await writeFile(candidate,'changed');
  assert.equal((await call('a','review_result',{requestId:request.requestId})).status,'pending');
  console.log('PASS review MCP: registration, both directions, auto selection, blind seal, narrative veto, audio capability, isolation, concurrent retry, invalid reply and stale evidence');
} finally { await rm(base, {recursive:true,force:true}); }
