// Frozen chunks share a compact index for debris, projectile and foot contacts.
// Keep the live arrays serializable. No renderer or rigid-body library needed.
import {floor} from './terrain.js'
import {wallAt} from './fort.js'

const {min,max,abs,sqrt,hypot,sin,cos}=Math
const fields=new WeakMap()
const key=(i,j)=>i+4096*j
export const fadeTime=2.4
export const pileLife=13
export const pileOpacity=p=>min(1,max(0,(p.rubbleTTL??pileLife)/fadeTime))

function neighborhood(p,x,z){
 const pile=p.rubble
 if(!pile?.length)return
 let f=fields.get(pile)
 if(!f){f={cells:new Map(),count:0};fields.set(pile,f)}
 while(f.count<pile.length){
  const r=pile[f.count++],radius=2.15
  for(let i=Math.floor((r.x-radius)/3);i<=Math.floor((r.x+radius)/3);i++){
   for(let j=Math.floor((r.z-radius)/3);j<=Math.floor((r.z+radius)/3);j++){
    const k=key(i,j)
    let cell=f.cells.get(k)
    if(!cell){cell=[];f.cells.set(k,cell)}
    cell.push(r)
   }
  }
 }
 return f.cells.get(key(Math.floor(x/3),Math.floor(z/3)))
}
export function rubbleTop(p,x,z){
 let y=-Infinity
 if(!p.rubble||pileOpacity(p)<.2)return y
 const near=neighborhood(p,x,z)
 if(near)for(const r of near){
  const dx=x-r.x,dz=z-r.z
  if(abs(dx)>1.64||abs(dz)>1.64)continue
  const a=r.yaw??r.turn,c=cos(a),s=sin(a)
  const scale=r.size??1
  if(abs(dx*c-dz*s)>(r.gun?.76:.965*scale)||abs(dz*c+dx*s)>(r.gun?1.45:.79*scale))continue
  y=max(y,r.y+(r.bed??(r.gun?.57:.46)))
 }
 return y
}

// A rounded cuboid model keeps edge impacts from catapulting a block when
// a corner makes contact on a steep triangle. Pitch and roll follow travel.
export function roll(r,dt){
 r.age=(r.age||0)+dt
 r.yaw??=0
 r.tilt??=0
 r.spinZ??=r.spin*.56
 r.turn+=r.spin*dt
 r.tilt+=r.spinZ*dt
 r.yaw+=r.spin*dt*.29
 r.vy-=9.81*dt
 r.x+=r.vx*dt;r.z+=r.vz*dt;r.y+=r.vy*dt
}
export function radius(r){
 if(r.gun)return .5+.19*abs(sin(r.turn))
 const x=sin(r.tilt),z=sin(r.turn)
 return r.size*sqrt(.58**2+.44*x*x+.28*z*z*(1-x*x))
}
export function knockWall(p,r){
 if(!p.masonry)return
 const speed=hypot(r.vx,r.vz)
 if(speed<.16)return
 const dx=r.vx/speed,dz=r.vz/speed
 const reach=r.size*.76
 const hit=wallAt(p,r.x+reach*dx,r.z+reach*dz,r.y)
 if(!hit||hit.gun)return
 const {c}=hit
 // Check the dominant face, preserving velocity parallel to the course.
 if(abs(r.x-c.x)-1>abs(r.z-c.z)-.87){
  if((r.x-c.x)*dx>=0)return
  r.x=c.x-Math.sign(dx)*(1+reach)
  r.vx*=-.22;r.spinZ*=-.51
 }else{
  if((r.z-c.z)*dz>=0)return
  r.z=c.z-Math.sign(dz)*(.87+reach)
  r.vz*=-.23;r.spin*=-.51
 }
}

