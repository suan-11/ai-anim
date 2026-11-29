#!/usr/bin/env node
/** Execute the real review command with adapters, checking failures across its full lifetime. */
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { prepareOpeningEvidence, invalidateOpeningEvidence } from '../scripts/lib/opening-evidence.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'anim-review-lifecycle-'));
const noop = () => {};
const options = new Map([['round', '1'], ['samples', '1']]);
let source = 'A', loadError = false, changeDuringFrames = false, changeDuringLint = false;
const outDir = path.join(root, 'out', 'fixture', 'review', 'round-1');
const evidence = path.join(outDir, 'opening', 'evidence.json');
const previous = () => { prepareOpeningEvidence(outDir, {}); fs.writeFileSync(evidence, 'old approval'); };
const info = { fps: 12, scale: 1, duration: 4, timeline: [{id:'hook',start:0,end:4}] };
const code = fs.readFileSync(new URL('../scripts/cmd/review.mjs', import.meta.url), 'utf8')
  .split('\n').filter(line => !line.startsWith('import ') && !line.startsWith('export {')).join('\n');
const context = vm.createContext({ ...fs, path, Buffer, console, process: {exitCode:0}, ROOT:root,
  flag: key => options.get(key) === true, opt: (key, fallback) => options.has(key) ? options.get(key) : fallback,
  pickTask: () => 'fixture', taskOut: (_,file) => path.join('out','fixture',file),
  log:noop,warn:noop,die:message=>{throw new Error(message);},
  openingContentSignature:()=>source, prepareOpeningEvidence, invalidateOpeningEvidence,
  openSession:async()=>{if(loadError) throw new Error('load failed');},closeSession:async()=>{},
  getSession:()=>({info,page:{}}),reportErrors:()=>[],readTaskRhythm:()=>null,
  rhythmStructure:()=>({lines:[]}),checkOpeningGate:async()=>({lines:[],source:'approved-A',contentSource:'A',opening:{events:[]}}),
  captureOpening:async args=>{prepareOpeningEvidence(args.outDir,{});fs.writeFileSync(evidence,'new pending evidence');return {status:'pending'};},
  resolveAudioTracks:()=>({packaging:null}),
  renderReviewStill:async()=>{if(changeDuringFrames)source='B';return {png:'data:image/png;base64,AA==',samples:1};},
  planBoard:()=>({times:[],labels:[]}),collectRenderErrors:async()=>({count:0,text:[]}),
  spawnSync:()=>{if(changeDuringLint)source='B';return {stdout:'{}',stderr:''};},
});
vm.runInContext(code,context,{filename:'scripts/cmd/review.mjs'});
try {
  previous(); loadError=true;
  await assert.rejects(()=>context.cmdReview(),/load failed/);
  assert(!fs.existsSync(evidence),'failed full review load cannot leave its previous approval');
  loadError=false; changeDuringFrames=true;
  await assert.rejects(()=>context.cmdReview(),/源码|素材/);
  assert(!fs.existsSync(evidence),'source mutation after opening capture invalidates all evidence');
  source='A';changeDuringFrames=false;changeDuringLint=true;
  await assert.rejects(()=>context.cmdReview(),/源码|素材/);
  assert(!fs.existsSync(evidence),'source mutation during post-render lint invalidates evidence');
  source='A';changeDuringLint=false;
  await context.cmdReview();
  assert(fs.existsSync(evidence) && fs.existsSync(path.join(outDir,'index.md')),'unchanged review still produces its package');
  options.set('tol','.1');
  await assert.rejects(()=>context.cmdReview({renderer:'remotion'}),/tol/);
} finally { fs.rmSync(root,{recursive:true,force:true}); }
console.log('PASS review lifecycle: failed load, later source changes, successful package, unsupported options');
