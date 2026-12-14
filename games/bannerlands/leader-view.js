// A faceted miniature for each commander. Geometry stays in model space so
// the entire sculpture can turn, including the sides and back of the cloak.
// Materials use 0xRRGGBB plus a high bit for burnished metal.
const metal=0x1000000, gold=metal|0xe5ad56, silver=metal|0xacc5d6, iron=metal|0x4d5f72;
const ivory=0xf4dca7, ink=0x1a141d, hide=0x71432b;
const {sin,cos,PI,hypot}=Math;
const circle=PI*2;
function tint(c,f){
  const channel=v=>Math.min(255,(v&255)*f|0);
  return (c&metal)|(channel(c>>16)<<16)|(channel(c>>8)<<8)|channel(c);
}
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
function cross([x,y,z],[u,v,w]){
  const i=y*w-z*v,j=z*u-x*w,k=x*v-y*u,l=hypot(i,j,k)||1;
  return [i/l,j/l,k/l];
}

// Complexion, hair, trim, face width, headgear, facial hair and mantle.
const portraits={
  wolf:     [0xe2aa82,0x676372,silver,1.01,'wolf','full','fur'],
  lion:     [0x9c593c,0x35201e,gold,1.08,'plume','moustache','plate'],
  dragon:   [0xb56c54,0x331b30,metal|0xb87cbd,.97,'horns','mask','spines'],
  stag:     [0xe0a47b,0x8c4227,gold,1.08,'antlers','full','plate'],
  rose:     [0xffc196,0x843b21,gold,.95,'wreath','braids','plate'],
  sun:      [0xb56c41,0x281522,gold,.96,'wrap','braids','silk'],
  kraken:   [0xbb8060,0xb4af9f,metal|0x76b7ac,1.04,'knot','fork','scales'],
  falcon:   [0xdeb18e,0x433134,silver,.97,'wings','clean','plate'],
  flayed:   [0xeab5a5,0x211b27,metal|0xc06b73,.96,'visor','mask','spines'],
  bridge:   [0xd8a078,0xe2d5be,silver,1.02,'towers','moustache','plate'],
  bear:     [0xb97858,0x492821,metal|0xce985e,1.06,'bear','braids','fur'],
  fish:     [0xffbc90,0x683322,silver,.99,'fin','moustache','scales'],
  frog:     [0x9d6847,0x43271e,metal|0xb8a054,.94,'hood','mask','silk'],
  beacon:   [0x8c4e34,0x322121,metal|0xf0ba7c,1.02,'diadem','clean','plate'],
  huntsman: [0xca8b5a,0x61361e,metal|0xc79758,.99,'cap','full','silk'],
  bone:     [0xd79668,0x402922,ivory,1.07,'tusks','fork','fur']
};

