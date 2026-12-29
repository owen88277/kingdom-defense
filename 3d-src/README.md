# 王國防線 3D (source)

Vite + TypeScript + Three.js. `npm install`, then `npm run dev` to play locally, `npm run build` to rebuild `../3d/` (what GitHub Pages serves).

- `src/main.ts` game; `src/glbchar.ts` GLB characters (AnimationMixer, cross-fades, attack clip synced to the damage moment); `src/dress.ts` turns the KayKit models into Owen's characters; `src/post.ts` post-processing (AO, depth of field, bloom, grade, SMAA; quality tiers, `?q=high|mid|low`); `src/vfx.ts` particles.
- `public/glb/*.glb`: characters from **KayKit Character Pack: Adventures** by Kay Lousberg (CC0, kaylousberg.com), prepared with `tools/prep-glb.mjs`; `anims.glb` is the shared animation library.
- `public/models/*.bin`: sculpted octopus, lighthouse crab and towers, baked by `node tools/bake.mjs`.
