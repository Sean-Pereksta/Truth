// Stonefall • articulated figures and view models.
// Bake everything attached to a joint into one indexed mesh. The four atlas
// bands share a material, including their own roughness and metal response.
import * as T from './three.module.js';
import {attachments} from './loadouts.js';

const TAU = 2 * Math.PI, { sin, cos, abs, max, min } = Math;
const V = a => new T.Vector3(...a);
const shade = (hex, surface = 0) => [new T.Color(hex), surface];
const bronze = shade(0xb48352, 1), gold = shade(0xe5bd78, 1), dark = shade(0x624023, 1);
const iron = shade(0x46515a, 1), hide = shade(0x58301f), cut = shade(0x995b33);
const shadow = shade(0x1a1110), black = shade(0x100f10), linen = shade(0xe7cda0, 2);
const stone = shade(0x999286, 3), glass = shade(0x344455, 1), wood = shade(0x874725);
const banner = [shade(0x008b97, 2), shade(0xce2931, 2)];
const trim = [shade(0x59d8d3, 2), shade(0xff6044, 2)];
const hem = [shade(0x003744, 2), shade(0x641823, 2)];
const skins = [0xbc7246,0x8f4d31,0xd08a56,0x774432,0xc38159].map(c => shade(c));
const metals=[bronze,shade(0x8697a4,1),shade(0x37947c,1),shade(0xffcf62,1)];
const hair=[shade(0x44231a),shade(0x251812),shade(0x1a1315),shade(0x71311f)];
let material;
function alloy() {
  if (material) return material;
  const n=256, pixels=new Uint8Array(n*n*12), packed=new Uint8Array(pixels.length);
  let seed=37;
  const rnd=() => (seed=seed*16807%2147483647)/2147483647;
  const noise=Float32Array.from({length:n*n},rnd);
  const get=(i,j)=>noise[(i&255)+((j&255)<<8)];
  function sample(x,y) {
    const i=Math.floor(x), j=Math.floor(y), u=x-i,v=y-j;
    return (get(i,j)*(1-u)+get(i+1,j)*u)*(1-v)+(get(i,j+1)*(1-u)+get(i+1,j+1)*u)*v;
  }
  for(let k=0;k<4;k++) for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const p=3*(x+y*n+k*n*n), grain=get(x,y)-.5;
    const mottles=sample(x/24,y/24)*.45+sample(x/9,y/9)*.3+sample(x/4,y/4)*.25;
    const patina=k===1 ? max(0,.38-mottles) : 0;
    const scratch=k===1 && sample((x+.58*y)/17,y-x*.23)<.11 ? .22 : 0;
    const weave=k===2 ? (.035*cos(2*x)+.048*cos(2*y)+.025*cos(x+y)) : 0;
    const v=.90+grain*[.13,.20,.10,.26][k]+(mottles-.5)*[.20,.53,.19,.7][k]+weave+scratch;
    pixels[p]=min(255,255*(v-patina*1.8));
    pixels[p+1]=min(255,255*(v-patina*.6));
    pixels[p+2]=min(255,255*(v+patina));
    packed[p+1]=min(255,[181,90,234,219][k]+grain*36+patina*350);
    packed[p+2]=k===1?max(0,142-patina*500):0;
  }
  const texture = a => {
    const rgba = new Uint8Array(n*n*16);
    for(let i=0,j=0;i<a.length;i+=3,j+=4) {
      rgba[j]=a[i]; rgba[j+1]=a[i+1]; rgba[j+2]=a[i+2]; rgba[j+3]=255;
    }
    const tex=new T.DataTexture(rgba,n,n*4);
    tex.generateMipmaps=true;
    tex.minFilter=T.LinearMipMapLinearFilter;
    tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;
    return tex;
  };
  const spec=texture(packed);
  material=new T.MeshStandardMaterial({
    vertexColors:true, map:texture(pixels), roughnessMap:spec, metalnessMap:spec,
    roughness:1, metalness:1, side:T.DoubleSide
  });
  return material;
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
    this.detail=detail; this.p=[]; this.c=[]; this.uv=[]; this.i=[];
  }
  vertex(pos,col,u,v,ao=1) {
    const [rgb,mat]=col;
    this.p.push(...pos);
    this.c.push(rgb.r*ao,rgb.g*ao,rgb.b*ao);
    this.uv.push(.02+.96*u,(mat+.03+.94*v)/4);
    return this.p.length/3-1;
  }
  // Cross sections from bottom to top [height, radius X, radius Z, Z, X, shading].
  rings(col,rows,n=14,at=zero,rot=zero,start=0,end=TAU,jag=0) {
    const q=new T.Quaternion().setFromEuler(new T.Euler(...rot)), v=new T.Vector3();
    for(let j=0;j<rows.length;j++) {
      const [y,rx,rz=rx,z=0,x=0,ao=1]=rows[j];
      for(let k=0;k<=n;k++) {
        const u=k/n, a=start+u*(end-start), wobble=1+jag*sin(a*5+j*21)*cos(a*3-j*2);
        v.set(x+rx*sin(a)*wobble,y+rx*jag*cos(a*4+j),z+rz*cos(a)*wobble).applyQuaternion(q);
        const i=this.vertex([v.x+at[0],v.y+at[1],v.z+at[2]],col,u,j/(rows.length-1),ao*wobble);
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
        if(k&&j) this.i.push(i-sides-2,i-sides-1,i,i-sides-2,i,i-1);
      }
    });
  }
  patch(col,pts) {
    const first=this.p.length/3;
    pts.forEach((v,i)=>{
      this.vertex(v,col,i%2, i/(pts.length-1));
      if(i>=2) this.i.push(first,first+i-1,first+i);
    });
  }
  geometry() {
    const g=new T.BufferGeometry();
    for(const [key,a,size] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,size));
    g.setIndex(this.i); g.computeVertexNormals();
    return g;
  }
  mesh(parent,shadows=true) {
    const m=new T.Mesh(this.geometry(),alloy());
    m.castShadow=m.receiveShadow=shadows; parent.add(m);
    return m;
  }
}

