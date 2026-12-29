// @ts-nocheck -- ported from the single-file JS version; typed modules live beside it
import * as THREE from 'three';
import {ASSETS} from './assets';
import {makeChar,loadChar,makeStatic} from './rig';
import {drawDecals} from './decals';
import {loadGlbChar,loadAnimLib,hasGlb,GlbChar} from './glbchar';
import {DRESS} from './dress';
import {Post,pickTier} from './post';
import {Vfx} from './vfx';

// ================= level data (第一關・西岸礁石, same layout as the 2D game) =================
const LV={gold:260,lives:20,heroSpawn:[844,372],
  route:[[-40,300],[60,300],[160,290],[250,230],[340,170],[450,160],[540,220],[580,320],[560,420],[620,480],[740,470],[820,400],[880,330],[1000,330]],
  spots:[[692,398],[633,363],[428,237],[497,263],[353,233],[517,327],[142,232],[762,371],[197,193],[293,273],[67,239],[850,453],[257,153],[223,320],[78,358],[359,108]],
  waves:[[["goblin",6,2.0,0]],[["goblin",11,1.27,0]],[["goblin",20,0.7,0]],[["wolf",30,0.47,0]],[["goblin",42,0.45,0]],[["wolf",56,0.45,0],["crab",1,1,14]]],
  water:[[-800,-500],[190,-500],[190,-20],[230,80],[280,180],[310,280],[290,360],[240,450],[200,530],[170,620],[170,1200],[-800,1200]]};
const ENEMIES={
  goblin:{name:'哥布林海盜',hp:32,spd:55,armor:0,mres:0,gold:6,dmg:2,pup:'goblin',h:4.1,model:'goblin',sc:4.7,atkDur:.6},
  crab:{name:'燈塔蟹',hp:1400,spd:15,armor:.3,mres:.2,gold:150,dmg:22,lives:10,pup:'',h:8.5,model:'crab',sc:4.3,atkDur:1.1,boss:true},
  wolf:{name:'章魚海怪',hp:26,spd:92,armor:0,mres:0,gold:7,dmg:2,pup:'octo',h:5.8,model:'octo',sc:4.2,atkDur:.6},
};
const TOWERS={
  archer:{name:'弓箭塔',cost:[70,110,160],range:[140,152,166],dmg:[[5,8],[9,13],[14,20]],rate:[.7,.6,.5],kind:'phys'},
  barracks:{name:'兵營',cost:[70,110,160],range:[110,115,120],hp:[50,90,150],dmg:[[2,4],[4,7],[7,11]],armor:[0,.15,.3],respawn:10},
  mage:{name:'法師塔',cost:[100,160,240],range:[125,135,145],dmg:[[12,20],[24,38],[40,65]],rate:[1.5,1.5,1.4],kind:'magic'},
  artillery:{name:'砲塔',cost:[125,220,320],range:[150,160,175],dmg:[[10,20],[20,35],[35,60]],rate:[3,3,2.8],kind:'phys',splash:[50,55,62]},
};
const TWH={archer:[80,86,84],mage:[86,96,92],barracks:[70,64,80],artillery:[52,62,72]};
const MODEL_VER='5';
// rigged GLB characters (CC0 KayKit adventurers dressed as Owen's characters); scale = world units per model unit
const GLB={
  knight:{sc:1.75,spec:{walkSpeed:1.5,runSpeed:3.6,hitAt:.42,altHitAt:.5,clips:{skill:'spin'}}},
  guard:{sc:1.5,spec:{walkSpeed:1.5,runSpeed:3.6,hitAt:.42,clips:{atk2:'atk3'}}},
  girl:{sc:1.6,spec:{walkSpeed:1.5,runSpeed:3.6,hitAt:.45,clips:{atk:'cast',atk2:'throw',skill:'castRaise'}}},
  shark:{sc:1.7,spec:{walkSpeed:1.5,runSpeed:3.6,hitAt:.4,altHitAt:.5,clips:{atk:'atk2',atk2:'spin',skill:'spinning'}}},
  goblin:{sc:1.45,spec:{walkSpeed:1.5,runSpeed:3.6,hitAt:.42,clips:{atk:'stab',atk2:'atk'}}},
};
const HEROES={
  knight:{key:'knight',name:'騎士 亞瑟',icon:'🛡️',sicon:'🌪️',model:'knight',sc:4.1,hp:220,dmg:[10,16],armor:.3,spd:110,guard:75,respawn:15,skillCd:8,skillR:62,skillDmg:30,atkDur:.95,hitAt:.62},
  girl:{key:'girl',name:'小安',icon:'⭐',sicon:'🌟',model:'girl',sc:5.3,hp:150,dmg:[9,14],armor:.1,spd:100,guard:130,ranged:13,respawn:15,skillCd:8,skillDmg:30,atkDur:.8,hitAt:.6},
  shark:{key:'shark',name:'小澈',icon:'🦈',sicon:'🌊',model:'shark',sc:5.1,hp:200,dmg:[12,18],armor:.2,spd:115,guard:75,respawn:15,skillCd:10,skillDmg:45,waveDmg:30,atkDur:.75,altDur:1.1,hitAt:.45},
};
let HERO=HEROES.knight;
const DECK=0.45;

