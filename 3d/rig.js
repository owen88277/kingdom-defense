// 王國防線 3D: real 3D characters with full skeletons (shoulder, elbow, wrist, spine, neck, hip, knee, ankle,
// plus cape / plume / ears / tentacle chains) and procedural, human-like motion.
// Every character is ONE skinned mesh (+ an ink outline that shares its skeleton), so many can be on screen.
import * as THREE from './three.min.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

// ---------------- materials ----------------
export const MATS=[
  new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:0}),          // 0 cloth / skin / wood
  new THREE.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.85}),        // 1 metal
  new THREE.MeshBasicMaterial({vertexColors:true}),                                       // 2 glowing (eyes)
  new THREE.MeshStandardMaterial({roughness:.6,metalness:.1,color:0xffffff}),            // 3 textured (shield art)
];
const OUTLINE=new THREE.MeshBasicMaterial({color:0x1a120c,side:THREE.BackSide});
OUTLINE.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\n transformed+=normalize(objectNormal)*0.011;');};
export function setShieldArt(img,crop){const c=document.createElement('canvas');c.width=256;c.height=320;const g=c.getContext('2d');
  g.drawImage(img,crop[0],crop[1],crop[2],crop[3],0,0,256,320);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;MATS[3].map=t;MATS[3].needsUpdate=true;}

// ---------------- builder ----------------
class Rig{
  constructor(build){this.B={};this.list=[];this.parts=[];this.build=build;}
  bone(name,parent,x,y,z,rx=0,ry=0,rz=0){const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);b.rotation.set(rx,ry,rz);
    if(parent)this.B[parent].add(b);this.B[name]=b;this.list.push(b);b.userData.rest=b.rotation.clone();return b;}
  // a rigid part glued to one bone. geo is in the bone's local space after o.p / o.r / o.s
  part(geo,bone,color,mat=0,o={}){if(!this.build)return;const g=geo.index?geo.toNonIndexed():geo.clone();
    const m=new THREE.Matrix4().compose(o.p||V(0,0,0),new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r||[0,0,0]))),o.s||V(1,1,1));g.applyMatrix4(m);
    this.parts.push({g,bones:[bone],mat,color:new THREE.Color(color),fn:null});}
  // a smooth chain part: geometry runs along -Y from the first bone, weights blend between neighbours
  chain(geo,bones,seg,color,mat=0){if(!this.build)return;const g=geo.index?geo.toNonIndexed():geo.clone();this.parts.push({g,bones,mat,color:new THREE.Color(color),seg,chain:true});}
  finish(cache){
    const root=this.list[0];root.updateMatrixWorld(true);
    let geo=cache;
    if(!geo){
      const pos=[],nor=[],col=[],uv=[],si=[],sw=[],groups=[[],[],[],[]];
      for(const p of this.parts)groups[p.mat].push(p);
      const gs=[];let start=0;
      groups.forEach((list,mi)=>{let cnt=0;for(const p of list){const g=p.g,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;
          const bi=p.bones.map(b=>this.list.indexOf(this.B[b]));
          const M=this.B[p.bones[0]].matrixWorld,NM=new THREE.Matrix3().getNormalMatrix(M);const v=new THREE.Vector3(),n=new THREE.Vector3();
          for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);n.fromBufferAttribute(N,i);
            if(p.chain){const d=-v.y/p.seg,k=Math.floor(d),f=d-k;const a=clamp(k,0,bi.length-1);let b2=a,w2=0;
              if(f>.5&&k+1<bi.length){b2=k+1;w2=smooth(.5,1,f)*.5;}else if(f<=.5&&k-1>=0){b2=k-1;w2=(1-smooth(0,.5,f))*.5;}
              // put the vertex into bind space: chain bones are straight along -Y below the first bone
              si.push(bi[a],bi[b2],0,0);sw.push(1-w2,w2,0,0);}
            else{si.push(bi[0],0,0,0);sw.push(1,0,0,0);}
            v.applyMatrix4(M);n.applyMatrix3(NM).normalize();pos.push(v.x,v.y,v.z);nor.push(n.x,n.y,n.z);col.push(p.color.r,p.color.g,p.color.b);
            uv.push(U?U.getX(i):0,U?U.getY(i):0);cnt++;}}
        if(cnt){gs.push([start,cnt,mi]);start+=cnt;}});
      geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
      for(const [s,c,m] of gs)geo.addGroup(s,c,m);geo.computeBoundingSphere();geo.boundingSphere.radius*=1.6;
    }
    const mesh=new THREE.SkinnedMesh(geo,MATS);mesh.add(root);mesh.updateMatrixWorld(true);const sk=new THREE.Skeleton(this.list);mesh.bind(sk);
    const ol=new THREE.SkinnedMesh(geo,OUTLINE);ol.bind(sk,mesh.bindMatrix);mesh.add(ol);
    mesh.castShadow=true;mesh.frustumCulled=false;ol.frustumCulled=false;
    return{mesh,geo,B:this.B};
  }
}