function crown(head,team,index,hero,skin,bronze) {
  // Corinthian mask with recessed eye sockets, a rolled brow and fluted cheeks.
  const p=new Part(hero), n=hero?32:14, style=index%3;
  const shell=bronze, cloth=banner[team], edge=trim[team];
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
      p.oval(linen,face(.045,-.003,-.138),[.019,.005,.005],[0,-s*.29,s*.1]);
      p.oval(dark,face(.042,-.003,-.143),[.006,.006,.003]);
      p.oval(black,face(.042,-.003,-.145),[.0038,.004,.002]);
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
    }
  }
  p.rings(shell,[[-.076,.017,.012,-.153],[-.065,.019,.02,-.158],[.01,.015,.017,-.147],
    [.042,.031,.012,-.139],[.105,.012,.012,-.091],[.14,.009,.01,-.039]],8);
  p.tube(gold,[[0,-.071,-.17],[0,.013,-.167],[0,.08,-.125],[0,.137,-.061]],.004);
  // Braids, side curls and hammered temple wings distinguish the four silhouettes.
  if(index===1) for(const s of [-1,1]){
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
  if(index===3) {
    p.oval(gold,[0,.069,-.139],[.035,.041,.011]);
    p.oval(trim[team],[0,.07,-.148],[.024,.032,.008]);
    for(const s of [-1,1]) p.tube(gold,[[s*.018,.064,-.144],[s*.072,.082,-.089],[s*.096,.077,0]],.008);
  }
  // Horsehair plume, separate tufts following the curve of the crest.
  const h=index===3?.29:style===1?.59:style===2?.76:1;
  p.tube(dark,[[0,.105,-.074],[0,.167,-.038],[0,.172,.069],[0,.098,.137]],.028);
  const count=hero?36:16;
  const plumeBase=[],plumeEdge=[];
  for(let i=0;i<count;i++) {
    const t=i/(count-1), a=t*2.23-.47, r=.15+h*.165;
    plumeBase.push([0,.15*cos(a)+.017,.16*sin(a)]);
    plumeEdge.push([(style===1?.13:.03)*sin(t*6),r*cos(a)+.035,r*sin(a)+.105*t]);
    if(i) p.patch(hem[team],[plumeBase[i-1],plumeEdge[i-1],plumeEdge[i],plumeBase[i]]);
  }
  for(let i=0;i<count;i++) {
    const t=i/(count-1), a=t*2.23-.47, r=.15+h*(.195+.02*sin(i*7));
    const dir=[(style===1?.13:.03)*sin(t*6),r*cos(a)+.035,r*sin(a)+.105*t];
    if(hero) for(const s of [-1,1]) {
      const start=[s*.031,.17*cos(a)+.038,.157*sin(a)+.017];
      const end=[dir[0]+s*.019,dir[1]+.009*cos(i*37),dir[2]+.012];
      p.tube(i%4===0?edge:cloth,[start,[s*.039+dir[0]*.6,dir[1]*.8+.056,dir[2]*.69],end],[.004,.007,.001],5);
    }
    p.tube(i%6===0?hem[team]:cloth,[[0,.145*cos(a)+.017,.154*sin(a)],
      [dir[0]*.5,dir[1]*.8+.038,dir[2]*.79],dir],[.026,.032,.016],hero?7:4);
    if(hero) p.tube(i%3===0?edge:cloth,[[.025,.18*cos(a),.17*sin(a)],[.033,dir[1]*.91+.027,dir[2]*.94],dir],[.003,.004,.001]);
  }
  p.mesh(head);
}

