// Metres, radians and seconds. The water shader is generated from this
// table. The collision solver and range preview can run without WebGL.
export const waves=[
  [.064, .14, -.94, .48],
  [.204, -.055, 1.47, .275],
  [.063, .443, -2.13, .161],
  [-.61, .167, -2.58, .098],
]
export const swell=weather=>.68+weather*2.05
export function height(x,z,time,weather){
 let y=0
 for(const w of waves){
  const s=Math.sin(x*w[0]+z*w[1]+time*w[2])
  y+=w[3]*(s+.19*(s*s-.5))
 }
 return y*swell(weather)
}
export function surface(g,x,z,time=g.t){
 if(g.waterHeight)return g.waterHeight(x,z,time)
 if(!Number.isFinite(time)||!Number.isFinite(g.weather))return 0
 return height(x,z,time,g.weather)
}

const vector=i=>'vec4('+waves.map(w=>w[i]).join(',')+')'
export const waveGLSL=`
float waveY(vec2 p,float t,float amplitude){
 vec4 s=sin(p.x*${vector(0)}+p.y*${vector(1)}+t*${vector(2)});
 return dot(s+.19*(s*s-.5),${vector(3)})*amplitude;
}
`

// Sweep even a single fast rifle step for a crest before the end of its
// trajectory. Return a segment fraction so wood, boats and sea can race.
export function wetAt(g,a,b,time,dt){
 if(Math.min(a.y,b.y)>3.3)return Infinity
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
 const n=Math.max(1,Math.ceil(Math.sqrt(dx*dx+dz*dz)/2))
 let lo=0
 for(let i=1;i<=n;i++){
  let hi=i/n
  if(a.y+dy*hi>surface(g,a.x+dx*hi,a.z+dz*hi,time+dt*hi)){lo=hi;continue}
  if(a.y+dy*lo<=surface(g,a.x+dx*lo,a.z+dz*lo,time+dt*lo))return lo
  for(let j=0;j<9;j++){
   const f=(lo+hi)*.5
   if(a.y+dy*f>surface(g,a.x+dx*f,a.z+dz*f,time+dt*f))lo=f
   else hi=f
  }
  return hi
 }
 return Infinity
}
export function sprayScale(b){
 if(b.crewDamage)return b.ammo===2?.15:.31
 if(b.ammo===2||b.ammo===9)return .247
 if(b.siege)return 2.42
 return [1,.79,0,.97,1.24,1.31,.81,.96,1.54,0,1.06][b.ammo]??1
}