// ---------------- geometry helpers (all along -Y from the joint unless noted) ----------------
const limb=(r,len,r2)=>{const g=new THREE.CylinderGeometry(r2??r,r,len,10,1);g.translate(0,-len/2,0);return g;};
const caps=(r,len)=>{const g=new THREE.CapsuleGeometry(r,len,4,10);g.translate(0,-len/2,0);return g;};
const ball=(r,ws=12,hs=9)=>new THREE.SphereGeometry(r,ws,hs);
const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z);
const cyl=(r1,r2,h,s=12)=>new THREE.CylinderGeometry(r1,r2,h,s);
const cone=(r,h,s=10)=>new THREE.ConeGeometry(r,h,s);
const torus=(R,r,s=16)=>new THREE.TorusGeometry(R,r,6,s);
function taper(r0,r1,len,seg=12,rs=9){const g=new THREE.CylinderGeometry(r0,r1,len,rs,seg);g.translate(0,-len/2,0);return g;}
function heater(w,h,d){const s=new THREE.Shape();s.moveTo(-w/2,h/2);s.lineTo(w/2,h/2);s.lineTo(w/2,0);s.quadraticCurveTo(w/2,-h*.35,0,-h/2);s.quadraticCurveTo(-w/2,-h*.35,-w/2,0);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1,curveSegments:8});g.translate(0,0,-d/2);
  const f=new THREE.ShapeGeometry(s,8);const uv=f.attributes.uv,p=f.attributes.position;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+w/2)/w,(p.getY(i)+h/2)/h);f.translate(0,0,d/2+.014);return[g,f];}
function blade(len,w,curve=0){const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.quadraticCurveTo(w/2+curve,len*.6,w*.1+curve*1.2,len);s.lineTo(-w/2+curve*.6,len*.82);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.014,bevelEnabled:true,bevelSize:.006,bevelThickness:.006,bevelSegments:1,curveSegments:6});g.translate(0,0,-.007);return g;}
function cloth(w0,w1,len,seg=8,curl=.06){const g=new THREE.PlaneGeometry(1,len,4,seg);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),t=.5-y/len;const w=lerp(w0,w1,t);p.setXYZ(i,x*w,-t*len,-Math.cos(x*Math.PI)*curl*(.6+t));}g.computeVertexNormals();return g;}

// ---------------- humanoid skeleton ----------------
function humanBones(R,d){
  const {hip,thigh,shin,spine,chest,neck,shW,upper,fore,legW}=d;
  R.bone('root',null,0,0,0);
  R.bone('hips','root',0,hip,0,d.hunch||0);
  R.bone('spine','hips',0,spine,0);R.bone('chest','spine',0,chest,0,d.hunch?d.hunch*.6:0);
  R.bone('neck','chest',0,neck,0,d.hunch?-d.hunch*1.3:0);R.bone('head','neck',0,d.headUp||.07,0);
  for(const [s,k] of [['R',-1],['L',1]]){
    R.bone('sh'+s,'chest',k*shW,neck*.72,0);R.bone('el'+s,'sh'+s,0,-upper,0);R.bone('wr'+s,'el'+s,0,-fore,0);
    R.bone('th'+s,'hips',k*legW,-.03,0,-(d.hunch||0));R.bone('kn'+s,'th'+s,0,-thigh,0);R.bone('an'+s,'kn'+s,0,-shin,0);
  }
  R.leg={thigh,shin,hip:hip-.03,ankle:d.ankle||.05};
}

