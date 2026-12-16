// Stonefall • articulated figures and view models.
// Bake everything attached to a joint into one indexed mesh. Every surface
// on a joint shares a draw call, even polished metal next to rough leather.
import * as T from './three.module.js';
import {attachments,SPEAR,weaponSlot} from './loadouts.js';
import {bands,warriorSurface} from './warrior-surface.js';
import {LEDGE_LIP,LADDER_LIP} from './movement.js';

const TAU = 2 * Math.PI, { sin, cos, abs, max, min } = Math;
const V = a => new T.Vector3(...a);
const shade = (hex, surface = 0) => [new T.Color(hex), surface];
const bronze = shade(0xb8895e, 1), gold = shade(0xe4c18b, 1), dark = shade(0x795332, 1);
const iron = shade(0x65727d, 1), hide = shade(0x633f2e), cut = shade(0x996745);
const shadow = shade(0x211812), black = shade(0x100f10), linen = shade(0xe7cda0, 2);
const thread=shade(0xcfac7b,2), seam=shade(0x361f17);
const stone = shade(0x9b9893, 3), glass = shade(0x344455, 7), wood = shade(0x904e29,5);
const banner = [shade(0x157e88, 2), shade(0xad2f37, 2)];
const trim = [shade(0x64bfb8, 2), shade(0xe97762, 2)];
const hem = [shade(0x0e434b, 2), shade(0x661f2a, 2)];
const skins = [0xb97b5b,0x955c40,0xd2916b,0x784635,0xc48a68].map(c => shade(c,4));
const metals=[bronze,shade(0x99a8b4,1),shade(0x4d9986,1),shade(0xf2c574,1),
  shade(0xf1dcb6,2),shade(0x188789,1),shade(0x494551,1),shade(0x754328,5),
  shade(0xb5a0e0,2),shade(0xfca82f,1),shade(0x92cdfb,7),shade(0x34294c,7)];
const hair=[0x44231a,0x251812,0x1a1315,0x71311f].map(c=>shade(c,6));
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

// Keep the same outline in all views. The distant rig drops beading and
// secondary trim, but its silhouette uses the same coordinates as the hero.
function headpiece(p,id,team,far=false){
  const {metal,rim,gem}=finish(id), cloth=banner[team], n=far?8:p.detail?26:14;
  const mirror=fn=>{for(const s of [-1,1])fn((x,y,z)=>[s*x,y,z]);};
  const peak=(a,y,r)=>[r*sin(a),y,-r*1.11*cos(a)];
  const piping=(line,w=.006)=>{if(!far)p.tube(rim,line,w,5);};
  if(id===1){ // Riveted iron greathelm, broad visor and square bevor
    p.rings(metal,[[-.165,.12,.164],[-.12,.142,.185],[.113,.14,.17],[.153,.12,.151],[.154,0]],8);
    p.rings(iron,[[.098,.148,.18],[.137,.139,.176]],8);
    p.rings(cloth,[[.059,.144,.178],[.086,.144,.176]],8);
    p.rings(black,[[-.022,.15,.197],[.016,.15,.197]],8,zero,zero,2,4.283);
    p.tube(iron,[[0,-.15,-.18],[0,.052,-.195],[0,.14,-.163]],.015,5);
    if(!far)mirror(pt=>{
      for(let j=0;j<3;j++)p.tube(black,[pt(.034+j*.021,-.06,-.182+j*.01),pt(.034+j*.021,-.117,-.182+j*.01)],.006,4);
    });
  }else if(id===2){ // Jade pavilion with turned eaves and upswept antlers
    for(let j=0;j<3;j++){
      const y=-.145+j*.063,r=.202-j*.024;
      p.rings(j?metal:cloth,[[y,r,r],[y+.062,r-.038,r-.025]],n,zero,zero,-2.07,2.07);
      p.rings(rim,[[y,r+.002],[y+.011,r+.001]],n,zero,zero,-2.07,2.07);
    }
    p.rings(metal,[[.033,.207,.213],[.08,.125],[.156,.074],[.211,.005]],n);
    mirror(pt=>{
      const horn=[pt(.01,.056,-.179),pt(.111,.099,-.16),pt(.249,.262,-.08)];
      p.tube(gold,horn,[.022,.026,.001],6);
      piping([horn[1],pt(.114,.162,-.13),pt(.104,.192,-.09)],.009);
    });
  }else if(id===3){ // High circlet with jewel-tipped fleurons
    p.oval(cloth,[0,.129,.012],[.133,.141,.145],zero,n);
    p.rings(metal,[[.024,.134,.164],[.062,.157,.177],[.099,.155,.177]],n);
    for(let j=0;j<10;j++){
      const a=j*TAU/10,tip=peak(a,j%2?.19:.304,.176),center=peak(a,.131,.176);
      const l=peak(a-.34,.077,.155),r=peak(a+.34,.077,.155);
      p.patch(gold,[l,tip,center]);p.patch(metal,[r,center,tip]);p.patch(metal,[l,center,r]);
      if(!far)p.oval(gem,center,[.018,.031,.019],zero,7);
      if(!(j%2))p.oval(gold,tip,[.017,.021,.017],zero,6);
    }
  }else if(id===4){ // Wound desert turban, face wrap and split headcloth
    for(let i=0;i<4;i++)
      p.oval(i===1?cloth:metal,[0,.055+i*.039,.016],[.17-i*.008,.055,.188-i*.009],
        [0,0,(i%2?1:-1)*.14],n);
    p.rings(metal,[[-.237,.152,.176],[-.131,.148,.188],[-.045,.128,.17]],n);
    mirror(pt=>{
      const edge=[pt(.11,.095,.012),pt(.193,.082,.098),pt(.235,-.249,.198),pt(.13,-.308,.093)];
      p.patch(metal,edge);piping(edge);
    });
  }else if(id===5){ // Fishbone crest with broad, scalloped ear fins
    mirror(pt=>{
      for(let j=0;j<4;j++){
        const a=pt(.096,.038-j*.038,-.053),b=pt(.132,-.022-j*.041,.052);
        const tip=pt(.251-j*.013,.207-j*.086,.122);
        p.patch(j===2?cloth:metal,[a,tip,b]);piping([a,tip,b]);
      }
    });
    p.patch(metal,[[0,.065,-.102],[0,.25,.002],[0,.263,.185],[0,.018,.123]]);
    p.tube(gem,[[0,.062,-.133],[0,.25,.002],[0,.263,.185]],[.018,.012,.001],5);
  }else if(id===6){ // Cinderplate's twin ram scrolls and furnace grille
    mirror(pt=>{
      const horn=Array.from({length:13},(_,j)=>{
        const a=j*.407,r=.149-.007*j;
        return pt(.097+j*.013,.056+r*sin(a),r*cos(a));
      });
      p.tube(basalt,horn,horn.map((_,i)=>.063-.005*i),7);
      if(!far)p.tube(gem,horn.map(([x,y,z],j)=>[x*1.11,y+.023-j*.001,z]),.008,4);
    });
    p.rings(iron,[[-.165,.123,.16],[-.044,.125,.196]],8);
    for(let j=-2;j<=2;j++)p.tube(gem,[[j*.026,-.134,-.165+.01*abs(j)],[j*.026,-.064,-.192+.01*abs(j)]],.006,4);
  }else if(id===7){ // Forked antlers and a carved brow
    mirror(pt=>{
      const branch=[pt(.093,.026,-.077),pt(.154,.159,-.03),pt(.22,.221,.031),pt(.239,.322,.066)];
      p.tube(cut,branch,[.044,.034,.018,.001],6);
      p.tube(wood,[branch[1],pt(.139,.228,-.052),pt(.152,.29,-.026)],[.027,.016,.001],5);
      p.tube(metal,[branch[2],pt(.301,.264,.02)],[.017,.001],5);
      const brow=[pt(0,.027,-.174),pt(.113,.032,-.109),pt(.218,.127,-.02),pt(.082,.114,-.105)];
      p.patch(rim,brow);piping(brow);
    });
  }else if(id===8){ // Pointed hood, mantle and a suspended moon
    p.rings(metal,[[-.279,.229,.217],[-.117,.159,.187],[.071,.169,.185],[.185,.129,.137],[.289,0,0,.14]],
      n,zero,zero,-2.42,2.42);
    p.rings(metal,[[.069,.168,.183],[.186,.13,.14],[.289,0,0,.14]],n);
    const arc=Array.from({length:13},(_,j)=>[.094*cos(j*Math.PI/12),.183-.116*sin(j*Math.PI/12),-.183]);
    p.tube(silver,arc,arc.map((_,i)=>.003+.022*sin(i*Math.PI/12)),6);
    if(!far)p.oval(lilac,[0,.155,-.171],[.019,.036,.019],zero,8);
  }else if(id===9){ // Solar disk, pierced fan and radiating gilded blades
    const axis=[0,.076,.099];
    p.rings(gold,[[-.015,.168],[-.015,.224],[.015,.224],[.015,.168],[-.015,.168]],n,axis,faceZ);
    for(let i=-6;i<=6;i++){
      const at=(d,r)=>[r*sin((i+d)*.275),.076+r*cos((i+d)*.275),.099];
      p.patch(i%2?gold:metal,[at(-.34,.19),at(0,i%2?.27:.301),at(.34,.19)]);
    }
    if(!far)p.oval(amber,[0,.075,-.138],[.037,.055,.019],zero,9);
  }else if(id===10){ // Glacier crown with an uneven icefall
    for(let j=0;j<9;j++){
      const a=TAU*j/9,h=j%2?.089:.143;
      const at=peak(a,.061+h*.53,.125);
      crystal(p,at,[.052,h,.054],[cobalt,metal,silver,gem,ice],far?3:5);
    }
    mirror(pt=>{
      p.tube(silver,[pt(.102,.084,-.066),pt(.145,-.013,-.052),pt(.181,-.204,-.018)],[.054,.042,.0004],5);
    });
  }else if(id===11){ // Asymmetric stone crown and split beak
    for(let j=-2;j<=2;j++){
      const tip=[j*.105-.079,.285-.049*abs(j),.175];
      const rib=[j*.056,.152,-.075],base=[j*.056,.038,-.138+.014*abs(j)];
      const side=[base[0]+.064,.041,.083];
      p.patch(violet,[base,rib,tip,side]);p.patch(metal,[rib,tip,[rib[0]-.062,.08,.069]]);
      if(!far)p.tube(arcane,[base,rib,tip],[.003,.006,.0001],4);
    }
    mirror(pt=>{
      const edge=[pt(0,.016,-.169),pt(.11,-.047,-.108),pt(.033,-.168,-.173),pt(0,-.131,-.236)];
      p.patch(metal,edge);piping(edge);
    });
  }
}

