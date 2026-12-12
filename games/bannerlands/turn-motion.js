// Render-only motion. Directions are in 32nds of a circle, clockwise from
// screen right. Keep the fractional angle even when using an eight-row pose.
const radians=Math.PI/16;
function difference(to,from){
  let d=to-from;
  if(d>16)d-=32;
  if(d< -16)d+=32;
  return d;
}
function quantize(angle,last,spacing,mask){
  const delta=difference(angle,last*spacing)/spacing;
  // Apply the same threshold to every crossed boundary, even when a
  // single low-rate frame spans more than one heading.
  const steps=Math.floor(Math.abs(delta)+.38+1e-9);
  return (last+Math.sign(delta)*steps)&mask;
}
function bearing(x,y,previous){
  if(!(x*x+y*y>1e-8))return previous??0;
  const a=Math.atan2(x+y,x-y)/radians;
  return a<0?a+32:a;
}

// Exact solution for a constant rate outside the easing radius, exponential
// settling inside it. Subdividing a frame does not change the travelled arc.
function travel(distance,rate,dt){
  const radius=rate/26,linear=Math.max(0,distance-radius);
  if(linear>=rate*dt)return rate*dt;
  return distance-(distance-linear)*Math.exp(-26*(dt-linear/rate));
}

export class TroopMotion{
  constructor(){this.states=new WeakMap();}
  sample(u,g,mix,direction,speed2,phase=0,mounted=false,windup=0){
    // Local position interpolation intentionally skips stationary units.
    // Facing still needs the full sub-tick clock during a pivot in place.
    const time=(g.time||0)+(mix==null?0:(mix-1)/30);
    let s=this.states.get(u);
    const dt=s?time-s.time:Infinity;
    if(dt===0||(dt<0&&dt> -1/30))return s;
    let x=direction.x,y=direction.y;
    const attack=u.attackVisual,age=attack?(attack.elapsed??g.time-attack.at):Infinity;
    const block=u.hitVisual;
    const striking=age>=0&&age<.325;
    const blocking=block?.blocked&&g.time>=block.at&&g.time-block.at<.2;
    // Aim during anticipation. Contact, parry and recovery share the same
    // turn history, even when the opponent is behind us on the first tick.
    if(blocking&&!(age>=0&&age<.095)&&Number.isFinite(block.dx)&&Number.isFinite(block.dy)){
      x=-block.dx;y=-block.dy;
    }else if(striking){
      x=attack.dx??attack.faceX??x;y=attack.dy??attack.faceY??y;
    }else if(windup>0&&u.target){
      x=u.target.x-u.x;y=u.target.y-u.y;
    }
    const target=bearing(x,y,s?.angle);
    if(!s||dt<0||dt>.5){
      s={time,angle:target,step:Math.round(target)&31,action:Math.round(target/2)&15,row:Math.round(target/4)&7,sign:1,
        moving:speed2>.07**2,lastStride:time,back:!!u.backpedaling,offset:0,phase};
      this.states.set(u,s);
      return s;
    }
    s.time=time;
    let delta=difference(target,s.angle);
    // Around a half-turn, tiny steering corrections can switch the shortest
    // path every tick. Commit to one side until a clear choice emerges.
    if(Math.abs(delta)>15.85)delta=s.sign*Math.abs(delta);
    if(Math.abs(delta)>.001){
      const rate=striking||blocking||windup>0?88:mounted?42:51;
      s.sign=Math.sign(delta);
      s.angle=(s.angle+s.sign*travel(Math.abs(delta),rate,dt)+32)%32;
      // Hysteresis on all grids prevents shuffling at slice boundaries.
      s.step=quantize(s.angle,s.step,1,31);
      s.action=quantize(s.angle,s.action,2,15);
      s.row=quantize(s.angle,s.row,4,7);
    }
    // Do not switch between guard and march on a single collision tick.
    // Let genuine stops settle promptly, including stationary reloads.
    if(speed2>(s.moving?.045:.1)**2){
      s.moving=true;s.lastStride=time;
    }else if(time-s.lastStride>=.085||u.reloading||u.spearState==='braced'||u.onWall!=null){
      s.moving=false;
    }
    // Pose selection reverses the gait for backpedalling. Reflect the phase
    // at the handoff to keep the planted foot instead of jumping half a cycle.
    const back=!!u.backpedaling;
    if(back!==s.back){
      s.offset=-2*phase-s.offset-1e-7;
      s.back=back;
    }
    s.phase=phase+s.offset;
    return s;
  }
  radians(state){return state.angle*radians;}
}
