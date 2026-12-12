// Timber, iron, linen and house-coloured liveries. Model-space coordinates
// are projected from the soldier's facing so wheels, poles and crews turn as
// a unit. No external model loader or additional draw loop.
const tau=2*Math.PI;
const oak=['#58351f','#92603a','#d4a268'],iron=['#25323b','#58676a','#b1bbb1'];
export function drawTrain(c,u,team,p,t,moving=false,portrait=false){
  const type=u.type,scale=portrait?1:Math.min(1,.7+Math.max(0,t-u.spawn)*1.5)||1;
  const angle=portrait?-.42:Math.round((Math.atan2(u.facingY||0,u.facingX||1e-8)+Math.PI/4)*8/tau)*tau/8;
  const a=Math.cos(angle),b=Math.sin(angle),flip=a<0?-1:1;
  const phase=u.phase||0,step=moving?Math.sin(phase*2):0;
  const attack=Math.sin(Math.PI*(u.attackAnim||0)),deploy=portrait?1:u.deployment||0;
  const dye=[team.dark||'#273549',team.color||'#4f7fa0','#f0cd8a'];
  const P=(x,y,z)=>[x*a-y*b,(x*b+y*a)*.49-z];
  const path=(list,fill,line='#2c201b',width=.8)=>{
    c.beginPath();
    list.forEach((v,i)=>i?c.lineTo(...v):c.moveTo(...v));
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
  };
  const dot=(q,r,col,h=r)=>{
    c.beginPath();c.ellipse(...q,r,h,0,0,tau);c.fillStyle=col;c.fill();
  };
  const beam=(p1,p2,width=2,palette=oak)=>{
    const q=[P(...p1),P(...p2)];
    path(q,null,palette[0],width+1.1);path(q,null,palette[1],width);
    path(q.map(([x,y])=>[x,y-width*.28]),null,palette[2],width*.28);
  };
  const box=(x,y,z,l,w,h,colors=oak)=>{
    const left=x-l/2,right=x+l/2,back=y-w/2,front=y+w/2;
    const end=b>0?right:left,side=a>0?front:back;
    path([P(end,back,z),P(end,front,z),P(end,front,z+h),P(end,back,z+h)],colors[0]);
    path([P(left,side,z),P(right,side,z),P(right,side,z+h),P(left,side,z+h)],colors[1]);
    path([P(left,back,z+h),P(right,back,z+h),P(right,front,z+h),P(left,front,z+h)],colors[2]);
  };
  const pennon=(x,y,z)=>{
    beam([x,y,z],[x,y,z+13],1.1);
    const [s,v]=P(x,y,z+13),f=Math.cos(t*4+u.id)*1.25;
    path([[s,v],[s+6,v+f-1],[s+12,v+f],[s+9,v+f+2],[s+12,v+f+5],[s+5,v+f+4],[s,v+6]],dye[1],dye[0]);
    path([[s,v],[s+6,v+f-1],[s+12,v+f]],null,'#f0ce87',1);
    dot([s+4,v+2+f],1,'#ffdb97');
  };
  const crew=(x,y,factor=1)=>{
    c.save();c.translate(...P(x,y,0));c.scale(factor*flip,factor);
    const sway=Math.abs(step)*.7,work=u.workingUntil>t?Math.sin(t*9):attack;
    for(const sign of [-1,1])path([[0,-6],[sign*(2+step*2),-1]],null,'#342b27',2.6);
    c.translate(0,-sway);
    path([[-3,-12],[3,-12],[4,-4],[-4,-4]],dye[1]);
    path([[-3,-11],[2,-11],[2,-8],[-3,-8]],iron[1]);
    path([[-3,-7],[3,-7]],null,'#daa253',1);
    dot([0,-14],3,'#be875d');dot([0,-15.5],3.5,iron[0],2.8);
    dot([.3,-16],2.7,type==='engineers'?'#cb974a':iron[2],1.8);
    path([[-3,-10],[1,-7],[5+work*2,-10+work*3]],null,iron[0],2.3);
    if(type==='siege_escort'){
      path([[-5,-11],[1,-11],[1,-5],[-2,-2],[-5,-5]],dye[1],'#cfa969',1);
      dot([-2,-8],1.5,'#dab579');
      path([[5,-7],[5+attack*9,-21+attack*8]],null,iron[2],1.5);
    }
    if(type==='engineers'){
      const x=4+work*6;
      path([[5,-7],[x,-17+work*4]],null,'#714329',1.6);
      path([[x-3,-17+work*4],[x+3,-17+work*4]],null,iron[0],3);
    }
    c.restore();
  };
  c.save();c.translate(p.x,p.y);c.scale(scale,scale);c.lineJoin='round';c.lineCap='round';
  const foot=type==='engineers'||type==='siege_escort';
  dot([1,1],foot?6:19,'#15202650',foot?2.6:7);
  if(foot)crew(0,0,1.2);
  else if(type==='ladders'){
    crew(-7,0);crew(7,0);
    const pitch=deploy*1.04+.12;
    const span=(n,y)=>P(n*Math.cos(pitch),y,12+n*Math.sin(pitch)+deploy*9);
    for(const y of [-3,3]){const line=[span(-16,y),span(18,y)];path(line,null,oak[0],2.5);path(line,null,oak[2],1);}
    for(let n=-14;n<18;n+=4)path([span(n,-3),span(n,3)],null,'#e1b16b',1.4);
  }else{
    function wheels(y){
      for(const x of [-10,10]){
        const q=P(x,y,5),w=Math.max(.9,Math.abs(a)*5);
        dot(q,w+1.1,'#291e19',6);dot(q,w,'#c0884b',5);dot(q,w*.73,'#483323',3.65);
        for(let i=0;i<6;i++){
          const phi=i*tau/6+phase;
          path([q,[q[0]+w*.8*Math.cos(phi),q[1]+4*Math.sin(phi)]],null,'#bd8d56',.95);
        }
        dot(q,1.4,'#bbb39a');
      }
    }
    crew(-17,-flip*6,.86);wheels(-flip*9);
    box(0,0,5,29,16,3);
    if(type==='supply_wagon'){
      for(let i=0;i<3;i++)box(0,0,8+i*2,27,16,2);
      for(let i=-1;i<2;i++)box(i*8,0,13,7,11,6,i?oak:dye);
      for(const x of [-10,10])beam([x,-8,14],[x,0,24],1.3);
      for(const y of [-1,1])path([P(-14,0,24),P(13,0,24),P(13,y*9,15),P(-14,y*9,15)],y*flip>0?'#d2b991':'#f8e2b7');
      for(const x of [-10,0,10])beam([x,0,24],[x,flip*9,15],1,dye);
      pennon(-12,-6,20);
    }else if(type==='mantlet'){
      for(let i=-4;i<=4;i++)box(8-deploy*3,i*3,8,3,3,14+deploy*8,i===0?dye:oak);
      for(const z of [11,19])beam([11-deploy*3,-13,z],[11-deploy*3,13,z],2,iron);
      for(const y of [-7,7])beam([-11,y,7],[5,y,20],2.5);
    }else if(type==='siege_tower'){
      const top=37+deploy*7;
      for(const y of [-8,8])for(const x of [-11,11])beam([x,y,8],[x*.72,y,top],2.7);
      for(let i=0;i<3;i++){
        const h=(top-8)/3,z=8+i*h;
        box(0,0,z,25-i*2,17,2);
        for(let j=0;j<3;j++)box(10-i,0,z+2+j*h/4,2,16,h/4);
        beam([-11+i,flip*8,z],[9-i,flip*8,z+h],2);
        beam([10-i,flip*8,z],[-10+i,flip*8,z+h],2);
      }
      box(0,0,top,24,19,3);
      for(let x=-10;x<=10;x+=5)box(x,flip*9,top+3,3,2,3);
      const end=12+deploy*17,h=top+17*(1-deploy);
      path([P(12,-8,top),P(12,8,top),P(end,8,h),P(end,-8,h)],'#ba814b');
      for(const y of [-8,8])beam([-7,y,top+5],[end,y,h],.6,iron);
      pennon(-10,-7,top+2);
    }else{
      for(const y of [-7,7])for(const x of [-10,10])beam([x,y,7],[x,y,19],2.5);
      for(const x of [-9,9])beam([x,0,22],[x+attack*5,0,12],1,iron);
      beam([-17+attack*7,0,12],[20+attack*7,0,12],4.7);
      box(21+attack*7,0,10,5,6,5,iron);
      for(const sign of [-1,1])for(let j=0;j<3;j++){
        const edge=(x,n)=>P(x,sign*n*3.5,26-n*2.7);
        path([edge(-16,j),edge(15,j),edge(15,j+1),edge(-16,j+1)],j===1?dye[1]:sign*flip===1?'#6a4834':'#bf8350');
      }
      for(const x of [-12,11])beam([x,0,26],[x,flip*10.5,18],1.8,iron);
      pennon(-10,0,25);
    }
    wheels(flip*9);crew(-15,flip*9,.85);
  }
  if(u.hp<u.maxHp*.65){
    for(let i=0;i<3;i++)path([[i*4-6,-14],[i*4-8,-10],[i*4-6,-8]],null,'#3d241c',1.2);
    if(u.hp<u.maxHp*.28)for(let i=0;i<4;i++){
      const z=(t*1.4+i*.25)%1;dot([4+Math.sin(i+z*4)*3,-15-z*23],2+z*4,'rgba(55,47,42,'+(.74-z*.64)+')');
    }
  }
  c.restore();
}
export function trainPortrait(canvas,type,team){
  const c=canvas.getContext('2d'),size=type==='siege_tower'?1.32:['engineers','siege_escort'].includes(type)?3.2:1.82;
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();c.translate(canvas.width/2,canvas.height*.84);c.scale(size,size);
  drawTrain(c,{type,id:0,hp:1,maxHp:1},team,{x:0,y:0},0,false,true);c.restore();
}
export function drawCamp(c,b,g,p){
  const team=g.teams[b.team],rise=b.progress??1;
  c.save();c.translate(p.x,p.y);
  c.fillStyle='#342a23a0';c.beginPath();c.ellipse(0,0,40,16,0,0,tau);c.fill();
  for(const [x,y,h] of [[-17,-6,25],[14,-3,32],[-6,9,22]]){
    c.save();c.translate(x,y);
    for(let i=0;i<6;i++){
      const a=i*tau/6,v=a+tau/6;
      c.beginPath();c.moveTo(0,-h*rise);c.lineTo(Math.cos(a)*17,Math.sin(a)*7);c.lineTo(Math.cos(v)*17,Math.sin(v)*7);
      c.fillStyle=['#cdb48a',team.color,'#f4dfb7','#ae9470',team.dark,'#f5e4c2'][i];c.fill();c.strokeStyle='#362c24';c.stroke();
    }
    c.fillStyle='#302324';c.beginPath();c.moveTo(-3,6);c.lineTo(-4,-12*rise);c.lineTo(5,6);c.fill();c.restore();
  }
  c.fillStyle=team.color;c.fillRect(-22,-43,44,3);c.fillStyle='#fae3a9';c.fillRect(-22,-43,44*b.hp/b.maxHp,2);
  c.fillStyle='#451f14';c.fillRect(23,5,8,3);
  for(let i=0;i<4;i++){
    c.fillStyle=i%2?'#fdaf38':'#ffdc81';c.fillRect(24+i*1.7,6,1.8,-6-Math.sin(g.time*10+i)*3);
  }
  c.restore();
}
export function drawTimberFall(c,p,f){
  const progress=1-f.life/f.maxLife;
  c.save();c.translate(p.x,p.y);c.globalAlpha*=Math.min(1,f.life*2);
  for(let i=0;i<13;i++){
    const x=Math.cos(i*2.4)*(7+progress*27),y=Math.sin(i*2.4)*progress*14;
    c.save();c.translate(x,y-14*(1-progress)-Math.sin(progress*Math.PI)*(i%4)*6);c.rotate(i+progress*5);
    c.fillStyle=i%3===0?'#584335':'#ab7b48';c.fillRect(-5,-1,10,2.8);c.restore();
  }
  c.restore();
}

