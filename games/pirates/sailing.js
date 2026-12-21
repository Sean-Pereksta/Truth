import {clamp,turn} from './voyage.js'

// Helm input is continuous. The bigger the hull, the longer the tiller
// and stern take to change direction. Stow this motion on the ship.
export function steer(g,s,x,dt){
 const weight=clamp((s.length-22)/74)
 s.helm=(s.helm||0)+(clamp(-x,-1,1)-(s.helm||0))*(1-Math.exp(-dt*(9-5*weight)))
 if(Math.abs(s.helm)<.001)s.helm=0
 if(x)s.lastHelm=-Math.sign(x)
 const sea=1-g.weather*(.13-.05*weight)
 turn(s,s.a+s.helm,dt*sea)
}
export function anchorTurn(g,s){
 if(s.weighAt>g.t)return 'Raising anchor · '+Math.ceil(s.weighAt-g.t)+'s'
 g.course=null;g.fast=false
 if(!s.sail&&s.speed<3){
  s.sail=1
  return 'Full sail'
 }
 s.sail=0
 if(s.speed<4)return 'Sails furled'
 const mass=clamp((s.length-22)/74)
 const hand=Math.sign(s.helm)||s.lastHelm||1
 // driftShip integrates the angular impulse with exponential water drag.
 s.spin=hand*(4.2-mass*2.35)*clamp(s.speed/11,.4,1)*(1-.52*(s.parts?.rudder||0))
 s.slip=hand*s.speed*.44
 s.weighAt=g.t+3.2+mass*3.5
 s.disruptedUntil=g.t+1.25+mass
 g.emit?.('water',{x:s.x,y:0,z:s.z},{x:0,y:1,z:0},1.35)
 return 'Anchor turn · guns disrupted · raising in '+Math.ceil(s.weighAt-g.t)+'s'
}
