// @ts-nocheck
// Hand-painted decal atlases (1024², four 512² slots): faces, the knight's tabard, and Owen's lion shield art.
const S=512;
function slot(g,i,fn){g.save();g.translate((i%2)*S,Math.floor(i/2)*S);g.beginPath();g.rect(0,0,S,S);g.clip();fn(g);g.restore();}
// decal rects are not square; draw in a unit box (0..1, y down) stretched to the slot, and pass the rect's aspect so circles stay round
function unit(g,fn,aspect){g.save();g.scale(S,S);fn(g,aspect);g.restore();}
function eye(g,x,y,rx,ry,iris,{lid=0,glint=true,lash=false,aspect=1}={}){
  g.save();g.translate(x,y);g.scale(1/aspect,1);
  g.fillStyle='#fff';g.beginPath();g.ellipse(0,0,rx*1.05,ry,0,0,7);g.fill();
  const gr=g.createRadialGradient(0,ry*.15,0,0,0,rx*.9);gr.addColorStop(0,iris[1]);gr.addColorStop(1,iris[0]);
  g.fillStyle=gr;g.beginPath();g.ellipse(0,ry*.08,rx*.8,ry*.86,0,0,7);g.fill();
  g.fillStyle='#120a06';g.beginPath();g.ellipse(0,ry*.12,rx*.42,ry*.48,0,0,7);g.fill();
  if(glint){g.fillStyle='#fff';g.beginPath();g.ellipse(-rx*.32,-ry*.32,rx*.26,ry*.24,0,0,7);g.fill();g.beginPath();g.ellipse(rx*.3,ry*.35,rx*.12,ry*.11,0,0,7);g.fill();}
  g.strokeStyle='#2a160c';g.lineWidth=ry*.14;g.beginPath();g.ellipse(0,0,rx*1.05,ry,0,Math.PI*1.08,Math.PI*1.92);g.stroke();
  if(lash){g.lineWidth=ry*.1;for(const s of[-1,1]){g.beginPath();g.moveTo(s*rx*.95,-ry*.55);g.lineTo(s*rx*1.35,-ry*.85);g.stroke();}}
  if(lid){g.fillStyle=lid;g.beginPath();g.ellipse(0,-ry*.55,rx*1.15,ry*.6,0,Math.PI,0);g.fill();}
  g.restore();}
