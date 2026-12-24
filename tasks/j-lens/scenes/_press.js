import timing from '../audio/timing.mjs';
import { makeShot } from '../../../src/kit/index.js';
import { css } from '../../../src/core/util.js';
export const TAU = 2*Math.PI;
export const mix = (a,b,k)=>a+(b-a)*k;
export const sat = v=>Math.min(1,Math.max(0,v));
export function ease(t,a,b){const k=sat((t-a)/(b-a));return k*k*(3-2*k)}
export const ramp = (t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
export const pop = (t,a)=>t<a?0:1-Math.exp(-7*(t-a))*Math.cos(10*(t-a));
export const frac = x=>x-Math.floor(x);
const {sin,cos}=Math;
export function press(ctx){
  const c=ctx.text.ctx, {P,type}=ctx;
  const ink=css(P.bone), red=css(P.signal), blue=css(P.cyan), paper=css(P.ink);
  const pale='#c6d2f7', cream='#fff9e9', shade='#d9cdb5', gold='#ffbf4a';
  function group(x,y,s,r,fn,alpha=1){if(alpha<=0||s<=.001)return;c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);c.globalAlpha*=sat(alpha);fn();c.restore()}
  function shape(fill,stroke,w=4){if(fill){c.fillStyle=fill;c.fill()}if(stroke&&w>0){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}}
  function line(x,y,X,Y,col=ink,w=4){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);shape(null,col,w)}
  function path(pts,fill,stroke=ink,w=4,close=true){c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);if(close)c.closePath();shape(fill,stroke,w)}
  function box(x,y,W,H,f,st=ink,w=4,r=0){c.beginPath();if(r&&c.roundRect)c.roundRect(x,y,W,H,r);else c.rect(x,y,W,H);shape(f,st,w)}
  function dot(x,y,r,f,st=null,w=4){if(r<=0)return;c.beginPath();c.arc(x,y,r,0,TAU);shape(f,st,w)}
  function oval(x,y,rx,ry,f,st=null,w=4){if(rx<=0||ry<=0)return;c.beginPath();if(c.ellipse)c.ellipse(x,y,rx,ry,0,0,TAU);else c.arc(x,y,rx,0,TAU);shape(f,st,w)}
  function arc(x,y,r,a,b,col,w=5){c.beginPath();c.arc(x,y,r,a,b);shape(null,col,w)}
  function label(str,x,y,size=40,color=ink,opts={}){if(!str||opts.alpha<=.001||size<1)return;type.writeLine(str,x,y,{size,anchor:'center',weight:700,color,...opts})}
  function roman(str,x,y,size,color=ink,opts={}){label(str,x,y,size,color,{family:'serif',italic:true,tracking:-size*.036,...opts})}
  function mono(str,x,y,size=26,color=ink,opts={}){label(str,x,y,size,color,{family:'mono',weight:600,tracking:1,...opts})}
  function arrow(x,y,X,Y,col=red,w=14,head=w*2.3){const a=Math.atan2(Y-y,X-x),l=Math.hypot(X-x,Y-y);if(l<2)return;head=Math.min(head,l);group(x,y,1,a,()=>{line(0,0,l-head*.7,0,col,w);path([[l,0],[l-head,-head*.55],[l-head,head*.55]],col,col,1)})}
  function hatch(x,y,w,h,col=ink,step=10){for(let a=0;a<w+h;a+=step)line(x+Math.max(0,a-h),y+Math.min(a,h),x+Math.min(a,w),y+Math.max(0,a-w),col,1.8)}
  function star(x,y,r,col=red,rot=0){group(x,y,1,rot,()=>path(Array.from({length:16},(_,i)=>{let a=i*TAU/16,d=r*(i%2?.24:i%4?.68:1);return [cos(a)*d,sin(a)*d]}),col,null))}
  function beam(x,y,X,Y,t,col=red,A=90,phase=0,run=1){
    const point=(u,j)=>[mix(x,X,u),mix(y,Y,u)+sin(u*Math.PI)*(A*j+13*sin(5*u+t*2+phase+j))];
    for(let i=-4;i<=4;i++){
      const j=i/4,points=Array.from({length:41},(_,m)=>point(m/40,j));
      path(points,null,i===0?ink:col,i===0?6:2.3,false);
      const u=frac(.52*t+.23*j+phase);
      if(run>0)dot(...point(u,j),(i===0?12:6)*run,i===0?gold:col,ink,1.7);
    }
  }
  function nucleus(x,y,r,t,active=1){group(x,y,r/150,0,()=>{
    const a=.14*t;
    dot(8,14,155,ink);dot(0,0,155,cream,ink,6);
    for(let j=0;j<42;j++){
      const v=j*TAU/42+a,l=170+13*sin(j*11+t*2)+13*cos(j*5+t);
      line(143*cos(v),143*sin(v),l*cos(v),l*sin(v),ink,j%3?3:5);
      if(j%3===0)dot(l*cos(v),l*sin(v),7,j%2?blue:gold,ink,3);
    }
    dot(0,0,136,blue,ink,5);dot(0,0,130*active,red,ink,4);
    for(let i=0;i<12;i++){
      const v=i*TAU/12-a*1.8;
      arc(48*cos(v),48*sin(v),73,v-1.3,v+1.3,cream,2.4);
    }
    dot(0,0,86,ink,cream,3);dot(-2,-3,78,active>.55?red:blue,ink,4);
    arc(0,0,145,a,a+2.2,red,5);arc(0,0,145,a+3.14,a+5.34,blue,5);
  })}
  function computer(x,y,s,t,tilt=0){group(x,y,s,tilt,()=>{
    oval(3,164,205,22,shade);path([[-149,-148],[-104,-173],[163,-173],[191,-145],[191,72],[145,102]],blue,ink,6);
    box(-158,-151,312,258,pale,ink,6,22);box(-137,-132,268,184,cream,ink,5,14);
    box(-121,-118,236,154,ink,ink,3,13);
    for(let i=0;i<5;i++){
      const k=i===4?(.5+.46*Math.sin(t*3)):1;
      box(-98,-95+i*25,16,9,i%2?cream:gold,null);box(-68,-95+i*25,(i%2?105:65)*k,9,i%2?pale:cream,null);
      if(i%2===0)box(13,-95+i*25,36,9,red,null);
    }
    group(66+17*sin(t*2),-25+16*cos(2*t),1,-.2,()=>path([[-22,-24],[28,8],[6,12],[16,39],[0,45],[-10,17],[-27,34]],cream,ink,4));
    dot(-119,78,10,red,ink,3);box(5,70,115,12,ink,null);for(let i=0;i<6;i++)line(166,-103+i*12,181,-111+i*12,ink,4);
    path([[-152,120],[136,120],[174,164],[-193,164]],cream,ink,5);box(-193,164,367,12,blue,ink,4,2);
    for(let j=0;j<3;j++)for(let i=0;i<12;i++)box(-149+i*24-j*3,127+j*11,17,6,i===10&&j===1?red:ink,null);
  })}
  function book(x,y,s,t,tilt=0){group(x,y,s,tilt,()=>{
    oval(0,173,195,17,shade);
    const page=(d,drop,angle,f)=>{const pts=[];for(let i=0;i<=24;i++){let u=i/24;pts.push([d*u*angle,-102-47*sin(Math.PI*.86*u)+drop])}for(let i=24;i>=0;i--){let u=i/24;pts.push([d*u*angle,140-47*sin(Math.PI*.86*u)+drop])}path(pts,f,ink,4)};
    for(const d of [-1,1]){
      page(d,24,194,red);page(d,15,183,cream);page(d,8,177,cream);page(d,0,170,cream);
      for(let k=0;k<11;k++){
        const x0=d===-1&&k<6?0:1;if(!x0)continue;
        const pts=Array.from({length:16},(_,j)=>{let u=.14+(k===10?.47:.72)*j/15;return[d*170*u,-75+k*19-47*sin(Math.PI*.86*u)]});path(pts,null,k===0?red:ink,k===0?7:3,false);
      }
    }
    box(-102,-106,20,90,red,null);box(-124,-81,64,19,red,null);
    const k=(1+sin(t*2))*.5;path([[16,-119],[37,-128],[40+9*k,167],[26,151],[15,169]],blue,ink,3);
    const turn=frac(t/3.3);if(turn<.41){const flip=sin(turn/.41*Math.PI);page(1,-24*flip,158*flip,cream);}
  })}
  return {c,ink,red,blue,paper,pale,cream,shade,gold,group,shape,line,path,box,dot,oval,arc,label,roman,mono,arrow,hatch,star,beam,nucleus,computer,book};
}
export function plate(id,topic,source,draw){return makeShot(id,{
  draw(ctx,{k,dx,dy}){
    const {gl,text,comp,f}=ctx;text.clear();const p=press(ctx),{c,ink,red,blue,mono,label,line,dot}=p;
    const t=f.lt+(ctx.params?.offset??0),g=f.t;c.save();c.lineJoin='round';c.lineCap='round';
    c.translate(dx*.72,dy*.55);
    const last=id==='close',hold=last?ease(t,6.75,7.31):0;
    const phase=g-hold*Math.max(0,t-7.31);
    // Each page has the same register marks. Only the subject moves between them.
    for(const x of [98,1822])for(const y of [92,903]){line(x-12,y,x+12,y,ink,2);line(x,y-12,x,y+12,ink,2);dot(x,y,4,red)}
    for(let i=0;i<5;i++)dot(151+23*i,91,7+2*sin(g*3-i),i===0?red:i===1?blue:ink);
    label(topic,277,103,32,ink,{anchor:'left',tracking:2});mono(source,1766,101,25,ink,{anchor:'right'});
    line(142,904,1778,904,ink,2);line(142,904,142+1636*sat(g/timing.total),904,red,6);dot(142+1636*sat(g/timing.total),904,6,red);
    draw(p,t,phase,ctx);c.restore();text.upload();comp.draw(gl,text,ctx.out,{premult:false,opacity:ease(k,.22,.57)});
    const zoom=1.006+.007*(1+sin(.49*phase))+.011*sin(Math.PI*phase/8.4)**2;
    return {zoom,shake:[0,0],grain:.024,ca:0,bloom:0,vignette:.035,fade:last?ease(t,ctx.params.parentSlot-.64,ctx.params.parentSlot-.01):0};
  }
})}
