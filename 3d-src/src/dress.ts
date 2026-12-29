// Turns the free CC0 KayKit adventurers (Kay Lousberg, kaylousberg.com) into Owen's characters:
// per-part recolouring of the palette texture through a vertex-colour multiplier, hidden parts,
// and extra modelled pieces (plume, chest cross, shark hood fin/teeth/eyes, glowing sword,
// goblin ears, star wand) attached to the skeleton so they move with every animation.
import * as THREE from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Root = THREE.Object3D;
const CELLS = 8; // KayKit textures are an 8x8 grid of colour-gradient swatches

// ---------- palette recolouring ----------
const avgCache = new WeakMap<object, THREE.Color[][]>();
function cellAverages(tex: THREE.Texture): THREE.Color[][] {
  const img = tex.image as CanvasImageSource & {width: number; height: number};
  if (avgCache.has(img)) return avgCache.get(img)!;
  const c = document.createElement('canvas'); c.width = c.height = CELLS;
  const g = c.getContext('2d', {willReadFrequently: true})!;
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, CELLS, CELLS);
  const d = g.getImageData(0, 0, CELLS, CELLS).data;
  const out: THREE.Color[][] = [];
  for (let y = 0; y < CELLS; y++) {out.push([]); for (let x = 0; x < CELLS; x++) {const i = (y * CELLS + x) * 4; out[y].push(new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace));}}
  avgCache.set(img, out);
  return out;
}
/** recolour swatch cells on the meshes whose name matches `part`: map {"x,y": 0xrrggbb}.
 *  The swatch's shading (its light-to-dark gradient) is kept; only the hue changes. */
function tint(root: Root, part: RegExp, map: Record<string, number>) {
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !part.test(meshName(m))) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat.map) return;
    const avg = cellAverages(mat.map);
    const g = m.geometry, uv = g.attributes.uv, n = uv.count;
    let rc = g.attributes.recol as THREE.BufferAttribute | undefined;
    if (!rc) {rc = new THREE.BufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('recol', rc);}
    for (let i = 0; i < n; i++) {
      const cx = Math.min(CELLS - 1, Math.floor(uv.getX(i) * CELLS)), cy = Math.min(CELLS - 1, Math.floor(uv.getY(i) * CELLS));
      const hex = map[cx + ',' + cy];
      if (hex === undefined) continue;
      const a = avg[cy][cx], t = new THREE.Color(hex), l = Math.max(.01, a.r * .2126 + a.g * .7152 + a.b * .0722);
      rc.setXYZW(i, t.r / l, t.g / l, t.b / l, 1);
    }
    rc.needsUpdate = true;
    if (!mat.userData.recol) {
      mat.userData.recol = true;
      root.traverse(o2 => {const m2 = o2 as THREE.Mesh; if (m2.isMesh && m2.material === mat && !m2.geometry.attributes.recol) m2.geometry.setAttribute('recol', new THREE.BufferAttribute(new Float32Array(m2.geometry.attributes.position.count * 4), 4));});
      mat.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 recol;varying vec4 vRecol;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRecol=recol;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vRecol;')
          .replace('#include <map_fragment>', '#include <map_fragment>\nif(vRecol.a>.5){float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb=vRecol.rgb*lum;}');
      };
      mat.customProgramCacheKey = () => 'recol';
      mat.needsUpdate = true;
    }
  });
}
// mesh nodes keep their glTF node name on the parent group for multi-primitive meshes
const meshName = (m: THREE.Object3D) => (m.name && !/^(Cube|Cylinder|Plane|Prototype)/.test(m.name) ? m.name : m.parent?.name || m.name);

function hide(root: Root, part: RegExp) {root.traverse(o => {if ((o as THREE.Mesh).isMesh && part.test(meshName(o))) o.visible = false;});}
function find(root: Root, name: string) {let r: THREE.Object3D | undefined; root.traverse(o => {if (!r && o.name === name) r = o;}); return r!;}
function bbox(root: Root, part: RegExp) {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  root.traverse(o => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh || !part.test(meshName(m))) return;
    const p = m.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (m.isSkinnedMesh) m.applyBoneTransform(i, v);
      b.expandByPoint(v.applyMatrix4(m.matrixWorld));
    }
  });
  return b;
}
/** attach `obj` to a bone so that it sits at `world` position (bind pose) */
function attach(root: Root, bone: string, obj: THREE.Object3D, world: THREE.Vector3) {
  root.updateMatrixWorld(true);
  const b = find(root, bone);
  const q = new THREE.Quaternion(); b.getWorldQuaternion(q);
  const s = new THREE.Vector3(); b.getWorldScale(s);
  obj.position.copy(b.worldToLocal(world.clone()));
  obj.quaternion.premultiply(q.invert());
  obj.scale.divide(s);
  obj.traverse(o => {if ((o as THREE.Mesh).isMesh) {o.castShadow = true; o.receiveShadow = true;}});
  b.add(obj);
}

