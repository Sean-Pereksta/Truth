import {queueArtwork} from './asset-loader.js';
import {texture,surface} from './materials.js';

// Timber, iron, linen and house-coloured liveries. Model-space coordinates
// are projected from the soldier's facing so wheels, poles and crews turn as
// a unit. No external model loader or additional draw loop.
const tau=2*Math.PI;
const oak=['#43291f','#83563f','#ca9864'],iron=['#22252c','#52545c','#b7b8b1'];
const timber=new Map();
// The same UV strips are reused for both siege engines. Grain runs down
// the length of each separate timber even as its projection foreshortens.
const strips=new Map();
function strut(c,len,width,metal,variant){
  const kind=metal?'iron':'oak',tile=texture(kind);
  if(!tile)return false;
  const key=kind+variant;
  let strip=strips.get(key);
  if(!strip){
    strip=document.createElement('canvas');strip.width=100;strip.height=20;
    const d=strip.getContext('2d');
    d.save();d.filter='contrast(135%) saturate(68%)';
    d.drawImage(tile,0,variant*16+1,64,14,0,0,100,20);d.restore();
    if(!metal){
      // Broader split grain stays legible once the arm is only six pixels wide.
      for(let i=0;i<3;i++){
        const x=8+i*31,y=3+((variant+i)*7)%8;
        d.fillStyle='#462012c5';d.beginPath();d.moveTo(x-5,y);d.lineTo(x+9,y+4);
        d.lineTo(x+24,y+1);d.lineTo(x+8,y+.6);d.fill();
        d.fillStyle='#ffcf7fcb';d.fillRect(x,y+3,14,1.6);
      }
      d.beginPath();d.ellipse(26+variant*13,8,6.6,3.5,.15,0,tau);
      d.fillStyle='#3e2115d6';d.fill();d.strokeStyle='#ffcd83be';d.lineWidth=1.3;d.stroke();
    }
    const shade=d.createLinearGradient(0,0,0,20);
    shade.addColorStop(0,metal?'#eeebd9e8':'#ffe3a7ba');
    shade.addColorStop(.16,metal?'#abb3bf99':'#ffcd8033');
    shade.addColorStop(.24,'#38252525');shade.addColorStop(.66,'#29161344');
    shade.addColorStop(.7,'#2b1922ac');shade.addColorStop(1,'#1c1614df');
    d.fillStyle=shade;d.fillRect(0,0,100,20);
    // Irregular sapwood chips, with the cut edge lit on the underside.
    if(!metal)for(let i=0;i<7;i++){
      const x=(i*57+variant*29)%93,y=(i*7+variant*5)%12+2;
      d.fillStyle='#35251e85';d.fillRect(x,y,3+i,1.5);
      d.fillStyle='#ffe19a7f';d.fillRect(x+1,y+1.5,3+i,1);
    }
    strips.set(key,strip);
  }
  c.drawImage(strip,0,-width*.55,len,width*1.08);
  return true;
}

let wheelFace;
// A single transparent, layered wheel face rotates in the true wheel plane.
// Empty spaces between spokes show the undercarriage and far wheels.
function spokeWheel(){
  if(wheelFace)return wheelFace;
  const oak=texture('oak'),iron=texture('iron');
  if(!oak||!iron)return null;
  const a=document.createElement('canvas');a.width=a.height=80;
  const c=a.getContext('2d');c.translate(40,40);
  const disk=(r,fill)=>{c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=fill;c.fill();};
  function band(r,inner,img){
    c.save();c.beginPath();c.arc(0,0,r,0,tau);c.arc(0,0,inner,0,tau,true);
    c.clip();c.drawImage(img,-r,-r,r*2,r*2);c.restore();
    for(const radius of [r,inner]){
      c.beginPath();c.arc(0,0,radius,0,tau);c.lineWidth=2.2;c.strokeStyle='#261f1c';c.stroke();
    }
  }
  for(let i=0;i<8;i++){
    c.rotate(tau/8);c.fillStyle='#35231f';c.fillRect(0,-4,31,8);
    c.drawImage(oak,0,i%4*16,64,16,0,-2.9,31,5.8);
    c.fillStyle='#f8d8a2c2';c.fillRect(8,-2.8,17,1.35);
  }
  band(35,26,oak);band(38,33,iron);
  for(let i=0;i<8;i++){
    c.rotate(tau/8);
    c.fillStyle='#20181bc4';c.fillRect(26,-1,10,2);
    c.fillStyle='#f4d092';c.fillRect(28,-1.6,2.9,2.7);
    c.beginPath();c.arc(0,0,32,.08,.55);c.strokeStyle='#f1d3a477';c.lineWidth=1.4;c.stroke();
  }
  disk(12,'#291b17');disk(10,'#90562e');band(9,3,iron);
  return wheelFace=a;
}
// Small repeating, deterministic wood grain. Reuse it across projected
// boards so the wall of a tower does not need a draw call for every streak.
function grain(c,color){
  if(!globalThis.document||!c.createPattern)return color;
  if(timber.has(color))return timber.get(color);
  const tile=document.createElement('canvas');tile.width=tile.height=24;
  const ctx=tile.getContext('2d');
  ctx.fillStyle=color;ctx.fillRect(0,0,24,24);
  for(let i=0;i<64;i++){
    ctx.fillStyle=i%3?'#24131842':'#ffde9a49';
    ctx.fillRect(i*17%24,(i*5+i*i*.71)%24,2+i%8,.52);
  }
  const pattern=c.createPattern(tile,'repeat')||color;
  timber.set(color,pattern);
  return pattern;
}
// Auxiliary bodies share the engineer rig, with both hands extended to
// carry or push. One sheet serves all wagons, ladders and trebuchet teams.
// The shared directional palette bounds memory for the different liveries.
const carriers={w:64,h:80,ax:32,ay:69,columns:{size:11},tint:true};
function requestCarriers(){
  if(!carriers.ready&&globalThis.window&&globalThis.Image){
    carriers.ready=new Promise(resolve=>{
      const image=new Image();
      image.onload=()=>{
        if(image.width===carriers.w*carriers.columns.size&&image.height===16*carriers.h)carriers.img=image;
        resolve(!!carriers.img);
      };
      image.onerror=()=>resolve(false);
      queueArtwork(image,'assets/portraits/train-crew.webp');
    });
  }
  return carriers.ready;
}

