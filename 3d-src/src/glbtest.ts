import * as THREE from 'three';
import {loadGlbChar, loadAnimLib, GlbChar} from './glbchar';
import {DRESS} from './dress';
import {Post} from './post';
const c = document.getElementById('c') as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({canvas: c, antialias: false});
r.setSize(innerWidth, innerHeight, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
const s = new THREE.Scene(); s.background = new THREE.Color(0x9cc7de);
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, .1, 100);
s.add(new THREE.HemisphereLight(0xdfefff, 0x8a7350, 1.2));
const d = new THREE.DirectionalLight(0xfff0d0, 2.6); d.position.set(-3, 6, 5); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
d.shadow.camera.left = d.shadow.camera.bottom = -6; d.shadow.camera.right = d.shadow.camera.top = 6; d.shadow.bias = -.0005; s.add(d);
const pm = new THREE.PMREMGenerator(r); const es = new THREE.Scene(); es.add(new THREE.HemisphereLight(0xffffff, 0x887755, 3)); s.environment = pm.fromScene(es).texture; s.environmentIntensity = .7;
const gr = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({color: 0xd9c18f, roughness: .95})); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; s.add(gr);
const P = new URLSearchParams(location.search);
const types = (P.get('t') || 'knight,girl,shark,guard,goblin').split(',');
await loadAnimLib('glb/anims.glb');
for (const t of types) await loadGlbChar(t, 'glb/' + t + '.glb', {walkSpeed: 1, runSpeed: 3, hitAt: .45, dress: (P.get('raw') ? undefined : DRESS[t])});
const chars = types.map((t, i) => {const ch = new GlbChar(t); ch.mesh.position.x = (i - (types.length - 1) / 2) * 1.6; s.add(ch.mesh); return ch;});
const yaw = +(P.get('yaw') || .3), dist = +(P.get('d') || 8), ty = +(P.get('y') || 1);
cam.position.set(Math.sin(yaw) * dist, ty + dist * .18, Math.cos(yaw) * dist); cam.lookAt(0, ty, 0);
const post = new Post(r, s, cam, (P.get('q') as any) || 'high'); post.setSize(innerWidth, innerHeight);
(window as any).pose = (tt: number, m: string) => {
  for (const ch of chars) {
    ch.heading = 0;
    for (let i = 0; i < 60; i++) {
      const t = tt - (60 - i) / 60;
      ch.update(1 / 60, {speed: m === 'walk' ? 1 : m === 'run' ? 3 : 0, heading: 0, atk: m === 'atk' ? Math.max(0, Math.min(1, t)) : m === 'atk2' ? Math.max(0, Math.min(1, t)) : -1, alt: m === 'atk2', dead: m === 'dead' ? 1 : 0});
    }
  }
  post.render(dist);
};
(window as any).ready = true; (window as any).pose(.5, P.get('m') || 'idle');
