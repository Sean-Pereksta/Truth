/* Crown of the Tides — articulated sailors. One skinned draw per sailor.
   Coordinates are ship-local. All orders use the same hatch as the captain. */
import * as T from '../stonefall/three.module.js';
import {hullHalf} from './ship.js';

const pi = Math.PI, tau = 2*pi, sin = Math.sin, cos = Math.cos;
const rigs = new WeakMap(), watches = new WeakMap(), uniforms = new Map();
const cloth = new T.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:.065,side:T.DoubleSide});
const colors = [0xF1B17B,0x9F5737,0xCD8250,0x78452D,0xE7AC80,0xB96B45];
const hair = [0x442318,0x251C19,0x3B211A,0x1B1716,0x783F27,0x372122];
const cream=0xF4E5BF, gold=0xEAB85F, dark=0x221D22, leather=0x513128, iron=0x344457;
const tint=(c,f)=>new T.Color(c).multiplyScalar(f);
const joints=[
  [-1,0,.885,0], [0,0,.08,0], [1,0,.566,0],
  [1,-.221,.457,0], [3,0,-.303,0], [4,0,-.291,0],
  [1,.221,.457,0], [6,0,-.303,0], [7,0,-.291,0],
  [0,-.108,0,0], [9,0,-.411,0], [0,.108,0,0], [11,0,-.411,0],
  [5,0,0,0], [5,0,0,0], [5,0,0,0]
];
const origins=joints.map(([,x,y,z])=>new T.Vector3(x,y,z));
for(let i=1;i<origins.length;i++) origins[i].add(origins[joints[i][0]]);

