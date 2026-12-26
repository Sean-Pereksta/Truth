// Shared by the instanced renderer and the authoritative, headless simulation.
// Display interpolation and flinch are cosmetic and optional.
import {undeadCadence} from './zombies.js';
import {clawWind,CLAW_RECOVERY} from './contact.js';
import {ZOMBIE_GRIP,ZOMBIE_LIP,zombieClimbPhase} from './movement.js';

const {sin,cos,PI}=Math;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

export function undeadPose(z,time,attack=0,fall=0,reaction,at=z){
  const kind=z.kind;
  const fly=kind==='pharaoh',crawl=kind==='crawler',action=z.action;
  const phase=time*undeadCadence(kind)+z.id*2.1;
  const stride=sin(phase)*Math.min(1,(at.speed||0)*.38),scale=crawl?1:z.scale||1;
  const aim=action==='charge'?.31:action==='stunned'?.41:0;
  const heavy=action==='smash',striking=heavy||action==='strike';
  const wind=striking?(z.actionUntil??time)-time-CLAW_RECOVERY:0;
  const span=clawWind(heavy);
  const load=striking?smooth((1-wind/span)*1.86)*smooth(wind/(span*.47)):0;
  const drive=striking?smooth(1-wind/(span*.49))*smooth(1+wind/CLAW_RECOVERY):0;
  const swing=striking?drive:sin(PI*(attack||0));
  const lead=z.id%2?1:-1,chant=['howl','summon','flood','venom','fire'].includes(action);
  const recoil=reaction?.weight||0;
  const face=reaction?.zone==='head'?recoil*reaction.front:0;
  const ribs=reaction?.zone==='chest'?recoil*reaction.front:0;
  const limp=reaction?.zone==='leg'?recoil:0;
  const lift=fly?.25+.093*sin(time*3):.028*Math.abs(stride)-.095*limp;
  const emerge=action==='rise'?Math.min(1,Math.max(.1,1-(z.actionUntil-time||.18)/.78)):1;
  // Use the simulation's pull cycle, including on interpolated guests.
  // On alternate pulls the other hand reaches while the planted arm
  // hauls the body up. The last pull drops the chest over the edge.
  const climbing=(z.displayClimb??z.climb)&&!fall;
  const progress=climbing?(z.displayClimbProgress??at.climbProgress??0):0;
  const lip=z.keep?.82:ZOMBIE_LIP;
  const over=smooth((progress-lip)/(1-lip));
  const grip=smooth(progress/ZOMBIE_GRIP)*(1-over);
  // Match the cadence to actual rungs, including a reversed descent.
  const cycle=!grip?0:z.keep?at.y*PI/(crawl?.475:.64*scale):zombieClimbPhase(progress);
  const reach=crawl?cos(.5*cycle):cos(cycle);
  const pull=.5-.5*cos(cycle);
  const tilt=crawl ? grip*(.97+.096*pull)*Math.min(1,.32+at.y) : .055*grip;
  const forward=crawl ? .197*tilt-.065*grip*(1-tilt) : -.19*grip*(scale-1);
  const heave=crawl?.066*grip*pull:.021*grip*reach*reach;
  const lurch=crawl||fly||climbing||kind==='hydra'?0:-.035-.036*sin(phase*.6);
  const lean=load*(heavy?.14:.069)-drive*(heavy?.195:.122);
  const turn=heavy||crawl?0:lead*(.21*load-.143*drive);
  const pitch=-aim-.086*swing+1.45*fall+tilt+.096*ribs+lurch+lean,yaw=at.yaw+.087*stride+turn,
    roll=.039*sin(phase)*(1-grip)+grip*reach*(crawl?.13:.07);
  return {kind,fly,crawl,phase,stride,scale,load,drive,swing,lead,chant,heavy,reaction,recoil,
    face,limp,emerge,over,grip,cycle,reach,pull,tilt,lean,pitch,yaw,roll,
    x:at.x-forward*sin(at.yaw),y:at.y+lift+.21*fall+heave,z:at.z-forward*cos(at.yaw)};
}

export function armRotation(pose,side){
  const {kind,crawl,fly,phase,stride,load,drive,swing,lead,chant,heavy,reaction,recoil,over,grip,reach,tilt}=pose;
  const idle=crawl?.76+side*.45*stride:
    chant?2.66:kind==='ravenous'?.46-side*.77*stride:
    fly?1.13+side*.38+.19*sin(phase)+.54*swing:
    1.06-.28*stride*side+.49*swing+.21*cos(phase*.66+side)+.15*side;
  const plant=crawl ? 1.26+.59*side*reach-tilt-.37*over
    : (kind==='climber'?2.50:2.32)+.29*side*reach-.85*over;
  const flinch=reaction?.zone==='arm'&&reaction.side===side?recoil:0;
  const strikingArm=heavy||side===lead;
  const back=heavy?2.91:strikingArm?2.14:.42;
  const follow=crawl?1.32:heavy?1.37:strikingArm?1.55:.68;
  const raise=idle+(back-idle)*load+(follow-idle)*drive;
  const inward=(.17*sin(phase*.54)+.2*side)*(1-drive)+(.28*drive-.42*load)*side;
  return [raise+(plant-raise)*grip-.56*flinch,(1-grip)*inward,
    side*((chant?.79:fly?.55:.215)+.16*grip+.39*flinch+.25*load-.11*drive)];
}
