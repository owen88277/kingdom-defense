// @ts-nocheck
// 王國防線 3D — character designs.
// Each character = a skeleton (bones) + a list of SDF "sculpt" primitives glued to bones.
// tools/bake.mjs melts the primitives into one smooth skin (surface nets), paints it and computes
// smooth skin weights, then saves models/<name>.bin. The game only loads the baked meshes.
// Shapes follow Owen's drawings (pose sheet + the 2D game's art).

export const PBR={steel:[.9,.28,0],steel2:[.85,.42,0],gold:[.95,.3,0],cloth:[0,.88,0],skin:[0,.55,0],leather:[0,.68,0],wood:[0,.8,0],
  glow:[0,.5,1],shell:[0,.38,0],wet:[0,.32,0],hair:[0,.6,0],rock:[0,.95,0],eye:[0,.15,0]};

// ---------------- skeletons ----------------
function human(R,d){
  const {hip,thigh,shin,spine,chest,neck,shW,upper,fore,legW}=d,hunch=d.hunch||0;
  R.bone('root',null,0,0,0);
  R.bone('hips','root',0,hip,0,hunch);
  R.bone('spine','hips',0,spine,0);R.bone('chest','spine',0,chest,0,hunch*.6);
  R.bone('neck','chest',0,neck,0,-hunch*1.3);R.bone('head','neck',0,d.headUp||.05,0);
  for(const [s,k] of [['R',-1],['L',1]]){
    R.bone('sh'+s,'chest',k*shW,neck*.72,0);R.bone('el'+s,'sh'+s,0,-upper,0);R.bone('wr'+s,'el'+s,0,-fore,0);
    R.bone('th'+s,'hips',k*legW,-.03,0,-hunch);R.bone('kn'+s,'th'+s,0,-thigh,0);R.bone('an'+s,'kn'+s,0,-shin,0);
  }
  R.leg={thigh,shin,hip:hip-.03,ankle:d.ankle||.05};
}
export const DIMS={
  knight:{hip:.54,thigh:.23,shin:.22,spine:.08,chest:.14,neck:.2,shW:.19,upper:.17,fore:.16,legW:.085,ankle:.06},
  guard:{hip:.45,thigh:.19,shin:.18,spine:.07,chest:.12,neck:.17,shW:.15,upper:.14,fore:.13,legW:.072,ankle:.05},
  goblin:{hip:.42,thigh:.18,shin:.18,spine:.07,chest:.12,neck:.15,shW:.14,upper:.17,fore:.16,legW:.08,ankle:.05,hunch:.3,headUp:.04},
  girl:{hip:.4,thigh:.17,shin:.16,spine:.06,chest:.11,neck:.15,shW:.12,upper:.13,fore:.12,legW:.066,ankle:.05},
  shark:{hip:.41,thigh:.17,shin:.17,spine:.06,chest:.11,neck:.15,shW:.125,upper:.13,fore:.12,legW:.068,ankle:.05},
};
export const BONES={
  knight(R){human(R,DIMS.knight);
    R.bone('sword','wrR',0,-.05,.02,1.75,0,0);R.bone('shield','elL',.075,-.1,0);
    R.bone('plume0','head',0,.4,-.05,-.55);R.bone('plume1','plume0',0,.13,0,-.45);R.bone('plume2','plume1',0,.13,0,-.45);
    R.bone('cape0','chest',0,.15,-.15,.1);R.bone('cape1','cape0',0,-.15,0);R.bone('cape2','cape1',0,-.15,0);R.bone('cape3','cape2',0,-.15,0);},
  guard(R){human(R,DIMS.guard);R.bone('sword','wrR',0,-.04,.02,1.75,0,0);R.bone('shield','elL',.06,-.08,0);},
  goblin(R){human(R,DIMS.goblin);R.bone('sword','wrR',0,-.045,.02,1.7,0,0);
    for(const [s,k] of [['R',-1],['L',1]]){R.bone('ear'+s,'head',k*.15,.15,-.01,0,0,-k*1.3);R.bone('ear'+s+'2','ear'+s,0,.12,0);}
    R.bone('tail0','head',0,.2,-.17,-1.7);R.bone('tail1','tail0',0,-.1,0);},
  girl(R){human(R,DIMS.girl);R.bone('wand','wrR',0,-.035,.015,1.7,0,0);
    R.bone('hair0','head',0,.2,-.12,.1);R.bone('hair1','hair0',0,-.09,0);R.bone('hair2','hair1',0,-.08,0);},
  shark(R){human(R,DIMS.shark);R.bone('sword','wrR',0,-.035,.015,1.7,0,0);
    R.bone('tail0','hips',0,0,-.11,1.15);R.bone('tail1','tail0',0,-.11,0);R.bone('tail2','tail1',0,-.11,0);},
  octo(R){R.bone('root',null,0,0,0);R.bone('body','root',0,.42,0);R.bone('head','body',0,.12,0);R.bone('hat','head',.15,.66,-.05,0,0,-.35);
    R.tent=[];for(let i=0;i<8;i++){const a=i/8*Math.PI*2+Math.PI/8;const base=R.bone('t'+i,'body',Math.sin(a)*.22,.02,Math.cos(a)*.22,0,a,0);base.userData.a=a;
      const names=[];let par='t'+i;for(let k=0;k<6;k++){const n='t'+i+'_'+k;R.bone(n,par,0,k?-.13:0,0);names.push(n);par=n;}R.tent.push(names);}},
  crab(R){R.bone('root',null,0,0,0);R.bone('body','root',0,.55,0);R.bone('mouth','body',0,-.02,.5);
    for(const [s,k] of [['R',-1],['L',1]]){
      R.bone('eye'+s,'body',k*.15,.18,.42,-.2,0,-k*.15);
      R.bone('arm'+s,'body',k*.5,.02,.38,0,k*.5,0);R.bone('fore'+s,'arm'+s,0,0,.34);R.bone('claw'+s,'fore'+s,0,0,.3);R.bone('jaw'+s,'claw'+s,0,-.05,.04);
      for(let i=0;i<4;i++){const z=.22-i*.2;R.bone('l'+s+i,'body',k*.55,-.05,z,0,(i-1.5)*-.35*k,k*1.35);R.bone('l'+s+i+'k','l'+s+i,0,-.28,0,0,0,-k*1.95);R.bone('l'+s+i+'t','l'+s+i+'k',0,-.32,0,0,0,-k*.25);}}
    R.bone('house','body',0,.26,-.08);},
};

// ---------------- sculpt ----------------
// P.add / P.sub / P.paint (type, bone, opts). Types: sph{r} ell{s} cap{a,b,r1,r2} box{s,rr} tor{R,r} cyl{h,r,rr} hsph{r} tbox{s,t,rr} heater{w,h,d,rr}
// opts: p (position in bone space), r (euler), k (blend), col, m (PBR preset), g (group), id
const C={steel:0xd3d9e0,steel2:0x9aa3ad,steelD:0x6f7780,gold:0xe8b54a,red:0xc8302a,red2:0x9c2219,white:0xf3eee2,leather:0x7a4b26,leatherD:0x553318,dark:0x221b1e,
  skin:0xf7cfa8,blush:0xf3a19a,wood:0xa06c3a,blue:0x3f75c6,blueD:0x2d5ba6};
