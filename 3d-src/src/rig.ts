// @ts-nocheck
// 王國防線 3D: real 3D characters with full skeletons (shoulder, elbow, wrist, spine, neck, hip, knee, ankle,
// plus cape / plume / ears / tentacle chains) and procedural, human-like motion.
// Every character is ONE skinned mesh (+ an ink outline that shares its skeleton), so many can be on screen.
import * as THREE from 'three';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
import {BONES,DECALS} from './chars';

// ---------------- skeleton builder ----------------
class Rig{constructor(){this.B={};this.list=[];}
  bone(name,parent,x,y,z,rx=0,ry=0,rz=0){const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);b.rotation.set(rx,ry,rz);
    if(parent)this.B[parent].add(b);this.B[name]=b;this.list.push(b);b.userData.rest=b.rotation.clone();b.userData.restPos=b.position.clone();return b;}}

// ---------------- materials: PBR values, decals (faces, tabard, lion shield) come from the baked vertex data ----------------

// procedural surface patterns for the towers (bricks, boards, thatch, shingles, deck planks, rough stones)
const PATTERNS=`
float h12(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float patternShade(float pid,vec3 p,vec3 n0){vec3 n=abs(normalize(n0));bool top=n.y>max(n.x,n.z);vec2 uv=top?p.xz:(n.x>n.z?vec2(p.z,p.y):vec2(p.x,p.y));float s=1.;
 if(pid<1.5){vec2 b=vec2(.62,.31);float row=floor(uv.y/b.y);float u=uv.x/b.x+mod(row,2.)*.5;vec2 f=vec2(fract(u),fract(uv.y/b.y));
   float m=smoothstep(0.,.06,f.x)*smoothstep(1.,.94,f.x)*smoothstep(0.,.12,f.y)*smoothstep(1.,.88,f.y);float r=h12(vec2(floor(u),row));s=mix(.58,.86+.26*r,m)*(.96+.08*f.y);}
 else if(pid<2.5){float u=uv.x/.3;float f=fract(u);float r=h12(vec2(floor(u),3.));float gr=.5+.5*sin(uv.y*16.+r*40.+sin(uv.y*2.7+r*9.)*2.5);
   s=mix(.6,.9+.2*r,smoothstep(0.,.07,f)*smoothstep(1.,.93,f))*(.93+.1*gr);}
 else if(pid<3.5){float a=uv.x*16.;float r=h12(vec2(floor(a),floor(uv.y*2.2)));float st=fract(uv.y*2.2);s=(.78+.32*r)*(.8+.25*smoothstep(0.,.85,st))*(.9+.1*sin(a*6.28));}
 else if(pid<4.5){float row=floor(uv.y/.27);float u=uv.x/.34+mod(row,2.)*.5;float fv=fract(uv.y/.27);float fu=fract(u);
   s=(.66+.4*fv)*(1.-pow(abs(fu-.5)*2.,4.)*.35)*(.88+.18*h12(vec2(floor(u),row)));}
 else if(pid<5.5){vec2 q=top?p.xz:uv;float v=q.y/.28;float f=fract(v);float r=h12(vec2(floor(v),7.));float gr=.5+.5*sin(q.x*14.+r*30.);s=mix(.62,.92+.15*r,smoothstep(0.,.08,f)*smoothstep(1.,.92,f))*(.94+.08*gr);}
 else{vec2 q=uv/.6;vec2 g=floor(q);float d1=9.,d2=9.;float id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=g+vec2(i,j);vec2 o=vec2(h12(c),h12(c+17.));float d=length(q-c-o);
   if(d<d1){d2=d1;d1=d;id=h12(c+3.);}else if(d<d2)d2=d;}s=mix(.55,.85+.25*id,smoothstep(.02,.12,d2-d1));}
 return s;}`;