// Local contacts exchange mass-weighted momentum. Tiny chips don't keep
// a settling wall awake. The broad phase only visits adjacent grid cells.
export function collideChunks(chunks){
 if(chunks.length<2)return
 const cells=new Map()
 for(const r of chunks){
  if(r.size<.58||r.delay>0)continue
  const i=Math.floor(r.x/2.25),j=Math.floor(r.z/2.25)
  for(let x=i-1;x<=i+1;x++)for(let z=j-1;z<=j+1;z++){
   const close=cells.get(key(x,z))
   if(!close)continue
   for(const q of close){
    const u=r.x-q.x,v=r.y-q.y,w=r.z-q.z
    const d2=u*u+1.93*v*v+w*w
    if(d2>=2.82||d2<.000001)continue
    const d=sqrt(d2),nx=u/d,ny=v*1.39/d,nz=w/d
    const a=(q.gun?2:q.stone?1:.62),b=(r.gun?2:r.stone?1:.62)
    const f=a/(a+b),g=1-f
    const shift=min(.26,(1.68-d)*.74)
    r.x+=nx*f*shift;r.y+=ny*f*shift;r.z+=nz*f*shift
    q.x-=nx*g*shift;q.y-=ny*g*shift;q.z-=nz*g*shift
    const delta=(q.vx-r.vx)*nx+(q.vy-r.vy)*ny+(q.vz-r.vz)*nz
    if(delta>0){
     const bounce=delta*1.14
     r.vx+=bounce*nx*f;r.vy+=bounce*ny*f;r.vz+=bounce*nz*f
     q.vx-=bounce*nx*g;q.vy-=bounce*ny*g;q.vz-=bounce*nz*g
     r.spin+=nz*delta*.23;q.spinZ+=nx*delta*.21
    }
   }
  }
  const k=key(i,j)
  let here=cells.get(k)
  if(!here){here=[];cells.set(k,here)}
  here.push(r)
 }
}

// Integrate gravity against the normal of the same triangle grid sampled by
// the marchers and cannonballs. Static friction breaks on a steep hillside.
export function groundContact(p,r,dt){
 const bed=radius(r),x=r.x,z=r.z,h=floor(p,x,z)
 let ground=h+bed
 let dx=0,dz=0,stack=false
 const near=neighborhood(p,x,z)
 if(near)for(const q of near){
  const u=x-q.x,v=z-q.z,d2=u*u+v*v,reach=.89*(q.size??1)+.81*r.size
  if(d2>=reach*reach)continue
  const top=q.y+(q.bed??.46)
  if(r.y<top-.06||d2>1.18*reach){
   if(abs(q.y-r.y)>bed+(q.bed??.46))continue
   const d=sqrt(d2)||.001,nx=u/d,nz=v/d
   const hit=min(0,r.vx*nx+r.vz*nz)
   r.vx-=1.23*hit*nx;r.vz-=1.23*hit*nz
   r.x+=nx*min(reach-d,.14);r.z+=nz*min(reach-d,.14)
  }else if(top+bed>ground){
   stack=true;ground=top+bed
   const outward=max(0,d2-1.31)
   dx=-u*outward;dz=-v*outward
  }
 }
 if(r.y>ground+.006)return
 if(!stack){
  const edge=.54*r.size
  dx=(floor(p,x+edge,z)-floor(p,x-edge,z))/(2*edge)
  dz=(floor(p,x,z+edge)-floor(p,x,z-edge))/(2*edge)
 }
 const len=hypot(dx,1,dz),nx=-dx/len,ny=1/len,nz=-dz/len
 const impact=min(0,r.vx*nx+r.vy*ny+r.vz*nz)
 const rebound=impact< -2.15?(r.gun?.14:r.stone?.236:.29):0
 const impulse=-(1+rebound)*impact
 r.y=ground
 r.vx+=impulse*nx;r.vy+=impulse*ny;r.vz+=impulse*nz
 const speed=hypot(r.vx,r.vz)
 const drag=(r.gun?8.8:r.stone?6.72:6)+max(0,speed-3)*.94
 const retain=max(0,1-(dt*drag*ny+min(5.7,-impact*.235))/max(speed,.001))
 r.vx*=retain;r.vz*=retain
 const rolling=min(1,.26+dt*4+rebound)
 r.spin+=(r.vz/max(.44,bed)*.88-r.spin)*rolling
 r.spinZ+=(-r.vx/max(.44,bed)*.87-r.spinZ)*rolling
 const slope=len>1.22&&speed*retain>.035
 const stopped=!slope&&speed*retain<.28&&abs(r.vy)<.59
 r.rest=stopped?(r.rest||0)+dt:0
 // Friction locks blocks on a ledge, never during the free fall below it.
 r.sleep=r.rest>=.084||!slope&&r.age>2.36&&speed<1.14||r.age>11
 return -impact
}
