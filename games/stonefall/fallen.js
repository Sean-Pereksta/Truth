// Each kind shares its body and joint buffers across the horde. Nearby
// creatures have independent limbs. Distant ones bake into one mesh.
import * as T from './three.module.js';
import {shade} from './figures.js';
import {Remains,fallenMaterial,FLESH,METAL,BONE,SCALE,CLOTH,WRAP,HIDE,LIGHT} from './fallen-material.js';
import {ZOMBIE_GRIP,ZOMBIE_LIP,zombieClimbPhase} from './movement.js';

const {sin,cos,PI,abs}=Math, TAU=2*PI;
const colors={
  forgotten:[0xa3ada0,0x874b40,0xffa150], ravenous:[0xc68672,0x702834,0xff4d16],
  crawler:[0x87969d,0x454762,0x9cffec],climber:[0x889d9f,0x604877,0x8beeff],
  legionary:[0x87958d,0x99362b,0xff7848],screamer:[0xc9aaa1,0x8e2c4f,0xff2d74],
  brute:[0xb29a82,0x563432,0xff7828],plaguebearer:[0x97a954,0x46582f,0xa3ff24],
  shadow:[0x45465d,0x36294d,0xc894ff],warden:[0x87989e,0x426184,0x45dfff],
  minotaur:[0x8f5534,0x9c3422,0xff4412],pharaoh:[0xd4b483,0x176484,0x54fff6],
  hydra:[0x4fae9e,0x226072,0x67ff98],underworld:[0x655867,0x791837,0xff5910]
};
const bronze=shade(0xc78f50,METAL),gold=shade(0xffd072,METAL),iron=shade(0x596679,METAL);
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
  const royal=kind==='pharaoh', howl=kind==='screamer', hood=howl||kind==='shadow';
  const mask=royal?gold:skin;
  const at=[0,y,z], loc=(x,a,b)=>[x,y+a,z+b];
  const drop=howl?.055:kind==='ravenous'?.021:0;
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
  // Deep-set orbits, pinched temples and a projecting lower jaw. All
  // landmarks follow the same local coordinates, including open jaws.
  p.rings(mask,[
    [-.136-drop,.026,.045,-.055,0,.5],[-.12-drop,.056,.075,-.046,0,.9],
    [-.097-drop,.079,.092,-.022],[-.081-drop,.083,.084,-.015,0,.57],
    [-.058,.079,.094,-.011,0,.63],[-.032,.096,.105,-.009],
    [-.009,.103,.113,.001],[.013,.099,.11,.003,0,.65],[.039,.104,.122],
    [.075,.103,.118,.01],[.112,.091,.101,.014],[.137,.062,.071,.016],[.15,0,0,.016]
  ],16,at);
  if(!royal){
    p.oval(gum,loc(0,-.076-drop*.5,-.104),[.053,.024+drop*.54,.018],undefined,8);
    p.oval(dark,loc(0,-.076-drop*.5,-.111),[.049,.019+drop*.55,.016],undefined,8);
    for(let j=-3;j<=3;j++){
      const x=j*.012,z0=-.13+.00145*j*j,len=.008+.004*cos(j*2);
      p.tube(ivory,[loc(x,-.057,z0),loc(x,-.061-len,z0-.001)],[.0068,.0047],5);
      if(j!==2)p.tube(bone,[loc(x,-.096-drop,z0),loc(x,-.09-drop+len*.6,z0)],[.006,.004],4);
    }
  }else{
    p.tube(bronze,[loc(-.042,-.077,-.104),loc(0,-.072,-.119),loc(.042,-.077,-.104)],.006,5);
  }
  p.rings(mask,[[-.041,.019,.014,-.126],[-.031,.022,.023,-.13],[.002,.012,.012,-.12],[.035,.016,.014,-.104]],7,at);
  for(const d of [-1,1]){
    const slant=[0,d*.32,d*.18];
    p.oval(mask,loc(d*.07,-.026,-.077),[.032,.019,.032],slant,7);
    p.oval(dark,loc(d*.044,.005,-.104),[.036,.026,.018],slant,8);
    p.oval(eye,loc(d*.043,.006,-.121),[.018,.009,.008],slant,6);
    p.tube(mask,[loc(d*.007,.017,-.121),loc(d*.052,.033,-.116),loc(d*.094,.022,-.067)],[.011,.017,.008],7);
    p.oval(royal?bronze:dark,loc(d*.009,-.036,-.148),[.006,.009,.005],[0,0,-d*.34],5);
    if(!royal){
      p.tube(tendon,[loc(d*.082,-.036,-.064),loc(d*.058,-.091-drop,-.085),loc(d*.032,-.122-drop,-.099)],[.01,.008,.005]);
      p.oval(skin,loc(d*.101,-.013,-.008),[.012,.027,.019],[.2,0,d*.18],6);
    }
  }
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
  p.rings(lapis,[[-.273,.188,.14,.051],[-.119,.156,.115,.053],[.093,.172,.122,.063]],16,at);
  p.rings(gold,[[-.183,.082,.092],[-.12,.076,.084]],14,at);
  p.rings(lapis,[[.039,.121,.15],[.075,.149,.154],[.115,.179,.15,.015],[.166,.149,.126,.033],
    [.187,.088,.08,.04],[.195,0,0,.044]],20,at);
  for(let i=0;i<4;i++)p.rings(gold,[[.04+i*.024,.126+i*.019,.153,.004*i],
    [.05+i*.024,.132+i*.019,.155,.004*i]],20,at);
  for(const d of [-1,1]){
    const row=t=>[.12-t*.43,.071+.025*sin(t*PI),.083,
      .018-.145*t*t,d*(.135+.055*t+.052*sin(PI*t))];
    for(let j=0;j<22;j++)p.rings(j%2?lapis:gold,[row((j+1)/22),row(j/22)],12,at);
    p.tube(bronze,Array.from({length:9},(_,j)=>{
      const [y,rx,rz,z,x]=row(j/8);return loc(x+d*rx*.68,y,z-rz*.71);
    }),.009,6);
  }
  p.tube(gold,[loc(0,.05,-.151),loc(0,.113,-.18),loc(0,.161,-.172),loc(0,.167,-.196)],[.012,.03,.014,.009],9);
  p.oval(eye,loc(0,.112,-.205),[.012,.021,.007]);
  p.rings(lapis,[[-.242,.019,.021,-.142],[-.213,.023,.025,-.116],[-.12,.033,.027,-.093]],10,at);
  for(let j=0;j<6;j++){
    const y=-.132-j*.019,z=-.097-j*.007;
    p.rings(gold,[[y-.006,.034-j*.002,.028,z],[y,.034-j*.002,.028,z]],10,at);
  }
}

