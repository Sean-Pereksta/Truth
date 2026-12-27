import {coastalShape,landmark,hasRedoubt} from './headlands.js'
const {sin,cos,abs,min,max,hypot}=Math, QUAY=2.15
export const N=72
const ease=(a,b,x)=>{let f=min(1,max(0,(x-a)/(b-a)));return f*f*(3-2*f)}
export function shore(p,x,z) {
  const a=Math.atan2(x,z),f=p.id;
  return hypot(x,z)/p.r+coastalShape(p.id,sin(a),cos(a))+(0.043*sin(3*a+f)+0.034*sin(6*a-f)+0.015*cos(13*a+f))*ease(0,.44,1-cos(a));
}
export function height(p,x,z) {
  const r=p.r, u=x/r,v=z/r,k=p.id,d=shore(p,x,z);
  if(d>1.12) return -5;
  const crags=.55*sin(13*u+4*v+k)*cos(7*v-k)+.23*sin(23*v-20*u+k)+.1*cos(48*u+44*v);
  const cliff=ease(.15,-.4,v)*ease(.96,.59,d);
  const peak=1-min(1,hypot(u-.2*sin(k*6.67),v+.46)*1.78);
  const base=QUAY+1.35*ease(.79,.64,d)-2.8*ease(.79,1,d)-4.35*ease(1,1.12,d);
  const mountain=.15+.108*crags+(.23+.18*(k%5)/4)*peak;
  let ridge=mountain;
  switch(p.region){
    case 1:ridge=.08+.07*crags+.92*peak-.29*ease(.71,.93,peak);break;
    case 2:ridge=.02+.035*crags+.06*peak;break;
    case 3:ridge=.12+.32*ease(.18,.27,mountain)+.17*crags;break;
    case 4:ridge=.16+.21*peak+.065*sin(14*u+4*v+k);break;
    case 5:ridge=mountain*1.28+.14*abs(sin(10*u+4*v+k));break;
    case 6:ridge=.045+.053*crags+.12*peak;break;
    case 7:ridge=mountain+.22*abs(sin(14*u-4*v+k))+.2*crags;break;
  }
  if(k===3){
    const crater=hypot(u+.136,v+.43)
    ridge=.11+.053*crags+.68*ease(.63,.087,crater)-.16*ease(.137,.073,crater)
  }
  if(k===5)ridge*=.47
  if(k===6)ridge*=.28
  if(k===0||k===4){
    const plateau=ease(.29,.145,hypot(u-.33,v+.28))
    ridge=ridge*(1-plateau)+.355*plateau
  }
  let h=base+r*cliff*max(.006,ridge)+
    ease(.64,.84,abs(u))*ease(1,.81,d)*r*(.08+.038*crags);
  if(hasRedoubt(p)){
    // The signal fort has a level foundation on a high rock shelf. Keep
    // a continuous slope on the inland side for defenders on foot.
    const at=landmark(p),dx=abs(x-at.x),dz=z-at.z
    const radius=min(17,p.id===4?17:14)
    const relief=sin(.339*x+.088*z)*.24+sin(.783*x-.16*z)*.13+crags*.16
    const f=ease(1,0,max(0,(dx-radius)/(r*(.162+relief*.073)),(abs(dz)-8.8)/(r*(.18+relief*.127))))
    const deck=QUAY+1.35+r*(p.id===0?.305:p.id===4?.313:.203)
    h+=(deck-h)*f+2.72*relief*(4*f*(1-f))
  }
  return h
}
// Static triangle corners are shared across probes by every soldier and
// projectile. Fill only the portion of the height field actually visited.
const grids=new WeakMap(),stride=N+1;
function corner(p,grid,i,j){
  const slot=(j+N/2)*stride+i+N/2;
  if(abs(i)>N/2||abs(j)>N/2)return height(p,i*grid.step,j*grid.step);
  const current=grid.heights[slot];
  if(Number.isFinite(current))return current;
  return grid.heights[slot]=height(p,i*grid.step,j*grid.step);
}
function terrainGrid(p){
  let grid=grids.get(p);
  if(!grid||grid.radius!==p.r||grid.region!==p.region||grid.id!==p.id||grid.redoubt!==hasRedoubt(p)){
    grid={redoubt:hasRedoubt(p),id:p.id,region:p.region,radius:p.r,step:2.28*p.r/N,heights:new Float64Array(stride**2).fill(NaN)};
    grids.set(p,grid);
  }
  return grid;
}
function surface(p,grid,x,z){
  const a=x/grid.step,b=z/grid.step,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
  // Most probes share resident triangles with another footstep or shot.
  // Only take the slower bounds and height path for a cold corner.
  if(i>=-N/2&&i<N/2&&j>=-N/2&&j<N/2){
    const k=(j+N/2)*stride+i+N/2,H=grid.heights;
    const y=u+v<1?(1-u-v)*H[k]:(u+v-1)*H[k+1+stride];
    const h=y+min(u,1-v)*H[k+1]+min(v,1-u)*H[k+stride];
    if(Number.isFinite(h))return h;
  }
  return (u+v<1?(1-u-v)*corner(p,grid,i,j):(u+v-1)*corner(p,grid,i+1,j+1))+
    min(u,1-v)*corner(p,grid,i+1,j)+min(v,1-u)*corner(p,grid,i,j+1);
}
export function floor(p,x,z){
  return surface(p,terrainGrid(p),x,z);
}
// Share the island lookup across all three slope probes. Inside 80%
// radius the largest inlet (.073) and all coastline noise (.092) still
// leave the point inland of the .977 cutoff.
export function footing(p,x,z){
  if(x*x+z*z>(p.r*.8)**2&&shore(p,x,z)>.977)return null;
  const grid=terrainGrid(p),y=surface(p,grid,x,z);
  if(y<.18||abs(y-surface(p,grid,x+1,z))>1.04||abs(y-surface(p,grid,x,z+1))>1.04)return null;
  return y;
}
