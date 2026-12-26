// Stonefall • articulated figures and view models.
// Bake everything attached to a joint into one indexed mesh. Every surface
// on a joint shares a draw call, even polished metal next to rough leather.
import * as T from './three.module.js';
import {attachments,SPEAR,weaponSlot} from './loadouts.js';
import {bands,warriorSurface} from './warrior-surface.js';
import {sculptHand,rigHand,flexHand,PAD_RISE,PALM_GAP} from './palms.js';
import {RUNG_SPACING,FIRST_RUNG,RUNG_OUT,RUNG_DEPTH,RUNG_HEIGHT} from './maps.js';
import {sculptFace,expression} from './faces.js';
import {helmet,breastplate,shoulder,greave,vambrace,tassets} from './panoply.js';
import {paintAttribute} from './portrait.js';
import {mantleCape,capeCloth} from './cape.js';
import {LEDGE_LIP,LADDER_LIP} from './movement.js';
import {createWeaponMotion,viewSize} from './weapon-motion.js';

const TAU = 2 * Math.PI, { sin, cos, abs, max, min } = Math;
const V = a => new T.Vector3(...a);
const shade = (hex, surface = 0) => [new T.Color(hex), surface];
const bronze = shade(0xd08a42, 1), gold = shade(0xffd178, 1), dark = shade(0x795332, 1);
const iron = shade(0x65727d, 1), hide = shade(0x633f2e), cut = shade(0x996745);
const shadow = shade(0x211812), black = shade(0x100f10), linen = shade(0xe7cda0, 2);
const thread=shade(0xcfac7b,2), seam=shade(0x361f17);
const glass = shade(0x344455, 7), wood = shade(0x904e29,5);
const banner = [shade(0x087e90, 2), shade(0xb51c23, 2)];
const trim = [shade(0x64bfb8, 2), shade(0xe97762, 2)];
const hem = [shade(0x0e434b, 2), shade(0x661f2a, 2)];
const skins = [0xd67a47,0xa35331,0xe9975c,0x7c3926,0xd08251].map(c => shade(c,4));
const metals=[shade(0xa86030,1),shade(0x99a8b4,1),shade(0x4d9986,1),shade(0xf2c574,1),
  shade(0xf1dcb6,2),shade(0x188789,1),shade(0x494551,1),shade(0x754328,5),
  shade(0xb5a0e0,2),shade(0xfca82f,1),shade(0x92cdfb,7),shade(0x34294c,7)];
const cuir=shade(0x81422a,1);
let material;
function alloy() {
  return material??=warriorSurface();
}
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  g.position.set(x,y,z);
  parent?.add(g);
  return g;
}
const zero=[0,0,0];
class Part {
  constructor(detail) {
    this.detail=detail; this.p=[]; this.c=[]; this.uv=[]; this.i=[]; this.seams=[];
    this.h=1; this.v=0;
  }
  vertex(pos,col,u,v,ao=1) {
    const [rgb,mat]=col;
    this.p.push(...pos);
    this.c.push(rgb.r*ao,rgb.g*ao,rgb.b*ao);
    this.uv.push(u,(mat+.04+.92*(this.v+this.h*v))/bands);
    return this.p.length/3-1;
  }
  // Select a different swatch on successive strips. A thin binding must
  // sample a narrow part of the cloth, or its threads blur to a solid band.
  swatch(height) {
    this.h=min(1,max(.045,height*5.7));
    this.v=(1-this.h)*(this.p.length%67)/67;
  }
  // Cross sections from bottom to top [height, radius X, radius Z, Z, X, shading].
  rings(col,rows,n=14,at=zero,rot=zero,start=0,end=TAU,jag=0) {
    const q=new T.Quaternion().setFromEuler(new T.Euler(...rot)), v=new T.Vector3();
    if(this.detail)this.swatch(abs(rows[rows.length-1][0]-rows[0][0]));
    for(let j=0;j<rows.length;j++) {
      const [y,rx,rz=rx,z=0,x=0,ao=1]=rows[j];
      for(let k=0;k<=n;k++) {
        const u=k/n, a=start+u*(end-start), wobble=1+jag*sin(a*5+j*21)*cos(a*3-j*2);
        v.set(x+rx*sin(a)*wobble,y+rx*jag*cos(a*4+j),z+rz*cos(a)*wobble).applyQuaternion(q);
        const i=this.vertex([v.x+at[0],v.y+at[1],v.z+at[2]],col,u,j/(rows.length-1),ao*wobble);
        if(this.detail&&k===n&&end-start===TAU)this.seams.push(i-n,i);
        if(k&&j) this.i.push(i-n-2,i-n-1,i,i-n-2,i,i-1);
      }
    }
  }
  oval(col,at,r,rot=zero,n=this.detail?12:6,jag=0) {
    const rows=[], count=max(4,Math.ceil(n*.64));
    for(let t=0;t<=count;t++) {
      const a=(t/count-.5)*Math.PI;
      rows.push([sin(a)*r[1],cos(a)*r[0],cos(a)*r[2],0,0,.90+.1*sin(a)]);
    }
    this.rings(col,rows,n,at,rot,0,TAU,jag);
  }
  tube(col,pts,r,sides=this.detail?7:4) {
    let axis=new T.Vector3(0,0,1);
    if(this.detail){
      let length=0;
      for(let j=1;j<pts.length;j++)length+=V(pts[j]).distanceTo(V(pts[j-1]));
      this.swatch(length);
    }
    pts.forEach((p,j) => {
      const a=V(pts[min(j+1,pts.length-1)]).sub(V(pts[max(j-1,0)])).normalize();
      if(abs(axis.dot(a))>.98) axis=abs(a.x)<.8?new T.Vector3(1,0,0):new T.Vector3(0,1,0);
      const b=axis.clone().cross(a).normalize();
      axis=a.clone().cross(b).normalize();
      const radius=Array.isArray(r)?r[j]:r;
      for(let k=0;k<=sides;k++) {
        const f=k/sides*TAU;
        const pos=V(p).addScaledVector(b,radius*cos(f)).addScaledVector(axis,radius*sin(f));
        const i=this.vertex(pos.toArray(),col,k/sides,j/(pts.length-1));
        if(this.detail&&k===sides)this.seams.push(i-sides,i);
        if(k&&j) this.i.push(i-sides-2,i-sides-1,i,i-sides-2,i,i-1);
      }
    });
  }
  patch(col,pts) {
    const first=this.p.length/3;
    // Project a plate onto its own plane so a continuous scratch can cross
    // multiple triangles without reversing direction at the triangulation.
    const a=V(pts[0]),axis=V(pts[1]).sub(a).normalize();
    const side=V(pts[pts.length-1]).sub(a);
    side.addScaledVector(axis,-side.dot(axis)).normalize();
    const projected=pts.map(point=>{
      const v=V(point).sub(a);
      return [v.dot(axis),v.dot(side)];
    });
    const x=projected.map(v=>v[0]),y=projected.map(v=>v[1]);
    const left=min(...x),bottom=min(...y);
    const width=max(.0001,max(...x)-left),height=max(.0001,max(...y)-bottom);
    if(this.detail)this.swatch(height);
    pts.forEach((v,i)=>{
      this.vertex(v,col,(x[i]-left)/width,(y[i]-bottom)/height);
      if(i>=2) this.i.push(first,first+i-1,first+i);
    });
  }
  geometry() {
    const g=new T.BufferGeometry();
    for(const [key,a,size] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,size));
    paintAttribute(this,g);
    g.setIndex(this.i); g.computeVertexNormals();
    // Coincident endpoints are duplicated for texture wrapping only.
    const normal=g.attributes.normal, a=new T.Vector3(), b=new T.Vector3();
    for(let j=0;j<this.seams.length;j+=2) {
      const start=this.seams[j],end=this.seams[j+1];
      a.fromBufferAttribute(normal,start).add(b.fromBufferAttribute(normal,end)).normalize();
      normal.setXYZ(start,a.x,a.y,a.z);
      normal.setXYZ(end,a.x,a.y,a.z);
    }
    return g;
  }
  mesh(parent,shadows=true) {
    const m=new T.Mesh(this.geometry(),alloy());
    m.castShadow=m.receiveShadow=shadows; parent.add(m);
    return m;
  }
}

function crown(head,team,index,hero,skin,armor) {
  const p=new Part(hero);
  const jaw=sculptFace(p,skin,index,armor,banner[team]);
  if(armor||index===2)helmet(p,armor,index,finish(armor),banner[team]);
  const mesh=p.mesh(head);
  mesh.name='Helmet';
  expression(mesh,jaw);
  return mesh;
}

// Shape the scarf around the shoulders. Successive folds sag at different
// angles, while the woven border follows the bottom hem all the way around.
function mantle(p,team) {
  const n=p.detail?52:18;
  const folds=[
    [.435,.243,.143,.52],[.438,.267,.16,.78],[.448,.273,.165,1],
    [.457,.258,.15,.63],[.46,.244,.146,.54],[.47,.245,.159,.94],
    [.48,.23,.162,1],[.496,.202,.149,.66],[.501,.182,.144,.62],
    [.51,.185,.156,.93],[.518,.18,.151,1],[.532,.151,.134,.73],
    [.543,.14,.127,.62],[.557,.139,.132,.99],[.574,.131,.119,.84],
    [.587,.111,.097,.58],[.591,.078,.081,.43]
  ];
  const edge=[],binding=[];
  for(let j=0;j<folds.length;j++) {
    const [h,w,d,ao]=folds[j],t=j/(folds.length-1);
    for(let k=0;k<=n;k++) {
      const u=k/n,a=u*TAU,buckle=.004*cos(a*7+t*4)+.002*sin(a*11-t*4);
      const y=h+.022*cos(a)+.013*sin(a*2+4*t)+.005*cos(a*3+t*10);
      const pt=[(w+buckle)*sin(a),y,(d+buckle)*cos(a)-.019*t];
      const i=p.vertex(pt,banner[team],u,t,ao);
      if(k&&j)p.i.push(i-n-2,i-n-1,i,i-n-2,i,i-1);
      if(k===n)p.seams.push(i-n,i);
      if(j===1)edge.push(pt);
      if(j===2)binding.push(pt);
    }
  }
  p.tube(hem[team],edge,.0055);
  p.tube(trim[team],binding,.0026);
  if(p.detail)for(let j=0;j<n;j++) {
    const a=V(edge[j]).lerp(V(binding[j]),.35);
    const b=V(edge[j+1]).lerp(V(binding[j+1]),.69);
    p.tube(thread,[a.toArray(),a.clone().lerp(b,.5).toArray()],.0012,4);
  }
}

function body(chest,hips,team,hero,skin,metal,armor,build) {
  const p=new Part(hero),n=hero?26:12;
  p.rings(hide,[[-.07,.163,.109],[.025,.163,.112],[.31,.221,.14],[.463,.22,.094],[.509,.088,.068]],n);
  breastplate(p,armor,team,finish(armor));
  p.rings(skin,[[.439,.091,.082],[.562,.077,.079,-.012,0,.69],[.66,.066,.087,-.033],[.732,.08,.085,-.04]],n);
  p.swatch(1);
  mantle(p,team);
  p.swatch(1);
  const chestplate=p.mesh(chest);
  chestplate.name='Cuirass';
  chestplate.scale.set(build,1,1.08);
  return skirtPanels(hips,hero,team,build,armor,metal);
}
function skirtPanels(hips,hero,team,build,armor,metal){
  const p=new Part(hero);
  tassets(p,armor,team,metal,hem[team],build);
  const skirt=p.mesh(hips);
  skirt.name='Skirt';skirt.scale.set(build,1,1.08);
  const g=skirt.geometry,xyz=g.attributes.position.array;
  g.morphTargetsRelative=true;
  // Two bases per side rotate the hanging strips around the leading
  // edge of the belt. They share vertices with the folded lower lining.
  g.morphAttributes.position=[-1,1].flatMap(s=>{
    const sweep=new Float32Array(xyz.length),raise=new Float32Array(xyz.length);
    for(let i=0;i<xyz.length;i+=3){
      const h=max(0,-xyz[i+1]-.024);
      const side=ease(.5+s*xyz[i]*4.3);
      const front=ease(.78-xyz[i+2]*3.95);
      const k=side*front;
      sweep[i]=s*side*h*.16;
      sweep[i+1]=k*h*.46;
      sweep[i+2]=-k*h*1.12;
      raise[i+1]=k*h;
      raise[i+2]=k*h*.31;
    }
    return [new T.BufferAttribute(sweep,3),new T.BufferAttribute(raise,3)];
  });
  skirt.updateMorphTargets();
  return skirt;
}

// Cross sections of a last, from the tip to the heel. Both straps and
// their rivets sit on this upper. Keep the instep tucked under the greave
// and carry the sole around the upturned toe when the ankle flexes.
function boot(p,s,leather,rim){
  // z, half-width, top, lift at toe/arch, medial offset, all in mm
  const last=[
    [-227, 13,-48,18,-19],[-220,48,-39,12,-14],[-200,74,-28,6,-7],
    [-165,86,-21,1,-4],[-128,89,-15,0,-1],[-91,83,-2,0,2],
    [-57,76,32,4,6],[-24,69,64,7,7],[16,71,68,4,3],
    [57,71,56,0,0],[84,62,35,0,0],[96,42,12,1,0],[101,15,-34,3,0]
  ];
  const sole=last.map(([z,w,h,l,x])=>[z,w,-107+l,x*s]);
  const pts=(i,dx,y,z=0)=>[(sole[i][3]+dx)*.001,y*.001,(sole[i][0]+z)*.001];
  const outsole=[],welt=[];
  for(const dir of [1,-1])for(let j=0;j<sole.length;j++){
    const i=dir>0?j:sole.length-1-j,[,w,l]=sole[i];
    outsole.push(pts(i,dir*(w-4),l));
    welt.push(pts(i,dir*(w+1),l+20));
  }
  const panel=(tone,a,b,wrap=false,shade=1)=>{
    const n=a.length;
    p.swatch(.054);
    for(let j=0;j<n+(wrap?1:0);j++){
      const i=j%n;
      const k=p.vertex(a[i],tone,j/n,0,shade);
      p.vertex(b[i],tone,j/n,1,1);
      if(j)p.i.push(k-2,k-1,k+1,k-2,k+1,k);
    }
  };
  const row=(width,up)=>outsole.map(([x,y,z],i)=>[x+(i<last.length?width:-width)*.001,y+up*.001,z]);
  const mid=row(8,10),edge=row(8,16);
  panel(seam,outsole,mid,true,.55);
  panel(hide,mid,edge,true);
  panel(rim,edge,welt,true);
  // The foot is concave at the arch. Bridge each tread across the
  // footprint instead of filling it with triangles from one corner.
  const n=last.length;
  panel(shadow,outsole.slice(n).reverse(),outsole.slice(0,n));
  for(let j=1;j<n-2;j++){
    const l=sole[j][2]-.6,w=sole[j][1]-10;
    const back=sole[j+1][2]-.6,length=sole[j+1][0]-sole[j][0];
    const tip=Math.min(8,length*.27);
    for(const a of [-1,1]){
      const tread=[pts(j,0,l,-tip*.45),pts(j,a*w,l,tip),pts(j+1,a*(sole[j+1][1]-10),back,-4),
        pts(j+1,0,back,-4-tip*1.45)];
      p.patch(j===6?dark:hide,a>0?tread:tread.reverse());
    }
  }
  const steps=p.detail?12:8;
  function upper(i,raise=0,offset=0){
    const [z,w,h,l,x]=last[i],base=-87+l;
    if(offset){
      const j=i+Math.sign(offset),t=offset/(last[j][0]-z);
      const neighbor=upper(j,raise);
      return upper(i,raise).map((v,k)=>v.map((x,d)=>blend(x,neighbor[k][d],t)));
    }
    return Array.from({length:steps+1},(_,j)=>{
      const a=Math.PI*j/steps,r=sin(a);
      const side=Math.sign(cos(a))*Math.pow(abs(cos(a)),.82);
      return [(s*x+side*(w+raise+1))*.001,(base+(h-base+raise)*Math.pow(r,.76))*.001,
        (z+r*(i===0?3:i===n-1?-4:0))*.001];
    });
  }
  for(let j=1;j<n;j++)panel(j<3||j>9?cut:hide,upper(j),upper(j-1),false,j===1?.7:.91);
  p.patch(hide,upper(0).reverse());
  p.patch(hide,upper(n-1));
  // Bevel the two raised bands over the toe and the arch.
  for(const i of [3,5]){
    const a=upper(i,-.5,-11),b=upper(i,6,-5),c=upper(i,6,14),d=upper(i,-.5,18);
    panel(rim,b,a);panel(i===5?leather:cut,c,b);panel(rim,d,c);
    for(const j of [0,steps]){
      const end=[a[j],b[j],c[j],d[j]];
      p.patch(hide,j?end.reverse():end);
    }
    const stud=b[s===1?1:steps-1].slice();
    stud[0]+=s*.001;stud[2]+=.01;
    const studRing=(height,r)=>Array.from({length:8},(_,j)=>[stud[0]+s*height,
      stud[1]+r*cos(s*TAU*j/8),stud[2]+r*sin(s*TAU*j/8)]);
    const face=studRing(.007,.007);
    panel(rim,face,studRing(-.004,.012),true);
    p.patch(rim,face);
  }
}

const X=new T.Vector3(1,0,0);
function legs(hips,s,skin,hero,team,metal,build,armor) {
  const bulk=.91+(build-1)*.69;
  const hip=group(hips,s*.121,0,0),knee=group(hip,0,-.443,0),ankle=group(knee,0,-.361,.011);
  const p=new Part(hero),n=hero?18:10;
  // The outer quad crests higher than the inner one. Carry its inner tear
  // drop through the knee instead of ending the thigh above the shin.
  p.rings(skin,[[-.502,.047,.045,.005],[-.481,.081,.081,-.011],
    [-.45,.092,.099,-.017],[-.422,.093,.107,-.014],[-.37,.096,.102,-.006,-s*.006],
    [-.314,.112,.12,-.015,-s*.004],[-.228,.128,.141,-.011,s*.005],
    [-.157,.131,.149,.005,s*.004],[-.073,.127,.137,.006,0,.81],[0,.11,.111,0,0,.51]],n);
  p.oval(skin,[s*.052,-.261,-.064],[.073,.143,.058],[.015,0,-s*.16],n);
  p.oval(skin,[-s*.042,-.334,-.072],[.058,.088,.05],[-.14,0,s*.14],n);
  p.rings(hem[team],[[-.143,.133,.15],[-.128,.133,.15],[-.01,.11,.116]],n);
  const thigh=p.mesh(hip);
  thigh.name=s===1?'Right thigh':'Left thigh';
  thigh.scale.set(bulk,1,bulk);
  const q=new Part(hero),shell=armor?metal:cuir;
  // A full calf tapering into an inset heel, with an exposed knee and a
  // flared greave. The bent knee and the boot have independent pivots.
  q.rings(skin,[[-.39,.046,.061,.012],[-.327,.063,.069,.02],
    [-.242,.079,.089,.021],[-.157,.096,.111,.035,-s*.006],
    [-.102,.102,.105,.026],[-.051,.089,.093,.007],[.011,.087,.094,-.012],
    [.044,.069,.073,-.006],[.054,0]],n);
  q.rings(hide,[[-.373,.069,.076,.014],[-.285,.078,.091,.012],[-.179,.103,.116,.028],
    [-.109,.11,.117,.017],[-.068,.102,.11,.007]],n);
  greave(q,armor,s,finish(armor),hide,team);
  const shin=q.mesh(knee);
  shin.name=s===1?'Right shin':'Left shin';
  shin.scale.set(bulk,1,bulk);
  const foot=new Part(hero);
  boot(foot,s,shell,finish(armor).rim);
  const shoe=foot.mesh(ankle);
  shoe.name=s===1?'Right boot':'Left boot';
  shoe.scale.set(bulk,1,bulk);
  const level=new T.Quaternion().setFromEuler(new T.Euler(0,-.16*s,0));
  const local=new T.Quaternion(),position=new T.Vector3(),tilt=new T.Quaternion();
  function plant(weight,toe) {
    local.copy(hip.quaternion).multiply(knee.quaternion);
    ankle.quaternion.copy(local).invert().multiply(level);
    tilt.setFromAxisAngle(X,-.28*toe);
    ankle.quaternion.slerp(tilt,1-weight);
    position.copy(ankle.position).applyQuaternion(knee.quaternion)
      .add(knee.position).applyQuaternion(hip.quaternion);
    hip.position.y=weight*max(-.074,min(.052,.107-hips.position.y-position.y));
  }
  return {s,hip,knee,ankle,plant};
}

