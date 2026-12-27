import {surface,texture} from './materials.js';
import {dice,oval,line,poly,cityStyle} from './city-art.js';

// Site geometry uses the same 2:1 ground projection as the campaign. Sizes
// are in world pixels. Render into small reusable layers, never per soldier.
export const P=(x,y,z=0)=>[x-y,(x+y)*.5-z];
const ink='#35251fd9',light='#ffdfa0bd';
const edge=(c,p,q,color,width)=>line(c,...p,...q,color,width);
export function block(c,x,y,z,w,d,h,kind,cap=kind,shade=0){
  const a=x-w/2,b=x+w/2,l=y-d/2,r=y+d/2,t=z+h;
  surface(c,[P(a,r,t),P(b,r,t),P(b,r,z),P(a,r,z)],kind,.08+shade,ink);
  surface(c,[P(b,r,t),P(b,l,t),P(b,l,z),P(b,r,z)],kind,.4+shade,ink);
  surface(c,[P(a,l,t),P(b,l,t),P(b,r,t),P(a,r,t)],cap,-.05+shade,ink);
  edge(c,P(a,r,t),P(b,r,t),light,.46);
}
function yard(c,x,y,w,d,z,kind,shade=0){
  surface(c,[P(x,y,z),P(x+w,y,z),P(x+w,y+d,z),P(x,y+d,z)],kind,shade,null);
}
export function softShadow(c,x,y,w,h,opacity=.62){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=c.createRadialGradient(0,0,.13,0,0,1);
  g.addColorStop(0,'rgba(23,17,20,'+opacity+')');g.addColorStop(1,'rgba(31,20,12,0)');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
export function timber(c,p,q,width=1.1){
  const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);
  if(len<.01)return;
  c.save();c.translate(...p);c.rotate(Math.atan2(dy,dx));
  const wood=texture('oak',24);
  c.fillStyle='#32201b';c.fillRect(-.2,-width*.5-.27,len+.4,width+.6);
  if(wood)c.drawImage(wood,0,0,24,6,0,-width*.5,len,width);
  else{c.fillStyle='#9a6846';c.fillRect(0,-width*.5,len,width);}
  c.fillStyle=light;c.fillRect(0,-width*.5,len,.28);c.restore();
}
export function gate(c,x,y,width,height,slope,lit=false){
  c.save();c.translate(x,y);c.transform(1,slope,0,1,0,0);
  const r=width/2;
  c.beginPath();c.moveTo(-r,0);c.lineTo(-r,-height+r);
  c.arc(0,-height+r,r,Math.PI,Math.PI*2);c.lineTo(r,0);c.closePath();
  c.lineWidth=1.2;c.strokeStyle='#e8cf98';c.stroke();
  c.lineWidth=.69;c.strokeStyle='#2c211e';c.stroke();
  c.fillStyle='#1f1716';c.fill();c.clip();
  if(lit){
    c.fillStyle='#ffa444';c.fillRect(-r+.46,-height+.74,width-.96,height-.79);
    line(c,0,-height,0,0,ink,.5);line(c,-r,-height*.5,r,-height*.5,ink,.5);
  }else{
    const oak=texture('oak');
    if(oak){c.save();c.rotate(-Math.PI/2);c.drawImage(oak,0,-r+.12,height-1,width-.24);c.restore();}
    c.fillStyle='#2114148a';c.fillRect(-r,-height,width,height);
    line(c,0,-height+1,0,0,ink,.54);
    for(const h of [.23,.65])line(c,-r,-height*h,r,-height*h,'#221d1d',.71);
    oval(c,r*.42,-height*.43,.32,.32,'#f6c871');
  }
  c.restore();
}
// A roof ridge and two pitches shade independently. The truss follows the
// exposed gable and the timber frame sits proud of the lime infill.
function hall(c,roof){
  // A battered footing extends below the sill into the paving.
  softShadow(c,1,4,25,10,.47);
  block(c,0,0,-1.8,25.5,18.4,2.2,'stone','paving',.22);
  block(c,0,0,.4,24,17,2.6,'stone');
  edge(c,P(-12.8,9.2,-1.8),P(12.8,9.2,-1.8),'#2a1d18b8',.88);
  edge(c,P(12.8,9.2,-1.8),P(12.8,-9.2,-1.8),'#2a1d18be',.91);
  // Quoins meet the ground at each bay, including both ends of the eave.
  for(const x of [-11.25,0,11.25])block(c,x,8.34,-1.65,2.4,2.42,5.1,'stone','stone',.08);
  block(c,0,0,3,23,16,12,'lime');
  for(const x of [-11.4,-5.7,0,5.7,11.4])timber(c,P(x,8,3),P(x,8,15));
  for(const y of [-8,0,8])timber(c,P(11.5,y,3),P(11.5,y,15));
  for(const h of [3,10,14.4]){
    timber(c,P(-11.8,8,h),P(11.8,8,h));
    timber(c,P(11.8,8,h),P(11.8,-8,h));
  }
  for(const x of [-8.6,-2.8,3,8.6]){
    gate(c,...P(x,8,10.6),2.4,3,.5,true);
    timber(c,P(x-2.6,8,3.4),P(x+2.6,8,9.7),.64);
  }
  gate(c,...P(11.6,0,.32),7.4,9,-.5);
  block(c,15,0,-1.82,2.9,10.7,1.15,'stone','paving',.07);
  block(c,12.85,0,-1.82,2.1,9.2,2.13,'stone','stone');
  for(const y of [-4.3,4.3])gate(c,...P(11.7,y,10.7),2.8,3,-.5,true);
  const tip=P(11.6,0,23),left=P(11.6,8,15),right=P(11.6,-8,15);
  poly(c,[left,tip,right],'#bc9565',ink,.65);
  for(const y of [-5,0,5])timber(c,tip,P(11.6,y,15),.86);
  for(const s of [-1,1]){
    const q=[P(-13,0,24),P(13,0,24),P(13,s*10,14),P(-13,s*10,14)];
    surface(c,q,roof,s>0?.05:.43,ink,.84);
    timber(c,q[2],q[3],1.25);timber(c,q[1],q[2],1.1);
  }
  timber(c,P(-13,0,24),P(13,0,24),1.45);
  block(c,6,-4,18,2.6,2.6,9,'stone');
  block(c,6,-4,27,3.35,3.35,1.4,'stone','slate');
}