// ================= helpers =================
const W=p=>[p[0]/10-50,p[1]/10-30]; // 2D map pixels -> world x,z
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const rnd=(a,b)=>a+Math.random()*(b-a);
let seed=7;const srnd=()=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return seed/4294967296;};
function hash(x,y){let h=(Math.imul(x,374761393)+Math.imul(y,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const a=hash(xi,yi),b=hash(xi+1,yi),c=hash(xi,yi+1),d=hash(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
const fbm=(x,y)=>vnoise(x,y)*.5+vnoise(x*2.1+5,y*2.1+1)*.25+vnoise(x*4.3+9,y*4.3+3)*.125;

const WATER=LV.water.map(W),ROUTE=LV.route.map(W);
function segDist(px,pz,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;let t=l?((px-a[0])*dx+(pz-a[1])*dz)/l:0;t=clamp(t,0,1);const x=a[0]+dx*t-px,z=a[1]+dz*t-pz;return Math.sqrt(x*x+z*z);}
function waterSD(x,z){let inside=false,d=1e9;for(let i=0,j=WATER.length-1;i<WATER.length;j=i++){const a=WATER[i],b=WATER[j];
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;d=Math.min(d,segDist(x,z,a,b));}return inside?d:-d;}
function roadDist(x,z){let d=1e9;for(let i=0;i<ROUTE.length-1;i++)d=Math.min(d,segDist(x,z,ROUTE[i],ROUTE[i+1]));return d;}
let ISLES=[];
function terrainH(x,z){
  const dw=waterSD(x,z);
  let land=.45+1.5*fbm(x*.045+3,z*.045+7);
  land+=(Math.max(0,x-56)+Math.max(0,-z-34))*.4*(.5+fbm(x*.08,z*.08));
  let h;
  if(dw>0)h=-.25-Math.min(dw,10)*.3;
  else{const t=smooth(0,9,-dw);h=lerp(.06,land,t)-.3*(1-smooth(0,1.4,-dw));}
  for(const s of ISLES){const d=Math.hypot(x-s[0],z-s[1]);if(d<9)h=Math.max(h,lerp(.55+fbm(x*.3,z*.3)*.2,-1.2,smooth(3.6,8.5,d)));}
  const rd=roadDist(x,z);
  if(h>.1){const w=1-smooth(2.6,4.6,rd);h=lerp(h,Math.max(.12,h*.45+.1),w);}
  return h;
}
const groundY=(x,z)=>Math.max(terrainH(x,z),-.05);
const unitY=(x,z)=>{const h=terrainH(x,z);return h<DECK&&roadDist(x,z)<2.8&&waterSD(x,z)>-2.5?DECK:Math.max(h,-.05);};

// route geometry
ISLES=LV.spots.map(W).filter(s=>waterSD(s[0],s[1])>-3);
const RL=[0];for(let i=1;i<ROUTE.length;i++)RL.push(RL[i-1]+Math.hypot(ROUTE[i][0]-ROUTE[i-1][0],ROUTE[i][1]-ROUTE[i-1][1]));
const RTOT=RL[RL.length-1];
function routeAt(s){s=clamp(s,0,RTOT);let i=1;while(i<RL.length-1&&RL[i]<s)i++;const a=ROUTE[i-1],b=ROUTE[i],t=(s-RL[i-1])/(RL[i]-RL[i-1]);
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return{x:a[0]+dx*t,z:a[1]+dz*t,dx:dx/l,dz:dz/l};}
function nearestS(x,z){let best=1e9,bs=0;for(let s=0;s<=RTOT;s+=.5){const p=routeAt(s),d=(p.x-x)**2+(p.z-z)**2;if(d<best){best=d;bs=s;}}return bs;}

// ================= renderer / scene =================
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
const TIER=pickTier(renderer);
renderer.setPixelRatio(Math.min(devicePixelRatio,TIER==='high'?2:TIER==='mid'?1.5:1.25));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const scene=new THREE.Scene();
const FOG=new THREE.Color(0xd9e8ea);
scene.fog=new THREE.Fog(FOG,140,300);
{const g=document.createElement('canvas');g.width=2;g.height=256;const x=g.getContext('2d'),gr=x.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,'#5aa8de');gr.addColorStop(.55,'#a9d4ec');gr.addColorStop(1,'#f3e3c4');x.fillStyle=gr;x.fillRect(0,0,2,256);
  const t=new THREE.CanvasTexture(g);t.colorSpace=THREE.SRGBColorSpace;scene.background=t;}
const camera=new THREE.PerspectiveCamera(38,1,1,600);
scene.add(new THREE.HemisphereLight(0xcfe8ff,0x8a7350,1.25));
const sun=new THREE.DirectionalLight(0xfff0d0,2.3);sun.position.set(-40,70,45);sun.target.position.set(0,0,-5);
sun.castShadow=true;sun.shadow.mapSize.setScalar(TIER==='low'?1024:TIER==='mid'?2048:4096);const sc=sun.shadow.camera;sc.left=-80;sc.right=80;sc.top=60;sc.bottom=-60;sc.near=10;sc.far=220;
sun.shadow.bias=-.0006;sun.shadow.normalBias=.04;scene.add(sun,sun.target);
const SUN_OFF=new THREE.Vector3(-40,70,45);
// keep the shadow map tight around what the camera sees: sharper shadows when zoomed in
function fitShadow(){const h=clamp(cam.dist*.62,22,80);sun.target.position.set(cam.tx,0,cam.tz);sun.position.copy(sun.target.position).add(SUN_OFF);
  if(sc.right!==h){sc.left=-h*1.2;sc.right=h*1.2;sc.top=h;sc.bottom=-h;sc.updateProjectionMatrix();}}
const post=new Post(renderer,scene,camera,TIER);const vfx=new Vfx(scene,camera);

// ---------- terrain ----------
const TX0=-115,TX1=115,TZ0=-100,TZ1=65;
{
  const nx=230,nz=165,geo=new THREE.PlaneGeometry(TX1-TX0,TZ1-TZ0,nx,nz);geo.rotateX(-Math.PI/2);geo.translate((TX0+TX1)/2,0,(TZ0+TZ1)/2);
  const pos=geo.attributes.position,col=new Float32Array(pos.count*3);
  const sand=[.93,.83,.6],wet=[.72,.63,.45],grass=[.45,.66,.29],grass2=[.31,.52,.2],road=[.8,.63,.4],rock=[.6,.56,.5];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),h=terrainH(x,z);pos.setY(i,h);
    const n=fbm(x*.15,z*.15),dw=waterSD(x,z),rd=roadDist(x,z);
    let c=sand.map(v=>v*(.92+n*.16));
    if(dw>-1.6)c=c.map((v,k)=>lerp(v,wet[k]*(1-Math.min(Math.max(dw,0),8)*.04),smooth(-1.6,-.2,dw)));
    const g=smooth(2,14,x+(n-.5)*14)*smooth(-2.5,-6,dw)+smooth(1.6,3.5,h)*.9;
    if(g>0){const gc=grass.map((v,k)=>lerp(v,grass2[k],fbm(x*.09+4,z*.09)));c=c.map((v,k)=>lerp(v,gc[k],clamp(g,0,1)));}
    if(h>3.2)c=c.map((v,k)=>lerp(v,rock[k],smooth(3.2,5,h)*.7));
    if(dw<0){const w=1-smooth(2.1,2.9,rd);c=c.map((v,k)=>lerp(v,road[k]*(.94+n*.1),w));
      const e=(1-smooth(2.7,3.4,rd))*smooth(2,2.7,rd);c=c.map(v=>v*(1-e*.18));}
    col.set(c,i*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true}));m.receiveShadow=true;scene.add(m);
}
// ---------- water (shader, depth from a baked height map) ----------
const waterU={uTime:{value:0},uHeight:{value:null},uFog:{value:FOG},uFogNear:{value:140},uFogFar:{value:300}};
{
  const N=256,data=new Uint8Array(N*N*4);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=TX0+(TX1-TX0)*i/(N-1),z=TZ0+(TZ1-TZ0)*j/(N-1),d=clamp((-.1-terrainH(x,z))/3,-1,1);
    const k=(j*N+i)*4;data[k]=Math.round((d*.5+.5)*255);data[k+3]=255;}
  const t=new THREE.DataTexture(data,N,N);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;waterU.uHeight.value=t;
  const geo=new THREE.PlaneGeometry(700,700,140,140);geo.rotateX(-Math.PI/2);
  const mat=new THREE.ShaderMaterial({uniforms:waterU,transparent:true,depthWrite:false,
    vertexShader:`uniform float uTime;varying vec3 vW;varying float vH;
      void main(){vec3 p=position;vec4 w=modelMatrix*vec4(p,1.);
        float h=sin(w.x*.35+uTime*1.3)*.06+sin(w.z*.42-uTime*1.1)*.05+sin((w.x+w.z)*.8+uTime*2.)*.025;w.y+=h;vH=h;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform float uTime;uniform sampler2D uHeight;uniform vec3 uFog;uniform float uFogNear,uFogFar;varying vec3 vW;varying float vH;
      void main(){vec2 uv=vec2((vW.x-(${TX0.toFixed(1)}))/${(TX1-TX0).toFixed(1)},(vW.z-(${TZ0.toFixed(1)}))/${(TZ1-TZ0).toFixed(1)});
        float d=3.;if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)d=(texture2D(uHeight,uv).r*2.-1.)*3.;
        if(d<-.05)discard;
        vec3 shallow=vec3(.35,.86,.82),deep=vec3(.04,.34,.55);
        vec3 c=mix(shallow,deep,smoothstep(0.,2.6,d));
        float ripple=sin(vW.x*1.7+uTime*1.6+sin(vW.z*1.3))*sin(vW.z*1.9-uTime*1.2+sin(vW.x*.9));
        c+=vec3(.08,.1,.1)*smoothstep(.55,1.,ripple)+vH*.6;
        float f=smoothstep(.35,0.,d)+smoothstep(.7,1.,sin(d*14.-uTime*2.5))*smoothstep(.9,.15,d)*.6;
        c=mix(c,vec3(1.),clamp(f,0.,1.)*.85);
        float a=mix(.55,.92,smoothstep(0.,1.6,d))+f*.3;
        float fogF=smoothstep(uFogNear,uFogFar,length(vW-cameraPosition));c=mix(c,uFog,fogF);
        gl_FragColor=vec4(c,clamp(a,0.,1.));
        #include <colorspace_fragment>
      }`});
  const m=new THREE.Mesh(geo,mat);m.position.y=-.1;m.renderOrder=1;scene.add(m);
}

// ---------- props ----------
const std=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.85,metalness:0,...o});
const lam=(c,o={})=>new THREE.MeshLambertMaterial({color:c,...o});
function jitter(geo,a){const p=geo.attributes.position;for(let i=0;i<p.count;i++){const k=1+(hash(i*7+1,3)-.5)*a;p.setXYZ(i,p.getX(i)*k,p.getY(i)*(1+(hash(i,9)-.5)*a*.6),p.getZ(i)*k);}geo.computeVertexNormals();return geo;}
function shadowAll(o){o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});return o;}
function makePalm(){
  const g=new THREE.Group(),hgt=rnd(6,9),bend=rnd(.8,2.2);
  const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(bend*.3,hgt*.35,0),new THREE.Vector3(bend*.8,hgt*.7,0),new THREE.Vector3(bend,hgt,0)]);
  const trunk=new THREE.Mesh(new THREE.TubeGeometry(curve,10,.32,7),lam(0x8b6338));g.add(trunk);
  for(let i=0;i<8;i++){const t=i/8;const ring=new THREE.Mesh(new THREE.TorusGeometry(.33,.07,4,8),lam(0x6e4a28));const p=curve.getPoint(.08+t*.86);ring.position.copy(p);ring.rotation.x=Math.PI/2;g.add(ring);}
  const top=curve.getPoint(1),leafMat=lam(0x3f8f2e,{side:THREE.DoubleSide}),leafMat2=lam(0x5aa83a,{side:THREE.DoubleSide});
  for(let i=0;i<8;i++){
    const L=rnd(3.6,4.8),seg=7,pts=[],idx=[];
    for(let s=0;s<=seg;s++){const t=s/seg,w=Math.sin(t*Math.PI)*.75+.05,y=Math.sin(t*1.6)*1.2-t*t*2.6;pts.push(-w,y,t*L, w,y,t*L, 0,y+.18,t*L);}
    for(let s=0;s<seg;s++){const a=s*3;idx.push(a,a+3,a+2, a+2,a+3,a+5, a+2,a+5,a+1, a+1,a+5,a+4);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setIndex(idx);geo.computeVertexNormals();
    const leaf=new THREE.Mesh(geo,i%2?leafMat:leafMat2);leaf.position.copy(top);leaf.rotation.y=i/8*Math.PI*2+rnd(-.2,.2);leaf.rotation.x=rnd(-.15,.1);g.add(leaf);
  }
  for(let i=0;i<3;i++){const c=new THREE.Mesh(new THREE.SphereGeometry(.35,6,5),lam(0x6b4a22));c.position.copy(top).add(new THREE.Vector3(Math.cos(i*2.1)*.4,-.4,Math.sin(i*2.1)*.4));g.add(c);}
  return shadowAll(g);
}
function makeRock(s,c=0x9a8f80){const m=new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(1,1),.5),std(c,{flatShading:true}));m.scale.set(s*rnd(.9,1.4),s*rnd(.6,1),s*rnd(.9,1.3));m.rotation.y=rnd(0,6);m.castShadow=m.receiveShadow=true;return m;}
function makeStack(){const g=new THREE.Group();const h=rnd(5,9);const m=new THREE.Mesh(jitter(new THREE.CylinderGeometry(rnd(1,1.6),rnd(2.2,3),h,8,4),.35),std(0x8f8170,{flatShading:true}));m.position.y=h/2-1.2;g.add(m);
  const cap=new THREE.Mesh(jitter(new THREE.SphereGeometry(1.4,7,5,0,Math.PI*2,0,Math.PI/2),.3),lam(0x5f9a3a,{flatShading:true}));cap.position.y=h-1.25;cap.scale.y=.5;g.add(cap);return shadowAll(g);}
function makeHut(){const g=new THREE.Group();
  const wall=new THREE.Mesh(new THREE.CylinderGeometry(2,2.1,2.4,10),lam(0xc9a172));wall.position.y=1.2;g.add(wall);
  const roof=new THREE.Mesh(jitter(new THREE.ConeGeometry(3,2.6,10,2),.12),lam(0xd8b45e,{flatShading:true}));roof.position.y=3.6;g.add(roof);
  const door=new THREE.Mesh(new THREE.BoxGeometry(.9,1.5,.2),lam(0x5a3a1c));door.position.set(0,.75,2.02);g.add(door);return shadowAll(g);}