function bracer(parent,skin,detail,team,fp,armor,s) {
  const p=new Part(detail), n=detail?24:10;
  // Rounded, closed joints keep the arm solid at grazing camera angles.
  p.rings(skin,[[-.353,0],[-.345,.027,.026],[-.317,.039,.037],[-.232,.043,.046],[-.148,.054,.061],[-.079,.064,.067],
      [-.026,.063,.061],[.02,.048,.052],[.036,.034,.036],[.042,0]],n);
  vambrace(p,armor,s,banner[team],finish(armor),fp,team);
  p.mesh(parent,!fp).name='Bracer';
}

function hand(parent,s,skin,detail,fp=false,closed=s>0) {
  parent.name=s===1?'Right hand':'Left hand';
  const p=new Part(detail);
  sculptHand(p,skin,s,closed);
  const mesh=p.mesh(parent,!fp);
  rigHand(mesh,p,skin,s,closed);
  return mesh;
}

// Only draw one pose per hand. The right hand starts closed, the left open.
function handsFor(palm,s,skin,detail,fp=false) {
  const normal=hand(palm,s,skin,detail,fp);
  // Build detailed fingers before the first climb frame. Distant fighters
  // can still allocate their cheaper alternate on demand.
  let alternate=fp?hand(palm,s,skin,detail,fp,s<0):null;
  if(alternate)alternate.visible=false;
  return (closed,curl=0,rung=0)=>{
    const swap=closed!==(s>0);
    if(swap&&!alternate){
      alternate=hand(palm,s,skin,detail,fp,closed);
      alternate.layers.mask=normal.layers.mask;
    }
    normal.visible=!swap;
    if(alternate)alternate.visible=swap;
    const active=swap?alternate:normal;
    // Left hand over the binding, right palm cradling the rear from below.
    if(closed&&s<0)active.rotation.z=Math.PI;
    flexHand(active,curl,rung);
  };
}

function arms(chest,s,skin,hero,team,armor,build) {
  const upper=group(chest,s*.226*build,.391,0), lower=group(upper,0,-.318,0), palm=group(lower,0,-.353,0);
  const p=new Part(hero), n=hero?18:8;
  p.rings(skin,[[-.364,0,0,.016],[-.352,.042,.046,.008],[-.326,.055,.062,.006],
    [-.302,.056,.061,0,s*.002,.94],[-.272,.059,.062,-.002],
    [-.245,.066,.074,-.007,s*.004],[-.21,.073,.087,-.009,s*.004],
    [-.172,.076,.092,-.008,s*.005],[-.141,.078,.093,-.004,s*.003,.91],
    [-.085,.08,.088,0,0,.72],[.041,.061,.072]],n);
  p.rings(banner[team],[[-.21,.075,.089,-.009],[-.202,.079,.095,-.009],
    [-.175,.081,.098,-.008],[-.16,.081,.097,-.008]],n);
  if(hero) for(const y of [-.204,-.17]) {
    const r=y<-.19?.08:.082;
    p.rings(gold,[[y,r,r+.017,-.008],[y+.004,r,r+.017,-.008]],n);
  }
  shoulder(p,armor,s,finish(armor),hem[team],team);
  const pauldron=p.mesh(upper);
  pauldron.name='Pauldron';
  pauldron.scale.set(build,1,build);
  bracer(lower,skin,hero,team,false,armor,s);
  lower.children.at(-1).scale.set(build,1,build);
  const grip=handsFor(palm,s,skin,hero);
  return {s,upper,lower,palm,grip,rungAngles:new T.Euler()};
}

// Each glyph is drawn in a little local frame on the item. World and view
// models expose opposite faces, so each has a separate display angle.
const jewels=[null,[0xaf431c,0xffc763],[0x1a7a93,0x70ece8],[0x604295,0xe0a0fc]];
const pale=shade(0xf2e5cc,7);
function gleam(hex,boost=2.8) {
  const c=shade(hex);
  c[0].multiplyScalar(boost);
  return c;
}

// Relics face along their local +Z axis. Their pivots turn that
// face toward the viewer independently of the hand and arm animation.
const silver=shade(0xdce8ef,1),sunGold=shade(0xf7c458,1),lapis=shade(0x173653,7);
const amber=gleam(0xff8926,1.75),sunlight=gleam(0xffdf79,2.45);
const cobalt=shade(0x174cb1,7),ice=gleam(0x92efff,2.3),spark=gleam(0x1c9bff,2.85);
const sea=shade(0x096f70,7),foam=gleam(0x44ffc8,1.65),jade=shade(0x389752,7);
const lava=gleam(0xff4a0f,2.5),basalt=shade(0x28212e,3),plum=shade(0x663da2,7);
const lilac=gleam(0xe3b4ff,1.7),arcane=gleam(0x963dff,1.8),violet=shade(0x291a42,7);
const trims=[gold,iron,gold,gold,linen,sea,basalt,jade,silver,sunGold,silver,plum];
const edges=[gold,silver,gold,gold,gold,silver,bronze,bronze,silver,gold,silver,plum];
// Jewel colours are part of the shared vertex palette. Only the narrow
// inlays carry extra light, so a basalt or obsidian plate stays dark.
const inlays=[gold,silver,foam,shade(0xd52346,7),lapis,ice,lava,
  shade(0xe7c28b,1),lilac,sunlight,ice,arcane].map(([color])=>[color,7]);
const finish=id=>({metal:metals[id],rim:trims[id],edge:edges[id],inlay:inlays[id]});
// Bake the actual wearable parts into one stationary display per shop.
export function armorBust(id,detail){
  const p=new Part(detail),colors=finish(id);
  const mount=(x,y,z,make)=>{
    const first=p.p.length;
    make();
    for(let i=first;i<p.p.length;i+=3){
      p.p[i]+=x;p.p[i+1]+=y;p.p[i+2]+=z;
    }
  };
  p.rings(black,[[.01,.145,.1],[.38,.193,.113],[.48,.119,.081],[.68,.078,.07]]);
  breastplate(p,id,0,colors);
  for(const s of [-1,1])mount(.226*s,.391,0,()=>shoulder(p,id,s,colors,hem[0],0));
  mount(0,.761,-.034,()=>{
    p.oval(black,[0,-.013,0],[.119,.156,.125]);
    helmet(p,id,0,colors,banner[0]);
  });
  return p.geometry();
}
const faceZ=[Math.PI/2,0,0];

// Offset, depth, size and hanging loop for the rune and charm. Keeping the
// mounts on solid surfaces leaves the disc aperture and comet cores visible.
const mounts={
  ...Object.fromEntries(Array.from({length:12},(_,i)=>[19+i,{y:.133,depth:.037,size:.024,loop:[.03,.127,.012]}])),
  6:{y:.191,depth:.019,size:.019,loop:[.098,.087,.014]},
  7:{y:.224,depth:.021,size:.022,loop:[.085,.246,.005]},
  8:{y:.239,depth:.035,size:.022,loop:[.117,.276,.048]},
  9:{y:.161,depth:.086,size:.021,loop:[.085,.161,.005]},
  10:{y:.223,depth:.023,size:.022,loop:[.107,.249,.005]},
  11:{y:.231,depth:.041,size:.023,loop:[.067,.291,.06]},
  12:{y:.148,depth:.091,size:.021,loop:[.082,.138,.013]},
  13:{y:.222,depth:.028,size:.021,loop:[.072,.217,.012]},
  14:{y:.231,depth:.047,size:.022,loop:[.075,.29,.035]},
  15:{y:.144,depth:.06,size:.019,loop:[.087,.145,.016]},
  16:{y:.222,depth:.028,size:.021,loop:[.072,.217,.012]},
  17:{y:.231,depth:.041,size:.023,loop:[.096,.281,.038]},
  [SPEAR]:{y:.88,depth:.036,size:.031,loop:[.036,.84,.012]}
};

// Alternate the two latitude rings so each triangular face of a crystal
// has its own plane, with a brighter crown and a deeply coloured underside.
function crystal(p,at,r,palette,n=p.detail?11:6) {
  const point=(t,y,d)=>[at[0]+r[0]*sin(t*TAU/n)*d,at[1]+r[1]*y,at[2]+r[2]*cos(t*TAU/n)*d];
  const top=point(0,1,0),bottom=point(0,-1,0);
  for(let j=0;j<n;j++) {
    const a=point(j,-.29,.96),b=point(j+1,-.29,.96);
    const c=point(j+.5,.43,.89),d=point(j+1.5,.43,.89);
    p.patch(palette[j%2],[bottom,b,a]);
    p.patch(palette[1+j%3],[a,b,c]);
    p.patch(palette[1+(j+1)%3],[c,b,d]);
    p.patch(palette[2+(j%3)],[top,c,d]);
  }
}

function sunDisc(p) {
  const n=p.detail?64:24,at=[0,.112,0];
  const radial=(a,r,z)=>[sin(a)*r,at[1]+cos(a)*r,z];
  // A hollow annulus with a rolled gold lip and a recessed blue enamel face.
  p.rings(sunGold,[[-.012,.049],[-.012,.099],[-.006,.108],[0,.11],
    [.009,.106],[.014,.099],[.014,.044],[.01,.041],[-.009,.041],[-.012,.049]],n,at,faceZ);
  p.rings(lapis,[[.014,.052],[.015,.053],[.015,.095],[.014,.097]],n,at,faceZ);
  for(const r of [.047,.099])
    p.rings(gold,[[.014,r-.003],[.018,r],[.014,r+.003]],n,at,faceZ);
  for(let j=0;j<16;j++) {
    const a=j*TAU/16;
    const tip=radial(a,j%2?.087:.095,.016);
    const l=radial(a-.152,.055,.016),r=radial(a+.152,.055,.016);
    const ridge=radial(a,.068,.023);
    p.patch(sunGold,[l,ridge,tip]);
    p.patch(j%2?bronze:gold,[tip,ridge,r]);
    p.patch(amber,[r,ridge,l]);
    if(p.detail){
      p.tube(j%2?gold:sunlight,[ridge,tip],[.0018,.0005],5);
      p.oval(j%2?amber:gold,radial(a+.196,.085,.016),[.0034,.0046,.0025],zero,7);
      const edge=radial(a,.108,0);
      p.tube(bronze,[radial(a-.052,.101,.013),edge,radial(a+.052,.101,.013)],.0016,4);
    }
  }
}

function frostOrb(p) {
  const y=mounts[9].y;
  const palette=[shade(0x184680,7),shade(0x347bb8,7),shade(0x61abc7,7),shade(0xa2e3ff,7),ice];
  crystal(p,[0,y,0],[.088,.104,.088],palette,p.detail?13:8);
  const n=p.detail?40:16;
  p.rings(silver,[[y-.015,.077],[y-.011,.086],[y+.011,.086],[y+.015,.077]],n);
  p.rings(cobalt,[[y-.006,.087],[y+.006,.087]],n);
  for(let j=0;j<12;j++){
    const a=TAU*j/12;
    const pt=(d,h,r)=>[sin(a+d)*r,y+h,cos(a+d)*r];
    p.patch(ice,[pt(-.09,0,.088),pt(0,.006,.089),pt(.09,0,.088),pt(0,-.006,.089)]);
    if(j%2)continue;
    for(const s of [-1,1]){
      const tip=pt(0,.059*s,.067);
      p.tube(silver,[pt(-.19,.01*s,.086),tip,pt(.19,.01*s,.086)],[.003,.002,.003],5);
      if(p.detail) {
        p.tube(ice,[pt(0,.012*s,.087),pt(0,.035*s,.086),tip],[.002,.0017,.0008],4);
        crystal(p,pt(0,.048*s,.078),[.005,.012,.005],palette,4);
      }
    }
  }
}

function dawnMaul(p) {
  const n=p.detail?18:8,stoneLight=shade(0xe4bf83,3),stoneDark=shade(0xb68c57,3);
  p.rings(hide,[[-.14,.012],[-.123,.036],[-.098,.028],[.086,.028],[.234,.031],[.28,.046]],n);
  for(const h of [-.114,.09,.15,.229,.265]) {
    const r=h>.22?.041:.034;
    p.rings(bronze,[[h-.013,r-.006],[h-.009,r],[h+.009,r],[h+.012,r-.005]],n);
    p.rings(sunGold,[[h-.003,r+.001],[h+.003,r+.001]],n);
  }
  if(p.detail)for(const s of [-1,1]){
    const braid=Array.from({length:41},(_,i)=>[.031*sin(i*.41*s),.086+.0036*i,.031*cos(i*.41*s)]);
    p.tube(s>0?gold:cut,braid,.0028,5);
  }
  // Build chamfered stone faces independently of the bronze end plates.
  const center=.346;
  const section=(x,w,d)=>{
    const b=min(w,d)*.29;
    return [[-w+b,-d],[w-b,-d],[w,-d+b],[w,d-b],[w-b,d],[-w+b,d],[-w,d-b],[-w,-d+b]]
      .map(([y,z])=>[x,center+y,z]);
  };
  function block(rows,base,edge) {
    let prev;
    for(const row of rows) {
      const points=section(...row);
      if(prev)for(let i=0;i<8;i++){
        const j=(i+1)%8;
        p.patch(i%2?edge:base,[prev[i],prev[j],points[j],points[i]]);
      }
      else p.patch(edge,points);
      prev=points;
    }
    p.patch(edge,prev);
  }
  block([[-.146,.075,.07],[-.098,.067,.061],[0,.067,.061],[.098,.067,.061],[.146,.075,.07]],stoneLight,stoneDark);
  block([[-.044,.066,.065],[-.039,.074,.067],[.039,.074,.067],[.044,.066,.065]],bronze,gold);
  for(const s of [-1,1]){
    block([[s*.119,.075,.067],[s*.122,.08,.074],[s*.137,.08,.074],[s*.14,.075,.067]],bronze,sunGold);
    block([[s*.142,.078,.072],[s*.155,.078,.072],[s*.163,.066,.059]],dark,bronze);
    for(const x of [.048,.105]) {
      const loop=section(s*x,.07,.065);
      p.tube(sunGold,[...loop,loop[0]],.004,5);
    }
    if(p.detail)for(let i=0;i<3;i++) {
      const y=center-.042+i*.031;
      const stripe=[[s*.058,y,.064],[s*.076,y+.015,.064],[s*.096,y,.064]];
      p.tube(dark,stripe,.003,5);
      p.tube(gold,stripe.map(([x,h,z])=>[x,h+.004,z]),.002,5);
    }
  }
  const at=[0,center,0];
  p.rings(sunGold,[[.061,.064],[.073,.065],[.079,.059],[.079,0]],n,at,faceZ);
  p.rings(lapis,[[.079,.054],[.081,.054],[.081,0]],n,at,faceZ);
  for(let j=0;j<12;j++) {
    const ray=(x,r)=>[sin((j+x)*TAU/12)*r,center+cos((j+x)*TAU/12)*r,.083];
    p.patch(j%2?gold:sunlight,[ray(-.41,.024),ray(0,j%2?.046:.054),ray(.41,.024)]);
  }
  p.oval(sunGold,[0,center,.08],[.027,.027,.014],zero,n);
  p.oval(amber,[0,center,.089],[.021,.021,.011],zero,n);
}

const comets=[
  [shade(0x771730,7),gleam(0xff2430,1.7),gleam(0xff9563,2.6)],
  [shade(0x4b1a76,7),gleam(0xb448ff,1.9),gleam(0xf2b8ff,2.6)]
];
function energySling(p,twin) {
  const n=p.detail?18:8,span=twin?.109:.085;
  p.rings(lapis,[[-.078,.006],[-.064,.028],[.076,.025],[.109,.019]],n);
  for(const y of [-.057,.067,.098])
    p.rings(twin?gold:silver,[[y-.007,.026],[y-.004,.03],[y+.004,.03],[y+.007,.026]],n);
  for(const s of [-1,1]) {
    const [deep,glow,light]=twin?comets[s<0?0:1]:[cobalt,spark,ice];
    const line=[[s*.012,.073,0],[s*.023,.121,.003],[s*span*.63,.193,0],
      [s*span,.246,-.002],[s*span,.284,0]];
    p.tube(lapis,line,[.013,.012,.01,.012,.008]);
    p.tube(glow,line.map(([x,y,z])=>[x,y,z+.009]),.0038,5);
    if(p.detail){
      const curve=new T.CatmullRomCurve3(line.map(V));
      const coil=Array.from({length:72},(_,j)=>{
        const v=curve.getPoint(j/71);
        return [v.x+.011*sin(j*.63),v.y,v.z+.011*cos(j*.63)];
      });
      p.tube(twin?gold:silver,coil,.0019,4);
    }
    p.oval(twin?bronze:silver,line[1],[.015,.014,.014],zero,8);
    p.oval(glow,line[3],[.015,.016,.015],zero,8);
    if(!twin) {
      const arc=[[s*.013,.11,.012],[s*.006,.151,.033],[s*.033,.163,.022],
        [s*.026,.199,.025],[s*.064,.229,.038],[s*.053,.254,.042],[0,.287,.052]];
      p.tube(spark,arc,.005,5);
      if(p.detail)p.tube(ice,arc.map(([x,y,z])=>[x,y,z+.004]),.0018,5);
    }
  }
  p.tube(twin?bronze:iron,[[-span,.264,0],[-span*.6,.234,0],[0,.223,0],
    [span*.6,.234,0],[span,.264,0]],[.015,.019,.022,.019,.015]);
  p.oval(twin?gold:silver,[0,.225,.001],[.029,.027,.022],zero,n);
}

// Each face is built in the same frame as its rune socket, looking along Z.
// A tapered setting joins the gemstone to the handle without extra meshes.
function stem(p,base,rim,light) {
  const n=p.detail?16:8;
  p.rings(base,[[-.126,0],[-.11,.036],[-.083,.026],[.095,.027],[.22,.034],[.255,.05],[.291,.042]],n);
  for(const y of [-.098,.089,.222,.257]){
    const r=y<.2?.035:y<.25?.043:.053;
    p.rings(rim,[[y-.013,r-.009],[y-.008,r],[y+.008,r],[y+.013,r-.009]],n);
    p.rings(light,[[y-.002,r+.001],[y+.002,r+.001]],n);
  }
  if(p.detail)for(let j=0;j<4;j++) {
    const twist=Array.from({length:25},(_,i)=>{
      const a=i*.22+j*TAU/4,r=.028+.0003*i;
      return [r*sin(a),.098+i*.005,r*cos(a)];
    });
    p.tube(j%2?rim:base,twist,.0035,5);
  }
}

function tidebreaker(p) {
  stem(p,sea,bronze,foam);
  // Rolling swells curl back over a polished pearl. The uneven lip continues
  // around the rear, keeping the silhouette readable in the swing.
  const n=p.detail?24:12;
  p.oval(sea,[0,.344,0],[.107,.093,.071],zero,n);
  p.oval(silver,[.022,.357,.052],[.046,.046,.041],zero,n);
  for(let j=0;j<3;j++){
    const wave=Array.from({length:n+1},(_,i)=>{
      const t=i/n,a=t*5.55-.22+j*.18,r=.126-.075*t;
      return [.022-r*cos(a),.355+r*sin(a)-.017*j,(j-1)*.048];
    });
    const widths=wave.map((_,i)=>.004+.038*(1-i/n));
    p.tube(j===2?sea:metals[5],wave,widths,p.detail?10:6);
    const crest=wave.map(([x,y,z],i)=>[x,y,z+widths[i]*.97]);
    p.tube(j===2?foam:gold,crest,widths.map(r=>.16*r),5);
    if(p.detail)for(let i=2;i<n;i+=4)p.oval(ice,crest[i],[.005,.007,.005],zero,6);
  }
  for(const s of [-1,1]) {
    p.tube(gold,[[0,.251,.021],[s*.068,.289,.052],[s*.11,.338,.028],[s*.132,.384,0]],
      [.013,.01,.007,.0005],5);
    p.oval(foam,[s*.067,.291,.06],[.008,.012,.009],zero,6);
  }
}

