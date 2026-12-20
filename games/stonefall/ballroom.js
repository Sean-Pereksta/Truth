import * as T from './three.module.js';
import {BALLROOM,HEIGHTS,CELL,EDGE,CORNICE} from './forsaken.js';
import {sunlight} from './sunspire-glass.js';

const tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
const cream=0xffe7b7,gold=0xffc568,light=0xffe499,ink=0x25253f,teal=0x22536c;
const y=HEIGHTS[BALLROOM],wall=EDGE-CELL,roof=y+CORNICE;
const circle=(a,r,h)=>[r*sin(a),h,r*cos(a)];

// The gold ribs run continuously from the spring line to the skylight.
function dome({stone,metal,lit},low){
  const sides=low?48:96,steps=low?8:14;
  const at=(a,t,d=0)=>circle(a,(wall-.31-d)*cos(t*1.39),roof+(14-d)*sin(t*1.39));
  const edge=a=>circle(a,wall/Math.max(Math.abs(sin(a)),Math.abs(cos(a))),roof);
  for(let j=0;j<sides;j++){
    const a=j*tau/sides,b=(j+1)*tau/sides;
    stone.face(edge(a),edge(b),at(b,0),at(a,0),teal);
    for(let k=0;k<steps;k++){
      const l=k/steps,h=(k+1)/steps;
      stone.face(at(a,l),at(b,l),at(b,h),at(a,h),j%2?0x274678:0x243966,2,2);
      if(j%(sides/24)===0){
        metal.face(at(a-.009,l,.09),at(a+.009,l,.09),at(a+.009,h,.09),at(a-.009,h,.09),gold);
        lit.face(at(a-.0018,l,.12),at(a+.0018,l,.12),at(a+.0018,h,.12),at(a-.0018,h,.12),light);
      }
    }
    for(const t of [.04,.46,.83,.98]){
      metal.face(at(a,t,.06),at(b,t,.06),at(b,t+.017,.06),at(a,t+.017,.06),gold);
    }
    lit.face(at(a,1),at(b,1),[0,roof+13.85,0],null,j%2?0xffebb2:0xfffaf0);
  }
  for(let j=0;j<24;j++){
    const a=(j+.5)*tau/24;
    for(const t of [.24,.65]){
      const p=(u,v)=>at(a+u,t+v,.16);
      lit.face(p(-.044,0),p(0,.088),p(.044,0),p(0,-.088),gold);
      lit.face(p(-.075,0),p(0,.026),p(.075,0),p(0,-.026),light);
      for(const s of [-1,1]){
        metal.face(p(0,s*.16),p(-.086,0),p(0,s*.14),p(.086,0),gold);
      }
    }
  }
  // Three stepped crowns of crystal pendants on a suspended bronze frame.
  const lamp=y+13.4;
  metal.turn(0,lamp,0,.09,.09,roof+13.9-lamp,gold,8);
  for(const [tier,r] of [3.12,2.14,1.15].entries()){
    const h=lamp-tier*.86,n=24-tier*6;
    for(let j=0;j<n;j++){
      const a=tau*j/n,b=tau*(j+1)/n;
      const p=(angle,v,d=0)=>circle(angle,r+d,h+v);
      metal.face(p(a,0),p(b,0),p(b,.26),p(a,.26),gold);
      lit.face(p(a,.08,.014),p(b,.08,.014),p(b,.15,.014),p(a,.15,.014),light);
      if(j%3===0)metal.face(p(a-.012,.24),p(a+.012,.24),[.045,lamp+5,0],[-.045,lamp+5,0],gold);
      const [x,,z]=p(a,0);
      metal.turn(x,h+.19,z,.135,.085,.19,gold,6);
      lit.turn(x,h+.38,z,.086,.014,.35,0xffedaa,6);
      lit.turn(x,h-.75,z,0,.117,.54,j%2?0xadf5ff:0xffefd1,5);
      metal.turn(x,h-.21,z,.12,.04,.21,gold,5);
    }
  }
}