function crown(head,team,index,hero,skin,bronze,armor) {
  // Corinthian mask with recessed eye sockets, a rolled brow and fluted cheeks.
  const p=new Part(hero), n=hero?32:14, style=index%3;
  const shell=bronze, cloth=[banner[team][0],6], edge=[trim[team][0],6];
  p.oval(shadow,[0,-.014,0],[.101,.133,.117],zero,n);
  p.rings(shadow,[[-.148,.068,.076,-.025],[-.109,.09,.102,-.013],[-.04,.097,.123,-.008],[.015,.093,.109,-.009]],n);
  p.rings(dark,[[-.151,.069,.079,-.024],[-.144,.078,.082,-.023]],n);
  p.rings(shell,[[.012,.12,.144,.001],[.026,.122,.148,.003],[.065,.116,.138,.009],
    [.103,.09,.114,.015],[.13,.06,.076,.013],[.142,0,0,.018]],n);
  p.rings(shell,[[-.118,.117,.15,.012,0,.55],[-.09,.112,.138,.009],[.01,.121,.146,.006]],n,zero,zero,-2.15,2.15);
  p.rings(gold,[[.018,.122,.149,.003],[.027,.123,.15,.003]],n);
  for(const s of [-1,1]) {
    const face=(x,y,z)=>[s*x,y,z];
    p.oval(skin,face(.048,-.005,-.112),[.049,.036,.024],[0,-s*.28,0]);
    p.oval(black,face(.046,-.001,-.128),[.041,.019,.012],[0,-s*.28,s*.15]);
    if(hero) {
      p.oval(shade(0xc8bca6,4),face(.045,-.003,-.138),[.019,.005,.005],[0,-s*.29,s*.1]);
      p.oval(shade(0x815034,7),face(.042,-.003,-.143),[.006,.006,.003]);
      p.oval(black,face(.042,-.003,-.145),[.0038,.004,.002]);
      p.oval(pale,face(.043,-.001,-.147),[.0012,.0012,.0008],zero,6);
      p.tube(shadow,[face(.021,.002,-.145),face(.046,.004,-.141),face(.073,.006,-.13)],
        [.0018,.003,.0008],6);
    }
    const plate=[face(.022,-.023,-.151),face(.067,-.014,-.132),face(.098,.006,-.096),
      face(.112,-.066,-.072),face(.061,-.132,-.105),face(.025,-.146,-.134)];
    p.patch(shell,plate);
    p.tube(gold,[plate[2],plate[1],plate[0],plate[5],plate[4],plate[3]],.0045);
    p.tube(gold,[face(.004,.005,-.162),face(.052,.019,-.148),face(.103,.025,-.095),face(.123,.02,-.01)],.009);
    p.oval(gold,face(.119,-.001,-.044),[.011,.025,.021]);
    if(hero) {
      // Three engraved leaves around each temple.
      for(let j=0;j<3;j++) {
        const a=.46+j*.255;
        const point=(t,y,rx,rz)=>face(rx*sin(a+t),y,-rz*cos(a+t)+.01);
        p.tube(gold,[point(-.09,.053,.12,.145),point(-.035,.069,.115,.139),
          point(.106,.088,.105,.13),point(.046,.066,.118,.139),point(-.09,.053,.12,.145)],.0025,5);
      }
      p.tube(dark,[face(.047,-.114,-.126),face(.052,-.045,-.136),face(.079,-.03,-.114)],.003);
      p.tube(gold,[face(.054,-.108,-.121),face(.061,-.055,-.132),face(.078,-.038,-.116)],.0035);
      for(let i=0;i<7;i++) {
        const a=.18+i*.218;
        p.oval(gold,face(.123*sin(a),.04,-.14*cos(a)+.004),[.004,.004,.004],zero,6);
      }
      p.tube(gold,[face(.007,.038,-.145),face(.043,.095,-.098),face(.038,.129,-.038)],.004);
      // Narrow flutes frame the cheek plates and terminate in rivets.
      for(let j=0;j<3;j++){
        const x=.034+j*.01;
        const pt=face(x,-.119+.005*j,-.134+.004*j);
        p.oval(dark,pt,[.004,.004,.004],zero,8);
        p.oval(gold,[pt[0],pt[1],pt[2]-.0025],[.0032,.0032,.0032],zero,8);
      }
      p.tube(dark,[face(.031,-.033,-.151),face(.032,-.086,-.145),face(.034,-.11,-.14)],.0018,5);
      p.tube(gold,[face(.036,-.033,-.149),face(.037,-.073,-.142),face(.039,-.102,-.139)],.0016,5);
      for(let j=0;j<6;j++){
        const t=j/6;
        p.tube(gold,[face(.081+.032*t,-.101+.056*t,-.096+.025*t),
          face(.088+.022*t,-.087+.044*t,-.09+.018*t)],.0015,4);
      }
    }
  }
  p.rings(shell,[[-.076,.017,.012,-.153],[-.065,.019,.02,-.158],[.01,.015,.017,-.147],
    [.042,.031,.012,-.139],[.105,.012,.012,-.091],[.14,.009,.01,-.039]],8);
  p.tube(gold,[[0,-.071,-.17],[0,.013,-.167],[0,.08,-.125],[0,.137,-.061]],.004);
  // Braids, side curls and hammered temple wings distinguish the four silhouettes.
  if(index===1&&!armor) for(const s of [-1,1]){
    for(let j=0;j<4;j++)p.oval(hair[index],[s*(.058-.014*j),-.147,.099],
      [.033,.06,.038],[0,0,s*.13*j]);
    p.patch(shell,[[s*.09,.022,-.064],[s*.18,.157,.052],[s*.136,.03,.087],[s*.107,-.063,.017]]);
    p.tube(gold,[[s*.09,.013,-.069],[s*.18,.16,.052],[s*.136,.029,.087]],.006);
  }
  if(index===2||index===3){
    const strands=index===2?9:3;
    for(let i=0;i<strands;i++){
      const x=(i-(strands-1)*.5)*(index===2?.021:.034), shift=.019*cos(i*4);
      const points=Array.from({length:10},(_,j)=>[x*(1-.046*j)+.009*sin(i*4+j*3),
        -.048-j*(index===2?.019:.031)+shift,.101+.01*j+.01*cos(j+i)]);
      p.tube(hair[index],points,index===2?.018:.027);
      p.tube(gold,points.slice(-3,-1),index===2?.019:.028);
    }
  }
  if(index===3&&!armor) {
    p.oval(gold,[0,.069,-.139],[.035,.041,.011]);
    p.oval(trim[team],[0,.07,-.148],[.024,.032,.008]);
    for(const s of [-1,1]) p.tube(gold,[[s*.018,.064,-.144],[s*.072,.082,-.089],[s*.096,.077,0]],.008);
  }
  if(armor){
    headpiece(p,armor,team);
    p.mesh(head).name='Helmet';
    return;
  }
  // Horsehair plume, separate tufts following the curve of the crest.
  const h=index===3?.29:style===1?.59:style===2?.76:1;
  p.tube(dark,[[0,.105,-.074],[0,.167,-.038],[0,.172,.069],[0,.098,.137]],.028);
  const count=hero?48:16;
  const plumeBase=[],plumeEdge=[];
  for(let i=0;i<count;i++) {
    const t=i/(count-1), a=t*2.23-.47, r=.15+h*.165;
    plumeBase.push([0,.15*cos(a)+.017,.16*sin(a)]);
    plumeEdge.push([(style===1?.13:.03)*sin(t*6),r*cos(a)+.035,r*sin(a)+.105*t]);
    if(i) p.patch(hem[team],[plumeBase[i-1],plumeEdge[i-1],plumeEdge[i],plumeBase[i]]);
  }
  for(let i=0;i<count;i++) {
    const t=i/(count-1), a=t*2.23-.47, r=.15+h*(.177+.007*sin(i*7));
    const dir=[(style===1?.13:.03)*sin(t*6),r*cos(a)+.035,r*sin(a)+.105*t];
    if(hero) for(const s of [-1,1]) {
      const root=[s*.022,.154*cos(a)+.024,.154*sin(a)];
      for(let j=0;j<3;j++) {
        const twist=.005*cos(i*23+j*17),extent=.012+.006*sin(i*34+j*4);
        const locks=Array.from({length:6},(_,k)=>{
          const f=k/5,bulge=sin(f*Math.PI);
          return [root[0]+f*(dir[0]+s*(.007+j*.002)-root[0])+s*bulge*(.012+twist),
            root[1]+f*(dir[1]+extent*cos(a)-root[1])+.009*bulge,
            root[2]+f*(dir[2]+extent*sin(a)-root[2])-.013*bulge+.009*f*j];
        });
        const tint=j===2&&i%5===0?edge:i%7===2?hem[team]:cloth;
        p.tube(tint,locks,[.004,.0048,.005,.004,.0027,.0005],4);
      }
    }
    p.tube(i%9===0?hem[team]:cloth,[plumeBase[i],[dir[0]*.29,.66*plumeBase[i][1]+.34*dir[1]+.005,
      .66*plumeBase[i][2]+.34*dir[2]-.009],[dir[0]*.7,.3*plumeBase[i][1]+.7*dir[1]+.006,
      .3*plumeBase[i][2]+.7*dir[2]-.008],dir],[.019,.027,.022,.003],hero?7:4);
  }
  p.mesh(head).name='Helmet';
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

// Build chest relief forward of the upper tunic, leaving the team scarf,
// belt and cape unobstructed. Shoulder and head details use the same palette.
function breastplate(p,id,team,far=false){
  const {metal,rim,gem}=finish(id), cloth=banner[team], n=far?7:p.detail?24:12;
  const mirror=fn=>{for(const s of [-1,1])fn((x,y,z)=>[s*x,y,z]);};
  const seam=(points,w=.005)=>{if(!far)p.tube(rim,points,w,5);};
  const boss=(at,r,color=gem)=>p.oval(color,at,[r,r,r*.46],zero,far?5:p.detail?12:7);
  const facet=(corners,peak,a=metal,b=rim)=>{
    for(let j=0;j<corners.length;j++)p.patch(j%2?a:b,[corners[j],corners[(j+1)%corners.length],peak]);
    seam([...corners,corners[0]],.004);
  };
  if(id===1){ // Three broad lames under a square gorget
    for(let j=0;j<3;j++){
      const y=.071+j*.11,r=.185+j*.024;
      p.rings(metal,[[y,r-.006,r*.91],[y+.019,r+.011,r*.96],[y+.121,r,r*.85]],8);
      p.rings(iron,[[y+.002,r+.009,r*.96],[y+.024,r+.016,r*.966]],8);
    }
    p.tube(iron,[[0,.08,-.172],[0,.31,-.238],[0,.408,-.208]],.023,5);
    if(!far)for(const s of [-1,1])for(let j=0;j<3;j++)boss([s*.114,.082+j*.11,-.146-.019*j],.012,silver);
  }else if(id===2){ // Overlapping jade lamellar rows with a brass mirror
    for(let j=0;j<4;j++){
      const y=.075+j*.084, w=.185+.012*j;
      for(let i=-3;i<=3;i++){
        const at=(d,h,r)=>[w*sin((i+d)*.36),y+h,-(w+r)*cos((i+d)*.36)];
        const tile=[at(-.46,.097,0),at(-.46,.021,.014),at(0,0,.019),at(.46,.021,.014),at(.46,.097,0)];
        p.patch((i+j)%2?metal:sea,tile);seam(tile,.003);
      }
    }
    boss([0,.302,-.229],.098,gold);boss([0,.302,-.259],.065,gem);
  }else if(id===3){ // Ermine collar and long gilded kite
    for(let j=-5;j<=5;j++){
      const a=j*.281;
      const at=[.276*sin(a),.317+.147*abs(sin(a)),-.172*cos(a)];
      p.oval(linen,at,[.084,.087,.065],zero,far?5:9,.08);
      if(!far)boss([at[0],at[1]-.016,at[2]-.064],.011,black);
    }
    facet([[-.118,.371,-.222],[.118,.371,-.222],[.093,.19,-.205],[0,.046,-.198],[-.093,.19,-.205]],
      [0,.274,-.268],metal,gold);
    boss([0,.276,-.266],.058);
  }else if(id===4){ // Soft overlapping folded silk with one long hanging end
    for(let j=0;j<5;j++){
      const y=.082+j*.063,w=.173+j*.012;
      p.tube(j===3?cloth:metal,[[-w,y+.09,-.051],[-w*.62,y+.04,-.147],[0,y,-.187],[w*.68,y+.031,-.126],[w,y+.09,-.055]],
        [.034,.045,.056,.052,.034],n);
    }
    p.patch(cloth,[[.12,.314,-.218],[.2,.386,-.134],[.257,-.21,-.076],[.133,-.309,-.184]]);
    boss([.146,.332,-.192],.042,gold);
  }else if(id===5){ // A shell cuirass with a pearl at the hinge
    const hinge=[0,.113,-.193];
    for(let j=-4;j<=4;j++){
      const rib=(d,h)=>[.05*(j+d),.433-.006*(j+d)**2+h,-.235+.006*(j+d)**2];
      const a=rib(-.55,-.01),b=rib(.55,-.01),tip=rib(0,.021);
      p.patch(j%2?metal:rim,[hinge,a,tip,b]);
      p.tube(silver,[hinge,tip],[.003,.011],4);
    }
    boss(hinge,.056,silver);
  }else if(id===6){ // Split forge plates over a glowing heart
    mirror(pt=>{
      for(let j=0;j<3;j++){
        const h=.09+.102*j;
        const edge=[pt(.023,h,-.203),pt(.23,h+.061,-.115),pt(.206,h+.135,-.123),pt(.036,h+.082,-.213)];
        facet(edge,pt(.121,h+.081,-.215),basalt,iron);
        p.tube(lava,edge.slice(0,2),.011,4);
      }
    });
    boss([0,.304,-.207],.077,basalt);boss([0,.304,-.229],.053,lava);
  }else if(id===7){ // Bark ribs tied around a knot and climbing vines
    for(let j=-3;j<=3;j++){
      const x=.055*j,z=-.187+j*j*.007;
      p.tube(j%2?wood:metal,[[x*.75,.063,z+.018],[x,.272,z],[x*1.32,.429,z+.023]],
        [.02,.044,.022],5);
    }
    mirror(pt=>{
      const vine=[pt(.157,.089,-.122),pt(.041,.202,-.227),pt(.137,.339,-.197),pt(.244,.433,-.08)];
      p.tube(jade,vine,.014,5);
      for(let j=0;j<3;j++)p.tube(gem,[vine[j],pt(.201,.189+j*.109,-.157)],[.028,.001],4);
    });
  }else if(id===8){ // Diagonal split robe and looped silver chains
    p.patch(metal,[[-.209,.408,-.113],[.13,.405,-.224],[.106,.092,-.216],[-.16,-.23,-.162]]);
    p.patch(plum,[[.209,.408,-.142],[.033,.413,-.246],[-.127,.096,-.214],[.142,-.26,-.174]]);
    for(let j=0;j<3;j++){
      const arc=Array.from({length:11},(_,i)=>[.188*cos(i*Math.PI/10),.409-(.086+j*.071)*sin(i*Math.PI/10),-.177-.08*sin(i*Math.PI/10)]);
      p.tube(silver,arc,.006,5);boss(arc[5],.022);
    }
  }else if(id===9){ // Raised sunburst across a flared breastplate
    const at=(i,r)=>[r*sin(i*TAU/14),.269+.85*r*cos(i*TAU/14),-.245+r*.24];
    for(let j=0;j<14;j++){
      const a=at(j-.49,.052),b=at(j+.49,.052),tip=at(j,j%2?.163:.217);
      p.patch(j%2?gold:metal,[a,tip,b]);seam([a,tip,b]);
    }
    boss([0,.269,-.221],.096,gold);boss([0,.269,-.254],.074,sunlight);
  }else if(id===10){ // Staggered layers of long, tapered ice scales
    for(let j=0;j<3;j++)for(let i=-2;i<=2;i++){
      const x=i*.082+(j%2?.02:0),y=.173+.104*j,z=-.201+i*i*.014-j*.013;
      facet([[x-.054,y+.031,z],[x+.054,y+.031,z],[x,y-.127,z-.007]],[x,y-.024,z-.046],metal,silver);
    }
  }else if(id===11){ // Offset crystalline plates with amethyst seams
    for(let j=-2;j<=2;j++){
      const x=.078*j,z=-.215+.012*j*j;
      const tip=[x*1.45+.031,.467-j*.017,z+.045];
      const edge=[[x*.81,.057,z+.023],[x-.065,.297,z],tip,[x+.045,.261,z]];
      facet(edge,[x,.266,z-.064],violet,metal);
      p.tube(arcane,[edge[0],[x,.266,z-.064],tip],[.003,.007,.0004],4);
    }
  }
}

function body(chest,team,hero,skin,bronze,armor) {
  const p=new Part(hero), cloth=banner[team], low=hem[team], edge=trim[team], n=hero?26:12;
  p.rings(hide,[[-.07,.163,.109],[.025,.163,.112],[.31,.221,.14],[.463,.22,.094],[.509,.088,.068]],n);
  p.rings(bronze,[[.048,.168,.127,0,0,.6],[.094,.164,.129],[.23,.185,.134,-.004],[.30,.218,.165,-.004],
    [.347,.222,.167,-.003],[.385,.217,.156],[.425,.209,.131],[.47,.171,.092],[.496,.076,.065]],n);
  if(!armor){
    for(let i=0;i<3;i++) {
      const y=.084+i*.055,rx=.169+i*.008,rz=.132+i*.004;
      p.rings(bronze,[[y-.026,rx-.004,rz-.004,0,0,.58],[y-.008,rx,rz],[y+.015,rx+.004,rz+.005],
        [y+.026,rx+.005,rz+.006],[y+.031,rx+.002,rz,0,0,.66]],n);
      p.rings(dark,[[y+.021,rx+.006,rz+.007],[y+.026,rx+.006,rz+.007]],n);
      if(hero) for(const s of [-1,1]){
        for(let j=0;j<3;j++){
          const a=.75+j*.31;
          p.oval(gold,[s*rx*sin(a),y+.006,-rz*cos(a)],[.0055,.0055,.0055],zero,7);
        }
      }
    }
    for(const s of [-1,1]) {
      // Shallow, rolled lower edge of the breastplate.
      p.oval(bronze,[s*.085,.336,-.129],[.105,.082,.036],[0,-s*.33,s*.12],n);
      p.tube(dark,[[s*.01,.259,-.15],[s*.103,.257,-.148],[s*.196,.292,-.084]],.006);
      p.tube(gold,[[s*.012,.267,-.15],[s*.105,.265,-.152],[s*.196,.301,-.086]],.006);
      const strap=[[s*.127,.349,-.169],[s*.176,.41,-.118],[s*.164,.47,-.075],[s*.164,.468,.068],[s*.14,.331,.121]];
      p.tube(hide,strap,.033,8);
      p.oval(gold,[s*.129,.356,-.197],[.023,.022,.009]);
      if(hero) for(const side of [-1,1]) p.tube(cut,strap.map(([x,y,z])=>[x+side*.024,y+.009,z-.021]),.003);
    }
  }
  // Folded field cloak and scarf.
  p.rings(low,[[-.26,.315,.057,.23],[-.06,.255,.046,.209],[.375,.223,.055,.137],[.48,.197,.108,.042]],n);
  for(let i=-2;i<=2;i++) {
    const j=i*.057;
    p.tube(cloth,[[j*1.77,-.265+.01*cos(i*5),.272],[j*1.37,.04,.243],[j,.421,.169]],[.063,.054,.042]);
  }
  p.rings(shadow,[[.439,.091,.082],[.562,.088,.084,-.01],[.66,.09,.089,-.024],[.732,.087,.085,-.03]],n);
  p.swatch(1);
  mantle(p,team);
  p.swatch(1);
  if(armor)breastplate(p,armor,team);
  else {
    const sash=[[-.173,.439,-.142],[-.137,.402,-.174],[-.099,.349,-.195],[-.048,.294,-.19],
      [.006,.243,-.173],[.054,.204,-.162],[.096,.139,-.141],[.137,.058,-.114]];
    const lane=t=>sash.map(([x,y,z])=>[x+t*.033,y+t*.028,z+.009*t*t]);
    const width=6;
    for(let j=0;j<=width;j++) {
      const t=j*2/width-1;
      lane(t).forEach((pt,k)=>{
        const i=p.vertex(pt,cloth,j/width,k/(sash.length-1),.97-.18*t*t);
        if(j&&k)p.i.push(i-sash.length-1,i-sash.length,i,i-sash.length-1,i,i-1);
      });
    }
    for(const s of [-1,1]) {
      p.tube(low,lane(s),.005);
      if(hero) {
        p.tube(gold,lane(s*.82),.0024,5);
        p.tube(edge,lane(s*.7),.0018,5);
      }
    }
    // Sun brooch with hammered rays.
    p.oval(dark,[-.103,.36,-.207],[.065,.065,.022],zero,n);
    p.oval(gold,[-.103,.36,-.218],[.059,.059,.016],zero,n);
    p.oval(iron,[-.103,.36,-.224],[.049,.049,.015],zero,n);
    p.oval(gold,[-.103,.36,-.234],[.021,.021,.009]);
    if(hero) for(let i=0;i<12;i++) {
      const a=TAU*i/12;
      p.patch(gold,[[-.103+.014*sin(a-.5),.36+.014*cos(a-.5),-.24],
        [-.103+.045*sin(a),.36+.045*cos(a),-.237],[-.103+.014*sin(a+.5),.36+.014*cos(a+.5),-.24]]);
    }
  }
  if(hero) {
    // Embossed chevrons and two burnished trim strips on the front of the belt.
    for(let i=0;i<11;i++) {
      const a=(i-5)*.245;
      const pt=(d,y)=>[.187*sin(a+d),y,-.145*cos(a+d)];
      p.tube(cut,[pt(-.096,.036),pt(0,-.003),pt(.096,.036)],.005);
      p.oval(bronze,pt(0,.024),[.006,.007,.006],zero,6);
    }
  }
  p.rings(hide,[[-.03,.18,.137],[.012,.184,.142],[.062,.176,.137]],n);
  for(const y of [-.021,.046]) p.rings(gold,[[y,.182,.142],[y+.009,.183,.142]],n);
  p.oval(bronze,[0,.013,-.143],[.062,.051,.016]);
  p.oval(gold,[0,.013,-.156],[.033,.03,.012]);
  for(let i=0;i<14;i++) {
    const a=TAU*i/14, y=-.232+.026*cos(4*a);
    const tip=(t,d,h)=>[d*sin(a+t),h,d*.79*cos(a+t)];
    p.patch(i%2?cut:hide,[tip(-.214,.18,-.028),tip(-.213,.226,y+.025),tip(0,.23,y),tip(.213,.226,y+.025),tip(.214,.18,-.028)]);
    p.oval(bronze,tip(0,.231,y+.036),[.011,.012,.011],zero,5);
  }
  p.patch(cloth,[[-.085,-.031,-.152],[-.099,-.249,-.197],[0,-.319,-.206],[.095,-.245,-.194],[.078,-.031,-.151]]);
  p.tube(gold,[[-.087,-.234,-.198],[0,-.295,-.21],[.087,-.233,-.198]],.007);
  p.mesh(chest).name='Cuirass';
}

function legs(hips,s,skin,hero,team,bronze) {
  const hip=group(hips,s*.102,0,0), knee=group(hip,0,-.454,0);
  const p=new Part(hero), n=hero?16:8;
  p.rings(skin,[[-.496,.048,.056],[-.419,.067,.078],[-.259,.082,.102],[-.162,.094,.11,0,0,.75],[0,.089,.088,0,0,.4]],n);
  p.rings(hem[team],[[-.165,.095,.116],[-.132,.096,.121],[-.015,.101,.117]],n);
  p.mesh(hip);
  const q=new Part(hero);
  q.rings(skin,[[-.42,.041,.047],[-.315,.038,.045,.011],[-.164,.063,.078,.02],[-.041,.066,.069],[.025,.057,.06]],n);
  q.oval(bronze,[0,-.008,-.049],[.073,.08,.053]);
  q.rings(bronze,[[-.354,.047,.067,0,0,.74],[-.236,.056,.08,.009],[-.12,.073,.1,.016],[-.038,.073,.088]],n,zero,zero,1,5.28);
  q.tube(gold,[[0,-.34,-.065],[0,-.16,-.086],[0,-.041,-.091]],.005);
  for(const [y,r] of [[-.07,.073],[-.266,.059],[-.338,.053]]) {
    q.rings(hide,[[y-.017,r,r+.015,.009],[y+.012,r+.003,r+.015,.009]],n);
    q.oval(gold,[s*r,y,-.008],[.009,.013,.014],zero,6);
  }
  q.rings(hide,[[-.474,0,0,-.063],[-.474,.062,.147,-.065],[-.445,.067,.149,-.065],
    [-.426,.065,.144,-.063],[-.393,.054,.072,-.011],[-.338,.051,.058]],n);
  q.oval(skin,[0,-.426,-.118],[.063,.038,.088]);
  for (const z of [-.146,-.082])
    q.oval(cut,[0,-.425,z],[.069,.05,.021],[.21,0,0]);
  q.mesh(knee).name=s===1?'Right shin':'Left shin';
  return {s,hip,knee};
}

// Repeat the cuff motif in a wider fan across the outer shoulder. All
// individual plates and bindings are baked into the joint's existing mesh.
function regalia(p,armor,side=0) {
  if(!armor||!metals[armor])return;
  const {metal,rim:edge,gem}=finish(armor);
  const arm=side!==0, n=arm?5:8, step=arm?.56:TAU/n, scale=arm?1:.55;
  const point=(i,h,d=0)=>{
    const a=arm?side*(Math.PI/2+(i-2)*step):i*step;
    const r=arm?.108+d:.059+.014*h+d*scale;
    return [r*sin(a),arm?-.103+h*.174:-.236+h*.113,(r+(arm?.023:.006))*cos(a)];
  };
  const trim=(pts,width=.005)=>p.tube(edge,pts,scale*width,4);
  const line=(pts,width=.004)=>p.tube(gem,pts,scale*width,4);
  // Fold each leaf along a raised rib. The taper can face either direction.
  function leaf(i,lo,hi,width,offset,bend=0,base=0) {
    const mid=lo+(hi-lo)*.41;
    const root=point(i,lo,base),tip=point(i+bend,hi,offset);
    const l=point(i-width,mid,base+.006),r=point(i+width,mid,base+.006);
    const rib=point(i,mid,base+.022);
    p.patch(metal,[root,l,rib]);p.patch(metal,[root,rib,r]);
    p.patch(edge,[l,tip,rib]);p.patch(metal,[rib,tip,r]);
    line([root,rib,tip],.0037);
    if(p.detail)trim([root,l,tip,r,root],.0026);
  }
  for(let j=0;j<n;j++){
    if(armor===1){ // Stepped heavy iron lames and square rivet heads
      for(let k=0;k<3;k++){
        const y=.32*k,lo=arm?y-.22:y,hi=y+.32,d=.021+.009*k;
        const plate=[point(j-.5,lo,d),point(j+.5,lo,d),point(j+.5,hi,d-.012),point(j-.5,hi,d-.012)];
        p.patch(metal,plate);
        trim(plate.slice(0,2),.01);
        if(p.detail)p.oval(silver,point(j,lo+.08,d),[.008,.008,.008].map(x=>x*scale),zero,5);
      }
    }else if(armor===2){ // A shell of jade lozenges
      leaf(j,.86,arm?-.46:0,.59,.029,-.28);
      const rim=point(j,.61,.036);
      p.oval(gold,rim,[.018,.031,.018].map(x=>x*scale),zero,6);
      p.oval(gem,point(j,.61,.042),[.016,.024,.017].map(x=>x*scale),zero,6);
    }else if(armor===3){ // Raised ermine rolls edged in a crown of pearls
      const r=[.057,.078,.057].map(x=>x*scale);
      p.oval(linen,point(j,.34,.024),r,zero,p.detail?11:6,.09);
      p.tube(metal,[point(j-.5,.68,.04),point(j,arm?1.35:.96,.062),point(j+.5,.68,.04)],.01*scale,5);
      p.oval(gem,point(j,.34,.081),[.012,.02,.012].map(x=>x*scale),zero,6);
    }else if(armor===4) { // Dune Silk · pleated, scalloped fabric and drop beads
      const at=(u,h)=>point(j+u,h,.014+.007*cos(Math.PI*u*2));
      const y=arm?-.34:0;
      const fold=[at(-.51,.78),at(-.51,y+.15),at(0,y),at(.51,y+.15),at(.51,.78)];
      const high=at(0,.94);
      for(let k=0;k<4;k++)p.patch(k<2?metal:edge,[high,fold[k],fold[k+1]]);
      line(fold.slice(1,4));
      p.oval(gold,fold[2],[.009,.014,.009].map(x=>x*scale),zero,6);
    } else if(armor===5) { // Tideguard · overlapping swept fins
      leaf(j,.08,arm?1.28:.99,.52,.037,.72);
      trim([point(j-.46,.31,.013),point(j,.25,.022),point(j+.44,.35,.014)]);
    } else if(armor===6) { // Cinderplate · blackened ribs and furnace vents
      const at=(u,h,d=.023)=>point(j+u,h,d);
      for(let k=0;k<3;k++){
        const lo=k*.29,hi=lo+.23;
        p.patch(k===2?edge:metal,[at(-.47,lo),at(.47,lo),at(.47,hi),at(-.47,hi)]);
        line([at(-.37,hi,.026),at(.37,hi,.026)],.009);
      }
      p.tube(edge,[at(-.47,0),at(-.47,.48,.032),at(-.47,arm?1.12:.95)],[.012*scale,.014*scale,.002*scale],5);
    } else if(armor===7) { // Thornhide · an alternating crown of leaves and thorns
      leaf(j,.79,arm?-.23:.02,.51,.024,.32);
      p.tube(cut,[point(j,.49,.013),point(j,.67,.044),point(j,arm?1.3-(j%2)*.21:.99,.059)],
        [.023*scale,.014*scale,.0005],5);
    } else if(armor===8) { // Moonveil · linked arcs with hanging crystals
      for(let k=0;k<2;k++){
        const arc=Array.from({length:7},(_,i)=>point(j+i/6-.5,.44+.31*k-.29*sin(i*Math.PI/6),.019));
        if(k===0)trim(arc,.009);else line(arc,.006);
      }
      crystal(p,point(j,arm?.02:.15,.024),[.013,.031,.013].map(x=>x*scale),[lapis,edge,metal,gem,silver],5);
    } else if(armor===9) { // Sunforged · alternating long and short gilded rays
      leaf(j,.05,arm?1.5-(j%2)*.39:1-(j%2)*.23,.45,.044);
      p.oval(amber,point(j,.22,.025),[.014,.021,.014].map(x=>x*scale),zero,7);
    } else if(armor===10) { // Frostscale · two staggered rows of fluted scales
      leaf(j,.51,arm?-.31:.015,.56,.023);
      leaf(j+.5,.98,.32,.54,.04,0,.014);
    } else { // Obsidian · tall, asymmetric shards
      const a=point(j-.48,.09,.013), b=point(j+.46,.14,.013);
      const tip=point(j-.21,arm?1.43-(j%3)*.19:1-(j%3)*.1,.038);
      const ridge=point(j+.19,.61,.058);
      p.patch(metal,[a,b,ridge]); p.patch(edge,[a,ridge,tip]);p.patch(metal,[b,tip,ridge]);
      line([a,ridge,tip]);
    }
  }
}

function bracer(parent,skin,detail,team,fp=false,armor=0) {
  const bronze=metals[armor]??metals[0];
  const p=new Part(detail), n=detail?32:8;
  // Rounded, closed joints keep the arm solid at grazing camera angles.
  p.rings(skin,[[-.353,0],[-.345,.027,.026],[-.317,.039,.037],[-.232,.043,.046],[-.148,.054,.061],[-.079,.064,.067],
      [-.026,.063,.061],[.02,.048,.052],[.036,.034,.036],[.042,0]],n);
  p.rings(hide,[[-.276,.048,.045],[-.188,.053,.06],[-.099,.068,.073]],n);
  for(const [y,r] of [[-.11,.073],[-.252,.053]]) {
    p.rings(bronze,[[y-.018,r-.005,r],[y-.016,r,r+.002],[y+.015,r+.002,r+.003],[y+.017,r-.004,r]],n);
    if(detail) for(const j of [-.014,.012])
      p.rings(gold,[[y+j,r+.002,r+.004],[y+j+.0035,r+.002,r+.004]],n);
    if(detail) {
      // Alternating recessed and raised chevrons cut into the cuff.
      for(let i=0;i<24;i++) {
        const a=TAU*i/24;
        const pt=(d,v)=>[(r+.0015)*sin(a+d),y+v,(r+.003)*cos(a+d)];
        p.tube(dark,[pt(-.12,.007),pt(0,-.006),pt(.12,.007)],.00135,4);
        p.tube(gold,[pt(-.116,.009),pt(0,-.003),pt(.116,.009)],.00115,4);
        if(i%3===0)p.oval(gold,pt(0,.005),[.0029,.003,.0029],zero,5);
      }
    }
  }
  p.rings(banner[team],[[-.235,.056,.057],[-.128,.069,.077]],n);
  if(detail) {
    if(!armor)for(let i=0;i<9;i++) {
      const a=TAU*i/9, at=(t,r,y)=>[sin(a+t)*r,y,cos(a+t)*(r+.005)];
      p.tube(trim[team],[at(-.34,.057,-.224),at(0,.069,-.15),at(.34,.057,-.224)],.0027);
      p.oval(gold,at(0,.057,-.208),[.005,.006,.005],zero,6);
    }
    const tilt=[.06,0,.066];
    const q=new T.Quaternion().setFromEuler(new T.Euler(...tilt));
    const cuff=(a,y,r)=>new T.Vector3(sin(a)*r,y,cos(a)*r)
      .applyQuaternion(q).add(new T.Vector3(0,-.29,0)).toArray();
    p.rings(seam,[[-.025,.041],[-.021,.048],[.02,.05],[.026,.046]],n,[0,-.29,0],tilt);
    p.rings(hide,[[-.022,.033],[-.022,.047],[-.02,.049],[-.016,.05],[.014,.052],[.021,.051],[.023,.047],[.023,.036]],
      n,[0,-.29,0],tilt);
    for(const y of [-.018,.016]){
      const r=y<0?.05:.052;
      p.rings(cut,[[y-.001,r],[y,r+.001],[y+.001,r]],n,[0,-.29,0],tilt);
      const h=y*.72;
      for(let j=0;j<36;j++) {
        const a=j*TAU/36;
        p.tube(thread,[cuff(a,h-.0006,r),cuff(a+.11,h+.0006,r)],.00084,4);
      }
    }
    for(let j=0;j<8;j++){
      const a=TAU*j/8;
      p.oval(dark,cuff(a,0,.051),[.005,.005,.005],zero,7);
      p.oval(bronze,cuff(a,0,.053),[.0047,.0047,.0047],zero,7);
    }
  }
  regalia(p,armor);
  p.mesh(parent,!fp).name='Bracer';
}

// Follow the finger bones with a continuous surface. The palm side narrows
// at the joint creases, and each fingertip rounds over to a soft pad.
function digit(p,skin,anchors,radius,detail,thumb=false) {
  const count=detail?16:7;
  if(!detail) {
    p.tube(skin,anchors,[radius*1.12,radius,radius*.92,radius*.77],count);
    return;
  }
  const curve=new T.CatmullRomCurve3(anchors.map(V));
  const rings=thumb
    ? [[0,1.55],[.15,1.51],[.25,1.41],[.33,1.28],[.44,1.09],[.6,1.02],[.65,1.035]]
    : [[0,1.05],[.15,1.04],[.29,1],[.33,1.06],[.375,1],[.49,.965],[.59,.92],[.64,.95]];
  rings.push([.66,.94],[.68,.917],[.71,.93],[.76,.9],[.85,.89],[.945,.845],[1,.78]);
  const pts=rings.map(([t])=>curve.getPoint(t).toArray());
  const r=rings.map(([,size])=>size*radius);
  const tip=curve.getPoint(1),dir=curve.getTangent(1);
  for(let i=1;i<=4;i++) {
    const a=i*Math.PI/8;
    pts.push(tip.clone().addScaledVector(dir,sin(a)*radius*.84).toArray());
    r.push(radius*.78*cos(a));
  }
  p.tube(skin,pts,r,count);
  // Small colour changes across the knuckles avoid hard dark lines.
  const crease=[skin[0].clone().multiplyScalar(.84),4];
  const [u,v]=[curve.getPoint(.676),curve.getPoint(.69)];
  p.tube(crease,[u.toArray(),v.toArray()],radius*.927,count);
  if(thumb) {
    const s=tip.x>0?1:-1;
    const angle=Math.atan2(dir.x,-dir.z);
    const rot=[0,-angle,s*.29];
    const q=new T.Quaternion().setFromEuler(new T.Euler(...rot));
    const at=(x,y,z)=>new T.Vector3(s*x,y,z).applyQuaternion(q)
      .add(tip).toArray();
    const nail=[skin[0].clone().lerp(new T.Color(0xeba893),.42),4];
    const edge=[nail[0].clone().lerp(new T.Color(0xe1ccab),.46),4];
    p.oval(crease,at(.0103,0,.0023),[.0037,.0094,.0118],rot,14);
    p.oval(nail,at(.0113,0,.002),[.0037,.0088,.0112],rot,16);
    p.tube(edge,[at(.013,-.006,-.0045),at(.0145,0,-.0069),at(.013,.006,-.0045)],
      [.00032,.0011,.00032],6);
  }
}

// Both hands can open for a ledge or close around a shared grip.
function hand(parent,s,skin,detail,fp=false,closed=s>0) {
  parent.name=s===1?'Right hand':'Left hand';
  const p=new Part(detail), n=detail?24:8;
  p.rings(hide,[[-.033,0,0,0,s*.032],[-.032,.013,.038,0,s*.032,.64],[-.023,.022,.048,0,s*.026,.75],
    [-.008,.029,.054,-.002,s*.023],[.019,.035,.057,-.002,s*.015],
    [.044,.039,.052,0,s*.009],[.071,.041,.048,0,s*.002],[.086,.038,.041],[.093,.027,.03],[.098,0]],
    n,zero,[Math.PI/2,0,0]);
  if(detail) {
    // Glove gussets, reinforced seams and a raised patch on the heel.
    for(let j=0;j<3;j++) {
      const y=j*.022-.02;
      p.tube(cut,[[s*.048,y,-.005],[s*.05,y,.026],[s*.036,y,.062]],[.004,.003,.002],6);
      p.oval(bronze,[s*.05,y,.018],[.004,.005,.005],zero,8);
    }
    const welt=[[s*.045,.036,.003],[s*.018,.053,.022],[-s*.011,.047,.042],
      [-s*.026,.025,.048],[-s*.029,-.002,.039],[-s*.027,-.021,.039],[-s*.02,-.037,.045]];
    p.tube(seam,welt,.0055);
    p.tube(cut,welt.map(([x,y,z])=>[x-s*.003,y,z+.002]),.0037);
    p.tube(cut,[[-s*.011,-.039,.017],[-s*.017,-.029,.017],[-s*.019,-.011,.009],[-s*.015,.008,.001]],
      [.001,.0033,.0028,.0013]);
    for(let i=1;i<6;i++){
      const [x,y,z]=welt[i],a=[x-s*.006,y-.002,z+.003];
      p.tube(thread,[a,[a[0],a[1]+.004,a[2]+.005]],.00084,4);
    }
  }
  for(let i=0;i<4;i++) {
    const y=.035-i*.023, r=[.0126,.0127,.0118,.0106][i];
    const z=[-.012,-.016,-.013,-.007][i],drop=i===3?.006:0;
    const a=[s*.034,y,z+.006], b=[s*.023,y,-.039+drop];
    const spread=[.006,.001,-.003,-.008][i];
    const c=closed?[-s*.008,y-.0008,-.042+drop]:[.002+.005*i,y+spread*.5,-.066+.004*i];
    const d=closed?[-s*.027,y-.001,-.016+drop]:
      [[.022,.03,.039,.046][i],y+spread,[-.09,-.095,-.078,-.061][i]];
    digit(p,skin,[a,b,c,d],r,detail);
    const end=[s*.027,y,-.029+drop],ring=[s*.026,y,-.033+drop];
    p.tube(hide,[[s*.036,y,.01],a,end,ring],[r+.004,r+.004,r+.0025,r+.001],detail?14:7);
    if(detail) {
      p.tube(cut,[end,ring],[r+.0034,r+.0027],14);
      p.tube(seam,[ring,[s*.025,y,-.034+drop]],r+.002,14);
      p.oval(hide,[s*.037,y,-.006],[r+.003,r+.002,r+.012],[0,-s*.22,0],10);
    }
  }
  const thumb=closed
    ? [[s*.002,.004,.051],[-s*.025,.019,.042],[-s*.046,.021,.023],[-s*.048,.018,-.007]]
    : [[s*.004,.007,.049],[-s*.023,.033,.03],[-s*.044,.052,.001],[-s*.056,.048,-.03]];
  digit(p,skin,thumb,.0167,detail,true);
  if(detail) {
    const curve=new T.CatmullRomCurve3(thumb.map(V));
    const ring=t=>curve.getPoint(t).toArray();
    p.tube(hide,[thumb[0],ring(.12),ring(.24),ring(.31),ring(.345),ring(.36)],
      [.031,.029,.027,.0253,.0244,.02],18);
    p.tube(cut,[ring(.308),ring(.33),ring(.345),ring(.356)],
      [.0258,.0254,.0248,.022],18);
    p.tube(cut,[[s*.009,.016,.06],[-s*.018,.036,.045],[-s*.024,.046,.027]],.0044);
    p.oval(bronze,[-s*.018,.037,.046],[.007,.006,.006],zero,10);
  } else p.tube(hide,thumb.slice(0,2),[.031,.025],7);
  return p.mesh(parent,!fp);
}

// Only draw one glove per hand. The right hand starts closed, the left open.
function handsFor(palm,s,skin,detail,fp=false) {
  const normal=hand(palm,s,skin,detail,fp);
  // Build detailed fingers before the first climb frame. Distant fighters
  // can still allocate their cheaper alternate on demand.
  let alternate=fp?hand(palm,s,skin,detail,fp,s<0):null;
  if(alternate)alternate.visible=false;
  return closed=>{
    const swap=closed!==(s>0);
    if(swap&&!alternate)alternate=hand(palm,s,skin,detail,fp,closed);
    normal.visible=!swap;
    if(alternate)alternate.visible=swap;
  };
}

function arms(chest,s,skin,hero,team,armor) {
  const bronze=metals[armor]??metals[0];
  const upper=group(chest,s*.234,.39,0), lower=group(upper,0,-.318,0), palm=group(lower,0,-.353,0);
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
  p.rings(bronze,[[-.105,.094,.116],[-.065,.099,.124],[.014,.105,.127],[.068,.074,.087],[.09,0,0]],n);
  p.rings(gold,[[-.111,.088,.114],[-.106,.097,.12],[-.092,.099,.12]],n);
  p.rings(hem[team],[[-.067,.1,.126],[-.051,.103,.127]],n);
  if(hero&&!armor) for(let j=0;j<12;j++) {
    const a=j*TAU/12;
    const at=(d,y,rx,rz)=>[rx*sin(a+d),y,rz*cos(a+d)];
    p.oval(gold,at(0,-.031,.103,.126),[.007,.007,.007],zero,7);
    p.tube(gold,[at(-.17,-.02,.105,.128),at(0,.041,.093,.113),at(.17,-.02,.105,.128)],.0035,5);
    p.tube(dark,[at(-.14,-.018,.106,.13),at(0,.025,.103,.122),at(.14,-.018,.106,.13)],.0025,5);
  }
  regalia(p,armor,s);
  p.mesh(upper).name='Pauldron';
  bracer(lower,skin,hero,team,false,armor);
  const grip=handsFor(palm,s,skin,hero);
  return {s,upper,lower,palm,grip};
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
const accents=[bronze,silver,jade,shade(0x9e1737,7),gold,foam,lava,gleam(0x8ad573,1.35),lilac,sunlight,ice,arcane];
const finish=id=>({metal:metals[id],rim:trims[id],gem:accents[id]});
const faceZ=[Math.PI/2,0,0];

// Offset, depth, size and hanging loop for the rune and charm. Keeping the
// mounts on solid surfaces leaves the disc aperture and comet cores visible.
const mounts={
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
    if(twin) {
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
    } else {
      const arc=[[s*.013,.11,.012],[s*.006,.151,.033],[s*.033,.163,.022],
        [s*.026,.199,.025],[s*.064,.229,.038],[s*.053,.254,.042],[0,.287,.052]];
      p.tube(spark,arc,.005,5);
      if(p.detail)p.tube(ice,arc.map(([x,y,z])=>[x,y,z+.004]),.0018,5);
    }
  }
  p.tube(twin?bronze:iron,[[-span,.264,0],[-span*.6,.234,0],[0,.223,0],
    [span*.6,.234,0],[span,.264,0]],[.015,.019,.022,.019,.015]);
  p.oval(twin?gold:silver,[0,.225,.001],[.029,.027,.022],zero,n);
  if(!twin){
    crystal(p,[0,.302,0],[.076,.08,.074],[lapis,cobalt,shade(0x116cda,7),spark,ice]);
    const bolt=[[.026,.359,.052],[-.028,.294,.076],[.007,.294,.078],[-.019,.247,.054]];
    p.tube(ice,bolt,[.001,.009,.008,.001],6);
    for(const s of [-1,1]) {
      const line=[[s*.081,.245,.009],[s*.073,.285,.022],[s*.092,.309,.019],
        [s*.071,.328,.02],[s*.068,.349,.014],[s*.026,.369,.009]];
      p.tube(spark,line,[.004,.006,.004,.005,.004,.002],5);
      if(p.detail)p.tube(ice,line.map(([x,y,z])=>[x,y,z+.004]),.0017,4);
    }
  }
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
  if(day){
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
const spearLength=3, viewLength=.59, gripTwist=2.48;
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

function equip(weapon,hero,rune,charm) {
  const p=new Part(hero), n=hero?18:8, heavy=weapon>=3;
  if(weapon===6)sunDisc(p);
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
      p.oval(stone,[0,.065,-.008],[.076,.063,.069],[.13,.23,.42],hero?25:8,hero?.078:.125);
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
    p.oval(heavy?iron:stone,[0,.317,-.047],[.079,.066,.063],zero,hero?24:7,.078);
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
    p.rings(wood,[[-.175,.009],[-.157,.046],[-.126,.042],[-.118,.029],[.103,.032],[.23,.041],
      [.332,.069],[.458,.084],[.506,.067],[.536,.008]],n,zero,zero,0,TAU,.054);
    if(hero) for(let i=0;i<15;i++) {
      const a=i*TAU/15, pt=(y,r,t)=>[r*sin(a+t),y,r*cos(a+t)];
      p.tube(i%3===0?dark:cut,[pt(.122,.031,0),pt(.215,.04,.05),pt(.332,.069,.016),
        pt(.42,.082,.115),pt(.46,.084,.122),pt(.51,.062,.157)],[.001,.002,.003,.002,.003,.001],4);
    }
    for(const y of [-.129,-.088,.094,.141,.258,.45]) {
      const r=y>.4?.092:y>.2?.058:y<-.1?.047:.039;
      p.rings(heavy?bronze:hide,[[y-.014,r-.005],[y-.012,r],[y+.012,r],[y+.014,r-.005]],n);
      if(hero) p.rings(heavy?gold:cut,[[y-.003,r+.001],[y+.003,r+.001]],n);
    }
    if(heavy) {
      p.rings(iron,[[.267,.058],[.326,.087],[.408,.105],[.44,.098],[.468,.092],[.526,.079],[.557,.01]],n);
      for(let i=0;i<8;i++) {
        const a=i*TAU/8,pt=(y,r)=>[r*sin(a),y,r*cos(a)];
        p.tube(bronze,[pt(.269,.056),pt(.333,.093),pt(.401,.118),pt(.475,.099),pt(.532,.064),pt(.556,.007)],
          [.009,.018,.022,.018,.012,.004],6);
        p.oval(gold,pt(.4,.138),[.014,.014,.014],zero,7);
      }
      p.rings(gold,[[.423,.12],[.432,.119]],n);
    } else for(let i=0;i<7;i++) {
      const a=i*TAU/7;
      p.oval(stone,[.078*sin(a),.392,.078*cos(a)],[.022,.042,.025],zero,7,.14);
    }
  }
  if(!hero)inlay(p,weapon,rune,charm,false);
  return p.geometry();
}

const wide=weapon=>weapon===8||weapon===11||weapon===17;
const floats=weapon=>weapon===9||weapon===12||weapon===15;
function attackPhase(weapon,attack) {
  // Shorten the return for quick stones so repeated throws still finish.
  return max(0,1-(1-attack)*(weapon===3?1.56:weapon===0?1.14:weapon===6?1.4:1));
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
  return (1.16*ease((t-.052)/.125)-.16*ease(t/.052))*ease(attack/.75);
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
function swingPath(path,attack,swing){
  if(!attack)return 0;
  const t=1-attack, back=swing===1, overhead=swing===2;
  const wind=back?.23:.16;
  // Accelerate through centre without moving the contact instant.
  const sweep=1-2*ease((t-wind)/(.55-wind));
  const across=sweep*(1+.31*(1-sweep*sweep));
  path.side=overhead?0:back?-across:across;
  path.high=overhead?across:path.side*(back?.40:.83);
  path.reach=1-across*across;
  return ease(t/wind)*ease(attack/.45);
}
const blend=(a,b,t)=>a+(b-a)*t;

// Close-ups reuse the full-detail base model across all jewel combinations.
// Remote fighters share single-draw geometry, keyed by visible selections only.
const bases=[], ornaments=[], remotes=[], medals=[], halos=[];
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
function inventory(palm,hero,fp=false) {
  const pivot=group(palm);
  pivot.userData.inventory=true;
  let current=-1, currentKit=-1, item, jewels, award, spirit, aura;
  return (weapon,attack,time,dead,kit,mastery=0,relic=-1,hidden=false) => {
    pivot.visible=!hidden;
    if(weapon!==current || kit!==currentKit) {
      const {rune,charm}=attachments(kit,weapon);
      const key=weapon*16+rune*4+charm;
      const geometry=hero ? bases[weapon]??=equip(weapon,true)
        : remotes[key]??=equip(weapon,false,rune,charm);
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
    item.visible=family!==0 || attack<.19;
    const hit=sin(Math.PI*attack),orb=floats(weapon),disc=weapon===6;
    const yaw=lance?(fp?-.24-gripTwist:Math.PI):mounts[weapon]?(fp?-.68:hero?-2.47:-Math.PI):0;
    item.rotation.y=yaw+(orb?.21*sin(time*1.8):wide(weapon)?.31*hit:0);
    item.position.y=orb?.014+.011*sin(time*2.9):0;
    item.scale.setScalar((orb||disc)&&item.visible?1-.57*attack/.19:1);
    // The shaft stays fixed to the driving hand. Keep grip spacing constant
    // in camera space even when portrait framing scales the gloves down.
    if(lance)item.scale.y=fp?viewLength/palm.scale.y:hero?.58:1;
    if(aura?.visible) {
      aura.rotation.set(orb?.18*sin(time*2):0,disc?0:time*(orb?1.3:5.4),disc?time*.73:0);
      aura.scale.setScalar(weapon===7?1+.056*sin(time*20):1);
    }
    if(hero) {
      const level=min(5,max(0,Math.floor(mastery/5)));
      if(award)award.visible=level>0;
      if(level) {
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
    pivot.rotation.x=lance?0:sling ? -.25+.11*sin(3*time)-TAU*(1-attack)
      : wide(weapon)?-.165:disc?-.086+.08*sin(time*1.4):-.12;
    pivot.rotation.z=lance?0:.03*sin(2*time)+dead+(weapon===10?.068*sin(3*time):0);
  };
}

// Item buffers come from the global kit cache. All rig buffers belong to the model.
export function retireModel(model) {
  model.root.removeFromParent();
  model.root.traverse(o=>{
    if(o.isMesh){
      for(let n=o.parent;n;n=n.parent) if(n.userData.inventory&&o.material===material)return;
      o.geometry.dispose();
      if(o.material!==material)o.material.dispose();
    }
  });
}

// Keep silhouettes readable in distant lanes without drawing the individual
// engraved plates, scarf, fingers and pendants for every distant fighter.
function distantWarrior(root,team,skin,metal,armor) {
  const p=new Part(false);
  p.rings(metal,[[.87,.17,.14],[1.28,.253,.153],[1.44,.176,.106],[1.54,.084,.089]],7);
  p.rings(banner[team],[[.58,.226,.172],[.95,.172,.154]],7);
  p.oval(banner[team],[0,1.41,0],[.248,.098,.181]);
  p.oval(dark,[0,1.604,-.026],[.116,.126,.13]);
  p.rings(metal,[[1.609,.127,.15,-.023],[1.715,.119,.132],[1.794,.031,.015]],7);
  if(armor){
    const head=p.p.length;
    headpiece(p,armor,team,true);
    for(let i=head;i<p.p.length;i+=3){p.p[i+1]+=1.68;p.p[i+2]-=.034;}
    const torso=p.p.length;
    breastplate(p,armor,team,true);
    for(let i=torso;i<p.p.length;i+=3)p.p[i+1]+=.92;
  }else{
    p.oval(banner[team],[0,1.808,.049],[.048,.126,.213]);
    p.tube(banner[team],[[-.131,1.37,-.15],[.11,1.008,-.144]],.041);
  }
  for(const s of [-1,1]) {
    p.tube(skin,[[s*.211,1.316,.03],[s*.291,.991,.05],[s*.26,.91,-.24]],[.094,.074,.061],6);
    p.oval(metal,[s*.245,1.316,0],[.115,.091,.128]);
    p.tube(hide,[[s*.105,.755,0],[s*.147,.435,-.051],[s*.165,.064,.045]],[.106,.078,.053],5);
    p.oval(hide,[s*.168,.059,-.034],[.068,.052,.129]);
  }
  const mesh=p.mesh(root,false);
  mesh.name='Distant';
  mesh.visible=false;
  return mesh;
}

// Work in chest space so a moving torso, a crouch or a steep aim cannot
// separate the two hands from the same shaft. All temporaries are per rig.
function spearArms(arms,hips,chest,hero) {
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
  return (thrust,pitch,aim,guard,breath,weight=1)=>{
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
      back.set(s*.88,-.79,.14).applyQuaternion(local);
      side.crossVectors(axis,back).normalize();
      back.crossVectors(side,axis);
      orientation.setFromRotationMatrix(basis.makeBasis(side,axis,back));
      wristOffset.copy(back).multiplyScalar(heel).addScaledVector(axis,s<0?spacing:0);
      // Move the whole grip instead of stretching the arm at steep pitches.
      line.copy(rear).add(wristOffset).sub(upper.position);
      const d=line.length();
      if(d>a+b-.004)rear.addScaledVector(line,(a+b-.004-d)/d);
    }
    for(const {s,upper,lower,palm,wristOffset,orientation} of arms) {
      tip.copy(rear).add(wristOffset).sub(upper.position);
      const d=tip.length();
      line.copy(tip).normalize();
      // Triangle at the shoulder. The pole keeps each elbow outside the ribs.
      const along=(a*a-b*b+d*d)/(2*d);
      pole.set(s*.83,-1,.37).applyQuaternion(local);
      pole.addScaledVector(line,-pole.dot(line)).normalize();
      elbow.copy(line).multiplyScalar(along).addScaledVector(pole,Math.sqrt(max(0,a*a-along*along)));
      fore.subVectors(tip,elbow).normalize();
      target.setFromUnitVectors(down,elbow.normalize());
      upper.quaternion.slerp(target,weight);
      bone.setFromUnitVectors(down,fore);
      lower.quaternion.slerp(target.invert().multiply(bone),weight);
      target.copy(bone).invert().multiply(orientation);
      palm.quaternion.slerp(target,weight);
      offset.set(0,0,-heel).applyQuaternion(target);
      offset.y-=b;
      palm.position.lerp(offset,weight);
    }
  };
}

export function createWarrior(team,index,hero=false,armor=0) {
  index=index&3;
  if(!Number.isInteger(armor)||!metals[armor])armor=0;
  const skin=skins[[0,1,3,4][index]], metal=metals[armor]??metals[0];
  const root=group(), rig=group(root), hips=group(rig,0,.94,0), chest=group(hips), head=group(chest,0,.761,-.034);
  body(chest,team,hero,skin,metal,armor);
  crown(head,team,index,hero,skin,metal,armor);
  const strides=[-1,1].map(s=>legs(hips,s,skin,hero,team,metal));
  const reach=[-1,1].map(s=>arms(chest,s,skin,hero,team,armor));
  const scarf=group(chest,.125,.446,.148), fabric=new Part(hero);
  for(let k=0;k<4;k++){
    const x=k*.026-.05;
    fabric.patch(k===0?gold:banner[team],[[x,0,0],[x+.028,0,0],[x+.056,-.39,.159],[x+.018,-.436,.167]]);
  }
  fabric.mesh(scarf,false);
  const item=inventory(reach[1].palm,hero), path={};
  const poseSpear=spearArms(reach,hips,chest,hero);
  const distant=hero?null:distantWarrior(root,team,skin,metal,armor);
  let phase=index*2.5, pace=0, low=0, block=0;
  function update({time=0,speed=0,weapon=0,kit=0,attack=0,swing=0,dead=0,pitch=0,aim=0,
    crouch,slide,climb,climbProgress=0,ladderPhase,air,landing,guard,downed,reviving,win,mastery,relic,feet,far},dt=.016) {
    pace+=(speed-pace)*(1-Math.exp(-16*dt));
    low+=((downed||slide?1.3:crouch||reviving?1:0)-low)*(1-Math.exp(-16*dt));
    block+=(Number(guard>0)-block)*(1-Math.exp(-28*dt));
    phase+=dt*(5+7*pace);
    if(distant){
      distant.visible=!!(far&&!climb&&!downed&&!dead&&!guard&&!attack&&!win&&!reviving);
      rig.visible=!distant.visible;
      if(distant.visible) {
        distant.scale.y=1-.29*low;
        distant.position.y=.049*abs(sin(phase))*pace;
        distant.rotation.z=.05*pace*sin(phase);
        return;
      }
    }
    attack=attackPhase(weapon,attack);
    const melee=weaponSlot(weapon)===2,lance=weapon===SPEAR;
    if(melee&&(climb||downed||reviving||win))attack=0;
    const strike=melee&&!lance?swingPath(path,attack,swing)*(1-block)*(1-dead):0;
    const thrust=lance?thrustPath(attack)*(1-block)*(1-dead):0;
    const rungs=climb?onRungs(climbProgress,ladderPhase):0;
    const cycle=rungs?cos(ladderPhase):0;
    const ledge=climb?overLedge(climbProgress,ladderPhase):0;
    const lowWall=lowLedge(climb);
    const lift=ease(ledge/.20)*ease((1-ledge)/.26);
    const press=ease((ledge-.19)/(LEDGE_LIP-.19));
    const tuck=ease((ledge-.23)/.37)*ease((1-ledge)/.36)*(1-rungs);
    const jump=air&&!climb?1:0;
    const run=pace*(1-dead)*(air||slide?.15:1), stride=sin(phase)*run;
    const breath=sin(2.1*time+index*1.31), hit=melee?0:sin(attack*Math.PI);
    const fall=dead*dead*(3-2*dead);
    rig.rotation.x=fall*1.55-(downed?.94:0);
    rig.position.y=.21*fall;
    hips.position.y=.913-.046*run+.032*run*abs(cos(phase))+.006*breath-.366*low-.13*lift-(landing?.06:0);
    hips.rotation.y=.155*stride;
    chest.rotation.x=.027*pitch-.15*run-.11*hit+.014*breath-.24*low-.24*lift-.19*block-(reviving?.38:0);
    chest.rotation.y=-.32*stride+.41*hit-.1*aim;
    chest.position.y=.012*breath*(1-rungs);
    head.rotation.x=.58*pitch+.107*run+.015*breath+.25*low+.19*lift;
    head.rotation.y=.16*stride-.24*hit+(hero?.15*sin(time*.7):0);
    if(rungs){
      hips.position.y=blend(hips.position.y,.865+.017*cycle*cycle,rungs);
      hips.rotation.y=blend(hips.rotation.y,.05*cycle,rungs);
      chest.rotation.x=blend(chest.rotation.x,-.11,rungs);
      chest.rotation.y=blend(chest.rotation.y,-.1*cycle,rungs);
    }
    const holding=lance&&!climb&&!reviving&&!downed&&!win;
    const carry=holding?1:lance&&climb?1-lift:0;
    reach[0].grip(holding);
    reach[1].grip(!climb);
    chest.position.z=-(hero?0:.14*thrust)-.093*tuck;
    chest.rotation.x-=.25*tuck;
    chest.rotation.z=.083*tuck;
    if(carry&&!hero){
      chest.rotation.x=blend(chest.rotation.x,-.39-.075*low,thrust);
      const turn=blend(-.73+.045*stride,-.98,thrust)*(1-block);
      chest.rotation.y=blend(chest.rotation.y,turn-hips.rotation.y,carry);
      head.rotation.y=blend(head.rotation.y,-turn,carry);
    }
    if(strike){
      const twist=strike*(-.015-.80*path.side);
      chest.position.z-=.085*strike*path.reach;
      chest.rotation.x+=strike*(.22*path.high-.12*path.reach);
      chest.rotation.y+=twist;
      chest.rotation.z+=.115*strike*path.side;
      head.rotation.y-=.78*twist;
    }
    scarf.rotation.x=-.18*run-.32*abs(stride)-.18*sin(time*3.3);
    scarf.rotation.z=.12*sin(time*4.7)+.16*stride;
    for(const {s,hip,knee} of strides) {
      const step=feet?.[s===1?1:0]||0;
      hip.rotation.z=s*(.135+.045*run);
      hip.rotation.x=.103+s*.084+s*.77*stride+.19*run+.98*low+(.68+.34*s)*(lift+jump)+step;
      knee.rotation.x=-.16-run*(.26+max(0,s*cos(phase))*.89)-low*(slide?.23:1.53)-.89*(lift+jump)-1.6*step;
      hip.rotation.x+=tuck*(s>0?.87:-.29);
      knee.rotation.x-=tuck*(s>0?.64:.15);
      if(rungs){
        hip.rotation.x=blend(hip.rotation.x,1-.37*s*cycle,rungs);
        knee.rotation.x=blend(knee.rotation.x,-1.3+.6*s*cycle,rungs);
      }
    }
    if(holding)poseSpear(thrust,pitch,aim,block,breath);
    else for(const {s,upper,lower,palm} of reach) {
      // Reset all three axes after leaving the two-handed pose.
      upper.rotation.y=lower.rotation.y=palm.rotation.y=0;
      palm.position.set(0,-.353,0);
      const right=s===1;
      upper.rotation.order='ZXY';
      upper.rotation.x=.05-s*.46*stride+(right?(.04+.56*aim+.65*hit+.35*pitch):.12+.24*aim-.14*hit);
      upper.rotation.z=s*(.148+.03*breath+.095*run+(right?.13*hit:.073));
      lower.rotation.x=(right?(hero?1.395:1.17):.715)+.22*run+.07*breath+(right?.28*hit-.21*aim:0);
      lower.rotation.z=-s*(.06+.24*aim+.48*hit);
      palm.rotation.x=-lower.rotation.x-upper.rotation.x+(right?-.38*aim-1.11*hit:-.18);
      palm.rotation.z=s*(right?-.07:-.22);
      if(right&&mounts[weapon]) {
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
      if(climb){
        const plant=ease((ledge-(right?0:.034))/.17)*ease((1-ledge)/(right?.22:.29));
        upper.rotation.x=blend(upper.rotation.x,blend(2.40-.97*lowWall,.55,press)+s*.07,plant);
        lower.rotation.x=blend(lower.rotation.x,.22+.81*sin(Math.PI*press),plant);
        upper.rotation.z=blend(upper.rotation.z,s*.16,plant);
        lower.rotation.z=blend(lower.rotation.z,-s*.14,plant);
        palm.rotation.x=blend(palm.rotation.x,-.52-.61*press,plant);
        palm.rotation.z=blend(palm.rotation.z,-s*1.36,plant);
        if(rungs){
          const release=max(0,-s*sin(ladderPhase));
          // Solve the two arm segments for the rung, drawing the wrist
          // slightly off the ladder while the hand moves upward.
          const up=.23+.16*s*cycle,d=.333-.08*release;
          const bend=Math.acos((d*d+up*up-.318**2-.353**2)/(2*.318*.353));
          const shoulder=Math.atan2(d,-up)-Math.atan2(.353*sin(bend),.318+.353*cos(bend));
          upper.rotation.x=blend(upper.rotation.x,shoulder,rungs);
          lower.rotation.x=blend(lower.rotation.x,bend,rungs);
          lower.rotation.z=blend(lower.rotation.z,0,rungs);
          palm.rotation.x=blend(palm.rotation.x,-.85+.24*release,rungs);
          palm.rotation.z=blend(palm.rotation.z,-s*1.43,rungs);
        }
      }else if(reviving||downed||win){
        upper.rotation.x=win?2.75+.2*sin(time*7):reviving?.93:.7+s*.29*stride;
        lower.rotation.x=.28;
        upper.rotation.z=s*(win?.56:.18);
        palm.rotation.x=-.32;
      }else{
        upper.rotation.x+=.82*block;
        lower.rotation.x+=.48*block;
        lower.rotation.z-=s*.6*block;
      }
    }
    if(climb&&carry)poseSpear(0,pitch,aim,block,breath,carry);
    item(weapon,attack,time,dead,kit,mastery,relic,climb||downed||reviving);
  }
  update({});
  return {root,update};
}

export function createHands(index=0,armor=0,team=0) {
  const root=group(), skin=skins[[0,1,3,4][index&3]];
  const limbs=[-1,1].map(s=>{
    const palm=group(root), lower=group(root);
    const grip=handsFor(palm,s,skin,true,true);
    bracer(lower,skin,true,team,true,armor);
    return {s,palm,lower,grip,wrist:new T.Vector3(),axis:new T.Vector3()};
  });
  const item=inventory(limbs[1].palm,true,true), path={};
  const down=new T.Vector3(0,-1,0);
  const shaft=new T.Vector3(),rear=new T.Vector3(),gripAxis=new T.Quaternion(),gripAngles=new T.Euler();
  const contact=new T.Quaternion();
  let phase=0, pace=0, last=-1, draw=0, guardPose=0, wasClimbing=false;
  function update({time=0,speed=0,weapon=0,kit=0,attack=0,swing=0,aim=0,aspect=1.78,
    climb,climbProgress=0,ladderPhase,guard=0,downed,reviving,mastery,relic,slide},dt=.016) {
    if(last!==weapon) { draw=last<0?0:1; last=weapon; }
    draw=max(0,draw-dt*5.7);
    if(wasClimbing&&!climb&&!attack)draw=.56;
    wasClimbing=!!climb;
    pace+=(speed-pace)*(1-Math.exp(-13*dt));
    guardPose+=(Number(guard>0)-guardPose)*(1-Math.exp(-32*dt));
    phase+=dt*(4+7*pace);
    const sway=sin(phase)*pace*(1-aim*.7), bounce=cos(phase*2)*pace;
    attack=attackPhase(weapon,attack);
    const melee=weaponSlot(weapon)===2, sling=weaponSlot(weapon)===1,lance=weapon===SPEAR;
    if(melee&&(climb||downed||reviving))attack=0;
    const strike=melee&&!lance?swingPath(path,attack,swing)*(1-guardPose):0;
    const thrust=lance?thrustPath(attack)*(1-guardPose):0;
    const rungs=climb?onRungs(climbProgress,ladderPhase):0;
    const ledge=climb?overLedge(climbProgress,ladderPhase):0;
    const lowWall=lowLedge(climb);
    const hit=melee?0:sin(Math.PI*attack), sweep=melee?0:sin(TAU*attack), breathe=.006*sin(time*2.15);
    const narrow=max(.3,min(1,aspect/1.12));
    const portrait=1-narrow;
    const handSize=1-portrait*.68-.047*aim;
    const yaw=.34+.09*aim-portrait*.35;
    // Leave breathing room at the right edge of a vertical split. Move
    // the whole arm back so the proportions of the relic remain intact.
    const inset=mounts[weapon]?min(1,max(0,(1.4-aspect)*3.6)):0;
    const setback=inset*((wide(weapon)?.106:.067)+max(0,.56-aspect)*.44);
    const holding=lance&&!climb&&!downed&&!reviving;
    limbs[0].grip(holding);
    limbs[1].grip(!climb);
    const useGrip=holding||(lance&&climb);
    if(useGrip){
      // Establish the two-handed pose even under a climb so the support
      // hand can move between the ledge and the grip without teleporting.
      const pickup=climb?.56*ease((ledge-.57)/.38):draw;
      const recoil=1-thrust, lift=.012*bounce+breathe-.22*pickup-(slide?.046:0);
      rear.set(narrow*(.213-.018*aim-.078*thrust-.073*guardPose)+.011*sway,
        -.188+.022*aim+.037*thrust+lift+.062*guardPose,
        -.555-.058*aim-.484*thrust-.041*portrait+.012*sway);
      const length=spearLength*viewLength;
      const dx=(.176*handSize*recoil-.42*narrow*guardPose-rear.x)/length;
      const dy=((.142-.083*aim)*recoil+.31*guardPose-.44*pickup-rear.y)/length;
      shaft.set(dx,dy,-Math.sqrt(1-dx*dx-dy*dy));
      gripAxis.setFromEuler(gripAngles.set(Math.atan2(shaft.z,shaft.y),0,-Math.asin(dx)));
    }
    // Place each wrist from the hand transform so that the arm always connects
    // throughout the follow-through, aim change, and return to idle.
    for(const {s,palm,lower,wrist,axis} of limbs) {
      const right=s===1;
      const x=right
        ? .255-(.09-.058*portrait)*aim-.184*hit-.07*sweep
        : -.244+.033*aim-.032*hit;
      const y=right
        ? -.173+(sling?.014:0)+.032*aim-.032*portrait+.096*hit-.036*sweep
        : -.235+.053*aim-.01*portrait+.02*hit;
      const z=(right?-.491-setback:-.54)-.082*aim-(right?.212*hit:.042*hit);
      palm.position.set(narrow*x+.018*sway,y+breathe+.012*bounce-.24*draw,z+.019*s*sway);
      palm.scale.setScalar(handSize);
      palm.rotation.set(right?(-.27-.16*aim-.68*hit+.28*sweep):-.27,
        right?(yaw+.25*hit):-.69,
        right?(-.16+.06*sway+.98*hit+.05*aim-.085*portrait):.31);
      if(right&&mounts[weapon]){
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
          palm.position.x-=.045*narrow*strike*side;
          palm.position.y-=.089*strike;
          palm.position.z+=.105*strike;
          palm.rotation.z+=.30*strike;
        }
      }
      if(useGrip){
        palm.position.copy(rear);
        if(!right)palm.position.addScaledVector(shaft,viewLength*(.585-.068*thrust));
        palm.quaternion.copy(gripAxis);
        palm.rotateY(right?gripTwist:-2.16);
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
          blend(.068-.242*lowWall,-.37,press)+.013*s,-.59+.197*press),plant);
        contact.setFromEuler(gripAngles.set(-.93+.51*press,s*.07,-s*(1.4-.46*press)));
        palm.quaternion.slerp(contact,plant);
        if(rungs){
          const release=max(0,-s*sin(ladderPhase));
          palm.position.y=blend(palm.position.y,-.118+.16*s*cos(ladderPhase),rungs);
          palm.position.z=blend(palm.position.z,-.485+.071*release,rungs);
          palm.rotation.x=blend(palm.rotation.x,-.62-.33*release,rungs);
          palm.rotation.z=blend(palm.rotation.z,-s*(1.51-.24*release),rungs);
        }
      }else if(downed||reviving){
        palm.position.set(s*.187*narrow,-.19+.032*sin(time*5+s)+.015*s,-.57+.034*sway);
        palm.rotation.set(-.63,.05*s,-s*1.32);
      }else if(!holding){
        palm.position.x-=.082*guardPose*s*narrow;
        palm.position.y+=.104*guardPose-(slide?.046:0);
        palm.rotation.z+=s*1.03*guardPose;
      }
      wrist.set(0,0,.077*handSize).applyQuaternion(palm.quaternion).add(palm.position);
      lower.position.set(s*.335*narrow,-.348-.18*draw,-.146);
      if(right&&strike){
        lower.position.x+=.42*strike*(palm.position.x-.255*narrow);
        lower.position.y+=.34*strike*(palm.position.y+.17);
        lower.position.z-=.12*strike;
      }
      if(holding){
        // The elbow stays below even the widest vertical field of view.
        // Follow the wrist forward without ever lifting the rear of the arm
        // into frame. Allow clearance for the thickest armor and slide FOV.
        const depth=(right?.195:.28)+thrust*(right?.404:.427);
        const halfFov=(71+Math.min(14,Math.max(0,(1.13-aspect)*24)))*Math.PI/360;
        lower.position.set(s*(right?.355:.265)*narrow,
          -depth*Math.tan(halfFov)-.145*handSize-.18*draw,-depth);
      }
      axis.copy(wrist).sub(lower.position);
      lower.scale.set(handSize,axis.length()/.303,handSize);
      lower.quaternion.setFromUnitVectors(down,axis.normalize());
    }
    item(weapon,attack,time,0,kit,mastery,relic,climb||downed||reviving);
  }
  update({});
  return {root,update};
}
export {Part,shade,gleam,group};