function emberSeed(p) {
  const n=p.detail?13:8;
  const at=(u,h,r)=>[r*sin(u*TAU/n),.148+h,r*cos(u*TAU/n)];
  // Vary the gaps between rock plates. A hot layer underneath shows through.
  p.rings(lava,[[-.094,0],[-.049,.07],[-.015,.082],[.034,.068],[.081,.032],[.12,0]],n,[0,.148,0]);
  for(let j=0;j<n;j++){
    const seam=.011*sin(14*j),high=.012*cos(32*j);
    const tips=[at(j,-.094,.014),at(j+.16,-.045+seam,.083),at(j+.04,seam,.087),
      at(j+.31,.044+high,.074),at(j+.83,.098+high,.034),at(j+.68,.046+high,.075),
      at(j+.9,seam,.087),at(j+.77,-.044+seam,.083)];
    const ridge=at(j+.47,.008+seam,.095);
    for(let i=0;i<tips.length;i++)p.patch(i===2?iron:i%2?basalt:shadow,[tips[i],ridge,tips[(i+1)%tips.length]]);
    if(j%2===0){
      p.tube(amber,[tips[3],tips[4],at(j+1.63,.143+high,.012)],[.009,.012,.0001],5);
      if(p.detail)p.tube(sunlight,[tips[1],tips[2],tips[3]],[.0006,.0019,.0004],4);
    }
  }
}

function starfall(p) {
  const y=.144;
  const point=(i,r,z)=>[sin(i*TAU/8)*r,y+cos(i*TAU/8)*r,z];
  for(let i=0;i<8;i++){
    const tip=point(i,i%2?.093:.129,0);
    for(const s of [-1,1]){
      const ridge=point(i,.052,.032*s);
      const l=point(i-.5,.048,0),r=point(i+.5,.048,0),mid=point(i,0,.06*s);
      p.patch(plum,[tip,l,ridge]);p.patch(violet,[tip,ridge,r]);
      p.patch(arcane,[l,ridge,mid]);p.patch(lilac,[mid,ridge,r]);
      p.tube(silver,[l,tip,r],[.004,.001,.004],4);
      if(p.detail)p.tube(lilac,[ridge,tip],[.003,.0003],4);
    }
  }
  p.rings(gold,[[-.028,.042],[0,.061],[.024,.045],[.039,.031]],16,[0,y,0],faceZ);
  crystal(p,[0,y,.032],[.041,.04,.031],[violet,plum,arcane,lilac,pale],8);
}

function skySling(p,day) {
  const base=day?lapis:jade, rim=day?sunGold:silver, glow=day?sunlight:foam;
  const n=p.detail?24:10;
  p.rings(base,[[-.076,0],[-.066,.029],[.081,.026],[.128,.016]],n);
  for(const h of [-.061,.083,.108])
    p.rings(rim,[[h-.01,.021],[h-.005,.03],[h+.005,.03],[h+.01,.021]],n);
  for(const s of [-1,1]){
    const path=[[s*.011,.089,0],[s*.028,.147,0],[s*.069,.216,0],[s*.09,.271,0],[s*.087,.294,0]];
    p.tube(base,path,[.018,.012,.014,.011,.006]);
    p.tube(rim,path.map(([x,y,z])=>[x,y,z+.011]),.004,5);
    if(p.detail)for(let i=1;i<4;i++)p.oval(rim,path[i],[.014,.014,.014],zero,7);
    if(!day) {
      // Overlapping split vanes on two rising wings.
      for(let k=0;k<4;k++){
        const x=.04+k*.012,y=.158+k*.041;
        const root=[s*x,y,.004],tip=[s*(.116-k*.005),y+.082,.001];
        const spine=[s*(x+.038),y+.043,.024];
        const l=[s*(x+.006),y+.054,0],r=[s*(x+.042),y+.022,0];
        p.patch(jade,[root,l,tip,spine]);p.patch(sea,[root,spine,tip,r]);
        p.tube(k%2?glow:silver,[root,spine,tip],[.002,.003,.0004],5);
        if(p.detail)p.tube(foam,[l,spine,r],.0016,4);
      }
    }
  }
  p.tube(rim,[[-.087,.265,0],[-.045,.231,0],[0,.225,0],[.045,.231,0],[.087,.265,0]],.014);
  p.oval(base,[0,.222,.006],[.028,.028,.022],zero,n);
}

function slingCore(p,id){
  const n=p.detail?18:8;
  if(id===1||id===4)riverStone(p,[0,.317,-.047],id===4);
  else if(id===10){
    for(const s of [-1,1]){
      const [deep,glow,light]=comets[s<0?0:1];
      const center=[s*.056,.292,0];
      p.oval(deep,center,[.049,.05,.049],zero,n);
      p.oval(glow,[s*.056,.294,.009],[.046,.046,.046],zero,n);
      p.oval(light,[s*.051,.299,.046],[.023,.024,.012],zero,n);
      for(const angle of [-.49,.57]){
        const points=Array.from({length:n+1},(_,i)=>{
          const a=TAU*i/n;
          return [center[0]+s*.056*sin(a)*cos(angle),center[1]+.056*sin(a)*sin(angle),.056*cos(a)];
        });
        p.tube(angle<0?gold:glow,points,.0026,4);
      }
      // Asymmetric taper on the trails keeps the two cores distinct.
      for(let i=0;i<(p.detail?3:1);i++){
        const x=s*(.028+.024*i),z=-.005-i*.007;
        p.tube(i===1?light:glow,[[x,.305,z],[x+s*.012,.338,z-.014],
          [x+s*.003,.359,z-.037],[s*(.026+.012*i),.392-.013*i,z-.065]],
          [.012,.009,.006,.0007],5);
      }
    }
  }else if(id===7){
    crystal(p,[0,.302,0],[.076,.08,.074],[lapis,cobalt,shade(0x116cda,7),spark,ice]);
    const bolt=[[.026,.359,.052],[-.028,.294,.076],[.007,.294,.078],[-.019,.247,.054]];
    p.tube(ice,bolt,[.001,.009,.008,.001],6);
    for(const s of [-1,1]) {
      const line=[[s*.081,.245,.009],[s*.073,.285,.022],[s*.092,.309,.019],
        [s*.071,.328,.02],[s*.068,.349,.014],[s*.026,.369,.009]];
      p.tube(spark,line,[.004,.006,.004,.005,.004,.002],5);
      if(p.detail)p.tube(ice,line.map(([x,y,z])=>[x,y,z+.004]),.0017,4);
    }
  }else if(id===16){
    const ray=(i,r,z=0)=>[r*sin(i*TAU/20),.293+r*cos(i*TAU/20),z];
    p.oval(amber,[0,.293,0],[.06,.06,.052],zero,n);
    p.rings(sunGold,[[-.008,.053],[0,.065],[.012,.054]],n,[0,.293,0],faceZ);
    for(let k=-6;k<=6;k++){
      const tip=ray(k,k%2?.083:.104),mid=ray(k,.067,.018);
      p.patch(gold,[ray(k-.45,.056),tip,mid]);p.patch(sunlight,[mid,tip,ray(k+.45,.056)]);
    }
    for(const y of [.258,.273,.288])p.tube(sunGold,[[-.07,y,.013],[0,y,.055],[.07,y,.013]],.0038,5);
    p.oval(sunlight,[0,.312,.042],[.03,.024,.009],zero,n);
  } else {
    crystal(p,[0,.292,0],[.056,.079,.053],[sea,jade,metals[5],foam,ice]);
    for(const s of [-1,1])p.tube(silver,[[0,.235,.018],[.047*s,.293,.033],[0,.371,0]],[.003,.006,.0005]);
  }
}

function thornScepter(p) {
  stem(p,wood,cut,arcane);
  const palette=[violet,plum,arcane,lilac,pale];
  crystal(p,[0,.365,0],[.084,.127,.085],palette);
  for(let i=0;i<6;i++){
    const at=(d,r,h)=>[r*sin(d+TAU*i/6),h,r*cos(d+TAU*i/6)];
    const vine=[at(-.91,.033,.16),at(-.46,.039,.222),at(.07,.072,.282),
      at(.43,.091,.338),at(.58,.098,.372),at(.61,.07,.433)];
    p.tube(i%2?hide:wood,vine,[.009,.017,.023,.019,.011,.0002],6);
    p.tube(gold,[vine[2],at(.09,.123,.334)],[.017,.001],5);
    crystal(p,at(.41,.106,.338),[.011,.025,.011],palette,5);
    if(p.detail)p.tube(jade,[at(.43,.103,.338),at(.47,.117,.372),at(.66,.115,.414)],[.004,.013,.0001],4);
  }
}

function eclipseHammer(p) {
  stem(p,violet,iron,arcane);
  const y=.345,n=p.detail?24:12;
  for(const s of [-1,1]){
    // The hammer's wings are concave on the inside, with chamfered edges.
    const arc=Array.from({length:n+1},(_,i)=>{
      const a=(i/n-.5)*2.55;
      return [s*(.03+.092*cos(a)),y+.121*sin(a),0];
    });
    const radius=arc.map((_,i)=>.004+.052*sin(i*Math.PI/n));
    p.tube(basalt,arc,radius,8);
    for(const dir of [-1,1]){
      const trim=arc.map(([x,h],i)=>[x+s*dir*.64*radius[i],h,.71*radius[i]]);
      p.tube(dir<0?arcane:silver,trim,radius.map(r=>r*.11),5);
    }
  }
  p.rings(violet,[[-.036,.021],[-.028,.088],[.028,.087],[.043,.064],[.043,0]],n,[0,y,0],faceZ);
  p.rings(arcane,[[.038,.054],[.043,.069],[.047,.055]],n,[0,y,0],faceZ);
  p.oval(black,[0,y,.047],[.056,.056,.019],zero,n);
  const arc=Array.from({length:n+1},(_,i)=>[.053*sin(i*TAU/n),y+.053*cos(i*TAU/n),.058]);
  p.tube(lilac,arc,arc.map((_,i)=>.001+.009*sin(i*Math.PI/n)),5);
}

// A long silhouette with two mirrored, bevelled faces. Keep the luminous
// spine and bright cutting edges readable in the distant single-draw mesh.
const spearLength=3, viewLength=.59, gripTwist=1.465;
function spear(p) {
  const n=p.detail?16:8;
  // The rear grip is the origin. Leave a counterweighted length behind
  // that hand even at full extension, with a brass shoe on the butt.
  p.rings(wood,[[-1.19,0],[-1.19,.027],[-.13,.023],[.69,.022],[2.26,.023]],n);
  p.rings(bronze,[[-1.22,0],[-1.2,.034],[-1.16,.04],[-1.09,.035],[-1.08,.026]],n);
  for(const y of [-1.15,-1.1,-.48])p.rings(gold,[[y-.01,.027],[y-.006,.039],[y+.006,.039],[y+.01,.027]],n);
  p.rings(hide,[[-.131,.024],[.62,.024],[.68,.022]],n);
  p.rings(sea,[[.72,.029],[.82,.042],[.92,.042],[1.02,.027]],n);
  p.rings(lapis,[[2.09,.026],[2.24,.061],[2.36,.043],[2.38,0]],n);
  for(const [y,r] of [[-.14,.029],[.65,.027],[.81,.043],[.93,.043],[2.13,.04],[2.23,.065],[2.32,.054]]){
    p.rings(bronze,[[y-.024,r-.011],[y-.015,r],[y+.015,r],[y+.024,r-.011]],n);
    p.rings(sunGold,[[y-.005,r+.001],[y+.005,r+.001]],n);
  }
  if(p.detail){
    const wrap=Array.from({length:163},(_,j)=>[.024*sin(j*.54),-.127+j*.0046,.024*cos(j*.54)]);
    p.tube(cut,wrap,.0019,5);
    for(let i=0;i<6;i++){
      const a=TAU*i/6;
      p.tube(gold,[[.029*sin(a),1,.029*cos(a)],[.023*sin(a),2.13,.023*cos(a)]],.002,4);
    }
  }
  const tip=[0,spearLength,0],base=[0,2.285,0];
  for(const s of [-1,1]){
    const wing=[s*.126,2.485,0],ridge=[0,2.48,s*.058];
    for(const face of [-1,1]){
      const inset=[s*.094,2.49,face*.018],peak=[0,2.48,face*.058];
      const plate=(col,...pts)=>p.patch(col,s===face?pts:pts.reverse());
      plate(s===face?sea:lapis,base,inset,peak);
      plate(s===face?iron:basalt,peak,inset,tip);
      plate(gold,base,wing,inset);
      plate(silver,inset,wing,tip);
    }
    p.tube(foam,[base,ridge,tip],[.008,.012,.0002],5);
    p.tube(sunGold,[[s*.04,2.18,0],[s*.131,2.27,0],[s*.141,2.38,0]],[.023,.019,.0005],6);
    if(p.detail)crystal(p,[0,2.454,s*.064],[.021,.07,.012],[sea,jade,foam,gold,ice],7);
  }
}

// Independent rotating details for close-ups only. Each halo uses one
// shared mesh, and the remote models keep their single-draw silhouettes.
function halo(weapon) {
  const p=new Part(true);
  if(weapon===12||weapon===15) {
    const fire=weapon===12;
    for(let j=0;j<9;j++){
      const a=TAU*j/9;
      const pt=[.113*sin(a),.056*cos(2*a),.113*cos(a)];
      const color=fire?(j%2?lava:amber):(j%2?lilac:arcane);
      p.oval(color,pt,[.003,.005,.003],zero,5);
      p.tube(color,[pt,[pt[0]-.01,pt[1]+.019,pt[2]]],[.002,.0001],4);
    }
  }else if(weapon===9){
    for(let j=0;j<7;j++) {
      const a=j*TAU/7;
      const at=[.111*sin(a),.041*cos(2*a),.111*cos(a)];
      crystal(p,at,[.008,j%2?.022:.014,.008],[cobalt,spark,silver,ice,ice],5);
      p.oval(ice,[at[0],at[1]+.031,at[2]],[.0025,.0025,.0025],zero,5);
    }
  }else if(weapon===7) {
    for(let i=0;i<3;i++){
      const arc=Array.from({length:9},(_,j)=>{
        const a=i*TAU/3+j*.219,r=.089+.008*sin(j*13+i);
        return [r*sin(a),.015*cos(3*a)+.014*cos(j*3+i),r*cos(a)];
      });
      p.tube(ice,arc,[.001,.002,.003,.002,.0035,.003,.002,.002,.0008],4);
    }
  }else if(weapon===6){
    for(let j=0;j<8;j++){
      const a=j*TAU/8;
      const point=(d,r)=>[sin(a+d)*r,cos(a+d)*r,.021];
      p.patch(sunlight,[point(-.07,.048),point(0,.043),point(.07,.048),point(0,.052)]);
    }
  }
  return p.geometry();
}

function inlay(p,weapon,rune,charm,fp) {
  const mount=mounts[weapon];
  const a=mount?0:fp?-.64:p.detail?-2.47:-Math.PI;
  const [y,z,r,size]=mount?[mount.y,0,mount.depth,mount.size]:[
    [.077,-.008,.075,.031], [.309,-.046,.087,.036], [.337,0,.082,.04],
    [.112,-.006,.051,.027], [.309,-.046,.087,.036], [.320,0,.103,.04]
  ][weapon];
  const sine=sin(a), cosine=cos(a);
  const pitch=fp&&!mount?(weaponSlot(weapon)===0?.21:.45):0;
  // Place only the newly emitted ornament vertices. Everything is baked into
  // indexed buffers once per style, without a material or draw for each stone.
  function place(first,dx,dy,dz,angle) {
    const c=cos(angle),s=sin(angle);
    for(let i=first;i<p.p.length;i+=3) {
      const x=p.p[i]+dx, h=p.p[i+1], d=p.p[i+2];
      const depth=dz+h*s+d*c;
      p.p[i]=x*cosine+depth*sine;
      p.p[i+1]=y+dy+h*c-d*s;
      p.p[i+2]=z-x*sine+depth*cosine;
    }
  }
  if(rune) {
    const [base,hot]=jewels[rune], ink=shade(hot,7), enamel=shade(base,7);
    const n=p.detail?36:10;
    if(!mount) {
      p.rings(bronze,[[-.012,r-.012],[-.01,r+.001],[.01,r+.001],[.012,r-.012]],n,[0,y,z]);
      p.rings(enamel,[[-.007,r+.0015],[.007,r+.0015]],n,[0,y,z]);
      if(p.detail) {
        for(const h of [-.008,.008]) {
          p.rings(gold,[[h-.0014,r+.0015],[h,r+.0022],[h+.0014,r+.0015]],n,[0,y,z]);
        }
        for(let j=0;j<24;j++) {
          const pt=(d,h)=>[(r+.002)*sin((j+d)*TAU/24),y+h,z+(r+.002)*cos((j+d)*TAU/24)];
          p.tube(gold,[pt(0,-.005),pt(.5,.005),pt(1,-.005)],.0011,4);
        }
      } else p.rings(ink,[[-.0018,r+.002],[.0018,r+.002]],n,[0,y,z]);
    }
    const first=p.p.length;
    const disk=(color,rad,bottom,top)=>p.rings(color,[[bottom,rad],[top,rad],[top,0]],n,zero,[Math.PI/2,0,0]);
    disk(bronze,size,-.012,.003);
    disk(gold,size*.96,.003,.004);
    disk(iron,size*.895,.004,.005);
    disk(shadow,size*.81,.005,.006);
    if(p.detail) {
      const ring=[];
      for(let j=0;j<=n;j++)ring.push([size*.818*sin(j*TAU/n),size*.818*cos(j*TAU/n),.007]);
      p.tube(enamel,ring,.0016,6);
      for(let j=0;j<12;j++) {
        const a=j*TAU/12;
        p.oval(gold,[size*.888*sin(a),size*.888*cos(a),.0057],[.0016,.0016,.0015],zero,5);
      }
      if(rune===1) {
        for(let j=0;j<8;j++) {
          const t=j*TAU/8;
          const point=(a,k)=>[size*k*sin(a),size*k*cos(a),.008];
          p.patch(ink,[point(t-.3,.35),point(t,j%2?.57:.73),point(t+.3,.35)]);
        }
        p.oval(gold,[0,0,.008],[size*.32,size*.32,.005],zero,16);
        p.oval(ink,[0,0,.011],[size*.25,size*.25,.006],zero,16);
      } else if(rune===2) {
        for(const row of [-.27,.06,.39]) {
          const pts=[];
          for(let j=-5;j<=5;j++)pts.push([size*j*.11,size*(row+.128*sin(j*.6)),.008]);
          p.tube(ink,pts,size*.072,5);
        }
      } else {
        const arc=[];
        for(let j=0;j<=16;j++){
          const t=j*Math.PI/16;
          arc.push([size*(.16-.58*sin(t)),size*.59*cos(t),.009]);
        }
        p.tube(ink,arc,arc.map((_,i)=>size*(.017+.19*sin(i*Math.PI/16))),6);
        p.patch(pale,[[size*.28,size*.29,.008],[size*.12,.001,.008],[size*.28,-size*.29,.008],[size*.44,.001,.008]]);
      }
    } else disk(ink,size*.72,.006,.008);
    place(first,0,0,r+.005,pitch);
  }
  if(!charm)return;
  const first=p.p.length, side=fp?-1:1;
  const width=weaponSlot(weapon)===0?.093:weaponSlot(weapon)===1?(fp?.07:.092):.103;
  const x=side*width;
  // The small pendant hangs outside the glove and clear of the centre view.
  if(mount)p.tube(gold,[[0,0,0],[side*.011,.004,0],[side*.01,-.011,.003],[0,-.018,.005]],.0036,5);
  else p.tube(gold,[[-x*.61,.012,-r*.57],[-x*.21,.003,0],[0,-.018,.005]],.004,5);
  const outer=charm===1?0x9f3225:charm===2?0x158261:0x354aa3;
  const inner=charm===1?0xd27036:charm===2?0x62d7a0:0x86d3f2;
  const body=shade(outer,charm===1?6:7),facet=shade(inner,charm===1?6:7);
  p.oval(gold,[0,-.021,.004],[.011,.011,.009],zero,p.detail?9:5);
  if(charm===1) {
    const stem=[];
    const count=p.detail?22:9;
    for(let j=0;j<=count;j++){
      const t=j/count;
      const cx=side*(.031*t*t-.012*t),cy=-.026-.095*t;
      stem.push([cx,cy,.012]);
      if(j===0||j===count)continue;
      const w=sin(t*Math.PI)*(.018+.002*cos(j*2))+.0015;
      for(const dir of [-1,1]) {
        const edge=cx+dir*w*(dir<0?.86:1);
        p.patch(t<.13?gold:dir<0?body:facet,[[cx,cy+.006,.011],[edge,cy-.008,.006],
          [edge-dir*.001,cy-.017,.004],[cx,cy-.005,.011]]);
        if(p.detail&&j%2===0)p.tube(dir<0?facet:body,[[cx,cy+.005,.012],
          [edge,cy-.012,.007]],[.0007,.00018],4);
      }
    }
    p.tube(gold,stem,stem.map((_,i)=>.0021-.00175*i/count),5);
  } else if(charm===2) {
    p.oval(gold,[0,-.065,.007],[.034,.042,.009],zero,p.detail?14:6);
    p.oval(body,[0,-.065,.012],[.03,.038,.011],zero,p.detail?12:6);
    if(p.detail) {
      for(const s of [-1,1]){
        p.oval(facet,[s*.014,-.071,.02],[.012,.024,.007],[0,0,-s*.18],9);
        for(let i=0;i<3;i++) {
          const y=-.052-i*.014;
          p.tube(gold,[[s*.025,y,.01],[s*.04,y+.006,.012],[s*.043,y-.004,.01]],.003,4);
        }
      }
      p.tube(gold,[[-.03,-.05,.014],[0,-.056,.027],[.03,-.05,.014]],.0028,5);
      p.oval(pale,[0,-.039,.021],[.006,.006,.005],zero,7);
    }
  } else {
    const top=[0,-.025,.007],bottom=[0,-.118,.007];
    const left=[-.033,-.063,.007],right=[.033,-.063,.007];
    const peak=[0,-.06,.029];
    p.patch(body,[peak,top,left,bottom]);
    p.patch(facet,[peak,top,right]);
    p.patch(shade(0x438ccb,7),[peak,right,bottom]);
    p.tube(gold,[top,left,bottom,right,top],.0038,5);
    if(p.detail) {
      p.tube(pale,[top,peak,bottom],.002,4);
      p.tube(pale,[left,peak,right],.0015,4);
      p.patch(pale,[[-.012,-.039,.022],[-.017,-.049,.022],[-.012,-.06,.022],[-.007,-.049,.022]]);
    }
  }
  if(mount)place(first,side*mount.loop[0],mount.loop[1]-y,mount.loop[2],0);
  else place(first,x,0,r*.75,pitch*.44);
}

