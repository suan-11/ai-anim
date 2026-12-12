import { seq, cut } from '../../src/timeline.js';
import { frames } from './edit.mjs';
import { worldPass } from '../../src/kit/index.js';
export const world = ctx => worldPass(ctx,{motif:'paper', vignette:0.04});
import { hook, mechanism, close } from './scenes/key.js';
import { reveal, ablation } from './scenes/readout.js';
import { exception, count } from './scenes/audit.js';
const illustrations = {hook,reveal,mechanism,switch:ablation,exception,count,close};
const subjects = {
  mechanism:[552,248,894,524], switch:[584,235,1148,477], off:[1093,135,648,597],
  exception:[930,172,860,590], cross:[930,172,860,590], count:[280,157,1197,705], estimate:[154,363,1536,433], close:[202,172,1345,662],
};
export default {
  title:'两个问题，一个 John', width:1920, height:1080, fps:30, scale:1,
  style:{name:'paper',fonts:{sans:"'Archivo', 'Microsoft YaHei', 'SimHei'",serif:"'Georgia', 'Times New Roman', 'SimSun', serif"},
    grid:{pad:88,captionBand:[934,1036]},captions:{position:'bottom',size:48,bg:0,weight:600,hold:0.12,fade:0.07,maxCharsPerLine:32,padY:6},
    post:{grain:0.026,ca:0,vignette:0.05,halation:0,bloom:0,contrast:1,shoulder:0.99}},
  palette:{ink:'#f6f0df',bone:'#152745',signal:'#e94d22',cyan:'#4059cb'},
  narration:'./audio/narration.json', captions:true,
  audio:{music:'./audio/music.wav',vo:'./audio/j-lens-vo.mp3',mix:'./audio/j-lens-mix.mp3'},
  timeline:seq(frames.map(({id,parent,offset,start,slot,overlap,stretch,parentSlot},i)=>{
    const [x,y,w,h]=subjects[id]??subjects[parent]??[142,170,1636,690];
    return cut({...illustrations[parent],id},{id,at:start,dur:slot,overlap,
      world:'auto',handlesTransition:true,focus:{x,y,w,h},params:{stretch,slot,offset,parentSlot},
      state:{from:[frames[i-1]?.id??'ink'],to:[id],diff:['shape','position','light']},
      relayTo:i===frames.length-1?'':'ink-core'});
  })),
};