export const SCULPT={
knight(P){
  const S='steel';
  // hips: armoured skirt + gold belt
  P.add('ell','hips',{p:[0,.02,0],s:[.15,.1,.125],col:C.steel,m:S,id:'pelvis'});
  P.add('cap','hips',{a:[0,.05,0],b:[0,-.11,0],r1:.14,r2:.165,col:C.steel,m:S,k:.02,id:'fauld'});
  P.add('tor','hips',{p:[0,.055,0],R:.148,r:.022,col:C.gold,m:'gold',k:.008});
  P.add('box','hips',{p:[0,.055,.165],s:[.03,.026,.014],rr:.008,col:C.gold,m:'gold',k:.005});
  // waist & breastplate
  P.add('cap','spine',{a:[0,-.02,0],b:[0,.12,0],r1:.125,r2:.15,col:C.steel2,m:'steel2',k:.02});
  P.add('ell','chest',{p:[0,.055,.01],s:[.2,.17,.155],col:C.steel,m:S,k:.03,id:'breast'});
  P.add('cap','chest',{a:[0,.14,0],b:[0,.2,0],r1:.09,r2:.07,col:C.steel2,m:'steel2',k:.02});
  // cape: four cloth panels that melt together
  for(let i=0;i<4;i++)P.add('box','cape'+i,{p:[0,-.075,0],s:[.17+i*.02,.085,.016],rr:.012,col:i%2?C.red:C.red,m:'cloth',k:.05,id:'cape'});
  P.add('ell','cape0',{p:[0,.01,.03],s:[.17,.05,.06],col:C.red2,m:'cloth',k:.03});
  // helmet (great helm, big chibi head)
  P.add('ell','neck',{p:[0,.03,0],s:[.07,.06,.07],col:C.steelD,m:'steel2'});
  P.add('cap','head',{a:[0,.05,0],b:[0,.2,0],r1:.19,r2:.205,col:C.steel,m:S,k:.03,id:'helm'});
  P.add('ell','head',{p:[0,.21,0],s:[.205,.17,.205],col:C.steel,m:S,k:.04,id:'helm'});
  P.add('tor','head',{p:[0,.215,0],R:.205,r:.016,col:C.gold,m:'gold',k:.006});
  P.sub('box','head',{p:[0,.175,.2],s:[.15,.016,.06],rr:.006,col:C.dark,k:.008});
  for(const k of[-1,1])for(let j=0;j<3;j++)P.sub('sph','head',{p:[k*.08,.08+j*.03,.2],r:.011,col:C.dark,k:.004});
  P.paint('box','head',{p:[0,.15,.2],s:[.022,.15,.06],col:C.gold,m:'gold'});
  P.paint('box','head',{p:[0,.215,.12],s:[.25,.016,.15],col:C.gold,m:'gold'});
  P.add('sph','head',{p:[0,.39,-.03],r:.045,col:C.gold,m:'gold',k:.02});
  // plume
  for(let i=0;i<3;i++){const r0=[.05,.075,.065][i],r1=[.075,.065,.012][i];
    P.add('cap','plume'+i,{a:[0,0,0],b:[0,.15,0],r1:r0,r2:r1,col:i===1?C.red2:C.red,m:'cloth',k:.04,id:'plume'});
    for(const k of[-1,1])P.add('cap','plume'+i,{a:[k*.02,.01,0],b:[k*.055,.13,-.02],r1:r0*.6,r2:r1*.5+.008,col:C.red,m:'cloth',k:.03,id:'plume'});}
  // arms
  for(const [s,k] of [['R',-1],['L',1]]){
    P.add('ell','sh'+s,{p:[k*.02,.025,0],s:[.115,.085,.11],rot:[0,0,k*.35],col:C.steel,m:S,k:.02,id:'paul'});
    P.add('ell','sh'+s,{p:[k*.045,-.035,0],s:[.1,.055,.095],rot:[0,0,k*.5],col:C.steel2,m:S,k:.01});
    P.paint('tor','sh'+s,{p:[k*.02,.0,0],R:.11,r:.014,rot:[0,0,k*.35],col:C.gold,m:'gold'});
    P.add('cap','sh'+s,{a:[0,-.02,0],b:[0,-.15,0],r1:.055,r2:.05,col:C.steel2,m:S,k:.02});
    P.add('sph','el'+s,{p:[0,0,-.01],r:.058,col:C.steel,m:S,k:.015});
    P.add('cap','el'+s,{a:[0,0,-.04],b:[0,.0,-.085],r1:.03,r2:.008,col:C.steel,m:S,k:.01});
    P.add('cap','el'+s,{a:[0,-.01,0],b:[0,-.14,0],r1:.052,r2:.046,col:C.steel,m:S,k:.02});
    P.add('tor','el'+s,{p:[0,-.125,0],R:.047,r:.013,col:C.gold,m:'gold',k:.005});
    P.add('box','wr'+s,{p:[0,-.04,.005],s:[.042,.045,.04],rr:.022,col:C.steelD,m:'steel2',k:.02});
    P.add('box','wr'+s,{p:[0,-.085,.018],s:[.038,.028,.042],rr:.016,col:C.steel2,m:S,k:.015});
    // legs
    P.add('cap','th'+s,{a:[0,0,0],b:[0,-.2,0],r1:.078,r2:.062,col:C.steel2,m:S,k:.03});
    P.add('sph','kn'+s,{p:[0,0,.015],r:.066,col:C.steel,m:S,k:.015});
    P.add('ell','kn'+s,{p:[k*.045,.0,.0],s:[.02,.055,.045],col:C.gold,m:'gold',k:.008});
    P.add('cap','kn'+s,{a:[0,-.01,0],b:[0,-.2,0],r1:.062,r2:.05,col:C.steel,m:S,k:.02});
    P.add('box','an'+s,{p:[0,-.025,.035],s:[.048,.034,.095],rr:.03,col:C.steelD,m:'steel2',k:.02});
    P.add('ell','an'+s,{p:[0,-.02,.1],s:[.042,.03,.05],col:C.steel,m:S,k:.02});
  }
  // sword
  const W={g:'sword'};
  P.add('cap','sword',{...W,a:[0,-.07,0],b:[0,.06,0],r1:.018,r2:.018,col:C.leather,m:'leather'});
  P.add('sph','sword',{...W,p:[0,-.085,0],r:.03,col:C.gold,m:'gold',k:.01});
  P.add('box','sword',{...W,p:[0,.07,0],s:[.105,.016,.024],rr:.012,col:C.gold,m:'gold',k:.01});
  P.add('tbox','sword',{...W,p:[0,.36,0],s:[.034,.28,.011],t:.2,rr:.004,col:0xeef2f6,m:'steel',k:.005});
  P.add('tbox','sword',{...W,p:[0,.68,0],s:[.0275,.045,.011],t:.95,rr:.004,col:0xeef2f6,m:'steel',k:.01});
  P.paint('box','sword',{...W,p:[0,.35,0],s:[.006,.24,.02],col:0xa9b2bc,m:'steel2'});
  // shield (Owen's lion shield art painted on its face)
  const SH={g:'shield'};
  P.add('heater','shield',{...SH,rot:[0,Math.PI/2,0],w:.36,h:.45,d:.018,rr:.012,col:C.steel2,m:S});
  P.add('heater','shield',{...SH,p:[.022,0,0],rot:[0,Math.PI/2,0],w:.32,h:.41,d:.012,rr:.008,col:0xb07a3a,m:'wood',k:.004,id:'shieldface'});
},
guard(P){
  const BL=0x3f74c0,BR=0x6b4a2e,LE=0x7a4f2a;
  P.add('ell','hips',{p:[0,0,0],s:[.125,.085,.11],col:BR,m:'cloth'});
  P.add('tor','hips',{p:[0,.04,0],R:.12,r:.02,col:C.leatherD,m:'leather',k:.006});P.add('box','hips',{p:[0,.04,.125],s:[.024,.022,.01],rr:.006,col:C.gold,m:'gold'});
  P.add('cap','spine',{a:[0,-.02,0],b:[0,.11,0],r1:.11,r2:.125,col:BL,m:'cloth',k:.02});
  P.add('ell','chest',{p:[0,.05,0],s:[.15,.13,.12],col:BL,m:'cloth',k:.03,id:'shirt'});
  P.add('ell','chest',{p:[0,.035,0],s:[.153,.115,.124],col:LE,m:'leather',k:.004});
  P.paint('box','chest',{p:[0,.03,.12],s:[.035,.14,.05],col:BL,m:'cloth'});
  P.add('cap','neck',{a:[0,-.03,0],b:[0,.05,0],r1:.05,r2:.05,col:C.skin,m:'skin'});
  P.add('sph','head',{p:[0,.12,.005],r:.155,col:C.skin,m:'skin',k:.02,id:'face'});
  P.add('ell','head',{p:[0,.05,.03],s:[.13,.08,.13],col:C.skin,m:'skin',k:.04,id:'face'});
  for(const k of[-1,1])P.add('ell','head',{p:[k*.152,.105,0],s:[.025,.04,.03],col:C.skin,m:'skin',k:.015});
  P.add('sph','head',{p:[0,.085,.158],r:.024,col:0xf4bf98,m:'skin',k:.012,id:'face'});
  P.add('hsph','head',{p:[0,.155,0],r:.178,col:C.steel,m:'steel',k:.004,id:'helm'});
  P.add('cyl','head',{p:[0,.158,0],h:.01,r:.235,rr:.008,col:C.steel2,m:'steel2',k:.005});
  P.add('sph','head',{p:[0,.335,0],r:.022,col:C.steel2,m:'steel',k:.02});
  for(const [s,k] of [['R',-1],['L',1]]){
    P.add('sph','sh'+s,{p:[0,0,0],r:.052,col:BL,m:'cloth',k:.02});
    P.add('cap','sh'+s,{a:[0,0,0],b:[0,-.13,0],r1:.044,r2:.038,col:BL,m:'cloth',k:.02});
    P.add('cap','el'+s,{a:[0,0,0],b:[0,-.11,0],r1:.04,r2:.036,col:LE,m:'leather',k:.02});
    P.add('ell','wr'+s,{p:[0,-.035,.005],s:[.04,.045,.04],col:C.leatherD,m:'leather',k:.02});
    P.add('cap','th'+s,{a:[0,0,0],b:[0,-.17,0],r1:.058,r2:.048,col:BR,m:'cloth',k:.03});
    P.add('cap','kn'+s,{a:[0,0,0],b:[0,-.07,0],r1:.047,r2:.044,col:BR,m:'cloth',k:.02});
    P.add('cap','kn'+s,{a:[0,-.07,0],b:[0,-.17,0],r1:.05,r2:.046,col:C.leatherD,m:'leather',k:.015});
    P.add('box','an'+s,{p:[0,-.022,.03],s:[.042,.028,.075],rr:.026,col:C.leatherD,m:'leather',k:.02});
  }
  const W={g:'sword'};
  P.add('cap','sword',{...W,a:[0,-.05,0],b:[0,.05,0],r1:.016,r2:.016,col:C.leather,m:'leather'});
  P.add('box','sword',{...W,p:[0,.06,0],s:[.07,.013,.02],rr:.01,col:C.steel2,m:'steel',k:.01});
  P.add('tbox','sword',{...W,p:[0,.2,0],s:[.026,.14,.01],t:.2,rr:.004,col:0xe8edf2,m:'steel'});
  P.add('tbox','sword',{...W,p:[0,.37,0],s:[.021,.035,.01],t:.95,rr:.004,col:0xe8edf2,m:'steel',k:.01});
  const SH={g:'shield'};
  P.add('cyl','shield',{...SH,rot:[0,0,Math.PI/2],h:.014,r:.17,rr:.01,col:0x9a6634,m:'wood',id:'roundshield'});
  P.add('tor','shield',{...SH,rot:[0,0,Math.PI/2],R:.168,r:.014,col:C.steel2,m:'steel',k:.004});
  P.add('ell','shield',{...SH,p:[.02,0,0],s:[.03,.05,.05],col:C.steel,m:'steel',k:.01});
  for(let i=-2;i<=2;i++)P.paint('box','shield',{...SH,p:[.02,0,i*.065],s:[.03,.2,.004],col:0x6e4422,m:'wood'});
},
goblin(P){
  const G=0x86b83e,G2=0x6a9a2e,GD=0x4f7a22,LE=0x6e4426,BAN=0x2c3e60;
  P.add('cap','hips',{a:[0,.04,0],b:[0,-.1,0],r1:.12,r2:.145,col:LE,m:'leather',id:'shorts'});
  for(let i=0;i<9;i++){const a=i/9*Math.PI*2;P.sub('sph','hips',{p:[Math.sin(a)*.145,-.13,Math.cos(a)*.145],r:.035,col:LE,k:.01});}
  P.add('tor','hips',{p:[0,.035,0],R:.125,r:.02,col:C.leatherD,m:'leather',k:.005});
  P.add('ell','hips',{p:[.12,-.01,.06],s:[.045,.05,.04],col:0x5a3a20,m:'leather',k:.01});
  P.add('cap','spine',{a:[0,-.02,0],b:[0,.1,0],r1:.1,r2:.11,col:G,m:'skin',k:.03});
  P.add('ell','chest',{p:[0,.05,0],s:[.135,.115,.105],col:G,m:'skin',k:.03});
  P.add('cap','chest',{a:[.11,.15,.075],b:[-.11,-.07,.1],r1:.017,r2:.017,col:LE,m:'leather',k:.004});
  P.add('cap','chest',{a:[.11,.15,-.07],b:[-.11,-.07,-.1],r1:.017,r2:.017,col:LE,m:'leather',k:.004});
  P.add('sph','chest',{p:[0,.04,.112],r:.018,col:0xb08a50,m:'gold',k:.004});
  P.add('cap','neck',{a:[0,-.03,0],b:[0,.05,0],r1:.048,r2:.05,col:G,m:'skin',k:.02});
  P.add('ell','head',{p:[0,.12,.02],s:[.17,.145,.155],col:G,m:'skin',k:.03,id:'face'});
  P.add('ell','head',{p:[0,.045,.07],s:[.125,.07,.1],col:G,m:'skin',k:.05,id:'face'});
  P.add('ell','head',{p:[0,.165,.13],s:[.135,.03,.035],col:GD,m:'skin',k:.02,id:'brow'});
  P.add('cap','head',{a:[0,.12,.15],b:[0,.045,.275],r1:.036,r2:.016,col:G2,m:'skin',k:.025,id:'nose'});
  P.add('hsph','head',{p:[0,.17,-.02],r:.172,rot:[-.35,0,0],col:BAN,m:'cloth',k:.004,id:'bandana'});
  P.add('sph','head',{p:[0,.2,-.17],r:.04,col:BAN,m:'cloth',k:.02});
  for(const s of['R','L']){P.add('ell','ear'+s,{p:[0,.085,0],s:[.06,.11,.018],col:G,m:'skin',k:.03});P.add('ell','ear'+s+'2',{p:[0,.06,0],s:[.04,.085,.015],col:G,m:'skin',k:.03});
    P.paint('ell','ear'+s,{p:[0,.1,.012],s:[.035,.08,.012],col:0xc98a6a,m:'skin'});}
  P.add('ell','tail0',{p:[0,-.05,0],s:[.03,.06,.01],col:BAN,m:'cloth',k:.02});P.add('ell','tail1',{p:[0,-.05,0],s:[.025,.06,.01],col:BAN,m:'cloth',k:.02});
  for(const [s,k] of [['R',-1],['L',1]]){
    P.add('sph','sh'+s,{r:.045,col:G,m:'skin',k:.02});
    P.add('cap','sh'+s,{a:[0,0,0],b:[0,-.16,0],r1:.037,r2:.031,col:G,m:'skin',k:.02});
    P.add('cap','el'+s,{a:[0,0,0],b:[0,-.15,0],r1:.033,r2:.028,col:G,m:'skin',k:.02});
    P.add('cap','el'+s,{a:[0,-.08,0],b:[0,-.13,0],r1:.036,r2:.034,col:LE,m:'leather',k:.004});
    P.add('ell','wr'+s,{p:[0,-.035,.005],s:[.042,.05,.04],col:G2,m:'skin',k:.02});
    P.add('cap','th'+s,{a:[0,0,0],b:[0,-.16,0],r1:.047,r2:.04,col:G,m:'skin',k:.03});
    P.add('cap','kn'+s,{a:[0,0,0],b:[0,-.17,0],r1:.039,r2:.033,col:G,m:'skin',k:.02});
    P.add('cap','kn'+s,{a:[0,-.04,0],b:[0,-.1,0],r1:.042,r2:.04,col:LE,m:'leather',k:.004});
    P.add('ell','an'+s,{p:[0,-.02,.05],s:[.05,.028,.1],col:G2,m:'skin',k:.025});
    for(let t=0;t<3;t++)P.add('sph','an'+s,{p:[(t-1)*.032,-.022,.14],r:.022,col:G2,m:'skin',k:.015});
  }
  const W={g:'sword'};
  P.add('cap','sword',{...W,a:[0,-.05,0],b:[0,.05,0],r1:.016,r2:.016,col:C.leatherD,m:'leather'});
  P.add('box','sword',{...W,p:[0,.06,0],s:[.05,.014,.02],rr:.01,col:0x6d6050,m:'steel2',k:.01});
  for(let i=0;i<4;i++)P.add('tbox','sword',{...W,p:[i*i*.006,.12+i*.09,0],rot:[0,0,-i*.12],s:[.032-i*.004,.05,.01],t:i===3?.9:.1,rr:.004,col:0xc4bcae,m:'steel2',k:.02});
},
girl(P){
  const HA=0x7a4a2a,HA2=0x5e3720,SH=0xf4c84e,OV=0x5c9a3c,OV2=0x467d2c,BO=0x7a4a24;
  P.add('cap','hips',{a:[0,.04,0],b:[0,-.08,0],r1:.11,r2:.125,col:OV,m:'cloth',id:'ov'});
  P.add('cap','spine',{a:[0,-.02,0],b:[0,.09,0],r1:.095,r2:.105,col:SH,m:'cloth',k:.02});
  P.add('ell','chest',{p:[0,.045,0],s:[.115,.1,.095],col:SH,m:'cloth',k:.03});
  P.add('box','chest',{p:[0,.01,.06],s:[.075,.075,.045],rr:.025,col:OV,m:'cloth',k:.006,id:'bib'});
  P.add('cap','spine',{a:[0,.1,.06],b:[0,-.03,.075],r1:.075,r2:.1,col:OV,m:'cloth',k:.01,id:'ov'});
  for(const k of[-1,1]){P.add('cap','chest',{a:[k*.055,.04,.09],b:[k*.07,.14,.0],r1:.016,r2:.016,col:OV2,m:'cloth',k:.004});P.add('sph','chest',{p:[k*.052,.045,.1],r:.013,col:0xf2d24a,m:'gold',k:.003});}
  P.paint('box','hips',{p:[-.06,-.03,.12],s:[.03,.03,.04],rot:[0,0,.2],col:0xe2803c,m:'cloth'});
  P.paint('box','hips',{p:[.07,-.06,.1],s:[.025,.028,.05],rot:[0,0,-.3],col:0xd0473f,m:'cloth'});
  P.paint('box','chest',{p:[.03,.01,.12],s:[.022,.02,.05],col:0x4a8fd2,m:'cloth'});
  P.add('cap','neck',{a:[0,-.03,0],b:[0,.05,0],r1:.04,r2:.042,col:C.skin,m:'skin'});
  // head: hair helmet with a face window, bob cut, bangs
  P.add('ell','head',{p:[0,.155,-.02],s:[.19,.18,.185],col:HA,m:'hair',k:.01,id:'hair'});
  P.sub('ell','head',{p:[0,.085,.15],s:[.15,.12,.11],k:.03});
  P.add('sph','head',{p:[0,.12,.02],r:.15,col:C.skin,m:'skin',k:.01,id:'face'});
  P.add('ell','head',{p:[0,.06,.045],s:[.125,.08,.12],col:C.skin,m:'skin',k:.04,id:'face'});
  P.add('ell','head',{p:[0,.225,.1],s:[.16,.055,.085],rot:[.3,0,0],col:HA,m:'hair',k:.03,id:'hair'});
  for(const k of[-1,1]){P.add('ell','head',{p:[k*.155,.07,-.01],s:[.06,.12,.085],col:HA,m:'hair',k:.04,id:'hair'});
    P.add('cap','head',{a:[k*.15,.06,.04],b:[k*.14,-.04,.05],r1:.03,r2:.02,col:HA2,m:'hair',k:.03,id:'hair'});}
  P.add('ell','hair0',{p:[0,-.05,0],s:[.15,.09,.07],col:HA,m:'hair',k:.04,id:'hair'});
  P.add('ell','hair1',{p:[0,-.05,0],s:[.14,.08,.06],col:HA2,m:'hair',k:.04,id:'hair'});
  P.add('ell','hair2',{p:[0,-.04,0],s:[.12,.06,.05],col:HA,m:'hair',k:.04,id:'hair'});
  for(const [s,k] of [['R',-1],['L',1]]){
    P.add('ell','sh'+s,{p:[0,-.02,0],s:[.05,.055,.05],col:SH,m:'cloth',k:.02});
    P.add('cap','sh'+s,{a:[0,-.04,0],b:[0,-.13,0],r1:.03,r2:.027,col:C.skin,m:'skin',k:.015});
    P.add('cap','el'+s,{a:[0,0,0],b:[0,-.1,0],r1:.027,r2:.024,col:C.skin,m:'skin',k:.015});
    P.add('sph','wr'+s,{p:[0,-.022,.005],r:.032,col:C.skin,m:'skin',k:.015});
    P.add('cap','th'+s,{a:[0,0,0],b:[0,-.15,0],r1:.05,r2:.043,col:OV,m:'cloth',k:.03});
    P.add('cap','kn'+s,{a:[0,0,0],b:[0,-.06,0],r1:.036,r2:.034,col:C.skin,m:'skin',k:.02});
    P.add('cap','kn'+s,{a:[0,-.06,0],b:[0,-.15,0],r1:.043,r2:.04,col:BO,m:'leather',k:.012});
    P.add('ell','an'+s,{p:[0,-.02,.03],s:[.042,.03,.075],col:BO,m:'leather',k:.02});
  }
  const W={g:'wand'};
  P.add('cap','wand',{...W,a:[0,-.03,0],b:[0,.24,0],r1:.012,r2:.01,col:0xa0703a,m:'wood'});
  P.add('sph','wand',{...W,p:[0,.27,0],r:.03,col:0xffd23a,m:'glow',k:.02});
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2;P.add('cap','wand',{...W,a:[0,.27,0],b:[Math.sin(a)*.075,.27+Math.cos(a)*.075,0],r1:.028,r2:.008,col:0xffd23a,m:'glow',k:.012});}
},
shark(P){
  const BL=0x3e7fd0,BL2=0x2c62b0,BE=0xeef2f5,TU=0x2f8f86,BR=0x7a4a24;
  P.add('cap','hips',{a:[0,.04,0],b:[0,-.07,0],r1:.11,r2:.12,col:TU,m:'cloth'});
  P.add('tor','hips',{p:[0,.03,0],R:.11,r:.017,col:BR,m:'leather',k:.005});
  P.add('cap','spine',{a:[0,-.02,0],b:[0,.09,0],r1:.1,r2:.11,col:BL,m:'cloth',k:.02});
  P.add('ell','chest',{p:[0,.045,0],s:[.12,.1,.1],col:BL,m:'cloth',k:.03});
  P.paint('ell','chest',{p:[0,.0,.07],s:[.07,.12,.06],col:BE,m:'cloth'});P.paint('ell','spine',{p:[0,.04,.08],s:[.06,.09,.05],col:BE,m:'cloth'});
  P.add('cap','chest',{a:[.1,.12,.08],b:[-.09,-.06,.1],r1:.012,r2:.012,col:BR,m:'leather',k:.003});
  P.add('cap','neck',{a:[0,-.03,0],b:[0,.05,0],r1:.042,r2:.044,col:BL,m:'cloth'});
  // shark hood with a face window, teeth, eyes and fins
  P.add('ell','head',{p:[0,.16,-.05],s:[.2,.2,.215],col:BL,m:'cloth',k:.02,id:'hood'});
  P.sub('ell','head',{p:[0,.1,.14],s:[.15,.135,.12],k:.02});
  P.add('sph','head',{p:[0,.1,.04],r:.125,col:C.skin,m:'skin',k:.005,id:'face'});
  P.add('ell','head',{p:[0,.19,.12],s:[.11,.035,.04],col:0x6a3a1a,m:'hair',k:.02,id:'hairb'});
  P.paint('ell','head',{p:[0,.02,-.04],s:[.22,.085,.24],col:BE,m:'cloth'});
  for(let i=0;i<14;i++){const a=(i/13-.5)*2.9;P.add('cap','head',{a:[Math.sin(a)*.148,.1+Math.cos(a)*.133,.125],b:[Math.sin(a)*.132,.1+Math.cos(a)*.119,.14],r1:.011,r2:.003,col:0xffffff,m:'eye',k:.003});}
  for(const k of[-1,1]){P.add('sph','head',{p:[k*.12,.27,.07],r:.036,col:0xffffff,m:'eye',k:.008});P.paint('sph','head',{p:[k*.126,.272,.1],r:.019,col:0x111111,m:'eye'});
    P.add('ell','head',{p:[k*.2,.06,-.04],s:[.015,.06,.045],rot:[0,0,-k*.9],col:BL2,m:'cloth',k:.02});}
  P.add('ell','head',{p:[0,.36,-.09],s:[.018,.1,.075],rot:[-.4,0,0],col:BL2,m:'cloth',k:.03});
  for(let i=0;i<3;i++)P.add('cap','tail'+i,{a:[0,0,0],b:[0,-.11,0],r1:[.06,.045,.03][i],r2:[.045,.03,.018][i],col:BL,m:'cloth',k:.03,id:'tail'});
  P.add('ell','tail2',{p:[0,-.12,0],s:[.07,.04,.012],col:BL2,m:'cloth',k:.02});
  for(const [s,k] of [['R',-1],['L',1]]){
    P.add('sph','sh'+s,{r:.045,col:BL,m:'cloth',k:.02});
    P.add('cap','sh'+s,{a:[0,0,0],b:[0,-.13,0],r1:.034,r2:.03,col:BL,m:'cloth',k:.02});
    P.add('cap','el'+s,{a:[0,0,0],b:[0,-.1,0],r1:.03,r2:.027,col:BL,m:'cloth',k:.02});
    P.add('ell','wr'+s,{p:[0,-.025,.005],s:[.036,.04,.036],col:BR,m:'leather',k:.02});
    P.add('cap','th'+s,{a:[0,0,0],b:[0,-.15,0],r1:.05,r2:.043,col:TU,m:'cloth',k:.03});
    P.add('cap','kn'+s,{a:[0,0,0],b:[0,-.16,0],r1:.042,r2:.04,col:BR,m:'leather',k:.02});
    P.add('ell','an'+s,{p:[0,-.02,.03],s:[.044,.03,.078],col:BR,m:'leather',k:.02});
  }
  const W={g:'sword'};
  P.add('cap','sword',{...W,a:[0,-.04,0],b:[0,.04,0],r1:.014,r2:.014,col:BR,m:'leather'});
  P.add('box','sword',{...W,p:[0,.05,0],s:[.05,.012,.018],rr:.009,col:0x3a6aa8,m:'steel',k:.01});
  P.add('tbox','sword',{...W,p:[0,.2,0],s:[.03,.15,.011],t:.15,rr:.005,col:0x8af0ff,m:'glow'});
  P.add('tbox','sword',{...W,p:[0,.38,0],s:[.0255,.035,.011],t:.95,rr:.005,col:0x8af0ff,m:'glow',k:.01});
},
octo(P){
  const T=0x2f7080,T2=0x3d8b98,S=0x5aa4ac;
  P.add('ell','body',{p:[0,.05,0],s:[.3,.2,.3],col:T,m:'wet'});
  P.add('ell','head',{p:[0,.36,-.05],s:[.33,.38,.34],col:T,m:'wet',k:.08,id:'mantle'});
  for(let i=0;i<16;i++){const a=hash(i)*6.28,b=hash(i+20)*1.1+.15,r=.025+hash(i+5)*.022;
    P.add('sph','head',{p:[Math.sin(a)*Math.cos(b)*.33,.36+Math.sin(b)*.37,Math.cos(a)*Math.cos(b)*.34-.05],r,col:S,m:'wet',k:.025});}
  for(const k of[-1,1]){P.add('sph','head',{p:[k*.13,.19,.26],r:.085,col:0xffe040,m:'glow',k:.015});
    P.paint('box','head',{p:[k*.13,.19,.34],s:[.016,.055,.04],col:0x111111,m:'eye'});
    P.add('ell','head',{p:[k*.13,.3,.28],s:[.085,.022,.035],rot:[0,0,k*.45],col:0x1f4f5a,m:'wet',k:.02});}
  P.add('tor','head',{p:[0,.44,-.05],R:.34,r:.035,rot:[-.22,0,0],col:0x5a6a3a,m:'cloth',k:.01});
  P.add('cyl','hat',{h:.05,r:.12,rr:.02,col:0xf2f2f2,m:'cloth'});P.add('tor','hat',{p:[0,-.035,0],R:.13,r:.025,col:0x3b5a8a,m:'cloth',k:.005});P.add('sph','hat',{p:[0,.06,0],r:.026,col:0x3b5a8a,m:'cloth',k:.01});
  for(let i=0;i<8;i++)for(let k=0;k<6;k++){const r1=.085-.011*k,r2=Math.max(.014,.085-.011*(k+1));
    P.add('cap','t'+i+'_'+k,{a:[0,0,0],b:[0,-.13,0],r1,r2,col:i%2?T:T2,m:'wet',k:.03,id:'tent'});
    if(k>0)P.paint('sph','t'+i+'_'+k,{p:[0,-.065,-r1*.85],r:r1*.45,col:S,m:'wet'});}
  P.add('tor','t2_5',{p:[0,-.12,.04],R:.06,r:.014,rot:[0,Math.PI/2,0],col:0xc9cfd6,m:'steel',k:.005});
},
crab(P){
  const RED=0xd63a24,RED2=0xa8261a,BEL=0xf3a872,ROCK=0x8f8b86;
  P.add('ell','body',{s:[.68,.33,.55],col:RED,m:'shell',id:'shell'});
  P.add('ell','body',{p:[0,-.09,.02],s:[.62,.2,.5],col:BEL,m:'shell',k:.05});
  for(let i=0;i<11;i++){const a=i/11*Math.PI*2;P.add('cap','body',{a:[Math.sin(a)*.6,.04,Math.cos(a)*.48],b:[Math.sin(a)*.72,.1,Math.cos(a)*.58],r1:.05,r2:.01,col:RED2,m:'shell',k:.03});}
  for(let i=0;i<10;i++){const a=hash(i+3)*6.28;P.add('sph','body',{p:[Math.sin(a)*.4,.24,Math.cos(a)*.3],r:.04+hash(i)*.03,col:RED2,m:'shell',k:.04});}
  P.sub('ell','mouth',{p:[0,0,.02],s:[.17,.05,.06],col:0x3a0c08,k:.02});
  for(let i=0;i<5;i++)P.add('cap','mouth',{a:[-.12+i*.06,.04,.0],b:[-.12+i*.06,.0,.02],r1:.018,r2:.004,col:0xfff6e0,m:'eye',k:.004});
  for(const [s,k] of [['R',-1],['L',1]]){
    P.add('cap','eye'+s,{a:[0,0,0],b:[0,.2,0],r1:.04,r2:.032,col:RED,m:'shell',k:.03});
    P.add('sph','eye'+s,{p:[0,.24,0],r:.08,col:0xffffff,m:'eye',k:.01});P.paint('sph','eye'+s,{p:[0,.24,.07],r:.04,col:0x111111,m:'eye'});
    P.add('ell','eye'+s,{p:[k*.02,.33,.03],s:[.08,.022,.03],rot:[0,0,k*.5],col:0x5a1008,m:'shell',k:.01});
    P.add('cap','arm'+s,{a:[0,0,0],b:[0,0,.34],r1:.09,r2:.08,col:RED,m:'shell',k:.04});
    P.add('cap','fore'+s,{a:[0,0,0],b:[0,0,.3],r1:.09,r2:.1,col:RED,m:'shell',k:.04});
    P.add('ell','claw'+s,{p:[0,.03,.13],s:[.16,.2,.24],col:RED,m:'shell',k:.05});
    P.add('cap','claw'+s,{a:[0,.08,.25],b:[0,.04,.52],r1:.09,r2:.02,col:RED,m:'shell',k:.04});
    P.add('cap','jaw'+s,{a:[0,0,.12],b:[0,-.02,.42],r1:.07,r2:.018,col:RED2,m:'shell',k:.03});
    for(let i=0;i<3;i++)P.add('cap','jaw'+s,{a:[0,.03,.2+i*.07],b:[0,.07,.21+i*.07],r1:.02,r2:.006,col:0xfff0d0,m:'eye',k:.005});
    for(let i=0;i<4;i++){P.add('cap','l'+s+i,{a:[0,0,0],b:[0,-.28,0],r1:.06,r2:.05,col:RED,m:'shell',k:.03});
      P.add('cap','l'+s+i+'k',{a:[0,0,0],b:[0,-.32,0],r1:.05,r2:.012,col:RED,m:'shell',k:.03});}
  }
  // lighthouse on rocks
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2;P.add('ell','house',{p:[Math.sin(a)*.3,.02+hash(i)*.05,Math.cos(a)*.26],s:[.17,.13,.15],col:ROCK,m:'rock',k:.05});}
  P.add('cap','house',{a:[0,.1,0],b:[0,1.02,0],r1:.16,r2:.115,col:0xf4f2ec,m:'cloth',k:.04,id:'tower'});
  for(let i=0;i<4;i++)P.paint('box','house',{p:[0,.22+i*.22,0],s:[.3,.055,.3],col:0xd03028,m:'cloth'});
  P.sub('box','house',{p:[0,.55,.13],s:[.03,.05,.05],rr:.02,col:0x2a3040,k:.01});
  P.add('cyl','house',{p:[0,1.04,0],h:.02,r:.165,rr:.01,col:0x2b2b2b,m:'steel2',k:.01});
  P.add('tor','house',{p:[0,1.11,0],R:.16,r:.01,col:0x2b2b2b,m:'steel2',k:.005});
  P.add('cyl','house',{p:[0,1.14,0],h:.07,r:.085,rr:.01,col:0xfff19a,m:'glow',k:.01});
  P.add('cap','house',{a:[0,1.2,0],b:[0,1.36,0],r1:.13,r2:.012,col:0xc02820,m:'cloth',k:.02});
  P.add('sph','house',{p:[0,1.38,0],r:.025,col:C.gold,m:'gold',k:.01});
  for(let i=0;i<6;i++){const a=i*1.1+.3;P.add('cap','house',{a:[Math.sin(a)*.32,.05,Math.cos(a)*.28],b:[Math.sin(a)*.42,.42,Math.cos(a)*.36],r1:.045,r2:.01,col:i%2?0x2f8a6a:0x3aa07a,m:'wet',k:.03});}
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2;P.add('cap','house',{a:[.05,.22,.27],b:[.05+Math.sin(a)*.09,.22+Math.cos(a)*.09,.28],r1:.03,r2:.01,col:0xf2c231,m:'shell',k:.015});}
},
};
function hash(i){const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x);}

