import {location as keepLocation} from './wings.js';
import {armory,floorOf,ranks,SUNBREAK,suitFor} from './forsaken.js';
import { icon, weaponIcon } from './icons.js';
import { WEAPONS, weaponStats, attachments, RUNES, CHARMS } from './loadouts.js';

const byId=id=>document.getElementById(id);
import {objectiveLabel} from './objectives.js';
import {perfectWindow} from './equipment.js';
import {abilities} from './career.js';
import {tintOf} from './strokes.js';
import {attackerTeam,barrier,defender} from './siege.js';
const teams=['Gold','Crimson'];
import {inLava,lavaHeight,spectate} from './caldera.js';
import {strains,powers} from './outbreak.js';
const names={lava:'The Floor Is Lava',dom:'Domination',relic:'Capture the Relic',last:'Last Warrior',duel:'Gladiator Duel',infected:'Infected',race:'Parkour Race',siege:'Siege',zombies:'Rise of the Fallen',team:'Team Deathmatch',ffa:'Deathmatch',hill:'King of the Hill',gun:'Gun Game'};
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
const counter={
  champion:'Flank the shield',minotaur:'Dodge the charge',king:'Leave the fault line',
  pharaoh:'Evade the sandstorm',queen:'Watch the ceiling',hydra:'Break both altar seals',
  bone:'Break the armor',sickle:'Beware the surviving twin',specter:'Beware the surviving twin',
  underworld:'Keep clear of fissures',legion:'Flank the formation',
  dragon:'Strike after the fire fades',death:'Jump the expanding ring'
};
const siteLetter=c=>'ABC'[c.crystal];
const underAttack=(c,time)=>c.hp>0&&c.hp<c.maxHp&&time-c.lastHit<2.5;

// Outside the local radar, preserve bearing. Stagger sites on the same
// bearing so letters never stack on the north marker or one another.
function crystalPins(ctx,match,me,yaw,scale){
  const pins=[];
  for(const c of match.crystals){
    if(!c.hp)continue;
    const x=c.x-me.x,z=c.z-me.z,d=Math.hypot(x,z)||.01;
    let r=Math.max(34,Math.min(94,d*scale));
    const clear=n=>pins.every(p=>Math.hypot(p.x-x*n/d,p.z-z*n/d)>=29);
    if(!clear(r))r=[94,64,34].find(clear)??r;
    const pin={x:x*r/d,z:z*r/d};
    pins.push(pin);
    const hot=underAttack(c,match.time);
    ctx.save();ctx.translate(pin.x,pin.z);ctx.rotate(-yaw);
    ctx.fillStyle=hot?'#a32b37':'#051828';
    ctx.strokeStyle=hot?'#ffaf79':gold;ctx.lineWidth=3;
    circle(ctx,0,0,13);ctx.fill();ctx.stroke();
    if(hot){
      ctx.globalAlpha=.65+.35*Math.sin(match.time*7);
      circle(ctx,0,0,18);ctx.stroke();ctx.globalAlpha=1;
    }
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 20px sans-serif';
    ctx.fillText(siteLetter(c),0,7);ctx.restore();
  }
}