function makeBush(){const g=new THREE.Group();for(let i=0;i<3;i++){const b=new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(1,1),.3),lam(i?0x4c8d32:0x5ea23c,{flatShading:true}));b.position.set(rnd(-.8,.8),.6,rnd(-.8,.8));b.scale.setScalar(rnd(.8,1.3));g.add(b);}return shadowAll(g);}
function makeBoat(){const g=new THREE.Group();const hull=new THREE.Mesh(new THREE.CylinderGeometry(1,1,5,10,1,false,0,Math.PI),lam(0x8a5a30,{side:THREE.DoubleSide}));hull.rotation.set(Math.PI,0,Math.PI/2);hull.scale.set(1,1,.7);g.add(hull);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,4),lam(0x5a3a1c));mast.position.y=2;g.add(mast);
  const sail=new THREE.Mesh(new THREE.PlaneGeometry(2.2,2.6),lam(0xf2e8d0,{side:THREE.DoubleSide}));sail.position.set(.9,2.3,0);g.add(sail);return shadowAll(g);}

const bobbers=[];
const SPOTS=LV.spots.map(W);
function freeAt(x,z,road,spot){if(roadDist(x,z)<road)return false;for(const s of SPOTS)if(Math.hypot(s[0]-x,s[1]-z)<spot)return false;
  const hs=W(LV.heroSpawn);if(Math.hypot(hs[0]-x,hs[1]-z)<3)return false;return true;}
function place(n,make,test,tries=600){let k=0;for(let t=0;t<tries&&k<n;t++){const x=lerp(-75,90,srnd()),z=lerp(-60,45,srnd());if(!test(x,z))continue;const o=make();o.position.set(x,groundY(x,z),z);o.rotation.y=srnd()*6.28;scene.add(o);k++;}}
place(20,makePalm,(x,z)=>{const h=terrainH(x,z);return h>.15&&h<3&&freeAt(x,z,4.6,4.2)&&waterSD(x,z)<-1.5&&(x<25||srnd()<.35);});
place(14,makeBush,(x,z)=>terrainH(x,z)>.3&&freeAt(x,z,4,3.6)&&x>0);
place(12,()=>makeRock(rnd(.7,1.6)),(x,z)=>terrainH(x,z)>-.2&&freeAt(x,z,4,3.8));
place(4,makeHut,(x,z)=>{const h=terrainH(x,z);return h>.3&&h<1.8&&freeAt(x,z,6,5.5)&&x>-25&&x<45&&z>-28&&z<28;});
place(8,makeStack,(x,z)=>waterSD(x,z)>3.5&&roadDist(x,z)>7&&x>-75);
for(let i=0;i<3;i++){const b=makeBoat();const x=-62+i*9,z=[-20,18,30][i];b.position.set(x,-.1,z);b.rotation.y=rnd(0,6);scene.add(b);bobbers.push({o:b,ph:rnd(0,6),y:-.15});}
// grass tufts
{const geo=new THREE.ConeGeometry(.18,.9,3);geo.translate(0,.45,0);const im=new THREE.InstancedMesh(geo,lam(0x5f9e35),900);let k=0;const M=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();
  for(let t=0;t<6000&&k<900;t++){const x=lerp(-20,90,srnd()),z=lerp(-50,40,srnd());const h=terrainH(x,z);if(h<.4||roadDist(x,z)<3.2||x<smooth(0,1,srnd())*10)continue;
    e.set(rnd(-.3,.3),rnd(0,6),rnd(-.3,.3));q.setFromEuler(e);const s=rnd(.6,1.4);M.compose(new THREE.Vector3(x,h-.05,z),q,new THREE.Vector3(s,s,s));im.setMatrixAt(k++,M);}
  im.count=k;im.receiveShadow=true;scene.add(im);}
// boardwalk where the road crosses water
{const planks=[],posts=[];for(let s=-6;s<=RTOT;s+=.6){const p=routeAt(Math.max(s,0)),x=s<0?p.x+p.dx*s:p.x,z=s<0?p.z+p.dz*s:p.z;if(terrainH(x,z)<DECK-.02&&waterSD(x,z)>-2.5)planks.push([x,z,Math.atan2(p.dx,p.dz)]);}
  for(let i=0;i<planks.length;i+=5)posts.push(planks[i]);
  const geo=new THREE.BoxGeometry(5.6,.18,.52),mat=lam(0xa77b4a),im=new THREE.InstancedMesh(geo,mat,planks.length);const M=new THREE.Matrix4(),q=new THREE.Quaternion(),c=new THREE.Color();
  planks.forEach((p,i)=>{q.setFromAxisAngle(new THREE.Vector3(0,1,0),p[2]);M.compose(new THREE.Vector3(p[0],DECK-.09,p[1]),q,new THREE.Vector3(1,1,1));im.setMatrixAt(i,M);im.setColorAt(i,c.setHSL(.08,.45,rnd(.38,.5)));});
  im.castShadow=im.receiveShadow=true;scene.add(im);
  const pg=new THREE.CylinderGeometry(.2,.22,4),pm=new THREE.InstancedMesh(pg,lam(0x6e4a28),posts.length*2);let k=0;
  for(const p of posts)for(const sd of[-1,1]){const x=p[0]+Math.cos(p[2])*2.9*sd,z=p[1]-Math.sin(p[2])*2.9*sd;M.compose(new THREE.Vector3(x,DECK-1.6,z),new THREE.Quaternion(),new THREE.Vector3(1,1,1));pm.setMatrixAt(k++,M);}
  pm.castShadow=true;scene.add(pm);
  // rope rails
  const rail=lam(0xcdb27a);for(const sd of[-1,1]){const pts=posts.map(p=>new THREE.Vector3(p[0]+Math.cos(p[2])*2.9*sd,DECK+.55,p[1]-Math.sin(p[2])*2.9*sd));
    for(let i=0;i<pts.length-1;i++){if(pts[i].distanceTo(pts[i+1])>4.5)continue;const c=new THREE.CatmullRomCurve3([pts[i],pts[i].clone().lerp(pts[i+1],.5).add(new THREE.Vector3(0,-.25,0)),pts[i+1]]);scene.add(new THREE.Mesh(new THREE.TubeGeometry(c,4,.05,4),rail));}}
}
// exit gate (the kingdom side)
{const e=ROUTE[ROUTE.length-1],g=new THREE.Group(),wood=lam(0x7a5230),stone=std(0xb9ad98,{flatShading:true});
  for(const sd of[-1,1]){const t=new THREE.Mesh(new THREE.CylinderGeometry(1.3,1.5,7,8),stone);t.position.set(0,3.5,sd*4.2);g.add(t);const r=new THREE.Mesh(new THREE.ConeGeometry(1.8,2.4,8),lam(0x2f5fa0));r.position.set(0,8.2,sd*4.2);g.add(r);
    const f=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1),lam(0xd23b2b,{side:THREE.DoubleSide}));f.position.set(.8,10,sd*4.2);g.add(f);const pole=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,2.2),wood);pole.position.set(0,9.9,sd*4.2);g.add(pole);
    for(let i=1;i<7;i++){const w=new THREE.Mesh(new THREE.CylinderGeometry(.45,.5,4.5+(i%2)*.6,6),wood);w.position.set(rnd(-.2,.2),2.2,sd*(4.2+i*1.05));g.add(w);}}
  const arch=new THREE.Mesh(new THREE.BoxGeometry(1.2,1,9),stone);arch.position.y=6.4;g.add(arch);
  g.position.set(e[0]-1,groundY(e[0]-1,e[1]),e[1]);scene.add(shadowAll(g));}

// ================= art: puppets from Owen's drawings -> animation atlases =================
const loadImg=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src;});
const PUPS=ASSETS.pups;
function pp(g,P,name,a,dx,dy){const p=P.parts[name];if(!p||!p.img)return;const v=P.piv[name];g.save();g.translate(v[0]+(dx||0),v[1]+(dy||0));if(a)g.rotate(a);g.drawImage(p.img,p.ox,p.oy,p.w,p.h);g.restore();}
function atkCurve(p){if(p<=0||p>=1)return 0;if(p<.28){const k=p/.28;return -1.5*k*(2-k);}if(p<.46){const k=(p-.28)/.18;return -1.5+2.9*k*k;}const k=(p-.46)/.54;return 1.4*(1-k)*(1-k);}
const ORDER={knight:['legB','legF','body','head','armF','armB'],guard:['legB','legF','body','head','armB','armF'],goblin:['legB','legF','armB','body','armF','head']};
function drawHuman(g,n,o){ // faces right (mirror=true like the 2D game)
  const P=PUPS[n],m=o.mv?1:0,ph=o.walk||0,t=o.t||0,A=atkCurve(o.atk||0),mirror=true;
  const sw=m*Math.sin(ph),bob=m?-Math.abs(Math.cos(ph))*P.H*.025:Math.sin(t*2.4)*P.H*.007;
  const ang={legB:-.3*sw,legF:.3*sw,body:0,armB:.1*sw+.04*Math.sin(t*1.7)+A*.07,armF:-A*.7-.15*sw+Math.sin(t*1.9)*.03,head:.05*Math.sin(ph)*m+Math.sin(t*1.3)*.03+A*.05};
  const dy={legB:bob*.25,legF:bob*.25,body:bob,armB:bob,armF:bob,head:bob+Math.sin(t*2.4+1)*P.H*.004};
  g.save();g.scale(mirror?-1:1,1);
  for(const nm of ORDER[n]){if(nm!=='legB'&&nm!=='legF'){g.save();g.rotate(A*.04+m*.03);pp(g,P,nm,ang[nm],0,dy[nm]);g.restore();}else pp(g,P,nm,ang[nm],0,dy[nm]);}
  g.restore();
}
function drawOcto(g,o){const P=PUPS.octo,ph=o.walk||0,A=atkCurve(o.atk||0),m=o.mv?1:.3;
  g.save();g.scale(-1,1);pp(g,P,'puddle',0);g.save();g.translate(0,-Math.abs(Math.sin(ph))*P.H*.03*m);pp(g,P,'body',0);
  ['tent3','tent2','tent1'].forEach((n,i)=>pp(g,P,n,Math.sin(ph+i*2.1)*(n==='tent3'?.07:.15)*m+(o.mv?0:Math.sin((o.t||0)*1.6+i)*.05)));
  pp(g,P,'hook',Math.sin(ph*.5)*.1-A*.5);pp(g,P,'head',Math.sin(ph)*.04+A*.04);g.restore();g.restore();}