function helmet(p,{kind,armor,cloth,eye},loc,at){
  const god=kind==='underworld';
  p.rings(armor,[[.032,.123,.142],[.068,.127,.146],[.12,.116,.128,.005],
    [.16,.084,.095,.007],[.177,0,0,.012]],16,at);
  p.rings(gold,[[.032,.125,.145],[.046,.128,.147]],16,at);
  for(const d of [-1,1]){
    p.patch(armor,[loc(d*.12,.044,-.022),loc(d*.069,.028,-.119),
      loc(d*.042,-.042,-.122),loc(d*.061,-.138,-.078),loc(d*.109,-.102,-.021)]);
    p.tube(bronze,[loc(d*.07,.032,-.119),loc(d*.044,-.042,-.122),loc(d*.061,-.138,-.078)],.006);
  }
  if(kind==='legionary'){
    p.rings(cloth,[[.14,.024,.104],[.185,.023,.157,.019],[.209,.014,.182,.042]],10,at);
    p.tube(bronze,[loc(0,.039,-.144),loc(0,-.046,-.154)],[.011,.007],5);
  }else{
    for(let j=-3;j<=3;j++){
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
  p.rings(skin,[[-.15,.085,.077,-.148],[-.094,.114,.135,-.099],[-.03,.133,.152,-.045],
    [.057,.159,.151],[.124,.127,.106],[.16,0]],far?7:16,at);
  p.oval(dark,loc(0,-.088,-.226),[.102,.059,.066],undefined,far?5:12);
  for(const d of [-1,1]){
    p.tube(bone,[loc(d*.109,.079,0),loc(d*.209,.069,.024),loc(d*.321,.116,.041),
      loc(d*.386,.193,.012),loc(d*.416,.291,-.078),loc(d*.406,.345,-.154)],
      [.08,.065,.051,.039,.02,.001],far?5:12);
    p.oval(eye,loc(d*.08,.02,-.143),[.021,.011,.012],[0,d*.42,d*.23]);
    if(far)continue;
    p.oval(tendon,loc(d*.049,-.08,-.279),[.024,.013,.014],[0,0,d*.37]);
    p.tube(skin,[loc(d*.019,.035,-.16),loc(d*.088,.057,-.148),loc(d*.148,.051,-.082)],[.028,.026,.019],9);
    p.tube(gold,[loc(d*.157,.076,.012),loc(d*.184,.072,.017)],[.078,.074],12);
    p.tube(skin,[loc(d*.118,.024,.021),loc(d*.189,.012,.029),loc(d*.257,-.004,.03)],[.032,.046,.001],7);
  }
  if(!far){
    p.tube(gold,Array.from({length:17},(_,i)=>loc(.043*cos(i*PI/8),-.14+.046*sin(i*PI/8),-.28)),.008,6);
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
    p.rings(skin,[[-.214,.043,.067,.015],[-.146,.16,.119,.026],[-.064,.193,.148,.035],
      [.041,.179,.14,.029],[.137,.16,.099,.02],[.225,.119,.075,.01],[.296,.13,.074,.011],
      [.329,.104,.046,.006],[.337,0,0]],n,at,rot);
    p.rings(dark,[[-.07,.152,.073,-.093],[.151,.135,.074,-.117],[.208,.069,.064,-.12],[.214,0,0,-.12]],n,at,rot);
    p.rings(cloth,[[-.108,.105,.075,-.088],[.051,.149,.062,-.141],[.212,.115,.05,-.187],
      [.308,.082,.029,-.189],[.329,0,0,-.181]],n,at,rot);
    if(!far){
      p.oval(gum,loc(0,-.158,-.242),[.082,.029,.085],undefined,9);
      p.tube(gum,[loc(0,-.147,-.202),loc(0,-.142,-.294),loc(0,-.16,-.345)],[.047,.026,.002],8);
    }
    for(const d of [-1,1]){
      p.oval(eye,loc(d*.143,.063,-.146),[.035,.016,.027],[0,d*.7,d*.38],far?5:9);
      p.tube(bone,[loc(d*.108,.094,.06),loc(d*.202,.159,.112),loc(d*.283,.234,.196),
        loc(d*.308,.311,.272)],[.061,.042,.022,.001],far?4:8);
      if(far)continue;
      p.oval(dark,loc(d*.067,.05,-.305),[.024,.013,.018],[.18,d*.4,d*.35]);
      p.oval(dark,loc(d*.15,.064,-.167),[.004,.016,.005],[0,d*.7,0]);
      p.tube(skin,[loc(d*.077,.061,-.208),loc(d*.147,.096,-.124),loc(d*.174,.13,-.029),
        loc(d*.21,.165,.058)],[.016,.03,.034,.002],8);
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

function torso(p,style){
  const {kind,width:w,eye,armor,cloth,skin,far}=style;
  const royal=kind==='pharaoh',god=kind==='underworld';
  const robe=royal||god||kind==='screamer'||kind==='shadow';
  const n=far?7:16;
  const r=kind==='minotaur'?1.19:1;
  const finish=armor?gold:leather;
  const plating=royal?lapis:armor;
  p.rings(skin,[[.755,.145,.126,.021],[.916,.72*w,.126],[1.043,.67*w,.118,-.012],
    [1.17,.87*w,.16*r,-.029],[1.277,w,.187*r,-.053],[1.354,.978*w,.162*r,-.061],
    [1.411,.62*w,.113*r,-.073],[1.484,.079,.079,-.102],[1.549,.068,.077,-.12]],n);
  // Pleated and slightly flared linen, with a cutaway front on the long robes.
  const skirt=robe?.332:.287, bottom=robe?.077:.561;
  drape(p,cloth,[[bottom,skirt,.78*skirt,.058,.095],[bottom+.059,skirt*.97,.77*skirt,.051,.088],
    [.697,Math.max(.252,w*.86),.18,0,.052],[.905,Math.max(.163,w*.69),.145,0,.024]],
    far?8:36,PI,robe?.08:.069,armor?gold:null);
  const waist=Math.max(.197,.771*w);
  p.rings(leather,[[.842,waist*1.064,.161],[.91,waist,.151]],far?10:n);
  if(far){
    if(plating){
      p.rings(plating,[[.91,w*.76,.16],[1.32,w*1.08,.224,-.064],[1.411,.124,.112,-.084]],n);
      p.oval(eye,[0,1.246,-.263],[.028,.037,.017],undefined,4);
    }else{
      p.tube(cloth,[[-w*.71,1.37,-.116],[0,1.21,-.23],[w*.68,.907,-.078]],[.039,.044,.028]);
    }
    return;
  }
  p.rings(finish,[[.859,waist*1.066,.163],[.872,waist*1.066,.163]],n);
  p.oval(finish,[0,.875,-.164],[.041,.043,.015],undefined,8);
  if(royal){
    p.patch(lapis,[[-.064,.857,-.169],[.064,.857,-.169],[.106,.132,-.237],[-.106,.132,-.237]]);
    for(const d of [-1,1])p.tube(gold,[[d*.063,.858,-.171],[d*.106,.128,-.239]],.009,6);
    for(let j=0;j<6;j++){
      const y=.207+j*.11,z=-.237+j*.01;
      p.tube(gold,[[-.053,y+.035,z],[0,y,z-.005],[.053,y+.035,z]],.007,5);
      p.oval(jade,[0,y+.041,z-.006],[.014,.018,.007]);
    }
  }
  if(armor){
    // Individual overlapping sections, with recessed, darker undersides.
    for(let j=0;j<3;j++){
      const y=.924+.079*j,rx=w*(.798+j*.052),rz=.155*r+j*.021;
      p.rings(plating,[[y-.021,rx*.92,rz*.94,-.01,0,.59],[y,rx,rz,-.011],[y+.07,rx,rz,-.01]],n);
      p.rings(bronze,[[y,rx+.002,rz+.003,-.01],[y+.009,rx+.003,rz+.004,-.01]],n);
    }
    const front=-.064-.213*r;
    p.rings(plating,[[1.13,.81*w,.163*r,-.036,0,.68],[1.177,.963*w,.196*r,-.044],
      [1.285,w*1.083,.212*r,-.062],[1.357,w*1.047,.183*r,-.068],[1.419,.123,.124,-.084]],n);
    for(const d of [-1,1]){
      for(let j=0;j<(royal?6:3);j++){
        const y=1.195+j*.032;
        p.tube(royal&&j%2?jade:gold,[[0,y,front+.007],[d*.49*w,y+.019,front+.017],
          [d*.86*w,y+.091,-.188],[d*w,y+.127,-.099]],[.009,.011,.008,.004],5);
      }
      p.tube(bronze,[[d*.032,.913,-.176],[d*.069,1.078,-.218],[d*w*.845,1.247,-.214*r]],[.006,.009,.017],6);
      for(let j=royal?1:0;j<4;j++){
        const x=d*(.045+j*.042),b=bottom+(robe?.095:.027)+j*.019;
        const top=-.165+.084*(x/waist)**2,end=-skirt*.71+.04*(j/3)**2;
        p.patch(royal?(j%2?bronze:jade):j%2?leather:plating,[[x-.022,.858,top],[x+.022,.858,top],
          [x*1.13+.022,b,end],[x*1.16,b-.044,end],[x*1.13-.022,b,end]]);
        p.oval(gold,[x,.823,top-.012],[.008,.008,.006],undefined,5);
      }
    }
    p.oval(gold,[0,1.24,front-.009],[.067,.079,.024],undefined,10);
    p.oval(dark,[0,1.24,front-.029],[.053,.067,.012],undefined,9);
    p.oval(eye,[0,1.24,front-.036],[.024,.042,.013],undefined,7);
    if(god||kind==='warden'){
      drape(p,cloth,[[.064,.484,.311,.261,.124],[.407,.418,.288,.19,.12],
        [1.181,.271,.194,.11,.053],[1.423,.213,.132,-.051,.013]],34,1.79,.108,bronze);
    }
  }else{
    for(const d of [-1,1]){
      p.tube(skin,[[0,1.326,-.224],[d*w*.61,1.367,-.189],[d*w,1.331,-.096]],[.02,.019,.008],6);
      for(let i=0;i<5;i++){
        const y=1.29-i*.046,z=-.238+.018*i;
        p.tube(i===2||i===3?bone:skin,[[d*.013,y-.046,z],[d*.41*w,y-.022,z+.012],
          [d*.74*w,y,z+.056],[d*.772*w,y-.027,z+.11],[d*.623*w,y-.052,z+.161]],[.007,.012,.013,.011,.006],5);
      }
      p.tube(tendon,[[d*.036,1.182,-.203],[d*.024,1.087,-.156],[d*.096,.907,-.099]],[.024,.013,.009],5);
    }
    // A torn sash runs diagonally over the ribs.
    p.tube(cloth,[[-w*.76,1.379,-.089],[-w*.42,1.311,-.212],[.025,1.193,-.214],
      [w*.57,1.062,-.141],[.71*w,.905,-.034]],[.052,.042,.034,.026,.029],6);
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
    p.oval(armor||skin,[d*.026,-.371,-.102],[.059*r,.062*r,.044*r],undefined,7);
    p.tube(armor||linen,[[d*.031,-.421,-.059],[d*.046,-.495,-.018],[d*.047,-.683,.024]],
      [.083*r,.094*r,.056*r],n);
    p.tube(armor?gold:leather,[[d*.031,-.42,-.059],[d*.034,-.443,-.045]],[.086*r,.089*r],n);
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
    p.rings(shell,[[-.074,.133*r,.142*r],[-.014,.138*r,.144*r],[.071,.114*r,.127*r],
      [.107,.082*r,.104*r],[.136,0]],12);
    p.rings(gold,[[-.072,.075*r,.075*r],[-.076,.136*r,.144*r],[-.051,.138*r,.145*r]],12);
    if(kind==='underworld'||kind==='warden'){
      for(let j=-1;j<=1;j++)p.tube(bronze,[[d*.088,.036,.072*j],[d*.166,.134,.122*j],
        [d*.221,.242,.155*j]],[.041,.025,.001],6);
    }
  }
  if(!crawl){
    p.tube(armor||linen,[at(.586),at(.664),at(.922)],[.081*r,.075*r,.048*r],10);
    for(const t of [.596,.901]){
      const a=(t<.7?.082:.052)*r;
      p.tube(armor?gold:leather,[at(t-.016),at(t+.023)],[a,a*.975],9);
    }
  }
  const hand=(x,y,z)=>[d*(.04+x*r),-reach+y*r,-.128+z*r];
  p.oval(muscle,hand(0,-.038,-.026),[.053*r,.071*r,.033*r],[.48,0,0],8);
  // Four curled fingers, a lower opposing thumb and dark nail tips.
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.023, len=[.093,.106,.097,.073][j];
    const points=[hand(x,-.071,-.046),hand(x*1.35,-.072-len*.54,-.069),
      hand(x*1.58,-.071-len*.84,-.101),hand(x*1.54,-.066-len,-.127)];
    p.tube(muscle,points,[.013*r,.011*r,.009*r,.006*r],5);
    p.tube(bone,[points[3],hand(x*1.47,-.063-len,-.151)],[.006*r,.001],4);
  }
  p.tube(muscle,[hand(-.023,-.026,-.024),hand(-.064,-.058,-.049),hand(-.081,-.076,-.089),
    hand(-.069,-.096,-.115)],[.023*r,.018*r,.013*r,.004*r],6);
  return p;
}

function model(kind,far){
  const [c,s,e]=colors[kind]||colors.forgotten;
  const bull=kind==='minotaur',crawl=kind==='crawler',royal=kind==='pharaoh';
  const width=bull||kind==='brute'||kind==='warden'?.30:kind==='ravenous'||kind==='climber'?.158:.213;
  const armor=kind==='underworld'||kind==='warden'?iron:kind==='legionary'||bull||royal?bronze:null;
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
  if(kind==='hydra')hydra(body,style,bind);
  else{
    if(crawl){
      body.tube(skin,[[0,.27,.34],[0,.207,.149],[0,.296,-.064],[0,.364,-.173],[0,.454,-.305]],
        [.137,.128,.167,.163,.082],far?6:12);
      body.tube(cloth,[[0,.212,.023],[0,.253,.252],[0,.19,.436]],[.177,.186,.123],far?5:10);
    }else torso(body,style);
    if(bull)minotaur(body,style,1.56,-.188);
    else skull(body,style,crawl?.494:1.565,crawl?-.347:-.119);
    for(const d of [-1,1]){
      if(crawl){
        // Hinge each trailing leg at the hip. Far silhouettes bake these
        // vertices back into the body in the original crawling position.
        const trail=new Remains();
        trail.tube(skin,[[0,0,0],[d*.056,-.145,.26],[d*.007,-.209,.62]],[.104,.073,.039],far?5:8);
        if(!far)trail.oval(dark,[d*.007,-.221,.636],[.053,.047,.116]);
        bind(trail,d*.094,.28,.2,'trail',d);
      }else if(!royal)bind(leg(style,d),d*.11,.83,0,'leg',d);
      bind(arm(style,d),d*width,crawl?.362:1.297,crawl?-.193:-.069,'arm',d);
    }
  }
  limbs.unshift({geo:body.geometry(),part:'body'});
  return limbs;
}

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

export class HordeView {
  constructor(parent){this.parent=parent;this.batches=new Map();}
  batch(kind,far){
    const key=kind+(far?'-far':'');
    if(!this.batches.has(key)){
      const parts=model(kind,far), material=fallenMaterial(far);
      for(const part of parts){
        const m=part.mesh=new T.InstancedMesh(part.geo,material,40);
        m.count=0;m.frustumCulled=false;
        m.receiveShadow=!far;
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        this.parent.add(m);
      }
      this.batches.set(key,parts);
    }
    return this.batches.get(key);
  }
  update(list,observers,time,range,attacks,falls){
    for(const parts of this.batches.values())for(const p of parts)p.mesh.count=0;
    for(const z of list){
      const fall=falls?.[z.id]||0;
      if(z.hidden||fall>=1)continue;
      const far=!z.boss&&observers.every(p=>(p.x-z.x)**2+(p.z-z.z)**2>range*range);
      const kind=Object.hasOwn(colors,z.kind)?z.kind:'forgotten';
      const fly=kind==='pharaoh',crawl=kind==='crawler',action=z.action;
      const phase=time*(3+Math.min(9,z.speed*2||0))+z.id*2.1;
      const stride=sin(phase)*Math.min(1,(z.speed||0)*.38),scale=crawl?1:z.scale||1;
      const aim=action==='charge'?.31:action==='stunned'?.41:0;
      const swing=sin(PI*(attacks[z.id]||0)),chant=['howl','summon','flood','venom','fire'].includes(action);
      const lift=fly?.25+.093*sin(time*3):.026*Math.abs(stride);
      const emerge=action==='rise'?Math.min(1,Math.max(.1,1-(z.actionUntil-time||.18)/.78)):1;
      // Use the simulation's pull cycle, including on interpolated guests.
      // On alternate pulls the other hand reaches while the planted arm
      // hauls the body up. The last pull drops the chest over the edge.
      const climbing=(z.displayClimb??z.climb)&&!fall;
      const progress=climbing?(z.displayClimbProgress??z.climbProgress??0):0;
      const over=smooth((progress-ZOMBIE_LIP)/(1-ZOMBIE_LIP));
      const grip=smooth(progress/ZOMBIE_GRIP)*(1-over);
      const cycle=grip?zombieClimbPhase(progress):0;
      const reach=crawl?cos(.5*cycle):cos(cycle);
      const pull=.5-.5*cos(cycle);
      const tilt=crawl ? grip*(.97+.096*pull)*Math.min(1,.32+z.y) : .055*grip;
      const forward=crawl ? .197*tilt-.065*grip*(1-tilt) : -.19*grip*(scale-1);
      const heave=crawl?.066*grip*pull:.021*grip*reach*reach;
      pt.position.set(z.x-forward*sin(z.yaw),z.y+lift+.21*fall+heave,z.z-forward*cos(z.yaw));
      pt.rotation.set(-aim-.06*swing+1.45*fall+tilt,z.yaw+.087*stride,
        .039*sin(phase)*(1-grip)+grip*reach*(crawl?.13:.07),'YXZ');
      pt.scale.setScalar(scale*(1-Math.pow(fall,5)));
      pt.scale.y*=emerge;
      pt.updateMatrix();
      tint.set(z.phase===2?0xff9463:action==='stunned'?0xb0beff:0xffffff);
      for(const part of this.batch(kind,far)){
        const {mesh,side}=part;
        if(mesh.count===mesh.instanceMatrix.count)continue;
        if(part.part==='body')mat.copy(pt.matrix);
        else{
          joint.position.set(part.x,part.y,part.z);
          if(part.part==='leg')joint.rotation.set(.49*stride*side+grip*(.18-.23*side*reach),0,side*(.022+.09*grip));
          if(part.part==='trail'){
            // The legs trail passively until the last hip clears the lip.
            const drag=.12*side*sin(.5*cycle)-.23*pull;
            joint.rotation.set(grip*drag-Math.max(0,tilt-z.y),0,.06*grip*side);
          }
          if(part.part==='arm'){
            const idle=crawl?.76+side*.45*stride:
              chant?2.66:action==='smash'?2.98-swing*1.55:kind==='ravenous'?.46-side*.77*stride:
              1.09-.29*stride*side+.57*swing+.17*cos(phase*.66+side);
            const plant=crawl ? 1.26+.59*side*reach-tilt-.37*over
              : (kind==='climber'?2.50:2.32)+.29*side*reach-.85*over;
            joint.rotation.set(idle+(plant-idle)*grip,0,side*((chant?.79:.153)+.16*grip));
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
      if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  }
}