// ---------- materials & shapes for the extra pieces ----------
const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .75, metalness: 0, ...o});
const smoothGeo = (g: THREE.BufferGeometry) => {g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m;};

function plume(color: number) {
  // a curved, tapering feather crest made of a swept profile
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {const t = i / 12; pts.push(new THREE.Vector3(0, Math.sin(t * 2.2) * .38, -t * .62 + Math.sin(t * 3) * .05));}
  const path = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(path, 40, 1, 12, false);
  const p = g.attributes.position, c = new THREE.Vector3(), tmp = new THREE.Vector3();
  // taper radius along the tube and flatten sideways
  for (let i = 0; i < p.count; i++) {
    const seg = Math.floor(i / 13) / 40;
    path.getPointAt(Math.min(1, seg), c);
    tmp.fromBufferAttribute(p, i).sub(c);
    const r = (.11 + .06 * Math.sin(seg * Math.PI)) * (1 - seg * .75);
    tmp.multiplyScalar(r); tmp.x *= .55;
    p.setXYZ(i, c.x + tmp.x, c.y + tmp.y, c.z + tmp.z);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat(color, {roughness: .9}));
}
function cross(w: number, h: number, t: number, color: number) {
  const s = new THREE.Shape(), a = t / 2;
  s.moveTo(-a, -h * .62); s.lineTo(a, -h * .62); s.lineTo(a, -a); s.lineTo(w / 2, -a); s.lineTo(w / 2, a); s.lineTo(a, a); s.lineTo(a, h * .38);
  s.lineTo(-a, h * .38); s.lineTo(-a, a); s.lineTo(-w / 2, a); s.lineTo(-w / 2, -a); s.lineTo(-a, -a); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: .02, bevelEnabled: true, bevelSize: .008, bevelThickness: .01, bevelSegments: 2});
  return new THREE.Mesh(g, mat(color, {roughness: .6}));
}
function star(r: number, color: number, glow = 1.2) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * .45 : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y);}
  const g = new THREE.ExtrudeGeometry(s, {depth: r * .25, bevelEnabled: true, bevelSize: r * .12, bevelThickness: r * .14, bevelSegments: 3});
  g.center();
  return new THREE.Mesh(g, mat(color, {emissive: color, emissiveIntensity: glow, roughness: .35, metalness: .3}));
}
function fin(h: number, color: number) {
  const s = new THREE.Shape();
  s.moveTo(-h * .55, 0); s.quadraticCurveTo(-h * .25, h * .55, h * .18, h); s.quadraticCurveTo(h * .05, h * .45, h * .5, 0); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: h * .08, bevelEnabled: true, bevelSize: h * .07, bevelThickness: h * .08, bevelSegments: 4, curveSegments: 16});
  g.translate(0, 0, -h * .04);
  return new THREE.Mesh(g, mat(color));
}
function tooth(h: number) {
  const g = new THREE.ConeGeometry(h * .42, h, 8); g.rotateX(Math.PI); g.translate(0, -h / 2, 0);
  return new THREE.Mesh(g, mat(0xffffff, {roughness: .4}));
}
function eye(r: number) {
  const g = new THREE.Group();
  const w = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat(0xffffff, {roughness: .3})); w.scale.z = .5; g.add(w);
  const p = new THREE.Mesh(new THREE.SphereGeometry(r * .55, 16, 10), mat(0x111111, {roughness: .2})); p.position.z = r * .3; p.scale.z = .5; g.add(p);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(r * .16, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff})); hl.position.set(r * .2, r * .2, r * .52); g.add(hl);
  return g;
}
function ear(len: number, color: number) {
  // pointed leaf-shaped goblin ear
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {const t = i / 16; pts.push(new THREE.Vector2(Math.sin(t * Math.PI) * len * .28 * (1 - t * .6), t * len));}
  const g = smoothGeo(new THREE.LatheGeometry(pts, 16));
  g.scale(1, 1, .38);
  return new THREE.Mesh(g, mat(color));
}
function glowSword(len: number) {
  const g = new THREE.Group();
  const s = new THREE.Shape(), w = len * .085;
  s.moveTo(-w, 0); s.lineTo(-w, len * .82); s.quadraticCurveTo(-w * .6, len * .95, 0, len); s.quadraticCurveTo(w * .6, len * .95, w, len * .82); s.lineTo(w, 0); s.closePath();
  const bg = new THREE.ExtrudeGeometry(s, {depth: w * .18, bevelEnabled: true, bevelSize: w * .35, bevelThickness: w * .25, bevelSegments: 3});
  bg.translate(0, 0, -w * .09);
  const blade = new THREE.Mesh(bg, mat(0x8fe8ff, {emissive: 0x2fb8ff, emissiveIntensity: 2.2, roughness: .2, metalness: .1}));
  g.add(blade);
  const guard = new THREE.Mesh(new THREE.CapsuleGeometry(w * .45, w * 3.2, 6, 12), mat(0x2a4f94, {roughness: .4, metalness: .6}));
  guard.rotation.z = Math.PI / 2; g.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(w * .45, w * .5, len * .24, 12), mat(0x3a2414)); grip.position.y = -len * .12; g.add(grip);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(w * .7, 14, 10), mat(0x8fe8ff, {emissive: 0x2fb8ff, emissiveIntensity: 1.5})); pom.position.y = -len * .25; g.add(pom);
  return g;
}