const SP=150,CW=210,CH=230,OX=105,OY=205; // character px height in atlas, cell size, feet origin
async function buildAtlas(name,drawFn){
  const P=PUPS[name];for(const k in P.parts)P.parts[k].img=await loadImg(P.parts[k].s);
  const N=24,cols=6,rows=4,cv=document.createElement('canvas');cv.width=CW*cols;cv.height=CH*rows;const g=cv.getContext('2d');g.imageSmoothingQuality='high';
  for(let f=0;f<N;f++){const c=f%cols,r=Math.floor(f/cols);let o;
    if(f<8)o={mv:true,walk:f/8*Math.PI*2,t:f*.3};else if(f<16)o={mv:false,atk:(f-8+.5)/8,t:0};else o={mv:false,t:(f-16)/8*Math.PI*2/2.4*1.0};
    g.save();g.beginPath();g.rect(c*CW,r*CH,CW,CH);g.clip();g.translate(c*CW+OX,r*CH+OY);g.scale(SP/P.H,SP/P.H);drawFn(g,o);g.restore();}
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const mat=new THREE.MeshBasicMaterial({map:tex,alphaTest:.5,side:THREE.DoubleSide});
  return{tex,mat,cols,rows,cv};
}
const ATL={};
function unitMesh(atlas,h){
  const g=new THREE.BufferGeometry(),x0=-OX/SP*h,x1=(CW-OX)/SP*h,y1=OY/SP*h,y0=(OY-CH)/SP*h;
  g.setAttribute('position',new THREE.Float32BufferAttribute([x0,y0,0,x1,y0,0,x0,y1,0,x1,y1,0],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(8),2));g.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],3));g.setIndex([0,1,2,2,1,3]);
  const m=new THREE.Mesh(g,atlas.mat);m.castShadow=true;m.userData.atlas=atlas;m.userData.f=-1;m.userData.flip=null;m.rotation.order='YXZ';scene.add(m);return m;
}
function newChar(type,sc){let c;if(hasGlb(type)){c=new GlbChar(type);sc=GLB[type].sc;}else c=makeChar(type);c.sc=sc;c.mesh.scale.setScalar(sc);scene.add(c.mesh);return c;}
function setFrame(m,f,flip){if(m.userData.f===f&&m.userData.flip===flip)return;m.userData.f=f;m.userData.flip=flip;const A=m.userData.atlas,c=f%A.cols,r=Math.floor(f/A.cols);
  let u0=c/A.cols,u1=(c+1)/A.cols;const v1=1-r/A.rows,v0=1-(r+1)/A.rows;if(flip)[u0,u1]=[u1,u0];
  const uv=m.geometry.attributes.uv;uv.setXY(0,u0,v0);uv.setXY(1,u1,v0);uv.setXY(2,u0,v1);uv.setXY(3,u1,v1);uv.needsUpdate=true;}
// static standee from one image (towers, ship)
const TEX={};
function imgTex(key,img){const t=new THREE.Texture(img);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;TEX[key]={tex:t,mat:new THREE.MeshBasicMaterial({map:t,alphaTest:.45,side:THREE.DoubleSide}),w:img.naturalWidth||img.width,h:img.naturalHeight||img.height};}
function standee(key,h){const T=TEX[key],w=h*T.w/T.h;const g=new THREE.PlaneGeometry(w,h);g.translate(0,h/2,0);const m=new THREE.Mesh(g,T.mat);m.castShadow=true;m.rotation.order='YXZ';return m;}

// ================= camera control =================
const cam={tx:0,tz:-1,yaw:0,dist:90,minD:22,maxD:120,pitch:.95};
function fitDist(){const a=innerWidth/innerHeight,vf=camera.fov*Math.PI/180,hf=2*Math.atan(Math.tan(vf/2)*a);
  return Math.max(54/Math.tan(hf/2),36/Math.tan(vf/2))*1.0;}
function updateCam(){cam.dist=clamp(cam.dist,cam.minD,cam.maxD);cam.tx=clamp(cam.tx,-52,52);cam.tz=clamp(cam.tz,-32,32);
  cam.pitch=lerp(.62,1.0,smooth(cam.minD,cam.maxD*.85,cam.dist));
  const c=Math.cos(cam.pitch);camera.position.set(cam.tx+Math.sin(cam.yaw)*c*cam.dist,Math.sin(cam.pitch)*cam.dist,cam.tz+Math.cos(cam.yaw)*c*cam.dist);
  camera.lookAt(cam.tx,0,cam.tz);}
function resize(){renderer.setSize(innerWidth,innerHeight,false);post.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();const f=fitDist();cam.maxD=Math.min(f*1.08,150);}
addEventListener('resize',()=>{resize();updateCam();});
const ptrs=new Map();let gesture=null,tapStart=null;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===1){tapStart={x:e.clientX,y:e.clientY,t:performance.now(),moved:false,btn:e.button};}else{tapStart&&(tapStart.moved=true);gesture=null;}});
canvas.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;const ox=p.x,oy=p.y;p.x=e.clientX;p.y=e.clientY;
  if(ptrs.size===1){if(tapStart&&Math.hypot(e.clientX-tapStart.x,e.clientY-tapStart.y)>9)tapStart.moved=true;if(!tapStart||!tapStart.moved)return;
    const dx=e.clientX-ox,dy=e.clientY-oy;
    if(tapStart.btn===2||e.shiftKey){cam.yaw-=dx*.006;}else{const k=cam.dist*Math.tan(camera.fov*Math.PI/360)*2/innerHeight,c=Math.cos(cam.yaw),s=Math.sin(cam.yaw);
      cam.tx-=(dx*c+dy*s/Math.sin(cam.pitch)*1)*k;cam.tz-=(-dx*s+dy*c/Math.sin(cam.pitch)*1)*k;}
    updateCam();closeMenu();}
  else if(ptrs.size===2){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),ang=Math.atan2(b.y-a.y,b.x-a.x);
    if(gesture){cam.dist*=gesture.d/d;let da=ang-gesture.a;if(da>Math.PI)da-=Math.PI*2;if(da<-Math.PI)da+=Math.PI*2;cam.yaw-=da;updateCam();closeMenu();}gesture={d,a:ang};}});
const up=e=>{ptrs.delete(e.pointerId);if(ptrs.size<2)gesture=null;
  if(ptrs.size===0&&tapStart&&!tapStart.moved&&performance.now()-tapStart.t<600)onTap(e.clientX,e.clientY);if(ptrs.size===0)tapStart=null;};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);tapStart=null;gesture=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();cam.dist*=Math.exp(e.deltaY*.0012);updateCam();},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());

// ================= audio (tiny synth) =================
let AC=null;function sfx(type){if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.connect(g);g.connect(AC.destination);
  const S={arrow:[900,300,.05,.08,'triangle'],magic:[500,1200,.06,.18,'sine'],boom:[120,40,.25,.4,'sawtooth'],coin:[1200,1800,.05,.12,'square'],hit:[300,120,.05,.08,'square'],build:[220,440,.08,.2,'triangle'],lose:[300,150,.1,.4,'sawtooth']}[type];
  if(!S)return;o.type=S[4];o.frequency.setValueAtTime(S[0],t);o.frequency.exponentialRampToValueAtTime(S[1],t+S[3]);g.gain.setValueAtTime(S[2],t);g.gain.exponentialRampToValueAtTime(.001,t+S[3]);o.start(t);o.stop(t+S[3]+.02);}

// ================= game state =================
let G;const $=id=>document.getElementById(id);
const enemies=[],towers=[],allies=[],shots=[],fx=[];let hero=null;
const spotObjs=[];
const raycaster=new THREE.Raycaster(),ndc=new THREE.Vector2();
const ringMat=new THREE.MeshBasicMaterial({color:0xfff3b0,transparent:true,opacity:.35,depthTest:false,side:THREE.DoubleSide});
const rangeRing=new THREE.Mesh(new THREE.RingGeometry(.96,1,64),ringMat);rangeRing.rotation.x=-Math.PI/2;rangeRing.renderOrder=10;rangeRing.visible=false;scene.add(rangeRing);
const rangeFill=new THREE.Mesh(new THREE.CircleGeometry(1,64),new THREE.MeshBasicMaterial({color:0xfff3b0,transparent:true,opacity:.1,depthTest:false}));rangeFill.rotation.x=-Math.PI/2;rangeFill.renderOrder=9;rangeFill.visible=false;scene.add(rangeFill);
const marker=new THREE.Mesh(new THREE.RingGeometry(.7,1.1,24),new THREE.MeshBasicMaterial({color:0x7fe07f,transparent:true,opacity:.8,depthTest:false}));marker.rotation.x=-Math.PI/2;marker.renderOrder=11;marker.visible=false;scene.add(marker);
const barBg=new THREE.MeshBasicMaterial({color:0x2a0505,depthTest:false}),barFg=new THREE.MeshBasicMaterial({color:0x5bd246,depthTest:false}),barFgR=new THREE.MeshBasicMaterial({color:0xe14a3b,depthTest:false});
const barGeo=new THREE.PlaneGeometry(1,1);const barGeoL=new THREE.PlaneGeometry(1,1);barGeoL.translate(.5,0,0);
function makeBar(w,ally){const g=new THREE.Group(),b=new THREE.Mesh(barGeo,barBg),f=new THREE.Mesh(barGeoL,ally?barFg:barFgR);b.scale.set(w+.16,.42,1);f.scale.set(w,.28,1);f.position.set(-w/2,0,.01);b.renderOrder=f.renderOrder=20;g.add(b,f);g.userData={f,w};g.visible=false;scene.add(g);return g;}
function setBar(bar,ratio,x,y,z){bar.visible=ratio<.999&&ratio>0;if(!bar.visible)return;bar.position.set(x,y,z);bar.quaternion.copy(camera.quaternion);bar.userData.f.scale.x=Math.max(.001,bar.userData.w*ratio);}

// particles
const fxGeo=new THREE.IcosahedronGeometry(1,0);
function puff(x,y,z,color,n=6,size=.6,spd=3,life=.6,grav=0,add=false){for(let i=0;i<n;i++){if(fx.length>260)break;
  const m=new THREE.Mesh(fxGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending}));
  m.position.set(x,y,z);m.scale.setScalar(size*rnd(.6,1.2));scene.add(m);const a=rnd(0,6.28),u=rnd(.2,1);fx.push({m,vx:Math.cos(a)*spd*u,vy:rnd(.5,1.5)*spd*.6,vz:Math.sin(a)*spd*u,life,max:life,grow:rnd(1,2),grav});}}
