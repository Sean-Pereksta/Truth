import {works,integrity,wallAt,square} from './fort.js'
import * as T from '../stonefall/three.module.js';

// Each harbour is deterministic. The town occupies a level terrace above the
// beach and looks south onto the quay. Everything here is in island space.
const {sin,cos,abs,min,max,hypot}=Math, TAU=2*Math.PI, QUAY=2.15, N=72;
function random(seed) {
  let s=(seed+7)*37871;
  return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
}
const ease=(a,b,x)=>{let f=min(1,max(0,(x-a)/(b-a)));return f*f*(3-2*f)};
export function shore(p,x,z) {
  const a=Math.atan2(x,z),f=p.id;
  return hypot(x,z)/p.r+(0.043*sin(3*a+f)+0.034*sin(6*a-f)+0.015*cos(13*a+f))*ease(0,.44,1-cos(a));
}
function height(p,x,z) {
  const r=p.r, u=x/r,v=z/r,k=p.id,d=shore(p,x,z);
  if(d>1.12) return -5;
  const crags=.55*sin(13*u+4*v+k)*cos(7*v-k)+.23*sin(23*v-20*u+k)+.1*cos(48*u+44*v);
  const cliff=ease(.15,-.4,v)*ease(.96,.59,d);
  const peak=1-min(1,hypot(u-.2*sin(k*6.67),v+.46)*1.78);
  const base=QUAY+1.35*ease(.79,.64,d)-2.8*ease(.79,1,d)-4.35*ease(1,1.12,d);
  const mountain=.15+.108*crags+(.23+.18*(k%5)/4)*peak;
  let ridge=mountain;
  switch(p.region){
    case 1:ridge=.08+.07*crags+.92*peak-.29*ease(.71,.93,peak);break;
    case 2:ridge=.02+.035*crags+.06*peak;break;
    case 3:ridge=.12+.32*ease(.18,.27,mountain)+.17*crags;break;
    case 4:ridge=.16+.21*peak+.065*sin(14*u+4*v+k);break;
    case 5:ridge=mountain*1.28+.14*abs(sin(10*u+4*v+k));break;
    case 6:ridge=.045+.053*crags+.12*peak;break;
    case 7:ridge=mountain+.22*abs(sin(14*u-4*v+k))+.2*crags;break;
  }
  return base+r*cliff*max(.006,ridge)+
    ease(.64,.84,abs(u))*ease(1,.81,d)*r*(.08+.038*crags);
}
export function floor(p,x,z) {
  const step=2.28*p.r/N, a=Math.floor(x/step)*step,b=Math.floor(z/step)*step;
  let u=(x-a)/step,v=(z-b)/step;
  return (u+v<1?(1-u-v)*height(p,a,b):(u+v-1)*height(p,a+step,b+step))+
    min(u,1-v)*height(p,a+step,b)+min(v,1-u)*height(p,a,b+step);
}
const towns=new WeakMap();
export function ground(p,x,z) {
  if(wallAt(p,x,z))return null;
  if(abs(x)<2.8 && z>=p.r*.77 && z<=p.r+27) return QUAY;
  if(shore(p,x,z)>.977) return null;
  const y=floor(p,x,z);
  if(y<.18||abs(y-floor(p,x+1,z))>1.04||abs(y-floor(p,x,z+1))>1.04)return null;
  const town=towns.get(p);
  if(town)for(const [a,b,w,d] of town) if(abs(a-x)<w&&abs(b-z)<d)return null;
  return y;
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
  groundMaterial=surface(bytes,S);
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
  pos=[];col=[];uv=[];index=[];
  v(x,y,z,c,s=1,u=x*.22,v=z*.22){
    const t=tint(c);this.pos.push(x,y,z);this.col.push(t.r*s,t.g*s,t.b*s);this.uv.push(u,v);
    return this.pos.length/3-1;
  }
  face(a,b,c,d,t,s=1){
    const slot=wood.has(t)?1:t===0xc8b495?2:tile.has(t)?3:0;
    const u=(slot%2)*.5+.005,v=(slot>>1)*.5+.005;
    const vert=slot===1 && abs(c[1]-b[1])>abs(b[0]-a[0])+abs(b[2]-a[2]);
    const i=this.v(...a,t,s*.91,u,v);
    this.v(...b,t,s*.91,u+(vert?0:.49),v+(vert?.49:0));this.v(...c,t,s,u+.49,v+.49);
    this.index.push(i,i+1,i+2);
    if(d){this.v(...d,t,s,u+(vert?.49:0),v+(vert?0:.49));this.index.push(i,i+2,i+3)}
  }
  box(x,y,z,w,h,d,t){
    const l=x-w/2,r=x+w/2,b=y-h/2,u=y+h/2,n=z-d/2,f=z+d/2;
    this.face([l,b,f],[r,b,f],[r,u,f],[l,u,f],t);
    this.face([r,b,n],[l,b,n],[l,u,n],[r,u,n],t);
    this.face([r,b,f],[r,b,n],[r,u,n],[r,u,f],t,.89);
    this.face([l,b,n],[l,b,f],[l,u,f],[l,u,n],t,.89);
    this.face([l,u,f],[r,u,f],[r,u,n],[l,u,n],t,1.08);
    this.face([r,b,f],[l,b,f],[l,b,n],[r,b,n],t,.65);
  }
  tube(a,b,r,R,c,n=6) {
    const A=new T.Vector3(...a), B=new T.Vector3(...b),Y=B.clone().sub(A).normalize();
    const X=Y.clone().cross(abs(Y.y)<.8?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize(),Z=X.clone().cross(Y);
    const rim=(o,r,i)=>o.clone().addScaledVector(X,r*cos(i*TAU/n)).addScaledVector(Z,r*sin(i*TAU/n)).toArray();
    for(let i=0;i<n;i++){
      let a0=rim(A,r,i),a1=rim(A,r,i+1),b0=rim(B,R,i),b1=rim(B,R,i+1);
      this.face(a1,a0,b0,R?b1:null,c);
      if(R)this.face(b0,b1,b,null,c);
    }
  }
  add(root,shadow){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.index);g.computeVertexNormals();
    const mesh=new T.Mesh(g,material(shadow));
    mesh.castShadow=shadow;mesh.receiveShadow=true;root.add(mesh);
  }
}

