import {patrolRigs,patrolSeal,patrolProw} from './admiral-art.js';
import {firstAdmiral} from './prize-fleet.js';
import * as T from '../stonefall/three.module.js';
import {privateGeometry} from './fleet-hulls.js'
import {colorsAt} from './colors.js';
import {updateBilge} from './bilge.js';
import {jaggedRim,throughTimber,tornPlanks} from './splinter.js';
import {quarter,sheer,stem} from './carving.js';
import {deckGuns} from './mounts.js';
import {scenery,broken,sceneryKey} from './scenery.js';

// Ship space, metres. Bow is -Z. The shape is shared by the walls, flooring,
// damage, walking and gun positions so the beam narrows towards the bow.
const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos, min=Math.min, max=Math.max;
// Each rig lists mast position and sail cut. A square course is S, a gaff
// mainsail G, a lateen L, and a battened fan F. Keep a clear launch beside
// the stair hatch on all hulls, including older voyages with narrower beams.
const designs=[
  // mast positions, rig, height, spread, bow fullness, transom taper, strake, canvas
  [[-.135],             'G',1.13,1,   2.9,.53,0x9e5932,0xffefd2],
  [[-.15],              'F',.76, 1.2, 5.6,.12,0x424658,0xe5ac73],
  [[-.071],             'G',1.24,1,   3.2,.36,0xae4e32,0xfff5e2],
  [[-.257,.085],        'GG',1.02,1,  2.8,.44,0x835532,0xe6d5b9],
  [[-.214,.095],        'SG',.99,1.1, 3.3,.3, 0xc58243,0xffedc7],
  [[-.205,.088],        'SS',.98,1.1, 3.6,.24,0xffb75c,0xffefdc],
  [[-.29,-.077,.13],    'LLL',.89,1,  2.9,.56,0x793930,0xffd480],
  [[-.242,.062],        'LL',.69,1,   2.7,.57,0xb77638,0xda6442],
  [[-.24,.084],         'SF',.95,.94, 5.3,.11,0xd59050,0xf9d1a5],
  [[-.26,-.07,.115],    'SSG',1,1.08, 3.4,.41,0x956338,0xd5eff2],
  [[-.29,-.04,.138],    'SSS',1,1,    3.7,.22,0xbd6139,0xfff7e7],
  [[-.273,-.06,.135],   'SSL',1.04,1, 4.1,.21,0xc6743d,0xffe7be],
  [[-.27,-.05,.14],     'SGL',.96,.92,5.2,.09,0x8b3936,0xfbd6a7],
  [[-.27,-.065,.115],   'SSS',1,1.05, 4.1,.16,0xcd8f45,0xfff4d8],
  [[-.275,-.07,.118],   'SSG',1.07,1, 4.6,.18,0xb16639,0xffe2c7],
  [[-.27,-.059,.12],    'SSS',1.09,1, 4.2,.21,0xb9a46f,0xffecd3],
  [[-.29,-.145,0,.144], 'SSSL',1,1,   4.5,.13,0xcb9543,0xf5f5e7],
  [[-.28,-.14,0,.143],  'SSSS',1.02,1,4.6,.11,0xb7552e,0xf9c993],
  [[-.29,-.14,.01,.145],'FSSF',1.1,1, 4.7,.1, 0x655a4a,0xeffcff],
  [[-.3,-.15,0,.145],   'SSSS',1.12,1,5.4,.07,0x912923,0x413647],
  [[-.21,-.045,.125],   'FSF',.83,1.19,5.95,.31,0x153951,0x398887],
  [[-.289,-.18,-.071,.038,.147],'SSSSG',1.10,1.14,5.38,.08,0x85232f,0xffdfab],
  [[-.305,-.216,-.132,-.042,.051,.144],'SSSSSS',1.21,1.17,5.7,.072,0x123965,0xe3ffff],
  // Raiders carry low, dark lateens. Galleys retain long clear oar banks.
  [[-.23,.075],         'LG',.94,1.01,3.3,.35,0x80302a,0x635366],
  [[-.24,.08],          'LL',.91,1.04,3.2,.33,0xa43928,0x463c4c],
  [[-.285,-.07,.133],   'SLL',.93,1.02,3.3,.31,0xc04431,0x352d40],
  [[-.242,.062],        'LL',.67,1,   3.1,.53,0xb15a29,0xf0b171],
  [[-.257,.082],        'LL',.72,1,   3.2,.48,0xac3423,0xf4d9ac],
  [[-.29,-.072,.128],   'LLL',.68,1,  3.4,.45,0x982a29,0xffd178],
  // Gunships fly pale blue fan sails over a long, unobstructed firing line.
  [[-.237,.06],         'FG',.88,1.16,3.3,.3, 0x306b85,0xc8ebf3],
  [[-.245,.075],        'FF',.91,1.18,3.2,.27,0x3d728c,0xe5faff],
  [[-.295,-.061,.141],  'FSF',.9,1.19,3.6,.27,0x244571,0xc8deff],
  [[-.302,-.21,-.12,-.03,.06,.15],'SSSSSF',1.14,1.09,5.7,.08,0x135f54,0xd3f5d7],
  [[-.31,-.23,-.155,-.08,-.005,.07,.145],'FSSSSSF',1.12,1.13,5.8,.07,0x912d16,0xffcc86],
  [[-.31,-.245,-.18,-.115,-.05,.015,.08,.145],'SSSSSSSS',1.1,1.14,5.9,.06,0x33234d,0xe9ddfa],
  ...patrolRigs
];
const design=s=>designs[s.kind]||designs[10];
export function hullProfile(s){return [design(s)[4],design(s)[5]];}
export const mastLocations=s=>design(s)[0];
// A single rescue ladder spans *all* decks. A gap in the first rate's
// upper row can be directly over a gun on the deck below.
export function ladderClearance(s,z){
  let gap=Infinity
  for(let l=1;l<=s.rows;l++){
    const n=gunCount(s,l)
    if(!n)continue
    const pitch=.74*s.length/n,offset=(n-1)*.5
    const gun=max(0,min(n-1,Math.round(z/pitch+offset)))
    gap=min(gap,Math.abs(z-(gun-offset)*pitch)-min(.5,pitch*.3)-.43)
  }
  return gap
}
const ladderLayouts=new Map()
export function ladders(s){
  const key=[s.kind,s.length,s.beam,s.guns,s.rows,s.boats].join('/')
  if(ladderLayouts.has(key))return ladderLayouts.get(key)
  const length=s.length,boats=s.boats??(length>=54?2:length>=34?1:0)
  const fittings=deckGuns({...s,deck:s.rows*2.65+1.25,topGuns:null})
  const selected=[]
  for(const near of length>40?[.23,-.08]:[.23]){
    let site,cost=Infinity
    for(let j=-415;j<=416;j++){
      const at=j/1000,z=at*length,gap=ladderClearance(s,z)
      if(gap<.12||selected.some(f=>Math.abs(at-f)<.186))continue
      if(Math.abs(z+.347*length)<1.37)continue
      let penalty=0
      for(let i=0;i<boats;i+=2)if(Math.abs(z+.14*length-(i>>1)*max(5.2,length*.14))<3.08)penalty+=60
      if(fittings.some(g=>Math.abs(z-g.z)<1.13))penalty+=32
      if(mastLocations(s).some(f=>Math.abs(z-f*length)<1.66))penalty+=15
      if(s.role==='raider'||s.role==='gunship'){
        if([-.33,-.275,.284,.341].some(f=>Math.abs(z-f*length)<1.34))penalty+=11
      }
      const score=penalty+Math.abs(at-near)*length+1.02/(gap+.063)
      if(score<cost){cost=score;site=at}
    }
    if(site!=null)selected.push(site)
  }
  ladderLayouts.set(key,Object.freeze(selected))
  return selected
}
export function mastPart(s,i){
  const n=mastLocations(s).length;
  // Larger rigs distribute their spars across the same three repair teams.
  if(n>=5)return i<2?'fore':i<4?'main':'rear';
  return n===1?'main':i===0?'fore':i===1?'main':'rear';
}
// Coordinates of the first working yard or, on a fore-and-aft rig,
// the head of the mast stay. Kept in sync with the actual sail geometry.
export function boardingBlock(s,side,z,point){
 const masts=mastLocations(s),spec=design(s)
 let index=-1,best=Infinity
 for(let i=0;i<masts.length;i++){
  if(s.parts?.[mastPart(s,i)]>=1)continue
  const distance=Math.abs(masts[i]*s.length-z)+(cut(s,i)==='S'?0:4)
  if(distance<best){best=distance;index=i}
 }
 if(index<0)return
 const at=masts[index],h=sparHeight(s,at)
 const square=cut(s,index)==='S',tiers=s.kind===22?5:s.length>61?4:s.length>29?3:2
 const x=square?side*s.beam*.856*spec[3]*(at>.12?.72:1):0
 const y=s.deck+(square?4.35+(h-6)/tiers:.56*h)
 point.set(x,y,at*s.length)
 const pivot=s.view?.userData.masts?.[index]?.pivot
 if(pivot){
  point.z-=pivot.position.z;point.y-=s.deck
  if(pivot.children[0])point.applyQuaternion(pivot.children[0].quaternion)
  return pivot.localToWorld(point)
 }
 return s.view?.localToWorld(point)
}
export const nestHeight=(s,i=0)=>sparHeight(s,mastLocations(s)[i])*.56+.22;
const gunCount=(s,l)=>Math.floor(s.guns/2/s.rows)+(l<=s.guns/2%s.rows?1:0);
export function openGunport(s,z,y){
  const level=Math.round((s.deck+.92-y)/2.65);
  const dy=y-s.deck+level*2.65;
  if(level<1||level>s.rows||dy<.44||dy>1.38)return false;
  const n=gunCount(s,level);
  if(!n)return false;
  const pitch=.74*s.length/n,i=z/pitch+(n-1)*.5,k=Math.round(i);
  return k>=0&&k<n&&Math.abs(k-i)*pitch<min(.5,pitch*.3);
}
// A round entering an open gunport splinters its nearest wooden jamb.
// Keep the leak, spray, repair location and mesh at the same point.
export function impactZ(s,z,y){
  const level=Math.round((s.deck+.92-y)/2.65);
  if(level<1||level>s.rows||Math.abs(y-(s.deck-level*2.65+.92))>.51)return z;
  const n=gunCount(s,level);
  if(!n)return z;
  const pitch=.74*s.length/n,k=Math.round(z/pitch+(n-1)*.5);
  if(k<0||k>=n)return z;
  const port=pitch*(k-(n-1)*.5),margin=min(.5,pitch*.3)+.38;
  return Math.abs(z-port)<min(.5,pitch*.3)?port+(z<port?-1:1)*min(margin,pitch*.5):z;
}
const carriage=s=>s.beam<8?.63:1;
const capZ=s=>(s.kind===20?-.296:-.365)*s.length;
const capRadius=s=>min(1.31,hullHalf(s,capZ(s))*.51);
const wheelPost=s=>max(1.24,min(s.beam*.173,s.length*.066)*.91);
const spars=s=>Math.min(.75,s.beam*.019+.048);
export function hullHalf(s,z,y=s.deck) {
  const t=Math.min(1,Math.abs(2*z/s.length)), b=Math.max(0,(1.4-y)/(1.4+s.beam*.29));
  const d=design(s);
  return s.beam*.5*(1-(z<0?.955:d[5])*t**(z<0?d[4]:3))*(1-.72*b*b);
}
// The captain, boarders, cover checks and projectiles use the same revision
// of the ship's footprints. Deck edges and stairways are handled separately.
const footprints=new WeakMap();
export function deckObstacles(s,level=0){
  const key=sceneryKey(s);
  let decks=footprints.get(s);
  if(!decks||decks.key!==key){decks={key};footprints.set(s,decks)}
  if(decks[level])return decks[level];
  const list=decks[level]=[],L=s.length,W=hullHalf(s,L*.5)*2;
  const hit=(x,z,w,d,h)=>list.push({x,z,w,d,h});
  for(const z of mastLocations(s))hit(0,L*z,spars(s)*2.2,spars(s)*2.2,30);
  for(const side of [-1,1]){
    if(!level){
      hit(side*wheelPost(s),.31*L,.58,.58,1.67);
    }else{
      const count=gunCount(s,level);
      for(let i=0;i<count;i++){
        const z=.74*L/count*(i-(count-1)*.5);
        hit(side*(hullHalf(s,z)-.94*carriage(s)),z,1.92*carriage(s),.94,1.16);
      }
      if(level===1){
        const w=hullHalf(s,L*.32);
        hit(side*(w+.745)*.5,.32*L,w-.745,.27,2.65);
        hit(side*W*.36,.445*L,W*.23,.08*L,1);
      }
    }
  }
  for(const v of scenery(s))if(v.level===level&&v.kind!=='rail'&&!broken(s,v.id))list.push(v);
  if(!level){
    for(const v of deckGuns(s))list.push({x:v.x,z:v.z,w:v.width??.83,d:v.depth??.83,h:v.width?2.9:1.3,gunMount:true});
    hit(0,.31*L-.095,1.62,.42,1.83);
    hit(0,capZ(s),2*capRadius(s),1.16,1.25);
  }else if(level===1)hit(0,L*.422,1.75,1.18,1.08);
  return list;
}
const tar=0x35222a, eb=0x201c21, oak=0x97432b, honey=0xd27c46, bone=0xffedbe, brass=0xffc052,
      rope=0x624531,iron=0x465166, deckwood=0xdb8755, burgundy=0x8f3223;
function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const t=new T.CanvasTexture(canvas);
  t.wrapS=t.wrapT=T.RepeatWrapping; t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;
  return t;
}
let timber, canvas, pennant, weathered, battens;
function surfaces(){
  if(timber)return;
  let seed=812;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Staggered, caulked and pinned boards with directional grain and occasional knots
  timber=texture(1024,512,(c,w,h)=>{
    for(let j=0;j<8;j++){
      const y=j*64,x0=Math.floor(random()*w);
      c.fillStyle='hsl(30 13% '+(78+random()*20)+'%)'; c.fillRect(0,y,w,64);
      for(let i=0;i<140;i++){
        const x=random()*w,z=y+random()*62;
        c.strokeStyle=random()>.52?'#29111922':'#fffede3a';c.lineWidth=.3+random()*1.5;
        c.beginPath(); c.moveTo(x,z); c.bezierCurveTo(x+50,z+3,x+130,z-4,x+180+random()*240,z);c.stroke();
      }
      for(let i=0;i<75;i++){
        c.fillStyle=i%3?'#4d21120f':'#fff4d525'
        c.fillRect(random()*w,y+random()*60,6+random()*115,random()*5)
      }
      c.fillStyle='#201820bd';c.fillRect(0,y,w,3);c.fillRect(x0,y,4,64);
      c.fillStyle='#ffffffd7';c.fillRect(0,y+3,w,1.5);
      for(const d of [-11,15])for(const e of [13,51]){
        c.beginPath();c.arc(x0+d,y+e,3,0,TAU);c.fillStyle='#4a352be6';c.fill();
      }
      const x=random()*w;
      for(let i=0;i<12;i++){
        c.strokeStyle='#48252052';c.beginPath();c.ellipse(x,y+32,8+i*4,1+i*.7,0,0,TAU);c.stroke();
      }
    }
  });
  function cloth(c,w,h,flag){
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#c89863');g.addColorStop(.32,'#fff8df');g.addColorStop(.76,'#ffeabe');g.addColorStop(1,'#cba879');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<w;i++){
      c.fillStyle='rgba(63,30,12,'+(.035*(1+cos(i*.21)+random()))+')';
      c.fillRect(i,0,1,h);
    }
    for(let i=0;i<12000;i++){
      c.fillStyle='#572e1115';c.fillRect(random()*w,random()*h,1,random()*12);
    }
    for(let i=0;i<w;i+=64){
      c.fillStyle='#63320d35';c.fillRect(i,0,2,h);
      c.fillStyle='#ffffff9d';c.fillRect(i+2,0,2,h);
    }
    c.lineWidth=6;c.strokeStyle='#442419a0';c.strokeRect(5,5,w-10,h-10);
    c.setLineDash([7,5]);c.lineWidth=2;c.strokeRect(14,14,w-28,h-28);
    if(!flag)return;
    c.translate(w*.5,h*.5);c.scale(.72,1);c.fillStyle='#71391878';c.strokeStyle=c.fillStyle;
    c.setLineDash([]);c.lineWidth=9;
    for(const r of [104,123]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
    for(let i=0;i<8;i++){
      c.rotate(TAU/8);c.beginPath(); c.moveTo(0,i%2?-186:-132); c.lineTo(-38,-22);c.lineTo(32,-22);c.fill();
    }
    c.beginPath();c.arc(0,0,52,0,TAU);c.fill();
    c.fillStyle='#ffde89';c.beginPath();c.arc(0,0,26,0,TAU);c.fill();
  }
  canvas=texture(768,512,(...a)=>cloth(...a,false));
  pennant=texture(768,512,(...a)=>cloth(...a,true));
  // Stitched reinforcing bands and reef points on heavy canvas.
  battens=texture(1024,512,(c,w,h)=>{
    cloth(c,w,h,false);
    for(let i=46;i<h;i+=96){
      c.fillStyle='#67392136';c.fillRect(0,i,w,5);
      c.fillStyle='#fff4d883';c.fillRect(0,i+5,w,2);
      for(let j=28;j<w;j+=48){
        c.fillStyle='#42251790';c.beginPath();c.arc(j,i+2,3.5,0,TAU);c.fill();
      }
    }
    for(const x of [0,w])for(const y of [0,h]){
      c.fillStyle='#67372172';c.beginPath();c.moveTo(x,y);
      c.lineTo(x?x-120:120,y);c.lineTo(x,y?y-90:90);c.fill();
    }
  });
  // Extra weathering for hull courses. Alternate dark copper pins and rust
  // trails beneath raised planking, preserving the breach mask UV channel.
  weathered=texture(1024,512,(c,w,h)=>{
    c.drawImage(timber.image,0,0);
    for(let y=0;y<h;y+=64){
      for(let i=0;i<600;i++){
        c.fillStyle=i%2?'#61231334':'#ffe7b12a'
        c.fillRect(random()*w,y+random()*64,3+random()**3*49,.4+random()*3.5)
      }
      const patina=c.createLinearGradient(0,y,0,y+64);
      patina.addColorStop(0,'#130c08bc');patina.addColorStop(.1,'#28171067');
      patina.addColorStop(.5,'#ffffff0a');patina.addColorStop(1,'#2c1b156a');
      c.fillStyle=patina;c.fillRect(0,y,w,64);
      for(let x=64;x<w;x+=128)for(let k=0;k<2;k++){
        const yy=y+14+34*k,r=2+random();
        c.fillStyle='#2613056a';c.fillRect(x,yy,r,random()*42);
        c.fillStyle='#1e1110c0';c.beginPath();c.arc(x,yy,r,0,TAU);c.fill();
        c.fillStyle='#ffd795aa';c.fillRect(x-1.5,yy-1.4,2.3,1.6);
      }
    }
    for(let k=0;k<220;k++){
      const x=random()*w,y=random()*h;
      c.strokeStyle='#f9e7b93b';c.lineWidth=.5+random()*2;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+random()*60,y+random()*4);c.stroke();
    }
  });
}

