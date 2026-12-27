// Full-body, depth-tested 3D poses baked offline. Animation depends exclusively
// on simulation time, motion and combat events, never on local frame rate.
import {levySheets} from './levy-sheets.js';
import {turnCell,actionCell} from './turn-art.js';
import {folkKit,folkFrame} from './folk-art.js';

const sets={
  engineers:'engineer1', siege_escort:'escort2',
  infantry:['blade0','blade1','blade2'], archer:['bow0','bow1','bow2'], cavalry:['knight0','knight1','knight2'],
  winter_guard:'guard2', gilded_crossbow:'crossbow2', dragonfire_acolyte:'pitch1', storm_rider:'knightstorm1',
  thorn_lancer:'knightrose2', dune_skirmisher:'dart1', ironborn_reaver:'axes1', vale_sentinel:'falcon2',
  dread_pike:'pike1', bridge_warden:'warden1', bear_mauler:'maul2', river_ranger:'river2',
  crannog_hunter:'reed1', hill_huntsman:'hill0', freefolk_berserker:'axe0', shield_bearer:'tower2',
  winter_pikeman:'winter2', thornwall_pikeman:'thorn2', lance_champion:'knightcrown0', giant:'club0',
  sharpshooter:'skiff1', stormbreaker:'thunder0', saltwind_axethrower:'throwaxe0', tollhouse_crossbow:'gate0',
  crannog_spearhand:'spear0', hornhill_halberdier:'glaive2', sun_horse_archer:'horsebow1'
};

// A champion's mount and harness belong to its house, including fallen units.
export function levyKit(u,sigil=u.sigil){
  if(folkKit(u.type))return u.type;
  if(u.type==='lance_champion'){
    if(sigil==='falcon')return 'knightfalcon2';
    if(sigil==='sun')return 'knightsun1';
  }
  const set=sets[u.type];
  if(!Array.isArray(set))return set;
  // Stable per soldier from birth through the final pose. Ponies have three
  // distinct coats, foot troops change helm, face, tabard and shield.
  return set[u.grade>=4||u.elite?2:((u.id||0)>>>0)%3];
}

const IDLE=0,BREATHE=1,LOOK=2,GUARD=3,BRACE=4,BLOCK=5,HIT=6,RECOVER=7,
      TIRED=8,CHEER=9,ORDER=10,LOWER=11,LOAD=12,SEAT=13,RAISE=14,
      MARCH=15,RUN=23,CUT=31,FALL=46;