function drawCarrier(c,palette,x,y,size,color,angle,phase,moving,bend=0){
  if(!palette)return false;
  if(!carriers.img){requestCarriers();return false;}
  const pose=moving?1+(Math.floor(phase*8/tau)&7):bend>.74?10:bend>.34?9:0;
  const row=Math.round(angle*16/tau)&15;
  const f=palette.frame(carriers,pose,row,color,false);
  c.drawImage(f.page.canvas,f.x,f.y,f.w,f.h,x+(f.cell.left-carriers.ax)*size,
    y+(f.cell.top-carriers.ay)*size,f.w*size,f.h*size);
  return true;
}

// Dense batteries at field zoom share textured projections. Keep paint,
// crews and rolling wheels separate so one set works for every house.
// 32 headings and 9 arm positions use at most 12 MiB of hull pixels.
const battery=new Map(),wheelBands=[];
let batteryBytes=0;
function fieldHull(c,key,paint,tall){
  let tile=battery.get(key);
  if(tile)battery.delete(key);
  else{
    const height=tall?80:56,bytes=84*height*1.5*4;
    while(batteryBytes+bytes>12*1024*1024){
      const oldest=battery.keys().next().value,old=battery.get(oldest);
      battery.delete(oldest);
      batteryBytes-=old.width*old.height*4;
      if(old.height===height*1.5)tile=old;
    }
    if(!tile){
      tile=document.createElement('canvas');tile.width=84;tile.height=height*1.5;
    }
    const ctx=tile.getContext('2d');
    ctx.setTransform(1.5,0,0,1.5,42,tile.height-18);
    ctx.clearRect(-28,12-height,56,height);
    ctx.lineJoin='round';ctx.lineCap='round';paint(ctx);
    batteryBytes+=bytes;
  }
  battery.set(key,tile);
  c.drawImage(tile,-28,12-tile.height/1.5,56,tile.height/1.5);
}
// Reuse the expensive full-resolution woodwork, cloth and metal (13 MiB).
// Wheels, people and flags keep moving independently of the chassis.
const hulls=new Map();
let spokes;
function drawHull(c,key,paint){
  if(!key||!globalThis.document){paint(c);return;}
  let tile=hulls.get(key);
  if(tile)hulls.delete(key);
  else{
    if(hulls.size>=80){
      const oldest=hulls.keys().next().value;
      tile=hulls.get(oldest);hulls.delete(oldest);
    }else{
      tile=document.createElement('canvas');tile.width=186;tile.height=228;
    }
    const ctx=tile.getContext('2d');
    ctx.setTransform(3,0,0,3,93,192);
    ctx.clearRect(-31,-64,62,76);
    ctx.lineJoin='round';ctx.lineCap='round';
    paint(ctx);
  }
  hulls.set(key,tile);
  c.drawImage(tile,-31,-64,62,76);
}

