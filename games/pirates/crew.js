/* Crown of the Tides — articulated sailors. One skinned draw per sailor.
   Coordinates are ship-local. All orders use the same hatch as the captain. */
import * as T from '../stonefall/three.module.js';
import {cutlassPose,cutStart,cutEnd,cuts} from './cutlass.js';
import {crewProfile} from './opposition.js';
import {breachDeck} from './voyage.js';
import {gradeAt,loseSpecialist} from './volunteers.js';
import {hullHalf} from './ship.js';
import {solids,freePoint,pathTo,landing} from './traversal.js';
import {gunCount,gunStation,gunManned,musketLimit} from './stations.js';

const pi = Math.PI, tau = 2*pi, sin = Math.sin, cos = Math.cos;
const rigs = new WeakMap(), watches = new WeakMap(), uniforms = new Map();
const onDuty=new WeakMap(), losses=new WeakMap();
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
  [5,0,0,0], [5,0,0,0], [5,0,0,0],
  // Stock in chest space, muzzle, rammer and paper cartridge.
  [1,0,0,0], [16,0,0,-1.435], [16,0,0,0], [8,0,0,0]
];
const origins=joints.map(([,x,y,z])=>new T.Vector3(x,y,z));
for(let i=1;i<origins.length;i++) origins[i].add(origins[joints[i][0]]);