// The metal, oak and bound leather share unused space next to the sun
// bracer in the existing material atlas. Keep the wood grain aligned with
// each bevel. The underlying facets and metallic edges still catch light.
function gild(p,i,x,y,weight){
  p.paint??=[];
  p.paint[i]=3+x/1881;
  p.paint[i+1]=y/1254;
  p.paint[i+2]=weight;
}
function binding(p,tone,rows,n,y,material){
  const first=p.p.length;
  p.rings(tone,rows,n,[0,y,0]);
  const source=material==='gold'?1254:material==='bronze'?1254:627;
  const top=material==='bronze'?0:627;
  for(let j=0;j<rows.length;j++)for(let k=0;k<=n;k++){
    const u=.5+.472*sin(k/n*TAU*2+.43),v=j/(rows.length-1);
    const i=first+3*(j*(n+1)+k);
    gild(p,i,source+627*u,top+21+(1-v)*583,material==='gold'?.56:.86);
  }
}

// A curved relief that can wrap a haft, a vambrace or a cuirass. Build
// the ridges into the joint mesh so each ray catches a separate highlight.
function sunSeal(p,y,r,size,angle) {
  const first=p.p.length;
  const at=(x,h,d)=>{
    const a=angle+x*size/r,rad=r+size*d;
    return [sin(a)*rad,y+h*size,cos(a)*rad];
  };
  const ring=(a,l,d)=>at(l*sin(a),l*cos(a),d);
  for(let j=0;j<8;j++){
    const a=j*TAU/8,tip=ring(a,j%2?.84:1,.085),peak=ring(a,.48,.205);
    p.patch(sunGold,[ring(a-.32,.36,.06),peak,tip]);
    p.patch(gold,[tip,peak,ring(a+.32,.36,.06)]);
  }
  const n=p.detail?18:8;
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1)*TAU/n;
    const l=ring(a,.395,.18),h=ring(b,.395,.18);
    p.patch(dark,[ring(a,.424,0),l,h,ring(b,.424,0)]);
    p.patch(sunGold,[l,ring(a,.31,.27),ring(b,.31,.27),h]);
    p.patch(gold,[ring(a,.31,.27),at(0,0,.31),ring(b,.31,.27)]);
  }
  for(let i=first;i<p.p.length;i+=3){
    const u=(cos(angle)*p.p[i]-sin(angle)*p.p[i+2])/size,v=(p.p[i+1]-y)/size;
    gild(p,i,315+122*u,897-136*v,.91);
  }
}

// Hewn staves with asymmetric chips, split end grain and turned bronze
// ferrules. Both clubs use the same grip, charm and rune sockets.
function carvedClub(p,heavy) {
  const count=heavy?11:9,n=p.detail?26:12;
  const oak=[0x884125,0xa44a2c,0x6b321f,0x914027,0x7e3824].map(c=>shade(c,5));
  const heart=shade(0x4d241e,5),edge=shade(0xd57843,5);
  const width=heavy?.928:.804;
  p.rings(wood,[[-.18,0],[-.17,.042],[-.146,.041],[-.119,.032],[.096,.032],
    [.177,.042*width],[.244,.043*width],[.267,0]],n);
  p.rings(heart,[[.17,.036*width],[.225,.051*width],[.342,.077*width],
    [.455,.095*width],[.509,.098*width],[.519,0]],n);
  binding(p,hide,[[-.11,.034],[.111,.034]],n,0,'hide');
  if(p.detail)for(let j=0;j<7;j++)p.rings(cut,[[0,.035],[.006,.035]],n,[0,-.101+.032*j,0],[.28,0,.18]);
  for(let i=0;i<count;i++){
    const a=i*TAU/count,b=(i+1)*TAU/count;
    const h=.542+.021*cos(7*i),w=width*(1+.034*sin(4*i));
    const rows=[[.184,.042*width],[.225,.057*width],[.342,.084*w],[.455,.106*w],
      [h-.026,.111*w],[h,.095*w]];
    const at=(u,y,r)=>[sin(a+(b-a)*u+.37*y)*r,y,cos(a+(b-a)*u+.37*y)*r];
    const sides=[[],[]];
    for(let j=0;j<rows.length;j++){
      const [y,r]=rows[j];
      sides[0].push(at(.026,y,r));sides[1].push(at(.988,y+(j===5?.012*sin(i*5):0),r));
      if(!j)continue;
      const [l,d]=sides;
      const first=p.p.length;
      p.patch(oak[i%5],[l[j-1],d[j-1],d[j],l[j]]);
      const edges=[1,138,254,389,507,626],strip=(i*3+2)%5;
      const bottom=627+edges[strip]+4,top=627+edges[strip+1]-5;
      const uvY=h0=>6+610*(h-h0)/(h-.139);
      gild(p,first,bottom,uvY(rows[j-1][0]),.82);
      gild(p,first+3,top,uvY(rows[j-1][0]),.82);
      gild(p,first+6,top,uvY(y),.86);
      gild(p,first+9,bottom,uvY(y),.86);
      // Let narrow dark seams break up the grain. A few short pale
      // cuts catch the sky without outlining every single stave.
      if(p.detail&&j>1&&(i+j)%3===0)
        p.patch(edge,[l[j-1],at(.081,y,r+.0005),l[j]]);
    }
    p.patch(cut,[sides[0][5],sides[1][5],[0,.516,0]]);
    if(p.detail){
      const u=.29+.16*sin(i*2.7);
      p.patch(heart,[at(u,.27,.07*w),at(u+.06,.326,.081*w),at(u-.12,.398,.095*w),at(u-.02,.34,.085*w)]);
      p.patch(edge,[at(.9,.47,.107*w),at(.83,h-.032,.11*w),at(.62,h-.045,.11*w)]);
    }
  }
  for(const [y,r,h] of [[-.142,.046,.019],[.104,.04,.012],[.193,.055,.019],[.421,.108,.044]]){
    const radius=y>.14?r*width:r;
    binding(p,heavy?shade(0xa15b27,1):hide,
      [[-h-.003,radius-.01],[-h,radius-.002],[h,radius+.003],[h+.003,radius-.006]],
      n,y,heavy?'bronze':'hide');
    for(const sign of [-1,1]){
      const d=radius+sign*.0026;
      binding(p,heavy?sunGold:bronze,
        [[-.004,d-.002],[-.003,d+.003],[.003,d+.003],[.005,d-.003]],
        n,y+sign*h,'gold');
    }
    if(p.detail&&y>.15)for(let i=0;i<10;i++){
      if(y>.4&&i%5===0)continue;
      const a=i*TAU/10-.81;
      p.oval(heavy?gold:bronze,[sin(a)*(radius+.001),y,cos(a)*(radius+.001)],[.006,.006,.006],zero,7);
    }
  }
  for(const a of [-.81,Math.PI-.81])sunSeal(p,.421,.109*width,.048*width,a);
}

// The same chipped outline and mineral seam appear in the hand, in flight
// and after the first bounce. Facets share the same displacement at seams.
function riverStone(p,at,heavy=false) {
  const geo=new T.IcosahedronGeometry(1,2),v=geo.attributes.position;
  const palette=(heavy?[0x374451,0x5d6a7a,0x434c61,0x7d8593]:[0x796961,0x94806c,0x958989,0xbaa38d])
    .map(hex=>shade(hex,heavy?1:3));
  const vein=shade(heavy?0xdfa658:0xcfc5b1,heavy?1:3);
  for(let i=0;i<v.count;i+=3){
    const pts=[];
    for(let j=i;j<i+3;j++){
      const x=v.getX(j),y=v.getY(j),z=v.getZ(j);
      const k=1+.074*sin(6*x+4*y+3*z)+.049*cos(13*x-7*z)-.068*y;
      pts.push([at[0]+.079*x*k,at[1]+.067*min(.88,y*k)+.012*x,at[2]+.066*z*k]);
    }
    const a=pts[0][0]+pts[0][1]*.66+pts[0][2]*.33;
    const color=palette[Math.floor(2+1.99*sin(356*a+1.32*i))];
    p.patch(color,pts);
    const seam=pts.map(([x,y,z])=>y-at[1]+.46*x-.32*(z-at[2])-.004);
    const cuts=[];
    for(let j=0;j<3;j++){
      const h=(j+1)%3;
      if(seam[j]*seam[h]>=0)continue;
      const ratio=seam[j]/(seam[j]-seam[h]);
      const q=pts[j].map((c,k)=>at[k]+1.018*(c+(pts[h][k]-c)*ratio-at[k]));
      cuts.push(q,[q[0],q[1]+.0023+.0011*cos(190*q[0]),q[2]]);
    }
    if(cuts.length===4)p.patch(vein,[cuts[0],cuts[1],cuts[3],cuts[2]]);
  }
  geo.dispose();
}

// Two octagonal striking faces, lightning inlays and a suspended sunstone.
export function sunbreakHammer(detail){
  const p=new Part(detail),core=gleam(0x64eaff,2.4),night=shade(0x17253e,1);
  stem(p,night,sunGold,core);
  const at=[0,.371,0],axis=[0,0,-Math.PI/2];
  p.rings(night,[[-.202,.096],[-.173,.122],[-.102,.111],[0,.096],[.102,.111],
    [.173,.122],[.202,.096]],8,at,axis);
  for(const s of [-1,1]){
    const collar=(mat,x,r,w)=>p.rings(mat,[[s*x-w,r-.012],[s*x-w*.67,r],
      [s*x+w*.67,r],[s*x+w,r-.012]],8,at,axis);
    collar(sunGold,.17,.134,.021);
    collar(core,.132,.12,.006);
    collar(bronze,.085,.119,.014);
    collar(gold,.201,.11,.009);
    p.rings(iron,[[s*.208,.102],[s*.21,0]],8,at,axis);
    for(let j=0;j<8;j++){
      const a=j*TAU/8;
      const pt=(x,r)=>[x*s,.371+cos(a)*r,sin(a)*r];
      p.tube(sunGold,[pt(.087,.115),pt(.129,.119),pt(.168,.125)],.004,4);
    }
    const pt=(j,r,d)=>[r*sin(j*TAU/16),.371+r*cos(j*TAU/16),s*d];
    for(let j=0;j<16;j++){
      p.patch(j%2?bronze:gold,[pt(j-.85,.068,.095),pt(j,j%2?.104:.156,.084),
        pt(j+.85,.068,.095),pt(j,.046,.114)]);
    }
    p.rings(sunGold,[[s*.092,.08],[s*.109,.073],[s*.113,.061]],16,at,faceZ);
    crystal(p,[0,.371,s*.114],[.06,.07,.036],[lapis,cobalt,core,ice,core],8);
  }
  return p.geometry();
}

// The hand and attached arrow use the same nock location, even while a
// partial reload is paused. All coordinates are in weapon grip space.
function crossPoint(vec,reload) {
  const pull=ease((reload-.26)/.26);
  const reach=ease((reload-.52)/.12)*(1-ease((reload-.64)/.18));
  return vec.set(-.28*reach,.36-.305*pull-.055*reach,
    .115-.265*reach+.12*sin(Math.PI*reach));
}
function bowPoint(vec,reload,pull) {
  const reach=ease(reload/.36)*(1-ease((reload-.36)/.56));
  return vec.set(.05+.287*reach,.072-.402*reach,
    .155+.095*reach+.38*pull*ease((reload-.92)/.08));
}

// The actual projectile and the one on the rail share dimensions and markings.
function fletch(p,cross){
  const length=cross?.468:.754, r=cross?.01:.008;
  p.rings(cross?dark:cut,[[0,0],[0,r],[length,r],[length,0]],8);
  for(const a of [.005,.102,length-.048,length-.023])
    p.rings(a<.11?linen:gold,[[a,r+.002],[a+.012,r+.002]],7);
  p.rings(iron,[[length-.018,.012],[length+.012,.025],[length+.077,0]],4);
  for(const s of [-1,1]){
    p.tube(silver,[[s*.01,length-.009,0],[s*.025,length+.01,0],[0,length+.077,0]],[.004,.003,.001],4);
    p.rings(s===1?linen:cross?banner[1]:trim[0],
      [[.014,.001,.002,0,s*.01],[.025,.016,.003,0,s*.022],
       [.092,.01,.002,0,s*.016],[.126,.001,.002,0,s*.008]],4);
  }
  p.rings(linen,[[.014,.002,.012,.015],[.041,.003,.022,.026],[.123,.002,.002,.008]],4);
}

function windlass(p){
  // The cheekpiece sits below the rail, leaving the bolt path unobstructed.
  p.rings(wood,[[-.326,0,0,-.011],[-.32,.047,.088,-.004],[-.254,.042,.071,.011],
    [-.104,.034,.033,.043],[-.043,.043,.055,.04],[.133,.052,.041,.062],
    [.365,.044,.039,.07],[.462,.051,.045,.055],[.485,0,0,.055]],8);
  p.rings(hide,[[-.332,0,0,-.011],[-.328,.051,.09,-.004],[-.304,.051,.09,-.003]],8);
  p.rings(hide,[[-.085,0,0,-.057],[-.067,.036,.038,-.052],[.055,.033,.044,.043]],10);
  p.rings(cut,[[.14,.042,.04,.042],[.204,.046,.055,.038],[.316,.043,.049,.039],[.361,.03,.03,.043]],10);
  p.tube(gold,[[0,.01,-.041],[0,.084,-.056],[0,.117,-.026],[0,.109,.033]],.008);
  for(const y of [.031,.146,.331,.432]){
    p.rings(y>.4?iron:bronze,[[y,.049,.043,.055],[y+.011,.055,.048,.055],[y+.023,.05,.043,.055]],8);
  }
  for(const s of [-1,1]){
    p.tube(iron,[[.027*s,-.073,.074],[.027*s,.038,.099],[.027*s,.439,.099],[.027*s,.484,.095]],[.011,.014,.015,.008]);
    p.tube(gold,[[.036*s,-.148,.049],[.05*s,.041,.08],[.05*s,.443,.081]],[.003,.005,.004]);
    p.tube(iron,[[.033*s,-.056,.078],[.033*s,-.049,.149],[.021*s,-.045,.155]],[.015,.012,.005]);
    p.oval(gold,[.025*s,-.045,.155],[.007,.006,.006]);
    p.tube(glass,[[s*.053,.44,.074],[s*.039,.52,.066],[0,.533,.066]],[.012,.011,.008]);
    if(p.detail)for(const y of [-.039,.084,.156,.344,.443])
      p.oval(silver,[.05*s,y,.061],[.008,.011,.011]);
  }
  p.tube(gold,[[0,.441,.093],[0,.441,.149]],[.007,.003]);
}