// Tapered cylinders project to six visible stone facets. Each carries
// its own blocks horizontally instead of wrapping mortar around the silhouette.
export const arcPoint=(i,r,z)=>[Math.cos(i*Math.PI/6)*r,Math.sin(i*Math.PI/6)*r*.5-z];
export function roundWall(c,r1,r2,z1,z2,kind){
  for(let i=0;i<6;i++){
    const a=arcPoint(i,r2,z2),b=arcPoint(i+1,r2,z2);
    const d=arcPoint(i,r1,z1),e=arcPoint(i+1,r1,z1);
    // Subdivide vertically so large blocks stay proportional on narrow facets.
    const n=Math.max(1,Math.ceil((z2-z1)/12)),mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
    for(let j=0;j<n;j++){
      const l=mix(a,d,j/n),u=mix(b,e,j/n),v=mix(b,e,(j+1)/n),w=mix(a,d,(j+1)/n);
      const max=Math.max(Math.abs(u[0]-l[0]),Math.abs(w[0]-v[0]));
      surface(c,[l,u,v,w],kind,[.55,.33,.13,-.04,.07,.25][i],'#332c284a',.26,l,[l[0]-max,u[1]],w);
    }
  }
  for(let i=0;i<6;i++)edge(c,arcPoint(i,r1,z1),arcPoint(i+1,r1,z1),'#271d1abc',.7);
}
function mill(c,roof){
  softShadow(c,0,2,21,8);
  roundWall(c,14.3,13.2,0,4,'stone');
  roundWall(c,13.2,10.8,4,20,'stone');
  gate(c,-3,6.6,5.7,9,.13);gate(c,6.3,-3.1,2.4,4,-.28,true);
  for(let i=1;i<=5;i++)timber(c,arcPoint(i,12,10),arcPoint(i,15.4,18),1.2);
  roundWall(c,15.4,15.4,17,19,'oak');
  roundWall(c,10.7,9.8,19,36,'lime');
  for(let i=0;i<7;i++)timber(c,arcPoint(i,10.8,19),arcPoint(i,10,36),1.05);
  for(let i=1;i<6;i+=2){
    const p=arcPoint(i+.5,10.8,23);
    gate(c,...p,2.5,4.7,-.48*Math.cos((i+.5)*Math.PI/6),true);
  }
  for(let i=0;i<=6;i++){
    timber(c,arcPoint(i,15,19),arcPoint(i,15,22.4),.75);
    if(i<6)timber(c,arcPoint(i,15,22.4),arcPoint(i+1,15,22.4),.9);
  }
  roundWall(c,12.6,12.8,35,36.4,'oak');
  const tip=[0,-51];
  for(let i=0;i<6;i++){
    const p=arcPoint(i,13,36),q=arcPoint(i+1,13,36);
    surface(c,[tip,p,q],roof,[.46,.33,.12,0,.03,.24][i],ink,.4,
      [Math.min(p[0],q[0],0),-51],[Math.max(p[0],q[0],0),-51],[Math.min(p[0],q[0],0),Math.max(p[1],q[1])]);
    edge(c,p,q,'#1e1b20',1);
  }
  edge(c,[0,-52],[0,-55],ink,1.1);oval(c,0,-52,1.2,1.4,'#be8d4f');
  oval(c,-.35,-52.4,.62,.48,'#ffe9be');
  timber(c,[0,-34],[-3,-29],2);
}
function wheatStack(c,x,y){
  softShadow(c,x,y,7.4,3);
  c.save();c.translate(x,y);c.scale(.81,.81);
  roundWall(c,6,4.8,0,7,'wheat');
  oval(c,0,-7,4.9,2.3,'#d3a75b');
  for(let i=0;i<6;i++)edge(c,arcPoint(i,5.7,3),arcPoint(i+1,5.7,3),'#60371a',.65);
  c.restore();
}
export function homestead(c,variant){
  c.save();c.translate(...P(2,-13.5));
  hall(c,['slate','clay','slate'][variant]);c.restore();
  c.save();c.translate(-16,-2);mill(c,variant===2?'clay':'slate');c.restore();
  // Bound sheaves on a timber pallet beside the barn's right gable.
  c.save();c.translate(...P(21,-20));block(c,0,0,0,10,11,.9,'oak');
  wheatStack(c,-3,-1.5);wheatStack(c,4,-1);wheatStack(c,0,1);wheatStack(c,0,-4.7);c.restore();
  c.save();c.translate(...P(9,8));block(c,-1,0,0,4,4,5,'oak');block(c,3,-1,0,3,3,3,'oak');c.restore();
}
// Leave the mill and barn on the same foundations after a raid. The empty
// roof, broken vanes and scorched rafters share the intact site's materials.
export function millRuin(c){
  c.save();c.translate(...P(2,-13.5));
  softShadow(c,0,2,29,12);
  block(c,0,0,-1.6,33,21,4,'stone','earth',.2);
  block(c,0,-8.6,2,30,2.8,7,'stone','slate',.17);
  block(c,-14,0,2,2,17,12,'stone','slate',.3);
  for(const x of [-14,-7,0,7,14]){
    timber(c,P(x,-9,5),P(x,0,x<0?20:10),1.7);
    timber(c,P(x,0,x<0?20:10),P(x,9,5),1.7);
  }
  const roof=[P(-16,0,21),P(-3,0,18),P(-5,11,7),P(-16,11,7)];
  surface(c,roof,'slate',.4,ink);
  for(const x of [-11,-8,-5,2,5,11,14]){
    const y=x%2?5:-3;
    timber(c,P(x-2,y,3),P(x+3,8,4),1.7);
  }
  for(const x of [-13,3,10,14])block(c,x,9,2,4,2,4+x%3,'stone','stone',.32);
  block(c,14,-8,2,4,4,19,'stone','iron',.3);
  block(c,14,-8,21,5,5,2,'stone','iron',.3);
  c.restore();
  c.save();c.translate(-16,-2);
  softShadow(c,0,3,22,10);
  roundWall(c,14.3,13.2,0,4,'stone');
  roundWall(c,13.2,11.1,4,17,'stone');
  oval(c,0,-17,11.2,5.55,'#211c1a');
  for(let j=6;j<18;j++){
    const h=[4,7,9,10,6,3,1,0,2,2,3,2][j-6];
    const a=arcPoint(j,11,17),b=arcPoint(j+1,11,17);
    const u=[a[0],a[1]-h-1],v=[b[0],b[1]-h-1];
    surface(c,[u,v,b,a],'stone',j<12?.2:.36,ink,.36);
    edge(c,u,v,'#afa18b',1.12);
  }
  gate(c,-3,6.6,5.7,9,.13);
  timber(c,[-11,-17],[7,-23],1.6);
  timber(c,[-9,-18],[5,-1],1.8);
  timber(c,[1,-17],[-15,-6],2.3);
  oval(c,-3,-15,2.7,2.55,'#231c1a');oval(c,-3.4,-15.4,1.45,1.4,'#b28a60');
  c.restore();
  c.save();c.globalCompositeOperation='source-atop';
  const soot=c.createLinearGradient(0,-31,0,3);
  soot.addColorStop(0,'#17161ae6');soot.addColorStop(1,'#38261e4a');
  c.fillStyle=soot;c.fillRect(-49,-42,98,61);c.restore();
}
export function canvasWings(c){
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2);
    surface(c,[[.3,-21],[5.3,-21],[3.5,-5],[.3,-5]],'lime',.06,ink,.73);
    timber(c,[0,0],[0,-21.6],1.1);
    for(let j=6;j<=20;j+=3.4)line(c,.5,-j,3+j*.11,-j,'#674322de',.52);
    line(c,.33,-18,5,-21,'#724b30',.58);line(c,.5,-8.5,3.7,-5.4,'#724b30',.55);
  }
  oval(c,0,0,2.6,2.6,'#37251b');oval(c,-.3,-.5,1.6,1.6,'#a07748');
  oval(c,-.6,-.8,1,1,'#e7c99b');oval(c,0,0,.58,.58,'#382319');
}