// Paint the sea or the contour lines beyond the walls on the same chart.
// This margin stays outside the bright, surveyed rectangle on every map.
function margin(ctx,id,h){
  const water=id==='harbor',r=h+27;
  const grad=ctx.createRadialGradient(0,0,h,0,0,r+9);
  grad.addColorStop(0,water?'#0e6479':'#273447');
  grad.addColorStop(1,water?'#07192f':'#0d1427');
  ctx.fillStyle=grad;
  ctx.fillRect(-r,-r,2*r,2*r);
  ctx.lineWidth=.16;
  ctx.strokeStyle=water?'#65d3db42':'#e2b77921';
  for(let j=0;j<12;j++){
    ctx.beginPath();
    for(let k=0;k<=120;k++){
      const a=k*tau/120;
      const d=h+j*2.5+1.06*Math.sin(9*a+.21*j)+1.63*Math.cos(6*a+.29*j);
      ctx.lineTo(d*Math.cos(a),d*Math.sin(a));
    }
    ctx.closePath();ctx.stroke();
  }
  if(!water)return;
  for(let i=0;i<490;i++){
    const x=r*Math.sin(37.5*i),z=r*Math.cos(21.78*i);
    if(Math.max(Math.abs(x),Math.abs(z))<h+1)continue;
    ctx.fillStyle=i%4?'#c3ffff26':'#8bfbff56';
    ctx.fillRect(x,z,.64+.83*(1+Math.sin(i)),.16);
  }
  for(let k=0;k<4;k++){
    ctx.save();
    ctx.rotate(k*Math.PI/2);
    for(const x of [-h*.68,h*.62]){
      ctx.save();
      ctx.translate(x,-h-7.3);
      ctx.rotate(x<0?Math.PI+.15:-.13);
      ctx.beginPath();
      ctx.moveTo(-9,0);ctx.lineTo(-6,-1.9);ctx.lineTo(4,-1.9);
      ctx.lineTo(9,0);ctx.lineTo(4,1.9);ctx.lineTo(-6,1.9);ctx.closePath();
      ctx.fillStyle='#152437';ctx.strokeStyle='#bd9961';ctx.lineWidth=.33;
      ctx.fill();ctx.stroke();
      ctx.fillStyle='#867056';
      for(let j=-5;j<=5;j++)ctx.fillRect(j,-2.88,.19,5.76);
      ctx.fillStyle='#d7bf8c';ctx.fillRect(-1.25,-2.7,2.38,5.4);
      ctx.fillStyle='#7e3741';
      for(const a of [-2,0,2])ctx.fillRect(-1.24,a-.39,2.36,.78);
      ctx.restore();
    }
    ctx.restore();
  }
}