const gearBuffers=new Map(),gearAxis=new T.Vector3(0,1,0);
function weaponRig(item,id,hero,fp){
  const root=group(item),cross=id===25;
  function part(key,bake){
    const name=key+(hero?'-detail':'-field');
    let geometry=gearBuffers.get(name);
    if(!geometry){
      const p=new Part(hero);bake(p);
      geometry=p.geometry();gearBuffers.set(name,geometry);
    }
    const mesh=new T.Mesh(geometry,alloy());
    mesh.castShadow=mesh.receiveShadow=!fp;
    root.add(mesh);
    return mesh;
  }
  const lanes=[],dir=new T.Vector3(),pos=new T.Vector3();
  if(id<19){
    const core=part('payload'+id,p=>slingCore(p,id));
    const stone=id===1||id===4;
    return {root,move(time,pull,reload,attack){
      const seat=ease((.22-attack)/.135);
      core.visible=seat>0;
      // The loading hand comes from the left with the next stone. The
      // elemental slings re-form their payload inside the empty socket.
      if(stone)core.position.set(-.125*(1-seat),.083*(1-seat),.042*(1-seat));
      else{
        const size=seat*(1+.045*pull*sin(time*15));
        core.scale.setScalar(size);
        core.position.y=.293*(1-size);
      }
    }};
  }
  if(id===28){
    // A segmented tether with a gravity target in local grip space. Each
    // link interpolates a *direction*, never stretching the chain under lag.
    const links=Array.from({length:7},(_,j)=>part(j%2?'clasp':'ring',p=>{
      const loop=Array.from({length:13},(_,k)=>[.016*sin(TAU*k/12),.018+.024*cos(TAU*k/12),0]);
      p.tube(j%2?bronze:iron,loop,.005,5);
    }));
    const head=part('spiked',p=>{
      p.oval(iron,zero,[.087,.087,.087]);
      p.rings(gold,[[-.011,.088],[.011,.088]],12);
      for(let j=0;j<12;j++){
        const a=TAU*j/12,y=(j%2-.5)*.95;
        p.tube(silver,[[sin(a)*.064,y*.066,cos(a)*.064],[sin(a)*.121,y*.14,cos(a)*.121]],[.022,0],5);
      }
      p.tube(silver,[[0,.077,0],[0,.148,0]],[.036,0]);
    });
    const rot=new T.Quaternion(),gravity=new T.Vector3(),last=new T.Vector3();
    let previous=-10,phase=0;
    return {root,move(time,pull,reload,attack){
      const dt=time-previous;
      previous=time;
      item.getWorldQuaternion(rot);
      gravity.set(0,-1,0).applyQuaternion(rot.invert());
      const hit=sin(Math.PI*attack),force=max(pull,hit);
      phase+=min(.07,max(0,dt))*(5+pull*10);
      pos.set(0,.298,0);
      for(let j=0;j<links.length;j++){
        const a=phase-.105*j,t=(j+1)/links.length;
        if(fp){
          // Bias the hanging head to the open side of the wrist. The arc
          // clears both the grip and the near plane on the backswing.
          dir.set(-(.8-.5*t)-.19*sin(time*3-t)+1.16*pull*sin(a),
            -1+1.1*hit+.54*pull*cos(a),
            -.28-.52*hit+.74*pull*cos(a)).applyQuaternion(rot);
        }else{
          dir.copy(gravity).multiplyScalar(1-force);
          dir.x+=.57*(1-t)+.19*sin(time*3-t)+pull*sin(a);
          dir.z+=-.45*(1-t)+pull*cos(a)-.39*hit;
          dir.y+=1.42*hit+.36*pull;
        }
        dir.normalize();
        if(!j){
          if(dt>.2||dt<0)last.copy(dir);
          else last.lerp(dir,1-Math.exp(-dt*15)).normalize();
        }
        dir.lerp(last,.7-.65*t).normalize();
        const link=links[j];
        link.position.copy(pos);
        link.quaternion.setFromUnitVectors(gearAxis,dir);
        if(j%2)link.rotateY(Math.PI/2);
        pos.addScaledVector(dir,.036);
      }
      head.position.copy(pos).addScaledVector(dir,.086);
      head.quaternion.setFromUnitVectors(gearAxis,dir);
      head.rotateY(time*1.2);
    }};
  }
  const ammo=part(cross?'bolt':'arrow',p=>fletch(p,cross));
  for(const s of [-1,1]){
    const arm=part((cross?'steel':'yew')+s,p=>{
      const path=cross?[[s*.028,0,0],[s*.144,-.012,0],[s*.286,-.046,0],[s*.359,-.104,0],[s*.385,-.094,0]]:
        [[0,s*.092,0],[0,s*.255,-.072],[0,s*.424,-.041],[0,s*.589,.072],[0,s*.664,.043]];
      p.tube(cross?glass:wood,path,cross?[.035,.03,.022,.018,.012]:[.026,.031,.022,.015,.009]);
      for(const r of [-1,1])p.tube(r<0?bronze:gold,path.map(([x,y,z],i)=>
        cross?[x,y,z+r*(.022-i*.003)]:[x+r*(.018-i*.003),y,z]),[.008,.007,.005,.004,.003]);
      p.oval(gold,path[4],[.014,.015,.014]);
      p.oval(cross?bronze:jade,path[1],[.026,.027,.028]);
      if(hero)for(let j=1;j<=6;j++){
        const t=.17+j*.067;
        const pt=path[2].map((v,i)=>v+(path[3][i]-v)*t);
        p.oval(j%2?linen:bronze,pt,cross?[.009,.024,.024]:[.021,.008,.021]);
      }
    });
    const string=part(cross?'hawser':'string',p=>{
      p.tube(linen,[zero,[0,1,0]],cross?.005:.0035,5);
      for(const y of [.025,.908])p.tube(dark,[[0,y,0],[0,y+.067,0]],cross?.007:.0055,5);
    });
    if(cross)arm.position.set(0,.454,.115);
    lanes.push({arm,string,s});
  }
  const nock=new T.Vector3();
  const trigger=cross&&part('sear',p=>{
    p.tube(iron,[[0,.005,.02],[0,0,-.05],[0,.011,-.067]],[.01,.008,.005]);
    for(const s of [-1,1]){
      p.tube(bronze,[[s*.014,0,.01],[s*.014,-.002,.054],[s*.014,.009,.075]],[.012,.014,.006]);
      p.oval(gold,[s*.014,.009,.075],[.006,.006,.006]);
    }
  });
  if(cross)trigger.position.set(0,.066,.056);
  const hinge=new T.Vector3();
  return {root,move(time,pull,reload){
    const seated=cross?.82:.92;
    const stage=ease(reload/(cross?.19:.21));
    const tremor=sin(6*Math.PI*stage)*(1-stage);
    if(cross)crossPoint(nock,reload);
    else bowPoint(nock,reload,pull);
    ammo.visible=reload>=(cross?.64:.36);
    ammo.position.copy(nock);
    const tilt=1-ease((reload-(cross?.64:.36))/(seated-(cross?.64:.36)));
    ammo.rotation.set(cross?.33*tilt:-Math.PI/2+.46*tilt,
      cross?0:-.17*tilt,cross?-.37*tilt:.09*tilt);
    const load=cross?ease((reload-.26)/.26):pull;
    if(cross){
      pos.set(0,.36-.305*load+.027*tremor,.115);
      trigger.rotation.x=-.72*(1-ease((reload-.47)/.05));
    }
    else pos.set(.05,.072,.155+.38*load+.037*tremor);
    for(let i=0;i<2;i++){
      const {arm,string,s}=lanes[i];
      // Rotate about the root of each limb. Rigid lacquered fittings retain
      // their volume and string ends stay exactly on the two brass tips.
      if(cross){
        arm.rotation.z=-s*(.304*load-.04*tremor);
        hinge.set(s*.028,0,0);
        arm.position.copy(hinge).applyQuaternion(arm.quaternion).negate().add(hinge);
        arm.position.y+=.454;arm.position.z+=.115;
        string.position.set(s*.385,-.094,0);
      }else{
        arm.rotation.x=s*(.307*load-.027*tremor);
        hinge.set(0,s*.092,0);
        arm.position.copy(hinge).applyQuaternion(arm.quaternion).negate().add(hinge);
        string.position.set(0,s*.664,.043);
      }
      string.position.applyQuaternion(arm.quaternion).add(arm.position);
      dir.copy(pos).sub(string.position);
      string.scale.y=dir.length();
      string.quaternion.setFromUnitVectors(gearAxis,dir.normalize());
    }
  }};
}
const gearStates=new WeakMap();
function driveGear(item,weapon,hero,fp,time,pull,reload,attack,aura){
  if(aura&&(weapon===7||weapon===6||floats(weapon))){
    aura.visible=weapon!==7||attack<.22;
    if(aura.visible)aura.scale.multiplyScalar(1+pull*(.21+.073*sin(time*13)));
  }
  let holder=gearStates.get(item);
  if(!holder){holder={};gearStates.set(item,holder);}
  if(holder.motionId!==weapon){
    if(holder.motion)holder.motion.root.visible=false;
    holder.motionId=weapon;
    if(weapon===24||weapon===25||weapon===28||weapon<19&&weaponSlot(weapon)===1){
      const rigs=holder.rigs??={};
      holder.motion=rigs[weapon]??=weaponRig(item,weapon,hero,fp);
      holder.motion.root.visible=true;
    }else holder.motion=null;
  }
  holder.motion?.move(time,min(1,max(0,pull||0)),reload??1,attack||0);
}

// Forged gear is baked once per set of attachments. Keep the same hand
// pivot and the same UV bands as the original cast and melee families.
function forge(p,id,fp=false){
  const n=p.detail?16:7;
  const accent=[jade,bronze,lapis,cut,gold,jade,iron,gold,lapis,plum,sea,iron][id-19];
  const haft=(height,r=.024)=>{
    p.rings(wood,[[-.134,0],[-.13,r], [height,r*.9],[height+.01,0]],n);
    p.rings(hide,[[-.115,.029],[.113,.029]],n);
    for(const y of [-.13,.097,height-.05])p.rings(gold,[[y,.028],[y+.005,.034],[y+.021,.034],[y+.026,.028]],n);
    if(p.detail)for(let j=0;j<7;j++)p.rings(accent,[[0,.03],[.009,.03]],10,[0,-.108+j*.029,0],[.22,0,0]);
  };
  const blade=(h,length,width)=>{
    p.rings(silver,[[h,width*.6,.012],[h+.056,width,.019],[h+length*.72,width*.65,.013],[h+length,.001,.001]],4);
    for(const side of [-1,1])p.tube(accent,[[0,h+.012,side*.015],[0,h+.057,side*.019],[0,h+length*.83,side*.008]],[.008,.006,.001],4);
  };
  if(id===19||id===27){
    haft(.154);
    const d=id===19?.078:.11;
    p.tube(gold,[[-d,.157,0],[-.044,.122,0],[0,.137,0],[.044,.122,0],[d,.157,0]],[.009,.019,.029,.019,.009]);
    blade(.14,id===19?.245:.49,id===19?.04:.058);
  }else if(id===20||id===21||id===22){
    const y=id===20?.49:id===21?.66:.32,w=id===22?.097:.154;
    haft(y+.058);
    if(id===22){
      for(const t of [.143,.163,.183,.203])p.rings(t<.18?banner[0]:trim[0],[[t,.025],[t+.018,.026]],n);
      p.rings(iron,[[y-.036,.029],[y+.037,.029]],8);
      p.tube(iron,[[0,y,0],[-.068,y,0]],[.034,.023]);
      p.oval(iron,[-.068,y,0],[.007,.023,.023]);
      p.oval(gold,[0,y,.029],[.016,.016,.007]);
    }
    if(id===21)p.tube(iron,[[0,y,0],[-.078,y+.007,0],[-.128,y-.035,0],[-.123,y-.115,0]],[.03,.036,.019,0]);
    if(id!==22)p.rings(wood,[[-.43,0],[-.415,.025],[-.11,.023]],n);
    for(const s of id===20?[-1,1]:[1]){
      const arc=[.05,.46,.84,1,.84,.46,.05].map((a,j)=>[y+(j-3)*w*.29,a*w*.39,.028*a,0,s*w*(1-.51*a)]);
      p.rings(iron,arc,8);
      p.tube(silver,arc.map(([h,r,z,_,x])=>[x+s*r,h,0]),[.003,.012,.014,.012,.014,.012,.003]);
      p.tube(bronze,[[0,y,0],[s*w*.6,y,0]],.024);
    }
    if(id===21)blade(y,.18,.048);
  }else if(id===23){
    haft(.54);
    p.rings(iron,[[-.18,0],[-.17,.094],[-.12,.097],[-.1,.078],[.1,.078],[.12,.097],[.17,.094],[.18,0]],8,[0,.46,0],[0,0,Math.PI/2]);
    for(const x of [-.16,-.05,.05,.16])p.rings(gold,[[0,.098],[.014,.098]],8,[x,.46,0],[0,0,Math.PI/2]);
    p.oval(lapis,[0,.46,.077],[.038,.038,.014]);
  }else if(id===24){
    haft(.155);
    p.tube(gold,[[0,.052,0],[.046,.052,0],[.048,.074,0]],[.013,.008,.004]);
  }else if(id===25){
    windlass(p);
  }else if(id===26){
    haft(.68,.017);blade(.65,.206,.038);
    // In the eye rig, crop the tail behind the wrist. Its full length
    // would pass backwards through the camera during the windup.
    if(!fp){
      p.rings(wood,[[-.788,.009],[-.652,.014],[-.111,.017]],n);
      p.rings(iron,[[-.822,0],[-.783,.015],[-.755,.015]],n);
    }
    for(const y of fp?[.536,.563]:[-.692,-.664,.536,.563])
      p.rings(jade,[[y,.02],[y+.019,.02]],n);
    p.tube(trim[0],[[0,.56,0],[.047,.5,0],[.06,.437,0],[.039,.357,.017]],[.016,.014,.009,.001]);
    p.tube(linen,[[0,.56,0],[.013,.49,.024],[.023,.409,.033]],[.01,.011,.001]);
  }else if(id===28){
    haft(.285);
    p.oval(gold,[0,.285,0],[.035,.025,.035]);
  }else if(id===29){
    p.tube(wood,[[0,.044,0],[0,.126,0]],[.046,.029]);
    for(const s of [-1,1]){
      const wing=[[0,0,0],[s*.038,.084,0],[s*.137,.172,0],[s*.195,.19,0]];
      p.tube(wood,wing,[.022,.034,.026,.004]);
      p.tube(sea,wing.map(([x,y])=>[x,y,.016]),[.013,.025,.017,.001]);
      p.tube(gold,wing.map(([x,y])=>[x*.97,y+.007,.022]),[.008,.007,.004,.001]);
    }
  }else if(id===30){
    haft(.226,.016);
    for(let i=0;i<3;i++){
      const ray=(r,y)=>[r*cos(i*TAU/3),y,r*sin(i*TAU/3)];
      p.tube(iron,[[0,.19,0],ray(.056,.25),ray(.122,.228),ray(.113,.135),ray(.058,.161)],[.02,.026,.021,.013,.001]);
      p.tube(silver,[ray(.117,.141),ray(.091,.14),ray(.058,.161)],[.012,.009,.001]);
    }
    p.tube(bronze,Array.from({length:13},(_,j)=>[.032*sin(j*TAU/12),-.156+.034*cos(j*TAU/12),0]),.009);
  }
  if(id===25)return;
  p.oval(gold,[0,.133,.008],[.042,.043,.024]);
  p.oval(accent,[0,.133,.024],[.033,.034,.014]);
}

function pairedGear(palm,hero,fp=false){
  const anchor=group(palm);
  // Separate from the skin's camera masks, just like the main hand.
  anchor.userData.offhand=true;
  let shield,dagger,axe;
  return (id,hidden,block)=>{
    if(shield)shield.visible=false;
    if(dagger)dagger.visible=false;
    if(axe)axe.visible=false;
    anchor.visible=!hidden&&(id===19||id===22||id===27);
    if(!anchor.visible)return;
    if(id===19){
      if(!dagger){const p=new Part(hero);forge(p,id);dagger=p.mesh(anchor,!fp);dagger.userData.leftBlade=true;}
      dagger.visible=true;dagger.rotation.z=fp?.84:.1;
    }else if(id===22){
      if(!axe){const p=new Part(hero);forge(p,id);axe=p.mesh(anchor,!fp);axe.name='Offhand axe';}
      axe.visible=true;
      axe.rotation.y=Math.PI/2;
      axe.scale.setScalar(fp?.91/handScale:1);
    }else if(id===27){
      if(!shield){
        const p=new Part(hero);
        // Give the shield a distinct profile and a grip on the inside.
        p.rings(wood,[[-.027,0],[-.025,.218],[0,.24],[.04,.125],[.053,0]],24);
        p.rings(iron,[[-.029,.205],[-.023,.243],[-.018,.249],[.013,.249],[.024,.208]],24);
        p.rings(gold,[[-.024,.232],[-.02,.249],[-.016,.251],[.014,.251],[.021,.23]],24);
        p.rings(bronze,[[-.012,.252],[.009,.252]],24);
        p.tube(hide,[[0,-.019,-.098],[0,-.085,-.069],[0,-.085,.069],[0,-.019,.098]],.018,8);
        for(const s of [-1,1]){
          p.tube(bronze,[[.063*s,-.026,-.18],[.063*s,-.029,.18]],.009);
        }
        for(let i=0;i<12;i++){
          const a=i*TAU/12;
          p.tube(gold,[[.05*sin(a),.05,.05*cos(a)],[.19*sin(a),.024,.19*cos(a)]],[.013,.003]);
        }
        p.oval(bronze,[0,.052,0],[.073,.047,.073]);
        p.oval(gold,[0,.091,0],[.041,.017,.041]);
        shield=p.mesh(anchor,!fp);
        shield.name='Round shield';
        shield.scale.setScalar(fp?1.14:1.4);
      }
      // Angle the face out over the left forearm at rest, then square it
      // toward incoming blows. Pivot around the grip inside the closed fist.
      shield.visible=true;
      const yaw=fp?.51-.21*block:.81-.45*block;
      shield.rotation.set(fp?-1.84:-1.66,yaw,0,'YXZ');
      shield.position.set(0,.085*shield.scale.y,0).applyQuaternion(shield.quaternion);
    }
  };
}

// Citadel display racks take a single geometry and centre it on the wall.
// Freeze the same moving parts once, without mutating the shared buffers.
function displayGear(p,id){
  const holder=new T.Group(),point=new T.Vector3();
  const rig=weaponRig(holder,id,p.detail,false);
  rig.move(0,0,1,id===28?.5:0);
  holder.updateMatrixWorld(true);
  rig.root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return;
    const {attributes,index}=mesh.geometry,base=p.p.length/3;
    for(let j=0;j<attributes.position.count;j++){
      point.fromBufferAttribute(attributes.position,j).applyMatrix4(mesh.matrixWorld);
      p.p.push(point.x,point.y,point.z);
    }
    for(const c of attributes.color.array)p.c.push(c);
    for(const uv of attributes.uv.array)p.uv.push(uv);
    for(const i of index.array)p.i.push(base+i);
  });
}

export function equip(weapon,hero,rune,charm,fp=false,animated=false) {
  const p=new Part(hero), n=hero?18:8, heavy=weapon>=3;
  if(weapon>=19)forge(p,weapon,fp);
  else if(weapon===6)sunDisc(p);
  else if(weapon===7||weapon===10)energySling(p,weapon===10);
  else if(weapon===8)dawnMaul(p);
  else if(weapon===9)frostOrb(p);
  else if(weapon===11)tidebreaker(p);
  else if(weapon===12)emberSeed(p);
  else if(weapon===13||weapon===16)skySling(p,weapon===16);
  else if(weapon===14)thornScepter(p);
  else if(weapon===15)starfall(p);
  else if(weapon===17)eclipseHammer(p);
  else if(weapon===SPEAR)spear(p);
  else if(weaponSlot(weapon)===0) {
    if(heavy) {
      p.rings(glass,[[.014,.019,.025],[.072,.047,.051],[.113,.039,.058,-.006],
        [.182,.025,.028,-.034],[.237,.001,.001,-.066]],7,zero,zero,0,TAU,.18);
      p.tube(iron,[[0,.074,.049],[-.026,.114,.034],[-.011,.176,-.011],[0,.232,-.062]],[.002,.005,.004,.001]);
    } else {
      riverStone(p,[0,.065,-.008]);
    }
  } else if(weaponSlot(weapon)===1) {
    // Braided cords follow the sling pouch as the view model turns.
    for(const s of [-1,1]) {
      const line=[[s*.008,0,0],[s*.012,.089,-.016],[s*.043,.179,-.032],[s*.091,.259,-.042],[s*.084,.323,-.047]];
      p.tube(heavy?dark:cut,line,heavy?.012:.009);
      if(hero) {
        const twine=[];
        for(let i=0;i<=56;i++) {
          const a=min(3,Math.floor(i/14)), t=i/14-a;
          const [x,y,z]=line[a].map((v,k)=>v+(line[a+1][k]-v)*t);
          twine.push([x+.009*sin(i*1.58),y,z+.009*cos(i*1.58)]);
        }
        p.tube(heavy?gold:linen,twine,.0027,5);
      }
      p.oval(bronze,line[1],[.015,.017,.016]);
      p.oval(gold,line[3],[.015,.017,.016]);
    }

    p.oval(heavy?bronze:hide,[0,.303,-.046],[.101,.035,.075],[.16,0,.045],n);
    p.tube(heavy?gold:cut,[[-.091,.315,-.022],[-.064,.305,.007],[0,.299,.03],[.067,.309,.011],[.093,.32,-.014]],.005);
    p.oval(heavy?iron:bronze,[0,.315,.024],[.022,.022,.01]);
    p.oval(gold,[0,.315,.032],[.014,.014,.006]);
    if(hero) {
      for(let i=-3;i<=3;i++) {
        const x=i*.019;
        p.oval(bronze,[x,.294,.024-.00093*i*i],[.003,.003,.003],zero,5);
      }
      p.tube(heavy?bronze:cut,[[-.067,.286,-.014],[0,.271,-.003],[.067,.292,-.014]],.006);
    }
  } else {
    carvedClub(p,heavy);
  }
  if(!hero)inlay(p,weapon,rune,charm,false);
  if(!animated){
    if(weapon<19&&weaponSlot(weapon)===1)slingCore(p,weapon);
    else if(weapon===24||weapon===25||weapon===28)displayGear(p,weapon);
  }
  const geometry=p.geometry();
  if(!animated&&weapon===24)geometry.rotateY(Math.PI/2);
  return geometry;
}