function body(chest,team,hero,skin,bronze) {
  const p=new Part(hero), cloth=banner[team], low=hem[team], edge=trim[team], n=hero?26:12;
  p.rings(hide,[[-.07,.163,.109],[.025,.163,.112],[.31,.221,.14],[.463,.22,.094],[.509,.088,.068]],n);
  p.rings(bronze,[[.048,.168,.127,0,0,.6],[.094,.164,.129],[.23,.185,.134,-.004],[.30,.218,.161,-.004],
    [.362,.22,.158],[.425,.209,.131],[.47,.171,.092],[.496,.076,.065]],n);
  for(const s of [-1,1]) {
    p.oval(bronze,[s*.097,.329,-.124],[.112,.08,.044],[0,-s*.32,s*.12],n);
    p.tube(dark,[[s*.01,.259,-.15],[s*.103,.257,-.148],[s*.196,.292,-.084]],.006);
    p.tube(gold,[[s*.012,.267,-.15],[s*.105,.265,-.152],[s*.196,.301,-.086]],.006);
    for(let i=0;i<3;i++) p.oval(bronze,[s*.051,.106+i*.057,-.122-i*.005],[.051,.035,.019]);
    const strap=[[s*.127,.349,-.169],[s*.176,.41,-.118],[s*.164,.47,-.075],[s*.164,.468,.068],[s*.14,.331,.121]];
    p.tube(hide,strap,.033,8);
    p.oval(gold,[s*.129,.356,-.197],[.023,.022,.009]);
    if(hero) for(const side of [-1,1]) p.tube(cut,strap.map(([x,y,z])=>[x+side*.024,y+.009,z-.021]),.003);
  }
  // Folded field cloak and scarf.
  p.rings(low,[[-.26,.315,.057,.23],[-.06,.255,.046,.209],[.375,.223,.055,.137],[.48,.197,.108,.042]],n);
  for(let i=-2;i<=2;i++) {
    const j=i*.057;
    p.tube(cloth,[[j*1.77,-.265+.01*cos(i*5),.272],[j*1.37,.04,.243],[j,.421,.169]],[.063,.054,.042]);
  }
  p.rings(shadow,[[.439,.091,.082],[.562,.088,.084,-.01],[.66,.09,.089,-.024],[.732,.087,.085,-.03]],n);
  for(let i=0;i<4;i++)
    p.oval(i%2?low:cloth,[0,.48+.032*i,-.004*i],[.162-.012*i,.052,.136-.007*i],[.156,0,.14*(i%2?1:-1)],n);
  for(let i=0;i<3;i++)
    p.oval(i===0?low:cloth,[0,.444+i*.028,.013],[.277-i*.047,.077-i*.011,.177-i*.017],[.1,0,.085*(i%2?1:-1)],n);
  p.tube(edge,[[-.198,.425,-.085],[-.135,.406,-.139],[-.081,.397,-.155],[-.006,.401,-.164],[.072,.427,-.148],[.165,.481,-.093]],.005);
  if(hero) {
    p.tube(low,[[-.204,.47,-.109],[-.122,.462,-.135],[0,.444,-.153],[.092,.478,-.117],[.178,.507,-.079]],.009);
    p.tube(cloth,[[-.139,.491,-.111],[-.078,.491,-.137],[0,.479,-.144],[.095,.515,-.123],[.177,.513,-.061]],.013);
    p.tube(edge,[[-.101,.52,-.079],[0,.52,-.12],[.081,.55,-.101]],.003);
  }
  const sash=[[-.174,.449,-.111],[-.099,.349,-.174],[-.048,.294,-.175],[.054,.204,-.151],[.137,.058,-.096]];
  p.tube(cloth,sash,.043,8);
  if(hero) for(const s of [-1,1])
    p.tube(gold,sash.map(([x,y,z])=>[x+s*.021,y+s*.017,z-.033]),.003);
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
  p.mesh(chest);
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
  q.mesh(knee);
  return {s,hip,knee};
}

