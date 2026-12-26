// Each kind shares its body and joint buffers across the horde. Nearby
// creatures have independent limbs. Distant ones bake into one mesh.
import * as T from './three.module.js';
import {hordeDebuts} from './zombies.js';
import {MAX_HORDE} from './horde-size.js';
import {shade} from './figures.js';
import {undeadPose,armRotation} from './undead-pose.js';
import {wrapChart} from './panoply.js';
import {sculpt} from './portrait.js';
import {Remains,fallenMaterial,FLESH,METAL,BONE,SCALE,CLOTH,WRAP,HIDE,LIGHT} from './fallen-material.js';

const {sin,cos,PI,abs}=Math, TAU=2*PI;
const colors={
  hookmaster:[0x667a66,0x8e3e18,0xffc621],shieldbearer:[0x99afb5,0x825628,0xffadd5],
  spider:[0x472653,0x52184e,0xff369e],necromancer:[0x827281,0x391357,0x4fff6e],
  executioner:[0x784346,0x7f141e,0xff6321],burrower:[0xb49260,0x59301d,0xffbb24],
  mimic:[0x994330,0x844623,0xff3426],banshee:[0x86a7b5,0x9ad2fe,0x98eeff],
  colossus:[0x6c7480,0x734836,0xfc9522],champion:[0x879579,0x6c1e2a,0xfdf5a2],
  king:[0x60211f,0x691f1d,0xff5107],queen:[0x563853,0x6e1b56,0xff1359],
  bone:[0xdfd0ba,0x5c292b,0xffa712],sickle:[0x4a475d,0x5f1623,0xff510d],
  specter:[0x5e9298,0x194351,0x31fafa],legion:[0x5b4854,0x8a2d20,0xffefbc],
  dragon:[0x6b2112,0xc43716,0xffcb2b],death:[0x694874,0x24102f,0xdba4ff],
  forgotten:[0x678394,0x851c32,0x34ecff], ravenous:[0x9a8880,0x902432,0x89fbff],
  crawler:[0x87969d,0x454762,0x9cffec],climber:[0x889d9f,0x604877,0x8beeff],
  legionary:[0x638a93,0xa31d28,0x51faff],screamer:[0xc9aaa1,0x8e2c4f,0xff2d74],
  brute:[0x80667f,0x763241,0x65faff],plaguebearer:[0x97a954,0x46582f,0xa3ff24],
  shadow:[0x45465d,0x36294d,0xc894ff],warden:[0x87989e,0x426184,0x45dfff],
  minotaur:[0x8f5534,0x9c3422,0xff4412],pharaoh:[0x53828b,0x122d6b,0x54fff6],
  hydra:[0x4fae9e,0x226072,0x67ff98],underworld:[0x655867,0x791837,0xff5910]
};
const bronze=shade(0xc47937,METAL),gold=shade(0xffbd45,METAL),iron=shade(0x596679,METAL);
const bone=shade(0xdacbaa,BONE),ivory=shade(0xf0dfbf,BONE),dark=shade(0x191419,HIDE);
const tendon=shade(0x634435,FLESH),gum=shade(0x4c1b20,FLESH),leather=shade(0x694332,HIDE);
const linen=shade(0xc4ad82,WRAP),lapis=shade(0x175481,METAL),jade=shade(0x48c4be,METAL);
const pt=new T.Object3D(), joint=new T.Object3D(), mat=new T.Matrix4(), tint=new T.Color();

// A draped shell with folds, worn hems and a darker lining between pleats.
// Short angular spans are used for mantles, leaving the front open.
function drape(p,cloth,rows,n,span=PI,rag=.05,trim){
  const folds=Math.floor(n/3);
  // Duplicate the boundary so no triangle interpolates between atlas tiles.
  const strips=trim?[[0,1,trim],[1,rows.length-1,cloth]]:[[0,rows.length-1,cloth]];
  for(const [start,end,surface] of strips)for(let j=start;j<=end;j++){
    const [y,rx,rz,z,amplitude]=rows[j];
    for(let k=0;k<=n;k++){
      const u=k/n,a=span*(2*u-1),fold=sin(TAU*u*folds+j*.17);
      const r=1+amplitude*fold;
      const hem=j===0?rag*(.45*sin(a*5)+.3*cos(a*11)+.25*sin(a*23)):0;
      const i=p.vertex([rx*sin(a)*r,y+hem,z+rz*cos(a)*r],surface,
        u,(j-start)/(end-start),.81+.18*fold);
      if(j>start&&k)p.i.push(i-n-2,i-n-1,i,i-n-2,i,i-1);
    }
  }
}

function skull(p,style,y,z){
  const {skin,cloth,eye,far,kind,armor}=style;
  const royal=kind==='pharaoh', howl=kind==='screamer', hood=howl||['shadow','necromancer','death','specter','sickle','banshee'].includes(kind);
  const mask=skin;
  const at=[0,y,z], loc=(x,a,b)=>[x,y+a,z+b];
  if(far){
    p.rings(mask,[[-.132,.044,.067,-.045],[-.061,.087,.102,-.016],[.046,.11,.127],[.13,.067,.073],[.145,0]],8,at);
    for(const d of [-1,1])p.oval(eye,loc(d*.044,.005,-.117),[.021,.01,.009],undefined,4);
    if(!royal)p.oval(dark,loc(0,-.074,-.113),[.043,howl?.041:.016,.012],undefined,5);
    if(hood||armor){
      p.rings(armor||cloth,[[.032,.133,.143],[.102,.117,.131],[.176,0,0,.031]],8,at);
      if(hood||royal)p.rings(cloth,[[-.21,.161,.123,.011],[.053,.132,.147]],8,at,undefined,-2.42,2.42);
      if(kind==='legionary')p.rings(cloth,[[.129,.029,.107],[.218,.017,.165,.023]],6,at);
      if(kind==='warden'||kind==='underworld')for(let j=-2;j<=2;j++){
        p.tube(bronze,[loc(j*.047,.069,-.082),loc(j*.086,.27-abs(j)*.027,-.094)],[.034,.001]);
      }
    }
    return;
  }
  const id=kind==='climber'?4:kind==='crawler'?5:kind==='plaguebearer'?6:kind==='shadow'?7:
    royal||kind==='underworld'?1:kind==='brute'||kind==='warden'?2:howl||kind==='ravenous'?3:0;
  const first=p.p.length;
  sculpt(p,id,skin,at,true);
  const end=p.p.length;
  for(const d of [-1,1]){
    p.oval(skin,loc(d*.111,-.028,-.003),[.027,.046,.021],[0,d*.21,d*.33],7,.17);
    p.oval(skin,loc(d*.113,-.026,-.011),[.016,.029,.014],[0,d*.34,d*.33],6);
    p.oval(dark,loc(d*.116,-.032,-.019),[.008,.016,.006],[0,d*.34,d*.33],6);
    if(!armor&&!hood&&id===0){
      const knot=loc(d*.109,.054,.018);
      p.tube(linen,[knot,loc(d*.14,-.056,.055),loc(d*.122,-.155,.105)],
        [.019,.015,.002],5);
    }
  }
  p.neck={first,end,y,z};
  if(hood){
    p.rings(cloth,[[-.251,.187,.164,.026],[-.132,.139,.158,.036],[.032,.143,.157,.028],
      [.111,.122,.145,.026],[.174,.086,.129,.051],[.199,0,0,.089]],18,at,undefined,-2.37,2.37);
    p.rings(cloth,[[.065,.128,.162],[.13,.113,.147,.019],[.186,.061,.089,.048],[.199,0,0,.089]],16,at);
    for(const d of [-1,1])p.tube(howl?bronze:leather,[loc(d*.142,-.229,-.088),loc(d*.095,-.097,-.081),
      loc(d*.1,.047,-.092),loc(d*.085,.065,-.122),loc(0,.069,-.162)],.007,5);
  }else if(armor){
    if(royal)nemes(p,loc,at,eye);
    else helmet(p,style,loc,at);
  }else if(kind==='ravenous'||kind==='climber'){
    for(let i=-2;i<=2;i++){
      const x=i*.032;
      p.tube(dark,[loc(x,.103,-.025),loc(x,.158-.01*abs(i),.071),loc(x*1.4,.127,.145)],[.026,.012,.001]);
    }
  }
}