// ---------------- KNIGHT (亞瑟): silver plate, white tabard with red cross, red plume & cape, lion shield ----------------
const C={steel:0xc9d0d8,steel2:0x8e98a3,gold:0xe0b04a,red:0xc8322a,red2:0x9b2420,white:0xf1ece0,leather:0x6b4524,dark:0x1d1a1e,skin:0xf0c49a,wood:0x9a6a3a};
function knight(R){
  humanBones(R,{hip:.84,thigh:.37,shin:.35,spine:.1,chest:.2,neck:.3,shW:.25,upper:.27,fore:.25,legW:.1,ankle:.07});
  R.B.head.scale.setScalar(1.3);
  R.bone('sword','wrR',0,-.05,.02,1.75,0,0);
  R.bone('shield','elL',.08,-.13,0,0,0,0);
  R.bone('plume0','head',0,.3,-.04,-.5);R.bone('plume1','plume0',0,.12,0,-.5);R.bone('plume2','plume1',0,.12,0,-.5);
  R.bone('cape0','chest',0,.26,-.17,.08);R.bone('cape1','cape0',0,-.2,0);R.bone('cape2','cape1',0,-.2,0);R.bone('cape3','cape2',0,-.2,0);
  // body
  R.part(cyl(.2,.17,.18),'hips',C.steel,1,{p:V(0,-.02,0)});
  R.part(torus(.185,.028),'hips',C.gold,1,{p:V(0,.07,0),r:[Math.PI/2,0,0]});
  R.part(box(.07,.06,.03),'hips',C.gold,1,{p:V(0,.07,.19)});
  R.part(box(.24,.34,.03),'hips',C.white,0,{p:V(0,-.17,.19),r:[.08,0,0]});R.part(box(.07,.34,.035),'hips',C.red,0,{p:V(0,-.17,.205),r:[.08,0,0]});
  R.part(box(.24,.3,.03),'hips',C.white,0,{p:V(0,-.15,-.18),r:[-.08,0,0]});
  R.part(cyl(.15,.17,.16),'spine',C.steel2,1,{p:V(0,.08,0)});
  R.part(ball(.2),'chest',C.steel,1,{p:V(0,.13,.01),s:V(1.32,1.05,.98)});
  R.part(box(.3,.34,.06),'chest',C.white,0,{p:V(0,.08,.15)});R.part(box(.075,.34,.065),'chest',C.red,0,{p:V(0,.08,.155)});R.part(box(.3,.075,.065),'chest',C.red,0,{p:V(0,.14,.155)});
  R.part(torus(.09,.02),'chest',C.gold,1,{p:V(0,.3,0),r:[Math.PI/2,0,0]});
  R.part(cyl(.07,.08,.1),'neck',0x5a5f66,1,{p:V(0,.0,0)});
  // helmet (great helm)
  R.part(cyl(.18,.17,.24,16),'head',C.steel,1,{p:V(0,.13,0)});R.part(new THREE.SphereGeometry(.18,16,8,0,Math.PI*2,0,Math.PI/2),'head',C.steel,1,{p:V(0,.25,0)});
  R.part(box(.24,.028,.04),'head',C.dark,0,{p:V(0,.16,.165)});R.part(box(.03,.2,.03),'head',C.gold,1,{p:V(0,.17,.178)});
  R.part(torus(.181,.014,20),'head',C.gold,1,{p:V(0,.25,0),r:[Math.PI/2,0,0]});
  for(let i=0;i<4;i++)R.part(ball(.009,6,4),'head',C.dark,0,{p:V(.06+(i%2)*.03,.08+Math.floor(i/2)*.03,.172)});
  R.part(ball(.035),'head',C.gold,1,{p:V(0,.3,-.02)});
  R.part(ball(.07,10,8),'plume0',C.red,0,{p:V(0,.05,0),s:V(.8,1.4,.9)});R.part(ball(.075,10,8),'plume1',C.red2,0,{p:V(0,.06,0),s:V(.8,1.5,.9)});R.part(cone(.06,.2,8),'plume2',C.red,0,{p:V(0,.08,0)});
  // cape
  R.chain(cloth(.42,.56,.8,10,.07),['cape0','cape1','cape2','cape3'],.2,C.red);
  // arms
  for(const [s,k] of [['R',-1],['L',1]]){
    R.part(new THREE.SphereGeometry(.13,12,8,0,Math.PI*2,0,Math.PI*.6),'sh'+s,C.steel,1,{p:V(k*.02,.01,0),r:[0,0,k*.35]});
    R.part(torus(.105,.016),'sh'+s,C.gold,1,{p:V(k*.04,-.04,0),r:[Math.PI/2,0,k*.35]});
    R.part(caps(.062,.16),'sh'+s,C.steel2,1,{p:V(0,-.05,0)});
    R.part(ball(.07),'el'+s,C.steel,1);R.part(cone(.03,.07,6),'el'+s,C.steel,1,{p:V(0,0,-.07),r:[-Math.PI/2,0,0]});
    R.part(limb(.058,.2,.05),'el'+s,C.steel,1,{p:V(0,-.02,0)});
    R.part(box(.11,.11,.1),'wr'+s,C.steel2,1,{p:V(0,-.04,0)});R.part(box(.1,.05,.08),'wr'+s,C.steel,1,{p:V(0,-.1,.01)});
    R.part(caps(.085,.24),'th'+s,C.steel2,1,{p:V(0,-.04,0)});
    R.part(ball(.088),'kn'+s,C.steel,1,{p:V(0,0,.02)});R.part(cone(.05,.06,6),'kn'+s,C.gold,1,{p:V(0,0,.1),r:[Math.PI/2,0,0]});
    R.part(limb(.075,.3,.06),'kn'+s,C.steel,1,{p:V(0,-.02,0)});
    R.part(box(.12,.08,.24),'an'+s,C.steel2,1,{p:V(0,-.04,.05)});R.part(box(.11,.05,.08),'an'+s,C.steel,1,{p:V(0,-.02,.17),r:[.3,0,0]});
  }
  // sword
  R.part(cyl(.022,.022,.14,8),'sword',C.leather,0,{p:V(0,.0,0)});R.part(box(.22,.035,.045),'sword',C.gold,1,{p:V(0,.08,0)});R.part(ball(.035),'sword',C.gold,1,{p:V(0,-.085,0)});
  R.part(blade(.72,.075),'sword',0xe9eef3,1,{p:V(0,.09,0)});R.part(box(.012,.6,.02),'sword',0x9aa4ae,1,{p:V(0,.4,.0)});
  // shield (Owen's lion shield drawing on the face)
  const [sg,sf]=heater(.42,.52,.05);R.part(sg,'shield',C.steel2,1,{r:[0,Math.PI/2,0]});R.part(sf,'shield',0xffffff,3,{r:[0,Math.PI/2,0]});
}
// ---------------- GUARD (兵營士兵): kettle helmet, blue tunic, leather vest, round shield ----------------
function guard(R){
  humanBones(R,{hip:.66,thigh:.3,shin:.28,spine:.08,chest:.16,neck:.25,shW:.2,upper:.22,fore:.2,legW:.085,ankle:.07,headUp:.06});
  R.B.head.scale.setScalar(1.2);R.bone('sword','wrR',0,-.05,.02,1.75,0,0);R.bone('shield','elL',.07,-.1,0);
  R.part(cyl(.16,.2,.2),'hips',0x5c3a20,0,{p:V(0,-.06,0)});R.part(torus(.165,.022),'hips',0x3b2414,0,{p:V(0,.04,0),r:[Math.PI/2,0,0]});R.part(box(.06,.05,.03),'hips',C.gold,1,{p:V(0,.04,.17)});
  R.part(cyl(.13,.15,.14),'spine',0x3f73b8,0,{p:V(0,.06,0)});
  R.part(ball(.17),'chest',0x3f73b8,0,{p:V(0,.1,0),s:V(1.2,1.05,.95)});R.part(ball(.172),'chest',0x7a5030,0,{p:V(0,.07,.0),s:V(1.1,.9,.95)});
  R.part(cyl(.05,.055,.08),'neck',C.skin,0);
  // head & face
  R.part(ball(.17,16,12),'head',C.skin,0,{p:V(0,.15,0),s:V(1,.98,.95)});
  for(const k of[-1,1]){R.part(ball(.022,8,6),'head',C.dark,0,{p:V(k*.06,.15,.155),s:V(.8,1.2,.6)});R.part(box(.06,.014,.02),'head',0x4a2e1c,0,{p:V(k*.06,.2,.155),r:[0,0,-k*.15]});R.part(ball(.035,8,6),'head',C.skin,0,{p:V(k*.165,.14,0)});}
  R.part(ball(.022,8,6),'head',0xe8a880,0,{p:V(0,.12,.17)});R.part(box(.05,.01,.01),'head',0x7a3b2a,0,{p:V(0,.075,.158)});
  R.part(new THREE.SphereGeometry(.19,16,8,0,Math.PI*2,0,Math.PI/2),'head',C.steel,1,{p:V(0,.19,0),s:V(1,1.05,1)});R.part(cyl(.25,.25,.025,20),'head',C.steel2,1,{p:V(0,.19,0)});
  R.part(torus(.19,.012,20),'head',0x6d7680,1,{p:V(0,.205,0),r:[Math.PI/2,0,0]});
  for(const [s,k] of [['R',-1],['L',1]]){
    R.part(ball(.075),'sh'+s,0x3f73b8,0);R.part(caps(.05,.14),'sh'+s,0x3f73b8,0,{p:V(0,-.03,0)});
    R.part(ball(.05),'el'+s,0x3f73b8,0);R.part(limb(.05,.17,.045),'el'+s,0x7a5030,0);R.part(ball(.055,10,8),'wr'+s,0x6b4524,0,{p:V(0,-.03,0)});
    R.part(caps(.068,.2),'th'+s,0x6b4f35,0,{p:V(0,-.03,0)});R.part(ball(.065),'kn'+s,0x6b4f35,0);R.part(limb(.065,.24,.058),'kn'+s,0x5a3a20,0);
    R.part(box(.1,.08,.2),'an'+s,0x4a2e18,0,{p:V(0,-.03,.04)});
  }
  R.part(cyl(.02,.02,.11,8),'sword',C.leather,0);R.part(box(.14,.03,.035),'sword',0x8e98a3,1,{p:V(0,.065,0)});R.part(blade(.42,.06),'sword',0xe3e8ee,1,{p:V(0,.075,0)});
  const sh=cyl(.2,.2,.04,20);R.part(sh,'shield',0x8a5a30,0,{r:[0,0,Math.PI/2]});R.part(torus(.2,.018,20),'shield',0x8e98a3,1,{r:[0,Math.PI/2,0]});
  R.part(ball(.06,10,8),'shield',0xc9d0d8,1,{p:V(.03,0,0),s:V(.6,1,1)});
  for(let i=0;i<3;i++)R.part(box(.005,.38,.012),'shield',0x5a3a1e,0,{p:V(.022,0,(i-1)*.1)});
}
// ---------------- GOBLIN pirate: green skin, huge ears, long nose, bandana, leather harness, curved cutlass ----------------
function goblin(R){
  const G=0x7fb23a,G2=0x5f8f2a;
  humanBones(R,{hip:.56,thigh:.26,shin:.26,spine:.08,chest:.15,neck:.2,shW:.19,upper:.22,fore:.22,legW:.1,ankle:.06,hunch:.32,headUp:.04});
  R.bone('sword','wrR',0,-.05,.02,1.7,0,0);
  for(const [s,k] of [['R',-1],['L',1]]){R.bone('ear'+s,'head',k*.18,.16,-.02,0,0,k*1.4);R.bone('ear'+s+'2','ear'+s,0,.15,0,0,0,0);}
  R.bone('tail0','head',0,.22,-.15,-1.6);R.bone('tail1','tail0',0,-.1,0);
  R.part(cyl(.14,.17,.18,9),'hips',0x6a4426,0,{p:V(0,-.06,0)});
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2;R.part(cone(.04,.09,4),'hips',0x5a3820,0,{p:V(Math.sin(a)*.15,-.17,Math.cos(a)*.15),r:[Math.PI,0,0]});}
  R.part(torus(.15,.02),'hips',0x3b2414,0,{p:V(0,.02,0),r:[Math.PI/2,0,0]});R.part(ball(.055,8,6),'hips',0x4a3020,0,{p:V(.14,-.04,.06)});
  R.part(cyl(.12,.13,.12),'spine',G,0,{p:V(0,.05,0)});
  R.part(ball(.15),'chest',G,0,{p:V(0,.08,0),s:V(1.2,1.05,.95)});
  R.part(box(.05,.36,.03),'chest',0x6a4426,0,{p:V(.02,.07,.13),r:[0,0,.7]});R.part(box(.05,.36,.03),'chest',0x6a4426,0,{p:V(.02,.07,-.13),r:[0,0,.7]});
  R.part(ball(.025,6,4),'chest',0xb08a50,1,{p:V(.0,.09,.15)});
  R.part(cyl(.05,.055,.08),'neck',G,0);
  // head
  R.part(ball(.2,16,12),'head',G,0,{p:V(0,.14,.02),s:V(1.05,.92,1)});
  R.part(cone(.045,.2,8),'head',G2,0,{p:V(0,.11,.27),r:[Math.PI/2+.5,0,0]});
  for(const k of[-1,1]){R.part(ball(.04,10,8),'head',0xf4e05a,2,{p:V(k*.075,.17,.18)});R.part(ball(.016,6,4),'head',0x200a05,2,{p:V(k*.075,.17,.215)});
    R.part(box(.09,.02,.03),'head',0x2f4a14,0,{p:V(k*.075,.215,.18),r:[0,0,k*.4]});}
  R.part(box(.13,.025,.03),'head',0xf6f0d8,0,{p:V(0,.05,.18),r:[.2,0,0]});R.part(box(.15,.02,.04),'head',0x3a1a10,0,{p:V(0,.035,.17)});
  R.part(new THREE.SphereGeometry(.205,16,8,0,Math.PI*2,0,Math.PI*.45),'head',0x2e3f5a,0,{p:V(0,.15,.0),s:V(1.06,1,1.04)});
  R.part(ball(.04,8,6),'head',0x2e3f5a,0,{p:V(0,.22,-.18)});
  for(const s of['R','L']){R.part(cone(.08,.2,8),'ear'+s,G,0,{p:V(0,.08,0),s:V(1,1,.35)});R.part(cone(.05,.18,8),'ear'+s+'2',G,0,{p:V(0,.08,0),s:V(1,1,.35)});R.part(cone(.04,.16,6),'ear'+s,0xd98a7a,0,{p:V(0,.08,.012),s:V(1,1,.2)});}
  R.part(box(.06,.12,.012),'tail0',0x2e3f5a,0,{p:V(0,-.05,0)});R.part(box(.05,.12,.012),'tail1',0x2e3f5a,0,{p:V(0,-.05,0)});
  for(const [s,k] of [['R',-1],['L',1]]){
    R.part(ball(.055),'sh'+s,G,0);R.part(caps(.042,.17),'sh'+s,G,0,{p:V(0,-.02,0)});R.part(ball(.045),'el'+s,G,0);R.part(limb(.042,.2,.038),'el'+s,G,0);
    R.part(cyl(.05,.05,.06,8),'el'+s,0x6a4426,0,{p:V(0,-.15,0)});R.part(ball(.06,10,8),'wr'+s,G2,0,{p:V(0,-.04,.0),s:V(1,1.1,1.2)});
    R.part(caps(.055,.17),'th'+s,G,0,{p:V(0,-.03,0)});R.part(ball(.055),'kn'+s,G,0);R.part(limb(.05,.22,.045),'kn'+s,G,0);
    R.part(cyl(.055,.055,.07,8),'kn'+s,0x6a4426,0,{p:V(0,-.12,0)});
    R.part(box(.11,.06,.22),'an'+s,G2,0,{p:V(0,-.03,.06)});for(let t=0;t<3;t++)R.part(ball(.025,6,4),'an'+s,G2,0,{p:V((t-1)*.035,-.04,.17)});
  }
  R.part(cyl(.02,.02,.11,8),'sword',0x3b2414,0);R.part(box(.12,.03,.03),'sword',0x6d6050,1,{p:V(0,.06,0)});R.part(blade(.48,.08,.06),'sword',0xb9b2a6,1,{p:V(0,.07,0)});
}
// ---------------- OCTOPUS sea monster: big head, glowing eyes, 8 tentacles x 6 joints, one hook, sailor hat ----------------
function octo(R){
  const T=0x2f6f7f,T2=0x3f8f9a,S=0x9fd0c8;
  R.bone('root',null,0,0,0);R.bone('body','root',0,.42,0);R.bone('head','body',0,.12,0);R.bone('hat','head',.16,.62,-.05,0,0,-.35);
  const N=8,seg=.13;R.tent=[];
  for(let i=0;i<N;i++){const a=i/N*Math.PI*2+Math.PI/N;const names=[];
    const base=R.bone('t'+i,'body',Math.sin(a)*.24,.02,Math.cos(a)*.24,0,a,0);base.userData.a=a;
    let par='t'+i;const t0=R.bone('t'+i+'_0',par,0,0,0,0,0,0);t0.rotation.x=0;names.push('t'+i+'_0');par='t'+i+'_0';
    for(let k=1;k<6;k++){R.bone('t'+i+'_'+k,par,0,-seg,0);names.push('t'+i+'_'+k);par='t'+i+'_'+k;}
    R.tent.push(names);
    R.chain(taper(.085,.02,seg*6,24,8),names,seg,i%2?T:T2);
    if(i===2)R.part(new THREE.TorusGeometry(.07,.015,6,12,Math.PI*1.3),names[5],0xc9cfd6,1,{p:V(0,-.1,.05),r:[0,Math.PI/2,0]});
  }
  R.part(ball(.33,18,14),'body',T,0,{p:V(0,.05,0),s:V(1,.75,1)});
  R.part(ball(.36,20,16),'head',T,0,{p:V(0,.36,-.05),s:V(1,1.15,1.05)});
  for(let i=0;i<14;i++){const a=hash(i)*6.28,b=hash(i+20)*1.2+.1;R.part(ball(.03+hash(i+5)*.03,6,5),'head',S,0,{p:V(Math.sin(a)*Math.cos(b)*.36,.36+Math.sin(b)*.4,Math.cos(a)*Math.cos(b)*.37-.05)});}
  for(const k of[-1,1]){R.part(ball(.085,12,10),'head',0xffe040,2,{p:V(k*.13,.2,.27)});R.part(box(.03,.09,.03),'head',0x101010,2,{p:V(k*.13,.2,.355)});
    R.part(box(.15,.04,.06),'head',0x1f4f5a,0,{p:V(k*.13,.31,.28),r:[0,0,k*.45]});}
  R.part(torus(.36,.04,24),'head',0x4a5a3a,0,{p:V(0,.42,-.05),r:[Math.PI/2-.2,0,0]});
  R.part(cyl(.13,.15,.1,16),'hat',0xf2f2f2,0);R.part(torus(.15,.03,16),'hat',0x3b5a8a,0,{p:V(0,-.04,0),r:[Math.PI/2,0,0]});R.part(ball(.03),'hat',0x3b5a8a,0,{p:V(0,.06,0)});
}

