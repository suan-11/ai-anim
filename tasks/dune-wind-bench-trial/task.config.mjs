import {seq, cut} from '../../src/timeline.js';
import brief from './brief.mjs';
import {bench} from './scenes/bench.js';
const segmentDiff = {
  hook: ['position', 'focus'],
  signature: ['shape', 'visibility'],
  fan: ['position', 'material'],
  mechanism: ['position', 'focus'],
  close: ['position', 'shape', 'light'],
};
export default {
  title:'沙尖还会对准这根针吗？', width:960, height:540, fps:24,
  style:{ name:'noir', captions:{size:26,bg:0.44,hold:0.06}, post:{grain:0,bloom:0,vignette:0.08} },
  captions:true, narration:'./audio/narration.json', audio:{music:'./audio/music.flac',vo:'./audio/voice.flac',mix:'./audio/mix.flac'},
  timeline:seq(brief.segments.map(s=>cut(bench(s.id,s.at),{dur:s.dur,maxSamples:8,
    focus:{x:60,y:145,w:840,h:338},state:{diff:segmentDiff[s.id]},relayTo:s.relayTo}))),
};