// Bake the whole outfit into a single indexed buffer, including the accessories.
// Rigid weights keep edges crisp on the tricorn, cuffs, belts and weapons.
function outfit(color,cap,v,light){
  const key=[color,cap,v,light].join('/');
  if(uniforms.has(key))return uniforms.get(key);
  const pos=[],rgb=[],ib=[],bones=[],weights=[];
  const skin=colors[v],headHair=hair[v],navy=0x182839,red=0xAD3427;
  const scarf=cap?red:color,shirt=[0xE8D9B5,0x99B7B6,0xDECAA6,0xD5DAD0,0xCCAF8C,0xB4C2CA][v];
  const jacket=cap?navy:v%2?tint(color,.61):shirt;
  const sides=light?6:10;
  function vertex(b,x,y,z,c,lum=1){
    const center=origins[b],col=new T.Color(c);
    pos.push(x+center.x,y+center.y,z+center.z);
    rgb.push(col.r*lum,col.g*lum,col.b*lum);bones.push(b,0,0,0);weights.push(1,0,0,0);
  }
  function loft(b,c,rings,n=sides,warp=null){
    const first=pos.length/3;
    for(let i=0;i<rings.length;i++){
      const [h,w,d=w,cx=0,cz=0,shade=1]=rings[i];
      for(let j=0;j<n;j++){
        const a=(j+.5)*tau/n;
        let x=w*sin(a),y=h,z=-d*cos(a);
        if(warp)[x,y,z]=warp(x,y,z,a,i);
        vertex(b,cx+x,y,cz+z,c,shade);
        if(i){
          const k=first+(i-1)*n+j,l=first+(i-1)*n+(j+1)%n;
          ib.push(k,k+n,l,l,k+n,l+n);
        }
      }
    }
    const end=first+(rings.length-1)*n;
    for(let i=1;i<n-1;i++)ib.push(first,first+i,first+i+1,end,end+i+1,end+i);
  }
  function band(b,c,y,h,w,d=w,x=0,z=0,n=sides){
    loft(b,c,[[y-h/2,w,d,x,z,.81],[y+h/2,w,d,x,z]],n);
  }
  function box(b,c,x,y,z,w,h,d,rz=0,rx=0){
    loft(b,c,[[-h/2,w*.7071,d*.7071,x,z,.88],[h/2,w*.7071,d*.7071,x,z]],4,(a,e,f)=>{
      const k=e*cos(rz)+a*sin(rz);
      return [a*cos(rz)-e*sin(rz),k*cos(rx)-f*sin(rx),k*sin(rx)+f*cos(rx)];
    });
  }
  // Breeches tucked into turned-down sea boots.
  for(const i of [9,11]){
    loft(i,cap?0x4E4954:navy,[[-.44,.074,.073,0,0,.56],[-.27,.108,.107],[.012,.113,.106]]);
    const b=i+1;
    loft(b,leather,[[-.438,.074,.105,0,-.03],[-.337,.072,.071,0,0,.66],[-.114,.087,.085],[-.069,.077]]);
    band(b,cap?0x76422A:leather,-.112,.069,.098);
    loft(b,0x382523,[[-.472,.088,.151,0,-.047],[-.42,.088,.15,0,-.047],[-.378,.071,.115,0,-.017]]);
    if(!light){
      band(b,dark,-.457,.028,.092,.157,0,-.047);
      band(b,0x88522E,-.333,.033,.077);
      if(cap)box(b,gold,0,-.331,-.077,.037,.035,.01);
    }
  }
  // Coat, shirt and collar.
  if(cap)loft(0,navy,[[-.294,.284,.153,0,.043,.65],[-.216,.259,.17,0,.027],[.07,.193,.136]]);
  loft(1,jacket,[[-.086,.215,.147],[.066,.188,.131],[.34,.241,.148],[.46,.233,.123],[.516,.104,.087]]);
  band(1,skin,.555,.136,.081);
  loft(1,cream,[[.274,.016,.017,0,-.141],[.442,.1,.031,0,-.119],[.503,.078,.023,0,-.067]],6);
  if(cap||v%2){
    for(const i of [-1,1]){
      box(1,cap?color:scarf,.099*i,.353,-.14,.052,.245,.026,-i*.355);
      if(!light)for(let k=0;k<4;k++)band(1,gold,.178+k*.064,.024,.014,.014,i*(.058+.013*k),-.15,6);
    }
  }
  band(1,scarf,.499,.052,.127,.105);
  band(1,scarf,.042,.102,.212,.147);
  band(1,leather,-.004,.065,.223,.154);
  box(1,gold,0,-.002,-.154,.087,.062,.02);
  box(1,leather,0,-.002,-.168,.056,.032,.009);
  if(!light){
    box(1,leather,-.007,.276,-.158,.058,.536,.031,.772);
    box(1,gold,-.078,.35,-.176,.066,.045,.019,.772);
    box(0,leather,.216,.025,-.05,.088,.149,.115,-.086);
    box(0,gold,.22,.043,-.111,.024,.024,.012);
  }
  // Sleeves and hands.
  for(const b of [3,6]){
    loft(b,cap?navy:shirt,[[-.313,.068],[-.193,.077],[-.084,.091],[.011,.083],[.05,.049]]);
    band(b,cap?color:cream,-.215,.066,.087);
    if(cap){
      band(b,gold,.016,.049,.124,.101);
      band(b,0x997036,-.025,.045,.116,.094);
    }
    loft(b+1,cap?navy:skin,[[-.262,.048],[-.09,.071],[.004,.064]]);
    band(b+1,cap?color:leather,-.221,.085,.068);
    if(cap)band(b+1,gold,-.256,.021,.069);
    loft(b+2,cap?leather:skin,[[-.069,.032],[-.035,.051,.063],[.037,.052,.061],[.056,.042]]);
  }
  // Face, hair, nose, eyes and brows.
  loft(2,skin,[[.003,.057,.079,0,-.028,.75],[.071,.106,.121,0,-.014],[.187,.133,.136],[.278,.117,.123],[.309,.072]]);
  loft(2,headHair,[[.048,.105,.054,0,.078],[.186,.145,.12,0,.042],[.275,.137,.143,0,.014],[.33,.04]]);
  for(const i of [-1,1]){
    band(2,skin,.14,.065,.025,.032,i*.125,.005);
    box(2,dark,.052*i,.15,-.129,.029,.026,.014);
    if(!light){
      box(2,headHair,.053*i,.181,-.131,.061,.014,.012,i*.198);
      box(2,0xFFF6D2,.055*i,.156,-.137,.009,.01,.005);
      box(2,headHair,.112*i,.136,-.06,.023,.092,.045);
      if(i===-1)band(2,gold,.084,.047,.013,.014,i*.131,-.013,6);
    }
  }
  loft(2,tint(skin,.86),[[.097,.025,.032,0,-.149],[.17,.017,.013,0,-.131]],5);
  if(cap||v%2){
    loft(2,headHair,[[-.039,.043,.053,0,-.075],[.028,.089,.092,0,-.051],[.071,.101,.067,0,-.063]]);
    for(const i of [-1,1])box(2,headHair,.04*i,.083,-.139,.088,.026,.026,-i*.2);
  }
  box(2,0x642B22,0,.059,-.141,.058,.009,.01);
  band(2,scarf,.236,.074,.147,.154);
  if(cap){
    // Swept triangular brim and bullion binding.
    loft(2,navy,[[.246,.18,.181],[.37,.142,.154],[.41,.083,.086]]);
    function curl(x,y,z,a,i){
      const wave=(1-cos(a*3))*.5,fold=(i===0&&y<.3)?0:wave;
      return [x*(1-fold*.32),y+fold*.079,z*(1-fold*.32)];
    }
    loft(2,0x20212D,[[.252,.145,.14],[.295,.313,.287],[.327,.316,.289]],24,curl);
    loft(2,gold,[[.32,.319,.291],[.337,.319,.292]],24,curl);
    box(2,gold,0,.306,-.286,.048,.052,.013,.785);
    loft(2,color,[[.306,.018,.018,.136,.014],[.449,.058,.056,.216,.048],[.506,.033,.045,.269,.091],[.512,.008,.01,.334,.122]],7);
  }else{
    loft(2,scarf,[[.241,.144,.151],[.304,.133,.129],[.346,.057,.074,0,.036]]);
    box(2,scarf,.102,.182,.146,.058,.161,.067,.35,-.4);
  }
  // Separate bones let the hand change between cutlass, mallet and flintlock.
  band(13,leather,0,.188,.024);
  band(13,gold,.103,.04,.032);
  band(13,gold,-.091,.036,.096,.055);
  loft(13,0xD3E3ED,[[-.912,.006,.004,0,.142],[-.798,.047,.014,0,.074],[-.583,.042,.016,0,.023],[-.1,.031,.013]],5);
  box(13,gold,-.072,.001,0,.019,.174,.024,.14);
  band(14,leather,-.088,.386,.025);
  box(14,iron,0,-.274,0,.088,.102,.237);
  box(15,leather,0,-.064,-.027,.068,.238,.072,0,-.327);
  band(15,iron,-.218,.354,.036,.037,0,-.072);
  band(15,gold,-.348,.026,.04,.041,0,-.072);
  const geo=new T.BufferGeometry();
  for(const [name,arr] of [['position',pos],['color',rgb]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geo.setIndex(ib);geo.computeVertexNormals();
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.25);
  uniforms.set(key,geo);
  return geo;
}

export function makePirate(color,captain=false,variant=0){
  return sailor(color,captain,variant,false);
}
function sailor(color,captain,variant,ambient){
  const group=new T.Group(),v=Math.abs(variant|0)%6;
  const body=new T.SkinnedMesh(outfit(color,captain,v,ambient),cloth);
  body.castShadow=!ambient;
  body.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.24);
  const bones=joints.map(([,x,y,z])=>{
    const bone=new T.Bone();bone.position.set(x,y,z);return bone;
  });
  for(let i=1;i<bones.length;i++)bones[joints[i][0]].add(bones[i]);
  body.add(bones[0]);
  body.bind(new T.Skeleton(bones));
  group.add(body);
  rigs.set(group,{bones,body,ambient,variant,armed:!ambient});
  pose(group,0,0);
  return group;
}