/** replace a hand-held prop with `obj`, aligned with the prop's long axis */
function replaceProp(root: Root, propName: string, obj: THREE.Object3D, gripAt = 0.15) {
  const prop = find(root, propName);
  const mesh = (prop as THREE.Mesh).isMesh ? prop as THREE.Mesh : prop.children.find(c => (c as THREE.Mesh).isMesh) as THREE.Mesh;
  mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox!, sz = b.getSize(new THREE.Vector3());
  const ax = sz.x > sz.y ? (sz.x > sz.z ? 'x' : 'z') : (sz.y > sz.z ? 'y' : 'z');
  const dir = new THREE.Vector3(); (dir as any)[ax] = 1;
  const start = b.min.clone(); start.x = ax === 'x' ? b.min.x : (b.min.x + b.max.x) / 2; start.y = ax === 'y' ? b.min.y : (b.min.y + b.max.y) / 2; start.z = ax === 'z' ? b.min.z : (b.min.z + b.max.z) / 2;
  (start as any)[ax] += (sz as any)[ax] * gripAt;
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  obj.position.copy(start);
  prop.visible = false;
  prop.parent!.add(obj);
  obj.position.applyMatrix4(prop.matrix);
  obj.quaternion.premultiply(prop.quaternion);
  return {len: (sz as any)[ax] as number};
}
function propTip(root: Root, propName: string, obj: THREE.Object3D) {
  const prop = find(root, propName);
  const mesh = (prop as THREE.Mesh).isMesh ? prop as THREE.Mesh : prop.children.find(c => (c as THREE.Mesh).isMesh) as THREE.Mesh;
  mesh.geometry.computeBoundingBox();
  const b = mesh.geometry.boundingBox!, sz = b.getSize(new THREE.Vector3());
  const ax = sz.x > sz.y ? (sz.x > sz.z ? 'x' : 'z') : (sz.y > sz.z ? 'y' : 'z');
  const tip = b.getCenter(new THREE.Vector3()); (tip as any)[ax] = (b.max as any)[ax];
  obj.position.copy(tip); prop.add(obj);
}

