import { icon, weaponIcon } from './icons.js';
import { WEAPONS, weaponStats, attachments, RUNES, CHARMS } from './loadouts.js';

const byId=id=>document.getElementById(id);
import {objectiveLabel} from './objectives.js';
import {perfectWindow} from './equipment.js';
import {abilities} from './career.js';
const names={dom:'Domination',relic:'Capture the Relic',last:'Last Warrior',duel:'Gladiator Duel',infected:'Infected',race:'Parkour Race',siege:'Siege',zombies:'Rise of the Fallen',team:'Team Deathmatch',ffa:'Deathmatch',hill:'King of the Hill',gun:'Gun Game'};
const teal='#63efde',red='#ff7562',gold='#f4ca7c';
const tau=Math.PI*2;
function label(el,value) {
  if (el.textContent!==String(value)) el.textContent=value;
}
function circle(ctx,x,y,r) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,tau);
}
function zoneColor(match,me) {
  return match.zoneTeam<0 ? gold : match.zoneTeam===me.team ? teal : red;
}

// Bake the fixed plan once per match. All split-screen seats share it, while
// open gates and barricades still follow the live simulation.
const plans=new WeakMap();
function plan(match){
  if(plans.has(match))return plans.get(match);
  const h=match.map.size/2, canvas=document.createElement('canvas'),gates=[];
  canvas.width=canvas.height=(match.map.size+2)*8;
  const ctx=canvas.getContext('2d');
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.scale(8,8);
  ctx.fillStyle='#65898943';
  ctx.fillRect(-h,-h,h*2,h*2);
  ctx.lineWidth=.22;
  ctx.strokeStyle='#c2e9ea19';
  ctx.beginPath();
  for(let i=-h;i<=h;i+=6) {
    ctx.moveTo(-h,i);ctx.lineTo(h,i);
    ctx.moveTo(i,-h);ctx.lineTo(i,h);
  }
  ctx.stroke();
  ctx.strokeStyle='#f6e2ac88';
  ctx.strokeRect(-h,-h,h*2,h*2);
  for(const b of match.blocks) {
    if(b.station!=null){gates.push(b);continue;}
    if(b.disabled)continue;
    ctx.fillStyle=b.h>1.6 ? '#bbbaaa9c' : '#a6b7b477';
    ctx.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  }
  const result={canvas,gates};
  plans.set(match,result);
  return result;
}

