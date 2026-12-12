import {plate,ease,mix,TAU} from './_press.js';
const {sin,cos}=Math;
function city(p,x,y,t,fl,k){const {ink,blue,red,pale,cream,gold,shade,box,path,line,oval,dot,arc,group}=p;
  group(x,y,k,0,()=>{
    dot(0,0,135,fl?shade:pale);dot(48,-54,44,fl?red:gold);
    for(let i=0;i<6;i++){
      const h=[91,145,81,127,107,72][i]*(fl?.79:1),X=i*37-113;
      box(X,63-h,34,h,i%2?cream:blue,ink,4);
      for(let j=0;j<h/24-1;j++)line(X+9,77-h+j*22,X+23,77-h+j*22,ink,4);
    }
    if(!fl){line(-35,-141,-35,-94,ink,5);path([[-70,65],[-43,-31],[-54,-110],[-16,-110],[-28,-31],[6,65]],red,ink,4);
      for(let i=0;i<8;i++)line(-49-i,45-i*19,-23+i,35-i*19,cream,2);
    }else{
      line(-75,68,-101,-61,ink,12);for(let j=0;j<6;j++){
        const a=j*TAU/6+.052*sin(4*t);group(-101,-61,1,a,()=>path([[0,0],[36,-21],[73,-13],[88,7],[47,-2],[25,8]],blue,ink,4));
      }
    }
    line(-143,65,143,65,ink,7);for(let j=0;j<3;j++)line(-104+9*j+sin(t*3+j)*12,83+j*14,95-j*12,83+j*14,blue,4);
  })}
