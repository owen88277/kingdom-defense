// Bakes the sculpted characters in ../chars.js into smooth skinned meshes: node tools/bake.mjs [name ...]
// Surface nets over a signed distance field, Newton-projected vertices, smooth normals from the field gradient,
// painted vertex colours + PBR values, decal UVs, and skin weights that blend across joints.
import * as THREE from 'three';
import fs from 'fs';
import {BONES,SCULPT,RES,DECALS,PBR,TRIS} from '../src/chars.ts';

class RB{constructor(){this.B={};this.list=[];}
  bone(name,parent,x,y,z,rx=0,ry=0,rz=0){const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);b.rotation.set(rx,ry,rz);if(parent)this.B[parent].add(b);this.B[name]=b;this.list.push(b);b.userData={};return b;}}

const V3=THREE.Vector3;
function compile(type){
  const R=new RB();BONES[type](R);R.list[0].updateMatrixWorld(true);
  const prims=[];
  const mk=op=>(t,bone,o={})=>prims.push({op,t,bone,o});
  const P={add:mk('add'),sub:mk('sub'),paint:mk('paint')};SCULPT[type](P);
  for(const q of prims){
    const o=q.o,bw=R.B[q.bone].matrixWorld;let L=new THREE.Matrix4();
    if(q.t==='cap'){const a=new V3(...o.a),b=new V3(...o.b),dir=b.clone().sub(a);q.h=dir.length();dir.normalize();
      const quat=new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),dir);L.compose(a,quat,new V3(1,1,1));}
    else L.compose(new V3(...(o.p||[0,0,0])),new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot||[0,0,0]))),new V3(1,1,1));
    const W=bw.clone().multiply(L);q.inv=W.clone().invert().elements;q.W=W;
    q.k=o.k??0.012;q.g=o.g||'body';q.bi=R.list.indexOf(R.B[q.bone]);
    const col=new THREE.Color(o.col??0xff00ff);q.col=[col.r,col.g,col.b];q.pbr=PBR[o.m||'cloth'];q.pat=o.pat||0;q.id=o.id||'';
    // bounding sphere in world space
    let rad;switch(q.t){case'sph':case'hsph':rad=o.r;break;case'ell':rad=Math.max(...o.s);break;case'cap':rad=q.h/2+Math.max(o.r1,o.r2);break;
      case'box':case'tbox':rad=Math.hypot(...o.s);break;case'tor':rad=o.R+o.r;break;case'cyl':rad=Math.hypot(o.r,o.h);break;case'cone':rad=Math.hypot(o.r1,o.h);break;case'heater':rad=Math.hypot(o.w/2,o.h/2,o.d);break;}
    const c=q.t==='cap'?new V3(0,q.h/2,0):new V3();c.applyMatrix4(W);q.c=[c.x,c.y,c.z];q.R=rad;
  }
  return{R,prims};
}
// ---------- canonical distance functions ----------
const len3=(x,y,z)=>Math.sqrt(x*x+y*y+z*z),len2=(x,y)=>Math.sqrt(x*x+y*y);
function sdBox(x,y,z,bx,by,bz,r){const qx=Math.abs(x)-bx+r,qy=Math.abs(y)-by+r,qz=Math.abs(z)-bz+r;return len3(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(Math.max(qx,Math.max(qy,qz)),0)-r;}
function local(q,X,Y,Z){const e=q.inv;return[e[0]*X+e[4]*Y+e[8]*Z+e[12],e[1]*X+e[5]*Y+e[9]*Z+e[13],e[2]*X+e[6]*Y+e[10]*Z+e[14]];}
function sd(q,X,Y,Z){const [x,y,z]=local(q,X,Y,Z),o=q.o;
  switch(q.t){
    case'sph':return len3(x,y,z)-o.r;
    case'hsph':return Math.max(len3(x,y,z)-o.r,-y);
    case'ell':{const [a,b,c]=o.s,k0=len3(x/a,y/b,z/c),k1=len3(x/(a*a),y/(b*b),z/(c*c));return k1>1e-9?k0*(k0-1)/k1:-Math.min(a,b,c);}
    case'cap':{const h=q.h,r1=o.r1,r2=o.r2,qx=len2(x,z),qy=y;let b=(r1-r2)/h;b=Math.max(-.98,Math.min(.98,b));const a=Math.sqrt(1-b*b),k=-b*qx+a*qy;
      if(k<0)return len2(qx,qy)-r1;if(k>a*h)return len2(qx,qy-h)-r2;return a*qx+b*qy-r1;}
    case'box':return sdBox(x,y,z,o.s[0],o.s[1],o.s[2],o.rr||0);
    case'tbox':{const f=Math.max(.04,1-o.t*(y+o.s[1])/(2*o.s[1])),fz=o.tz?f:1;return sdBox(x/f,y,z/fz,o.s[0],o.s[1],o.s[2],o.rr||0)*Math.min(1,f);}
    case'tor':return len2(len2(x,z)-o.R,y)-o.r;
    case'cone':{const h=o.h,r1=o.r1,r2=o.r2,qx=len2(x,z),qy=y;const k1x=r2,k1y=h,k2x=r2-r1,k2y=2*h;const cax=qx-Math.min(qx,qy<0?r1:r2),cay=Math.abs(qy)-h;
      const kk=k2x*k2x+k2y*k2y;const t=Math.min(Math.max(((k1x-qx)*k2x+(k1y-qy)*k2y)/kk,0),1);const cbx=qx-k1x+k2x*t,cby=qy-k1y+k2y*t;const sg=(cbx<0&&cay<0)?-1:1;
      return sg*Math.sqrt(Math.min(cax*cax+cay*cay,cbx*cbx+cby*cby))-(o.rr||0);}
    case'cyl':{const rr=o.rr||0,dx=len2(x,z)-o.r+rr,dy=Math.abs(y)-o.h+rr;return Math.min(Math.max(dx,dy),0)+len2(Math.max(dx,0),Math.max(dy,0))-rr;}
    case'heater':{const w=o.w,h=o.h,Rr=(h*h+w*w/4)/w,cx=Rr-w/2,top=h/2;const d1=len2(x-cx,y-top)-Rr,d2=len2(x+cx,y-top)-Rr;
      const d2d=Math.max(Math.max(d1,d2),y-top),rr=o.rr||0,a=d2d+rr,bb=Math.abs(z)-o.d+rr;return Math.min(Math.max(a,bb),0)+len2(Math.max(a,0),Math.max(bb,0))-rr;}
  }}
function smin(a,b,k){if(k<1e-5)return Math.min(a,b);const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
function field(ops,X,Y,Z){let d=1e9;
  for(const q of ops){const lb=len3(X-q.c[0],Y-q.c[1],Z-q.c[2])-q.R;
    if(q.op==='add'){if(lb>d+q.k)continue;d=smin(d,sd(q,X,Y,Z),q.k);}
    else{if(lb>q.k)continue;d=-smin(-d,sd(q,X,Y,Z),q.k);}}
  return d;}

// ---------- surface nets ----------
function mesh(ops,h){
  const adds=ops.filter(q=>q.op==='add');let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
  for(const q of adds)for(let i=0;i<3;i++){mn[i]=Math.min(mn[i],q.c[i]-q.R-q.k);mx[i]=Math.max(mx[i],q.c[i]+q.R+q.k);}
  for(let i=0;i<3;i++){mn[i]-=h*3;mx[i]+=h*3;}
  const nx=Math.ceil((mx[0]-mn[0])/h)+1,ny=Math.ceil((mx[1]-mn[1])/h)+1,nz=Math.ceil((mx[2]-mn[2])/h)+1;
  const F=new Float32Array(nx*ny*nz),id=(i,j,k)=>i+nx*(j+ny*k);
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)F[id(i,j,k)]=field(ops,mn[0]+i*h,mn[1]+j*h,mn[2]+k*h);
  const cellV=new Int32Array((nx-1)*(ny-1)*(nz-1)).fill(-1),cid=(i,j,k)=>i+(nx-1)*(j+(ny-1)*k);
  const pos=[];const E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  const co=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const g=[0,0,0,0,0,0,0,0];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
    let neg=0;for(let c=0;c<8;c++){g[c]=F[id(i+co[c][0],j+co[c][1],k+co[c][2])];if(g[c]<0)neg++;}
    if(neg===0||neg===8)continue;let sx=0,sy=0,sz=0,n=0;
    for(const [a,b] of E){if((g[a]<0)===(g[b]<0))continue;const t=g[a]/(g[a]-g[b]);
      sx+=co[a][0]+(co[b][0]-co[a][0])*t;sy+=co[a][1]+(co[b][1]-co[a][1])*t;sz+=co[a][2]+(co[b][2]-co[a][2])*t;n++;}
    cellV[cid(i,j,k)]=pos.length/3;pos.push(mn[0]+(i+sx/n)*h,mn[1]+(j+sy/n)*h,mn[2]+(k+sz/n)*h);}
  // project onto the surface + normals
  const nv=pos.length/3,nor=new Float32Array(nv*3),e=h*.35;
  const grad=(x,y,z)=>{const gx=field(ops,x+e,y,z)-field(ops,x-e,y,z),gy=field(ops,x,y+e,z)-field(ops,x,y-e,z),gz=field(ops,x,y,z+e)-field(ops,x,y,z-e);const l=Math.hypot(gx,gy,gz)||1;return[gx/l,gy/l,gz/l];};
  for(let v=0;v<nv;v++){let x=pos[v*3],y=pos[v*3+1],z=pos[v*3+2];const ox=x,oy=y,oz=z;
    for(let it=0;it<3;it++){const d=field(ops,x,y,z);if(Math.abs(d)<1e-5)break;const [gx,gy,gz]=grad(x,y,z);x-=d*gx;y-=d*gy;z-=d*gz;}
    if(Math.hypot(x-ox,y-oy,z-oz)>h*1.2){x=ox;y=oy;z=oz;}
    pos[v*3]=x;pos[v*3+1]=y;pos[v*3+2]=z;const n=grad(x,y,z);nor.set(n,v*3);}
  const idx=[];
  const quad=(a,b,c,d,flip)=>{if(a<0||b<0||c<0||d<0)return;
    // split along the shorter diagonal
    const P=i=>[pos[i*3],pos[i*3+1],pos[i*3+2]],d2=(u,w)=>{const p=P(u),q=P(w);return(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;};
    let t=d2(a,c)<d2(b,d)?[[a,b,c],[a,c,d]]:[[a,b,d],[b,c,d]];for(const tr of t){if(flip)tr.reverse();idx.push(...tr);}};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const v0=F[id(i,j,k)],inside=v0<0;
    if(i<nx-1&&(F[id(i+1,j,k)]<0)!==inside)quad(cellV[cid(i,j-1,k-1)],cellV[cid(i,j,k-1)],cellV[cid(i,j,k)],cellV[cid(i,j-1,k)],!inside);
    if(j<ny-1&&(F[id(i,j+1,k)]<0)!==inside)quad(cellV[cid(i-1,j,k-1)],cellV[cid(i-1,j,k)],cellV[cid(i,j,k)],cellV[cid(i,j,k-1)],!inside);
    if(k<nz-1&&(F[id(i,j,k+1)]<0)!==inside)quad(cellV[cid(i-1,j-1,k)],cellV[cid(i,j-1,k)],cellV[cid(i,j,k)],cellV[cid(i-1,j,k)],!inside);
  }
  // make winding agree with the normals
  let agree=0;for(let t=0;t<Math.min(idx.length,3000);t+=3){const [a,b,c]=[idx[t],idx[t+1],idx[t+2]];const A=new V3(pos[a*3],pos[a*3+1],pos[a*3+2]),B=new V3(pos[b*3],pos[b*3+1],pos[b*3+2]),Cc=new V3(pos[c*3],pos[c*3+1],pos[c*3+2]);
    const n=B.sub(A).cross(Cc.sub(A));agree+=Math.sign(n.dot(new V3(nor[a*3],nor[a*3+1],nor[a*3+2])));}
  if(agree<0)for(let t=0;t<idx.length;t+=3){const x=idx[t+1];idx[t+1]=idx[t+2];idx[t+2]=x;}
  return{pos,nor,idx,grid:[nx,ny,nz]};
}
const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
function paintAndWeigh(type,prims,ops,m,decals,R,h){const fc=Math.max(.0018,h*.15),fw=Math.max(.014,h*1.1),pe=Math.max(.0025,h*.25),sb=Math.max(.007,h*.6);
  const nv=m.pos.length/3,col=new Uint8Array(nv*4),pbr=new Uint8Array(nv*4),fuv=new Uint16Array(nv*2),si=new Uint8Array(nv*4),sw=new Uint8Array(nv*4);
  const adds=ops.filter(q=>q.op==='add'),subs=ops.filter(q=>q.op==='sub'&&q.o.col!=null),paints=prims.filter(q=>q.op==='paint'&&q.g===ops[0].g);
  for(let v=0;v<nv;v++){const X=m.pos[v*3],Y=m.pos[v*3+1],Z=m.pos[v*3+2];
    const ds=adds.map(q=>sd(q,X,Y,Z));let dmin=Infinity,best=0;ds.forEach((d,i)=>{if(d<dmin){dmin=d;best=i;}});
    let c=[0,0,0],p=[0,0,0],wsum=0;const bw={};
    ds.forEach((d,i)=>{const q=adds[i],w=Math.exp(-(d-dmin)/fc);c=c.map((x,j)=>x+q.col[j]*w);p=p.map((x,j)=>x+q.pbr[j]*w);wsum+=w;
      const wb=Math.exp(-(d-dmin)/fw);bw[q.bi]=(bw[q.bi]||0)+wb;});
    c=c.map(x=>x/wsum);p=p.map(x=>x/wsum);let dom=adds[best].id,pat=adds[best].pat;
    for(const q of subs){const s=Math.abs(sd(q,X,Y,Z)),w=1-sm(sb*.3,sb,s);if(w>0){const cc=new THREE.Color(q.o.col);c=c.map((x,j)=>x+([cc.r,cc.g,cc.b][j]-x)*w);p=p.map((x,j)=>x+(PBR.cloth[j]-x)*w);if(w>.5)dom='';}}
    for(const q of paints){const s=sd(q,X,Y,Z),w=1-sm(-pe*.6,pe,s);if(w>0){c=c.map((x,j)=>x+(q.col[j]-x)*w);p=p.map((x,j)=>x+(q.pbr[j]-x)*w);if(w>.5&&q.o.pat!=null)pat=q.o.pat;}}
    // decal
    let mask=0,du=0,dv=0;const n=[m.nor[v*3],m.nor[v*3+1],m.nor[v*3+2]];
    for(const D of decals){if(!D.ids.includes(dom))continue;const rel=[X-D.C.x,Y-D.C.y,Z-D.C.z];
      const facing=n[0]*D.N.x+n[1]*D.N.y+n[2]*D.N.z;if(facing<.05)continue;
      const u=(rel[0]*D.Rt.x+rel[1]*D.Rt.y+rel[2]*D.Rt.z)/D.w+.5,vv=(rel[0]*D.U.x+rel[1]*D.U.y+rel[2]*D.U.z)/D.h+.5;
      if(u<0||u>1||vv<0||vv>1)continue;mask=sm(.05,.3,facing);const col_=D.slot%2,row=Math.floor(D.slot/2);du=(col_+u)/2;dv=1-(row+(1-vv))/2;break;}
    col.set([c[0]*255,c[1]*255,c[2]*255,mask*255].map(x=>Math.round(Math.max(0,Math.min(255,x)))),v*4);
    pbr.set([p[0]*255,p[1]*255,p[2]*255,pat].map(x=>Math.round(Math.max(0,Math.min(255,x)))),v*4);
    fuv[v*2]=Math.round(du*65535);fuv[v*2+1]=Math.round(dv*65535);
    const top=Object.entries(bw).sort((a,b)=>b[1]-a[1]).slice(0,4);const tot=top.reduce((s,x)=>s+x[1],0);
    const qs=top.map(([b,w])=>Math.floor(w/tot*255));qs[0]+=255-qs.reduce((s,x)=>s+x,0);top.forEach(([b],i)=>{si[v*4+i]=+b;sw[v*4+i]=qs[i];});
  }
  return{col,pbr,fuv,si,sw};
}

