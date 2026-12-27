import {wetSand} from './surf.js'
import {harborNormals,joinDamage} from './harbor-mesh.js'
import {addSites,waterfront} from './worksites.js'
import {caldera,chimneys} from './caldera.js'
import {thicket,outcrop,herb,occlusion} from './gardens.js'
import {terraces,belfry,balconies,developed,dock} from './settlement.js'
import {block as ashlar,stoneTint,dressTower,weatherStone} from './ashlar.js'
import {hasRedoubt,landmark} from './headlands.js'
import {height,shore,floor,footing,N} from './terrain.js'
export {floor,shore} from './terrain.js'
import {works,integrity,wallAt,square,mounted} from './fort.js'
import * as T from '../stonefall/three.module.js';

// Each harbour is deterministic. The town occupies a level terrace above the
// beach and looks south onto the quay. Everything here is in island space.
const {sin,cos,abs,min,max,hypot}=Math, TAU=2*Math.PI, QUAY=2.15;
function random(seed) {
  let s=(seed+7)*37871;
  return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
}
const ease=(a,b,x)=>{let f=min(1,max(0,(x-a)/(b-a)));return f*f*(3-2*f)};
const towns=new WeakMap();
const district=(i,j)=>i+4096*j;
function indexTown(p,blocked){
  const grid=new Map();
  for(const box of blocked){
    const [x,z,w,d]=box;
    for(let i=Math.floor((x-w)/4);i<=Math.floor((x+w)/4);i++)
      for(let j=Math.floor((z-d)/4);j<=Math.floor((z+d)/4);j++){
        const id=district(i,j);
        if(!grid.has(id))grid.set(id,[]);
        grid.get(id).push(box);
      }
  }
  towns.set(p,grid);
}
const neighborhood=(p,x,z)=>towns.get(p)?.get(district(Math.floor(x/4),Math.floor(z/4)));
import {rubbleTop} from './rubble.js'
export {rubbleTop} from './rubble.js'
const layouts=new WeakMap();
// Reuse the same footprints for close detail, distant bombardment, bullets
// and the AI, even when the port has never been streamed into the scene.
export function townLots(p){
  const old=layouts.get(p);
  if(old&&old.level===p.level&&old.radius===p.r&&old.revision===p.townRevision)return old.lots;
  const lots=[],r=p.r;
  function lot(key,x,z,w,d,h,kind,hp){
    const base=height(p,x,z)-.3;
    lots.push({key,x,z,w,d,h,base,kind,hp});
  }
  const rows=min(4,1+Math.floor(p.level/2)+Math.floor(r/94));
  for(const s of [-1,1])for(let i=0;i<rows;i++){
    const rng=random(933+p.id+37*i+85*s),x=s*(16.2+i*9.7+rng()*.8);
    if(hypot(x,r*.51)>r*.68)break;
    for(let j=0;j<min(4,2+Math.floor(p.level/2));j++){
      const z=r*.516-j*8.9+rng()*1.29;
      if(z<r*.05||(!i&&z<r*.28+2.9))break;
      const w=6.2+rng()*1.4,d=5.4+rng(),h=rng()<.27+.085*p.level?7.43:4.26;
      const kind=!j?(i+s>0?'barracks':'warehouse'):'timber';
      lot((s>0?16:0)+4*i+j,x,z,w,d,h,kind,kind==='barracks'?790:kind==='warehouse'?540:410);
    }
  }
  if(p.level>=2)lot(32,.71*r,.26*r,8.74,8.74,17.7+p.level*2,'beacon',1350);
  terraces(p,lots)
  addSites(p,lots)
  layouts.set(p,{radius:r,level:p.level,revision:p.townRevision,lots});
  return lots;
}
export function structureAt(p,x,z,y){
  if(abs(x)<12||abs(x)>p.r*.82||z>p.r*.79+4||z< -5)return;
  for(const lot of townLots(p)){
    const {w,d,base,h,key,kind}=lot;
    const pad=y==null?.31:0;
    if(abs(x-lot.x)>w/2+pad||abs(z-lot.z)>d/2+pad||(p.buildingDamage?.[key]||0)>=lot.hp)continue;
    if(kind==='beacon'&&hypot(x-lot.x,z-lot.z)>4.37+pad)continue;
    if(y==null||y>=base-.62&&y<=base+h+.72)return lot;
  }
}
export function buildingAt(p,x,z,y){
  if(y<=rubbleTop(p,x,z))return 'stone';
  const lot=structureAt(p,x,z,y);
  if(lot)return lot.kind==='timber'?'wood':'stone';
  const town=neighborhood(p,x,z);
  if(town)for(const [a,b,w,d,top,surface] of town)
    if(abs(a-x)<w-.26&&abs(b-z)<d-.26&&y<=top)return surface;
}
export function ground(p,x,z) {
  if(wallAt(p,x,z)||structureAt(p,x,z))return null;
  if(abs(x)<2.8 && z>=p.r*.77 && z<=p.r+27) return QUAY;
  if(developed(p)&&abs(z-p.r-.6)<1.8&&abs(x)<min(19.94,p.r*.23-.1)){
    if(abs(x)>min(20,p.r*.23)-6.11&&abs(z+.24-p.r-.6)<.91)return null
    return 2.124
  }
  const y=footing(p,x,z);
  if(y==null)return null;
  const town=neighborhood(p,x,z);
  if(town)for(const [a,b,w,d] of town) if(abs(a-x)<w&&abs(b-z)<d)return null;
  return max(y,rubbleTop(p,x,z));
}

