import {plate, ease, ramp, frac, mix, TAU} from './_press.js';
const {sin,cos}=Math;
export const reveal=plate('reveal','两道英文填空题','FIG. 1   /   L28  n2760',(p,t,g)=>{
  const {ink,red,blue,pale,cream,gold,paper,group,box,line,dot,star,computer,book,label,roman,beam}=p;
  const merge=ease(t,8.36,9.76),back=1-ease(t,8.02,8.53),x=966, scale=1+merge*.39;
  const a=ease(t,3.29,3.64),b=ease(t,5.98,6.33);
  const gap=176*(1-merge);
  const source=ease(t,8.18,8.77);
  if(source>0){
    for(let j=0;j<2;j++){
      const X=j?1554:376,Y=498+(j?gap:-gap);
      beam(X,Y,x,Y,g,j?red:blue,91*source,.2*j);
      group(X,Y,source*.76, j?.08:-.08,()=>j?book(0,0,1,g):computer(0,0,1,g));
    }
  }
  for(let i=0;i<2;i++){
    const y=498+(i?gap:-gap),k=i?b:a, q=i?6.16:3.45;
    const u=ease(t,.14+i*.31,.87+i*.31);
    if(back>0){
      const X=i?1567:361;
      group(X,y,.73+.085*sin(t*2.5+i),i?.062:-.064,()=>i?book(0,0,1,t+1.45):computer(0,0,1,t),back);
      line(X+(i?-160:160),y,mix(X+(i?-160:160),x+(i?199:-199),u),y,i?red:blue,5);
      if(u>0)dot(mix(X+(i?-160:160),x+(i?199:-199),u*frac(g*.73)),y,12,i?red:blue,ink,3);
      roman(i?'Gospel of':'the Ripper',i?694:1232,y+31,94,ink,{anchor:i?'right':'left',alpha:u*back});
    }
    if(i&&merge>=.53)continue;
    const bounce=1+.055*Math.sin((t-q)*7)*ramp(t,q,q+.25,q+.27,q+.54);
    group(x,y,scale*bounce,0,()=>{
      box(-196,-111,415,230,ink,null,0,13);box(-207,-123,415,230,k>.08?red:cream,ink,6,12);
      for(let side of [-1,1])for(let v of [-1,1])dot(side*188,v*96-8,5,ink);
      if(k<.18)line(-127*(1-k/.18),43,127*(1-k/.18),43,blue,7);
    },i?1-ease(merge,.16,.52):1);
    roman('John',x-7,y+42*scale+(1-k)*36,139*scale*bounce,cream,{alpha:ease(k,.18,.9)*(i?1-ease(merge,.16,.52):1)});
  }
  for(let i=0;i<12;i++){
    let v=i*TAU/12+.08*sin(g*2);star(x+435*cos(v),498+247*sin(v),merge*(i%2?19:29),i%2?blue:red,v+g*.2);
  }
  label('同一个词',x,854,55,ink,{alpha:ease(merge,.68,1)});
});

function cDash(p,[x,y],[X,Y],col,w){const {c,line}=p;c.save();c.setLineDash?.([13,12]);line(x,y,X,Y,col,w);c.restore()}
export const ablation=plate('switch','同一道题，做两遍','概率变化示意',(p,t,g)=>{
  const {ink,red,blue,pale,cream,shade,box,line,dot,arrow,star,nucleus,label,roman,beam,computer}=p;
  const base=ease(t,.38,1.76),again=ease(t,3.07,3.49),off=ease(t,3.99,4.49),fall=ease(t,5.96,6.65);
  const x=766,y=459;
  beam(394,y,x,y,t,blue,57);beam(x,y,1130,y,g,off>.5?ink:red,45,0,1-off);
  computer(320,y+6*sin(2*g),.84,g,-.04);
  line(133,697,216,697,red,6);roman('the Ripper',354,701,44,ink);
  label('原题',320,808,46);
  nucleus(x,y,140+6*sin(3*g),t,1-off);star(x,y,57*(1-off),cream,g*.13);
  label('0',x,y+39,108,cream,{alpha:ease(off,.53,1)});
  line(920,553,1061,553,ink,8);dot(921,553,12,ink);dot(1061,553,12,ink);
  line(921,553,921+140*cos(-off*.86),553+140*sin(-off*.86),red,15);
  label('开启',766,808,46,ink,{alpha:1-ease(off,0,.47)});label('关掉',766,808,46,blue,{alpha:ease(off,.53,1)});
  box(1115,244,601,470,cream,ink,6,17);
  roman('John',1255,204,82,ink);label('被选中的概率',1545,199,43);
  line(1160,665,1668,665,ink,6);
  for(let i=0;i<2;i++){
    const X=1271+271*i,show=i?again:base;
    const h=show*(353-(i?192*fall:0));
    if(h>1&&(!i||fall>0))box(X-83,663-h,166,h,i?blue:red,ink,5,5);
    label(i?'第二遍':'第一遍',X,805,46,i?blue:ink,{alpha:i?again:1});
  }
  if(base===1)cDash(p,[1167,310],[1662,310],ink,3);
  if(fall>0)arrow(1542,327,1542,327+148*fall,red,13,34);
  if(again>0&&fall===0){roman('?',1542,534,150,ink,{alpha:again})}
});