export function grip(group,out){
  return rigs.get(group).bones[5].getWorldPosition(out)
}
export function pose(group,time,move=0,action='idle',phase=0){
  const rig=rigs.get(group);
  if(!rig)return;
  const b=rig.bones,t=time+rig.variant*2.13,step=t*10.9,breath=sin(t*2.31),swing=sin(step)*move;
  const hit=action==='slash',hurt=action==='hurt',aim=action==='shoot',guard=action==='guard';
  const fix=action==='repair',work=action==='load'||action==='sail';
  const f=Math.min(1,Math.max(phase,0)),weight=sin(f*pi);
  const reach=sin(t*3.4),hammer=sin(t*9.2);
  const crouch=fix?.55:work?.34+.09*reach:guard?.29:hit?.27*weight:0;
  const sweep=hit?weight*cos(f*pi*1.65-.76):0;
  b[0].position.y=.885-.038*swing*swing-.397*crouch*crouch;
  b[0].rotation.y=-swing*.13;
  b[1].rotation.set(hurt?.58*weight:fix?-.49:work?-.45-reach*.14:-.017+.022*breath-.092*move-.22*crouch,
    .25*swing+.87*sweep, hurt?.32*weight:.045*swing);
  b[2].rotation.set(.024*breath,-.125*swing-.5*sweep+.159*sin(.91*t),0);
  for(let i=0;i<2;i++){
    const side=i*2-1, k=9+i*2, j=3+i*3;
    const knee=move*Math.max(0,cos(step)*side)*.78;
    b[k].rotation.set(.05+.57*swing*side+crouch+knee*.48,0,side*(.035+crouch*.21));
    b[k+1].rotation.x=-.089-crouch*2-knee;
    b[j].rotation.set(-.055-.55*swing*side,0,side*(.159+.026*breath));
    b[j+1].rotation.x=.256+.19*move;
    b[j+2].rotation.set(.61,0,0);
    if(work){
      b[j].rotation.set(1.12+.22*reach+(action==='sail'?.9:0),side*.15,side*.1);
      b[j+1].rotation.x=.45-.28*reach;
    }
  }
  if(action==='swing'||action==='jump'){
    const hanging=action==='swing'
    b[0].rotation.y=0
    b[1].rotation.set(hanging?.1:-.17,0,0)
    for(let i=0;i<2;i++){
      const j=3+i*3,k=9+i*2,side=2*i-1
      b[j].rotation.set(hanging?2.17-i*.23:.71-weight*.48,0,hanging?-.38*side:side*.78)
      b[j+1].rotation.x=hanging?.51:.37
      b[k].rotation.set(.18+weight*(hanging?1.14:.78)-side*.24,0,side*.1)
      b[k+1].rotation.x=-.39-weight*.98
    }
  }else if(fix){
    b[3].rotation.set(1.52+.51*hammer,0,-.1);
    b[4].rotation.x=.67+.41*hammer;b[5].rotation.x=.07;
    b[6].rotation.set(1.46,0,.079);
  }else if(hit){
    b[3].rotation.set(.12+weight*1.29,sweep*1.5,-.21-.47*sweep,'YXZ');
    b[4].rotation.x=.25+.64*Math.max(sweep,0);
    b[5].rotation.x=.55-.61*weight+.28*sweep;
    b[6].rotation.x=-.58*weight;
  }else if(guard){
    b[3].rotation.set(.97,-.41,-.2,'YXZ');b[4].rotation.x=1.02;b[5].rotation.set(.89,-.2,.53);
    b[6].rotation.x=.79;b[7].rotation.x=1.26;
  }else if(aim){
    b[3].rotation.set(1.47+weight*.18,-.19,-.07,'YXZ');b[4].rotation.x=.17;b[5].rotation.x=.12*weight;
  }else if(hurt){
    b[3].rotation.z=-.3-weight;b[6].rotation.z=.3+weight;
  }
  b[13].scale.setScalar(rig.armed&&!fix&&!aim&&action!=='swing'?1:.00001);
  b[14].scale.setScalar(fix?1:.00001);
  b[15].scale.setScalar(aim?1:.00001);
}