const reloadFrames={lower:LOWER,span:LOAD,retrieve:LOAD,seat:SEAT,raise:RAISE};
const turn=Math.PI*2;
function swing(u,at,event){
  if(event?.action==='charge'||u.charging||u.spearState==='braced')return 2;
  if(event?.action==='swing')return 1;
  // Return a straight counter after a block. In close ranks favour a vertical
  // cut or a thrust. The same strike time drives anticipation and contact.
  if(u.hitVisual?.blocked&&at-u.hitVisual.at<.56)return 2;
  const cycle=Math.max(.3,event?.cycle||u.attackVisual?.cycle||.83);
  const sequence=(u.id||0)+Math.round(at/cycle);
  if(u.order?.bannerOrder==='hold'&&u.integrity>70)return sequence%2?0:2;
  return sequence%3;
}
export function levyPose(u,g,moving,windup=0,phase=u.phase,reduced=false){
  const now=g.time||0,id=u.id||0;
  if(u.hp<=0){
    const age=now-(u.bornAt??now);
    return FALL+((u.variant??id)%3)*3+(age<.16?0:age<.38?1:2);
  }
  if(g.winner!=null&&g.winner>=0&&(g.winner===u.team||g.allied?.(u.team,g.winner)))return CHEER;
  const event=u.attackVisual,age=event?(event.elapsed??now-event.at):Infinity;
  const impact=u.hitVisual,hitAge=impact?now-impact.at:Infinity;
  // Strike and arrow release take precedence on their actual simulation tick.
  if(age>=0&&age<.095)return CUT+swing(u,event.at,event)*5+2;
  if(hitAge>=0&&hitAge<.2)return impact.blocked?BLOCK:HIT;
  if(u.knockT>0)return HIT;
  if(u.shieldBraceUntil>now&&u.shieldGuard==='guard')return BRACE;
  if(hitAge>=.2&&hitAge<.31&&!moving&&!windup)return RECOVER;
  if(!moving&&u.reloading&&u.reload)return reloadFrames[u.reload.stage]??LOAD;
  if(age>=0&&age<.325&&(!moving||event.action!=='fire')){
    return CUT+swing(u,event.at,event)*5+(age<.197?3:4);
  }
  if(windup>0||u.crossbowAim||u.aiming||u.pendingShot){
    return CUT+swing(u,now+(u.cooldown||0))*5+(windup>0&&windup<.44?0:1);
  }
  if(!moving&&u.type==='engineers'&&u.workingUntil>now)return CUT+Math.floor(now*8)%5;
  if(u.spearState==='braced')return BRACE;
  if(u.spearState==='lowering')return LOWER;
  if(moving){
    const run=u.charging||u.order?.bannerOrder==='charge'||u.order?.mode==='retreat'||u.momentum>.38;
    const step=Math.floor((phase||0)*8/turn)&7;
    const gait=u.backpedaling?7-step:step;
    return (run?RUN:MARCH)+(reduced?gait&6:gait);
  }
  if(u.shieldGuard==='guard'||u.shieldGuard==='raising'||u.order?.bannerOrder==='hold')return GUARD;
  if(u.stamina<22||u.spirit<19)return TIRED;
  const rhythm=(Math.floor(now*2)+id*7)%24;
  if(u.pennant&&rhythm<2)return ORDER;
  if(reduced)return IDLE;
  if(rhythm>21)return LOOK;
  return rhythm%5>=3?BREATHE:IDLE;
}

// Use the same cloth mask for portraits and battlefield sprites.
export function tintLevyPixels(data,w,h,color,worn=0){
  const red=color>>16,green=(color>>8)&255,blue=color&255;
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const r=data[i],g=data[i+1],b=data[i+2];
    if(b>r*1.54&&b>g*1.23){
      const shade=b/182;
      data[i]=red*shade;data[i+1]=green*shade;data[i+2]=blue*shade;
    }
    if(worn){
      // Dust settles low on the boots and cloth. Deeper wear also chips the
      // edges of metal and painted shields. No second overlay sprite.
      const y=Math.floor((i>>2)/w),x=(i>>2)-y*w;
      const scuff=((x+y*3)*(x-2*y))&31;
      if(y>h*(worn===2?.53:.72)&&scuff<12){
        data[i]=data[i]*.63+39;data[i+1]=data[i+1]*.63+24;data[i+2]=data[i+2]*.63+12;
      }else if(worn===2&&scuff===9&&b>88){data[i]=80;data[i+1]=65;data[i+2]=53;}
    }
  }
}