// Twin striped lappets, a raised cobra, brow band and a braided false beard.
function nemes(p,loc,at,eye){
  p.rings(lapis,[[-.235,.182,.14,.056],[-.133,.157,.125,.061],[.104,.164,.12,.071]],14,at);
  wrapChart(p,lapis,burial(0,2),[
    [.213,0,0,.023,15,0],[.195,.079,.081,.016,34,48],[.162,.135,.129,.009,55,91],
    [.117,.172,.162,.004,83,130],[.078,.165,.17,0,111,125],
    [.048,.151,.166,0,138,101],[.031,.137,.159,0,145,88],[.03,.116,.133,0,141,88]
  ],{offset:at,n:24,curve(pt,uv,j,c,s){
    pt[2]-=.027*Math.pow(Math.max(c,0),12);
    if(j>=4)uv[1]+=8*abs(s);
  }});
  for(const d of [-1,1]){
    wrapChart(p,lapis,burial(0,2),[
      [.151,0,0,0,57,0],[.104,.067,.107,.01,92,33],[.04,.089,.12,.024,138,45],
      [-.035,.089,.115,.018,193,46],[-.121,.106,.109,-.006,253,61],
      [-.149,.105,.102,-.034,280,61],[-.194,.089,.088,-.055,311,46],
      [-.254,.094,.089,-.101,359,55],[-.299,.09,.085,-.113,387,52],
      [-.307,.08,.074,-.109,394,51]
    ],{offset:at,n:16,curve(pt,uv,j,c,s){
      const t=j/9;
      pt[0]+=d*(.091+.115*t+.082*sin(t*PI));
      pt[1]+=d*s*.021;
      uv[0]-=d*(92+57*sin(t*PI)-9*t);
      uv[1]+=d*s*t*15;
    }});
  }
  p.oval(eye,loc(0,.194,-.107),[.013,.011,.007]);
  p.rings(lapis,[[-.322,.022,.021,-.169],[-.245,.029,.025,-.143],[-.18,.034,.029,-.103]],10,at);
  for(let j=0;j<6;j++){
    const y=-.207-j*.02,z=-.121-j*.008;
    p.rings(gold,[[y-.006,.034-j*.002,.031,z],[y,.034-j*.002,.031,z]],10,at);
  }
}

function helmet(p,{kind,armor,cloth,eye},loc,at){
  const god=kind==='underworld';
  const legion=kind==='legionary';
  const chart=burial(legion?1:2,2);
  const dome=legion?[
    [.189,0,0,0,9,0],[.173,.063,.085,0,26,55],[.132,.108,.139,0,55,103],
    [.087,.125,.157,0,92,122],[.051,.132,.168,0,129,132],
    [.024,.129,.168,0,157,127],[.023,.112,.146,0,161,124]
  ]:[
    [.214,.014,.027,0,91,10],[.164,.059,.068,0,149,18],[.115,.101,.126,0,187,72],
    [.081,.136,.165,0,215,153],[.04,.145,.179,0,248,176],[.019,.139,.171,0,267,166]
  ];
  wrapChart(p,armor,chart,dome,{offset:at,n:22,
    curve(pt,uv,j,c,s){
      if(!legion&&j===2)uv[1]+=33*abs(s);
      if(j>=4){
        pt[1]+=.011*sin(abs(s)*PI*1.1);
        uv[1]+=14*abs(s)-10*sin(abs(s)*PI);
      }
    }});
  if(legion)for(const d of [-1,1]){
    wrapChart(p,armor,chart,[
      [.049,.019,.025,-.046,155,9],[.023,.03,.048,-.059,192,14],
      [-.013,.034,.059,-.069,224,23],[-.049,.041,.069,-.061,263,31],
      [-.121,.034,.053,-.053,325,31],[-.148,.017,.045,-.084,357,12],
      [-.166,0,.009,-.098,379,0]
    ],{offset:at,n:10,curve(pt,uv,j){
      pt[0]+=d*(j<2?.115:j<5?.104:.088);
      uv[0]-=d*[121,124,107,95,95,85,75][j];
    }});
    p.oval(gold,loc(d*.128,.009,-.068),[.016,.021,.019],undefined,6);
  }
  if(kind==='legionary'){
    for(let j=-5;j<=10;j++){
      const a=(j+2)*.175;
      p.tube(j%3?cloth:leather,[loc(0,.144*cos(a),.12*sin(a)),
        loc(0,.235*cos(a),.224*sin(a)),loc(0,.293*cos(a),.298*sin(a)+.073)],[.017,.031,.021],5);
    }

  }else{
    for(let j=-3;j<=3;j++){
      if(!j)continue;
      const a=j*.48;
      p.tube(j%2?armor:bronze,[loc(.121*sin(a),.046,-.137*cos(a)),
        loc(.149*sin(a),.13,-.139*cos(a)),loc(.23*sin(a),(.31-.026*abs(j))*(god?1:.78),-.135*cos(a)+.035)],
        [.028,.032,.001],6);
    }
    p.oval(eye,loc(0,.101,-.16),[.012,.029,.009]);
  }
}

