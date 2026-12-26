import {MathUtils,Vector3,Quaternion} from '../stonefall/three.module.js'
const ease=(x,a,b)=>MathUtils.smoothstep(x,a,b),mix=MathUtils.lerp,clamp=MathUtils.clamp
const inverse=new Quaternion(),goal=new Vector3(),pelvis=new Vector3()
function grip(b,j,x,y,z,reach){
 // Convert an actor-local contact to shoulder space. A turn or lean in
 // the torso must not drag the wrist away from the rope.
 goal.set(x,y,z).sub(b[0].position).applyQuaternion(inverse.copy(b[0].quaternion).invert())
 goal.sub(b[1].position).applyQuaternion(inverse.copy(b[1].quaternion).invert())
 reach(b,j,goal)
}
export function rung(top,y,center,parity,pitch=.35){
 // Plant for half a stride. Swap to the next rung while the other side
 // bears weight. A boot and the opposite hand advance together.
 const step=2*pitch,base=top-parity*pitch
 const q=(y+center-base)/step,index=Math.floor(q),t=q-index
 const swing=ease(t,.244,.634)
 const up=ease(t,.22,.399)*(1-ease(t,.717,.812))
 // Lift just past the next tread before reaching forward, then set the
 // sole down from above. A diagonal shortcut cuts through the higher rung.
 const withdraw=ease(t,.188,.307)*(1-ease(t,.646,.778))
 return {h:base+step*(index+swing)-y,up,withdraw}
}
function knee(b,i,y,z,offset=0){
 const k=9+i*2,d=2*i-1,upper=.411,lower=.36
 const h=b[0].position.y-y,f=-z+b[0].position.z
 const r=clamp(Math.hypot(h,f),.09,.77)
 const bend=Math.acos(clamp((r*r-upper*upper-lower*lower)/(2*upper*lower),-1,1))
 const thigh=Math.atan2(f,h)+Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend))
 b[k].rotation.set(thigh,0,d*offset)
 b[k+1].rotation.set(-bend,0,0)
 b[20+i].rotation.set(bend-thigh,0,-b[k].rotation.z)
}

export function climbPose(b,frame,reach,small=false){
 const {top,y,over,phase}=frame,grab=frame.reach??1
 const cycle=phase*Math.PI*2
 const pull=ease(over,0,.34)*(1-ease(over,.48,.95))
 const land=ease(over,.64,1)
 const rock=Math.cos(cycle)*(1-ease(over,0,.4))
 const press=1-ease(over,.08,.62)
 const recover=Math.sin(land*Math.PI)
 b[0].position.set(.036*rock,.767-.029*rock*rock-.108*pull+.085*land-.062*recover,.051*press)
 b[0].rotation.set(0,0,0)
 b[1].rotation.set(-.145*press-.682*pull-.245*recover,.109*rock,.054*rock-.122*pull)
 b[2].rotation.set(.245*press+.41*pull+.134*recover,-.08*rock,0)
 for(let i=0;i<2;i++){
  const d=i*2-1
  const wrist=rung(top,y,1.413,i,frame.pitch)
  const ankle=rung(top,y,.168,1-i,frame.pitch)
  const stretch=1-grab
  const free=ease(over,.33+.114*i,.72+.114*i)
  const high=1.04-.06*i
  const handY=mix(Math.min(top-y+.304,wrist.h),high+.23*i+.125*land,free)
  const handZ=mix(-.355+.094*wrist.up,-.235-.121*pull,free)
  grip(b,3+i*3,d*(.258+.217*free),Math.max(.786,handY)+stretch*.153,handZ-stretch*.184,reach)
  const lift=ease(over,.12+.206*i,.45+.206*i)
  const plant=ease(over,.63+.094*i,.955+.04*i)
  // Place the bottom of the actual boot on the wood. The ankle joint
  // is above the sole and the rung centre is below its upper surface.
  // Withdraw the toe fully before it passes the intermediate rung.
  const sole=small?.1155:.1115
  const toe=mix(sole+(frame.radius??.056)+.002+ankle.h+.047*ankle.up,.435-.05*i,lift)
  knee(b,i,mix(toe,sole,plant),mix(-.26+ankle.withdraw*.218,-.32+.54*i,lift)*(1-plant),.13*pull)
 }
}

export function swingPose(b,p,reach){
 const arc=Math.sin(Math.PI*p),tuck=ease(p,0,.33)*(1-ease(p,.69,1))
 const pull=ease(p,.04,.28)*(1-ease(p,.6,.93))
 const kick=Math.sin(2.1*Math.PI*p)
 pelvis.set(0,.824-.053*arc,.092*kick)
 b[0].position.copy(pelvis)
 b[0].rotation.set(0,.224*arc,.06*kick)
 b[1].rotation.set(.07+.266*pull-.32*kick,-.215*arc,.051*kick)
 b[2].rotation.set(-.2-.12*kick,-.224*arc,0)
 for(let i=0;i<2;i++){
  const d=2*i-1,k=9+i*2
  b[k].rotation.set(.12+tuck*(1.14-.37*d)-.44*kick,d*.066,d*(.079+.127*arc))
  b[k+1].rotation.set(-.19-tuck*(1.34+.34*d)-.336*arc,0,0)
  b[20+i].rotation.set(.072+.31*arc,d*.11,0)
  // The captain takes the rope with one hand above the other.
  const release=ease(p,i?.756:.914,i?.946:1)
  grip(b,3+i*3,d*(.022+.49*release),1.748-.185*i-.089*pull-release*.536,-.287-.042*kick+.038*i,reach)
 }
}

// Stagger reactions by sailor. The losing watch lays down arms, while
// raiders turn to the colors and raise a fist as the new ensign opens.
export function colorsPose(b,p,surrender,variant,time,reach){
 const delay=(variant%5)*.027
 const salute=ease(p,.004+delay,.24+delay)
 const shout=ease(p,.41+delay,.595+delay)*(1-ease(p,.811+delay,.977+delay))
 const sway=Math.sin(time*3.6+variant*3.4)
 const lift=surrender?salute:shout
 b[0].position.y-=surrender?.031*lift:.023*sway*lift
 b[1].rotation.set(surrender?-.08*lift:.13*shout,sway*.042,.035*lift)
 b[2].rotation.set((surrender?-.165:.21)*salute,.22*sway,.04*lift)
 for(let i=0;i<2;i++){
  const d=2*i-1,j=3+3*i
  if(surrender){
   grip(b,j,d*(.31+.136*lift),.74+lift*(.97+.047*sway),-.21,reach)
  }else if(i===variant%2){
   const raised=.94+1.03*lift+.075*shout*sway
   grip(b,j,d*(.345+.103*shout),raised,-.23+.085*sway,reach)
  }
 }
 for(let i=13;i<=19;i++)b[i].scale.setScalar(.00001)
}
export function settlePose(b,t){
 const dip=Math.sin(Math.PI*ease(t,0,.38))
 if(!dip)return
 b[0].position.y-=dip*.185
 b[1].rotation.x-=dip*.44
 b[2].rotation.x+=dip*.274
 for(let i=0;i<2;i++){
  const k=9+i*2
  b[k].rotation.x+=dip*(.61+.08*i)
  b[k+1].rotation.x-=dip*1.24
  b[20+i].rotation.x+=dip*.58
  b[3+i*3].rotation.z+=dip*(2*i-1)*.48
 }
}
