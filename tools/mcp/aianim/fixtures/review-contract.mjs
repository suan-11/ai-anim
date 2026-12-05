import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { ffmpegCmd } from '../../../../scripts/lib/cli/media.mjs';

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
    ['aa-installed','desktop','desktop-media',false,'unverified']]) {
    const manifest = path.join(base, id + '.json');
    await writeFile(manifest, JSON.stringify({ id,runtime,mediaHarness,audio,command:process.execPath,args:[adapter,mode],
      ...(mode === 'unverified' && { video: false }) }));
    execFileSync(process.execPath, [registry, 'register', manifest], { env, windowsHide: true });
  }
  assert.equal((await rpc('a','tools/list',{})).tools.length >= 10, true);
  const entries = (await call('a','review_harnesses',{})).harnesses;
  assert.equal(entries.length, 7);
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
  assert.match((await submit('a',args({reviewer:'broken'}))).reason,/JSON/);
  const order = { task:'test', id:'narration', assignee:'b', brief:'Draft one line', deliverable:'One line of text' };
  const dispatch = (name, data) => call('dispatcher', name, data);
  const send = (who, revision, state) => call('maker-' + who, 'production_report',
    { task:order.task, id:order.id, revision, state, note:'fixture evidence' });
  const managerTools = (await rpc('dispatcher','tools/list',{})).tools.map(t => t.name);
  assert.equal(managerTools.length, 4);
  assert.ok(managerTools.every(t => t.startsWith('dispatch_')));
  await assert.rejects(call('maker-b','dispatch_assign',order),/Unknown tool/);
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
  assert.equal((await dispatch('dispatch_board',{task:'test'}))[0].state,'done');
  assert.equal((await submit('a',args({reviewer:'b'}))).status,'pending');
  assert.match((await call('a','review_result',{requestId:request.requestId})).reason, /assigned to production/);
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