// cell size (model units) per character and per hard part group
export const RES={knight:{body:.0128,sword:.0068,shield:.0095},guard:{body:.0165,sword:.0085,shield:.012},goblin:{body:.0175,sword:.009},
  girl:{body:.012,wand:.008},shark:{body:.012,sword:.008},octo:{body:.025},crab:{body:.024}};

// painted decals: projected along the bone's +Z (or n) onto the listed primitive ids. slot = quarter of a 1024 atlas
export const DECALS={
  knight:[{bone:'chest',p:[0,.04,.17],w:.34,h:.34,ids:['breast'],slot:0},{bone:'hips',p:[0,-.04,.17],w:.3,h:.24,ids:['fauld','pelvis'],slot:1},
          {bone:'shield',p:[.04,0,0],n:[1,0,0],up:[0,1,0],w:.33,h:.42,ids:['shieldface'],slot:2}],
  guard:[{bone:'head',p:[0,.1,.16],w:.26,h:.2,ids:['face'],slot:0}],
  goblin:[{bone:'head',p:[0,.1,.15],w:.32,h:.24,ids:['face','brow'],slot:0}],
  girl:[{bone:'head',p:[0,.1,.16],w:.26,h:.2,ids:['face'],slot:0}],
  shark:[{bone:'head',p:[0,.1,.15],w:.24,h:.19,ids:['face'],slot:0}],
};