function minotaur(p,{skin,eye,far},y,z){
  const at=[0,y,z],loc=(x,a,b)=>[x,y+a,z+b];
  if(far){
    p.rings(skin,[[-.15,.085,.077,-.148],[-.094,.114,.135,-.099],[-.03,.133,.152,-.045],
      [.057,.159,.151],[.124,.127,.106],[.16,0]],7,at);
    p.oval(dark,loc(0,-.088,-.226),[.102,.059,.066],undefined,5);
  }else{
    wrapChart(p,skin,burial(3,2),[
      [.173,0,0,0,17,0],[.147,.102,.097,.009,44,91],[.121,.138,.121,0,74,132],
      [.075,.168,.155,-.004,109,153],[.036,.173,.144,-.009,132,158],
      [.014,.165,.161,-.015,153,158],[-.023,.158,.198,-.039,186,161],
      [-.058,.155,.21,-.067,213,157],[-.084,.15,.197,-.074,241,151],
      [-.104,.141,.177,-.072,265,141],[-.128,.13,.179,-.073,293,127],
      [-.17,.113,.129,-.12,319,97],[-.19,.07,.064,-.178,352,62],
      [-.225,0,0,-.216,378,0]
    ],{n:28,offset:at,curve(pt,uv,j,c,s){
      if(j>4&&j<10)pt[2]+=.044*Math.pow(abs(s),.7);
    }});
  }
  for(const d of [-1,1]){
    p.tube(bone,[loc(d*.109,.079,0),loc(d*.209,.069,.024),loc(d*.321,.116,.041),
      loc(d*.386,.193,.012),loc(d*.416,.291,-.078),loc(d*.406,.345,-.154)],
      [.08,.065,.051,.039,.02,.001],far?5:12);
    if(far){
      p.oval(eye,loc(d*.08,.02,-.143),[.021,.011,.012],[0,d*.42,d*.23]);continue;
    }
    p.tube(gold,[loc(d*.157,.076,.012),loc(d*.184,.072,.017)],[.078,.074],12);
    p.tube(skin,[loc(d*.118,.024,.021),loc(d*.189,.012,.029),loc(d*.257,-.004,.03)],[.032,.046,.001],7);
  }
  if(!far){
    for(let i=-5;i<=5;i++){
      const x=.027*i;
      p.tube(tendon,[loc(x,.086,.024),loc(x,.183-.002*i*i,.102),loc(x*1.1,.209-.004*i*i,.19)],[.032,.023,.001],5);
    }
  }
}

function hydra(body,style,bind){
  const {skin,cloth,eye,far}=style;
  const n=far?6:14, belly=shade(0x9caa76,SCALE);
  body.rings(skin,[[0,.301,.421],[.096,.478,.533,.124],[.256,.555,.685,.213],
    [.436,.478,.677,.24],[.56,.357,.49,.255],[.611,0,0,.3]],n*2);
  if(!far){
    const coil=[],radius=[];
    for(let j=0;j<=40;j++){
      const t=j/40,a=3.28*PI*t;
      coil.push([(.46+.13*t)*sin(a),.169+.148*t+.061*sin(a*1.51),.169+.549*cos(a)]);
      radius.push(j===0?.001:.234-.083*t);
    }
    coil.push([-.673,.298,-.284],[-.774,.236,-.132],[-.805,.217,.102]);
    radius.push(.114,.076,.002);
    body.coil(skin,coil,radius,14);
    for(let j=0;j<13;j++){
      const [x,y,z]=coil[7+j];
      body.tube(cloth,[[x,y+.121,z],[x*1.29,y+.188,z*1.18],
        [x*1.49-.061,y+.193,z*1.38]],[.067,.046,.001],6);
    }
  }
  body.tube(skin,[[0,.212,.327],[.189,.264,.594],[.45,.23,1],[.41,.12,1.7],[-.2,.15,2],[-.7,.211,1.78]],
    [.197,.253,.225,.135,.081,.002],n);
  for(let side=-1;side<=1;side++){
    const p=new Remains(), x=side*.455, h=side?.95:1.31;
    const neck=t=>[t*h,.19-.073*t+.035*cos(TAU*t),.188-.065*t,-.167*t-.081*sin(t*TAU),x*(t+.12*sin(t*PI))];
    const rows=Array.from({length:far?5:14},(_,j)=>neck(j/(far?4:13)));
    p.rings(skin,rows,n);
    if(!far){
      for(let j=0;j<12;j++){
        const scale=t=>{
          const [y,rx,rz,z,x]=neck(t);
          return [y,rx*1.025,rz*(1.075+(1-t*12+j)*.072),z,x,j%2?.83:1];
        };
        p.rings(belly,[scale(j/12),scale((j+.94)/12)],7,undefined,undefined,PI-.69,PI+.69);
      }
      for(let j=1;j<=8;j++){
        const [y,rx,rz,z,xx]=neck(j/9);
        for(const d of [-1,1]){
          p.tube(cloth,[[xx+d*rx*.71,y,z+rz*.45],[xx+d*rx*1.15,y+.077,z+rz*.83],
            [xx+d*rx*1.45,y+.106,z+rz*1.28]],[.049,.032,.001],5);
        }
      }
    }
    // Cross-sections run from the back of the skull out along the snout.
    const at=[x,h,-.24],rot=[-PI/2,0,0],loc=(a,b,c)=>[x+a,h+b,c-.24];
    if(far)p.rings(skin,[[-.214,.043,.067,.015],[-.146,.16,.119,.026],[-.064,.193,.148,.035],
      [.041,.179,.14,.029],[.137,.16,.099,.02],[.225,.119,.075,.01],[.296,.13,.074,.011],
      [.329,.104,.046,.006],[.337,0,0]],n,at,rot);
    else wrapChart(p,skin,burial(4,2),[
      [.179,0,0,.016,9,0],[.14,.122,.146,.016,39,107],[.104,.171,.185,.005,71,142],
      [.069,.191,.203,.002,104,159],[.046,.194,.189,-.012,141,148],
      [.026,.172,.231,-.044,168,143],[.012,.147,.238,-.084,197,137],
      [-.026,.137,.237,-.107,232,109],[-.066,.119,.211,-.115,275,86],
      [-.071,.111,.186,-.127,293,82]
    ],{offset:at,n:18,curve(pt,uv,j,c,s){
      if(j>4)pt[2]+=.079*s*s;
      if(j===4)pt[2]+=.022*abs(s);
    }});
    p.rings(dark,[[-.07,.152,.073,-.093],[.151,.135,.074,-.117],[.208,.069,.064,-.12],[.214,0,0,-.12]],n,at,rot);
    p.rings(cloth,[[-.108,.105,.075,-.088],[.051,.149,.062,-.141],[.212,.115,.05,-.187],
      [.308,.082,.029,-.189],[.329,0,0,-.181]],n,at,rot);
    if(!far){
      p.oval(gum,loc(0,-.158,-.242),[.082,.029,.085],undefined,9);
      p.tube(gum,[loc(0,-.147,-.202),loc(0,-.142,-.294),loc(0,-.16,-.345)],[.047,.026,.002],8);
    }
    for(const d of [-1,1]){
      if(far)p.oval(eye,loc(d*.143,.063,-.146),[.035,.016,.027],[0,d*.7,d*.38],far?5:9);
      p.tube(bone,[loc(d*.108,.094,.06),loc(d*.202,.159,.112),loc(d*.283,.234,.196),
        loc(d*.308,.311,.272)],[.061,.042,.022,.001],far?4:8);
      if(far)continue;
      for(let j=0;j<4;j++){
        const k=j*.041;
        p.tube(cloth,[loc(d*.13,.067-k,.014),loc(d*.211,.071-k,.099),
          loc(d*(.245-.017*j),.118-k,.179)],[.049,.033,.001],6);
      }
      for(let j=0;j<7;j++){
        const a=(j+.5)*PI/14;
        const x=d*.145*cos(a),z=-.058-.257*sin(a),len=j===4?.089:.025+.012*sin(j*2);
        const rad=j===4?.018:.012;
        p.tube(ivory,[loc(x,-.029,z),loc(x,-.056,z-.003),loc(x*.97,-.058-len,z+.007)],[rad,rad*.76,.001],5);
        p.tube(bone,[loc(x*.91,-.18,z+.013),loc(x*.88,-.139,z+.016)],[.01,.001],5);
      }
    }
    bind(p,side*.16,.41,0,'neck',side);
  }
}