function charMaterial(decalTex){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:0});
  m.onBeforeCompile=sh=>{sh.uniforms.decalMap={value:decalTex};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 pbr;attribute vec2 fuv;attribute float dmask;varying vec4 vPbr;varying vec2 vFuv;varying float vMask;varying vec3 vOP;varying vec3 vON;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvPbr=pbr;vFuv=fuv;vMask=dmask;vOP=position;vON=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D decalMap;varying vec4 vPbr;varying vec2 vFuv;varying float vMask;varying vec3 vOP;varying vec3 vON;float decalA;\n'+PATTERNS)
      .replace('#include <color_fragment>','#include <color_fragment>\n{vec4 dc=texture2D(decalMap,vFuv);decalA=dc.a*vMask;diffuseColor.rgb=mix(diffuseColor.rgb,dc.rgb,decalA);}\n{float pid=floor(vPbr.w*255.+.5);if(pid>.5)diffuseColor.rgb*=patternShade(pid,vOP,vON);}')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(max(vPbr.y,.05),.75,decalA);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(vPbr.x,0.,decalA);')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vPbr.z*.85;');};
  m.customProgramCacheKey=()=>'char3d2';return m;
}
const OUTLINE=new THREE.MeshBasicMaterial({color:0x1d140e,side:THREE.BackSide});
OUTLINE.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\n transformed+=normalize(objectNormal)*0.0075;');};

