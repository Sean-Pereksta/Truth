'use strict';
// All combat highlights use local coordinates. A projectile's trail points
// back along the simulation vector, regardless of camera zoom or facing.
const bursts=[];
function burst(n,o,size,duration=.32,z=21,follow=false,a=0){
 bursts.push({n,x:o.x,y:o.y,ref:follow?o:null,size,z,a,duration,t:duration})
}
function drawVfx(n,x,y,size,a=0,h=0){
 const id='cast'+n,im=art[id];
 h=h||size*im.height/im.width;
 c.save();c.translate(x,y);c.rotate(a);pic(id,0,h/2,size,h);c.restore()
}
function burstPaint(){
 for(const b of bursts){
  const u=1-b.t/b.duration,o=b.ref||b;
  c.save();
  c.globalAlpha=clamp((1-u)*1.77,0,1);
  const amount=b.size*(.73+.27*sin(min(1,u*1.5)*PI*.78));
  const lifting=[20,21,23,29].includes(b.n);
  if(b.n===17||b.n===19||b.n===26)c.globalCompositeOperation='lighter';
  drawVfx(b.n,o.x,o.y*D-b.z-(lifting?31*u:0),amount,b.a+(b.n===22?u*PI*1.2:0));
  c.restore()
 }
 if(P.snared)drawVfx(28,S.x,S.y*D-5,60);
 if(P.ward)drawVfx(30,S.x,S.y*D-30,100);
}
function sweepPaint(p,u){
 if(p.kind==='Lance'){
  const d=p.r*(.23+.65*sin(min(1,u*1.56)*PI*.57));
  c.save();c.translate(p.x,p.y*D-25);c.scale(1,D);c.rotate(p.a);
  c.globalAlpha=clamp(1.9-u*2,0,1);
  drawVfx(8+min(3,floor(u*4)),d*.62,0,d*1.29,0,46);
  drawVfx(19,d,0,26+sin(u*PI)*28);
  c.restore();return
 }
 const frame=min(3,floor(u*4)),index=frame+(p.impact&&!p.counter?4:0);
 const a=p.a+p.dir*(u-.5)*p.arc*1.42;
 const w=p.r*[.83,1.05,1.21,1.18][frame];
 c.save();c.translate(p.x,p.y*D-20);c.scale(1,D);c.rotate(a);
 c.scale(1,p.dir);
 c.globalAlpha=frame===3?.68:.95;
 drawVfx(index,p.r*.58,0,w,PI,p.r*(1.15+sin(PI*u)*.62));
 if(p.kind==='Knife'||p.kind==='Sweep'||p.finish||p.counter){
  c.rotate(-.31);
  c.globalAlpha*=.57;
  drawVfx(index,p.r*.57,0,w*.77,PI,p.r*(.91+sin(PI*u)*.51));
 }
 c.globalAlpha=.65*(1-u);c.strokeStyle=p.hue;c.lineWidth=1.8;
 for(let j=0;j<3;j++){
  c.beginPath();c.arc(0,0,p.r-14+j*9,-.6-u*p.arc,.19);c.stroke()
 }
 c.restore()
}
function paintDash(player=S){
 const motion=motionOf(player);
 if(!motion.dash)return;
 let u=clamp(1-motion.dash/.205,0,1),d=94+u*41;
 drawVfx(8+min(3,floor(u*4)),player.x-cos(motion.da)*d*.65,player.y*D-19-sin(motion.da)*d*.65*D,d*1.54,motion.da,75)
}
// Keep the supporting paw, muzzle bloom and charge glow on the same barrel.
function gunGrip(i){
 if(fieldArms[i.id])return i.kind==='pistol'?.21:.36;
 if(['woodland_carbine','wintertooth','suncatcher','reedrunner','liberator','whiskerfall'].includes(i.id))return .31;
 return i.kind==='pistol'?.16:.218
}
function gunWidth(i){return i.kind==='pistol'?39:i.kind==='sniper'?76:i.kind==='rocket'?72:69}
function barrelEnd(i){return gunWidth(i)*(1-gunGrip(i))}
function muzzle(i,a,recoil){
 const pistol=i.kind==='pistol',scatter=i.kind==='shotgun',plasma=['plasma','beam'].includes(i.kind)||i.mechanic==='beam';
 let x=barrelEnd(i),w=(plasma?73:scatter?83:pistol?46:66)*clamp(recoil*11,.33,1);
 c.save();c.rotate(a);
 glow(x,-4,w*.71,plasma?'73,207,255':'255,172,40',.91);
 drawVfx(plasma?15:scatter?14:pistol?12:13,x+w*.39,-3,w);
 c.restore()
}
function tether(p,u){
 let tx=p.target.x,ty=p.target.y*D-27,sx=p.x,sy=p.y*D-23;
 if(p.hook){
  const v=min(1,u*4);tx=sx+v*(tx-sx);ty=sy+v*(ty-sy);
  chain(sx,sy,tx,ty,.84);
  drawVfx(18,tx,ty,55,atan2(ty-sy,tx-sx));
 }else{
  let angle=atan2(ty-sy,tx-sx),l=hypot(ty-sy,tx-sx);
  for(let i=0,n=Math.ceil(l/145);i<n;i++){
   const t=(i+.5)/n;
   drawVfx(16,sx+(tx-sx)*t,sy+(ty-sy)*t,l/n+16,angle,(p.ally?23:40)+sin(sky*55)*8)
  }
  drawVfx(17,tx,ty,(p.ally?48:73)*(1-u*.4))
 }
}
function heroGadget(id,r,player=S){
 const motion=motionOf(player);
 if(id==='smoke')burst(20,player,158,.61);
 if(id==='cloak')burst(21,player,116,.82,32,true);
 if(id==='tesla')burst(17,player,93,.36,36);
 if(id==='pulse')burst(22,player,r*1.32,.52,17);
 if(id==='frost')burst(28,player,r*1.27,.39,17);
 if(id==='flare')burst(29,player,211,.63,57);
 if(id==='aid')burst(23,player,131,.87,18,true);
 if(id==='ward'){motion.ward=motion.inv;burst(30,player,128,.5,21,true)}
 if(id==='storm'){burst(16,player,181,.33,35);burst(17,player,120,.41,35)}
 if(id==='hook')burst(19,player,51,.22,24)
}