// Seamless, multi-scale grain over vertex tints. No runtime asset requests.
let groundMaterial, townMaterial;
function material(town){
  if(groundMaterial)return town?townMaterial:groundMaterial;
  const S=256, rng=random(340), bytes=new Uint8Array(S*S*4);
  // Pack plaster, wood grain, dressed stone and clay pantiles together.
  const atlas=new Uint8ClampedArray(S*S*16);
  const field=new Float32Array(S*S).map(()=>rng()-.5);
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){
    let c=227;
    for(let b=1;b<=64;b*=2){
      const x=Math.floor(i/b), y=Math.floor(j/b), fx=i/b-x, fy=j/b-y;
      const n=(dx,dy)=>field[((y+dy)*b%S)*S+((x+dx)*b%S)];
      c+=((n(0,0)*(1-fx)+n(1,0)*fx)*(1-fy)+(n(0,1)*(1-fx)+n(1,1)*fx)*fy)*(b===1?36:17);
    }
    c=max(112,min(255,c)); bytes.set([c,c,c,255],(j*S+i)*4);
    const a=j+3.2*sin(i*.033+j*.105)+sin(i*.064+j*.07);
    const grain=20*sin(a*1.76)+14*sin(a*.36)+7*sin(a*.96)*sin(a*1.32);
    const course=(j+sin(i*.21)+256)/32,brick=(i+sin(j*.34)+256+(Math.floor(course)%2)*32)/64;
    const joint=min(abs(course-Math.round(course))*32,abs(brick-Math.round(brick))*64);
    const stone=c*(.94+.085*sin(11*Math.floor(course)+Math.floor(brick)))+
      (joint<1?-101:joint<2.1?29:joint<3.2?-12:0);
    const tile=c-24+37*cos(i*Math.PI/8)-(j%32<2?75:0)+.78*(j%32);
    for(let k=0;k<4;k++){
      const level=k===0?c:k===1?c+grain:k===2?stone:tile;
      const offset=4*(i+(k%2)*S+(j+(k>>1)*S)*2*S);
      atlas[offset]=atlas[offset+1]=atlas[offset+2]=level;
      atlas[offset+3]=255;
    }
  }
  const surface=(bytes,size)=>{
    const tex=new T.DataTexture(bytes,size,size);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
    tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;tex.userData.shared=true;tex.anisotropy=4;
    const mat=new T.MeshLambertMaterial({map:tex,vertexColors:true,side:T.DoubleSide});
    mat.userData.shared=true;
    return mat;
  };
  groundMaterial=wetSand(surface(bytes,S));
  townMaterial=surface(new Uint8Array(atlas.buffer),2*S);
  return town?townMaterial:groundMaterial;
}
const colors=new Map();
const timber=[0xaf7850,0xab714e,0xbf8a60,0xb3794c];
const wood=new Set([...timber,0x835132,0x452c22,0xce8b4c,0x8e5b38,0xa37248]);
const tile=new Set([0xac4b2c,0xce6436,0x8a3e2d,0x49767a,0xbc5035]);
function tint(c){
  if(typeof c==='object')return c;
  if(!colors.has(c))colors.set(c,new T.Color(c));
  return colors.get(c);
}
class Batch {
  index=[];count=0;
  constructor(capacity=128,trim=false){
    // Detail like window frames shares the draw and vertex buffers.
    // Pack fine faces last so zoom only changes the draw range.
    this.fine=trim?[]:null
    this.pos=new Float32Array(3*capacity)
    this.col=new Float32Array(3*capacity)
    this.uv=new Float32Array(2*capacity)
  }
  grow(){
    const expand=previous=>{
      const next=new Float32Array(previous.length*2)
      next.set(previous)
      return next
    }
    this.pos=expand(this.pos);this.col=expand(this.col);this.uv=expand(this.uv)
  }
  v(x,y,z,c,s=1,u=x*.22,v=z*.22){
    const n=this.count++,i=3*n,t=tint(c)
    if(i===this.pos.length)this.grow()
    this.pos[i]=x;this.pos[i+1]=y;this.pos[i+2]=z
    this.col[i]=t.r*s;this.col[i+1]=t.g*s;this.col[i+2]=t.b*s
    this.uv[n*2]=u;this.uv[n*2+1]=v
    return n
  }
  face(a,b,c,d,t,s=1,fine=false){
    const index=fine&&this.fine||this.index
    const slot=wood.has(t)?1:t===0xc8b495?2:tile.has(t)?3:0;
    const u=(slot%2)*.5+.005,v=(slot>>1)*.5+.005;
    const vert=slot===1 && abs(c[1]-b[1])>abs(b[0]-a[0])+abs(b[2]-a[2]);
    const color=tint(t)
    const i=this.v(a[0],a[1],a[2],color,s*.91,u,v);
    this.v(b[0],b[1],b[2],color,s*.91,u+(vert?0:.49),v+(vert?.49:0));this.v(c[0],c[1],c[2],color,s,u+.49,v+.49);
    index.push(i,i+1,i+2);
    if(d){this.v(d[0],d[1],d[2],color,s,u+(vert?.49:0),v+(vert?0:.49));index.push(i,i+2,i+3)}
  }
  flag(a,b,c,d,color){
    // Track only the cloth faces that belong to the owner of the island.
    this.flags??=[]
    this.flags.push([this.count,d?4:3])
    this.face(a,b,c,d,color)
  }
  box(x,y,z,w,h,d,t){
    const l=x-w/2,r=x+w/2,b=y-h/2,u=y+h/2,n=z-d/2,f=z+d/2;
    // Retain broad faces and the colours of shutters, planks and trim.
    // Only their narrow edges (or a tiny bud) disappear across the bay.
    const post=max(w,h,d)>1.9&&((w<.24&&h<.24)||(w<.24&&d<.24)||(h<.24&&d<.24))
    const X=!post&&w<.24,Y=!post&&h<.24,Z=!post&&d<.24
    this.face([l,b,f],[r,b,f],[r,u,f],[l,u,f],t,1,X||Y);
    this.face([r,b,n],[l,b,n],[l,u,n],[r,u,n],t,1,X||Y);
    this.face([r,b,f],[r,b,n],[r,u,n],[r,u,f],t,.89,Y||Z);
    this.face([l,b,n],[l,b,f],[l,u,f],[l,u,n],t,.89,Y||Z);
    this.face([l,u,f],[r,u,f],[r,u,n],[l,u,n],t,1.08,X||Z);
    this.face([r,b,f],[l,b,f],[l,b,n],[r,b,n],t,.65,X||Z);
  }
  tube(a,b,r,R,c,n=6) {
    const Y=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const X=Y.clone().cross(abs(Y.y)<.8?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize(),Z=X.clone().cross(Y);
    const rim=(o,r,i)=>{
      const u=r*cos(i*TAU/n),v=r*sin(i*TAU/n)
      return [o[0]+X.x*u+Z.x*v,o[1]+X.y*u+Z.y*v,o[2]+X.z*u+Z.z*v]
    }
    let a0=rim(a,r,0),b0=R?rim(b,R,0):b
    for(let i=1;i<=n;i++){
      const a1=rim(a,r,i),b1=R?rim(b,R,i):b
      this.face(a1,a0,b0,R?b1:null,c);
      if(R)this.face(b0,b1,b,null,c);
      a0=a1;b0=b1
    }
  }
  *assemble(crags=false){
    const g=new T.BufferGeometry()
    if(this.flags)g.userData.flags=this.flags
    for(const [name,array,width] of [['position',this.pos,3],['color',this.col,3],['uv',this.uv,2]]){
      const length=this.count*width
      g.setAttribute(name,new T.BufferAttribute(array.length===length?array:array.slice(0,length),width))
      if(length>65536)yield
    }
    const Index=this.count>=65535?Uint32Array:Uint16Array
    const ids=new Index(this.index.length+(this.fine?.length||0))
    ids.set(this.index)
    if(this.fine?.length){
      ids.set(this.fine,this.index.length)
      g.userData.coarse=this.index.length
    }
    g.setIndex(new T.BufferAttribute(ids,1))
    yield* harborNormals(g)
    if(!crags)return g
    const rock=g.toNonIndexed()
    const before=rock.attributes.normal.array
    yield* harborNormals(rock)
    const n=rock.attributes.normal
    for(let i=0;i<n.count;i++){
      const j=3*i,a=.16+.79*ease(.96,.62,Math.abs(n.getY(i)))
      const x=before[j]*(1-a)+a*n.getX(i),y=before[j+1]*(1-a)+a*n.getY(i),z=before[j+2]*(1-a)+a*n.getZ(i)
      if(i%4096===4095)yield
      const l=Math.sqrt(x*x+y*y+z*z)||1
      n.setXYZ(i,x/l,y/l,z/l)
    }
    g.dispose()
    return rock
  }
  geometry(){return finish(this.assemble())}
  add(root,shadow){return finish(this.attach(root,shadow))}
  *attach(root,shadow,crags=false){
    const geometry=yield* this.assemble(crags)
    const mesh=new T.Mesh(geometry,material(shadow));
    mesh.castShadow=shadow;mesh.receiveShadow=true;root.add(mesh);
    return mesh
  }
}

function pennant(p,detail,town){
  const tube=town.tube.bind(town),face=town.face.bind(town),tar=0x452c22,gold=0xedb756
  return function flag(x,y,z,h){
    tube([x,y,z],[x,y+h,z],.12,.07,tar,5);
    const w=min(5,h*.68);
    for(let i=0;i<5;i++){
      const a=i/5,b=(i+1)/5;
      const pt=(f,d)=>[x+w*f,y+h-d*w+sin(f*4)*.21,z+.45*sin(f*5)];
      town.flag(pt(a,.53),pt(b,.53),pt(b,.03),pt(a,.03),p.color??0xb7342d);
      if(detail)face(pt(a,.53),pt(b,.53),pt(b,.48),pt(a,.48),gold);
    }
  }
}

function* houses(p,detail,town,lots){
  const r=p.r,dry=p.region===4,pine=p.region===5||p.region===7
  const flag=pennant(p,detail,town)
  const box=town.box.bind(town),tube=town.tube.bind(town),face=town.face.bind(town);
  const oak=0x835132, tar=0x452c22, iron=0x282c31, cream=0xffefcb, gold=0xedb756, stone=0xc8b495;
  // The beacon marks the starboard headland of developed ports.
  const beacon=lots.find(v=>v.kind==='beacon');
  if(beacon&&(p.buildingDamage?.[beacon.key]||0)<beacon.hp){
    const x=.71*r,z=.26*r,y=height(p,x,z),h=11+p.level*2,k=detail?12:7;
    tube([x,y-6,z],[x,y+1,z],5.35,4.52,stone,k);
    for(let i=0;i<3;i++)
      tube([x,y+1+i*h/3,z],[x,y+1+(i+1)*h/3,z],3.7-i*.51,3.24-i*.51,i===1?0xb53523:cream,k);
    tube([x,y+h+.81,z],[x,y+h+1.5,z],2.28,3.16,tar,k);
    tube([x,y+h+1.5,z],[x,y+h+4.35,z],1.86,1.86,0xffdb80,k);
    tube([x,y+h+4.35,z],[x,y+h+6.71,z],2.74,0,0x385c5d,k);
    if(detail)for(let i=0;i<8;i++){
      let a=i*TAU/8;
      box(x+1.84*cos(a),y+h+2.9,z+1.84*sin(a),.19,2.88,.19,tar);
      box(x+2.93*cos(a),y+h+2.05,z+2.93*sin(a),.15,1.14,.15,tar);
      tube([x+2.93*cos(a),y+h+2.57,z+2.93*sin(a)],
        [x+2.93*cos(a+TAU/8),y+h+2.57,z+2.93*sin(a+TAU/8)],.065,.065,tar,4);
    }
  }
  // Roof tiles, painted shutters and balcony rails get their own silhouette.
  const paint=pine?[0xbd905b,0xc59075,0xffefcb,0x878687]:
    p.region===3?[0xfffaf0,0xf4eedf,0x7cbcd9]:[0xf4ce8d,0xffedca,0xe5896a,0x70b3aa,0xe4ac63,0xfff0d4];
  const roofs=[0xac4b2c,0xce6436,0x8a3e2d,0x49767a,0xbc5035];
  const style=random(933+p.id),flues=[];
  const stylePick=xs=>xs[Math.floor(style()*xs.length)];
  function cottage(lot){
    const {x,z,w,d,h:tall,hp,key,kind}=lot
    const y=lot.base,f=y+tall,front=z+d*.5;
    const render=stylePick(paint),tile=stylePick(roofs),trim=stylePick([0x285c53,0x903c28,0x334956,0x335756]);
    const damage=p.buildingDamage?.[key]||0;
    if(damage>=hp){
      box(x,y+.27,z,w,.44,d,0x706251);
      for(let n=0;n<5;n++)box(x+cos(n*2)*w*.37,y+.54,z+sin(n*2)*d*.38,.78,.61,.94,tar);
      return;
    }
    if(lot.style==='tower'){belfry(town,p,lot,detail);return}
    box(x,y+tall/2-.5,z,w,tall+1,d,damage>hp*.5?0x827466:render);
    balconies(town,lot,detail,render)
    if(kind==='warehouse')box(x-w*.33,y+.76,front+.77,.94,.97,.86,oak);
    if(kind==='barracks')flag(x+w*.32,f+.96,z,3.6);
    const ridge=f+(dry?.39:pine?d*.58:min(2.85,d*.35));
    for(const s of [-1,1]){
      const edge=z+s*(d*.5+.46), X=x+s*w*.5;
      const half=w*.5+.5;
      face([x-half,f-.09,edge],[x+half,f-.09,edge],[x+half,ridge,z],[x-half,ridge,z],tile);
      face([X,f-.04,z+d*.5],[X,f-.04,z-d*.5],[X,ridge-.05,z],null,render);
      if(!detail)continue;
      box(x,f-.12,edge,w+1,.21,.19,tar);
      box(X-.08*s,y+tall*.5,front,.19,tall,.18,tar);
      box(x+s*w*.31,y+2.05,front,.98,1.37,.14,iron);
      box(x+s*w*.31,y+2.68,front+.14,1.39,.22,.38,cream);
      for(let side of [-1,1])box(x+s*w*.31+side*.68,y+2.02,front,.35,1.29,.16,trim);
      box(X,y+2.26,z,.17,1.28,.98,trim);
      if(tall>6){
        box(x+s*w*.28,y+5.32,front,1.27,1.75,.21,trim);
        box(X,y+5.32,z,.17,1.43,.98,trim);
      }
    }
    if(!detail)return;
    box(x,ridge,z,w+1,.19,.35,tile);
    if(tall>6||pine){
      box(x+w*.26,ridge+.1,z-.48,.89,2.1,.96,stone);
      box(x+w*.26,ridge+1.21,z-.48,1,.17,1.1,tar);
      if((key+p.id)%3===1&&flues.length<7)flues.push([x+w*.26,ridge+1.29,z-.48])
    }
    if(tall<=6&&kind!=='warehouse'){
      for(let i=0;i<7;i++){
        const a=x+(i-3.5)*.47,b=a+.48,c=i%2?trim:cream;
        face([a,y+2.95,front+1.52],[b,y+2.95,front+1.52],[b,y+3.74,front],[a,y+3.74,front],c);
      }
    }
    if(kind==='warehouse')return
    box(x,y+1.56,front,1.67,3.08,.16,tar);
    for(let i=-2;i<=2;i++)box(x+i*.29,y+1.42,front+.1,.265,2.8,.12,trim);
    box(x+.45,y+1.64,front+.22,.19,.16,.13,gold);
    box(x,y+.3,z,w+.21,.53,d+.21,stone);
    if(tall>6){
      box(x,y+3.94,front+.4,w+.4,.22,1.26,oak);
      box(x,y+4.88,front+1,w+.4,.13,.15,tar);
      for(let i=-5;i<=5;i++)box(x+i*w*.1,y+4.37,front+1,.095,1,.11,oak);
    }
  }
  for(const lot of lots)if(lot!==beacon&&lot.site==null){
    cottage(lot)
    if(detail)yield
  }
  return flues
}

function shipyard(p,town){
  const r=p.r,oak=0x835132,tar=0x452c22
  const box=town.box.bind(town),tube=town.tube.bind(town),face=town.face.bind(town);
  // Staging stands to port of the quay. Frames gain planking as work proceeds.
  const job=p.yard[0],progress=1-job.left/job.duration;
  const w=5.7+job.kind*.22,l=w*2.74,x=-10-w*.5,z=r+13;
  for(let i=-1;i<=1;i+=2)box(x+i*.32*w,1.7,z,.5,.55,l+2,oak);
  for(let i=0;i<=12;i++){
    const a=i/12-.5,span=w*(.49-1.54*a*a),Z=z+l*a;
    box(x,1,Z,w+1,.52,.46,oak);
    for(let s of [-1,1]){
      tube([x,1.2,Z],[x+s*span,4.3,Z],.2,.16,oak,5);
      if(i===12)continue;
      const b=(i+1)/12-.5,W=w*(.49-1.54*b*b),q=Z+l/12;
      for(let j=0;j<Math.ceil(progress*6);j++){
        const rib=(t,z,h)=>[x+s*t*h,1.2+3.1*h,z],u=j/6,v=(j+.96)/6;
        face(rib(span,Z,u),rib(W,q,u),rib(W,q,v),rib(span,Z,v),timber[j%4]);
      }
    }
  }
  for(let s of [-1,1]){
    const a=x+s*(w*.5+.4);
    for(let i of [-1,1])box(a,4.6,z+i*l*.26,.4,10,.4,tar);
    box(a,8.35,z,.48,.43,l*.68,oak);
  }
  box(x,9.59,z,w+2,.45,.45,oak);
  tube([x,9.56,z],[x,6,z],.083,.083,0xd6bc87,5);
}

// Keep the terrain, planting, quay and gate resident when a district
// changes. The renderer owns these batches. No meshes go into a save.
const districts=new WeakMap()
function replaceBatch(root,previous,batch,label){
  if(previous){
    previous.removeFromParent()
    previous.geometry.dispose()
  }
  if(!batch.index.length)return null
  const mesh=batch.add(root,true)
  mesh.name=label
  return mesh
}
function finish(steps){
  let part
  do part=steps.next();while(!part.done)
  return part.value
}
function repaintFlags(mesh,color){
  const g=mesh?.geometry
  if(!g?.userData.flags)return
  const c=tint(color),attr=g.attributes.color
  for(const [start,count] of g.userData.flags){
    for(let j=0;j<count;j++){
      const shade=j<2?.91:1
      attr.setXYZ(start+j,c.r*shade,c.g*shade,c.b*shade)
    }
    attr.addUpdateRange(3*start,3*count)
  }
  attr.needsUpdate=true
}
function keepPlan(p){
  const intact=p.fort>0
  return {intact,wall:p.r*.28-3.1,base:3.45,h:intact?5.9+p.level*.54:2.15}
}
export function refreshIsland(root,p){
  const state=districts.get(root)
  if(state.detail&&state.intact!==(p.fort>0)){
    const {intact,wall,base,h}=keepPlan(p),boxes=state.blocked.slice()
    boxes.push([0,wall,1.32,1.82,base+h,'stone'])
    if(intact)boxes.push([0,wall-4,5.82,3.32,base+h*1.49,'stone'])
    indexTown(p,boxes)
    state.intact=intact
  }
  const job=state.detail&&p.yard?.[0]
  const stage=job?job.kind*8+Math.ceil(6*(1-job.left/job.duration)):-1
  if(state.stage!==stage){
    const batch=new Batch()
    if(job)shipyard(p,batch)
    state.yard=replaceBatch(root,state.yard,batch,'Shipyard')
    state.stage=stage
  }
  if(state.revision!==p.townRevision)finish(districtSteps(root,p,state))
  if(state.color!==p.color){
    for(const m of [state.townMesh,state.district,state.buildings])repaintFlags(m,p.color)
    root.userData.colors.material.color.setHex(p.color)
    state.color=p.color
  }
}
// Distance is from the final camera to the nearest coast, not from
// the flagship. Moving ashore or using a scope restores all fine faces.
export function frameIsland(root,p,camera,pixels=720){
  const state=districts.get(root)
  if(!state?.detail)return
  const dx=camera.position.x-p.x,dz=camera.position.z-p.z
  const magnification=max(1,pixels/800)*max(1,56/camera.fov)
  const threshold=p.r*1.14+(state.distant?149:171)*magnification
  state.distant=dx*dx+dz*dz>threshold*threshold
  const select=({geometry:g})=>{
    g.setDrawRange(0,state.distant?g.userData.coarse??Infinity:Infinity)
  }
  select(state.townMesh)
  if(state.district)select(state.district)
}
function* districtSteps(root,p,state){
  state.revision=p.townRevision
  const lots=townLots(p)
  let facade='',sites=''
  for(const l of lots){
    const damage=(p.buildingDamage?.[l.key]||0)/l.hp
    const wear=damage>=1?2:damage>.5?1:0
    if(l.site==null)facade+=wear
    else sites+=l.site+'-'+l.stage+'-'+wear+';'
  }
  if(state.facade!==facade){
    const batch=new Batch(state.detail?32768:2048,state.detail)
    const flues=yield* houses(p,state.detail,batch,lots)
    yield
    if(state.district){
      state.district.removeFromParent()
      state.district.geometry.dispose()
    }
    state.district=yield* batch.attach(root,true)
    state.district.name='Harbor district'
    state.facade=facade
    const old=root.userData.hearth?.smoke
    if(old){
      old.removeFromParent()
      old.geometry.dispose();old.material.dispose();old.dispose()
      delete root.userData.hearth
    }
    if(state.detail)chimneys(root,flues)
  }
  if(state.sites!==sites){
    const batch=new Batch(),flag=pennant(p,state.detail,batch)
    for(const l of lots)if(l.site!=null)waterfront(p,l,batch,state.detail,flag)
    state.buildings=replaceBatch(root,state.buildings,batch,'Waterfront works')
    state.sites=sites
  }
}

// Stream a detail transition while the ship approaches. Nothing is
// attached to the live island or its collision grid until activation.
export function* prepareIsland(p,detail){
  const root=yield* islandSteps(p,detail)
  yield
  const wall=yield* wallSteps(p,detail)
  return {root,wall}
}
export function makeIsland(p,detail){
  const root=finish(islandSteps(p,detail))
  refreshIsland(root,p)
  return root
}
function* islandSteps(p,detail){
  const root=new T.Group(),coast=new Batch(detail?(N+1)**2:529),town=new Batch(detail?98304:8192,detail),blocked=[];
  const rng=random(p.id), r=p.r, n=detail?N:22, step=r*2.28/n;
  const palette=[
    [0x7eaf40,0x998b83,0xffdfa2],[0x798644,0x4e3d42,0x76666a],
    [0x487f45,0x5f6851,0xd2ac66],[0x80a34e,0xdacfb2,0xffedc0],
    [0xbe9349,0xb86e43,0xf6c575],[0x57784a,0x888188,0xcebf98],
    [0x84b453,0xc58975,0xffdbbf],[0x444c52,0x413745,0x857a85]
  ][p.region]||[0x659c44,0x9a8d85,0xffdfa2];
  const ash=p.region===1||p.region===7||p.id===3,dry=p.region===4,pine=p.region===5||p.region===7;
  if(p.id===3)palette.splice(0,3,0x697f37,0x694645,0xc98557)
  if(p.id===5)palette.splice(0,3,0x427738,0x9c885f,0xd9c372)
  if(p.id===6)palette.splice(0,3,0x89b547,0xcfa580,0xffe8bb)
  const lots=townLots(p).filter(l=>l.site==null)
  // Keep future wharves clear. Starting a building must not randomly
  // move the palm trees, rocks and collision boxes around a landing.
  const reserved=lots.slice()
  addSites(p,reserved,true)
  const [grass,rock,sand]=palette.map(tint),path=tint(0xe5b976);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    if(!i)yield
    const x=(i-n/2)*step,z=(j-n/2)*step,y=height(p,x,z),d=shore(p,x,z);
    const steep=hypot(height(p,x+1,z)-y,height(p,x,z+1)-y);
    const t=grass.clone().lerp(rock,ease(.36,1,steep)).lerp(sand,ease(.68,.84,d+sin(x)*.025));
    const veins=sin(x*.14+z*.05)*cos(.17*z)+.51*sin(x*.408-z*.415);
    if(steep>.46&&y>4){
      const layer=sin(.32*x+.09*z+.08*y)+.59*cos(.41*x-.21*z+.14*y)
      const shade=ash?0x493449:dry?0xa56040:0x625875
      t.lerp(tint(shade),ease(.6,1.32,steep)*(.37-.19*layer))
      t.lerp(tint(ash?0x925049:0xfedabc),ease(.44,1.3,layer)*.45)
      t.multiplyScalar(.97+.123*layer)
    }
    t.multiplyScalar(.99+.13*veins);
    if(ash&&y>.28*r)t.lerp(tint(0x453640),ease(.28,.47,y/r));
    if(p.id===3){
      const rim=hypot(x/r+.136,z/r+.43)
      t.lerp(tint(0xff6425),ease(.157,.09,rim))
      t.multiplyScalar(.91+.17*sin(Math.atan2(x+.136*r,z+.43*r)*24+y*.165))
    }
    if(p.region===5)t.lerp(tint(0xe4edfa),ease(.39,.57,y/r+.08*veins));
    const road=max(ease(5.5,2.8,abs(x))*ease(.13,.24,z/r)*ease(.81,.74,z/r),ease(7,2,abs(z-.53*r))*ease(.67,.32,abs(x)/r));
    t.lerp(path,road*.95);
    if(d<.82&&z>0){
      let edge=1000
      for(const lot of lots){
        const a=abs(x-lot.x)-lot.w*.5,b=abs(z-lot.z)-lot.d*.5
        edge=min(edge,max(a,b))
      }
      const sandpath=ease(4.4,1.14,edge)
      t.lerp(path,sandpath*.87)
      t.multiplyScalar(1-.48*ease(2.8,-.96,edge))
    }
    if(hasRedoubt(p)){
      const at=landmark(p)
      const under=max(abs(x-at.x)-(p.id===4?16:14),abs(z-at.z)-6)
      t.multiplyScalar(1-.58*ease(3.69,-.59,under))
    }
    const a=coast.v(x,y,z,t,(.86+.21*rng()+sin(x*.6)*sin(z*.7)*.05)*(.6+.4*ease(-.5,.8,y)));
    if(i<n&&j<n&&d<1.15+2/n)coast.index.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);
  }
  yield
  const shadow=occlusion(coast,step,n)
  const box=town.box.bind(town),tube=town.tube.bind(town),face=town.face.bind(town);
  const oak=0x835132, tar=0x452c22, iron=0x282c31, cream=0xffefcb, gold=0xedb756, stone=0xc8b495;
  const block=(x,z,w,d,top=height(p,x,z)+4,surface='wood')=>blocked.push([x,z,w/2+.32,d/2+.32,top,surface]);
  // Quay runs all the way to the terrace. Leave the approach clear of props.
  const start=r*.77,end=r+27, count=detail?Math.ceil((end-start)/.43):1, plank=(end-start)/count;
  box(0,QUAY-.37,(start+end)/2,5.66,.46,end-start,tar);
  for(let i=0;i<count;i++) box(0,QUAY-.09,start+(i+.5)*plank,5.85,.18,plank-.018,timber[(i*i+3*i+Math.floor(i/4))%4]);
  for(let s of [-1,1])for(let z=end-.45;z>start;z-=detail?4:10){
    const x=s*2.76;
    box(x,.3,z,.35,5.55,.35,oak);
    if(detail){
      box(x,2.96,z,.39,.14,.39,tar);
      box(x,2.67,z,.37,.18,.37,0xd6bc87);
      if(z-4>start&&z<end-4)for(const q of [0,1])tube([x,2.85-.33*q,z-2*q],[x,2.52+.33*q,z-2-2*q],.044,.044,0xd5ac70,4);
    }
  }
  dock(p,town,detail)
  yield
  const flag=pennant(p,detail,town)
  const gateZ=.28*r-1.7,base=3.45;
  box(0,base+1.93,gateZ+.13,4.45,4,.28,tar);
  if(detail){
    for(let i=-3;i<=3;i++)box(i*.52,base+1.7,gateZ+.3,.48,3.4,.16,oak);
    for(let y of [.62,2.55])box(0,base+y,gateZ+.39,3.75,.21,.12,iron);
  }
  for (const s of [-1,1]){
    const x=s*6.87, z=r*.53, y=height(p,x,z);
    const stripe=s>0?0x178c8a:0xc84a30;
    block(x,z,4.55,2.87);
    box(x,y+.57,z,4.55,1.14,2.4,oak);
    if(!detail){box(x,y+3.16,z,5,.36,3.4,stripe);continue}
    for(const a of [-1,1])for(const b of [-1,1])box(x+2.05*a,y+1.61,z+1.22*b,.15,3.39,.15,tar);
    for(let i=0;i<9;i++){
      const l=x-2.62+i*.58,t=i%2?stripe:cream;
      face([l,y+3.14,z+1.8],[l+.58,y+3.14,z+1.8],[l+.58,y+3.86,z-1.8],[l,y+3.86,z-1.8],t);
      face([l,y+2.7,z+1.8],[l+.58,y+2.7,z+1.8],[l+.58,y+3.14,z+1.8],[l,y+3.14,z+1.8],t);
    }
    for(let i=-1;i<=1;i++){
      const X=x+i*1.38;
      box(X,y+1.26,z+.49,1.28,.26,1.12,0xce8b4c);
      for(let k=0;k<6;k++)box(X-.39+k%3*.39,y+1.46,z+.22+Math.floor(k/3)*.48,.32,.32,.35,[0xf0c54d,0x92b650,0xf4783b][i+1]);
    }
  }
  if(detail){
    // Streamers over the town square, stone paving and terrace gardens.
    const festoon=r*.53;
    for(const s of [-1,1]){
      tube([s*5.8,3.38,festoon],[s*5.8,9.64,festoon],.084,.057,oak,6);
    }
    const line=u=>[u,8.68+.027*u*u,festoon];
    for(let i=-8;i<8;i++){
      const a=i*.72,b=a+.72;
      tube(line(a),line(b),.028,.028,tar,3);
      const mid=line(a+.35);mid[1]-=.78;
      const dye=(i+8)%4
      if(dye===1)town.flag(line(a+.085),line(b-.085),mid,null,p.color)
      else face(line(a+.085),line(b-.085),mid,null,[gold,0,cream,0xb83f2a][dye]);
    }
    for(let z=r*.31,j=0;z<r*.62;z+=1.12,j++){
      for(let i=-2;i<=2;i++){
        const x=i*1.18+.22*sin(j*Math.PI*.5)
        box(x,floor(p,x,z)-.04,z,1.15,.105,1.09,j%3===i?0xb9a379:0xd0b28b);
      }
    }
    // Casks and quay lamps keep the working waterfront legible up close.
    for(let s of [-1,1]){
      for(let j=0;j<4;j++){
        let x=s*(4.12+j%2),z=r*.704-Math.floor(j/2)*1.18-s*2,y=floor(p,x,z);
        tube([x,y-.36,z],[x,y+1.07,z],.46,.43,oak,9);
        for(let h of [.13,.87])tube([x,y+h,z],[x,y+h+.115,z],.47,.47,iron,9);
        block(x,z,.78,.78);
      }
      for(let z=end-8.45;z>start;z-=16){
        let x=s*2.76;
        box(x,3.64,z,.17,1.7,.17,tar);
        box(x,4.22,z,.51,.14,.51,iron);
        box(x,4.53,z,.39,.49,.39,0xffdb80);
        tube([x,4.8,z],[x,5.08,z],.47,0,iron,4);
      }
    }
    flag(3.92,QUAY,start,9);
  }

  function boulder(...args){outcrop(town,...args)}
  function palm(x,y,z,h,angle){
    const bend=sin(angle)*h*.21, top=x+bend;
    shadow(x+.31,z-.15,2.64,2.4,.56)
    const cells=detail?7:1;
    const pnt=t=>[x+t*t*bend,y+h*t,z];
    for(let i=0;i<cells;i++){
      let a=i/cells,b=a+1/cells;
      if(detail)tube(pnt(a),pnt(b),.379-.16*a,.34-.16*b,i%2?0x8e5b38:0xa37248,6);
      else face([x-.21,y,z],[x+.21,y,z],[top+.12,y+h,z],[top-.12,y+h,z],oak);
    }
    if(detail){block(x,z,.41,.41);boulder(top,y+h-.38,z,.58,.61,.56,0x805435,6)}
    for(let i=0;i<(detail?11:6);i++){
      const a=i*2.399+angle,f=i%3, spread=(.54+.073*sin(i)-.058*f)*h, color=[0x237342,0x609d33,0xb1c341][f];
      const pt=(t,cross,droop)=>[top+cos(a)*t*spread-sin(a)*cross,y+h+spread*(sin(t*2.76)*.42+(.26*f-.55)*t*t)-droop,z+sin(a)*t*spread+cos(a)*cross];
      if(detail){
        const width=h*.09
        for(let j=0;j<5;j++){
          const a=j*.2,b=a+.2
          const edge=(u,s,f)=>pt(u,s*width*(.061+sin(u*3.13))*f,.267*f)
          for(const s of [-1,1]){
            face(pt(a,0,0),pt(b,0,0),edge(b,s,1.09),edge(a,s,.84),color,s>0?1.12:.78)
            if(j>0&&j<4)face(edge(a-.01,s,.7),edge(a+.053,s,1.13),edge(b-.018,s,1.27),null,color,1.14,true)
          }
        }
      } else face(pt(.03,0,0),pt(.46,-.88,.2),pt(1,0,0),pt(.46,.88,.2),color);
    }
  }
  // Hilltop walls, turrets and standards belong to ramparts(). Its
  // collision and mesh both follow the surviving blocks on each course.
  function canopy(x,y,z,w,flower=0){
    thicket(town,x,y,z,w,detail,flower)
    shadow(x,z,w*1.42+1,w*1.29+1,.41)
  }
  function rocky(x,y,z,w,h,d,color){
    boulder(x,y,z,w,h,d,color,detail?8:5,p)
    shadow(x,z,w*1.38,d*1.38,.39)
  }
  const volcanic=(x,y,z)=>p.id===3&&(y>.203*r||hypot(x+.136*r,z+.43*r)<r*.38)
  const inside=(x,z,w)=>reserved.some(q=>abs(x-q.x)<w+q.w*.5&&abs(z-q.z)<q.d*.5+w)
  const fort=hasRedoubt(p)?landmark(p):null
  const atop=(x,z)=>fort&&abs(x-fort.x)<(p.id===4?19:16)&&abs(z-fort.z)<9.7
  for(let i=0;i<(detail?115:27);i++){
    if(!(i%4))yield
    const a=rng()*TAU,d=.54+.42*rng(),x=cos(a)*d*r,z=sin(a)*d*r;
    const y=height(p,x,z);
    if(y<.33 || atop(x,z)||volcanic(x,y,z)||inside(x,z,r*.06)||(abs(x)<.5*r && z>0) || (z>0&&z<r*.59&&abs(x)<r*.7)
      || (p.level>=2 && hypot(x-.71*r,z-.26*r)<11))continue;
    const radius=r*(.026+rng()*.062);
    if(i%4===0||ash&&i%3!==0){
      const h=radius*(.53+rng()*.94)
      rocky(x,y-.17,z,radius,h,radius*.83,rock)
      if(!ash&&y>.1*r)canopy(x,y+h*.67,z,radius*.83)
    }else canopy(x,y,z,radius*.97)
    if(detail)block(x,z,radius*1.48,radius*1.29,y+radius*.82,'stone');
  }
  if(!pine)for(const sign of [-1,1]){
    const z=r*.651,x=sign*9.3;
    palm(x,height(p,x,z)-.48,z,8.8+sign*.9,sign);
  }
  for(let i=0;i<(detail?45:15);i++){
    if(!(i%3))yield
    const a=rng()*TAU,d=.61+.31*rng(),x=cos(a)*r*d,z=sin(a)*r*d,y=height(p,x,z);
    if(y<.53 || atop(x,z)||volcanic(x,y,z)||inside(x,z,1.12)||abs(x)<7 || (z>0 && z<.59*r && abs(x)<.69*r)
      || (p.level>=2 && hypot(x-.71*r,z-.26*r)<7))continue;
    const h=8.1+6.8*rng();
    if(pine){
      tube([x,y-1,z],[x,y+h*.65,z],.3,.14,tar,4);
      tube([x,y+1,z],[x,y+h*1.32,z],h*.37,0,0x3e6e54,6);
      if(detail)block(x,z,.47,.47);
    }else if(p.region===2||p.id===5){
      for(let j=0;j<5;j++){
        const b=a+TAU*j/5;
        tube([x+1.6*cos(b),y-1,z+1.6*sin(b)],[x,y+2.1,z],.15,.25,tar,5)
      }
      tube([x,y,z],[x,y+h*.55,z],.48,.3,oak,5);
      canopy(x,y+h*.563,z,h*.469);
      if(detail)block(x,z,2.2,2.2)
    }else if(!dry||i%3===0)palm(x,y-.57,z,h,a);
  }
  const grove=random(1328+p.id)
  if(!dry&&!pine)for(let i=0;i<(detail?104:34);i++){
    if(!(i%3))yield
    const a=grove()*3.28-.07,d=.16+.69*grove(),x=cos(a)*d*r,z=-sin(a)*d*r
    const y=height(p,x,z),w=r*(.019+grove()*.037)
    if(y<1||ash&&y>r*.26||atop(x,z)||volcanic(x,y,z))continue
    if(i%8===0&&detail)palm(x,y-.44,z,8.7+grove()*6.4,a)
    else canopy(x,y,z,w)
  }
  const plant=random(82975+p.id)
  // Keep the central approach and both landing corridors clear. The
  // shorter shrubs and beach flowers don't obstruct a marching column.
  if(!dry&&!pine){
    for(let i=0;i<(detail?55:16);i++){
      if(!(i%6))yield
      const sign=i%2?1:-1,a=plant()*.96+.29,d=r*(.713+.17*plant())
      const x=sign*sin(a)*d,z=cos(a)*d,y=floor(p,x,z)
      if(abs(x)<r*.37||inside(x,z,1.71)||y<.9||y>r*.18)continue
      const w=.64+plant()*2.32
      canopy(x,y-.21,z,w,i%4===0?1+i%3:0)
      if(detail){
        const X=x+w
        herb(town,X,floor(p,X,z)-.13,z,1.05+plant(),1+i%3)
      }
    }
    if(detail)for(const a of lots){
      yield
      if(a.kind==='beacon')continue
      const sign=a.x<0?-1:1
      for(const r of [a.w*.5,-a.w*.47]){
        const x=a.x+sign*r,z=a.z+a.d*.5+.76
        if(abs(x)<13.8)continue
        if(plant()>.53)canopy(x,floor(p,x,z)-.093,z,.45+plant()*.86,1+(a.key%3))
        else herb(town,x,floor(p,x,z)-.12,z,.56+plant()*.53,2)
      }
    }
  }
  if(fort){
    const width=p.id===4?16:14
    // The landward slope and the exposed rock buttresses are deliberately
    // uneven. Leave a chute below both gun towers for loose masonry.
    for(let i=0;i<(detail?47:22);i++){
      const u=plant()*2-1,v=plant()
      const x=fort.x+u*(width+8),z=fort.z+10.3+v*r*.164
      const y=floor(p,x,z),w=1.53+plant()*3.79
      if(abs(abs(x-fort.x)-width+4)<3.1+w*.88||y<4.17)continue
      const tone=[0x928585,0x9f9185,0xb9a298,0x948486,0xa38c79,0x696378][i%6]
      const h=min(w*(.91+plant()*.72),3.75+floor(p,fort.x,fort.z)-y)
      rocky(x,y-w*.29,z,w,h,w*.76,tone)
      if(!pine&&i%3===1)canopy(x,y+h*.65-w*.24,z,w*.73)
    }
    for(let i=0;i<(detail?31:13);i++){
      const x=fort.x+(plant()-.5)*(width*2+8),z=fort.z+7.52+1.67*plant()
      if(abs(abs(x-fort.x)-width+4)<3.01)continue
      const y=floor(p,x,z),w=.51+plant()*1.11
      if(i%3)canopy(x,y-.22,z,w,i%8?0:2)
      else if(detail)herb(town,x,y-.18,z,w,i%2?2:1)
    }
  }
  for(let i=0;i<(detail?45:17);i++){
    const side=i%2?1:-1,a=plant()*.98+.438,d=r*(.86+.141*plant())
    const x=side*sin(a)*d,z=cos(a)*d,y=floor(p,x,z)
    if(y<-.73||abs(x)<r*.45||abs(abs(x)-r*.57)<r*.081||inside(x,z,4))continue
    const w=(.314+plant()**2*3.36)*(p.id===6?.53:1)
    const tone=ash?rock:[0xa8988f,0xf1c095,0xb4937e,0x716675][i%4]
    rocky(x,y-.19,z,w,w*(.67+.39*plant()),.74*w,tone)
    if(w>1.33&&detail)block(x,z,w*1.31,w*1.04,y+w*.73,'stone')
  }
  if(detail&&!pine){
    for(const side of [-1,1]){
      for(let j=0;j<3;j++){
        const x=(.19+.073*j)*r*side,z=(.794+plant()*.062)*r,y=floor(p,x,z)
        if(y<1.21||inside(x,z,3))continue
        if(j===1&&(!dry||side===1))palm(x,y-.48,z,9.91+plant()*3.7,side*1.22)
        const dir=side>0?1:2
        for(let i=0;i<3;i++){
          const X=x+plant()*1.52,Z=z+plant()*.91
          herb(town,X,floor(p,X,Z)-.11,Z,.89+plant()*.71,dir)
        }
        shadow(x,z,2.16,1.91,.34)
      }
    }
  }
  yield
  yield* coast.attach(root,false,detail)
  yield
  const court=square(p),pole=floor(p,0,court.z);
  tube([0,pole,court.z],[0,pole+10,court.z],.14,.09,oak,8);
  box(0,pole+10,court.z,.31,.35,.31,gold);
  for(let i=0;i<36;i++){
    const a=i*TAU/36;
    box(court.radius*cos(a),pole+.02,court.z+court.radius*sin(a),.46,.046,.46,cream);
  }
  const banner=new T.Mesh(new T.PlaneGeometry(4,2.2,12,1),new T.MeshStandardMaterial({side:T.DoubleSide,color:p.color}));
  root.userData.colors=banner;root.add(banner);
  banner.position.set(2,pole+8.7,court.z);
  banner.userData.top=banner.position.y;
  if(p.id===3)caldera(p,root,town,detail)
  yield
  const townMesh=yield* town.attach(root,true)
  const state={detail,townMesh,blocked:detail?blocked:null}
  districts.set(root,state)
  yield
  yield* districtSteps(root,p,state)
  return root;
}