// ---------------- loading baked models ----------------
const GEO={},MAT={};
export async function loadChar(type,url,decalCanvas){
  const buf=await (await fetch(url)).arrayBuffer();const dv=new DataView(buf);const hl=dv.getUint32(0,true);
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl)));let off=4+hl;off+=(4-off%4)%4;
  const take=(Ctor,n)=>{const a=new Ctor(buf,off,n);off+=a.byteLength;off+=(4-off%4)%4;return a;};
  const nv=head.nv,pos=take(Float32Array,nv*3),nor=take(Int8Array,nv*4),col=take(Uint8Array,nv*4),pbr=take(Uint8Array,nv*4),fuv=take(Uint16Array,nv*2),si=take(Uint8Array,nv*4),sw=take(Uint8Array,nv*4);
  const idx=take(head.big?Uint32Array:Uint16Array,head.ni);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const nf=new Float32Array(nv*3);for(let i=0;i<nv;i++){nf[i*3]=nor[i*4]/127;nf[i*3+1]=nor[i*4+1]/127;nf[i*3+2]=nor[i*4+2]/127;}g.setAttribute('normal',new THREE.BufferAttribute(nf,3));
  const ib=new THREE.InterleavedBuffer(col,4);g.setAttribute('color',new THREE.InterleavedBufferAttribute(ib,3,0,true));g.setAttribute('dmask',new THREE.InterleavedBufferAttribute(ib,1,3,true));
  g.setAttribute('pbr',new THREE.BufferAttribute(pbr,4,true));g.setAttribute('fuv',new THREE.BufferAttribute(fuv,2,true));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true));
  g.setIndex(new THREE.BufferAttribute(idx,1));g.computeBoundingSphere();
  GEO[type]=g;let tex=null;
  if(decalCanvas){tex=new THREE.CanvasTexture(decalCanvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;}
  else{const c=document.createElement('canvas');c.width=c.height=4;tex=new THREE.CanvasTexture(c);}
  MAT[type]=charMaterial(tex);
}
export function makeChar(type){
  const R=new Rig();BONES[type](R);const root=R.list[0];
  const mesh=new THREE.SkinnedMesh(GEO[type],MAT[type]);mesh.add(root);mesh.updateMatrixWorld(true);const sk=new THREE.Skeleton(R.list);mesh.bind(sk);
  const ol=new THREE.SkinnedMesh(GEO[type],OUTLINE);ol.bind(sk,mesh.bindMatrix);mesh.add(ol);
  mesh.castShadow=true;mesh.frustumCulled=false;ol.frustumCulled=false;
  return new Char(type,{mesh,B:R.B},R);
}
const SW={ // attack keyframes: t (0..1) and pose offsets
  knight:[[0,{}],[.18,{hips:[.3,0,0],spine:[.15,0,0],chest:[.1,0,0],shR:[-.2,0,0],elR:[-1.3,0,0],crouch:.13}],
          [.36,{jump:.32,tuck:1,chest:[-.15,0,0],shR:[-2.8,0,-.1],elR:[-.9,0,0],shL:[-2.5,0,.35],elL:[-.9,0,0]}],
          [.5,{jump:.38,tuck:1,chest:[-.28,0,0],spine:[-.15,0,0],shR:[-3.1,0,0],elR:[-1.4,0,0],shL:[-2.9,0,.3],elL:[-1.4,0,0],wrR:[-.3,0,0]}],
          [.63,{crouch:.16,chest:[.4,0,0],spine:[.32,0,0],hips:[.22,0,0],shR:[-.95,0,.12],elR:[-.05,0,0],shL:[-.85,0,-.3],elL:[-.15,0,0],wrR:[.25,0,0],lunge:.14}],
          [.8,{crouch:.13,chest:[.4,0,0],spine:[.3,0,0],hips:[.15,0,0],shR:[-.55,0,.2],elR:[-.1,0,0],shL:[-.45,0,-.2],lunge:.14}],[1,{}]],
  girl:[[0,{}],[.2,{hips:[.25,0,0],spine:[.15,0,0],crouch:.1,shR:[-.3,0,0],elR:[-1.2,0,0]}],
        [.45,{jump:.25,tuck:1,chest:[-.25,.3,0],shR:[-3,0,-.2],elR:[-.4,0,0],shL:[-.6,0,.9],elL:[-.5,0,0],head:[-.3,0,0]}],
        [.62,{jump:.1,tuck:.6,chest:[.3,-.4,0],spine:[.2,-.2,0],shR:[-1.1,0,.2],elR:[-.1,0,0],shL:[.3,0,.7],head:[.1,0,0],lunge:.08}],[1,{}]],
  shark:[[0,{}],[.2,{hips:[.35,0,0],spine:[.2,0,0],crouch:.12,shR:[.4,0,-.3],elR:[-.6,0,0],shL:[-.4,0,.3],elL:[-1.4,0,0]}],
        [.42,{chest:[.3,-.5,0],spine:[.3,-.2,0],hips:[.3,0,0],shR:[-1.5,0,.2],elR:[-.05,0,0],shL:[.6,0,.4],lunge:.2,crouch:.08}],
        [.6,{chest:[.3,-.7,0],spine:[.3,-.3,0],hips:[.25,0,0],shR:[-1,0,.6],elR:[-.1,0,0],shL:[.7,0,.4],lunge:.2,crouch:.08}],[1,{}]],
  sharkAlt:[[0,{}],[.15,{hips:[.35,0,0],spine:[.2,0,0],crouch:.13,shR:[.4,0,-.3],elR:[-.6,0,0]}],
        [.35,{jump:.45,tuck:1,flip:.25,shR:[-2.8,0,0],elR:[-.3,0,0],shL:[-2,0,.4],chest:[-.2,0,0]}],
        [.55,{jump:.5,tuck:1,flip:.75,shR:[-1.2,0,.3],shL:[-.5,0,.5],chest:[.3,0,0],spine:[.3,0,0]}],
        [.72,{jump:.0,flip:1,crouch:.14,hips:[.35,0,0],spine:[.3,0,0],shR:[-.4,0,.6],elR:[-.1,0,0],shL:[.5,0,.3],lunge:.1}],[1,{flip:1}]],
  guard:[[0,{}],[.3,{chest:[0,.6,0],shR:[-2.3,0,-.3],elR:[-1.4,0,0]}],[.48,{chest:[.2,-.5,0],shR:[-.5,0,.3],elR:[-.1,0,0],spine:[.25,-.2,0],lunge:.1}],[.65,{chest:[.2,-.6,0],shR:[-.25,0,.45],spine:[.25,-.25,0],lunge:.1}],[1,{}]],
  goblin:[[0,{}],[.3,{chest:[-.1,-.6,0],shR:[-1.2,0,.9],elR:[-1.8,0,0],spine:[-.1,-.2,0]}],[.46,{chest:[.25,.7,0],shR:[-1.3,0,-.9],elR:[-.2,0,0],spine:[.2,.3,0],lunge:.12}],[.64,{chest:[.25,.8,0],shR:[-.9,0,-1],elR:[-.3,0,0],spine:[.2,.3,0],lunge:.12}],[1,{}]],
};
function samplePose(keys,t){let i=0;while(i<keys.length-2&&keys[i+1][0]<=t)i++;const [ta,a]=keys[i],[tb,b]=keys[i+1],k=ease(clamp((t-ta)/(tb-ta),0,1));
  const SC=n=>n==='lunge'||n==='jump'||n==='crouch'||n==='tuck'||n==='flip';const out={};for(const n of new Set([...Object.keys(a),...Object.keys(b)])){const va=a[n]??(SC(n)?0:[0,0,0]),vb=b[n]??(SC(n)?0:[0,0,0]);out[n]=SC(n)?lerp(va,vb,k):[lerp(va[0],vb[0],k),lerp(va[1],vb[1],k),lerp(va[2],vb[2],k)];}return out;}

