// Particle effects: pooled GPU point sprites (additive glow + normal smoke/debris), expanding
// shock rings, and flashing point lights for explosions and skills.
import * as THREE from 'three';

interface P {x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grow: number; drag: number; grav: number; r: number; g: number; b: number; a: number;}

const VS = /* glsl */`
attribute float size;attribute vec4 rgba;varying vec4 vC;uniform float uScale;
void main(){vC=rgba;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*uScale/-mv.z;gl_Position=projectionMatrix*mv;}`;
const FS = /* glsl */`
varying vec4 vC;uniform float uSoft;
void main(){vec2 d=gl_PointCoord-.5;float r=length(d)*2.;if(r>1.)discard;float a=mix(1.-r*r,smoothstep(1.,.6,r),uSoft);gl_FragColor=vec4(vC.rgb,vC.a*a);}`;

class Pool {
  ps: P[] = [];
  geo = new THREE.BufferGeometry();
  pos: Float32Array; col: Float32Array; siz: Float32Array;
  pts: THREE.Points;
  mat: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene, private cap: number, additive: boolean) {
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 4); this.siz = new Float32Array(cap);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('rgba', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {uScale: {value: 600}, uSoft: {value: additive ? 0 : 1}}, vertexShader: VS, fragmentShader: FS,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.pts = new THREE.Points(this.geo, this.mat);
    this.pts.frustumCulled = false; this.pts.renderOrder = additive ? 6 : 5;
    scene.add(this.pts);
  }
  add(p: P) {if (this.ps.length < this.cap) this.ps.push(p);}
  update(dt: number, scale: number) {
    this.mat.uniforms.uScale.value = scale;
    let n = 0;
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      p.life -= dt;
      if (p.life <= 0) {this.ps[i] = this.ps[this.ps.length - 1]; this.ps.pop(); continue;}
      const dr = Math.exp(-p.drag * dt);
      p.vx *= dr; p.vy = p.vy * dr - p.grav * dt; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.size *= 1 + p.grow * dt;
    }
    for (const p of this.ps) {
      const k = p.life / p.max, fade = Math.min(1, k * 2.5) * Math.min(1, (1 - k) * 12 + .2);
      this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z;
      this.col[n * 4] = p.r; this.col[n * 4 + 1] = p.g; this.col[n * 4 + 2] = p.b; this.col[n * 4 + 3] = p.a * fade;
      this.siz[n] = p.size; n++;
    }
    this.geo.setDrawRange(0, n);
    for (const k of ['position', 'rgba', 'size']) (this.geo.attributes[k] as THREE.BufferAttribute).needsUpdate = true;
  }
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const tmpC = new THREE.Color();