function station(s,i,order,holes){
  const side=i%2?1:-1,slot=Math.floor(i/2),len=s.length;
  if(order==='Repair'&&holes.length&&i%3!==2&&i-Math.floor(i/3)<3*holes.length){
    const index=i-Math.floor(i/3),hole=holes[index%holes.length];
    const level=Math.min(s.rows,Math.max(1,Math.round((s.deck+.92-hole.y)/2.65)));
    const offset=Math.floor(index/holes.length);
    const z=T.MathUtils.clamp(hole.z,-len*.4,len*.4)+[0,-.6,.6][offset];
    const dir=hole.x<0?-1:1;
    return {level,z,x:dir*(hullHalf(s,z)-.76),yaw:-dir*pi/2,action:'repair',hole};
  }
  if(order==='Repair'||order==='Pumps'){
    const z=len*(-.23+.038*slot);
    return {level:s.rows,z,x:side*Math.min(1.22,s.beam*.128),yaw:side*pi/2,action:'load'};
  }
  if(order==='Battle'&&i>=4){
    const level=1+Math.floor((i-4)/2)%s.rows;
    const count=Math.floor(s.guns/2/s.rows)+(level<=s.guns/2%s.rows?1:0);
    const k=(Math.floor((slot-2)/s.rows)+Math.floor(count/2))%count;
    const z=.74*len/count*(k-(count-1)*.5);
    return {level,z,x:side*Math.max(.52,hullHalf(s,z)-2.65),yaw:-side*pi/2,action:'load'};
  }
  const z=len*(-.337+.666*((slot*7)%10)/9);
  return {level:0,x:side*(hullHalf(s,z)-1.03),z,yaw:-side*pi/2,action:order==='Sail'?'sail':'idle'};
}
function advance(m,s,dt,time){
  const {actor,target}=m,p=actor.position;
  const hatch=s.length*.22,changing=m.level!==target.level;
  const dir=Math.sign(target.level-m.level);
  if(m.stair){
    // Complete the current flight even if an order changes halfway down.
    const climb=m.stair;
    climb.progress=Math.min(1,climb.progress+dt*1.2);
    p.y=s.deck-2.65*(m.level+climb.dir*climb.progress);
    p.z=hatch+climb.dir*(2*climb.progress-1);
    actor.rotation.y=climb.dir===1?pi:0;
    if(climb.progress===1){m.level+=climb.dir;m.stair=null;}
    pose(actor,time,1);return false;
  }
  const tx=changing?0:target.x,tz=changing?hatch-dir:target.z;
  const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
  let moving=false;
  if(d>.02){
    const k=Math.min(1,dt*(target.hole?5.1:3.5)/d);
    p.x+=dx*k;p.z+=dz*k;
    actor.rotation.y=Math.atan2(-dx,-dz);moving=true;
  }else if(changing){
    m.stair={dir,progress:0};moving=true;
  }else actor.rotation.y=target.yaw;
  pose(actor,time,+moving,moving?'idle':target.action);
  return !moving&&target.hole;
}

