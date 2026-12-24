import timing from './audio/timing.mjs';
// Place detail cuts just before the line they illustrate, snapped to 30 fps.
const inserts={mechanism:[1,'focus'],switch:[1,'off'],exception:[2,'cross'],count:[2,'estimate'],close:[1,'return']};
const blend=4/30;
export const frames=timing.scenes.flatMap((s,i)=>{
  const duration=s.slot-(i===timing.scenes.length-1?0:timing.overlap-blend);
  const shot={...s,slot:duration,overlap:i?blend:0,parent:s.id,offset:0,parentSlot:s.slot};
  if(!inserts[s.id])return [shot];
  const [line,id]=inserts[s.id];
  const offset=Math.round((s.lines[line].offset-(s.id==='switch'?0:.08))*30)/30;
  const second={...shot,id,offset,start:s.start+offset,slot:duration-offset,overlap:0};
  // The two type blocks meet, then the lens takes over on a new clock.
  if(s.id==='mechanism')return [
    {...shot,id:'imprint',parent:'reveal',offset:s.start-timing.scenes[i-1].start,slot:offset},
    {...second,offset:0,parentSlot:s.slot-offset},
  ];
  return [{...shot,slot:offset},second];
});