function sculpt(house){
  const id=house.sigil;
  const [skin,hair,trim,width,crown,style,coat]=portraits[id]||portraits.wolf;
  const dye=parseInt(house.color.slice(1),16),cloth=parseInt(house.dark.slice(1),16);
  const mail=metal|tint(cloth,1.17);
  const points=[],faces=[],sides=[-1,1];
  function point(x,y,z){
    const p=[x,y,z,0,0,0];
    points.push(p);
    return p;
  }
  function face(c,a,b,d){
    const [x,y,z]=cross(diff(b,a),diff(d,a));
    if(x||y||z)faces.push({a,b,d,x,y,z,red:(c>>16)&255,green:(c>>8)&255,blue:c&255,shiny:!!(c&metal)});
  }
  const panel=(c,...vertices)=>{
    const p=vertices.map(v=>point(...v));
    for(let i=2;i<p.length;i++)face(c,p[0],p[i-1],p[i]);
  };
  function join(c,r,t){
    for(let i=0;i<r.length;i++){
      const j=(i+1)%r.length;
      face(c,r[i],r[j],t[j]);
      face(c,r[i],t[j],t[i]);
    }
  }
  // Rings run from the foot of a surface to its top. Optional offsets
  // let the jaw, fur, crown and mantle follow different profiles.
  function loft(c,rows,n=16){
    let last;
    for(const [y,w,h,z=0,x=0] of rows){
      const ring=[];
      for(let i=0;i<n;i++)ring.push(point(x+w*sin(i*circle/n),y,z+h*cos(i*circle/n)));
      if(last)join(c,last,ring);
      last=ring;
    }
  }
  function oval(c,x,y,z,w,h,d,n=8){
    loft(c,[-1,-.66,0,.66,1].map(t=>{
      const r=Math.sqrt(1-t*t);
      return [y+t*h,w*r,d*r,z,x];
    }),n);
  }
  // Tapered, curved sweeps for braids, split antlers, feathers and filigree.
  function sweep(c,path,n=6){
    let last,U;
    for(let j=0;j<path.length;j++){
      const [x,y,z,r]=path[j];
      const axis=diff(path[Math.min(path.length-1,j+1)],path[Math.max(0,j-1)]);
      const V=cross(axis,U||[0,0,1]);
      U=cross(V,axis);
      const ring=[];
      for(let i=0;i<n;i++){
        const a=r*cos(i*circle/n),b=r*sin(i*circle/n);
        ring.push(point(x+U[0]*a+V[0]*b,y+U[1]*a+V[1]*b,z+U[2]*a+V[2]*b));
      }
      if(last)join(c,last,ring);
      last=ring;
    }
  }
  function jewel(c,x,y,z,r){
    oval(trim,x,y,z,r,r*1.12,r*.43,8);
    oval(c|metal,x,y,z+r*.31,r*.72,r*.79,r*.41,6);
  }
  function band(c,y,w,h){
    loft(c,[[y-h,w*.91,w*.94],[y-h,w,w*1.03],[y+h,w,w*1.03],[y+h,w*.91,w*.94]],24);
  }

  // Folded cape, gorget, layered shoulder guards and a jeweled clasp.
  loft(cloth,[[-1.65,1.06,.51,-.09],[-.97,1.19,.54,-.08],[-.55,.93,.51,-.06],[-.22,.42,.37,-.14],[-.21,0,0]],24);
  for(let i=-4;i<=4;i++){
    const t=i/4,z=t*t*.19;
    sweep(Math.abs(i)===4?trim:tint(cloth,1.12+.15*cos(i*3)),[
      [.233*t,-.279,-.463+z,.027],[.644*t,-.55,-.578+z,.074],
      [.843*t,-.972,-.585+z,.116],[.794*t,-1.663,-.566+z,.094]
    ]);
  }
  for(const s of sides)sweep(trim,[[.49*s,-.45,-.446,.018],[.24*s,-.61,-.627,.019],[0,-.68,-.676,.022]]);
  oval(trim,0,-.711,-.675,.101,.134,.036,8);
  oval(metal|dye,0,-.712,-.711,.064,.092,.036,6);
  loft(coat==='fur'?hide:mail,[[-1.68,.83,.59,.03],[-1.1,.98,.63,.03],[-.62,.73,.46,.04],[-.43,.37,.34],[-.43,0,0]]);
  loft(tint(skin,.64),[[-.63,.34,.31],[-.12,.27,.26],[.24,.32,.32]]);
  const fur=id==='wolf'?0xa3a3a8:id==='bear'?0x734433:0x8f6645;
  const silk=coat==='silk';
  const pelt=crown==='bear'||crown==='wolf',hood=pelt||crown==='hood';
  const helmed=['plume','horns','antlers','wings','visor','fin'].includes(crown);
  for(const s of sides){
    const sw=(c,...path)=>sweep(c,path.map(([x,y,z,r])=>[x*s,y,z,r]));
    const guard=coat==='fur'?fur:silk?cloth:id==='lion'?trim:mail;
    oval(guard,.81*s,-.86,.04,.5,.42,.58,12);
    sw(coat==='fur'?hide:cloth,[.48,-.35,.1,.19],[.58,-.57,.41,.2],[.62,-1,.57,.19],[.52,-1.7,.57,.14]);
    sw(coat==='fur'?ivory:trim,[.41,-.45,.32,.021],[.47,-.74,.64,.027],[.44,-1.15,.7,.022],[.36,-1.67,.61,.02]);
    if(coat==='fur'){
      for(let i=0;i<27;i++){
        const t=i%9/8,b=Math.floor(i/9)*.123,x=.32+.79*t,y=-.297-.255*t-b+.045*cos(i*5),z=.2+.19*sin(t*PI)+b*.89;
        sw(tint(fur,.87+.23*cos(i*7.1)),[x,y,z-.12,0],[x+.04,y-.12,z,.147],[x+.12,y-.24,z+.09,.089],[x+.1+.11*t,y-.427+.084*sin(i*4),z+.13,0]);
      }
      for(let i=1;i<=4;i++){
        const x=i*.103,y=-.89+i*.057;
        sw(ivory,[x,y,.78,.052],[x,y-.09,.79,.047],[x-.02,y-.24,.76,0]);
      }
    }else if(silk){
      for(let i=0;i<5;i++){
        const t=i/4,x=.861+t*.27;
        sw(i%2?cloth:tint(cloth,1.34),[.36,-.294,.082,.091],[x-.022,-.564-.23*t,.374,.173],[x,-.872-.33*t,.44,.152],[x-.022,-1.631,.361,.08]);
      }
      sw(trim,[.645,-.515,.353,.026],[.731,-.791,.592,.028],[.824,-1.143,.585,.026],[.85,-1.635,.494,.023]);
      for(let i=0;i<4;i++)oval(trim,s*(.783+.024*i),-.752-i*.146,.617-.014*i,.029,.044,.026,6);
    }else if(coat==='scales'){
      for(let i=0;i<3;i++)for(let j=0;j<5;j++){
        const t=j*.51,x=.79+.43*sin(t),z=.12+.5*cos(t);
        const y=-.94+i*.13;
        sw((i+j)%2?trim:mail,[x,y+.14,z-.045,.034],[x,y+.033,z,.15],[x+.042,y-.19,z+.068,0]);
      }
    }else{
      for(let i=0;i<3;i++){
        const y=-1.14+i*.2,w=.51-i*.039,x=.83*s;
        loft(guard,[[y,w,.61,.035,x],[y+.19,w-.042,.57,.035,x],[y+.31,w-.18,.42,.035,x],[y+.32,0,0,.035,x]],12);
        loft(trim,[[y-.012,w+.01,.62,.035,x],[y+.024,w+.01,.62,.035,x]],12);
      }
      if(coat==='spines')for(let i=0;i<4;i++){
        const x=.68+i*.15;
        sw(i%2?trim:iron,[x,-.58,.1,.115],[x+.08,-.35,.08,.067],[x+.12+i*.06,-.14-.07*i,-.1,0]);
      }
      for(let i=0;i<3;i++)oval(trim,s*(.89+.14*i),-.63,.643-.06*i*i,.036,.036,.035,6);
      if(id==='falcon'||id==='lion'||id==='rose')for(let i=0;i<4;i++){
        const x=.827+i*.102,y=-.574-.034*i;
        sw(i%2?trim:metal|dye,[x,y,.484,.028],[x+.035,y-.15,.592,.073],[x+.083,y-.414+.034*i,.625,0]);
      }
    }
    for(let i=0;i<2;i++)sw(i?trim:cloth,[.59,-.41,.21,.12-i*.1],[.41,-.56,.53,.15-i*.128],[.19,-.69,.65,.13-i*.11],[0,-.73,.7,.11-i*.09]);
    sw(trim,[.39,-1.04,.71,.018],[.24,-1.15,.72,.028],[0,-1.22,.71,.018]);
  }
  oval(cloth,0,-.48,0,.52,.22,.47,16);
  if(silk){
    for(let i=0;i<3;i++){
      const y=-.361-.091*i;
      sweep(i===1?tint(dye,.71):cloth,[[-.44,y+.046,.136,.108],[-.298,y-.026,.392,.106],[.037,y-.073,.457,.107],[.362,y+.01,.365,.124],[.46,y+.099,.115,.115]]);
    }
  }
  // Embossed clasps and ornaments echo each house emblem.
  if(id==='lion'||id==='sun'||id==='beacon'){
    for(let i=0;i<12;i++){
      const a=i*PI/6,r=i%2?.216:.281;
      sweep(trim,[[.092*sin(a),-.84+.092*cos(a),.812,.039],[r*sin(a),-.84+r*cos(a),.793,0]]);
    }
    jewel(id==='beacon'?0xfa9338:dye,0,-.84,.831,.149);
  }else if(id==='rose'){
    for(let i=0;i<7;i++)oval(i%2?0xca232a:0xec6960,.137*sin(i*circle/7),-.884+.137*cos(i*circle/7),.806,.102,.091,.087,7);
    oval(gold,0,-.884,.885,.09,.09,.065);
  }else if(id==='bone'||id==='bear'){
    oval(ivory,0,-.846,.815,.133,.13,.1);
    for(const s of sides)oval(ink,.053*s,-.843,.907,.038,.032,.013,7);
    for(let i=-2;i<=2;i++)sweep(ivory,[[i*.032,-.921,.875,.021],[i*.031,-1.018+.011*Math.abs(i),.887,.012]]);
  }else{
    jewel(dye,0,-.811,.788,.145);
    for(const s of sides)for(let i=0;i<3;i++){
      const y=-.786-.079*i;
      sweep(i%2?mail:trim,[[.072*s,y-.05,.78,.041],[(.319-i*.052)*s,y,.751,.042],[(.45-i*.082)*s,y+.113,.72,0]]);
    }
  }

  // The face is sculpted separately so broader jaws don't push through
  // a shared visor. All features follow the horizontal face scale.
  const faceStart=points.length,soft=style==='braids'||id==='beacon',jaw=soft?.86:1;
  loft(skin,[[-.32,0,0,.22],[-.285,.18*jaw,.23,.135],[-.19,.34*jaw,.32,.076],[-.03,.4*jaw,.386,.047],[.19,.464,.427,.026],[.32,.462,.41,.02],[.47,.476,.45,.013],[.73,.455,.44],[.92,.317,.31],[1,0,0]],24);
  for(const s of sides){
    const sw=(c,...path)=>sweep(c,path.map(([x,y,z,r])=>[x*s,y,z,r]));
    if(!hood&&!helmed)oval(tint(skin,.89),.447*s,.16,.007,.076,.152,.105);
    if(soft||id==='kraken'){
      sw(gold,[.481,.075,.086,.023],[.495,-.035,.112,.018],[.48,-.136,.107,0]);
      jewel(dye,.482*s,-.097,.113,.053);
    }
    // Almond shaped inset eyes, eyelid, iris, pupil, catchlight and brow.
    const p=(x,y,z)=>[x*s,y,z];
    const eyeStart=points.length;
    panel(tint(skin,.69),p(.056,.363,.444),p(.235,.429,.404),p(.365,.376,.282),p(.266,.246,.38),p(.104,.273,.444));
    panel(0xffe2b6,p(.081,.303,.449),p(.169,.342,.436),p(.26,.345,.392),p(.312,.326,.351),p(.235,.274,.415),p(.143,.274,.445));
    oval(ink,s*.185,.311,.442,.044,.043,.019,10);
    oval(dye,s*.186,.303,.453,.029,.028,.012,8);
    oval(ink,s*.186,.316,.462,.021,.024,.009,8);
    oval(0xfff5cf,s*.185-.009,.326,.471,.009,.009,.004,5);
    sw(ink,[.072,.302,.45,.006],[.16,.343,.444,.011],[.252,.348,.402,.015],[.33,.326,.333,.002]);
    const lift=soft?.025:id==='bridge'||id==='lion'?-.033:0;
    sw(tint(hair,.51),[.05,.37+lift,.47,.018],[.128,.399+lift,.464,soft?.027:.042],[.267,.426+lift*.6,.403,.034],[.374,.383,.29,0]);
    sw(tint(skin,.8),[.143,.25,.44,.001],[.244,.241,.398,.007],[.324,.273,.339,.001]);
    if(id==='bridge'||id==='kraken'||id==='huntsman')for(let i=0;i<2;i++){
      sw(tint(skin,.64),[.203,.232-.033*i,.411,.003],[.286,.22-.023*i,.368,.009],[.368,.256-.013*i,.282,0]);
    }
    for(let i=eyeStart;i<points.length;i++){
      const pt=points[i];
      pt[1]=.296+(pt[1]-.297)*(soft?1:id==='bridge'?.765:.881);
    }
    oval(tint(skin,.77),s*.063,.083,.458,.052,.032,.038,8);
    oval(tint(skin,.35),s*.057,.067,.485,.026,.009,.018,6);
    sw(tint(skin,.52),[0,-.062,.453,.015],[.07,-.064,.446,.012],[.151,-.077,.408,0]);
    if(id==='wolf'||id==='flayed'||id==='bone'){
      if(s===1||id==='bone')sw(id==='bone'?0x6f9baa:0x9c594c,[.27,.234,.389,.007],[.317,.16,.345,id==='bone'?.038:.013],[.331,.03,.309,0]);
    }
  }
  const nose=style==='mask'?.549:soft?.54:.584;
  loft(skin,[[.051,0,0,.469],[.089,.076,.058,nose-.058],[.133,.074,.075,nose-.075],[.324,.045,.046,.433],[.464,.066,.032,.426]],8);
  oval(soft?0xa34e44:tint(skin,.91),0,-.093,.425,.108,.026,.023,10);
  if(style==='fork'||style==='full'||style==='moustache'){
    for(const s of sides){
      if(style!=='moustache'){
        for(let i=0;i<7;i++){
          const t=i/6,x=.41*t,z=.457-.23*t*t,y=-.165+.295*t*t;
          const tip=style==='fork'?-.77+.55*t:-.53+.27*t;
          sweep(tint(hair,.78+.18*cos(i*5)),[[x*s,y+.04,z-.042,0],[x*s,y-.068,z,.091],[x*.85*s,y-.19,z+.028,.092],[(x*.52+(style==='fork'?.102:0))*s,tip,z+.106,0]]);
        }
        if(style==='fork')oval(trim,s*.136,-.521,.522,.093,.052,.085);
      }
      sweep(hair,[[0,.031,.448,.037],[s*.103,.003,.465,.059],[s*.19,-.046,.426,.048],[s*.257,id==='bridge'?-.204:-.109,.393,0]]);
    }
  }else if(style==='mask'){
    loft(cloth,[[-.55,.34,.34],[-.347,.41,.47,.05],[.085,.476,.525,.046],[.125,.478,.539,.04],[.12,.36,.38]],16);
    band(trim,.102,.514,.018);
  }
  if(id==='kraken'){
    sweep(hide,[[-.45,.44,.14,.028],[-.2,.317,.463,.034],[.2,.56,.43,.03],[.46,.71,.11,.036]]);
    oval(hide,-.192,.315,.456,.145,.097,.045);
    oval(trim,-.199,.313,.496,.041,.043,.014,6);
  }
  for(let i=faceStart;i<points.length;i++)points[i][0]*=width;

  // Individual helmets, animal hoods, braids and ornaments. Angular
  // silhouettes remain readable even in the compact house picker.
  const cap=pelt?fur:hood?cloth:helmed?(id==='lion'?gold:id==='falcon'?silver:mail):hair;
  const radius=hood?.612:.54;
  oval(cap,0,.445,-.213,radius,.634,.448,16);
  if(helmed||hood)loft(cap,[[-.18,radius*.79,.33,-.149],[-.065,radius*.931,.406,-.118],[.539,radius,.466,-.065]],18);
  loft(cap,[[.487,radius,.522],[.743,radius,.548],[.925,radius*.76,.4],[1.065,radius*.43,.22],[1.08,0,0]],20);
  if(helmed||hood){
    band(hood?cloth:trim,.526,radius+.017,hood?.044:.035);
    for(const s of sides){
      const w=hood?.161:.104;
      sweep(cap,[[.404*s,.77,.195,w],[.457*s,.416,.218,w],[.442*s,.194,.251,w],[.403*s,hood?-.372:-.192,.278,w*.32]]);
      sweep(hood?tint(cap,1.39):trim,[[.347*s,.546,.426,.023],[.397*s,.231,.352,.026],[.374*s,hood?-.349:-.183,.316,.009]]);
    }
  }else{
    for(let i=0;i<14;i++){
      const a=(i-6.5)*.323,x=sin(a),z=-cos(a);
      sweep(tint(hair,.9+.17*cos(i*5)),[[x*.27,.98,z*.27,.093],[x*.441,.709,z*.462,.111],[x*.476,.403,z*.49,.095],[x*.418,style==='braids'?-.412:.022,z*.43,0]]);
    }
    band(crown==='tusks'?hide:trim,.553,.553,.042);
  }
  if(style==='braids')for(const s of sides){
    for(let i=0;i<10;i++){
      const x=(.442+.032*sin(i*PI*.95))*s;
      oval(i===7?trim:tint(hair,i%2?1:.74),x,.344-i*.111,.201+i*.038,.103-i*.004,.111,.116-i*.005,7);
    }
  }
  for(const s of sides){
    const sw=(c,...path)=>sweep(c,path.map(([x,y,z,r])=>[x*s,y,z,r]));
    switch(crown){
      case 'wolf':
        sw(fur,[.363,.822,.049,.216],[.477,1.062,.039,.143],[.52,1.33,-.056,0]);
        panel(cloth,[.295*s,.939,.247],[.572*s,.94,.246],[.515*s,1.235,.05]);
        sw(silver,[.021,.53,.58,.046],[.329,.566,.489,.066],[.543,.823,.25,0]);
        break;
      case 'bear':
        oval(fur,.447*s,1.017,-.055,.184,.196,.14);
        oval(0x392422,.447*s,1.026,.033,.111,.114,.065);
        oval(tint(fur,1.3),s*.119,.759,.466,.166,.138,.135);
        sw(ivory,[.195,.67,.48,.059],[.2,.574,.495,.043],[.17,.479,.531,0]);
        oval(ink,.277*s,.844,.421,.052,.039,.04);
        oval(gold,.269*s,.851,.459,.019,.015,.012,5);
        break;
      case 'horns':
        sw(iron,[.364,.692,.157,.181],[.565,.823,.074,.154],[.671,1.054,-.134,.118],[.63,1.256,-.34,.064],[.505,1.371,-.431,0]);
        sw(trim,[.501,.803,.088,.169],[.56,.851,.046,.162]);
        for(let i=0;i<3;i++)sw(mail,[.488,.585-i*.161,.13,.124],[.7,.782-i*.185,-.165,.08],[.835,.946-i*.194,-.366,0]);
        break;
      case 'antlers':
        sw(gold,[.345,.721,.113,.126],[.642,.861,.08,.086],[.815,1.114,-.093,.062],[.72,1.414,-.128,0]);
        sw(gold,[.613,.86,.087,.065],[.562,1.048,.195,.053],[.591,1.321,.203,0]);
        sw(gold,[.772,1.041,-.046,.057],[.989,1.129,-.19,.037],[1.039,1.327,-.226,0]);
        break;
      case 'wings':
      case 'fin':
        for(let i=0;i<5;i++){
          const x=.681+i*.072,h=(id==='fish'?.902:1.314)-i*.175;
          sw(i%2?silver:metal|dye,[.43,.493-.042*i,.108,.116],[x*.84,h*.71,.022-.031*i,.093],[x,h,-.183-.082*i,0]);
        }
        jewel(dye,.485*s,.53,.225,.1);
        break;
      case 'tusks':
        sw(ivory,[.415,.515,.241,.113],[.573,.714,.18,.107],[.638,.983,.084,.063],[.615,1.216,.026,0]);
        for(let i=0;i<3;i++){
          const x=.071+.132*i,z=.579-.052*i*i;
          sw(ivory,[x,.531,z,.063],[x*1.195,.733,z-.036,.058],[x*1.13,1.047-i*.126,z-.112,0]);
        }
        break;
      case 'visor':
        sw(trim,[.025,.483,.558,.071],[.248,.555,.499,.089],[.46,.692,.29,.052],[.55,1.116,.154,0]);
        sw(iron,[.013,.53,.555,.065],[.038,.294,.521,.034],[.046,.14,.588,0]);
        break;
      case 'wreath':
      case 'diadem':
        for(let i=0;i<5;i++){
          const a=(i+.5)*.312,x=.532*sin(a),z=.558*cos(a);
          sw(crown==='diadem'?trim:i%2?trim:metal|dye,[x,.54,z,.033],[x*1.19,.677,z*1.032,.072],[x*1.26,crown==='wreath'?.829:1.21-i*.105,z*1.044,0]);
        }
        break;
      case 'hood':
        oval(cloth,.295*s,.83,.366,.161,.149,.131);
        jewel(0xffac41,.307*s,.827,.445,.092);
        break;
    }
  }
  switch(crown){
    case 'plume':
    case 'fin':
      for(let i=0;i<11;i++){
        const a=i*.216-.68;
        sweep(crown==='plume'?tint(dye,.68+.26*cos(i*2)):silver,[[0,.581+.467*cos(a),-.513*sin(a),.078],[0,.564+.66*cos(a),-.758*sin(a),.109],[0,.578+.804*cos(a),-.964*sin(a),.018]]);
      }
      sweep(trim,[[0,.529,.564,.038],[0,.868,.479,.061],[0,1.12,.19,.064],[0,1.118,-.256,.025]]);
      break;
    case 'wrap':
      for(let i=0;i<4;i++)oval(i===1?cloth:tint(dye,.98-.1*i),0,.622+.103*i,-.061,.61-i*.022,.229,.639-i*.037,18);
      sweep(gold,[[-.56,.852,.209,.025],[-.315,.714,.507,.031],[0,.599,.568,.026],[.32,.705,.506,.028],[.569,.795,.208,.019]]);
      break;
    case 'knot':
      oval(hair,0,1.118,-.309,.239,.223,.245,11);
      oval(gold,0,1.034,-.235,.227,.065,.202,10);
      break;
    case 'towers':
      band(mail,.699,.55,.109);
      for(let i=0;i<10;i++){
        const x=.492*sin(i*circle/10),z=.511*cos(i*circle/10);
        loft(silver,[[.694,.11,.11,z,x],[.955,.11,.11,z,x],[.955,0,0,z,x]],6);
      }
      break;
    case 'cap':
      oval(cloth,-.082,.833,-.037,.63,.337,.57,14);
      oval(tint(cloth,1.18),0,.612,.07,.675,.102,.661,16);
      for(let i=0;i<3;i++)sweep(i===1?dye:ivory,[[-.395,.574,.344,.027],[-.585,.848,.229,.064],[-.714-i*.086,1.012,.111,.085],[-.716-i*.151,1.352-i*.109,-.068,0]]);
      break;
    case 'bear':
      oval(ink,0,.823,.578,.108,.061,.072);
      break;
    case 'wreath':
      for(let i=0;i<7;i++)oval(i%2?0xd43e35:0x962a2c,.098*cos(i*circle/7),.6+.091*sin(i*circle/7),.575,.072,.068,.05);
      break;
  }
  if(!['bear','tusks','visor','knot','cap'].includes(crown))jewel(id==='beacon'?0xff9d28:dye,0,.583,.592,.093);
  return {points,faces,top:points.reduce((highest,p)=>Math.max(highest,p[1]),0)};
}