// Reuse the inexpensive world model for each hand-cast item. A sling
// releases just its core. Never spawn the cords, forks or carrier in flight.
export function castForm(weapon) {
  let geometry;
  if(weapon===24||weapon===25){
    const p=new Part(false);
    fletch(p,weapon===25);
    geometry=p.geometry().translate(0,weapon===24?-.415:-.273,0);
  }else if(weapon===26){
    geometry=equip(weapon,false,0,0);
  }else if(weaponSlot(weapon)===0){
    geometry=equip(weapon,false,0,0);
    const y=weapon===0?.065:weapon===3?.119:weapon===6?.112:weapon===15?.144:mounts[weapon].y;
    geometry.translate(0,-y,weapon===0?.008:weapon===3?.014:0);
  } else {
    const p=new Part(false);
    if(weapon===1||weapon===4)riverStone(p,zero,weapon===4);
    else if(weapon===7)crystal(p,zero,[.076,.08,.074],[lapis,cobalt,shade(0x116cda,7),spark,ice]);
    else if(weapon===13)crystal(p,zero,[.056,.079,.053],[sea,jade,metals[5],foam,ice]);
    else if(weapon===10){
      p.oval(linen,zero,[.06,.06,.06],zero,9);
      for(const angle of [-.49,.57]){
        const orbit=Array.from({length:17},(_,j)=>{
          const a=TAU*j/16;
          return [.069*sin(a)*cos(angle),.069*sin(a)*sin(angle),.069*cos(a)];
        });
        p.tube(sunlight,orbit,.004,4);
      }
    }else if(weapon===16){
      p.oval(amber,zero,[.06,.06,.052],zero,10);
      p.rings(sunGold,[[-.008,.053],[0,.065],[.012,.054]],10,zero,faceZ);
      const ray=(i,r,z=0)=>[r*sin(i*TAU/16),r*cos(i*TAU/16),z];
      for(let k=0;k<16;k++){
        const tip=ray(k,k%2?.083:.1),mid=ray(k,.057,.02);
        p.patch(gold,[ray(k-.45,.052),tip,mid]);p.patch(sunlight,[mid,tip,ray(k+.45,.052)]);
      }
    }else throw Error('No projectile for '+weapon);
    geometry=p.geometry();
  }
  return {geometry,atlas:alloy().map};
}

const wide=weapon=>weapon===8||weapon===11||weapon===17;
const floats=weapon=>weapon===9||weapon===12||weapon===15;
function release(weapon,attack) {
  return weaponSlot(weapon)===0&&attack>.214&&attack<.978;
}

// The world rig and camera rig describe the same path in different spaces.
// Positive side is the actor's right. Both hands reach their farthest point
// as the arc crosses centre. Reuse one set of channels per rig.
function ease(t){
  return t<=0?0:t>=1?1:t*t*(3-2*t);
}
// Draw back briefly, drive forward and pause before recovering. Both rigs
// share the timing. The tip still arrives on the centre line.
function thrustPath(attack){
  const t=1-attack;
  return (1.16*ease((t-.113)/.247)-.16*ease(t/.113))*ease(attack/.58);
}
// Slow, shallow finger flex on its own clock. Footfalls move the arm, never
// the digits. Reserve a closed fist for a deliberate guard or melee strike.
function offhand(time,aim,block,strike,hit,climb,downed,reviving){
  if(climb)return 0;
  const wave=.5+.5*sin(time*1.14-.8);
  const loose=.052+.128*wave*wave+.014*sin(.61*time+.9);
  if(downed||reviving)return loose;
  return blend(blend(loose,.085,aim*.68),1,max(block,strike,.67*hit));
}
// One hand stays planted for a full rung interval. On the return it lifts
// clear, travels two spacings, and curls over the next rung before loading.
const rungStep=(s,phase)=>((phase/Math.PI+(s<0?1:0))%2+2)%2;
const unhook=step=>ease((step-1.125)/.23)*ease((1.875-step)/.23);
const pullClear=step=>ease((step-1)/.175)*ease((2-step)/.175);
const rungLift=step=>RUNG_SPACING*(2*ease((step-1.125)/.75)-step);

// A contact is shared by the view model and the full-body arm solver.
// The last reach ends on the lip of the platform. Never grab an imaginary
// rung above it, even when a player pauses to look around at the top.
function rungTarget(arm,phase,ladder){
  const s=arm.s,step=rungStep(s,phase);
  let lift=rungLift(step),out=RUNG_OUT,locked=false;
  if(ladder){
    const first=ladder.base+FIRST_RUNG;
    const last=first+RUNG_SPACING*Math.floor((ladder.h-.075-first)/RUNG_SPACING);
    const foot=first+RUNG_SPACING*phase/Math.PI;
    const row=foot+5*RUNG_SPACING+lift;
    if(row>last){
      const edge=ease((row-last)/RUNG_SPACING);
      lift=blend(last,ladder.h-RUNG_HEIGHT/2,edge)-foot-5*RUNG_SPACING;
      out*=1-edge;
      const source=row-2*RUNG_SPACING*ease((step-1.125)/.75);
      locked=source>last+.001;
    }
  }
  const release=locked?0:unhook(step);
  arm.wrap=1-release;
  arm.rungX=s*(.146+.016*release);
  arm.rungY=5*RUNG_SPACING+lift+RUNG_HEIGHT/2-PAD_RISE+.028*release;
  arm.rungZ=out+RUNG_DEPTH/2+PALM_GAP+(locked?0:.076*pullClear(step));
  arm.rungAngles.set(Math.PI/2-.23*release,s*.08*release,s*(Math.PI/2-.14*release));
}
function poseFingers(arms,holding,rightClosed,curl,rungs,phase,ladder){
  for(const arm of arms){
    if(rungs)rungTarget(arm,phase,ladder);
    arm.grip(arm.s>0?rightClosed:holding,holding?1:arm.s>0?0:curl,rungs?arm.wrap*rungs:0);
  }
}
// One half cycle per rung, driven by distance so hands stay put on a pause.
const onRungs=(progress,phase)=>Number.isFinite(phase)?ease(progress/.095)*ease((LADDER_LIP-progress)/.14):0;
// Blend the last alternating ladder strokes into the final ledge press.
function overLedge(progress,phase){
  return Number.isFinite(phase)
    ? .22*ease(progress/.095)+.78*ease((progress-(LADDER_LIP-.14))/(1-LADDER_LIP+.14))
    : progress;
}
// Low vaults get a downward plant. Guests without lip data use the full pull.
const lowLedge=c=>Number.isFinite(c?.fromY)&&!c.ladder?ease((2.1-c.y+c.fromY)/1.32):0;
function swingPath(path,attack,swing,weapon){
  if(!attack)return 0;
  const t=1-attack, back=swing===1, overhead=swing===2;
  const wind=back?.23:.16;
  // Accelerate through centre without moving the contact instant.
  const sweep=1-2*ease((t-wind)/(.55-wind));
  const across=sweep*(1+.435*(1-sweep*sweep));
  path.side=overhead?0:back?-across:across;
  path.high=overhead?across:path.side*(back?.40:.83);
  path.reach=1-across*across;
  // Vary arc width and follow-through while retaining the impact beat.
  if(weapon===2){path.high*=.54;path.side*=.79;}
  if(weapon===8&&!overhead){path.side*=1.15;path.high*=.32;}
  if(weapon===11){path.high=.52*across*cos(t*5.6);path.side*=.86;}
  if(weapon===14){path.side*=.26;path.high*=.43;path.reach*=1.18;}
  if(weapon===17){path.side*=.52;path.high=across*1.12;}
  return ease(t/wind)*ease(attack/.45);
}
const blend=(a,b,t)=>a+(b-a)*t;

// Close-ups reuse the full-detail base model across all jewel combinations.
// Remote fighters share single-draw geometry, keyed by visible selections only.
const bases=[], ornaments=[], remotes=[], medals=[], halos=[];
const hammerModels=[];
const handScale=1.10;
const relicColors=[0x84ebff,0xff803e,0xe9b768,0xc079ff,0x90f8ff,0xdab9ff,0xffdf68,0x78ffe0];
function medal(weapon,level) {
  const family=weaponSlot(weapon),mount=mounts[weapon];
  const p=new Part(true), y=[.065,.315,.398][family], r=[.08,.098,.124][family];
  const indigo=shade(0x5442bc,2);
  if(mount) {
    // Rank jewels sit along the lower edge of the rune medallion. Avoid
    // passing a circular armband through a flat disc or two separate cores.
    const point=a=>[sin(a)*mount.size*1.14,mount.y-cos(a)*mount.size*1.14,mount.depth+.007];
    const rail=Array.from({length:11},(_,j)=>point((j-5)*.17));
    p.tube(gold,rail,.0026,5);
    for(let j=0;j<min(level,3);j++) {
      const pos=point((j-(min(level,3)-1)*.5)*.62);
      p.oval(gold,pos,[.0055,.0055,.003],zero,8);
      p.oval(level>=3?ice:indigo,[pos[0],pos[1],pos[2]+.002],[.0038,.0038,.003],zero,8);
    }
    return p.geometry();
  }
  if(level) p.rings(indigo,[[y-.021,r],[y+.021,r]],20);
  if(level>=2) for(let i=0;i<12;i++) {
    const at=(j,h)=>[(r+.003)*sin((i+j)*TAU/12),y+h,(r+.003)*cos((i+j)*TAU/12)];
    p.tube(gold,[at(0,.017),at(.5,-.013),at(1,.017)],.003);
  }
  if(level>=3) {
    p.tube(gold,[[r, y,0],[r+.016,y-.016,0],[r+.022,y-.053,0]],.004);
    p.oval(gold,[r+.022,y-.067,0],[.023,.032,.01]);
    p.oval(shade(0x69cbc7,7),[r+.022,y-.066,0],[.016,.024,.013]);
  }
  return p.geometry();
}
function inventory(palm,hero,fp,off) {
  const pivot=group(palm);
  pivot.userData.inventory=true;
  let current=-1, currentKit=-1, hammer=false, item, jewels, award, spirit, aura, pulse;
  return (weapon,attack,time,dead,kit,mastery=0,relic=-1,hidden=false,sunbreak=false,action) => {
    const grip=weapon===24?off:palm;
    if(pivot.parent!==grip)grip.add(pivot);
    pivot.visible=!hidden&&!action.hide;
    if(weapon!==current || kit!==currentKit || hammer!==sunbreak) {
      hammer=sunbreak;
      const {rune,charm}=attachments(kit,weapon);
      const key=weapon*16+rune*4+charm;
      const geometry=hammer ? hammerModels[+hero]??=sunbreakHammer(hero)
        : hero ? bases[weapon===26&&fp?'viewJavelin':weapon]??=equip(weapon,true,0,0,fp,true)
        : remotes[key]??=equip(weapon,false,rune,charm,false,true);
      if(!item) {
        item=new T.Mesh(geometry,alloy());
        item.castShadow=item.receiveShadow=!fp;
        pivot.add(item);
      } else item.geometry=geometry;
      if(hero && (rune||charm)) {
        // Interleave world and first-person keys. Fixed offsets overlap as
        // soon as the catalogue grows beyond the original six entries.
        const style=2*key+Number(fp);
        if(!ornaments[style]) {
          const p=new Part(true);
          inlay(p,weapon,rune,charm,fp);
          ornaments[style]=p.geometry();
        }
        if(!jewels) {
          jewels=new T.Mesh(ornaments[style],alloy());
          item.add(jewels);
        } else jewels.geometry=ornaments[style];
        jewels.visible=true;
      } else if(jewels) jewels.visible=false;
      if(aura)aura.visible=false;
      if(hero&&(weapon===6||weapon===7||floats(weapon))) {
        const geo=halos[weapon]??=halo(weapon);
        if(!aura) {aura=new T.Mesh(geo,alloy());item.add(aura);}
        aura.geometry=geo;
        aura.visible=true;
        aura.position.y=weapon===6?.112:weapon===7?.302:mounts[weapon].y;
      }
      current=weapon;
      currentKit=kit;
    }
    const family=weaponSlot(weapon),lance=weapon===SPEAR;
    if(fp)pivot.scale.setScalar(lance?1:1/handScale);
    // Transfer the next stone into the fingers at the bottom of the reach.
    // Its full silhouette should emerge with the hand, never pop into view.
    item.visible=weapon>=19||family!==0||!action.emptyCast;
    const hit=sin(Math.PI*attack),orb=floats(weapon),disc=weapon===6;
    const yaw=lance?(fp?-.91-gripTwist:Math.PI):hammer||mounts[weapon]?(fp?-.68:hero?-2.47:-Math.PI):fp&&(weapon===2||weapon===5)?-.31:0;
    item.rotation.y=yaw+(orb?.21*sin(time*1.8):wide(weapon)?.31*hit:0);
    item.position.y=orb?.014+.011*sin(time*2.9):0;
    item.scale.setScalar(1);
    // The shaft stays fixed to the driving hand. Keep grip spacing constant
    // in camera space even when portrait framing scales the gloves down.
    if(fp&&weapon>=19)item.scale.setScalar(viewSize(weapon));
    if(lance)item.scale.y=fp?viewLength/palm.scale.y:hero?.58:1;
    if(aura?.visible) {
      aura.rotation.set(orb?.18*sin(time*2):0,disc?0:time*(orb?1.3:5.4),disc?time*.73:0);
      aura.scale.setScalar(weapon===7?1+.056*sin(time*20):1);
    }
    if(hero) {
      const level=min(5,max(0,Math.floor(mastery/5)));
      if(award)award.visible=level>0&&!hammer;
      if(level&&!hammer) {
        const key=weapon*4+min(level,3), geo=medals[key]??=medal(weapon,level);
        if(!award) {award=new T.Mesh(geo,alloy());item.add(award);}
        award.geometry=geo;
      }
      if(spirit)spirit.visible=false;
      if(level>=4||relicColors[relic]){
        if(!spirit) {
          spirit=group(item);
          const geo=new T.OctahedronGeometry(.009),mat=new T.MeshBasicMaterial();
          for(let i=0;i<9;i++) spirit.add(new T.Mesh(geo,mat));
        }
        spirit.visible=true;
        spirit.rotation.y=1.8*time;
        spirit.children[0].material.color.set(relicColors[relic]??(level===5?0xffda80:0x84e7ff));
        spirit.children.forEach((m,i)=>{
          m.visible=level===5||i<5;
          const a=TAU*i/(level===5?9:5),r=wide(weapon)?.181:family===2?.158:.117;
          const h=lance?2.345:orb?.222:wide(weapon)?.441:disc?.184:[.119,.39,.54][family];
          m.position.set(r*sin(a),h+.023*sin(5*time+i*3),r*cos(a));
          m.scale.set(.65,1.2+.7*sin(i+time*4),.65);
        });
      }
    }
    const sling=family===1;
    pivot.rotation.x=lance?0:sling ? -.25+.11*sin(3*time)+action.spin
      : hammer||wide(weapon)?-.165:disc?-.086+.08*sin(time*1.4):-.12;
    pivot.rotation.y=0;
    pivot.rotation.z=lance?0:.03*sin(2*time)+dead+(weapon===10?.068*sin(3*time):0);
    pivot.position.y=weapon===25?.046*(fp?1/handScale:1):0;
    if(weapon>=19){
      pivot.rotation.set(weapon===25?-Math.PI/2:0,0,0);
      if(weapon===24||weapon===25||weapon===28)item.rotation.y=0;
      // The forged cutting edge is +X. Rotate around the haft to strike
      // along -Z in both hands. Thrown copies keep their local spin axes.
      if(weapon===20||weapon===21||weapon===22)item.rotation.y=Math.PI/2;
    }
    driveGear(item,weapon,hero,fp,time,action.pull,action.reload,attack,aura);
    // A short green pulse follows a successful heal. Eclipse darkens as
    // health drops and gains a violet rim below the damage threshold.
    if(pulse)pulse.visible=false;
    if(weapon===17&&action.vitality<.5||weapon===14&&action.restore>0){
      if(!pulse){
        pulse=new T.Mesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({
          transparent:true,depthWrite:false,toneMapped:false,wireframe:true
        }));
        item.add(pulse);
      }
      const dark=weapon===17;
      pulse.visible=true;
      pulse.material.color.set(dark?0x7219e1:0x54ffc0);
      pulse.material.opacity=dark?.34+.46*(1-action.vitality*2):.87*action.restore;
      pulse.position.y=dark?.345:.365;
      pulse.rotation.set(time*1.8,time*3,0);
      pulse.scale.setScalar(dark?.119+.013*sin(time*8):.094+.089*(1-action.restore));
    }
  };
}

// Item buffers come from the global kit cache. All rig buffers belong to the model.
export function retireModel(model) {
  model.root.removeFromParent();
  model.root.traverse(o=>{
    if(o.isMesh){
      for(let n=o.parent;n;n=n.parent) if(n.userData.inventory&&o.material===material)return;
      if(o.isSkinnedMesh)o.skeleton.dispose();
      o.geometry.dispose();
      if(o.material!==material)o.material.dispose();
    }
  });
}

// A rigidly weighted mesh follows the same animated bones at distance.
// Keep the equipped item separate so a draw, throw or swap never rebuilds
// the body. The same skin also supplies the small reflected silhouettes.
function distantWarrior(root,team,skin,armor,index,build,joints) {
  const p=new Part(false),{metal,rim}=finish(armor),n=7;
  p.reduced=true;
  const {head,chest,hips,strides,reach}=joints;
  const bones=[],indices=[],weights=[],point=new T.Vector3();
  root.updateMatrixWorld(true);
  function bind(joint,fn,wide=1){
    const start=p.p.length,slot=bones.length;
    bones.push(joint);fn();
    for(let i=start;i<p.p.length;i+=3){
      point.set(p.p[i]*wide,p.p[i+1],p.p[i+2]).applyMatrix4(joint.matrixWorld);
      point.toArray(p.p,i);
      indices.push(slot,0,0,0);weights.push(1,0,0,0);
    }
  }
  bind(head,()=>{
    const enclosed=!!armor||index===2;
    sculptFace(p,skin,index,armor,banner[team]);
    if(enclosed)helmet(p,armor,index,finish(armor),banner[team],true);
  });
  let firstFold;
  bind(chest,()=>{
    p.rings(skin,[[.433,.086,.088],[.68,.075,.088,-.03]],n);
    breastplate(p,armor,team,finish(armor),true);
    p.rings(banner[team],[[.43,.239,.159],[.469,.255,.163],
      [.534,.147,.144,-.014],[.578,.118,.11,-.021]],10);
  },build);
  bind(chest,()=>{
    firstFold=p.p.length;
    capeCloth(p,banner[team],hem[team],gold);
  });
  const hemJoint=group(chest);
  // Blend the hanging edge between the shoulder and a second bone
  // driven by the full cape's wind channels. It never sticks out at rest.
  for(let i=firstFold;i<p.p.length;i+=3){
    const t=max(0,min(1,1.389-p.p[i+1])),k=i/3*4;
    indices[k+1]=bones.length;
    weights[k+1]=t;weights[k]=1-t;
  }
  bones.push(hemJoint);
  hemJoint.updateMatrixWorld();
  bind(hips,()=>tassets(p,armor,team,metal,hem[team],build),build);
  for(const {s,hip,knee,ankle} of strides){
    bind(hip,()=>{
      p.rings(skin,[[-.5,.058,.065],[-.425,.101,.11],
        [-.244,.13,.14],[-.035,.119,.113]],n);
    });
    bind(knee,()=>{
      p.rings(skin,[[-.116,.082,.09],[-.027,.096,.105,-.006],[.045,.069,.082,-.011]],n);
      p.rings(hide,[[-.382,.074,.088],[-.163,.104,.112,.028],[-.084,.109,.113]],n);
      greave(p,armor,s,finish(armor),hide,team);
    });
    bind(ankle,()=>{
      p.rings(hide,[[-.107,0,0,-.06],[-.1,.091,.161,-.061],
        [-.036,.088,.162,-.058],[.061,.057,.066]],n);
      p.rings(rim,[[-.026,.086,.13,-.051],[-.006,.077,.121,-.043]],n);
    });
  }
  for(const {s,upper,lower,palm} of reach){
    bind(upper,()=>{
      p.rings(skin,[[-.35,.051],[-.25,.075],[-.157,.083],[-.02,.081]],n);
      p.rings(banner[team],[[-.204,.081,.096],[-.16,.083,.095]],n);
      shoulder(p,armor,s,finish(armor),hem[team],team);
    },build);
    bind(lower,()=>{
      p.rings(skin,[[-.34,.042],[-.099,.081],[-.002,.055]],n);
      vambrace(p,armor,s,banner[team],finish(armor),false,team);
    },build);
    bind(palm,()=>{
      p.oval(skin,[0,0,.013],[.054,.063,.076],zero,7);
      p.tube(skin,[[-s*.028,.045,.048],[-s*.057,.048,.014],[-s*.063,.039,-.012]],[.021,.018,.014],5);
      if(s<0)p.rings(skin,[[-.131,.015,.038],[-.105,.019,.05],[-.029,.032,.059]],6,zero,[Math.PI/2,0,0]);
    });
  }
  const geometry=p.geometry();
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const mesh=new T.SkinnedMesh(geometry,alloy());
  mesh.bind(new T.Skeleton(bones));
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.75);
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.name='Distant';
  mesh.followCloth=(lift,fold)=>hemJoint.position.set(.144*fold,.482*lift,.631*lift);
  mesh.visible=false;
  root.add(mesh);
  return mesh;
}