export function makeIsland(p,detail){
  const root=new T.Group(), coast=new Batch(), town=new Batch(), blocked=[];
  const rng=random(p.id), r=p.r, n=detail?N:22, step=r*2.28/n;
  const palette=[
    [0x68a943,0x98856c,0xffdfa2],[0x798644,0x4e3d42,0x76666a],
    [0x487f45,0x5f6851,0xd2ac66],[0x80a34e,0xdacfb2,0xffedc0],
    [0xbe9349,0xb86e43,0xf6c575],[0x57784a,0x888188,0xcebf98],
    [0x84b453,0xc58975,0xffdbbf],[0x444c52,0x413745,0x857a85]
  ][p.region]||[0x68a943,0x98856c,0xffdfa2];
  const ash=p.region===1||p.region===7,dry=p.region===4,pine=p.region===5||p.region===7;
  const [grass,rock,sand]=palette.map(tint),path=tint(0xe5b976);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=(i-n/2)*step,z=(j-n/2)*step,y=height(p,x,z),d=shore(p,x,z);
    const steep=hypot(height(p,x+1,z)-y,height(p,x,z+1)-y);
    const t=grass.clone().lerp(rock,ease(.36,1,steep)).lerp(sand,ease(.68,.84,d+sin(x)*.025));
    const veins=sin(x*.14+z*.05)*cos(.17*z)+.51*sin(x*.408-z*.415);
    t.multiplyScalar(.95+.13*veins);
    if(p.region===1&&y>.39*r)t.lerp(tint(0xb34526),ease(.39,.52,y/r));
    if(p.region===5)t.lerp(tint(0xe4edfa),ease(.39,.57,y/r+.08*veins));
    const road=max(ease(5.5,2.8,abs(x))*ease(.13,.24,z/r)*ease(.81,.74,z/r),ease(7,2,abs(z-.53*r))*ease(.67,.32,abs(x)/r));
    t.lerp(path,road*.95);
    const a=coast.v(x,y,z,t,(.86+.21*rng()+sin(x*.6)*sin(z*.7)*.05)*(.6+.4*ease(-.5,.8,y)));
    if(i<n&&j<n&&d<1.15+2/n)coast.index.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);
  }
  coast.add(root,false);
  const box=town.box.bind(town),tube=town.tube.bind(town),face=town.face.bind(town);
  const oak=0x835132, tar=0x452c22, iron=0x282c31, cream=0xffefcb, gold=0xedb756, stone=0xc8b495;
  const block=(x,z,w,d)=>blocked.push([x,z,w/2+.32,d/2+.32]);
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
  function flag(x,y,z,h){
    tube([x,y,z],[x,y+h,z],.12,.07,tar,5);
    const w=min(5,h*.68);
    for(let i=0;i<5;i++){
      const a=i/5,b=(i+1)/5;
      const pt=(f,d)=>[x+w*f,y+h-d*w+sin(f*4)*.21,z+.45*sin(f*5)];
      face(pt(a,.53),pt(b,.53),pt(b,.03),pt(a,.03),p.color??0xb7342d);
      if(detail)face(pt(a,.53),pt(b,.53),pt(b,.48),pt(a,.48),gold);
    }
  }
  // A central keep, two gun towers and a flagged governor's hall.
  const gateZ=.28*r-1.7, base=3.45, intact=p.fort>0, h=intact?5.9+p.level*.54:2.15;
  const wall=gateZ-1.4;
  box(0,base+h*.5,wall,17,h,3,stone);block(0,wall,17,3);
  if(intact){
    box(0,base+h,wall-4,11,h*.98,6,cream);
    box(0,base+h*1.49,wall-4,11.7,.5,6.8,0xaf4b32);
    block(0,wall-4,11,6);
    for(let i=-2;i<=2;i++)box(i*2,base+h*1.23,wall-1,.84,1.58,.17,iron);
  }
  flag(0,base+(intact?h*1.49:h),wall-3,7);
  box(0,base+1.93,gateZ+.13,4.45,4,.28,tar);
  if(detail){
    for(let i=-3;i<=3;i++)box(i*.52,base+1.7,gateZ+.3,.48,3.4,.16,oak);
    for(let y of [.62,2.55])box(0,base+y,gateZ+.39,3.75,.21,.12,iron);
    for(let x=-7;x<=7;x+=2)box(x,base+h+.45,wall+1,1.13,1,.89,stone);
  }
  for(const s of [-1,1]){
    let x=s*9;
    const H=h+1.35;
    tube([x,base-1,wall],[x,base+H,wall],3.62,3.03,stone,10);
    tube([x,base+H-.72,wall],[x,base+H,wall],3.18,3.43,0x998569,10);
    block(x,wall,6.28,6.28);
    if(detail)for(let i=0;i<10;i++){
      let a=i*TAU/10;
      box(x+2.91*cos(a),base+H+.37,wall+2.91*sin(a),.92,.82,.92,stone);
    }
    if(intact)tube([x,base+H+.83,wall],[x,base+H+1,wall+4.3],.45,.31,iron,8);
  }
  // The beacon marks the starboard headland of developed ports.
  if(p.level>=2){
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
    block(x,z,8.78,8.78);
  }
  // Roof tiles, painted shutters and balcony rails get their own silhouette.
  const paint=pine?[0xbd905b,0xc59075,0xffefcb,0x878687]:
    p.region===3?[0xfffaf0,0xf4eedf,0x7cbcd9]:[0xf4ce8d,0xffedca,0xe5896a,0x70b3aa,0xe4ac63,0xfff0d4];
  const roofs=[0xac4b2c,0xce6436,0x8a3e2d,0x49767a,0xbc5035];
  const style=random(933+p.id);
  const stylePick=xs=>xs[Math.floor(style()*xs.length)];
  function cottage(x,z,w,d,tall){
    const y=height(p,x,z)-.3,f=y+tall,front=z+d*.5;
    const render=stylePick(paint),tile=stylePick(roofs),trim=stylePick([0x285c53,0x903c28,0x334956,0x335756]);
    block(x,z,w,d);box(x,y+tall/2-.5,z,w,tall+1,d,render);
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
    }
    if(tall<=6){
      for(let i=0;i<7;i++){
        const a=x+(i-3.5)*.47,b=a+.48,c=i%2?trim:cream;
        face([a,y+2.95,front+1.52],[b,y+2.95,front+1.52],[b,y+3.74,front],[a,y+3.74,front],c);
      }
    }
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
  const townRows=min(4,1+Math.floor(p.level/2)+Math.floor(r/94));
  for (const s of [-1,1]){
    for(let i=0;i<townRows;i++){
      let x=s*(16.2+i*9.7+style()*.8);
      if(hypot(x,r*.51)>r*.68)break;
      for(let j=0;j<min(4,2+Math.floor(p.level/2));j++){
        const z=r*.516-j*8.9+style()*1.29;
        if(z<r*.05 ||(i===0&&z<gateZ+4.6))break;
        const w=6.2+rng()*1.4,d=5.4+rng(),h=rng()<.27+.085*p.level?7.43:4.26;
        cottage(x,z,w,d,h);
      }
    }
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
      face(line(a+.085),line(b-.085),mid,null,[gold,p.color,cream,0xb83f2a][(i+8)%4]);
    }
    for(let z=r*.31,j=0;z<r*.62;z+=1.12,j++){
      for(let i=-2;i<=2;i++){
        const x=i*1.18+.22*sin(j*Math.PI*.5)
        box(x,floor(p,x,z)-.04,z,1.15,.105,1.09,j%3===i?0xb9a379:0xd0b28b);
      }
    }
    if(p.yard?.length){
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

  // The ridge has broad facets. Use a ring fan for cliff boulders, small
  // shrubs and tree crowns, with a darker horizon-facing side on each.
  function boulder(x,y,z,w,h,d,col,k){
    const c=tint(col), start=town.v(x+.12*w,y+h,z-.14*d,c,1,.25,.25);
    for(let i=0;i<k;i++){
      let a=TAU*i/k;
      town.v(x+w*cos(a),y+.37*h,z+d*sin(a),c,.87+sin(a)*.15,.25+.18*cos(a),.25+.18*sin(a));
      town.v(x+.86*w*cos(a),y-.5*h,z+.83*d*sin(a),c,.52,.25+.23*cos(a),.25+.23*sin(a));
    }
    for(let i=0;i<k;i++){
      let a=start+1+2*i,b=start+1+2*((i+1)%k);
      town.index.push(start,b,a,a,b,b+1,a,b+1,a+1);
    }
  }
  function palm(x,y,z,h,angle){
    const bend=sin(angle)*h*.21, top=x+bend;
    const cells=detail?5:1;
    const pnt=t=>[x+t*t*bend,y+h*t,z];
    for(let i=0;i<cells;i++){
      let a=i/cells,b=a+1/cells;
      if(detail)tube(pnt(a),pnt(b),.26-.1*a,.21-.1*b,i%2?0x8e5b38:0xa37248,5);
      else face([x-.21,y,z],[x+.21,y,z],[top+.12,y+h,z],[top-.12,y+h,z],oak);
    }
    if(detail){block(x,z,.41,.41);boulder(top,y+h-.38,z,.58,.61,.56,0x805435,6)}
    for(let i=0;i<(detail?11:6);i++){
      const a=i*2.399+angle,f=i%3, spread=(.43+.07*sin(i)-.048*f)*h, color=[0x368140,0x54a142,0x83b647][f];
      const pt=(t,cross,droop)=>[top+cos(a)*t*spread-sin(a)*cross,y+h+spread*(sin(t*2.76)*.42+(.26*f-.55)*t*t)-droop,z+sin(a)*t*spread+cos(a)*cross];
      if(detail){
        for(let j=0;j<4;j++){
          const a=j*.25,b=a+.25;
          for(let s of [-1,1])face(pt(a,0,0),pt(b,0,0),pt(b,s*(.085+.54*sin(b*3.1)),.16),pt(a,s*(.17+.54*sin(a*3.1)),.23),color,s>0?.96:.77);
        }
      } else face(pt(.03,0,0),pt(.46,-.88,.2),pt(1,0,0),pt(.46,.88,.2),color);
    }
  }
  for(let i=0;i<(detail?115:27);i++){
    const a=rng()*TAU,d=.54+.42*rng(),x=cos(a)*d*r,z=sin(a)*d*r;
    const y=height(p,x,z);
    if(y<.33 || (abs(x)<.5*r && z>0) || (z>0&&z<r*.59&&abs(x)<r*.7)
      || (p.level>=2 && hypot(x-.71*r,z-.26*r)<11))continue;
    const radius=r*(.026+rng()*.062);
    if(i%4===0 || y>r*.21||ash && i%3!==0)
      boulder(x,y,z,radius,radius*(.64+rng()*1.71),radius*.83,rock,detail?7:4);
    else boulder(x,y,z,radius*.96,radius*1.2,radius*.83,i%2?0x356645:0x598241,detail?6:4);
    if(detail)block(x,z,radius*1.58,radius*1.36);
  }
  if(!pine)for(const sign of [-1,1]){
    const z=r*.651,x=sign*9.3;
    palm(x,height(p,x,z)-.48,z,8.8+sign*.9,sign);
  }
  for(let i=0;i<(detail?45:15);i++){
    const a=rng()*TAU,d=.61+.31*rng(),x=cos(a)*r*d,z=sin(a)*r*d,y=height(p,x,z);
    if(y<.53 || abs(x)<7 || (z>0 && z<.59*r && abs(x)<.69*r)
      || (p.level>=2 && hypot(x-.71*r,z-.26*r)<7))continue;
    const h=5.6+4.4*rng();
    if(pine){
      tube([x,y-1,z],[x,y+h*.65,z],.3,.14,tar,4);
      tube([x,y+1,z],[x,y+h*1.32,z],h*.37,0,0x3e6e54,6);
      if(detail)block(x,z,.47,.47);
    }else if(p.region===2){
      for(let j=0;j<5;j++){
        const b=a+TAU*j/5;
        tube([x+1.6*cos(b),y-1,z+1.6*sin(b)],[x,y+2.1,z],.15,.25,tar,5)
      }
      tube([x,y,z],[x,y+h*.55,z],.48,.3,oak,5);
      boulder(x,y+h*.43,z,h*.48,h*.42,h*.45,0x285a35,7);
      boulder(x+.73,y+h*.6,z,h*.32,h*.46,h*.33,0x508a3d,7);
      if(detail)block(x,z,2.2,2.2)
    }else if(!dry||i%3===0)palm(x,y-.57,z,h,a);
  }
  if(detail)towns.set(p,blocked);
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
  town.add(root,true);
  return root;
}