function bracer(parent,skin,detail,team,fp=false,bronze=metals[0]) {
  const p=new Part(detail), n=detail?20:8;
  p.rings(skin,[[-.317,.039,.037],[-.232,.043,.046],[-.148,.054,.061],[-.079,.064,.067],
      [-.026,.063,.061],[.02,.048,.052]],n);
  p.rings(hide,[[-.276,.048,.045],[-.188,.053,.06],[-.099,.068,.073]],n);
  for(const [y,r] of [[-.11,.073],[-.252,.053]]) {
    p.rings(bronze,[[y-.018,r-.005,r],[y-.016,r,r+.002],[y+.015,r+.002,r+.003],[y+.017,r-.004,r]],n);
    if(detail) for(const j of [-.014,.012])
      p.rings(gold,[[y+j,r+.002,r+.004],[y+j+.0035,r+.002,r+.004]],n);
  }
  p.rings(banner[team],[[-.235,.056,.057],[-.128,.069,.077]],n);
  if(detail) {
    for(let i=0;i<9;i++) {
      const a=TAU*i/9, at=(t,r,y)=>[sin(a+t)*r,y,cos(a+t)*(r+.005)];
      p.tube(trim[team],[at(-.34,.057,-.224),at(0,.069,-.15),at(.34,.057,-.224)],.0027);
      p.oval(gold,at(0,.057,-.208),[.005,.006,.005],zero,6);
    }
    for(let i=0;i<4;i++)
      p.rings(i%2?cut:hide,[[0,.048,.048],[.012,.048,.048]],n,[0,-.304+i*.01,0],[.057,0,.085]);
  }
  p.mesh(parent,!fp);
}

// Right hand curls into its grip. Left hand is held loose for balance.
function hand(parent,s,skin,detail,fp=false) {
  const p=new Part(detail), n=detail?14:7;
  p.oval(hide,[s*.023,0,.018],[.036,.053,.054],[0,-s*.34,0],n);
  p.oval(hide,[s*.011,.002,.052],[.042,.053,.041],zero,n);
  if(detail) {
    for(let j=0;j<3;j++) {
      const y=j*.022-.02;
      p.tube(cut,[[s*.049,y,.004],[s*.051,y,.026],[s*.037,y,.065]],.005);
      p.oval(bronze,[s*.055,y,.016],[.004,.006,.006],zero,6);
    }
    p.tube(cut,[[s*.047,.039,.019],[s*.009,.052,.038],[-s*.016,.048,.056],[-s*.028,.018,.06],[-s*.027,-.036,.051]],.008);
  }
  
  for(let i=0;i<4;i++) {
    const y=.034-i*.022, r=.014-i*.0008;
    const span=[.077,.084,.076,.062][i];
    const a=[s*.043,y,-.006], b=[s*.027,y,-.041+.002*i];
    const c=s>0?[-.004,y,-.042]:[.001+.007*i,y,-span+.011*i];
    const d=s>0?[-.023,y,-.02]:[.032+.003*i,y-.002,-span-.012+.014*i];
    p.tube(skin,[a,b,c,d],[r,r,r*.94,r*.8],n);
    p.tube(hide,[a,b],[r+.003,r+.0015],n);
    if(detail) p.tube(cut,[b,[b[0]*1.08,b[1],b[2]+.006]],[r+.002,r+.002],n);
    if(detail) for(const pos of [a,b,c,d]) p.oval(pos===a?hide:skin,pos,[r,r,r],zero,8);
    if(detail && s<0) p.oval(shade(0xd99978),[d[0]-.005,y-.001,d[2]-.009],[.008,.008,.003],zero,7);
  }
  const thumb=[ [s*.006,.008,.047],[-s*.022,.025,.033],[-s*.036,.03,.011],[-s*.037,.018,-.015] ];
  if(s<0) { thumb[2]=[.043,.048,-.009]; thumb[3]=[.058,.038,-.038]; }
  p.tube(skin,thumb,[.028,.023,.017,.015],n);
  p.tube(hide,thumb.slice(0,2),[.031,.027],n);
  p.oval(skin,thumb[3],[.015,.016,.016]);
  if(detail) {
    const [x,y,z]=thumb[3];
    p.oval(shade(0xd99b74),[x-s*.013,y+.005,z],[.004,.01,.011],[0,0,-s*.28],9);
  }
  if(detail) {
    p.tube(cut,[[s*.009,.016,.06],[-s*.018,.036,.045],[-s*.024,.046,.027]],.005);
    p.oval(bronze,[-s*.018,.037,.046],[.008,.007,.006],zero,8);
  }
  p.mesh(parent,!fp);
}