const burial=(id,sheet=1)=>({
  sheet,width:1254,height:1254,cx:209+418*(id%3),cy:418*Math.floor(id/3)
});

function torso(p,style){
  const {kind,width:w,eye,armor,cloth,skin,far}=style;
  const royal=kind==='pharaoh',god=kind==='underworld';
  const robe=royal||god||kind==='screamer'||kind==='shadow';
  const n=far?7:16;
  const r=kind==='minotaur'?1.19:1;
  const plating=royal?lapis:armor;
  p.rings(skin,[[.755,.145,.126,.021],[.916,.72*w,.126],[1.043,.67*w,.118,-.012],
    [1.17,.87*w,.16*r,-.029],[1.277,w,.187*r,-.053],[1.354,.978*w,.162*r,-.061],
    [1.411,.62*w,.113*r,-.073],[1.484,.079,.079,-.102],[1.549,.068,.077,-.12]],n);
  // Pleated and slightly flared linen, with a cutaway front on the long robes.
  const skirt=robe?.332:.287, bottom=robe?.077:.561;
  if(far){
    drape(p,cloth,[[bottom,skirt,.78*skirt,.058,.095],[bottom+.059,skirt*.97,.77*skirt,.051,.088],
      [.697,Math.max(.252,w*.86),.18,0,.052],[.905,Math.max(.163,w*.69),.145,0,.024]],
      far?8:24,PI,robe?.08:.069,armor?gold:null);
  }else if(!armor){
    const cell=robe?6:kind==='climber'?4:kind==='brute'?7:kind==='plaguebearer'?5:
      kind==='forgotten'?8:3;
    const broad=cell>=6,top=broad?801:453,border=broad?1173:707;
    const waist=Math.max(.209,w*.822);
    const pts=[
      [.925,waist*.98,.165,-.007,0,114],[.908,waist,.174,-.01,.041,124],
      [.851,waist*1.02,.176,-.01,.161,128],[.838,waist,.173,-.005,.203,128],
      [.804,Math.max(.237,waist),.18,.014,.256,134],
      [bottom+(.823-bottom)*.54,skirt*.942,skirt*.718,.025,.59,150],
      [bottom+.053,skirt*.982,.77*skirt,.038,.895,151],
      [bottom,skirt,.789*skirt,.03,1,153]
    ];
    wrapChart(p,cloth,{...burial(cell,4),cy:0},pts,{n:28,repeat:true,
      curve(pt,uv,j,c,s,a){
        const t=uv[1],fold=t*t*.021*sin(11*a+1.357);
        pt[2]-=fold*c;pt[0]-=fold*s;
        pt[1]+=t**6*(sin(8*a)*.024+cos(15*a)*.047);
        uv[1]=top+(border-top)*t+(.5-abs(c))*(j<3?22:8);
        if(cell===6&&t<.3)uv[1]-=20*t;
      }
    });
  }else{
    const breadth=Math.max(.208,w*.856);
    const pleats=[
      [.928,breadth*.95,.148,0,827,109],[.898,breadth,.168,-.004,847,119],
      [.857,breadth,.167,-.004,882,126],[.807,breadth*1.03,.187,-.001,915,132],
      [.731,Math.max(.254,w*.93),.202,0,969,145],
      [bottom+(robe?.28:.093),skirt*.97,skirt*.76,.02,1082,145],
      [bottom+.031,skirt,.79*skirt,.031,1193,169],[bottom,skirt,.79*skirt,.031,1223,167]
    ];
    wrapChart(p,cloth,{...burial(royal?6:7,2),cy:0},pleats,{n:32,repeat:true,
      curve(pt,uv,j,c,s,a){
        const fold=.022*Math.pow(j/7,2)*sin(10*a+.67);
        pt[2]-=c*fold;
        pt[0]-=s*fold;
        if(royal){
          uv[1]-=43*abs(s)*Math.max(0,j-5)/2;
          pt[1]+=.023*abs(s);
        }else if(j>4){
          const tear=sin(12*a)*.021+cos(21*a)*.032;
          pt[1]+=tear;
          uv[1]-=(112+tear*128)*((j-4)/3);
        }
      }
    });
  }
  const waist=Math.max(.197,.771*w);
  if(far)p.rings(leather,[[.842,waist*1.064,.161],[.91,waist,.151]],far?10:n);
  if(far){
    if(plating){
      p.rings(plating,[[.91,w*.76,.16],[1.32,w*1.08,.224,-.064],[1.411,.124,.112,-.084]],n);
      p.oval(eye,[0,1.246,-.263],[.028,.037,.017],undefined,4);
    }else{
      p.tube(cloth,[[-w*.71,1.37,-.116],[0,1.21,-.23],[w*.68,.907,-.078]],[.039,.044,.028]);
    }
    return;
  }
  const shroud=kind==='climber'?0:kind==='ravenous'?1:kind==='plaguebearer'?2:-1;
  const type=royal?1:kind==='legionary'?2:god||kind==='warden'?5:
    kind==='minotaur'||kind==='brute'?3:robe?4:0;
  wrapChart(p,plating||cloth,shroud>=0?burial(shroud,4):burial(type),[
    [1.44,.111,.112,-.084,36,83],[1.394,.871*w,.168*r,-.075,59,148],
    [1.35,1.053*w,.19*r,-.068,89,167],[1.285,w*1.086,.216*r,-.062,133,159],
    [1.213,1.014*w,.204*r,-.048,177,145],[1.162,.941*w,.193*r,-.036,211,132],
    [1.098,.836*w,.171*r,-.022,252,119],[1.023,.781*w,.157*r,-.014,295,106],
    [.974,.773*w,.152*r,-.011,331,107],[.914,waist,.159,-.009,367,110],
    [.894,waist*1.022,.149,-.003,378,102]
  ],{n:22,curve(pt,uv,j,c,s){
    if(j>=5){
      pt[1]+=.013*abs(s);
      uv[1]-=17*abs(s);
    }
    if(shroud>=0)uv[0]*=j<4?.91:.96;
    if(!armor)pt[1]+=.011*sin(j*.37+8*s);
    if(j===3||j===4)pt[2]-=.011*c;
  }});
  if(god||kind==='warden'){
    drape(p,cloth,[[.064,.484,.311,.261,.124],[.407,.418,.288,.19,.12],
      [1.181,.271,.194,.11,.053],[1.423,.213,.132,-.051,.013]],34,1.79,.108,bronze);
  }
  if(kind==='plaguebearer'){
    const rot=shade(0xa6c450,FLESH);
    for(let j=0;j<10;j++){
      const x=.133+.104*cos(j*2.4),z=.043+.132*sin(j*2.4),y=1.258+j*.018;
      const a=.055+.036*sin(j*3.7);
      p.oval(j===7?eye:rot,[x,y,z],[a,a*1.21,a],undefined,7,.08);
    }
  }
  if(kind==='brute'){
    for(const d of [-1,1])p.tube(bone,[[d*.158,1.327,.012],[d*.249,1.47,.069],[d*.32,1.621,.019]],
      [.062,.039,.001],8);
  }
}