// The floor follows the collision grid, including the open ladder well.
function parquet(map,{stone,metal,lit}){
  for(const n of map.keep.floors[BALLROOM]){
    for(const s of [-1,1])for(const t of [-1,1]){
      const x=n.x+s*CELL/4,z=n.z+t*CELL/4,r=CELL/4;
      const tint=s===t?0xe4c595:0x67718a;
      stone.cut([x-r,y+.006,z+r],[x+r,y+.006,z+r],[x+r,y+.006,z-r],[x-r,y+.006,z-r],tint,1.7,1.7,x,z);
    }
  }
  for(let j=0;j<96;j++){
    const p=(k,r,h=.016)=>circle(tau*(j+k)/96,r,y+h);
    for(const r of [5.85,6.2,6.9,18.7,19.2]){
      metal.face(p(0,r),p(1,r),p(1,r+.12),p(0,r+.12),gold);
    }
    stone.face(p(0,6.2),p(1,6.2),p(1,6.9),p(0,6.9),teal);
    if(j%2===0)lit.face(p(0,6.6,.022),p(1,6.36,.022),p(2,6.6,.022),p(1,6.84,.022),gold);
    if(j%6===0){
      const r=j%12===0?5.73:3.92;
      metal.face(p(0,r),p(-3,1.2),p(0,.15),null,gold);
      stone.face(p(0,r),p(3,1.2),p(0,.15),null,ink);
    }
  }
}

function gallery(map,face,{stone,metal,cloth,lit}){
  // Keep the columns against solid wall bays, clear of both breach jambs.
  for(const [nx,nz] of [[0,-1],[1,0],[-1,0],[0,1]]){
    const {point,box}=face(-nx*wall,y,-nz*wall,nx,nz);
    const south=nz===-1;
    for(const [h,d,w,c] of [[17.85,.63,.54,cream],[17.65,.68,.19,gold],[18.6,.43,.42,gold],[6.34,.48,.27,cream],[6.61,.51,.09,gold]]){
      const mat=c===gold?metal:stone;
      if(south&&h<10){
        for(const j of [-1,1])box(mat,j*15.5,h,.12,13,w,d,c);
      }else box(mat,0,h,.12,2*wall,w,d,c);
    }
    for(let j=-6;j<=6;j++){
      const u=CELL*j;
      if(south&&Math.abs(j)<=2)continue;
      const [x,,z]=point(u,0,-CELL/2);
      const port=map.keep.entries.some(e=>e.floor===BALLROOM&&Math.hypot(x-e.landing.x,z-e.landing.z)<.05);
      if(!port){
        box(stone,u,.24,.055,CELL,1.23,.09,teal);
        box(metal,u,1.47,.066,CELL,.095,.102,gold);
      }
      if(j%2===0&&!port){
        const [a,,b]=point(u,0,.025);
        stone.turn(a,y,b,.47,.37,17.95,cream,12,.082);
        for(const h of [.26,1.3,6.12,15.64,17.32]){
          metal.turn(a,y+h,b,.49,.535,.2,gold,10);
          stone.turn(a,y+h+.2,b,.54,.44,.26,cream,10);
        }
      }else{
        // Tall silken standards, folded in alternating bands.
        for(let k=0;k<8;k++){
          const flag=(l,v)=>point(u+(l-4)*.24,v,.2+.06*(l%2));
          const end=l=>8.02+Math.abs(l-4)*.28;
          cloth.face(flag(k,end(k)),flag(k+1,end(k+1)),flag(k+1,16.2),flag(k,16.2),k%2?0x991531:0xbc2941,.3,4);
        }
        box(metal,u,16.2,.2,2.52,.14,.16,gold);
        lit.face(point(u-.49,12,.32),point(u,14.3,.32),point(u+.49,12,.32),point(u,10.2,.32),light);
        lit.face(point(u-.81,12,.33),point(u,12.3,.33),point(u+.81,12,.33),point(u,11.7,.33),gold);
      }
    }
    for(let j=-5;j<=5;j+=2){
      if(south&&Math.abs(j)<=3)continue;
      const arc=(t,r)=>point(j*CELL+r*cos(t),14.31+r*sin(t),.29);
      for(let k=0;k<12;k++){
        const a=k*tau/24,b=(k+1)*tau/24;
        stone.face(arc(a,3.04),arc(a,3.42),arc(b,3.42),arc(b,3.04),cream);
        metal.face(arc(a,2.95),arc(a,3.04),arc(b,3.04),arc(b,2.95),gold);
      }
    }
  }
}