// Include the keep in the wall batch so disabling the fort only changes
// this building and the gun positions. The gate and quay stay in the town.
function keep(p,detail,town){
  const {intact,wall,base,h}=keepPlan(p)
  const box=town.box.bind(town),stone=0xc8b495,cream=0xffefcb,iron=0x282c31
  box(0,base+h*.5,wall,2,h,3,stone)
  if(intact){
    box(0,base+h*.25,wall-4,11,h*.52,6,stone)
    box(0,base+h,wall-4,11,h*.98,6,cream)
    box(0,base+h*1.49,wall-4,11.7,.5,6.8,0xaf4b32)
    for(let i=-2;i<=2;i++)box(i*2,base+h*1.23,wall-1,.84,1.58,.17,iron)
  }
  pennant(p,detail,town)(0,base+(intact?h*1.49:h),wall-3,7)
}

// The main curtain stays in one draw. When a column changes, retire
// only its old triangle span. Group the affected columns in one patch.
const curtains=new WeakMap()
function condition(p,c){
  if(!c)return (p.fort>0)+'/'+p.color
  let key=c.gun||c.signal?(p.fort>0)+'/':''
  // Only the signal tower carries the owner's cloth.
  if(c.signal)key+=p.color+'/'
  for(let i=0;i<c.rows;i++)key+=integrity(p,c,i)+'/'
  return key
}
export function ramparts(p,detail){
  return finish(wallSteps(p,detail))
}
function* wallSteps(p,detail){
  const root=new T.Group(),town=new Batch(detail?32768:2048),columns=[]
  // The keep has no individual courses. Treat it as a single patch.
  for(const c of [...works(p),null]){
    yield
    const start=town.index.length
    wallColumn(p,detail,town,c)
    columns.push({c,start,end:town.index.length,state:condition(p,c)})
  }
  const mesh=yield* town.attach(root,true)
  mesh.name='Curtain wall'
  // The first refresh also catches hits or a transfer of ownership
  // while the incoming wall was being streamed in the background.
  curtains.set(root,{columns,mesh,detail})
  return root
}
export function refreshRamparts(root,p){
  const wall=curtains.get(root)
  const intact=p.fort>0
  if(wall.revision===p.wallRevision&&wall.intact===intact&&wall.color===p.color)return
  wall.revision=p.wallRevision
  wall.intact=intact
  wall.color=p.color
  const index=wall.mesh.geometry.index
  let rebuild=false
  for(const part of wall.columns){
    const state=condition(p,part.c)
    if(state===part.state)continue
    // Keep the original indices only for altered sections. A repair
    // that matches the resident mesh can bring its faces back directly,
    // including the guns. The last repair retires the patch draw.
    const {start,end,saved}=part,restore=saved?.state===state
    if(!saved||restore){
      if(restore){
        index.array.set(saved.indices,start)
        part.saved=null
      }else{
        part.saved={state:part.state,indices:index.array.slice(start,end)}
        index.array.fill(0,start,end)
      }
      if(start<end){
        index.addUpdateRange(start,end-start)
        index.needsUpdate=true
      }
    }
    if(restore)part.geometry=null
    else{
      const piece=new Batch()
      wallColumn(p,wall.detail,piece,part.c)
      part.geometry=piece.index.length?piece.geometry():null
    }
    part.state=state
    rebuild=true
  }
  if(!rebuild)return
  const patch=joinDamage(wall.columns.map(v=>v.geometry).filter(Boolean))
  if(wall.patch){
    wall.patch.removeFromParent()
    wall.patch.geometry.dispose()
    wall.patch=null
  }
  if(patch){
    const mesh=wall.patch=new T.Mesh(patch,wall.mesh.material)
    mesh.name='Damaged curtain'
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
}
function wallColumn(p,detail,town,c){
  if(!c)return keep(p,detail,town)
  const box=town.box.bind(town),tube=town.tube.bind(town)
  const oak=0x835132,tar=0x452c22,iron=0x282c31,gold=0xedb756,stone=0xc8b495
  // Rusticated courses, darker footings, lime joints and exposed rubble.
  const {x,z,rows,base,stone:cut}=c;
  for(let j=0;j<rows;j++){
    const hp=integrity(p,c,j),y=base+(j+.5)*1.22;
    if(!hp)continue
    const shade=cut?stoneTint(c,j):oak
    const face=hp<26?0x806049:hp<51?0xaa8a6f:shade;
    if(cut){
      const foot=detail&&c.turret&&j<2
      ashlar(town,x,y,z,foot?2.034:2,1.224,foot?2.04:1.733,face,c.key*37+j,(100-hp)/100,detail,true)
      if(detail&&c.turret){
        if(j===2&&rows>=4)box(x,y-.53,z,2.072,.159,2.12,0xe3cda7)
        if(rows>=5&&j===rows-3){
          box(x,y+.38,z,2.056,.145,1.87,0xab865f)
          box(x,y+.49,z,2.143,.17,1.98,0xf8daad)
        }
      }
    }
    else box(x,y,z,1.98,1.19,1.59,face)
    if(detail){
      if(cut)weatherStone(town,c,j,y)
      else for(let n=-1;n<=1;n+=2)box(x+n*.497,y,z+.815,.967,1.13,.08,face);
      if(hp<100){
        const scar=(100-hp)/100;
        const x0=x+.3*sin(c.key+j),y0=y+.15*cos(c.key-j);
        for(const side of [-1,1]){
          const plane=z+side*(cut?(detail&&c.turret&&j<2?1.025:.885):.872);
          tube([x0,y0,plane],[x0,y0,plane+.01*side],.15+.24*scar,.12+.15*scar,0x392b23,7);
          for(let n=0;n<2+Math.floor(4*scar);n++){
            const a=n*2.38+j,d=.19+.43*scar;
            const elbow=[x0+d*.58*cos(a+.27),y0+d*.43*sin(a+.27),plane];
            tube([x0,y0,plane],elbow,.035+.04*scar,.028,0x372923,3);
            tube(elbow,[x0+d*cos(a),y0+d*.77*sin(a),plane],.028,.006,0x372923,3);
          }
        }
      }
      if(!cut)box(x,y+.35,z+.89,1.98,.13,.1,iron);
    }
  }
  const crown=base+rows*1.22
  if(c.hill&&integrity(p,c,rows-1)>0){
    box(x,crown-.123,z,2.12,.25,1.84,0xffe4b3)
    box(x,crown-.36,z,2.07,.108,1.8,0xb39274)
    if(c.outer&&integrity(p,c,rows-2)>0){
      dressTower(town,c,crown,p.color,detail)
    }
    if(c.signal&&p.fort>0){
      tube([x,crown,z],[x,crown+8.3,z],.13,.074,tar,6)
      tube([x,crown+8.27,z],[x,crown+8.6,z],.22,.02,gold,6)
      const flag=t=>[x+6.9*t,crown+8.19+.25*sin(7*t)-.55*t,z+.79*sin(t*7)]
      const foot=t=>{const p=flag(t);p[1]-=3-.54*t*t;return p}
      for(let i=0;i<12;i++){
        const a=i/12,b=(i+1)/12
        town.face(flag(a),foot(a),foot(b),flag(b),p.color||0xbe2d1f)
      }
    }
    if(c.tower){
      tube([x,crown,z],[x,crown+1.16,z],1.72,1.09,0xcd5032,10)
      tube([x,crown+1.16,z],[x,crown+1.73,z],1.09,.075,0xe6753c,10)
      tube([x,crown+1.66,z],[x,crown+2.21,z],.13,.012,gold,7)
      box(x,crown-1.48,z+.842,.84,1.52,.091,tar)
      return
    }
  }
  if(mounted(p,c)){
    const y=base+rows*1.22;
    battery(town,x,y+.58,z,detail);
  }else if(c.keep&&integrity(p,c,rows-1)>0){
    ashlar(town,x,crown+.33,z,1.1,.66,1.43,0xe6c99c,c.key,.18,detail)
    if(c.hill)box(x,crown+.663,z,1.19,.106,1.52,0xf0ddba)
  }
}
let debrisBlock
export function fallingStones(capacity){
  if(!debrisBlock){
    const template=new Batch()
    ashlar(template,0,0,0,1,1,1,0xffffff,11,.52)
    debrisBlock=template.geometry()
    debrisBlock.userData.shared=true
  }
  return new T.InstancedMesh(debrisBlock,debrisMaterial(),capacity)
}
function debrisMaterial(){
  const m=material(true).clone()
  m.userData.shared=false
  return m
}
function battery(town,x,y,z,detail=true){
  if(!detail){
    // Preserve the carriage and projecting muzzle in a far silhouette.
    town.box(x,y-.22,z,1.48,.79,1.69,0x673b24)
    town.tube([x,y-.05,z-1],[x,y+.1,z+2],.39,.25,0x242836,6)
    return
  }
  town.box(x,y-.32,z,1.35,.48,1.48,0x513222);
  for(const sign of [-1,1]){
    town.box(x+sign*.49,y-.08,z-.08,.17,.46,1.18,0x965123);
    for(const d of [-.46,.46])
      town.tube([x+sign*.62,y-.33,z+d],[x+sign*.81,y-.33,z+d],.25,.25,0x282c31,7);
  }
  const at=t=>[x,y+.049*t,z+t]
  town.tube(at(-.86),at(1.87),.372,.214,0x242836,14)
  town.tube(at(-1.084),at(-.84),.121,.373,0x393d4b,12)
  town.tube(at(-1.22),at(-1.05),.097,.125,0xb97942,10)
  for(const [t,r] of [[-.83,.39],[-.62,.383],[-.29,.36],[.57,.319],[1.67,.259]]){
    town.tube(at(t),at(t+.083),r,.99*r,0x4c5061,12)
    town.tube(at(t+.083),at(t+.109),r,r,0x9d835a,12)
  }
  for(const side of [-1,1]){
    town.tube([x+side*.32,y,z],[x+side*.676,y,z],.122,.128,0x343749,10)
    town.tube([x+side*.647,y,z],[x+side*.681,y,z],.089,.09,0xe3ab55,9)
    for(const t of [-.46,.46])town.tube([x+side*.803,y-.33,z+t],[x+side*.84,y-.33,z+t],.14,.12,0xc78546,10)
  }
  town.tube([x,y+.08,z+1.8],[x,y+.08,z+1.98],.27,.27,0xedb756,9);
  town.tube([x,y+.08,z+1.98],[x,y+.08,z+1.99],.19,.19,0x171513,9);
}
export function fallingGun(){
  const root=new T.Group(),batch=new Batch();
  battery(batch,0,0,0);batch.add(root,true);
  root.children[0].material=debrisMaterial()
  return root;
}