function leg(style,d){
  const {kind,skin,far,armor}=style;
  const p=new Remains(),bull=kind==='minotaur';
  const n=far?5:9,r=bull?1.23:1;
  const robe=kind==='screamer'||kind==='shadow'||kind==='underworld';
  if(far){
    if(!robe)p.tube(skin,[[0,0,0],[d*.026,-.389,-.077],[d*.047,-.77,.029]],[.084,.067,.045],n);
    p.rings(dark,[[-.829,.066,.124,-.044,d*.047],[-.734,.042,.067,.006,d*.047]],n);
    return p;
  }
  if(!robe){
    p.tube(skin,[[0,0,0],[d*.016,-.167,-.021],[d*.026,-.352,-.069],[d*.031,-.402,-.061],
      [d*.046,-.505,.001],[d*.047,-.671,.036],[d*.043,-.759,.02]],
      [.077*r,.088*r,.063*r,.059*r,.076*r,.041*r,.039*r],n);
    if(armor){
      wrapChart(p,armor,{...burial(8,2),cy:0},[
        [-.324,.055*r,.06*r,-.08,822,52],[-.364,.081*r,.093*r,-.08,845,77],
        [-.413,.092*r,.106*r,-.059,903,91],[-.462,.094*r,.101*r,-.029,958,79],
        [-.515,.095*r,.106*r,-.007,1007,68],[-.603,.077*r,.086*r,.014,1104,47],
        [-.682,.061*r,.068*r,.019,1185,53],[-.727,.059*r,.064*r,.014,1228,52]
      ],{n:12,curve(pt,uv,j,c,s){
        pt[0]+=d*(.026+.003*j);
        pt[1]-=.021*abs(s);
        uv[1]+=j<4?24*abs(s):-13*abs(s);
      }});
    }else{
      p.oval(skin,[d*.026,-.371,-.102],[.059*r,.062*r,.044*r],undefined,7);
      wrapChart(p,linen,{...burial(6),cy:0},[
        [-.412,.081*r,.088*r,-.064,885,84],[-.457,.094*r,.096*r,-.035,933,93],
        [-.509,.094*r,.098*r,-.007,986,92],[-.565,.08*r,.082*r,.012,1051,87],
        [-.682,.059*r,.065*r,.027,1182,68],[-.704,.061*r,.066*r,.022,1202,60]
      ],{n:10,repeat:true,curve(pt,uv,j,c,s){pt[0]+=d*(.031+.003*j);pt[1]-=.008*s;}});
      p.tube(leather,[[d*.031,-.42,-.059],[d*.034,-.443,-.045]],[.086*r,.089*r],n);
    }
  }
  p.rings(dark,[[-.829,.065*r,.122,-.041,d*.047],[-.803,.071*r,.123,-.042,d*.047],
    [-.773,.067*r,.101,-.038,d*.047],[-.743,.051*r,.059,.006,d*.047],
    [robe?-.561:-.698,.057*r,.053,.021,d*.047]],n);
  return p;
}

function arm(style,d){
  const {kind,skin,width:w,armor,far}=style;
  const p=new Remains(),crawl=kind==='crawler',royal=kind==='pharaoh';
  const reach=kind==='climber'?.903:crawl?.373:.657, r=.58+2.1*w;
  const at=t=>[d*(.04*t+.055*sin(t*PI)),-reach*t,.112*sin(t*PI)-.128*t];
  const muscle=royal?linen:skin;
  if(far){
    p.tube(muscle,[at(0),at(.51),at(1),at(1.18),at(1.25)],[.092*r,.065*r,.047*r,.037*r,.001],5);
    if(armor)p.oval(armor,[0,0,0],[w*.54,.125,.123],undefined,5);
    return p;
  }
  p.oval(muscle,[0,0,0],[.108*r,.117*r,.111*r],undefined,8);
  p.tube(muscle,[at(0),at(.215),at(.373),at(.5),at(.625),at(.802),at(1)],
    [.083*r,.081*r,.073*r,.049*r,.068*r,.052*r,.034*r],9);
  if(armor){
    const shell=royal?lapis:armor;
    const horned=kind==='underworld'||kind==='minotaur';
    wrapChart(p,shell,burial(royal?1:8,horned?2:1),[
      [.144,0,0,0,70,0],[.118,.09*r,.107*r,0,89,78],
      [.064,.126*r,.135*r,0,126,122],[0,.142*r,.15*r,0,173,152],
      [-.06,.145*r,.151*r,0,227,151],[-.076,.143*r,.146*r,0,246,145],
      [-.082,.116*r,.129*r,0,260,117],[-.104,.116*r,.126*r,0,284,114]
    ],{n:14,turn:d*-.67,repeat:true,curve(pt,uv,j,c,s){
      if(royal){uv[0]*=.84;uv[1]=43+uv[1]*.49;}
      else if(horned){uv[1]=uv[1]*1.19-32*abs(s);}
      else uv[0]=(uv[0]*d-22)*.85;
    }});
    if(kind==='underworld'||kind==='warden'){
      for(let j=-1;j<=1;j++)p.tube(bronze,[[d*.088,.036,.072*j],[d*.166,.134,.122*j],
        [d*.221,.242,.155*j]],[.041,.025,.001],6);
    }
  }
  {
    const royalCuff=royal||kind==='warden'||kind==='legionary';
    const points=[.566,.588,.649,.759,.864,.921,.945];
    const radii=[.074,.084,.081,.069,.059,.062,.056];
    const rows=points.map((t,j)=>{
      const [,y,z]=at(t),radius=radii[j]*r;
      return [y,radius,radius,z,[58,71,94,181,282,344,369][j],
        (royalCuff?[111,120,114,102,82,94,91]:[92,99,98,88,74,77,76])[j]];
    });
    wrapChart(p,royalCuff?gold:linen,burial(royalCuff?7:6),rows,{
      n:12,turn:-d*.71,repeat:true,curve(pt,uv,j){pt[0]+=at(points[j])[0];}
    });
  }
  const hand=(x,y,z)=>[d*(.04+x*r),-reach+y*r,-.128+z*r];
  p.oval(muscle,hand(0,-.039,-.007),[.058*r,.074*r,.033*r],[-.09,0,0],8);
  // The heel of the palm leads the reach. Hook long, uneven nails down
  // past the knuckles, with a separate opposing thumb on the inside.
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.026,len=[.096,.118,.106,.081][j],bend=(j-1.5)*.013;
    const points=[hand(x,-.073,-.017),hand(x*1.33,-.079-len*.54,-.032+bend),
      hand(x*1.63,-.074-len*.88,-.009+bend),hand(x*1.64,-.067-len,.03+bend)];
    p.tube(muscle,points,[.016*r,.014*r,.012*r,.008*r],5);
    p.tube(bone,[points[3],hand(x*1.59,-.061-len,.053+bend),
      hand(x*1.47,-.04-len,.072+bend)],[.008*r,.006*r,.001],4);
  }
  p.tube(muscle,[hand(-.023,-.016,-.009),hand(-.069,-.046,.009),hand(-.091,-.075,.039),
    hand(-.07,-.092,.059)],[.026*r,.02*r,.014*r,.002*r],6);
  return p;
}

