// Characters loaded from rigged GLB files, driven by an AnimationMixer.
// The game drives every unit with the same small state object each frame; this class turns it
// into smooth cross-faded clips (idle / walk / run / attack / skill / hit / death) and keeps the
// attack clip's time locked to the game's attack timer so the blow lands on the hit frame.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface UnitState {speed: number; heading: number; atk: number; alt?: boolean; dead?: number;
  /** attack phase (0..1) at which the game applies the damage */ hitPhase?: number;}
export interface CharSpec {
  /** walking speed (model units per second) that matches the walk clip at timeScale 1 */
  walkSpeed: number; runSpeed: number;
  /** clip time (0..1 of the attack clip) at which the blow lands */
  hitAt: number; altHitAt?: number;
  /** recolor / attachments applied once to the template */
  dress?: (root: THREE.Object3D) => void;
  /** role -> clip name overrides, e.g. {atk: 'cast'} */
  clips?: Record<string, string>;
}

interface Template {scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip>; spec: CharSpec;}
const TEMPLATES = new Map<string, Template>();
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const LIB = new Map<string, THREE.AnimationClip>();
/** shared animation library: every adventurer model uses the same skeleton */
export async function loadAnimLib(url: string) {
  const gltf = await loader.loadAsync(url);
  for (const c of gltf.animations) LIB.set(c.name, c);
}
export async function loadGlbChar(type: string, url: string, spec: CharSpec): Promise<void> {
  const gltf = await loader.loadAsync(url);
  const clips = new Map<string, THREE.AnimationClip>(LIB);
  for (const c of gltf.animations) clips.set(c.name, c);
  if (spec.clips) for (const k in spec.clips) {const c = clips.get(spec.clips[k]); if (c) clips.set(k, c);}
  gltf.scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.map) {mat.map.anisotropy = 4; mat.map.colorSpace = THREE.SRGBColorSpace;}
    }
  });
  spec.dress?.(gltf.scene);
  TEMPLATES.set(type, {scene: gltf.scene, clips, spec});
}
export const hasGlb = (type: string) => TEMPLATES.has(type);

type Mode = 'loco' | 'atk' | 'once' | 'dead';

export class GlbChar {
  mesh: THREE.Group;
  sc = 1;
  hit = 0;
  heading = 0;
  private mixer: THREE.AnimationMixer;
  private acts = new Map<string, THREE.AnimationAction>();
  private cur: THREE.AnimationAction | null = null;
  private mode: Mode = 'loco';
  private spec: CharSpec;
  private atkAct: THREE.AnimationAction | null = null;
  private onceT = 0;
  private flinch = 0;
  private tint: {m: THREE.MeshStandardMaterial; base: THREE.Color}[] = [];
  private flash = 0;
  private flashOn = false;

  constructor(public type: string) {
    const T = TEMPLATES.get(type)!;
    this.spec = T.spec;
    this.mesh = new THREE.Group();
    const body = SkeletonUtils.clone(T.scene);
    body.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {const om = m.material as THREE.MeshStandardMaterial, mm = om.clone(); mm.onBeforeCompile = om.onBeforeCompile; mm.customProgramCacheKey = om.customProgramCacheKey; m.material = mm; if (mm.emissive) this.tint.push({m: mm, base: mm.emissive.clone()});}
    });
    this.mesh.add(body);
    this.mixer = new THREE.AnimationMixer(body);
    for (const [k, c] of T.clips) this.acts.set(k, this.mixer.clipAction(c));
    this.fadeTo('idle', 0);
  }

  private act(name: string) {return this.acts.get(name) || this.acts.get('idle')!;}
  private fadeTo(name: string, dur = .2, loop = true, timeScale = 1) {
    const a = this.act(name);
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = !loop;
    a.timeScale = timeScale;
    if (a === this.cur) return a;
    a.reset().setEffectiveWeight(1).play();
    if (this.cur) this.cur.crossFadeTo(a, dur, false);
    this.cur = a;
    return a;
  }

  /** play a one-shot clip (skill, cheer, flip); locomotion resumes when it ends */
  playOnce(name: string, speed = 1) {
    if (this.mode === 'dead' || !this.acts.has(name)) return 0;
    const a = this.fadeTo(name, .12, false, speed);
    a.reset().play();
    this.mode = 'once';
    this.onceT = a.getClip().duration / speed;
    return this.onceT;
  }

  update(dt: number, st: UnitState) {
    // turn smoothly toward the heading
    let d = st.heading - this.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.heading += d * Math.min(1, dt * 12);
    this.mesh.rotation.y = this.heading;

    if (st.dead !== undefined && st.dead > 0) {
      if (this.mode !== 'dead') {this.mode = 'dead'; this.fadeTo('death', .15, false);}
    } else if (this.mode === 'dead') {
      this.mode = 'loco';
    }

    if (this.mode === 'once') {
      this.onceT -= dt;
      if (this.onceT <= .15) this.mode = 'loco';
    }

    if (this.mode !== 'dead' && this.mode !== 'once') {
      if (st.atk >= 0) {
        // attack: clip time follows the game's attack phase so the hit frame matches damage
        const name = st.alt && this.acts.has('atk2') ? 'atk2' : 'atk';
        const a = this.act(name);
        if (this.mode !== 'atk' || this.atkAct !== a) {this.fadeTo(name, .1, false, 0); this.mode = 'atk'; this.atkAct = a;}
        const hitAt = st.alt ? (this.spec.altHitAt ?? this.spec.hitAt) : this.spec.hitAt;
        // the game's damage moment (hitPhase) maps onto the clip's impact frame (hitAt)
        const hp = st.hitPhase ?? .5;
        const p = st.atk < hp ? st.atk / hp * hitAt : hitAt + (st.atk - hp) / (1 - hp) * (1 - hitAt);
        a.time = p * a.getClip().duration;
        a.paused = false; a.timeScale = 0;
      } else {
        this.mode = 'loco'; this.atkAct = null;
        const s = st.speed;
        if (s < .05) this.fadeTo('idle', .25);
        else if (s < this.spec.walkSpeed * 1.5) this.fadeTo('walk', .2, true, s / this.spec.walkSpeed);
        else this.fadeTo('run', .2, true, s / this.spec.runSpeed);
      }
    }
    if (this.hit > 0) {
      // hit reaction: flash red and a quick flinch (the game keeps control of the body)
      if (this.flinch <= 0) this.flash = .18;
      this.flinch = .25; this.hit = 0;
    }
    if (this.flinch > 0) {
      this.flinch -= dt;
      const k = Math.max(0, this.flinch / .25);
      this.mesh.children[0].rotation.x = -Math.sin(k * Math.PI) * .18;
    }
    if (this.flash > 0) this.flash -= dt;
    const f = Math.max(0, this.flash / .18);
    if (f > 0 || this.flashOn) {for (const t of this.tint) t.m.emissive.setRGB(t.base.r + f * .9, t.base.g + f * .15, t.base.b + f * .1); this.flashOn = f > 0;}
    this.mixer.update(dt);
  }

  /** play the hit clip (used for big hits: knockback) */
  stagger() {if (this.mode === 'loco') this.playOnce(Math.random() < .5 ? 'hit' : 'hit2', 1.4);}
}
