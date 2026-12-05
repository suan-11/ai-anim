import {makeThreeShot} from '../../../src/kit/index.js';
import {rng} from '../../../src/core/util.js';
import author from '../author.mjs';

const clamp = x => Math.min(1, Math.max(0, x));
function ease(t, a, b) {
  const u = clamp((t-a)/(b-a));
  return u*u*(3-2*u);
}
const oldPeak = -0.25;
const peak = t => oldPeak + 1.38 * ease(t, 7.3, 13.15);
function height(x,z,ridge) {
  const dz=z/1.28, cross=Math.max(0,1-dz*dz);
  const dx=x-ridge+0.12*z*z;
  const s=dx<0 ? Math.max(0,1+dx/2.65)**1.55 : Math.max(0,1-dx/1.45);
  return 0.18 + cross*(1.16*s + 0.008*Math.sin(11*x+4*z)*s);
}
function sandMap(T) {
  const rand=rng(3904), cv=document.createElement('canvas');
  cv.width=512;cv.height=256;
  const c=cv.getContext('2d'), pixels=c.createImageData(cv.width,cv.height);
  for(let y=0;y<cv.height;y++) for(let x=0;x<cv.width;x++){
    const k=4*(x+y*cv.width), ripple=4*Math.sin(x*0.15+1.6*Math.sin(y/35)), n=(rand()-.5)*35+ripple;
    pixels.data[k]=208+n; pixels.data[k+1]=157+n; pixels.data[k+2]=93+n; pixels.data[k+3]=255;
  }
  c.putImageData(pixels,0,0);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function bench(id, baseAt = 0) {
  return makeThreeShot(id,{
    camera:{pos:[-0.2,2.25,8.8],target:[0,.92,0],fov:32}, background:'cover',
    async setup(ctx,{THREE:T,scene}){
      this.T=T; scene.background=new T.Color('#203e42');scene.fog=new T.FogExp2('#203e42',0.049);
      scene.add(new T.HemisphereLight(0xffefce,0x406269,1.6));
      const sun=new T.DirectionalLight(0xffdfac,2.5);sun.position.set(-4,6,2);scene.add(sun);
      const rim=new T.DirectionalLight(0xcaf1e5,1);rim.position.set(3,3,-5);scene.add(rim);
      const mat=(color,metalness=0)=>new T.MeshStandardMaterial({color,roughness:metalness?.46:.87,metalness});
      function mesh(geo,m,x,y,z,parent=scene){
        const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj;
      }
      const box=(x,y,z,w,h,d,m)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
      const rod=(a,b,rad,m,parent=scene)=>{
        const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p);
        const o=mesh(new T.CylinderGeometry(rad,rad,v.length(),12),m,0,0,0,parent);
        o.position.copy(p).lerp(q,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;
      };
      const teal=mat('#2d5757'),deep=mat('#163436'),brass=mat('#c4a169',.48), red=mat('#fb4936'),cream=mat('#eee0be');
      box(0,-.33,0,160,.15,100,teal);
      const shadow=mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x173638,transparent:true,opacity:.5}),0,-.246,.08);
      shadow.rotation.x=-Math.PI/2;shadow.scale.set(4.65,1.8,1);
      box(.35,-.09,0,7.35,.30,2.94,deep);
      box(.35,.08,0,7.35,.13,2.94,brass);
      box(.35,.155,0,7.24,.11,2.80,mat('#b58f58'));
      // Front rail with engraved reference marks locked to the stationary tray.
      box(.35,.195,1.44,7.34,.105,.048,brass);
      for(let i=0;i<=48;i++) box(-3.19+i*.147,.196+(i%4?0:.012),1.469,.012,i%4?.032:.065,.004,deep);
      const geo=new T.PlaneGeometry(7.22,2.7,140,44);geo.rotateX(-Math.PI/2);geo.translate(.36,0,0);
      this.surface=mesh(geo,new T.MeshStandardMaterial({map:sandMap(T),roughness:1}),0,0,0);
      // Reference needle rides on an external stand, directly above the initial crest.
      box(oldPeak,-.04,-1.8,.62,.34,.47,deep);
      rod([oldPeak,.06,-1.8],[oldPeak,2.18,-1.8],.032,brass);
      rod([oldPeak,2.18,-1.8],[oldPeak,2.18,0],.032,brass);
      this.pointer=new T.Group();this.pointer.position.set(oldPeak,1.66,0);scene.add(this.pointer);
      rod([0,.53,0],[0,.06,0],.018,cream,this.pointer);
      const tip=mesh(new T.ConeGeometry(.07,.25,18),red,0,-.07,0,this.pointer);tip.rotation.z=Math.PI;
      // Bench fan; spokes and cage remain fixed while the curved blades spin.
      const fan=new T.Group();fan.position.set(-3.33,1.23,.02);fan.rotation.y=1.02;scene.add(fan);
      box(-3.33,-.05,.02,.81,.34,.7,deep);
      rod([-3.33,.04,.02],[-3.33,1.16,.02],.07,brass);
      for(const z of [-.10,.18]){
        mesh(new T.TorusGeometry(.71,.04,10,56),brass,0,0,z,fan);
      }
      for(const radius of [.25,.47,.61]) mesh(new T.TorusGeometry(radius,.011,6,48),deep,0,0,.19,fan);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;rod([.11*Math.cos(a),.11*Math.sin(a),.22],[.7*Math.cos(a),.7*Math.sin(a),.18],.013,brass,fan);
      }
      this.rotor=new T.Group();fan.add(this.rotor);
      for(let i=0;i<4;i++){
        const blade=new T.Shape();blade.moveTo(.05,.03);blade.quadraticCurveTo(.16,.44,.60,.43);
        blade.quadraticCurveTo(.75,.10,.15,-.04);blade.closePath();
        const m=mat('#c96d42');m.side=T.DoubleSide;
        mesh(new T.ShapeGeometry(blade,12),m,0,0,.02,this.rotor).rotation.z=i*Math.PI/2;
      }
      mesh(new T.SphereGeometry(.13,16,12),red,0,0,.20,fan);
      const rand=rng(1243);this.dustSeeds=Array.from({length:148},()=>[rand(),rand(),rand(),rand()]);
      this.dust=new T.InstancedMesh(new T.IcosahedronGeometry(.018,0),mat('#f7d19a'),this.dustSeeds.length);scene.add(this.dust);
      this.trans=new T.Object3D();
      this.tracked=mesh(new T.DodecahedronGeometry(.068,0),mat('#f78b42'),0,0,0);
      if(author.logo) {
        const img=new Image();img.src=new URL(author.logo,new URL('../author.mjs',import.meta.url)).href;
        await img.decode();this.logo=img;
      }
    },
    update(ctx,api){
      const t=baseAt+ctx.f.lt,r=peak(t),geo=this.surface.geometry,pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++) pos.setY(i,height(pos.getX(i),pos.getZ(i),r));
      pos.needsUpdate=true;geo.computeVertexNormals();
      this.pointer.position.y=1.63+(1-ease(t,.04,.78))*.31;
      const wind=ease(t,6,6.95);
      this.rotor.rotation.z=(t-6)*wind*13;
      this.dust.visible=wind>.02;
      for(const [i,[a,b,c,d]] of this.dustSeeds.entries()){
        const u=(a+t*(.13+b*.08))%1,x=r-2.45+3.42*u,z=(c-.5)*1.96,h=(u*(4+b*2))%1;
        this.trans.position.set(x,height(x,z,r)+.012+4*h*(1-h)*(.04+.12*d),z);
        this.trans.scale.setScalar(.35+.52*d);this.trans.updateMatrix();this.dust.setMatrixAt(i,this.trans.matrix);
      }
      this.dust.instanceMatrix.needsUpdate=true;
      const u=ease(t,7.6,10.55),x=r-1.21+2.04*u,h=(3*u)%1;
      const y=height(x,.20,r)+.053+4*h*(1-h)*.18;
      this.tracked.visible=t>=7.4&&t<11;this.tracked.position.set(x,y,.2);
      this.tracked.rotation.set(u*7,u*4,0);
      let camera={pos:[-.15,2.4,8.7],target:[-.04,1.02,0],fov:32};
      if(t<.94) camera={pos:[-.22,1.94,4.25],target:[oldPeak,1.39,0],fov:27};
      if(t>=6&&t<7.12) camera={pos:[-1.02,1.73,2.8],target:[-3.32,1.27,0],fov:32};
      if(t>=8&&t<11) camera={pos:[x-.15,y+.60,2.72],target:[x,y-.04,.17],fov:29};
      api.setCamera(camera);
    },
    overlay(ctx) {
      const {text,gl,comp,f}=ctx,c=text.ctx,t=baseAt+f.lt;text.clear();c.save();
      c.font='500 14px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';c.fillStyle='#c5d3ca';c.fillText('沙盘实验示意',32,ctx.H-24);
      if(t>=11&&t<13.3)c.fillText('延时',ctx.W-62,ctx.H-24);
      const a=ease(t,3.6,4.02)*(1-ease(t,5.56,5.96));
      if(a>0&&(author.name||this.logo)){
        c.globalAlpha=a;c.translate(ctx.W*.68+(1-a)*18,ctx.H*.35);
        let start=48;
        if(this.logo){
          const scale=Math.min(68/this.logo.width,36/this.logo.height);
          const w=this.logo.width*scale,h=this.logo.height*scale;
          c.drawImage(this.logo,0,-h/2,w,h);start=w+12;
        }else{
          const form=ease(t,3.6,4.45);
          for(let i=0;i<36;i++){
            const az=i*Math.PI/18+(1-form)*2.4,rad=16+(1-form)*(14+8*Math.sin(i*2.7));
            c.fillStyle=i%4?'#fbd197':'#fe8756';c.beginPath();
            c.arc(19+Math.cos(az)*rad,Math.sin(az)*rad,1.6,0,Math.PI*2);c.fill();
          }
          c.beginPath();c.moveTo(16,-6);c.lineTo(25,0);c.lineTo(16,6);c.fill();
        }
        if(author.name){c.font='600 23px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';c.fillStyle='#fff2d0';c.fillText(author.name,start,8,ctx.W*.29-start);}
      }
      c.restore();text.upload();comp.draw(gl,text,ctx.out,{premult:false});
    },post:{zoom:1,shake:[0,0],ca:0,halation:0,bloom:0,grain:0,vignette:.10},
  });
}
