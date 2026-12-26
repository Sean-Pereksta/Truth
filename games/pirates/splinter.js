// Timber breaks between seams and then tears down the grain. Cache the
// same polygon for the cutout, exposed fracture, and subsequent shots.
// Coordinates are metres relative to the hit, [longitudinal, vertical].
const shapes=new WeakMap()
const {max,min,sin,floor,ceil,sqrt,abs}=Math
export function jaggedRim(hit){
  const {y,z,size:r}=hit
  let shape=shapes.get(hit)
  if(shape&&shape.r===r&&shape.y===y&&shape.z===z)return shape.points
  const phase=9.231*z+y*13.074
  const random=n=>.5+.5*sin(phase+n*74.9273+sin(33*n)*6.417)
  const a=.375,lo=-r*.815,hi=r*.814
  const cuts=[lo]
  for(let j=ceil((lo+y)/a);j<=floor((hi+y)/a);j++){
    const v=j*a-y
    if(v>lo+a*.17&&v<hi-a*.17)cuts.push(v)
  }
  cuts.push(hi)
  const points=[],n=cuts.length-1
  for(const d of [1,-1]){
    for(let row=0;row<n;row++){
      const i=d>0?row:n-row-1
      const from=cuts[d>0?i:i+1],to=cuts[d>0?i+1:i]
      const u=(to+from)*.5/r,k=i*7+d*113
      const w=r*sqrt(max(.14,1-u*u*1.43))*(.94+random(k)*.24)
      const plank=(t,m)=>points.push([d*w*m,from+(to-from)*t])
      plank(0,1.014+random(k+1)*.131)
      plank(.21,.91+random(k+3)*.092)
      plank(.38,.68+random(k+4)*.25)
      plank(.49,1+random(k+5)*.131)
      plank(.76,.82+.16*random(k+6))
      plank(1,1.03+random(k+2)*.11)
    }
    const end=d>0?hi:lo
    for(const s of [.61,.41,.05,-.19,-.56]){
      points.push([s*d*r*.58,end*(.954+.12*random(d*28+s))])
    }
  }
  shapes.set(hit,{r,y,z,points})
  return points
}

// Auxiliary cuts belong to one repair job. Capture and save keep all
// coordinates, while the parent's patch closes the group together.
export function* tornPlanks(s){
  for(const h of s.holes||[]){
    if(h.patched)continue
    yield h
    if(h.cuts)yield* h.cuts
  }
}
export function throughTimber(s,h,z,y){
  if(h.patched||abs(z-h.z)>h.size*1.38||abs(y-h.y)>h.size*.89)return false
  const rim=jaggedRim(h),limit=s.length*.499
  let inside=false,a,b
  for(let j=0;j<=rim.length;j++){
    const uv=rim[j%rim.length]
    const Z=max(-limit,min(limit,h.z+uv[0])),Y=min(s.deck-.01,h.y+uv[1])
    if(j&&(b>y)!==(Y>y)&&z<a+(Z-a)*(y-b)/(Y-b))inside=!inside
    a=Z;b=Y
  }
  return inside
}