// ---------------- TOWERS (static, world units, base on the stone pad at y=0) — after Owen's tower drawings ----------------
// pat: 1 stone bricks, 2 vertical boards, 3 thatch, 4 roof shingles, 5 deck planks, 6 big rough stones
const T={stone:0xb9b2a2,stone2:0x9c9584,stoneD:0x7f786a,wood:0x9a6638,woodD:0x6e4526,woodL:0xb88450,straw:0xd9b45a,roofR:0xa4502e,blue:0x3f7fd0,blueD:0x2c5fa8,
  purple:0x6e3fa0,purpleD:0x4d2a78,iron:0x3a3d42,bronze:0xc08a3a,red:0xc0392b,gold:0xe8b54a,dark:0x241a14,glowP:0xd08cff,glowB:0x7fe8ff};
const ring=(n,fn)=>{for(let i=0;i<n;i++)fn(i/n*Math.PI*2,i);};
function battlements(P,y,r,n,size,col,pat=1){ring(n,(a)=>P.add('box','root',{p:[Math.sin(a)*r,y,Math.cos(a)*r],rot:[0,a,0],s:size,rr:.06,col,m:'rock',pat,k:.05}));}
function squareBattlements(P,y,hx,hz,n,size,col){for(let i=0;i<n;i++){const t=-1+(2*i+1)/n;for(const [x,z] of [[t*hx,hz],[t*hx,-hz],[hx,t*hz],[-hx,t*hz]])P.add('box','root',{p:[x,y,z],s:size,rr:.06,col,m:'rock',pat:1,k:.04});}}
function flag(P,x,y,z,h,col){P.add('cap','root',{a:[x,y,z],b:[x,y+h,z],r1:.07,r2:.05,col:T.woodD,m:'wood',k:.02});P.add('box','root',{p:[x+.55,y+h-.4,z],s:[.5,.3,.03],rr:.02,col,m:'cloth',k:.02});
  P.add('sph','root',{p:[x,y+h+.08,z],r:.11,col:T.gold,m:'gold',k:.02});}