function arms(chest,s,skin,hero,team,bronze) {
  const upper=group(chest,s*.234,.39,0), lower=group(upper,0,-.318,0), palm=group(lower,0,-.353,0);
  const p=new Part(hero), n=hero?18:8;
  p.rings(skin,[[-.347,.049,.056],[-.284,.06,.062],[-.17,.072,.085],[-.082,.08,.089],[.041,.061,.072]],n);
  p.oval(skin,[s*.012,-.162,-.034],[.062,.116,.06],[.13,0,0],n);
  p.rings(banner[team],[[-.205,.082,.109,-.008],[-.161,.083,.11,-.008]],n);
  if(hero) for(const y of [-.201,-.17]) p.rings(gold,[[y,.084,.112,-.008],[y+.004,.084,.112,-.008]],n);
  p.rings(bronze,[[-.105,.094,.116],[-.065,.099,.124],[.014,.105,.127],[.068,.074,.087],[.09,0,0]],n);
  p.rings(gold,[[-.111,.088,.114],[-.106,.097,.12],[-.092,.099,.12]],n);
  p.rings(hem[team],[[-.067,.1,.126],[-.051,.103,.127]],n);
  if(hero) for(let j=0;j<12;j++) {
    const a=j*TAU/12;
    const at=(d,y,rx,rz)=>[rx*sin(a+d),y,rz*cos(a+d)];
    p.oval(gold,at(0,-.031,.103,.126),[.007,.007,.007],zero,7);
    p.tube(gold,[at(-.17,-.02,.105,.128),at(0,.041,.093,.113),at(.17,-.02,.105,.128)],.0035,5);
    p.tube(dark,[at(-.14,-.018,.106,.13),at(0,.025,.103,.122),at(.14,-.018,.106,.13)],.0025,5);
  }
  p.mesh(upper);
  bracer(lower,skin,hero,team,false,bronze);
  hand(palm,s,skin,hero);
  return {s,upper,lower,palm};
}

// Each glyph is drawn in a little local frame on the item. World and view
// models expose opposite faces, so each has a separate display angle.
const jewels=[null,[0xff620c,0xffc23b],[0x009bba,0x36fffb],[0x7327ba,0xe08aff]];
const pale=shade(0xfff2cd);
function gleam(hex,boost=2.8) {
  const c=shade(hex);
  c[0].multiplyScalar(boost);
  return c;
}