// Whole armies use the same pose in different colours. Cache a small
// neutral crop and the cloth offsets only at battlefield scale. One LRU
// across all kits caps the extra pixel data at 8 MiB. An evicted turn
// sheet can release its decoded bitmap independently of this cache.
const UNIFORM_BYTES=8*1024*1024;
function uniformSource(artist,mask,key,pixels){
  const rgba=pixels.data,indices=[];
  for(let i=0;i<rgba.length;i+=4){
    const blue=rgba[i+2];
    if(rgba[i+3]&&blue>rgba[i]*1.54&&blue>rgba[i+1]*1.23)indices.push(i);
  }
  const cloth=new Uint32Array(indices),bytes=cloth.byteLength+rgba.byteLength;
  const entry={mask,key,rgba:rgba.slice(),cloth,bytes};
  if(bytes<=UNIFORM_BYTES){
    while(artist.uniformBytes+bytes>UNIFORM_BYTES){
      const first=artist.uniforms.values().next().value;
      first.mask.delete(first.key);artist.uniforms.delete(first);artist.uniformBytes-=first.bytes;
    }
    artist.uniforms.add(entry);artist.uniformBytes+=bytes;mask.set(key,entry);
  }
  return entry;
}
function applyUniform(data,cloth,color){
  const red=color>>16,green=color>>8&255,blue=color&255;
  for(let n=0;n<cloth.length;n++){
    const i=cloth[n],shade=data[i+2]/182;
    data[i]=red*shade;data[i+1]=green*shade;data[i+2]=blue*shade;
  }
}
// Tint pages are shared with the hero/engine palette. Eviction there
// removes our entries too. Full-resolution close-ups stay transient.
function tint(artist,sheet,idx,color,divisor,worn){
  const palette=artist.palette;
  // Close-up versions must replace any earlier upscaled compact crops.
  const key=((idx*3+worn)*6+(divisor-1)*2+(sheet.compact?1:0))*16777216+color;
  const cached=sheet.cache.get(key);
  if(cached){cached.page.last=++palette.clock;return cached;}
  const f=sheet.frames,k=idx*6,sw=f[k+2],sh=f[k+3];
  const w=Math.ceil(sw/divisor),h=Math.ceil(sh/divisor);
  const ctx=palette.reader,canvas=palette.scratch;
  const share=divisor>1&&!worn;
  const crops=share?(sheet.crops??=new Map()):null,cropKey=key-color;
  const source=crops?.get(cropKey);
  if(source){
    artist.uniforms.delete(source);artist.uniforms.add(source);
    const pixels=ctx.createImageData(w,h);
    pixels.data.set(source.rgba);
    applyUniform(pixels.data,source.cloth,color);
    return stagePose(artist,sheet,key,pixels,null,worn,sw,sh,f[k+4],f[k+5]);
  }
  if(canvas.width<w)canvas.width=Math.max(w,256);
  if(canvas.height<h)canvas.height=Math.max(h,224);
  ctx.clearRect(0,0,w,h);
  ctx.drawImage(sheet.img,f[k]*sheet.sx,f[k+1]*sheet.sy,sw*sheet.sx,sh*sheet.sy,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h);
  if(share){
    const entry=uniformSource(artist,crops,cropKey,pixels);
    applyUniform(pixels.data,entry.cloth,color);
  }
  return stagePose(artist,sheet,key,pixels,share?null:color,worn,sw,sh,f[k+4],f[k+5]);
}
function stagePose(artist,sheet,key,pixels,color,worn,sw,sh,ax,ay){
  const {width:w,height:h}=pixels;
  if(color!==null)tintLevyPixels(pixels.data,w,h,color,worn);
  const palette=artist.palette,page=palette.allocate(w,h),x=page.x,y=page.y;
  const cell={page,x,y,w,h,sw,sh,ax,ay,stage:null,key,sheet,pixels:null};
  if(artist.packing){
    page.ctx.putImageData(pixels,x,y);
  }else{
    // Reading a page while adding the next pose forces a full-page copy on
    // software compositors. Stage this tick's new poses on small reusable
    // canvases, then upload the batch once, before the following draw pass.
    const stage=artist.pool.pop()||document.createElement('canvas');
    if(stage.width<w||stage.height<h||stage.height===150){
      stage.width=Math.ceil(w/32)*32;stage.height=Math.ceil(h/32)*32;
    }
    const staging=stage.getContext('2d');
    // Clear the previous pose's edge pixels before resampling this scratch
    // canvas at a fractional camera zoom.
    staging.clearRect(0,0,w+1,h+1);
    staging.putImageData(pixels,0,0);
    cell.stage=stage;cell.pixels=pixels;
    artist.pending.push(cell);
  }
  sheet.cache.set(key,cell);
  page.entries.push([sheet.cache,key]);
  page.x+=w+2;page.line=Math.max(page.line,h);page.last=++palette.clock;
  return cell;
}