// ---------- the characters ----------
const ARMOR = /Knight_(Helmet|Arm|Leg|Body)/;
export const DRESS: Record<string, ((root: Root) => void) | undefined> = {
  knight(root) {
    // bright polished steel, white tabard, red cape and plume, red cross on the chest
    tint(root, ARMOR, {'3,1': 0xb7c2cb, '3,0': 0xe3e9ee, '7,0': 0xe3e9ee, '7,3': 0x6e7880, '7,1': 0xb7c2cb, '7,2': 0x8a949b, '2,2': 0xe3e9ee, '2,3': 0xb7c2cb});
    tint(root, /Knight_Body/, {'0,3': 0xe9e3d6, '0,2': 0xf7f3ea, '6,1': 0xb08a3a, '6,0': 0xe2b84e});
    tint(root, /Knight_Cape/, {'0,2': 0xd23a2e, '0,3': 0x9a2219});
    tint(root, /Knight_Arm|Knight_Leg/, {'6,1': 0xb08a3a, '6,0': 0xe2b84e});
    const hb = bbox(root, /Knight_Helmet/), bb = bbox(root, /Knight_Body/);
    const pl = plume(0xd8352a); attach(root, 'head', pl, new THREE.Vector3(0, hb.max.y - .06, (hb.min.z + hb.max.z) / 2 + .1));
    const cr = cross(.36, .44, .1, 0xc8302a);
    attach(root, 'chest', cr, new THREE.Vector3(0, bb.min.y + (bb.max.y - bb.min.y) * .62, bb.max.z - .02));
  },
  guard(root) {
    // the kingdom's soldiers: steel helmet, blue tunic and cape
    tint(root, /Knight_Body/, {'0,3': 0x2a4f94, '0,2': 0x3b6fc4});
    tint(root, /Knight_Cape/, {'0,2': 0x3b6fc4, '0,3': 0x2a4f94});
    tint(root, ARMOR, {'3,1': 0x8f9aa3, '3,0': 0xc7cfd5});
  },
  girl(root) {
    // 小安: brown bob, yellow shirt, green overalls, star wand
    hide(root, /Mage_Hat|Mage_Cape/);
    tint(root, /Mage_Head/, {'1,0': 0x8a5a32, '2,0': 0x5c3a1e, '1,1': 0x4a2d16, '1,2': 0x8a5a32, '1,3': 0x6b4223});
    tint(root, /Mage_Body/, {'0,2': 0x7cb342, '0,3': 0x4f7f2a, '3,0': 0xf5cf4a, '4,0': 0xf5cf4a, '3,1': 0xd6a92a, '4,1': 0xd6a92a, '7,3': 0x3f6a22, '7,2': 0x5a8f30, '2,5': 0x7a4b26, '2,4': 0x9c6534});
    tint(root, /Mage_Arm/, {'0,2': 0xf5cf4a, '0,3': 0xd6a92a, '4,0': 0xf5cf4a, '4,1': 0xd6a92a});
    tint(root, /Mage_Leg/, {'7,3': 0x3f6a22});
    const st = star(.12, 0xffd84a, 1.6); propTip(root, '1H_Wand', st);
  },
  shark(root) {
    // 小澈: shark hoodie with fin, teeth and eyes; glowing blue sword
    const blue = {'1,2': 0x4a9be8, '1,3': 0x2f6fc0, '0,2': 0x3f8ee0, '0,3': 0x245a9e};
    tint(root, /Rogue_(Head_Hooded|Body|Arm|Cape)/, blue);
    tint(root, /Rogue_Leg/, {'3,4': 0x2f8a8a, '3,5': 0x236b6b});
    const hb = bbox(root, /Rogue_Head_Hooded/);
    const cx = 0, top = hb.max.y, front = hb.max.z, back = hb.min.z, mid = (hb.min.y + hb.max.y) / 2;
    const f = fin(.34, 0x3f8ee0); f.rotation.y = Math.PI / 2; attach(root, 'head', f, new THREE.Vector3(cx, top - .05, (front + back) / 2 - .05));
    const half = (hb.max.x - hb.min.x) / 2;
    for (const s of [-1, 1]) {const e = eye(.075); e.rotation.y = s * .55; attach(root, 'head', e, new THREE.Vector3(s * half * .62, top - (top - mid) * .38, front - .12));}
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - .5) * 2.1, t = tooth(.07);
      t.rotation.z = -a * .35;
      attach(root, 'head', t, new THREE.Vector3(Math.sin(a) * half * .62, mid + (top - mid) * .38 - (1 - Math.cos(a)) * .05, front - .05 - (1 - Math.cos(a)) * .12));
    }
    replaceProp(root, 'Knife', glowSword(.95), .1);
  },
  goblin(root) {
    // goblin pirate: green skin, long pointed ears, dark red pirate hood, brown leather
    const skin = {'0,1': 0x7fb24a, '0,0': 0x96c95c};
    tint(root, /Rogue_Head_Hooded/, {...skin, '1,2': 0x9a2a22, '1,3': 0x6e1c16, '1,0': 0x3a2a1a, '1,1': 0x2a1d12});
    tint(root, /Rogue_(Body|Arm|Cape)/, {'1,2': 0x8a5a32, '1,3': 0x5e3b1f, '0,2': 0x6f4426, '0,3': 0x4a2c17, '3,0': 0xb9a27a, '3,1': 0x8a7650, '0,1': 0x7fb24a});
    tint(root, /Rogue_Leg/, {...skin, '3,4': 0x5a4a3a, '3,5': 0x45382b});
    hide(root, /Rogue_Cape/);
    const hb = bbox(root, /Rogue_Head_Hooded/);
    for (const s of [-1, 1]) {const e = ear(.5, 0x86b950); e.rotation.z = -s * 1.2; e.rotation.y = s * .25; attach(root, 'head', e, new THREE.Vector3(s * (hb.max.x - .14), (hb.min.y + hb.max.y) / 2 - .02, (hb.min.z + hb.max.z) / 2 + .08));}
  },
};