// Work in chest space so a moving torso, a crouch or a steep aim cannot
// separate the two hands from the same shaft. All temporaries are per rig.
function armTargets(arms,hips,chest,hero) {
  const down=new T.Vector3(0,-1,0), across=new T.Vector3(), pole=new T.Vector3();
  const rear=new T.Vector3(),axis=new T.Vector3(),tip=new T.Vector3(),line=new T.Vector3();
  const fore=new T.Vector3(),elbow=new T.Vector3(),side=new T.Vector3(),back=new T.Vector3();
  const local=new T.Quaternion(),bone=new T.Quaternion(),basis=new T.Matrix4();
  const a=.318,b=.305,heel=.077;
  for(const arm of arms){
    arm.wristOffset=new T.Vector3();
    arm.orientation=new T.Quaternion();
  }
  const target=new T.Quaternion(),offset=new T.Vector3();
  function spear(thrust,pitch,aim,guard,breath,weight=1){
    local.copy(hips.quaternion).multiply(chest.quaternion).invert();
    if(hero){
      rear.set(.24,-.39,-.305);
      axis.set(-.47,.88,-.06).normalize();
    }else{
      const elevation=pitch+blend(.145-.065*aim+.012*breath,.041,thrust);
      axis.set(-.078, sin(elevation),-cos(elevation)).normalize();
      axis.lerp(across.set(-.775,.62,-.12),guard).normalize();
      rear.set(.315-.086*thrust,-.268+.045*aim+.154*thrust,-.035)
        .addScaledVector(axis,.335*thrust).lerp(across.set(.24,-.23,-.345),guard);
    }
    rear.applyQuaternion(local);
    rear.y+=.39;
    axis.applyQuaternion(local);
    const spacing=hero?.33:blend(.52,.31,thrust);
    // The forearm ends at the heel of the glove, offset from the shaft.
    // +Y runs through the closed fist and +Z points toward the wrist.
    for(const {s,upper,wristOffset,orientation} of arms){
      back.set(s*.93,s>0&&!hero?-.18:-.79,.14).applyQuaternion(local);
      side.crossVectors(axis,back).normalize();
      back.crossVectors(side,axis);
      orientation.setFromRotationMatrix(basis.makeBasis(side,axis,back));
      wristOffset.copy(back).multiplyScalar(heel).addScaledVector(axis,s<0?spacing+.013:-.035);
      // Move the whole grip instead of stretching the arm at steep pitches.
      line.copy(rear).add(wristOffset).sub(upper.position);
      const d=line.length();
      if(d>a+b-.004)rear.addScaledVector(line,(a+b-.004-d)/d);
    }
    for(const arm of arms){
      tip.copy(rear).add(arm.wristOffset).sub(arm.upper.position);
      offset.set(0,arm.s<0?-.013:.035,-heel);
      solve(arm,weight);
    }
  }
  function ladder(weight){
    local.copy(hips.quaternion).multiply(chest.quaternion).invert();
    const origin=rear.copy(chest.position).applyQuaternion(hips.quaternion).add(hips.position);
    for(const arm of arms){
      const {s,rungX,rungY,rungZ,rungAngles,orientation}=arm;
      orientation.setFromEuler(rungAngles).premultiply(local);
      tip.set(rungX+.045*s,rungY,rungZ-.56).sub(origin).applyQuaternion(local);
      tip.sub(arm.upper.position).add(offset.set(0,0,heel).applyQuaternion(orientation));
      offset.set(0,0,-heel);
      solve(arm,weight*ease((rungY-.61)/.32));
    }
  }
  function solve({s,upper,lower,palm,orientation},weight,combat=false,overhand=0){
    const d=max(.0001,tip.length());
    line.copy(tip).normalize();
    // The bend plane belongs to the ribcage. Rotating the pole with aim
    // can carry it through the reach axis and flip the elbow 180 degrees.
    const along=(a*a-b*b+d*d)/(2*d);
    if(combat){
      // Down projected onto the elbow circle, plus a lateral component
      // which stays on this shoulder's side throughout a cross-body cut.
      const h=Math.hypot(line.x,line.z);
      const spread=s*(.69+.43*max(0,-s*line.x));
      pole.set(line.x*line.y-line.z*spread,-h*h,line.z*line.y+line.x*spread).normalize();
      if(overhand){
        // The throwing hand can travel behind the ear. The elbow stays
        // outside the shoulder as the wrist passes directly above it.
        side.set(s,-.38,.32);
        side.addScaledVector(line,-side.dot(line)).normalize();
        pole.lerp(side,overhand).normalize();
      }
    }else{
      pole.set(s*.83,-1,.37).applyQuaternion(local);
      pole.addScaledVector(line,-pole.dot(line)).normalize();
    }
    elbow.copy(line).multiplyScalar(along).addScaledVector(pole,Math.sqrt(max(0,a*a-along*along)));
    fore.subVectors(tip,elbow).normalize();
    target.setFromUnitVectors(down,elbow.normalize());
    upper.quaternion.slerp(target,weight);
    bone.setFromUnitVectors(down,fore);
    lower.quaternion.slerp(target.invert().multiply(bone),weight);
    target.copy(bone).invert().multiply(orientation);
    palm.quaternion.slerp(target,weight);
    offset.applyQuaternion(target);
    offset.y-=b;
    palm.position.lerp(offset,weight);
  }
  function weaponPose(action,pitch,simplified,weapon){
    if(!action.right.weight&&!action.left.weight)return;
    local.copy(hips.quaternion).multiply(chest.quaternion).invert();
    target.setFromAxisAngle(across.set(1,0,0),pitch);
    local.multiply(target);
    for(const arm of arms){
      const h=arm.s>0?action.right:action.left;
      if(!h.weight)continue;
      if(!simplified)arm.grip(h.closed,h.curl);
      arm.orientation.copy(local).multiply(h.quaternion);
      tip.copy(h.position).applyQuaternion(local);
      tip.y+=.391;
      tip.sub(arm.upper.position).add(offset.set(0,0,heel).applyQuaternion(arm.orientation));
      // A wrist crossing the sternum must pass in front of the cuirass.
      // Leave a small horizontal bend even with a vertical aim so the
      // pole remains defined. Maintain the physical upper/lower lengths.
      const inset=ease((.085-arm.s*tip.x)/.185);
      // The farther a wrist cuts across the body, the more forward
      // clearance the elbow needs. Limit the reach after this correction.
      const cross=weaponSlot(weapon)===2?ease((-arm.s*tip.x-.24)/.34):0;
      const front=.094+.144*inset*ease((.255-tip.y)/.20)+.285*cross;
      const overhand=(weapon===26||weapon===22||weapon===30)?
        ease((h.position.y+.04)/.19)*ease((arm.s*h.position.x-.105)/.115):0;
      tip.z=blend(min(-front,tip.z),tip.z,overhand);
      tip.clampLength(.125,a+b-.005);
      offset.set(0,0,-heel);
      solve(arm,h.weight,true,overhand);
    }
  }
  return {spear,ladder,weaponPose};
}

export function createWarrior(team,index,hero=false,armor=0) {
  index=index&3;
  if(!Number.isInteger(armor)||!metals[armor])armor=0;
  const skin=skins[[0,1,3,4][index]], metal=metals[armor]??metals[0];
  const root=group(), rig=group(root), hips=group(rig,0,.94,0), chest=group(hips), head=group(chest,0,.761,-.034);
  const build=[1.235,1.14,1.21,1.12][index];
  if(index===3){
    head.position.y=.738;
    head.position.z=-.025;
  }
  const skirt=body(chest,hips,team,hero,skin,metal,armor,build);
  const face=crown(head,team,index,hero,skin,armor);
  head.scale.setScalar(index===3?.99:1.105);
  const strides=[-1,1].map(s=>legs(hips,s,skin,hero,team,metal,build,armor));
  const reach=[-1,1].map(s=>arms(chest,s,skin,hero,team,armor,build));
  const cloak=mantleCape(chest,new Part(hero),banner[team],hem[team],shade(0xffca56,2));
  const item=inventory(reach[1].palm,hero,false,reach[0].palm), pair=pairedGear(reach[0].palm,hero),path={};
  const motion=createWeaponMotion(false,bowPoint,crossPoint);
  const targets=armTargets(reach,hips,chest,hero);
  const distant=hero?null:distantWarrior(root,team,skin,armor,index,build,{head,chest,hips,strides,reach});
  // Mask detailed parts only on a distance transition. The inventory
  // remains attached to the moving wrist on both sides of the switch.
  let previousMask=0;
  function detail(group,mask){
    for(const node of group.children){
      if(node.userData.inventory||node.userData.offhand)continue;
      if(node.isMesh){
        node.visible=!!mask;
        node.layers.mask=mask;
      }else detail(node,mask);
    }
  }
  // A split screen can see this same rig in several panels. The renderer
  // owns the character's stride clock. Wardrobe poses retain a local clock.
  const stepLift=[0,0];
  let phase=index*2.5, pace=0, low=0, block=0,airborne=0,prone=0;
  function update(state,dt=.016) {
    let {time=0,speed=0,weapon=0,kit=0,attack=0,swing=0,dead=0,pitch=0,aim=0,
    crouch,slide,climb,climbProgress=0,ladderPhase,air,verticalSpeed=0,landing,guard,downed,reviving,win,mastery,relic,feet,far,farPanels=0,reaction,sunbreak,charge=0,cooldown=0,
    gaitPhase,gaitWeight,glide=slide?1:0,landDip=landing?1:0,strideForward=1,strideSide=0}=state;
    pace+=(speed-pace)*(1-Math.exp(-16*dt));
    low+=((downed?1.3:blend(crouch||reviving?1:0,1.3,glide))-low)*(1-Math.exp(-16*dt));
    prone+=((downed?1:0)-prone)*(1-Math.exp(-15*dt));
    if(climb||dead)prone=0;
    block+=(Number(guard>0)-block)*(1-Math.exp(-28*dt));
    if(face.morphTargetInfluences){
      const cry=sin(Math.PI*attack);
      face.morphTargetInfluences[0]=min(1,cry*1.38+abs(reaction?.weight||0)+(win?.78:0));
      const blink=(time+index*.82)%3.73;
      face.morphTargetInfluences[1]=blink<.108?sin(Math.PI*blink/.108):0;
      const recoil=abs(reaction?.weight||0);
      const sweep=pace*.55+cry*.4+(air?.24:0);
      face.morphTargetInfluences[2]=min(1,block*.57+aim*.37+cry*.96+recoil*.88);
      face.morphTargetInfluences[3]=min(1,.085+.042*sin(time*2.3)+sweep*(.76+.24*sin(phase*2)));
    }
    phase=gaitPhase??(phase+dt*(5+7*pace));
    // One pose serves every player. A mixed view keeps both meshes live,
    // with mutually exclusive camera layers. Reactions use the full rig.
    const allowFar=distant&&!reaction&&!climb&&!downed&&!dead&&!reviving;
    const mask=allowFar?(far?1:farPanels):0;
    const simplified=mask===1;
    if(distant&&mask!==previousMask){
      previousMask=mask;
      distant.visible=!!mask;
      distant.layers.mask=mask||1;
      const allPanels=0b11110;
      detail(rig,simplified?0:mask?allPanels&~mask:1);
    }
    const melee=weaponSlot(weapon)===2,lance=weapon===SPEAR;
    if(melee&&(climb||downed||reviving||win))attack=0;
    const strike=melee&&!lance&&state.strikeStyle!=='throw'?swingPath(path,attack,swing,weapon)*(1-block)*(1-dead):0;
    const thrust=lance?thrustPath(attack)*(1-block)*(1-dead):0;
    const rungs=climb?onRungs(climbProgress,ladderPhase):0;
    const cycle=rungs?cos(ladderPhase):0;
    const ledge=climb?overLedge(climbProgress,ladderPhase):0;
    const lowWall=lowLedge(climb);
    const lift=ease(ledge/.20)*ease((1-ledge)/.26);
    const press=ease((ledge-.19)/(LEDGE_LIP-.19));
    const tuck=ease((ledge-.23)/.37)*ease((1-ledge)/.36)*(1-rungs);
    // Keep the leading knee opposed to the striking arm. Ease into the
    // tuck at takeoff and extend the landing foot as the character falls.
    airborne+=((air?1:0)-airborne)*(1-Math.exp(-26*dt));
    if(climb||downed||dead||reviving)airborne=0;
    const jump=airborne;
    const peak=1-ease((-verticalSpeed-1.1)/5.1);
    const bound=jump*(.32+.68*pace)*(.54+.46*peak);
    const run=(gaitWeight??(pace*(air||slide?.15:1)))*(1-dead);
    // Keep the same supporting foot through a reversal. Only the horizontal
    // reach changes direction. Shorten backward steps and lead with the hips.
    const travel=sin(phase)*run;
    const stride=travel*strideForward*(strideForward<0?.76:1);
    const side=strideSide*run*(1-jump)*(1-rungs)*(1-tuck)*(1-prone);
    const outward=side*sin(phase);
    const lean=side*(1-strike)*(1-thrust)*(1-block)*(lance?0:1);
    const tread=1-Math.exp(-29*dt);
    const breath=sin(2.1*time+index*1.31), hit=melee?0:sin(attack*Math.PI);
    const fall=dead*dead*(3-2*dead);
    rig.rotation.x=fall*1.55-.94*prone;
    rig.position.y=.21*fall;
    hips.position.y=.913-.046*run+.032*run*abs(cos(phase))+.006*breath-.366*low-.13*lift-.06*landDip;
    const ready=(1-run)*(1-strike)*(lance?0:1)*(1-jump)*(1-tuck)*(1-rungs)*(1-dead);
    hips.rotation.y=.155*stride-.24*ready;
    chest.rotation.x=.027*pitch-.15*run-.11*hit+.014*breath-.24*low-.24*lift-.19*block-(reviving?.38:0);
    chest.rotation.y=-.32*stride+.41*hit-.1*aim+.37*ready;
    chest.position.y=.012*breath*(1-rungs);
    head.rotation.x=.58*pitch+.107*run+.015*breath+.25*low+.19*lift-.049-.064*strike;
    head.rotation.y=.16*stride-.24*hit+(hero?.15*sin(time*.7):0)-.13*ready;
    if(rungs){
      hips.position.y=blend(hips.position.y,.865+.017*cycle*cycle,rungs);
      hips.rotation.y=blend(hips.rotation.y,.05*cycle,rungs);
      chest.rotation.x=blend(chest.rotation.x,-.11,rungs);
      chest.rotation.y=blend(chest.rotation.y,-.1*cycle,rungs);
    }
    const holding=lance&&!climb&&!reviving&&!downed&&!win;
    const carry=holding?1:lance&&climb?1-lift:0;
    if(!simplified){
      const curl=offhand(time,aim,block,strike,hit,climb,downed,reviving);
      poseFingers(reach,holding,!climb&&!release(weapon,attack),curl,rungs,ladderPhase,climb?.ladder);
    }
    chest.position.z=-(hero?0:.14*thrust)-.093*tuck;
    chest.rotation.x-=.25*tuck;
    chest.rotation.z=.083*tuck-.068*lean;
    if(carry&&!hero){
      chest.rotation.x=blend(chest.rotation.x,-.39-.075*low,thrust);
      const turn=blend(-.73+.045*stride,-.98,thrust)*(1-block);
      chest.rotation.y=blend(chest.rotation.y,turn-hips.rotation.y,carry);
      head.rotation.y=blend(head.rotation.y,-turn,carry);
    }
    if(strike){
      const twist=strike*(-.015-.89*path.side);
      chest.position.z-=.085*strike*path.reach;
      chest.rotation.x+=strike*(.22*path.high-.12*path.reach);
      chest.rotation.y+=twist;
      chest.rotation.z+=.115*strike*path.side;
      head.rotation.y-=.78*twist;
    }
    head.rotation.z=-.087*bound+.045*lean;
    if(bound){
      chest.rotation.x-=bound*(.39+.17*strike);
      chest.rotation.z+=.13*bound;
      chest.position.z-=.063*bound;
      head.rotation.x+=.285*bound;
    }
    const wind=cloak(time+index*.7,pace,jump,strike,stride);
    distant?.followCloth(wind[0],wind[1]);
    for(const {s,hip,knee} of strides) {
      const i=s===1?1:0;
      // Filter each floor probe separately so passing a stair edge never
      // unlocks both ankles at once. No stale offset survives a climb.
      if(climb||air||downed||dead)stepLift[i]=0;
      else stepLift[i]+=((feet?.[i]||0)-stepLift[i])*tread;
      const step=stepLift[i];
      hip.rotation.z=s*(.121+.045*run+.048*ready+outward*(outward<0?.10:.24));
      hip.rotation.x=.155+s*(.055+.107*ready)+s*.77*stride+.19*run+.98*low+(.68+.34*s)*(lift+jump)+step;
      knee.rotation.x=-.238-.096*ready-run*(.26+max(0,s*cos(phase))*.89)-low*blend(1.53,.23,glide)-.89*(lift+jump)-1.6*step;
      if(jump){
        const drive=s<0;
        hip.rotation.x=blend(hip.rotation.x,drive?.36+1.07*peak+.086*pace:.04-.38*pace*peak,jump);
        hip.rotation.z+=jump*(drive?.265:.17)*(.4+.6*pace);
        knee.rotation.x=blend(knee.rotation.x,drive?-.35-.68*peak:-.4-.91*peak,jump);
      }
      hip.rotation.x+=tuck*(s>0?.87:-.29);
      knee.rotation.x-=tuck*(s>0?.64:.15);
      if(rungs){
        hip.rotation.x=blend(hip.rotation.x,1-.37*s*cycle,rungs);
        knee.rotation.x=blend(knee.rotation.x,-1.3+.6*s*cycle,rungs);
      }
    }
    for(const {s,hip,plant} of strides){
      const a=max(0,min(1.51,hip.rotation.x-.078)),j=s>0?2:0;
      skirt.morphTargetInfluences[j]=sin(a);
      skirt.morphTargetInfluences[j+1]=1-cos(a);
      const lift=climb?1:max(jump,prone,ease(stepLift[s===1?1:0]/.46),max(0,s*cos(phase))*run);
      const toe=s<0?blend(run+lift,run-.76*jump*peak,jump):run+lift;
      plant((1-lift)*(1-dead),toe);
    }
    if(holding)targets.spear(thrust,pitch,aim,block,breath);
    else for(const {s,upper,lower,palm} of reach) {
      // Reset all three axes after leaving the two-handed pose.
      upper.rotation.y=lower.rotation.y=palm.rotation.y=0;
      palm.position.set(0,-.353,0);
      const right=s===1;
      upper.rotation.order='ZXY';
      upper.rotation.x=.05-s*.46*stride+(right?-.03:.184)*ready+(right?(.04+.56*aim+.65*hit+.35*pitch):.12+.24*aim-.14*hit);
      upper.rotation.z=s*(.148+.045*ready+.03*breath+.095*run+(right?.13*hit:.073));
      lower.rotation.x=(right?(hero?1.395:1.17):.715)+.224*ready+.22*run+.07*breath+(right?.28*hit-.21*aim:0);
      lower.rotation.z=-s*(.06+.24*aim+.48*hit);
      palm.rotation.x=-lower.rotation.x-upper.rotation.x+(right?-.38*aim-1.11*hit:-.18);
      palm.rotation.z=s*(right?-.07-.29*ready:-.22);
      if(right&&release(weapon,attack)){
        palm.rotation.x=-1.57-.23*hit;
        palm.rotation.z=1.12+.26*hit;
      }else if(right&&mounts[weapon]) {
        // Shift the presenting arm outside the torso on the broad maul,
        // and follow through across the chest on disc throws.
        upper.rotation.z+=wide(weapon)?.11:weapon===6?.23*hit:0;
        lower.rotation.x+=wide(weapon)?-.16*hit:floats(weapon)?.046*cos(time*2.9):0;
        palm.rotation.z+=weapon===6?-.46*hit:weapon===10?.1*sin(time*2):0;
      }
      if(strike){
        const {side,high,reach}=path;
        if(right){
          upper.rotation.x=blend(upper.rotation.x,1.19+.12*reach+.53*high+.21*pitch,strike);
          upper.rotation.z=blend(upper.rotation.z,.19+.28*side,strike);
          lower.rotation.x=blend(lower.rotation.x,.46-.25*reach+.15*high,strike);
          lower.rotation.z=blend(lower.rotation.z,-.32+.34*side,strike);
          palm.rotation.x=blend(palm.rotation.x,-2.68-.06*high+.24*side*side+.1*reach-.21*pitch,strike);
          palm.rotation.z=blend(palm.rotation.z,.02-.61*side,strike);
        } else {
          upper.rotation.x-=strike*(.32+.26*side);
          upper.rotation.z-=strike*.26;
          lower.rotation.x+=strike*.52;
          lower.rotation.x+=strike*.39;
        }
      }
      if(bound&&!guard){
        if(!right){
          upper.rotation.z-=.42*bound;
          upper.rotation.x-=.84*bound;
          lower.rotation.x-=.41*bound;
          palm.rotation.x+=.45*bound;
          palm.rotation.z-=.54*bound;
        }else if(!strike){
          upper.rotation.x+=.4*bound;
          lower.rotation.x-=.32*bound;
        }
      }
      if(climb){
        const plant=ease((ledge-(right?0:.034))/.17)*ease((1-ledge)/(right?.22:.29));
        upper.rotation.x=blend(upper.rotation.x,blend(2.40-.97*lowWall,.55,press)+s*.07,plant);
        lower.rotation.x=blend(lower.rotation.x,.22+.81*sin(Math.PI*press),plant);
        upper.rotation.z=blend(upper.rotation.z,s*.16,plant);
        lower.rotation.z=blend(lower.rotation.z,-s*.14,plant);
        palm.rotation.x=blend(palm.rotation.x,.31-.64*press-upper.rotation.x-lower.rotation.x,plant);
        palm.rotation.z=blend(palm.rotation.z,s*1.5,plant);
      }else if(reviving||downed||win||prone>.001&&!holding&&!attack){
        const weight=win||reviving?1:prone;
        upper.rotation.x=blend(upper.rotation.x,win?2.75+.2*sin(time*7):reviving?.93:.7+s*.29*stride,weight);
        lower.rotation.x=blend(lower.rotation.x,.28,weight);
        upper.rotation.z=blend(upper.rotation.z,s*(win?.56:.18),weight);
        palm.rotation.x=blend(palm.rotation.x,-.32,weight);
      }else{
        upper.rotation.x+=.82*block;
        lower.rotation.x+=.48*block;
        lower.rotation.z-=s*.6*block;
      }
    }
    if(rungs)targets.ladder(rungs);
    if(reaction&&!climb&&!downed&&!reviving){
      const {zone,front,side,weight:k}=reaction;
      if(zone==='head'){
        head.rotation.x+=.50*k*front;
        head.rotation.y-=.26*k*side;
        chest.rotation.x+=.086*k*front;
      }else if(zone==='arm'){
        const {upper,lower}=reach[side>0?1:0];
        if(!holding){
          upper.rotation.x-=.6*k*front;
          upper.rotation.z+=.46*k*side;
          lower.rotation.x+=.32*k;
        }
        chest.rotation.y-=.26*k*side*front;
      }else if(zone==='leg'){
        const {hip,knee}=strides[side>0?1:0];
        knee.rotation.x-=.66*k;
        hip.rotation.x+=.34*k;
        hips.position.y-=.105*k;
        chest.rotation.z-=.136*k*side;
      }else{
        chest.rotation.x-=.29*k*front;
        chest.position.z+=.091*k*front;
        head.rotation.x+=.16*k*front;
      }
    }
    if(climb&&carry)targets.spear(0,pitch,aim,block,breath,carry);
    const action=motion.update(state,attack,block);
    pair(weapon,climb||downed||reviving||action.hideLeft,block);
    if(!climb&&!downed&&!reviving&&!holding&&weapon<19){
      const wind=ease(charge/.64);
      reach[1].upper.rotation.x+=wind*(melee?.82:.31);
    }
    chest.rotation.y+=action.twist;
    chest.rotation.x-=action.lean;
    head.rotation.y-=action.twist;
    targets.weaponPose(action,pitch,simplified,weapon);
    item(weapon,attack,time,dead,kit,mastery,relic,climb||downed||reviving,sunbreak,action);
  }
  update({});
  return {root,update,rig,distant,reach,strides,chest,head,hips};
}