// Additional silhouettes are baked into the existing arm and body buffers.
// Only the swaying wings and paired spider legs need their own joints.
function regalia(body,s,broken){
  const {kind:k,far,eye,cloth}=s,n=far?4:9;
  if(['king','champion','death','legion','necromancer','banshee'].includes(k)){
    for(let j=-2;j<=2;j++){
      body.tube(k==='death'?dark:gold,[[.053*j,1.64,-.24],[.086*j,1.87-.01*abs(j),-.22],
        [.144*j,(k==='death'?2.21:1.99)-abs(j)*.055,-.16]],[.041,.032,.001],n);
    }
    body.oval(eye,[0,1.76,-.267],[.027,.066,.019],undefined,n);
  }
  if(['sickle','specter','death','necromancer','banshee','legion'].includes(k)){
    drape(body,cloth,[[.08,.495,.441,.22,.16],[.68,.36,.278,.159,.071],
      [1.43,.227,.194,-.028,.048]],far?8:28,2.03,.184,eye);
  }
  if((k==='champion'||k==='bone')&&!broken||k==='colossus'){
    for(const d of [-1,1])for(let j=0;j<4;j++)
      body.tube(k==='bone'?ivory:gold,[[d*.27,1.29-.08*j,-.064],[d*.144,1.27-.085*j,-.264],
        [0,1.2-.082*j,-.302]],[.069,.054,.031],n);
  }
  if(k==='bone'||k==='colossus'||k==='burrower'){
    for(const d of [-1,1])for(let i=0;i<3;i++)
      body.tube(bone,[[.21*d,1.3,.104*i],[d*(.45-.08*i),1.64,.23*i]],[.086,.001],n);
  }
  if(k==='executioner'||k==='king'){
    body.rings(dark,[[1.42,.156,.127,-.182],[1.57,.144,.151,-.174],[1.7,.139,.146,-.17],[1.88,0,0,-.032]],n);
    for(const d of [-1,1])body.oval(eye,[d*.05,1.596,-.317],[.035,.012,.018],undefined,n);
  }
}
function weapon(arm,{kind:k,far,eye},d,broken){
  const n=far?4:8;
  if((k==='shieldbearer'||k==='champion')&&!broken&&d===-1){
    arm.oval(gold,[.14,-.75,-.06],[.48,.08,.57],undefined,n*2);
    arm.oval(iron,[.14,-.78,-.06],[.43,.09,.52],undefined,n*2);
    arm.oval(eye,[.14,-.856,-.06],[.122,.061,.127],undefined,n);
  }
  if(d!==1)return;
  if(k==='king'||k==='executioner'||k==='sickle'||k==='specter'||k==='death'||k==='champion'||k==='necromancer'){
    const reaper=k==='sickle'||k==='specter'||k==='death';
    arm.tube(k==='champion'?iron:leather,[[.04,-.69,.26],[.04,-.67,-1.01]],.034,n);
    if(reaper)arm.tube(eye,[[.04,-.67,-.94],[.049,-.95,-1.099],[.065,-1.26,-.92],[.07,-1.44,-.57]],[.085,.09,.052,.001],n);
    else if(k==='champion'){
      arm.tube(gold,[[-.156,-.7,-.256],[.23,-.7,-.256]],.03,n);
      arm.tube(ivory,[[.04,-.68,-.26],[.04,-.68,-.88],[.04,-.68,-1.16]],[.078,.068,.001],4);
    }else if(k==='necromancer')arm.oval(eye,[.04,-.69,-1.03],[.125,.125,.125],undefined,n);
    else for(const side of [-1,1])arm.patch(iron,[[0,-.69,-.67],[0,-.69,-.98],[0,-.69+.35*side,-1.14],[0,-.69+.399*side,-.83],[0,-.69+.32*side,-.52]]);
  }
  if(k==='hookmaster'){
    arm.tube(iron,[[0,-.66,-.079],[0,-1.18,-.074],[0,-1.34,-.23],
      [0,-1.24,-.407],[0,-1.05,-.35]],[.049,.04,.068,.043,.001],n);
  }
}
function beast(body,style,bind){
  const {kind,far,skin,cloth,eye}=style,dragon=kind==='dragon',n=far?5:16;
  body.oval(skin,[0,.82,.35],[.43,.46,.75],undefined,n,.065);
  body.oval(cloth,[0,1.21,-.13],[.352,.388,.383],undefined,n);
  if(dragon){
    body.tube(skin,[[0,.95,.4],[0,.81,1.05],[.23,.53,1.54],[.68,.42,1.89],[.72,.38,2.32]],[.32,.25,.17,.11,.001],n);
    body.tube(skin,[[0,1.08,.21],[0,1.47,.065],[0,1.67,-.36],[0,1.54,-.82]],[.32,.26,.19,.13],n);
    body.oval(dark,[0,1.569,-.57],[.213,.19,.33],undefined,n);
    body.oval(eye,[0,1.52,-.84],[.121,.036,.05],undefined,n);
  }
  for(const d of [-1,1]){
    for(let j=0;j<(dragon?1:3);j++)
      body.oval(eye,[d*(.117+j*.044),dragon?1.64:1.35-.074*j,dragon?-.78:-.479],[.05,.044,.054],undefined,far?4:9);
    body.tube(ivory,dragon?[[d*.151,1.67,-.42],[d*.29,1.94,.084]]:
      [[.157*d,1.19,-.43],[d*.2,.94,-.58],[d*.041,.88,-.65]],dragon?[.084,.001]:[.071,.068,.001],n);
    if(dragon){
      const wing=new Remains(),hinge=[0,0,0],tip=[d*.61,.94,.09];
      wing.tube(bone,[hinge,tip,[d*2.14,.33,.32]],[.106,.055,.002],n);
      let last=[d*2.14,.33,.32];
      for(let j=1;j<=6;j++){
        const next=[d*(2.14-j*.33),.18-j*.075,.32+.25*j];
        wing.patch(cloth,[hinge,tip,last,next]);
        wing.tube(bronze,[tip,next],[.034,.004],far?3:6);last=next;
      }
      bind(wing,d*.22,1.17,0,'wing',d);
    }
    for(let row=0;row<2;row++){
      if(dragon){
        body.tube(skin,[[.21*d,.79,row*.72],[.29*d,.3,row*.67],[.37*d,.08,row*.49]],[.137,.112,.092],n);
        continue;
      }
      const legs=new Remains();
      for(let i=row;i<4;i+=2){
        const a=(i-1.5)*.42,w=d*(.89-.388*abs(a));
        legs.tube(skin,[[d*.084,0,a*.6],[w,.393,a],[w*1.21,-.292,a*1.38],[w*1.33,-.863,a*1.71]],
          [.13,.103,.065,.003],n);
        if(!far)legs.oval(bone,[w,.394,a],[.113,.128,.116],undefined,8);
      }
      bind(legs,0,.899,.27,'legs',d*(row?2:1));
    }
  }
}
function chest(body,far){
  const corners=[[0,.47,.299],[.55,.47,.299],[.57,.45,.31],[1.03,.45,.31],[1.24,.334,.29],[1.24,0,0]];
  body.rings(leather,corners,4,[0,0,0],[0,PI/4,0]);
  for(const y of [.09,.54,1.05])body.rings(gold,[[y,.49,.32],[y+.054,.49,.32]],4,[0,0,0],[0,PI/4,0]);
  for(const d of [-1,1])body.oval(shade(0xff4017,LIGHT),[d*.116,.614,-.227],[.037,.017,.02],undefined,far?4:10);
}

