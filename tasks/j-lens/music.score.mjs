import {n,chordAt} from '../../scripts/lib/music/compose.mjs';
import timing from './audio/timing.mjs';
const at=(bar,beat=0)=>(4*bar+beat)*timing.beat;
export const cues=timing.scenes.map(({id,start,slot})=>({id,at:start,dur:slot}));
const felt=[],wood=[],bass=[],chimes=[];
const book=[[38,57,60,64,65],[43,59,62,64,69],[36,55,59,62,64],[41,57,60,64,67],[35,57,62,66,69],[40,55,59,62,66],[33,55,59,61,64],[38,57,60,64,65]];
const endBar=Math.floor((timing.total-1.4)/(4*timing.beat));
for(let b=0;b<endBar;b++){
  const h=book[(Math.floor(b/2)+(b>=18?2:0))%8], part=cues.findLastIndex(s=>s.at<=at(b));
  const quiet=[3,6].includes(part), o=b%2, v=quiet?42:56;
  if(!o) bass.push(n(at(b),1.08,h[0],v+8));
  felt.push(chordAt(at(b,o?0.5:0),o?.82:1.2,[h[1],h[2],h[4]],v-3));
  if(o&&!quiet)bass.push(n(at(b,2.5),0.45,h[0]+7,v));
  const motif=o?[3,1,2,4]:[1,2,4,3];
  for(const [j,p] of motif.entries()) {
    if((quiet&&j!==1)||(!o&&j===2)||(b%4===3&&j===3))continue;
    wood.push(n(at(b,[0,1.5,2,3.5][j]),0.19,h[p]+(part===4?12:0),v+8-j*3));
  }
}
for(const [i,s] of cues.entries()){
  const h=book[(Math.floor(s.at/3.2)+(s.at>=28.8?2:0))%8];
  chimes.push(n(s.at,1.1,h[3]+12,61),n(s.at+.4,.95,h[2]+12,48));
}
const accents={hook:[.8],reveal:[3.45,6.16],mechanism:[1.7,6.3],switch:[4.23,6.22],exception:[4.2,9.48],count:[4.74,10.08],close:[6.36]};
for(const {id,at:start} of cues) for(const delta of accents[id]) chimes.push(n(start+delta,1.25,81,55));
felt.push(chordAt(at(endBar),timing.total-at(endBar)-.18,[50,57,62,64,66],62));
chimes.push(n(at(endBar),1.8,74,65));
export default {title:'同一个词',bpm:timing.bpm,durationSec:timing.total,effects:{reverb:1},tracks:[
  {name:'felt',instrument:'epiano',notes:felt,gainDb:-7,pan:-.15,reverb:.23},
  {name:'wood',instrument:'marimba',notes:wood,gainDb:-9,pan:.16,reverb:.22},
  {name:'low',instrument:'pizzicato',notes:bass,gainDb:-8,pan:0,reverb:.12},
  {name:'ink',instrument:'vibraphone',notes:chimes,gainDb:-12,pan:.12,reverb:.34},
]};