// The rose owns the south wall. Opposite it is a pipe organ. The two
// long walls have different skylines and their own celestial inlays.
function galleries(face,{metal,stone,lit,cloth}){
  const north=face(0,y,-wall,0,1);
  for(let j=-20;j<=20;j++){
    const u=j*.69,h=7.8+3.56*cos(j*.61)+1.04*cos(j*.3);
    const [x,,z]=north.point(u,0,.52);
    metal.turn(x,y+5.65,z,.306,.303,h,0xaaa3a4,10);
    for(const v of [5.65,5.93,5.53+h])metal.turn(x,y+v,z,.342,.342,.119,gold,10);
    north.box(stone,u,4.79+h,.825,.38,.57,.041,ink);
    north.box(metal,u,5.29+h,.864,.41,.07,.063,gold);
  }
  north.box(stone,0,5.01,.45,29.16,.61,.87,ink);
  north.box(metal,0,5.49,.57,29.7,.13,1.03,gold);
  for(let j=-39;j<=39;j++){
    const raised=j%7!==0&&j%7!==3;
    north.box(stone,j*.36,5.09,.913,.341,.39,.08,cream);
    if(raised)north.box(stone,j*.36+.18,5.25,.974,.158,.24,.078,ink);
  }
  for(const side of [-1,1]){
    const west=side===-1;
    const {point,box}=face(side*wall,y,0,-side,0);
    const hue=west?0xe68434:0x354794,shine=west?0xffde78:0xa6edff;
    for(const j of [-4,-2,0,2,4]){
      const u=j*CELL;
      for(let i=0;i<12;i++){
        const at=(k,v)=>point(u+(k-6)*.433,v,.61+.068*(k%2));
        const bottom=k=>5.22+.32*Math.abs(k-6);
        cloth.face(at(i,bottom(i)),at(i+1,bottom(i+1)),at(i+1,16.88),at(i,16.88),i%2?hue:west?0xb53b22:0x232357);
      }
      box(metal,u,16.88,.65,5.79,.17,.22,gold);
      const q=(k,r,d=.72)=>point(u+cos(k*tau/48)*r,11+sin(k*tau/48)*r,d);
      for(let k=0;k<48;k++){
        metal.face(q(k,2.17),q(k+1,2.17),q(k+1,2.28),q(k,2.28),gold);
        if(west){
          lit.face(q(k,1.04),q(k+1,1.04),q(0,0),null,shine);
          if(k%3===0)lit.face(q(k-1,1.18),q(k,k%6?1.62:2),q(k+1,1.18),null,light);
        }else if(k<24){
          // Two arcs sharing their tips form a crescent.
          const arc=(i,w)=>point(u+.49-w*sin(i*tau/48),11+1.85*cos(i*tau/48),.74);
          lit.face(arc(k,1.94),arc(k+1,1.94),arc(k+1,.83),arc(k,.83),shine);
        }
      }
      for(let k=0;k<3;k++){
        const a=u+(west?0:1.15),v=west?6.56+k*.72:9.8+k*1.18;
        lit.face(point(a-.22,v,.76),point(a,v+.39,.76),point(a+.22,v,.76),point(a,v-.39,.76),shine);
      }
    }
    for(const j of [-5,-3,-1,1,3,5]){
      const u=j*CELL;
      box(stone,u,.35,.161,3.32,1.12,.12,hue);
      for(const v of [.34,1.42])box(metal,u,v,.25,3.33,.083,.06,gold);
    }
  }
}