function inlay(p,weapon,rune,charm,fp) {
  const a=fp?-.64:p.detail?-2.47:-Math.PI;
  const [y,z,r,size]=[
    [.077,-.008,.078,.038], [.309,-.046,.087,.042], [.337,0,.082,.045],
    [.112,-.006,.051,.031], [.309,-.046,.087,.042], [.320,0,.103,.045]
  ][weapon];
  const sine=sin(a), cosine=cos(a);
  const pitch=fp?(weapon%3===0?.21:.45):0;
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
    const [base,hot]=jewels[rune], ink=gleam(hot), enamel=gleam(base,1.5);
    const n=p.detail?24:10;
    // Enamel girdle wraps around the silhouette and reads at a distance.
    p.rings(enamel,[[-.014,r-.004],[-.009,r+.001],[.009,r+.001],[.014,r-.004]],n,[0,y,z]);
    p.rings(ink,[[-.003,r+.002],[.003,r+.002]],n,[0,y,z]);
    const first=p.p.length;
    const disk=(color,rad,bottom,top)=>p.rings(color,[[bottom,rad],[top,rad],[top,0]],n,zero,[Math.PI/2,0,0]);
    disk(gold,size,-.012,.004);
    disk(shadow,size*.92,.004,.006);
    if(p.detail) {
      const ring=[];
      for(let j=0;j<=n;j++)ring.push([size*.818*sin(j*TAU/n),size*.818*cos(j*TAU/n),.007]);
      p.tube(enamel,ring,.0022,5);
      if(rune===1) {
        for(let j=0;j<8;j++) {
          const t=j*TAU/8;
          const point=(a,k)=>[size*k*sin(a),size*k*cos(a),.008];
          p.patch(ink,[point(t-.3,.35),point(t,j%2?.57:.73),point(t+.3,.35)]);
        }
        p.oval(ink,[0,0,.008],[size*.29,size*.29,.006],zero,10);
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
  const width=weapon%3===0?.093:weapon%3===1?(fp?.07:.092):.103;
  const x=side*width;
  // The small pendant hangs outside the glove and clear of the centre view.
  p.tube(gold,[[-x*.61,.012,-r*.57],[-x*.21,.003,0],[0,-.018,.005]],.004,5);
  const outer=charm===1?0xe12312:charm===2?0x02a969:0x304fef;
  const inner=charm===1?0xff7834:charm===2?0x48ffab:0x6aeaff;
  const body=gleam(outer,1.6),facet=gleam(inner,2.1);
  p.oval(gold,[0,-.021,.004],[.011,.011,.009],zero,p.detail?9:5);
  if(charm===1) {
    const stem=[];
    for(let j=0;j<=10;j++){
      const t=j/10;
      const cx=side*(.04*t*t-.012*t),cy=-.026-.107*t;
      stem.push([cx,cy,.012]);
      if(j===0||j===10)continue;
      const w=sin(t*Math.PI)*.024+.004;
      for(const dir of [-1,1]) {
        p.patch(j<3?gold:dir<0?body:facet,[[cx,cy+.01,.009],[cx+dir*w,cy-.007,0],[cx+dir*w*.83,cy-.021,0],
          [cx,cy-.015,.009]]);
      }
    }
    p.tube(gold,stem,.0025,4);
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
    p.patch(gleam(0x147dff,1.3),[peak,right,bottom]);
    p.tube(gold,[top,left,bottom,right,top],.0038,5);
    if(p.detail) {
      p.tube(pale,[top,peak,bottom],.002,4);
      p.tube(pale,[left,peak,right],.0015,4);
      p.patch(pale,[[-.012,-.039,.022],[-.017,-.049,.022],[-.012,-.06,.022],[-.007,-.049,.022]]);
    }
  }
  place(first,x,0,r*.75,pitch*.44);
}

function equip(weapon,hero,rune,charm) {
  const p=new Part(hero), n=hero?18:8, heavy=weapon>=3;
  if(weapon%3===0) {
    if(heavy) {
      p.rings(glass,[[.014,.019,.025],[.072,.047,.051],[.113,.039,.058,-.006],
        [.182,.025,.028,-.034],[.237,.001,.001,-.066]],7,zero,zero,0,TAU,.18);
      p.tube(iron,[[0,.074,.049],[-.026,.114,.034],[-.011,.176,-.011],[0,.232,-.062]],[.002,.005,.004,.001]);
    } else {
      p.oval(stone,[0,.065,-.008],[.076,.063,.069],[.13,.23,.42],hero?13:8,.13);
      if(hero) {
        const vein=shade(0xd3c8ad,3);
        p.tube(vein,[[-.063,.095,-.021],[-.035,.118,-.025],[.005,.119,-.02],[.042,.107,.006]],[.001,.002,.001,.001]);
        p.tube(vein,[[-.057,.072,.035],[-.032,.093,.059],[.013,.097,.054],[.052,.098,.039]],.0017);
      }
    }
  } else if(weapon%3===1) {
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
    p.oval(heavy?iron:stone,[0,.317,-.047],[.079,.066,.063],zero,hero?13:7,.1);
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

function attackPhase(weapon,attack) {
  // Shorten the return for quick stones so repeated throws still finish.
  return max(0,1-(1-attack)*(weapon===3?1.56:weapon===0?1.14:1));
}

// Close-ups reuse the full-detail base model across all jewel combinations.
// Remote fighters share single-draw geometry, keyed by visible selections only.
const bases=[], ornaments=[], remotes=[], medals=[];
const relicColors=[0x84ebff,0xff803e,0xe9b768,0xc079ff,0x90f8ff,0xdab9ff,0xffdf68,0x78ffe0];
function medal(family,level) {
  const p=new Part(true), y=[.065,.315,.398][family], r=[.08,.098,.124][family];
  const indigo=shade(0x5442bc,2);
  if(level) p.rings(indigo,[[y-.021,r],[y+.021,r]],20);
  if(level>=2) for(let i=0;i<12;i++) {
    const at=(j,h)=>[(r+.003)*sin((i+j)*TAU/12),y+h,(r+.003)*cos((i+j)*TAU/12)];
    p.tube(gold,[at(0,.017),at(.5,-.013),at(1,.017)],.003);
  }
  if(level>=3) {
    p.tube(gold,[[r, y,0],[r+.016,y-.016,0],[r+.022,y-.053,0]],.004);
    p.oval(gold,[r+.022,y-.067,0],[.023,.032,.01]);
    p.oval(gleam(0x56f5fc),[r+.022,y-.066,0],[.016,.024,.013]);
  }
  return p.geometry();
}
function inventory(palm,hero,fp=false) {
  const pivot=group(palm);
  pivot.userData.inventory=true;
  let current=-1, currentKit=-1, item, jewels, award, spirit;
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
        const style=key+(fp?96:0);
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
      current=weapon;
      currentKit=kit;
    }
    item.visible=weapon%3!==0 || attack<.19;
    if(hero) {
      const level=min(5,max(0,Math.floor(mastery/5))), family=weapon%3;
      if(award)award.visible=level>0;
      if(level) {
        const key=family*4+min(level,3), geo=medals[key]??=medal(family,level);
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
          const a=TAU*i/(level===5?9:5),r=family===2?.158:.117;
          m.position.set(r*sin(a),[.119,.39,.54][family]+.023*sin(5*time+i*3),r*cos(a));
          m.scale.set(.65,1.2+.7*sin(i+time*4),.65);
        });
      }
    }
    pivot.rotation.x=weapon%3===1 ? -.25+.11*sin(3*time)-TAU*(1-attack) : -.12;
    pivot.rotation.z=.03*sin(2*time)+dead;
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
function distantWarrior(root,team,skin,metal) {
  const p=new Part(false);
  p.rings(metal,[[.87,.17,.14],[1.28,.253,.153],[1.44,.176,.106],[1.54,.084,.089]],7);
  p.rings(banner[team],[[.58,.226,.172],[.95,.172,.154]],7);
  p.oval(banner[team],[0,1.41,0],[.248,.098,.181]);
  p.oval(dark,[0,1.604,-.026],[.116,.126,.13]);
  p.rings(metal,[[1.609,.127,.15,-.023],[1.715,.119,.132],[1.794,.031,.015]],7);
  p.oval(banner[team],[0,1.808,.049],[.048,.126,.213]);
  p.tube(banner[team],[[-.131,1.37,-.15],[.11,1.008,-.144]],.041);
  for(const s of [-1,1]) {
    p.tube(skin,[[s*.211,1.316,.03],[s*.291,.991,.05],[s*.26,.91,-.24]],[.094,.074,.061],6);
    p.oval(metal,[s*.245,1.316,0],[.115,.091,.128]);
    p.tube(hide,[[s*.105,.755,0],[s*.147,.435,-.051],[s*.165,.064,.045]],[.106,.078,.053],5);
    p.oval(hide,[s*.168,.059,-.034],[.068,.052,.129]);
  }
  const mesh=p.mesh(root,false);
  mesh.visible=false;
  return mesh;
}

export function createWarrior(team,index,hero=false,armor=0) {
  index=index&3;
  const skin=skins[[0,1,3,4][index]], metal=metals[armor&3];
  const root=group(), rig=group(root), hips=group(rig,0,.94,0), chest=group(hips), head=group(chest,0,.761,-.034);
  body(chest,team,hero,skin,metal);
  crown(head,team,index,hero,skin,metal);
  const strides=[-1,1].map(s=>legs(hips,s,skin,hero,team,metal));
  const reach=[-1,1].map(s=>arms(chest,s,skin,hero,team,metal));
  const scarf=group(chest,.125,.446,.148), fabric=new Part(hero);
  for(let k=0;k<4;k++){
    const x=k*.026-.05;
    fabric.patch(k===0?gold:banner[team],[[x,0,0],[x+.028,0,0],[x+.056,-.39,.159],[x+.018,-.436,.167]]);
  }
  fabric.mesh(scarf,false);
  const item=inventory(reach[1].palm,hero);
  const distant=hero?null:distantWarrior(root,team,skin,metal);
  let phase=index*2.5, pace=0, low=0, block=0;
  function update({time=0,speed=0,weapon=0,kit=0,attack=0,dead=0,pitch=0,aim=0,
    crouch,slide,climb,climbProgress=0,air,landing,guard,downed,reviving,win,mastery,relic,feet,far},dt=.016) {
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
    const lift=climb?sin(Math.PI*climbProgress):0,jump=air&&!climb?1:0;
    const run=pace*(1-dead)*(air||slide?.15:1), stride=sin(phase)*run;
    const breath=sin(2.1*time+index*1.31), hit=sin(attack*Math.PI);
    const fall=dead*dead*(3-2*dead);
    rig.rotation.x=fall*1.55-(downed?.94:0);
    rig.position.y=.21*fall;
    hips.position.y=.913-.046*run+.032*run*abs(cos(phase))+.006*breath-.366*low-.13*lift-(landing?.06:0);
    hips.rotation.y=.155*stride;
    chest.rotation.x=.027*pitch-.15*run-.11*hit+.014*breath-.24*low-.24*lift-.19*block-(reviving?.38:0);
    chest.rotation.y=-.32*stride+.41*hit-.1*aim;
    chest.position.y=.012*breath;
    head.rotation.x=.58*pitch+.107*run+.015*breath+.25*low+.19*lift;
    head.rotation.y=.16*stride-.24*hit+(hero?.15*sin(time*.7):0);
    scarf.rotation.x=-.18*run-.32*abs(stride)-.18*sin(time*3.3);
    scarf.rotation.z=.12*sin(time*4.7)+.16*stride;
    for(const {s,hip,knee} of strides) {
      const step=feet?.[s===1?1:0]||0;
      hip.rotation.z=s*(.135+.045*run);
      hip.rotation.x=.103+s*.084+s*.77*stride+.19*run+.98*low+(.68+.34*s)*(lift+jump)+step;
      knee.rotation.x=-.16-run*(.26+max(0,s*cos(phase))*.89)-low*(slide?.23:1.53)-.89*(lift+jump)-1.6*step;
    }
    for(const {s,upper,lower,palm} of reach) {
      const right=s===1;
      upper.rotation.order='ZXY';
      upper.rotation.x=.05-s*.46*stride+(right?(.04+.56*aim+.65*hit+.35*pitch):.12+.24*aim-.14*hit);
      upper.rotation.z=s*(.148+.03*breath+.095*run+(right?.13*hit:.073));
      lower.rotation.x=(right?(hero?1.395:1.17):.715)+.22*run+.07*breath+(right?.28*hit-.21*aim:0);
      lower.rotation.z=-s*(.06+.24*aim+.48*hit);
      palm.rotation.x=-lower.rotation.x-upper.rotation.x+(right?-.38*aim-1.11*hit:-.18);
      palm.rotation.z=s*(right?-.07:-.22);
      if(climb||reviving||downed||win){
        upper.rotation.x=win?2.75+.2*sin(time*7):climb?2.45-climbProgress*1.6+s*.21:reviving?.93:.7+s*.29*stride;
        lower.rotation.x=.28+lift*.48;
        upper.rotation.z=s*(win?.56:.18);
        palm.rotation.x=-.32;
      }else{
        upper.rotation.x+=.82*block;
        lower.rotation.x+=.48*block;
        lower.rotation.z-=s*.6*block;
      }
    }
    item(weapon,attack,time,dead,kit,mastery,relic,climb||downed||reviving);
  }
  update({});
  return {root,update};
}

export function createHands(index=0,armor=0,team=0) {
  const root=group(), skin=skins[[0,1,3,4][index&3]];
  const limbs=[-1,1].map(s=>{
    const palm=group(root), lower=group(root);
    hand(palm,s,skin,true,true);
    bracer(lower,skin,true,team,true,metals[armor&3]);
    return {s,palm,lower,wrist:new T.Vector3(),axis:new T.Vector3()};
  });
  const item=inventory(limbs[1].palm,true,true);
  const down=new T.Vector3(0,-1,0);
  let phase=0, pace=0, last=-1, draw=0, guardPose=0;
  function update({time=0,speed=0,weapon=0,kit=0,attack=0,aim=0,aspect=1.78,
    climb,climbProgress=0,guard=0,downed,reviving,mastery,relic,slide},dt=.016) {
    if(last!==weapon) { draw=last<0?0:1; last=weapon; }
    draw=max(0,draw-dt*5.7);
    pace+=(speed-pace)*(1-Math.exp(-13*dt));
    guardPose+=(Number(guard>0)-guardPose)*(1-Math.exp(-32*dt));
    phase+=dt*(4+7*pace);
    const swing=sin(phase)*pace*(1-aim*.7), bounce=cos(phase*2)*pace;
    attack=attackPhase(weapon,attack);
    const melee=weapon%3===2, sling=weapon%3===1;
    const hit=sin(Math.PI*attack), sweep=sin(Math.PI*attack*2), breathe=.006*sin(time*2.15);
    const narrow=max(.3,min(1,aspect/1.12));
    const portrait=1-narrow;
    const handSize=1-portrait*.68-.047*aim;
    const yaw=.34+.09*aim-portrait*.35;
    // Place each wrist from the hand transform so that the arm always connects
    // throughout the follow-through, aim change, and return to idle.
    for(const {s,palm,lower,wrist,axis} of limbs) {
      const right=s===1;
      const x=right
        ? .255-(.09-.058*portrait)*aim-.40*hit*(melee?1:.46)-.07*sweep
        : -.244+.033*aim-.032*hit;
      const y=right
        ? -.173+(sling?.014:0)+.032*aim-.032*portrait+hit*(melee?-.04:.096)-.036*sweep
        : -.235+.053*aim-.01*portrait+.02*hit;
      const z=(right?-.491:-.54)-.082*aim-(right?.212*hit:.042*hit);
      palm.position.set(narrow*x+.018*swing,y+breathe+.012*bounce-.24*draw,z+.019*s*swing);
      palm.scale.setScalar(handSize);
      palm.rotation.set(right?(-.27-.16*aim-.68*hit+.28*sweep):-.27,
        right?(yaw+.25*hit):-.69,
        right?(-.16+.06*swing+.98*hit+.05*aim-.085*portrait):.31);
      if(climb||downed||reviving) {
        const a=climbProgress,reach=min(1,a*4),pull=max(0,(a-.38)/.62);
        const h=climb?-.22+.29*reach-.39*pull:-.19+.032*sin(time*5+s);
        palm.position.set(s*.187*narrow,h+.015*s,-.57+.14*pull+.034*swing);
        palm.rotation.set(-.63-.31*reach,.05*s,-s*(1.32-.51*pull));
      }else{
        palm.position.x-=.082*guardPose*s*narrow;
        palm.position.y+=.104*guardPose-(slide?.046:0);
        palm.rotation.z+=s*1.03*guardPose;
      }
      wrist.set(0,0,.077*handSize).applyQuaternion(palm.quaternion).add(palm.position);
      lower.position.set(s*.335*narrow,-.348-.18*draw,-.146);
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