// Keep the watch on the ship. New orders redirect the same sailors, never
// teleporting a gunner through the floor at the instant a hole appears.
export function deckCrew(group,s,time,dt,detail){
  let watch=watches.get(group);
  if(!watch){
    const crew=new T.Group();crew.name='Deck watch';group.add(crew);
    watches.set(group,watch={crew,people:[],holes:[]});
  }
  const order=s.order||'Battle',holes=(s.holes||[]).filter(h=>!h.patched);
  for(const h of holes){
    if(h.workers===undefined)Object.defineProperty(h,'workers',{value:0,writable:true,configurable:true});
    else h.workers=0;
  }
  const people=watch.people;
  const count=detail===2?Math.min(20,Math.ceil(s.length*.38),s.guns+4,s.crew):detail===1?Math.min(4,s.crew):0;
  const changed=watch.order!==order||holes.length!==watch.holes.length||holes.some((h,i)=>h!==watch.holes[i]);
  watch.order=order;watch.holes=holes;
  while(people.length>count){
    const {actor}=people.pop();watch.crew.remove(actor);rigs.get(actor).body.skeleton.dispose();
  }
  let hands=0;
  for(let i=0;i<count;i++){
    let m=people[i];
    if(!m){
      const actor=sailor(s.color,false,i,true);
      actor.scale.setScalar(.916+.024*(i%5));watch.crew.add(actor);
      const t=station(s,i,'Battle',[]);
      actor.position.set(t.x,s.deck-2.65*t.level,t.z);
      people.push(m={actor,level:t.level});
    }
    if(changed||!m.target){
      m.target=station(s,i,order,holes);
      rigs.get(m.actor).armed=order==='Board';
    }
    const h=advance(m,s,dt,time);
    if(h){hands++;h.workers++;}
  }
  return hands;
}
