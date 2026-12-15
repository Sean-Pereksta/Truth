import { icon } from './icons.js';
import { WEAPONS, weaponStats, attachments, RUNES, CHARMS } from './loadouts.js';

const byId=id=>document.getElementById(id);
const names={team:'Team Deathmatch',ffa:'Deathmatch',hill:'King of the Hill',gun:'Gun Game'};
const gear=['rock','sling','club','rock','sling','club'];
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

// A player-centred radar. Rotate the whole plan into view space before
// drawing symbols, so the upper edge always points down the reticle.
function radar(ctx,match,me,yaw) {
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
  const h=map.size/2;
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
  for(const b of map.blocks) {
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
  for(const p of match.players) {
    if(p.id===me.id || !p.hp) continue;
    const dx=(p.x-me.x)*scale, dz=(p.z-me.z)*scale;
    if(dx*dx+dz*dz>132*132) continue;
    const hostile=match.isEnemy(me,p);
    if(hostile && !match.visible(me,p)) continue;
    ctx.save();
    ctx.translate(dx,dz);
    ctx.fillStyle=hostile ? red : teal;
    ctx.strokeStyle='#091618';
    ctx.lineWidth=2.4;
    if(hostile) {
      ctx.rotate(Math.PI/4-yaw);
      ctx.fillRect(-7,-7,14,14);ctx.strokeRect(-7,-7,14,14);
    } else {
      circle(ctx,0,0,8);
      ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(0,-16);ctx.lineTo(12,12);ctx.lineTo(0,8);ctx.lineTo(-12,12);ctx.closePath();
  ctx.fillStyle='#fff6d2';ctx.strokeStyle='#041b20';ctx.lineWidth=3;
  ctx.fill();ctx.stroke();
  ctx.restore();
}

export class HUD {
  constructor() {
    for(const id of ['hud','radar','aScore','bScore','clock','target','hill','feed','reticle','hit',
      'hurt','bearing','reward','life','hp','protection','weapon','notice']) this[id]=byId(id);
    this.ctx=this.radar.getContext('2d');
    this.health=this.life.querySelector('b');
    this.gearName=this.weapon.querySelector('span');
    this.gearIcon=this.weapon.querySelector('i');
    this.cooldown=this.weapon.querySelector('b');
    this.title=this.notice.querySelector('strong');
    this.subtitle=this.notice.querySelector('span');
  }
  reset(match,me) {
    this.feed.replaceChildren();
    this.damage=this.marker=this.prize=this.recoil=this.scan=0;
    this.killer='';
    this.current=-1;
    this.hit.style.opacity=this.hurt.style.opacity=this.bearing.style.opacity=0;
    this.reward.hidden=this.notice.hidden=true;
    this.hill.hidden=match.mode!=='hill';
    this.weapon.classList.toggle('locked',match.mode==='gun');
    this.weapon.title=match.mode==='gun' ? 'Advance with each elimination' : 'Switch equipment (Q)';
    label(this.target,(match.teamMode ? 'First to ' : 'Goal ')+match.limit);
    this.aScore.title=match.teamMode ? 'Your team' : 'Your eliminations';
    this.bScore.title=match.teamMode ? 'Opposing team' : 'Top rival';
    this.update(match,me,me,3,0);
  }
  event(e,match,me) {
    const self=e.by===me.id;
    const by=match.players[e.by],target=match.players[e.target];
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
    const row=document.createElement('div');
    const actor=p=>{
      const name=document.createElement('bdi');
      name.textContent=p.id===me.id ? 'You' : p.name;
      name.style.color=match.isEnemy(me,p) ? red : teal;
      return name;
    };
    const glyph=document.createElement('i');
    glyph.innerHTML=icon(gear[e.weapon]);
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
    this.scan-=dt;
    if(this.scan<=0 && this.ctx) {
      radar(this.ctx,match,me,look.yaw);
      this.scan=1/24;
    }
    while(this.feed.lastElementChild && Number(this.feed.lastElementChild.dataset.expires)<=match.time)
      this.feed.lastElementChild.remove();

    label(this.hp,me.hp);
    this.health.style.transform='scaleX('+me.hp/100+')';
    this.life.classList.toggle('low',me.hp<=30);
    label(this.protection,me.shield>0 ? 'Protected' : me.streak>1 ? me.streak+' streak' : '');
    if(this.current!==me.weapon || this.kit!==me.kit) {
      this.kit=me.kit;
      const {rune,charm}=attachments(me.kit,me.weapon);
      const badges=[rune&&RUNES[rune],charm&&CHARMS[charm]].filter(Boolean);
      byId('attachments').innerHTML=badges.map(item=>'<i style="color:'+item.color+'">'+icon(item.icon)+'</i>').join('');
      this.weapon.setAttribute('aria-label',[WEAPONS[me.weapon].name,...badges.map(a=>a.name)].join(', '));
      this.current=me.weapon;
      this.gearIcon.innerHTML=icon(gear[me.weapon]);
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
    this.hurt.style.opacity=Math.min(1,this.damage*1.3+(me.hp<=30 ? .34 : 0));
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
      label(this.title,'Return in '+Math.max(1,Math.ceil(me.respawn)));
      label(this.subtitle,this.killer ? 'Eliminated by '+this.killer : 'Returning to the arena');
    }
  }
}