// Split-screen seats share a plan. On the caldera, refresh it when the
// flood covers another tread or the outer bridges break.
const plans=new WeakMap();
function plan(match,floor){
  const key=match.map.keep?match.map.keep.floors[floor]:match;
  const tide=match.mode==='lava'?lavaHeight(match):null;
  const stage=tide===null?0:Math.floor(tide/.3)*2+Number(!!match.bridgesDown);
  const cached=plans.get(key);
  if(cached?.stage===stage)return cached;
  const solids=match.map.keep?match.blocks.filter(b=>b.floor===floor):
    tide===null?match.blocks:match.blocks.filter(b=>b.h>tide);
  const h=match.map.size/2, canvas=document.createElement('canvas'),gates=[];
  canvas.width=canvas.height=(match.map.size+54)*8;
  const ctx=canvas.getContext('2d');
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.scale(8,8);
  margin(ctx,match.map.id,h);
  ctx.fillStyle=({harbor:'#123c51',forge:'#42303c',caldera:'#813421',gardens:'#233f3f',
    frost:'#254362',oracle:'#353550',greenwood:'#163e34'})[match.map.id]||'#29394c';
  ctx.fillRect(-h,-h,h*2,h*2);
  ctx.lineWidth=.22;
  ctx.strokeStyle='#c2e9ea19';
  ctx.beginPath();
  for(let i=-h;i<=h;i+=6) {
    ctx.moveTo(-h,i);ctx.lineTo(h,i);
    ctx.moveTo(i,-h);ctx.lineTo(i,h);
  }
  ctx.stroke();
  ctx.strokeStyle='#041224';ctx.lineWidth=1.33;
  ctx.strokeRect(-h,-h,h*2,h*2);
  ctx.strokeStyle='#fce0accc';ctx.lineWidth=.35;
  ctx.strokeRect(-h,-h,h*2,h*2);
  ctx.fillStyle='#a88a62';
  for(let i=-h;i<=h;i+=4)for(const dir of [-1,1]){
    ctx.fillRect(i-.42,dir*h-.38,.84,.76);
    ctx.fillRect(dir*h-.38,i-.42,.76,.84);
  }
  // Relief and highlights separate nearby ramps from tall cover.
  for(const b of solids){
    if(b.station!=null||b.destructible||b.disabled||b.kind==='lintel'||b.kind==='canopyRoof')continue;
    ctx.fillStyle='#04091882';
    ctx.fillRect(b.x-b.w/2+.4,b.z-b.d/2+.48,b.w,b.d);
  }
  for(const b of solids) {
    if(b.station!=null||b.destructible){gates.push(b);continue;}
    if(b.kind==='lintel'||b.kind==='canopyRoof')continue;
    if(b.disabled)continue;
    const x=b.x-b.w/2,z=b.z-b.d/2;
    if(b.kind==='tree'){
      circle(ctx,b.x,b.z,b.w/2);ctx.fillStyle='#72b785';ctx.fill();continue;
    }
    ctx.fillStyle=b.kind==='bridge'?'#e3bc76':b.base>1.9?'#ad9178b8':b.h>1.6?'#cdb795':'#967b62';
    ctx.fillRect(x,z,b.w,b.d);
    ctx.strokeStyle='#4d3c3599';ctx.lineWidth=.18;
    ctx.strokeRect(x,z,b.w,b.d);
    if(b.w>.6&&b.d>.6){
      ctx.fillStyle='#ffdfaa9c';ctx.fillRect(x,z,b.w,.22);ctx.fillRect(x,z,.19,b.d);
    }
  }
  const result={canvas,gates,stage};
  plans.set(key,result);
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
  ctx.fillStyle='rgba(9,19,39,.89)';
  ctx.fill();
  ctx.clip();
  const scale=5.65;
  ctx.save();
  ctx.rotate(yaw);
  ctx.scale(scale,scale);
  const floor=floorOf(me.y);
  const {canvas,gates}=plan(match,floor);
  ctx.drawImage(canvas,canvas.width/2+(me.x-25)*8,canvas.height/2+(me.z-25)*8,400,400,-25,-25,50,50);
  ctx.translate(-me.x,-me.z);
  for(const b of gates)if(!b.disabled){
    ctx.fillStyle=b.destructible?'#ffab33':b.h>1.6?'#bbbaaa9c':'#a6b7b477';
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
  ctx.save();
  for(let i=0;i<32;i++){
    ctx.fillStyle=i%4?'#f1ce7ca8':'#ffdf85';
    ctx.fillRect(i%4?-1:-2,-137,i%4?2:4,i%4?5:9);
    ctx.rotate(tau/32);
  }
  ctx.restore();
  for(const item of match.drops||[]){
    if(item.owner!==me.id)continue;
    const dx=item.x-me.x,dz=item.z-me.z,k=Math.min(scale,124/(Math.hypot(dx,dz)||1));
    ctx.save();ctx.translate(dx*k,dz*k);ctx.rotate(Math.PI/4-yaw);
    ctx.fillStyle='#ffe697';ctx.fillRect(-6,-6,12,12);
    ctx.fillStyle='#362518';ctx.fillRect(-3,-3,6,6);ctx.restore();
  }
  // Keep a last sighting fixed in world space. Sound conveys a bearing only.
  const hearing=me.active&&me.ability==='echo'?22:me.perk==='explorer'?16:11;
  const now=match.time;
  for(const p of match.actors()){
    if(p.id===me.id)continue;
    if(!p.hp&&!p.downed){memory.delete(p.id);continue;}
    const dx=p.x-me.x,dz=p.z-me.z,d=Math.max(.01,Math.hypot(dx,dz));
    const hostile=match.isEnemy(me,p);
    const bearing=(-dx*Math.sin(yaw)-dz*Math.cos(yaw))/d;
    const observed=hostile&&!p.veiled&&d<24&&bearing>(me.aim?.87:.74)&&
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
  if(match.crystals)crystalPins(ctx,match,me,yaw,scale);
  const goal=match.crystals?null:match.goal(me);
  const markers=match.mode==='zombies'?map.stations.filter((s,i)=>s.type==='chest'?match.zstate.chest===i:!match.zstate.open.includes(i)):goal?[goal]:[];
  if(map.keep){
    for(const s of map.keep.shafts)if(match.zstate.open.includes(s.station)){
      if(s.floor===floor)markers.push({...s,pin:'▲'});
      if(s.floor+1===floor)markers.push({...s,pin:'▼',floor});
    }
    if(floor===0)markers.push({...map.zone,floor,pin:'✦'});
  }
  for(const p of markers){
    if(map.keep&&p.floor!==floor)continue;
    const x=(p.x-me.x)*scale,z=(p.z-me.z)*scale,clip=Math.max(1,Math.hypot(x,z)/116);
    if(p.type&&clip>1&&!p.label&&!p.pin)continue;
    ctx.save();ctx.translate(x/clip,z/clip);ctx.rotate(-yaw);
    ctx.fillStyle=p.pin==='A'?teal:p.pin==='H'?'#b7edff':gold;
    ctx.font='bold 18px sans-serif';ctx.textAlign='center';ctx.fillText(p.pin||(p.type==='rack'?'W':p.label?'◆':p.type?p.type[0].toUpperCase():'◆'),0,6);ctx.restore();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(0,-18);ctx.lineTo(13,14);ctx.lineTo(0,8);ctx.lineTo(-13,14);ctx.closePath();
  ctx.strokeStyle='#051626';ctx.lineWidth=5;ctx.stroke();
  ctx.fillStyle='#65fdff';ctx.strokeStyle='#fffadb';ctx.lineWidth=2;
  ctx.fill();ctx.stroke();
  ctx.save();
  ctx.translate(121*Math.sin(yaw),-121*Math.cos(yaw));
  ctx.fillStyle='#0a1325';ctx.fillRect(-13,-14,26,28);
  ctx.fillStyle='#fff5d3';ctx.textAlign='center';ctx.font='bold 21px Arial';ctx.fillText('N',0,8);
  ctx.restore();
  ctx.restore();
}

export class HUD {
  constructor(root=byId('screen')) {
    this.hud=root;
    this.memory=new Map();
    for(const id of ['attachments','statusLine','prompt','energy','identity','radar','aScore','bScore','clock','target','hill','feed','reticle','hit',
      'hurt','bearing','reward','life','hp','protection','weapon','notice']) this[id]=root.querySelector('[data-part='+id+']');
    this.ctx=this.radar.getContext('2d');
    this.modeName=root.querySelector('[data-part=modeName]');
    this.fort=root.querySelector('[data-part=fort]');
    this.amount=root.querySelector('[data-part=damage]');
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
    this.arc=0;
    this.reward.classList.remove('streak-call');
    this.current=-1;
    label(this.modeName,match.crystals?'Crystal Siege':names[match.mode]);
    this.fort.replaceChildren();label(this.amount,'');
    this.fort.classList.remove('breached');
    this.hill.classList.remove('alert','boss-life');
    this.hud.classList.remove('wail','death-rite');
    this.hill.style.color='';
    this.lastLife=0;
    if(match.crystals){
      for(const c of match.crystals){
        const badge=document.createElement('span');
        badge.title=siteLetter(c)+' · '+c.name;
        this.fort.append(badge);
      }
    }
    this.hit.style.opacity=this.hurt.style.opacity=this.bearing.style.opacity=0;
    this.reward.hidden=this.notice.hidden=true;
    this.hill.hidden=match.mode!=='hill'&&!objectiveLabel(match,me);
    this.weapon.classList.toggle('locked',match.mode==='gun'||match.mode==='race'||match.restriction>=0);
    this.weapon.title=match.mode==='gun' ? 'Advance with each elimination' :
      match.mode==='lava'?'Switch stone / club (Q)':'Switch equipment (Q)';
    label(this.target,(match.teamMode ? 'First to ' : 'Goal ')+match.limit);
    this.aScore.title=match.crystals?teams[me.team]:match.teamMode ? 'Your team' : 'Your eliminations';
    this.bScore.title=match.crystals?teams[1-me.team]:match.teamMode ? 'Opposing team' : 'Top rival';
    this.round=match.state.round;
    this.update(match,me,me,3,0);
  }
  event(e,match,me) {
    const self=e.by===me.id;
    const by=match.actor(e.by)??{id:e.by,name:'Fallen',team:1,x:e.x,z:e.z};
    const target=match.actor(e.target)??{id:e.target,name:'Fallen',team:1};
    if(e.type==='shot' && self) this.recoil=.21;
    if(self&&(e.type==='hit'||e.type==='impact'&&e.damage)){
      const c=tintOf(e.weapon,e.by);
      this.amount.style.color=e.headshot?'#ffdc75':c?'#'+c.toString(16).padStart(6,'0'):'#fff';
      label(this.amount,match.mode==='lava'?(e.weapon===2?'Shove':'Nudge'):e.type==='impact'&&!e.hp?(match.crystals?'Shattered':'Breach'):e.damage);
      this.amountTime=.56;
    }
    if(e.type==='spawn' && self) {
      this.killer='';
      this.damage=0;
      this.scan=0;
    }
    if(e.target===me.id&&(e.type==='hit'||e.type==='impact')){
      this.sourceAngle=Math.atan2(by.x-me.x,me.z-by.z);
      this.arc=.68;
      this.bearing.style.color=match.mode!=='lava'&&(e.type==='hit'||e.broken)?'#ff3c2b':'#67eaff';
      this.bearing.style.setProperty('--weight',Math.min(1,.48+(e.damage||0)/155));
    }
    if(e.type==='hit') {
      if(self) {
        this.marker=.22;
        this.hit.style.color=e.headshot ? gold : '#fff';
      }
      if(e.target===me.id&&e.damage>0) {
        this.damage=.78;
        this.sourceAngle=Math.atan2(by.x-me.x,me.z-by.z);
      }
    }
    if(e.type!=='kill') return;
    if(e.target===me.id) this.killer=e.lava?'Lava':by.name;
    if(self&&e.target!==me.id) {
      this.marker=.38;
      this.hit.style.color=red;
      this.prize=1.9;
      const tag=e.headshot ? 'Headshot' : 'Eliminated';
      const streak=e.streak>1 ? '  ·  '+e.streak+' streak' : '';
      const progress=match.mode==='gun' && !match.over ? '  ·  '+WEAPONS[me.weapon].name : streak;
      this.reward.classList.toggle('streak-call',!!e.announce);
      label(this.reward,e.announce?e.announce+'  ·  '+target.name:tag+'  '+target.name+progress);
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
    glyph.innerHTML=e.lava?'<svg viewBox="0 0 24 24"><path d="M9 6 3 19h18L15 6m-6 5 3-2 3 2m-3-6V2M6 5 4 3m14 2 2-2"/></svg>':icon(weaponIcon(e.weapon));
    glyph.title=e.lava?'Lava':WEAPONS[e.weapon]?.name||'Attack';
    if(e.headshot){glyph.className='headshot';glyph.title+=' · Headshot';}
    if(e.lava&&e.by===e.target)row.append(glyph,actor(target));
    else row.append(actor(by),glyph,actor(target));
    if(self || e.target===me.id) row.className='personal';
    row.dataset.expires=match.time+4.5;
    this.feed.prepend(row);
    if(this.feed.children.length>4) this.feed.lastElementChild.remove();
  }
  update(match,me,look,countdown,dt) {
    const swap=match.crystals&&match.state.intermission>0;
    if(match.crystals&&this.round!==match.state.round){
      this.round=match.state.round;
      this.memory.clear();this.feed.replaceChildren();
      this.damage=this.marker=this.prize=this.recoil=this.scan=0;
      this.killer='';
    }
    const sec=Math.max(0,Math.ceil(match.remaining));
    label(this.clock,String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'));
    if(this.amountTime>0){
      this.amountTime=Math.max(0,this.amountTime-dt);
      this.amount.style.opacity=Math.min(1,this.amountTime*5);
      this.amount.style.transform='translateY('+Math.round(this.amountTime*49-28)+'px)';
    }
    if(match.crystals){
      let recent;
      for(const c of match.crystals){
        const badge=this.fort.children[c.crystal], hot=underAttack(c,match.time);
        label(badge,siteLetter(c)+' '+(c.hp?Math.ceil(100*c.hp/c.maxHp)+'%':'×'));
        badge.classList.toggle('hot',hot);
        badge.classList.toggle('down',!c.hp);
        if((hot||!c.hp&&match.time-c.lastHit<2.5)&&(!recent||c.lastHit>recent.lastHit))recent=c;
      }
      this.hill.classList.toggle('alert',!!recent&&!swap);
      label(this.hill,swap?'Switching sides':recent?siteLetter(recent)+(recent.hp?' under attack':' shattered'):objectiveLabel(match,me));
    }else if(match.gates){
      label(this.fort,match.gates.map(g=>{
        const b=barrier(g);
        return g.name+' '+(b?(b===g.door?'door ':'wall ')+Math.ceil(100*b.hp/b.maxHp)+'%'+
          (b===g.door&&g.wall.hp?' + wall':''):'breached');
      }).join('   ·   '));
      this.fort.classList.toggle('breached',match.gates.some(g=>!barrier(g)));
    }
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
    else if(!match.crystals&&!match.zstate)label(this.hill,objectiveLabel(match,me));
    const s=match.zstate;
    if(s){
      label(this.aScore,me.kills);label(this.bScore,s.remaining);
      label(this.clock,'W '+s.wave);label(this.target,s.pause?'Next '+Math.ceil(s.pause):'Left');
      const defense=s.variant==='siege'&&s.objective==='Protect central temple';
      const life=s.bossMax&&s.bossHp?Math.ceil(100*s.bossHp/s.bossMax):0;
      const detail=[defense?'Defend':s.objective,life?life+'%':'',
        s.variant==='siege'?'Temple '+Math.ceil(s.temple/10)+'%':'',s.curse].filter(Boolean);
      if(life&&!this.lastLife){
        const kind=match.zombies.find(z=>z.boss&&z.hp)?.kind;
        this.hill.dataset.counter=counter[kind]||'Prepare for battle';
      }
      this.hill.classList.toggle('boss-life',life>0);
      if(life&&life!==this.lastLife)this.hill.style.setProperty('--life',life+'%');
      this.lastLife=life;
      this.hud.classList.toggle('wail',s.hazards.some(f=>f.kind==='wail'&&f.owner===me.id));
      this.hud.classList.toggle('death-rite',s.boss==='The God of Death'&&life<=50&&life>0);
      if(s.boss&&s.objective!==s.boss)detail.unshift(s.boss);
      label(this.hill,detail.join(' · '));
    }else if(match.mode==='race'){
      label(this.aScore,me.captures);label(this.bScore,Math.max(...match.players.map(p=>p.captures)));
      label(this.target,'Gates');
    }else if(match.crystals)label(this.target,'R'+match.state.round+' / 3');
    else if(['infected','siege'].includes(match.mode))label(this.target,match.mode==='infected'?'Alive':'Temple');
    this.notice.classList.toggle('spectate',match.mode==='lava'&&!me.hp);
    if(match.mode==='lava'){
      label(this.target,'Alive');
      if(!match.teamMode){label(this.aScore,match.scores[0]+match.scores[1]);label(this.bScore,match.players.length);}
    }
    this.hud.classList.toggle('scorched',match.mode==='lava'&&me.hp>0&&inLava(match,me));
    this.hud.classList.toggle('last-light',match.mode==='infected'&&match.scores[0]===1);
    const powerName=match.mode==='infected'&&me.team?strains[me.strain]+' · '+powers[me.strain]:abilities[me.ability]?.[0];
    const info=[match.mode==='infected'&&me.team&&me.shield?'Use · Change mutation':'',match.map.keep?keepLocation(me):'',s?me.obols+' obols':'',me.relic,me.blessings?.join(' + '),
      match.mode==='lava'?(me.weapon===2?'Club · Strong shove':'Stone · Light push'):
      powerName?powerName+(me.active>0?' active':me.abilityTime>0?' '+Math.ceil(me.abilityTime)+'s':' ready'):''];
    label(this.statusLine,info.filter(Boolean).join('  ·  '));
    const [early,late]=me.weapon===24?[.8,me.active&&me.ability==='focus'?1.21:.96]:perfectWindow(me);
    const spec=match.map.keep?armory.get(me.weapon):weaponStats(me.kit,me.weapon);
    const ready=spec.speed?me.charge>=early&&me.charge<=late:me.charge>=Math.min(.74,.28+spec.cooldown*.35);
    let recovery='',nearest=Infinity;
    for(const item of match.drops||[]){
      if(item.owner!==me.id)continue;
      const dx=item.x-me.x,dz=item.z-me.z,d=Math.hypot(dx,dz,item.y-me.y);
      if(d>=nearest)continue;
      nearest=d;
      const angle=Math.atan2(-dx,-dz)-look.yaw;
      const direction=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(angle*4/Math.PI)%8+8)%8];
      recovery=direction+' '+(item.weapon===22?'Axe':WEAPONS[item.weapon].name)+' · '+Math.round(d)+' m';
    }
    const actionHint=me.pickup?'Recovered · '+WEAPONS[me.pickupWeapon].name:me.windup?'Throw':
      me.charge?(me.weapon===24&&me.charge>1.45?'Fatigue · release':spec.speed?ready?'Perfect · release':
        me.weapon===24?'Drawing':me.weapon===22?'Throw':'Focus':
        ready?me.weapon===26?'Throw':'Heavy · release':'Windup'):
      me.weapon===25&&me.reload<1?(me.reload<.55?'Cocking':'Loading bolt'):
      me.weapon===24&&me.reload<1?'Nocking':recovery;
    this.reticle.style.color=ready?gold:me.charge?'#83e2fc':'';
    const shop=match.map.keep&&me.prompt?.includes('Use ·');
    this.prompt.classList.toggle('rack',!!shop);
    this.prompt.classList.toggle('short',!!shop&&me.prompt.includes('Need '));
    const action=this.hud.classList.contains('controller')||matchMedia('(pointer:coarse)').matches?'Use':'R';
    const hint=me.prompt?.replace('Use ·',action+' ·').replace('Hold Use',this.hud.classList.contains('controller')?'Hold Use':
      matchMedia('(pointer:coarse)').matches?'Hold Use':'Hold R');
    const upstairs=match.mode==='siege'&&defender(match,me)&&me.hp&&countdown<=0&&!swap&&
      match.garrison?.some(s=>s.y>0&&Math.abs(me.y-s.y)<.2&&Math.hypot(me.x-s.x,me.z-s.z)<3.5);
    label(this.prompt,(shop&&me.reward?me.reward+'\n'+hint:hint)||me.reward||(me.reviveProgress?'Reviving '+Math.floor(me.reviveProgress*100)+'%':
      match.time-me.parried<.65?'Parry':me.guard?'Guard':me.perfect?'Perfect release':actionHint?actionHint:me.slide?'Sliding':
      upstairs?'Drop through the opening into the sanctum':''));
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
    const effect=me.shield>0?'Protected':hot&&cold?'Chilled · Burning':hot?'Burning':cold?'Chilled':'';
    label(this.protection,match.map.keep?(effect||suitFor(me.armor).name)+' · '+me.maxHp+' max HP':
      effect||(me.streak>1?me.streak+' streak':''));
    this.protection.style.color=me.shield>0 ? '' : hot ? '#ffac64' : cold ? '#82d9ff' : '';
    if(this.current!==me.weapon || this.kit!==me.kit) {
      this.kit=me.kit;
      const {rune,charm}=attachments(me.kit,me.weapon);
      const badges=[rune&&RUNES[rune],charm&&CHARMS[charm]].filter(Boolean);
      this.attachments.innerHTML=badges.map(item=>'<i style="color:'+item.color+'">'+icon(item.icon)+'</i>').join('');
      const gear=match.map.keep?armory.get(me.weapon):WEAPONS[me.weapon];
      this.weapon.setAttribute('aria-label',[gear.name,...badges.map(a=>a.name)].join(', '));
      this.current=me.weapon;
      this.gearIcon.innerHTML=icon(match.map.keep&&me.weapon===SUNBREAK?'dawnMaul':weaponIcon(me.weapon));
      label(this.gearName,gear.name+(gear.tier?' · '+ranks[gear.tier]:''));
    }
    if(me.weapon===22){
      label(this.gearName,spec.name+' · '+(me.axes??2)+'/2');
      if(this.gearIcon.children.length!==2)this.gearIcon.innerHTML=icon('throwingAxe').repeat(2);
      for(let i=0;i<2;i++){
        const axe=this.gearIcon.children[i];
        axe.style.width='50%';axe.style.opacity=i<me.axes?'1':'.22';
      }
    }
    const power=me.weapon===24||me.weapon===25?me.reload??1:
      me.weapon===22&&!me.axes||me.weapon===26&&!me.javelin||me.weapon===29&&!me.boomerang||me.weapon===30&&!me.hook?
      0:Math.max(0,1-me.cooldown/spec.cooldown);
    this.cooldown.style.transform='scaleX('+power+')';
    this.weapon.classList.toggle('charging',power<1);

    this.prize=Math.max(0,this.prize-dt);
    this.marker=Math.max(0,this.marker-dt);
    this.damage=Math.max(0,this.damage-dt);
    this.recoil=Math.max(0,this.recoil-dt);
    this.reward.hidden=!this.prize || !me.hp;
    if(this.prize) this.reward.style.opacity=Math.min(1,this.prize*4);
    this.hit.style.opacity=Math.min(1,this.marker*8);
    this.hurt.style.opacity=Math.min(1,this.damage*1.3+(low ? .34 : 0));
    this.arc=Math.max(0,this.arc-dt);
    this.bearing.style.opacity=Math.min(1,this.arc*3.5)*(this.profile?.direction??1);
    if(this.arc) this.bearing.style.transform='translate(-50%,-50%) rotate('+(this.sourceAngle+look.yaw)+'rad)';
    this.hud.classList.toggle('focused',!!look.aim);
    const gap=(look.aim ? 4 : 7)+this.recoil*34+me.speed*.37;
    this.reticle.style.setProperty('--gap',gap.toFixed(1)+'px');
    this.notice.hidden=!(swap || countdown>0 || !me.hp);
    this.reticle.hidden=!this.notice.hidden;
    if(swap){
      const attacking=attackerTeam(match);
      const winner=match.crystals.some(c=>c.hp)?1-attacking:attacking;
      label(this.title,teams[winner]+' wins round '+match.state.round);
      label(this.subtitle,teams[me.team]+' · '+(me.team===attacking?'Defend':'Attack')+
        ' next · '+Math.ceil(match.state.intermission)+'s');
    }else if(countdown>0) {
      label(this.title,Math.ceil(countdown));
      label(this.subtitle,match.crystals?
        teams[me.team]+(defender(match,me)?' · Keep one crystal intact':' · Destroy crystals A, B and C'):
        match.map.keep?'A Armor · W Weapons · H Hammer · ◆ Gates':match.gates?defender(match,me)?'Defend · Hold Use inside to raise walls':'Break a door · Capture the temple':names[match.mode]);
    } else if(!me.hp) {
      label(this.title,match.mode==='lava'?'Watching '+spectate(match,me).name:me.downed?'Down · '+Math.ceil(me.downed)+'s':s?'Return next wave':match.mode==='last'?'Out this round':
        match.mode==='siege'?'Respawn · '+(Math.max(1,Math.ceil(me.respawn*10-1e-6))/10).toFixed(1)+'s':'Return in '+Math.max(1,Math.ceil(me.respawn)));
      label(this.subtitle,match.mode==='lava'?'One life · '+(match.scores[0]+match.scores[1])+' left':match.mode==='infected'?'Use to change · '+strains[me.strain]+' / '+powers[me.strain]:me.downed?'Crawl to an ally · Use to call for help':this.killer ? 'Eliminated by '+this.killer : 'Returning to the arena');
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
    root.classList.toggle('siege',!!m.gates);
    root.classList.toggle('crystals',!!m.crystals);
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
      const item=new HUD(el);item.profile=this.profile;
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
      label(this.board.children[1],m.crystals?'Round '+m.state.round+' · Gold '+m.scores[0]+' – '+m.scores[1]+' Crimson':names[m.mode]);
      label(this.board.lastChild,m.players.map(p=>p.name+'     '+p.kills+' / '+p.deaths).join('\n'));
    }
  }
}
