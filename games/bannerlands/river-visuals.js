import {HALF_TILE_WIDTH as HW,HALF_TILE_HEIGHT as HH} from './projectile-flight.js';
import {CANOE_SECONDS} from './river-crossing.js';

// Canoe motion locks facing to the crossing, including on multiplayer
// clients. Vertical trips foreshorten the hull, never the rider.
function hull(c,fill,edge){
  c.beginPath();
  c.moveTo(-17,0);
  c.bezierCurveTo(-9,-6.4,9,-6.4,18,0);
  c.bezierCurveTo(9,6.4,-9,6.4,-17,0);
  c.fillStyle=fill;c.fill();
  c.lineWidth=1;c.strokeStyle=edge;c.stroke();
}
function stroke(c,x,y,ex,ey,color,width){
  c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}

export function drawRangerBoat(c,u,p,time,color,detail,marked){
  const {phase,progress}=u.canoe;
  const dx=u.facingX??1,dy=u.facingY??0;
  const angle=Math.atan2((dx+dy)*HH,(dx-dy)*HW),vertical=Math.abs(Math.sin(angle));
  const sailing=phase==='sailing',t=sailing?1:Math.max(0,Math.min(1,progress||0));
  const beat=time*5.6+u.id;
  const x=p.x+(sailing?0:Math.cos(angle)*11),y=p.y+(sailing?.5*Math.sin(beat):Math.sin(angle)*8+2);
  c.save();c.translate(x,y);
  c.beginPath();c.ellipse(0,2,15-vertical*8,4+vertical*4,0,0,Math.PI*2);
  c.fillStyle=sailing?'rgba(9,50,61,.45)':'rgba(37,28,19,.32)';c.fill();
  c.rotate(angle);c.scale(1-.33*vertical,1+.25*vertical);
  if(sailing&&detail){
    const wake=2*Math.sin(beat);
    for(const side of [-1,1]){
      c.beginPath();c.moveTo(10,side*3);
      c.quadraticCurveTo(0,side*7,-22-wake,side*7);
      c.quadraticCurveTo(-3,side*9,10,side*3);
      c.fillStyle='rgba(204,246,248,.8)';c.fill();
      c.beginPath();c.moveTo(-11,side*3);
      c.quadraticCurveTo(-15,side*4,-19+wake,side*3);
      c.strokeStyle='rgba(194,241,246,.65)';c.lineWidth=.9;c.stroke();
    }
  }
  // The unfinished canoe shows its keel and ribs first, then the side
  // planks fill toward the bow. No particles or persistent per-boat caches.
  if(!sailing){
    stroke(c,-17,0,18,0,'#503525',3);
    stroke(c,-17,-.5,18,-.5,'#ddaf70',1.3);
    for(let i=0;i<5&&i<t*14;i++){
      const rx=(i-2)*5,h=4.7-Math.abs(i-2)*.85;
      stroke(c,rx,-h,rx,h,'#e2be83',1.6);
    }
    c.beginPath();c.rect(-19,-8,38*Math.min(1,Math.max(0,(t-.25)/.7)),16);c.clip();
  }
  hull(c,'#af6838',marked?'#ffe19a':'#412d22');
  if(detail){
    c.scale(.83,.74);hull(c,'#472c24','#ebba74');
    for(const tx of [-7,0,7])stroke(c,tx,-3,tx,3,'#b7814c',2);
  }else stroke(c,-10,0,10,0,'#583323',3);
  stroke(c,11,-2,11,2,color,2.5);
  c.restore();
}

export function drawRangerPaddle(c,u,p,time){
  const beat=time*5.6+u.id,side=u.facingX<u.facingY?-1:1;
  const endX=p.x+side*(11+4*Math.cos(beat)),endY=p.y+2+2*Math.sin(beat);
  c.save();c.lineCap='round';
  stroke(c,p.x-side*4,p.y-13,endX,endY,'#39261e',2.3);
  stroke(c,p.x-side*4,p.y-13,endX,endY,'#d3a76b',1);
  stroke(c,endX-1.7*side,endY-2,endX+side,endY+1.3,'#98603c',2.8);
  c.restore();
}

export function drawCanoeProgress(c,u,p,headroom,label){
  const fraction=Math.min(1,Math.max(0,u.canoe.progress||0));
  const y=p.y-headroom-(u.elite?18:8);
  c.save();c.fillStyle='#142c2c';c.fillRect(p.x-11,y,22,3.5);
  c.fillStyle='#efd295';c.fillRect(p.x-10,y+.75,20*fraction,2);
  if(label){
    const text='CANOE '+Math.ceil(CANOE_SECONDS*(1-fraction)-1e-8)+'s';
    c.font='bold 8px Segoe UI';c.textAlign='center';c.lineWidth=3;
    c.strokeStyle='#122423';c.strokeText(text,p.x,y-3);
    c.fillStyle='#ffe8af';c.fillText(text,p.x,y-3);
  }
  c.restore();
}

export function drawSaltwindSprint(c,p,vx,vy,time,id){
  const dx=(vx-vy)*HW,dy=(vx+vy)*HH,len=Math.hypot(dx,dy);
  if(len<.5)return;
  const slide=2*Math.sin(time*14+id);
  c.save();c.translate(p.x,p.y-5);c.rotate(Math.atan2(dy,dx));
  c.globalAlpha*=.8;
  stroke(c,-7,-2,-16-slide,-2,'#cdf3e5',1.4);
  stroke(c,-6,1,-12+slide,1,'#f2d99b',1.1);
  c.restore();
}
