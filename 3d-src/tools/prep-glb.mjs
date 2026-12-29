import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,dedup,resample,quantize,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder} from 'meshoptimizer';
const [src,out,keepNodes,animMap]=process.argv.slice(2);
await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const d=await io.read(src);const r=d.getRoot();
const keep=new Set(keepNodes.split(','));const WEAP=/Sword|Shield|Axe|Mug|Wand|Staff|Spellbook|Knife|Crossbow|Throwable/;
for(const n of r.listNodes())if(n.getMesh()&&((WEAP.test(n.getName())&&!keep.has(n.getName()))||keep.has("NOMESH")))n.dispose();
const map=animMap==="none"?{}:Object.fromEntries(animMap.split(',').map(s=>s.split('=')));const want=new Set(Object.values(map));
for(const a of r.listAnimations()){const nm=Object.keys(map).find(k=>map[k]===a.getName());if(!nm){for(const s of a.listSamplers()){s.dispose();}for(const c of a.listChannels())c.dispose();a.dispose();}else a.setName(nm);}
await d.transform(resample({tolerance:1e-3}),prune(),dedup(),quantize(),meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write(out,d);
console.log(out,r.listAnimations().map(a=>a.getName()).join(','));
// Usage: node tools/prep-glb.mjs <source.glb> <out.glb> <weapon nodes to keep|NOMESH> <role=Clip,...|none>
// Sources: KayKit Character Pack Adventures 1.0 by Kay Lousberg (CC0), github.com/KayKit-Game-Assets