export function createHands(index=0,armor=0,team=0) {
  const root=group(), skin=skins[[0,1,3,4][index&3]];
  const limbs=[-1,1].map(s=>{
    const palm=group(root), lower=group(root);
    const grip=handsFor(palm,s,skin,true,true);
    bracer(lower,skin,true,team,true,armor,s);
    return {s,palm,lower,grip,rungAngles:new T.Euler(),wrist:new T.Vector3(),axis:new T.Vector3()};
  });
  const item=inventory(limbs[1].palm,true,true,limbs[0].palm), pair=pairedGear(limbs[0].palm,true,true),path={};
  const motion=createWeaponMotion(true,bowPoint,crossPoint);
  const down=new T.Vector3(0,-1,0);
  const shaft=new T.Vector3(),rear=new T.Vector3(),gripAxis=new T.Quaternion(),gripAngles=new T.Euler();
  const contact=new T.Quaternion(),rungView=new T.Quaternion(),up=new T.Vector3(0,1,0);
  let phase=0, pace=0, last=-1, draw=0, guardPose=0, wasClimbing=false, prone=0;
  function update(state,dt=.016) {
    let {time=0,speed=0,weapon=0,kit=0,attack=0,swing=0,aim=0,aspect=1.78,
    climb,climbProgress=0,ladderPhase,guard=0,downed,reviving,mastery,relic,slide,air,viewCamera,sunbreak,charge=0,cooldown=0,
    gaitPhase,gaitWeight,glide=slide?1:0,landDip=0,strideForward=1,strideSide=0}=state;
    if(last!==weapon) { draw=last<0?0:1; last=weapon; }
    draw=max(0,draw-dt*5.7);
    if(wasClimbing&&!climb&&!attack)draw=.56;
    wasClimbing=!!climb;
    pace+=(speed-pace)*(1-Math.exp(-13*dt));
    guardPose+=(Number(guard>0)-guardPose)*(1-Math.exp(-32*dt));
    prone+=((downed?1:0)-prone)*(1-Math.exp(-15*dt));
    if(climb)prone=0;
    phase=gaitPhase??(phase+dt*(4+7*pace));
    // Bound the envelope by the calibrated rest pose. Settle both axes
    // during focus without shifting the actual aim, release or swing.
    const travel=(gaitWeight??pace)*(1-.84*aim);
    const sway=travel*(sin(phase)*(.78+.22*strideForward)-.13*strideSide)*.86;
    const bounce=cos(phase*2)*travel*.78;
    const dip=.046*glide+.009*landDip*(1-.8*aim)*(1-glide);
    const melee=weaponSlot(weapon)===2, sling=weaponSlot(weapon)===1,lance=weapon===SPEAR;
    if(melee&&(climb||downed||reviving))attack=0;
    const strike=melee&&!lance&&state.strikeStyle!=='throw'?swingPath(path,attack,swing,weapon)*(1-guardPose):0;
    const thrust=lance?thrustPath(attack)*(1-guardPose):0;
    const rungs=climb?onRungs(climbProgress,ladderPhase):0;
    const ledge=climb?overLedge(climbProgress,ladderPhase):0;
    const lowWall=lowLedge(climb);
    const hit=melee?0:sin(Math.PI*attack), sweep=melee?0:sin(TAU*attack), breathe=.006*sin(time*2.15)*(1-.72*aim);
    const narrow=max(.3,min(1,aspect/1.12));
    const portrait=1-narrow;
    // Enlarge both palms and cuffs, preserving rung contact and weapon framing.
    const handSize=blend(handScale*(1-portrait*.68-.047*aim),1,rungs);
    const action=motion.update(state,attack,guardPose,narrow,handSize/handScale,.016*sway,breathe+.012*bounce-.24*draw-dip);
    const yaw=.34+.09*aim-portrait*.35;
    const club=weapon===2||weapon===5&&!sunbreak;
    const spread=club?max(0,min(1,(aspect-1.2)*1.9))*(1-aim):0;
    // Leave breathing room at the right edge of a vertical split. Move
    // the whole arm back so the proportions of the relic remain intact.
    const inset=mounts[weapon]||sunbreak?min(1,max(0,(1.4-aspect)*3.6)):0;
    // The wider clubs and disc need a little clearance at the outer
    // swing of a running wrist. Keep contact and release distances fixed.
    const margin=gaitWeight==null?0:club?.056:weapon===6?.025:0;
    const setback=inset*((sunbreak?.16:wide(weapon)?.106:.067)+max(0,.56-aspect)*.44);
    const holding=lance&&!climb&&!downed&&!reviving;
    const ladder=rungs&&viewCamera&&climb.ladder;
    if(ladder){
      // The two-handed grab turns with the rails, including when the player
      // looks up or sideways while hanging from them.
      rungView.copy(viewCamera.quaternion).invert().multiply(
        contact.setFromAxisAngle(up,Math.atan2(ladder.nx,ladder.nz)));
    }
    const curl=offhand(time,aim,guardPose,strike,hit,climb,downed,reviving);
    poseFingers(limbs,holding,!climb&&!release(weapon,attack),curl,rungs,ladderPhase,climb?.ladder);
    const useGrip=holding||(lance&&climb);
    if(useGrip){
      // Establish the two-handed pose even under a climb so the support
      // hand can move between the ledge and the grip without teleporting.
      const pickup=climb?.56*ease((ledge-.57)/.38):draw;
      const recoil=1-thrust, lift=.012*bounce+breathe-.22*pickup-dip;
      rear.set(narrow*(.181-.021*aim-.056*thrust-.024*guardPose)+.011*sway,
        -.163+.014*aim+.059*thrust+lift+.064*guardPose,
        -.511-.104*aim-.465*thrust-.084*portrait+.013*sway);
      // Carry the point across the body, then roll it in to meet the
      // reticle. The hands stay on separate sections of the binding.
      const length=spearLength*viewLength;
      const tipX=blend(-.762,-.197,aim)*narrow;
      const dx=(blend(tipX*recoil,-.927*narrow,guardPose)-rear.x)/length;
      const dy=((.234-.32*aim)*recoil+.141*guardPose-.44*pickup-rear.y)/length;
      shaft.set(dx,dy,-Math.sqrt(1-dx*dx-dy*dy));
      gripAxis.setFromEuler(gripAngles.set(Math.atan2(shaft.z,shaft.y),0,-Math.asin(dx)));
    }
    // Place each wrist from the hand transform so that the arm always connects
    // throughout the follow-through, aim change, and return to idle.
    for(const arm of limbs) {
      const {s,palm,lower,wrist,axis}=arm;
      const right=s===1;
      const x=right
        ? .255+.063*spread-(.09-.058*portrait)*aim-.184*hit-.07*sweep
        : -.232+.033*aim-.032*hit;
      const y=right
        ? -.173+.017*spread+(sling?.014:0)+.032*aim-.032*portrait+.096*hit-.036*sweep
        : -.165+.02*aim-.01*portrait+.02*hit;
      const z=(right?-.491-setback-margin*(1-hit):-.49)-.082*aim-(right?.212*hit:.042*hit);
      palm.position.set(narrow*x+.018*sway,y+breathe+.012*bounce-.24*draw,z+.019*s*sway);
      palm.scale.setScalar(handSize);
      palm.rotation.set(right?(-.235+.061*spread-.16*aim-.68*hit+.28*sweep):.32,
        right?(yaw+.25*hit):-.38,
        right?(-.22-.285*spread+.06*sway+.98*hit+.05*aim-.085*portrait):-1.49);
      if(!right&&!climb&&!holding){
        const pump=sway*(1-strike)*(1-guardPose);
        palm.position.x+=narrow*(.024*curl+.007*pump);
        palm.position.y+=.033*curl+.011*pump;
        palm.position.z+=.032*curl-.024*pump;
        palm.rotation.x+=.07*curl+.073*pump;
        palm.rotation.y+=.113*curl;
        palm.rotation.z+=.182*curl+.054*pump;
      }
      if(right&&release(weapon,attack)){
        // After letting go, align the knuckles with the extended forearm.
        // The fingers roll down across the sight line as the elbow settles.
        const t=1-attack,reach=ease(t/.18)*ease((.8-t)/.42);
        palm.position.set(narrow*(.239-.131*reach+.019*sway),
          -.118+.074*reach-.157*ease(t/.58)-.24*draw,
          -.574-.219*reach-.055*aim+.012*bounce);
        palm.rotation.set(.38-.67*ease(t/.48),.52-.19*t,1.21+.36*ease(t/.53));
      }
      if(right&&club)palm.rotateY(.29);
      if(right&&mounts[weapon]&&!release(weapon,attack)){
        if(weapon===6)palm.rotation.z+=.55*hit;
        palm.rotation.y+=weapon===10?.12*sweep:0;
        if(wide(weapon))palm.position.x+=.034*narrow*aim;
        if(floats(weapon))palm.position.y+=.006*cos(2.9*time);
      }
      if(strike){
        const {side,high,reach}=path;
        if(right){
          const span=side*side;
          // Keep the head of the item on screen in portrait, even in focus.
          const arc=side*(1-(.25+.13*aim)*min(1,max(0,(1.76-aspect)*1.56))-.52*max(0,.62-aspect));
          palm.position.x=blend(palm.position.x,narrow*(.066+.286*arc-.018*arc*arc),strike);
          palm.position.y=blend(palm.position.y,-.136+(.209-.035*aim)*high-.037*span+.045*portrait,strike);
          palm.position.z=blend(palm.position.z,-.565-.278*reach-setback-.091*aim-.044*portrait,strike);
          palm.rotation.x=blend(palm.rotation.x,-1.16+(.71-.09*aim)*high+.11*span,strike);
          palm.rotation.y=blend(palm.rotation.y,.12-.09*portrait,strike);
          palm.rotation.z=blend(palm.rotation.z,.115-.99*arc,strike);
        } else {
          palm.position.x-=.074*narrow*strike*side;
          palm.position.y-=.025*strike;
          palm.position.z+=.052*strike;
          palm.rotation.z+=.27*strike;
        }
      }
      if(useGrip){
        palm.position.copy(rear);
        if(!right)palm.position.addScaledVector(shaft,viewLength*(.585-.068*thrust));
        palm.quaternion.copy(gripAxis);
        palm.rotateY(right?gripTwist+.094*aim+.075*thrust+.115*guardPose:
          -2.37+.21*thrust+.056*aim-.33*guardPose);
      }
      if(climb) {
        // Stagger the initial plant and the release. Both hands push down
        // past the camera as the player clears the edge.
        const reach=ease((ledge-(right?0:.032))/.174);
        const press=ease((ledge-.19)/(LEDGE_LIP-.19));
        const release=ease((ledge-(right?.71:.62))/(right?.29:.38));
        const plant=reach*(1-release);
        if(!lance)palm.position.y-=.134*release;
        palm.position.lerp(wrist.set(s*(.184+.057*press)*narrow,
          blend(.068-.242*lowWall-(climb.ladder?.42:0),-.37,press)+.013*s,-.59+.197*press),plant);
        contact.setFromEuler(gripAngles.set(.37-.57*press,s*.07,s*(1.49-.27*press)));
        palm.quaternion.slerp(contact,plant);
        if(rungs){
          const x=arm.rungX*max(.49,narrow),out=arm.rungZ;
          contact.setFromEuler(arm.rungAngles);
          if(ladder){
            const {nx,nz,base}=ladder;
            const foot=base+FIRST_RUNG+RUNG_SPACING*ladderPhase/Math.PI;
            wrist.set(ladder.x+nx*out+nz*x,foot+arm.rungY,
              ladder.z+nz*out-nx*x).applyMatrix4(viewCamera.matrixWorldInverse);
            contact.premultiply(rungView);
          }else wrist.set(x,arm.rungY-1.57,out-.56);
          palm.position.lerp(wrist,rungs);
          palm.quaternion.slerp(contact,rungs);
        }
      }else if(downed||reviving||prone>.001&&!holding&&!attack){
        const weight=reviving?1:prone;
        palm.position.lerp(wrist.set(s*.187*narrow,-.19+.032*sin(time*5+s)+.015*s,-.57+.034*sway),weight);
        contact.setFromEuler(gripAngles.set(-.34,.05*s,s*1.47));
        palm.quaternion.slerp(contact,weight);
      }else if(!holding){
        palm.position.x-=.082*guardPose*s*narrow;
        palm.position.y+=.104*guardPose-dip;
        palm.rotation.z+=s*(right?1.03:.44)*guardPose;
      }
      if(!climb&&!downed&&!reviving&&!holding){
        const wind=ease(charge/.64);
        if(melee&&right){
          palm.position.y+=.094*wind;
          palm.position.x+=.054*narrow*wind;
          palm.rotation.x+=.6*wind;
        }
      }
      const pose=right?action.right:action.left;
      if(pose.weight){
        palm.position.lerp(pose.position,pose.weight);
        palm.quaternion.slerp(pose.quaternion,pose.weight);
        arm.grip(pose.closed,pose.curl);
      }
      const heel=holding?(right?-.035:.013):0;
      wrist.set(0,heel*handSize,(right&&holding?.108:.079)*handSize).applyQuaternion(palm.quaternion).add(palm.position);
      lower.position.set(s*(right?.335:.357)*narrow,-.348-.18*draw,-.146);
      if(pose.weight&&weapon>=19){
        const brace=weapon===24||weapon===25||weapon===26||weapon===28;
        lower.position.x=s*(brace?.482:.402)*narrow;
        lower.position.y-=brace?.076:.028;
        lower.position.z=brace?-.107:-.123;
      }
      if(ladder)lower.position.lerp(axis.set(s*.247*narrow,-.44,-.151).applyQuaternion(rungView),rungs);
      if(right&&strike){
        lower.position.x+=.42*strike*(palm.position.x-.255*narrow);
        lower.position.y+=.34*strike*(palm.position.y+.17);
        lower.position.z-=.12*strike;
      }
      if(!holding&&!ladder&&melee){
        // The hand may follow through past centre, but the elbow stays on
        // its own side below the frame even at the crest of an overhead cut.
        lower.position.x=s*max(.27*narrow,s*lower.position.x);
        lower.position.y=min(lower.position.y,lower.position.z*.86-.12*handSize);
      }
      if(holding){
        // The elbow stays below even the widest vertical field of view.
        // Follow the wrist forward without ever lifting the rear of the arm
        // into frame. Allow clearance for the thickest armor and slide FOV.
        const depth=(right?.217:.28)+thrust*(right?.335:.427);
        const halfFov=(71+Math.min(14,Math.max(0,(1.13-aspect)*24)))*Math.PI/360;
        lower.position.set(s*(right?.588+.065*guardPose:.272)*(right?.46+.54*narrow:narrow),
          -depth*Math.tan(halfFov)-(right?.149:.178)*handSize-.18*draw,-depth);
      }
      axis.copy(wrist).sub(lower.position);
      lower.scale.set(handSize,axis.length()/(holding?.339:.303),handSize);
      lower.quaternion.setFromUnitVectors(down,axis.normalize());
    }
    pair(weapon,climb||downed||reviving||action.hideLeft,guardPose);
    item(weapon,attack,time,0,kit,mastery,relic,climb||downed||reviving,sunbreak,action);
  }
  update({});
  return {root,update};
}
export {Part,shade,gleam,group};