// A player-centred radar. Rotate the whole plan into view space before
// drawing symbols, so the upper edge always points down the reticle.
function radar(ctx,match,me,yaw,memory) {
  const {map}=match;
  ctx.clearRect(0,0,280,280);
  ctx.save();
  ctx.translate(140,140);
  circle(ctx,0,0,137);
  ctx.fillStyle='rgba(7,18,22,.82)';
  ctx.fill();
  ctx.clip();
  const scale=5.65;
  ctx.save();
  ctx.rotate(yaw);
  ctx.scale(scale,scale);
  ctx.translate(-me.x,-me.z);
  const {canvas,gates}=plan(match),size=map.size+2;
  ctx.drawImage(canvas,-size/2,-size/2,size,size);
  for(const b of gates)if(!b.disabled){
    ctx.fillStyle=b.h>1.6 ? '#bbbaaa9c' : '#a6b7b477';
    ctx.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  }
  if(match.mode==='hill') {
    const {x,z}=map.zone;
    circle(ctx,x,z,match.zoneRadius);
    ctx.strokeStyle=zoneColor(match,me);
    ctx.fillStyle=ctx.strokeStyle+'44';
    ctx.lineWidth=.55;
    ctx.fill();ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle='#ffe6a822';
  ctx.beginPath();
  ctx.moveTo(0,0);ctx.arc(0,0,137,-2.27,-.87);ctx.fill();
  circle(ctx,0,0,79);
  ctx.lineWidth=1.6;
  ctx.strokeStyle='#f8e2b644';
  ctx.stroke();
  ctx.save();
  ctx.rotate(yaw);
  ctx.fillStyle='#ffedbf';
  ctx.fillRect(-2,-135,4,12);
  // Keep a last sighting fixed in world space. Sound conveys a bearing only.
  const hearing=me.active&&me.ability==='echo'?22:me.perk==='explorer'?16:11;
  const now=match.time;
  for(const p of match.actors()){
    if(p.id===me.id)continue;
    if(!p.hp&&!p.downed){memory.delete(p.id);continue;}
    const dx=p.x-me.x,dz=p.z-me.z,d=Math.max(.01,Math.hypot(dx,dz));
    const hostile=match.isEnemy(me,p);
    const bearing=(-dx*Math.sin(yaw)-dz*Math.cos(yaw))/d;
    const observed=hostile&&d<24&&bearing>(me.aim?.87:.74)&&
      Math.abs(Math.atan2(p.y-me.y,d)-me.pitch)<(me.aim?.45:.66)&&match.visible(me,p);
    if(!hostile||observed){
      memory.set(p.id,{x:p.x,y:p.y,z:p.z,hostile,at:now,down:p.downed});
    }else if(d<hearing&&p.noise>0){
      const a=Math.round(Math.atan2(dz,dx)*6/Math.PI)*Math.PI/6;
      ctx.beginPath();ctx.arc(0,0,119,a-.18,a+.18);
      ctx.strokeStyle='#ffbf76';ctx.lineWidth=5;ctx.stroke();
    }
  }
  for(const [id,p] of memory){
    const age=now-p.at;
    if(age>1.65||age<0){memory.delete(id);continue;}
    const dx=(p.x-me.x)*scale,dz=(p.z-me.z)*scale;
    const clip=Math.max(1,Math.hypot(dx,dz)/124);
    if(p.hostile&&clip>1)continue;
    ctx.save();ctx.translate(dx/clip,dz/clip);ctx.rotate(-yaw);
    ctx.globalAlpha=1-age/1.65;
    ctx.fillStyle=p.down?gold:p.hostile?red:teal;
    ctx.strokeStyle='#091618';ctx.lineWidth=2;
    if(p.hostile){ctx.save();ctx.rotate(Math.PI/4);ctx.fillRect(-6,-6,12,12);ctx.strokeRect(-6,-6,12,12);ctx.restore();}
    else if(p.down){ctx.fillRect(-10,-3,20,6);ctx.fillRect(-3,-10,6,20);}
    else {circle(ctx,0,0,8);ctx.fill();ctx.stroke();}
    if(Math.abs(p.y-me.y)>1.3){
      ctx.font='bold 19px sans-serif';ctx.fillText(p.y>me.y?'▲':'▼',-8,p.y>me.y?-10:25);
    }
    ctx.restore();
  }
  const goal=match.goal(me);
  const markers=match.mode==='zombies'?map.stations.filter((s,i)=>s.type==='chest'?match.zstate.chest===i:!match.zstate.open.includes(i)):goal?[goal]:[];
  for(const p of markers){
    const x=(p.x-me.x)*scale,z=(p.z-me.z)*scale,clip=Math.max(1,Math.hypot(x,z)/116);
    if(p.type&&clip>1)continue;
    ctx.save();ctx.translate(x/clip,z/clip);ctx.rotate(-yaw);ctx.fillStyle=gold;
    ctx.font='bold 18px sans-serif';ctx.textAlign='center';ctx.fillText(p.type?p.type[0].toUpperCase():'◆',0,6);ctx.restore();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(0,-16);ctx.lineTo(12,12);ctx.lineTo(0,8);ctx.lineTo(-12,12);ctx.closePath();
  ctx.fillStyle='#fff6d2';ctx.strokeStyle='#041b20';ctx.lineWidth=3;
  ctx.fill();ctx.stroke();
  ctx.restore();
}

export class HUD {
  constructor(root=byId('screen')) {
    this.hud=root;
    this.memory=new Map();
    for(const id of ['attachments','statusLine','prompt','energy','identity','radar','aScore','bScore','clock','target','hill','feed','reticle','hit',
      'hurt','bearing','reward','life','hp','protection','weapon','notice']) this[id]=root.querySelector('[data-part='+id+']');
    this.ctx=this.radar.getContext('2d');
    this.health=this.life.querySelector('b');
    this.gearName=this.weapon.querySelector('span');
    this.gearIcon=this.weapon.querySelector('i');
    this.cooldown=this.weapon.querySelector('b');
    this.title=this.notice.querySelector('strong');
    this.subtitle=this.notice.querySelector('span');
  }
  reset(match,me) {
    this.memory.clear();this.feed.replaceChildren();
    this.damage=this.marker=this.prize=this.recoil=this.scan=0;
    this.killer='';
    this.current=-1;
    this.hit.style.opacity=this.hurt.style.opacity=this.bearing.style.opacity=0;
    this.reward.hidden=this.notice.hidden=true;
    this.hill.hidden=match.mode!=='hill'&&!objectiveLabel(match,me);
    this.weapon.classList.toggle('locked',match.mode==='gun'||match.mode==='race'||match.restriction>=0);
    this.weapon.title=match.mode==='gun' ? 'Advance with each elimination' : 'Switch equipment (Q)';
    label(this.target,(match.teamMode ? 'First to ' : 'Goal ')+match.limit);
    this.aScore.title=match.teamMode ? 'Your team' : 'Your eliminations';
    this.bScore.title=match.teamMode ? 'Opposing team' : 'Top rival';
    this.update(match,me,me,3,0);
  }
  event(e,match,me) {
    const self=e.by===me.id;
    const by=match.actor(e.by)??{id:e.by,name:'Fallen',team:1,x:e.x,z:e.z};
    const target=match.actor(e.target)??{id:e.target,name:'Fallen',team:1};
    if(e.type==='shot' && self) this.recoil=.21;
    if(e.type==='spawn' && self) {
      this.killer='';
      this.damage=0;
      this.scan=0;
    }
    if(e.type==='hit') {
      if(self) {
        this.marker=.22;
        this.hit.style.color=e.headshot ? gold : '#fff';
      }
      if(e.target===me.id) {
        this.damage=.78;
        this.sourceAngle=Math.atan2(by.x-me.x,me.z-by.z);
      }
    }
    if(e.type!=='kill') return;
    if(e.target===me.id) this.killer=by.name;
    if(self) {
      this.marker=.38;
      this.hit.style.color=red;
      this.prize=1.9;
      const tag=e.headshot ? 'Headshot' : 'Eliminated';
      const streak=e.streak>1 ? '  ·  '+e.streak+' streak' : '';
      const progress=match.mode==='gun' && !match.over ? '  ·  '+WEAPONS[me.weapon].name : streak;
      label(this.reward,tag+'  '+target.name+progress);
    }
    if(match.mode==='zombies'&&!self&&e.target!==me.id)return;
    const row=document.createElement('div');
    const actor=p=>{
      const name=document.createElement('bdi');
      name.textContent=p.id===me.id ? 'You' : p.name;
      name.style.color=match.isEnemy(me,p) ? red : teal;
      return name;
    };
    const glyph=document.createElement('i');
    glyph.innerHTML=icon(weaponIcon(e.weapon));
    row.append(actor(by),glyph,actor(target));
    if(self || e.target===me.id) row.className='personal';
    row.dataset.expires=match.time+4.5;
    this.feed.prepend(row);
    if(this.feed.children.length>4) this.feed.lastElementChild.remove();
  }
  update(match,me,look,countdown,dt) {
    const sec=Math.max(0,Math.ceil(match.remaining));
    label(this.clock,Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'));
    this.clock.classList.toggle('urgent',sec<=30);
    if(match.teamMode) {
      label(this.aScore,match.scores[me.team]);
      label(this.bScore,match.scores[1-me.team]);
    } else {
      let rival=0;
      for(const p of match.players) if(p.id!==me.id) rival=Math.max(rival,p.kills);
      label(this.aScore,me.kills);label(this.bScore,rival);
    }
    if(match.mode==='hill') {
      const held=match.zoneTeam===me.team;
      const status=match.zoneContested ? 'Contested' : match.zoneTeam<0 ? 'Take the hill' :
        held ? 'Holding' : 'Enemy holds';
      const distance=Math.hypot(me.x-match.map.zone.x,me.z-match.map.zone.z);
      label(this.hill,status+(distance>match.zoneRadius ? '  ·  '+Math.round(distance)+' m' : ''));
      this.hill.style.color=zoneColor(match,me);
    }
    else label(this.hill,objectiveLabel(match,me));
    const s=match.zstate;
    if(s){
      label(this.aScore,me.kills);label(this.bScore,s.remaining);
      label(this.clock,'W '+s.wave);label(this.target,s.pause?'Next '+Math.ceil(s.pause):'Left');
      const detail=[s.objective,s.bossMax&&s.bossHp?Math.ceil(100*s.bossHp/s.bossMax)+'%':'',s.variant==='siege'?Math.ceil(s.temple/10)+'% temple':'',s.curse].filter(Boolean);
      label(this.hill,detail.join(' · '));
    }else if(match.mode==='race'){
      label(this.aScore,me.captures);label(this.bScore,Math.max(...match.players.map(p=>p.captures)));
      label(this.target,'Gates');
    }else if(['infected','siege'].includes(match.mode))label(this.target,match.mode==='infected'?'Alive':'Temple');
    const powerName=abilities[me.ability]?.[0];
    const info=[s?me.obols+' obols':'',me.relic,me.blessings?.join(' + '),
      powerName?powerName+(me.active>0?' active':me.abilityTime>0?' '+Math.ceil(me.abilityTime)+'s':' ready'):''];
    label(this.statusLine,info.filter(Boolean).join('  ·  '));
    const [early,late]=perfectWindow(me);
    const ready=me.charge>=early&&me.charge<=late;
    this.reticle.style.color=ready?gold:me.charge?'#83e2fc':'';
    label(this.prompt,me.reward||me.prompt||(me.reviveProgress?'Reviving '+Math.floor(me.reviveProgress*100)+'%':
      match.time-me.parried<.65?'Parry':me.guard?'Guard':me.perfect?'Perfect release':ready?'Release':me.charge?'Focus':me.slide?'Sliding':''));
    this.energy.style.transform='scaleX('+me.stamina/100+')';
    this.scan-=dt;
    if(this.scan<=0 && this.ctx) {
      radar(this.ctx,match,me,look.yaw,this.memory);
      this.scan=1/24;
    }
    while(this.feed.lastElementChild && Number(this.feed.lastElementChild.dataset.expires)<=match.time)
      this.feed.lastElementChild.remove();

    label(this.hp,me.hp);
    this.health.style.transform='scaleX('+me.hp/me.maxHp+')';
    const low=me.hp<=me.maxHp*.27;
    this.life.classList.toggle('low',low);
    const cold=me.chill>0 && me.hp>0, hot=me.burn>0 && me.hp>0;
    label(this.protection,me.shield>0 ? 'Protected' : hot && cold ? 'Chilled · Burning' :
      hot ? 'Burning' : cold ? 'Chilled' : me.streak>1 ? me.streak+' streak' : '');
    this.protection.style.color=me.shield>0 ? '' : hot ? '#ffac64' : cold ? '#82d9ff' : '';
    if(this.current!==me.weapon || this.kit!==me.kit) {
      this.kit=me.kit;
      const {rune,charm}=attachments(me.kit,me.weapon);
      const badges=[rune&&RUNES[rune],charm&&CHARMS[charm]].filter(Boolean);
      this.attachments.innerHTML=badges.map(item=>'<i style="color:'+item.color+'">'+icon(item.icon)+'</i>').join('');
      this.weapon.setAttribute('aria-label',[WEAPONS[me.weapon].name,...badges.map(a=>a.name)].join(', '));
      this.current=me.weapon;
      this.gearIcon.innerHTML=icon(weaponIcon(me.weapon));
      label(this.gearName,WEAPONS[me.weapon].name);
    }
    const power=Math.max(0,1-me.cooldown/weaponStats(me.kit,me.weapon).cooldown);
    this.cooldown.style.transform='scaleX('+power+')';
    this.weapon.classList.toggle('charging',me.cooldown>0);

    this.prize=Math.max(0,this.prize-dt);
    this.marker=Math.max(0,this.marker-dt);
    this.damage=Math.max(0,this.damage-dt);
    this.recoil=Math.max(0,this.recoil-dt);
    this.reward.hidden=!this.prize || !me.hp;
    if(this.prize) this.reward.style.opacity=Math.min(1,this.prize*4);
    this.hit.style.opacity=Math.min(1,this.marker*8);
    this.hurt.style.opacity=Math.min(1,this.damage*1.3+(low ? .34 : 0));
    this.bearing.style.opacity=Math.min(1,this.damage*3.5);
    if(this.damage) this.bearing.style.transform='translate(-50%,-50%) rotate('+(this.sourceAngle+look.yaw)+'rad)';
    this.hud.classList.toggle('focused',!!look.aim);
    const gap=(look.aim ? 4 : 7)+this.recoil*34+me.speed*.37;
    this.reticle.style.setProperty('--gap',gap.toFixed(1)+'px');
    this.notice.hidden=!(countdown>0 || !me.hp);
    this.reticle.hidden=!this.notice.hidden;
    if(countdown>0) {
      label(this.title,Math.ceil(countdown));
      label(this.subtitle,names[match.mode]);
    } else if(!me.hp) {
      label(this.title,me.downed?'Down · '+Math.ceil(me.downed)+'s':s?'Return next wave':match.mode==='last'?'Out this round':'Return in '+Math.max(1,Math.ceil(me.respawn)));
      label(this.subtitle,me.downed?'Crawl to an ally · Use to call for help':this.killer ? 'Eliminated by '+this.killer : 'Returning to the arena');
    }
  }
}

export class Views {
  reset(m,ids,layout,keyboard){
    const root=byId('hud'),screen=byId('screen');
    root.querySelectorAll('.extra').forEach(el=>el.remove());
    const split=ids.length>1;
    root.dataset.layout=split?ids.length>2?'quad':layout:'solo';
    root.classList.toggle('split',split);
    root.classList.toggle('undead',m.mode==='zombies');
    this.items=ids.map((id,i)=>{
      const el=i?screen.cloneNode(true):screen;
      if(i){
        el.classList.add('extra');
        el.removeAttribute('id');
        el.querySelector('#touch')?.remove();
        el.querySelector('#actions')?.remove();
        el.querySelectorAll('[id]').forEach(child=>child.removeAttribute('id'));
        root.append(el);
      }
      el.classList.toggle('controller',i>0||!keyboard);
      const item=new HUD(el);
      item.reset(m,m.players[id]);
      label(item.identity,split?'P'+(i+1)+'  ·  '+(i||!keyboard?'Pad '+(i+Number(!keyboard)):matchMedia('(pointer:coarse)').matches?'Touch':'Keys'):'');
      item.id=id;
      return item;
    });
    if(ids.length===3){
      const extra=document.createElement('div');extra.className='extra overview';
      extra.innerHTML='<strong>Stonefall</strong><span></span><div></div>';
      root.append(extra);this.board=extra;
    }else this.board=null;
  }
  event(e,m){for(const item of this.items)item.event(e,m,m.players[item.id]);}
  update(m,looks,countdown,dt){
    this.items.forEach((item,i)=>item.update(m,m.players[item.id],looks[i],countdown,dt));
    if(this.board){
      label(this.board.children[1],names[m.mode]);
      label(this.board.lastChild,m.players.map(p=>p.name+'     '+p.kills+' / '+p.deaths).join('\n'));
    }
  }
}