const onFoot=type=>type==='engineers'||type==='siege_escort';
export function drawTrain(c,u,team,p,t,moving=false,portrait=false,bearing,phase=u.phase||0,palette,engine=null,compact=false,armyScale=1){
  const type=u.type;
  const scale=portrait?1:armyScale*(type==='siege_tower'?1.14:1.34)*Math.min(1,.7+Math.max(0,t-(u.spawn??t-1))*1.5);
  const bearingAngle=portrait?-.42:bearing??(Math.atan2(u.facingY??0,u.facingX??1)+Math.PI/4);
  compact=!!(compact&&engine&&!engine.working&&globalThis.document&&texture('oak'));
  const row=Math.round(bearingAngle*32/tau)&31;
  const angle=compact?row*tau/32:bearingAngle;
  const a=Math.cos(angle),b=Math.sin(angle),flip=a<0?-1:1;
  const heading=Math.round(angle*4096/tau)&4095;
  const step=moving?Math.sin(phase*2):0;
  const attack=Math.sin(Math.PI*(u.attackAnim||0)),deploy=portrait?1:u.deployment||0;
  const dye=[team.dark||'#273549',team.color||'#4f7fa0','#f0cd8a'];
  const wood=oak.map(color=>grain(c,color));
  const P=(x,y,z)=>[x*a-y*b,(x*b+y*a)*.49-z];
  const path=(list,fill,line='#281a19',width=.53)=>{
    c.beginPath();
    list.forEach((v,i)=>i?c.lineTo(...v):c.moveTo(...v));
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
  };
  const dot=(q,r,col,h=r)=>{
    c.beginPath();c.ellipse(...q,r,h,0,0,tau);c.fillStyle=col;c.fill();
  };
  const stud=(q,r=.92)=>{
    dot(q,r,'#291f1c');dot([q[0]-.16,q[1]-.24],r*.57,'#efc994');
  };
  const beam=(p1,p2,width=2,palette=wood)=>{
    const q=[P(...p1),P(...p2)];
    if(engine||palette===wood&&width>1.5){
      const [[x,y],[x2,y2]]=q,dx=x2-x,dy=y2-y,len=Math.hypot(dx,dy);
      if(len<.01)return;
      c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));
      const metal=palette===iron,top=-width*.55;
      c.fillStyle=metal?'#1b1a22':'#30201a';c.fillRect(-.25,top-.26,len+.5,width*1.1+.62);
      if(!strut(c,len,width,metal,Math.abs(Math.round(p1[0]+p1[1]+p2[2]))%4)){
        c.fillStyle=palette[1];c.fillRect(0,top,len,width);
        c.fillStyle=palette[2];c.fillRect(0,top,len,.36);
      }
      if(!metal&&width>=2&&len>9){
        for(const start of [1.1,len-2.6]){
          c.fillStyle='#251e20';c.fillRect(start-.19,top-.29,1.9,width*1.08+.58);
          const ironTile=texture('iron',24);
          if(ironTile)c.drawImage(ironTile,start,top-.15,1.52,width*1.08+.3);
          c.fillStyle='#ccbea48a';c.fillRect(start,top,1.5,.39);
          stud([start+.73,-.12],.56);
        }
      }
      c.restore();return;
    }
    path(q,null,palette[0],width+1.1);path(q,null,palette[1],width);
    path(q.map(([x,y])=>[x,y-width*.28]),null,palette[2],width*.28);
  };
  const box=(x,y,z,l,w,h,colors=wood)=>{
    const left=x-l/2,right=x+l/2,back=y-w/2,front=y+w/2;
    const end=b>0?right:left,side=a>0?front:back;
    const faces=[
      [P(end,back,z+h),P(end,front,z+h),P(end,front,z),P(end,back,z)],
      [P(left,side,z+h),P(right,side,z+h),P(right,side,z),P(left,side,z)],
      [P(left,back,z+h),P(right,back,z+h),P(right,front,z+h),P(left,front,z+h)]
    ];
    for(let i=0;i<3;i++){
      if(colors===wood||colors===iron)surface(c,faces[i],colors===wood?'oak':'iron',[.41,.22,-.08][i]);
      else path(faces[i],colors[i]);
    }
  };
  const pennon=(x,y,z)=>{
    beam([x,y,z],[x,y,z+13],1.1);
    const [s,v]=P(x,y,z+13),f=Math.cos(t*4+u.id)*1.25;
    path([[s,v],[s+6,v+f-1],[s+12,v+f],[s+9,v+f+2],[s+12,v+f+5],[s+5,v+f+4],[s,v+6]],dye[1],dye[0]);
    path([[s,v],[s+6,v+f-1],[s+12,v+f]],null,'#f0ce87',1);
    path([[s+1,v+5],[s+5,v+3+f],[s+11,v+5+f]],'#2b191a57',null);
    path([[s+2,v+2+f],[s+4,v+f],[s+6,v+2+f],[s+4,v+4+f]],'#ffdb97',null);
    dot([s,v-1],1.34,'#b68035');dot([s-.3,v-1.44],.7,'#fff2c6');
  };
  const crew=(x,y,factor=1)=>{
    const [px,py]=P(x,y,0);
    if(!foot&&drawCarrier(c,palette,px,py,.414*factor,dye[1],angle,phase+(y>0?Math.PI:0),moving))return;
    c.save();c.translate(px,py);c.scale(factor*flip,factor);
    const sway=Math.abs(step)*.7,work=u.workingUntil>t?Math.sin(t*9):attack;
    for(const sign of [-1,1])path([[0,-6],[sign*(2+step*2),-1]],null,'#342b27',2.6);
    c.translate(0,-sway);
    path([[-3,-12],[3,-12],[4,-4],[-4,-4]],dye[1]);
    path([[-3,-11],[2,-11],[2,-8],[-3,-8]],iron[1]);
    path([[-3,-7],[3,-7]],null,'#daa253',1);
    dot([0,-14],3,'#be875d');dot([0,-15.5],3.5,iron[0],2.8);
    dot([.3,-16],2.7,type==='engineers'?'#cb974a':iron[2],1.8);
    path([[-3,-10],[1,-7],[5+work*2,-10+work*3]],null,iron[0],2.3);
    if(type==='siege_escort'){
      path([[-5,-11],[1,-11],[1,-5],[-2,-2],[-5,-5]],dye[1],'#cfa969',1);
      dot([-2,-8],1.5,'#dab579');
      path([[5,-7],[5+attack*9,-21+attack*8]],null,iron[2],1.5);
    }
    if(type==='engineers'){
      const x=4+work*6;
      path([[5,-7],[x,-17+work*4]],null,'#714329',1.6);
      path([[x-3,-17+work*4],[x+3,-17+work*4]],null,iron[0],3);
    }
    c.restore();
  };
  c.save();c.translate(p.x,p.y);c.scale(scale,scale);c.lineJoin='round';c.lineCap='round';
  const foot=onFoot(type);
  dot([1,1],foot?6:19,'#15202642',foot?2.6:7);
  if(!foot)dot([0,0],14,'#291e1947',4.8);
  if(foot)crew(0,0,1.2);
  else if(type==='ladders'){
    for(const sign of [-1,1])crew(sign*8,3,1.08);
    const field=c;
    drawHull(field,deploy>0&&deploy<1?null:'ladder/'+heading+'/'+deploy,target=>{
      c=target;
      const pitch=deploy*1.04+.12;
      const span=(n,y)=>P(n*Math.cos(pitch),y,14+n*Math.sin(pitch)+deploy*9);
      for(const y of [-4,4]){
        const line=[span(-19,y),span(21,y)];
        path(line,null,oak[0],2.75);path(line,null,wood[2],1.42);
        for(const z of [-18,16])path([span(z,y),span(z+3,y)],null,iron[1],2.35);
      }
      for(let n=-16;n<21;n+=4){
        const rung=[span(n,-4),span(n,4)];
        path(rung,null,oak[0],1.78);path(rung,null,'#d9ac7c',.92);
      }
      for(const y of [-4,4])for(const n of [-15,17])stud(span(n,y));
      c=field;
    });
  }else{
    function wheels(y){
      if(engine){
        const spin=phase*(28*Math.SQRT2)/(9*scale*5),face=spokeWheel();
        const drawWheel=(px,py,spin)=>{
          c.save();c.translate(px,py);
          // Keep the thickness of the iron tyre visible when edge-on.
          const side=Math.abs(b),width=5.35*Math.abs(a)+1.26*side;
          if(side>.04){
            dot([0,0],width,'#221e20',5.3);
            const metal=texture('iron',24);
            if(metal){
              c.save();c.beginPath();c.ellipse(0,0,width*.94,5,0,0,tau);c.clip();
              c.drawImage(metal,-width,-5,width*2,10);c.restore();
            }
          }
          c.save();c.translate(-b*flip*.92,a*flip*.45);
          if(Math.abs(a)>.012){
            c.transform(a,b*.49,0,-1,0,0);c.rotate(-spin);
            if(face)c.drawImage(face,-5.6,-5.6,11.2,11.2);
            else{
              dot([0,0],5,iron[0]);dot([0,0],4.5,oak[1]);dot([0,0],3.8,'#302422');
              for(let i=0;i<4;i++){
                const dx=4.2*Math.cos(i*tau/8-spin),dy=4.2*Math.sin(i*tau/8-spin);
                path([[-dx,-dy],[dx,dy]],null,oak[2],.8);
              }
            }
          }
          c.restore();
          stud([-b*flip*.92,a*flip*.45],1.1);
          c.restore();
        };
        if(compact){
          // Each eighth-turn repeats the spoke pattern. Sample wheel travel
          // at 64 steps per revolution, independent of the firing animation.
          let band=wheelBands[row];
          if(!band){
            const main=c;
            band=wheelBands[row]=document.createElement('canvas');
            band.width=256;band.height=32;c=band.getContext('2d');
            c.scale(2,2);
            for(let frame=0;frame<8;frame++)drawWheel(8+16*frame,8,tau*frame/64);
            c=main;
          }
          const frame=Math.round(spin*64/tau)&7;
          for(const x of [-10,10]){
            const [px,py]=P(x,y,5);
            c.drawImage(band,frame*32,0,32,32,px-8,py-8,16,16);
          }
        }else for(const x of [-10,10]){
          const [px,py]=P(x,y,5);drawWheel(px,py,spin);
        }
        return;
      }
      if(!spokes&&globalThis.document){
        const field=c;
        spokes=document.createElement('canvas');spokes.width=256;spokes.height=32;
        c=spokes.getContext('2d');c.scale(2,2);c.lineCap='round';
        for(let k=0;k<8;k++){
          const q=[8+k*16,8];
          dot(q,6.27,'#291e19',6.1);dot(q,5.81,iron[1],5.72);
          dot(q,5.42,wood[1],5.34);dot(q,3.85,'#38241f');
          for(let i=0;i<6;i++){
            const phi=tau*(i+k/8)/6;
            path([q,[q[0]+4.3*Math.cos(phi),q[1]+4.3*Math.sin(phi)]],null,wood[2],.95);
          }
          dot(q,1.9,iron[0]);dot(q,1.42,iron[1]);stud(q,1.08);
        }
        c=field;
      }
      const w=2.6+5.4*Math.abs(a),frame=Math.round(phase*48/tau)&7;
      for(const x of [-10,10]){
        const q=P(x,y,5);
        if(spokes)c.drawImage(spokes,frame*32,0,32,32,q[0]-w,q[1]-8,w*2,16);
        else dot(q,w*.75,oak[0],6);
      }
    }
    // Draw the farther worker first. Keep their two positions fixed in
    // wagon space while turning, including when both walk behind the load.
    if(type!=='trebuchet')for(const y of [-9,9])if(-20*b+y*a<0)crew(-20,y);
    wheels(-flip*9);
    const dynamic=type==='ram'?attack>0:type!=='supply_wagon'&&deploy>0&&deploy<1;
    const pullValue=engine?.firing?Math.min(1,engine.age/.23):engine?.recovery?Math.min(1,(1-engine.reload)*1.12):0;
    const frame=Math.round(pullValue*8);
    const key=compact?row+(frame<<5)+(type==='trebuchet'?512:0)+(engine.height===0?1024:0):engine
      ? engine.working||engine.firing||engine.recovery?null:[type,dye[0],dye[1],heading,engine.height].join('/')
      : dynamic?null:[type,dye[0],dye[1],heading,deploy].join('/');
    const field=c;
    const compose=compact?fieldHull:drawHull;
    compose(field,key,target=>{
      c=target;
      box(0,0,5,29,16,3);
      if(engine){
        const tall=type==='trebuchet',rise=engine.height;
        const pivot=tall?13+18*rise:15;
        const pull=compact?frame/8:pullValue;
        const pitch=tall?.08+rise*(.48+pull*1.47):.26+pull*1.55;
        const length=tall?17+6*rise:18;
        const tip=[-Math.cos(pitch)*length,0,pivot+Math.sin(pitch)*length];
        const heel=[Math.cos(pitch)*9,0,pivot-Math.sin(pitch)*9];
        const trestle=y=>{
          beam([-13,y,8],[13,y,8],2.8);
          for(const end of [-11,11])beam([end,y,8],[0,y,pivot],2.35);
          beam([-6,y,(pivot+8)/2],[6,y,(pivot+8)/2],1.3);
          for(const end of [-11,11])stud(P(end,y,8));
          stud(P(0,y,pivot),1.7);
        };
        for(const x of [-10,10])beam([x,-10,5],[x,10,5],1.8,iron);
        for(let x=-12;x<=12;x+=4)beam([x,-7,8],[x,7,8],1.25);
        const shot=(pos,radius)=>{
          const [x,y]=P(...pos);
          dot([x,y],radius+.32,'#282426');
          const stone=texture('iron',24);
          if(stone){
            c.save();c.beginPath();c.arc(x,y,radius,0,tau);c.clip();
            c.drawImage(stone,x-radius,y-radius,radius*2,radius*2);c.restore();
          }else dot([x,y],radius,'#787273');
          path([[x-radius*.82,y],[x-radius*.58,y-radius*.65],[x,y-radius*.9],[x+radius*.4,y-radius*.65],[x,y-radius*.54]],'#c6bba4a6',null);
          path([[x-radius*.8,y+radius*.42],[x+radius*.35,y+radius*.3],[x+radius*.92,y-radius*.1],[x+radius*.52,y+radius*.73],[x,y+radius*.94]],'#15192399',null);
        };
        trestle(-flip*6);
        beam([0,-8,pivot],[0,8,pivot],2.6,iron);
        beam(heel,tip,tall?3.02:3.46);
        for(let i=0;i<3;i++){
          const t=.62+i*.032,x=heel[0]+(tip[0]-heel[0])*t,z=heel[2]+(tip[2]-heel[2])*t;
          const lashing=[P(x-.3,flip,z-1.64),P(x+.3,flip,z+1.61)];
          path(lashing,null,'#4d331e',.98);path(lashing,null,'#e8bc79',.52);
        }
        if(tall){
          box(heel[0],0,heel[2]-6,6,7,6,iron);
          beam([heel[0],-4,heel[2]-3],[heel[0],4,heel[2]-3],1.25);
          const sling=[tip[0]-4+pull*8,0,tip[2]-rise*(14-10*pull)];
          for(const side of [-1,1]){
            const rope=[P(...tip),P(sling[0],side*2,sling[2])];
            path(rope,null,'#38271e',1.1);path(rope,null,'#dfbd86',.56);
          }
          dot(P(...sling),3.5,'#422b20',1.9);
          if(pull<.5)shot([sling[0],0,sling[2]+1.5],2.5);
        }else{
          box(tip[0],0,tip[2],6,7,2);
          if(pull<.5)shot([tip[0],0,tip[2]+3],3);
          for(const y of [-5,5])beam([8,y,8],[8,y,19],2);
          beam([8,-6,19],[8,6,19],2.6);
          beam([8,flip*4,8],[8,flip*4,17.9],2.4);
          // Windlass and the taut draw rope take up the load under the arm.
          beam([-10,-7,10],[-10,7,10],2.55);
          const anchor=P(-10,flip*2,10),eye=P(tip[0]*.82,flip*.6,pivot+(tip[2]-pivot)*.82);
          if(pull<.25){
            path([anchor,eye],null,'#402919',1.05);
            path([anchor,eye],null,'#d5b37a',.5);
          }
          for(let i=0;i<4;i++)path([P(6.85,flip*5,16+i*.63),P(9.2,flip*5,16+i*.63)],null,i%2?'#7e502d':'#dec38a',.68);
        }
        trestle(flip*6);
        for(let i=-3;i<=3;i++){
          const x=i*.68,y=flip*6.6;
          path([P(x-.2,y,pivot-1.45),P(x+.3,y,pivot+1.48)],null,i%2?'#a77b49':'#ecc389',.67);
        }
        stud(P(0,flip*8,pivot),1.3);
        box(0,flip*7.6,5,13,1,3);
        if(!compact)box(0,flip*8,5,4.6,.65,3.1,dye);
        for(const x of [-4.2,4.2]){
          beam([x,flip*8.25,5],[x,flip*8.25,8.2],1.32,iron);
          stud(P(x,flip*8.33,6.55),.58);
        }
        stud(P(0,flip*8.3,6.5),1.35);
      }else if(type==='supply_wagon'){
        for(let i=0;i<3;i++)box(0,0,8+i*2,27,16,2);
        for(let i=-1;i<2;i++)box(i*8,0,13,7,11,6,i?oak:dye);
        // Barrel-vaulted canvas with ribbed, scalloped eaves. Keep the
        // chest and stacked packs visible through the open ends.
        const canvas=(x,k)=>P(x,Math.sin(k*Math.PI/8)*10,15+Math.cos(k*Math.PI/8)*11);
        const linen=['#f3e4c5','#dfcaa1','#c9ad81','#a18363'];
        for(let k=-4;k<4;k++){
          const shade=Math.min(3,Math.floor(Math.abs(k+.5)+flip*Math.sign(k+.5)*.4));
          path([canvas(-14,k),canvas(14,k),canvas(14,k+1),canvas(-14,k+1)],linen[shade],null);
          for(const x of [-13,0,13])path([canvas(x,k),canvas(x,k+1)],null,x?'#77482d':dye[1],x?.97:2.16);
        }
        for(let x=-14;x<14;x+=7){
          const edge=flip*4;
          path([canvas(x,edge),canvas(x+7,edge),P(x+3.5,flip*10,12)],dye[1],oak[0]);
        }
      }else if(type==='mantlet'){
        const wall=8-deploy*3;
        for(let i=-4;i<=4;i++){
          const height=14+deploy*8+Math.floor((4-Math.abs(i))*.9);
          box(wall,i*3,8,3,3,height,Math.abs(i)<2?dye:wood);
          box(wall,i*3,8+height,3,3,1,iron);
        }
        for(const z of [11,20+deploy*5]){
          const face=wall+(b>0?2:-2);
          beam([face,-13,z],[face,13,z],2.24,iron);
          for(let y=-11;y<=11;y+=5.5)stud(P(face,y,z));
        }
        for(const y of [-7,7])beam([-11,y,7],[wall-1,y,20],2.5);
        const [x,y]=P(wall,0,15+deploy*2.7);
        dot([x,y],1+3*Math.abs(b),'#3a2421',4.25);
        dot([x,y],.7+2.5*Math.abs(b),'#b88145',3.55);
        stud([x,y],1.86);
      }else if(type==='siege_tower'){
        const top=37+deploy*7;
        for(const y of [-8,8])for(const x of [-11,11])beam([x,y,8],[x*.72,y,top],2.7);
        for(let i=0;i<3;i++){
          const h=(top-8)/3,z=8+i*h;
          box(0,0,z,25-i*2,17,2);
          for(let j=0;j<3;j++)box(10-i,0,z+2+j*h/4,2,16,h/4);
          beam([-11+i,flip*8,z],[9-i,flip*8,z+h],2);
          beam([10-i,flip*8,z],[-10+i,flip*8,z+h],2);
          stud(P(0,flip*8,z+h/2),1.28);
          for(const x of [-9+i,9-i])stud(P(x,flip*8,z+1));
        }
        box(0,0,top,24,19,3);
        beam([-12,flip*10,top+1],[12,flip*10,top+1],1.63,iron);
        const tab=(x,z)=>P(x,flip*10,top+z);
        path([tab(-6,0),tab(6,0),tab(5,-12),tab(0,-18),tab(-5,-12)],dye[0],'#c3a068');
        path([tab(-5,-1),tab(5,-1),tab(3,-12),tab(0,-15),tab(-3,-12)],dye[1],null);
        path([tab(-4,-6),tab(0,-2),tab(4,-6),tab(0,-10)],'#efdaa4',null);
        stud(tab(0,-6));
        for(let x=-10;x<=10;x+=5)box(x,flip*9,top+3,3,2,3);
        const end=12+deploy*17,h=top+17*(1-deploy);
        path([P(12,-8,top),P(12,8,top),P(end,8,h),P(end,-8,h)],wood[1]);
        for(const y of [-8,-4,0,4,8])path([P(12,y,top),P(end,y,h)],null,Math.abs(y)===8?iron[2]:oak[0],.75);
        for(const y of [-8,8])beam([-7,y,top+5],[end,y,h],.6,iron);
      }else{
        for(const y of [-7,7])for(const x of [-10,10])beam([x,y,7],[x,y,19],2.5);
        for(const x of [-9,9])beam([x,0,22],[x+attack*5,0,12],1,iron);
        beam([-17+attack*7,0,12],[20+attack*7,0,12],4.7);
        box(21+attack*7,0,10,5,6,5,iron);
        for(const sign of [-1,1])for(let j=0;j<3;j++){
          const edge=(x,n)=>P(x,sign*n*3.5,26-n*2.7);
          path([edge(-16,j),edge(15,j),edge(15,j+1),edge(-16,j+1)],j===1?dye[1]:sign*flip===1?wood[0]:wood[1]);
        }
        beam([-16,0,26],[15,0,26],1.7);
        beam([-16,flip*10.5,18],[15,flip*10.5,18],1.55,iron);
        for(const x of [-13,-4,5,13]){
          beam([x,0,26],[x,flip*10.5,18],1.82,iron);
          for(const y of [1,5,10])stud(P(x,y*flip,26-y*.77));
        }
      }
      c=field;
    },type==='trebuchet');
    if(compact){
      const side=flip*8;
      path([P(-2.3,side,6.5),P(2.3,side,6.5)],null,dye[1],2.45);
      stud(P(0,flip*8.3,6.5),1.17);
    }
    if(type==='supply_wagon')pennon(-12,-6,21);
    else if(type==='siege_tower')pennon(-10,-7,39+deploy*7);
    else if(type==='ram')pennon(-10,0,25);
    wheels(flip*9);
    if(type!=='trebuchet')for(const y of [-9,9])if(-20*b+y*a>=0)crew(-20,y);
  }
  if(u.hp<u.maxHp*.65){
    for(let i=0;i<3;i++)path([[i*4-6,-14],[i*4-8,-10],[i*4-6,-8]],null,'#3d241c',1.2);
    if(u.hp<u.maxHp*.28)for(let i=0;i<4;i++){
      const z=(t*1.4+i*.25)%1;dot([4+Math.sin(i+z*4)*3,-15-z*23],2+z*4,'rgba(55,47,42,'+(.74-z*.64)+')');
    }
  }
  c.restore();
}
export function trainPortrait(canvas,type,team,palette){
  // The two foot roles get their finished icons from the regiment atlas.
  // A later carrier decode must never repaint them with these placeholders.
  if(palette&&!onFoot(type)&&!carriers.img)requestCarriers()?.then(ready=>{
    if(ready&&canvas.isConnected&&canvas.dataset.unitIcon===type)trainPortrait(canvas,type,team,palette);
  });
  const c=canvas.getContext('2d'),size=Math.min(canvas.width,canvas.height)/96*(type==='siege_tower'?1.21:onFoot(type)?2.86:1.52);
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();c.translate(canvas.width/2,canvas.height*.84);c.scale(size,size);
  const sample={type,id:0,hp:1,maxHp:1};
  drawTrain(c,sample,team,{x:0,y:0},0,false,true,undefined,0,palette,type==='trebuchet'||type==='siege'?crewActivity(sample,0,1):null);c.restore();
}