function model(kind,far,broken){
  const [c,s,e]=colors[kind]||colors.forgotten;
  const bull=kind==='minotaur',crawl=kind==='crawler',royal=kind==='pharaoh';
  const width=bull||['brute','warden','king','bone','colossus'].includes(kind)?.327:kind==='ravenous'||kind==='climber'?.18:royal?.264:.238;
  const armor=['underworld','warden','champion','shieldbearer','legion'].includes(kind)?iron:kind==='legionary'||bull||royal?bronze:null;
  const skin=shade(c,kind==='hydra'?SCALE:bull?HIDE:FLESH);
  const cloth=shade(s,kind==='hydra'?SCALE:CLOTH);
  const style={kind,far,skin,cloth,armor,eye:shade(e,LIGHT),width};
  const body=new Remains(),limbs=[];
  const bind=(p,x,y,z,part,side)=>{
    if(!far)limbs.push({geo:p.geometry(),x,y,z,part,side});
    else{
      const base=body.p.length/3,angle=part==='arm'?(crawl?.76:1.03):0;
      for(let i=0;i<p.p.length;i+=3){
        const py=p.p[i+1],pz=p.p[i+2];
        body.p.push(p.p[i]+x,py*cos(angle)-pz*sin(angle)+y,py*sin(angle)+pz*cos(angle)+z);
      }
      body.i.push(...p.i.map(i=>i+base));body.c.push(...p.c);body.uv.push(...p.uv);
    }
  };
  if(kind==='chest')chest(body,far);
  else if(['spider','queen','dragon'].includes(kind))beast(body,style,bind);
  else if(kind==='hydra')hydra(body,style,bind);
  else{
    if(crawl){
      body.tube(skin,[[0,.27,.34],[0,.207,.149],[0,.296,-.064],[0,.364,-.173],[0,.454,-.305]],
        [.137,.128,.167,.163,.082],far?6:12);
      body.tube(cloth,[[0,.212,.023],[0,.253,.252],[0,.19,.436]],[.177,.186,.123],far?5:10);
      if(!far){
        // Turn the wrapped cross sections down the spine of the crawler.
        // Keep the neck free so the jaw can still snap independently.
        const rows=[
          [.417,.119,.126,-.248,62,96],[.369,.188,.175,-.178,97,102],
          [.331,.192,.186,-.115,138,98],[.292,.185,.173,-.052,177,93],
          [.248,.19,.192,.055,233,91],[.234,.197,.192,.149,283,83],
          [.248,.197,.194,.247,324,81],[.226,.161,.171,.354,365,76]
        ];
        wrapChart(body,linen,burial(6),rows,{n:16,repeat:true,curve(pt,uv,j,c,s,a){
          pt[1]+=rows[j][3]-pt[2];
          pt[2]=rows[j][3]+.013*sin(4*a+j);
        }});
        body.tube(leather,[[0,.273,.038],[0,.248,.086]],[.193,.197],14);
        body.oval(bronze,[.04,.44,.077],[.044,.018,.046],undefined,8);
      }
    }else torso(body,style);
    regalia(body,style,broken);
    if(bull)minotaur(body,style,1.56,-.188);
    else skull(body,style,crawl?.497:royal?1.624:1.588,crawl?-.351:royal?-.126:-.172);
    for(const d of [-1,1]){
      if(crawl){
        // Hinge each trailing leg at the hip. Far silhouettes bake these
        // vertices back into the body in the original crawling position.
        const trail=new Remains();
        trail.tube(skin,[[0,0,0],[d*.056,-.145,.26],[d*.007,-.209,.62]],[.104,.073,.039],far?5:8);
        if(!far)trail.oval(dark,[d*.007,-.221,.636],[.053,.047,.116]);
        bind(trail,d*.094,.28,.2,'trail',d);
      }else if(!royal)bind(leg(style,d),d*.11,.83,0,'leg',d);
      const hand=arm(style,d);weapon(hand,style,d,broken);
      bind(hand,d*width,crawl?.362:1.297,crawl?-.193:-.069,'arm',d);
    }
  }
  const geo=body.geometry();
  if(body.neck){
    const {first,end,y,z}=body.neck;
    const hinge=new Float32Array(geo.attributes.position.count*3);
    for(let i=first;i<body.p.length;i+=3){
      hinge[i]=y-.129;hinge[i+1]=z;
      if(i<end)hinge[i+2]=Math.max(0,Math.min(1,(y-body.p[i+1]-.078)*18));
    }
    geo.setAttribute('hinge',new T.BufferAttribute(hinge,3));
    geo.setAttribute('snarl',new T.InstancedBufferAttribute(new Float32Array(MAX_HORDE*3),3).setUsage(T.DynamicDrawUsage));
  }
  limbs.unshift({geo,part:'body'});
  return limbs;
}