// The picker needs just one small, transparent 3D viewport. A depth buffer
// keeps thin ornaments and overlapping layers correct even without WebGL.
function paint(model,yaw,frame,depth,dragging){
  const {width:w,height:h,data}=frame;
  const scale=Math.min(w/2.24,h/(model.top+1.64)),cy=h-1.545*scale;
  const u=cos(yaw),v=sin(yaw);
  const px=new Uint32Array(data.buffer);
  depth.fill(-Infinity);
  px.fill(0);
  for(const p of model.points){
    const z=p[2]*u-p[0]*v;
    p[3]=w*.5+(p[0]*u+p[2]*v)*scale;
    p[4]=cy-(p[1]-.055*z)*scale;
    p[5]=z;
  }
  for(const f of model.faces){
    const a=f.a,b=f.b,d=f.d,dx=b[3]-a[3],dy=b[4]-a[4],ex=d[3]-a[3],ey=d[4]-a[4];
    const area=dx*ey-dy*ex;
    if(Math.abs(area)<.025)continue;
    const left=Math.max(0,Math.ceil(Math.min(a[3],b[3],d[3]))),right=Math.min(w-1,Math.floor(Math.max(a[3],b[3],d[3])));
    const top=Math.max(0,Math.ceil(Math.min(a[4],b[4],d[4]))),bottom=Math.min(h-1,Math.floor(Math.max(a[4],b[4],d[4])));
    if(left>right||top>bottom)continue;
    // Warm key and cool bounce. Polish is restricted to armor and gems.
    const sign=area<0?1:-1;
    const nx=(f.x*u+f.z*v)*sign,ny=f.y*sign,nz=(f.z*u-f.x*v)*sign;
    const key=Math.max(0,-.65*nx+.49*ny+.58*nz);
    const glow=Math.max(0,.78*nx+.54*ny-.31*nz);
    const rim=glow*glow*glow,sky=.5+.5*ny;
    const spec=Math.pow(Math.max(0,-.37*nx+.271*ny+.887*nz),f.shiny?25:15)*(f.shiny?155:13);
    const red=Math.min(255,f.red*(.24+.28*sky+.91*key)+spec+83*rim);
    const green=Math.min(255,f.green*(.27+.31*sky+.84*key)+spec*.93+133*rim);
    const blue=Math.min(255,f.blue*(.42+.31*sky+.62*key)+spec*.86+180*rim);
    const rgba=0xff000000|(blue<<16)|(green<<8)|red;
    const x1=ey/area,y1=-ex/area,x2=-dy/area,y2=dx/area;
    for(let y=top;y<=bottom;y++){
      let s=x1*(left-a[3])+y1*(y-a[4]),t=x2*(left-a[3])+y2*(y-a[4]);
      for(let i=y*w+left,last=y*w+right;i<=last;i++,s+=x1,t+=x2){
        if(s<-.00001||t<-.00001||s+t>1.00001)continue;
        const z=a[5]+s*(b[5]-a[5])+t*(d[5]-a[5]);
        if(z>depth[i]){depth[i]=z;px[i]=rgba;}
      }
    }
  }
  // A short contact shadow underneath raised details. Only evaluate on the
  // final frame. The smaller drag buffer prioritizes responsive rotation.
  if(dragging)return;
  const k=Math.max(1,Math.round(.029*scale)),above=k*w;
  for(let y=k;y<h-k;y++){
    for(let i=y*w+k,last=y*w+w-k;i<last;i++){
      const z=depth[i];
      if(z===-Infinity)continue;
      const sample=z+.054;
      const shade=1-(depth[i-k]>sample?.069:0)-(depth[i+k]>sample?.038:0)
        -(depth[i-above]>sample?.109:0)-(depth[i+above]>sample?.026:0)
        -(depth[i-above-k]>sample?.085:0);
      if(shade<1){
        data[i*4]*=shade;
        data[i*4+1]*=shade;
        data[i*4+2]*=shade;
      }
    }
  }
}