export function drawTimberFall(c,p,f){
  const progress=1-f.life/f.maxLife;
  c.save();c.translate(p.x,p.y);c.globalAlpha*=Math.min(1,f.life*2);
  for(let i=0;i<13;i++){
    const x=Math.cos(i*2.4)*(7+progress*27),y=Math.sin(i*2.4)*progress*14;
    c.save();c.translate(x,y-14*(1-progress)-Math.sin(progress*Math.PI)*(i%4)*6);c.rotate(i+progress*5);
    c.fillStyle=i%3===0?'#584335':'#ab7b48';c.fillRect(-5,-1,10,2.8);c.restore();
  }
  c.restore();
}

// Presentation of the authoritative timer. Later replay snapshots need no
// separate crew clock, animation states or extra entities.
export function crewActivity(u,now,progress){
  const packed=u.trebuchetState==='packed';
  const folding=u.trebuchetState==='takingDown';
  const height=packed?0:folding?1-progress:progress;
  const working=!packed&&progress<1;
  const age=u.attackVisual?now-u.attackVisual.at:Infinity;
  const firing=!working&&!packed&&age>=0&&age<.64;
  const recovery=!packed&&!working&&!firing&&u.cooldown>0&&age>=.64&&age<12;
  const reload=recovery?Math.min(1,Math.max(0,1-u.cooldown/(u.attackVisual.cycle||7.5))):1;
  const beat=working?progress*(folding?6:11):recovery?reload*8:0;
  const recoil=firing?Math.sin(Math.PI*age/.64):0;
  return {height,working,folding,packed,firing,recovery,reload,beat,recoil,age};
}