// Bake the whole outfit into a single indexed buffer, including the accessories.
// Rigid weights keep edges crisp on the tricorn, cuffs, belts and weapons.
function outfit(color,cap,v,light,specialist,grade){
  const key=[color,cap,v,light,specialist,grade].join('/');
  if(uniforms.has(key))return uniforms.get(key);
  const pos=[],rgb=[],ib=[],bones=[],weights=[];
  const skin=colors[v],headHair=hair[v],navy=0x182839,red=0xAD3427;
  const scarf=cap?red:color,shirt=[0xE8D9B5,0x99B7B6,0xDECAA6,0xD5DAD0,0xCCAF8C,0xB4C2CA][v];
  const jacket=cap||specialist?navy:v%2?tint(color,.61):shirt;
  const sides=light?6:10;
  function vertex(b,x,y,z,c,lum=1){
    const center=origins[b],col=new T.Color(c);
    pos.push(x+center.x,y+center.y,z+center.z);
    rgb.push(col.r*lum,col.g*lum,col.b*lum);bones.push(b,0,0,0);weights.push(1,0,0,0);
  }
  function loft(b,c,rings,n=sides,warp=null,open=false){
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
    if(open)return;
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
  const veteran=grade>1,elite=grade>=3;
  const coat=cap||specialist||veteran,tailored=coat||v%2;
  const piping=cap||elite?gold:veteran?cream:scarf;
  const wool=coat?navy:jacket;
  const oxblood=0x6C3526,gunmetal=0x272C38,brass=0xc18b43;
  const pants=cap?0x51434A:[0x324257,0x5C514B,0x6B4B38,0x333346,0x404755,0x34445A][v];

  // Paired edge loops follow the curved surface under a seam or strap.
  function ribbon(b,c,rows){
    const first=pos.length/3;
    for(let i=0;i<rows.length;i++){
      const [x,y,z,w,dy=0,dz=0,lum=1]=rows[i];
      vertex(b,x-w,y-dy,z-dz,c,lum*.84);
      vertex(b,x+w,y+dy,z+dz,c,lum);
      const k=first+i*2;
      if(i)ib.push(k-2,k,k-1,k-1,k,k+1);
    }
  }
  // The fitted seat closes the waist when twisting into a cut. Raised
  // boot tops and trouser folds overlap at the articulated knee.
  loft(0,pants,[[-.094,.127,.092,0,.016,.73],[-.048,.189,.109,0,.012],[.068,.197,.132]]);
  for(const i of [9,11]){
    const dir=i===9?-1:1,b=i+1;
    loft(i,pants,[[-.457,.063,.069,0,0,.56],[-.411,.081,.086,0,-.015],
      [-.354,.088,.09,0,-.01,.78],[-.29,.096,.108],[-.14,.112,.123],[.019,.106,.12]]);
    loft(b,leather,[[-.42,.069,.09,0,-.027,.74],[-.353,.071,.075],[-.303,.066,.07,0,.006,.58],
      [-.186,.082,.083,0,.014],[-.115,.09,.088,0,.006],[-.048,.079,.081],[.022,.069]]);
    loft(b,cap?oxblood:leather,[[-.139,.095,.096,0,.012,.72],[-.085,.094,.095,0,.005],
      [-.057,.103,.104,0,.001]]);
    loft(b,0x392622,[[-.463,.082,.149,0,-.054,.55],[-.421,.082,.148,0,-.056],
      [-.398,.081,.139,0,-.052],[-.355,.072,.077,0,-.007]]);
    band(b,dark,-.458,.028,.086,.154,0,-.055);
    if(!light){
      band(i,tint(pants,.84),-.322,.023,.103,.106,0,-.01);
      band(b,0x875030,-.336,.037,.078,.081);
      box(b,brass,.061*dir,-.336,-.051,.033,.031,.017);
      if(coat){
        band(b,brass,-.062,.011,.103,.1,0,.006);
        box(b,leather,.075*dir,-.203,.012,.016,.197,.03,-dir*.072);
      }
    }
  }
  // A split officer's coat opens over the legs. Each skirt follows the
  // thigh below its waist seam so walking cannot pierce a rigid cone.
  if(cap||elite)for(const dir of [-1,1]){
    const leg=dir<0?9:11;
    const length=cap?.258:.22;
    function panel(c,height,trim){
      const first=pos.length/3,sections=light?5:9;
      for(let j=0;j<=sections;j++){
        const a=j/sections*2.96+.2;
        const drape=.65-.29*cos(a);
        for(const top of [0,1]){
          const depth=top&&!trim?-.058:height*drape-(top?.016:0);
          const offset=top&&!trim?.004:depth*.055;
          const x=dir*(.053+.175*sin(a)+offset),y=-depth,z=-.155*cos(a)+.01+offset;
          const w=Math.max(0,Math.min(1,(depth+.045)*3.8));
          vertex(0,x,y,z,c,(top?1:.77)*(.92+.08*cos(a*6)));
          bones[bones.length-3]=leg;
          weights[weights.length-4]=1-w;
          weights[weights.length-3]=w;
        }
        const k=first+j*2;
        if(j)ib.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
    panel(wool,length,false);
    if(!light)panel(brass,length+.007,true);
  }

  // Linen undershirt, then fitted waistcoat and an inset placket.
  const chest=[[-.066,.198,.14,0,.002,.66],[.072,.174,.118],
    [.183,.182,.124],[.32,.221,.147],[.4,.233,.133],[.458,.227,.112],[.505,.108,.089]];
  loft(1,wool,chest);
  loft(1,skin,[[.44,.097,.083],[.5,.068,.068],[.609,.062,.065,0,-.004]]);
  // Interpolate the actual chest profile for the lapel edges and baldric.
  function surface(x,y,offset=0,back=false){
    let k=1;
    while(k+1<chest.length&&chest[k][0]<y)k++;
    const [a,w,d]=chest[k-1],[b,W,D]=chest[k],u=T.MathUtils.clamp((y-a)/(b-a),0,1);
    const z=(d+(D-d)*u)*Math.sqrt(Math.max(.07,1-(x/(w+(W-w)*u))**2));
    return (back?1:-1)*(z+offset);
  }
  function seam(c,rows,depth=0,back=false){
    ribbon(1,c,rows.map(([x,y,w,lum=1])=>{
      const a=surface(x-w,y,depth,back),b=surface(x+w,y,depth,back);
      return [x,y,(a+b)/2,w,0,(b-a)/2,lum];
    }));
  }
  seam(cream,[[0,.148,.014],[0,.303,.041],[0,.411,.078],[0,.459,.092],[0,.496,.061]],.012);
  for(const dir of [-1,1]){
    const lapel=tailored?[[.033,.094,.009],[.058,.25,.018],[.096,.371,.026],
      [.13,.427,.039],[.097,.44,.024],[.089,.489,.029]]:[[.049,.346,.006],[.1,.438,.044],[.082,.486,.035]];
    seam(tailored?scarf:cream,lapel.map(([x,y,w])=>[x*dir,y,w]),.02);
    if(!light&&tailored){
      seam(piping,lapel.map(([x,y,w])=>[(x+w-.003)*dir,y,.004]),.022);
      for(let k=0;k<5;k++){
        const x=dir*(.036+k*.012),y=.14+k*.056;
        band(1,brass,y,.018,.01,.009,x,surface(x,y,.023),6);
      }
    }
  }
  // Knot at the throat and a pleated linen stock.
  band(1,cap?cream:scarf,.491,.052,.104,.097);
  if(coat){
    loft(1,cream,[[.304,.046,.019,0,-.15],[.332,.03,.021,0,-.151,.68],
      [.372,.051,.018,0,-.147],[.426,.02,.022,0,-.144],[.467,.057,.039,0,-.111]],7);
    band(1,cream,.464,.035,.046,.025,0,-.12,8);
  }
  // A coloured wrap, worn belt, buckle and rear waist ties.
  band(1,scarf,.067,.093,.203,.143);
  band(1,tint(scarf,.66),.058,.013,.207,.147);
  band(1,leather,.006,.066,.216,.152);
  box(1,brass,0,.006,-.154,.09,.061,.02);
  box(1,leather,0,.006,-.166,.059,.032,.01);
  if(!light){
    box(1,gold,.016,.007,-.174,.041,.007,.006);
    band(1,0x331f1b,-.018,.013,.217,.153);
    box(1,scarf,-.175,.074,.077,.066,.071,.073,.14);
    for(const dir of [-1,1])ribbon(0,dir<0?scarf:tint(scarf,.79),[
      [-.223+dir*.03,dir*.043-.037,.127,.026,.013],
      [-.229,.064,.117,.025],[-.171,.147,.101,.027]]);
  }
  for(const dir of specialist?[-1,1]:[1]){
    const strap=specialist?cream:leather;
    const rows=[[.143,.046,.035],[.104,.111,.034],[.028,.229,.033],[-.03,.32,.031],
      [-.083,.394,.032],[-.137,.46,.032],[-.142,.483,.03]].map(([x,y,w])=>[x*dir,y,w]);
    for(const back of [false,true])seam(strap,rows,back?.013:.039+(dir===-1?.005:0),back);
    box(1,strap,-.142*dir,.472,-.008,.068,.025,.18);
    if(!light){
      const y=dir<0?.344:.358,x=-dir*(y-.27)*.69;
      box(1,brass,x,y,surface(x,y,.039),.078,.049,.018,dir*.54);
      box(1,strap,x,y,surface(x,y,.05),.056,.023,.012,dir*.54);
    }
  }
  // A cartridge box and brass catch distinguish the firing line.
  if(specialist)box(1,gold,0,.266,-.192,.07,.052,.016,.785);
  if(specialist||!light){
    const x=specialist?-.152:.163;
    box(1,leather,x,.013,-.122,.121,.121,.086);
    box(1,oxblood,x,.039,-.16,.128,.062,.031);
    box(1,brass,x,.026,-.179,.023,.022,.008);
  }
  if(coat&&!light){
    // Visible from the helm as well as on the enemy deck.
    box(1,leather,.03,.014,.155,.192,.126,.082,.085);
    box(1,oxblood,.03,.037,.192,.197,.066,.027,.085);
    for(const dir of [-1,1])box(1,brass,.03+dir*.064,.016,.209,.02,.02,.009);
    for(const dir of [-1,1])seam(tint(wool,1.8),[
      [.074*dir,.126,.005],[.104*dir,.248,.004],[.125*dir,.354,.006],[.166*dir,.438,.005]],.005,true);
  }
  // Dropped sleeve heads roll over the upper-arm joint. Tapered cuffs
  // meet the heel of the palm even when the wrist turns to parry.
  for(const b of [3,6]){
    const dir=b===3?-1:1,glove=cap||elite;
    loft(b,coat?wool:shirt,[[-.338,.062],[-.253,.076],[-.221,.084,.082,0,0,.77],
      [-.133,.078],[-.075,.092],[.009,.085],[.05,.058],[.066,.026]]);
    if(!coat){
      band(b,cream,-.241,.073,.087);
      band(b,tint(shirt,.68),-.217,.011,.088);
    }
    if(veteran){
      band(b,scarf,-.126,.106,.089);
      band(b,piping,-.104,.021,.093);
      if(elite)band(b,gold,-.147,.021,.094);
    }
    if(cap||elite){
      loft(b,brass,[[-.024,.105,.102],[.003,.117,.106],[.046,.11,.096],[.074,.077,.067]]);
      band(b,gold,.022,.016,.119,.109);
      if(!light)for(let k=-2;k<=2;k++)band(b,brass,-.025,.074,.013,.013,dir*.088*cos(k*.356),.089*sin(k*.356),5);
    }
    loft(b+1,coat?wool:skin,[[-.315,.038],[-.265,.043],[-.199,.049],[-.089,.07],
      [-.027,.068],[.017,.058],[.052,.032]]);
    const cuff=coat?scarf:leather;
    loft(b+1,cuff,[[-.264,.056],[-.239,.059],[-.169,.067],[-.158,.071]]);
    band(b+1,coat?piping:oxblood,-.171,.016,.072);
    if(coat)band(b+1,cream,-.266,.026,.05);
    if(!light)box(b+1,brass,dir*.061,-.211,-.01,.012,.03,.021);
    const hand=glove?leather:skin;
    loft(b+2,hand,[[-.056,.033,.039],[-.028,.045,.051],[.035,.043,.05],[.066,.03,.035]]);
    if(!light){
      // Four fingers fold over the shaft, with a thumb across the index.
      for(let n=0;n<4;n++){
        const y=n*.024-.043;
        loft(b+2,tint(hand,.84+n*.044),[[y-.011,.025,.019,-dir*.011,-.038,.68],
          [y,.043,.027,-dir*.007,-.034],[y+.011,.034,.021,-dir*.009,-.034]],6);
      }
      box(b+2,hand,-dir*.04,.016,-.017,.026,.061,.034,-dir*.36,.61);
    }
  }
  // Sculpted jaw, cheek and brow planes. The eyes follow the slope of
  // the face and sit behind a projecting brow.
  const n=light?8:14,beard=cap||v===1||v===5,moustache=beard||v===3;
  const jaw=[.079,.086,.074,.087,.07,.08][v];
  const shadow=tint(skin,.53),flush=tint(skin,.82);
  loft(2,skin,[[.002,.043,.056,0,-.049,.67],[.025,jaw,.084,0,-.027,.9],
    [.066,.091,.101,0,-.011],[.099,.098,.107,0,-.006,1.04],
    [.123,.097,.107,0,-.002,.86],[.145,.1,.112,0,-.002],
    [.187,.102,.116,0,0],[.229,.088,.102],[.251,.044,.056]],n);
  loft(2,headHair,[[.022,.071,.039,0,.069],[.069,.105,.086,0,.038],
    [.133,.111,.105,0,.027],[.2,.11,.115,0,.017],[.243,.066,.072,0,.011],[.257,.027]],n);
  for(const i of [-1,1]){
    loft(2,skin,[[.076,.012,.016,i*.099,-.002],[.111,.018,.02,i*.102,0],[.132,.013,.014,i*.106,.003]],6);
    const x=.037*i,eye=.119;
    if(!light){
      band(2,shadow,.106,.029,.009,.013,i*.109,-.009,6);
      ribbon(2,shadow,[[x,.096,-.106,.006,0,.004*i],[x,.112,-.107,.023,.002*i,.008*i],
        [x,.128,-.108,.022,.003*i,.008*i],[x,.137,-.108,.009,.003*i,.004*i]]);
      loft(2,0xF3DAB8,[[eye-.008,.011,.004,x,-.106],[eye,.02,.007,x,-.106],
        [eye+.007,.014,.004,x,-.106]],7,(a,y,z)=>[a,y+a*i*.08,z+i*a*.36]);
      band(2,headHair,eye,.016,.009,.005,x,-.111,8);
      box(2,dark,x,eye+.001,-.115,.01,.013,.005);
      box(2,0xFFF8DF,x-.002,eye+.004,-.118,.004,.005,.002);
      ribbon(2,headHair,[[.014*i,.132,-.117,.004,.006*i],[.045*i,.141,-.109,.004,.007*i,.002*i],[.069*i,.137,-.09,.003,.002*i,.002*i]]);
      // Tapered locks frame the ears and bind at the nape.
      loft(2,headHair,[[beard?.036:.073,.006,.013,.085*i,-.053],[.119,.012,.027,.091*i,-.039],
        [.18,.019,.044,.087*i,-.034],[.208,.02,.041,.08*i,-.021]],6);
      if(i===-1){
        band(2,gold,.07,.032,.009,.009,i*.11,-.007,6);
        band(2,brass,.057,.009,.012,.012,i*.11,-.008,6);
      }
    }else{
      box(2,dark,x,eye,-.106,.024,.014,.009);
      box(2,headHair,x,.139,-.107,.045,.01,.011,i*.15);
    }
  }
  loft(2,flush,[[.075,.011,.011,0,-.117,.75],[.084,.018,.019,0,-.121],
    [.092,.014,.018,0,-.123],[.134,.009,.012,0,-.11],[.143,.011,.009,0,-.106]],7);
  if(!light)for(const i of [-1,1])band(2,shadow,.081,.007,.005,.006,.013*i,-.127,6);
  if(beard){
    const drop=cap?.044:v===5?.021:.013;
    loft(2,headHair,[[-drop,.025,.032,0,-.078,.62],[.006,.059,.056,0,-.063,.77],
      [.033,.08,.069,0,-.053],[.058,.087,.053,0,-.06]],
      n,(x,y,z,a,k)=>[x,y+(k/3)*.013*(1-cos(a)),z]);
    if(!light)for(const i of [-1,0,1]){
      loft(2,tint(headHair,1.43),[[-drop+.007,.008,.006,.011*i,-.104],
        [.017,.019,.013,.028*i,-.105],[.033,.017,.008,.03*i,-.109]],6);
    }
  }
  ribbon(2,0x622E29,[[-.032,.049,-.109,.003,.001],[-.013,.049,-.116,.003,.004],
    [0,.048,-.118,.003,.003],[.013,.049,-.116,.003,.004],[.032,.05,-.109,.003,.001]]);
  if(moustache)for(const i of [-1,1]){
    ribbon(2,headHair,[[.002*i,.067,-.124,.003,.008],[.017*i,.066,-.126,.004,.011],
      [.035*i,.058,-.119,.003,.009],[.06*i,.048,-.104,.003,.006],[.071*i,.055,-.089,.001,.002]]);
  }
  if(!light)for(const i of [-1,0,1]){
    const y=(v%3===0||cap)?.008:-.036;
    loft(2,tint(headHair,1-.14*i),[[y,.013,.022,i*.05,.097],[.061,.035,.041,i*.063,.078],
      [.131,.038,.038,i*.061,.071]],7);
  }
  const bandana=cap?red:scarf;
  loft(2,bandana,[[.158,.112,.127,0,0,.77],[.187,.12,.136],[.21,.114,.129]],n,
    (x,y,z)=>[x,y+.08*x,z]);
  if(cap||elite||(specialist&&veteran)){
    // A soft felt crown and a single upturned, three-point brim. Bind
    // the edge on the same profile to avoid cracks through the folds.
    const felt=cap?0x181C2A:gunmetal,nHat=light?15:30;
    loft(2,felt,[[.188,.134,.145],[.243,.131,.141],[.307,.099,.113],[.329,.065,.073]],n);
    function curl(x,y,z,a){
      const wave=(1-cos(a*3))*.5;
      return [x*(1-wave*.34),y+wave*.071,z*(1-wave*.34)];
    }
    loft(2,felt,[[.172,.125,.135],[.191,.173,.17],[.227,.244,.231],[.247,.25,.235]],nHat,curl,true);
    loft(2,cap||elite?gold:cream,[[.24,.251,.237],[.254,.251,.237],[.257,.242,.227]],nHat,curl,true);
    box(2,brass,0,.235,-.226,.033,.035,.01,.785);
    if(cap){
      // The plume is swept back towards the long axis of the hat.
      loft(2,cream,[[.225,.012,.012,.136,.04],[.296,.037,.046,.162,.07],
        [.339,.028,.069,.194,.131],[.358,.016,.056,.21,.2],[.337,.004,.006,.22,.286]],8);
      band(2,gold,.251,.037,.023,.025,.146,.049);
    }
  }else{
    const capColor=specialist||v===2?navy:bandana;
    loft(2,capColor,[[.192,.116,.131],[.225,.115,.122,0,.009],
      [.263,.08,.091,.013,.023],[.273,.035,.052,.024,.035]],n);
    box(2,bandana,.054,.167,.119,.058,.057,.055,.35,-.4);
    for(const i of [-1,1])ribbon(2,bandana,[[.091+i*.02,.033-i*.029,.149,.022,.013*i],
      [.083,.101,.161,.027],[.055,.169,.128,.023]]);
  }
  const uniform={vertices:pos.length/3,indices:ib.length};
  // Full tang cutlass. The terminal vertex lies exactly on the collision
  // ray. A narrow polished cutting edge follows the fuller to the point.
  band(13,leather,.008,.168,.021);
  band(13,brass,.094,.033,.031);
  band(13,gold,-.082,.027,.075,.048);
  loft(13,0xC9D7DA,[[-1.05,.001,.001],[-.961,.034,.01,0,-.036],
    [-.773,.04,.013,0,-.043],[-.427,.034,.011,0,-.019],[-.096,.029,.013]],6);
  if(!light){
    ribbon(13,0xf0f7ff,[[0,-1.048,0,.001],[.028,-.961,-.037,.006],
      [.034,-.773,-.043,.006],[.028,-.427,-.019,.006],[.024,-.096,0,.005]]);
    for(let i=0;i<4;i++)band(13,brass,-.05+i*.034,.006,.022);
  }
  loft(13,brass,[[-.08,.018,.022,-.052],[-.051,.015,.019,-.073],
    [.029,.011,.016,-.072],[.08,.012,.016,-.051],[.099,.012,.012,-.012]],6);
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
  const geo=new T.BufferGeometry();
  for(const [name,arr] of [['position',pos],['color',rgb]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geo.setIndex(ib);geo.computeVertexNormals();
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.25);
  geo.userData.uniform=uniform;
  uniforms.set(key,geo);
  return geo;
}

export function makePirate(color,captain=false,variant=0,ambient=false,specialist=false,grade=1){
  return sailor(color,captain,variant,ambient,specialist,grade);
}
function sailor(color,captain,variant,ambient,specialist=false,grade=1){
  const group=new T.Group(),v=Math.abs(variant|0)%6;
  const body=new T.SkinnedMesh(outfit(color,captain,v,ambient,specialist,grade),cloth);
  body.castShadow=!ambient;
  body.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),2.24);
  const bones=joints.map(([,x,y,z])=>{
    const bone=new T.Bone();bone.position.set(x,y,z);return bone;
  });
  for(let i=1;i<bones.length;i++)bones[joints[i][0]].add(bones[i]);
  body.add(bones[0]);
  body.bind(new T.Skeleton(bones));
  group.add(body);
  rigs.set(group,{bones,body,captain,ambient,variant,armed:!ambient,coat:captain||specialist||grade>1});
  pose(group,0,0);
  return group;
}

// Freeze the watch model in its resting pose for the lower-deck instances.
// Bake only the clothing and body. Weapons and muzzle flashes follow them
// in the indexed mesh and are never visible on an idle reserve.
const resting=new WeakMap();
export function restingUniform(color,variant,grade){
  const source=outfit(color,false,variant,true,false,grade);
  if(resting.has(source))return resting.get(source);
  const group=sailor(color,false,variant,true,false,grade);
  group.updateMatrixWorld(true);
  const {body}=rigs.get(group),{vertices,indices}=source.userData.uniform;
  const geo=new T.BufferGeometry(),p=new T.Vector3(),xyz=new Float32Array(3*vertices);
  for(let i=0;i<vertices;i++){
    p.fromBufferAttribute(source.attributes.position,i);
    body.applyBoneTransform(i,p).toArray(xyz,3*i);
  }
  body.skeleton.dispose();
  geo.setAttribute('position',new T.BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.BufferAttribute(source.attributes.color.array.slice(0,3*vertices),3));
  geo.setIndex(new T.BufferAttribute(source.index.array.slice(0,indices),1));
  geo.computeVertexNormals();
  geo.userData.shared=true;
  resting.set(source,geo);
  return geo;
}

export function grip(group,out){
  return rigs.get(group).bones[5].getWorldPosition(out)
}
export function muzzle(group,out=new T.Vector3()){
  return rigs.get(group).bones[17].getWorldPosition(out)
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
function musketPose(b,action,f,pitch,time,moving){
  const firing=action==='fire',loading=action==='reload',carry=action==='musket';
  const kick=firing?Math.sin(Math.min(1,f*3.8)*pi)*.91+sin(f*pi)*.09:0;
  const stand=loading?ramp(f,0,.17)*(1-ramp(f,.79,1)):0;
  // Bring the stock up to the shoulder before settling onto the sights.
  const shoulder=b[16].userData;
  const dt=Math.min(.08,Math.max(0,time-(shoulder.last??time)));
  shoulder.last=time;
  shoulder.raise=loading?1-ramp(f,0,.1):firing?1:
    T.MathUtils.clamp((shoulder.raise??0)+(carry?-1:1)*dt*5.6,0,1);
  const aim=ramp(shoulder.raise,0,1);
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

// Work in ribcage space for the two-bone solver. Place the feet first,
// rotate through the hips and shoulder, then reach the shared attack path.
const inverseTorso=new T.Quaternion(),torso=new T.Quaternion();
const target=new T.Vector3(),blade=new T.Vector3();
const restArm=Array.from({length:3},()=>new T.Quaternion());
function swordPose(b,action,phase){
  const [x,y,z,tx,ty,tz]=cutlassPose(action,phase);
  const thrust=action==='thrust',over=action==='overhead';
  const motion=ramp(phase,0,cutStart)*(1-ramp(phase,cutEnd,1));
  const step=thrust?ramp(phase,.27,.47)*(1-ramp(phase,.47,.8)):motion;
  const turn=thrust?-.78:over?-.46:-.66-x*1.46;
  const lean=thrust?.44*step:over?(.51-.32*(y-.84))*motion:.307*motion;
  const squat=over?.14+(1.78-y)*.36:thrust?.39:.31;
  const bend=squat*motion;
  let standingHeight=0;
  b[0].position.z=thrust?-.142*step:-.08*motion;
  b[0].rotation.y=turn*.36*motion;
  b[1].rotation.set(-lean,turn*.64*motion,0,'YXZ');
  b[2].rotation.set(lean*.48,-turn*.75*motion,-.07*motion,'YXZ');
  for(const side of [-1,1]){
    const k=side<0?9:11;
    b[k].rotation.set(.05+bend-side*.24*step,-turn*.28*motion,side*(.035+.14*motion));
    b[k+1].rotation.set(-.089-bend*2,0,0);
    // Project the sole ellipse onto the ground normal. The lower of the
    // two feet supports the lunge while the trailing boot lifts.
    target.set(0,1,0).applyQuaternion(armInv.copy(b[k].quaternion).invert());
    const thigh=.411*target.y;
    target.applyQuaternion(armInv.copy(b[k+1].quaternion).invert());
    const bottom=.472*target.y+.055*target.z+Math.hypot(.086*target.x,.154*target.z);
    standingHeight=Math.max(standingHeight,thigh+bottom);
  }
  b[0].position.y=.885+motion*(standingHeight-.885);
  // Counterbalance with the free arm rather than mirroring the sword.
  b[6].rotation.set(-.055-.68*motion,.34*motion,.16+.55*motion);
  b[7].rotation.set(.25+.79*motion,0,0);
  torso.copy(b[0].quaternion).multiply(b[1].quaternion);
  inverseTorso.copy(torso).invert();
  target.set(x,y,z).sub(b[0].position);
  target.y-=b[1].position.y;
  target.applyQuaternion(inverseTorso);
  // Shift weight over the lead foot only as far as the stroke needs.
  blade.subVectors(target,b[3].position);
  const extra=blade.length()-.593;
  if(extra>0){
    blade.setLength(extra);
    target.sub(blade);
    b[0].position.addScaledVector(blade.applyQuaternion(torso),motion);
  }
  for(let i=0;i<3;i++)restArm[i].copy(b[i+3].quaternion);
  reachGrip(b,3,target);
  blade.set(tx-x,ty-y,tz-z).normalize().applyQuaternion(inverseTorso);
  b[5].quaternion.multiply(armInv.setFromUnitVectors(down,blade));
  if(motion<1)for(let i=0;i<3;i++)b[3+i].quaternion.slerp(restArm[i],1-motion);
}

function ropePose(b,f,style){
  const tuck=style===1,wide=style===2;
  const arc=sin(f*pi),lead=sin((f-.36)*pi);
  b[0].position.y=.885;
  b[0].rotation.y=arc*(wide?.46:-.12);
  b[1].rotation.set(.16+.09*lead,-b[0].rotation.y*.6,.11*lead);
  b[2].rotation.set(-.14,.14*lead,-.09*lead);
  // grip() returns the upper hand. Bring the lower fist close to it
  // and swing the legs through at the bottom of the pendulum.
  reachGrip(b,3,leftHand.set(-.042,.982,-.196));
  reachGrip(b,6,rightHand.set(.003,.824,-.218));
  for(let i=0;i<2;i++){
    const side=i*2-1,k=9+i*2;
    b[k].rotation.set(.24+arc*(tuck?1.38:.75)+lead*.56+side*(wide?.63:tuck?.1:.31),0,
      side*(.095+(wide?.34:.061)*arc));
    b[k+1].rotation.set(-.38-arc*(tuck?1.68:1.05)-.26*side*lead,0,0);
  }
}

const swings=new Set(cuts.map(c=>c.name));
export function pose(group,time,move=0,action='idle',phase=0,pitch=0,swingStyle=0){
  const rig=rigs.get(group);
  if(!rig)return;
  const b=rig.bones,t=time+rig.variant*2.13,step=t*10.9,breath=sin(t*2.31),swing=sin(step)*move;
  const hit=swings.has(action),hurt=action==='hurt',aim=action==='shoot',guard=action==='guard';
  const fix=action==='repair',work=action==='load'||action==='sail';
  const f=Math.min(1,Math.max(phase,0)),weight=sin(f*pi);
  const reach=sin(t*3.4),hammer=sin(t*9.2);
  const crouch=fix?.55:work?.34+.09*reach:guard?.29:0;
  b[0].position.set(0,.885-.038*swing*swing-.397*crouch*crouch,0);
  b[0].rotation.y=-swing*.13;
  b[1].rotation.set(hurt?.58*weight:fix?-.49:work?-.45-reach*.14:-.017+.022*breath-.092*move-.22*crouch,
    .25*swing, hurt?.32*weight:.045*swing,'XYZ');
  b[2].rotation.set(.024*breath,-.125*swing+.159*sin(.91*t),0,'XYZ');
  for(let i=0;i<2;i++){
    const side=i*2-1, k=9+i*2, j=3+i*3;
    const knee=move*Math.max(0,cos(step)*side)*.78;
    b[k].rotation.set(.05+.57*swing*side+crouch+knee*.48,0,side*(.035+crouch*.21));
    b[k+1].rotation.x=-.089-crouch*2-knee;
    b[j].rotation.set(-.055-.55*swing*side,0,side*(.159+.026*breath),'XYZ');
    b[j+1].rotation.set(.256+.19*move,0,0);
    b[j+2].rotation.set(.87,0,side*.17);
    if(work){
      b[j].rotation.set(1.12+.22*reach+(action==='sail'?.9:0),side*.15,side*.1);
      b[j+1].rotation.x=.45-.28*reach;
    }
  }
  if(action==='swing'){
    ropePose(b,f,swingStyle);
  }else if(action==='jump'){
    b[0].rotation.y=0
    b[1].rotation.set(-.17,0,0)
    for(let i=0;i<2;i++){
      const j=3+i*3,k=9+i*2,side=2*i-1
      b[j].rotation.set(.71-weight*.48,0,side*.78)
      b[j+1].rotation.x=.37
      b[k].rotation.set(.18+weight*.78-side*.24,0,side*.1)
      b[k+1].rotation.x=-.39-weight*.98
    }
  }else if(fix){
    b[3].rotation.set(1.52+.51*hammer,0,-.1);
    b[4].rotation.x=.67+.41*hammer;b[5].rotation.x=.07;
    b[6].rotation.set(1.46,0,.079);
  }else if(hit){
    swordPose(b,action,f);
  }else if(guard){
    b[3].rotation.set(.97,-.41,-.2,'YXZ');b[4].rotation.x=1.02;b[5].rotation.set(.89,-.2,.53);
    b[6].rotation.x=.79;b[7].rotation.x=1.26;
  }else if(aim){
    b[3].rotation.set(1.47+weight*.18,-.19,-.07,'YXZ');b[4].rotation.x=.17;b[5].rotation.x=.12*weight;
  }else if(hurt){
    b[3].rotation.z=-.3-weight;b[6].rotation.z=.3+weight;
  }
  b[13].scale.setScalar((rig.armed||hit)&&!fix&&!aim&&action!=='swing'?1:.00001);
  b[14].scale.setScalar(fix?1:.00001);
  b[15].scale.setScalar(aim?1:.00001);
  for(let k=16;k<=19;k++)b[k].scale.setScalar(.00001);
  if(action==='musket'||action==='aim'||action==='fire'||action==='reload'){
    b[13].scale.setScalar(.00001);
    musketPose(b,action,f,T.MathUtils.clamp(pitch,-1.36,1.36),t,move);
  }
}

// Shoulders fall toward local +Z. Absolute timings let a sailor that comes
// back into view go straight to rest without replaying the initial impact.
const sprawls=[
  // raised knee, same-side arm spread, opposite arm spread
  [.51,1.32,.44], [.24,.45,1.72], [.79,1.95,.54]
];
export function poseFallen(group,elapsed,variant=0){
  const rig=rigs.get(group);
  if(!rig)return;
  const b=rig.bones,v=Math.abs(variant|0),style=v%3,lead=v%2?-1:1;
  const [knee,wide,narrow]=sprawls[style];
  const t=elapsed*(1+.06*style);
  const recoil=ramp(t,0,.14)*(1-ramp(t,.15,.52));
  const drop=T.MathUtils.clamp((t-.06)/.57,0,1);
  const roll=ramp(t,.11,.84);
  const bounce=ramp(t,.63,.69)*(1-ramp(t,.69,.8));
  const settle=ramp(t,.84,.93)*(1-ramp(t,.93,1.09));
  const rest=rig.coat?.212:.15;
  const fall=.885-(.885-rest)*drop*drop+.044*bounce;
  const hip=pi*.5*roll;
  const y=rig.coat?Math.max(fall,.283*cos(hip)+.221*sin(hip)):fall;
  const lean=rig.coat?.045:.025;
  const chest=hip+.26*recoil-lean*roll-.09*settle;
  b[0].position.set(0,y,.24*ramp(t,.025,.75));
  b[0].rotation.set(hip,0,0);
  b[1].rotation.set(chest-hip,lead*.24*recoil,lead*.072*roll);
  b[2].rotation.set(-.22*recoil-(rig.coat?.267:.055)*roll-.25*settle,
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
    const lower=(rig.coat?.438:.246)-lean*cos(reach);
    b[j].rotation.set(lift-(.63+lower)*land,0,
      side*(.16+(reach-.16)*swing+.18*recoil),'ZXY');
    b[j+1].rotation.set(.24+.25*recoil+(rig.coat?.155:-.025)*land,0,-side*(near?.32:.15)*land);
    b[j+2].rotation.set(.54*(1-land),side*.45*land,0);
  }
  for(let k=13;k<=19;k++)b[k].scale.setScalar(.00001);
}

function station(s,i,order,holes){
  const side=i%2?1:-1,slot=Math.floor(i/2),len=s.length;
  if(order==='Repair'&&holes.length&&i%3!==2&&i-Math.floor(i/3)<3*holes.length){
    const index=i-Math.floor(i/3),hole=holes[index%holes.length];
    const level=breachDeck(s,hole);
    const offset=Math.floor(index/holes.length);
    const z=T.MathUtils.clamp(hole.z,-len*.4,len*.4)+[0,-.6,.6][offset];
    const dir=hole.x<0?-1:1;
    return {level,z,x:dir*(hullHalf(s,z)-.76),yaw:-dir*pi/2,action:'repair',hole};
  }
  if(order==='Repair'||order==='Pumps'){
    const z=len*(-.23+.038*slot);
    return {level:s.rows,z,x:side*Math.min(1.22,s.beam*.128),yaw:side*pi/2,action:'load'};
  }
  if((order==='Battle'||order==='Board')&&i>=4){
    const level=1+Math.floor((i-4)/2)%s.rows;
    const count=gunCount(s,level);
    const k=(Math.floor((slot-2)/s.rows)+Math.floor(count/2))%count;
    const gun=gunStation(s,side,level,k);
    // A few after guns back onto a bulkhead. Work beside it so these
    // cannoneers can also reach the stairs when ordered to board.
    const post=freePoint(s,level,gun.x,gun.z)||gun;
    return {level,gun,z:post.z,x:post.x,yaw:-side*pi/2,action:'load'};
  }
  const marksman=i<2&&(order==='Battle'||order==='Board');
  const z=len*(marksman?-.139:-.337+.666*((slot*7)%10)/9);
  return {level:0,x:side*(hullHalf(s,z)-1.39),z,yaw:-side*pi/2,action:marksman?'musket':order==='Sail'?'sail':'idle'};
}

// Each hire keeps a lane clear of fittings from rail to rail. The same actor
// can cross the deck to engage a passing ship without clipping a mast or hatch.
function firingLine(s){
  const spots=[],blocks=solids(s);
  for(let z=-.37*s.length;z<.42*s.length;z+=.07){
    const x=hullHalf(s,z)-.61;
    if(x<.79||blocks.some(b=>Math.abs(z-b.z)<b.d/2+.30))continue;
    if(!spots.length||z-spots.at(-1).z>=.84)spots.push({x,z});
  }
  const n=musketLimit(s);
  // Start amidships, extending toward the stern and bow as more sign on.
  return Array.from({length:n},(_,i)=>{
    const rank=Math.floor((n-1)/2)+(i%2?(i+1)/2:-i/2);
    return spots[Math.floor((rank+.5)*spots.length/n)];
  });
}
const ordinarySlots=20;
// Transfer every defending marksman from the rail into boarding combat.
export function defendingMarks(s){
  if(!s.musketeers)return [];
  const line=onDuty.get(s)?.line, spots=firingLine(s);
  const live=line?[...line].filter(([,m])=>m.actor.visible):[];
  return Array.from({length:s.musketeers},(_,i)=>{
    const [index,m]=live[i]||[ordinarySlots+i,null];
    const side=s.watchSide||(index%2?1:-1);
    const {x,y,z}=m?.actor.position||{x:side*spots[i].x,y:s.deck,z:spots[i].z};
    return {id:'marks:'+index,index,grade:gradeAt(s,'musketeers',i),x,y,z,a:m?.actor.rotation.y??-side*pi/2,level:0};
  });
}
export function restoreMarks(s,members){
  const line=onDuty.get(s)?.line;
  for(const u of members){
    if(!u.specialist)continue;
    const m=line?.get(u.station.index);
    if(!m)continue;
    m.actor.visible=u.hp>0;
    if(m.actor.visible)m.actor.position.set(u.x,u.y,u.z);
  }
  delete s.detachedMarks;
}
function specialists(w,s,time,dt,detail){
  if(s.detachedMarks){
    for(const m of w.line.values())m.actor.visible=false;
    return;
  }
  const count=detail?Math.min(s.musketeers||0,musketLimit(s)):0;
  if(!count&&!w.line.size)return;
  w.lanes??=firingLine(s);
  function remove(id){
    const {actor}=w.line.get(id);
    w.line.delete(id);w.crew.remove(actor);rigs.get(actor).body.skeleton.dispose();
  }
  for(const [id,m] of w.line)if(!m.actor.visible)remove(id);
  while(w.line.size>count)remove(w.line.keys().next().value);
  for(let i=0;w.line.size<count;i++){
    const id=i+ordinarySlots;
    if(w.line.has(id))continue;
    const actor=sailor(s.color,false,i,true,true);
    actor.scale.setScalar(.93+.018*(i%5));w.crew.add(actor);
    w.line.set(id,{actor,level:0,specialist:true});
  }
  let berth=0;
  for(const [id,m] of w.line){
    const grade=gradeAt(s,'musketeers',berth++);
    if(grade!==m.grade){
      const rig=rigs.get(m.actor);
      rig.body.geometry=outfit(s.color,false,rig.variant%6,true,true,grade);
      m.grade=grade;
    }
    const side=s.watchSide||(id%2?1:-1);
    if(m.side!==side){
      const {x,z}=w.lanes[id-ordinarySlots];
      if(!m.side)m.actor.position.set(side*x,s.deck,z);
      m.side=side;
      m.target={x:side*x,z,level:0,yaw:-side*pi/2,action:'musket'};
    }
    advance(m,s,dt,time);
  }
}
const watchId=index=>'watch:'+index;
const detached=(s,index)=>s.detached?.has(watchId(index));

// Boarding takes over one numbered sailor at a time. Preserve the old place
// in the roster while that sailor is represented by an independent fighter.
export function boardingWatch(s){
  const w=onDuty.get(s),members=[];
  if(!w?.crew.parent?.visible||s.sinking)return members;
  w.people.forEach((m,index)=>{
    if(w.losses.has(index)||(!detached(s,index)&&(!s.crew||!m.actor.visible)))return;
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
  if(!member||member.id!==watchId(member.index)||w?.losses.has(member.index))return null;
  return w?.people[member.index];
}
export function returnWatch(s,member){
  const m=memberSlot(onDuty.get(s),member);
  if(!m)return false;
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
  resetMember(m);m.actor.visible=false;
  w.losses.set(member.index,w.time+22);
  return true;
}
export function watchTargets(s){
  const w=onDuty.get(s),targets=[];
  if(!w?.crew.visible||!w.crew.parent?.visible||s.sinking)return targets;
  function add(m,index){
    if(!m.actor.visible||(m.specialist?(!s.musketeers||s.detachedMarks):!s.crew||detached(s,index)))return;
    const {x,y,z}=m.actor.position;
    targets.push({x,y,z,index,actor:m.actor,musket:m.ready,level:m.level,
      specialist:!!m.specialist,grade:m.grade,variant:rigs.get(m.actor).variant,gun:m.gun,
      reloading:m.volley!=null&&w.time-m.volley<4.3});
  }
  w.people.forEach(add);w.line.forEach(add);
  return targets;
}
function targetSlot(s,w,target){
  if(target?.specialist?s.detachedMarks:detached(s,target?.index))return null;
  const slot=target?.specialist?w?.line.get(target.index):w?.people[target?.index];
  return slot&&slot.actor===target.actor&&slot.actor.visible?slot:null;
}
export function dropWatch(s,target){
  const w=onDuty.get(s),m=targetSlot(s,w,target);
  if(!m||!w.crew.visible)return false;
  if(m.specialist){
    const berth=[...w.line.values()].filter(v=>v.actor.visible).indexOf(m);
    loseSpecialist(s,'musketeers',m.grade,berth);
  }else if(!target.gun)w.losses.set(target.index,w.time+22);
  m.actor.visible=false;m.volley=null;m.ready=false;m.cue=null;m.target=null;
  return true;
}
export function aimWatch(s,target,action='aim',pitch=0,yaw=target?.actor.rotation.y){
  const w=onDuty.get(s),m=targetSlot(s,w,target);
  if(!m?.ready||!w.crew.visible||m.volley!=null&&w.time-m.volley<4.3)return false;
  m.cue={pitch,yaw,until:w.time+.42};
  m.volley=action==='fire'?w.time:null;
  m.actor.rotation.y=yaw;
  pose(m.actor,w.time,0,action,0,pitch);
  return true;
}
function advance(m,s,dt,time){
  const {actor,target}=m,p=actor.position;
  m.ready=false;m.gun=null;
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
    pose(actor,time,1);return false;
  }
  const goal=changing?landing(s,dir):target;
  if(m.returning&&!m.path)m.path=pathTo(s,m.level,p,goal)||[];
  const next=m.path?.[0]||goal;
  const dx=next.x-p.x,dz=next.z-p.z,d=Math.hypot(dx,dz);
  let moving=false;
  if(d>.02){
    const k=Math.min(1,dt*(target.hole?5.1:3.5)/d);
    p.x+=dx*k;p.z+=dz*k;
    if(k===1&&m.path?.length)m.path.shift();
    actor.rotation.y=Math.atan2(-dx,-dz);moving=true;
  }else if(m.path?.length>1){
    m.path.shift();moving=true;
  }else if(changing){
    m.stair={dir,progress:0};moving=true;
  }else{
    m.returning=false;m.path=null;
    actor.rotation.y=target.yaw;
  }
  m.ready=!moving&&target.action==='musket';
  if(!moving&&target.gun)m.gun=target.gun;
  let action=moving&&!m.specialist?'idle':target.action,phase=0,pitch=0;
  if(m.ready&&m.cue){
    const age=m.volley==null?Infinity:time-m.volley;
    if(age<4.3||time<m.cue.until){
      actor.rotation.y=m.cue.yaw;pitch=m.cue.pitch;
      action=age<.4?'fire':age<4.3?'reload':'aim';
      phase=age<.4?age/.4:age<4.3?(age-.4)/3.9:0;
    }else{m.cue=null;m.volley=null}
  }
  pose(actor,time,+moving,action,phase,pitch);
  return !moving&&target.hole;
}

// Keep the watch on the ship. New orders redirect the same sailors, never
// teleporting a gunner through the floor at the instant a hole appears.
export function deckCrew(group,s,time,dt,detail){
  let watch=watches.get(group);
  if(!watch){
    const crew=new T.Group();crew.name='Deck watch';group.add(crew);
    if(!losses.has(s))losses.set(s,new Map());
    watches.set(group,watch={crew,people:[],line:new Map(),holes:[],losses:losses.get(s)});
  }
  const previous=onDuty.get(s);
  onDuty.set(s,watch);watch.time=time;
  const order=s.order||'Battle',holes=(s.holes||[]).filter(h=>!h.patched);
  for(const h of holes){
    if(h.workers===undefined)Object.defineProperty(h,'workers',{value:0,writable:true,configurable:true});
    else h.workers=0;
  }
  const people=watch.people,tier=crewProfile(s).tier;
  const capacity=detail===2?Math.min(ordinarySlots,Math.ceil(s.length*.38),s.guns+4):detail===1?4:0;
  const staging=!!s.detached?.size;
  let count=0,spares=s.crew;
  for(;spares>0&&count<capacity;count++)if(!watch.losses.has(count))spares--;
  // Combat applies casualties immediately. Keep those slots until the party
  // returns, so a change in headcount cannot retire a different living actor.
  if(staging&&previous?.people.length)count=previous.people.length;
  const defending=!!s.detachedMarks;
  const changed=watch.order!==order||watch.defending!==defending||holes.length!==watch.holes.length||holes.some((h,i)=>h!==watch.holes[i]);
  watch.order=order;watch.holes=holes;watch.defending=defending;
  while(people.length>count){
    const {actor}=people.pop();watch.crew.remove(actor);rigs.get(actor).body.skeleton.dispose();
  }
  let hands=0;
  for(let i=0;i<count;i++){
    let m=people[i];
    if(!m){
      const actor=sailor(s.color,false,i,true,false,tier);
      actor.scale.setScalar(.916+.024*(i%5));watch.crew.add(actor);
      const t=station(s,i,'Battle',[]);
      actor.position.set(t.x,s.deck-2.65*t.level,t.z);
      people.push(m={actor,level:t.level});
    }
    if(!staging&&spares>0&&watch.losses.has(i)&&time>=watch.losses.get(i)){
      // A reserve starts on the lower landing and climbs to the vacant post.
      watch.losses.delete(i);spares--;below(s,m);
    }
    const away=detached(s,i);
    m.actor.visible=!watch.losses.has(i)&&!away;
    if(away)m.target=null;
    if(!m.actor.visible)continue;
    if(changed||!m.target){
      m.path=null;
      m.target=station(s,i,order,holes);
      // Only combatants stay on the weather deck while being boarded.
      // A spare watch must not keep firing from an unmarked, passive actor.
      if(defending&&!m.target.level)m.target=station(s,i,'Pumps',[]);
      rigs.get(m.actor).armed=order==='Board'&&!m.target.level;
    }
    if(m.target.gun&&!gunManned(s,m.target.gun)){
      m.actor.visible=false;
      continue;
    }
    const h=advance(m,s,dt,time);
    if(h){hands++;h.workers++;}
  }
  specialists(watch,s,time,dt,detail);
  return hands;
}