export class HordeView {
  constructor(parent){this.parent=parent;this.batches=new Map();}
  prime(wave){
    if(this.primed===wave||!globalThis.requestIdleCallback)return;
    this.primed=wave;
    const hints=hordeDebuts(wave),expires=performance.now()+6500;
    // Never build an entire set of models in a single frame. Intermissions
    // also occur on slow devices where there may be no safe idle deadline.
    const next=deadline=>{
      if(this.primed!==wave||performance.now()>expires)return;
      if(deadline.timeRemaining()>5)this.batch(...hints.shift());
      if(hints.length)requestIdleCallback(next);
    };
    if(hints.length)requestIdleCallback(next);
  }
  batch(kind,far,broken=false){
    const key=kind+(far?'-far':'')+(broken?'-cracked':'');
    if(!this.batches.has(key)){
      const parts=model(kind,far,broken), material=fallenMaterial(far);
      for(const part of parts){
        const m=part.mesh=new T.InstancedMesh(part.geo,material,MAX_HORDE);
        m.count=0;m.visible=false;m.frustumCulled=false;
        // A new family should compile with the same attributes it will
        // use once a live creature is in range.
        m.setColorAt(0,tint);
        m.receiveShadow=!far;
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        this.parent.add(m);
      }
      this.batches.set(key,parts);
    }
    return this.batches.get(key);
  }
  update(list,observers,time,range,attacks,falls,reactions,visible,shiftX,shiftZ,positions){
    for(const parts of this.batches.values())for(const p of parts)p.mesh.count=0;
    for(const z of list){
      const fall=falls?.[z.id]||0;
      if(z.hidden||fall>=1||visible&&!visible(z,fall))continue;
      let far=!z.boss;
      if(far)for(const p of observers)if((p.x-z.x)**2+(p.z-z.z)**2<=range*range){far=false;break;}
      const kind=z.kind==='mimic'&&z.action==='summon'?'chest':Object.hasOwn(colors,z.kind)?z.kind:'forgotten';
      const broken=(kind==='bone'||kind==='champion'||kind==='shieldbearer')&&z.hp<=z.maxHp*.5;
      // Distant rigs have no independently animated limbs. Retain smooth
      // translation and a cheap gait, using the full pose for special moves.
      const at=positions?.[z.id]??z;
      const pose=far&&!fall&&!z.action&&!z.climb&&!z.displayClimb&&!reactions?.[z.id]?
        {x:at.x,y:at.y+.021*Math.sin(time*6+z.id),z:at.z,yaw:at.yaw,roll:0,pitch:0,
          scale:kind==='crawler'?1:z.scale,emerge:1,crawl:kind==='crawler'}:
        undeadPose(z,time,attacks[z.id],fall,reactions?.[z.id],at);
      const {phase,stride,scale,swing,chant,face,limp,emerge,grip,cycle,reach,pull,tilt,lean,crawl,reaction}=pose;
      pt.position.set(pose.x+(shiftX?.[z.id]||0),pose.y,pose.z+(shiftZ?.[z.id]||0));
      pt.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ');
      pt.scale.setScalar(scale*(1-Math.pow(fall,5)));
      pt.scale.y*=emerge;
      if(kind==='burrower'&&z.action==='stunned')pt.scale.y*=.21;
      if(kind==='chest')pt.rotation.set(0,z.yaw,0);
      if(z.boss&&fall){
        // The assembled parts share their final collapse so split views
        // always see the same defeat even when looking from opposite sides.
        if(kind==='death'||kind==='specter'||kind==='sickle'){
          pt.rotation.y+=fall*PI*1.3;
          pt.position.y+=1.14*sin(PI*fall);
          pt.scale.x*=1-fall;pt.scale.z*=1-fall;
        }else if(kind==='queen'||kind==='dragon'){
          pt.rotation.z+=fall*PI*.94;pt.position.y+=sin(fall*PI)*1.51;
        }else if(kind==='bone'||kind==='champion'||kind==='legion'){
          pt.scale.y*=1-.53*fall;
          pt.rotation.x-=.6*fall;
        }
      }
      if(!z.boss&&!crawl)pt.scale.x*=1+.076*sin(4.2*z.id);
      pt.updateMatrix();
      // A sun-bleached cloth, warm ochre and colder iron read differently
      // in a crowd. The same tint stays with one spawn on every client.
      const clothTone=[0xdddfff,0xffdfbf,0xd9ffee,0xffffff][z.id%4];
      tint.set(z.phase===2?0xff9463:z.action==='stunned'?0xb0beff:z.boss?0xffffff:clothTone);
      for(const part of this.batch(kind,far,broken)){
        const {mesh,side}=part;
        if(mesh.count===mesh.instanceMatrix.count)continue;
        if(part.part==='body'){
          const snarl=part.geo.attributes.snarl;
          if(snarl)snarl.setXYZ(mesh.count,.055*sin(phase*.64)+.31*face+.11*swing,
            .105*sin(phase*.47)+face*.25*(reaction?.side||1),
            .005*sin(phase*.77)+.019*swing+(chant?.017:0)-.011*face);
          mat.copy(pt.matrix);
        }
        else{
          joint.position.set(part.x,part.y,part.z);
          if(part.part==='wing')joint.rotation.set(.04,side*.2,side*(.22+sin(phase*2)*.49-1.8*fall));
          if(part.part==='legs')joint.rotation.set(.135*stride*side-.63*grip,.072*stride,.088*sin(phase+side)+Math.sign(side)*1.73*fall);
          if(part.part==='leg')joint.rotation.set(-lean+.49*stride*side+grip*(.18-.23*side*reach)+(reaction?.side===side?.57*limp:0),0,side*(.084+.09*grip));
          if(part.part==='trail'){
            // The legs trail passively until the last hip clears the lip.
            const drag=.12*side*sin(.5*cycle)-.23*pull;
            joint.rotation.set(grip*drag-Math.max(0,tilt-at.y),0,.06*grip*side);
          }
          if(part.part==='arm'){
            joint.rotation.set(...armRotation(pose,side));
          }
          if(part.part==='neck')joint.rotation.set(-.16*sin(phase+side)-swing*.47,
            .18*cos(time*2.3+side*2),.124*sin(time*1.67+side*3));
          joint.updateMatrix();
          mat.multiplyMatrices(pt.matrix,joint.matrix);
        }
        mesh.setMatrixAt(mesh.count,mat);mesh.setColorAt(mesh.count++,tint);
      }
    }
    for(const parts of this.batches.values())for(const p of parts){
      const m=p.mesh;
      m.visible=m.count>0;
      if(m.visible){
        m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
        if(p.geo.attributes.snarl)p.geo.attributes.snarl.needsUpdate=true;
      }
    }
  }
}