export function drawEngineCrew(c,u,team,p,time,moving,progress,lowDetail,bearing,phase=u.phase||0,palette,armyScale=1){
  const job=crewActivity(u,time,progress);
  const advance=job.height;
  const color=team.color||'#bfbc97',dark=team.dark||'#26374c';
  const angle=bearing??(Math.atan2(u.facingY??0,u.facingX??1)+Math.PI/4);
  const across=Math.abs(Math.cos(angle));
  const span=19+across*9+advance*5;
  c.save();c.translate(p.x,p.y);if(armyScale!==1)c.scale(armyScale,armyScale);c.lineJoin='round';c.lineCap='round';
  function line(x,y,a,b,w,col){
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function oval(x,y,w,h,col){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=col;c.fill();
  }
  if(advance>.04){
    // Heraldry is furled as the team packs up.
    const x=span-2,h=9+advance*27,y=3-h,wave=Math.sin(time*4+u.id);
    line(x,2,x,y,1.8,'#462f22');line(x-.5,1,x-.5,y,.6,'#c0945a');
    oval(x,y-1,1.4,1.6,'#f1c56d');
    if(advance>.3){
      const w=12*advance;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+w*.6,y+wave);c.lineTo(x+w,y+wave-.9);
      c.lineTo(x+w*.72,y+wave+3.1);c.lineTo(x+w,y+wave+6.8);c.lineTo(x,y+6);
      c.closePath();c.fillStyle=color;c.fill();c.strokeStyle=dark;c.lineWidth=.7;c.stroke();
      line(x,y+.8,x+w*.74,y+wave+1,.8,'#f2d399');oval(x+w*.36,y+3,.94,1.18,'#fff3cd');
    }
  }
  for(const sign of [-1,1]){
    const beat=job.beat*tau+sign*1.73;
    const reach=job.working||job.recovery?.5+.5*Math.sin(beat):0;
    const walk=moving?Math.sin(phase*1.3+sign)*2.7:0;
    const pace=(job.working?Math.sin(beat*.22)*4:job.recovery?Math.cos(job.reload*tau)*4:0);
    const drift=Math.cos(angle)*Math.sin(angle)*6*sign;
    const x=sign*(span+pace+job.recoil*4),y=6+drift;
    const crouch=reach*(job.working?5:3)+job.recoil*3;
    oval(x,y+.5,7,2.4,'rgba(20,20,18,.39)');
    const direction=moving?angle:sign<0?0:Math.PI;
    const painted=drawCarrier(c,palette,x,y,.49,color,direction,phase+sign,moving,reach+job.recoil);
    c.save();c.translate(x,y);c.scale(-sign,1);
    if(!painted){
      for(const side of [-1,1]){
        const ankle=side*(3+walk);
        line(side*1.7,-9+crouch*.55,ankle,-1,3.1,'#242127');
        line(ankle,-.8,ankle+1.5,-.8,2,'#473126');
      }
      c.translate(reach*2-job.recoil*2,crouch-Math.abs(walk)*.43);
      oval(0,-11,4.6,6.7,dark);
      oval(.3,-11,3.9,5.7,color);
      line(-3,-9,3.1,-9.5,1.5,'#704029');oval(.8,-9.5,1,1,'#f5c279');
      oval(1,-17,2.8,3.4,'#ca8756');
      oval(.6,-19,3.9,3.1,'#313237');
      oval(.5,-19.8,3.1,2.3,'#909fa1');
      line(-3.6,-18.1,4.3,-18.6,1.3,'#cda460');
      line(-.5,-21.4,1.4,-20.7,.9,'#ecf3dc');
    }
    const hand=painted?6+(reach>.74?5:reach>.34?3:0):6+reach*2.2-job.recoil*3;
    const grip=painted?-16+reach*4:-12+reach*3.5-job.recoil*4;
    if(!painted){
      line(-2,-14,1,-10,3.5,'#3b3631');line(1,-10,hand,grip,2.7,'#604630');
      oval(-2,-14.1,2.4,2.3,'#808885');oval(hand,grip,1.7,1.8,'#d7a271');
    }
    if(job.recovery&&sign<0){
      oval(hand,grip-2,3.8,3.5,'#41454a');oval(hand-1,grip-3,2.1,1.6,'#a39881');
    }else if(job.working){
      const endX=hand+reach*5-2,endY=grip-9+reach*6;
      line(hand,grip,endX,endY,1.6,'#996441');
      line(endX-2.3,endY+1,endX+2.3,endY-1,2.9,'#33343c');
      line(endX-2.3,endY+.3,endX+2.3,endY-1.7,.89,'#c8c8ac');
    }
    c.restore();
    if(!lowDetail&&job.recoil>0){
      for(let i=0;i<4;i++){
        c.globalAlpha=job.recoil*.28;
        oval(sign*(span*.6+4*i+job.recoil*4),3-i*job.recoil,3+i,2+i,'#dfc498');
      }
      c.globalAlpha=1;
    }
  }
  c.restore();
  return job;
}

