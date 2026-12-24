import * as T from '../stonefall/three.module.js';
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
  [[-.29,-.04,.138],    'SSS',1,1,    3.7,.22,0xcd8342,0xfff7e7],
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
  [[-.31,-.245,-.18,-.115,-.05,.015,.08,.145],'SSSSSSSS',1.1,1.14,5.9,.06,0x33234d,0xe9ddfa]
];
const design=s=>designs[s.kind]||designs[10];
export function hullProfile(s){return [design(s)[4],design(s)[5]];}
export const mastLocations=s=>design(s)[0];
export const ladders=s=>s.length>40?[-.08,.23]:[.23];
export function mastPart(s,i){
  const n=mastLocations(s).length;
  // Larger rigs distribute their spars across the same three repair teams.
  if(n>=5)return i<2?'fore':i<4?'main':'rear';
  return n===1?'main':i===0?'fore':i===1?'main':'rear';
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
  return Math.abs(z-port)<margin?port+(z<port?-1:1)*min(margin,pitch*.5):z;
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
const tar=0x35222a, eb=0x201c21, oak=0x9c5132, honey=0xcd8342, bone=0xffedbe, brass=0xf3b84d,
      rope=0x624531,iron=0x434447, deckwood=0xd59a65, burgundy=0x8f3223;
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
      c.fillStyle='hsl(34 8% '+(78+random()*16)+'%)'; c.fillRect(0,y,w,64);
      for(let i=0;i<140;i++){
        const x=random()*w,z=y+random()*62;
        c.strokeStyle=random()>.52?'#170a0527':'#fffede55';c.lineWidth=.3+random()*1.5;
        c.beginPath(); c.moveTo(x,z); c.bezierCurveTo(x+50,z+3,x+130,z-4,x+180+random()*240,z);c.stroke();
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
    g.addColorStop(0,'#bca589');g.addColorStop(.25,'#fff9e7');g.addColorStop(.7,'#f2dfbb');g.addColorStop(1,'#c2a98a');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<w;i++){
      c.fillStyle='rgba(63,30,12,'+(.035*(1+cos(i*.21)+random()))+')';
      c.fillRect(i,0,1,h);
    }
    for(let i=0;i<12000;i++){
      c.fillStyle='#572e1115';c.fillRect(random()*w,random()*h,1,random()*12);
    }
    for(let i=0;i<w;i+=64){
      c.fillStyle='#3c210f57';c.fillRect(i,0,2,h);
      c.fillStyle='#ffffff9d';c.fillRect(i+2,0,2,h);
    }
    c.lineWidth=6;c.strokeStyle='#442419a0';c.strokeRect(5,5,w-10,h-10);
    c.setLineDash([7,5]);c.lineWidth=2;c.strokeRect(14,14,w-28,h-28);
    if(!flag)return;
    c.translate(w*.5,h*.5);c.scale(.72,1);c.fillStyle='#31211df0';c.strokeStyle=c.fillStyle;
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
      c.fillStyle='#4125236a';c.fillRect(0,i,w,5);
      c.fillStyle='#fff4d883';c.fillRect(0,i+5,w,2);
      for(let j=28;j<w;j+=48){
        c.fillStyle='#422517c0';c.beginPath();c.arc(j,i+2,3.5,0,TAU);c.fill();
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
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<p.length;i+=9){
    b.fromArray(p,i+3);
    a.fromArray(p,i).sub(b);
    c.fromArray(p,i+6).sub(b).cross(a).normalize();
    c.toArray(n,i);c.toArray(n,i+3);c.toArray(n,i+6);
  }
  geometry.setAttribute('normal',new T.BufferAttribute(n,3));
}
// One static batch for fittings, one for lamps and a separate perforable skin.
function batch(){
  let pos=[],rgb=[],uv=[];
  function quad(a,b,c,d,n,u=.22,v=.12,x=0,y=0){
    let col=color(n);
    for(const p of [a,b,d,b,c,d]){
      pos.push(p[0],p[1],p[2]); rgb.push(col.r,col.g,col.b);
    }
    uv.push(x,y,x+u,y,x,y+v,x+u,y,x+u,y+v,x,y+v);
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
  function mesh(parent,map=timber,lit=true,extra={},instances=0){
    if(!pos.length)return;
    let g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    faceNormals(g);
    const Mat=lit?T.MeshLambertMaterial:T.MeshBasicMaterial;
    const material=new Mat({side:T.DoubleSide,vertexColors:true,map,...extra});
    const m=instances?new T.InstancedMesh(g,material,instances):new T.Mesh(g,material);
    if(instances)g.addEventListener('dispose',()=>m.dispose());
    parent.add(m);m.receiveShadow=true;
    pos=[];rgb=[];uv=[];
    return m;
  }
  return {quad,box,rod,mesh,count:()=>pos.length/3};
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
    if(s.role==='citadel'){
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
function hoist(group,x,y,z,width,ensign,s){
  const cloth=batch(),height=width*.475;
  for(let j=0;j<10;j++){
    const a=j*width/10,b=(j+1)*width/10;
    const tail=f=>s.kind===20?.23*f:s.kind===22?.075*sin(3*Math.PI*f):0;
    const left=tail(j*.1)*height,right=tail((j+1)*.1)*height;
    cloth.quad([0,-left,a],[0,-right,b],[0,right-height,b],[0,left-height,a],ensign,.1,-1,j*.1,1);
  }
  const m=cloth.mesh(group,heraldry(s),false);
  m.position.set(x,y,z);
  m.userData.top=y;
  return m;
}
function flutter(m,time,bearing){
  const a=m.geometry.attributes.position;
  m.rotation.y=bearing;
  for(let j=0;j<a.count;j++)a.setX(j,.125*a.getZ(j)*sin(time*5-a.getZ(j)*1.9));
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
      const end=t=>[x+.41*cos(t),y+.899+t*.004,z+.35*sin(t)];
      for(let i=0;i<34;i++)rod(end(i*.54),end((i+1)*.54),.042,0xe4b979,.042,4);
    }
  }else if(p.level===s.rows&&z<-.2*s.length){
    box(x,y+.44,z,.71,.88,.71,oak);
    for(const k of [-1,1]){
      box(x,y+.44,z+k*.26,.74,.9,.061,brass);
      box(x+k*.36,y+.44,z,.05,.088,.72,tar);
    }
  }else{
    const n=close?8:5;
    for(let k=0;k<5;k++){
      const r=.28+.08*sin(k*.628);
      rod([x,y+.18*k,z],[x,y+.18*(k+1),z],r,k%3===1?iron:honey,.28+.08*sin((k+1)*.628),n);
    }
    rod([x,y+.9,z],[x,y+.901,z],.28,oak,.001,n);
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
  const mesh=kit.mesh(group,data.detail?timber:null);
  data.fittings={mesh,ranges,offset,tail};
  refreshScenery(group,s);
}
function refreshScenery(group,s){
  const f=group.userData.fittings,key=sceneryKey(s);
  if(!f||f.key===key)return;
  f.key=key;
  const geo=f.mesh.geometry;
  if(f.fragments){
    f.fragments.removeFromParent();f.fragments.geometry.dispose();f.fragments.material.dispose();
    f.fragments=null;
  }
  if(!geo.index){
    if(!f.ranges.some(r=>broken(s,r.p.id)))return;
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
function distant(s,ensign){
  const L=s.length,B=s.beam,D=s.deck, w=z=>hullHalf(s,z),
    group=new ShipGroup(),kit=batch(),{quad,rod}=kit;
  group.userData.detail=0;
  for(let j=0;j<8;j++){
    const a=L*(j/8-.5),b=a+L/8;
    quad([-w(a),D,a],[w(a),D,a],[w(b),D,b],[-w(b),D,b],honey);
    for(const side of [-1,1]){
      const wall=(y,h,color)=>quad([side*w(a),y,a],[side*w(b),y,b],[side*w(b),h,b],[side*w(a),h,a],color);
      wall(-B*.24,1.25,tar);
      for(let l=1;l<=s.rows;l++){
        const y=D-l*2.65;
        wall(y,y+1.55,honey);wall(y+1.55,y+2.65,tar);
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
      top=[0,D+H,z],tiers=s.kind===22?5:L>55?4:L>29?3:2;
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
export function makeShip(s,detail=2,ensign=ensignColor(s)){
  if(!detail)return distant(s,ensign);
  surfaces();
  const group=new ShipGroup(), data=group.userData, L=s.length,B=s.beam,D=s.deck,
    mid=detail>=1, close=detail>=2, paint=s.color||0x215876,
    half=(z,y=D)=>hullHalf(s,z,y),
    kit=batch(), lights=batch(), {box,rod,quad}=kit, sides=[-1,1],
    step=close?44:mid?20:10, end=L*.5;
  data.detail=detail;data.masks=[];data.guns=[];data.sails=[];data.masts=[];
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
    }
    for(let level=1;level<=s.rows;level++){
      const y=D-level*2.65, gy=y+.92;
      const count=gunCount(s,level);
      const spacing=.74*L/max(1,count), r=min(.5,spacing*.3), cuts=zs.slice();
      for(let k=0;k<count;k++){
        const z=spacing*(k-(count-1)*.5),x=side*half(z);
        cuts.push(z-r,z+r);
        if(!mid)continue;
        box(x-side*.19,gy+.49,z,.6,.07,2*r,honey);
        box(x+side*.18,gy+.54,z,.39,.065,2*r,brass);
        const scale=carriage(s),axis=(d)=>[x+d*side*(d<0?scale:1),gy,z];
        const first=guns.count();
        guns.rod(axis(close?-1.81:-.3),axis(.79),.251,iron,.166,close?10:5);
        guns.rod(axis(.69),axis(.8),.195,eb,.195,close?10:5);
        if(close){
          guns.rod(axis(.8),axis(.801),.172,0x110e11,.001,10);
          for(const d of [-1.66,-1.27,-.62])guns.rod(axis(d),axis(d+.085),.26,brass,.26,9);
          guns.box(x-side*1.08*scale,y+.48,z,1.65*scale,.32,.72,burgundy);
          guns.box(x-side*1.8*scale,y+.85,z,.18*scale,.34,.4,eb);
          for(const d of [-.55,-1.56])for(const l of sides){
            const a=x+side*d*scale;
            guns.rod([a,y+.24,z+l*.34],[a,y+.24,z+l*.49],.24,tar,.24,8);
            guns.rod([a,y+.24,z+l*.49],[a,y+.24,z+l*.5],.24,honey,.01,8);
          }
          segments.push({id:[side,level,k].join('/'),first,end:guns.count(),x,y});
        }
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i++){
        const z=cuts[i-1],Z=cuts[i],k=((z+Z)*.5)/spacing+(count-1)*.5;
        if(Z-z<.0001)continue;
        const hole=Math.round(k)>=0&&Math.round(k)<count&&Math.abs(k-Math.round(k))<r/spacing;
        skin(wall,side,z,Z,y,y+.44,tar);
        if(!hole||!mid)skin(wall,side,z,Z,y+.44,y+1.38,hole?eb:design(s)[6]);
        skin(wall,side,z,Z,y+1.38,y+1.54,brass);
        skin(wall,side,z,Z,y+1.54,y+2.48,level===1?paint:tar);
        skin(wall,side,z,Z,y+2.48,y+2.65,brass);
      }
    }
    if(mid){
      const m=wall.mesh(group,weathered),g=m.geometry,p=g.attributes.position,uv=[];
      for(let i=0;i<p.count;i++)uv.push(p.getZ(i)/L+.5,(p.getY(i)-keel)/(D-keel));
      g.setAttribute('uv1',new T.Float32BufferAttribute(uv,2));
      data.masks.push({side,m});
    }
    if(close)data.guns.push({side,bank:guns.mesh(group),segments});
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
    plate.position.set(0,D+.128,end+.366);
    plate.material.addEventListener('dispose',()=>plate.material.map.dispose());
    group.add(plate);data.plate=plate;data.name=s.name;
  }
  for(let l=1;l<=(mid?min(3,s.rows):1);l++){
    const y=D-2.65*l;
    box(0,y+.25,end+.09,W*1.04,.27,.34,brass);
    box(0,y+2.41,end+.1,W*1.05,.26,.39,honey);
    const panes=Math.ceil(W/1.18);
    for(let i=0;i<panes;i++){
      const w=W*.91/panes,x=(i-(panes-1)*.5)*w;
      box(x,y+1.37,end+.06,w*.89,1.63,.12,tar);
      lights.box(x,y+1.37,end+.13,w*.74,1.45,.042,0xffbd64);
      if(mid){
        box(x,y+1.37,end+.18,.055,1.55,.065,tar);
        box(x,y+1.37,end+.18,w,.07,.07,tar);
        box(x+w*.47,y+1.37,end+.185,.079,1.92,.09,brass);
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
  for(let l=0;l<=(close?s.rows:0);l++){
    const y=D-l*2.65, hatch=L*.22;
    const cuts=close&&l<s.rows?[...zs,hatch-1.05,hatch+1.05].sort((a,b)=>a-b):zs;
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];
      if(a>=hatch-1.05&&b<=hatch+1.05&&close&&l<s.rows){
        for(const side of sides)floor(y,side*.2,side,a,b,deckwood);
      }else floor(y,-1,1,a,b,deckwood);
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
  function lamp(x,y,z) {
    lights.box(x,y,z,.23,.41,.23,0xffce74);
    for(const d of sides)box(x,y+d*.23,z,.32,.085,.32,brass);
    if(close)for(const d of sides)box(x+d*.118,y,z,.034,.4,.27,tar);
  }
  for(const side of sides){
    box(side*W*.46,D+.73,end,.21,1.6,.22,oak);
    lamp(side*W*.46,D+1.6,end);
    if(mid){
      for(let j=0;j<13;j++){
        const a=j*.54,b=a+.54;
        const point=t=>[side*W*(.31+.012*t*cos(t)),D+.47+.084*t*sin(t),end+.22];
        rod(point(a),point(b),.063,brass,.063,5);
      }
      rod([0,D+.55,end+.2],[W*.38*side,D+.25,end+.2],.083,brass);
      rod([0,D+1.01,end+.2],[W*.11*side,D+.27,end+.2],.076,brass);
    }
  }
  const staffX=-.19*W,staffZ=end+.14,fly=max(2.5,min(4.8,B*.34));
  const staffY=D+2.1+fly*.475;
  rod([staffX,D+.5,staffZ],[staffX,staffY+.1,staffZ],.084,oak,.055,7);
  rod([staffX,staffY+.1,staffZ],[staffX,staffY+.32,staffZ],.135,brass,.022,7);
  data.sternFlag=hoist(group,staffX,staffY,staffZ,fly,ensign,s);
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
    if(close)for(const frac of ladders(s)){
      const z=L*frac,x=side*(half(z)+.43);
      for(const j of sides){
        rod([x,-.6,z+j*.38],[x,D+.92,z+j*.38],.048,bone);
        rod([x,D+.92,z+j*.38],[x-side*.52,D+.81,z+j*.38],.05,rope);
      }
      for(let y=D+.68;y>-.5;y-=.35)box(x,y,z,.13,.085,.86,honey);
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
    for(let i=0;i<12;i++){
      const t=TAU*i/12;
      const p=(a,r)=>[r*cos(a),D+1+r*sin(a),z];
      rod(p(t,0),p(t,.78),.035,honey,.04);
      rod(p(t,.68),p(t,.83),.053,brass,.03);
      rod(p(t,.59),p(t+TAU/12,.59),.073,tar);
    }
    rod([0,D+1,z-.18],[0,D+1,z+.12],.13,brass,.08,12);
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
  let prev=s.kind===20?null:tip;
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
  data.jib=jib.mesh(group,canvas);
  // Keep each mast's sails together for rigging damage, furling and wind response.
  masts.forEach((at,i)=>{
    const sparsKit=batch(),{rod}=sparsKit;
    const z=L*at,H=sparHeight(s,at), width=B*1.72*design(s)[3]*(at>.12?.72:1),
          tiers=s.kind===22?5:L>55?4:L>29?3:2, top=[0,D+H,z],rad=spars(s),type=cut(s,i);
    rod([0,D+ (close?-2.65*s.rows:0),z],top,rad,honey,.058,mid?9:5);
    if(prev)rod(prev,top,.029,tar);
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
      for(let j=0;j<4;j++)rod([0,D+j*.31,z],[0,D+j*.31+.12,z],rad*1.17,tar,rad*1.17);
      for(let side of sides){
        const foot=side*half(z)*.95;
        for(let j=-1;j<=1;j++)rod([foot,D+.45,z+j*1.3],[0,lookout,z],.039,tar,.024,4);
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
            w=width*.5*(1-.58*j/tiers), a=mid?10:3,b=mid?6:2;
      const sail=j===0&&i===Math.floor(masts.length/2)?emblem:cloth;
      const paintSail=tint(s,j,tiers,ensign);
      rod([-w*1.1,y,z],[w*1.1,y,z],rad*.55,oak,rad*.55,mid?7:4);
      if(mid)for(let side of sides){
        rod([w*side*1.07,y,z],[0,y+1.42,z],.024,tar,.024,3);
        rod([w*side*1.07,y,z],[side*half(z)*.96,D+.61,z+1.3],.021,rope,.021,3);
      }
      function p(u,v){
        const x=u*2-1;
        return [x*w*(1+.08*v),y-v*(h-.095*h*(1-x*x))-.061,
          z-.18-h*(.22+.17*(1-x*x))*sin(v*2.88)];
      }
      for(let u=0;u<a;u++)for(let v=0;v<b;v++)
        sail.quad(p(u/a,v/b),p((u+1)/a,v/b),p((u+1)/a,(v+1)/b),p(u/a,(v+1)/b),
          paintSail,1/a,-1/b,u/a,1-v/b);
      if(close){
        for(let side of sides)rod(p(side<0?0:1,1),[side*half(z)*.92,D+.72,z+.62],.026,rope,.026,3);
      }
    }
    const pivot=new T.Group(),mast=new T.Group();
    group.add(pivot);pivot.position.set(0,D,z);pivot.add(mast);mast.position.y=-D;
    const spar=sparsKit.mesh(pivot);
    spar.position.set(0,-D,-z);
    data.masts.push({pivot,part:mastPart(s,i)});
    for(const [c,texture] of [[cloth,design(s)[1].includes('F')||s.kind>=9?battens:canvas],[emblem,heraldry(s)]]){
      const mesh=c.mesh(mast,texture);
      if(!mesh)continue;
      mesh.position.z=-z;
      const attr=mesh.geometry.attributes.position;
      const base=attr.array.slice(),ceiling=[];
      for(let k=0;k<attr.count;k++){
        const level=max(1,Math.ceil((attr.getY(k)-D-4.35)*tiers/(H-6)));
        ceiling.push(type==='S'?D+4.35+level*(H-6)/tiers:attr.getY(k)+min(1.25,(attr.getY(k)-D-3)*.18));
      }
      data.sails.push({mast,mesh,attr,base,ceiling,at,type});
    }
    if(i===masts.length-1)data.flag=hoist(pivot,0,H,0,B*.62,ensign,s);
  });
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
      const bank=sweeps.mesh(group),attr=bank.geometry.attributes.position;
      data.sweeps.push({attr,base:attr.array.slice()});
    }
    rod([0,D-2.4,-L*.42],[0,.74,-L*.661],B*.115,brass,.09,8);
  }
  if(s.role==='citadel'||[8,12,16,17,18,19,21,22].includes(s.kind)){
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
        box(x,y+1.31,z,.19,2.59,.12,oak);
        rod([x,y+1.77,z],[x-side*.73,y+2.49,z],.095,tar,.108,5);
        if(j%3===0)lamp(x-side*.33,y+1.85,z);
      }
    }
  }
  kit.mesh(group);lights.mesh(group,null,false);
  if(close){
    data.water=[];
    for(let level=1;level<=s.rows;level++)for(let section=0;section<3;section++){
      const fill=batch();
      for(let i=0;i<16;i++){
        const a=L*((16*section+i)/48-.5),b=a+L/48,w=half(a)*.985,v=half(b)*.985;
        fill.quad([-w,0,a],[-v,0,b],[v,0,b],[w,0,a],0x319792);
      }
      const plane=fill.mesh(group,null,true,{transparent:true,opacity:.81});
      data.water.push({plane,base:D-level*2.65});
    }
  }
  data.wounds=new T.Group();group.add(data.wounds);
  updateShip(group,s,0,0);
  return group;
}
// The physical opening uses the same clipped polygon as the hull mask.
const rimSteps=22;
function breachRim(h,j,t){
  const a=TAU*j/rimSteps,phase=h.z*9+h.y*4;
  const R=h.size*t*(.96+.14*sin(9*a+phase)+.09*sin(4*a-phase));
  return [cos(a)*R,sin(a)*R*.84];
}
export function openBreach(s,side,z,y){
  if(y>=s.deck-.01)return false;
  for(const h of s.holes||[]){
    if(h.patched||(h.x<0?-1:1)!==side||Math.abs(z-h.z)>h.size*1.2||Math.abs(y-h.y)>h.size*1.01)continue;
    let inside=false,a,b;
    for(let j=0;j<=rimSteps;j++){
      const [u,v]=breachRim(h,j%rimSteps,1);
      const Z=max(-s.length*.499,min(s.length*.499,h.z+u)),Y=min(s.deck-.01,h.y+v);
      if(j&&(b>y)!==(Y>y)&&z<a+(Z-a)*(y-b)/(Y-b))inside=!inside;
      a=Z;b=Y;
    }
    if(inside)return true;
  }
  return false;
}
// Cut through the skin only for breaches. A glancing shot leaves splintered
// timber on the outer face. Geometry is local so it rolls and sinks with the ship.
function impactTimber(edges,s,side,hit,open,cut){
  const {z,y,size:r}=hit;
  const edge=(u,v,offset)=>{
    const Z=max(-s.length*.499,min(s.length*.499,z+u)),Y=min(s.deck-.01,y+v);
    return [side*(hullHalf(s,Z,Y)+offset),Y,Z];
  };
  if(hit.patched){
    for(let j=-1;j<=1;j++)for(const face of [-1,1]){
      const a=(j-.48)*r*.78,b=(j+.48)*r*.78,w=r*(1.31-.07*j*j),off=face*.095;
      edges.quad(edge(-w,a,off),edge(w,a,off),edge(w,b,off),edge(-w,b,off),j?0xffbf76:0xf2a456,.47,.115,0,.126*(j+1));
      for(const end of [-1,1]){
        const u=w*.83*end,v=(a+b)/2;
        edges.rod(edge(u,v,off),edge(u,v,off+face*.025),min(.047,.085*r),iron,undefined,6);
      }
    }
    return;
  }
  // The cut and both lips share one ragged perimeter. Stable variation keeps
  // old holes from changing shape when a new cannonball hits elsewhere.
  const phase=z*9+y*4,steps=rimSteps;
  const rim=(j,t,depth)=>edge(...breachRim(hit,j%steps,t),depth);
  // Timber splits farther along the plank than across it. The fresh lip
  // and bruised paint follow the grain without enlarging the aperture.
  const torn=(i,outer,f)=>{
    const j=i%steps,[u,v]=breachRim(hit,j,1);
    const grain=.5+.5*sin(13.74*j+phase),tip=outer?.21+.35*grain:.045+.23*grain;
    return edge(u*(1+tip),v*(1+(outer?.13:.06)*grain),f*(outer?.045:.09+.055*grain));
  };
  const faces=open?[1,-1]:[1];
  for(let j=0;j<steps;j++){
    if(open){
      cut(rim(j,1,0));
      edges.quad(rim(j,.96,-.13),rim(j+1,.96,-.13),rim(j+1,.96,.13),rim(j,.96,.13),hit.charred?0x231512:j%3?oak:tar);
    }else{
      const center=edge(0,0,.042);
      edges.quad(center,rim(j,.96,.08),rim(j+1,.96,.08),center,j%3?0x120d0b:0x241511);
    }
    for(const f of faces){
      const lip=(i)=>rim(i,.96,f*(open?.13:.08));
      const split=(i)=>torn(i,false,f);
      const char=(i)=>torn(i,true,f);
      edges.quad(lip(j),lip(j+1),split(j+1),split(j),hit.charred?(j%3?0x372019:0x78402a):sin(phase+j*6.87)>.52?0xf1ba78:0xc77e49);
      edges.quad(split(j),split(j+1),char(j+1),char(j),hit.charred?(j%2?0x150d0b:0x241714):sin(phase+j*4.14)<.12?0x502c20:oak);
    }
  }
  // Hairline splits run along the grain of the strakes.
  for(const f of faces)for(const end of [-1,1])for(const k of [-1,1]){
    const a=end*r,v=k*r*.31,off=f*.062;
    const tip=edge(a*(1.96+.36*cos(phase+k+end)),v*1.35,off);
    edges.quad(edge(a,v-.11*r,off),edge(a,v+.08*r,off),tip,tip,0x24150f);
  }
}
// Marks are mutable, including patches and charred timber. Remember just
// the fields used by the mesh without allocating strings every frame.
function marksChanged(cache,marks){
  const count=marks?.length||0;
  let changed=cache.length!==count;
  cache.length=count;
  for(let i=0;i<count;i++){
    const {x,y,z,size,patched,charred}=marks[i],old=cache[i];
    if(old&&old.x===x&&old.y===y&&old.z===z&&old.size===size&&
       old.patched===patched&&old.charred===charred)continue;
    cache[i]={x,y,z,size,patched,charred};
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
      m.material.alphaMap=mask;m.material.alphaTest=.49;m.material.needsUpdate=true;
    }
    const w=mask.image.width,h=mask.image.height,c=mask.image.getContext('2d');
    c.fillStyle='white';c.fillRect(0,0,w,h);
    for(const hole of list){
      c.fillStyle='black';c.beginPath();
      impactTimber(edges,s,side,hole,true,p=>c.lineTo(w*(p[2]/L+.5),h*(D-p[1])/(D-bottom)));
      c.closePath();c.fill();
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
  const rim=Array.from({length:rimSteps},(_,j)=>breachRim(h,j,1));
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
  for(const h of s.holes||[]){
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
    if(j){
      part.material=mesh.material.clone();
      if(part.material.alphaMap)part.material.alphaMap=mesh.material.alphaMap.clone();
    }
    (j?stern:bow).add(part);
  }
  g.dispose();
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
  const bow=new T.Group(),stern=new T.Group(),meshes=[];
  bow.name='Broken bow';stern.name='Broken stern';
  // Actor rigs stay attached to the original root, outside the fracture.
  group.traverse(m=>{if(m.isMesh&&!m.isSkinnedMesh&&!m.isInstancedMesh)meshes.push(m)});
  for(const m of meshes){
    if(m.parent!==group)group.attach(m);
    if(m.position.lengthSq()||m.quaternion.w!==1){
      m.updateMatrix();m.geometry.applyMatrix4(m.matrix);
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
export function updateShip(group,s,time,wind){
  const d=group.userData;
  if(!d.wreck)refreshScenery(group,s);
  if(s.split&&s.sinking){
    if(d.fracture)d.fracture.mesh.visible=false;
    wreckMotion(group,s);return
  }
  if(!d.detail)return;
  if(d.jib)d.jib.visible=(s.parts?.[mastPart(s,0)]||0)<1;
  for(const {pivot,part} of d.masts){
    const damage=s.parts?.[part]||0;
    if(damage<1){pivot.rotation.z=.09*damage;pivot.visible=true;delete pivot.broken}
    else{
      pivot.broken??=time;
      const fall=min(1,(time-pivot.broken)/2.7);
      pivot.rotation.z=(s.id%2?-1:1)*fall*fall*2.34;
      pivot.visible=fall<1;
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
  if(d.water)d.water.forEach(({plane,base},i)=>{
    const h=max(2.48*(s.water?.[i]||0),1.25+(s.flood||0)*(s.deck-1)-base);
    plane.visible=h>.008;
    plane.position.y=base+.034+min(2.5,h)+min(.04,h)*sin(time*3+i);
  });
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
      if(broken===!!seg.broken&&kick===(seg.kick||0))continue;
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
        if(kick){
          const offset=-side*.64*carriage(s)*kick;
          for(let i=seg.first;i<seg.end;i++)attr.array[i*3]+=offset;
        }
      }
      attr.needsUpdate=true;
    }
  }
  const rig=s.rig??1, sail=.18+(.51+.31*(s.sail??1))*rig;
  // Spread fleet canvas uploads across frames instead of animating every
  // sail and pennant together on the same nine ticks each second.
  const t=d.detail===2?Math.floor(time*24):Math.floor(time*9+(s.id%17)/17);
  if(d.tick===t&&d.rig===rig&&d.sail===sail)return;
  d.tick=t;d.rig=rig;d.sail=sail;
  if(d.sweeps){
    const stroke=min(1,Math.abs(s.speed||0)/5);
    for(const {attr,base} of d.sweeps){
      for(let k=0;k<attr.count;k++){
        const j=k*3,r=min(1,max(0,(s.deck-.43-base[j+1])/s.deck));
        attr.setY(k,base[j+1]+r*(.11+stroke*.52*(1-cos(time*2.84))));
        attr.setZ(k,base[j+2]+r*stroke*1.69*sin(time*2.84));
      }
      attr.needsUpdate=true;
    }
  }
  for(const {mast,mesh,attr,base,ceiling,at,type} of d.sails){
    mast.rotation.y=.088*sin(wind-group.rotation.y)+.009*sin(time+at);
    const holes=Math.floor(max(s.parts?.rigging||0,1-rig)*12);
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
    const square=type==='S';
    for(let k=0;k<attr.count;k++){
      const u=k*3,y=ceiling[k],v=y-base[u+1];
      attr.setY(k,y-v*sail);
      attr.setZ(k,base[u+2]+.035*sin(time*2+base[u]+v)*v*sail);
      if(!square){
        const reach=base[u+2]-at*s.length;
        attr.setX(k,base[u]+reach*(.026*sin(time*1.9+reach*.28+base[u+1]*.31)*sail));
      }
    }
    attr.needsUpdate=true;
  }
  const breeze=.23*sin(wind-group.rotation.y);
  for(const m of [d.flag,d.sternFlag])if(m)m.position.y=m.userData.top-(s.lowerColors||0)*Math.min(6,s.beam*.41);
  flutter(d.flag,time,.5+breeze);
  flutter(d.sternFlag,time+.46,.97+breeze);
}