const palette=new Map();
const sparHeight=(s,at)=>(s.length*.55+6)*design(s)[2]*(at>.11?.75:at<-.15?.87:1);
const cut=(s,i)=>design(s)[1][i];
// Hull paint belongs to a vessel. Player ships share the current flagship's
// colours, even if their own hulls were painted under an earlier captain.
export function ensignColor(s,flagship){
  return (s.faction===0?flagship?.color:null)??s.color??0x215876;
}
function tint(s,j,tiers,ensign){
  if(j===1&&s.kind===21)return 0xbe3e32;
  if(j===1&&s.kind===22)return 0x5fb9dd;
  if(j===0&&s.kind===20)return 0x75ccc3;
  if(j!==tiers-1)return design(s)[7];
  return s.kind===19&&s.faction!==0?0xa7232d:ensign;
}
function foreAndAft(s,at,type){
  const z=s.length*at,H=sparHeight(s,at),D=s.deck,
    span=s.length*(type==='G'?.288:type==='F'?.223:.301),
    late=type==='L',fan=type==='F';
  const cant=late?-.69:fan?.66:-.48;
  // Raked lateen yard and luff, high gaff peak, or a wide ribbed fan.
  return (u,v)=>{
    const r=late?span*((u-.37)*(1-v)+.04*v)
      :span*((u-(fan?.42:.04))*(1+(fan?.27:-.35)*(1-v)));
    const lift=late?(u*.75+.22):fan?(.85+.1*sin(Math.PI*u)):(.72+.26*u);
    return [r*cant+span*.084*sin(Math.PI*u)*sin(Math.PI*v),
      D+3.05+(H-3.5)*lift*(1-v)+.3*sin(Math.PI*u)*v,z+r];
  };
}
function color(n){
  if(!palette.has(n))palette.set(n,new T.Color(n));
  return palette.get(n);
}
// These batches are unindexed triangles. Normalize once per face rather
// than writing and then normalizing three identical vertex normals. This
// also handles the degenerate triangles along torn edges (zero normal).
function faceNormals(geometry){
  const p=geometry.attributes.position.array,n=new Float32Array(p.length);
  for(let i=0;i<p.length;i+=9){
    const ax=p[i]-p[i+3],ay=p[i+1]-p[i+4],az=p[i+2]-p[i+5];
    const cx=p[i+6]-p[i+3],cy=p[i+7]-p[i+4],cz=p[i+8]-p[i+5];
    const x=cy*az-cz*ay,y=cz*ax-cx*az,z=cx*ay-cy*ax;
    const scale=1/(Math.sqrt(x*x+y*y+z*z)||1);
    n[i]=n[i+3]=n[i+6]=x*scale;
    n[i+1]=n[i+4]=n[i+7]=y*scale;
    n[i+2]=n[i+5]=n[i+8]=z*scale;
  }
  geometry.setAttribute('normal',new T.BufferAttribute(n,3));
}
// Reuse materials across the fleet so the renderer can keep the lights,
// maps and uniforms bound between draws. A damaged
// skin gets a private material before it accepts a breach mask.
const bySurface=new Map()
function staticSurface(map,lit){
  const key=lit?map:lightsKey
  let material=bySurface.get(key)
  if(!material){
    const Mat=lit?T.MeshLambertMaterial:T.MeshBasicMaterial
    material=new Mat({side:T.DoubleSide,vertexColors:true,map})
    material.userData.shared=true
    bySurface.set(key,material)
  }
  return material
}
const lightsKey=Symbol('lanterns')
// One static batch for fittings, one for lamps and a separate perforable skin.
function batch(){
  // Append to typed buffers. Large batteries used to grow three JS arrays
  // and then copy every number again at the end of a detail transition.
  let pos,rgb,uv,count=0;
  function grow(old,size){
    const buffer=new Float32Array(size);
    if(old)buffer.set(old);
    return buffer;
  }
  function vertex(p,col){
    const i=count++*3;
    pos[i]=p[0];pos[i+1]=p[1];pos[i+2]=p[2];
    rgb[i]=col.r;rgb[i+1]=col.g;rgb[i+2]=col.b;
  }
  function quad(a,b,c,d,n,u=.22,v=.12,x=0,y=0){
    if(!pos||count*3===pos.length){
      const size=count?count*2:192;
      pos=grow(pos,size*3);rgb=grow(rgb,size*3);uv=grow(uv,size*2);
    }
    const col=color(n),i=count*2;
    vertex(a,col);vertex(b,col);vertex(d,col);
    vertex(b,col);vertex(c,col);vertex(d,col);
    uv[i]=uv[i+4]=uv[i+10]=x;uv[i+2]=uv[i+6]=uv[i+8]=x+u;
    uv[i+1]=uv[i+3]=uv[i+7]=y;uv[i+5]=uv[i+9]=uv[i+11]=y+v;
  }
  function box(x,y,z,w,h,l,n){
    const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2;
    quad([b,c,e],[a,c,e],[a,d,e],[b,d,e],n,w/6,h/3);
    quad([a,c,f],[b,c,f],[b,d,f],[a,d,f],n,w/6,h/3);
    quad([a,c,e],[a,c,f],[a,d,f],[a,d,e],n,l/6,h/3);
    quad([b,c,f],[b,c,e],[b,d,e],[b,d,f],n,l/6,h/3);
    quad([a,d,e],[a,d,f],[b,d,f],[b,d,e],n,l/6,w/3);
    quad([b,c,e],[b,c,f],[a,c,f],[a,c,e],n,l/6,w/3);
  }
  function rod(a,b,r,n,R=r,k=6){
    const direction=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), len=direction.length();
    direction.normalize();
    const u=new T.Vector3(0,1,0);if(Math.abs(direction.y)>.94)u.set(1,0,0);
    u.cross(direction).normalize();
    const v=new T.Vector3().crossVectors(direction,u);
    function point(t,p,r){
      const x=r*cos(t),y=r*sin(t);
      return [p[0]+u.x*x+v.x*y,p[1]+u.y*x+v.y*y,p[2]+u.z*x+v.z*y];
    }
    let left=point(0,a,r),right=point(0,b,R);
    for(let i=1;i<=k;i++){
      const l=point(TAU*i/k,a,r),h=point(TAU*i/k,b,R);
      quad(left,right,h,l,n,len/6,r/k,0,.035);left=l;right=h;
    }
  }
  function mesh(parent,map=timber,lit=true,extra={},instances=0,baked=false){
    if(!count)return;
    let g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos.slice(0,count*3),3));
    g.setAttribute('color',new T.BufferAttribute(rgb.slice(0,count*3),3));
    g.setAttribute('uv',new T.BufferAttribute(uv.slice(0,count*2),2));
    faceNormals(g);
    const Mat=lit?T.MeshLambertMaterial:T.MeshBasicMaterial;
    const material=baked?staticSurface(map,lit):new Mat({side:T.DoubleSide,vertexColors:true,map,...extra});
    const m=instances?new T.InstancedMesh(g,material,instances):new T.Mesh(g,material);
    if(instances)g.addEventListener('dispose',()=>m.dispose());
    parent.add(m);m.receiveShadow=true;
    count=0;
    return m;
  }
  const baked=(parent,map,lit)=>mesh(parent,map,lit,null,0,true)
  return {quad,box,rod,mesh,baked,count:()=>count};
}
// Keep both flags legible from the helm and alongside. The stern staff
// sits beyond the rail so it never intrudes on a sailor's path.
const crests=new Map();
function heraldry(s){
  if(s.kind<20||!s.prizeOnly)return pennant;
  if(!crests.has(s.kind))crests.set(s.kind,texture(768,512,(c,w,h)=>{
    c.drawImage(canvas.image,0,0,w,h);
    c.translate(w/2,h/2);c.lineJoin='round';c.lineCap='round';
    c.strokeStyle='#251733';c.fillStyle='#251733';
    const polygon=(...p)=>{
      c.beginPath();c.moveTo(...p[0]);
      for(const v of p.slice(1))c.lineTo(...v);
      c.closePath();c.fill();
    };
    const disc=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
    c.lineWidth=6;c.strokeRect(-351,-222,702,444);
    if(s.major){
      patrolSeal(c,s.kind-firstAdmiral);
    }else if(s.role==='citadel'){
      // A fortified keep, with one, two or three stars above the gate.
      for(let j=-2;j<=2;j++)c.fillRect(j*68-21,-76,42,65);
      c.fillRect(-167,-35,334,166);
      const n=s.kind-31;
      for(let j=0;j<n;j++){
        const x=(j-(n-1)/2)*91;
        polygon([x,-187],[x+12,-151],[x+38,-143],[x+12,-134],[x,-103],[x-12,-134],[x-38,-143],[x-12,-151]);
      }
      c.fillStyle='#f6d8a4';disc(0,38,43);c.fillRect(-43,38,86,99);
      for(const d of [-1,1])c.fillRect(105*d-9,-2,18,45);
    }else if(s.kind===20){
      // A long mantle, slitted eyes and eight curling arms.
      c.beginPath();c.ellipse(0,-62,96,105,0,0,TAU);c.fill();
      for(const d of [-1,1])for(let i=0;i<4;i++){
        c.lineWidth=28-i*2;c.beginPath();c.moveTo(d*18*i,-30);
        c.bezierCurveTo(d*(12+28*i),145-i*44,d*(52+78*i),22-i*36,d*(46+79*i),114-i*41);
        c.bezierCurveTo(d*(38+79*i),192-i*41,d*(10+79*i),174-i*41,d*(22+79*i),145-i*41);
        c.stroke();
      }
      c.fillStyle='#fff5d8';
      for(const d of [-1,1])polygon([d*13,-38],[d*72,-61],[d*58,-22],[d*24,-19]);
    }else if(s.kind===21){
      // A rising sun behind the imperial crown.
      for(let i=0;i<19;i++){
        const a=i*Math.PI/18;
        polygon([145*cos(a-.044),-117*sin(a-.044)],[282*cos(a),-189*sin(a)],[145*cos(a+.044),-117*sin(a+.044)]);
      }
      disc(0,-26,68);c.fillStyle='#fff3d8';disc(0,-26,49);
      c.fillStyle='#251733';
      polygon([-158,108],[-227,-54],[-117,47],[-108,-60],[-50,47],[0,-27],[50,47],[108,-60],[117,47],[227,-54],[158,108]);
      c.fillRect(-157,123,314,29);
    }else{
      polygon([0,-197],[49,-94],[15,-109],[15,163],[-15,163],[-15,-109],[-49,-94]);
      for(const d of [-1,1]){
        polygon([0,75],[d*126,14],[d*143,-87],[d*183,-112],[d*153,32],[0,111]);
        polygon([d*116,-66],[d*175,-162],[d*198,-52],[d*159,-84]);
        c.lineWidth=15;c.beginPath();c.moveTo(d*36,145);
        c.bezierCurveTo(d*117,175,d*203,46,d*300,99);c.stroke();
      }
    }
  }));
  return crests.get(s.kind);
}
// Use the same vertex deformation for the sail and its directional
// shadow. Furling only changes a uniform. Tears change the index.
function windCloth(mesh,fall,fore,aft,close){
 const settings={value:new T.Vector4(0,0,fore,aft)}
 mesh.geometry.setAttribute('dropLength',new T.BufferAttribute(fall,1))
 mesh.material.onBeforeCompile=shader=>{
  shader.uniforms.billow=settings
  shader.vertexShader='attribute float dropLength; uniform vec4 billow;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float d=dropLength;
   transformed.y+=d*(1.-billow.y);
   transformed.z+=.035*sin(billow.x*2.+position.x+d)*d*billow.y;
   float span=position.z-billow.z;
   transformed.x+=span*.026*sin(billow.x*1.9+span*.28+position.y*.31)*billow.y*billow.w;`)
 }
 if(close){
  const depth=mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  depth.onBeforeCompile=mesh.material.onBeforeCompile
 }
 return settings.value
}
// A snapped ship changes coordinate systems. Bake the last position
// of the canvas once before clipping it into the two drifting halves.
function freezeCloth({mesh,attr,billow}){
 const {x:t,y:sail,z:fore,w:aft}=billow
 const drop=mesh.geometry.attributes.dropLength
 for(let k=0;k<attr.count;k++){
  const x=attr.getX(k),y=attr.getY(k),z=attr.getZ(k),d=drop.getX(k),span=z-fore
  attr.setXYZ(k,x+span*.026*sin(t*1.9+span*.28+y*.31)*sail*aft,
    y+d*(1-sail),z+.035*sin(t*2+x+d)*d*sail)
 }
 attr.needsUpdate=true
 // The wreck retains the geometry until disposal, including the
 // uploaded drop attribute, even when the cut misses the entire sail.
 delete mesh.material.onBeforeCompile
 mesh.material.needsUpdate=true
 mesh.customDepthMaterial?.dispose()
 mesh.customDepthMaterial=undefined
}
function windFlag(m){
 const paint=m.material.onBeforeCompile,clock={value:0}
 const key=m.material.customProgramCacheKey()
 m.material.customProgramCacheKey=()=>key+'-flag'
 m.material.onBeforeCompile=(shader,renderer)=>{
  paint.call(m.material,shader,renderer)
  const fleet=m.isInstancedMesh
  if(!fleet)shader.uniforms.pennantTime=clock
  const input=fleet?'attribute vec2 pennant;\n':'uniform float pennantTime;\n'
  shader.vertexShader=input+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   ${fleet?'transformed*=pennant.x;float pennantTime=pennant.y;':''}
   float fl=pennantTime*4.3-transformed.z*1.98;
   transformed.x+=transformed.z*(.097*sin(fl)+.018*sin(fl*2.1-.16*transformed.y));
   transformed.y+=transformed.z*(.041*sin(fl*.82)+.014*cos(fl*1.29)-.028);`)
 }
 m.userData.breeze=clock
}
function hoist(group,x,y,z,width,ensign,s,instances=0){
  const cloth=batch(),height=width*.475;
  const n=24
  for(let j=0;j<n;j++){
    const a=j*width/n,b=(j+1)*width/n;
    const tail=f=>s.kind===20?.23*f:s.kind===22?.075*sin(3*Math.PI*f):0;
    const left=tail(j/n)*height,right=tail((j+1)/n)*height;
    cloth.quad([0,-left,a],[0,-right,b],[0,right-height,b],[0,left-height,a],ensign,1/n,-1,j/n,1);
  }
  const m=cloth.mesh(group,heraldry(s),false,{},instances);
  if(s.kind<19||!s.prizeOnly){
    // A gold lozenge painted into the flag itself. It folds with the cloth.
    m.userData.flagWidth=width
    m.material.map=canvas;
    m.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 point=abs(vMapUv-vec2(.46,.5))*vec2(1.88,1.);
        float seal=point.x+point.y;
        float gold=max(1.-smoothstep(.033,.042,abs(seal-.255)),1.-smoothstep(.054,.063,seal));
        gold=max(gold,(1.-smoothstep(.022,.032,point.y))*step(.235,seal));
        diffuseColor.rgb*=.91+.12*sin(16.*vMapUv.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.61,.098),gold);
      `)
    }
  }
  m.position.set(x,y,z);
  m.userData.top=y;m.userData.tint=m.userData.normalTint=ensign;
  m.userData.edges=m.geometry.attributes.position.array.slice()
  return m;
}
// A single cut of cloth can carry the ordinary fleet's colours. The
// individual rig still moves the flag, lowers it and changes allegiance.
// Leave special crests, close flags and falling wreckage on their own rigs.
export function fleetColours(scene){
  surfaces()
  const capacity=512,mesh=hoist(scene,0,0,0,1,0xffffff,{kind:0},capacity)
  const data=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2)
  windFlag(mesh)
  mesh.name='Fleet colours';mesh.frustumCulled=false;mesh.visible=false
  mesh.geometry.setAttribute('pennant',data)
  mesh.setColorAt(0,new T.Color())
  for(const attr of [mesh.instanceMatrix,mesh.instanceColor,data])attr.setUsage(T.DynamicDrawUsage)
  function add(m,view,hidden){
    if(!m?.visible||!m.parent?.visible||!m.userData.flagWidth||mesh.count>=capacity)return
    if(!view.intersectsObject(m))return
    const i=mesh.count++
    mesh.setMatrixAt(i,m.matrixWorld)
    mesh.setColorAt(i,color(m.userData.tint))
    data.setXY(i,m.userData.flagWidth,m.userData.breeze.value)
    m.visible=false;hidden.push(m)
  }
  function prepare(visible,view,hidden){
    mesh.count=0
    for(const {root,s} of visible){
      const d=root.userData
      if(d.detail!==1||!root.visible||d.wreck||s.sinking)continue
      add(d.flag,view,hidden)
      add(d.sternFlag,view,hidden)
    }
    if(!mesh.count)return
    for(const attr of [mesh.instanceMatrix,mesh.instanceColor,data]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,attr.itemSize*mesh.count)
      attr.needsUpdate=true
    }
    mesh.visible=true
  }
  return {prepare,finish(){mesh.visible=false}}
}
function runHalyard(m,lower,tint,drop){
  const {top,normalTint}=m.userData
  const colorNow=tint??normalTint
  // Gather the cloth as it reaches the cleat, switch the dye while
  // furled, then let the new flag fill with wind as it rises.
  const u=lower*lower*(3-2*lower),gather=u*u*u
  m.position.y=top-u*drop
  m.scale.set(1-gather*.83,1-gather*.47,1-gather*.96)
  if(m.userData.tint!==colorNow){
    const c=color(colorNow),attribute=m.geometry.attributes.color
    for(let i=0;i<attribute.count;i++)attribute.setXYZ(i,c.r,c.g,c.b)
    attribute.needsUpdate=true
    m.userData.tint=colorNow
  }
}
function flutter(m,time,bearing){
  const a=m.geometry.attributes.position;
  m.rotation.y=bearing;
  if(m.userData.breeze){m.userData.breeze.value=time;return}
  const rest=m.userData.edges??=a.array.slice();
  for(let j=0;j<a.count;j++){
    const z=rest[j*3+2],y=rest[j*3+1],t=time*4.3-z*1.98
    a.setX(j,z*(.097*sin(t)+.018*sin(t*2.1-.16*y)))
    a.setY(j,y+z*(.041*sin(t*.82)+.014*cos(t*1.29)-.028))
  }
  a.needsUpdate=true;
}
function transomPlate(name){
  return texture(768,96,(c,w,h)=>{
    c.fillStyle='#291a19';c.fillRect(0,0,w,h);
    c.lineWidth=5;c.strokeStyle='#d59b43';c.strokeRect(4,4,w-8,h-8);
    c.font='bold 62px Georgia, serif';c.fillStyle='#ffdc8a';
    c.textAlign='center';c.textBaseline='middle';
    c.fillText((name||'Meridian').toUpperCase(),w*.5,h*.53,w-46);
  });
}
// Keep the rail cap, lower painted boards and uprights in the same range.
// Removing that range opens the rail all the way down to the deck at the
// actual hit, including on ships with a raised after gallery.
function railing(s,b,p,detail){
  const {x,y,z,w,d,side}=p,{rod,quad,box}=b;
  if(!side){
    box(x,y+.2,z,w,.4,.19,s.color);
    box(x,y+1.13,z,w,.13,.19,honey);
    if(detail){
      box(x,y+.45,z,w,.095,.21,brass);
      const n=max(1,Math.ceil(w/.72));
      for(let i=0;i<n;i++){
        const u=x+w*((i+.5)/n-.5);
        rod([u,y+.4,z],[u,y+1.11,z],.077,tar,.045);
        box(u,y+.93,z,.146,.12,.13,brass);
      }
    }
    return;
  }
  const n=detail===2?3:1;
  for(let i=0;i<n;i++){
    const a=z+(i/n-.5)*d,c=a+d/n;
    const pt=(v,h)=>[side*hullHalf(s,v),y+h,v];
    const band=(h,H,color)=>quad(pt(a,h),pt(c,h),pt(c,H),pt(a,H),color);
    band(0,.38,s.color);band(.38,.46,brass);
    rod(pt(a,.83),pt(c,.83),.088,detail?honey:tar,.088,detail?4:3);
    if(detail)rod(pt(a,.6),pt(c,.6),.033,brass,.033,4);
    if(detail||p.index%2===0)box(...pt(a,.415),.115,.83,.125,tar);
    if(detail){
      const lift=v=>Math.pow(Math.abs(v)*2/s.length,6)*(v>0?.4:.31)
      const cap=v=>pt(v,.853+lift(v))
      if(lift(a)+lift(c)>.074){
        rod(cap(a),cap(c),.091,brass,.088,6)
        quad(pt(a,.74),pt(c,.74),cap(c),cap(a),oak)
      }
    }
    if(detail&&c>s.length*.29){
      const start=max(a,s.length*.29);
      const top=v=>pt(v,.85+(v/s.length-.29)*1.46);
      rod(top(start),top(c),.11,brass,.11,5);
      rod(pt(start,.44),top(start),.072,s.color);
      quad(pt(start,.45),pt(c,.45),top(c),top(start),s.color);
    }
  }
}
function stowage(s,b,p,close){
  const {x,y,z,side}=p,{box,rod}=b;
  if(p.kind==='crate'){
    box(x,y+.39,z,1.05,.75,1.51,oak);
    box(x,y+.76,z,1.11,.14,1.57,honey);
    box(x,y+.61,z,1.115,.05,1.57,eb);
    for(const v of [-.57,.57])box(x,y+.44,z+v,1.13,.855,.095,iron);
    box(x-side*.57,y+.62,z,.055,.24,.21,brass);
    if(close){
      for(const d of [-1,1]){
        for(const j of [-.57,.57])for(const h of [.141,.708])
          rod([x+d*.564,y+h,z+j],[x+d*.582,y+h,z+j],.026,brass,.014,5)
        rod([x+d*.541,y+.096,z-.531],[x+d*.541,y+.583,z+.545],.052,honey,.052,4)
        for(const h of [.11,.57])box(x,y+h,z+.71*d,1.118,.062,.081,honey)
      }
      // Laid rope with a continuous section at every turn, flat on the lid.
      const P=(i,k)=>{
        const a=i*TAU/20,v=TAU*k/6+.211*i,r=.109+.00411*i+.041*cos(v)
        return [x+r*cos(a),y+.875+.041*sin(v),z+r*1.135*sin(a)]
      }
      for(let i=0;i<76;i++)for(let k=0;k<6;k++){
        b.quad(P(i,k),P(i+1,k),P(i+1,k+1),P(i,k+1),k%2?0xfbd395:0xd6a663,.062,.024,.08,.035)
      }
      if(s.refit?.[5]){
        box(x-side*.584,y+.37,z,.048,.245,.48,eb)
        for(const d of [-1,1])box(x-side*.621,y+.37+d*.093,z,.029,.026,.5,brass)
        for(let i=-1;i<=1;i++)box(x-side*.618,y+.379,z+i*.116,.033,.096,.062,brass)
      }
    }
  }else if(p.level===s.rows&&z<-.2*s.length){
    box(x,y+.44,z,.71,.88,.71,oak);
    for(const k of [-1,1]){
      box(x,y+.44,z+k*.26,.74,.9,.061,brass);
      box(x+k*.36,y+.44,z,.05,.088,.72,tar);
    }
  }else{
    const n=close?14:7
    const radius=h=>.286+.062*sin(Math.PI*h/.9)
    const point=(i,h,r=radius(h))=>[x+r*cos(TAU*i/n),y+h,z+r*sin(TAU*i/n)]
    const staves=[0xd78140,0xc87036,0xae5731,0xe48d47,0xbf6132]
    for(let i=0;i<n;i++){
      for(let j=0;j<4;j++){
        const a=.225*j,c=a+.225
        b.quad(point(i,a),point(i,c),point(i+(close?.96:1),c),point(i+(close?.96:1),a),staves[i%5],.17,.048,.22,.032)
        if(close)b.quad(point(i+.96,a),point(i+.96,c),point(i+1,c),point(i+1,a),tar)
      }
      b.quad(point(i,.9),point(i+1,.9),point(i+1,.895,.253),point(i,.895,.253),honey)
      if(close)b.quad(point(i,.895,.253),point(i+1,.895,.253),point(i+1,.857,.253),point(i,.857,.253),tar)
    }
    for(const h of [.043,.267,.671,.861]){
      const a=h-.034,c=h+.034
      rod([x,y+a,z],[x,y+c,z],radius(a)+.012,iron,radius(c)+.012,n)
      if(close){
        for(const v of [a,c])rod([x,y+v,z],[x,y+v+.008,z],radius(v)+.017,0x858788,radius(v)+.018,n)
        for(let i=0;i<n;i+=2)rod(point(i,h),point(i,h,radius(h)+.024),.022,0xbb8b57,.005,6)
      }
    }
    rod([x,y+.868,z],[x,y+.87,z],.258,oak,.001,n)
    if(close){
      for(let i=-2;i<=2;i++){
        const r=Math.sqrt(.254**2-(i*.086)**2)
        box(x,y+.872,z+i*.086,2*r,.004,.006,tar)
      }
      rod([x+.091,y+.878,z+.13],[x+.091,y+.892,z+.13],.05,honey,.005,8)
    }
  }
}
function splinters(s,b,p){
  const {x,y,z,w,d,side}=p;
  if(p.kind==='rail'){
    // The pointed ends of the timbers remain fixed to the surviving lips.
    for(const sign of [-1,1]){
      const end=(reach,h,offset)=>{
        if(!side)return [x+sign*w*(.5-reach),y+h,z+offset];
        const at=z+sign*d*(.5-reach);
        return [side*hullHalf(s,at)+offset,y+h,at];
      };
      // Two adjacent hits have no intact post between them. Leave a few
      // low splinters in the deck there, never a floating rail fragment.
      const shared=broken(s,'rail:'+side+':'+(p.index+sign));
      for(let i=0;i<(shared?1:6);i++){
        const h=i===5?(side?.83:1.13):.045+i*.086;
        const tip=.06+.11*Math.abs(sin(5*i+x+sign*z));
        b.rod(end(0,h,0),end(tip,h+.075*cos(i*7+z),.09*sin(i+x)),i===5?.085:.066,
          i%2?honey:oak,.002,4);
      }
    }
  }else{
    // Flattened, charred fragments no longer provide cover.
    for(let i=0;i<8;i++){
      const t=x+z+i*2.39,dx=w*cos(t),dz=d*sin(t);
      b.rod([x+dx*.15,y+.035,z+dz*.17],[x+dx*.58,y+.04+.09*sin(i)**2,z+dz*.62],
        .064,[tar,oak,honey,iron][i%4],.008,4);
    }
  }
}
// All intact fittings share one draw. Retain the original geometry and
// rewrite its index only on a break/repair, keeping even distant ships in
// one draw. The shorter index also governs the triangles split in a wreck.
function fitScenery(s,group,kit=batch(),finish){
  const data=group.userData,ranges=[],offset=kit.count();
  for(const p of scenery(s)){
    const first=kit.count();
    if(p.kind==='rail')railing(s,kit,p,data.detail);
    else if(data.detail===2||data.detail&&!p.level)stowage(s,kit,p,data.detail===2);
    else continue;
    ranges.push({p,first,end:kit.count()});
  }
  const tail=kit.count();
  finish?.();
  const mesh=kit.baked(group,data.detail?timber:null);
  data.fittings={mesh,ranges,offset,tail};
}
function refreshScenery(group,s){
  const f=group.userData.fittings;
  if(!f)return;
  const key=sceneryKey(s);
  if(f.key===key)return;
  f.key=key;
  let geo=f.mesh.geometry;
  if(f.fragments){
    f.fragments.removeFromParent();f.fragments.geometry.dispose();f.fragments.material.dispose();
    f.fragments=null;
  }
  if(!geo.index){
    if(!f.ranges.some(r=>broken(s,r.p.id)))return;
    geo=privateGeometry(f.mesh);
    const n=geo.attributes.position.count;
    geo.setIndex(new T.BufferAttribute(n>65535?new Uint32Array(n):new Uint16Array(n),1));
    for(let i=0;i<f.offset;i++)geo.index.array[i]=i;
  }
  const debris=batch(),index=geo.index.array;
  let count=f.offset;
  for(const {p,first,end} of f.ranges){
    if(broken(s,p.id)){
      if(group.userData.detail)splinters(s,debris,p);
    }else for(let i=first;i<end;i++)index[count++]=i;
  }
  for(let i=f.tail;i<geo.attributes.position.count;i++)index[count++]=i;
  geo.setDrawRange(0,count);geo.index.needsUpdate=true;
  f.fragments=debris.mesh(group);
  if(f.fragments)f.fragments.name='Shattered timbers';
}
// Distinct figureheads can be identified before the rig and galleries
// resolve. They live in the ship batches, never a scene node per scale.
function figurehead(s,kit,lights,detail){
  if(s.kind<20||!s.prizeOnly)return;
  if(s.major)return patrolProw(s,s.kind-firstAdmiral,kit,lights,detail);
  const {rod,quad}=kit,L=s.length,B=s.beam,D=s.deck,stem=-L*.5;
  const amber=0xffba40,bronze=0xb55727,azure=0x165ba1,sea=0x168a94,pearl=0x97ffff;
  if(s.kind===20){
    // The gun projects between the eyes. Paired coils wrap under the
    // stem and end well below the traversing muzzle.
    const at=(x,y,z)=>[x,D+y,stem+z];
    rod(at(0,-2.82,1.8),at(0,-1.64,-2.45),2.28,0x173951,1.39,12);
    rod(at(0,-1.64,-2.45),at(0,-1.3,-3.2),1.39,sea,.14,12);
    for(const side of [-1,1]){
      const eye=(r,x,n,k)=>lights.rod(at(side*1.15,-1.08,-2.26),at(side*x,-1.02,-2.84),r,n,.01,k);
      eye(.72,1.57,amber,12);eye(.31,1.73,eb,8);
      for(let j=0;j<4;j++){
        if(!detail&&j===1)continue;
        const coil=t=>at(side*(1.1+(j+.7)*1.24*t+.86*sin(t*5.24)),
          -2.3+1.68*sin(t*6.28+j*.95)-.43*t,-1.51-5.3*sin(2.9*t)+.7*j+1.68*t);
        const n=detail?17:8;
        for(let i=0;i<n;i++){
          const a=coil(i/n),b=coil((i+1)/n);
          rod(a,b,.43-.37*i/n,j%2?sea:0x29536a,.43-.37*(i+1)/n,detail?7:3);
          if(detail&&i%2&&i<n-3)rod(a,[a[0],a[1]+.07,a[2]-.45+.3*i/n],.145,amber,.04,6);
        }
      }
    }
    return;
  }
  const divine=s.kind===22;
  const jewel=divine?pearl:amber,base=divine?azure:bronze;
  const center=stem-L*.055;
  const pt=(x,y,z)=>[B*x,D+B*y,center+B*z];
  rod(pt(0,-.25,.31),pt(0,.005,0),B*.055,base,B*.045,9);
  // A sculpted fan of gilt feathers or a pair of blue crested fins.
  for(const side of [-1,1]){
    const n=divine?6:8;
    for(let i=0;i<n;i++){
      const u=i/n;
      const root=pt(0,-.06+.082*u,.06);
      const tip=pt(side*(.18+.14*u),.26-.41*u,.05+.34*u);
      const a=pt(side*.137,.022-.19*u,.066+.21*u);
      const b=pt(side*.158,.145-.196*u,.047+.21*u);
      quad(root,a,tip,b,i%2?base:divine?sea:0xe3992e);
      rod(b,tip,.18,divine?pearl:bone,.024,5);
      if(detail)rod(root,tip,.104,amber,.032,5);
    }
  }
  if(divine){
    // Three prongs, with the two barbs curving out around a luminous pearl.
    for(const d of [-1,0,1]){
      const tip=pt(d*.128,d?.28:.38,-.16);
      const neck=pt(d*.128,d?.191:.29,-.119);
      rod(pt(0,-.18,.12),pt(d*.128,.012,-.05),.44,amber,.29,8);
      rod(pt(d*.128,.012,-.05),neck,.32,amber,.26,8);
      rod(neck,tip,.92,bone,.008,6);
      rod(neck,tip,.78,amber,.03,4);
    }
  }else{
    for(let i=0;i<19;i++){
      const a=TAU*i/19;
      const p=r=>pt(r*sin(a),.014+r*cos(a),-.06);
      rod(p(.08),p(i%2?.17:.145),.37,amber,.035,5);
    }
  }
  rod(pt(0,.014,.03),pt(0,.014,-.11),B*.093,amber,B*.091,16);
  lights.rod(pt(0,.014,-.11),pt(0,.014,-.144),B*.073,jewel,.09,16);
}
// Firearms and collision checks use the root matrix even behind the camera.
// Only skip the render hierarchy, never the rolling deck transform.
class ShipGroup extends T.Group{
  updateMatrixWorld(force){
    if(this.visible)super.updateMatrixWorld(force);
    else this.updateWorldMatrix(false,false);
  }
}
// At long range draw each vessel in a single call. Keep rows, faction colour,
// bowsprit and the full sail silhouette so the class reads on the horizon.
function distant(s,ensign,group){
  const L=s.length,B=s.beam,D=s.deck, w=z=>hullHalf(s,z),
    kit=batch(),{quad,rod}=kit;
  group.userData.detail=0;
  for(let j=0;j<8;j++){
    const a=L*(j/8-.5),b=a+L/8;
    quad([-w(a),D,a],[w(a),D,a],[w(b),D,b],[-w(b),D,b],honey);
    for(const side of [-1,1]){
      const wall=(y,h,color)=>quad([side*w(a),y,a],[side*w(b),y,b],[side*w(b),h,b],[side*w(a),h,a],color);
      wall(-B*.24,1.25,oak);
      for(let l=1;l<=s.rows;l++){
        const y=D-l*2.65;
        wall(y,y+1.55,design(s)[6]);wall(y+1.55,y+2.65,l===1?s.color:oak);
      }
    }
  }
  for(const side of [-1,1]){
    const z=side*L*.5;
    const top=side===1?D:D+.76;
    quad([-w(z),-2,z],[w(z),-2,z],[w(z),top,z],[-w(z),top,z],s.color);
  }
  // Distant warships keep open gunports, rails, shrouds and quarterlights
  // in the same draw as the hull. Only interiors and operable fittings drop.
  for(const side of [-1,1])for(let l=1;l<=s.rows;l++){
    const n=gunCount(s,l),y=D-l*2.65+.92;
    for(let i=0;i<n;i++){
      const z=(i-(n-1)*.5)*L*.74/n,x=w(z)*side;
      kit.box(x,y,z,.58,1.08,1.08,eb);
      kit.box(x+side*.4,y,z,1.12,.44,.44,iron);
    }
  }
  for(let i=-2;i<=2;i++)kit.box(i*w(L*.5)*.35,D-.94,L*.5+.04,B*.086,.81,.12,brass);
  kit.box(0,D+.26,L*.31,B*.29,.45,L*.08,oak);
  kit.box(0,D+.47,capZ(s),B*.19,.88,1.27,honey);
  for(const v of deckGuns(s)){
    if(v.type==='siege'){
      kit.box(0,D+.63,v.z,v.width,1.14,v.depth,oak);
      rod([0,D+v.height,v.z+1],[0,D+v.height,v.z-6.05],1.13,iron,.73,7);
      continue;
    }
    kit.box(v.x,D+.62,v.z,.5,1.26,.5,oak);
    rod([v.x,D+1.29,v.z],[v.x-1.54*sin(v.base),D+1.35,v.z-1.54*cos(v.base)],.22,iron,.15,4);
  }
  const tip=[0,D+L*.071,-L*.677];
  if(s.kind!==20)rod([0,D,-L*.42],tip,.2,honey,.11,3);
  figurehead(s,kit,kit,0);
  let prev=s.kind===20?null:tip;
  for(const at of mastLocations(s)){
    const z=at*L,H=sparHeight(s,at),
      top=[0,D+H,z],tiers=s.kind===22?5:L>61?4:L>29?3:2;
    rod([0,D,z],top,B*.022,oak,.08,3);
    if(prev)rod(prev,top,.064,tar,.064,3);
    prev=top;
    for(const side of [-1,1])for(const shift of [-1,1])
      rod([side*w(z)*.92,D+.4,z+shift*L*.058],[0,D+H*.62,z],.055,rope,.05,3);
    kit.box(0,D+H*.6,z,1.55,.43,1.55,tar);
    const index=mastLocations(s).indexOf(at),type=cut(s,index);
    if(type!=='S'){
      const p=foreAndAft(s,at,type);
      for(let j=0;j<4;j++)quad(p(j/4,0),p((j+1)/4,0),p((j+1)/4,1),p(j/4,1),design(s)[7]);
      rod(p(0,0),p(1,0),.1,oak,.1,3);
      continue;
    }
    for(let j=0;j<tiers;j++){
      const y=D+4.35+(H-6)*(j+1)/tiers, h=(H-6)/tiers*.92,
        w=B*.86*design(s)[3]*(at>.12?.72:1)*(1-.58*j/tiers), n=tint(s,j,tiers,ensign);
      for(const side of [-1,1]){
        const x=w*side;
        quad([0,y,z],[x,y,z],[x,y-h*.5,z-h*.22],[0,y-h*.5,z-h*.39],n);
        quad([0,y-h*.5,z-h*.39],[x,y-h*.5,z-h*.22],[x*1.08,y-h,z],[0,y-h*.9,z],n);
      }
    }
  }
  const [,y,z]=prev;
  fitScenery(s,group,kit,()=>quad(prev,[B*.29,y,z+B*.55],[B*.29,y-B*.29,z+B*.55],[0,y-B*.29,z],ensign));
  return group;
}
function buildHull(group,s,detail,half){
  const data=group.userData, L=s.length,B=s.beam,D=s.deck,
    mid=detail>=1, close=detail>=2, paint=s.color||0x215876,
    kit=batch(), lights=batch(), {box,rod,quad}=kit, sides=[-1,1],
    step=close?44:mid?20:10, end=L*.5;
  const keel=-B*.29;
  const zs=Array.from({length:step+1},(_,i)=>L*(i/step-.5));
  function skin(b,side,z,Z,y,Y,n){
    b.quad([side*half(z,y),y,z],[side*half(Z,y),y,Z],[side*half(Z,Y),Y,Z],[side*half(z,Y),Y,z],n,(Z-z)/6,(Y-y)/3,z/6,y/3);
  }
  function floor(y,left,right,z,Z,n){
    const a=left*half(z,y), b=right*half(z,y), c=right*half(Z,y),d=left*half(Z,y);
    quad([a,y,z],[d,y,Z],[c,y,Z],[b,y,z],n,(Z-z)/6,(b-a)/3,z/6,a/3);
  }
  // Split every gun deck at exact port boundaries, leaving actual apertures.
  for(const side of sides){
    const wall=mid?batch():kit, guns=close?batch():kit,segments=[];
    for(let j=0;j<step;j++){
      const z=zs[j],Z=zs[j+1];
      skin(wall,side,z,Z,keel,keel*.5,0x6b3929);skin(wall,side,z,Z,keel*.5,.5,0x9e4521);
      skin(wall,side,z,Z,.5,1.25,tar);
      sheer(s,wall,half,side,z,Z,close);
    }
    for(let level=1;level<=s.rows;level++){
      const y=D-level*2.65, gy=y+.92;
      const count=gunCount(s,level);
      const spacing=.74*L/max(1,count), r=min(.5,spacing*.3), cuts=zs.slice();
      for(let k=0;k<count;k++){
        const z=spacing*(k-(count-1)*.5),x=side*half(z);
        cuts.push(z-r,z+r);
        if(!mid)continue;
        // Port jambs, lids and inner ribs share the alpha cut with the planking.
        // A detached carriage keeps its independent recoil and damage state.
        const {box}=wall
        box(x-side*.19,gy+.49,z,.6,.07,2*r,honey);
        if(close){
          for(const d of sides){
            box(x+side*.028,gy,z+d*(r+.034),.18,.99,.091,eb)
            box(x+side*.029,gy+d*.486,z,.17,.082,2*r+.16,eb)
          }
          box(x+side*.062,gy+.58,z,.14,.16,2*r+.25,oak)
          for(const d of sides)box(x+side*.156,gy+.58,z+d*r*.7,.041,.17,.084,brass)
        }
        box(x+side*.18,gy+.54,z,.39,.065,2*r,brass);
        const scale=carriage(s),axis=(d)=>[x+d*side*(d<0?scale:1),gy,z];
        const first=guns.count();
        if(!close){
          // Open ports must lead to a gun room, even across a channel.
          // Carry the carriage, cheeks, thresholds and framing in the same
          // two draws as the hull. No flat backdrop across the firing lane.
          guns.box(x-side*.94*scale,y+.416,z,1.61*scale,.568,.717,0x5d2f23)
          guns.box(x-side*.76*scale,y+.718,z,1.22*scale,.156,.67,0x9d512b)
          for(const d of sides)wall.box(x-side*.12,gy,z+d*(r+.061),.45,1.021,.122,tar)
          wall.box(x-side*.168,y+.437,z,.468,.089,2*r,0x723823)
        }
        if(!close){
          guns.rod(axis(-.26),axis(-.16),.241,0x2c313e,.237,9)
          guns.rod(axis(.46),axis(.505),.235,0x58616e,.227,9)
        }
        guns.rod(axis(close?-1.81:-1.66),axis(.765),.268,iron,.186,close?16:10);
        guns.rod(axis(.64),axis(.8),.216,0x2e3945,.226,close?16:10);
        if(s.refit?.[1])guns.rod(axis(.591),axis(.709),.224,brass,.228,close?14:7);
        guns.rod(axis(.8),axis(.802),.226,0x788394,.147,close?16:10);
        guns.rod(axis(.802),axis(.803),.147,0x090c16,.001,close?16:10);
        if(close){
          const exteriorEnd=guns.count()
          for(const [a,r] of [[-1.78,.284],[-1.53,.277],[-1.17,.263],[-.66,.245],[.38,.212]]){
            guns.rod(axis(a),axis(a+.054),r,0x253340,r,14)
            guns.rod(axis(a+.054),axis(a+.074),r,0x727c89,r,14)
          }
          guns.rod(axis(-1.81),axis(-1.95),.27,0x354053,.092,14)
          guns.rod(axis(-1.95),axis(-2.04),.107,brass,.08,10)
          guns.rod(axis(-2.04),axis(-2.05),.08,eb,.001,9)
          const tubeEnd=guns.count()
          guns.box(x-side*1.08*scale,y+.39,z,1.65*scale,.235,.72,oak)
          for(const l of sides){
            guns.box(x-side*1.05*scale,y+.614,z+l*.279,1.59*scale,.345,.147,0xb5582a)
            guns.box(x-side*.91*scale,y+.82,z+l*.279,.97*scale,.117,.14,honey)
            guns.box(x-side*.96*scale,y+.663,z+l*.361,.123,.419,.03,iron)
            for(const d of [-.55,-1.56]){
              const a=x+side*d*scale
              const at=(t,h=.24)=>[a,y+h,z+l*t]
              guns.rod(at(.33),at(.485),.239,eb,.239,12)
              guns.rod(at(.485),at(.49),.237,iron,.193,12)
              guns.rod(at(.49),at(.493),.195,honey,.001,12)
              guns.rod(at(.493),at(.54),.093,iron,.091,9)
              guns.rod(at(.54),at(.548),.09,brass,.001,9)
              guns.rod(at(.348,.683),at(.384,.683),.038,brass,.001,7)
            }
          }
          segments.push({id:[side,level,k].join('/'),first,exteriorEnd,tubeEnd,end:guns.count(),x,y});
        }
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i++){
        const z=cuts[i-1],Z=cuts[i],k=((z+Z)*.5)/spacing+(count-1)*.5;
        if(Z-z<.0001)continue;
        const hole=Math.round(k)>=0&&Math.round(k)<count&&Math.abs(k-Math.round(k))<r/spacing;
        skin(wall,side,z,Z,y,y+.44,0x8c3b24);
        if(!hole||!mid)skin(wall,side,z,Z,y+.44,y+1.38,hole?eb:design(s)[6]);
        skin(wall,side,z,Z,y+1.38,y+1.54,brass);
        skin(wall,side,z,Z,y+1.54,y+2.48,level===1?paint:oak);
        skin(wall,side,z,Z,y+2.48,y+2.65,brass);
      }
    }
    if(mid){
      for(let l=1;l<=s.rows;l++){
        const count=gunCount(s,l),y=D-l*2.65
        for(let j=1;j<count;j++){
          const z=.74*L/count*(j-count*.5),x=side*(half(z)-.15)
          wall.box(x,y+1.31,z,.19,2.59,.12,oak)
          if(close)wall.rod([x,y+1.77,z],[x-side*.73,y+2.49,z],.095,tar,.108,5)
        }
      }
      const m=wall.baked(group,weathered),g=m.geometry,p=g.attributes.position,uv=new Float32Array(2*p.count);
      for(let i=0;i<p.count;i++){uv[2*i]=p.getZ(i)/L+.5;uv[2*i+1]=(p.getY(i)-keel)/(D-keel)}
      g.setAttribute('uv1',new T.BufferAttribute(uv,2));
      data.masks.push({side,m});
    }
    if(close)data.guns.push({side,bank:guns.baked(group),segments});
  }
  fitScenery(s,group);
  // Stern galleries, painted timbers, transom fan and gilded windows
  for(const z of [-end,end]){
    for(const [y,Y] of [[keel,keel*.5],[keel*.5,1.25],[1.25,z>0?D:D+.42]]){
      quad([-half(z,y),y,z],[half(z,y),y,z],[half(z,Y),Y,z],[-half(z,Y),Y,z],paint,half(z)/3,(Y-y)/3);
    }
  }
  const W=half(end)*2;
  if(close){
    const width=W*.53;
    const plate=new T.Mesh(new T.PlaneGeometry(width,width/8),
      new T.MeshLambertMaterial({map:transomPlate(s.name)}));
    plate.position.set(0,D+.139,end+.481);
    plate.material.addEventListener('dispose',()=>plate.material.map.dispose());
    group.add(plate);data.plate=plate;data.name=s.name;
  }
  for(let l=1;l<=(mid?min(3,s.rows):1);l++){
    const y=D-2.65*l;
    box(0,y+.25,end+.09,W*1.04,.27,.34,brass);
    box(0,y+2.41,end+.1,W*1.05,.26,.39,honey);
    const panes=Math.min(7,Math.max(3,Math.round(W/1.9)));
    for(let i=0;i<panes;i++){
      const w=W*.91/panes,x=(i-(panes-1)*.5)*w;
      box(x,y+1.37,end+.06,w*.84,1.68,.13,0x102739);
      box(x,y+1.37,end+.141,w*.69,1.42,.043,0x18404e);
      if(mid){
        const edge=w*.38
        for(const d of sides){
          box(x+d*edge,y+1.28,end+.19,.085,1.55,.097,brass)
          rod([x+d*edge,y+2.04,end+.19],[x,y+2.28,end+.19],.068,brass,.068,7)
          box(x,y+1.27+d*.258,end+.18,w*.73,.053,.07,0xe3953f)
        }
        box(x,y+1.39,end+.18,.061,1.76,.072,honey)
        box(x,y+.516,end+.19,w*.863,.092,.123,brass)
        box(x+w*.48,y+1.37,end+.15,.108,2.04,.146,oak)
        if(close)for(const d of sides)box(x+d*w*.178,y+1.782,end+.167,w*.263,.038,.009,0x71a8ac)
      }
    }
  }
  for(let j=0;j<step;j++){
    const a=zs[j],b=zs[j+1];
    floor(keel,-1,1,a,b,tar);
    if(close){
      for(let l=1;l<=s.rows;l++){
        const y=D-l*2.65;
        if(j%4===0&&Math.abs(a-L*.22)>1.32)box(0,y+2.52,a,half(a)*1.97,.175,.26,tar);
      }
    }
  }
  // A closed lower deck prevents swells and sky showing through ports
  // on other ships, even when the player is not on board.
  for(let l=0;l<=s.rows;l++){
    const y=D-l*2.65, hatch=L*.22;
    const cuts=close&&l<s.rows?[...zs,hatch-1.05,hatch+1.05].sort((a,b)=>a-b):zs;
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];
      if(a>=hatch-1.05&&b<=hatch+1.05&&close&&l<s.rows){
        for(const side of sides)floor(y,side*.2,side,a,b,deckwood);
      }else floor(y,-1,1,a,b,!close&&l?0x764631:deckwood);
    }
    if(close&&l<s.rows){
      const w=half(hatch)*.4;
      for(const side of sides){
        box(side*w*.5,y+.04,hatch,.14,.11,2.32,brass);
        rod([side*w*.48,y,hatch-1],[side*w*.48,y-2.6,hatch+1],.12,oak);
        rod([side*w*.48,y+.86,hatch-1],[side*w*.48,y-1.8,hatch+1],.05,brass);
        box(side*w*.48,y+.45,hatch-1,.09,.9,.09,honey);
      }
      for(let j=0;j<10;j++)box(0,y-j*.265-.1,hatch-1+j*.2,w,.14,.25,oak);
    }
  }
  if(mid){
    const foot=D-min(3,s.rows)*2.65,center=end+.29
    for(const d of sides){
      rod([d*W*.52,foot+.07,center],[d*W*.48,D+.16,center],.17,brass,.129,8)
      rod([d*W*.52,foot+.07,center],[d*W*.41,foot-.84,center],.15,brass,.143,8)
      rod([d*W*.41,foot-.84,center],[0,foot-.94,center],.13,honey,.119,7)
      for(const h of [-.44,.41])rod([0,foot-.39+h,center+.02],[d*.645,foot-.39,center+.02],.076,brass,.073,8)
    }
    box(0,foot-.38,end+.108,.957*W,.87,.25,paint)
  }
  function lamp(x,y,z) {
    if(!close){
      lights.box(x,y,z,.23,.41,.23,0xffce74)
      for(const d of sides)box(x,y+d*.23,z,.32,.085,.32,brass)
      return
    }
    const a=(h)=>[x,y+h,z],P=(i,h,r)=>[x+r*cos(i*TAU/6),y+h,z+r*sin(i*TAU/6)]
    lights.rod(a(-.209),a(.21),.134,0xffd780,.177,6)
    for(let i=0;i<6;i++){
      rod(P(i,-.21,.135),P(i,.217,.181),.015,eb,.016,5)
      rod(P(i,.279,.211),a(.429),.016,brass,.007,4)
    }
    for(const [h,r,R] of [[-.271,.119,.169],[-.217,.169,.152],[.189,.186,.227],[.244,.225,.215]]){
      rod(a(h),a(h+.051),r,brass,R,6)
    }
    rod(a(.293),a(.428),.211,tar,.043,6)
    rod(a(.414),a(.507),.057,brass,.018,7)
    rod(a(-.281),a(-.515),.071,tar,.048,7)
    rod(a(.008),a(.031),.166,tar,.166,6)
  }
  for(const side of sides){
    box(side*W*.46,D+.73,end,.21,1.6,.22,oak);
    lamp(side*W*.46,D+1.6,end);
    if(mid){
      rod([side*W*.46,D+.86,end],[side*W*.46,D+1.39,end],.124,brass,.116,8)
    }
  }
  quarter(s,kit,lights,half,close)
  stem(s,kit,half,close)
  const staffX=-.205*W,staffZ=end+.21,fly=max(3.17,min(6.25,B*.472));
  const staffY=D+2.1+fly*.475;
  rod([staffX,D+.5,staffZ],[staffX,staffY+.1,staffZ],.084,oak,.055,7);
  rod([staffX,staffY+.1,staffZ],[staffX,staffY+.32,staffZ],.135,brass,.022,7);
  for(const side of sides){
    for(const u of [-.32,.06,.315]){
      const z=L*u,x=side*half(z);
      box(x,D+.72,z,.16,1.43,.175,oak);
      lamp(x,D+1.54,z);
    }
    // Anchors lashed just outboard of the catheads
    const az=-L*.347,ax=side*(half(az)+1.15);
    box(ax-side*1.09,D+1,az,2.6,.22,.23,oak);
    rod([ax,D+1.1,az],[ax,D-1.27,az],.106,iron);
    rod([ax,D+.54,az-.79],[ax,D+.54,az+.79],.125,tar);
    for(const dir of sides){
      rod([ax,D-1.25,az],[ax,D-.71,az+.71*dir],.13,iron);
      rod([ax,D-.81,az+.64*dir],[ax,D-.32,az+.79*dir],.225,iron,.013);
    }
    // Outboard rescue ladders. The swimmer aims for these exact rungs.
    if(mid)for(const frac of ladders(s)){
      const z=L*frac,x=side*(half(z)+.43);
      for(const j of sides){
        rod([x,-.6,z+j*.38],[x,D+.92,z+j*.38],.048,bone);
        rod([x,D+.92,z+j*.38],[x-side*.52,D+.81,z+j*.38],.05,rope);
      }
      for(let y=D+.68;y>-.5;y-=.35){
        if(close){
          rod([x,y,z-.43],[x,y,z+.43],.061,honey,.061,8)
          for(const sign of sides)rod([x,y-.071,z+sign*.38],[x,y+.072,z+sign*.38],.076,oak,.076,6)
        }else box(x,y,z,.13,.085,.86,honey)
      }
      for(const sign of sides)rod([x,D+.82,z+sign*.38],[x,D+.96,z+sign*.38],.068,brass,.068,6)
    }
    if(close){
      // Dark margin boards with a line of gilded inlay trace the deck edge.
      for(let j=0;j<step;j++){
        const a=zs[j],b=zs[j+1],p=(z,f,y)=>[side*half(z)*f,D+y,z];
        quad(p(a,.91,.017),p(b,.91,.017),p(b,1,.017),p(a,1,.017),tar);
        quad(p(a,.923,.022),p(b,.923,.022),p(b,.935,.022),p(a,.935,.022),brass);
      }
    }
  }
  if(close){
    // Compass rose inlaid around the wheel, with two brass binnacles.
    const r=min(B*.173,L*.066),z=L*.31;
    const p=(t,w,h)=>[r*w*sin(t),D+h,z+r*w*cos(t)];
    for(let i=0;i<32;i++){
      const t=i*TAU/32,u=t+TAU/32;
      quad(p(t,.001,.016),p(t,1,.016),p(u,1,.016),p(u,.001,.016),tar);
      quad(p(t,.85,.021),p(t,.899,.021),p(u,.899,.021),p(u,.85,.021),brass);
      if(i%4===0){
        const tip=p(t,i%8?.61:.96,.029);
        quad(p(t,0,.029),p(t-.72,.24,.029),tip,p(t,.1,.029),bone);
        quad(p(t,0,.029),p(t+.72,.24,.029),tip,p(t,.1,.029),brass);
      }
    }
    for(const d of sides){
      const x=d*wheelPost(s);
      box(x,D+.57,z,.51,1.13,.49,paint);
      box(x,D+1.12,z,.56,.09,.56,brass);
      box(x,D+.14,z,.64,.19,.64,tar);
      lamp(x,D+1.42,z);
    }
    // Fore capstan and grated hatches, flush with the planking.
    const cz=capZ(s);
    for(const [y,h,w,n] of [[0,.18,.61,tar],[.18,.97,.41,oak],[.97,1.21,.58,brass],[1.21,1.24,.58,tar]]){
      rod([0,D+y,cz],[0,D+h,cz],w,n,w,10);
    }
    rod([0,D+1.24,cz],[0,D+1.26,cz],.58,honey,.001,10);
    for(let j=0;j<4;j++)box(0,D+.24+j*.22,cz,.87,.084,.87,iron);
    for(let j=0;j<6;j++){
      const t=TAU*j/6;
      rod([0,D+1.06,cz],[capRadius(s)*cos(t),D+1.06,cz+capRadius(s)*sin(t)],.059,honey);
    }
    if(L>32)for(const u of [-.154,.061]){
      const z=L*u;
      box(0,D+.024,z,2.44,.051,2.38,tar);
      for(let j=-5;j<=5;j++){
        box(.22*j,D+.068,z,.079,.045,2.29,honey);
        box(0,D+.071,z+.22*j,2.29,.039,.079,oak);
      }
    }
  }
  if(close){
    // Gold-handled ship wheel and binnacle
    const z=L*.31;
    box(0,D+.53,z-.16,.26,1.06,.29,honey);
    box(0,D+.15,z-.16,.58,.29,.51,tar);
    const wheel=batch(),axle=(dz)=>[0,0,dz];
    for(let i=0;i<12;i++){
      const t=TAU*i/12;
      const p=(a,r,dz=0)=>[r*cos(a),r*sin(a),dz];
      wheel.rod(p(t,0),p(t,.78),.035,honey,.04,8);
      wheel.rod(p(t,.68),p(t,.78),.048,brass,.057,9);
      wheel.rod(p(t,.78),p(t,.826),.059,brass,.017,9);
      for(let j=0;j<3;j++){
        const u=t+TAU*j/36,U=u+TAU/36;
        wheel.rod(p(u,.553),p(U,.553),.069,tar,.069,7);
        wheel.rod(p(u,.591,.053),p(U,.591,.053),.017,brass,.017,4);
      }
      wheel.rod(p(t,.553,-.078),p(t,.553,.079),.045,brass,.043,6)
    }
    wheel.rod(axle(-.189),axle(.09),.148,brass,.131,12)
    wheel.rod(axle(.09),axle(.155),.134,oak,.087,12)
    wheel.rod(axle(.155),axle(.158),.087,brass,.001,12)
    data.wheel=wheel.baked(group)
    data.wheel.position.set(0,D+1,z)
    const w=half(L*.32);
    for(let d of sides){
      box(d*(w+.82)/2,D-1.325,L*.32,w-.82,2.65,.16,paint);
      box(d*.82,D-1.325,L*.32,.15,2.65,.27,brass);
      lamp(d*1.06,D-.7,L*.32-.18);
      box(d*(W*.36),D-2.22,L*.445,W*.21,.85,L*.07,oak);
      box(d*(W*.36),D-1.72,L*.445,W*.23,.15,L*.08,burgundy);
    }
    box(0,D-2.12,L*.422,1.57,.86,1.05,oak);
    box(0,D-1.66,L*.422,1.75,.08,1.18,brass);
    box(0,D-1.6,L*.422,1.49,.026,.91,bone);
    if(L>32){
      // The chartroom sits inside the existing stern bulkhead, directly
      // aft of the stair. Follow its brass threshold and carpet.
      const y=D-2.65,desk=L*.422,w=half(L*.4);
      box(0,y+.014,L*.396,w*1.11,.028,L*.143,burgundy);
      for(const side of sides){
        box(side*w*.51,y+.034,L*.396,.066,.013,L*.136,brass);
        for(let j=0;j<5;j++)box(side*w*(.89-.14*j),y+2.1,L*.32+.11,.055,.92,.09,honey);
        rod([side*.62,y+1.09,desk-.29],[side*.62,y+1.44,desk-.29],.055,bone);
        lights.box(side*.62,y+1.51,desk-.29,.071,.14,.071,0xffdd87);
        // Additional gold-framed inner lantern windows.
        for(let j=0;j<3;j++){
          const x=side*W*(.072+.152*j);
          box(x,y+1.42,end-.041,W*.14,1.68,.067,honey);
          lights.box(x,y+1.42,end-.083,W*.125,1.5,.035,0xffbf72);
          box(x,y+1.42,end-.108,.052,1.55,.034,tar);
          box(x,y+1.42,end-.11,W*.13,.052,.034,tar);
        }
      }
      for(let i=0;i<8;i++){
        const x=.43*cos(i*3.91),z=desk+.32*sin(i*4.2);
        box(x,y+1.068,z,.128,.007,.097,0x408970);
        rod([x,y+1.08,z],[x+.03,y+1.15,z],.014,burgundy);
      }
    }
    for(let j=1;j<=s.rows;j++){
      const y=D-j*2.65;
      for(let i=-1;i<=1;i++)lamp(B*(i===1?.24:.09),y+2.19,L*.24*i);
    }
  }
  // Bowsprit, gilded beakhead and shrouds
  const tip=[0,D+L*.071,-L*.677];
  figurehead(s,kit,lights,detail);
  if(s.kind!==20){
    rod([0,D+.24,-L*.39],tip,.19,honey,.085);
    rod([0,D-2,-end],tip,.035,tar);
  }
  if(s.kind!==20)for(let side of sides){
    const p=[side*B*.1,D+.22,-L*.485];
    rod(p,tip,.033,tar);
    rod(p,[0,D+.61,-L*.56],.17,brass,.08);
    rod([0,D-1,-L*.485],[0,D+.61,-L*.56],.18,brass,.14);
  }
  const masts=mastLocations(s);
  // Flying jib and staysail curve in opposite planes to the square sails.
  const forward=masts[0]*L, height=sparHeight(s,masts[0]);
  const jib=batch();
  if(s.kind!==20)for(const [start,peak,base] of [[-.657,.91,-.444],[-.518,.61,-.36]]){
    function panel(u,v){
      return [L*.023*sin(Math.PI*u)*(1-v),D+L*.074*(1-v)+height*peak*v,
        (1-v)*L*(start+(base-start)*u)+forward*v];
    }
    const steps=close?8:4;
    for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
      const u=i/steps,U=(i+1)/steps,v=j/steps,V=(j+1)/steps;
      jib.quad(panel(u,v),panel(U,v),panel(U,V),panel(u,V),design(s)[7],1/steps,1/steps,u,v);
    }
    rod(panel(1,0),[0,D+.52,forward],.027,rope,.027,3);
  }
  data.jib=jib.baked(group,canvas);
  // Each silhouette has its own use for the outer rails. Keep additions
  // outboard so they do not close the main passage or pierce the gun decks.
  if(s.role==='gunship'||s.role==='raider'){
    // Outboard iron shot racks or hooked boarding irons, clear of the gun arcs.
    for(const side of sides)for(const at of [-.33,-.275,.284,.341]){
      const z=L*at,x=side*(half(z)+.19);
      if(s.role==='gunship'){
        box(x,D+.34,z,.27,.55,1.64,paint);
        box(x,D+.65,z,.4,.11,1.71,brass);
        for(let i=-2;i<=2;i++)rod([x,D+.68,z+i*.31],[x,D+.85,z+i*.31],.095,iron,.065,5);
      }else{
        const tip=[x+side*.23,D+1.78,z-.48];
        rod([x,D+.12,z],tip,.086,iron,.065,6);
        for(const dir of [-1,1])rod(tip,[tip[0],D+1.44,tip[2]+dir*.31],.086,brass,.024,5);
      }
    }
  }
  if(s.kind===7||s.role==='galley'){
    // Sweeps pivot together at the oarlocks. One dynamic batch per bank.
    data.sweeps=[];
    for(const side of sides){
      const sweeps=batch();
      const count=Math.max(18,Math.round(L/3));
      for(let k=0;k<count;k++){
        const z=L*(k-(count-1)*.5)*.63/count, x=side*half(z);
        if(ladders(s).some(at=>Math.abs(z-at*L)<1.13))continue;
        const start=[x,D-.43,z],tip=[x+side*B*.69,-.24,z+1.43];
        const root=tip.map((v,i)=>v*.76+start[i]*.24);
        sweeps.rod(start,root,.09,oak,.085,5);
        sweeps.rod(root,tip,.168,brass,.267,5);
        rod([x,D-.53,z],[x+side*.2,D-.53,z],.23,iron,.17,7);
        // Copper rimmed shields along the long waist
        const a=x+side*.115;
        rod([a,D+.29,z],[a+side*.1,D+.29,z],.48,brass,.48,10);
        rod([a+side*.1,D+.29,z],[a+side*.13,D+.29,z],.405,k%2?paint:burgundy,.005,10);
      }
      const bank=sweeps.baked(group),attr=bank.geometry.attributes.position;
      data.sweeps.push({attr,base:attr.array.slice()});
    }
    rod([0,D-2.4,-L*.42],[0,.74,-L*.661],B*.115,brass,.09,8);
  }
  if(s.role==='citadel'||s.major&&s.role==='battery'||[8,12,16,17,18,19,21,22].includes(s.kind)){
    // Outward-flaring stern balconies and illuminated corner turrets
    const span=min(2.5,B*.14),rise=s.kind>15?3.4:2.25;
    for(const side of sides){
      const z=L*.472, x=(half(z)+span*.46)*side;
      for(const dy of [0,-2.65]){
        box(x,D+dy-.27,z,span*1.23,.25,span*2,tar);
        box(x,D+dy-.11,z,span*1.25,.14,span*2.04,brass);
        box(x,D+dy-1.44,z,span,2.43,span*1.83,paint);
        for(let i=-1;i<=1;i++){
          lights.box(x+span*.501*side,D+dy-1.42,z+span*.53*i,.045,1.41,span*.38,0xffb855);
          box(x+span*.55*side,D+dy-1.42,z+span*.53*i,.11,.11,span*.51,tar);
          box(x+span*.55*side,D+dy-1.42,z+span*.53*i,.11,1.44,.074,tar);
        }
      }
      if(s.role==='citadel'){
        // Octagonal watchtowers with glazed beacons and gold battlements.
        const height=8+(s.rows-7)*1.75,glow=[0x92ffda,0xff8845,0xc6a4ff][s.rows-7];
        rod([x,D,z],[x,D+height,z],2.25,paint,1.8,8);
        for(let j=0;j<4;j++){
          const y=D+height*j/4;
          rod([x,y,z],[x,y+.23,z],2.42,brass,2.36,8);
          for(let k=0;k<8;k++){
            const a=k*TAU/8;
            lights.box(x+2.15*sin(a),y+1.1,z+2.15*cos(a),.43,1.32,.43,glow);
          }
        }
        const top=D+height;
        rod([x,top,z],[x,top+.7,z],2.35,iron,2.88,8);
        for(let k=0;k<8;k++){
          const a=k*TAU/8;
          box(x+2.38*sin(a),top+1.12,z+2.38*cos(a),.84,1.2,.84,brass);
        }
        lights.rod([x,top+.7,z],[x,top+4.5,z],1.43,glow,.23,7);
      }else if(s.kind===21){
        // Three gilded lantern tiers with swept eaves and a ruby finial.
        for(let j=0;j<3;j++){
          const y=D+j*2.04,r=span*(.57-.094*j);
          lights.rod([x,y,z],[x,y+1.21,z],r*.81,0xff9f38,r*.81,8);
          rod([x,y+1.2,z],[x,y+1.38,z],r*1.12,brass,r*1.18,8);
          rod([x,y+1.38,z],[x,y+2.1,z],r*1.18,0xa92c25,r*.57,8);
          for(let k=0;k<8;k++){
            const t=k*TAU/8,a=x+r*.82*cos(t),b=z+r*.82*sin(t);
            rod([a,y,b],[a,y+1.28,b],.085,tar,.075,4);
            rod([a,y+1.3,b],[x+r*1.19*cos(t),y+1.69,z+r*1.19*sin(t)],.095,brass,.025,4);
          }
        }
        rod([x,D+6,z],[x,D+7.42,z],.46,brass,.025,7);
        lamp(x,D+7.45,z);
      }else if(s.kind===22){
        // Sapphire beacon with a ring of tall, twisted ivory ribs.
        rod([x,D,z],[x,D+.75,z],span*.61,brass,span*.51,10);
        lights.rod([x,D+.74,z],[x,D+4.73,z],1.04,0x45bee6,.74,10);
        lights.rod([x,D+4.73,z],[x,D+7.62,z],.74,0xbcffff,.02,10);
        for(let j=0;j<8;j++){
          const p=(t,r,h)=>[x+r*cos(t),D+h,z+r*sin(t)],a=j*TAU/8;
          rod(p(a,1.39,.69),p(a+.41,1.17,4.32),.18,bone,.12,6);
          rod(p(a+.41,1.17,4.32),p(a+.76,.41,7.21),.12,brass,.045,6);
        }
        rod([x,D+4.2,z],[x,D+4.4,z],1.3,brass,1.28,10);
        rod([x,D+6.39,z],[x,D+6.5,z],.72,brass,.68,10);
      }else{
        rod([x,D,z],[x,D+rise*.54,z],span*.56,paint,span*.58,8);
        rod([x,D+rise*.54,z],[x,D+rise*.62,z],span*.64,brass,span*.64,8);
        rod([x,D+rise*.62,z],[x,D+rise+.27,z],span*.64,s.kind===19?iron:tar,.038,8);
        lamp(x,D+rise+.34,z);
      }
      for(let i=0;i<4;i++)rod([x+side*span*.41,D-5.14,z+span*(i-1.5)*.43],
        [side*half(z),D-6.08,z+span*(i-1.5)*.43],.124,brass,.094,5);
    }
  }
  if([1,6,7,12,15,17,18,19].includes(s.kind)){
    // A gilded curling prow, with twin bladed horns on the Dread flagship.
    for(let side of sides){
      const crest=t=>[side*B*(.04+.09*sin(t*2.2)),D+B*(-.09+.21*t*t),-L*(.49+.073*t)];
      for(let i=0;i<9;i++)rod(crest(i/9),crest((i+1)/9),B*(.024-i*.0016),
        s.kind===19?0xec9935:brass,B*(.024-(i+1)*.0016),6);
      for(let i=0;i<7;i++){
        const a=crest(i/9),b=crest((i+1)/9);
        quad(a,b,[0,b[1]-.4,b[2]],[0,a[1]-.4,a[2]],paint);
      }
      if(s.kind>=17)for(let j=0;j<11;j++){
        const z=L*(.28+.018*j),x=side*(half(z)+.16);
        rod([x,D+.26,z],[x+side*.55,D+1.3+(j%2)*.64,z+.74],.185,
          s.kind===19?iron:brass,.012,5);
      }
    }
  }
  // Individually framed ribs, kneebraces and hanging lamps inside the hold.
  if(close)for(let level=1;level<=s.rows;level++){
    const y=D-level*2.65,count=gunCount(s,level);
    for(let j=1;j<count;j++){
      const z=.74*L/count*(j-count*.5);
      for(let side of sides){
        const x=side*(half(z)-.15);
        if(j%3===0)lamp(x-side*.33,y+1.85,z);
      }
    }
  }
  if(s.refit?.[4]&&close)for(const side of sides){
    const z=L*.422,x=side*(half(z)-.246),y=D-2.65
    rod([x,y+.04,z],[x,y+1.08,z],.151,iron,.139,9)
    for(const h of [.24,.88,1])rod([x,y+h,z],[x,y+h+.056,z],.17,brass,.17,9)
    rod([x,y+.83,z],[x+side*.42,y+.83,z],.081,iron,.106,8)
    rod([x,y+.98,z],[x,y+1.38,z-.63],.066,oak,.033,5)
  }
  kit.baked(group);lights.baked(group,null,false);
}

export function makeShip(s,detail=2,ensign=ensignColor(s),hulls){
  const group=new ShipGroup(),data=group.userData,L=s.length,B=s.beam,D=s.deck
  const close=detail>=2,mid=detail>=1,half=(z,y=D)=>hullHalf(s,z,y)
  data.detail=detail
  if(detail){
    surfaces()
    data.masks=[];data.guns=[];data.sails=[];data.masts=[]
  }
  const construct=()=>detail?buildHull(group,s,detail,half):distant(s,ensign,group)
  if(hulls)hulls.build(group,s,detail,ensign,construct)
  else construct()
  if(!detail){
    refreshScenery(group,s)
    return group
  }
  // Cloth, colours, stays and yards respond to each ship independently.
  const W=half(L*.5)*2,fly=max(3.17,min(6.25,B*.472))
  data.sternFlag=hoist(group,-.205*W,D+2.1+fly*.475,L*.5+.21,fly,ensign,s)
  const masts=mastLocations(s),sides=[-1,1]
  let prev=s.kind===20?null:[0,D+L*.071,-L*.677]
  // Keep each mast's sails together for rigging damage, furling and wind response.
  masts.forEach((at,i)=>{
    const sparsKit=batch(),{rod}=sparsKit;
    const z=L*at,H=sparHeight(s,at), width=B*1.72*design(s)[3]*(at>.12?.72:1),
          tiers=s.kind===22?5:L>61?4:L>29?3:2, top=[0,D+H,z],rad=spars(s),type=cut(s,i);
    rod([0,D+ (close?-2.65*s.rows:0),z],top,rad,0x874025,.058,mid?14:5);
    const stay=prev&&{start:sparsKit.count(),at:prev[2]}
    if(prev){rod(prev,top,.029,tar);stay.end=sparsKit.count()}
    prev=top;
    const lookout=D+H*.56;
    if(mid){
      rod([0,lookout-.44,z],[0,lookout,z],.39,tar,1.02,10);
      rod([0,lookout,z],[0,lookout+.22,z],1.02,brass,1.02,10);
      if(close){
        for(let j=0;j<12;j++){
          const p=(k,h)=>[.98*cos(k*TAU/12),lookout+h,z+.98*sin(k*TAU/12)];
          rod(p(j,.21),p(j,.91),.035,tar);
          if(j!==1)rod(p(j,.91),p(j+1,.91),.047,honey);
        }
        for(const d of sides)rod([.64+d*.28,D,z+.64],[.64+d*.28,lookout,z+.64],.047,rope);
        for(let y=D+.35;y<lookout;y+=.36)rod([.34,y,z+.64],[.94,y,z+.64],.036,honey);
      }
      for(const [h,c] of [[.045,eb],[.234,oak],[.92,brass],[1.076,brass],[3.02,tar]]){
        rod([0,D+h,z],[0,D+h+.125,z],rad*1.14,c,rad*1.14,12)
      }
      if(close){
        for(let k=0;k<12;k++){
          const a=k*TAU/12,p=d=>[d*rad*cos(a),D+1.052,z+d*rad*sin(a)]
          rod(p(1.08),p(1.225),.045,0xffd979,.028,7)
        }
        for(const side of sides){
          const loop=t=>[side*(rad+.059+.006*t),D+.56+.36*cos(t),z+.29*sin(t)]
          for(let n=0;n<36;n++)rod(loop(n*.52),loop((n+1)*.52),.037,0xe5b774,.036,5)
        }
      }
      for(let side of sides){
        const foot=side*half(z)*.95;
        for(let j=-1;j<=1;j++){
          const a=z+j*1.3
          rod([foot,D+.45,a],[0,lookout,z],.039,tar,.024,4)
          if(close){
            const block=(x,h)=>[foot+side*x-h*foot/(lookout-D),D+h,a-h*j*1.3/(lookout-D)]
            for(const y of [.61,1.04]){
              rod(block(-.072,y),block(.072,y),.14,tar,.14,9)
              rod(block(-.074,y),block(-.075,y),.14,honey,.001,9)
              rod(block(.073,y),block(.074,y),.14,honey,.001,9)
            }
            for(const l of [-1,0,1])rod(block(l*.055,.61),block(l*.055,1.04),.022,bone,.022,4)
          }
        }
        if(close)for(let j=.68;j<H*.47;j+=.43){
          const u=1-j/(lookout-D);
          rod([foot*u,D+j,z-1.3*u],[foot*u,D+j,z+1.3*u],.022,rope,.022,3);
        }
        rod([foot,D+.38,z+.84],top,.028,tar,.018,4);
      }
    }
    const cloth=batch(), emblem=batch();
    if(type!=='S'){
      const p=foreAndAft(s,at,type), a=close?14:8,b=close?10:6;
      for(let u=0;u<a;u++)for(let v=0;v<b;v++){
        const stripe=type==='F'?v%4===2:type==='L'?u===0:v===0;
        cloth.quad(p(u/a,v/b),p((u+1)/a,v/b),p((u+1)/a,(v+1)/b),p(u/a,(v+1)/b),
          stripe?ensign:design(s)[7],1/a,-1/b,u/a,1-v/b);
      }
      for(let u=0;u<a;u++){
        rod(p(u/a,0),p((u+1)/a,0),rad*.43,oak,rad*.43,5);
        if(type!=='L')rod(p(u/a,1),p((u+1)/a,1),rad*.33,oak,rad*.33,5);
      }
      if(type==='F')for(let j=1;j<7;j++)rod(p(0,j/7),p(1,j/7),.095,tar,.07,5);
      for(let u of [0,1])rod(p(u,0),top,.028,rope,.028,3);
    }else for(let j=0;j<tiers;j++){
      const y=D+4.35+(H-6)*(j+1)/tiers, h=(H-6)/tiers*.92,
            w=width*.5*(1-.58*j/tiers), a=close?16:8,b=close?8:5;
      const sail=j===0&&i===(s.major?design(s)[1].indexOf('S'):Math.floor(masts.length/2))?emblem:cloth;
      const paintSail=tint(s,j,tiers,ensign);
      rod([-w*1.1,y,z],[w*1.1,y,z],rad*.55,oak,rad*.55,mid?7:4);
      if(mid)for(let side of sides){
        if(close){
          for(const j of [.27,.66,.966,1.045]){
            const X=w*side*j,r=rad*.617
            rod([X,y,z],[X+side*.128,y,z],r,j===.966?tar:brass,r,8)
          }
          for(let j=1;j<=8;j++){
            const X=w*side*j/9,r=rad*.588
            rod([X,y,z],[X+side*.081,y,z],r,0xc79e6a,r,7)
          }
        }
        rod([w*side*1.07,y,z],[0,y+1.42,z],.024,tar,.024,3);
        rod([w*side*1.07,y,z],[side*half(z)*.96,D+.61,z+1.3],.021,rope,.021,3);
      }
      function p(u,v){
        const x=u*2-1;
        return [x*w*(1+.117*v-.074*sin(v*3.14)),y-v*(h-.206*h*(1-x*x))-.061,
          z-.18-h*(.189+.218*(1-x*x)+.014*cos(21*x))*sin(v*2.78)];
      }
      for(let u=0;u<a;u++)for(let v=0;v<b;v++)
        sail.quad(p(u/a,v/b),p((u+1)/a,v/b),p((u+1)/a,(v+1)/b),p(u/a,(v+1)/b),
          j===tiers-1&&s.kind!==19&&s.kind<20&&v>(s.refit?.[2]||0)*.49?design(s)[7]:paintSail,1/a,-1/b,u/a,1-v/b);
      if(close){
        for(let side of sides)rod(p(side<0?0:1,1),[side*half(z)*.92,D+.72,z+.62],.026,rope,.026,3);
      }
    }
    const pivot=new T.Group(),mast=new T.Group();
    group.add(pivot);pivot.position.set(0,D,z);pivot.add(mast);mast.position.y=-D;
    const spar=sparsKit.baked(pivot);
    spar.position.set(0,-D,-z);
    if(stay){
      stay.attr=spar.geometry.attributes.position
      stay.base=stay.attr.array.slice(3*stay.start,3*stay.end)
    }
    data.masts.push({pivot,stay,part:mastPart(s,i)});
    for(const [c,texture] of [[cloth,design(s)[1].includes('F')||s.kind>=13?battens:canvas],[emblem,heraldry(s)]]){
      const mesh=c.mesh(mast,texture);
      if(!mesh)continue;
      mesh.position.z=-z;
      const attr=mesh.geometry.attributes.position;
      const fall=new Float32Array(attr.count)
      for(let k=0;k<attr.count;k++){
        const y=attr.getY(k),level=max(1,Math.ceil((y-D-4.35)*tiers/(H-6)))
        fall[k]=type==='S'?D+4.35+level*(H-6)/tiers-y:min(1.25,(y-D-3)*.18)
      }
      const billow=windCloth(mesh,fall,z,+(type!=='S'),close)
      data.sails.push({mast,mesh,attr,at,billow});
    }
    if(i===masts.length-1)data.flag=hoist(pivot,0,H,0,B*.62,ensign,s);
  });
  data.half=half;
  data.wounds=new T.Group();group.add(data.wounds);
  if(!close){windFlag(data.flag);windFlag(data.sternFlag)}
  updateShip(group,s,0,0);
  return group;
}
// Contact tests and the mesh cut share a clipped, plank-by-plank outline.
export function openBreach(s,side,z,y){
  if(y>=s.deck-.01)return false
  for(const h of s.holes||[]){
    if(h.patched||(h.x<0?-1:1)!==side)continue
    if(throughTimber(s,h,z,y))return true
    if(h.cuts)for(const p of h.cuts)if(throughTimber(s,p,z,y))return true
  }
  return false
}
// Cut through the skin only for breaches. A glancing shot leaves splintered
// timber on the outer face. Geometry is local so it rolls and sinks with the ship.
function impactTimber(edges,s,side,hit,open,cut){
  const {z,y,size:r}=hit;
  const edge=(u,v,offset)=>{
    const Z=max(-s.length*.499,min(s.length*.499,z+u)),Y=min(s.deck-.01,y+v);
    return [side*(hullHalf(s,Z,Y)+offset),Y,Z];
  };
  const phase=z*9+y*4,noise=i=>.5+.5*sin(phase+i*5.348+sin(i*2.17)*14)
  if(hit.patched){
    // Strapped lengths of light repair stock over the surviving split.
    // The opening closes for rounds on exactly the same tick as the patch.
    const rows=max(3,Math.ceil(1.94*r/.34)),pitch=1.94*r/rows
    for(let j=0;j<rows;j++)for(const f of [-1,1]){
      const a=(j-rows*.5)*pitch,b=a+pitch-.009,w=r*(1.37+.12*noise(j))
      const off=f*(.123+.032*noise(j*2)),shade=[0xe0a16a,0xf4be78,0xbb6633,0xda8a4b][j%4]
      for(let t=0;t<4;t++){
        const u=(t*.5-1)*w,v=u+.5*w
        edges.quad(edge(u,a,off),edge(v,a,off),edge(v,b,off),edge(u,b,off),shade,.23,.096,t*.23,j*.126)
        edges.quad(edge(u,a,off),edge(v,a,off),edge(v,a,.005*f),edge(u,a,.005*f),oak)
      }
      for(const end of [-1,1]){
        const u=end*r*1.08,v=(a+b)/2
        edges.quad(edge(u-.061,a,f*.174),edge(u+.061,a,f*.174),edge(u+.061,b,f*.174),edge(u-.061,b,f*.174),iron)
        edges.rod(edge(u,v,f*.174),edge(u,v,f*.201),min(.036,r*.09),brass,.007,6)
      }
    }
    return
  }
  const faces=open?[1,-1]:[1]
  if(!open){
    // Dents stay blind. A dark crushed core, pale fibres and two long
    // cracks show accumulated wear before a penetrating strike.
    const rim=(j,t,off)=>{
      const a=TAU*(j%17)/17,k=t*r*(.64+.44*noise(j%17))
      return edge(cos(a)*k,sin(a)*k*.74,off)
    }
    for(let i=0;i<17;i++){
      const center=edge(0,0,.044)
      edges.quad(center,rim(i,.61,.064),rim(i+1,.61,.064),center,i%2?0x211116:0x130d0b)
      edges.quad(rim(i,.61,.064),rim(i+1,.61,.064),rim(i+1,1,.034),rim(i,1,.034),
        hit.charred?0x362017:noise(i)>.4?0xe9a060:0x87412b)
    }
  }else{
    // One board can have several projecting splinters and a deep cavity.
    // Vary the separation between the outside chip, exposed beam, and the
    // wider exit tear. The inner edge never closes off a valid ray.
    const points=jaggedRim(hit),n=points.length
    const others=Array.from(tornPlanks(s)).filter(h=>h!==hit&&!h.patched&&(h.x<0?-1:1)===side&&
      Math.abs(h.z-z)<1.55*(r+h.size)&&Math.abs(h.y-y)<r+h.size)
    const scale=min(1,r*1.5)
    const ring=points.map(([u,v],i)=>{
      cut(edge(u,v,0))
      const grain=noise(i),along=Math.sign(u),top=Math.abs(v)>.745*r
      const layer=(face)=>{
        const d=face>0?.114:.246
        const width=(face>0?.12:.24)*scale
        const split=width*(.38+grain)*(top?.33:1)
        const h=scale*Math.sign(v)*(top?.052:.017)
        return [
          edge(u,v,face*d),
          edge(u+along*split,v+h,face*(d+.084*noise(7*i))),
          edge(u+along*split*1.52,v+h*1.9,face*(d*.46)),
          edge(u+along*(split*1.8+grain*width),v+h*2.46,face*.024)
        ]
      }
      return {u,v,inboard:layer(-1),outboard:layer(1)}
    })
    for(let j=0;j<n;j++){
      const a=ring[j],b=ring[(j+1)%n]
      if(others.some(h=>throughTimber(s,h,z+(a.u+b.u)*.5,y+(a.v+b.v)*.5)))continue
      const grain=noise(j)
      const wood=hit.charred?0x31201a:grain>.55?0xa45930:0x733820
      edges.quad(a.inboard[0],b.inboard[0],b.outboard[0],a.outboard[0],wood,.085,.046,.18,.05)
      for(const f of faces){
        const p=f>0?a.outboard:a.inboard,q=f>0?b.outboard:b.inboard
        const pale=hit.charred?0x533021:grain>.51?0xffd292:grain>.26?0xe3a05e:0xc4814a
        edges.quad(p[0],q[0],q[1],p[1],pale,.068,.034,.06,.054)
        edges.quad(p[1],q[1],q[2],p[2],hit.charred?0x26120d:grain>.35?0xa45834:0x642e1b)
        edges.quad(p[2],q[2],q[3],p[3],hit.charred?0x16110d:grain>.42?0x572519:0x391c17)
        if(grain>.69&&Math.abs(a.u)>.6*r){
          const u=a.u+Math.sign(a.u)*(.28+.5*grain)*scale,v=a.v+.061*sin(j*8)*scale
          const tip=edge(u,v,f*.05)
          edges.quad(p[2],q[2],tip,tip,grain>.85?0x341513:oak)
          const shard=edge(a.u+Math.sign(a.u)*(.16+.19*grain)*scale,a.v+.041*cos(j),f*(.29+.256*grain)*scale)
          edges.quad(p[0],q[1],shard,shard,pale)
          edges.quad(p[1],p[0],shard,shard,wood)
        }
      }
    }
  }
  // Cracks split, branch and narrow with the grain.
  for(const f of faces)for(const end of [-1,1])for(let k=-1;k<=1;k++){
    const start=end*r*(open?1.04:.61),v=(k*.46-.063)*r,off=f*.056
    const t=noise(k+end*3),delta=min(r,1.26)*end*(.45+t*.96)
    const mid=edge(start+delta*.58,v+.046*t,off)
    const tip=edge(start+delta,v-.047*t,off)
    const base=edge(start,v-.035*r,off),high=edge(start,v+.042*r,off)
    edges.quad(base,high,mid,mid,0x261511)
    edges.quad(base,mid,tip,tip,0x2d1511)
    if(open&&k)edges.quad(mid,edge(start+delta*.39,v+.041*t,off),edge(start+delta*.82,v+.087*r,off),mid,0x301815)
  }
}
// Marks are mutable, including patches and charred timber. Remember just
// the fields used by the mesh without allocating strings every frame.
function marksChanged(cache,marks){
  const count=marks?.length||0;
  let changed=cache.length!==count;
  cache.length=count;
  for(let i=0;i<count;i++){
    const {x,y,z,size,patched,charred}=marks[i],old=cache[i],cuts=marks[i].cuts?.length||0;
    if(old&&old.x===x&&old.y===y&&old.z===z&&old.size===size&&
       old.patched===patched&&old.charred===charred&&old.cuts===cuts)continue;
    cache[i]={x,y,z,size,patched,charred,cuts};
    changed=true;
  }
  return changed;
}
function wounds(group,s){
  const d=group.userData,L=s.length,D=s.deck,bottom=-s.beam*.29;
  const edges=batch();
  for(const child of [...d.wounds.children]){
    child.geometry.dispose();child.material.dispose();d.wounds.remove(child);
  }
  for(const {side,m} of d.masks){
    for(const mark of s.scars||[])if(Math.sign(mark.x)===side)impactTimber(edges,s,side,mark,false);
    let mask=m.material.alphaMap;
    const list=(s.holes||[]).filter(h=>(h.x<0?-1:1)===side);
    if(!mask&&!list.length)continue;
    if(!mask){
      mask=texture(d.detail===2?1024:512,256,()=>{});
      mask.channel=1;mask.colorSpace=T.NoColorSpace;mask.wrapS=mask.wrapT=T.ClampToEdgeWrapping;
      if(m.material.userData.shared){
        m.material=m.material.clone()
        delete m.material.userData.shared
      }
      m.material.alphaMap=mask;m.material.alphaTest=.49;m.material.needsUpdate=true;
    }
    const w=mask.image.width,h=mask.image.height,c=mask.image.getContext('2d');
    c.fillStyle='white';c.fillRect(0,0,w,h);
    const markHole=hole=>{
      c.fillStyle='black';c.beginPath();
      impactTimber(edges,s,side,hole,true,p=>c.lineTo(w*(p[2]/L+.5),h*(D-p[1])/(D-bottom)));
      c.closePath();c.fill();
    }
    for(const hole of list){
      markHole(hole)
      if(hole.cuts)for(const part of hole.cuts)markHole(hole.patched?{...part,patched:true}:part)
    }
    mask.needsUpdate=true;
  }
  edges.mesh(d.wounds);
}

// A strake breaks along the grain. Its root is at z=0 so it can hinge on
// the hull before the last fibres part. The jagged end exposes pale wood.
function fractureBatch(group){
  const wood=batch(),tip=[.83,1,.77,.95,.74,.88];
  const pt=(side,j,end)=>[side*.5,j/(tip.length-1)-.5,end?tip[j]:0];
  for(let j=1;j<tip.length;j++){
    for(const face of [-1,1]){
      wood.quad(pt(face,j-1,0),pt(face,j-1,1),pt(face,j,1),pt(face,j,0),
        j%2?0xba7948:0xd69556,.55,.019,0,j*.019);
    }
    wood.quad(pt(-1,j-1,1),pt(1,j-1,1),pt(1,j,1),pt(-1,j,1),bone);
  }
  for(const j of [0,tip.length-1])
    wood.quad(pt(-1,j,0),pt(1,j,0),pt(1,j,1),pt(-1,j,1),honey);
  wood.quad(pt(-1,0,0),pt(-1,tip.length-1,0),pt(1,tip.length-1,0),pt(1,0,0),oak);
  // Up to fourteen breaches, ten rows with two broken ends and a smaller
  // hanging splinter on alternate rows. No scene node or buffer per hit.
  const mesh=wood.mesh(group,timber,true,{},14*30);
  mesh.name='Breaking planks';mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return {mesh,part:new T.Object3D(),patterns:new WeakMap()};
}
function brokenStrakes(s,h,detail){
  const pieces=[],side=h.x<0?-1:1,r=h.size;
  const rim=jaggedRim(h);
  const low=max(-.8*r,-.29*s.beam-h.y),high=min(.8*r,s.deck-h.y-.01);
  const rows=min(detail===2?10:7,max(3,Math.ceil((high-low)/.36)));
  const pitch=(high-low)/rows;
  for(let i=0;i<rows;i++){
    const v=low+pitch*(i+.5),y=h.y+v;
    // Intersect the actual rim polygon with this horizontal course.
    let left=Infinity,right=-Infinity;
    for(let k=0;k<rim.length;k++){
      const [x1,y1]=rim[k],[x2,y2]=rim[(k+1)%rim.length];
      if((y1>v)===(y2>v))continue;
      const u=x1+(x2-x1)*(v-y1)/(y2-y1);
      left=min(left,u);right=max(right,u);
    }
    if(right<=left)continue;
    const split=h.z+.083*r*sin(i*11+h.z);
    for(const sign of [-1,1]){
      const z=max(-s.length*.499,min(s.length*.499,h.z+(sign<0?left:right)));
      if((z-split)*sign<.04||openGunport(s,(z+split)*.5,y))continue;
      const x=side*hullHalf(s,z,y),dx=side*hullHalf(s,split,y)-x;
      const len=Math.hypot(split-z,dx),yaw=Math.atan2(dx,split-z);
      for(let chip=0;chip<=(i%2?0:1);chip++){
        const seed=z*5.11+i*9.3+chip*17+y;
        const noise=.5+.5*sin(seed),height=chip?pitch*.17:pitch*.96;
        const delay=chip?.22+.21*noise:.11*Math.abs(v)/r+.045*noise;
        const hinge=chip?.12+.06*noise:.074+.066*noise;
        const angle=yaw+sign*side*(chip?.46:.84+.46*noise);
        pieces.push({x,y:y+(chip?pitch*.28:0),z,side,sign,height,yaw,angle,delay,hinge,
          length:len*(chip?.21+.22*noise:1.03),thickness:min(.16,r*.17)*(chip?.35:1),
          life:chip?.22:.26+.12*noise,spin:sign*(5+7*noise),speed:chip?1.6:3+3*noise,
          rise:1.27*sin(seed*3),color:color(chip?0xfff9cf:i%2?0xffddb3:0xe8c2a7)});
      }
    }
  }
  return pieces;
}
function fractureStep(group,s,time){
  const data=group.userData;
  let batch=data.fracture,count=0;
  for(const h of tornPlanks(s)){
    // Timestamps are transient. Restored saves, enlargements and patches
    // show the permanent opening immediately without re-covering old hits.
    if(h.burstAt==null||h.burstSize!==h.size||h.patched)continue;
    const age=time-h.burstAt;
    if(age<0||age>.85)continue;
    if(!batch)batch=data.fracture=fractureBatch(group);
    const {part,mesh,patterns}=batch;
    let pieces=patterns.get(h);
    if(!pieces){pieces=brokenStrakes(s,h,data.detail);patterns.set(h,pieces)}
    for(const b of pieces){
      const t=max(0,age-b.delay),fall=max(0,t-b.hinge);
      if(fall>=b.life||count>=mesh.instanceMatrix.count)continue;
      const flex=min(1,t/b.hinge),kick=flex*(2-flex);
      const yaw=b.yaw+(b.angle-b.yaw)*kick+fall*b.spin;
      const pitch=fall*b.spin*.56,half=b.length*.5;
      // Rotate about the surviving end, then about the free board's centre
      // of mass. Its impulse points into the hull on either broadside.
      let x=b.x,y=b.y,z=b.z;
      if(fall>0){
        x+=half*(sin(b.angle)-sin(yaw)*cos(pitch))-b.side*b.speed*fall;
        z+=half*(cos(b.angle)-cos(yaw)*cos(pitch))-b.sign*.77*fall;
        y+=half*sin(pitch)+fall*(b.rise-4.905*fall);
      }
      const fade=min(1,(b.life-fall)/.075);
      part.position.set(x,y,z);part.rotation.set(pitch,yaw,fall*b.spin*.42,'YXZ');
      part.scale.set(b.thickness*fade,b.height*fade,b.length*fade);
      part.updateMatrix();mesh.setMatrixAt(count,part.matrix);mesh.setColorAt(count++,b.color);
    }
  }
  if(!batch)return;
  const {mesh}=batch;
  mesh.visible=!!count;mesh.count=count;
  if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
}

// A lethal ram is a one-time fracture. Cut triangles at local Z = 0, including
// long planks, spars and sheets of canvas. Preserve the texture coordinates,
// face normals, vertex colours and the second UV set used for breach masks.
function splitMesh(mesh,bow,stern){
  const g=mesh.geometry,pos=g.attributes.position,index=g.index?.array;
  const halves=[[],[]],cuts=[];
  const count=min(g.drawRange.count,index?.length??pos.count);
  for(let i=0;i<count;i+=3){
    const a=index?index[i]:i,b=index?index[i+1]:i+1,c=index?index[i+2]:i+2;
    const u=pos.getZ(a),v=pos.getZ(b),w=pos.getZ(c);
    if(max(u,v,w)<=0){halves[0].push(a,b,c);continue}
    if(min(u,v,w)>=0){halves[1].push(a,b,c);continue}
    const polygons=[[],[]];
    let prev=c,z=w;
    for(const k of [a,b,c]){
      const next=pos.getZ(k);
      if(z*next<0){
        const cut=pos.count+cuts.length;
        cuts.push([prev,k,z/(z-next)]);
        for(const p of polygons)p.push(cut);
      }
      if(next<=0)polygons[0].push(k);
      if(next>=0)polygons[1].push(k);
      prev=k;z=next;
    }
    polygons.forEach((p,j)=>{
      for(let k=2;k<p.length;k++)halves[j].push(p[0],p[k-1],p[k]);
    });
  }
  if(!halves[0].length||!halves[1].length){
    (halves[0].length?bow:stern).add(mesh);
    return;
  }
  for(const [j,part] of [mesh,mesh.clone(false)].entries()){
    const ids=halves[j],piece=new T.BufferGeometry();
    for(const [name,attr] of Object.entries(g.attributes)){
      const size=attr.itemSize,src=attr.array,out=new Float32Array(ids.length*size);
      let n=0;
      for(const id of ids){
        if(id<pos.count){
          for(let k=0;k<size;k++)out[n++]=src[id*size+k];
        }else{
          const [a,b,f]=cuts[id-pos.count];
          for(let k=0;k<size;k++){
            const v=src[a*size+k];
            out[n++]=v+(src[b*size+k]-v)*f;
          }
        }
      }
      piece.setAttribute(name,new T.BufferAttribute(out,size));
    }
    part.geometry=piece;
    if(j&&!mesh.material.userData.shared){
      part.material=mesh.material.clone();
      if(part.material.alphaMap)part.material.alphaMap=mesh.material.alphaMap.clone();
    }
    (j?stern:bow).add(part);
  }
  if(!g.userData.shared)g.dispose();
}

function tornFrames(part,s,side,detail){
  const b=batch(),D=s.deck,B=s.beam,depth=-.29*B;
  const edge=y=>hullHalf(s,0,y);
  for(const [y,Y] of [[depth,depth*.5],[depth*.5,.5],[.5,1.25],[1.25,D]]){
    b.quad([-edge(y),y,0],[edge(y),y,0],[edge(Y),Y,0],[-edge(Y),Y,0],eb,B/5,(Y-y)/3);
  }
  for(let i=0;i<=s.rows;i++){
    const y=D-2.65*i;
    b.box(0,y-.14,-side*.08,B,.27,.23,oak);
    for(const sign of [-1,1]){
      const x=sign*(B*.5-.16);
      b.rod([x,y-2.62,0],[x,y,-side*.17],.17,honey,.12,5);
      b.rod([x,y-1.53,-side*.09],[x*.42,y-.12,-side*.14],.14,oak,.105,4);
    }
    const planks=Math.ceil(B/.47);
    for(let k=0;k<planks;k++){
      const x=B*((k+.5)/planks-.5),length=.54+.42*sin(k*19+i*6+side);
      b.box(x,y-.07,-side*length*.5,B/planks*.93,.13,length,k%3?deckwood:oak);
      b.rod([x,y-.12,0],[x+.14,y+.16*cos(k),-side*length*1.6],.09,honey,.005,4);
    }
  }
  for(const sign of [-1,1])for(let i=0;i<11;i++){
    const y=.25+(D-.2)*i/11,x=sign*(edge(y)-.08);
    b.rod([x,y,side*.32],[x+sign*.23,y+.23*sin(i),-side*(.77+.59*cos(i*8+sign))],
      .16,i%3?oak:honey,.008,4);
  }
  const frame=b.mesh(part,detail?timber:null);
  frame.name='Broken frames';frame.castShadow=!!detail;
}
function breakApart(group,s){
  // A cut exposes the gun room, even after an overhead camera pass.
  for(const {bank} of group.userData.guns||[])bank?.geometry.setDrawRange(0,Infinity)
  const bow=new T.Group(),stern=new T.Group(),meshes=[];
  const flood=group.userData.bilge
  if(flood){
    flood.removeFromParent();flood.geometry.dispose();flood.material.dispose();
    delete group.userData.bilge;
  }
  bow.name='Broken bow';stern.name='Broken stern';
  for(const cloth of group.userData.sails||[])freezeCloth(cloth)
  // Actor rigs stay attached to the original root, outside the fracture.
  group.traverse(m=>{if(m.isMesh&&!m.isSkinnedMesh&&!m.isInstancedMesh&&!m.userData.dropped)meshes.push(m)});
  for(const m of meshes){
    if(m.parent!==group)group.attach(m);
    if(m.position.lengthSq()||m.quaternion.w!==1){
      m.updateMatrix();privateGeometry(m).applyMatrix4(m.matrix);
      m.position.set(0,0,0);m.quaternion.identity();m.scale.setScalar(1);
    }
    splitMesh(m,bow,stern);
  }
  const data=group.userData;
  data.sails=[];data.sweeps=[];
  tornFrames(bow,s,-1,data.detail);tornFrames(stern,s,1,data.detail);
  // One draw call for the short burst of flying timber. Releasing the wreck
  // through the ordinary mesh cleanup also releases the instance buffers.
  const wood=new T.BoxGeometry(1,1,1);
  const debris=new T.InstancedMesh(wood,new T.MeshLambertMaterial(),data.detail?26:8);
  debris.name='Splinters';debris.frustumCulled=false;
  for(let i=0;i<debris.count;i++)debris.setColorAt(i,color([oak,honey,deckwood][i%3]));
  wood.addEventListener('dispose',()=>debris.dispose());
  group.add(bow,stern,debris);
  return {bow,stern,debris,chip:new T.Object3D()};
}
function wreckMotion(group,s){
  const {bow,stern,debris,chip}=group.userData.wreck??=breakApart(group,s);
  const t=s.sinking,blast=1-Math.exp(-3.3*t),drift=1-Math.exp(-.32*t);
  const side=s.splitSide||(s.id%2?1:-1);
  for(const dir of [-1,1]){
    const piece=dir<0?bow:stern;
    piece.position.set(side*dir*s.beam*.21*drift,.52*sin(3*t)*Math.exp(-t)-drift*(dir+1)*.34,
      dir*s.length*(.085*blast+.13*drift));
    piece.rotation.set(dir*(.12*blast+.32*drift),side*dir*(.16*blast+.19*drift),
      side*dir*(.14*blast+.4*drift)+.052*sin(3*t+dir)*blast,'YXZ');
  }
  debris.visible=t<2.2;
  if(debris.visible){
    for(let i=0;i<debris.count;i++){
      const k=i*11.71;
      chip.position.set(s.beam*.44*sin(k)+t*(side*1.2+cos(k*3)*4),
        s.deck-1+sin(k)+t*(5+3*cos(k*2)-4.9*t),sin(k*7)*t*4);
      chip.rotation.set(k+t*9*sin(k),k+t*6,k+t*5);
      chip.scale.set(.12,.07,.54+.38*sin(k*2));
      chip.updateMatrix();debris.setMatrixAt(i,chip.matrix);
    }
    debris.instanceMatrix.needsUpdate=true;
  }
}
export function updateShip(group,s,time,wind,aim=null){
  const d=group.userData;
  if(!d.wreck)refreshScenery(group,s);
  if(s.split&&s.sinking){
    if(d.fracture)d.fracture.mesh.visible=false;
    wreckMotion(group,s);return
  }
  if(!d.detail)return;
  if(d.wheel)d.wheel.rotation.z=2*(s.bank||0);
  if(d.jib)d.jib.visible=!!s.sinking||(s.parts?.[mastPart(s,0)]||0)<1;
  for(const [index,{pivot,part}] of d.masts.entries()){
    const damage=s.parts?.[part]||0;
    const lost=s.sinking-(.76+index*.67+(s.hp>0?1.15:0))
    if(damage<1&&!(lost>0)){pivot.rotation.z=.09*damage;pivot.visible=true;delete pivot.broken}
    else{
      pivot.broken??=time;
      const fall=min(1,max((time-pivot.broken)/2.7,lost>0?lost/2.64:0));
      pivot.rotation.z=(s.sinkSide??(s.id%2?-1:1))*fall*fall*(s.sinking?1.67:2.34);
      pivot.visible=fall<1||!!s.sinking;
    }
  }
  // A spanning stay has one end on each mast. Counter-rotate only the
  // forward ferrule, keeping the other end fixed in its own pivot frame.
  for(let i=0;i<d.masts.length;i++){
    const {pivot,stay}=d.masts[i]
    if(!stay)continue
    const previous=d.masts[i-1]?.pivot
    const theta=(previous?.rotation.z||0)-pivot.rotation.z
    const broken=previous?.visible===false
    if(theta!==(stay.angle||0)||broken!==!!stay.cut){
      stay.angle=theta;stay.cut=broken
      const {attr,start,base,at}=stay
      for(let j=0;j<base.length;j+=3){
        const x=base[j],y=base[j+1]-s.deck,z=base[j+2]
        if(broken)attr.setXYZ(start+j/3,0,s.deck,pivot.position.z)
        else if(Math.abs(z-at)<.1)attr.setXYZ(start+j/3,x*cos(theta)-y*sin(theta),s.deck+y*cos(theta)+x*sin(theta),z)
        else attr.setXYZ(start+j/3,x,y+s.deck,z)
      }
      attr.needsUpdate=true
    }
  }
  const jib=d.jib
  if(jib&&jib.visible&&d.masts[0]){
    const angle=d.masts[0].pivot.rotation.z
    if(angle!==(jib.userData.heel||0)){
      jib.userData.heel=angle
      const attr=privateGeometry(jib).attributes.position
      const base=jib.userData.flat??=attr.array.slice()
      for(let i=0;i<attr.count;i++){
        const y=base[i*3+1]-s.deck,x=base[3*i]
        const turn=angle*min(1,max(0,(y-s.length*.074)/(.39*s.length)))
        attr.setXY(i,x*cos(turn)-y*sin(turn),s.deck+y*cos(turn)+x*sin(turn))
      }
      attr.needsUpdate=true
    }
  }
  if(s.holes?.length||s.scars?.length||d.holeMarks?.length||d.scarMarks?.length){
    const opened=marksChanged(d.holeMarks??=[],s.holes);
    const scarred=marksChanged(d.scarMarks??=[],s.scars);
    if(opened||scarred)wounds(group,s);
  }
  if(d.fracture||s.holes?.length)fractureStep(group,s,time);
  if(d.plate&&s.name!==d.name){
    d.plate.material.map.dispose();d.name=s.name;
    d.plate.material.map=transomPlate(s.name);
  }
  updateBilge(group,s,time,d.half);
  for(const {side,bank,segments} of d.guns){
    if(!bank)continue;
    // Keep one draw per battery. Each port in the batch kicks on its own
    // firing timestamp, stays inboard for swabbing, then runs out again.
    const attr=bank.geometry.attributes.position;
    for(const seg of segments){
      const gun=s.batteries?.[seg.id],broken=gun?.damage>=1;
      const duration=(gun?.ready||0)-(gun?.fired??-1);
      const elapsed=time-(gun?.fired??-1);
      const fraction=!broken&&gun?.fired!=null&&elapsed>=0&&duration>0?elapsed/duration:1;
      const kick=fraction<1?min(1,(1-fraction)*2.2):0;
      const tilt=broken?0:(aim?.tilts?.get(seg.id)??gun?.elevation??0)
      if(broken===!!seg.broken&&kick===(seg.kick||0)&&tilt===(seg.tilt||0))continue;
      seg.tilt=tilt;
      seg.base??=attr.array.slice(seg.first*3,seg.end*3);
      seg.kick=kick;seg.broken=broken;
      if(broken){
        for(let i=seg.first;i<seg.end;i++){
          const j=(i-seg.first)*3,x=seg.base[j]-seg.x,y=seg.base[j+1]-seg.y;
          attr.setX(i,seg.x+x*.81-side*.49);
          attr.setY(i,seg.y+max(.02,y*.55-side*.19*x));
        }
      }else{
        attr.array.set(seg.base,seg.first*3);
        if(tilt){
          const turn=side*tilt*Math.PI/180,C=cos(turn),S=sin(turn)
          const px=seg.x-side*.86*carriage(s),py=seg.y+.92
          for(let i=seg.first;i<seg.tubeEnd;i++){
            const j=(i-seg.first)*3,x=seg.base[j]-px,y=seg.base[j+1]-py
            attr.setX(i,px+C*x-S*y)
            attr.setY(i,py+S*x+C*y)
          }
        }
        if(kick){
          const offset=-side*.64*carriage(s)*kick;
          for(let i=seg.first;i<seg.end;i++)attr.array[i*3]+=offset;
        }
      }
      // A single aiming change should not resend a first rate's
      // entire battery. Include any pending edits from a culled frame.
      const range=attr.updateRanges[0],start=3*seg.first,end=3*seg.end
      if(range){
        const last=max(end,range.start+range.count)
        range.start=min(start,range.start)
        range.count=last-range.start
      }else attr.addUpdateRange(start,end-start)
      attr.needsUpdate=true;
    }
  }
  const rig=s.rig??1, target=.18+(.51+.31*(s.sail??1))*rig;
  const elapsed=time-d.trimTime
  // Catch sudden helm or autopilot trim commands with the yard tackles.
  // Damage and a time discontinuity still take effect immediately.
  const sail=d.detail===2&&elapsed>=0&&elapsed<.5&&rig===d.rig?
    d.sail+max(-elapsed*1.1,min(elapsed*1.1,target-d.sail)):target
  d.trimTime=time
  // Spread fleet canvas uploads across frames instead of animating every
  // sail and pennant together on the same nine ticks each second.
  const t=d.detail===2?time:Math.floor(time*9+(s.id%17)/17);
  if(d.tick===t&&d.rig===rig&&d.sail===sail)return;
  d.tick=t;d.rig=rig;d.sail=sail;
  if(d.sweeps){
    const stroke=min(1,Math.abs(s.speed||0)/5);
    const heave=.11+stroke*.52*(1-cos(time*2.84)),pull=stroke*1.69*sin(time*2.84);
    for(const {attr,base} of d.sweeps){
      for(let k=0;k<attr.count;k++){
        const j=k*3,r=min(1,max(0,(s.deck-.43-base[j+1])/s.deck));
        attr.setY(k,base[j+1]+r*heave);
        attr.setZ(k,base[j+2]+r*pull);
      }
      attr.needsUpdate=true;
    }
  }
  const holes=Math.floor(max(s.parts?.rigging||0,1-rig)*12)
  for(const {mast,mesh,attr,at,billow} of d.sails){
    mast.rotation.y=.088*sin(wind-group.rotation.y)+.009*sin(time+at);
    if(holes!==(mesh.userData.tears||0)){
      mesh.userData.tears=holes;
      // Stable missing panels, with triangular tears at their edges.
      // Retain the cloth coordinates for the wind and furl animations.
      const geo=mesh.geometry;
      if(!geo.index)geo.setIndex(new T.BufferAttribute(new Uint16Array(attr.count),1));
      const indices=geo.index.array;
      let count=0;
      for(let i=0;i<attr.count;i+=6){
        const hash=Math.abs(Math.sin(i*5.47+at*63)*747.21)%1;
        if(!holes||hash>holes*.017)for(let k=0;k<3;k++)indices[count++]=i+k;
        if(!holes||hash>holes*.011)for(let k=3;k<6;k++)indices[count++]=i+k;
      }
      geo.index.needsUpdate=true;
      geo.setDrawRange(0,count);
    }
    billow.x=time;billow.y=sail
  }
  const breeze=.23*sin(wind-group.rotation.y);
  const change=colorsAt(s,time),p=change?(time-change.start)*.25:0
  const lower=change?1-Math.abs(2*p-1):s.lowerColors||0
  const tint=change&&p<.5?change.old:s.hoisted
  runHalyard(d.flag,lower,tint,Math.min(12,d.flag.userData.top*.57))
  runHalyard(d.sternFlag,lower,tint,d.sternFlag.userData.top-s.deck-1.37)
  flutter(d.flag,time,.5+breeze);
  flutter(d.sternFlag,time+.46,-.61+breeze);
}
