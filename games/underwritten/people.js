// AsianWide / Bangkok branch. One indexed, vertex-painted skin per employee.
// Front is +Z. Bones are authored in model space, so every prop can use the
// same measurements as the clothes and face it sits on.
const staff = {
  // skin, hair, shirt, trousers, trim, hairstyle, accessories
  McGoofy: ['efac7e','452437','fff9eb','294d82','f65749','tuft','tie rolled freckles'],
  Mali:    ['eaa071','492136','ffbd45','126a68','d93443','bun','skirt gold scarf'],
  Arun:    ['b96d4a','261e32','1da69e','24334f','ffd151','curls','rolled stubble'],
  Nida:    ['ffd0a3','422743','ff8070','453b75','ffda4a','pigtails','skirt round'],
  Dao:     ['d8895a','38213a','9bdede','3367a0','f84861','pony','skirt gold flower'],
  Jin:     ['f2b181','20243a','9aacff','3b3569','ffb736','part','round bow'],
  Lek:     ['d68f64','4d4146','9db451','434552','853f35','bald','round stache'],
  Kwan:    ['ce8058','59223e','943f72','462e58','f7c755','bob','skirt jacket gold'],
  Somchai: ['c1805a','46414b','243c65','232e49','cf3b43','silver','tie jacket stache'],
  Pim:     ['f4ad85','67313c','20af98','184564','ffb343','band','skirt scarf'],
  Beam:    ['dda378','3e2a44','5891de','233356','ffbf33','fringe','phones rolled']
};
const shared = new WeakMap(), tau = Math.PI * 2, {sin,cos,max,min} = Math;
const sat = v => max(0,min(1,v));
function build(T, look) {
  const [skin,hair,shirt,pants,trim,style,features] = look;
  const has = s => features.includes(s);
  const girl=has('skirt'), ink='291c2d', white='fffdf4', shoe=girl?'44233b':'26263b';
  const shade=(c,x)=>new T.Color('#'+c).multiplyScalar(x).getHexString();
  const blush=new T.Color('#'+skin).lerp(new T.Color(0xe24c42),.45).getHexString();
  const low=shade(hair,.57), high=shade(hair,1.62), warm=shade(skin,.85);
  const V=[], C=[], I=[], B=[], W=[], bones=[], colormap=new Map();
  const joint=(name,parent,x,y,z=0)=>{
    bones.push({name,parent,x,y,z});
    return bones.length-1;
  };
  const hip=joint('hip',-1,0,.533), body=joint('body',hip,0,.586);
  const head=joint('head',body,0,1.099), mouth=joint('mouth',head,0,1.274,.34);
  const tag=joint('tag',body,.102,.926,.134), tie=joint('tie',body,0,1.005,.157);
  const leg=[],shin=[],foot=[],arm=[],forearm=[],eye=[],brow=[];
  for(let i=0;i<2;i++){
    const s=2*i-1,x=s*.102;
    leg[i]=joint('leg'+i,hip,x,.533);
    shin[i]=joint('shin'+i,leg[i],x,.313);
    foot[i]=joint('foot'+i,shin[i],x,.093);
    arm[i]=joint('arm'+i,body,s*.215,.962);
    forearm[i]=joint('elbow'+i,arm[i],s*.261,.767);
    eye[i]=joint('eye'+i,head,s*.135,1.388,.333);
    brow[i]=joint('brow'+i,head,s*.135,1.490,.320);
  }
  function vertex(b,c,x,y,z,v=1){
    if(!colormap.has(c)) colormap.set(c,new T.Color('#'+c));
    const k=colormap.get(c);
    V.push(x,y,z); C.push(k.r*v,k.g*v,k.b*v); B.push(b,0,0,0); W.push(1,0,0,0);
    return V.length/3-1;
  }
  // Join two rings in winding order. A one-vertex ring closes a pole.
  function join(a,b){
    for(let i=0,n=max(a.length,b.length);i<n;i++){
      const j=(i+1)%n,p=a[i%a.length],q=b[i%b.length];
      if(a.length>1) I.push(p,a[j],q);
      if(b.length>1) I.push(a[j%a.length],b[j],q);
    }
  }
  // Rows [height, half width, half depth, forward offset, brightness].
  function lathe(b,c,x,z,rows,n=10){
    let prev;
    for(const [y,w,d,dz=0,f=1] of rows){
      const row=[];
      for(let j=0;j<(w?n:1);j++) row.push(vertex(b,c,x+w*sin(tau*j/n),y,z+dz+d*cos(tau*j/n),f));
      if(prev)join(prev,row); prev=row;
    }
  }
  function ball(b,c,x,y,z,rx,ry,rz,roll=0,yaw=0,n=9,m=6){
    const co=cos(roll),si=sin(roll),cy=cos(yaw),sy=sin(yaw);
    let prev;
    for(let i=0;i<=m;i++){
      const row=[],u=Math.PI*(i/m-.5),r=cos(u),dy=ry*sin(u);
      for(let j=0;j<((i&&i<m)?n:1);j++){
        const a=tau*j/n,dx=rx*r*sin(a),dz=rz*r*cos(a),h=dx*co-dy*si;
        row.push(vertex(b,c,x+h*cy+dz*sy,y+dx*si+dy*co,z+dz*cy-h*sy,.92+.08*sin(u)));
      }
      if(prev)join(prev,row); prev=row;
    }
  }
  // Tapered swept strokes for hair locks, seams, smile, eyewear and laces.
  function stroke(b,c,points,r,n=6){
    const vector=p=>new T.Vector3(p[0],p[1],p[2]);
    let prev,normal;
    for(let i=0;i<points.length;i++){
      const p=points[i],w=p[3]??r,axis=vector(points[min(i+1,points.length-1)])
        .sub(vector(points[max(0,i-1)])).normalize();
      if(!normal||Math.abs(normal.dot(axis))>.95)
        normal=Math.abs(axis.z)<.8?new T.Vector3(0,0,1):new T.Vector3(0,1,0);
      normal.addScaledVector(axis,-normal.dot(axis)).normalize();
      const side=axis.clone().cross(normal),row=[];
      for(let j=0;j<(w?n:1);j++){
        const a=w*sin(tau*j/n),d=w*cos(tau*j/n);
        row.push(vertex(b,c,p[0]+side.x*a+normal.x*d,p[1]+side.y*a+normal.y*d,p[2]+side.z*a+normal.z*d));
      }
      if(prev)join(prev,row); prev=row;
    }
  }
  function patch(b,c,points){
    // Front-facing tailoring and ID details
    const ids=points.map(p=>vertex(b,c,...p));
    for(let i=2;i<ids.length;i++) {
      const [a,d,e]=[points[0],points[i-1],points[i]];
      const ccw=(d[0]-a[0])*(e[1]-a[1])>(d[1]-a[1])*(e[0]-a[0]);
      I.push(ids[0],ids[ccw?i-1:i],ids[ccw?i:i-1]);
    }
  }
  function rect(b,c,x,y,z,w,h) {
    patch(b,c,[[x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z]]);
  }
  // Shoes, trouser pleats, overshirt, rolled cuffs and mitten thumbs.
  ball(hip,pants,0,.544,0,.209,.089,.152);
  if(girl) {
    const start=V.length/3;
    lathe(hip,pants,0,0,[[.315,0,0],[.315,.259,.213,0,.75],[.336,.263,.218,0,1.12],[.352,.261,.215],[.615,.221,.178],[.641,0,0]],20);
    // Blend the hem with both thigh bones so knees never pierce the skirt.
    for(let j=start;j<V.length/3;j++) {
      const weight=sat((.57-V[j*3+1])/.268),right=sat(.5+V[j*3]*4.63);
      B[j*4+1]=leg[0]; B[j*4+2]=leg[1];
      W[j*4]=1-weight; W[j*4+1]=weight*(1-right); W[j*4+2]=weight*right;
    }
  }
  for(let i=0;i<2;i++){
    const s=2*i-1,x=s*.102;
    if(!girl)ball(leg[i],pants,x,.418,0,.106,.174,.121);
    if(girl){
      ball(leg[i],skin,x,.418,0,.076,.167,.084);
      ball(shin[i],skin,x,.256,0,.073,.164,.076);
    }else{
      lathe(shin[i],pants,x,0,[[.131,0,0],[.134,.091,.091,0,.72],[.159,.094,.10],[.319,.102,.104],[.375,.072,.074],[.395,0,0]]);
      ball(shin[i],trim,x,.12,0,.073,.055,.072);
    }
    lathe(foot[i],shoe,x,0,[[.007,0,0,.041],[.009,.098,.145,.045,.52],[.033,.108,.156,.045,.6],[.052,.109,.157,.045],[.103,.103,.147,.04],[.145,.084,.087,0],[.155,0,0]],12);
    ball(foot[i],shade(shoe,2.05),x,.123,.105,.065,.011,.025);
    ball(arm[i],shirt,s*.239,.868,0,.087,.17,.095,s*.19);
    const rolled=has('rolled');
    ball(forearm[i],rolled?skin:shirt,s*.265,.703,0,.073,.127,.076,s*.06);
    lathe(forearm[i],rolled?shade(shirt,.83):white,s*.264,0,
      (rolled?[[.715,0,0],[.72,.084,.087],[.777,.09,.091],[.779,0,0]]:
      [[.601,0,0],[.604,.072,.076],[.641,.078,.078],[.645,0,0]]),9);
    ball(forearm[i],skin,s*.27,.571,.008,.08,.092,.084);
    ball(forearm[i],skin,s*.235,.594,.074,.039,.051,.041,s*-.25);
  }
  lathe(body,shirt,0,0,[[.597,0,0],[.60,.183,.141,0,.75],[.638,.217,.169],[.764,.219,.176],
    [.928,.225,.16],[.996,.203,.137],[1.043,.138,.115],[1.044,0,0]],16);
  lathe(body,skin,0,0,[[1.005,.104,.094,0,.52],[1.145,.104,.094,0,.7]],12);
  if(!girl){
    lathe(hip,shoe,0,0,[[.574,.223,.171],[.615,.218,.17]],14);
    rect(hip,'edaf53',0,.594,.173,.034,.02);
  }
  if(has('jacket'))patch(body,white,[[-.133,1.022,.128],[.133,1.022,.128],[0,.712,.191]]);
  for(const s of [-1,1]){
    patch(body,white,[[0,1.006,.161],[s*.107,1.052,.091],[s*.149,.99,.131],[s*.077,.897,.171]]);
    if(has('jacket'))stroke(body,shade(shirt,1.6),[[s*.15,1.008,.115],[s*.11,.897,.16],[0,.716,.188]],.013);
  }
  if(has('tie')){
    ball(tie,trim,0,.975,.173,.043,.041,.034);
    patch(tie,trim,[[-.023,.96,.181],[.023,.96,.181],[.046,.731,.196],[0,.68,.197],[-.046,.731,.196]]);
    patch(tie,shade(trim,1.52),[[-.04,.792,.198],[.041,.828,.198],[.042,.803,.198],[-.04,.768,.198]]);
  }else if(has('bow')||has('scarf')){
    for(const s of [-1,1])ball(tie,trim,s*.059,.988,.171,.064,.044,.031,s*.28);
    ball(tie,shade(trim,.75),0,.985,.181,.035,.032,.033);
    if(has('scarf'))stroke(tie,trim,[[0,.981,.174,.021],[-.041,.91,.184,.032],[-.105,.851,.182,.023],[-.14,.838,.172,0]]);
  }else{
    for(const y of [.927,.84,.753,.666]) ball(body,white,0,y,.179,.015,.015,.009,0,0,6,4);
  }
  // A contrasting badge on a loop of woven cord.
  stroke(body,'17777c',[[.092,1.051,-.059],[.16,1.025,.084],[.123,.929,.154],[.088,.882,.18]],.011);
  stroke(body,'17777c',[[-.11,1.04,-.063],[-.166,1.015,.085],[-.14,.916,.156],[.085,.882,.197]],.009);
  rect(tag,'1c686d',.11,.824,.20,.055,.07);
  rect(tag,white,.11,.829,.203,.049,.047);
  rect(tag,trim,.11,.86,.205,.048,.012);
  rect(tag,'2a5d70',.091,.814,.205,.018,.019);
  rect(tag,'8da2af',.133,.823,.205,.012,.005);
  rect(tag,'8da2af',.133,.808,.205,.012,.004);
  // Soft cheeks, distinct lower jaw and a slightly flattened forehead.
  lathe(head,skin,0,0,[[1.06,0,0,.045,.74],[1.09,.156,.13,.06,.79],[1.139,.244,.225,.044,.91],
    [1.20,.305,.275,.036,.98],[1.285,.357,.318,.024],[1.375,.371,.338,.015],[1.458,.367,.336,.01],
    [1.545,.348,.32,.004],[1.635,.304,.29],[1.70,.21,.20],[1.74,0,0]],24);
  for(let i=0;i<2;i++){
    const s=2*i-1,x=s*.135,a=s*.342,e=eye[i];
    ball(head,skin,s*.359,1.36,0,.08,.096,.064,s*-.18);
    ball(head,blush,s*.39,1.357,.045,.032,.05,.019,0,s*.155);
    if(has('gold'))ball(head,'ffd448',s*.397,1.276,.045,.027,.037,.028);
    ball(head,blush,s*.236,1.307,.265,.064,.034,.011,0,s*.64);
    if(has('freckles')) for(const k of [-1,0,1])ball(head,'b16149',s*(.208+.028*k),1.31+.014*Math.abs(k),.301-.021*k,.008,.008,.007,0,0,5,4);
    ball(e,white,x,1.388,.326,.057,.073,.022,0,a,12,8);
    ball(e,ink,x,1.388,.338,.044,.065,.022,0,a,12,8);
    ball(e,'83473e',x+s*.005,1.353,.352,.026,.018,.008,0,a,8,5);
    ball(e,white,x-.01,1.416,.359-s*.003,.014,.014,.007,0,a,7,5);
    if(girl)stroke(e,ink,[[s*.1,1.431,.342,.002],[s*.137,1.451,.336,.01],[s*.177,1.434,.314,.01],[s*.207,1.455,.295,0]]);
    stroke(brow[i],low,[[s*.069,1.48,.341,.004],[s*.105,1.498,.333,.015],[s*.154,1.503,.314,.017],[s*.207,1.482,.283,0]]);
    if(has('round')){
      const circle=[];
      for(let k=0;k<=18;k++){
        const t=tau*k/18;
        circle.push([x+.103*sin(t),1.389+.1*cos(t),.385-.029*sin(t)*s]);
      }
      stroke(head,ink,circle,.011);
      stroke(head,ink,[[s*.234,1.398,.357],[s*.324,1.409,.24],[s*.38,1.416,.049]],.01);
    }
  }
  if(has('round'))stroke(head,ink,[[-.035,1.39,.41],[0,1.4,.421],[.035,1.39,.41]],.01);
  ball(head,warm,0,1.339,.352,.035,.027,.032);
  stroke(head,'6a2930',[[-.083,1.283,.338,.005],[-.049,1.266,.344,.01],[0,1.259,.346,.011],[.048,1.268,.344,.011],[.085,1.287,.338,.005]]);
  ball(mouth,'642137',0,1.258,.347,.067,.045,.009,0,0,12);
  ball(mouth,'ff7773',0,1.237,.353,.041,.018,.006);
  ball(mouth,white,0,1.277,.353,.05,.014,.006);
  if(has('stache'))for(const s of [-1,1])ball(head,hair,.062*s,1.307,.35,.079,.031,.021,-s*.19);
  if(has('stubble'))for(const s of [-1,1])for(let i=0;i<5;i++) {
    const x=.057+i*.029;
    ball(head,'7e432f',s*x,1.182+i*.009,.306-.38*x*x/.3,.008,.012,.007,0,0,5,4);
  }
  // A continuous cap with an asymmetric hairline. Hair below the upper
  // dome hugs the skull instead of exposing it at the sides and nape.
  const bald=style==='bald',long=style==='band'||style==='bob';
  let prev=[];
  for(let i=0;i<=10;i++) {
    const row=[];
    for(let k=0;k<(i===10?1:28);k++){
      const a=tau*k/28,f=cos(a),u=sin(a),h=sat((f+.3)/.87);
      let base=1.26+.362*h+.023*u+.014*sin(7*a);
      if(long)base-=.18*(1-h);
      if(bald)base+=.072*sat(f+.06);
      const y=base+(1.831-base)*sin(i*Math.PI/20);
      const d=(y-1.484)/.347,rad=Math.sqrt(max(0,1-max(0,d)**2));
      const w=(i===0?.79:1)*(long?1.08:1)*rad;
      row.push(vertex(head,bald&&d>.54?skin:hair,.406*w*u,y,.385*w*f-.021,
        (.77+.2*d+.095*cos(a*8))*(i===0?.65:1)));
    }
    if(prev.length)join(prev,row); prev=row;
  }
  for(const s of [-1,1]){
    if(!bald)ball(head,style==='silver'?'b7b3ba':hair,s*.328,1.524,.108,.064,.145,.126,-s*.17);
    if(long)ball(head,hair,s*.331,1.398,.046,.101,.317,.195,s*-.036);
  }
  if(style==='tuft'){
    for(let j=0;j<5;j++){
      const x=(j-2)*.121;
      ball(head,hair,x,1.653+.03*cos(j),.25-.066*Math.abs(j-2),.128,.132,.108,-.41);
      stroke(head,j===2?high:hair,[[x-.046,1.717,.276,.014],[x,1.65,.34-.02*Math.abs(j-2),.057],
        [x-.082,1.535+.022*cos(j*2),.308-.02*Math.abs(j-2),0]],0,8);
    }
    for(const s of [-1,1]){
      stroke(head,hair,[[s*.22,1.65,.065,.105],[s*.33,1.675,.035,.089],[s*.467,1.726,.011,0]],0,9);
      // Two cowlicks visible from the chase camera.
      stroke(head,hair,[[.035,1.741,-.026,.11],[.121*s,1.837,-.038,.072],[.247*s,1.889,-.088,0]],0,9);
      ball(head,hair,s*.23,1.504,-.259,.142,.206,.099,s*.51);
    }
    stroke(head,high,[[-.211,1.763,.16,0],[-.136,1.809,.114,.021],[-.021,1.825,.068,0]]);
  }else if(style==='curls'){
    for(let i=0;i<12;i++) {
      const u=i*tau/12;
      ball(head,hair,.301*sin(u),1.627+.045*sin(3*u),.288*cos(u),.123,.127,.118);
    }
    for(const s of [-1,1])ball(head,high,.129*s,1.732,-.09,.154,.133,.177);
  }else if(style==='fringe'){
    for(let i=-3;i<=3;i++)ball(head,hair,i*.085,1.636,.283-.013*i*i,.091,.124+.022*cos(i*2),.085,-.32);
  }else if(!bald){
    const c=style==='silver'?'888388':hair;
    ball(head,c,-.111,1.673,.242,.25,.12,.122,.32,0,14,8);
    ball(head,hair,.205,1.647,.211,.168,.096,.114,-.63,0,13,8);
    stroke(head,style==='silver'?'bebabe':high,[[-.28,1.638,.314,0],[-.168,1.69,.363,.013],[-.075,1.726,.362,.014],[.046,1.763,.306,0]]);
  }
  if(style==='bun'||style==='pony'||style==='pigtails'){
    const bun=style==='bun',pair=style==='pigtails';
    for(const s of pair?[-1,1]:[0]){
      const x=.366*s,y=bun?1.735:1.527,z=pair?-.172:-.304;
      ball(head,trim,x,y,z,.149,.127,.115);
      ball(head,hair,x*1.118,y+(bun?.055:-.075),z-.106,.182,bun?.175:.201,.174,.19*s,0,12,8);
      if(!bun)stroke(head,hair,[[x*1.08,y-.096,z-.14,.123],[x*1.25,y-.283,z-.166,.145],[x*1.31+.082,y-.5,z-.199,0]],0,9);
      if(bun) {
        stroke(head,'fdd14e',[[-.214,1.65,-.372],[.208,1.911,-.381]],.018);
        ball(head,trim,.211,1.916,-.381,.049,.052,.052);
      }
    }
  }
  if(bald){
    ball(head,skin,0,1.607,.031,.322,.215,.291,0,0,20,12);
    ball(head,shade(skin,1.18),-.097,1.753,.227,.051,.021,.014,.31,-.24);
  }
  if(has('flower')||style==='bun'){
    for(let i=0;i<5;i++)ball(head,white,-.306+.052*sin(tau*i/5),1.591+.052*cos(tau*i/5),.269,.032,.036,.021);
    ball(head,'ffb933',-.306,1.59,.287,.032,.031,.02);
  }
  if(style==='band'||has('phones')){
    const band=[];
    for(let j=0;j<=15;j++)band.push([.422*cos(Math.PI*j/15),1.44+.39*sin(Math.PI*j/15),.039]);
    stroke(head,trim,band,.038,8);
    if(has('phones'))for(const s of [-1,1]){
      ball(head,ink,s*.415,1.411,.009,.069,.122,.113);
      ball(head,trim,s*.451,1.411,.009,.056,.096,.088);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(V,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(B,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(W,4));
  geo.setIndex(I); geo.computeVertexNormals();
  return {geo,bones};
}

// Soft contact without a shadow map or generated images. The opacity falls
// to zero along the outer ring, including on low-power mobile renderers.
function resources(T) {
  const geo=new T.BufferGeometry(),pos=[],rgba=[],index=[];
  for(let i=0;i<=4;i++)for(let j=0;j<20;j++) {
    const a=tau*j/20,p=i*20+j,q=i*20+(j+1)%20;
    pos.push(sin(a)*.118*i,.009,cos(a)*.081*i);
    rgba.push(.046,.029,.077,[.41,.33,.2,.062,0][i]);
    if(i)index.push(p-20,p,q,p-20,q,q-20);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  geo.setIndex(index);
  return {models:new Map(),shadow:geo,shadowMat:new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide,forceSinglePass:true
  }),material:new T.MeshStandardMaterial({vertexColors:true,roughness:.79,metalness:0})};
}

// Both deliveries are physical, two-sided models with a readable silhouette
// from above as well as the overhead chase view. Flatten each to one draw.
function deliveryGeometry(T, parcel) {
  const positions=[],colors=[],faces=[];
  const navy=0x243c62,red=0xe8413e,ivory=0xfff8df,teal=0x118583;
  function polygon(hex,...points) {
    const c=new T.Color(hex),base=positions.length/3;
    for(const p of points){positions.push(...p);colors.push(c.r,c.g,c.b)}
    for(let k=2;k<points.length;k++)faces.push(base,base+k-1,base+k);
  }
  function block(hex,x,y,z,w,h,d) {
    const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,f=z+d/2,r=z-d/2;
    polygon(hex,[a,l,f],[b,l,f],[b,t,f],[a,t,f]);
    polygon(hex,[b,l,r],[a,l,r],[a,t,r],[b,t,r]);
    polygon(hex,[b,l,f],[b,l,r],[b,t,r],[b,t,f]);
    polygon(hex,[a,l,r],[a,l,f],[a,t,f],[a,t,r]);
    polygon(hex,[a,t,f],[b,t,f],[b,t,r],[a,t,r]);
    polygon(hex,[a,l,r],[b,l,r],[b,l,f],[a,l,f]);
  }
  function disc(hex,x,y,z,r) {
    polygon(hex,...Array.from({length:18},(_,j)=>[x+r*cos(tau*j/18),y+r*sin(tau*j/18),z]));
  }
  function label(x,y,z,side=1) {
    block(ivory,x,y,z,.258,.138,.003);
    block(teal,x-.059,y+.037,z+.003*side,.107,.018,.003);
    for(let j=0;j<3;j++)block(navy,x-.046-j*.008,y+.009-.021*j,z+.003*side,.136-.016*j,.008,.003);
    for(let j=0;j<9;j++)block(navy,x+.042+j*.009,y,z+.003*side,j%3?.003:.006,.082,.003);
  }
  if(parcel){
    // Corrugated carton, folded flaps, gummed tape, routing slip and "this way up".
    block(0xc78747,0,0,0,.505,.311,.325);
    block(0x9f562a,0,.107,0,.51,.016,.33);
    block(0xe5ad66,0,.135,0,.513,.05,.332);
    block(0x804925,0,.161,0,.514,.004,.009);
    block(0xffce70,0,.103,0,.071,.124,.337);
    block(0xffce70,0,-.118,0,.071,.077,.333);
    block(0xf9cd74,0,-.012,0,.514,.038,.334);
    label(-.067,.012,.171);
    for(const s of [-1,1]){
      block(navy,.17+s*.031,.004,.17,.019,.102,.006);
      polygon(navy,[.143+s*.031,.041,.174],[.197+s*.031,.041,.174],[.17+s*.031,.083,.174]);
      block(red,s*.26,.029,.093,.006,.087,.084);
      block(ivory,s*.261,.134,0,.005,.048,.111);
      block(teal,s*.174,.162,-.077,.077,.005,.069);
    }
    block(navy,.17,-.056,.17,.102,.012,.006);
    block(ivory,-.14,.166,.024,.144,.004,.171);
    for(let j=0;j<6;j++)block(navy,-.155,.17,-.037+.013*j,.08,.003,j%2?.003:.008);
  }else{
    // Two envelopes. Cream airmail border, tucked flap, wax seal and address.
    block(0xb77938,-.028,.029,-.04,.777,.488,.025);
    block(0xffc34b,-.029,.034,-.035,.77,.492,.025);
    block(0xd19b55,0,0,0,.799,.482,.046);
    block(ivory,0,.005,0,.789,.474,.05);
    for(let j=0;j<16;j++){
      const x=-.38+j*.049;
      for(const y of [-.228,.213])block(j%2?red:navy,x,y,0,.03,.021,.052);
    }
    polygon(0xc98938,[-.391,.206,.028],[0,-.121,.028],[.391,.206,.028]);
    polygon(0xffd682,[-.391,.214,.03],[0,-.102,.03],[.391,.214,.03]);
    disc(0xb12b34,0,-.06,.032,.079);
    disc(red,0,-.05,.034,.071);
    disc(0xff9868,0,-.05,.036,.053);
    disc(0xce3531,0,-.05,.038,.041);
    polygon(ivory,[-.025,-.06,.04],[.025,-.06,.04],[0,-.022,.04]);
    label(.231,-.117,.031);
    label(-.055,-.027,-.056,-1);
    block(red,.28,.193,-.056,.092,.096,.003);
    block(ivory,.28,.192,-.06,.055,.066,.003);
    block(teal,.28,.192,-.064,.044,.043,.003);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);geo.computeVertexNormals();
  return geo;
}

export function makePerson(T,name='McGoofy') {
  if(!shared.has(T))shared.set(T,resources(T));
  const cache=shared.get(T),person=new T.Group();
  person.name=name;
  let seed=0;
  for(const ch of name)seed=(seed*31+ch.charCodeAt(0))>>>0;
  const key=Object.hasOwn(staff,name)?name:['Arun','Pim','Jin','Dao','Nida'][seed%5];
  if(!cache.models.has(key))cache.models.set(key,build(T,staff[key]));
  const {geo,bones}=cache.models.get(key),mesh=new T.SkinnedMesh(geo,cache.material);
  const byName={},list=[];
  for(const {name,parent,x,y,z} of bones) {
    const joint=new T.Bone(),base=bones[parent];
    joint.name=name;
    joint.position.set(x-(base?.x??0),y-(base?.y??0),z-(base?.z??0));
    (list[parent]||mesh).add(joint);
    byName[name]=joint; list.push(joint);
  }
  mesh.bind(new T.Skeleton(list));
  mesh.castShadow=key==='McGoofy';
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.31);
  const shadow=new T.Mesh(cache.shadow,cache.shadowMat);
  shadow.raycast=()=>{};
  person.add(shadow,mesh);
  const {hip,body,head,mouth,tie,tag}=byName,offset=seed%67;
  let past=null,phase=0,move=0,sit=0,talk=0,write=0,cheer=0,panic=0,carry=0,parcel=0,keys=0;
  const deliveries={};
  function shown(mode) {
    if(!deliveries[mode]){
      if(!cache[mode])cache[mode]=deliveryGeometry(T,mode==='parcel');
      const prop=new T.Mesh(cache[mode],cache.material);
      prop.name=mode==='parcel'?'Dispatch box':'Stamped letters';
      body.add(prop);
      deliveries[mode]=prop;
    }
    return deliveries[mode];
  }
  const home=key==='McGoofy';
  const wave=key==='Mali'?1.35:1;
  person.userData.animate=(time,speed=0,mode='idle',keyboardUnderHands=true)=>{
    const dt=past===null?.09:min(.12,max(0,time-past)),ease=1-Math.exp(-15*dt);
    past=time;
    sit+=(Number(mode==='sit')-sit)*ease;
    keys+=(Number(!!keyboardUnderHands)-keys)*ease;
    talk+=(Number(mode==='talk')-talk)*ease;
    write+=(Number(mode==='write')-write)*ease;
    parcel+=(Number(mode==='parcel')-parcel)*ease;
    carry+=(Number(mode==='carry')-carry)*ease;
    cheer+=(Number(mode==='cheer')-cheer)*ease;
    panic+=(Number(mode==='panic')-panic)*ease;
    move+=(sat(speed)*(1-sit)-move)*ease;
    phase=(phase+dt*(8+move*7+panic*3)*min(1,move*5))%tau;
    const t=time+offset*.75,breathe=sin(t*2.73),stride=cos(phase)*move;
    const bounce=cheer*(.115*Math.abs(sin(t*8))),nervous=panic*sin(t*31);
    const dip=-.006-.055*stride*stride;
    // Keep the root anchored to the floor at the chair's center. The seat is
    // .656 high, desktop 1.023, keyboard 1.099, in local +Z at .435.
    hip.position.y=(.533+dip+bounce)*(1-sit)+.763*sit;
    hip.position.x=.014*move*sin(phase)+.006*nervous;
    hip.position.z=.043*sit;
    body.rotation.set(.09*move+.104*write+.012*breathe+.123*sit,-.12*stride+.042*talk*sin(t*5),-.047*stride);
    body.scale.y=1+.013*breathe;
    const glance=sit*Math.pow(max(0,cos(t*1.42)),3);
    head.rotation.set(-.128-.039*breathe-.088*move+.26*write-.1*cheer+.069*talk*sin(t*8.8)+.026*nervous+
      .186*sit-.164*glance+.046*sit*sin(t*3.67),
      .13*stride+.093*sin(t*1.18)*(1-move)+.414*glance*cos(t*.71),
      .04*sin(t*2.1)+.063*stride+.13*talk*sin(t*3)+.048*glance);
    tag.rotation.set(-.08-.124*move*Math.abs(sin(phase)),0,.097*stride+.035*sin(t*4.5));
    tie.rotation.set(-.02-.25*move*Math.abs(cos(phase))-.124*cheer,0,(home?-.154:.02)+stride*.144);
    mouth.scale.y=.068+.66*talk*(.56+.44*sin(t*21))+.74*cheer+.85*panic;
    if(carry>.025){
      const letters=shown('carry');
      letters.visible=true;
      letters.position.set(.403,.09,-.012);
      letters.rotation.set(-.275,2.115,-.17+.035*stride,'YXZ');
      letters.scale.setScalar(carry);
    }else if(deliveries.carry)deliveries.carry.visible=false;
    if(parcel>.025){
      const box=shown('parcel');
      box.visible=true;
      box.position.set(0,.21,.36);
      box.rotation.x=-.08+.03*stride;
      box.scale.setScalar(parcel);
    }else if(deliveries.parcel)deliveries.parcel.visible=false;
    const blink=1-.94*max(0,1-16*Math.abs((t%(3.31+(seed%7)*.23))-.92));
    for(let i=0;i<2;i++){
      const s=2*i-1;
      byName['eye'+i].scale.y=blink*(1+panic*.1);
      const brow=byName['brow'+i];
      brow.position.y=.391+.009*breathe+.023*panic+.02*cheer+.014*talk*sin(t*6+i);
      brow.rotation.z=s*(-.046-.31*panic)+talk*.162;
      // Two-link leg solve. Plant the supporting shoe and lift the returning toe.
      const lift=max(0,-s*sin(phase))*move;
      const z=s*stride*.218,d=.44+dip-.108*lift;
      const angle=Math.atan2(z,d),bend=Math.acos(sat(Math.hypot(z,d)/.44));
      const swing=.048*sin(t*2.35+s)*sit;
      byName['leg'+i].rotation.x=-(angle+bend)*(1-sit)-sit*1.54;
      byName['shin'+i].rotation.x=2*bend*(1-sit)+1.49*sit+swing;
      byName['foot'+i].rotation.set(angle*(1-sit)+.12*lift+.185*sit-swing,s*.095,0);
      const gest=talk*(i?.29:.85)*wave*(.83+.17*sin(t*6.1));
      const hold=i?carry:0,free=1-sit-parcel-hold;
      const tap=.038*max(0,sin(t*15.72+s*1.3))*sit*keys;
      byName['arm'+i].rotation.set((.106+s*stride*.632-gest*.37-write*.45-.18*panic)*free
          -1.116*sit-.59*parcel+.121*hold,
        s*(write*.35-.426*sit),
        s*((.03+.048*breathe+.052*move+.31*gest+cheer*(2.35+.151*sin(t*12))+.34*panic)*free+
          .067*sit+.134*parcel+1.225*hold));
      byName['elbow'+i].rotation.x=(-.223-.39*move-gest-.92*panic-write*(.79+.095*sin(t*18+i*Math.PI)))*free
        -(.54+.461*keys)*sit-tap-.823*parcel-.875*hold;
    }
    shadow.scale.setScalar((1-bounce*.9)*(1-sit));
  };
  person.userData.animate(0,0,'idle');
  // Shared buffer geometries and materials stay alive for the next hires.
  person.userData.dispose=()=>mesh.skeleton.dispose();
  return person;
}