function door(P,x,y,z,w,h,rotY=0){const sx=Math.sin(rotY),cz=Math.cos(rotY);
  P.sub('box','root',{p:[x,y+h/2,z],rot:[0,rotY,0],s:[w,h/2,.35],rr:w*.45,col:T.dark,k:.04});
  P.add('box','root',{p:[x-sx*.2,y+h/2,z-cz*.2],rot:[0,rotY,0],s:[w,h/2,.2],rr:w*.45,col:T.woodD,m:'wood',pat:2,k:.0});
  P.paint('box','root',{p:[x-sx*.0,y+h*.55,z],rot:[0,rotY,0],s:[w*1.1,.05,.6],col:0x3b3330,m:'steel2'});
  P.paint('box','root',{p:[x-sx*.0,y+h*.25,z],rot:[0,rotY,0],s:[w*1.1,.05,.6],col:0x3b3330,m:'steel2'});}
function windowS(P,x,y,z,rotY,w=.22,h=.38,col=T.dark){P.sub('box','root',{p:[x,y,z],rot:[0,rotY,0],s:[w,h,.4],rr:w*.9,col,k:.03});}
function cannon(P,y,len,r,col,m){P.add('cap','root',{a:[0,y,-len*.35],b:[0,y+len*.28,len*.6],r1:r,r2:r*.82,col,m,k:.05});P.add('tor','root',{p:[0,y+len*.28,len*.6],rot:[1.15,0,0],R:r*.82,r:r*.22,col,m,k:.03});
  P.sub('cap','root',{a:[0,y+len*.2,len*.4],b:[0,y+len*.32,len*.75],r1:r*.55,r2:r*.55,col:T.dark,k:.02});P.add('sph','root',{p:[0,y-len*.03,-len*.42],r:r*.75,col,m,k:.04});}
