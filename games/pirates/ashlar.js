// One local stone template for the curtain, the gun towers and the blocks
// tumbling from them. The bevels and eroded corners sit inside the physical
// footprint. They never close the opening left by an adjacent missing stone.
const {sin,cos,min}=Math
const sides=[-1,1]
export const stoneTint=(c,j)=>{
 const stone=c.hill?[0xe7cea7,0xe7c79d,0xe4c59a,0xf2d5ae,0xe8cc9e]:
  [0xcfba98,0xe8caaa,0xceb597,0xd9c097,0xf3d2a7]
 return !j?0xab9275:stone[(j*19+c.key)%5]
}
export function block(town,x,y,z,width,height,depth,color,seed,wear=0,detail=true,laid=false){
 const w=width*.5,h=height*.5,l=depth*.5
 if(!detail){town.box(x,y,z,width,height,depth,color);return}
 const grain=i=>.5+.5*sin(4.883*seed+i*8.17+3*sin(seed*23+i*4))
 const bevel=min(w,h,l)*((laid?.018:.084)+.032*grain(2)+.088*wear)
 const cut=(i,n)=>min(w,h)*((laid?.012:.054)+grain(i)*.054+(n===i?(laid?.04:.22)+.42*wear:0))
 const chip=Math.floor(grain(8)*4),dx=bevel*.47
 // A battered top corner, a darker foot and two narrow highlights. Vary
 // the chamfer on every stone rather than outlining each course in black.
 const ring=(dy,off)=>{
  const W=w-off,H=h-off,k=i=>cut(i,chip)*(off?.84:1)
  return [[x-W+k(0),y-H,z+dy],[x+W-k(1),y-H,z+dy],
    [x+W,y-H+k(1),z+dy],[x+W,y+H-k(2),z+dy],
    [x+W-k(2),y+H,z+dy],[x-W+k(3),y+H,z+dy],
    [x-W,y+H-k(3),z+dy],[x-W,y-H+k(0),z+dy]]
 }
 const a=ring(l,bevel),b=ring(l-bevel,0),c=ring(-l+dx,0),d=ring(-l,bevel)
 const tone=[.51,.68,.87,1,1.22,1.08,.84,.61]
 for(let i=0;i<8;i++){
  const j=(i+1)%8
  town.face(a[i],b[i],b[j],a[j],color,tone[i])
  town.face(b[i],c[i],c[j],b[j],color,tone[i]*.89)
  town.face(c[i],d[i],d[j],c[j],color,tone[i])
 }
 // Continuous texture coordinates on the octagonal bed, so pieces look
 // like parts of the same course even in a split-second freeze frame.
 for(const f of sides){
  const pts=f>0?a:d,start=town.pos.length/3
  for(const [u,v,w0] of pts){
   const value=.91+.086*(v-y)/height+.067*grain(4)
   town.v(u,v,w0,color,value,.22+.21*(u-x)/width+.133*(grain(6)-.5),
    .75+.135*(v-y)/height+.082*(grain(3)-.5))
  }
  for(let i=1;i<=6;i++){
   if(f>0)town.index.push(start,start+i,start+i+1)
   else town.index.push(start,start+i+1,start+i)
  }
 }
}

export function dressTower(town,c,top,color,detail){
 const {x,z}=c,front=z+.901
 const box=town.box.bind(town),tube=town.tube.bind(town)
 const dark=0x392c2c,cream=0xffe2b3,gold=0xf4b950
 const y=top-1.71
 box(x,y,front,.38,.82,.074,dark)
 if(!detail)return
 // Loophole with splayed returns and a keystone.
 box(x,y-.46,front,.62,.13,.178,0xc49a72)
 for(const f of sides){
  box(x+f*.238,y-.027,front,.09,.79,.142,cream)
  town.face([x+f*.17,y+.36,front+.043],[x+f*.333,y+.36,front+.043],
   [x,y+.676,front+.044],[x,y+.48,front+.044],cream)
 }
 if(!c.turret&&c.signal){
  // A short two-tailed ensign echoes the quarterdeck brass.
  const mark=front+.159
  tube([x-.94,top-.44,mark],[x+.94,top-.44,mark],.058,.058,gold,6)
  for(const d of sides){
   town.face([x,top-.46,mark],[x+d*.77,top-.46,mark],[x+d*.77,top-3.21,mark],[x,top-2.57,mark+.125],color)
   tube([x+d*.713,top-.48,mark+.023],[x+d*.713,top-3.17,mark+.028],.026,.028,gold,4)
   for(const g of sides)tube([x,top-1.67+g*.581,mark+.168],[x+d*.43,top-1.67,mark+.14],.061,.062,gold,5)
  }
 }
}

// Lichen, trailing leaves and warm flecks live on a surviving block only.
export function weatherStone(town,c,j,y){
 const seed=(c.key*47+j*13)%29,f=c.z+.877
 if(seed<4){
  for(let i=0;i<=seed+2;i++){
   const x=c.x+.7*sin(seed*7)+.133*cos(i*2.51),a=y+.54-i*.171
   const r=.22-i*.017,k=i%2?1:-1
   town.face([x,a,f],[x+r*k,a+r*.51,f+.04],[x+r*1.13*k,a-r*.63,f+.07],[x,a-r*.46,f+.018],
    [0x617733,0x9baf43,0x347440,0x7a9e39][i%4])
  }
 }
 if(seed%3)return
 for(let i=0;i<4;i++){
  const x=c.x+.64*cos(seed+2*i),a=y+.3*sin(8*i+seed),d=.054+.048*sin(11*i+seed)
  town.face([x,a,f],[x+d*2.1,a+.002,f],[x+d,a+d*.49,f],[x-.023,a+d*.28,f],i%2?0xbc946e:0xffe3b9)
 }
}
