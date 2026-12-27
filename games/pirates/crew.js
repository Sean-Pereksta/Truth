/* Crown of the Tides — articulated sailors. One skinned draw per sailor.
   Coordinates are ship-local. All orders use the same hatch as the captain. */
import {lowered} from './stance.js'
import {approachGun} from './relief-path.js'
import {distantUniform} from './watch-profile.js'
import {loseStation,relieveWatch,watchSize} from './watch-bill.js'
import {climbPose,swingPose,settlePose,colorsPose} from './boarding-pose.js'
import * as T from '../stonefall/three.module.js';
import {portrait} from './faces.js';
import {uniform} from './wardrobe.js';
import {sleeves} from './sleeves.js';
import {combatPose} from './combat-pose.js';
import {roleAt} from './soldiers.js';
import {watchReload} from './armory.js';
import {dutyCounts} from './duties.js';
import {nextSection,scenery} from './scenery.js';
import {breachDeck,classes} from './voyage.js';
import {gradeAt,loseSpecialist} from './volunteers.js';
import {hullHalf,mastLocations,mastPart,nestHeight} from './ship.js';
import {solids,freePoint,pathTo,landing,clearLine} from './traversal.js';
import {gunCount,gunStation,gunManned,musketLimit} from './stations.js';

const pi = Math.PI, tau = 2*pi, sin = Math.sin, cos = Math.cos;
const rigs = new WeakMap(), watches = new WeakMap(), uniforms = new Map();
const onDuty=new WeakMap(),stagedCount=new WeakMap();
// Ships outlive the render zone. Retaining their retired watch would also
// retain the parent hull, every skinned mesh and all of its texture data.
// Preserve only the number of reserved slots during a boarding transfer.
export function retireWatch(s,group){
  const w=watches.get(group)
  if(w&&onDuty.get(s)===w){
    if(s.detached?.size&&w.people.length)stagedCount.set(s,w.people.length)
    onDuty.delete(s)
  }
  watches.delete(group)
  if(group.userData.gunners&&group.userData.gunners===s.gunWatch)delete s.gunWatch
}
const cloth = new T.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:.065,side:T.DoubleSide});
// Subtle woven grain in bind space follows sleeves and knees without
// swimming. Keep a warm reflected edge even on shaded gun decks.
const clothData=new Uint8Array(128*128*4)
let weaveSeed=2783
for(let i=0;i<128*128;i++){
 const x=i%128,y=i>>7
 weaveSeed=Math.imul(weaveSeed,1664525)+1013904223>>>0
 const r=224+15*sin(.19635*x+sin(.14726*y))*cos(.09817*y)+8*cos(2.35619*y)*cos(1.5708*x)+24*(weaveSeed/4294967296-.5)
 clothData.set([r+3,r,r-4,255],i*4)
}
cloth.map=new T.DataTexture(clothData,128,128)
cloth.map.wrapS=cloth.map.wrapT=T.RepeatWrapping
cloth.map.magFilter=T.LinearFilter;cloth.map.minFilter=T.LinearMipmapLinearFilter
cloth.map.generateMipmaps=cloth.map.needsUpdate=true
cloth.color.setScalar(1.16)
cloth.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
  outgoingLight+=diffuseColor.rgb*vec3(.17,.21,.28)*rim;
  #include <opaque_fragment>
 `)
}
const colors = [0xF1B17B,0x9F5737,0xCD8250,0x78452D,0xE7AC80,0xB96B45];
const hair = [0x442318,0x251C19,0x3B211A,0x1B1716,0x783F27,0x372122];
const cream=0xF4E5BF, gold=0xEAB85F, dark=0x221D22, leather=0x513128, iron=0x344457;
const tint=(c,f)=>new T.Color(c).multiplyScalar(f);
const joints=[
  [-1,0,.885,0], [0,0,.08,0], [1,0,.566,0],
  [1,-.221,.457,0], [3,0,-.303,0], [4,0,-.291,0],
  [1,.221,.457,0], [6,0,-.303,0], [7,0,-.291,0],
  [0,-.108,0,0], [9,0,-.411,0], [0,.108,0,0], [11,0,-.411,0],
  [5,0,0,0], [5,0,0,0], [5,0,0,0],
  // Stock in chest space, muzzle, rammer and paper cartridge.
  [1,0,0,0], [16,0,0,-1.435], [16,0,0,0], [8,0,0,0],
  [10,0,-.36,0], [12,0,-.36,0], [2,0,.15,-.12], [2,0,.18,-.13]
];
const origins=joints.map(([,x,y,z])=>new T.Vector3(x,y,z));
for(let i=1;i<origins.length;i++) origins[i].add(origins[joints[i][0]]);

// Append a second index range for the depth pass. The shadow reads
// exactly the same skin weights and current joints as the color pass.
// A shadow texel spans about 7 cm. Skip embroidery and facial details,
// and sample alternate edges on long rings of the same silhouette.
function shadowRings(out,first,rings,n,b){
  if(b>21||b===17||b===19)return;
  let widest=0;
  for(const r of rings)widest=Math.max(widest,r[1],r[2]??0);
  if(widest<.027&&Math.abs(rings[0][0]-rings.at(-1)[0])<.15)return;
  const sides=Math.min(n,widest>.14?8:6);
  const step=i=>Math.floor(i*n/sides);
  const end=first+(rings.length-1)*n;
  for(let i=0;i<sides;i++){
    const x=step(i),z=step((i+1)%sides);
    for(let row=first;row<end;){
      const next=Math.min(row+(rings.length>4?2:1)*n,end);
      out.push(row+x,next+x,row+z,row+z,next+x,next+z);
      row=next;
    }
    if(i>0&&i<sides-1)out.push(first,first+x,first+z,end,end+z,end+x);
  }
}
function castSilhouette(){
  const g=this.geometry,start=g.userData.colorCount;
  if(start)g.setDrawRange(start,g.index.count-start);
}
function restoreUniform(){
  const g=this.geometry;
  if(g.userData.colorCount)g.setDrawRange(0,g.userData.colorCount);
}

// Bake the whole outfit into a single indexed buffer, including the accessories.
// Rigid weights keep edges crisp on the tricorn, cuffs, belts and weapons.
function outfit(color,cap,v,light,specialist,grade,role,helm=false){
  const key=[color,cap,v,light,specialist,grade,role?.id,helm].join('/');
  if(uniforms.has(key))return uniforms.get(key);
  const pos=[],rgb=[],ib=[],bones=[],weights=[],uv=[],shade=[];
  const skin=colors[v],headHair=hair[v],navy=0x182839,red=0xAD3427;
  const scarf=cap||!specialist&&v%3!==1?red:color,shirt=[0xF9E6BE,0xFFEDC8,0xEBD4AE,0xF9E6CE,0xE9C49B,0xEAD7B0][v];
  const jacket=role?.coat??(cap||specialist?navy:v===1||v===4?tint(color,.63):shirt);
  const sides=light?6:12;
  const build=[1.03,.94,.99,1.1,.97,1.06][v];
  function vertex(b,x,y,z,c,lum=1,adjacent=0,blend=0){
    const center=origins[b],col=new T.Color(c);
    const width=b===0||b===1?build:1;
    pos.push(x*width+center.x,y+center.y,z*width+center.z);
    uv.push((x+center.x+.66*(z+center.z))*2.7,(y+center.y+.18*(z+center.z))*2.7)
    if(b===20||b===21)lum*=.83+.17*Math.max(0,1+y*9)
    rgb.push(col.r*lum,col.g*lum,col.b*lum);bones.push(b,adjacent,0,0);weights.push(1-blend,blend,0,0);
  }
  function loft(b,c,rings,n=sides,warp=null){
    const first=pos.length/3;
    for(let i=0;i<rings.length;i++){
      const [h,w,d=w,cx=0,cz=0,shade=1,neighbor,mix]=rings[i];
      for(let j=0;j<n;j++){
        const a=(j+.5)*tau/n;
        let x=w*sin(a),y=h,z=-d*cos(a);
        if(warp)[x,y,z]=warp(x,y,z,a,i);
        vertex(b,cx+x,y,cz+z,c,shade,neighbor,mix);
        if(i){
          const k=first+(i-1)*n+j,l=first+(i-1)*n+(j+1)%n;
          ib.push(k,k+n,l,l,k+n,l+n);
        }
      }
    }
    if(!light)shadowRings(shade,first,rings,n,b);
    const end=first+(rings.length-1)*n;
    for(let i=1;i<n-1;i++)ib.push(first,first+i,first+i+1,end,end+i+1,end+i);
  }
  function band(b,c,y,h,w,d=w,x=0,z=0,n=sides){
    loft(b,c,[[y-h/2,w,d,x,z,.81],[y+h/2,w,d,x,z]],n);
  }
  function box(b,c,x,y,z,w,h,d,rz=0,rx=0){
    loft(b,c,[[-h/2,w*.7071,d*.7071,x,z,.88],[h/2,w*.7071,d*.7071,x,z]],4,(a,e,f)=>{
      const k=e*cos(rz)+a*sin(rz);
      return [a*cos(rz)-e*sin(rz),y+k*cos(rx)-f*sin(rx),k*sin(rx)+f*cos(rx)];
    });
  }
  function bead(b,c,x,y,z,w,h,d,n=8){
    loft(b,c,[[y-h,.24*w,.24*d,x,z,.75],[y-.56*h,.84*w,.84*d,x,z,.91],
     [y+.24*h,w,d,x,z],[y+.81*h,.62*w,.62*d,x,z,1.05],[y+h,.16*w,.16*d,x,z,1.08]],n)
  }
  function pipe(b,c,path,n=6){
    const first=pos.length/3;
    const u=new T.Vector3(),v=new T.Vector3(),axis=new T.Vector3(),previous=new T.Vector3();
    for(let i=0;i<path.length;i++){
      const [x,y,z,r]=path[i];
      const a=path[Math.max(0,i-1)],p=path[Math.min(i+1,path.length-1)];
      axis.set(p[0]-a[0],p[1]-a[1],p[2]-a[2]).normalize();
      if(!i)previous.set(0,1,0);
      if(Math.abs(previous.dot(axis))>.96)previous.set(0,0,1);
      u.crossVectors(previous,axis).normalize();v.crossVectors(axis,u).normalize();
      previous.copy(v);
      for(let j=0;j<n;j++){
        const t=j*tau/n,dx=r*cos(t),dz=r*sin(t);
        vertex(b,x+u.x*dx+v.x*dz,y+u.y*dx+v.y*dz,z+u.z*dx+v.z*dz,c,.93+.13*sin(t));
        if(i){
          const k=first+(i-1)*n+j,l=first+(i-1)*n+(j+1)%n;
          ib.push(k,l,k+n,l,l+n,k+n)
        }
      }
    }
  }
  const kit={loft,pipe,bead,band,box,tint,skin,headHair,gold,v,cap,scarf,helm,role,specialist,navy,color,shirt,grade,jacket,leather,cream};
  if(light===2)distantUniform(kit)
  else {
  if(!light)uniform(kit);
  else {
  // Simplified breeches, shirt and trim for distant watches.
  for(const i of [9,11]){
    const pants=cap?0x303d51:specialist?navy:[0x624536,0x422e27,0x403137,0x53362a,0x232e3b,0x3c4142][v];
    loft(i,pants,[[-.44,.07,.078,0,0,.55],[-.355,.084,.08,0,-.01,.74],[-.31,.099,.098],[-.275,.092,.09],[-.152,.106,.112],[.03,.112,.12,0,0,.67]]);
    const b=i+1,foot=i===9?20:21;
    loft(b,leather,[[-.4,.065,.073],[-.339,.064,.065,0,0,.7],[-.17,.087,.079,0,.013],[-.095,.082,.083],[.019,.069]]);
    band(b,0x81472b,-.119,.061,.096);
    band(b,0x392226,-.15,.016,.091);
    loft(foot,0x402725,[[-.109,.081,.143,0,-.047,.61],[-.071,.086,.148,0,-.047],[-.039,.076,.129,0,-.036],[.02,.067,.074]]);
    band(foot,0x201c25,-.103,.025,.085,.151,0,-.047);
  }
  // Coat, shirt and collar.
  if(cap)loft(0,navy,[[-.294,.284,.153,0,.043,.65],[-.216,.259,.17,0,.027],[.07,.193,.136]]);
  loft(1,jacket,[[-.074,.198,.139,0,0,.68],[.035,.177,.117],[.104,.179,.125,0,0,.72],[.127,.193,.139],[.148,.183,.126],[.288,.204,.138],[.373,.224,.149,0,-.006],[.453,.235,.12],[.508,.102,.083,0,0,.73]],sides,(x,y,z,a,i)=>[x,y+.008*sin(3*a+i),z+.007*cos(5*a+v)]);
  band(1,skin,.555,.136,.081);
  loft(1,cream,[[.274,.016,.017,0,-.141],[.442,.1,.031,0,-.119],[.503,.078,.023,0,-.067]],6);
  if(cap||v===1||v===4){
    for(const i of [-1,1]){
      box(1,cap?color:scarf,.099*i,.353,-.14,.052,.245,.026,-i*.355);
    }
  }
  band(1,scarf,.499,.052,.127,.105);
  band(1,specialist?color:scarf,.061,.106,.206,.146);
  band(1,tint(specialist?color:scarf,.72),.053,.022,.211,.148);
  if(!specialist)box(1,scarf,.166,-.046,-.087,.068,.223,.066,.14);
  band(1,leather,-.004,.065,.223,.154);
  box(1,gold,0,-.002,-.154,.087,.062,.02);
  box(1,leather,0,-.002,-.168,.056,.032,.009);
  }
  if(specialist){
    // Crossbelts and cartridge pouch distinguish the paid firing line.
    for(const side of [-1,1])box(1,cream,0,.248,-.17,.048,.57,.025,side*.63);
    box(1,leather,-.174,.031,-.15,.143,.149,.092);
    box(1,gold,-.174,.042,-.201,.035,.026,.009);
    box(1,gold,0,.248,-.188,.075,.067,.019);
  }
  if(role){
    // Keep the faction sash. The coat and gear identify the actual post.
    if(role.shield){
      box(5,iron,-.065,-.04,0,.085,.71,.51);
      box(5,role.coat,-.113,-.04,0,.032,.63,.43);
      box(5,gold,-.135,-.04,0,.025,.54,.065);
      box(5,gold,-.135,.02,0,.025,.065,.34);
    }
    const trim=role.armor?0x9fa9a9:role.sniper?0x78674e:gold;
    for(const i of [-1,1]){
      box(1,trim,i*.087,.325,-.174,.025,.268,.018,-i*.26);
      if(role.armor||role.style==='officer'||role.volley)band(i<0?3:6,trim,.015,.068,.117,.117);
    }
    if(role.armor){
      loft(1,iron,[[.062,.207,.18],[.245,.247,.198],[.41,.255,.168],[.484,.156,.147]],8);
      box(1,trim,0,.244,-.193,.022,.29,.025);
    }
    if(role.blast)for(let i=0;i<3;i++){
      const x=.13-.062*i;
      band(1,iron,.018,.071,.04,.044,x,-.165,7);
      band(1,gold,.065,.026,.011,.011,x,-.165,6);
    }
  }
  if(!light)sleeves(kit);
  else for(const b of [3,6]){
    const cloth=role?.coat??(cap?navy:shirt);
    loft(b,cloth,[[-.298,.057],[-.239,.072],[-.176,.079],[-.132,.09],[-.101,.081],[-.06,.094],[.018,.081],[.059,.036]],sides,(x,y,z,a,i)=>[x+.004*sin(a*4+i),y+.006*cos(a*3),z]);
    band(b,cream,-.219,.066,.087);
    band(b,0xd9b686,-.24,.015,.089);
    // Volunteers wear one or two brass stripes on both upper sleeves.
    if(grade>1){
      band(b,navy,-.108,.142,.098);
      band(b,gold,-.082,.027,.101);
      if(grade===3)band(b,gold,-.136,.027,.101);
    }
    if(cap){
      band(b,gold,.016,.049,.124,.101);
      band(b,0x997036,-.025,.045,.116,.094);
    }
    loft(b+1,cap?navy:skin,[[-.277,.044],[-.193,.051],[-.089,.067],[-.042,.069],[.028,.059]]);
    if(cap||specialist||v%3===1){
      band(b+1,cap?color:leather,-.215,.081,.061);
      band(b+1,cap?gold:0x996444,-.245,.018,.063);
    }
    loft(b+2,cap?leather:skin,[[-.076,.028,.035],[-.049,.044,.057],[.031,.045,.055],[.058,.036,.041]]);
  }
  if(!light)portrait(kit);
  else {
  // Face, hair, nose, eyes and brows.
  const jaw=cap||v%2?.091:.082;
  loft(2,skin,[[-.002,.056,.069,0,-.052,.68],[.034,jaw,.102,0,-.034,.89],[.082,.109,.122,0,-.014],[.124,.126,.137],[.164,.123,.128,0,0,.76],[.194,.132,.137,0,0,.95],[.268,.119,.119],[.31,.084]],light?7:16);
  loft(2,headHair,[[.055,.105,.057,0,.073],[.173,.13,.097,0,.039],[.239,.132,.119,0,.009],[.31,.069]],light?7:11);
  for(const i of [-1,1]){
    band(2,skin,.124,.069,.024,.031,i*.126,.005,6);
    box(22,0xffe7c3,.05*i,.001,-.005,.041,.017,.014,i*.075);
    box(22,0x291919,.05*i,.001,-.014,.019,.021,.008);
    box(23,headHair,.052*i,0,0,.066,.016,.014,i*.218);
  }
  loft(2,tint(skin,.92),[[.09,.012,.014,0,-.146,.51],[.108,.024,.029,0,-.146],[.169,.012,.013,0,-.127]],6);
  if(cap||v%2){
    loft(2,headHair,[[-.052,.041,.054,0,-.073],[-.017,.081,.091,0,-.048],[.034,.103,.106,0,-.037],[.057,.108,.078,0,-.056]],8);
    for(const i of [-1,1]){
      box(2,headHair,.038*i,.077,-.141,.085,.027,.029,-i*.2);
      box(2,headHair,.101*i,.079,-.055,.026,.091,.062,-i*.16);
    }
  }
  box(2,0x672e24,0,.057,-.139,.059,.009,.009);
  band(2,scarf,.234,.068,.147,.154);
  if((cap||!role&&!specialist&&v===4)&&!helm){
    // Swept triangular brim and bullion binding.
    loft(2,navy,[[.246,.18,.181],[.37,.142,.154],[.41,.083,.086]]);
    function curl(x,y,z,a,i){
      const wave=(1-cos(a*3))*.5,fold=(i===0&&y<.3)?0:wave;
      return [x*(1-fold*.32),y+fold*.079,z*(1-fold*.32)];
    }
    loft(2,0x20212D,[[.252,.145,.14],[.295,.313,.287],[.327,.316,.289]],24,curl);
    loft(2,gold,[[.32,.319,.291],[.337,.319,.292]],24,curl);
    box(2,gold,0,.306,-.286,.048,.052,.013,.785);
    if(cap)loft(2,color,[[.306,.018,.018,.136,.014],[.449,.058,.056,.216,.048],[.506,.033,.045,.269,.091],[.512,.008,.01,.334,.122]],7);
  }else if(!helm){
    loft(2,scarf,[[.241,.144,.151],[.304,.133,.129],[.346,.057,.074,0,.036]]);
    band(2,tint(scarf,.6),.23,.012,.151,.157);
    band(2,scarf,.222,.068,.046,.054,.083,.134,7);
    box(2,scarf,.112,.158,.164,.055,.156,.037,.35,-.47);
    box(2,tint(scarf,.79),.052,.149,.17,.052,.18,.027,-.16,-.24);
  }
  if(role?.volley||role?.blast||role?.bayonet||role?.armor){
    const hat=role.armor?iron:0x1a2428,h=role.armor?.363:.482;
    loft(2,hat,[[.247,.16,.165],[h,.145,.156],[h+.026,.08,.092]],9);
    band(2,role.coat,.28,.048,.169,.17);
    band(2,gold,h-.024,.021,.155,.168);
    box(2,gold,0,.332,-.167,.054,.054,.012,.78);
  }else if(role?.sniper||role?.style==='duelist'||role?.style==='officer'){
    band(2,role.coat,.289,.036,.247,.229);
    band(2,leather,.348,.102,.158,.15);
    box(2,cream,-.143,.401,.041,.042,.195,.042,.48);
  }
  }
  // Separate bones let the hand change between cutlass, mallet and flintlock.
  band(13,leather,0,.188,.024);
  band(13,gold,.103,.04,.032);
  band(13,gold,-.091,.036,.096,.055);
  if(role?.axe){
    band(13,leather,-.41,.975,.037);
    box(13,iron,0,-.78,-.06,.094,.24,.29);
    box(13,0xadb7ba,0,-.78,-.212,.03,.307,.056);
  }else if(role?.pike){
    band(13,leather,-.59,2.19,.028);
    loft(13,0xc3ced0,[[-1.94,.003,.002],[-1.73,.075,.026],[-1.62,.021,.02]]);
  }else loft(13,0xD3E3ED,[[-.912,.006,.004,0,.142],[-.798,.047,.014,0,.074],[-.583,.042,.016,0,.023],[-.1,.031,.013]],5);
  box(13,gold,-.072,.001,0,.019,.174,.024,.14);
  band(14,leather,-.088,.386,.025);
  box(14,iron,0,-.274,0,.088,.102,.237);
  box(15,leather,0,-.064,-.027,.068,.238,.072,0,-.327);
  band(15,iron,-.218,.354,.036,.037,0,-.072);
  band(15,gold,-.348,.026,.04,.041,0,-.072);
  // Walnut, blued steel, brass furniture and the flint held in a cock.
  const walnut=0x864122,bright=0xd6c18b,steel=0x536272;
  function tube(b,c,z,end,r,R=r,y=0,x=0){
    loft(b,c,[[z,r,r,x,0,.9],[end,R,R,x,0]],light?6:10,(dx,d,dz)=>[dx,dz+y,-d]);
  }
  box(16,walnut,0,-.096,-.118,.082,.122,.247,0,-.21);
  box(16,0xbf7435,0,-.068,-.225,.07,.085,.183,0,-.19);
  box(16,gold,0,-.122,-.003,.087,.14,.019,0,-.12);
  box(16,walnut,0,-.041,-.714,.062,.057,.975);
  tube(16,steel,.284,1.431,.034,.024);
  tube(16,iron,.29,.443,.037);
  tube(16,dark,1.431,1.436,.021);
  for(const z of [.438,.81,1.124,1.205,1.388]){
    const collar=z<1.3;
    tube(16,gold,z,z+.024,collar?.046:.028,collar?.046:.028,collar?-.014:0);
  }
  box(16,gold,.035,-.032,-.356,.024,.062,.173);
  box(16,iron,.045,.033,-.325,.026,.085,.034,0,-.36);
  box(16,bright,.045,.074,-.351,.035,.026,.053);
  box(16,iron,.043,.026,-.395,.026,.045,.025);
  box(16,gold,0,.03,-1.37,.013,.024,.035);
  box(16,gold,0,-.099,-.324,.023,.016,.109);
  box(16,iron,0,-.073,-.306,.016,.04,.015);
  if(role?.pellets||role?.blast){
    tube(16,role.blast?iron:gold,1.08,1.433,.043,role.blast?.104:.085);
    tube(16,dark,1.433,1.439,role.blast?.087:.068);
  }
  if(role?.bayonet){
    tube(16,iron,1.312,1.47,.026,.021,-.058);
    tube(16,0xd0d7db,1.461,1.854,.034,.003,-.058);
  }
  if(role?.sniper){
    tube(16,iron,1.35,1.635,.029,.018);
    box(16,iron,0,.044,-.547,.04,.044,.092);
    tube(16,gold,.255,.81,.033,.026,.082);
  }
  if(role?.penetrate)tube(16,iron,.535,1.41,.061,.052);
  // With the muzzle vertical the rammer rises and sinks along its bore.
  tube(18,bright,0,.875,.008);
  tube(18,iron,.874,.905,.016);
  band(19,cream,.072,.128,.021);
  band(19,leather,.107,.014,.021);
  const blaze=tint(0xffbc36,6),core=tint(0xffefb1,12);
  tube(17,blaze,0,.11,.023,.103);tube(17,blaze,.11,.44,.103,.002);
  for(const side of [-1,1]){
    tube(17,core,.06,.215,.055,.002,side*.066);
    tube(17,blaze,.084,.285,.048,.003,0,side*.077);
  }
  }
  const geo=new T.BufferGeometry();
  for(const [name,arr] of [['position',pos],['color',rgb]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geo.setIndex(ib);geo.computeVertexNormals();
  if(shade.length){
    geo.userData.colorCount=ib.length
    geo.setIndex(ib.concat(shade))
    geo.setDrawRange(0,ib.length)
  }
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.25);
  uniforms.set(key,geo);
  return geo;
}

export function makePirate(color,captain=false,variant=0,ambient=false,specialist=false,grade=1,role=null,detailed=false){
  return sailor(color,captain,variant,ambient,specialist,grade,role,detailed);
}
// Three still walks every bone under an invisible Group on each scene update.
// A batched watch needs only local positions. Direct muzzle queries use
// updateWorldMatrix on their own parent chain, even between render passes.
class DeckWatch extends T.Group{
  updateMatrixWorld(force){
    if(this.visible)super.updateMatrixWorld(force);
  }
}
// Geometry LOD is chosen for the final viewport, including a magnified
// scope. No character, animation clock or collision data is replaced.
let collectWatch=null,proximity=null,nearDistance=14,profileDistance=39,sight=null,culled=null
const crewSphere=new T.Sphere()
export function crewCamera(camera,frustum,hidden,pixels=720,collect=null){
 collectWatch=collect
 sight=frustum;culled=hidden
 proximity=camera?.position
 if(camera){
  const magnification=Math.max(1,Math.min(18,56/camera.fov))
  nearDistance=14*magnification
  profileDistance=Math.max(38,pixels/19)*magnification
 }
}
class Sailor extends T.Group{
 updateMatrixWorld(force){
  if(!this.visible&&proximity)return
  // The parent has already rolled with the deck. Reject the entire skeleton
  // before computing its 22 joint matrices. Leave room for outstretched
  // weapons and for displaced shadows at the sides of the view.
  if(sight&&this.parent){
   crewSphere.center.copy(this.position).applyMatrix4(this.parent.matrixWorld)
   crewSphere.center.y+=1
   crewSphere.radius=this.children[0]?.castShadow?8:3.2
   if(!sight.intersectsSphere(crewSphere)){
    this.visible=false;culled.push(this)
    return
   }
  }
  // A viewport may have changed from the shared draw to a close-up
  // between pose ticks. Attach a body only if it can actually be seen.
  const rig=proximity&&activeRig(this)
  super.updateMatrixWorld(force)
  if(!proximity)return
  const m=this.matrixWorld.elements
  const d2=(m[12]-proximity.x)**2+(m[13]+1-proximity.y)**2+(m[14]-proximity.z)**2
  // Hysteresis prevents a wave from toggling the cut of a uniform.
  const small=d2>(profileDistance+(rig.small===2?0:5))**2?2:
   d2>(nearDistance+(rig.small?0:2))**2
  if(rig.small!==small){
   rig.small=small
   rig.dress()
  }
  if(collectWatch&&small===2&&rig.ambient&&rig.body.visible&&rig.body.castShadow&&rig.body.receiveShadow)collectWatch(rig.body)
 }
}
function sailor(color,captain,variant,ambient,specialist=false,grade=1,role=null,detailed=false,defer=false){
  const group=new Sailor(),v=Math.abs(variant|0)%6;
  const small=detailed==='profile'?2:ambient&&!detailed;
  const rig={captain,ambient,variant,role,grade,small,armed:!ambient,shoulder:{},
    shadow:!ambient||detailed===true}
  rig.uniform=()=>outfit(color,captain,v,rig.small,specialist,rig.grade,rig.role,rig.helmet)
  rig.dress=()=>{if(rig.body)rig.body.geometry=rig.uniform()}
  if(captain)group.userData.helmet=on=>{rig.helmet=on;rig.dress()}
  rigs.set(group,rig)
  if(!defer)activeRig(group)
  return group
}

// A watch drawn with fleet instances still owns every station, target,
// shoulder lift and reload. Defer the uniform and 24 bones until the first
// close view, firing solution or explicit muzzle query for this sailor.
export function watchHand(color,captain,variant,detail,batched,specialist=false,grade=1,role=null){
  const actor=sailor(color,captain,variant,true,specialist,grade,role,false,detail===1&&batched)
  if(detail===2)actor.children[0].castShadow=actor.children[0].receiveShadow=true
  return actor
}
function activeRig(group){
  const rig=rigs.get(group)
  if(!rig||rig.body)return rig
  const body=rig.body=new T.SkinnedMesh(rig.uniform(),cloth)
  body.castShadow=body.receiveShadow=rig.shadow
  body.onBeforeShadow=castSilhouette;
  body.onAfterShadow=restoreUniform;
  body.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.24);
  const bones=rig.bones=joints.map(([,x,y,z])=>{
    const bone=new T.Bone();bone.position.set(x,y,z);return bone;
  });
  for(let i=1;i<bones.length;i++)bones[joints[i][0]].add(bones[i]);
  body.add(bones[0]);
  body.bind(new T.Skeleton(bones));
  bones[16].userData=rig.shoulder
  group.add(body)
  pose(group,0,0)
  return rig
}

export function grip(group,out,hand=0){
  return activeRig(group).bones[hand?8:5].getWorldPosition(out)
}
export function muzzle(group,out=new T.Vector3()){
  return (group.userData.weaponMuzzle||activeRig(group).bones[17]).getWorldPosition(out)
}
export function watchLine(actor){
  const bones=activeRig(actor).bones
  // Reading the barrel tip also updates the stock directly above it.
  const tip=muzzle(actor),stock=new T.Vector3()
  if(actor.userData.weaponMuzzle)bones[16].getWorldPosition(stock)
  else stock.setFromMatrixPosition(bones[16].matrixWorld)
  return {tip,dir:tip.clone().sub(stock).normalize()}
}
// Two-link inverse kinematics in the space of the shirt. Keep both hands on
// a rigid stock as its pitch changes, including the recoil and loading drill.
const down=new T.Vector3(0,-1,0),axis=new T.Vector3(),bend=new T.Vector3();
const leftHand=new T.Vector3(),rightHand=new T.Vector3(),armInv=new T.Quaternion();
function reachGrip(b,j,goal){
  const upper=b[j],fore=b[j+1],hand=b[j+2],a=.303,c=.291;
  axis.subVectors(goal,upper.position);
  const d=T.MathUtils.clamp(axis.length(),.025,a+c-.0001);
  axis.normalize();
  const along=(a*a-c*c+d*d)/(2*d);
  bend.set(j===3?-.34:.83,-1,.23);
  bend.addScaledVector(axis,-axis.dot(bend)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along);
  upper.quaternion.setFromUnitVectors(down,bend.normalize());
  armInv.copy(upper.quaternion).invert();
  axis.multiplyScalar(d).addScaledVector(bend,-a).normalize().applyQuaternion(armInv);
  fore.quaternion.setFromUnitVectors(down,axis);
  hand.quaternion.copy(fore.quaternion).invert().multiply(armInv);
}
function ramp(x,a,b){
  const t=T.MathUtils.clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
}
// The shoulder lift is part of the firing solution. Advance it even when
// this viewport only needs a distant silhouette, without solving both arms.
function raiseStock(shoulder,action,f,time){
  const dt=Math.min(.08,Math.max(0,time-(shoulder.last??time)));
  shoulder.last=time;
  shoulder.raise=action==='reload'?1-ramp(f,0,.1):action==='fire'?1:
    T.MathUtils.clamp((shoulder.raise??0)+(action==='musket'?-1:1)*dt*5.6,0,1);
  return ramp(shoulder.raise,0,1);
}
function trackStock(actor,time,action,phase=0){
  const rig=rigs.get(actor)
  raiseStock(rig.shoulder,action,Math.min(1,Math.max(phase,0)),time+rig.variant*2.13)
}
function musketPose(b,action,f,pitch,time,moving){
  const firing=action==='fire',loading=action==='reload';
  const kick=firing?Math.sin(Math.min(1,f*3.8)*pi)*.91+sin(f*pi)*.09:0;
  const stand=loading?ramp(f,0,.17)*(1-ramp(f,.79,1)):0;
  const aim=raiseStock(b[16].userData,action,f,time);
  const sway=sin(time*2.6)*.009+moving*sin(time*10.9)*.026;
  const rifle=b[16],flash=b[17],rod=b[18],paper=b[19];
  b[0].rotation.y=0;
  b[1].rotation.set(.035*kick-.063*stand,-.32*aim,.012*aim);
  b[2].rotation.set(-pitch*aim*.62-.24*stand,.32*aim,-.2*aim);
  rifle.scale.setScalar(1);
  rifle.position.set(.25-.108*aim-.245*stand,.026+.539*aim-.866*stand+sway*.51,
    -.15+.119*aim-.104*stand+.046*kick);
  // Flight follows local -Z. Positive camera pitch points into the sea.
  rifle.rotation.set(.57*(1-aim-stand)+stand*1.56+aim*(.18*kick-pitch+sway),
    .88*(1-aim-stand)+.32*aim,.014*aim,'YXZ');
  if(firing&&f<.23)flash.scale.setScalar(1.15-f*3.92);
  const ram=loading&&f>.425&&f<.775;
  const stroke=ramp(f,.43,.53)-ramp(f,.54,.61)+ramp(f,.61,.68)-ramp(f,.68,.75);
  rod.scale.setScalar(1);
  rod.position.set(0,ram?0:-.072,ram?-.56-stroke*.345:-.389);
  leftHand.set(-.006,-.071,-.525-stand*.398).applyQuaternion(rifle.quaternion).add(rifle.position);
  rightHand.set(.014,-.077,-.277).applyQuaternion(rifle.quaternion).add(rifle.position);
  if(loading){
    // Draw the cartridge from the belt pouch, bite, pour, then tamp twice.
    const raise=ramp(f,.155,.245),pour=ramp(f,.245,.33),drop=ramp(f,.34,.419);
    const hand=ramp(f,.08,.155)*(1-ramp(f,.76,.91));
    const x=.235-.22*raise+.035*pour+.026*drop;
    const y=.032+.625*raise-.012*pour-.13*drop;
    const z=-.216+.041*raise-.121*pour;
    if(f>=.125&&f<.409)paper.scale.setScalar(1);
    leftHand.z=Math.min(-.201,leftHand.z);
    rightHand.lerp(axis.set(x,y,z),hand);
    if(ram){
      rightHand.set(.036,-.016,-1.451-stroke*.286)
        .applyQuaternion(rifle.quaternion).add(rifle.position);
    }
  }
  reachGrip(b,3,leftHand);reachGrip(b,6,rightHand);
}
export function pose(group,time,move=0,action='idle',phase=0,pitch=0,unit=null){
  const rig=activeRig(group);
  if(!rig)return;
  const drop=lowered(unit);
  if(drop)move*=1-drop*1.35;
  const b=rig.bones,t=time+rig.variant*2.13,step=t*10.9,breath=sin(t*2.31),swing=sin(step)*move;
  const hit=action==='slash',hurt=action==='hurt',aim=action==='shoot',guard=action==='guard';
  const fix=action==='repair',pumping=action==='pump',work=action==='load'||action==='sail'||pumping;
  const f=Math.min(1,Math.max(phase,0)),weight=sin(f*pi);
  const reach=sin(t*3.4),hammer=sin(t*9.2);
  const crouch=drop?Math.acos(1-drop/.822):fix?.55:pumping?.42+.19*reach:work?.34+.09*reach:guard?.29:hit?.27*weight:0;
  const sweep=hit?weight*cos(f*pi*1.65-.76):0;
  b[0].position.set(0,.885-.038*swing*swing-(drop||.397*crouch*crouch),0);
  b[0].rotation.set(0,-swing*.13,0);
  b[1].rotation.set(hurt?.58*weight:fix?-.49:work?-.45-reach*.14:-.017+.022*breath-.092*move-.22*crouch,
    .25*swing+.87*sweep, hurt?.32*weight:.045*swing);
  b[2].rotation.set(.024*breath,-.125*swing-.5*sweep+.159*sin(.91*t),0);
  for(let i=0;i<2;i++){
    const side=i*2-1, k=9+i*2, j=3+i*3;
    const knee=move*Math.max(0,cos(step)*side)*.78;
    b[k].rotation.set(.05+.57*swing*side+crouch+knee*.48,0,side*(.035+crouch*.21));
    b[k+1].rotation.x=-.089-crouch*2-knee;
    b[j].rotation.set(-.055-.55*swing*side,0,side*(.159+.026*breath));
    b[j+1].rotation.set(.256+.19*move,0,0);
    b[j+2].rotation.set(.61,0,0);
    if(work){
      b[j].rotation.set(pumping?1.04-.52*reach:1.12+.22*reach+(action==='sail'?.9:0),side*.15,side*.1);
      b[j+1].rotation.x=.45-.28*reach;
    }
  }
  // The eyes blink on independent clocks. Shift weight from heel to
  // heel between jobs, with the gaze leading the shoulders.
  const blink=(t+10)% (3.07+.11*(rig.variant%7))
  b[23].position.y=.18+.004*sin(.78*t)+(action==='hurt'?.012*weight:0)
  b[23].rotation.z=.052*cos(t*.71)
  b[22].scale.y=1-.96*sin(pi*Math.min(1,blink/.137))
  const rest=action==='idle'&&!move
  const scan=sin(.82*t)+.46*sin(1.92*t)
  const weightShift=sin(1.47*t+rig.variant)+.32*sin(.61*t)
  b[0].position.x=rest?.037*weightShift:.024*move*cos(step)
  if(rest){
    b[1].rotation.x+=.035*breath-.047
    b[1].rotation.y+=.14*scan
    b[1].rotation.z+=.032*weightShift
    b[2].rotation.set(.075*cos(t*1.7)-.02,.28*scan,.062*weightShift)
    const belt=ramp(sin(t*.81),.18,.85)
    b[3].rotation.z-=.15+.44*belt
    b[4].rotation.set(.29+.8*belt,.31*belt,.57*belt)
    b[6].rotation.x+=.14*scan
    b[7].rotation.x+=.17+.076*breath
  }
  if(action==='swim'||action==='climb'&&!unit?.ladderPose&&!unit?.boardClimb?.pose){
    const swim=action==='swim',angle=t*(swim?4:7);
    b[1].rotation.x=swim?-.85:-.16;
    b[2].rotation.x=swim?.72:.07;
    for(let i=0;i<2;i++){
      const side=2*i-1,stroke=sin(angle)*side,k=9+i*2,j=3+i*3;
      b[j].rotation.set(swim?angle+i*pi:1.85+.74*stroke,0,side*(swim?.72:.19));
      b[j+1].rotation.x=swim?.46:.69-.5*stroke;
      b[k].rotation.x=swim?-.39+.47*stroke:.68-.63*stroke;
      b[k+1].rotation.x=-.56+.37*stroke;
    }
  }else if(action==='swing'||action==='jump'){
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
  b[13].scale.setScalar(rig.armed&&!fix&&!aim&&!['swing','climb','swim'].includes(action)?1:.00001);
  b[14].scale.setScalar(fix?1:.00001);
  b[15].scale.setScalar(aim?1:.00001);
  for(let k=16;k<=19;k++)b[k].scale.setScalar(.00001);
  if(action==='musket'||action==='aim'||action==='fire'||action==='reload'){
    b[13].scale.setScalar(.00001);
    musketPose(b,action,f,T.MathUtils.clamp(pitch,-1.36,1.36),t,move);
    if(rig.role?.id==='pirate'||rig.role?.id==='scout')b[16].scale.z=.78;
  }
  if(unit?.attack?.thrust&&!unit.hero){
    const thrust=sin(Math.PI*ramp(f,.17,.81));
    b[1].rotation.set(.12*thrust,0,0);
    b[3].rotation.set(.83+thrust*.71,-.08,-.09);
    b[4].rotation.set(1.25-thrust*1.08,0,0);b[5].rotation.x=.14;
    if(rig.role?.bayonet){
      b[13].scale.setScalar(.00001);
      b[16].scale.setScalar(1);
      b[16].rotation.set(0,0,0);
      b[16].position.set(-.095,.302,.14-thrust*.52);
      reachGrip(b,3,leftHand.set(-.115,.247,.02-thrust*.43));
      reachGrip(b,6,rightHand.set(-.06,.27,-.145-thrust*.4));
    }
  }
  // Counter-rotate each ankle instead of driving the boot through the
  // planks when a knee bends. The unloaded foot rolls onto its toe.
  for(let i=0;i<2;i++){
    const k=9+i*2,foot=b[20+i]
    const ground=!['climb','swim','swing','jump'].includes(action)
    foot.rotation.set(ground?-b[k].rotation.x-b[k+1].rotation.x-.21*move*Math.max(0,(i?1:-1)*cos(step)):0,(i?-.13:.13),ground?-b[k].rotation.z:0)
  }
  if(action==='train'||action==='helm'||action==='swab'){
    const wheel=action==='helm',low=action==='swab'
    const recoil=unit?.kick||0,cycle=unit?.loading||0
    const roll=wheel?unit?.turn||0:0
    const brace=low?.39:.19+.06*breath+.13*recoil
    b[0].position.set(.021*scan,.885-.43*brace*brace,0)
    b[0].rotation.y=.062*scan
    b[1].rotation.set((low?-.46:wheel?-.1:-.24)+.044*breath+.18*recoil,-.045*scan+.2*cycle,.035*scan)
    b[2].rotation.set(.13+.07*breath-.3*cycle,.19*scan,.032*scan)
    for(let i=0;i<2;i++){
      const d=2*i-1,k=9+i*2
      b[k].rotation.set(brace+d*.15,0,d*.16)
      b[k+1].rotation.x=-2*brace
      b[20+i].rotation.x=brace-d*.15
      const goal=i?rightHand:leftHand
      if(wheel)goal.set(.43*d*cos(roll)-.31*sin(roll),.39+.43*d*sin(roll)+.31*(cos(roll)-1),-.382)
      else if(low)goal.set(d*.165,.21+.052*reach,-.44+.056*reach+d*.087)
      else {
        // The trunnion is above the stock. Reach to the two side grips
        // in chest space, including hull pitch and recoil.
        const v=unit.mount,span=unit.distance??.99
        goal.set(.109*d,1.31-.94+.064*breath-.13*cycle,-span+.59+.04*d+.095*recoil+.09*cycle)
        goal.applyQuaternion(armInv.copy(b[1].quaternion).invert())
      }
      reachGrip(b,3+i*3,goal)
    }
  }
  const climbing=unit?.ladderPose||unit?.boardClimb?.pose
  if(climbing)climbPose(b,climbing,reachGrip,rig.small)
  else if(action==='swing')swingPose(b,f,reachGrip)
  else if(action==='idle'&&time-rig.arrived<.38)settlePose(b,time-rig.arrived)
  if(action==='swing'||climbing)rig.arrived=time
  if(unit?.flinch){
    // Keep feet planted as shoulders lift and head ducks at a nearby hit.
    const k=unit.flinch,d=unit.shockSide
    b[1].rotation.x-=k*.45
    b[1].rotation.z+=d*k*.21
    b[2].rotation.x-=k*.24
    b[2].rotation.y+=d*k*.26
    b[d>0?6:3].rotation.x+=k*.5
    b[d>0?7:4].rotation.x+=k*.29
  }
  const salute=action==='cheer'||action==='yield'
  if(salute)colorsPose(b,f,action==='yield',rig.variant,time,reachGrip)
  if(unit?.hero){
    // Use the same stowed equipment pose as a mast climb without changing
    // the launch pilot's gameplay state or overwriting the reaching arms.
    const stance=unit.boardClimb||salute?{weapon:unit.weapon,voyage:unit.voyage,climb:{p:0}}:unit;
    combatPose(group,stance,b,reachGrip,time);
  }
}

// Seats share the standing skeleton. The pelvis stays at thwart height,
// and the oarlock is the mechanical pivot for both wrists and the blade.
export function poseSeat(actor,time,seat,axis,fall=0){
  const {armed,side,stroke,lean,recoil}=seat
  const b=rigs.get(actor).bones
  pose(actor,time,0,armed&&fall<.1?'aim':'idle',0,armed?-.112:0)
  const bow=seat.slot<2
  b[0].position.set(bow?-.053*side:0,.452,lean*.27)
  b[0].rotation.set(0,0,0)
  const flex=1-ramp(fall,0,.6)
  b[1].rotation.x=lean*1.04-.047+.12*recoil-.27*fall
  if(armed)b[1].rotation.y-=side*1.02
  if(!armed){
    b[1].rotation.y=side*(.052+stroke*.066)
    b[1].rotation.z=.027*side-.055*recoil
    b[2].rotation.x=-lean*.65+.038*sin(time+seat.slot)
    b[2].rotation.y=side*(seat.helm?-.38+.38*sin(time*1.43+seat.slot):-.23+.14*sin(.82*time+seat.slot*7.31))
  }
  for(let i=0;i<2;i++){
    const d=i*2-1,k=9+i*2,j=3+i*3
    const direction=bow?-1:1
    b[k].rotation.set(direction*(1.57-.053*d)*flex+.39*fall,d*.05+side*(bow?-.13:.23),d*(.018+.21*fall))
    b[k+1].rotation.set(-direction*1.684*flex-.56*fall,0,0)
    b[20+i].rotation.set(.084*direction*flex,-.09*d,0)
    if(fall){
      b[j].rotation.set(.87+fall*(1.03+d*.37),-.16*d,d*(.31+1.23*fall))
      b[j+1].rotation.set(.42+fall*.29,0,.15*d)
      b[j+2].rotation.set(0,d*.42,0)
    }else if(!armed){
      const along=d===side?.208:.572
      const goal=i?rightHand:leftHand
      goal.set(side*.397-axis.x*along,.648-axis.y*along-.532,-.294-axis.z*along-lean*.27)
      armInv.copy(b[1].quaternion).invert()
      reachGrip(b,j,goal.applyQuaternion(armInv))
    }
  }
}

// Shoulders fall toward local +Z. Absolute timings let a sailor that comes
// back into view go straight to rest without replaying the initial impact.
const sprawls=[
  // raised knee, same-side arm spread, opposite arm spread
  [.51,1.32,.44], [.24,.45,1.72], [.79,1.95,.54]
];
export function poseFallen(group,elapsed,variant=0){
  const rig=activeRig(group);
  if(!rig)return;
  const b=rig.bones,v=Math.abs(variant|0),style=v%3,lead=v%2?-1:1;
  const [knee,wide,narrow]=sprawls[style];
  b[22].scale.y=.03; b[20].rotation.set(0,0,0); b[21].rotation.set(0,0,0);
  const t=elapsed*(1+.06*style);
  const recoil=ramp(t,0,.14)*(1-ramp(t,.15,.52));
  const drop=T.MathUtils.clamp((t-.06)/.57,0,1);
  const roll=ramp(t,.11,.84);
  const bounce=ramp(t,.63,.69)*(1-ramp(t,.69,.8));
  const settle=ramp(t,.84,.93)*(1-ramp(t,.93,1.09));
  // Leave room for the cartridge satchel and any swept hat brim.
  const tricorn=rig.captain||!rig.role&&rig.variant%6===4
  const rest=.188;
  const fall=.885-(.885-rest)*drop*drop+.044*bounce;
  const hip=pi*.5*roll;
  const y=rig.captain?Math.max(fall,.294*cos(hip)+.19*sin(hip)):fall;
  const lean=rig.captain?.045:.025;
  const chest=hip+.26*recoil-lean*roll-.09*settle;
  b[0].position.set(0,y,.24*ramp(t,.025,.75));
  b[0].rotation.set(hip,0,0);
  b[1].rotation.set(chest-hip,lead*.24*recoil,lead*.072*roll);
  b[2].rotation.set(-.22*recoil-(tricorn?.267:.055)*roll-.25*settle,
    lead*.19*recoil+(.55+.18*style)*ramp(t,.47,1.24),lead*.08*roll);
  for(let i=0;i<2;i++){
    const side=2*i-1,k=9+i*2,j=3+i*3,near=side===lead;
    // Solve the thigh pitch from the heel height as the boot slides forward.
    const bend=near?knee:.045;
    const shin=(1.53-bend)*ramp(t,.12,.73)+.11*bounce;
    const spread=side*(.045+roll*(near?.235:.117));
    const heel=.472*cos(shin)+.1*sin(shin);
    const thigh=Math.acos(T.MathUtils.clamp((y-heel)/(.411*cos(spread)),-1,1));
    b[k].rotation.set(thigh-hip,0,spread);
    b[k+1].rotation.set(shin-thigh,0,0);
    const swing=ramp(t,.09,near?.47:.59);
    const land=ramp(t,.54,near?.93:1.05);
    const reach=near?wide:narrow;
    const lift=.63*swing+.27*recoil;
    const lower=(rig.captain?.438:.246)-lean*cos(reach);
    b[j].rotation.set(lift-(.63+lower)*land,0,
      side*(.16+(reach-.16)*swing+.18*recoil),'ZXY');
    b[j+1].rotation.set(.24+.25*recoil+(rig.captain?.155:-.025)*land,0,-side*(near?.32:.15)*land);
    b[j+2].rotation.set(.54*(1-land),side*.45*land,0);
  }
  for(let k=13;k<=19;k++)b[k].scale.setScalar(.00001);
}

function station(s,i,order,holes){
  const side=i%2?1:-1,slot=Math.floor(i/2),len=s.length;
  if(order==='Repair'&&holes.length&&i%3!==2&&i-Math.floor(i/3)<3*holes.length){
    const index=i-Math.floor(i/3),hole=holes[index%holes.length];
    const level=hole.level??breachDeck(s,hole);
    const offset=Math.floor(index/holes.length);
    const z=T.MathUtils.clamp(hole.z,-len*.4,len*.4)+[0,-.6,.6][offset];
    const dir=hole.x<0?-1:1;
    const x=hole.heat?dir*Math.max(0,Math.min(Math.abs(hole.x),hullHalf(s,z))-.82):dir*(hullHalf(s,z)-.76);
    return {level,z,x,yaw:-dir*pi/2,action:hole.heat?'pump':'repair',hole};
  }
  if(order==='Repair'||order==='Pumps'){
    const z=len*(-.23+.038*slot);
    return {level:s.rows,z,x:side*Math.min(1.22,s.beam*.128),yaw:side*pi/2,action:'load'};
  }
  if(s.guns&&(order==='Battle'||order==='Board')&&i>=4){
    const level=1+Math.floor((i-4)/2)%s.rows;
    const count=gunCount(s,level);
    const k=(Math.floor((slot-2)/s.rows)+Math.floor(count/2))%count;
    const gun=gunStation(s,side,level,k);
    // A few after guns back onto a bulkhead. Work beside it so these
    // cannoneers can also reach the stairs when ordered to board.
    const post=freePoint(s,level,gun.x,gun.z)||gun;
    return {level,gun,z:post.z,x:post.x,yaw:-side*pi/2,action:'load'};
  }
  if(i===2&&(order==='Battle'||order==='Board'))return {level:0,x:0,z:len*.31+.5,yaw:0,action:'helm',post:'helm'}
  if(i===3&&(order==='Battle'||order==='Board'))return {level:0,x:Math.min(1.7,s.beam*.24),z:len*.392,yaw:-.34,action:'idle',post:'officer'}
  const marksman=i<2&&(order==='Battle'||order==='Board');
  const z=len*(marksman?-.139:-.337+.666*((slot*7)%10)/9);
  return {level:0,x:side*(hullHalf(s,z)-1.39),z,yaw:-side*pi/2,action:marksman?'musket':order==='Sail'?'sail':'idle'};
}

// Assigned pairs operate the bilge pumps on the lowest deck. Carpenters
// first spread one to each breach, then send a second and third helper.
// Surplus carpenters work on fittings instead of becoming extra pump hands.
function damageStation(s,duty,index,holes,taken,site){
  let target;
  if(duty==='pumps'){
    target=station(s,index,'Pumps',[]);
    target.action='pump';
  }else if(index<3*holes.length){
    // The automatic repair watch leaves every third worker on the pump.
    // Explicit assignments already account for the pump crew separately.
    target=station(s,index+Math.floor(index/2),'Repair',holes);
  }else if(site&&index<2){
    const side=site.side,offset=index?.52:-.52;
    target={x:site.x+(side?-side*.91:offset),z:site.z+(side?offset:-.91),
      level:site.level,yaw:side?-side*pi/2:pi,action:'repair'};
  }else{
    const slot=index-3*holes.length,side=slot%2?1:-1;
    const level=s.parts?.pumps>0?s.rows:1;
    const z=s.length*(.145-.043*Math.floor(slot/2));
    target={x:side*(hullHalf(s,z)-1.22),z,level,yaw:-side*pi/2,action:'repair'};
  }
  // A gun carriage can force two nearby impact offsets into the same
  // gap. Give each helper enough elbow room to swing the mallet.
  let anchor=freePoint(s,target.level,target.x,target.z);
  const open=p=>taken.every(t=>t.level!==target.level||Math.hypot(p.x-t.x,p.z-t.z)>.62);
  if(anchor&&!open(anchor)){
    const center=anchor;
    outer:for(let ring=1;ring<5;ring++){
      for(let i=0;i<16;i++){
        const a=i*pi/8,p={x:center.x+.68*ring*sin(a),z:center.z+.68*ring*cos(a)};
        if(open(p)&&clearLine(s,target.level,p,p)){anchor=p;break outer;}
      }
    }
  }
  return {...target,...anchor,duty,index};
}

// Large parties share the available animated slots. Keep at least one
// visible hand on both tasks when there are two or more hands to show.
function represented(duties,available){
  const {repair,pumps}=duties,total=repair+pumps;
  const shown=Math.min(available,total);
  if(!shown)return {repair:0,pumps:0};
  if(shown===total)return duties;
  const min=repair&&shown>1?1:0,max=shown-(pumps&&shown>1?1:0);
  const visible=T.MathUtils.clamp(Math.round(shown*repair/total),min,max);
  return {repair:visible,pumps:shown-visible};
}

// The firing watch changes sides through clear lanes rather than clipping
// masts or the companionway. All examples of a hull share these coordinates,
// including low-detail instanced silhouettes and individual boarding actors.
const lines=new Map();
export function firingLine(s){
  const n=musketLimit(s),key=s.kind+':'+n;
  if(lines.has(key))return lines.get(key);
  // A damaged ship can be the first of its class to load. Reserve space
  // for every fitting so repairs never rebuild a crate under the line.
  const intact=s.sceneryDamage?{...s,sceneryDamage:null}:s;
  const blocks=solids(intact),seats=[];
  const operators=(intact.topGuns||[]).filter(g=>g.defence||g.type==='heavy'&&s.beam>=12);
  // Ordinary watchmen work farther inboard. Reserve each pivot operator's
  // normal standing room even on the mirrored rail, so the line can turn.
  for(let i=Math.ceil(-.425*s.length*40);i<=.435*s.length*40;i++){
    const z=i/40;
    if(blocks.some(b=>Math.abs(z-b.z)<b.d*.5+.305))continue;
    const x=hullHalf(s,z)-.67;
    if(x<.79||operators.some(g=>Math.hypot(g.x+.94*sin(g.base)-Math.sign(g.x)*x,g.z+.94*cos(g.base)-z)<.80))continue;
    seats.push({x,z});
  }
  let spots;
  for(const spacing of [1.12,1,.91,.84,.76,.69]){
    spots=[];
    for(const p of seats){
      if(spots.length&&p.z-spots.at(-1).z<spacing)continue;
      spots.push(p);
    }
    if(spots.length>=n)break;
  }
  // Evenly spread the first detachments, filling the largest remaining gap
  // on each subsequent hire. Do not move a veteran when a new hand joins.
  const all=Array.from({length:n},(_,i)=>spots[Math.floor((i+.5)*spots.length/n)]);
  const stations=[],queue=[[0,n]];
  while(queue.length){
    const [first,last]=queue.shift(),i=(first+last)>>1;
    stations.push(Object.freeze(all[i]));
    if(i>first)queue.push([first,i]);
    if(i+1<last)queue.push([i+1,last]);
  }
  lines.set(key,Object.freeze(stations));
  return stations;
}
const ordinarySlots=20;
// Transfer every defending marksman from the rail into boarding combat.
export function defendingMarks(s){
  if(!s.musketeers)return [];
  const line=onDuty.get(s)?.line, spots=firingLine(s);
  const live=line?[...line].filter(([,m])=>m.actor.visible):[];
  // A nearby ship may have had only the first few actors animated. Fill
  // unrendered posts without assigning the same survivor's lane twice.
  const used=new Set(live.map(([index])=>index));
  let next=ordinarySlots;
  return Array.from({length:s.musketeers},(_,i)=>{
    while(used.has(next))next++;
    const [index,m]=live[i]||[next++,null];
    const side=s.watchSide||(index%2?1:-1);
    const spot=spots[index-ordinarySlots]||spots[i%spots.length];
    const {x,y,z}=m?.actor.position||{x:side*spot.x,y:s.deck,z:spot.z};
    return {id:'marks:'+index,index,berth:i,role:roleAt(s,'musketeers',i),grade:gradeAt(s,'musketeers',i),x,y,z,a:m?.actor.rotation.y??-side*pi/2,level:0};
  });
}
export function restoreMarks(s,members){
  const w=onDuty.get(s),line=w?.line;
  if(w)w.sample++;
  for(const u of members){
    if(!u.specialist||u.origin&&u.origin!==s)continue;
    const m=line?.get(u.station.index);
    if(!m)continue;
    m.actor.visible=u.hp>0;
    if(m.actor.visible){
      if(u.host===s&&!m.high)m.actor.position.set(u.x,s.deck,u.z);
      else m.side=null;
    }
  }
  delete s.detachedMarks;
}
function specialists(w,s,time,dt,detail,budget,batched){
  if(s.detachedMarks){
    for(const m of w.line.values())m.actor.visible=false;
    return;
  }
  const count=detail?Math.min(s.musketeers||0,musketLimit(s),budget):0;
  if(!count&&!w.line.size)return;
  w.lanes??=firingLine(s);
  function remove(id){
    const {actor}=w.line.get(id);
    w.line.delete(id);w.crew.remove(actor);rigs.get(actor).body?.skeleton.dispose();
  }
  for(const [id,m] of w.line)if(!m.actor.visible)remove(id);
  // Trim the tail when distant detail shrinks. Keep every surviving
  // actor, reload timer and uniform in its original roster order.
  if(w.line.size>count){
    let keep=count;
    for(const id of w.line.keys())if(keep--<=0)remove(id);
  }
  for(let i=0;w.line.size<count;i++){
    const id=i+ordinarySlots;
    if(w.line.has(id))continue;
    // Build the correct uniform at spawn instead of constructing and then
    // discarding a second skinned model for every specialist.
    const roster=w.line.size;
    const grade=gradeAt(s,'musketeers',roster),role=roleAt(s,'musketeers',roster);
    const actor=watchHand(s.color,false,i,detail,batched,true,grade,role);
    actor.scale.setScalar(.93+.018*(i%5));w.crew.add(actor);
    w.line.set(id,{actor,level:0,specialist:true,grade,role});
  }
  let berth=0,nest=0;
  const gunRank={1:0,[-1]:0};
  for(const [id,m] of w.line){
    const role=roleAt(s,'musketeers',berth);
    const grade=gradeAt(s,'musketeers',berth++);
    if(grade!==m.grade||role!==m.role){
      const rig=rigs.get(m.actor);
      rig.role=m.role=role;
      rig.grade=grade;rig.dress();
      m.side=null;
      m.grade=grade;
    }
    const tending=w.repel?.until>time&&s.soldierOrder!=='hold'&&s.soldierOrder!=='stay';
    const side=s.soldierOrder==='stay'&&m.side||tending&&w.repel.side||s.watchSide||(id%2?1:-1);
    // When the captain calls for deck gunners, detach every other
    // marksman to help the battery. A loader cannot shoot a musket too.
    const gunner=s.soldierOrder==='guns'&&berth%2===1;
    const gunSlot=gunner?gunRank[side]++:-1;
    const station=role?.sniper&&!gunner?nest++:-1;
    // One rifle per intact nest. Refuse the post after the spar falls.
    const high=station>=0&&station<mastLocations(s).length&&!(s.parts?.[mastPart(s,station)]>=1);
    const cover=s.soldierOrder==='cover';
    if(m.side!==side||m.high!==high||m.cover!==cover||m.gunSlot!==gunSlot){
      m.gunner=gunner;m.gunSlot=gunSlot;
      m.high=high;m.cover=cover;
      const {x,z}=w.lanes[id-ordinarySlots];
      const gun=gunner&&s.topGuns?.filter(g=>Math.sign(g.x)===side&&g.damage<1)[gunSlot];
      const loading=gun&&freePoint(s,0,gun.x-side*1.18,gun.z);
      const at=loading|| (high?{x:side*.67,z:mastLocations(s)[station]*s.length+.27}
        :cover?{x:side*Math.max(.62,x-1.42),z}:{x:side*x,z});
      if(!m.side||high||m.actor.position.y>s.deck+.1){
        m.actor.position.set(at.x,s.deck+(high?nestHeight(s,station):0),at.z);
      }
      m.side=side;
      m.target={...at,level:0,yaw:-side*pi/2,action:gunner?'load':cover?'guard':'musket'};
      if(loading||m.wasLoading||tending&&!high){m.returning=true;m.path=null;}
      m.wasLoading=!!loading;
    }
    advance(m,s,dt,time,batched);
  }
}
const watchId=index=>'watch:'+index;
const vacant=(s,index)=>s.watchLost?.[index]&&s.watchLost[index].sent==null;
const detached=(s,index)=>s.detached?.has(watchId(index));

// Boarding takes over one numbered sailor at a time. Preserve the old place
// in the roster while that sailor is represented by an independent fighter.
export function boardingWatch(s){
  const w=onDuty.get(s),members=[];
  if(!w?.crew.parent?.visible||s.sinking)return members;
  w.people.forEach((m,index)=>{
    if(vacant(s,index)||(!detached(s,index)&&(!s.crew||!m.actor.visible)))return;
    const {x,y,z}=m.actor.position;
    members.push({id:watchId(index),index,x,y,z,level:m.level,a:m.actor.rotation.y,
      variant:index,gun:m.gun});
  });
  return members;
}
function resetMember(m){
  m.stair=null;m.target=null;m.gun=null;m.ready=false;m.cue=null;m.volley=null;
  m.returning=true;m.path=null;
}
function below(s,m){
  resetMember(m);
  m.level=1;
  m.actor.position.set(0,s.deck-2.65,s.length*.22+1.43);
  m.actor.rotation.y=0;
}
function memberSlot(w,member){
  if(!member||member.id!==watchId(member.index)||!w||vacant(w.ship,member.index))return null;
  return w?.people[member.index];
}
export function returnWatch(s,member){
  const w=onDuty.get(s),m=memberSlot(w,member);
  if(!m)return false;
  w.sample++;
  if(member.below||member.x==null||member.z==null)below(s,m);
  else{
    resetMember(m);
    m.level=member.level||0;
    m.actor.position.set(member.x,member.y??s.deck-2.65*m.level,member.z);
    m.actor.rotation.y=member.a||0;
  }
  return true;
}
export function loseWatch(s,member){
  const w=onDuty.get(s),m=memberSlot(w,member);
  if(!m)return false;
  // The fight already reduced the ship's complement on the lethal hit.
  w.sample++;
  resetMember(m);m.actor.visible=false;
  loseStation(s,member,w.time);
  return true;
}
// Rendering a squadron needs poses, not the full per-projectile hit records.
// Borrow these rows only until the next draw. Gun operators have their own
// mounts and are hidden and restored by drawFleet.
export function watchPoses(s,rows){
 const w=onDuty.get(s)
 let n=0
 if(w?.crew.visible&&w.crew.parent?.visible&&!s.sinking){
  const add=(m,index)=>{
   if(m.level||!m.actor.visible||(m.specialist?(!s.musketeers||s.detachedMarks):!s.crew||detached(s,index)))return
   const p=m.actor.position,r=rows[n]??={}
   r.x=p.x;r.y=p.y;r.z=p.z;r.index=index;r.actor=m.actor
   const age=m.volley==null?Infinity:w.time-m.volley
   const recoil=age<.38?.17*(1-age/.38):0
   const loading=age>.38&&age<watchCycle(m)
   r.lean=(loading?-.23:m.cue?-Math.max(-.3,Math.min(.3,m.cue.pitch))*.54:0)-recoil
   r.role=m.role;r.musket=m.ready;r.specialist=!!m.specialist;n++
  }
  w.people.forEach(add);w.line.forEach(add)
 }
 rows.length=n
 return rows
}
// Public callers get snapshots. The simulation can reuse rows by watch
// member across substeps, with no shared state between viewports.
export function watchTargets(s,targets=[],cache){
  targets.length=0
  const w=onDuty.get(s);
  if(!w?.crew.visible||!w.crew.parent?.visible||s.sinking)return targets;
  // Several physics steps can occur between poses. Reuse the same physical
  // stations for these steps. Boarding detachments can change mid-step, and
  // mount operators have their own watches, so sample those independently.
  const frozen=cache&&!s.detached?.size&&!s.detachedMarks
  let batch=frozen&&cache.get(w)
  const same=batch&&batch.sample===w.sample&&batch.crew===s.crew&&batch.marks===s.musketeers
  function add(m,index){
    if(!m.actor.visible||(m.specialist?(!s.musketeers||s.detachedMarks):!s.crew||detached(s,index)))return;
    const {x,y,z}=m.actor.position;
    let row=cache?.get(m)
    if(!row){row={variant:rigs.get(m.actor).variant};cache?.set(m,row)}
    else if(row.sample===w.sample&&row.volley===m.volley&&row.x===x&&row.y===y&&row.z===z&&
            row.index===index&&row.musket===m.ready&&row.gun===m.gun){
      targets.push(row);return
    }
    if(cache){row.sample=w.sample;row.volley=m.volley}
    row.x=x;row.y=y;row.z=z;row.index=index;row.actor=m.actor
    row.musket=m.ready;row.level=m.level;row.relieving=m.relieving
    row.post=m.onPost?m.target?.post:undefined
    row.duty=m.working?m.target?.duty:undefined;row.working=!!m.working
    row.specialist=!!m.specialist;row.grade=m.grade;row.role=m.role
    row.gun=m.gun
    row.reloading=m.volley!=null&&w.time-m.volley<watchCycle(m)
    targets.push(row)
  }
  if(same){
    for(const row of batch.rows)targets.push(row)
  }else{
    w.people.forEach(add);w.line.forEach(add)
    if(frozen){
      if(!batch){batch={rows:[]};cache.set(w,batch)}
      batch.sample=w.sample;batch.crew=s.crew;batch.marks=s.musketeers
      batch.rows.length=targets.length
      for(let i=0;i<targets.length;i++)batch.rows[i]=targets[i]
    }else if(cache)cache.delete(w)
  }
  if(s.gunWatch)for(const gunner of s.gunWatch)if(gunner.actor?.visible)targets.push(gunner);
  return targets;
}
const watchCycle=m=>(m.role?.load??watchReload)+.4;
function targetSlot(s,w,target){
  if(target?.specialist?s.detachedMarks:detached(s,target?.index))return null;
  const slot=target?.specialist?w?.line.get(target.index):w?.people[target?.index];
  return slot&&slot.actor===target.actor&&slot.actor.visible?slot:null;
}
export function dropWatch(s,target,time=onDuty.get(s)?.time||0){
  if(target?.mount){
    if(!target.actor.visible||!s.gunWatch?.includes(target))return false;
    const v=target.mount
    v.relief=time+18
    target.actor.visible=false;
    return true;
  }
  const w=onDuty.get(s),m=targetSlot(s,w,target);
  if(!m||!w.crew.visible)return false;
  if(m.specialist){
    const active=[...w.line.values()].filter(v=>v.actor.visible);
    const berth=active.indexOf(m);
    if(s.faction&&!s.squads?.musketeers){
      s.squads??={};
      s.squads.musketeers=Array.from({length:s.musketeers},(_,i)=>roleAt(s,'musketeers',i)?.id||null);
    }
    loseSpecialist(s,'musketeers',m.grade,berth);
  }else if(target.relieving&&s.vacancies?.[target.relieving]!=null){
    s.vacancies[target.relieving]=time+18
  }else if(!target.gun)loseStation(s,target,time);
  w.sample++;
  m.actor.visible=false;m.volley=null;m.ready=false;m.cue=null;m.target=null;
  return true;
}
// Use the open berths of the same firing line as the specialists. Do
// not teleport a lookout across a mast to get a clear shot over the rail.
export function repelWatch(s,side,time){
  const w=onDuty.get(s);
  if(!w||!side||s.soldierOrder==='stay'||s.soldierOrder==='hold')return;
  if(w.repel?.side===side&&w.repel.count===s.musketeers&&w.repel.until>=time){
    w.repel.until=time+.67;return;
  }
  const line=firingLine(s),count=s.musketeers||0;
  const open=line.slice(count).filter(Boolean);
  w.repel={side,count:s.musketeers,until:time+.67,spots:[]};
  for(let i=0;i<2&&open.length;i++){
    const m=w.people[i];
    if(!m||m.target?.action!=='musket')continue;
    const z=m.actor.position.z;
    open.sort((a,b)=>Math.abs(a.z-z)-Math.abs(b.z-z));
    const spot=open.shift();
    w.repel.spots[i]={x:side*spot.x,z:spot.z,action:'musket',level:0,yaw:-side*pi/2};
  }
}
export function aimWatch(s,target,action='aim',pitch=0,yaw=target?.actor.rotation.y,tracking=false){
  const w=onDuty.get(s),m=targetSlot(s,w,target);
  if(!m?.ready||!w.crew.visible||m.volley!=null&&w.time-m.volley<watchCycle(m))return false;
  m.cue={pitch,yaw,until:w.time+.42};
  if(action==='fire'||m.volley!=null)w.sample++;
  m.volley=action==='fire'?w.time:null;
  m.actor.rotation.y=yaw;
  if(tracking&&w.batched&&action==='aim')trackStock(m.actor,w.time,action);
  else pose(m.actor,w.time,0,action,0,pitch);
  return true;
}
function advance(m,s,dt,time,batched=false){
  const {actor}=m,p=actor.position;
  const target=m.rail||m.target;
  m.onPost=false;m.ready=false;m.gun=null;
  const hatch=s.length*.22,changing=m.level!==target.level;
  const dir=Math.sign(target.level-m.level);
  if(m.stair){
    // Complete the current flight even if an order changes halfway down.
    const climb=m.stair;
    climb.progress=Math.min(1,climb.progress+dt*1.2);
    p.y=s.deck-2.65*(m.level+climb.dir*climb.progress);
    p.z=hatch+climb.dir*(2*climb.progress-1)*1.43;
    actor.rotation.y=climb.dir===1?pi:0;
    if(climb.progress===1){m.level+=climb.dir;m.stair=null;m.path=null;}
    if(!batched)pose(actor,time,1);return false;
  }
  const goal=changing?landing(s,dir):target;
  if(m.returning&&!m.path)m.path=pathTo(s,m.level,p,goal)||[];
  const next=m.path?.[0]||goal;
  const dx=next.x-p.x,dz=next.z-p.z,d=Math.sqrt(dx*dx+dz*dz);
  let moving=false,yaw=actor.rotation.y;
  if(d>.02){
    const k=Math.min(1,dt*(target.hole?5.1:3.5)/d);
    p.x+=dx*k;p.z+=dz*k;
    if(k===1&&m.path?.length)m.path.shift();
    yaw=Math.atan2(-dx,-dz);moving=true;
  }else if(m.path?.length>1){
    m.path.shift();moving=true;
  }else if(changing){
    m.stair={dir,progress:0};moving=true;
  }else{
    m.returning=false;m.path=null;yaw=target.yaw;
  }
  m.onPost=!moving;
  m.ready=!moving&&target.action==='musket';
  if(!moving&&target.gun)m.gun=target.gun;
  let action=moving&&(!m.specialist||m.gunner)?'idle':target.action,phase=0,pitch=0;
  if(m.ready&&m.cue){
    const age=m.volley==null?Infinity:time-m.volley;
    const cycle=watchCycle(m);
    if(age<cycle||time<m.cue.until){
      yaw=m.cue.yaw;pitch=m.cue.pitch;
      action=age<.4?'fire':age<cycle?'reload':'aim';
      phase=age<.4?age/.4:age<cycle?(age-.4)/(cycle-.4):0;
    }else{m.cue=null;m.volley=null}
  }
  if(actor.rotation.y!==yaw)actor.rotation.y=yaw
  if(!moving&&target.gun){
    const status=s.batteries?.[target.gun.id]
    action='swab'
    m.kick=Math.max(0,1-(time-(status?.fired??-1))/.5)
    m.loading=status?.ready>time?1:0
  }
  if(s.stumbleUntil>time){
    action='hurt';phase=1-Math.min(1,(s.stumbleUntil-time)/.8);
    m.ready=false;
  }
  // Stagger idle ranks instead of solving four joints for every rifle
  // on every render. Movement, aiming and firing still animate immediately.
  const cue=s.impactCue
  m.flinch=0
  if(cue&&time-cue.t<1){
    const distance=Math.hypot(cue.x-p.x,cue.y-p.y-1,cue.z-p.z)
    const t=time-cue.t-.019*distance
    if(t>0&&t<.78){
      m.flinch=Math.max(0,1-distance/(4+cue.scale*2.25))*Math.min(1,t*13)*(1-t/.78)**2
      m.shockSide=Math.sign((cue.x-p.x)*cos(actor.rotation.y)-(cue.z-p.z)*sin(actor.rotation.y))
    }
  }
  const idle=!batched&&m.ready&&!m.cue&&!m.flinch&&action==='musket'&&!actor.children[0]?.castShadow;
  // The distant watch has its own animated draw. Let the trigger solve
  // its true muzzle pose, and catch up immediately when an eye zooms in.
  if(batched){
    if(action==='musket'||action==='aim'||action==='fire'||action==='reload')trackStock(actor,time,action,phase)
  }else if(!idle||!m.wasIdle||time>=m.nextIdle){
    if(action==='helm')m.turn=(s.bank||0)*2
    pose(actor,time,+moving,action,phase,pitch,m);
    if(idle)m.nextIdle=time+.034+.004*(rigs.get(actor).variant%5);
  }
  m.wasIdle=idle&&!batched;
  return !moving&&target.hole;
}

// Keep the watch on the ship. New orders redirect the same sailors, never
// teleporting a gunner through the floor at the instant a hole appears.
export function deckCrew(group,s,time,dt,detail,budget=Infinity,batched=false){
  let watch=watches.get(group);
  if(!watch){
    const crew=new DeckWatch();crew.name='Deck watch';group.add(crew);
    group.userData.watchNode=crew;
    watches.set(group,watch={crew,ship:s,people:[],line:new Map(),holes:[]});
  }
  const previous=onDuty.get(s);
  onDuty.set(s,watch);watch.time=time;watch.batched=batched;
  watch.sample=(watch.sample||0)+1
  if(s.watchLost)relieveWatch(s,time);
  const duties=dutyCounts(s);
  const order=duties.split&&(s.order==='Repair'||s.order==='Pumps')?'Battle':s.order||'Battle';
  // Bucket hands use the same walkable stations and arrival accounting as
  // carpenters. The order here also governs allocation in damageControl.
  const holes=(s.holes||[]).filter(h=>!h.patched);
  if(s.fires?.length)holes.unshift(...s.fires);
  for(const h of holes){
    if(h.workers===undefined)Object.defineProperty(h,'workers',{value:0,writable:true,configurable:true});
    else h.workers=0;
  }
  const people=watch.people;
  // Never drop a committed boarding actor because a distant watch used up
  // the animation budget. Other ships spend the remaining slots in order.
  budget=s.detached?.size?Infinity:Math.max(0,Math.floor(budget));
  const capacity=Math.min(budget,detail===2?watchSize(s):detail===1?4:0);
  const staging=!!s.detached?.size;
  let count=0,spares=s.crew;
  for(;spares>0&&count<capacity;count++)if(!s.watchLost?.[count]||s.watchLost[count].sent!=null)spares--;
  // Combat applies casualties immediately. Keep those slots until the party
  // returns, so a change in headcount cannot retire a different living actor.
  if(staging)count=previous?.people.length||stagedCount.get(s)||count
  if(!previous||!staging)stagedCount.delete(s)
  const defending=!!s.detachedMarks;
  const timber=!holes.length&&(duties.repair||order==='Repair')&&nextSection(s);
  const site=timber?scenery(s).find(v=>v.id===timber):null;
  const changed=watch.order!==order||watch.site!==site||watch.defending!==defending||holes.length!==watch.holes.length||holes.some((h,i)=>h!==watch.holes[i]);
  watch.site=site;
  watch.order=order;watch.holes=holes;watch.defending=defending;
  while(people.length>count){
    const {actor}=people.pop();watch.crew.remove(actor);rigs.get(actor).body?.skeleton.dispose();
  }
  let hands=0,available=0;
  for(let i=0;i<count;i++){
    let m=people[i];
    if(!m){
      const actor=watchHand(s.color,i===2||i===3,i,detail,batched);
      actor.scale.setScalar(.916+.024*(i%5));watch.crew.add(actor);
      const t=station(s,i,'Battle',[]);
      actor.position.set(t.x,s.deck-2.65*t.level,t.z);
      people.push(m={actor,level:t.level});
    }
    const loss=s.watchLost?.[i],out=loss&&loss.sent==null;
    if(loss&&loss.sent!=null&&m.relief!==loss.sent){
      m.relief=loss.sent;below(s,m);
    }
    const away=detached(s,i);
    m.actor.visible=!out&&!away;
    if(away)m.target=null;
    if(m.actor.visible)available++;
  }
  const assigned=site&&order==='Repair'?{repair:Math.min(available,2),pumps:0}:duties;
  const shown=represented(assigned,available),taken=shown.repair||shown.pumps?[]:null;
  // If work is topside, call the lookouts already on that side. Taking
  // gunners from two decks below can leave the entire job out of sight.
  const swap=[];
  if(site&&!site.level&&shown.repair){
    const candidates=[]
    let slot=available
    for(const m of people){
      if(!m.actor.visible)continue
      --slot
      if(m.level||m.stair||slot<2)continue
      const p=m.actor.position
      const score=Math.hypot(site.x-p.x,site.z-p.z)+(m.target?.post?4:0)
      candidates.push({slot,score})
    }
    candidates.sort((a,b)=>a.score-b.score||a.slot-b.slot)
    // Keep the same pair once called, even as other hands pass on the way below.
    if(changed||!watch.called||watch.called.length!==Math.min(2,shown.repair)){
      watch.called=candidates.slice(0,Math.min(2,shown.repair)).map(v=>v.slot)
    }
    for(const k of watch.called)if(k<available)swap.push(k)
  }else watch.called=null
  const reassigned=watch.repair!==shown.repair||watch.pumps!==shown.pumps;
  watch.repair=shown.repair;watch.pumps=shown.pumps;
  for(let i=0;i<count;i++){
    const m=people[i];
    if(!m.actor.visible)continue;
    // Pull the lower-deck gunners first. Keep the two rail lookouts
    // working until the entire visible watch has other assignments.
    const original=--available;
    const slot=swap[original]??(swap.includes(original)?swap.indexOf(original):original);
    const duty=slot<shown.repair?'repair':slot<shown.repair+shown.pumps?'pumps':undefined;
    const index=duty==='pumps'?slot-shown.repair:slot;
    if(changed||reassigned||!m.target||m.target.duty!==duty||duty&&m.target.index!==index){
      m.path=null;
      if(duty||m.target?.duty)m.returning=true;
      m.target=duty?damageStation(s,duty,index,holes,taken,site):station(s,i,order,holes);
      // Only combatants stay on the weather deck while being boarded.
      // A spare watch must not keep firing from an unmarked, passive actor.
      if(defending&&!m.target.level)m.target=station(s,i,'Pumps',[]);
      rigs.get(m.actor).armed=order==='Board'&&!m.target.level;
    }
    if(duty)taken.push(m.target);
    if(m.relieving&&m.relieving===m.target.gun?.id&&s.vacancies?.[m.relieving]==null){
      // Consume the end of the path even if the camera skipped the last
      // few frames. The simulation has already put this hand on the gun.
      m.actor.position.set(m.target.x,s.deck-2.65*m.target.level,m.target.z)
      m.level=m.target.level;m.path=null;m.returning=false
    }
    m.relieving=null
    if(m.target.gun&&!gunManned(s,m.target.gun)){
      const id=m.target.gun.id,until=s.vacancies?.[id]
      m.gun=null;m.ready=false;m.onPost=false;m.working=false
      m.actor.visible=until!=null&&s.crew>=Math.ceil(classes[s.kind].crew*.67)&&
        approachGun(m.actor,s,m.target.level,m.target,until,time)
      if(m.actor.visible){
        m.level=m.target.level;m.relieving=id
        if(!batched)pose(m.actor,time,1,'idle',0,0,m)
      }
      continue;
    }
    if(i<2){
      const next=watch.repel?.until>time&&m.target.action==='musket'&&s.soldierOrder!=='hold'
        ?watch.repel.spots[i]:undefined;
      if(next!==m.rail){m.rail=next;m.path=null;m.returning=true;m.cue=null}
    }
    const h=advance(m,s,dt,time,batched);
    m.working=!!duty&&m.level===m.target.level&&!m.stair&&
      Math.hypot(m.actor.position.x-m.target.x,m.actor.position.z-m.target.z)<.025;
    if(h){
      hands++;h.workers++;
      // The same arrival represents otherwise unseen carpenters. The
      // animation budget must not silently reduce the repair allocation.
      if(duty==='repair')for(let n=index+shown.repair;n<Math.min(duties.repair,3*holes.length);n+=shown.repair){
        holes[n%holes.length].workers++;hands++;
      }
    }
  }
  specialists(watch,s,time,dt,detail,Math.max(0,budget-count),batched);
  return hands;
}
