/* Quarantine chambers use the ordinary enemy director and safe checkpoints.
   Subwaves never advance the floor's chamber counter or repeat mission spawns. */
(() => {
  'use strict';
  const inside=(r,p,pad=0)=>p.x>=r.x+pad&&p.x<r.x+r.w-pad&&p.y>=r.y+pad&&p.y<r.y+r.h-pad;

  // Close every walkable tile immediately outside the room, including corners
  // and wide, irregular junctions. Leave the underlying survey geometry intact.
  function shutters(lab,r){
    const t=lab.tile,x=r.x/t,y=r.y/t,right=x+r.w/t,bottom=y+r.h/t,tiles=[];
    function add(cx,cy,vertical){
      const i=cy*lab.cols+cx;
      if(lab.cells[i])tiles.push({i,cx,cy,vertical});
    }
    for(let cx=x-1;cx<=right;cx++){add(cx,y-1,false);add(cx,bottom,false);}
    for(let cy=y;cy<bottom;cy++){add(x-1,cy,true);add(right,cy,true);}
    return tiles;
  }
  function prepare(lab){
    if(lab.intro||lab.generation===1)return;
    const eligible=lab.rooms.filter(r=>r.ambush&&r!==lab.bossRoom&&r.w>=320&&r.h>=288);
    for(let n=0;n<Math.min(eligible.length,lab.horror?2:1);n++){
      const room=eligible[((lab.seed>>>0)+n)%eligible.length];
      room.shutters=shutters(lab,room);
      room.rounds=lab.horror?3:2;
    }
  }
  function rally(g){
    const lab=g.map.lab,r=lab.lockdown.room,crew=g.players?.length?g.players:[g.player];
    const anchor=crew.find(p=>p.hp>0&&inside(r,p,15))||r.center;
    for(const p of crew){
      const rad=p.bodyR||p.r||11;
      if(inside(r,p,rad)&&!Labyrinth.blocked(lab,p.x,p.y,rad))continue;
      // Bring a separated or downed partner through the seal, preserving HP.
      let best=Infinity,target=anchor;
      for(let y=r.y+20;y<r.y+r.h-16;y+=16)for(let x=r.x+20;x<r.x+r.w-16;x+=16){
        const d=Math.abs(Math.hypot(x-anchor.x,y-anchor.y)-34);
        if(d>=best||Labyrinth.blocked(lab,x,y,rad))continue;
        best=d;target={x,y};
      }
      p.x=target.x;p.y=target.y;p.dashTime=0;
      g.fx?.(p.x,p.y,'#ff8763',12);
    }
  }
  function next(g){
    const m=g.map,s=m.lab.lockdown;
    s.round++;
    // Escalate the pack size and pace without removing the live population cap.
    m.waveSize=Math.ceil(s.base*(.68+.23*(s.round-1)));
    m.waveQueued=0;m.packIndex=0;m.packDelay=s.round===1?.55:1.65;
    m.packSize=s.pack+2+s.round;
    g.toast?.('LOCKDOWN  /  '+s.room.name+'  /  Wave '+s.round+' of '+s.room.rounds);
    g.sound('gate');
  }
  function start(g,r){
    if(!r.rounds)return false;
    const m=g.map,lab=m.lab;
    lab.lockdown={room:r,round:0,base:m.waveSize,pack:m.packSize,limit:m.liveLimit,
      blocked:new Set(r.shutters.map(t=>t.i))};
    m.liveLimit=Math.min(m.crew?56:48,m.liveLimit+5);
    lab.nav.clear();rally(g);next(g);return true;
  }
  function finishWave(g){
    const m=g.map,lab=m.lab,s=lab.lockdown;
    if(!s)return true;
    if(s.round<s.room.rounds){next(g);return false;}
    m.packSize=s.pack;m.liveLimit=s.limit;
    lab.lockdown=null;lab.nav.clear();
    return true;
  }
  function status(s,count){
    return 'SEALED  /  Wave '+s.round+'/'+s.room.rounds+'  /  '+count+' left';
  }
  function draw(c,lab,time){
    const pulse=.65+.35*Math.sin(time*4);
    c.save();
    for(const r of lab.rooms){
      if(!r.rounds||r.state==='clear')continue;
      const closed=lab.lockdown?.room===r;
      for(const t of r.shutters){
        c.save();c.translate((t.cx+.5)*lab.tile,(t.cy+.5)*lab.tile);
        if(t.vertical)c.rotate(Math.PI/2);
        if(closed){
          c.fillStyle='#171521';c.fillRect(-16,-16,32,32);
          c.fillStyle='#56333e';c.fillRect(-15,-13,30,26);
          c.fillStyle='#271b2a';c.fillRect(-14,-8,28,16);
          c.fillStyle='#eab4a3';c.fillRect(-6,-3,12,10);
          c.strokeStyle='#eab4a3';c.lineWidth=2;c.strokeRect(-3,-8,6,7);
        }
        c.globalAlpha=pulse;
        for(const side of [-1,1]){
          c.fillStyle=closed?'#ff445c':'#ffad59';
          for(let i=-16;i<16;i+=8)c.fillRect(i,side*12,6,3);
          c.fillStyle=closed?'#ffdfb1':'#ffce78';c.fillRect(-16,side*15,32,1);
        }
        c.restore();
      }
      if(!closed){
        c.font='bold 12px monospace';c.textAlign='center';
        c.fillStyle='#170f19';c.fillRect(r.center.x-82,r.y+22,164,20);
        c.fillStyle='#ffbe76';c.fillText('LOCKDOWN / '+r.rounds+' WAVES',r.center.x,r.y+36);
      }
    }
    c.restore();
  }
  window.Lockdown={prepare,start,rally,finishWave,status,inside,draw};
})();
