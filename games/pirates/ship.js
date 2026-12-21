import * as T from '../stonefall/three.module.js';

// Ship space, metres. Bow is -Z. The shape is shared by the walls, flooring,
// damage, walking and gun positions so the beam narrows towards the bow.
const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos, min=Math.min, max=Math.max;
export function hullHalf(s,z,y=s.deck) {
  const t=Math.min(1,Math.abs(2*z/s.length)), b=Math.max(0,(1.4-y)/(1.4+s.beam*.29));
  return s.beam*.5*(1-(z<0?.955:.22)*t**(z<0?3.7:3))*(1-.72*b*b);
}
const tar=0x35222a, eb=0x201c21, oak=0x9c5132, honey=0xcd8342, bone=0xffedbe, brass=0xf3b84d,
      rope=0x624531,iron=0x434447, deckwood=0xd59a65, burgundy=0x8f3223;
function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const t=new T.CanvasTexture(canvas);
  t.wrapS=t.wrapT=T.RepeatWrapping; t.colorSpace=T.SRGBColorSpace; t.anisotropy=4;
  return t;
}
let timber, canvas, pennant;
function surfaces(){
  if(timber)return;
  let seed=812;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Staggered, caulked and pinned boards with directional grain and occasional knots
  timber=texture(1024,512,(c,w,h)=>{
    for(let j=0;j<8;j++){
      const y=j*64,x0=Math.floor(random()*w);
      c.fillStyle='hsl(34 8% '+(78+random()*16)+'%)'; c.fillRect(0,y,w,64);
      for(let i=0;i<140;i++){
        const x=random()*w,z=y+random()*62;
        c.strokeStyle=random()>.52?'#170a0527':'#fffede55';c.lineWidth=.3+random()*1.5;
        c.beginPath(); c.moveTo(x,z); c.bezierCurveTo(x+50,z+3,x+130,z-4,x+180+random()*240,z);c.stroke();
      }
      c.fillStyle='#201820bd';c.fillRect(0,y,w,3);c.fillRect(x0,y,4,64);
      c.fillStyle='#ffffffd7';c.fillRect(0,y+3,w,1.5);
      for(const d of [-11,15])for(const e of [13,51]){
        c.beginPath();c.arc(x0+d,y+e,3,0,TAU);c.fillStyle='#4a352be6';c.fill();
      }
      const x=random()*w;
      for(let i=0;i<12;i++){
        c.strokeStyle='#48252052';c.beginPath();c.ellipse(x,y+32,8+i*4,1+i*.7,0,0,TAU);c.stroke();
      }
    }
  });
  function cloth(c,w,h,flag){
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#bca589');g.addColorStop(.25,'#fff9e7');g.addColorStop(.7,'#f2dfbb');g.addColorStop(1,'#c2a98a');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<w;i++){
      c.fillStyle='rgba(63,30,12,'+(.035*(1+cos(i*.21)+random()))+')';
      c.fillRect(i,0,1,h);
    }
    for(let i=0;i<12000;i++){
      c.fillStyle='#572e1115';c.fillRect(random()*w,random()*h,1,random()*12);
    }
    for(let i=0;i<w;i+=64){
      c.fillStyle='#3c210f57';c.fillRect(i,0,2,h);
      c.fillStyle='#ffffff9d';c.fillRect(i+2,0,2,h);
    }
    c.lineWidth=6;c.strokeStyle='#442419a0';c.strokeRect(5,5,w-10,h-10);
    c.setLineDash([7,5]);c.lineWidth=2;c.strokeRect(14,14,w-28,h-28);
    if(!flag)return;
    c.translate(w*.5,h*.5);c.scale(.72,1);c.fillStyle='#31211df0';c.strokeStyle=c.fillStyle;
    c.setLineDash([]);c.lineWidth=9;
    for(const r of [104,123]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
    for(let i=0;i<8;i++){
      c.rotate(TAU/8);c.beginPath(); c.moveTo(0,i%2?-186:-132); c.lineTo(-38,-22);c.lineTo(32,-22);c.fill();
    }
    c.beginPath();c.arc(0,0,52,0,TAU);c.fill();
    c.fillStyle='#ffde89';c.beginPath();c.arc(0,0,26,0,TAU);c.fill();
  }
  canvas=texture(768,512,(...a)=>cloth(...a,false));
  pennant=texture(768,512,(...a)=>cloth(...a,true));
}