function surround(face,{stone,metal,lit}){
  const {point,box}=face(0,y,wall,0,-1);
  box(stone,0,0,.1,18.68,18,.15,ink);
  for(const j of [-1,1]){
    box(stone,j*9.17,0,.24,.69,17.62,.45,cream);
    box(metal,j*9.17,0,.5,.13,17.62,.08,gold);
  }
  for(let j=0;j<96;j++){
    const at=(k,r,d=.46)=>point(cos((j+k)*tau/96)*r,9.7+sin((j+k)*tau/96)*r,d);
    for(const [r,w,b,c] of [[7.82,.21,metal,gold],[8.03,.48,stone,cream],[8.51,.12,metal,gold]]){
      b.face(at(0,r),at(1,r),at(1,r+w),at(0,r+w),c);
    }
    lit.face(at(0,8.27,.48),at(.5,8.09,.48),at(1,8.27,.48),at(.5,8.45,.48),j%2?light:teal);
  }
  for(let j=-5;j<=5;j++){
    const x=j*1.57;
    for(const sign of [-1,1]){
      const l=9.7+sign*Math.sqrt(Math.max(0,8.84**2-x*x));
      if(Math.abs(x)<4.7)continue;
      const v=sign>0?17.5:1.9;
      metal.face(point(x-.09,v,.28),point(x+.09,v,.28),point(x,l,.28),null,gold);
    }
  }
}

export function sunGate(face,{metal,lit,stone},well,upper){
  const nz=upper?1:well.ladder.nz;
  const {point,box}=face(well.x,upper?well.h:well.y,well.z+nz*CELL/2,0,nz);
  const h=upper?11.8:3.84,r=upper?2.42:.68;
  const p=(j,w,d)=>point(cos(j*tau/48)*w*r,h+sin(j*tau/48)*w*r,d);
  for(let j=0;j<48;j++){
    metal.face(p(j,1.19,.32),p(j+1,1.19,.32),p(j+1,1.27,.32),p(j,1.27,.32),gold);
    lit.face(point(0,h,.38),p(j,.52,.38),p(j+1,.52,.38),null,light);
    if(j%3===0)lit.face(p(j-1,.58,.39),p(j,j%6? .86:1.14,.39),p(j+1,.58,.39),null,gold);
  }
  if(!upper)return;
  box(stone,0,6.3,.06,10.2,12.7,.09,ink);
  for(const j of [-1,1]){
    box(stone,j*4.8,0,.13,.55,18.5,.28,cream);
    box(metal,j*4.8,0,.3,.17,18.5,.08,gold);
    box(stone,j*3.28,.22,.08,2.34,5.9,.13,teal);
    box(metal,j*3.28,6.1,.14,2.34,.18,.18,gold);
    for(let i=0;i<4;i++)box(metal,j*(3.52+i*.22),6.5,.17,.072,9.8-i*.45,.06,gold);
  }
  for(const v of [6.32,6.63,17.4,17.71])box(metal,0,v,.19,10.2,.15,.18,gold);
}

// The ballroom has its own batches so the galleries, glass and dome can
// be skipped together from the lower floors, including in split screen.
export function buildBallroom(root,map,face,batch,surface,low){
  const room=new T.Object3D();
  room.name='Sunspire Ballroom';
  const materials={
    stone:batch(surface('stone')),metal:batch(surface('bronze')),cloth:batch(surface('cloth')),
    lit:batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}))
  };
  parquet(map,materials);
  gallery(map,face,materials);
  galleries(face,materials);
  surround(face,materials);
  dome(materials,low);
  for(const b of Object.values(materials))b.finish(room,false);
  const update=sunlight(room,low,y,wall-.36);
  root.add(room);
  return {room,update};
}