// Cropland remains below the troops. Ridges, dry stone boundary walls and
// split rails catch light above the dirt, with openings onto the real lanes.
// Reservations and planting share farm-local ground coordinates. One unit
// projects to (1, .5) or (-1, .5) on screen. A buffer around a lot accommodates
// the whole bunch of stalks, including the tilt of the ears above the soil.
export function farmLots(level,mask){
  const lots=[];
  const add=(kind,x,y,w,d)=>lots.push({kind,x,y,w,d});
  if(level>=2)add('shed',-26,27,16,17);
  if(level>=3)add('granary',34,-29,13,16);
  if(level>=4)add('barn',22,27,17,16);
  if(level>=5)add('yard',-22,-22,14,14);
  if(mask&1)add('watch',-32,8,12,12);
  if(mask&2)add('market',9,34,10,11);
  if(mask&4)add('hall',33,10,15,14);
  return lots;
}
export function cropland(x,y,lots){
  if(x>=-25&&x<=28&&y>=-29&&y<=21)return false;
  // The two doors lead onto a shared apron. Leave the diagonals reaching
  // the gates clear, even as the outbuildings go up.
  if((Math.abs(x)<3.1||Math.abs(y)<3.1))return false;
  return !lots.some(l=>Math.abs(x-l.x)<l.w/2+2.1&&Math.abs(y-l.y)<l.d/2+2.1);
}
function fenceEdge(c,sign,back){
  const point=(x,z)=>[sign*x,(back?-1:1)*(44-x*.5)-z];
  for(let i=0;i<9;i++){
    const x=i*88/9,end=(i+1)*88/9;
    edge(c,point(x,0),point(end,0),'#332a1966',2);
    for(const z of [2,4.9])timber(c,point(x,z),point(end,z),.86);
    if(!back&&i===4){
      timber(c,point(x,1.5),point(end,5),.83);
      timber(c,point(x,5),point(end,1.5),.76);
      edge(c,point(x+1,4),point(x+1,5.5),'#2b2322',1.45);
    }
  }
  for(let i=0;i<10;i++){
    const x=i*88/9;
    if(i%3===0||i===4||i===5){
      c.save();c.translate(...point(x,0));block(c,0,0,0,2.25,2.25,6.45,'stone','slate');c.restore();
    }else timber(c,point(x,0),point(x,6.1),1.35);
  }
}
function outbuilding(c,lot){
  const {x,y,kind,w,d}=lot;
  yard(c,x-w*.5,y-d*.5,w,d,1.5,'paving',.09);
  c.save();c.translate(...P(x,y,1.55));
  if(kind==='watch'){
    bastion(c,0,0,7.1,25,true);
  }else if(kind==='market'){
    block(c,0,0,0,8,6,4,'oak');
    for(const s of [-1,1])timber(c,P(s*4,-2),P(s*4,-2,10));
    for(let i=0;i<6;i++)poly(c,[P(-6+i*2,-3,11),P(-4+i*2,-3,11),P(-4+i*2,4,8),P(-6+i*2,4,8)],i%2?'#c3b187':'#316678',ink,.25);
    for(let j=0;j<9;j++)oval(c,j-6,-2+j*.35,.54,.68,j%2?'#bc4926':'#d89c20');
  }else if(kind==='yard'){
    block(c,0,0,0,11,9,7,'stone','slate');wheatStack(c,6,3);
  }else{
    c.scale(kind==='granary'?.48:.59,kind==='granary'?.74:.56);
    hall(c,kind==='barn'||kind==='shed'?'clay':'slate');
    if(kind==='hall')standard(c,1,-11,4.4,7.4,{color:'#b44b32'});
  }
  c.restore();
}
function field(c,variant,lots,mask){
  const r=dice(3021+variant*51);
  c.save();
  for(let y=-44;y<44;y+=22)for(let x=-44;x<44;x+=22)yard(c,x,y,22.1,22.1,0,'earth',.06);
  for(let i=0;i<360;i++){
    const y=r()*87-43.5,x=44+(r()-.44)*4,side=i%2===0?1:-1;
    const p=i%4<2?P(x*side,y):P(y,x*side);
    oval(c,...p,1+r()*3,.6+r(),r()>.4?'#59682c8f':'#baa25b74');
  }
  for(const sign of [-1,1])fenceEdge(c,sign,true);
  // Plant only outside the mill, hall, pallet and upgrade reservations.
  for(const a of [-42,3.5])for(const b of [-42,3.5]){
    const green=!(mask&16)&&(a>0)===(variant===1)&&b<0;
    block(c,a+19.2,b+19.2,-.5,38.4,38.4,1.9,'earth','earth',.1);
    const furrows=mask&16?13:10;
    for(let i=0;i<furrows;i++){
      const u=i*37.5/furrows+a+1;
      for(let j=0;j<19;j++){
        const v=b+1+j*1.94;
        if(!cropland(u+1.2,v+.9,lots))continue;
        const h=2.3+r()*1.4,p=P(u,v,1.4);
        edge(c,p,P(u+2.9,v,1.4),'#34241ec5',2.4);
        const colors=green?['#494726','#727533','#adb056','#bfbd64']:['#7e4c24','#a67929','#daa64f','#eed179'];
        for(let k=0;k<4;k++){
          const x=u+r()*2.4,y=v+r()*1.8,z=h+r();
          const foot=P(x,y,1.4),head=P(x-.2-r(),y+.28,z+1.4);
          edge(c,foot,head,colors[k<2?0:1],.68);
          edge(c,head,[head[0]-.25-r()*.52,head[1]-.62-r()*.88],colors[k%2+2],.72);
        }
      }
    }
  }
  // One continuous yard and two fan-shaped paths to the working gates.
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)
    yard(c,-23+i*12.5,-27+j*11.5,12.6,11.6,1.45,'paving',.095);
  for(let i=0;i<4;i++){
    yard(c,-2.9,18+i*6,5.9,6.15,.3,'earth',.02);
    yard(c,25+i*4.5,-3,4.65,6,.3,'earth',.02);
  }
  for(const lot of lots)if(lot.x+lot.y<13)outbuilding(c,lot);
  softShadow(c,3,-2,42,12,.36);
  poly(c,[[-21,0],[4,8],[36,4],[45,-2],[13,-7],[-33,-5]],'#2316074b',null);
  if(mask&8)stockade(c);
  else for(const sign of [-1,1])fenceEdge(c,sign,false);
  c.restore();
}
export function paintFarm(fieldLayer,variant,level,mask){
  const lots=farmLots(level,mask);
  field(fieldLayer,variant,lots,mask);
  for(const lot of lots)if(lot.x+lot.y>=13)outbuilding(fieldLayer,lot);
}

