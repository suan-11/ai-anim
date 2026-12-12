import {plate, ease, mix, frac, pop, TAU} from './_press.js';
const {sin,cos}=Math;
export const hook=plate('hook','两个空，缺哪个词？','LLAMA 3.1  /  8B INSTRUCT',(p,t,g)=>{
  const {ink,red,blue,cream,pale,shade,beam,dot,oval,star,computer,book,nucleus,roman,label,line}=p;
  const k=ease(t,.48,.8), pulse=pop(t,.53),push=ease(t,1.46,2.71),x=375-46*push;
  const r=138+49*pulse+31*push+8*sin(g*4);
  for(let i=0;i<2;i++){
    const X=i?1920-x:x,side=i?-1:1;
    oval(X,494,238,243,i?shade:pale);
    beam(X,484,960,484,g,i?red:blue,113,.15*i);
    const u=ease(t,.02,.68);if(u<1)dot(mix(X,960,u),484,22,red,ink,5);
    for(let j=0;j<4;j++)star(X+side*(157+j*27),290-33*sin(j),j%2?10:18,i?red:blue,g*.34);
  }
  for(let j=0;j<24;j++){
    const a=j*TAU/24,burst=frac((t+.18)/2.65),l=r+44+21*burst;
    const d=(1-burst)*k*(31+36*sin(j*5)**2);
    if(Math.abs(sin(a))>.47 && (sin(a)<.85||l+d<271))line(960+l*cos(a),484+l*sin(a),960+(l+d)*cos(a),484+(l+d)*sin(a),j%3?red:ink,4);
  }
  computer(x,483+10*sin(t*2),1.08-.14*push,t,-.085+.038*sin(2*g));book(1920-x,483+12*cos(t*2),1.14-.17*push,t+1.55,.09-.03*cos(2*g));
  nucleus(960,484,r,g,k);roman('?',955,540+7*push,(172+28*push)*pop(t,.74),cream);
  label('软件名',x,824,47);label('福音书名',1920-x,824,47);label('同一个神经元',960,833,60,ink);
});
export const mechanism=plate('mechanism','先估算，再验证','J-LENS   /   GURNEE ET AL.   2026',(p,t,g)=>{
  const {c,ink,red,blue,pale,cream,paper,gold,beam,arrow,line,path,oval,arc,dot,star,label,roman,mono,nucleus,group}=p;
  const fold=ease(t,.52,1.65),focus=ease(t,1.77,3.1),show=ease(t,2.89,3.33), y=487;
  const q=ease(t,.14,.96);nucleus(297,y,122+8*sin(3*t),g);star(297,y,55,cream,g*.21);
  label('神经元信号',297,827,46);
  for(let j=-4;j<=4;j++){
    const y1=y+j*(26+12*fold)+sin(t*2.7+j)*9;
    const pts=Array.from({length:69},(_,i)=>{const u=i/68;return [mix(404,1360,u),y+sin(Math.PI*u)*(y1-y+15*sin(3*t+u*8+j))+(1-.59*focus)*j*34*u]});
    path(pts,null,j===0?red:blue,j===0?6:2.7,false);dot(...pts[Math.floor(frac(.41*g+.055*j)*68)],j===0?13:7,j===0?red:blue);
  }
  arrow(433,y,435+266*q,y,red,16,43);
  for(let i=-2;i<=2;i++){
    const x=940+i*121*(1-fold), rx=mix(48,122,fold), ry=225+fold*32+9*sin(t*1.8+i);
    group(x,y,1,0,()=>{
      oval(7,6,rx,ry,ink,ink,4);oval(0,0,rx,ry,i===2?pale:cream,ink,5);
      for(let j=-15;j<=15;j++){
        const u=j/16,w=Math.sqrt(1-u*u)*rx;
        line(-w*.87,u*ry,w*.87,u*ry,blue,1.7);
      }
      for(let j=-2;j<=2;j++)oval(0,0,rx*(.44+.19*j),ry-8,null,blue,1.5);
      oval(-rx*.42,-ry*.19,rx*.16,ry*.46,cream);
      dot(0,0,17+9*sin(t*4-i),red,ink,4);
    },i===2?1:1-fold);
  }
  label('后续层',942,823,48,ink,{alpha:1-fold});
  label('雅可比透镜',940,827,46,ink,{alpha:fold});roman('J-lens',938,191,64,ink,{alpha:fold});
  if(fold>0){arrow(1066,y,1123+289*focus,y,red,13*fold,33);star(1066,y,47*fold,gold,g);}
  const x=1585;
  label('不同题目',589,233,40,blue,{alpha:ease(t,.3,.72)});
  label('平均加分',1242,233,40,red,{alpha:ease(t,2.08,2.65)});
  for(let i=-2;i<=2;i++){
    const h=i*103*(1+.22*show),w=(99+30*cos(i*8+t*3))*(i===0?1-ease(t,1.41,1.74):1-.66*show);
    if(w>0)line(x-w,y+h,x+w,y+h,i===0?red:ink,24);
  }
  roman('John',x+21,y+34+9*show,96+29*show,show>.3?red:ink,{alpha:ease(t,1.74,2.07)*(.6+.4*show)});label('候选词',x,829,46);
});
export const close=plate('close','回到两道填空题','SHONE & DUNLAP   /   ANTHROPIC   2026',(p,t,g)=>{
  const {ink,blue,red,cream,pale,shade,paper,gold,line,dot,oval,star,nucleus,computer,book,beam,roman,label,mono,group}=p;
  const pull=ease(t,3.35,4.26),hit=pop(t,6.22), y=495;
  if(pull<1){
    const sweep=ease(t,.11,2.8);
    for(let i=0;i<100;i++){
      const a=(i%10),b=Math.floor(i/10),u=ease(t,3.19+b*.02,3.96+b*.02);
      const x=mix(236+56*a,917,u),Y=mix(237+56*b,y,u);
      const query=[13,26,41,55,68,73,86].includes(i)?ease(sweep,b*.09+.02,b*.09+.15)*(1-u):0;
      dot(x,Y,(19+2*sin(3*t+i)+6*query)*(1-u),i===0?red:blue,ink,3);
      if(query>0){
        const r=8*query;
        p.arc(x,Y-5,r,Math.PI,Math.PI*2.5,cream,4*query);
        line(x,Y-5+r,x,Y+7,cream,4*query);dot(x,Y+13,2.6*query,cream);
      }
    }
    const a=(1-ease(t,3.06,3.42));
    if(a>0)line(192,206+571*sweep,773,206+571*sweep,red,4*a);
    label('未检出两种用途',1330,374,73,ink,{alpha:a});roman('≠',1330,550,180,red,{alpha:ease(t,1.32,1.75)*a});
    label('只做一件事',1330,688,72,ink,{alpha:ease(t,1.96,2.38)*a});
  }
  if(pull>0){
    p.c.save();p.c.globalAlpha*=pull;
    const still=mix(g,g-t+7.16,ease(t,6.82,7.16));
    for(let i=0;i<2;i++){
      const x=mix(-245,360,pull),Y=305+379*i;
      oval(x,Y,179,152,i?shade:pale);beam(x,Y,935,y,still,i?red:blue,60,.2*i);
      if(i)book(x,Y,.72,still+.8,.08);else computer(x,Y,.72,still,-.07);
    }
    beam(952,y,1510,y,still,red,91,0);nucleus(935,y,160*pull-18*ease(t,6.58,7.02),still);star(935,y,(76-34*ease(t,6.61,7.08))*pull,cream,.04*still);
    const x=1495;
    oval(x,y,273*pull,181*pull,ink);oval(x-7,y-9,273*pull,181*pull,hit>.4?red:cream,ink,6);
    roman('John',x-6,y+45,162*hit,cream);roman('?',x-9,y+58,167,ink,{alpha:pull*(1-ease(t,5.92,6.23))});
    label('神经元',935,787,48,ink,{alpha:pull});label('更容易选中的词',x,787,46,ink,{alpha:pull});label('两个话题',360,866,45,ink,{alpha:pull});
    for(let j=0;j<3;j++)star(x-157+156*j,246-37*(j%2),27*hit,red,.3+j*.5);
    p.c.restore();
  }
});
