(function(root){
  'use strict';
  const tau=Math.PI*2, ink='#201c22', gold='#ffcf77', ivory='#fff7df';
  const battle=()=>root.AcornBattle;
  function disk(c,x,y,r,color,edge,width=1){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  }
  function panel(c,x,y,w,h,color='#211d23ed',edge='#ffda9459'){
    c.beginPath();c.roundRect(x,y,w,h,Math.min(7,h*.2));c.fillStyle=color;c.fill();
    c.lineWidth=1;c.strokeStyle=edge;c.stroke();
  }
  function text(c,s,x,y,size,color=ivory,align='left',max=1000,face='700 DM,Arial'){
    c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
    c.font=face.replace(' ', ' '+size+'px ')+',sans-serif';c.fillText(s,x,y,max);
  }
  function line(c,x,y,u,v,color,width){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function balloon(c,x,y,r,color){
    c.save();c.translate(x,y);c.scale(r,r*1.16);
    if(color){
      const gloss=c.createRadialGradient(-.38,-.45,.06,0,0,1.2);
      gloss.addColorStop(0,ivory);gloss.addColorStop(.28,color);gloss.addColorStop(.62,color);gloss.addColorStop(1,'#36162b');
      disk(c,0,0,1,gloss,ivory,.09);
      disk(c,-.36,-.45,.15,'#ffffffdf');
      c.fillStyle=color;c.fillRect(-.16,.98,.32,.23);
    }else disk(c,0,0,1,'#ffffff0c','#ffffff50',.12);
    c.restore();
  }
  function arrow(c,x,y,r,angle,color,edge){
    c.save();c.translate(x,y);c.rotate(angle);c.beginPath();
    c.moveTo(0,-r*1.45);c.lineTo(r,r);c.lineTo(0,r*.55);c.lineTo(-r,r);c.closePath();
    c.fillStyle=color;c.fill();c.lineWidth=Math.max(1,r*.24);c.strokeStyle=edge;c.stroke();c.restore();
  }
  function ramp(c,p,mini){
    c.save();c.translate(p.x,p.z);if(p.axis==='z')c.rotate(Math.PI/2);
    const l=p.halfLength,w=p.halfWidth,d=p.ramp;
    c.fillStyle=mini?'#786853':'#784732';c.fillRect(-l,-w,l*2,w*2);
    c.fillStyle=mini?'#ad9069':'#db9f60';c.fillRect(-l+d,-w+.25,2*(l-d),2*w-.5);
    if(!mini){
      for(let x=-l+d;x<=l-d;x+=2)line(c,x,-w+.25,x,w-.25,'#97533188',.13);
      for(let side of [-1,1]){
        c.save();c.scale(side,1);
        const shade=c.createLinearGradient(l-d,0,l,0);
        shade.addColorStop(0,'#fac983');shade.addColorStop(1,'#ab6441');
        c.fillStyle=shade;c.fillRect(l-d,-w+.25,d,2*w-.5);
        for(let n=1;n<=3;n++){
          const x=l-d*n/4;
          for(let sign of [-1,1])line(c,x-.8,0,x+1,sign*w*.54,'#fff1c2',.36);
        }
        c.restore();
      }
    }
    c.restore();
  }
  // Rotate the whole arena with the chase camera. The white arrow marks the watched kart.
  function radar(c,st,r,x,y,radius,back){
    const B=battle(),scale=(radius-6)/B.radius,angle=r.yaw+(back?Math.PI:0);
    disk(c,x,y,radius,'#201b22de',gold,1.5);
    c.save();c.translate(x,y);c.rotate(angle);c.scale(-scale,-scale);
    for(const p of B.platforms)ramp(c,p,true);
    for(const o of B.obstacles)disk(c,o.x,o.z,o.r,'#bba790');
    const dot=2/scale;
    for(const p of st.pickups)if(p.cooldown<=0)disk(c,p.x,p.z,dot*.73,'#6ff9ff');
    for(const a of st.racers)if(a.balloons&&a!==r)disk(c,a.x,a.z,dot*1.6,a.color,ink,.9/scale);
    c.restore();
    const px=x+scale*(-Math.cos(angle)*r.x+Math.sin(angle)*r.z);
    const py=y-scale*(Math.sin(angle)*r.x+Math.cos(angle)*r.z);
    arrow(c,px,py,5.6,back?Math.PI:0,r.color,ivory);
  }
  function draw(c,st,seat,w,h,opt={}){
    const B=battle(),me=st.racers[seat],r=st.racers[B.spectator(st,seat)]||me;
    const alive=st.racers.filter(a=>a.balloons>0).length;
    const small=opt.multi||w<570||h<420,pad=small?10:20,slot=small?144:190,bar=small?42:56;
    const rr=Math.max(24,Math.min(small?40:67,w*.12,h*.16));
    c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
    if(me.invulnerable>0&&me.balloons){
      c.strokeStyle='#ff7859aa';c.lineWidth=6;c.strokeRect(0,0,w,h);
    }
    panel(c,pad,pad,slot,bar);
    const size=small?6:8;
    for(let i=0;i<3;i++)balloon(c,pad+size*(2+2.45*i),pad+bar*.48,size,i<me.balloons?me.color:null);
    const tx=pad+size*8.5;
    text(c,(opt.multi?'P'+(opt.localIndex+1)+'  ':'')+me.name,tx,pad+bar*.32,small?12:15,ivory,'left',slot-size*8.5-7);
    text(c,alive+' LEFT   '+me.hits+' POPS',tx,pad+bar*.7,small?9:11,gold,'left',slot-size*8.5-6);
    const iy=pad+bar+5;
    if(me.balloons){
      const ready=me.item>=0,ih=small?29:37;
      panel(c,pad,iy,slot,ih,ready?'#623123ee':'#201c22dd',ready?gold:'#ffffff36');
      disk(c,pad+ih*.53,iy+ih*.5,ih*.31,ready?gold:'#78eff4');
      text(c,ready?(opt.touch?'!':opt.keyItem||'!'):'?',pad+ih*.53,iy+ih*.52,ih*.4,ink,'center',ih*.5);
      text(c,ready?B.items[me.item]:'Find a pickup',pad+ih,iy+ih*.53,small?12:15,ready?ivory:'#adfaff','left',slot-ih-7);
    }else{
      panel(c,pad,iy,slot,small?35:44);
      text(c,'ELIMINATED',pad+9,iy+(small?10:13),small?10:12,gold);
      text(c,'Watching '+r.name,pad+9,iy+(small?24:30),small?11:14,ivory,'left',slot-16);
    }
    radar(c,st,r,w-pad-rr,opt.touch?Math.min(h*.5,56+rr):h-pad-rr,rr,opt.lookBack);
    let title='',sub='';
    if(st.done){
      title=st.winner===seat?'VICTORY':st.winner<0?'DRAW':'BATTLE OVER';
      sub=st.winner>=0?st.racers[st.winner].name+' wins the arena':'No balloons remain';
    }else if(st.countdown>0||st.time<.72){
      title=st.countdown>0?String(Math.ceil(st.countdown)):'GO!';
      sub='Be the last driver with a balloon';
    }
    if(title){
      c.shadowColor=ink;c.shadowBlur=9;
      text(c,title,w/2,h*.43,Math.min(86,h*.14),ivory,'center',w*.76,'900 Rally,Impact');
      text(c,sub,w/2,h*.54,small?13:19,gold,'center',w*.85);
    }else{
      const pop=st.pops.slice().reverse().find(p=>p.seat===seat||p.owner===seat);
      if(pop){
        const own=pop.seat===seat;
        c.shadowColor=ink;c.shadowBlur=6;
        text(c,own?(me.balloons?'Balloon lost!':'Knocked out!'):(st.racers[pop.seat].balloons?'Pop!':'Knockout!'),
          w*.5,h*.29,small?21:34,own?'#ffd7c2':gold,'center',w*.54,'900 Rally,Impact');
      }
    }
    if(opt.multi){c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(0,0,w,h);}
    c.restore();
  }
  function board(c,st,w,h){
    c.save();c.fillStyle=ink;c.fillRect(0,0,w,h);
    text(c,'BALLOON BATTLE',w/2,h*.1,Math.min(26,h*.083),gold,'center',w*.9,'900 Rally,Impact');
    const racers=battle().standings(st),row=Math.min(44,h*.8/racers.length);
    racers.forEach((r,i)=>{
      const y=h*.18+(i+.5)*row;
      text(c,r.name,w*.1,y,row*.47,r.balloons?ivory:'#b4a9a5','left',w*.37);
      for(let j=0;j<3;j++)balloon(c,w*.53+j*row*.5,y,row*.16,j<r.balloons?r.color:null);
      text(c,r.hits+' pops',w*.9,y,row*.39,gold,'right',w*.2);
    });
    c.restore();
  }

  // Software fallback uses an overhead camera so walls and deck entrances remain
  // readable even on devices with no WebGL. Cache the stationary stonework and sand.
  function arenaFloor(){
    const B=battle(),R=B.radius,tile=document.createElement('canvas');
    tile.width=tile.height=1536;
    const c=tile.getContext('2d'),s=tile.width/(2*(R+19));
    c.translate(tile.width/2,tile.height/2);c.scale(s,s);
    disk(c,0,0,R+18,'#995840','#efbc78',1);
    for(let i=0;i<5;i++)disk(c,0,0,R+16-i*3,'#634435','#cc8d53',.75);
    disk(c,0,0,R,'#deb275','#ffda8c',1);
    for(let i=0;i<2300;i++){
      const t=i*2.39996,d=Math.sqrt((i%461)/461)*R;
      disk(c,d*Math.cos(t),d*Math.sin(t),.05+i%5*.042,i%2?'#96573738':'#fff0a83d');
    }
    for(const d of [12,13,59]){
      c.beginPath();c.arc(0,0,d,0,tau);c.strokeStyle='#faf0c083';c.lineWidth=.24;c.stroke();
    }
    for(let i=0;i<36;i++){
      c.save();c.rotate(i*tau/36);
      c.fillStyle='#e7b375';c.fillRect(-.72,R,1.44,17);
      c.fillStyle=i%2?'#a23337':'#176c76';c.fillRect(-2.4,R+.1,4.8,1.4);
      c.restore();
    }
    for(const p of B.platforms)ramp(c,p,false);
    for(const o of B.obstacles){
      disk(c,o.x+1,o.z-1,o.r+.2,'#5a302977');
      disk(c,o.x,o.z,o.r,'#ad6c45','#633c30',.18);
      disk(c,o.x,o.z,o.r*.79,'#edbf85','#ffe0a5',.22);
      disk(c,o.x,o.z,o.r*.43,'#bc7246',gold,.1);
    }
    return tile;
  }
  function kart(c,a,time,watch){
    c.save();c.translate(a.x,a.z);c.rotate(-a.yaw);
    disk(c,.22,-.24,1.45,'#552d2466');
    if(watch||a.invulnerable>0)disk(c,0,0,1.72,'#ffffff12',a.invulnerable>0?'#a8ffff':ivory,.15);
    c.fillStyle=ink;
    for(const side of [-1,1])for(const end of [-1,1])c.fillRect(.93*side-.27,end*.82-.47,.54,.94);
    c.fillStyle=a.color;c.fillRect(-.84,-1.24,1.68,2.58);
    c.fillStyle=ivory;c.fillRect(-.61,.94,1.22,.23);
    disk(c,0,-.18,.7,a.color,ink,.15);
    line(c,-.53,.06,.53,.06,ink,.33);
    for(let j=0;j<a.balloons;j++){
      const x=(j-(a.balloons-1)*.5)*1.3+.13*Math.sin(time*4+a.seat+j);
      const z=-2.14-.48*(j%2)-Math.abs(a.v)*.014;
      line(c,0,-1,x,z,ink,.075);balloon(c,x,z,.56,a.color);
    }
    c.restore();
  }
  class CanvasWorld{
    constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.floor=arenaFloor();}
    render(st,seat,rect,k,back){
      const c=this.ctx,B=battle(),r=st.racers[B.spectator(st,seat)],R=B.radius;
      const {w,h}=rect,scale=Math.min(w/39,h/48),angle=r.yaw+(back?Math.PI:0);
      c.save();c.setTransform(k,0,0,k,k*rect.x,k*rect.y);c.beginPath();c.rect(0,0,w,h);c.clip();
      c.fillStyle='#704630';c.fillRect(0,0,w,h);
      c.translate(w/2,h*.69);c.rotate(angle);c.scale(-scale,-scale);c.translate(-r.x,-r.z);
      c.drawImage(this.floor,-R-19,-R-19,2*(R+19),2*(R+19));
      const fans=['#f0a046','#89c8b7','#ce514d','#f4d698','#85416d'];
      for(let i=0;i<144;i++){
        const a=(i+.5)*tau/144;
        for(let j=0;j<4;j++){
          const d=R+3+j*3+.43*Math.sin(4*st.time+i*.55+j);
          disk(c,d*Math.cos(a),d*Math.sin(a),.92,fans[(i+j*3)%5]);
        }
      }
      for(const p of st.pickups)if(p.cooldown<=0){
        c.save();c.translate(p.x,p.z);c.rotate(-angle);c.scale(-1,-1);
        c.rotate(Math.PI/4);c.fillStyle='#25bccf';c.fillRect(-1,-1,2,2);
        c.strokeStyle='#dcffff';c.lineWidth=.16;c.strokeRect(-1,-1,2,2);
        c.rotate(-Math.PI/4);text(c,'?',0,0,1.6,ink,'center');c.restore();
      }
      for(const p of st.shots){
        const tint=st.racers[p.owner]?.color||gold;
        line(c,p.x,p.z,p.x-2*Math.sin(p.yaw),p.z-2*Math.cos(p.yaw),tint,.38);
        disk(c,p.x,p.z,.52,ivory,tint,.22);
      }
      for(const a of st.racers)if(a.balloons)kart(c,a,st.time,a===r);
      for(const p of st.pops)for(let i=0;i<10;i++){
        const d=1+5*p.age;
        disk(c,p.x+Math.cos(i*tau/10)*d,p.z+Math.sin(i*tau/10)*d,.23,p.color);
      }
      c.restore();
    }
    dispose(){this.floor=null;}
  }
  root.AcornBattleHUD={draw,board,CanvasWorld};
})(typeof globalThis==='object'?globalThis:this);