// Farm ownership is attached to the mill's finial or the lookout's spire.
export function millStandard(c,color,hasWatch){
  c.save();c.translate(...(hasWatch?[-40,-51.4]:[-16,-52.3]));
  timber(c,[0,0],[0,-13],1.25);
  const cloth=[[0,-13],[7,-12.1],[14,-13],[11,-9.2],[14,-6],[7,-5.6],[0,-6.5]];
  poly(c,cloth,color,ink,.59);
  poly(c,[[3,-12.4],[7,-12.1],[7,-5.6],[3,-6.15]],'#21303446',null);
  edge(c,[.2,-12.8],[6,-12],'#ffeeb686',.68);
  oval(c,0,-13.4,.94,1.04,'#dfb564');c.restore();
}

// A village has one square for all three farms. Each improvement has its
// own lot outside the homes. The perimeter is built once with the paving.
export function villageSquare(c,level,variant,mask){
  const masonry=level>=3;
  const side=32,scale=side/44;
  softShadow(c,3,3,77,36,.49);
  for(let y=-side;y<side;y+=16)for(let x=-side;x<side;x+=16)
    yard(c,x,y,16.1,16.1,0,masonry?'paving':'earth',.09);
  const perimeter=back=>{
    c.save();c.scale(scale,scale);
    if(!back&&(mask&8))stockade(c);
    else for(const s of [-1,1])fenceEdge(c,s,back);
    c.restore();
  };
  perimeter(true);
  const prop=(kind,x,y,size)=>{
    c.save(); c.translate(x,y);c.scale(size,size);civicProp(c,kind,variant);c.restore();
  };
  if(level>=4){
    for(const side of [-1,1])bastion(c,side*20,-16,5.8,17+level*1.8,level>=5);
  }
  if(level>=2)dwelling(c,variant+1,0,-17,level>=4?.94:.67);
  else prop('garden',0,-20,.92);
  dwelling(c,variant,-21,-5,.73);
  if(level>=3)dwelling(c,variant+1,22,-5,.75);
  else prop('garden',21,-6,.9);
  if(mask&1)prop('watch',-46,0,1.04);
  else prop('garden',-46,0,.72);
  if(mask&4)dwelling(c,3,43,0,.84);
  else prop('crates',42,.5,.98);
  prop(level>=3?'fountain':'garden',0,6,level===5?1.05:.83);
  if(mask&2)prop('market',-23,13,.945);
  else prop('crates',-23,12,.75);
  prop(level===5?'market':'garden',23,13,.86);
  perimeter(false);
}