// ---------------- LIGHTHOUSE CRAB boss (燈塔蟹, from Owen's pose sheet): red crab carrying a lighthouse on rocks ----------------
function star(r){const sh=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,rr=i%2?r*.45:r;const x=Math.cos(a)*rr,y=Math.sin(a)*rr;i?sh.lineTo(x,y):sh.moveTo(x,y);}
  const g=new THREE.ExtrudeGeometry(sh,{depth:.03,bevelEnabled:true,bevelSize:.01,bevelThickness:.01,bevelSegments:1});return g;}
function crab(R){
  const RED=0xd23a26,RED2=0xa82418,BEL=0xf0a070,ROCK=0x8d8a86;
  R.bone('root',null,0,0,0);R.bone('body','root',0,.55,0);R.bone('mouth','body',0,-.02,.5);
  for(const [s,k] of [['R',-1],['L',1]]){
    R.bone('eye'+s,'body',k*.16,.18,.42,-.2,0,-k*.15);
    R.bone('arm'+s,'body',k*.5,.02,.38,0,k*.5,0);R.bone('fore'+s,'arm'+s,0,0,.34,0,0,0);R.bone('claw'+s,'fore'+s,0,0,.3);R.bone('jaw'+s,'claw'+s,0,-.05,.04);
    for(let i=0;i<4;i++){const z=.22-i*.2;R.bone('l'+s+i,'body',k*.55,-.05,z,0,(i-1.5)*-.35*k,k*1.35);R.bone('l'+s+i+'k','l'+s+i,0,-.28,0,0,0,-k*1.95);R.bone('l'+s+i+'t','l'+s+i+'k',0,-.32,0,0,0,-k*.25);}
  }
  R.bone('house','body',0,.28,-.08);
  // shell
  R.part(ball(.62,20,14),'body',RED,0,{s:V(1.15,.55,.9)});R.part(ball(.6,18,10),'body',BEL,0,{p:V(0,-.08,.02),s:V(1.05,.35,.85)});
  for(let i=0;i<9;i++){const a=i/9*Math.PI*2;R.part(cone(.05,.12,6),'body',RED2,0,{p:V(Math.sin(a)*.66,.06,Math.cos(a)*.52),r:[Math.cos(a)*.9,0,-Math.sin(a)*.9]});}
  R.part(box(.36,.09,.06),'mouth',0x3a0c08,0);for(let i=0;i<4;i++)R.part(cone(.025,.06,4),'mouth',0xfff6e0,0,{p:V(-.12+i*.08,.04,.03),r:[Math.PI,0,0]});
  for(const [s,k] of [['R',-1],['L',1]]){
    R.part(cyl(.035,.045,.22,8),'eye'+s,RED,0,{p:V(0,.1,0)});R.part(ball(.085,12,10),'eye'+s,0xffffff,2,{p:V(0,.24,0)});R.part(ball(.04,8,6),'eye'+s,0x111111,2,{p:V(0,.24,.07)});
    R.part(box(.16,.04,.05),'eye'+s,0x5a1008,0,{p:V(k*.02,.33,.03),r:[0,0,k*.5]});
    R.part(ball(.1,10,8),'arm'+s,RED,0,{s:V(1,1,1.8),p:V(0,0,.17)});R.part(ball(.11,10,8),'fore'+s,RED,0,{s:V(1,1,1.6),p:V(0,0,.15)});
    R.part(ball(.2,14,10),'claw'+s,RED,0,{s:V(.8,1,1.3),p:V(0,.03,.12)});R.part(cone(.1,.32,8),'claw'+s,RED,0,{p:V(0,.06,.38),r:[Math.PI/2,0,0],s:V(1,1,.6)});
    R.part(cone(.08,.3,8),'jaw'+s,RED2,0,{p:V(0,-.02,.3),r:[Math.PI/2,0,0],s:V(1,1,.55)});
    for(let i=0;i<3;i++)R.part(cone(.02,.05,4),'jaw'+s,0xfff0d0,0,{p:V(0,.03,.2+i*.08)});
    for(let i=0;i<4;i++){R.part(limb(.06,.3,.05),'l'+s+i,RED,0);R.part(ball(.055,8,6),'l'+s+i+'k',RED2,0);R.part(limb(.05,.34,.012),'l'+s+i+'k',RED,0);}
  }
  // lighthouse on rocks, with seaweed and a starfish
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2;R.part(jit(ball(.16,8,6),.4,i),'house',ROCK,0,{p:V(Math.sin(a)*.3,0,Math.cos(a)*.26),s:V(1.2,.8,1.1)});}
  R.part(jit(ball(.24,8,6),.3,9),'house',ROCK,0,{p:V(0,.05,0)});
  for(let i=0;i<6;i++)R.part(cyl(.14-i*.012,.15-i*.012,.14,14),'house',i%2?0xf2f2ee:0xd03028,0,{p:V(0,.2+i*.14,0)});
  R.part(cyl(.13,.13,.04,14),'house',0x2b2b2b,1,{p:V(0,1.04,0)});R.part(torus(.13,.012,16),'house',0x2b2b2b,1,{p:V(0,1.07,0),r:[Math.PI/2,0,0]});
  R.part(cyl(.08,.08,.14,10),'house',0xfff08a,2,{p:V(0,1.13,0)});R.part(cone(.12,.14,12),'house',0xc02820,0,{p:V(0,1.27,0)});R.part(ball(.025),'house',0xffd040,1,{p:V(0,1.35,0)});
  for(let i=0;i<5;i++){const a=i*1.3;R.part(cone(.045,.32,5),'house',i%2?0x2f8a6a:0x3aa07a,0,{p:V(Math.sin(a)*.36,.12,Math.cos(a)*.3),r:[Math.cos(a)*.4,0,-Math.sin(a)*.4]});}
  R.part(star(.11),'house',0xf2c231,0,{p:V(.05,.25,.2),r:[-.3,0,.2]});
  R.part(ball(.05,8,6),'house',0xf4e4c8,0,{p:V(-.26,.12,.18)});R.part(ball(.04,8,6),'house',0xf8d8d0,0,{p:V(.3,.1,.1)});
}