const palette=new Map();
function color(n){
  if(!palette.has(n))palette.set(n,new T.Color(n));
  return palette.get(n);
}
// One static batch for fittings, one for lamps and a separate perforable skin.
// The primitive writer uses face normals; decorative details carry no scene nodes.
function batch(){
  let pos=[],rgb=[],uv=[];
  function quad(a,b,c,d,n,u=.22,v=.12,x=0,y=0){
    let col=color(n);
    for(const p of [a,b,d,b,c,d]){
      pos.push(p[0],p[1],p[2]); rgb.push(col.r,col.g,col.b);
    }
    uv.push(x,y,x+u,y,x,y+v,x+u,y,x+u,y+v,x,y+v);
  }
  function box(x,y,z,w,h,l,n){
    const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2;
    quad([b,c,e],[a,c,e],[a,d,e],[b,d,e],n,w/6,h/3);
    quad([a,c,f],[b,c,f],[b,d,f],[a,d,f],n,w/6,h/3);
    quad([a,c,e],[a,c,f],[a,d,f],[a,d,e],n,l/6,h/3);
    quad([b,c,f],[b,c,e],[b,d,e],[b,d,f],n,l/6,h/3);
    quad([a,d,e],[a,d,f],[b,d,f],[b,d,e],n,l/6,w/3);
    quad([b,c,e],[b,c,f],[a,c,f],[a,c,e],n,l/6,w/3);
  }
  function rod(a,b,r,n,R=r,k=6){
    const direction=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), len=direction.length();
    direction.normalize();
    const u=new T.Vector3(0,1,0);if(Math.abs(direction.y)>.94)u.set(1,0,0);
    u.cross(direction).normalize();
    const v=new T.Vector3().crossVectors(direction,u);
    function point(t,p,r){
      const x=r*cos(t),y=r*sin(t);
      return [p[0]+u.x*x+v.x*y,p[1]+u.y*x+v.y*y,p[2]+u.z*x+v.z*y];
    }
    let left=point(0,a,r),right=point(0,b,R);
    for(let i=1;i<=k;i++){
      const l=point(TAU*i/k,a,r),h=point(TAU*i/k,b,R);
      quad(left,right,h,l,n,len/6,r/k,0,.035);left=l;right=h;
    }
  }
  function mesh(parent,map=timber,lit=true,extra={}){
    if(!pos.length)return;
    let g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    const Mat=lit?T.MeshLambertMaterial:T.MeshBasicMaterial;
    const m=new T.Mesh(g,new Mat({side:T.DoubleSide,vertexColors:true,map,...extra}));
    parent.add(m);m.receiveShadow=true;
    pos=[];rgb=[];uv=[];
    return m;
  }
  return {quad,box,rod,mesh};
}
const mastLocations=L=>L<26?[-.08]:L<42?[-.21,.1]:[-.29,-.04,.155];
function transomPlate(name){
  return texture(768,96,(c,w,h)=>{
    c.fillStyle='#291a19';c.fillRect(0,0,w,h);
    c.lineWidth=5;c.strokeStyle='#d59b43';c.strokeRect(4,4,w-8,h-8);
    c.font='bold 62px Georgia, serif';c.fillStyle='#ffdc8a';
    c.textAlign='center';c.textBaseline='middle';
    c.fillText((name||'Meridian').toUpperCase(),w*.5,h*.53,w-46);
  });
}
// At long range draw each vessel in a single call. Keep rows, faction colour,
// bowsprit and the full sail silhouette so the class reads on the horizon.
function distant(s){
  const L=s.length,B=s.beam,D=s.deck, w=z=>hullHalf(s,z),
    group=new T.Group(),kit=batch(),{quad,rod}=kit;
  group.userData.detail=0;
  for(let j=0;j<8;j++){
    const a=L*(j/8-.5),b=a+L/8;
    quad([-w(a),D,a],[w(a),D,a],[w(b),D,b],[-w(b),D,b],honey);
    for(const side of [-1,1]){
      const wall=(y,h,color)=>quad([side*w(a),y,a],[side*w(b),y,b],[side*w(b),h,b],[side*w(a),h,a],color);
      wall(-B*.24,1.25,tar);
      for(let l=1;l<=s.rows;l++){
        const y=D-l*2.65;
        wall(y,y+1.55,honey);wall(y+1.55,y+2.65,tar);
      }
      wall(D,D+.76,s.color);
    }
  }
  for(const side of [-1,1]){
    const z=side*L*.5;
    quad([-w(z),-2,z],[w(z),-2,z],[w(z),D+.76,z],[-w(z),D+.76,z],s.color);
  }
  const tip=[0,D+L*.071,-L*.677];
  rod([0,D,-L*.42],tip,.2,honey,.11,3);
  let prev=tip;
  for(const at of mastLocations(L)){
    const z=at*L,H=(L*.55+6)*(at>.12?.75:at<-.15?.87:1),
      top=[0,D+H,z],tiers=L>55?4:L>29?3:2;
    rod([0,D,z],top,B*.022,oak,.08,3);
    rod(prev,top,.04,tar,.04,3);prev=top;
    for(let j=0;j<tiers;j++){
      const y=D+4.35+(H-6)*(j+1)/tiers, h=(H-6)/tiers*.92,
        w=B*.86*(at>.12?.72:1)*(1-.58*j/tiers), n=j===tiers-1&&s.kind>=11?s.color:bone;
      for(const side of [-1,1]){
        const x=w*side;
        quad([0,y,z],[x,y,z],[x,y-h*.5,z-h*.22],[0,y-h*.5,z-h*.39],n);
        quad([0,y-h*.5,z-h*.39],[x,y-h*.5,z-h*.22],[x*1.08,y-h,z],[0,y-h*.9,z],n);
      }
    }
  }
  const [,y,z]=prev;
  quad(prev,[0,y,z+B*.62],[0,y-B*.29,z+B*.62],[0,y-B*.29,z],s.color);
  kit.mesh(group,null);
  return group;
}
export function makeShip(s,detail=2){
  if(!detail)return distant(s);
  surfaces();
  const group=new T.Group(), data=group.userData, L=s.length,B=s.beam,D=s.deck,
    mid=detail>=1, close=detail>=2, paint=s.color||0x215876,
    half=(z,y=D)=>hullHalf(s,z,y),
    kit=batch(), lights=batch(), {box,rod,quad}=kit, sides=[-1,1],
    step=close?44:mid?20:10, end=L*.5;
  data.detail=detail;data.damage=''; data.masks=[];data.guns=[];data.sails=[];
  const keel=-B*.29;
  const zs=Array.from({length:step+1},(_,i)=>L*(i/step-.5));
  function skin(b,side,z,Z,y,Y,n){
    b.quad([side*half(z,y),y,z],[side*half(Z,y),y,Z],[side*half(Z,Y),Y,Z],[side*half(z,Y),Y,z],n,(Z-z)/6,(Y-y)/3,z/6,y/3);
  }
  function floor(y,left,right,z,Z,n){
    const a=left*half(z,y), b=right*half(z,y), c=right*half(Z,y),d=left*half(Z,y);
    quad([a,y,z],[d,y,Z],[c,y,Z],[b,y,z],n,(Z-z)/6,(b-a)/3,z/6,a/3);
  }
  // Split every gun deck at exact port boundaries, leaving actual apertures.
  for(const side of sides){
    const wall=mid?batch():kit, guns=close?batch():kit;
    for(let j=0;j<step;j++){
      const z=zs[j],Z=zs[j+1];
      skin(wall,side,z,Z,keel,keel*.5,0x6b3929);skin(wall,side,z,Z,keel*.5,.5,0x9e4521);
      skin(wall,side,z,Z,.5,1.25,tar);
      if(mid){
        const rail=(h,r,n)=>rod([side*half(z),D+h,z],[side*half(Z),D+h,Z],r,n,r,4);
        rail(.83,.088,honey);rail(.6,.033,brass);
        if(close||j%2===0)box(side*half(z),D+.415,z,.115,.83,.125,tar);
      }
      skin(kit,side,z,Z,D,D+(mid?.38:.75),paint);
      if(mid)skin(kit,side,z,Z,D+.38,D+.46,brass);
    }
    for(let level=1;level<=s.rows;level++){
      const y=D-level*2.65, gy=y+.92;
      const count=Math.floor(s.guns/2/s.rows)+(level<=s.guns/2%s.rows?1:0);
      const spacing=.74*L/count, r=min(.5,spacing*.3), cuts=zs.slice();
      for(let k=0;k<count;k++){
        const z=spacing*(k-(count-1)*.5),x=side*half(z);
        cuts.push(z-r,z+r);
        if(!mid)continue;
        box(x-side*.19,gy+.49,z,.6,.07,2*r,honey);
        box(x+side*.18,gy+.54,z,.39,.065,2*r,brass);
        const axis=(d)=>[x+d*side,gy,z];
        guns.rod(axis(close?-1.81:-.3),axis(.79),.251,iron,.166,close?10:5);
        guns.rod(axis(.69),axis(.8),.195,eb,.195,close?10:5);
        if(close){
          guns.rod(axis(.8),axis(.801),.172,0x110e11,.001,10);
          for(const d of [-1.66,-1.27,-.62])guns.rod(axis(d),axis(d+.085),.26,brass,.26,9);
          guns.box(x-side*1.08,y+.48,z,1.65,.32,.72,burgundy);
          guns.box(x-side*1.8,y+.85,z,.18,.34,.4,eb);
          for(const d of [-.55,-1.56])for(const l of sides){
            const a=x+side*d;
            guns.rod([a,y+.24,z+l*.34],[a,y+.24,z+l*.49],.24,tar,.24,8);
            guns.rod([a,y+.24,z+l*.49],[a,y+.24,z+l*.5],.24,honey,.01,8);
          }
        }
      }
      cuts.sort((a,b)=>a-b);
      for(let i=1;i<cuts.length;i++){
        const z=cuts[i-1],Z=cuts[i],k=((z+Z)*.5)/spacing+(count-1)*.5;
        if(Z-z<.0001)continue;
        const hole=Math.round(k)>=0&&Math.round(k)<count&&Math.abs(k-Math.round(k))<r/spacing;
        skin(wall,side,z,Z,y,y+.44,tar);
        if(!hole||!mid)skin(wall,side,z,Z,y+.44,y+1.38,hole?eb:honey);
        skin(wall,side,z,Z,y+1.38,y+1.54,brass);
        skin(wall,side,z,Z,y+1.54,y+2.48,level===1?paint:tar);
        skin(wall,side,z,Z,y+2.48,y+2.65,brass);
      }
    }
    if(mid){
      const m=wall.mesh(group),g=m.geometry,p=g.attributes.position,uv=[];
      for(let i=0;i<p.count;i++)uv.push(p.getZ(i)/L+.5,(p.getY(i)-keel)/(D-keel));
      g.setAttribute('uv1',new T.Float32BufferAttribute(uv,2));
      data.masks.push({side,m});
    }
    if(close)data.guns.push({side,bank:guns.mesh(group)});
  }
  // Stern galleries, painted timbers, transom fan and gilded windows
  for(const z of [-end,end]){
    for(const [y,Y] of [[keel,keel*.5],[keel*.5,1.25],[1.25,D+.42]]){
      quad([-half(z,y),y,z],[half(z,y),y,z],[half(z,Y),Y,z],[-half(z,Y),Y,z],paint,half(z)/3,(Y-y)/3);
    }
  }
  const W=half(end)*2;
  if(close){
    const width=W*.53;
    const plate=new T.Mesh(new T.PlaneGeometry(width,width/8),
      new T.MeshLambertMaterial({map:transomPlate(s.name)}));
    plate.position.set(0,D+.128,end+.366);
    plate.material.addEventListener('dispose',()=>plate.material.map.dispose());
    group.add(plate);data.plate=plate;data.name=s.name;
  }
  for(let l=1;l<=(mid?min(3,s.rows):1);l++){
    const y=D-2.65*l;
    box(0,y+.25,end+.09,W*1.04,.27,.34,brass);
    box(0,y+2.41,end+.1,W*1.05,.26,.39,honey);
    const panes=Math.ceil(W/1.18);
    for(let i=0;i<panes;i++){
      const w=W*.91/panes,x=(i-(panes-1)*.5)*w;
      box(x,y+1.37,end+.06,w*.89,1.63,.12,tar);
      lights.box(x,y+1.37,end+.13,w*.74,1.45,.042,0xffbd64);
      if(mid){
        box(x,y+1.37,end+.18,.055,1.55,.065,tar);
        box(x,y+1.37,end+.18,w,.07,.07,tar);
        box(x+w*.47,y+1.37,end+.185,.079,1.92,.09,brass);
      }
    }
  }
  for(let j=0;j<step;j++){
    const a=zs[j],b=zs[j+1];
    floor(keel,-1,1,a,b,tar);
    if(close){
      for(let l=1;l<=s.rows;l++){
        const y=D-l*2.65;
        if(j%4===0)box(0,y+2.52,a,half(a)*1.97,.175,.26,tar);
      }
    }
  }
  for(let l=0;l<=(close?s.rows:0);l++){
    const y=D-l*2.65, hatch=L*.22;
    const cuts=close&&l<s.rows?[...zs,hatch-1.05,hatch+1.05].sort((a,b)=>a-b):zs;
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i];
      if(a>=hatch-1.05&&b<=hatch+1.05&&close&&l<s.rows){
        for(const side of sides)floor(y,side*.2,side,a,b,deckwood);
      }else floor(y,-1,1,a,b,deckwood);
    }
    if(close&&l<s.rows){
      const w=half(hatch)*.4;
      for(const side of sides){
        box(side*w*.5,y+.04,hatch,.14,.11,2.32,brass);
        rod([side*w*.48,y,hatch-1],[side*w*.48,y-2.6,hatch+1],.12,oak);
        rod([side*w*.48,y+.86,hatch-1],[side*w*.48,y-1.8,hatch+1],.05,brass);
        box(side*w*.48,y+.45,hatch-1,.09,.9,.09,honey);
      }
      for(let j=0;j<10;j++)box(0,y-j*.265-.1,hatch-1+j*.2,w,.14,.25,oak);
    }
  }
  function lamp(x,y,z) {
    lights.box(x,y,z,.23,.41,.23,0xffce74);
    for(const d of sides)box(x,y+d*.23,z,.32,.085,.32,brass);
    if(close)for(const d of sides)box(x+d*.118,y,z,.034,.4,.27,tar);
  }
  for(const side of sides){
    box(side*W*.46,D+.73,end,.21,1.6,.22,oak);
    lamp(side*W*.46,D+1.6,end);
    if(mid){
      for(let j=0;j<13;j++){
        const a=j*.54,b=a+.54;
        const point=t=>[side*W*(.31+.012*t*cos(t)),D+.47+.084*t*sin(t),end+.22];
        rod(point(a),point(b),.063,brass,.063,5);
      }
      rod([0,D+.55,end+.2],[W*.38*side,D+.25,end+.2],.083,brass);
      rod([0,D+1.01,end+.2],[W*.11*side,D+.27,end+.2],.076,brass);
    }
  }
  // Aft gallery with a raised lantern rail, belaying pins, and long cap rails.
  box(0,D+.18,end,W,.35,.19,paint);
  box(0,D+1.13,end,W,.13,.19,honey);
  box(0,D+.45,end,W,.095,.21,brass);
  for(let j=-8;j<=8;j++){
    const x=W*j/17;
    rod([x,D+.4,end],[x,D+1.11,end],.077,tar,.045);
    box(x,D+.93,end,.146,.12,.13,brass);
  }
  for(const side of sides){
    for(let i=0;i<10;i++){
      const a=L*(.29+.021*i),b=a+L*.021;
      const reach=(z,y)=>[side*half(z),D+y+(z/L-.29)*1.46,z];
      rod(reach(a,.85),reach(b,.85),.11,brass,.11,5);
      rod(reach(a,.48),reach(a,.86),.072,paint);
      quad(reach(a,.35),reach(b,.35),reach(b,.84),reach(a,.84),paint);
    }
    for(const u of [-.32,.06,.315]){
      const z=L*u,x=side*half(z);
      box(x,D+.72,z,.16,1.43,.175,oak);
      lamp(x,D+1.54,z);
    }
    // Anchors lashed just outboard of the catheads
    const az=-L*.347,ax=side*(half(az)+1.15);
    box(ax-side*1.09,D+1,az,2.6,.22,.23,oak);
    rod([ax,D+1.1,az],[ax,D-1.27,az],.106,iron);
    rod([ax,D+.54,az-.79],[ax,D+.54,az+.79],.125,tar);
    for(const dir of sides){
      rod([ax,D-1.25,az],[ax,D-.71,az+.71*dir],.13,iron);
      rod([ax,D-.81,az+.64*dir],[ax,D-.32,az+.79*dir],.225,iron,.013);
    }
    // Low powder chests, metal straps and brass clasps
    for(const u of [-.194,.115,.391]){
      const z=L*u,x=side*(half(z+.46)-.85);
      box(x,D+.39,z,1.05,.75,1.51,oak);
      box(x,D+.76,z,1.11,.14,1.57,honey);
      box(x,D+.61,z,1.115,.05,1.57,eb);
      for(const v of [-.57,.57])box(x,D+.44,z+v,1.13,.855,.095,iron);
      box(x-side*.57,D+.62,z,.055,.24,.21,brass);
      if(close){
        const p=t=>[x+.41*cos(t),D+.899+t*.004,z+.35*sin(t)];
        for(let i=0;i<34;i++)rod(p(i*.54),p((i+1)*.54),.042,0xe4b979,.042,4);
      }
    }
    // Pivot guns trained outboard at the rail
    for(let u of (L>32?[-.245,-.105,.183,.352]:[-.112,.252])){
      const z=L*u,x=side*half(z);
      box(x,D+.68,z,.21,1.36,.21,tar);
      box(x,D+1.13,z,.26,.12,.26,brass);
      const barrel=t=>[x+t*side,D+1.355+t*.084,z];
      rod(barrel(-.77),barrel(1.03),.188,iron,.124,8);
      rod(barrel(.92),barrel(1.03),.16,brass,.16,8);
      rod(barrel(1.03),barrel(1.05),.116,eb,.001,8);
      rod(barrel(-.79),barrel(-.63),.204,brass,.204,8);
      rod(barrel(-.81),barrel(-.79),.002,iron,.204,8);
    }
    if(close){
      // Dark margin boards with a line of gilded inlay trace the deck edge.
      for(let j=0;j<step;j++){
        const a=zs[j],b=zs[j+1],p=(z,f,y)=>[side*half(z)*f,D+y,z];
        quad(p(a,.91,.017),p(b,.91,.017),p(b,1,.017),p(a,1,.017),tar);
        quad(p(a,.923,.022),p(b,.923,.022),p(b,.935,.022),p(a,.935,.022),brass);
      }
    }
  }
  if(close){
    // Compass rose inlaid around the wheel, with two brass binnacles.
    const r=min(B*.173,L*.066),z=L*.31;
    const p=(t,w,h)=>[r*w*sin(t),D+h,z+r*w*cos(t)];
    for(let i=0;i<32;i++){
      const t=i*TAU/32,u=t+TAU/32;
      quad(p(t,.001,.016),p(t,1,.016),p(u,1,.016),p(u,.001,.016),tar);
      quad(p(t,.85,.021),p(t,.899,.021),p(u,.899,.021),p(u,.85,.021),brass);
      if(i%4===0){
        const tip=p(t,i%8?.61:.96,.029);
        quad(p(t,0,.029),p(t-.72,.24,.029),tip,p(t,.1,.029),bone);
        quad(p(t,0,.029),p(t+.72,.24,.029),tip,p(t,.1,.029),brass);
      }
    }
    for(const d of sides){
      const x=d*max(1.24,r*.91);
      box(x,D+.57,z,.51,1.13,.49,paint);
      box(x,D+1.12,z,.56,.09,.56,brass);
      box(x,D+.14,z,.64,.19,.64,tar);
      lamp(x,D+1.42,z);
    }
    // Fore capstan and grated hatches, flush with the planking.
    const cz=L*-.365;
    for(const [y,h,w,n] of [[0,.18,.61,tar],[.18,.97,.41,oak],[.97,1.21,.58,brass],[1.21,1.24,.58,tar]]){
      rod([0,D+y,cz],[0,D+h,cz],w,n,w,10);
    }
    rod([0,D+1.24,cz],[0,D+1.26,cz],.58,honey,.001,10);
    for(let j=0;j<4;j++)box(0,D+.24+j*.22,cz,.87,.084,.87,iron);
    for(let j=0;j<6;j++){
      const t=TAU*j/6;
      rod([0,D+1.06,cz],[1.31*cos(t),D+1.06,cz+1.31*sin(t)],.059,honey);
    }
    if(L>32)for(const u of [-.154,.061]){
      const z=L*u;
      box(0,D+.024,z,2.44,.051,2.38,tar);
      for(let j=-5;j<=5;j++){
        box(.22*j,D+.068,z,.079,.045,2.29,honey);
        box(0,D+.071,z+.22*j,2.29,.039,.079,oak);
      }
    }
  }
  if(close){
    // Gold-handled ship wheel and binnacle
    const z=L*.31;
    box(0,D+.53,z-.16,.26,1.06,.29,honey);
    box(0,D+.15,z-.16,.58,.29,.51,tar);
    for(let i=0;i<12;i++){
      const t=TAU*i/12;
      const p=(a,r)=>[r*cos(a),D+1+r*sin(a),z];
      rod(p(t,0),p(t,.78),.035,honey,.04);
      rod(p(t,.68),p(t,.83),.053,brass,.03);
      rod(p(t,.59),p(t+TAU/12,.59),.073,tar);
    }
    rod([0,D+1,z-.18],[0,D+1,z+.12],.13,brass,.08,12);
    const w=half(L*.32);
    for(let d of sides){
      box(d*(w+.82)/2,D-1.325,L*.32,w-.82,2.65,.16,paint);
      box(d*.82,D-1.325,L*.32,.15,2.65,.27,brass);
      lamp(d*1.06,D-.7,L*.32-.18);
      box(d*(W*.36),D-2.22,L*.445,W*.21,.85,L*.07,oak);
      box(d*(W*.36),D-1.72,L*.445,W*.23,.15,L*.08,burgundy);
    }
    box(0,D-2.12,L*.422,1.57,.86,1.05,oak);
    box(0,D-1.66,L*.422,1.75,.08,1.18,brass);
    box(0,D-1.6,L*.422,1.49,.026,.91,bone);
    for(let j=0;j<=s.rows;j++){
      const y=D-j*2.65;
      for(let d of sides)for(let i=0;i<(j?2:3);i++){
        const z=L*(i*.164-.27),x=d*(half(z)-(j?min(B*.26,2.75):.72));
        if(j&&B<9)continue;
        for(let k=0;k<5;k++){
          const r=.28+.08*sin(k*.628);
          rod([x,y+.18*k,z],[x,y+.18*(k+1),z],r,k%3===1?iron:honey,.28+.08*sin((k+1)*.628),8);
        }
        rod([x,y+.9,z],[x,y+.901,z],.28,oak,.001,8);
      }
      if(j)for(let i=-1;i<=1;i++)lamp(B*.09,y+2.19,L*.24*i);
    }
  }
  // Bowsprit, gilded beakhead and shrouds
  const tip=[0,D+L*.071,-L*.677];
  rod([0,D+.24,-L*.39],tip,.19,honey,.085);
  rod([0,D-2,-end],tip,.035,tar);
  for(let side of sides){
    const p=[side*B*.1,D+.22,-L*.485];
    rod(p,tip,.033,tar);
    rod(p,[0,D+.61,-L*.56],.17,brass,.08);
    rod([0,D-1,-L*.485],[0,D+.61,-L*.56],.18,brass,.14);
  }
  const masts=mastLocations(L);
  let prev=tip;
  // Flying jib and staysail curve in opposite planes to the square sails.
  const forward=masts[0]*L, height=(L*.55+6)*(masts[0]<-.15?.87:1);
  const jib=batch();
  for(const [start,peak,base] of [[-.657,.91,-.444],[-.518,.61,-.36]]){
    function panel(u,v){
      return [L*.023*sin(Math.PI*u)*(1-v),D+L*.074*(1-v)+height*peak*v,
        (1-v)*L*(start+(base-start)*u)+forward*v];
    }
    const steps=close?8:4;
    for(let i=0;i<steps;i++)for(let j=0;j<steps;j++){
      const u=i/steps,U=(i+1)/steps,v=j/steps,V=(j+1)/steps;
      jib.quad(panel(u,v),panel(U,v),panel(U,V),panel(u,V),0xfff4d7,1/steps,1/steps,u,v);
    }
    rod(panel(1,0),[0,D+.52,forward],.027,rope,.027,3);
  }
  jib.mesh(group,canvas);
  // Keep each mast's sails together for rigging damage, furling and wind response.
  masts.forEach((at,i)=>{
    const z=L*at,H=(L*.55+6)*(at>.12?.75:at<-.15?.87:1), width=B*1.72*(at>.12?.72:1),
          tiers=L>55?4:L>29?3:2, top=[0,D+H,z],rad=B*.019+.048;
    rod([0,D+ (close?-2.65*s.rows:0),z],top,rad,honey,.058,mid?9:5);
    rod(prev,top,.029,tar);prev=top;
    const lookout=D+H*.56;
    if(mid){
      rod([0,lookout-.44,z],[0,lookout,z],.39,tar,1.02,10);
      rod([0,lookout,z],[0,lookout+.22,z],1.02,brass,1.02,10);
      for(let j=0;j<4;j++)rod([0,D+j*.31,z],[0,D+j*.31+.12,z],rad*1.17,tar,rad*1.17);
      for(let side of sides){
        const foot=side*half(z)*.95;
        for(let j=-1;j<=1;j++)rod([foot,D+.45,z+j*1.3],[0,lookout,z],.039,tar,.024,4);
        if(close)for(let j=.68;j<H*.47;j+=.43){
          const u=1-j/(lookout-D);
          rod([foot*u,D+j,z-1.3*u],[foot*u,D+j,z+1.3*u],.022,rope,.022,3);
        }
        rod([foot,D+.38,z+.84],top,.028,tar,.018,4);
      }
    }
    const cloth=batch(), emblem=batch();
    for(let j=0;j<tiers;j++){
      const y=D+4.35+(H-6)*(j+1)/tiers, h=(H-6)/tiers*.92,
            w=width*.5*(1-.58*j/tiers), a=mid?10:3,b=mid?6:2;
      const sail=j===0&&i===Math.floor(masts.length/2)?emblem:cloth;
      const paintSail=j===tiers-1&&s.kind>=11?paint:0xfff7e7;
      rod([-w*1.1,y,z],[w*1.1,y,z],rad*.55,oak,rad*.55,mid?7:4);
      if(mid)for(let side of sides){
        rod([w*side*1.07,y,z],[0,y+1.42,z],.024,tar,.024,3);
        rod([w*side*1.07,y,z],[side*half(z)*.96,D+.61,z+1.3],.021,rope,.021,3);
      }
      function p(u,v){
        const x=u*2-1;
        return [x*w*(1+.08*v),y-v*(h-.095*h*(1-x*x))-.061,
          z-.18-h*(.22+.17*(1-x*x))*sin(v*2.88)];
      }
      for(let u=0;u<a;u++)for(let v=0;v<b;v++)
        sail.quad(p(u/a,v/b),p((u+1)/a,v/b),p((u+1)/a,(v+1)/b),p(u/a,(v+1)/b),
          paintSail,1/a,-1/b,u/a,1-v/b);
      if(close){
        for(let side of sides)rod(p(side<0?0:1,1),[side*half(z)*.92,D+.72,z+.62],.026,rope,.026,3);
      }
    }
    const mast=new T.Group();group.add(mast);mast.position.z=z;
    for(const [c,texture] of [[cloth,canvas],[emblem,pennant]]){
      const mesh=c.mesh(mast,texture);
      if(!mesh)continue;
      mesh.position.z=-z;
      const attr=mesh.geometry.attributes.position;
      const base=attr.array.slice(),ceiling=[];
      for(let k=0;k<attr.count;k++){
        const level=max(1,Math.ceil((attr.getY(k)-D-4.35)*tiers/(H-6)));
        ceiling.push(D+4.35+level*(H-6)/tiers);
      }
      data.sails.push({mast,mesh,attr,base,ceiling,at});
    }
    if(i===masts.length-1){
      const flag=batch(),fw=B*.62,fh=fw*.475;
      for(let j=0;j<10;j++){
        const x=j*fw/10,X=x+fw/10;
        flag.quad([0,0,x],[0,0,X],[0,-fh,X],[0,-fh,x],paint,.1,-1,j*.1,1);
      }
      const m=flag.mesh(group,pennant);
      m.position.set(0,D+H,z);data.flag=m;
    }
  });
  kit.mesh(group);lights.mesh(group,null,false);
  if(close){
    data.water=[];
    for(let level=1;level<=s.rows;level++)for(let section=0;section<3;section++){
      const fill=batch();
      for(let i=0;i<16;i++){
        const a=L*((16*section+i)/48-.5),b=a+L/48,w=half(a)*.985,v=half(b)*.985;
        fill.quad([-w,0,a],[-v,0,b],[v,0,b],[w,0,a],0x319792);
      }
      const plane=fill.mesh(group,null,true,{transparent:true,opacity:.81});
      data.water.push({plane,base:D-level*2.65});
    }
  }
  data.wounds=new T.Group();group.add(data.wounds);
  updateShip(group,s,0,0);
  return group;
}
function wounds(group,s){
  const d=group.userData, L=s.length,B=s.beam,D=s.deck, bottom=-B*.29;
  const edges=batch();
  for(const child of [...d.wounds.children]){
    child.geometry.dispose(); child.material.dispose(); d.wounds.remove(child);
  }
  for(const {side,m} of d.masks){
    let mask=m.material.alphaMap;
    const list=(s.holes||[]).filter(h=>(h.x<0?-1:1)===side);
    if(!mask&&!list.length)continue;
    if(!mask){
      mask=texture(d.detail===2?1024:512,256,()=>{});
      mask.channel=1;mask.colorSpace=T.NoColorSpace;mask.wrapS=mask.wrapT=T.ClampToEdgeWrapping;
      m.material.alphaMap=mask;m.material.alphaTest=.49;m.material.needsUpdate=true;
    }
    const w=mask.image.width,h=mask.image.height,c=mask.image.getContext('2d');
    c.fillStyle='white'; c.fillRect(0,0,w,h);
    for(const hole of list){
      const {z,y,size:r}=hole;
      const edge=(u,v,offset)=>[side*(hullHalf(s,z+u,y+v)+offset),y+v,z+u];
      if(hole.patched){
        for(let j=-1;j<=1;j++){
          for(const off of [.08,-.08])edges.quad(edge(-r*1.31,(j-.49)*r*.79,off),edge(r*1.31,(j-.49)*r*.79,off),
            edge(r*1.31,(j+.49)*r*.79,off),edge(-r*1.31,(j+.49)*r*.79,off),honey);
        }
        continue;
      }
      c.fillStyle='black';c.beginPath();
      const p=(j,t=1,off=0)=>{
        const a=TAU*j/18,R=r*(.94+.14*sin(j*TAU*7/18))*t;
        return edge(cos(a)*R,sin(a)*R*.85,off);
      };
      for(let j=0;j<18;j++){
        const a=p(j);
        c.lineTo(w*(a[2]/L+.5),h*(D-a[1])/(D-bottom));
        edges.quad(p(j,.99,-.16),p(j+1,.99,-.16),p(j+1,.99,.16),p(j,.99,.16),j%2?oak:honey);
        for(const side of [-1,1])edges.quad(p(j,.99,.16*side),p(j+1,.99,.16*side),p(j+1,1.29,.04*side),p(j,1.29,.04*side),tar);
      }
      c.closePath();c.fill();
    }
    mask.needsUpdate=true;
  }
  edges.mesh(d.wounds);
}
export function updateShip(group,s,time,wind){
  const d=group.userData;
  if(!d.detail)return;
  const sig=(s.holes||[]).map(h=>[h.z,h.y,h.size,h.patched].join('/')).join('|');
  if(d.detail&&sig!==d.damage){wounds(group,s);d.damage=sig;}
  if(d.plate&&s.name!==d.name){
    d.plate.material.map.dispose();d.name=s.name;
    d.plate.material.map=transomPlate(s.name);
  }
  if(d.water)d.water.forEach(({plane,base},i)=>{
    const h=max(2.48*(s.water?.[i]||0),1.25+(s.flood||0)*(s.deck-1)-base);
    plane.visible=h>.008;
    plane.position.y=base+.034+min(2.5,h)+min(.04,h)*sin(time*3+i);
  });
  for(const {side,bank} of d.guns){
    const age=time-(side<0?s.lastPort:s.lastStarboard);
    if(bank)bank.position.x=age>=0&&age<2?-side*.64*(1-age/2):0;
  }
  const rig=s.rig??1, sail=.18+(.51+.31*(s.sail??1))*rig;
  const t=Math.floor(time*(d.detail===2?24:9));
  if(d.tick===t&&d.rig===rig&&d.sail===sail)return;
  d.tick=t;d.rig=rig;d.sail=sail;
  for(const {mast,mesh,attr,base,ceiling,at} of d.sails){
    mast.rotation.y=.088*sin(wind-group.rotation.y)+.009*sin(time+at);
    for(let k=0;k<attr.count;k++){
      const u=k*3,y=ceiling[k],v=y-base[u+1];
      attr.setY(k,y-v*sail);
      attr.setZ(k,base[u+2]+.035*sin(time*2+base[u]+v)*v*sail);
    }
    attr.needsUpdate=true;
  }
  const m=d.flag,a=m.geometry.attributes.position;
  m.rotation.y=.53*sin(wind-group.rotation.y);
  for(let j=0;j<a.count;j++)a.setX(j,.125*a.getZ(j)*sin(time*5-a.getZ(j)*1.9));
  a.needsUpdate=true;
}
