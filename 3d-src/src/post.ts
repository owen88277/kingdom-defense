// Post-processing chain: scene (MSAA, HDR) -> ambient occlusion + depth of field -> bloom ->
// tone mapping -> colour grade + vignette -> SMAA.  Quality tiers keep phones smooth.
import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {SMAAPass} from 'three/examples/jsm/postprocessing/SMAAPass.js';

export type Tier = 'high' | 'mid' | 'low';

// Screen-space ambient occlusion (depth only, spiral kernel) and a depth-driven disc blur for
// depth of field, done in one pass so the scene is rendered only once.
const AoDofShader = {
  uniforms: {
    tDiffuse: {value: null as THREE.Texture | null},
    tDepth: {value: null as THREE.Texture | null},
    resolution: {value: new THREE.Vector2(1, 1)},
    cameraNear: {value: 1}, cameraFar: {value: 600},
    projInv: {value: new THREE.Matrix4()},
    aoRadius: {value: 2.2}, aoStrength: {value: 1.0}, aoSamples: {value: 12},
    uDebug: {value: 0}, focusDist: {value: 90}, focusRange: {value: 40}, maxBlur: {value: 3.0},
  },
  vertexShader: /* glsl */`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse,tDepth;uniform vec2 resolution;uniform float cameraNear,cameraFar,aoRadius,aoStrength,focusDist,focusRange,maxBlur;
    uniform int aoSamples;uniform mat4 projInv;uniform float uDebug;varying vec2 vUv;
    vec3 viewPos(vec2 uv){float d=texture2D(tDepth,uv).x;vec4 c=vec4(uv*2.-1.,d*2.-1.,1.);vec4 v=projInv*c;return v.xyz/v.w;}
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 P=viewPos(vUv);float dist=-P.z;
      vec4 col=texture2D(tDiffuse,vUv);
      // ---- ambient occlusion
      float ao=0.;
      if(texture2D(tDepth,vUv).x<.9999&&aoStrength>0.){
        vec3 cN=cross(dFdx(P),dFdy(P));vec3 N=dot(cN,cN)>1e-12?normalize(cN):vec3(0.,0.,1.);
        float rad=aoRadius/dist*resolution.y*.9;rad=clamp(rad,4.,90.);
        float a0=hash(gl_FragCoord.xy)*6.2832;float occ=0.;
        for(int i=0;i<16;i++){if(i>=aoSamples)break;float t=(float(i)+.5)/float(aoSamples);float a=a0+float(i)*2.39996;
          vec2 o=vec2(cos(a),sin(a))*rad*t/resolution;vec3 S=viewPos(vUv+o);vec3 v=S-P;float l=max(length(v),1e-4);
          occ+=max(dot(N,v/l)-.08,0.)*smoothstep(aoRadius*2.5,0.,l);}
        ao=clamp(occ/float(aoSamples)*aoStrength*1.6,0.,.75);
      }
      col.rgb*=1.-ao;
      // ---- depth of field (only far/near parts blur; the play area stays sharp)
      float coc=clamp((abs(dist-focusDist)-focusRange)/focusRange,0.,1.)*maxBlur;
      if(coc>.25){vec3 acc=col.rgb;float w=1.;
        for(int i=0;i<12;i++){float a=float(i)*2.39996;float r=sqrt((float(i)+.5)/12.)*coc;vec2 o=vec2(cos(a),sin(a))*r/resolution*1.8;
          vec2 uv=vUv+o;float dd=-viewPos(uv).z;float cw=clamp((abs(dd-focusDist)-focusRange)/focusRange,0.,1.)+.05;
          acc+=texture2D(tDiffuse,uv).rgb*cw;w+=cw;}
        col.rgb=acc/w;}
      if(uDebug>.5)col.rgb=vec3(fract(dist/20.),coc/3.,ao);
      col.rgb=max(col.rgb,vec3(0.));if(any(isnan(col.rgb))||any(isinf(col.rgb)))col.rgb=vec3(0.);
      gl_FragColor=col;}`,
};

// colour grade in display space: contrast, saturation, warm/cool split toning, vignette
const GradeShader = {
  uniforms: {
    tDiffuse: {value: null as THREE.Texture | null},
    contrast: {value: 1.06}, saturation: {value: 1.12}, vignette: {value: .32},
    lift: {value: new THREE.Vector3(.01, .015, .03)}, gain: {value: new THREE.Vector3(1.03, 1.0, .96)},
  },
  vertexShader: AoDofShader.vertexShader,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;uniform float contrast,saturation,vignette;uniform vec3 lift,gain;varying vec2 vUv;
    void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 x=c.rgb;
      x=(x-.5)*contrast+.5;float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,saturation);
      x=x*gain+lift*(1.-x);
      vec2 d=vUv-.5;x*=1.-vignette*smoothstep(.25,.85,dot(d,d)*2.2);
      gl_FragColor=vec4(clamp(x,0.,1.),c.a);}`,
};

export class Post {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  aoDof: ShaderPass;
  grade: ShaderPass;
  rt: THREE.WebGLRenderTarget;
  enabled = true;
  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, public tier: Tier) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.rt = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType, samples: tier === 'high' ? 4 : 0,
      depthTexture: new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType),
    });
    this.composer = new EffectComposer(renderer, this.rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.aoDof = new ShaderPass(AoDofShader);
    this.aoDof.uniforms.tDepth.value = this.rt.depthTexture;
    this.aoDof.uniforms.aoSamples.value = tier === 'high' ? 14 : tier === 'mid' ? 8 : 0;
    this.aoDof.uniforms.aoStrength.value = tier === 'low' ? 0 : 1;
    this.aoDof.uniforms.maxBlur.value = tier === 'low' ? 0 : 2.2;
    this.aoDof.uniforms.uDebug.value = new URLSearchParams(location.search).get('dbg') === 'depth' ? 1 : 0;
    this.composer.addPass(this.aoDof);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), .45, .55, .88);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new SMAAPass());
  }
  setSize(w: number, h: number) {
    this.composer.setSize(w, h);
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.aoDof.uniforms.resolution.value.set(s.x, s.y);
  }
  render(focusDist: number) {
    if (!this.enabled) {this.renderer.render(this.scene, this.camera); return;}
    const u = this.aoDof.uniforms;
    // RenderPass draws into the composer's current read buffer; sample that buffer's depth
    u.tDepth.value = this.composer.readBuffer.depthTexture;
    u.projInv.value.copy(this.camera.projectionMatrixInverse);
    u.cameraNear.value = this.camera.near; u.cameraFar.value = this.camera.far;
    u.focusDist.value = focusDist; u.focusRange.value = Math.max(25, focusDist * .55);
    u.aoRadius.value = Math.max(1.2, focusDist * .03);
    this.composer.render();
  }
}

/** pick a quality tier from the device: phones get 'mid' (or 'low' when old/small GPUs) */
export function pickTier(renderer: THREE.WebGLRenderer): Tier {
  const q = new URLSearchParams(location.search).get('q');
  if (q === 'high' || q === 'mid' || q === 'low') return q;
  const coarse = matchMedia('(pointer:coarse)').matches;
  const gl = renderer.getContext();
  const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  if (!coarse) return 'high';
  return maxTex >= 8192 && devicePixelRatio >= 2 ? 'mid' : 'low';
}
