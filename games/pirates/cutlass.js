// The sword arm and the hit test follow the same stroke, in the sailor's
// local coordinates. The blade is 1.05 m long with forward along -Z.
export const cutStart=.36,cutEnd=.58
export const cuts=[
  {name:'slash',duration:.49,power:21,targets:2},
  {name:'backhand',duration:.43,power:23,targets:2},
  {name:'thrust',duration:.39,power:29,targets:1},
  {name:'overhead',duration:.65,power:43,targets:1}
]

// Grip XYZ, then tip XYZ. The renderer blends the endpoint poses with
// windup and recovery outside the active part of each swing.
export function cutlassPose(action,phase){
  const t=Math.max(-1,Math.min(1,2*(phase-cutStart)/(cutEnd-cutStart)-1))
  if(action==='thrust'){
    const z=-.87+.48*t*t
    return [-.08,1.25,z,-.08,1.25,z-1.05]
  }
  if(action==='overhead'){
    const y=1.385-.395*t,z=-.67+.27*t*t
    return [-.1,y,z,-.1,y-1.05*Math.sin(1.17*t),z-1.05*Math.cos(1.17*t)]
  }
  const swing=action==='backhand'?-t:t
  const x=.6*Math.sin(swing*Math.PI/2)-.08*(1-t*t)
  const y=1.25-.13*swing,z=-.75+.51*t*t
  const yaw=1.37*swing,pitch=-.09-.1*swing
  const length=1.05*Math.cos(pitch)
  return [x,y,z,x+length*Math.sin(yaw),y+1.05*Math.sin(pitch),z-length*Math.cos(yaw)]
}