export const exception=plate('exception','一个信号，两组词','QWEN3-14B   /   L31  n1780  (+)   ·   概率示意',(p,t,g)=>{
  const {ink,red,blue,pale,cream,shade,gold,arrow,line,path,box,dot,star,beam,nucleus,roman,label,mono,group}=p;
  const open=ease(t,.25,1.66),top=ease(t,3.26,3.98),bot=ease(t,4.06,4.69),read=ease(t,5.55,6.24),off=ease(t,6.97,7.51),fall=ease(t,8.97,9.78);
  const x=705,y=498;
  group(290,y,.94,-.065,()=>{
    box(-136,-171,309,376,pale,ink,5,6);box(-154,-187,304,372,cream,ink,6,6);
    for(let i=0;i<10;i++)line(-118,-136+31*i,(i%3===2?55:110),-136+31*i,ink,8);
    if(read)box(-127,-61,249*read,92,red,null);
  });
  label('广东',290,508,53,cream,{alpha:ease(read,.79,1)});
  beam(457,y,697,y,g,blue,48);arrow(x,y,1042,y,off>.5?ink:red,18,42);
  for(let i=0;i<2;i++){
    const k=i?bot:top, Y=y+(i?1:-1)*(93+85*open);
    beam(1062,y,1306,Y,g,i?blue:red,34*open,.11*i,1-off);
    city(p,1346,Y,g,!!i,.57+.36*open);
    roman('?',1629,Y+34,117,ink,{alpha:1-ease(k,.02,.44)});
    label(i?'美国佛州':'广东',1629,Y+9,55,ink,{alpha:ease(k,.52,.96)});
    const w=215-(i?fall:off)*119;
    if(k>0){line(1528,Y+67,1743,Y+67,shade,18);line(1528,Y+67,1528+w*k,Y+67,i?blue:red,18)}
    if(i&&fall>0){
      for(let j=0;j<4;j++)line(1743,Y+50+j*10,1743,Y+54+j*10,ink,3*fall);
      arrow(1706,Y+42,1706,Y+42+84*fall,red,10);
    }
  }
  dot(1062,y,22,cream,ink,6);nucleus(x,y,151+9*sin(3*t),g,1-off);
  roman('+',x,y+37,122,cream,{alpha:1-ease(off,0,.46)});label('0',x,y+40,121,cream,{alpha:ease(off,.54,1)});
  label('同一个正信号',x,804,48,ink,{alpha:1-off});label('关掉神经元',x,804,47,blue,{alpha:off});
  label('输入文章',290,804,45,ink,{alpha:read});label('相关词的概率',1500,873,41,ink,{alpha:top});
});
export const count=plate('count','同时帮两边，有多常见？','LLAMA 3.1 8B   /   QWEN3 8B · 14B   /   OLMO 3 32B',(p,t,g)=>{
  const {ink,red,blue,pale,cream,gold,line,path,box,dot,oval,star,nucleus,label,roman,group}=p;
  const split=ease(t,.04,.68),grid=ease(t,5.81,6.7),out=ease(t,9.19,9.96);
  if(split>0&&grid<1){
    const take=ease(t,2.14,3.15),picked=ease(t,1.05,1.78),k=1-ease(t,2.16,2.79);
    if(k>0){
      label('神经元抽样示意',841,199,39,ink,{alpha:split*k});
      for(let i=0;i<4;i++){
        const Y=309+i*145,show=ease(t,.02+.1*i,.36+.1*i);
        nucleus(328,Y,53*show*k,g+i,.5);
        for(let j=0;j<19;j++){
          if(i===1&&j===9)continue;
          const chosen=j>=4&&j<15,appear=ease(t,.03+.1*i+j*.012,.36+.1*i+j*.012);
          dot(571+j*31,Y,(chosen?12+2*picked:12-5*picked)*appear*k,chosen?blue:pale,ink,1.7);
        }
        const a=picked*k;
        if(a>0)box(670,Y-42*a,360,84*a,null,blue,3,10*a);
      }
      const seal=split*k;
      group(1518,458,seal,0,()=>{
        oval(6,7,220,88,ink);oval(0,0,220,88,blue,ink,5);
        oval(0,0,206,76,null,cream,2);
        for(const side of [-1,1])star(159*side,0,19,gold,g*side*.4);
      });
      label('四个模型',1518,478,61,cream,{alpha:ease(seal,.72,.98)});
    }
    const end=ease(t,5.68,6.38),alive=1-end;
    const X=mix(850,546,take),Y=mix(454,488,take),branch=ease(t,3.34,4.46);
    if(t<2.36)dot(X,Y,(12+12*picked)*ease(t,.31,.64),picked>.6?gold:blue,ink,3);
    if(take>0&&alive>0){
      const hub=mix(X,960,end);
      for(const side of [-1,1]){
        // Lay out both branches as the sampled neuron grows. Reveal the signs on the spoken beat.
        const v=ease(t,2.39,2.98)*alive;
        const sign=ease(t,side<0?3.21:3.55,side<0?3.83:4.17);
        const x=mix(hub,1330,v),y=488+side*165*v;
        if(v<=0)continue;
        path([[hub,Y],[mix(hub,x,.5),488],[x,y]],null,ink,7*v,false);
        const radius=(80+7*sign)*v;
        dot(x+6*v,y+7*v,radius,ink);dot(x,y,radius,sign>=.15?blue:cream,ink,5);
        if(sign<.15){dot(x,y,15*v,blue);continue;}
        line(x-39*v*sign,y,x+39*v*sign,y,cream,14*v);
        if(side<0)line(x,y-39*v*sign,x,y+39*v*sign,cream,14*v);
        label(side<0?'正信号':'负信号',1560,y+15,51,ink,{alpha:ease(v,.76,1)*sign});
      }
      nucleus(hub,Y,(22+151*take)*alive,g,.41);star(hub,Y,62*take*alive,cream,.4*g);
      label('一个神经元',546,803,55,ink,{alpha:take*alive});
      label('两个方向',1330,838,54,blue,{alpha:branch*alive});
    }
  }
  if(grid>0){
    for(let i=0;i<100;i++){
      const x=236+(i%10)*56,y=237+Math.floor(i/10)*56,h=ease(t,5.81+i*.005,6.39+i*.005);
      dot(mix(960,x,h),mix(495,y,h),h*(19+sin(t*3+i)),i===0&&out>.45?red:blue,ink,3);
    }
    if(out>0)for(let i=0;i<7;i++){
      const a=TAU*(i+1.8)/12;line(236+32*cos(a),237+32*sin(a),236+(32+28*out)*cos(a),237+(32+28*out)*sin(a),red,5);
    }
    label('1 个点代表 1 个明显影响选词的方向',1300,313,45,ink,{alpha:grid});
    label('最多约',1067,553,70,ink,{alpha:out});roman('1%',1450,584,234,red,{alpha:out});
    label('同时给两个无关概念加分',1310,759,48,ink,{alpha:ease(t,7.66,8.15)});
  }
});