// A large formation can turn into many unseen headings together. Keep its
// previous frame for a tick if the upload budget is exhausted. Never borrow
// another soldier's pose, flash an idle pose on death or retain evicted cells.
function folkKey(frame,step,color,divisor,worn){
  return (((frame*32+step)*3+worn)*3+divisor)*16777216+color;
}
function northernPose(artist,sheet,u,frame,step,color,divisor,worn){
  let key=folkKey(frame,step,color,divisor,worn);
  let cell=sheet.cache.get(key);
  if(!cell&&artist.bakeBudget<=0){
    const previous=u.hp>0?artist.lastFolkKey.get(u):undefined;
    if(previous!==undefined)cell=sheet.cache.get(previous);
    // Camera jumps and mass casualties can expose many uncached models
    // together. Share compact quarter turns until the exact pose is ready.
    if(!cell){
      if(u.hp<=0&&u.trim)color=parseInt(u.trim.slice(1),16);
      frame=u.hp>0?0:48;step=(step+4)&24;divisor=3;worn=0;
      key=folkKey(frame,step,color,divisor,worn);
      cell=sheet.cache.get(key);
    }
  }
  if(!cell){
    const {data,w,h,ax,ay}=folkFrame(sheet.kit,frame,step,divisor);
    cell=stagePose(artist,sheet,key,new ImageData(data,w,h),color,worn,w*divisor,h*divisor,ax*divisor,ay*divisor);
    artist.bakeBudget-=divisor===1?3:1;
  }else cell.page.last=++artist.palette.clock;
  if(u.hp>0)artist.lastFolkKey.set(u,cell.key);
  return cell;
}

const folkPortraits=new Map();
export function drawFolkPortrait(canvas,type,house){
  let source=folkPortraits.get(type);
  if(!source||source.tint!==house.color){
    const {data,w,h}=folkFrame(type,type==='freefolk_slinger'?32:0,type==='freefolk_slinger'?6:3,.6);
    tintLevyPixels(data,w,h,parseInt(house.color.slice(1),16));
    source=document.createElement('canvas');
    source.width=w;source.height=h;source.tint=house.color;
    source.getContext('2d').putImageData(new ImageData(data,w,h),0,0);
    folkPortraits.set(type,source);
  }
  const {width:w,height:h}=source;
  const c=canvas.getContext('2d'),fit=.96*Math.min(canvas.width/w,canvas.height/h);
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(source,(canvas.width-w*fit)/2,(canvas.height-h*fit)/2,w*fit,h*fit);
  c.restore();
}