// Mounts relative to the ground anchors in directional-sheets. The engineer's
// helm follows each hand-painted stride, wind-up, release and recovery frame.
const engineerHelm=[
  [[-8,-48],[-8,-48],[-11,-49],[-11,-50],[-10,-49],[-9,-47],[-10,-46],[-10,-48],[-8,-49]],
  [[-7,-49],[-6,-48],[-7,-49],[-8,-49],[-7,-49],[-9,-45],[0,-54],[-6,-50],[-8,-50]],
  [[0,-48],[0,-49],[0,-49],[0,-49],[0,-49],[0,-45],[0,-54],[0,-50],[0,-50]],
  [[6,-49],[5,-48],[6,-49],[9,-49],[6,-49],[9,-45],[-1,-54],[5,-50],[8,-50]],
  [[7,-48],[7,-48],[10,-49],[10,-50],[10,-49],[8,-47],[10,-46],[10,-48],[7,-49]],
  [[1,-49],[2,-49],[-3,-49],[-3,-49],[1,-49],[3,-45],[-6,-54],[0,-50],[2,-48]],
  [[1,-48],[0,-48],[1,-49],[1,-48],[1,-49],[1,-45],[0,-54],[0,-50],[1,-48]],
  [[-1,-49],[-2,-49],[2,-49],[3,-49],[-1,-49],[-4,-45],[5,-54],[0,-50],[-3,-48]]
];
// Heraldic hangings are fastened at the shoulder of the timber frame.
// The deployed painting has a shorter silhouette with a different pivot.
const packedCloth=[[-17,-67],[-12,-66],[-9,-76],[12,-66],[17,-67],[-12,-66],[-9,-76],[12,-66]];
const raisedCloth=[[-6,-69],[-2,-54],[-10,-50],[2,-54],[6,-69],[-10,-54],[-10,-50],[10,-54]];
const catapultStrideRise=[0,8,12,8,0,8,12,8];
const catapultCloth=[[2,-46],[-5,-45],[13,-53],[5,-45],[-2,-46],[0,-45],[12,-53],[0,-45]];
const releaseCloth=[[-6,-66],[5,-65],[-10,-58],[-5,-65],[6,-66],[-12,-65],[-10,-58],[12,-65]];