SCULPT.tw_archer0=P=>{ // thatched wooden watchtower on stilts
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]]){P.add('cap','root',{a:[x*1.35,0,z*1.35],b:[x*1.05,5.1,z*1.05],r1:.26,r2:.2,col:T.wood,m:'wood',k:.05});
    P.add('cap','root',{a:[x*1.3,.6,z*1.3],b:[-x*1.15,3.8,z*1.15],r1:.1,r2:.1,col:T.woodD,m:'wood',k:.04});}
  for(const x of[-.45,.45])P.add('cap','root',{a:[x,0,1.9],b:[x,4.9,1.3],r1:.08,r2:.08,col:T.woodL,m:'wood',k:.02});
  for(let i=0;i<8;i++)P.add('cap','root',{a:[-.45,.5+i*.58,1.86-i*.07],b:[.45,.5+i*.58,1.86-i*.07],r1:.055,r2:.055,col:T.woodL,m:'wood',k:.02});
  P.add('box','root',{p:[0,5.25,0],s:[1.75,.16,1.75],rr:.08,col:T.woodD,m:'wood',pat:5,k:.04});
  P.add('box','root',{p:[0,6.05,0],s:[1.45,.85,1.45],rr:.12,col:T.wood,m:'wood',pat:2,k:.04});
  for(const a of[0,Math.PI/2,-Math.PI/2])windowS(P,Math.sin(a)*1.45,6.15,Math.cos(a)*1.45,a,.3,.32);
  P.add('cone','root',{p:[0,7.9,0],h:1.25,r1:2.3,r2:.12,rr:.06,col:T.straw,m:'cloth',pat:3,k:.1});
  P.add('tor','root',{p:[0,6.95,0],R:2.0,r:.16,col:0xc49a48,m:'cloth',pat:3,k:.1});
  ring(5,a=>P.add('ell','root',{p:[Math.sin(a)*1.6,.15,Math.cos(a)*1.6],s:[.4,.25,.35],col:T.stone2,m:'rock',k:.1}));
  flag(P,0,9.2,0,1.2,T.red);};
SCULPT.tw_archer1=P=>{ // stone base, timber tower, balcony, tiled roof
  P.add('box','root',{p:[0,.85,0],s:[1.65,.85,1.65],rr:.2,col:T.stone,m:'rock',pat:1,k:.05});
  P.add('box','root',{p:[0,3.4,0],s:[1.3,1.8,1.3],rr:.1,col:0xd8c9a8,m:'cloth',k:.04});
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])P.add('cap','root',{a:[x*1.3,1.6,z*1.3],b:[x*1.3,5.3,z*1.3],r1:.16,r2:.16,col:T.woodD,m:'wood',k:.03});
  for(const a of[0,Math.PI/2,Math.PI,-Math.PI/2]){P.paint('box','root',{p:[Math.sin(a)*1.32,3.4,Math.cos(a)*1.32],rot:[0,a,.75],s:[.09,1.9,.1],col:T.woodD,m:'wood'});
    P.paint('box','root',{p:[Math.sin(a)*1.32,3.4,Math.cos(a)*1.32],rot:[0,a,-.75],s:[.09,1.9,.1],col:T.woodD,m:'wood'});}
  door(P,0,1.7,1.3,.4,1.1);
  P.add('box','root',{p:[0,5.4,0],s:[1.85,.14,1.85],rr:.06,col:T.woodD,m:'wood',pat:5,k:.03});
  ring(12,a=>P.add('cap','root',{a:[Math.sin(a)*1.75,5.4,Math.cos(a)*1.75],b:[Math.sin(a)*1.75,6.0,Math.cos(a)*1.75],r1:.06,r2:.06,col:T.wood,m:'wood',k:.02}));
  P.add('box','root',{p:[0,6.0,0],s:[1.85,.06,1.85],rr:.05,col:T.wood,m:'wood',k:.02});P.sub('box','root',{p:[0,6.0,0],s:[1.7,.3,1.7],k:.01});
  P.add('box','root',{p:[0,6.25,0],s:[1.15,.9,1.15],rr:.1,col:T.wood,m:'wood',pat:2,k:.04});
  for(const a of[0,Math.PI/2,-Math.PI/2])windowS(P,Math.sin(a)*1.15,6.35,Math.cos(a)*1.15,a,.25,.35);
  P.add('tbox','root',{p:[0,8.3,0],s:[1.75,1.3,1.75],t:.97,tz:true,rr:.08,col:T.roofR,m:'cloth',pat:4,k:.06});
  flag(P,0,9.5,0,1.3,T.red);};