export class LevyRenderer{
  constructor(load,palette){
    this.load=load;this.palette=palette;
    this.sheets=new Map();
    this.trails=[];this.pending=[];this.pool=[];this.packing=false;
    this.footfalls=new WeakMap();
    this.uniforms=new Set();this.uniformBytes=0;
    this.lastFolkKey=new WeakMap();this.bakeBudget=9;
  }
  request(kit){
    const cached=this.sheets.get(kit);
    if(cached)return cached;
    if(folkKit(kit)){
      const sheet={kit,cache:new Map(),procedural:true};
      this.sheets.set(kit,sheet);
      return sheet;
    }
    const sheet={...levySheets[kit],kit,cache:new Map(),sx:1,sy:1};
    sheet.ready=this.load(sheet.src).then(async img=>{
      if(img.width!==sheet.w||img.height!==sheet.h){img.close?.();throw Error('Invalid levy artwork: '+kit);}
      if(globalThis.ImageBitmap&&img instanceof ImageBitmap){sheet.img=img;return;}
      // Keep a decoded frame source, even on browsers that otherwise decode
      // a large WebP again on every cropped readback.
      try{sheet.img=await globalThis.createImageBitmap(img);}catch{sheet.img=img;}
    }).catch(()=>{sheet.failed=true;});
    this.sheets.set(kit,sheet);
    return sheet;
  }
  async prime(units,teams){
    // One uniform per active class first. Variants are queued only on sight,
    // and a matching alternate is visible while each later download completes.
    const selected=new Set();
    for(const u of units||[]){
      const setsForType=sets[u.type];
      const kit=Array.isArray(setsForType)?setsForType[0]:levyKit(u,teams?.[u.team]?.sigil);
      if(kit)selected.add(kit);
    }
    await Promise.all([...selected].map(kit=>this.request(kit).ready));
  }
  prepare(renderer,u,g,color,direction,moving,windup,phase,motion,sigil,kit=levyKit(u,sigil)){
    if(!kit)return false;
    let sheet=this.request(kit);
    if(!sheet.img&&Array.isArray(sets[u.type]))sheet=this.sheets.get(sets[u.type][0])||sheet;
    if(!sheet.img&&!sheet.procedural)return false;
    // Giants occupy nearly twice the normal footprint. Avoid enlarging a
    // half-resolution crop at ordinary battle zoom.
    const reduced=renderer.lowDetail,small=renderer.directionalDisplayScale<(kit==='club0'?.82:1.37);
    // A single sweep can scatter an entire formation into new headings and
    // through both wear thresholds at once. Reuse clean poses while flames
    // cover the cloth instead of reading and tinting each wear level anew.
    const aflame=u.hp>0&&(u.dragonPanicUntil>g.time||u.dragonBurnUntil>g.time||u.hit>0&&g.dragonBurns?.has(u.id));
    // Slow pikes take over a second per stride. Dropping alternate poses at
    // battle zoom makes every file appear to hop, even at a steady speed.
    const distant=renderer.directionalDisplayScale<(moving ? .54 : .9);
    let frame=levyPose(u,g,moving,windup,phase,reduced&&distant||aflame&&renderer.compactFire);
    // At headings only present on the finer grid, a breathing cycle would
    // turn a stationary soldier back and forth for no change of orders.
    if((motion?.step&1)&&(frame===BREATHE||frame===LOOK))frame=IDLE;
    const angle=motion?.row??renderer.directionalFacing(u,g,direction,windup);
    let index=frame*8+angle;
    if(motion&&!sheet.procedural){
      // Keep every footfall at the same point of the cycle when crossing
      // from an original heading to an intermediate one and back again.
      const pose=frame>=MARCH&&frame<CUT?2+frame-MARCH:frame===GUARD?1:frame===IDLE?0:-1;
      // The additional combat rows preserve base pose order with the
      // movement poses removed (idle, guard and sixteen gait frames).
      const action=frame<CUT?frame-(frame<GUARD?1:2):frame-18;
      const cell=pose>=0?turnCell(pose,motion.step):actionCell(action,motion.action);
      if(cell>=0){
        const turns=renderer.turnArt.request(pose>=0?sheet.kit:sheet.kit+'-action',small);
        if(turns?.img){sheet=turns;index=cell;}
      }
    }
    const mounted=kit.startsWith('knight')||kit==='horsebow1';
    // Keep the painted boots rooted at their ground anchor. Give neighbouring
    // weapons some air at field zoom and recover full size for close inspection.
    const fieldScale=.88+.12*Math.max(0,Math.min(1,((renderer.directionalDisplayScale??2.4)-1)/1.4));
    const scale=kit==='club0'?.69:(mounted?.449:.395)*fieldScale*(renderer.armyScale??1);
    const worn=reduced||aflame||!u.maxHp||u.hp<=0?0:u.hp<u.maxHp*.28?2:u.hp<u.maxHp*.57?1:0;
    const rgb=parseInt((color||'#aab3ae').slice(1),16);
    // On a distant, reduced-detail battlefield an ordinary soldier occupies
    // about a third of the source dimensions. Tint only the needed pixels,
    // retaining the original scale, anchor and every intermediate heading.
    const divisor=reduced&&renderer.directionalDisplayScale*scale<.38&&scale<.6?3:small?2:1;
    const f=sheet.procedural?
      northernPose(this,sheet,u,frame,frame>=CUT?(motion?.action??angle*2)*2:motion?.step??angle*4,rgb,divisor,worn):
      tint(this,sheet,index,rgb,divisor,worn);
    return {f,scale,mounted,aflame};
  }
  paint(c,{f,scale},p,hitX=0,hitY=0){
    c.drawImage(f.stage||f.page.canvas,f.stage?0:f.x,f.stage?0:f.y,f.w,f.h,p.x+hitX-f.ax*scale,p.y+hitY-f.ay*scale,f.sw*scale,f.sh*scale);
  }
  draw(renderer,c,u,g,color,p,direction,moving,windup,phase,hitX,hitY,motion,sigil){
    const sprite=this.prepare(renderer,u,g,color,direction,moving,windup,phase,motion,sigil);
    if(!sprite)return false;
    const {aflame,mounted}=sprite;
    this.paint(c,sprite,p,hitX,hitY);
    if(!renderer.lowDetail&&!aflame&&u.hp>0&&renderer.directionalDisplayScale>=.95){
      if(moving&&u.onWall==null)this.track(renderer,u,g,p,mounted,phase);
      if(u.hitVisual)this.sparks(c,u,g,p,mounted);
    }
    return true;
  }
  begin(c,g,bounds,low){
    this.bakeBudget=9;
    for(const f of this.pending){
      if(f.sheet.cache.get(f.key)===f){
        f.page.ctx.putImageData(f.pixels,f.x,f.y);
      }
      // Reserve additional small staging surfaces for massed formations.
      // Larger close-up poses retain the previous limit.
      if(this.pool.length<96||(this.pool.length<224&&f.stage.width*f.stage.height<=4096))this.pool.push(f.stage);
      f.stage=null;f.pixels=null;
    }
    this.pending.length=0;
    this.particles=0;this.steps=0;
    if(this.game!==g){this.game=g;this.trails.length=0;}
    if(low){this.trails.length=0;return;}
    const marks=this.trails,now=g.time;
    let count=0;
    c.save();
    for(const m of marks){
      const age=now-m.at;
      if(age<0||age>m.life)continue;
      marks[count++]=m;
      if(m.x<bounds.left||m.y<bounds.top||m.x>bounds.right||m.y>bounds.bottom)continue;
      if(g.config?.fogOfWar&&!g.vision?.isVisible(g.playerTeam??0,m.wx,m.wy))continue;
      const t=age/m.life;
      c.globalAlpha=(1-t)*(m.water?.52:.38);
      c.fillStyle=m.water?'#d6f5f1':m.mud?'#433326':'#373420';
      if(m.water){
        c.beginPath();c.ellipse(m.x,m.y,1+t*8,.5+t*3,0,0,turn);
        c.lineWidth=.8;c.strokeStyle='#eaf8ef';c.stroke();
      }else{
        c.beginPath();c.ellipse(m.x,m.y,m.horse?1.95:1.2,m.horse?1.1:.68,m.axis,0,turn);c.fill();
      }
      if((m.mud||m.water)&&age<.32){
        const lift=age*(.32-age)*190;
        for(let i=-1;i<=1;i++)c.fillRect(m.x+i*age*18,m.y-lift*(i===0?1.4:1),1,1);
      }
    }
    c.restore();marks.length=count;
  }
  track(renderer,u,g,p,horse,phase){
    if(this.steps>=9||this.trails.length>=176||!Number.isFinite(phase))return;
    const step=Math.floor(phase/Math.PI);
    if(this.footfalls.get(u)===step)return;
    this.footfalls.set(u,step);
    const tile=g.tileAt?.(u.x,u.y);
    if(!tile||tile.feature==='bridge')return;
    const side=step%2?1:-1,dx=(u.vx||0)-(u.vy||0),dy=((u.vx||0)+(u.vy||0))*.5;
    const axis=Math.atan2(dy,dx),water=tile.feature==='ford'||tile.terrain==='water';
    this.steps++;
    this.trails.push({x:p.x-side*2*Math.sin(axis),y:p.y+side*Math.cos(axis),wx:u.x,wy:u.y,axis,
      horse,water,mud:tile.terrain==='forest'||renderer.sky?.rain>.2,at:g.time,life:water?.52:horse?3.1:2.2});
  }
  sparks(c,u,g,p,horse){
    const impact=u.hitVisual,age=g.time-impact.at;
    if(!impact.blocked||age<0||age>.185||this.particles>=14)return;
    this.particles++;
    const x=p.x-(impact.dx-impact.dy)*5,y=p.y-(impact.dx+impact.dy)*2.5-(horse?30:18);
    const alpha=c.globalAlpha,t=age/.185;
    c.globalAlpha=(1-t)*alpha;c.strokeStyle='#ffedb9';c.lineWidth=1.15;
    c.beginPath();
    for(let i=0;i<5;i++){
      const a=u.id+i*2.4,dx=Math.cos(a)*10,dy=Math.sin(a)*9;
      c.moveTo(x+dx*t,y+dy*t+t*t*4);c.lineTo(x+dx*(t+.33),y+dy*(t+.33)+t*t*4);
    }
    c.stroke();c.globalAlpha=alpha;
  }
}