export class Char{
  constructor(type,out,R){this.type=type;this.mesh=out.mesh;this.B=out.B;this.leg=R.leg;this.tent=R.tent;
    this.phase=Math.random()*6;this.t=Math.random()*10;this.heading=0;this.vel=0;this.atk=-1;this.hit=0;this.dead=0;
    this.spring={};this.prevHeading=0;this.lean=0;this.walkW=0;}
  // state: moving speed (model units/s), heading (rad), attack progress 0..1 or -1
  update(dt,s){
    this.t+=dt;const B=this.B;
    // turn smoothly toward heading
    let dh=s.heading-this.heading;while(dh>Math.PI)dh-=Math.PI*2;while(dh<-Math.PI)dh+=Math.PI*2;
    const turn=clamp(dh,-dt*9,dt*9);this.heading+=turn;this.mesh.rotation.y=this.heading;const turnRate=turn/Math.max(dt,1e-4);
    this.walkW=lerp(this.walkW,s.speed>.05?1:0,1-Math.exp(-dt*10));
    this.lean=lerp(this.lean,clamp(turnRate*.04,-.25,.25),1-Math.exp(-dt*8));
    if(this.type==='octo'){this.octo(dt,s);return;}
    if(this.type==='crab'){this.crab(dt,s);return;}
    for(const b of Object.values(B))b.rotation.copy(b.userData.rest);
    const add=(n,x,y,z)=>{const b=B[n];if(!b)return;b.rotation.x+=x;b.rotation.y+=y;b.rotation.z+=z;};
    const L=this.leg,w=this.walkW,t=this.t;
    const stride=s.stride||(.32*(L.thigh+L.shin)/.72);
    this.phase+=dt*s.speed/stride*Math.PI;const ph=this.phase;
    // ---- idle (breathing, weight shift, look around) ----
    const br=Math.sin(t*2.2),sway=Math.sin(t*.7);
    add('chest',br*.025*(1-w),0,0);add('spine',0,sway*.04*(1-w),0);add('head',Math.sin(t*.9)*.04,Math.sin(t*.43)*.25*(1-w),0);
    add('hips',0,0,sway*.03*(1-w));
    // arms: guard stance (sword forward, shield up) blended with walking swing
    const arm=Math.sin(ph);
    const shieldUp=this.type==='knight'||this.type==='guard'?1:0;
    add('shR',-.35+(-arm*.5)*w+br*.02,0,-.18);add('elR',-.85-Math.max(0,arm)*.3*w,0,0);add('wrR',.1,0,0);
    if(shieldUp){add('shL',-.6+arm*.15*w,.0,.12);add('elL',-1.35,0,0);add('wrL',0,0,0);}
    else{add('shL',arm*.6*w-.1,0,.2);add('elL',-.5-Math.max(0,-arm)*.4*w,0,0);}
    // torso counter-rotation & bob
    add('hips',0,arm*.18*w,0);add('chest',0,-arm*.26*w,0);add('spine',.06*w,0,0);add('head',0,arm*.1*w,0);
    add('hips',0,0,this.lean*.6);add('spine',0,0,this.lean*.5);
    // ---- legs: 2-bone IK so the feet plant on the ground ----
    let pelvisY=L.hip-(.015+Math.abs(Math.cos(ph))*.025)*w-.02*(1-w)*(1+br*.2);
    const AP=this.atkPose(s,add),lunge=AP.lunge;pelvisY-=AP.crouch;
    for(const [side,off] of [['R',0],['L',Math.PI]]){
      const p=((ph+off)/(Math.PI*2))%1,pp=p<0?p+1:p;let fz,fy;
      if(pp<.6){const q=pp/.6;fz=lerp(stride*.5,-stride*.5,q);fy=0;}else{const q=(pp-.6)/.4;fz=lerp(-stride*.5,stride*.5,ease(q));fy=Math.sin(q*Math.PI)*.09;}
      fz*=w;fy*=w;
      // idle stance: feet slightly apart front/back; attack: front foot lunges
      if(side==='L')fz+=(1-w)*.06+lunge*.9;else fz+=-(1-w)*.05-lunge*.4;
      const hipY=pelvisY-.03-lunge*.25,ay=L.ankle+fy+AP.tuck*AP.jump*.55,dzv=fz,dyv=hipY-ay,Ln=clamp(Math.hypot(dzv,dyv),.05,L.thigh+L.shin-.002);
      const a=Math.atan2(dzv,dyv),cosK=clamp((L.thigh*L.thigh+L.shin*L.shin-Ln*Ln)/(2*L.thigh*L.shin),-1,1),knee=Math.PI-Math.acos(cosK);
      const b=Math.acos(clamp((L.thigh*L.thigh+Ln*Ln-L.shin*L.shin)/(2*L.thigh*Ln),-1,1));
      const thx=-(a+b),toe=pp>.5&&pp<.62?(pp-.5)*3*w:0;
      add('th'+side,thx,0,0);add('kn'+side,knee,0,0);add('an'+side,-(thx+knee)-toe*.8+(pp>.6?.15*w:0),0,0);
      add('th'+side,0,0,(side==='R'?-1:1)*.04);
    }
    B.hips.position.y=pelvisY-lunge*.25;B.hips.position.z=lunge*.2;
    // ---- hit recoil / death ----
    if(this.hit>0){this.hit=Math.max(0,this.hit-dt);const k=Math.sin(this.hit/.2*Math.PI);add('chest',-.3*k,0,0);add('head',-.3*k,0,0);}
    this.secondary(dt,s,add);
    if(s.dead!=null){const k=ease(clamp(s.dead,0,1));B.root.rotation.x=-k*1.45;B.root.position.y=k*.15;add('kn'+'R',k*.8,0,0);add('shR',-k*1.2,0,0);add('shL',-k*1.2,0,0);}
    else{const th=AP.flip<1?-AP.flip*Math.PI*2:0,hc=.42;B.root.rotation.x=th;B.root.position.y=AP.jump+hc*(1-Math.cos(th));B.root.position.z=-hc*Math.sin(th);}
  }
  atkPose(s,add){const o={lunge:0,jump:0,crouch:0,tuck:0,flip:0};const key=s.alt&&SW[this.type+'Alt']?this.type+'Alt':this.type;if(s.atk==null||s.atk<0||!SW[key])return o;const P=samplePose(SW[key],s.atk);
    for(const n in P){if(n in o){o[n]=P[n];continue;}add(n,...P[n]);}return o;}
  // springy secondary motion: plume, cape, ears, bandana tails
  secondary(dt,s,add){
    const acc=(s.speed-(this.vel||0))/Math.max(dt,1e-3);this.vel=s.speed;
    const sp=this.spring,step=(k,target,stiff=60,damp=8)=>{const o=sp[k]||(sp[k]={x:target,v:0});o.v+=((target-o.x)*stiff-o.v*damp)*dt;o.x+=o.v*dt;return o.x;};
    const swing=Math.sin(this.phase*2)*.08*this.walkW;
    if(this.B.cape0){const back=step('cape',.15+s.speed*.25+clamp(acc*.02,-.2,.3),30,6);for(let i=0;i<4;i++)add('cape'+i,-(back*(.5+i*.25))*(i?.5:1)+swing*.4,0,this.lean*.3);}
    if(this.B.plume0){const p=step('plume',-s.speed*.12+swing,70,7);for(let i=0;i<3;i++)add('plume'+i,p*(1+i*.4),0,-this.lean*.4);}
    if(this.B.hair0){const h=step('hair',s.speed*.5+swing*1.5+clamp(acc*.02,-.3,.3),50,6);for(let i=0;i<3;i++)add('hair'+i,h*(.4+i*.3),0,this.lean*.3);}
    if(this.B.tail0&&this.type==='shark'){const tl=step('stail',s.speed*.4,40,5);for(let i=0;i<3;i++)add('tail'+i,-tl*.4,Math.sin(this.t*3+i)*.25*(1-this.walkW*.5)+Math.sin(this.phase+i)*.3*this.walkW,0);}
    if(this.B.earR){const e=step('ear',swing*2+clamp(acc*.01,-.2,.2),120,6);add('earR',0,0,-e);add('earL',0,0,e);add('earR2',0,0,-e*.6);add('earL2',0,0,e*.6);
      const tl=step('tail',s.speed*.3+swing,40,5);add('tail0',tl,0,0);add('tail1',tl*.6,0,0);}
  }