function explosion(x,z,big=1){const y=groundY(x,z);vfx.explosion(x,y,z,big);shake=Math.max(shake,.35*big);sfx('boom');}
let shake=0;

// ---------- dealing damage ----------
function hurt(e,dmg,kind,kb=0){if(e.dead)return;const D=e.D;const r=kind==='magic'?D.mres:kind==='true'?0:D.armor;e.hp-=dmg*(1-r);e.flash=.12;if(e.ch)e.ch.hit=.2;
  if(kb&&!D.boss&&e.hp>0){e.kb=(e.kb||0)+kb;if(e.ch.stagger)e.ch.stagger();}
  if(e.hp<=0){e.dead=true;e.dying=.45;G.gold+=D.gold;sfx('coin');vfx.coins(e.x,e.y+2,e.z);vfx.death(e.x,e.y,e.z);if(e.blocker){e.blocker.target=null;e.blocker=null;}ui();}}

// ---------- enemies ----------
function spawnEnemy(type){const D=ENEMIES[type],e={type,D,hp:D.hp,max:D.hp,s:-rnd(0,2),off:rnd(-1.1,1.1),walk:rnd(0,6),atk:0,atkT:rnd(0,1),blocker:null,dead:false,flip:false};
  e.ch=newChar(D.model,D.sc);e.mesh=e.ch.mesh;e.hd=Math.PI/2;e.bar=makeBar(D.boss?7:2.4);enemies.push(e);if(D.boss){tip('魔王「燈塔蟹」登陸了！');sfx('boom');shake=.6;}moveEnemy(e,0);}
function moveEnemy(e,dt){const s0=Math.max(e.s,0),p=routeAt(s0);let x=p.x-p.dz*e.off,z=p.z+p.dx*e.off;if(e.s<0){x+=p.dx*e.s;z+=p.dz*e.s;}
  if(e.x!==undefined){const vx=x-e.x,vz=z-e.z;const rx=Math.cos(cam.yaw),rz=-Math.sin(cam.yaw),d=vx*rx+vz*rz;if(Math.abs(d)>1e-4)e.flip=d<0;}e.x=x;e.z=z;e.y=unitY(x,z);}
function updateEnemies(dt){
  for(let i=enemies.length-1;i>=0;i--){const e=enemies[i],D=e.D;
    if(e.dead){e.dying-=dt;const k=1-Math.max(0,e.dying/1.1);e.ch.update(dt,{speed:0,heading:e.hd,atk:-1,dead:Math.min(1,k*2.2)});e.mesh.position.y=e.y-Math.max(0,k-.6)*4;e.bar.visible=false;if(e.dying<=0){scene.remove(e.mesh,e.bar);enemies.splice(i,1);}continue;}
    if(e.atk>0)e.atk=Math.max(0,e.atk-dt);
    const b=e.blocker;
    if(b&&(b.dead||b.target!==e)){e.blocker=null;}
    if(e.blocker){e.atkT-=dt;if(e.atkT<=0){e.atkT=D.boss?2:1;e.atk=D.atkDur;if(D.boss){const ex=e.x,ez=e.z;setTimeout(()=>{if(e.dead)return;explosion(ex,ez);for(const a of allies)if(!a.dead&&Math.hypot(a.x-ex,a.z-ez)<5)dmgAlly(a,D.dmg*rnd(.8,1.2));},D.atkDur*.5*1000/G.speed);}else e.hitT=D.atkDur*.5;}
      if(e.hitT>0){e.hitT-=dt;if(e.hitT<=0&&e.blocker){dmgAlly(e.blocker,D.dmg*rnd(.8,1.2));vfx.hit(e.blocker.x,e.blocker.y+2.5,e.blocker.z,0xffffff);}}
      e.hd=Math.atan2(e.blocker.x-e.x,e.blocker.z-e.z);}
    else{e.s+=D.spd/10*dt;e.walk+=dt*D.spd/10*1.15;const ox=e.x,oz=e.z;moveEnemy(e,dt);if(dt>0&&Math.hypot(e.x-ox,e.z-oz)>1e-4)e.hd=Math.atan2(e.x-ox,e.z-oz);
      if(e.s>=RTOT){G.lives=Math.max(0,G.lives-(D.lives||1));sfx('lose');scene.remove(e.mesh,e.bar);enemies.splice(i,1);ui();if(G.lives<=0)endGame(false);continue;}}
    e.ch.update(dt,{speed:e.blocker||dt===0?0:D.spd/10/D.sc,heading:e.hd-(D.boss&&!e.blocker?Math.PI/2:0),atk:e.atk>0?1-e.atk/D.atkDur:-1,hitPhase:.5});
    if(e.kb>0){const k=Math.min(e.kb,dt*14);e.kb-=k;e.s=Math.max(-2,e.s-k);moveEnemy(e,0);}e.mesh.position.set(e.x,e.y,e.z);
    setBar(e.bar,e.hp/e.max,e.x,e.y+D.h*1.08,e.z);
  }
}
function enemyPos(e,ahead){const s=Math.max(e.s+(e.blocker?0:e.D.spd/10*ahead),0),p=routeAt(s);return{x:p.x-p.dz*e.off,z:p.z+p.dx*e.off};}

// ---------- allies (barracks soldiers + hero) ----------
function dmgAlly(a,d){if(a.dead)return;a.hp-=d*(1-(a.armor||0));a.hit=.15;if(a.ch)a.ch.hit=.2;if(a.hp<=0){a.dead=true;a.dieT=1.6;a.respawnT=a.isHero?HERO.respawn:a.tower.def.respawn;a.bar.visible=false;
  if(a.target){if(a.target.blocker===a)a.target.blocker=null;a.target=null;}puff(a.x,a.y+1,a.z,0xd9cba8,8,.7,2,.7);
  if(a.isHero){$('heroDead').style.display='flex';}}}
function makeSoldier(tw,i){const a={tower:tw,i,hp:0,max:0,armor:0,x:tw.x,z:tw.z,y:0,walk:0,atk:0,atkT:0,target:null,dead:false,flip:false};
  a.ch=newChar('guard',3.9);a.mesh=a.ch.mesh;a.hd=0;a.bar=makeBar(2,true);applySoldierLv(a);allies.push(a);return a;}
function applySoldierLv(a){const d=a.tower.def,lv=a.tower.lv;a.max=d.hp[lv];if(!a.dead)a.hp=a.max;a.armor=d.armor[lv];a.dmg=d.dmg[lv];}
function rallyOf(a){const tw=a.tower,ang=a.i/3*Math.PI*2+.5;return{x:tw.rally.x+Math.cos(ang)*1.4,z:tw.rally.z+Math.sin(ang)*1.4};}
function updateAllies(dt){
  for(const a of allies){
    if(a.dead){if(a.dieT>0){a.dieT-=dt;a.ch.update(dt,{speed:0,heading:a.hd,atk:-1,dead:1});if(a.dieT<=.4)a.mesh.position.y=a.y-(.4-a.dieT)*6;if(a.dieT<=0)a.mesh.visible=false;}
      a.respawnT-=dt;if(a.isHero){$('heroDead').textContent=Math.ceil(a.respawnT);}
      if(a.respawnT<=0){a.dead=false;a.hp=a.max;a.mesh.visible=true;a.ch.update(0,{speed:0,heading:a.hd,atk:-1,dead:0});vfx.ring(a.x,a.y+.2,a.z,0xfff3b0,2.5);if(a.isHero){const s=W(LV.heroSpawn);a.x=s[0];a.z=s[1];a.goal=null;$('heroDead').style.display='none';}else{a.x=a.tower.x;a.z=a.tower.z;}}continue;}
    if(a.atk>0)a.atk=Math.max(0,a.atk-dt);
    if(a.hitT>0){a.hitT-=dt;if(a.hitT<=0&&a.isHero&&a.alt){swordWave(a.x,a.z,a.hd,HERO.waveDmg);}
    if(a.hitT<=0&&a.isHero&&HERO.ranged&&a.hitE&&!a.hitE.dead){const dm=HERO.dmg;fire('star',new THREE.Vector3(a.x+Math.sin(a.hd)*1.2,a.y+4.5,a.z+Math.cos(a.hd)*1.2),a.hitE,rnd(dm[0],dm[1]),.45);a.hitE=null;}
    if(a.hitT<=0&&a.hitE&&!a.hitE.dead){const dm=a.isHero?HERO.dmg:a.dmg,e=a.hitE;hurt(e,rnd(dm[0],dm[1]),'phys',a.isHero?.5:0);sfx('hit');vfx.hit(e.x+Math.sin(a.hd)*-.6,e.y+2.2,e.z+Math.cos(a.hd)*-.6,a.isHero&&HERO.key==='shark'?0x8fe8ff:0xfff2c0);if(a.isHero)vfx.dust(e.x,e.y,e.z,4);}}
    const home=a.isHero?(a.goal||{x:a.x,z:a.z}):rallyOf(a),reach=a.isHero?HERO.guard/10:a.tower.range;
    if(a.target&&(a.target.dead||(a.target.blocker&&a.target.blocker!==a&&!a.isHero&&false)))a.target=null;
    if(a.isHero&&a.goal){a.target&&a.target.blocker===a&&(a.target.blocker=null);a.target=null;}
    if(!a.target&&!(a.isHero&&a.goal)){let best=null,bd=1e9;const cx=a.isHero?a.x:a.tower.rally.x,cz=a.isHero?a.z:a.tower.rally.z;
      for(const e of enemies){if(e.dead||e.s<0)continue;const d=Math.hypot(e.x-cx,e.z-cz);if(d>reach)continue;const score=d+(e.blocker?8:0);if(score<bd){bd=score;best=e;}}
      if(best){a.target=best;}}
    let tx,tz,moving=false;
    if(a.target){const e=a.target;const side=e.blocker&&e.blocker!==a?(a.i%2?1:-1):1;tx=e.x+(e.flip?-1:1)*1.6*side;tz=e.z+.2;
      const d=Math.hypot(e.x-a.x,e.z-a.z);
      const ranged=a.isHero&&HERO.ranged;
      if(ranged&&d<=HERO.ranged+1){a.atkT-=dt;if(a.atkT<=0){a.atkT=1.1;a.atkDur=HERO.atkDur;a.alt=false;a.atk=a.atkDur;a.hitT=a.atkDur*HERO.hitAt;a.hitE=e;}a.hd=Math.atan2(e.x-a.x,e.z-a.z);tx=a.x;tz=a.z;}
      else if(!ranged&&d<2.3){if(!e.blocker)e.blocker=a;a.atkT-=dt;if(a.atkT<=0){
          if(a.isHero){a.swings=(a.swings||0)+1;a.alt=HERO.key==='shark'&&a.swings%5===0;a.atkDur=a.alt?HERO.altDur:HERO.atkDur;a.atkT=a.atkDur+.1;a.hitT=a.atkDur*(a.alt?.62:HERO.hitAt);}
          else{a.atkT=1;a.atkDur=.6;a.alt=false;a.hitT=.29;}
          a.atk=a.atkDur;a.hitE=e;}
        a.hd=Math.atan2(e.x-a.x,e.z-a.z);tx=a.x;tz=a.z;}
      const hd=a.isHero?0:Math.hypot(e.x-a.tower.rally.x,e.z-a.tower.rally.z);if(hd>reach+3){if(e.blocker===a)e.blocker=null;a.target=null;}
    }else{tx=home.x;tz=home.z;if(a.isHero&&!a.dead&&!a.target)a.hp=Math.min(a.max,a.hp+a.max*.03*dt);}
    const dx=tx-a.x,dz=tz-a.z,d=Math.hypot(dx,dz),spd=(a.isHero?HERO.spd:90)/10;
    if(d>.15){const st=Math.min(d,spd*dt);a.x+=dx/d*st;a.z+=dz/d*st;moving=true;a.walk+=dt*spd*1.1;a.hd=Math.atan2(dx,dz);}
    else if(a.isHero&&a.goal){a.goal=null;marker.visible=false;}
    a.y=unitY(a.x,a.z);
    a.ch.update(dt,{speed:moving?spd/a.ch.sc:0,heading:a.hd,atk:a.atk>0?1-a.atk/a.atkDur:-1,alt:a.alt,hitPhase:a.isHero?(a.alt?.62:HERO.hitAt):.48});a.mesh.position.set(a.x,a.y,a.z);setBar(a.bar,a.hp/a.max,a.x,a.y+(a.isHero?5.6:4.6),a.z);
  }
  if(hero){$('heroHp').style.width=(hero.dead?0:hero.hp/hero.max*100)+'%';}
}
function makeHero(){const s=W(LV.heroSpawn);hero={isHero:true,i:0,hp:HERO.hp,max:HERO.hp,armor:HERO.armor,x:s[0],z:s[1],y:0,walk:0,atk:0,atkT:0,target:null,dead:false,flip:true,goal:null,skillT:0};
  hero.ch=newChar(HERO.model,HERO.sc);$('heroBtn').textContent='';$('heroBtn').insertAdjacentHTML('afterbegin',`<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:32px">${HERO.icon}</span><div class="hp"><i id="heroHp"></i></div><div class="dead" id="heroDead"></div>`);$('skill').firstChild.textContent=HERO.sicon;hero.mesh=hero.ch.mesh;hero.hd=-Math.PI/2;hero.bar=makeBar(2.6,true);allies.push(hero);}