SCULPT.tw_archer2=P=>{ // stone keep with wooden hoarding, battlements and banners
  P.add('box','root',{p:[0,2.3,0],s:[1.8,2.3,1.8],rr:.2,col:T.stone,m:'rock',pat:1,k:.06});
  P.add('box','root',{p:[0,.45,0],s:[2.05,.45,2.05],rr:.2,col:T.stone2,m:'rock',pat:6,k:.08});
  door(P,0,.6,1.8,.5,1.4);
  for(const a of[Math.PI/2,-Math.PI/2,Math.PI])windowS(P,Math.sin(a)*1.8,3,Math.cos(a)*1.8,a,.18,.45);
  P.add('box','root',{p:[0,5.4,0],s:[2.15,.85,2.15],rr:.1,col:T.wood,m:'wood',pat:2,k:.05});
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])P.add('cap','root',{a:[x*1.7,4.4,z*1.7],b:[x*2.1,4.8,z*2.1],r1:.12,r2:.12,col:T.woodD,m:'wood',k:.04});
  for(const a of[0,Math.PI/2,Math.PI,-Math.PI/2])for(const o of[-.9,0,.9])windowS(P,Math.sin(a)*2.15+Math.cos(a)*o,5.5,Math.cos(a)*2.15-Math.sin(a)*o,a,.14,.28);
  P.add('tbox','root',{p:[0,7.1,0],s:[2.3,.9,2.3],t:.85,tz:true,rr:.08,col:T.roofR,m:'cloth',pat:4,k:.06});
  P.add('box','root',{p:[0,8.3,0],s:[.6,.4,.6],rr:.08,col:T.wood,m:'wood',pat:2,k:.04});P.add('cone','root',{p:[0,9.1,0],h:.5,r1:.8,r2:.04,col:T.roofR,m:'cloth',pat:4,k:.06});
  for(const x of[-1.1,1.1]){P.add('box','root',{p:[x,3.3,1.86],s:[.32,.75,.04],rr:.03,col:T.red,m:'cloth',k:.02});P.paint('box','root',{p:[x,3.3,1.9],s:[.1,.4,.1],col:T.gold,m:'gold'});}
  flag(P,0,9.5,0,1.2,T.red);};
SCULPT.tw_barracks0=P=>{ // round stone tower with crenellations, blue shield and flag
  P.add('cyl','root',{p:[0,2.35,0],h:2.35,r:1.85,rr:.15,col:T.stone,m:'rock',pat:1});
  P.add('cyl','root',{p:[0,.3,0],h:.3,r:2.05,rr:.15,col:T.stone2,m:'rock',pat:6,k:.08});
  P.add('cyl','root',{p:[0,4.75,0],h:.22,r:2.02,rr:.08,col:T.stone2,m:'rock',pat:1,k:.06});
  battlements(P,5.25,1.85,10,[.36,.33,.28],T.stone);P.sub('cyl','root',{p:[0,5.3,0],h:.6,r:1.5,rr:.05,k:.04});
  door(P,0,.5,1.8,.55,1.6);windowS(P,-1.3,3.2,1.3,-Math.PI/4,.15,.38);windowS(P,1.3,3.2,1.3,Math.PI/4,.15,.38);
  P.add('heater','root',{p:[0,3.1,1.86],w:.95,h:1.15,d:.07,rr:.04,col:T.blue,m:'cloth',k:.03});P.paint('box','root',{p:[0,3.25,1.95],s:[.08,.4,.1],col:0xf0f0f0,m:'steel'});P.paint('box','root',{p:[0,3.35,1.95],s:[.3,.07,.1],col:0xf0f0f0,m:'steel'});
  flag(P,0,4.9,0,2.4,T.blue);};
SCULPT.tw_barracks1=P=>{ // square castle with two blue-roofed turrets
  P.add('box','root',{p:[0,2.0,0],s:[1.7,2.0,1.5],rr:.15,col:T.stone,m:'rock',pat:1});
  P.add('box','root',{p:[0,.35,0],s:[2.1,.35,1.85],rr:.15,col:T.stone2,m:'rock',pat:6,k:.08});
  squareBattlements(P,4.25,1.6,1.4,3,[.3,.3,.25],T.stone);
  for(const x of[-1.7,1.7]){P.add('cyl','root',{p:[x,2.9,-.2],h:2.9,r:.78,rr:.1,col:T.stone,m:'rock',pat:1,k:.06});
    P.add('cap','root',{a:[x,5.7,-.2],b:[x,7.9,-.2],r1:1.02,r2:.05,col:T.blue,m:'cloth',pat:4,k:.06});windowS(P,x,4.4,.55,0,.14,.3);flag(P,x,7.8,-.2,.9,T.blue);}
  door(P,0,.6,1.5,.6,1.6);
  P.add('heater','root',{p:[0,3.05,1.55],w:.85,h:1.0,d:.07,rr:.04,col:T.blue,m:'cloth',k:.03});
  for(const x of[-.95,.95]){P.add('box','root',{p:[x,2.6,1.53],s:[.24,.6,.04],rr:.03,col:T.blue,m:'cloth',k:.02});}};
SCULPT.tw_barracks2=P=>{ // big castle: four turrets, keep, gate
  P.add('box','root',{p:[0,2.2,0],s:[1.9,2.2,1.7],rr:.15,col:T.stone,m:'rock',pat:1});
  P.add('box','root',{p:[0,.35,0],s:[2.3,.35,2.1],rr:.15,col:T.stone2,m:'rock',pat:6,k:.08});
  squareBattlements(P,4.6,1.8,1.6,3,[.3,.3,.25],T.stone);
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]]){P.add('cyl','root',{p:[x*1.9,2.8,z*1.7],h:2.8,r:.62,rr:.08,col:T.stone,m:'rock',pat:1,k:.06});
    P.add('cap','root',{a:[x*1.9,5.5,z*1.7],b:[x*1.9,7.3,z*1.7],r1:.82,r2:.04,col:T.blue,m:'cloth',pat:4,k:.06});}
  P.add('box','root',{p:[0,5.5,-.3],s:[.9,1.0,.8],rr:.1,col:T.stone,m:'rock',pat:1,k:.06});P.add('cap','root',{a:[0,6.4,-.3],b:[0,8.9,-.3],r1:1.1,r2:.05,col:T.blueD,m:'cloth',pat:4,k:.06});
  flag(P,0,8.8,-.3,1.2,T.blue);
  door(P,0,.6,1.7,.75,1.9);for(let i=-2;i<=2;i++)P.paint('box','root',{p:[i*.25,1.5,1.75],s:[.035,1,.3],col:T.iron,m:'steel2'});for(let j=0;j<4;j++)P.paint('box','root',{p:[0,.9+j*.4,1.75],s:[.7,.035,.3],col:T.iron,m:'steel2'});
  P.add('heater','root',{p:[0,3.6,1.75],w:.85,h:1.0,d:.07,rr:.04,col:T.blue,m:'cloth',k:.03});
  for(const x of[-1.05,1.05])P.add('box','root',{p:[x,2.9,1.73],s:[.26,.7,.04],rr:.03,col:T.blue,m:'cloth',k:.02});};
SCULPT.tw_mage0=P=>{ // slim stone tower with a purple wizard-hat roof
  P.add('cyl','root',{p:[0,2.9,0],h:2.9,r:1.15,rr:.12,col:T.stone,m:'rock',pat:1});
  P.add('cyl','root',{p:[0,.3,0],h:.3,r:1.45,rr:.12,col:T.stone2,m:'rock',pat:6,k:.08});
  door(P,0,.5,1.12,.42,1.3);windowS(P,0,3.8,1.12,0,.22,.35,0x6a3aa0);
  P.add('tor','root',{p:[0,5.75,0],R:1.55,r:.2,col:T.purpleD,m:'cloth',k:.05});
  P.add('cap','root',{a:[0,5.75,0],b:[.25,8.4,0],r1:1.5,r2:.25,col:T.purple,m:'cloth',k:.1});
  P.add('cap','root',{a:[.25,8.3,0],b:[.9,9.0,.1],r1:.27,r2:.05,col:T.purple,m:'cloth',k:.15});
  P.add('sph','root',{p:[.92,9.03,.1],r:.12,col:T.gold,m:'gold',k:.03});
  P.paint('tor','root',{p:[0,6.25,0],R:1.3,r:.13,col:T.gold,m:'gold'});};