export class Vfx {
  glow: Pool; smoke: Pool;
  rings: {m: THREE.Mesh; t: number; T: number; r: number}[] = [];
  lights: {l: THREE.PointLight; t: number; T: number; I: number}[] = [];
  ringGeo = new THREE.RingGeometry(.82, 1, 48);
  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    this.glow = new Pool(scene, 1800, true);
    this.smoke = new Pool(scene, 900, false);
    this.ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) {const l = new THREE.PointLight(0xffaa44, 0, 22, 1.6); scene.add(l); this.lights.push({l, t: 0, T: 1, I: 0});}
  }
  private emit(pool: Pool, x: number, y: number, z: number, n: number, o: {color: number; spd: number; up?: number; size: number; life: number; grav?: number; drag?: number; grow?: number; a?: number; spread?: number; jitter?: number}) {
    tmpC.setHex(o.color);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(rnd(-1, 1)), sp = o.spd * rnd(.4, 1);
      const sx = Math.sin(ph) * Math.cos(th), sy = Math.abs(Math.cos(ph)), sz = Math.sin(ph) * Math.sin(th);
      const j = o.jitter ?? .15, life = o.life * rnd(.7, 1.2);
      pool.add({x: x + rnd(-1, 1) * (o.spread || 0), y: y + rnd(0, 1) * (o.spread || 0) * .5, z: z + rnd(-1, 1) * (o.spread || 0),
        vx: sx * sp, vy: sy * sp + (o.up || 0), vz: sz * sp, life, max: life, size: o.size * rnd(.7, 1.3),
        grow: o.grow ?? 0, drag: o.drag ?? 2, grav: o.grav ?? 0, r: tmpC.r * rnd(1 - j, 1 + j), g: tmpC.g * rnd(1 - j, 1 + j), b: tmpC.b * rnd(1 - j, 1 + j), a: o.a ?? 1});
    }
  }
  ring(x: number, y: number, z: number, color: number, r: number, T = .45) {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    m.position.set(x, y, z); m.renderOrder = 7; this.scene.add(m); this.rings.push({m, t: 0, T, r});
  }
  flash(x: number, y: number, z: number, color: number, I: number, T = .35) {
    const L = this.lights.reduce((a, b) => (a.l.intensity <= b.l.intensity ? a : b));
    L.l.position.set(x, y, z); L.l.color.setHex(color); L.t = 0; L.T = T; L.I = I;
  }
  /** melee impact: sparks + small flash */
  hit(x: number, y: number, z: number, color = 0xfff2c0) {
    this.emit(this.glow, x, y, z, 10, {color, spd: 9, size: .5, life: .25, drag: 6, grav: 10});
    this.emit(this.glow, x, y, z, 1, {color, spd: 0, size: 3.2, life: .12});
  }
  /** cannon shell: fireball, embers, rising smoke, flying grit, shock ring and a light flash */
  explosion(x: number, y: number, z: number, scale = 1) {
    this.emit(this.glow, x, y + .6, z, 26, {color: 0xffb040, spd: 7 * scale, up: 2, size: 2.4 * scale, life: .45, drag: 4, grow: .8, spread: .5});
    this.emit(this.glow, x, y + .6, z, 14, {color: 0xff5a1a, spd: 5 * scale, up: 1, size: 2.8 * scale, life: .55, drag: 3, grow: .6});
    this.emit(this.glow, x, y + .4, z, 22, {color: 0xffe080, spd: 16 * scale, up: 5, size: .35, life: .8, drag: 1.2, grav: 18});
    this.emit(this.smoke, x, y + .8, z, 16, {color: 0x5c5048, spd: 3 * scale, up: 2.2, size: 3.2 * scale, life: 1.6, drag: 1.6, grow: .9, a: .75, spread: .8});
    this.emit(this.smoke, x, y + .2, z, 18, {color: 0x7a6248, spd: 11 * scale, up: 6, size: .45, life: .9, drag: .6, grav: 22, a: 1});
    this.ring(x, y + .25, z, 0xffd08a, 6 * scale, .4);
    this.flash(x, y + 2, z, 0xff9a40, 60 * scale, .4);
  }
  magic(x: number, y: number, z: number, color = 0xb26bff) {
    this.emit(this.glow, x, y, z, 16, {color, spd: 6, size: .7, life: .4, drag: 5});
    this.emit(this.glow, x, y, z, 1, {color, spd: 0, size: 4, life: .15});
    this.flash(x, y, z, color, 14, .25);
  }
  dust(x: number, y: number, z: number, n = 6) {this.emit(this.smoke, x, y + .2, z, n, {color: 0xcdb89a, spd: 2.5, up: .8, size: 1.4, life: .7, drag: 3, grow: 1, a: .55});}
  coins(x: number, y: number, z: number) {this.emit(this.glow, x, y, z, 7, {color: 0xffd34a, spd: 3, up: 7, size: .55, life: .7, grav: 20, drag: .5});}
  death(x: number, y: number, z: number) {this.emit(this.smoke, x, y + 1, z, 10, {color: 0xd9cba8, spd: 2.2, up: 1.2, size: 2, life: .9, drag: 2.5, grow: .8, a: .6});}
  /** a trail puff for projectiles / sword waves */
  trail(x: number, y: number, z: number, color: number, size = .8) {this.emit(this.glow, x, y, z, 1, {color, spd: .6, size, life: .3, drag: 3});}
  /** skill wind-up: particles spiral into the caster */
  charge(x: number, y: number, z: number, color: number) {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, r = rnd(2.5, 4);
      this.glow.add({x: x + Math.cos(a) * r, y: y + rnd(0, 3), z: z + Math.sin(a) * r, vx: -Math.cos(a) * r * 3, vy: rnd(0, 2), vz: -Math.sin(a) * r * 3, life: .35, max: .35, size: .5, grow: 0, drag: 1, grav: 0, ...hexRGB(color), a: 1});
    }
    this.flash(x, y + 2, z, color, 20, .5);
  }
  update(dt: number, viewH: number) {
    const scale = viewH / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));
    this.glow.update(dt, scale); this.smoke.update(dt, scale);
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const R = this.rings[i]; R.t += dt; const k = R.t / R.T;
      R.m.scale.setScalar(.2 + R.r * (1 - (1 - k) * (1 - k)));
      (R.m.material as THREE.MeshBasicMaterial).opacity = .9 * (1 - k);
      if (k >= 1) {this.scene.remove(R.m); (R.m.material as THREE.Material).dispose(); this.rings.splice(i, 1);}
    }
    for (const L of this.lights) {if (L.t < L.T) {L.t += dt; L.l.intensity = L.I * Math.max(0, 1 - L.t / L.T) ** 2;} else L.l.intensity = 0;}
  }
}
const hexRGB = (h: number) => {tmpC.setHex(h); return {r: tmpC.r, g: tmpC.g, b: tmpC.b};};