// The court, curtain walls and central hall share one cached site model.
// These layers have fixed model coordinates. A growth transition changes only
// their drawing scale and never populates the cache with intermediate sizes.
const courts=new Map(),dwellings=new Map();
export function stamp(w,h,x,y,paint,scale=3){
  const a=document.createElement('canvas');
  a.width=w*scale;a.height=h*scale;
  const c=a.getContext('2d');c.scale(scale,scale);c.translate(x,y);c.lineJoin='round';c.lineCap='round';
  paint(c);return a;
}

export function bastion(c,x,y,r,h,tall){
  c.save();c.translate(x,y);softShadow(c,2,2,r*1.85,r*.78);
  roundWall(c,r+1.6,r,0,4,'stone');
  roundWall(c,r,r*.94,4,h-3,'stone');
  for(let i=1;i<6;i+=2){
    const p=arcPoint(i+.55,r,h*.48);
    edge(c,[p[0]-.4,p[1]+.8],[p[0]-.4,p[1]-3.5],'#f0d3a6',1.2);
    edge(c,p,[p[0],p[1]-3.7],'#231e20',1);
  }
  roundWall(c,r,r+1.3,h-3,h,'stone');
  const top=r+1.3;
  oval(c,0,-h,top,top*.5,'#635544');
  oval(c,0,-h,top-1.8,(top-1.8)*.5,'#393332');
  if(tall){
    for(let i=0;i<6;i++){
      const a=arcPoint(i,top+.8,h),b=arcPoint(i+1,top+.8,h),p=[0,-h-14];
      const left=Math.min(a[0],b[0],0),right=Math.max(a[0],b[0],0);
      surface(c,[p,a,b],'slate',[.36,.23,.06,-.06,0,.2][i],ink,.32,[left,p[1]],[right,p[1]],[left,Math.max(a[1],b[1])]);
    }
    line(c,0,-h-14,0,-h-17,ink,1.16);oval(c,-.15,-h-16,1,1,'#c7a568');
  }else for(let i=7;i<19;i++){
    const a=arcPoint(i-.29,top,h),b=arcPoint(i+.29,top,h);
    const u=[a[0],a[1]-2.4],v=[b[0],b[1]-2.4];
    surface(c,[u,v,b,a],'stone',i%12<3?.28:.04,ink,.34);
    edge(c,u,v,'#f6ddb1',.66);
  }
  c.restore();
}
function wallCourse(c,a,b,height){
  const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.max(1,Math.round(Math.abs(dx)/14));
  const p=(t,h)=>[a[0]+dx*t,a[1]+dy*t-h];
  for(let i=0;i<n;i++){
    const l=i/n,r=(i+1)/n;
    surface(c,[p(l,height),p(r,height),p(r,0),p(l,0)],'stone',dy<0?.38:.14,'#382e26ab',.32);
    edge(c,p(l,1),p(r,1),'#2b232260',1.4);
  }
  edge(c,p(0,height),p(1,height),ink,1.8);
  edge(c,p(0,height+.35),p(1,height+.35),'#d8c5aa',1.1);
}
function entrance(c){
  // Each step has an illuminated tread and a shaded riser.
  for(let j=0;j<7;j++){
    const y=12.5+j*2.7,w=9.3+j*.55;
    surface(c,[[-w,y],[w,y],[w+.3,y+2],[-w-.3,y+2]],'paving',-.05,ink,.25);
    surface(c,[[-w-.3,y+2],[w+.3,y+2],[w+.55,y+2.85],[-w-.55,y+2.85]],'stone',.47,null);
    line(c,-w,y+1.85,w,y+1.85,'#f5d8a7c9',.43);
  }
  for(const side of [-1,1]){
    const a=[side*10.3,12],b=[side*14.5,31.4];
    edge(c,a,b,'#382f29',3.2);edge(c,a,b,'#a68e6a',2.5);
    edge(c,[a[0]-.5,a[1]],[b[0]-.5,b[1]],'#dfc796',.79);
  }
}
function court(c,stage,level,front){
  const back=[[-64,2],[-52,-16],[0,-31],[52,-16],[64,2]];
  const lip=[[64,2],[44,17],[14,28],[-14,28],[-44,17],[-64,2]];
  if(!front){
    softShadow(c,5,7,77,34);
    for(let i=0;i<4;i++)wallCourse(c,back[i],back[i+1],9);

    // The courtyard's paving is clipped to the footprint, not the map grid.
    c.save();c.beginPath();c.moveTo(-64,-4);
    for(const p of [...back.slice(1),...lip.slice(1)])c.lineTo(p[0],p[1]-6.5);
    c.closePath();c.clip();
    for(let y=-44;y<44;y+=15)for(let x=-44;x<44;x+=15)yard(c,x,y,15.1,15.1,6.5,'paving',.04);
    softShadow(c,3,0,59,18,.89);c.restore();

    return;
  }
  for(let i=0;i<5;i++)if(i!==2){
    const a=lip[i+1],b=lip[i];wallCourse(c,a,b,7.5);
    if(level>=2)for(let j=0;j<5;j++){
      const p=[a[0]+(b[0]-a[0])*(j+.17)/5,a[1]+(b[1]-a[1])*(j+.17)/5-7.7];
      wallCourse(c,p,[p[0]+2.6,p[1]+(b[1]-a[1])*.093],2.4);
    }
  }
  entrance(c);
  for(const s of [-1,1]){
    if(level>=3){c.save();c.translate(s*45.5,16);block(c,0,0,0,6,6,11,'stone','slate');c.restore();}
    c.save();c.translate(s*17.3,26);block(c,0,0,0,4.4,4.4,9,'stone','slate');c.restore();
  }
}
// A wall is split into roughly square masonry patches so a long face
// does not stretch a single block of stone across the entire building.
function facade(c,a,b,h,tone,parapet=true,material='stone'){
  const run=b[0]-a[0],rise=b[1]-a[1],cols=Math.ceil(Math.abs(run)/18),rows=Math.ceil(h/16);
  const p=(t,z)=>[a[0]+run*t,a[1]+rise*t-z];
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const l=i/cols,r=(i+1)/cols,z=h*j/rows,top=z+h/rows;
    surface(c,[p(l,top),p(r,top),p(r,z),p(l,z)],material,tone,null);
  }
  edge(c,p(0,0),p(1,0),'#291e1bc2',1.2);
  edge(c,p(0,0),p(0,h),ink,.53);
  edge(c,p(1,0),p(1,h),ink,.53);
  for(const z of [2.8,h-3]){
    edge(c,p(0,z),p(1,z),'#221d1c99',2.1);
    edge(c,p(0,z+.62),p(1,z+.62),'#ddc495',.73);
  }
  if(!parapet)return;
  const n=Math.ceil(Math.abs(run)/6);
  for(let i=0;i<n;i++){
    const l=(i+.11)/n,r=(i+.69)/n;
    surface(c,[p(l,h+3.2),p(r,h+3.2),p(r,h),p(l,h)],material,tone,ink,.43);
    edge(c,p(l,h+3.2),p(r,h+3.2),'#f1dbaf',.68);
    edge(c,p(r,h),p(r,h+3.2),'#332521',.64);
  }
}
export function standard(c,x,y,width,h,team){
  c.save();c.translate(x,y);const w=width*.5;
  const color=team.teamColor||team.color||'#5477a0';
  const g=c.createLinearGradient(-w,0,w,0);
  g.addColorStop(0,team.dark||'#21293c');g.addColorStop(.39,color);
  g.addColorStop(.75,team.dark||'#21293c');g.addColorStop(1,color);
  poly(c,[[-w,0],[w,0],[w,h*.77],[0,h],[-w,h*.77]],g,'#e5bd76',.7);
  line(c,-w-1,0,w+1,0,ink,1.6);line(c,-w-1,-.3,w+1,-.3,'#daa050',.64);
  poly(c,[[0,h*.23],[w*.53,h*.44],[0,h*.65],[-w*.53,h*.44]],'#f4d494',null);
  c.restore();
}
function greatGate(c,height,team){
  const a=[-15,11],b=[15,11];
  // Gives the arch a deep intrados, a portcullis and distinct oak doors.
  facade(c,a,b,height,.08);
  gate(c,0,11,16,20,0);
  for(let i=0;i<11;i++){
    const p=(j,r)=>[-Math.cos(j*Math.PI/11)*r,-1-Math.sin(j*Math.PI/11)*r];
    surface(c,[p(i,10.4),p(i+1,10.4),p(i+1,8.15),p(i,8.15)],'stone',i*.024,ink,.38);
  }
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const y=11-i*2.4,x=s*9.4;
      surface(c,[[x-1.3,y-2.4],[x+1.3,y-2.4],[x+1.3,y],[x-1.3,y]],'stone',s>0?.34:.01,ink,.36);
    }
    for(const y of [2,8])line(c,s*.6,y,7.5*s,y,'#352521',1);
    oval(c,s*1.6,5,.56,.69,'#cda467');
  }
  for(let x=-6;x<=6;x+=2)line(c,x,-6+.1*x*x,x,.5,'#1b1717',.72);
  line(c,-7.4,-1,7.4,-1,'#221e1d',1.1);
  poly(c,[[-6,-11],[0,-16],[6,-11],[4,-6],[-4,-6]],team.dark||'#302624','#e3c287',.69);
}
function watchHeight(stage,defense){return 33+Math.min(defense,4)+stage*2;}
export function standardSocket(width,team,stage,defense){
  const roof=cityStyle(team).style==='battlement'?0:14;
  return [width*.39,(4-watchHeight(stage,defense)-roof)*width/100];
}
function citadel(c,team,stage,defense,city){
  const style=cityStyle(team),roof=['steeple','dome'].includes(style.style)&&team.sigil!=='beacon'?'clay':'slate';
  const timberHall=['logs','prows','stilt'].includes(style.style),high=stage>=3;
  const keepHeight=49+stage*5,gateHeight=26+Math.min(defense,4),tone=['spike','prows'].includes(style.style)?.31:0;
  const sideHeight=34+stage*5+(defense>=4?4:0);
  softShadow(c,0,0,58,16);
  // The rear parapet, hall, corner towers and gate are one structure.
  for(const side of [-1,1]){
    if(stage>1||defense>=3)bastion(c,side*27,-15,8.4,sideHeight,style.style!=='battlement'&&(high||style.style==='steeple'));
  }
  const h=keepHeight;
  const A=[-24,-9],B=[4,5],C=[25,-5.5];
  facade(c,A,B,h,.05+tone,false);
  facade(c,B,C,h,.36+tone,false);
  for(const z of [34,46,58]){
    if(z>h-4)continue;
    for(const x of [-19,-12,-5,1])gate(c,x,(x-4)*.5+5-z,3.4,6.4,.5,true);
    for(const x of [9,15.5,21])gate(c,x,5-(x-4)*.5-z,3.45,6.4,-.5,true);
  }
  // Overhanging gallery with mortised braces above each window bay.
  for(const [x,y,slope,span]of [[-25,-9,.5,29],[4,5.5,-.5,22]]){
    const p=(t,z)=>[x+t,y+t*slope-z];
    facade(c,p(0,h-3),p(span,h-3),10,slope>0?.04:.36,false,timberHall?'oak':'lime');
    for(let j=0;j<span;j+=5.7){
      const end=Math.min(j+5.7,span);
      timber(c,p(j,h-6),p(j,h+7),1.02);
      timber(c,p(j,h-2),p(end,h+5),.86);
      if(end-j>4)gate(c,...p(j+2.8,h+.4),2.48,4.4,slope);
    }
    for(const z of [h-3,h+6])timber(c,p(0,z),p(span,z),1.34);
  }
  // The stronger stone crown projects beyond the upper gallery.
  if(high){
    for(const [x,y,slope,span]of [[-26,-9.5,.5,30],[4,5.5,-.5,23]]){
      const p=(t,z)=>[x+t,y+t*slope-z];
      for(let i=1;i<span;i+=4.2){
        facade(c,p(i,h-5.5),p(i+1.9,h-5.5),4.5,slope>0?.04:.3,false);
      }
      facade(c,p(0,h-3),p(span,h-3),4,slope>0?.01:.36);
    }
  }
  const eave=h+6;
  const rise=style.style==='spike'?24:style.style==='steeple'?20:15;
  const a=[-28,-10-eave],b=[4,6-eave],d=[28,-6-eave],p=[-16,-16-eave-rise],q=[16,-eave-rise];
  surface(c,[p,q,b,a],roof,.02,ink,.8);
  surface(c,[q,d,b],roof,.39,ink,.7,[4,q[1]],[28,q[1]],[4,b[1]]);
  for(const pair of [[a,p],[p,q],[a,b],[q,d],[b,d],[q,b]])timber(c,...pair,1.26);
  if(style.style==='snow'){
    edge(c,p,q,'#e0e6f0',1.5);edge(c,a,b,'#d8dfe6d6',1.44);
  }

  // The royal hall has flanking dormers. Their gables and flashing sit
  // on the pitch of the roof, entirely within its outer silhouette.
  if(city>=4||stage>=3)for(const x of [-17,-4]){
    const at=[x,-eave+4+x*.5-3],peak=[x+4,at[1]-9];
    const l=[x-4,at[1]-2],r=[x+4,at[1]+2],m=[x,at[1]-7];
    surface(c,[l,m,r],'lime',.12,ink,.4,l,r,m);
    surface(c,[m,peak,[x+8,at[1]],r],roof,.28,ink,.46);
    timber(c,l,m,.82);timber(c,m,r,.82);gate(c,x,at[1]-.3,2.9,4,.5,true);
  }
  if(city>=4||high){
    standard(c,-10,4-h*.71,6.2,16,team);
    standard(c,16,6-h*.71,5.8,15,team);
  }
  for(const side of [-1,1]){
    const x=side*39,y=3; // foot of the corner tower
    facade(c,[side*15,11],[x,y],gateHeight-4,side>0?.38:.09);
    bastion(c,x,y,10.8,watchHeight(stage,defense),style.style!=='battlement');
    standard(c,x,y-gateHeight+1,7.7,17,team);
    const slope=side>0?-.333:.333;
    gate(c,side*25,1,2.6,6,slope,true);gate(c,side*20,3,2.5,6,slope,true);
  }
  greatGate(c,gateHeight,team);
  for(const s of [-1,1]){
    bastion(c,16*s,10,5.5,gateHeight+4,defense>=5);
    standard(c,16*s,15-gateHeight,5.2,11,team);
  }
}
export function keepModel(c,width,team,stage,defense,city){
  const key=[team.sigil,team.color,team.teamColor,stage,defense,city>=4,!!texture('stone')].join('/');
  let image=courts.get(key);
  if(!image){
    image=stamp(160,160,80,120,d=>{
      court(d,stage,defense,false);
      citadel(d,team,stage,defense,city);
      court(d,stage,defense,true);
    },2.5);
    if(courts.size>=32)courts.delete(courts.keys().next().value);
    courts.set(key,image);
  }
  c.drawImage(image,-width*.8,-width*1.2,width*1.6,width*1.6);
}
// Replace the two front rails with split logs and braced gates. Always
// leave the same gates opposite the farm apron, including the village square.
export function stockade(c){
  const r=dice(3057);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    for(let j=0;j<32;j++){
      const x=1.38+j*2.75,y=44-x*.5;
      if(x>39&&x<49)continue;
      const h=6.6+r()*1.6;
      timber(c,[x,y],[x,y-h],2.66);
      poly(c,[[x-1.4,y-h],[x,y-h-2],[x+1.3,y-h]],'#bf945e',ink,.34);
    }
    for(const h of [2,5])timber(c,[0,44-h],[88,-h],.95);
    for(const s of [1,-1])timber(c,[39,21+s*2],[49,16-s*2],.94);
    c.restore();
  }
}