// ---------- towers ----------
function buildTower(spot,type){const def=TOWERS[type];if(G.gold<def.cost[0])return;G.gold-=def.cost[0];sfx('build');
  const tw={type,def,lv:0,spot,x:spot.x,z:spot.z,y:spot.top,cd:.5,spent:def.cost[0],range:def.range[0]/10};
  spot.tower=tw;spot.sign.visible=false;setTowerArt(tw);
  if(type==='barracks'){const s=nearestS(tw.x,tw.z),p=routeAt(s);tw.rally={x:p.x,z:p.z};tw.soldiers=[0,1,2].map(i=>makeSoldier(tw,i));}
  towers.push(tw);puff(tw.x,tw.y+1,tw.z,0xd9cba8,12,1,4,.8);ui();}
function setTowerArt(tw){if(tw.mesh)scene.remove(tw.mesh);tw.mesh=makeStatic('tw_'+tw.type+tw.lv);tw.mesh.scale.setScalar(TWSC);tw.h=tw.mesh.userData.h*TWSC;tw.mesh.rotation.y=cam.yaw;tw.mesh.position.set(tw.x,tw.y-.25,tw.z);scene.add(tw.mesh);}
const TWSC=1;
function upgradeTower(tw){if(tw.lv>=2)return;const c=tw.def.cost[tw.lv+1];if(G.gold<c)return;G.gold-=c;tw.spent+=c;tw.lv++;tw.range=tw.def.range[tw.lv]/10;setTowerArt(tw);sfx('build');
  puff(tw.x,tw.y+2,tw.z,0xffe27a,12,.4,5,.8,4,true);if(tw.soldiers)tw.soldiers.forEach(applySoldierLv);ui();}
function sellTower(tw){G.gold+=Math.round(tw.spent*.6);scene.remove(tw.mesh);if(tw.soldiers)for(const a of tw.soldiers){scene.remove(a.mesh,a.bar);if(a.target&&a.target.blocker===a)a.target.blocker=null;allies.splice(allies.indexOf(a),1);}
  towers.splice(towers.indexOf(tw),1);tw.spot.tower=null;tw.spot.sign.visible=true;puff(tw.x,tw.y+1,tw.z,0xd9cba8,12,1,4,.8);sfx('coin');ui();}
function updateTowers(dt){for(const tw of towers){if(tw.type==='barracks')continue;tw.cd-=dt;if(tw.cd>0)continue;
  let best=null;for(const e of enemies){if(e.dead||e.s<0)continue;if(Math.hypot(e.x-tw.x,e.z-tw.z)<=tw.range&&(!best||e.s>best.s))best=e;}
  if(!best)continue;tw.cd=tw.def.rate[tw.lv];const d=tw.def.dmg[tw.lv],dm=rnd(d[0],d[1]),o=new THREE.Vector3(tw.x,tw.y+tw.h*.78,tw.z);
  if(tw.type==='archer')fire('arrow',o,best,dm,.45+Math.hypot(best.x-tw.x,best.z-tw.z)/60);
  else if(tw.type==='mage')fire('bolt',o,best,dm,.4+Math.hypot(best.x-tw.x,best.z-tw.z)/45);
  else fire('shell',o,best,dm,1.1,tw.def.splash[tw.lv]/10);}}
const arrowGeo=new THREE.CylinderGeometry(.05,.05,1.4,4);arrowGeo.rotateX(Math.PI/2);const arrowMat=lam(0x5a3a1c);
const boltGeo=new THREE.IcosahedronGeometry(.45,1),boltMat=new THREE.MeshBasicMaterial({color:0xd59bff}),boltGlow=new THREE.MeshBasicMaterial({color:0x9b4dff,transparent:true,opacity:.45,blending:THREE.AdditiveBlending,depthWrite:false});
const shellGeo=new THREE.SphereGeometry(.5,10,8),shellMat=std(0x2a2a2a,{metalness:.5,roughness:.4});
function fire(kind,o,e,dmg,T,splash){let m;
  if(kind==='arrow'){m=new THREE.Mesh(arrowGeo,arrowMat);sfx('arrow');}
  else if(kind==='bolt'){m=new THREE.Mesh(boltGeo,boltMat);const g=new THREE.Mesh(boltGeo,boltGlow);g.scale.setScalar(2);m.add(g);sfx('magic');}
  else if(kind==='star'){m=new THREE.Mesh(starGeo,starMat);sfx('magic');}
  else{m=new THREE.Mesh(shellGeo,shellMat);puff(o.x,o.y,o.z,0xcfc6b8,5,.6,2,.6,-1);}
  m.castShadow=true;m.position.copy(o);scene.add(m);const tp=kind==='shell'?enemyPos(e,T):null;
  shots.push({kind,m,o:o.clone(),e,dmg,T,t:0,splash,tp:tp?{x:tp.x,z:tp.z,y:unitY(tp.x,tp.z)}:null});}
function updateShots(dt){for(let i=shots.length-1;i>=0;i--){const s=shots[i];s.t+=dt;const k=Math.min(1,s.t/s.T);
  let tx,ty,tz;if(s.tp){tx=s.tp.x;ty=s.tp.y;tz=s.tp.z;}else{tx=s.e.x;tz=s.e.z;ty=s.e.y+s.e.D.h*.5;}
  const arc=s.kind==='shell'?12:s.kind==='arrow'?3.5:1;const p=new THREE.Vector3(lerp(s.o.x,tx,k),lerp(s.o.y,ty,k)+Math.sin(k*Math.PI)*arc,lerp(s.o.z,tz,k));
  if(s.kind==='arrow'){s.m.lookAt(p.x*2-s.m.position.x,p.y*2-s.m.position.y,p.z*2-s.m.position.z);}
  if(s.kind==='star'){s.m.rotation.z+=dt*12;s.m.rotation.y=cam.yaw;if(Math.random()<.5)puff(p.x,p.y,p.z,0xffe27a,1,.2,.5,.3,0,true);}
  if(s.kind==='bolt'&&Math.random()<.5)puff(p.x,p.y,p.z,0xc488ff,1,.25,.5,.3,0,true);
  s.m.position.copy(p);
  if(k>=1){scene.remove(s.m);shots.splice(i,1);
    if(s.kind==='shell'){explosion(tx,tz);for(const e of enemies)if(!e.dead&&Math.hypot(e.x-tx,e.z-tz)<s.splash)hurt(e,s.dmg*(1-.5*Math.hypot(e.x-tx,e.z-tz)/s.splash),'phys',1.6*(1-Math.hypot(e.x-tx,e.z-tz)/s.splash));}
    else if(!s.e.dead){hurt(s.e,s.dmg,s.kind==='bolt'?'magic':'phys');if(s.kind==='bolt')vfx.magic(tx,ty,tz,0xb26bff);else if(s.kind==='star')vfx.magic(tx,ty,tz,0xffd84a);else vfx.hit(tx,ty,tz);}}}}