// ---------- quadric edge-collapse decimation (keeps colour / pattern / decal / bone borders) ----------
function decimate(m,a,target){
  const P=m.pos,nv=P.length/3,F=Int32Array.from(m.idx);let nf=F.length/3;if(nf<=target)return{m,a};
  const Q=new Float64Array(nv*10),vf=Array.from({length:nv},()=>[]),dead=new Uint8Array(F.length/3),gone=new Uint8Array(nv),stamp=new Int32Array(nv);
  const addQ=(v,A,B,C,D,w)=>{const q=Q.subarray(v*10,v*10+10);q[0]+=w*A*A;q[1]+=w*A*B;q[2]+=w*A*C;q[3]+=w*A*D;q[4]+=w*B*B;q[5]+=w*B*C;q[6]+=w*B*D;q[7]+=w*C*C;q[8]+=w*C*D;q[9]+=w*D*D;};
  const fn=(a_,b_,c_)=>{const ax=P[a_*3],ay=P[a_*3+1],az=P[a_*3+2],ux=P[b_*3]-ax,uy=P[b_*3+1]-ay,uz=P[b_*3+2]-az,vx=P[c_*3]-ax,vy=P[c_*3+1]-ay,vz=P[c_*3+2]-az;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);return[nx,ny,nz,l];};
  for(let f=0;f<nf;f++){const i=F[f*3],j=F[f*3+1],k=F[f*3+2];vf[i].push(f);vf[j].push(f);vf[k].push(f);const [nx,ny,nz,l]=fn(i,j,k);if(l<1e-12)continue;
    const A=nx/l,B=ny/l,C=nz/l,D=-(A*P[i*3]+B*P[i*3+1]+C*P[i*3+2]);for(const v of[i,j,k])addQ(v,A,B,C,D,l*.5);}
  const err=(u,v)=>{let q=new Float64Array(10);for(let i=0;i<10;i++)q[i]=Q[u*10+i]+Q[v*10+i];const x=P[v*3],y=P[v*3+1],z=P[v*3+2];
    return q[0]*x*x+2*q[1]*x*y+2*q[2]*x*z+2*q[3]*x+q[4]*y*y+2*q[5]*y*z+2*q[6]*y+q[7]*z*z+2*q[8]*z+q[9];};
  const C=a.col,PB=a.pbr,SI=a.si,SW=a.sw;
  const compat=(u,v)=>Math.abs(C[u*4]-C[v*4])+Math.abs(C[u*4+1]-C[v*4+1])+Math.abs(C[u*4+2]-C[v*4+2])<26&&PB[u*4+3]===PB[v*4+3]&&(C[u*4+3]>0)===(C[v*4+3]>0)&&Math.abs(PB[u*4]-PB[v*4])<40&&Math.abs(PB[u*4+2]-PB[v*4+2])<40&&SI[u*4]===SI[v*4]&&Math.abs(SW[u*4]-SW[v*4])<60;
  // binary heap
  const H=[];const push=e=>{H.push(e);let i=H.length-1;while(i>0){const p=(i-1)>>1;if(H[p][0]<=H[i][0])break;[H[p],H[i]]=[H[i],H[p]];i=p;}};
  const pop=()=>{const top=H[0],last=H.pop();if(H.length){H[0]=last;let i=0;for(;;){const l=i*2+1,r=l+1;let s=i;if(l<H.length&&H[l][0]<H[s][0])s=l;if(r<H.length&&H[r][0]<H[s][0])s=r;if(s===i)break;[H[s],H[i]]=[H[i],H[s]];i=s;}}return top;};
  const consider=(u,v)=>{if(!compat(u,v))return;const e1=err(u,v),e2=err(v,u);if(e1<=e2)push([e1,u,v,stamp[u],stamp[v]]);else push([e2,v,u,stamp[v],stamp[u]]);};
  const seen=new Set();for(let f=0;f<nf;f++)for(let e=0;e<3;e++){const u=F[f*3+e],v=F[f*3+(e+1)%3],key=u<v?u*nv+v:v*nv+u;if(seen.has(key))continue;seen.add(key);consider(u,v);}
  while(nf>target&&H.length){const [c,u,v,su,sv]=pop();if(gone[u]||gone[v]||stamp[u]!==su||stamp[v]!==sv)continue;
    // flip / sliver check on faces that move
    let ok=true;for(const f of vf[u]){if(dead[f])continue;const t=[F[f*3],F[f*3+1],F[f*3+2]];if(t.includes(v))continue;
      const o=fn(t[0],t[1],t[2]);const r=t.map(x=>x===u?v:x);const n=fn(r[0],r[1],r[2]);if(n[3]<1e-14||(o[0]*n[0]+o[1]*n[1]+o[2]*n[2])/(o[3]*n[3]+1e-30)<.35){ok=false;break;}}
    if(!ok)continue;
    // link condition (keeps the mesh manifold): shared neighbours of u and v must be exactly the two opposite vertices
    const nu=new Set(),nvv=new Set();for(const f of vf[u])if(!dead[f])for(let e=0;e<3;e++)nu.add(F[f*3+e]);for(const f of vf[v])if(!dead[f])for(let e=0;e<3;e++)nvv.add(F[f*3+e]);
    let shared=0;for(const x of nu)if(x!==u&&x!==v&&nvv.has(x))shared++;if(shared>2)continue;
    for(const f of vf[u]){if(dead[f])continue;const t=[F[f*3],F[f*3+1],F[f*3+2]];if(t.includes(v)){dead[f]=1;nf--;continue;}for(let e=0;e<3;e++)if(F[f*3+e]===u)F[f*3+e]=v;vf[v].push(f);}
    gone[u]=1;for(let i=0;i<10;i++)Q[v*10+i]+=Q[u*10+i];stamp[v]++;vf[v]=vf[v].filter(f=>!dead[f]);
    const nb=new Set();for(const f of vf[v])for(let e=0;e<3;e++){const x=F[f*3+e];if(x!==v)nb.add(x);}for(const x of nb){stamp[x]++;}
    for(const x of nb){const nb2=new Set();for(const f of vf[x])if(!dead[f])for(let e=0;e<3;e++){const y=F[f*3+e];if(y!==x)nb2.add(y);}for(const y of nb2)if(!gone[y])consider(x,y);}
  }
  // compact
  const map=new Int32Array(nv).fill(-1);let n=0;const idx=[];for(let f=0;f<F.length/3;f++){if(dead[f])continue;for(let e=0;e<3;e++){const v=F[f*3+e];if(map[v]<0)map[v]=n++;idx.push(map[v]);}}
  const pos=new Array(n*3),nor=new Float32Array(n*3),col=new Uint8Array(n*4),pbr=new Uint8Array(n*4),fuv=new Uint16Array(n*2),si=new Uint8Array(n*4),sw=new Uint8Array(n*4);
  for(let v=0;v<nv;v++){const w=map[v];if(w<0)continue;for(let i=0;i<3;i++){pos[w*3+i]=P[v*3+i];nor[w*3+i]=m.nor[v*3+i];}for(let i=0;i<4;i++){col[w*4+i]=C[v*4+i];pbr[w*4+i]=PB[v*4+i];si[w*4+i]=SI[v*4+i];sw[w*4+i]=SW[v*4+i];}fuv[w*2]=a.fuv[v*2];fuv[w*2+1]=a.fuv[v*2+1];}
  return{m:{pos,nor,idx,grid:m.grid},a:{col,pbr,fuv,si,sw}};
}
function bake(type){
  const t0=Date.now();const {R,prims}=compile(type);
  const decals=(DECALS[type]||[]).map(d=>{const bw=R.B[d.bone].matrixWorld,nm=new THREE.Matrix3().getNormalMatrix(bw);
    const C=new V3(...d.p).applyMatrix4(bw),N=new V3(...(d.n||[0,0,1])).applyMatrix3(nm).normalize(),U=new V3(...(d.up||[0,1,0])).applyMatrix3(nm).normalize();
    const Rt=new V3().crossVectors(U,N).normalize();return{...d,C,N,U,Rt};});
  const groups=[...new Set(prims.map(q=>q.g))];const parts=[];
  for(const g of groups){const ops=prims.filter(q=>q.g===g&&q.op!=='paint');const h=RES[type][g]||RES[type].body;
    const m0=mesh(ops,h);const a0=paintAndWeigh(type,prims,ops,m0,decals,R,h);const tgt=(TRIS[type]||{})[g]||(g==='body'?12000:1800);
    const {m,a}=decimate(m0,a0,tgt);parts.push({m,a});
    console.log(`  ${type}/${g}: cell ${h} grid ${m0.grid.join('x')} -> ${m0.idx.length/3} tris -> ${m.idx.length/3}`);}
  // merge
  let nv=0,ni=0;for(const p of parts){nv+=p.m.pos.length/3;ni+=p.m.idx.length;}
  const pos=new Float32Array(nv*3),nor=new Int8Array(nv*4),col=new Uint8Array(nv*4),pbr=new Uint8Array(nv*4),fuv=new Uint16Array(nv*2),si=new Uint8Array(nv*4),sw=new Uint8Array(nv*4);
  const big=nv>65535,idx=big?new Uint32Array(ni):new Uint16Array(ni);let ov=0,oi=0;
  for(const {m,a} of parts){const n=m.pos.length/3;pos.set(m.pos,ov*3);for(let i=0;i<n;i++){for(let j=0;j<3;j++)nor[(ov+i)*4+j]=Math.round(m.nor[i*3+j]*127);}
    col.set(a.col,ov*4);pbr.set(a.pbr,ov*4);fuv.set(a.fuv,ov*2);si.set(a.si,ov*4);sw.set(a.sw,ov*4);for(let i=0;i<m.idx.length;i++)idx[oi+i]=m.idx[i]+ov;ov+=n;oi+=m.idx.length;}
  const chunks=[pos,nor,col,pbr,fuv,si,sw,idx].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength));
  const head=Buffer.from(JSON.stringify({v:1,nv,ni,big,bones:R.list.map(b=>b.name)}));const hl=Buffer.alloc(4);hl.writeUInt32LE(head.length);
  const pad=Buffer.alloc((4-(4+head.length)%4)%4);
  const out=Buffer.concat([hl,head,pad,...chunks.flatMap(c=>[c,Buffer.alloc((4-c.length%4)%4)])]);
  fs.writeFileSync(new URL(`../public/models/${type}.bin`,import.meta.url),out);
  console.log(`${type}: ${nv} verts, ${ni/3} tris, ${(out.length/1024).toFixed(0)} KB, ${((Date.now()-t0)/1000).toFixed(1)}s`);
}
const names=process.argv.slice(2);for(const n of (names.length?names:Object.keys(SCULPT)))bake(n);