// Presentation of the authoritative timer. Later replay snapshots need no
// separate crew clock, animation states or extra entities.
export function crewActivity(u,now,progress){
  const packed=u.trebuchetState==='packed';
  const folding=u.trebuchetState==='takingDown';
  const height=packed?0:folding?1-progress:progress;
  const working=!packed&&progress<1;
  const age=u.attackVisual?now-u.attackVisual.at:Infinity;
  const firing=!working&&!packed&&age>=0&&age<.64;
  const recovery=!packed&&!working&&!firing&&u.cooldown>0&&age>=.64&&age<12;
  const reload=recovery?Math.min(1,Math.max(0,1-u.cooldown/(u.attackVisual.cycle||7.5))):1;
  const beat=working?progress*(folding?6:11):recovery?reload*8:0;
  const recoil=firing?Math.sin(Math.PI*age/.64):0;
  return {height,working,folding,packed,firing,recovery,reload,beat,recoil};
}

export function drawEngineCrew(c,u,team,p,time,moving,progress,lowDetail){
  const job=crewActivity(u,time,progress);
  const advance=job.height;
  const color=team.color||'#bfbc97',dark=team.dark||'#26374c';
  const angle=Math.round((Math.atan2(u.facingY??0,u.facingX??1)+Math.PI/4)*8/tau)*tau/8;
  const across=Math.abs(Math.cos(angle));
  const span=19+across*9+advance*5;
  c.save();c.translate(p.x,p.y);c.lineJoin='round';c.lineCap='round';
  function line(x,y,a,b,w,col){
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function oval(x,y,w,h,col){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=col;c.fill();
  }
  if(advance>.04){
    // Heraldry is furled as the team packs up.
    const x=span-2,h=9+advance*27,y=3-h,wave=Math.sin(time*4+u.id);
    line(x,2,x,y,1.8,'#462f22');line(x-.5,1,x-.5,y,.6,'#c0945a');
    oval(x,y-1,1.4,1.6,'#f1c56d');
    if(advance>.3){
      const w=12*advance;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+w*.6,y+wave);c.lineTo(x+w,y+wave-.9);
      c.lineTo(x+w*.72,y+wave+3.1);c.lineTo(x+w,y+wave+6.8);c.lineTo(x,y+6);
      c.closePath();c.fillStyle=color;c.fill();c.strokeStyle=dark;c.lineWidth=.7;c.stroke();
      line(x,y+.8,x+w*.74,y+wave+1,.8,'#f2d399');oval(x+w*.36,y+3,.94,1.18,'#fff3cd');
    }
  }
  for(const sign of [-1,1]){
    const beat=job.beat*tau+sign*1.73;
    const reach=job.working||job.recovery?.5+.5*Math.sin(beat):0;
    const walk=moving?Math.sin((u.phase||0)*1.3+sign)*2.7:0;
    const pace=(job.working?Math.sin(beat*.22)*4:job.recovery?Math.cos(job.reload*tau)*4:0);
    const drift=Math.cos(angle)*Math.sin(angle)*6*sign;
    const x=sign*(span+pace+job.recoil*4),y=6+drift;
    const crouch=reach*(job.working?5:3)+job.recoil*3;
    oval(x,y+.5,7,2.4,'rgba(20,20,18,.39)');
    c.save();c.translate(x,y);c.scale(-sign,1);
    for(const side of [-1,1]){
      const ankle=side*(3+walk);
      line(side*1.7,-9+crouch*.55,ankle,-1,3.1,'#242127');
      line(ankle,-.8,ankle+1.5,-.8,2,'#473126');
    }
    c.translate(reach*2-job.recoil*2,crouch-Math.abs(walk)*.43);
    oval(0,-11,4.6,6.7,dark);
    oval(.3,-11,3.9,5.7,color);
    line(-3,-9,3.1,-9.5,1.5,'#704029');oval(.8,-9.5,1,1,'#f5c279');
    oval(1,-17,2.8,3.4,'#ca8756');
    oval(.6,-19,3.9,3.1,'#313237');
    oval(.5,-19.8,3.1,2.3,'#909fa1');
    line(-3.6,-18.1,4.3,-18.6,1.3,'#cda460');
    line(-.5,-21.4,1.4,-20.7,.9,'#ecf3dc');
    const hand=6+reach*2.2-job.recoil*3,grip=-12+reach*3.5-job.recoil*4;
    line(-2,-14,1,-10,3.5,'#3b3631');line(1,-10,hand,grip,2.7,'#604630');
    oval(-2,-14.1,2.4,2.3,'#808885');oval(hand,grip,1.7,1.8,'#d7a271');
    if(job.recovery&&sign<0){
      oval(hand,grip-2,3.8,3.5,'#41454a');oval(hand-1,grip-3,2.1,1.6,'#a39881');
    }else if(job.working){
      const endX=hand+reach*5-2,endY=grip-9+reach*6;
      line(hand,grip,endX,endY,1.6,'#996441');
      line(endX-2.3,endY+1,endX+2.3,endY-1,2.9,'#33343c');
      line(endX-2.3,endY+.3,endX+2.3,endY-1.7,.89,'#c8c8ac');
    }
    c.restore();
    if(!lowDetail&&job.recoil>0){
      for(let i=0;i<4;i++){
        c.globalAlpha=job.recoil*.28;
        oval(sign*(span*.6+4*i+job.recoil*4),3-i*job.recoil,3+i,2+i,'#dfc498');
      }
      c.globalAlpha=1;
    }
  }
  c.restore();
  return job;
}