// ---------- hero skill: tornado ----------
const tornados=[];
const starGeo=(()=>{const sh=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,r=i%2?.32:.75;i?sh.lineTo(Math.cos(a)*r,Math.sin(a)*r):sh.moveTo(Math.cos(a)*r,Math.sin(a)*r);}return new THREE.ExtrudeGeometry(sh,{depth:.15,bevelEnabled:false});})();
const starMat=new THREE.MeshBasicMaterial({color:0xffd84a});
const waves=[];const waveMat=new THREE.MeshBasicMaterial({color:0x2fc8ff,transparent:true,opacity:.85,depthWrite:false,side:THREE.DoubleSide});
const waveGeo=new THREE.TorusGeometry(2.2,.35,6,20,Math.PI);
function swordWave(x,z,hd,dmg){const m=new THREE.Mesh(waveGeo,waveMat);m.position.set(x,unitY(x,z)+2.2,z);m.rotation.set(0,hd,Math.PI/2,'YXZ');scene.add(m);waves.push({m,x,z,dx:Math.sin(hd),dz:Math.cos(hd),d:0,dmg,hit:new Set()});sfx('magic');}
function updateWaves3(dt){for(let i=waves.length-1;i>=0;i--){const w=waves[i],st=30*dt;w.x+=w.dx*st;w.z+=w.dz*st;w.d+=st;w.m.position.set(w.x,unitY(w.x,w.z)+2.2,w.z);w.m.material.opacity=.85*(1-w.d/26);
  if(Math.random()<.6)puff(w.x,w.m.position.y,w.z,0x9ff4ff,1,.3,1,.3,0,true);
  for(const e of enemies)if(!e.dead&&!w.hit.has(e)&&Math.hypot(e.x-w.x,e.z-w.z)<2.8){w.hit.add(e);hurt(e,w.dmg,'phys',.9);vfx.hit(e.x,e.y+2,e.z,0x9ff4ff);}
  if(w.d>26){scene.remove(w.m);waves.splice(i,1);}}}
function heroSkill(){if(!hero||hero.dead||hero.skillT>0||!G.running||hero.casting>0)return;
  if(HERO.key==='girl'&&!enemies.some(e=>!e.dead&&e.s>=0&&Math.hypot(e.x-hero.x,e.z-hero.z)<16)){tip('附近沒有敵人');return;}
  hero.skillT=HERO.skillCd;
  // wind-up: the hero plays the skill clip, energy gathers, the camera pushes in; the effect fires at the clip's release point
  const d=hero.ch.playOnce?hero.ch.playOnce('skill',1.15):0;const col=HERO.key==='girl'?0xffd84a:HERO.key==='shark'?0x4fc8ff:0xcfefff;
  vfx.charge(hero.x,hero.y,hero.z,col);skillCam={t:0,T:Math.max(1.4,d+.6),x:hero.x,z:hero.z};hero.casting=Math.min(.45,d*.4);hero.atk=0;sfx('magic');
  setTimeout(()=>{hero.casting=0;if(!hero.dead)heroSkillRelease();},hero.casting*1000/G.speed);}
let skillCam=null;
function heroSkillRelease(){
  if(HERO.key==='girl'){const list=enemies.filter(e=>!e.dead&&e.s>=0&&Math.hypot(e.x-hero.x,e.z-hero.z)<16).slice(0,8);hero.atk=hero.atkDur=HERO.atkDur;hero.alt=false;
    list.forEach((e,i)=>setTimeout(()=>{if(!e.dead)fire('star',new THREE.Vector3(e.x+rnd(-3,3),e.y+22,e.z+rnd(-3,3)),e,HERO.skillDmg,.55);},i*120/G.speed));if(!list.length)tip('附近沒有敵人');return;}
  if(HERO.key==='shark'){hero.alt=true;hero.atk=hero.atkDur=HERO.altDur;for(let i=0;i<7;i++)setTimeout(()=>{if(hero.dead)return;swordWave(hero.x,hero.z,hero.hd+(i-3)*.32,HERO.skillDmg);},(400+i*90)/G.speed);return;}
  const g=new THREE.Group();const mat=new THREE.MeshBasicMaterial({color:0x9fcfff,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
  for(let i=0;i<5;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(1+i*.9,.18,6,24),mat);r.rotation.x=Math.PI/2;r.position.y=.6+i*1.4;g.add(r);}
  g.position.set(hero.x,hero.y,hero.z);scene.add(g);tornados.push({g,t:0,mat});
  for(const e of enemies)if(!e.dead&&Math.hypot(e.x-hero.x,e.z-hero.z)<HERO.skillR/10)hurt(e,HERO.skillDmg,'phys',2.2);vfx.ring(hero.x,hero.y+.3,hero.z,0xcfefff,HERO.skillR/10,.5);
  puff(hero.x,hero.y+1,hero.z,0xe8f6ff,14,.7,8,.6,0,true);sfx('magic');}
function updateTornados(dt){for(let i=tornados.length-1;i>=0;i--){const T=tornados[i];T.t+=dt;T.g.rotation.y+=dt*9;T.g.children.forEach((r,j)=>r.scale.setScalar(1+T.t*.8+Math.sin(T.t*10+j)*.05));T.mat.opacity=.22*(1-T.t/1);
  if(T.t>=1){scene.remove(T.g);tornados.splice(i,1);}}
  if(hero){if(hero.skillT>0)hero.skillT-=dt;$('skillCd').style.height=(Math.max(0,hero.skillT)/HERO.skillCd*100)+'%';}}

// ---------- waves ----------
function startWave(){if(!G.running||G.wave>=LV.waves.length)return;
  if(G.wave>0&&G.nextT>0){const bonus=Math.round(G.nextT*2);G.gold+=bonus;if(bonus>0)tip(`提早出怪 +${bonus} 金`);}
  const w=LV.waves[G.wave];G.wave++;G.nextT=-1;for(const [type,count,iv,delay] of w)for(let i=0;i<count;i++)G.queue.push({t:G.t+delay+i*iv,type});
  G.queue.sort((a,b)=>a.t-b.t);$('wave').classList.remove('glow');ui();}
function updateWaves(dt){while(G.queue.length&&G.queue[0].t<=G.t)spawnEnemy(G.queue.shift().type);
  if(!G.queue.length&&G.wave>0){if(G.wave>=LV.waves.length){if(!enemies.length&&!G.over)endGame(true);}
    else{if(G.nextT<0){G.nextT=18;$('wave').classList.add('glow');}G.nextT-=dt;if(G.nextT<=0){G.nextT=0;startWave();}}}
  const wb=$('wave');if(G.wave===0)wb.textContent='💀 第一波';else if(G.wave>=LV.waves.length)wb.style.display='none';else wb.textContent=G.nextT>0?`💀 下一波 ${Math.ceil(G.nextT)}`:'💀 出怪中';}

// ================= tapping, menus =================
function onTap(cx,cy){if(!G||!G.running)return;ndc.set(cx/innerWidth*2-1,-(cy/innerHeight)*2+1);raycaster.setFromCamera(ndc,camera);
  const hit=raycaster.intersectObjects(spotObjs.map(s=>s.hit),false)[0];
  if(hit){const sp=spotObjs.find(s=>s.hit===hit.object);openMenu(sp);return;}
  if(menuOpen){closeMenu();return;}
  // ground: move the hero
  const t=-camera.position.y/raycaster.ray.direction.y;let p=raycaster.ray.at(t,new THREE.Vector3());
  for(let k=0;k<3;k++){const h=groundY(p.x,p.z);p=raycaster.ray.at((h-camera.position.y)/raycaster.ray.direction.y,new THREE.Vector3());}
  if(hero&&!hero.dead&&(terrainH(p.x,p.z)>.02||roadDist(p.x,p.z)<2.8)){hero.goal={x:p.x,z:p.z};marker.position.set(p.x,unitY(p.x,p.z)+.15,p.z);marker.visible=true;marker.userData.t=0;}}
let menuOpen=null;const menu=$('menu');
function openMenu(sp){menuOpen=sp;menu.innerHTML='';menu.style.display='block';
  const add=(dx,dy,html,cost,fn,title)=>{const d=document.createElement('div');d.className='mi'+(cost!=null&&G.gold<cost?' off':'');d.style.left=dx+'px';d.style.top=dy+'px';d.innerHTML=html+(cost!=null?`<b>${cost}</b>`:'');
    d.onpointerdown=e=>{e.stopPropagation();};d.onclick=e=>{e.stopPropagation();if(cost!=null&&G.gold<cost){tip('金幣不夠');return;}fn();closeMenu();};d.title=title||'';menu.appendChild(d);};
  const R=62;
  if(!sp.tower){const types=['archer','barracks','mage','artillery'];types.forEach((t,i)=>{const a=-Math.PI/2+i*Math.PI/2-Math.PI/4;add(Math.cos(a)*R,Math.sin(a)*R,`<img src="${ASSETS.spr[t+'0']}">`,TOWERS[t].cost[0],()=>buildTower(sp,t),TOWERS[t].name);});
    showRange(sp.x,sp.z,null);}
  else{const tw=sp.tower;if(tw.lv<2)add(0,-R,`<img src="${ASSETS.spr[tw.type+(tw.lv+1)]}">`,tw.def.cost[tw.lv+1],()=>upgradeTower(tw),'升級');else add(0,-R,'<span class="ic">⭐</span>',null,()=>{},'已滿級');
    add(0,R,'<span class="ic">💰</span>',null,()=>sellTower(tw),'賣掉');menu.lastChild.querySelector('.ic').insertAdjacentHTML('afterend',`<b>+${Math.round(tw.spent*.6)}</b>`);
    showRange(tw.type==='barracks'?tw.rally.x:tw.x,tw.type==='barracks'?tw.rally.z:tw.z,tw.range);tip(`${tw.def.name}　等級 ${tw.lv+1}`);}
  posMenu();}
function showRange(x,z,r){if(!r){rangeRing.visible=rangeFill.visible=false;return;}const y=groundY(x,z)+.3;rangeRing.position.set(x,y,z);rangeFill.position.set(x,y,z);rangeRing.scale.setScalar(r);rangeFill.scale.setScalar(r);rangeRing.visible=rangeFill.visible=true;}
function closeMenu(){if(!menuOpen)return;menuOpen=null;menu.style.display='none';rangeRing.visible=rangeFill.visible=false;}
function posMenu(){if(!menuOpen)return;const v=new THREE.Vector3(menuOpen.x,menuOpen.top+1.5,menuOpen.z).project(camera);menu.style.left=((v.x+1)/2*innerWidth)+'px';menu.style.top=((1-v.y)/2*innerHeight)+'px';}
let tipT=0;function tip(s){const t=$('tip');t.textContent=s;t.style.display='block';tipT=2;}

// ---------- build spots: stone pads with a little flag ----------
function makeSpots(){const stone=std(0xb4a891,{flatShading:true}),dirt=lam(0x9c7a4f),pole=lam(0x6e4a28),flag=lam(0xe0b25a,{side:THREE.DoubleSide});
  for(const [x,z] of SPOTS){let h=-1e9;for(let a=0;a<8;a++)h=Math.max(h,groundY(x+Math.cos(a)*2.6,z+Math.sin(a)*2.6));h=Math.max(h,groundY(x,z));
    const g=new THREE.Group();const base=new THREE.Mesh(jitter(new THREE.CylinderGeometry(3,3.4,2.4,10),.06),stone);base.position.y=h-.85;g.add(base);
    const top=new THREE.Mesh(new THREE.CylinderGeometry(2.7,2.7,.1,20),dirt);top.position.y=h+.36;g.add(top);
    const sign=new THREE.Group();const p=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,2.4),pole);p.position.y=1.2;const f=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.7),flag);f.position.set(.6,2.05,0);sign.add(p,f);sign.position.set(0,h+.4,0);g.add(sign);
    g.position.set(x,0,z);scene.add(shadowAll(g));
    const hit=new THREE.Mesh(new THREE.CylinderGeometry(3.4,3.4,9,8),new THREE.MeshBasicMaterial({visible:false}));hit.position.set(x,h+4,z);scene.add(hit);
    spotObjs.push({x,z,top:h+.4,hit,sign,flag:f,tower:null});}}

