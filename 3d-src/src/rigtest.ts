// @ts-nocheck
import * as THREE from 'three';import {makeChar,loadChar} from './rig';import {drawDecals} from './decals';import {ASSETS} from './assets';
const c=document.getElementById('c') as HTMLCanvasElement;
const r=new THREE.WebGLRenderer({canvas:c,antialias:true});r.setSize(innerWidth,innerHeight,false);r.shadowMap.enabled=true;r.toneMapping=THREE.ACESFilmicToneMapping;
const s=new THREE.Scene();s.background=new THREE.Color(0x9cc7de);
const cam=new THREE.PerspectiveCamera(30,innerWidth/innerHeight,.1,100);
s.add(new THREE.HemisphereLight(0xdfefff,0x8a7350,1.4));const d=new THREE.DirectionalLight(0xfff0d0,2.4);d.position.set(-3,6,5);d.castShadow=true;s.add(d);
const pm=new THREE.PMREMGenerator(r);const es=new THREE.Scene();es.add(new THREE.HemisphereLight(0xffffff,0x887755,3));const sky=new THREE.Mesh(new THREE.SphereGeometry(10,16,8),new THREE.MeshBasicMaterial({side:THREE.BackSide,vertexColors:true}));
{const g=sky.geometry,p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const y=p.getY(i)/10;c.push(...(y>0?[.7+y*.2,.85,1]:[.6,.5,.35]));}g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));}es.add(sky);
s.environment=pm.fromScene(es).texture;s.environmentIntensity=.7;
const gr=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshLambertMaterial({color:0xd9c18f}));gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;s.add(gr);
const img=new Image();img.src=ASSETS.pups.knight.parts.armB.s;await img.decode();
const P=new URLSearchParams(location.search);const types=(P.get('t')||'knight,guard,goblin,octo').split(',');const mode=P.get('m')||'idle';
for(const ty of types)await loadChar(ty,'models/'+ty+'.bin',drawDecals(ty,{shield:img,shieldCrop:[img.width*.3,img.height*.04,img.width*.66,img.height*.92]}));
const chars=types.map((t,i)=>{const ch=makeChar(t);ch.mesh.position.x=(i-(types.length-1)/2)*1.5;s.add(ch.mesh);return ch;});
const yaw=+(P.get('yaw')||0.5);const dist=+(P.get('d')||6);cam.position.set(Math.sin(yaw)*dist,1.6+dist*.15,Math.cos(yaw)*dist);cam.lookAt(0,.8,0);
window.pose=(tt,m)=>{for(const ch of chars){const st={speed:m==='walk'?1.2:0,heading:0,atk:m==='atk'?(tt%1):-1};ch.heading=0;for(let i=0;i<40;i++){ch.t=tt-(40-i)/60;ch.update(1/60,st);}if(m==='walk'){ch.phase=tt*6;ch.update(1/600,st);}}r.render(s,cam);};
window.ready=true;pose(0.5,mode);