// A fire ring is a single sprite per frame, including the coals and smoke.
// The low setting uses a bright still instead of dropping the flame layer.
const hearth=[];
export function campfire(c,time,animated){
  const index=animated?Math.floor(time*13)%20:5;
  if(!hearth[index])hearth[index]=stamp(48,56,24,45,d=>{
    const r=dice(6835),turn=index*Math.PI/10;
    softShadow(d,1,1,16,7,.74);
    const stone=i=>{
      const theta=i*Math.PI/7,x=Math.cos(theta)*9.1,y=Math.sin(theta)*4.45;
      const w=1.86+r()*.55,h=1.24+r();
      surface(d,[[x-w,y-.5],[x+w-.36,y-.79],[x+w,y+.72],[x-.47,y+h],[x-w+.31,y+.84]],'stone',.52,ink,.36);
      surface(d,[[x-w,y-.51],[x-.62,y-h],[x+w-.38,y-1.2],[x+w,y+.15],[x-.54,y+.53]],'stone',.2,null);
      edge(d,[x-w+.2,y-.43],[x-.64,y-h],'#e5b580',.42);
    };
    for(let i=7;i<14;i++)stone(i);
    oval(d,0,0,8.4,4.4,'#30201c');
    for(let i=0;i<60;i++)oval(d,r()*13-6.5,r()*5-2.5,r()*.94+.32,r()*.51+.25,
      ['#6f3324','#ec5a1d','#ffc14c','#34201c'][i%4]);
    for(let i=0;i<3;i++){
      const a=[-7+r(),i*2-3],b=[6+r(),-i*2+1];
      timber(d,a,b,2.1);edge(d,a,b,'#241414a1',1.78);
      for(let j=0;j<5;j++)line(d,a[0]+r()*10,a[1],a[0]+3+r()*6,b[1],'#fc631781',.34);
    }
    for(let i=0;i<7;i++)stone(i);
    for(let i=0;i<4;i++){
      const f=(i*.25+index/20)%1;
      softShadow(d,7*f+2*Math.sin(f*7),-13-f*22,4+f*5,7,.22*(1-f));
    }
    const warmth=d.createRadialGradient(0,-4,1,0,-4,16);
    warmth.addColorStop(0,'#ffb02bcc');warmth.addColorStop(.45,'#ff65194b');warmth.addColorStop(1,'#ff661100');
    d.fillStyle=warmth;d.fillRect(-16,-20,32,32);
    const lick=(x,y,w,h,sway,hot)=>{
      const glow=d.createLinearGradient(0,y,0,y-h);
      glow.addColorStop(0,hot?'#fffce2':'#ffb51b');
      glow.addColorStop(.51,hot?'#fff479':'#ff6515');
      glow.addColorStop(1,hot?'#ffd74b':'#e8400a6a');
      d.fillStyle=glow;d.beginPath();d.moveTo(x-w,y);
      d.bezierCurveTo(x-w*2,y-.3*h,x+w*.55,y-.47*h,x+sway,y-h);
      d.bezierCurveTo(x+sway*.7,y-h*.63,x+w*2.3,y-.41*h,x+w,y);
      d.quadraticCurveTo(x,y+1.4,x-w,y);d.fill();
    };
    for(let i=-2;i<=2;i++){
      const h=15-Math.abs(i)*3+3*Math.cos(turn*3+i*3.4),sway=Math.sin(turn*2+i*4)*2+1.4;
      lick(i*1.84,-1.4,2.13,h,sway,false);
    }
    for(let i=-1;i<=1;i++)lick(i*2,-.9,1.47,7+Math.cos(i+turn*3)*2.6,Math.cos(turn+i)*1.7,true);
    for(let i=0;i<6;i++){
      const f=(index/20+i*.167)%1;
      oval(d,-4+i*1.3+2*Math.sin(i+f*7)+f*3,-6-f*15,.32,.57,f>.72?'#ffb54169':'#ffd96b');
    }
  },3);
  c.drawImage(hearth[index],-24,-45,48,56);
}
const civic=new Map();
// Small yards use one cached illustration per roof/awning variant. These
// share materials with fortifications but do not grant defence or block paths.
export function civicProp(c,type,variant){
  if(!['watch','market','tent','garden','fountain','crates'].includes(type))return false;
  const key=type+variant;
  if(!civic.has(key))civic.set(key,stamp(52,65,26,51,d=>{
    const r=dice(702+variant),fabric=['#386677','#983b2b','#987635'][variant];
    softShadow(d,1,1,21,8);
    if(type==='watch')bastion(d,0,1,7.9,24,true);
    if(type==='crates'){
      block(d,-3,2,0,6,5,6,'oak');block(d,3,-1,0,5,4,4,'oak');
      block(d,3,4,0,4,4,4,'oak');
    }
    if(type==='tent'){
      const tip=[0,-21];
      for(let i=0;i<6;i++){
        const a=arcPoint(i,11.5,0),b=arcPoint(i+1,11.5,0);
        if(i===3)poly(d,[tip,a,b],'#3b261f');
        else surface(d,[tip,a,b],'lime',[.48,.26,.08,.12,.11,.24][i],ink,.43,[-12,-21],[12,-21],[-12,6]);
      }
      line(d,0,-21,0,-27,ink,.8);
      poly(d,[[0,-27],[6,-25],[0,-23]],fabric,ink,.38);
    }
    if(type==='garden'){
      block(d,0,0,0,17,17,1.3,'stone','earth');
      for(let i=0;i<130;i++){
        const x=r()*15-7.5,y=r()*15-7.5,p=P(x,y,2+r()*1.5);
        oval(d,...p,1.2,.87,['#354129','#516329','#8a923b','#778245'][i%4]);
        if(i%6===0)oval(d,p[0],p[1]-1,.69,.59,i%5?'#efd279':'#c74f2d');
      }
    }
    if(type==='fountain'){
      roundWall(d,13,13,0,3,'stone');oval(d,0,-3,13,6.5,'#a9977e');oval(d,0,-3,11,5.5,'#4d7a80');
      roundWall(d,3,2,2,12,'stone');roundWall(d,3,6,10,13,'stone');
      oval(d,0,-13,6,3,'#b1a183');oval(d,0,-13,5,2.5,'#77a5ad');oval(d,0,-15,1,1.4,'#d8d3b6');
    }
    if(type==='market'){
      block(d,0,0,0,15,9,5,'oak');
      for(const s of [-1,1])timber(d,P(s*7,-3),P(s*7,-3,17),.95);
      for(let i=0;i<7;i++){
        const x=-9+i*2.6;
        const a=P(x,-5,17),b=P(x+2.6,-5,17),u=P(x+2.6,6,12),v=P(x,6,12);
        surface(d,[a,b,u,v],'lime',.1,ink,.2);
        if(i%2===0){d.globalAlpha=.84;poly(d,[a,b,u,v],fabric,null);d.globalAlpha=1;}
        edge(d,u,v,i%2?'#e2c795':fabric,2);
      }
      for(let i=0;i<35;i++)oval(d,...P(r()*14-7,3+r(),5+r()*2),.83,.74,['#943328','#bd8127','#8b9839'][i%3]);
      block(d,10,0,0,4,4,4,'oak');
    }
  }));
  c.drawImage(civic.get(key),-26,-51,52,65);
  return true;
}
// The same roofs also appear on outlying pairs of houses and village lanes.
export function dwelling(c,variant,x=0,y=0,scale=1){
  let image=dwellings.get(variant);
  if(!image){
    image=stamp(60,54,30,34,d=>{
      softShadow(d,1,3,27,13);
      hall(d,variant%2?'clay':'slate');
      if(variant>=2){
        d.save();d.translate(-7,8);block(d,0,0,0,5,4,4,'oak');d.restore();
      }
    });
    dwellings.set(variant,image);
  }
  c.drawImage(image,x-30*scale,y-34*scale,60*scale,54*scale);
}