SCULPT.tw_mage1=P=>{ // taller tower, balcony, starry hat, floating crystals
  P.add('cyl','root',{p:[0,3.4,0],h:3.4,r:1.05,rr:.12,col:T.stone,m:'rock',pat:1});
  P.add('cyl','root',{p:[0,.35,0],h:.35,r:1.4,rr:.12,col:T.stone2,m:'rock',pat:6,k:.08});
  door(P,0,.55,1.03,.4,1.3);
  P.add('cyl','root',{p:[0,4.4,0],h:.1,r:1.55,rr:.05,col:T.woodD,m:'wood',pat:5,k:.05});ring(14,a=>P.add('cap','root',{a:[Math.sin(a)*1.48,4.4,Math.cos(a)*1.48],b:[Math.sin(a)*1.48,4.95,Math.cos(a)*1.48],r1:.05,r2:.05,col:T.wood,m:'wood',k:.02}));
  P.add('tor','root',{p:[0,4.95,0],R:1.48,r:.05,col:T.wood,m:'wood',k:.02});
  windowS(P,0,5.4,1.03,0,.25,.4,0xb070ff);windowS(P,1.03,5.4,0,Math.PI/2,.2,.35,0xb070ff);
  P.add('tor','root',{p:[0,6.75,0],R:1.45,r:.2,col:0x3f4fa8,m:'cloth',k:.05});
  P.add('cap','root',{a:[0,6.75,0],b:[-.2,9.4,0],r1:1.45,r2:.22,col:0x4a5cc0,m:'cloth',k:.1});P.add('cap','root',{a:[-.2,9.3,0],b:[-.85,10,.1],r1:.24,r2:.05,col:0x4a5cc0,m:'cloth',k:.15});
  for(let i=0;i<7;i++){const a=hash(i+40)*6.28,y=7.1+hash(i+50)*1.8,r=1.25-(y-6.8)*.4;P.paint('sph','root',{p:[Math.sin(a)*r,y,Math.cos(a)*r],r:.14,col:T.gold,m:'gold'});}
  for(const a of[.8,2.9,4.8])P.add('ell','root',{p:[Math.sin(a)*1.9,6.0,Math.cos(a)*1.9],s:[.14,.32,.14],col:T.glowB,m:'glow',g:'crystal'+a});};
SCULPT.tw_mage2=P=>{ // purple gothic tower with spires and a big floating crystal
  P.add('cyl','root',{p:[0,3.4,0],h:3.4,r:1.25,rr:.12,col:0x8a7aa0,m:'rock',pat:1});
  P.add('cyl','root',{p:[0,.4,0],h:.4,r:1.75,rr:.12,col:0x6e5f86,m:'rock',pat:6,k:.08});
  for(const a of[.6,2.6,4.6]){const x=Math.sin(a)*1.45,z=Math.cos(a)*1.45;P.add('cyl','root',{p:[x,2.6,z],h:2.6,r:.45,rr:.06,col:0x8a7aa0,m:'rock',pat:1,k:.08});
    P.add('cap','root',{a:[x,5.1,z],b:[x,6.9,z],r1:.58,r2:.03,col:T.purpleD,m:'cloth',pat:4,k:.05});}
  door(P,0,.8,1.22,.45,1.5);windowS(P,0,4.6,1.22,0,.28,.55,0xb070ff);
  P.add('cyl','root',{p:[0,6.9,0],h:.12,r:1.5,rr:.06,col:0x6e5f86,m:'rock',k:.05});battlements(P,7.25,1.35,8,[.24,.26,.2],0x8a7aa0);
  P.add('cap','root',{a:[0,6.9,0],b:[0,8.6,0],r1:.9,r2:.25,col:T.purple,m:'cloth',pat:4,k:.08});
  P.add('ell','root',{p:[0,9.8,0],s:[.45,.9,.45],col:0xe0a0ff,m:'glow',g:'crystal'});
  for(const x of[-.75,.75])P.add('box','root',{p:[x,3.0,1.25],s:[.22,.8,.04],rr:.03,col:T.purpleD,m:'cloth',k:.02});};
SCULPT.tw_artillery0=P=>{ // round stone wall with a wooden cannon and cannonballs
  P.add('cyl','root',{p:[0,.75,0],h:.75,r:2.25,rr:.2,col:T.stone,m:'rock',pat:6});P.sub('cyl','root',{p:[0,1.2,0],h:.8,r:1.75,rr:.1,k:.06});
  P.add('cyl','root',{p:[0,.85,0],h:.08,r:1.8,rr:.04,col:T.woodD,m:'wood',pat:5,k:.02});
  P.add('box','root',{p:[0,1.25,0],s:[.55,.32,.85],rr:.06,col:T.wood,m:'wood',pat:5,k:.03});
  for(const x of[-.62,.62])for(const z of[-.5,.55])P.add('cyl','root',{p:[x,1.15,z],rot:[0,0,Math.PI/2],h:.07,r:.33,rr:.03,col:T.woodD,m:'wood',k:.02});
  cannon(P,1.75,2.2,.38,T.iron,'steel2');
  ring(6,(a,i)=>P.add('sph','root',{p:[1.0+Math.sin(a)*.25,1.1+(i>4?.25:0),-.9+Math.cos(a)*.25],r:.2,col:0x2a2a2e,m:'steel2',k:.01}));};
SCULPT.tw_artillery1=P=>{ // square stone base, wooden deck, bigger cannon, powder barrels
  P.add('box','root',{p:[0,1.1,0],s:[1.95,1.1,1.95],rr:.18,col:T.stone,m:'rock',pat:1});
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])P.add('cap','root',{a:[x*1.9,0,z*1.9],b:[x*1.9,2.3,z*1.9],r1:.18,r2:.16,col:T.woodD,m:'wood',k:.04});
  P.add('box','root',{p:[0,2.35,0],s:[2.1,.16,2.1],rr:.06,col:T.wood,m:'wood',pat:5,k:.04});
  P.add('box','root',{p:[0,2.75,0],s:[.6,.3,.9],rr:.06,col:T.wood,m:'wood',pat:5,k:.03});
  for(const x of[-.68,.68])for(const z of[-.55,.6])P.add('cyl','root',{p:[x,2.7,z],rot:[0,0,Math.PI/2],h:.07,r:.36,rr:.03,col:T.woodD,m:'wood',k:.02});
  cannon(P,3.3,2.6,.45,T.iron,'steel2');
  for(const [x,z] of [[1.4,-1.3],[-1.45,-1.25]]){P.add('cyl','root',{p:[x,2.85,z],h:.35,r:.3,rr:.1,col:T.wood,m:'wood',pat:2,k:.02});P.paint('tor','root',{p:[x,2.85,z],R:.31,r:.04,col:T.iron,m:'steel2'});}
  for(const x of[-1.2,1.2])P.add('box','root',{p:[x,1.3,1.97],s:[.25,.55,.04],rr:.03,col:T.red,m:'cloth',k:.02});};
SCULPT.tw_artillery2=P=>{ // armoured fortress block with a big bronze cannon
  P.add('box','root',{p:[0,1.5,0],s:[2.1,1.5,2.1],rr:.2,col:T.stone2,m:'rock',pat:1});
  P.add('box','root',{p:[0,3.05,0],s:[2.2,.15,2.2],rr:.08,col:T.iron,m:'steel2',k:.04});
  squareBattlements(P,3.55,1.95,1.95,3,[.33,.38,.28],T.stone);
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])P.add('cap','root',{a:[x*2.15,3.2,z*2.15],b:[x*2.6,3.9,z*2.6],r1:.16,r2:.02,col:T.iron,m:'steel',k:.03});
  P.add('cyl','root',{p:[0,3.45,0],h:.25,r:1.1,rr:.08,col:T.iron,m:'steel2',k:.04});
  P.add('box','root',{p:[0,4.0,0],s:[.7,.35,1.0],rr:.08,col:T.iron,m:'steel2',k:.03});
  cannon(P,4.6,3.0,.55,T.bronze,'gold');
  door(P,0,.5,2.08,.55,1.3);for(const x of[-1.2,1.2]){windowS(P,x,1.9,2.08,0,.12,.28);P.paint('box','root',{p:[x,1.0,2.12],s:[.35,.06,.1],col:T.gold,m:'gold'});}};
for(const k of Object.keys(SCULPT))if(k.startsWith('tw_')){BONES[k]=R=>R.bone('root',null,0,0,0);RES[k]={body:.075};}
for(const k of Object.keys(SCULPT))if(k.startsWith('tw_mage'))RES[k].crystal=RES[k]['crystal.8']=RES[k]['crystal2.9']=RES[k]['crystal4.8']=.05;

// triangle budgets after decimation
export const TRIS={knight:{body:16000,sword:1200,shield:1600},guard:{body:6500,sword:700,shield:1000},goblin:{body:6000,sword:700},girl:{body:11000,wand:900},shark:{body:11000,sword:900},
  octo:{body:7000},crab:{body:16000}};
for(const k of Object.keys(SCULPT))if(k.startsWith('tw_'))TRIS[k]={body:9000};