function blush(g,x,y,r,aspect){g.save();g.translate(x,y);g.scale(1/aspect,1);const gr=g.createRadialGradient(0,0,0,0,0,r);gr.addColorStop(0,'rgba(240,120,120,.55)');gr.addColorStop(1,'rgba(240,120,120,0)');g.fillStyle=gr;g.beginPath();g.arc(0,0,r,0,7);g.fill();g.restore();}
const FACES={
  girl(g,a){ // 小安: big brown eyes, lashes, rosy cheeks, open smile
    eye(g,.31,.52,.085,.13,['#5a3216','#b0763c'],{lash:true,aspect:a});eye(g,.69,.52,.085,.13,['#5a3216','#b0763c'],{lash:true,aspect:a});
    g.strokeStyle='#6b3a1c';g.lineWidth=.018;g.lineCap='round';for(const s of[-1,1]){g.beginPath();g.moveTo(.5+s*.12,.3);g.quadraticCurveTo(.5+s*.19,.26,.5+s*.26,.31);g.stroke();}
    blush(g,.2,.72,.09,a);blush(g,.8,.72,.09,a);
    g.fillStyle='#8a2a22';g.beginPath();g.moveTo(.43,.78);g.quadraticCurveTo(.5,.92,.57,.78);g.closePath();g.fill();g.fillStyle='#f08a8a';g.beginPath();g.ellipse(.5,.85,.035,.02,0,0,7);g.fill();},
  shark(g,a){ // 小澈: brave smile
    eye(g,.31,.55,.08,.12,['#3a2214','#8a5a30'],{aspect:a});eye(g,.69,.55,.08,.12,['#3a2214','#8a5a30'],{aspect:a});
    g.strokeStyle='#4a2a14';g.lineWidth=.022;g.lineCap='round';g.beginPath();g.moveTo(.2,.33);g.lineTo(.4,.37);g.stroke();g.beginPath();g.moveTo(.8,.33);g.lineTo(.6,.37);g.stroke();
    blush(g,.2,.74,.08,a);blush(g,.8,.74,.08,a);
    g.fillStyle='#7a2420';g.beginPath();g.moveTo(.4,.79);g.quadraticCurveTo(.5,.95,.6,.79);g.closePath();g.fill();g.fillStyle='#fff';g.fillRect(.43,.79,.14,.025);},
  guard(g,a){ // soldier: serious little face
    eye(g,.32,.52,.06,.1,['#2a1a10','#6a4a2a'],{aspect:a});eye(g,.68,.52,.06,.1,['#2a1a10','#6a4a2a'],{aspect:a});
    g.strokeStyle='#4a2c18';g.lineWidth=.03;g.lineCap='round';g.beginPath();g.moveTo(.2,.34);g.lineTo(.42,.38);g.stroke();g.beginPath();g.moveTo(.8,.34);g.lineTo(.58,.38);g.stroke();
    g.strokeStyle='#8a3a2a';g.lineWidth=.02;g.beginPath();g.moveTo(.44,.84);g.quadraticCurveTo(.5,.82,.56,.84);g.stroke();},
  goblin(g,a){ // goblin pirate: yellow eyes with red pupils, angry brows, toothy grin
    for(const x of[.3,.7]){g.save();g.translate(x,.42);g.scale(1/a,1);g.fillStyle='#fff15a';g.beginPath();g.ellipse(0,0,.075,.085,0,0,7);g.fill();
      g.fillStyle='#c0201a';g.beginPath();g.ellipse(0,.01,.035,.05,0,0,7);g.fill();g.fillStyle='#1a0505';g.beginPath();g.ellipse(0,.01,.015,.035,0,0,7);g.fill();
      g.fillStyle='#fff';g.beginPath();g.arc(-.02,-.025,.012,0,7);g.fill();g.strokeStyle='#2a3a10';g.lineWidth=.016;g.beginPath();g.ellipse(0,0,.075,.085,0,0,7);g.stroke();g.restore();}
    g.fillStyle='#3a4a14';for(const s of[-1,1]){g.beginPath();g.moveTo(.5+s*.05,.36);g.lineTo(.5+s*.27,.24);g.lineTo(.5+s*.28,.3);g.lineTo(.5+s*.06,.42);g.closePath();g.fill();}
    g.fillStyle='#3a0c08';g.beginPath();g.moveTo(.22,.78);g.quadraticCurveTo(.5,.98,.78,.78);g.quadraticCurveTo(.5,.86,.22,.78);g.fill();
    g.fillStyle='#fff6dc';for(let i=0;i<6;i++){const x=.3+i*.08;g.beginPath();g.moveTo(x,.8+Math.abs(i-2.5)*-.008);g.lineTo(x+.035,.8);g.lineTo(x+.018,.86);g.closePath();g.fill();}},
};
function tabardTop(g){ // white tabard with a red cross and gold trim (knight)
  g.fillStyle='#f4efe2';g.beginPath();g.roundRect(.18,.02,.64,1.2,.06);g.fill();
  g.fillStyle='#c8302a';g.fillRect(.43,.06,.14,1);g.fillRect(.22,.34,.56,.13);
  g.strokeStyle='#e0b04a';g.lineWidth=.03;g.beginPath();g.roundRect(.18,.02,.64,1.2,.06);g.stroke();}
function tabardBottom(g){g.fillStyle='#f4efe2';g.beginPath();g.moveTo(.22,-.1);g.lineTo(.78,-.1);g.lineTo(.74,.9);g.lineTo(.5,.98);g.lineTo(.26,.9);g.closePath();g.fill();
  g.fillStyle='#c8302a';g.fillRect(.44,-.1,.12,1.05);g.strokeStyle='#e0b04a';g.lineWidth=.03;g.beginPath();g.moveTo(.22,-.1);g.lineTo(.26,.9);g.lineTo(.5,.98);g.lineTo(.74,.9);g.lineTo(.78,-.1);g.stroke();}
export function drawDecals(type,images={}){
  const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');
  if(type==='knight'){slot(g,0,g=>unit(g,tabardTop));slot(g,1,g=>unit(g,tabardBottom));
    if(images.shield){const im=images.shield,cr=images.shieldCrop;slot(g,2,g=>{g.drawImage(im,cr[0],cr[1],cr[2],cr[3],-20,-14,S+40,S+28);});}
    return c;}
  if(FACES[type]){const asp={girl:.26/.2,shark:.24/.19,guard:.26/.2,goblin:.32/.24}[type];slot(g,0,g=>unit(g,(g)=>FACES[type](g,asp)));return c;}
  return null;
}