const viewers=new WeakMap();
export function showLeader(canvas,house){
  if(!canvas||!house)return;
  const previous=viewers.get(canvas);
  if(previous?.sigil===house.sigil)return previous.dispose;
  previous?.dispose();
  const ctx=canvas.getContext('2d');
  if(!ctx?.createImageData)return;
  let model,frame,depth,scheduled=0,drag=null,yaw=-.35;
  function draw(){
    scheduled=0;
    if(!canvas.isConnected){dispose();return;}
    if(document.hidden)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h){
      // ResizeObserver reports zero when the menu closes. Let battles use
      // the model and pixel buffer memory until the player opens it again.
      model=frame=depth=drag=null;
      return;
    }
    const factor=Math.min(drag?1.5:2.5,(drag?320:560)/Math.max(w,h));
    const width=Math.round(w*factor),height=Math.round(h*factor);
    if(!frame||width!==frame.width||height!==frame.height){
      canvas.width=width;
      canvas.height=height;
      frame=ctx.createImageData(width,height);
      depth=new Float32Array(width*height);
    }
    model??=sculpt(house);
    paint(model,yaw,frame,depth,!!drag);
    ctx.putImageData(frame,0,0);
  }
  function request(){
    if(!scheduled)scheduled=requestAnimationFrame(draw);
  }
  function press(event){
    if(event.button!==0||drag)return;
    drag={id:event.pointerId,x:event.clientX,angle:yaw};
    canvas.setPointerCapture?.(event.pointerId);
  }
  function move(event){
    if(drag?.id!==event.pointerId)return;
    yaw=drag.angle+(event.clientX-drag.x)*circle/Math.max(1,canvas.clientWidth);
    request();
  }
  function release(event){
    if(drag?.id===event.pointerId){drag=null;request();}
  }
  function key(event){
    if(event.key==='Home')yaw=-.35;
    else if(event.key==='ArrowLeft')yaw-=PI/12;
    else if(event.key==='ArrowRight')yaw+=PI/12;
    else return;
    event.preventDefault();
    event.stopPropagation();
    request();
  }
  // No animation loop. Once displayed, the bust costs nothing until its
  // size, orientation or house changes, including while a battle is running.
  const events={pointerdown:press,pointermove:move,pointerup:release,pointercancel:release,lostpointercapture:release,keydown:key};
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(request):null;
  function dispose(){
    if(viewers.get(canvas)?.dispose!==dispose)return;
    viewers.delete(canvas);
    observer?.disconnect();
    document.removeEventListener('visibilitychange',request);
    for(const [name,fn] of Object.entries(events))canvas.removeEventListener(name,fn);
    if(scheduled)cancelAnimationFrame(scheduled);
  }
  for(const [name,fn] of Object.entries(events))canvas.addEventListener(name,fn);
  document.addEventListener('visibilitychange',request);
  observer?.observe(canvas);
  viewers.set(canvas,{sigil:house.sigil,dispose});
  request();
  return dispose;
}