  crab(dt,s){
    const B=this.B,t=this.t,w=this.walkW;this.phase+=dt*(2+s.speed*5);const ph=this.phase;
    for(const b of Object.values(B)){b.rotation.copy(b.userData.rest);}
    const P=s.atk!=null&&s.atk>=0?s.atk:-1;
    const up=P<0?0:P<.4?ease(P/.4):P<.55?1-ease((P-.4)/.15):0, slam=P>=.4&&P<.75?Math.sin((P-.4)/.35*Math.PI):0;
    B.body.position.y=.55+Math.sin(ph*2)*.025*w+Math.sin(t*1.8)*.015-slam*.12;B.body.rotation.z=Math.sin(ph)*.05*w;B.body.rotation.x=-up*.15+slam*.12;
    B.house.rotation.z=Math.sin(ph)*.04*w+Math.sin(t*1.1)*.02;
    for(const [sd,k] of [['R',-1],['L',1]]){
      B['eye'+sd].rotation.x+=Math.sin(t*2.3+k)*.12-up*.2;B['eye'+sd].rotation.z+=Math.sin(t*1.7+k*2)*.1;
      const snap=Math.max(0,Math.sin(t*3+k*1.3))**8;
      B['arm'+sd].rotation.x=-.25-up*1.5+slam*.5+Math.sin(t*1.3+k)*.05;B['arm'+sd].rotation.y+=-k*up*.3;
      B['fore'+sd].rotation.x=-.6-up*.6+slam*.6;B['claw'+sd].rotation.x=.3+up*.3;B['jaw'+sd].rotation.x=.15+snap*.4+up*.6-slam*.1;
      for(let i=0;i<4;i++){const q=ph+i*Math.PI*.5+(k>0?Math.PI:0),lift=Math.max(0,Math.sin(q));
        B['l'+sd+i].rotation.z+=k*lift*.35*w+k*slam*.2;B['l'+sd+i].rotation.y+=Math.cos(q)*.3*w;B['l'+sd+i+'k'].rotation.z+=k*lift*.15*w;}
    }
    B.mouth.scale.y=1+up*.8;
    if(s.dead!=null){const k=ease(clamp(s.dead,0,1));B.root.rotation.z=k*.4;B.body.position.y=.55-k*.3;}else B.root.rotation.z=0;
  }
  octo(dt,s){
    const B=this.B,t=this.t,w=this.walkW;this.phase+=dt*(1.6+s.speed*3);const ph=this.phase;
    for(const b of Object.values(B))b.rotation.copy(b.userData.rest);
    const A=s.atk>=0&&s.atk!=null?Math.sin(clamp(s.atk,0,1)*Math.PI):0;
    B.body.position.y=.42+Math.sin(ph*2)*.04*w+Math.sin(t*1.5)*.02;B.body.rotation.x=.12*w+Math.sin(ph*2)*.05*w-A*.25;B.body.rotation.z=this.lean;
    B.head.rotation.x=Math.sin(t*1.1)*.05+A*.2;B.head.rotation.z=Math.sin(t*.8)*.04;B.hat.rotation.z=-.35+Math.sin(t*2)*.08;
    this.tent.forEach((names,i)=>{const base=B['t'+i],a=base.userData.a,front=Math.cos(a);
      for(let k=0;k<names.length;k++){const b=B[names[k]];
        if(k===0){b.rotation.x=-1.0+Math.sin(ph+i*.8)*.2*w;}
        else{const wave=Math.sin(ph*1.2-k*.9+i*1.7);b.rotation.x=-.2+wave*.18*(1+k*.1)-(w*front*.08);b.rotation.z=Math.cos(t*1.3+k*.7+i)*.12;}
        if(i===2||i===1){b.rotation.x+=A*(k===0?-.9:k<3?-.35:.2);}
      }});
    if(s.dead!=null){const k=ease(clamp(s.dead,0,1));B.body.position.y=.42-k*.3;B.root.scale.set(1+k*.3,1-k*.6,1+k*.3);}else B.root.scale.set(1,1,1);
  }
}

// ---------------- static baked meshes (towers) ----------------
const OUTLINE_S=new THREE.MeshBasicMaterial({color:0x2a1d14,side:THREE.BackSide});
OUTLINE_S.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normalize(normal)*0.05;');};
export async function loadStatic(name,url){await loadChar(name,url,null);}
export function makeStatic(name){const m=new THREE.Mesh(GEO[name],MAT[name]);m.castShadow=m.receiveShadow=true;const o=new THREE.Mesh(GEO[name],OUTLINE_S);m.add(o);
  GEO[name].computeBoundingBox();m.userData.h=GEO[name].boundingBox.max.y;return m;}