// ---------------- 小安 (girl from Owen's pose sheet): brown bob hair, yellow shirt, patched green overalls, star wand ----------------
function girl(R){
  const SK=0xf6caa0,HA=0x7a4a2a,HA2=0x5e3820,SH=0xf2c64a,OV=0x5f9a3e,OV2=0x4a7f30,BO=0x7a4a24;
  humanBones(R,{hip:.5,thigh:.23,shin:.22,spine:.07,chest:.13,neck:.2,shW:.15,upper:.17,fore:.16,legW:.075,ankle:.055,headUp:.05});
  R.B.head.scale.setScalar(1.4);
  R.bone('wand','wrR',0,-.04,.015,1.7,0,0);
  R.bone('hair0','head',0,.18,-.13,.15);R.bone('hair1','hair0',0,-.08,0);R.bone('hair2','hair1',0,-.08,0);
  // overalls + shirt
  R.part(cyl(.12,.14,.15,12),'hips',OV,0,{p:V(0,-.03,0)});
  R.part(cyl(.1,.115,.12),'spine',OV,0,{p:V(0,.05,0)});
  R.part(ball(.12),'chest',SH,0,{p:V(0,.07,0),s:V(1.15,1,.95)});R.part(box(.17,.14,.04),'chest',OV,0,{p:V(0,.04,.1)});
  R.part(box(.05,.05,.01),'chest',0x4a8fd0,0,{p:V(.04,.05,.122)});
  for(const k of[-1,1])R.part(box(.025,.17,.02),'chest',OV2,0,{p:V(k*.06,.12,.105),r:[-.15,0,0]});
  R.part(box(.05,.05,.01),'hips',0xe07a3a,0,{p:V(-.06,-.02,.14)});R.part(box(.045,.045,.01),'hips',0xd04a4a,0,{p:V(.07,-.07,.13)});
  R.part(cyl(.04,.045,.06),'neck',SK,0);
  // head, face, hair
  R.part(ball(.15,18,14),'head',SK,0,{p:V(0,.13,0)});
  for(const k of[-1,1]){R.part(ball(.026,10,8),'head',0x2a1a14,0,{p:V(k*.055,.13,.13),s:V(.85,1.15,.6)});R.part(ball(.008,6,4),'head',0xffffff,2,{p:V(k*.05,.14,.146)});
    R.part(ball(.022,8,6),'head',0xf39a9a,0,{p:V(k*.085,.09,.118),s:V(1.2,.7,.4)});R.part(ball(.028,8,6),'head',SK,0,{p:V(k*.148,.12,0)});}
  R.part(new THREE.TorusGeometry(.03,.008,6,10,Math.PI),'head',0x9a3a2a,0,{p:V(0,.085,.142),r:[0,0,Math.PI]});
  R.part(new THREE.SphereGeometry(.165,18,12,0,Math.PI*2,0,Math.PI*.55),'head',HA,0,{p:V(0,.14,-.012),s:V(1.05,1.05,1.05)});
  R.part(ball(.1,12,8),'head',HA,0,{p:V(0,.245,.08),s:V(1.5,.45,.8)});
  for(const k of[-1,1])R.part(ball(.075,10,8),'head',HA2,0,{p:V(k*.135,.08,-.03),s:V(.6,1.3,.9)});
  R.part(ball(.13,12,10),'hair0',HA,0,{p:V(0,-.06,0),s:V(1.25,1,.6)});R.part(ball(.1,10,8),'hair1',HA2,0,{p:V(0,-.05,0),s:V(1.3,1,.55)});R.part(ball(.07,8,6),'hair2',HA,0,{p:V(0,-.04,0),s:V(1.3,1,.5)});
  for(const [s,k] of [['R',-1],['L',1]]){
    R.part(ball(.045),'sh'+s,SH,0);R.part(caps(.034,.11),'sh'+s,SH,0,{p:V(0,-.02,0)});R.part(ball(.033),'el'+s,SK,0);R.part(limb(.032,.13,.028),'el'+s,SK,0);R.part(ball(.035,8,6),'wr'+s,SK,0,{p:V(0,-.025,0)});
    R.part(caps(.05,.15),'th'+s,OV,0,{p:V(0,-.02,0)});R.part(ball(.045),'kn'+s,SK,0);R.part(limb(.04,.14,.036),'kn'+s,SK,0);
    R.part(cyl(.05,.045,.1,10),'kn'+s,BO,0,{p:V(0,-.17,0)});R.part(box(.08,.06,.15),'an'+s,BO,0,{p:V(0,-.025,.035)});
  }
  R.part(cyl(.012,.012,.3,6),'wand',0x9a6a3a,0,{p:V(0,.1,0)});R.part(star(.06),'wand',0xffd23a,2,{p:V(0,.28,-.015)});
}
// ---------------- 小澈 (shark boy): shark hoodie with fin, teeth and tail, teal tunic, glowing blue sword ----------------
function shark(R){
  const BL=0x3f78c8,BL2=0x2d5ea8,BE=0xe9eef2,SK=0xf4c49a,TU=0x2f8f8a,BR=0x7a4a24;
  humanBones(R,{hip:.52,thigh:.24,shin:.23,spine:.07,chest:.14,neck:.2,shW:.16,upper:.18,fore:.17,legW:.08,ankle:.055,headUp:.05});
  R.B.head.scale.setScalar(1.4);
  R.bone('sword','wrR',0,-.04,.015,1.7,0,0);
  R.bone('tail0','hips',0,0,-.12,1.1);R.bone('tail1','tail0',0,-.12,0);R.bone('tail2','tail1',0,-.12,0);
  R.part(cyl(.12,.14,.14,12),'hips',TU,0,{p:V(0,-.03,0)});R.part(torus(.125,.018),'hips',BR,0,{p:V(0,.03,0),r:[Math.PI/2,0,0]});
  R.part(cyl(.1,.12,.12),'spine',TU,0,{p:V(0,.05,0)});R.part(ball(.13),'chest',BL,0,{p:V(0,.07,0),s:V(1.15,1,.95)});
  R.part(box(.03,.2,.02),'chest',BR,0,{p:V(0,.06,.11),r:[0,0,.6]});
  R.part(cyl(.04,.045,.06),'neck',SK,0);
  R.part(ball(.12,16,12),'head',SK,0,{p:V(0,.11,.08)});
  for(const k of[-1,1]){R.part(ball(.022,8,6),'head',0x2a1a14,0,{p:V(k*.045,.115,.19),s:V(.85,1.15,.6)});R.part(ball(.007,6,4),'head',0xffffff,2,{p:V(k*.04,.125,.203)});R.part(ball(.02,8,6),'head',0xf39a9a,0,{p:V(k*.075,.08,.175),s:V(1.2,.7,.4)});}
  R.part(new THREE.TorusGeometry(.025,.007,6,10,Math.PI),'head',0x9a3a2a,0,{p:V(0,.07,.195),r:[0,0,Math.PI]});
  R.part(ball(.07,10,8),'head',0x6a3a1a,0,{p:V(0,.2,.14),s:V(1.5,.45,.7)});
  // hoodie = shark head around the face
  R.part(ball(.2,18,14),'head',BL,0,{p:V(0,.16,-.08),s:V(1,1.05,1.05)});R.part(ball(.18,16,10),'head',BE,0,{p:V(0,.02,-.06),s:V(1.05,.45,1.05)});
  for(let i=0;i<12;i++){const a=(i/11-.5)*2.6;R.part(cone(.018,.045,4),'head',0xffffff,0,{p:V(Math.sin(a)*.15,.12+Math.cos(a)*.14,.12),r:[Math.PI,0,a]});}
  R.part(cone(.07,.18,4),'head',BL2,0,{p:V(0,.36,-.06),r:[-.4,0,0],s:V(.35,1,1)});
  for(const k of[-1,1]){R.part(ball(.035,10,8),'head',0xffffff,2,{p:V(k*.12,.27,.04)});R.part(ball(.02,8,6),'head',0x111111,2,{p:V(k*.125,.27,.07)});
    R.part(cone(.04,.12,4),'head',BL2,0,{p:V(k*.19,.08,-.02),r:[0,0,-k*1.9],s:V(.3,1,1)});}
  R.part(cone(.08,.16,6),'tail0',BL,0,{p:V(0,-.06,0),r:[Math.PI,0,0],s:V(1,1,.7)});R.part(cone(.06,.14,6),'tail1',BL,0,{p:V(0,-.06,0),r:[Math.PI,0,0],s:V(1,1,.6)});
  R.part(cone(.09,.12,4),'tail2',BL2,0,{p:V(0,-.06,0),s:V(1,1,.25)});
  for(const [s,k] of [['R',-1],['L',1]]){
    R.part(ball(.045),'sh'+s,BL,0);R.part(caps(.035,.12),'sh'+s,BL,0,{p:V(0,-.02,0)});R.part(ball(.034),'el'+s,TU,0);R.part(limb(.034,.14,.03),'el'+s,TU,0);
    R.part(ball(.042,8,6),'wr'+s,BR,0,{p:V(0,-.025,0)});
    R.part(caps(.052,.15),'th'+s,TU,0,{p:V(0,-.02,0)});R.part(ball(.045),'kn'+s,TU,0);R.part(limb(.045,.14,.04),'kn'+s,TU,0);
    R.part(cyl(.055,.05,.11,10),'kn'+s,BR,0,{p:V(0,-.17,0)});R.part(box(.09,.06,.15),'an'+s,BR,0,{p:V(0,-.025,.035)});
  }
  R.part(cyl(.016,.016,.09,8),'sword',BR,0);R.part(box(.1,.025,.03),'sword',0x3a6aa8,1,{p:V(0,.05,0)});R.part(blade(.42,.07),'sword',0x7fe6ff,2,{p:V(0,.06,0)});
}
function jit(g,a,seed){const p=g.attributes.position;for(let i=0;i<p.count;i++){const k=1+(hash(i*3+seed*17)-.5)*a;p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k);}g.computeVertexNormals();return g;}
function hash(i){const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);}

// ---------------- animation ----------------
const DEFS={knight:{fn:knight,scale:1},guard:{fn:guard,scale:1},goblin:{fn:goblin,scale:1},octo:{fn:octo,scale:1},crab:{fn:crab,scale:1},girl:{fn:girl,scale:1},shark:{fn:shark,scale:1}};
const CACHE={};
export function makeChar(type){
  const R=new Rig(!CACHE[type]);DEFS[type].fn(R);const out=R.finish(CACHE[type]);CACHE[type]=out.geo;
  const c=new Char(type,out,R);return c;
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

class Char{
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