// Cache the embroideries at source resolution. Battle rendering only
// needs a single extra blit per engine, even when many are on the same team.
const liveries=new Map();
function gildedCloth(helm,beacon,dye,angle,catapult){
  const sprite=document.createElement('canvas');
  sprite.width=helm?48:60;sprite.height=helm?48:96;
  const c=sprite.getContext('2d');
  c.scale(2,2);c.translate(sprite.width/4,helm?18:16);
  const side=Math.cos(angle*tau/8),across=Math.abs(side);
  if(helm)c.transform(.9-.28*across,-side*.08,.14*side,.88,0,.4);
  else c.transform(.66+.24*across,-.16*Math.sin(angle*tau/4),-.1*side,.87,0,0);
  c.lineJoin='round';c.lineCap='round';
  const ink='#392826',sun='#ffd576',brass='#ae7333',cream='#fff0c5';
  function facet(fill,pts,edge=ink,width=.62){
    c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  if(helm){
    // A pair of gold vanes cups the fire-shaped enamel crest. Its white
    // parapet and dark rim keep the shape visible over light ground.
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      facet(brass,[3,3,5,-3,10,-8,8,-3,10,-4,7,1,5.5,3]);
      facet(sun,[4,1,5.5,-2.5,9,-6,6,-1],null);
      facet(cream,[4,2,6,-1,9,-3,7,0],null);
      c.restore();
    }
    facet('#ba3d18',[-3,0,-5,-5,-4,-10,-2,-7,1,-16,3,-9,5,-11,5,-5,3,0]);
    facet('#ff9f23',[-3,0,-4,-7,-2,-5,1,-13,2,-7,4,-9,4,-5,2,0],null);
    facet(cream,[-2,0,-2,-5,0,-4,1,-9,2,-5,1,0],null);
    facet('#f5e7ba',[-5,3,-6,-3,-3,-3,-3,-1,-1,-1,-1,-4,1,-4,1,-1,3,-1,3,-3,6,-3,5,3]);
    facet(dye,[-5,2,0,1,5,2,5,4,0,3,-5,4]);
    facet(sun,[-1.8,2,0,.3,1.8,2,0,4]);
  }else if(catapult){
    // Ordinary catapults wear a short chevron instead of the long house cloth.
    facet(ink,[-8,-2,8,-2,7,10,0,16,-7,10]);
    facet(dye,[-7,0,7,0,6,9,0,14,-6,9],sun);
    facet(cream,[-6,9,-6,6,0,2,6,6,6,9,0,5],null);
    facet(null,[-8,-1,8,-1],sun,1.3);
  }else{
    if(beacon){
      // The silver tower hangs in a long, gold edged swallowtail.
      facet('#29334b',[-10,0,10,0,9,27,0,22,-9,27]);
      facet(dye,[-8,1,8,1,7,23,0,19,-7,23],sun,1.1);
      facet('#384366',[-6,3,6,3,5,20,0,17,-5,20],null);
      facet(cream,[-5,17,-3,9,-5,7,-5,5,-3,5,-3,7,-1,7,-1,5,1,5,1,7,3,7,3,5,5,5,5,7,3,9,5,17]);
      facet('#b0b4cb',[1,9,3,9,4,16,1,16],null);
      facet(ink,[-1.5,17,-1,13,0,12,1,13,1.5,17],null);
      facet('#e77725',[-5,-1,-6,-8,-3,-6,0,-15,3,-7,6,-9,5,-3,3,0]);
      facet(sun,[-4,0,-5,-6,-2,-4,0,-12,2,-5,5,-7,3,0],null);
      facet(cream,[-2,0,0,-8,2,0],null);
    }else{
      // Dreadfort livery has a dark saltire and three jagged wine-red tails.
      facet('#471526',[-10,0,10,0,10,24,6,20,0,30,-6,20,-10,24]);
      facet('#9d2633',[-9,1,8,1,9,21,5,17,0,27,-5,17,-9,20],null);
      facet(dye,[-8,1,8,1,7,15,0,22,-7,15],'#ffd4b9');
      facet('#321f2b',[-7,3,0,8,7,3,7,7,2,11,6,15,4,17,0,13,-4,17,-6,15,-2,11,-7,7]);
      facet('#d9b4a3',[-2,10,0,8,2,10,0,14]);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        facet('#47313c',[2,0,9,-13,10,-7,12,-8,9,1]);
        facet('#e1c7bd',[4,0,9,-11,7,-3,10,-6,8,0],null);
        c.restore();
      }
    }
    facet(brass,[-11,-2,11,-2,11,1,-11,1]);
    facet(null,[-11,-1,10,-1],sun,.85);
    for(const x of [-10,10])facet(cream,[x-2,-.5,x,-3,x+2,-.5,x,2]);
  }
  // Keep folds, cast shadow and warm highlights in the cached sprite.
  const fold=c.createLinearGradient(-10,0,10,0);
  for(const [x,color] of [[0,'#2413247d'],[.2,'#fff2b438'],[.43,'#28142363'],[.57,'#fff2ce29'],[.85,'#371e2677'],[1,'#ffdba81b']]){
    fold.addColorStop(x,color);
  }
  c.globalCompositeOperation='source-atop';
  c.fillStyle=fold;c.fillRect(-16,-18,32,50);
  if(!helm){
    c.fillStyle='#1d111e35';
    for(let k=2;k<30;k++)c.fillRect(-10,k,20,.26);
    facet('#180d1950',[-10,1,10,1,10,4,-10,2],null);
  }
  return sprite;
}

export function drawEngineLivery(c,u,team,p,angle,col,hitX=0,hitY=0){
  if(u.hp<=0)return;
  const helm=u.type==='beacon_engineer',beacon=team?.sigil==='beacon',catapult=u.type==='siege';
  if(!helm&&!catapult&&(u.type!=='trebuchet'||!beacon&&team?.sigil!=='flayed'))return;
  const mount=helm?engineerHelm[angle][col]:catapult?catapultCloth[angle]:
    (col===6?releaseCloth:col===5||col===7||col>=12?raisedCloth:packedCloth)[angle];
  if(!mount)return;
  const dye=team?.color||'#f3e3be',key=(helm?'helm':catapult?'chevron':beacon?'tower':'dread')+dye+angle;
  let sprite=liveries.get(key);
  if(!sprite){
    sprite=gildedCloth(helm,beacon,dye,angle,catapult);
    liveries.set(key,sprite);
  }
  const rise=catapult?(col===6?-7:col===5?4:col===2?catapultStrideRise[angle]:0):0;
  c.drawImage(sprite,p.x+hitX+mount[0]-sprite.width/4,p.y+hitY+mount[1]+rise-(helm?18:16),sprite.width/2,sprite.height/2);
}