// ================= HUD =================
function ui(){$('lives').textContent=G.lives;$('gold').textContent=G.gold;$('wv').textContent=`${G.wave}/${LV.waves.length}`;if(menuOpen&&!menuOpen.tower)menu.querySelectorAll('.mi').forEach((d,i)=>{const t=['archer','barracks','mage','artillery'][i];d.classList.toggle('off',G.gold<TOWERS[t].cost[0]);});}
function endGame(win){if(G.over)return;G.over=true;G.running=false;closeMenu();const st=win?(G.lives>=18?3:G.lives>=10?2:1):0;
  $('endT').textContent=win?'勝利！':'防線失守';$('endS').textContent=win?'★'.repeat(st)+'☆'.repeat(3-st):'';$('endP').textContent=win?`剩下 ${G.lives} 條命`:'海盜衝進王國了，再試一次吧';$('end').style.display='flex';}
$('wave').onclick=()=>startWave();
$('skill').onclick=()=>heroSkill();
$('heroBtn').onclick=()=>{if(hero&&!hero.dead){cam.tx=hero.x;cam.tz=hero.z;updateCam();}};
$('spd').onclick=()=>{G.speed=G.speed===1?2:1;$('spd').textContent=G.speed===1?'▶ 1x':'⏩ 2x';};
$('pause').onclick=()=>{G.paused=!G.paused;$('pause').textContent=G.paused?'▶':'⏸';};
$('again').onclick=()=>location.reload();
$('go').onclick=()=>{$('start').style.display='none';makeHero();try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}G.running=true;
  intro=1;if(innerHeight>innerWidth)tip('手機橫放可以看到整張地圖');const el=document.documentElement;if(el.requestFullscreen&&matchMedia('(pointer:coarse)').matches)el.requestFullscreen().catch(()=>{});};
let intro=0;
window.DBG={get G(){return G},get hero(){return hero},HEROES,setHero:k=>{HERO=HEROES[k];},buildTower,spotObjs,startWave,upgradeTower,towers,enemies,cam,updateCam};

// ================= loop =================
const clock=new THREE.Timer();
function frame(){requestAnimationFrame(frame);clock.update();const rdt=Math.min(clock.getDelta(),.05);waterU.uTime.value+=rdt;
  if(intro>0){intro=Math.max(0,intro-rdt*.6);}
  if(G&&G.running&&!G.paused){const dt=rdt*G.speed;G.t+=dt;updateWaves(dt);updateTowers(dt);updateEnemies(dt);updateAllies(dt);updateShots(dt);updateTornados(dt);updateWaves3(dt);}
  else if(G){updateEnemies(0);updateAllies(0);}
  for(let i=fx.length-1;i>=0;i--){const p=fx[i];p.life-=rdt;p.vy-=p.grav*rdt;p.m.position.x+=p.vx*rdt;p.m.position.y+=p.vy*rdt;p.m.position.z+=p.vz*rdt;p.m.scale.multiplyScalar(1+rdt*p.grow);p.m.material.opacity=Math.max(0,p.life/p.max)*.9;
    if(p.life<=0){scene.remove(p.m);p.m.material.dispose();fx.splice(i,1);}}
  for(const b of bobbers){b.ph+=rdt;b.o.position.y=b.y+Math.sin(b.ph*1.3)*.15;b.o.rotation.z=Math.sin(b.ph)*.05;}
  if(marker.visible){marker.userData.t=(marker.userData.t||0)+rdt;marker.scale.setScalar(1+Math.sin(marker.userData.t*6)*.15);}
  for(const s of spotObjs)if(s.flag&&s.sign.visible)s.flag.rotation.y=Math.sin(G?G.t*3+s.x:0)*.3;
  // billboards: face camera yaw, lean back a little so they read well from above
  const tilt=cam.pitch*.42;
  for(const o of STATIC_BB)o.rotation.set(-tilt,cam.yaw,0);
  if(tipT>0){tipT-=rdt;if(tipT<=0)$('tip').style.display='none';}
  updateCam();
  if(skillCam){skillCam.t+=rdt;const k=skillCam.t/skillCam.T;if(k>=1)skillCam=null;else{const w=Math.sin(Math.PI*Math.min(1,k*1.6))**2*(k<.6?1:Math.max(0,1-(k-.6)/.4));
    const fx=lerp(cam.tx,skillCam.x,w*.7),fz=lerp(cam.tz,skillCam.z,w*.7),fy=lerp(0,3,w);const tgt=new THREE.Vector3(fx,fy,fz);
    camera.position.lerp(tgt,w*.32);camera.lookAt(tgt);}}
  if(intro>0){const k=intro*intro;camera.position.y+=k*40;camera.position.x-=k*30;camera.lookAt(cam.tx,0,cam.tz);}
  if(shake>0){shake=Math.max(0,shake-rdt*2);camera.position.x+=rnd(-1,1)*shake*.4;camera.position.y+=rnd(-1,1)*shake*.4;}
  posMenu();fitShadow();vfx.update(rdt,innerHeight*renderer.getPixelRatio());post.render(camera.position.distanceTo(new THREE.Vector3(cam.tx,0,cam.tz)));}
const STATIC_BB=[];

// ================= boot =================
(async()=>{
  resize();cam.dist=innerWidth>innerHeight?cam.maxD*.95:cam.maxD*.75;updateCam();
  $('lmsg').textContent='準備角色…';
  {$('lmsg').textContent='載入 3D 角色…';const im=await loadImg(PUPS.knight.parts.armB.s);const imgs={shield:im,shieldCrop:[im.width*.3,im.height*.04,im.width*.66,im.height*.92]};
    await Promise.all(['octo','crab'].map(t=>loadChar(t,'models/'+t+'.bin?v='+MODEL_VER,drawDecals(t,imgs))));
    await loadAnimLib('glb/anims.glb?v='+MODEL_VER);
    await Promise.all(Object.keys(GLB).map(t=>loadGlbChar(t,'glb/'+t+'.glb?v='+MODEL_VER,{...GLB[t].spec,dress:DRESS[t]})));
    await Promise.all(['archer','barracks','mage','artillery'].flatMap(k=>[0,1,2].map(l=>loadChar('tw_'+k+l,'models/tw_'+k+l+'.bin?v='+MODEL_VER,null))));}
  {const pm=new THREE.PMREMGenerator(renderer),es=new THREE.Scene();es.add(new THREE.HemisphereLight(0xffffff,0x887755,3));scene.environment=pm.fromScene(es).texture;scene.environmentIntensity=.6;}
  for(const k in ASSETS.spr){const im=await loadImg(ASSETS.spr[k]);if(im)imgTex(k,im);}
  // pirate ship at sea where the goblins land
  {const P=PUPS.pship;for(const k in P.parts)P.parts[k].img=await loadImg(P.parts[k].s);
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const k in P.parts){const p=P.parts[k],v=P.piv[k];x0=Math.min(x0,v[0]+p.ox);y0=Math.min(y0,v[1]+p.oy);x1=Math.max(x1,v[0]+p.ox+p.w);y1=Math.max(y1,v[1]+p.oy+p.h);}
    const cv=document.createElement('canvas');cv.width=Math.ceil(x1-x0);cv.height=Math.ceil(y1-y0);const g=cv.getContext('2d');g.translate(-x0,-y0);
    for(const n of['flag','body','sail','figurehead'])pp(g,P,n,0);imgTex('ship',cv);
    const ship=standee('ship',15);const s=ROUTE[0];ship.position.set(s[0]-9,-.6,s[1]-1);scene.add(ship);STATIC_BB.push(ship);bobbers.push({o:ship,ph:0,y:-.7});}
  makeSpots();
  {const pk=$('pick');for(const k in HEROES){const h=HEROES[k],d=document.createElement('div');d.className='hc'+(h===HERO?' on':'');d.innerHTML=`<i>${h.icon}</i>${h.name}`;d.onclick=()=>{HERO=h;pk.querySelectorAll('.hc').forEach(x=>x.classList.remove('on'));d.classList.add('on');};pk.appendChild(d);}}
  G={gold:LV.gold,lives:LV.lives,wave:0,t:0,queue:[],nextT:-1,speed:1,paused:false,running:false,over:false};
  ui();$('load').style.display='none';$('start').style.display='flex';
  frame();
})();