export function ramparts(p,detail){
  const root=new T.Group(),town=new Batch()
  const box=town.box.bind(town),tube=town.tube.bind(town)
  const oak=0x835132,tar=0x452c22,iron=0x282c31,gold=0xedb756,stone=0xc8b495
  // Rusticated courses, darker footings, lime joints and exposed rubble.
  for(const c of works(p)){
    const {x,z,rows,base,stone:cut}=c;
    for(let j=0;j<rows;j++){
      const hp=integrity(p,c,j),y=base+(j+.5)*1.22;
      if(!hp){
        if(!j)for(let i=0;i<6;i++)box(x-.76+.31*i,base+.08,z+Math.sin(i)*.66,.4,.21+.22*(i%2),.58,cut?stone:oak);
        break;
      }
      const shade=cut?(!j?0x807462:[0xbfac92,0xcabb9e,0xab9b83,0xd8c9af][(j+c.key)%4]):oak;
      box(x,y,z,1.98,1.19,1.59,hp<35?0x69584b:shade);
      if(detail){
        for(let n=-1;n<=1;n+=2)box(x+n*.497,y,z+.815,.967,1.13,.08,shade);
        if(hp<100){
          const scar=(100-hp)/100;
          for(let n=-2;n<=2;n++)box(x+n*.245,y+.14*sin(j+n),z+.875,.26*scar,.13+scar*.55,.05,tar);
        }
        if(!cut)box(x,y+.35,z+.89,1.98,.13,.1,iron);
      }
    }
    if(c.gun&&integrity(p,c,rows-1)>0&&p.fort>0){
      const y=base+rows*1.22;
      box(x,y+.23,z,1.35,.48,1.48,tar);
      tube([x,y+.53,z-.72],[x,y+.66,z+1.89],.36,.22,iron,9);
      tube([x,y+.66,z+1.8],[x,y+.66,z+1.98],.27,.27,gold,9);
    }
  }

  town.add(root,true)
  return root
}
