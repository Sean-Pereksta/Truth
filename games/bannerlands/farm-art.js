import {dice,poly,oval,line} from './city-art.js';
import {paintFarm,dwelling,homestead,canvasWings,millStandard,villageSquare} from './site-art.js';
import {farmView,farmVillages,RECOVERY_SECONDS,SUPPLY_GRACE_SECONDS} from './farms.js';
import {HALF_TILE_WIDTH as HW,HALF_TILE_HEIGHT as HH} from './projectile-flight.js';

// Bake the furrows and architecture independently. Troops walk on the crop
// rows and pass in front of or behind the mill in the normal depth queue.
const patches=new Map(),hamlets=new Map(),mills=[];

let garlands,orchard;
const tierOf=f=>f.unseen?1:f.level||1;
// A single ruined mill is shared across all field variants. Empty furrows,
// broken sails and scorched fencing remain until the site recovers.
let ashes,smoke,blackened;
let sails;
function layer(w,h,ox,oy,resolution=3){
  const a=document.createElement('canvas');
  a.width=w*resolution;a.height=h*resolution;
  const c=a.getContext('2d');
  c.scale(resolution,resolution);c.translate(ox,oy);c.lineJoin='round';
  return {c,a};
}
function reduced(source,w,h){
  const {a,c}=layer(w,h,0,0,1);
  c.imageSmoothingQuality='high';c.drawImage(source,0,0,w,h);
  return a;
}
function upgradeMask(info){
  const u=info.upgrades;
  return (u?.includes('watch')?1:0)|(u?.includes('market')?2:0)|(u?.includes('hall')?4:0)|
    (u?.includes('palisade')?8:0)|(u?.includes('fields')?16:0);
}
function farmPatch(variant,info){
  const level=info.village?1:tierOf(info);
  const mask=upgradeMask(info)&(info.village?16:31);
  const key=variant+3*(level-1+5*mask);
  if(patches.has(key))return patches.get(key);
  // Pin the common unmodified level-one variants, even on long campaigns.
  if(patches.size>=48){
    for(const old of patches.keys())if(old>=3){patches.delete(old);break;}
  }
  if(!sails){
    sails=layer(46,46,23,23);canvasWings(sails.c);
    sails.medium=reduced(sails.a,69,69);
  }
  if(!mills[variant]){
    const mill=layer(104,88,52,69);homestead(mill.c,variant);
    mill.medium=reduced(mill.a,156,132);
    mills[variant]=mill;
  }
  const field=layer(200,106,100,53),farm=mills[variant],sail=sails;
  paintFarm(field.c,variant,level,mask);
  // Distant fields and mills share one downsampled image. No rotating
  // sails, per-site dashed paths or high-resolution uploads in map view.
  const small=layer(100,66,50,38,1);
  small.c.imageSmoothingQuality='high';
  small.c.scale(.5,.5);
  small.c.drawImage(field.a,-100,-53,200,106);
  small.c.drawImage(farm.a,-52,-69,104,88);
  small.c.drawImage(sail.a,-39,-54,41,46);
  const medium={field:reduced(field.a,300,159),farm:farm.medium,sail:sail.medium};
  const patch={field:field.a,farm:farm.a,sail:sail.a,small:small.a,medium};
  patches.set(key,patch);return patch;
}

function hamlet(f,id){
  const level=tierOf(f),variant=id%3,mask=upgradeMask(f)&15;
  const key=variant+3*(level-1+5*mask);
  if(hamlets.has(key))return hamlets.get(key);
  const {a,c}=layer(168,128,84,86,2.5);
  villageSquare(c,level,variant,mask);
  const art={full:a,medium:reduced(a,252,192),small:reduced(a,100,76)};
  if(hamlets.size>=24)hamlets.delete(hamlets.keys().next().value);
  hamlets.set(key,art);
  return art;
}
function festival(c,x,y,village){
  if(!garlands){
    const flags=layer(144,56,72,32,2),fruit=layer(144,66,72,31,2);
    const r=dice(16337);
    for(const s of [-1,1]){
      for(const i of [14,60])line(flags.c,s*i,20-i*.3,s*i,-11-i*.3,'#55351d',1.8);
      for(let i=0;i<9;i++){
        const x=14+i*5,y=-11-x*.3+Math.sin(i*.35)*6;
        const nx=x+5,ny=-11-nx*.3+Math.sin((i+1)*.35)*6;
        poly(flags.c,[[s*x,y],[s*nx,ny],[s*(x+3),y+8]],['#d83e31','#ffe4a2','#359993'][i%3],'#613726',.6);
      }
      for(let i=0;i<60;i++){
        const x=12+r()*52,y=33-x*.43-r()*5;
        oval(fruit.c,s*x,y,2.2,2.9,i%2?'#597631':'#69912a');
        oval(fruit.c,s*x,y-1,1,1,i%3?'#ffce47':'#f55723');
      }
    }
    garlands=flags.a;orchard=fruit.a;
  }
  c.drawImage(orchard,x-72,y-31,144,66);
  if(village)c.drawImage(garlands,x-72,y-32,144,56);
}

function bakeRuins(){
  const r=dice(2241),field=layer(200,106,100,53,2),farm=layer(104,88,52,69,2);
  const c=field.c;
  poly(c,[[0,-45],[90,0],[0,45],[-90,0]],'#695439','#453427',2);
  c.save();c.transform(1,.5,-1,.5,0,-43);
  for(let x=1;x<83;x+=43)for(let y=1;y<83;y+=43){
    c.fillStyle='#483933';c.fillRect(x,y,40,40);
    for(let i=0;i<40;i+=4){
      line(c,x+i,y,x+i,y+39,'#342c28',2.8);
      for(let j=0;j<39;j+=3)line(c,x+i,y+j,x+i-1,y+j-1,r()<.4?'#967b5c':'#604f41',1.3);
    }
  }
  c.restore();
  for(let i=0;i<85;i++){
    const x=(r()-.5)*126,y=(r()-.5)*(74-Math.abs(x));
    oval(c,x,y,3+r()*9,1+r()*4,i%5?'#211d1c88':'#beb1a265');
    if(i%4===0)line(c,x,y,x-3,y-1,'#f1773c',.9);
  }
  for(const sign of [-1,1])for(let n=0;n<=9;n++){
    const x=n*sign*9,y=43-n*4.5;
    if(n===4||n===7)continue;
    const h=r()*5+3;
    line(c,x,y,x,y-h,'#2a221c',2.8);
    line(c,x-.6,y-1,x-.6,y-h,'#997453',.8);
    line(c,x,y-3,x+sign*9,y-(n%3?7.5:1),'#39271f',2);
  }
  const m=farm.c;
  oval(m,0,0,40,8,'#211a1980');
  m.save();m.translate(10,4);
  dwelling(m,3,0,0,.84);
  m.fillStyle='#251d1aa6';m.globalCompositeOperation='source-atop';m.fillRect(-25,-34,50,51);
  m.restore();
  poly(m,[[-30,0],[-27,-32],[-22,-31],[-20,-23],[-16,-27],[-9,-25],[-4,0],[-15,4]],'#55483e','#241917',1.5);
  poly(m,[[-30,0],[-27,-32],[-22,-31],[-19,-14],[-18,3]],'#98816c',null);
  for(let i=0;i<35;i++){
    const x=r()*14-25,y=r()*23-24;
    line(m,x,y,x+3,y,'#31262266',1);
  }
  for(const s of [-1,1])line(m,-17,-20,-17+s*13,-6,'#2e211d',2.8);
  line(m,-17,-20,-11,-26,'#2e211d',2.8);
  oval(m,-17,-20,3,3,'#1a1615');oval(m,-18,-21,1.7,1.7,'#b28a60');
  for(let n=0;n<22;n++){
    const x=r()*70-35,y=r()*11-4;
    line(m,x,y,x+7,y+r()*4-2,'#362822',2.8);
    line(m,x,y-1,x+7,y-1,r()<.16?'#ff9544':'#b59d82',.7);
  }
  const small=layer(100,66,50,38,1);
  small.c.drawImage(field.a,-50,-26.5,100,53);
  small.c.drawImage(farm.a,-26,-34.5,52,44);
  // One fading stamp of woodsmoke, independent of the combat fire system.
  const plume=layer(68,82,16,80,2);
  for(let i=0;i<28;i++){
    const t=i/28,x=30*t+7*r()-4,y=-63*t-6,w=t*11+5;
    oval(plume.c,x,y,w,w*.85,i%3?'#2d262327':'#cab69938');
  }
  smoke=plume.a;
  return ashes={field:field.a,farm:farm.a,small:small.a};
}
function damagedSquare(){
  const r=dice(8670);
  const square=layer(144,104,72,67,2);
  square.c.drawImage(hamlet({level:1},2).full,-84,-86,168,128);
  square.c.globalCompositeOperation='source-atop';
  square.c.fillStyle='#291e1aac';square.c.fillRect(-72,-67,144,104);
  square.c.globalCompositeOperation='source-over';
  for(let i=0;i<70;i++){
    const x=(r()-.5)*90,y=25-Math.abs(x)*.24-r()*5;
    line(square.c,x,y,x+r()*8-4,y-2,r()<.1?'#e67b44':'#3c2e24',1.5);
  }
  return blackened=square.a;
}

function decorate(c,f,x,y,zoom,village,burnt){
  if(!burnt&&f.prosperous)festival(c,x,y,village);
}

function colorFor(g,side){
  if(side==null)return '#f2cf75';
  const team=g.teams.find(t=>t.alliance===side);
  return team?.teamColor||team?.color||'#f2cf75';
}

// Never infer missing status from the underlying simulation. A village
// shares upgrades and raid state across its three sites, even online.
function villageInfo(g,site){
  let info;
  for(const farm of site.farms){
    info=farmView(g,farm,g.playerTeam??0);
    if(!info.unseen)break;
  }
  return info;
}
function markerColor(g,f){
  if(f.unseen)return '#b3b7a9';
  if(f.contested||f.capture||f.recoveryUntil>g.time)return '#ff715d';
  if(g.supplyOverlay){
    if(f.ownerAlliance==null)return '#b3b7a9';
    if(f.ownerAlliance===g.teams[g.playerTeam??0].alliance){
      if(f.cut||f.excess)return '#ffab4d';
      return f.cutAt!=null?'#ffe866':'#7deda2';
    }
  }
  return colorFor(g,f.ownerAlliance);
}
function outputLabel(g,f){
  if(f.unseen)return '?';
  if(f.recoveryUntil>g.time)return (f.recoveryBoosted?'2× · ':'')+'Recovering '+Math.ceil(f.recoveryUntil-g.time)+'s';
  if(f.capture)return 'Raid '+Math.floor(f.capture*100)+'%';
  if(f.contested)return 'Contested';
  if(f.ownerAlliance==null||f.ownerAlliance!==g.teams[g.playerTeam??0].alliance)return '';
  if(f.cut&&f.excess)return 'Cut + excess';
  const rate='+'+(Math.round(f.yieldRate*100)/100)+'/min';
  if(f.excess)return 'Excess '+rate;
  if(f.cut)return 'Cut '+rate;
  if(f.cutAt!=null)return 'Cut in '+Math.max(0,Math.ceil(f.cutAt+SUPPLY_GRACE_SECONDS-g.time))+'s';
  return rate;
}

// One line per district. Only the filtered castle list is eligible, so a
// farm cannot identify an unseen keep. Cull lines by their bounding boxes.
function supplyLinks(c,g,castles,scale,ox,oy,width,bounds){
  const team=g.playerTeam??0,side=g.teams[team].alliance,known=new Map();
  for(const castle of castles)known.set(castle.id,castle);
  function link(point,f){
    if(f.unseen||f.ownerAlliance!=null&&f.ownerAlliance!==side)return;
    const castle=known.get(f.castleId);
    if(!castle||Boolean(castle.ruined)!==(f.ownerAlliance==null))return;
    const a=(point.x-point.y)*HW*scale+ox,b=(point.x+point.y)*HH*scale+oy;
    const x=(castle.x-castle.y)*HW*scale+ox,y=(castle.x+castle.y)*HH*scale+oy;
    if(bounds&&(Math.max(a,x)<bounds.left||Math.min(a,x)>bounds.right||
      Math.max(b,y)<bounds.top||Math.min(b,y)>bounds.bottom))return;
    if(bounds)line(c,a,b,x,y,'#14231e',width*2.5);
    line(c,a,b,x,y,markerColor(g,f),width);
  }
  c.save();c.globalAlpha=.78;
  for(const v of farmVillages(g))link(v,villageInfo(g,v));
  for(const f of g.farms)if(!f.village)link(f,farmView(g,f,team));
  c.restore();
}

function smokeStamp(c,g,x,y,f){
  const remaining=(f.recoveryUntil-g.time)*(f.recoveryBoosted?2:1);
  if(remaining<=RECOVERY_SECONDS-18)return;
  c.save();c.globalAlpha=Math.min(1,(remaining-RECOVERY_SECONDS+18)/18);
  c.drawImage(smoke,x-16,y-80,68,82);c.restore();
}

// One shared timber frame for rebuilding sites. Double speed halves the time
// left, not the amount of work left, so the picture does not jump forward.
let framing;
function reconstruction(c,x,y,progress){
  if(progress<.3)return;
  if(!framing){
    const frame=layer(88,62,44,46,2);
    const timber=(x,y,a,b)=>{
      line(frame.c,x,y,a,b,'#462f21',3);line(frame.c,x-.3,y-.6,a-.3,b-.6,'#e1b273',1.45);
    };
    for(const s of [-1,1]){
      const a=s*38;
      for(const t of [1,.5,0])timber(a*t,12-19*t,a*t,-21-19*t);
      for(const h of [0,15,29])timber(0,11-h,a,-8-h);
      timber(0,8,a,-31);timber(0,-18,a,-9);
    }
    framing=frame.a;
  }
  c.save();c.globalAlpha=Math.min(1,5*(progress-.3));
  c.drawImage(framing,x-44,y-46,88,62);c.restore();
}
const rebuildProgress=(g,f)=>1-Math.min(1,(f.recoveryUntil-g.time)*(f.recoveryBoosted?2:1)/RECOVERY_SECONDS);
function recoveryBar(c,g,f,x,y,w){
  c.fillStyle='#2c211b';c.fillRect(x,y,w,3);
  c.fillStyle=f.recoveryBoosted?'#ffe079':'#a1d3ae';c.fillRect(x,y,w*rebuildProgress(g,f),3);
}
function rankLabel(g,info){
  if(info.unseen)return '';
  const manage=info.ownerTeam===(g.playerTeam??0)&&tierOf(info)<5;
  return (info.prosperous?'★ ':'')+'Lv '+tierOf(info)+(manage?' ↑ ':'  ');
}
function smallMark(c,x,y,size,color,village){
  c.fillStyle='#18231e';c.fillRect(x-size*1.3,y-size,size*2.6,size*2);
  c.fillStyle=color;c.fillRect(x-size,y-size*.7,size*2,1.4*size);
  if(village){
    c.fillStyle='#fff2b5';c.fillRect(x-size*.35,y-size*1.65,size*.7,size*1.8);
  }
}

// Paint roads before the crops and the square after them. Otherwise a
// high roof can be clipped by the nearest field on the upper approach.
function approach(c,v,bounds,site){
  const x=(site.x-site.y)*HW,y=(site.x+site.y)*HH;
  if(x<bounds.left-188||x>bounds.right+188||y<bounds.top-100||y>bounds.bottom+100)return;
  for(const f of site.farms){
    const fx=(f.x-f.y)*HW,fy=(f.x+f.y)*HH;
    if(v.zoom>=.54)line(c,x,y,fx,fy,'#5343289c',10);
    line(c,x,y,fx,fy,'#bba16d',7.5);
    if(v.zoom>=.84)line(c,x,y,fx,fy,'#91794e',2);
  }
}
// Offsets are in world pixels. The nameplates themselves stay screen sized.
export function villagePlateOffset(site,info,burnt){
  const near=site.farms[0],dx=(near.x-near.y)-(site.x-site.y),dy=(near.x+near.y)-(site.x+site.y);
  return {x:-Math.sign(dx)*32,y:dy>0?55:!burnt&&tierOf(info)>=4?-96:-73};
}
export function farmHasLabel(g,f,zoom,low){
  return !f.village&&zoom>=.62&&(!low||zoom>=.84)&&
    (zoom>=.83||f.capture||f.contested||f.recoveryUntil>g.time||g.supplyOverlay);
}
function villageGround(c,g,v,bounds,site,items){
  const x=(site.x-site.y)*HW,y=(site.x+site.y)*HH;
  if(x<bounds.left-112||x>bounds.right+112||y<bounds.top-88||y>bounds.bottom+120)return;
  const info=villageInfo(g,site),color=markerColor(g,info),burnt=info.recoveryUntil>g.time;
  if(v.zoom<.21){
    smallMark(c,x,y,4/v.zoom,color,true);
    return;
  }
  if(burnt){
    if(!ashes)bakeRuins();
    c.drawImage(blackened||damagedSquare(),x-72,y-67,144,104);
    if(v.zoom>=.68){
      smokeStamp(c,g,x-6,y-36,info);
      reconstruction(c,x,y,rebuildProgress(g,info));
    }
  }else{
    const sprites=hamlet(info,site.id);
    c.drawImage(v.zoom<.68?sprites.small:v.zoom<1.4?sprites.medium:sprites.full,x-84,y-86,168,128);
  }
  decorate(c,info,x,y,v.zoom,true,burnt);
  if(v.zoom<.68){
    smallMark(c,x,y-51,3.3/v.zoom,color,true);
    return;
  }
  // Anchor the name away from the nearest field, after crops are in place.
  const offset=villagePlateOffset(site,info,burnt);
  items.push({kind:22,depth:y+6,x:x+offset.x,y:y+offset.y,site,info,color});
}
function villageLabel(c,g,item,zoom){
  const {site,info,color,x,y}=item;
  c.save();c.translate(x,y);c.scale(1/zoom,1/zoom);
  const status=outputLabel(g,info),short=zoom<.9||status.length>12;
  const burnt=info.recoveryUntil>g.time;
  const caption=burnt?status:rankLabel(g,info)+(!status||info.unseen?site.name:short?status:site.name+'  '+status);
  const w=burnt?128:!status||short?116:164;
  c.fillStyle='#142526ed';c.fillRect(-w/2,-9,w,19);
  c.textAlign='center';c.font='bold 11px Segoe UI';c.fillStyle='#ffebaa';
  c.fillText(caption,0,4,w-7);
  c.fillStyle=color;c.fillRect(-w/2,9,w,3);
  if(burnt)recoveryBar(c,g,info,-w/2,12,w);
  if(info.capture){
    c.fillStyle='#2f221b';c.fillRect(-w/2,12,w,4);
    c.fillStyle=colorFor(g,info.claimant);c.fillRect(-w/2,12,w*info.capture,4);
  }
  c.restore();
}

// One feathered verge per crop colour, reused at every zoom. Its irregular
// grass and earth extend past the straight fences into the surrounding soil.
const verges=[];
function verge(index){
  if(verges[index])return verges[index];
  const {a,c}=layer(252,132,126,66,1.5),r=dice(329+index);
  c.scale(1,.5);
  const grass=c.createRadialGradient(0,0,48,0,0,123);
  grass.addColorStop(0,'#897343');
  grass.addColorStop(.4,['#918343ed','#898448ed','#967447ed'][index]);
  grass.addColorStop(.68,'#89824d95');grass.addColorStop(1,'#79774600');
  c.fillStyle=grass;c.fillRect(-126,-126,252,252);
  for(let i=0;i<490;i++){
    const theta=r()*Math.PI*2,dist=60+r()*54,x=dist*Math.cos(theta),y=dist*Math.sin(theta);
    oval(c,x,y,.5+r()*1.65,.5+r(),i%3?'#48552c47':'#e7c47944');
    if(i%4===0)line(c,x,y,x+1,y-4,'#c5b9728a',.8);
  }
  return verges[index]=a;
}
export function farmGround(c,g,v,bounds,items,low=false,castles=[]){
  const tiny=v.zoom<.21,compact=v.zoom<.62||low&&v.zoom<.84;
  if(g.supplyOverlay)supplyLinks(c,g,castles,1,0,0,1.6/v.zoom,bounds);
  const villages=farmVillages(g);
  if(!tiny)for(const site of villages)approach(c,v,bounds,site);
  for(const f of g.farms||[]){
    if(tiny&&f.village)continue;
    const x=(f.x-f.y)*HW,y=(f.x+f.y)*HH;
    if(x<bounds.left-112||x>bounds.right+112||y<bounds.top-56||y>bounds.bottom+100)continue;
    const info=farmView(g,f,g.playerTeam??0),color=markerColor(g,info);
    if(tiny){
      smallMark(c,x,y,2.7/v.zoom,color,false);
      continue;
    }
    c.drawImage(verge(f.id%3),x-126,y-66,252,132);
    const burnt=info.recoveryUntil>g.time;
    const sprites=burnt?ashes||bakeRuins():farmPatch(f.id%3,info);
    if(compact){
      c.drawImage(sprites.small,x-100,y-76,200,132);

      decorate(c,info,x,y,v.zoom,false,burnt);
      smallMark(c,x+22,y-42,3.3/v.zoom,color,false);
      if(info.capture){
        c.fillStyle='#201e16';c.fillRect(x-34,y+7,68,3/v.zoom);
        c.fillStyle=colorFor(g,info.claimant);c.fillRect(x-34,y+7,68*info.capture,3/v.zoom);
      }
      continue;
    }
    const art=!burnt&&v.zoom<1.4?sprites.medium:sprites;
    c.drawImage(art.field,x-100,y-53,200,106);
    if(!burnt&&(info.contested||info.capture||g.supplyOverlay||!low&&v.zoom>=.86)){
      c.save();c.beginPath();c.ellipse(x,y,HW*Math.SQRT2*f.radius,HH*Math.SQRT2*f.radius,0,0,Math.PI*2);
      c.lineWidth=1.4/v.zoom;c.strokeStyle=color;c.globalAlpha=(info.contested||info.capture) ? .95 : .56;
      c.setLineDash([6/v.zoom,4/v.zoom]);c.stroke();c.restore();
    }
    items.push({kind:22,depth:y+3,x,y,info,art,color,burnt});
  }
  for(const site of villages)villageGround(c,g,v,bounds,site,items);
}

export function farmMill(c,g,item,zoom,low){
  if(item.site)return villageLabel(c,g,item,zoom);
  const {art,info,color,x,y,burnt}=item;
  c.save();c.translate(x,y);

  c.drawImage(art.farm,-52,-69,104,88);
  if(burnt){
    if(!low)smokeStamp(c,g,-14,-18,info);
    if(!info.village)reconstruction(c,0,0,rebuildProgress(g,info));
  }else{
    c.save();c.translate(-19,-31);c.scale(.89,1);
    c.rotate(g.time*.48+info.id);c.drawImage(art.sail,-23,-23,46,46);c.restore();
  }
  decorate(c,info,0,0,zoom,false,burnt);
  const flag=colorFor(g,info.ownerAlliance);
  if(burnt){
    line(c,-17,-20,-17,-39,'#432c1e',1.4);
    poly(c,[[-17,-39],[-5,-38],[-8,-34],[-6,-31],[-17,-32]],flag,'#422719',.7);
  }else millStandard(c,flag,!info.village&&info.upgrades?.includes('watch'));
  // Keep the original house pennant even when a raid interrupts production.
  // A village has one label for the combined output, never three copies.
  if(farmHasLabel(g,info,zoom,low)){
    const scale=1/zoom;
    c.translate(0,-71);c.scale(scale,scale);
    const status=outputLabel(g,info);
    const caption=burnt?status:rankLabel(g,info)+(status.length>8||info.capture?status:'FARM  '+status);
    const w=caption.length>17?116:100;
    c.fillStyle='#142526ed';c.fillRect(-w/2,-16,w,17);
    c.textAlign='center';c.font='bold 10px Segoe UI';c.fillStyle='#fff0ba';
    c.fillText(caption,0,-5,w-6);
    c.fillStyle=color;c.fillRect(-w/2,0,w,1.7);
    if(burnt)recoveryBar(c,g,info,-w/2,2,w);
    if(info.capture){
      c.fillStyle='#2f221b';c.fillRect(-36,1,72,4);
      c.fillStyle=colorFor(g,info.claimant);c.fillRect(-36,1,72*info.capture,4);
    }
  }
  c.restore();
}

export function farmMap(c,g,scale,ox,oy,castles=[]){
  const compact=scale*HW<1.18;
  const team=g.playerTeam??0;
  if(g.supplyOverlay)supplyLinks(c,g,castles,scale,ox,oy,1,null);
  for(const v of farmVillages(g)){
    const color=markerColor(g,villageInfo(g,v));
    smallMark(c,(v.x-v.y)*HW*scale+ox,(v.x+v.y)*HH*scale+oy,compact?2:2.9,color,true);
  }
  for(const f of g.farms||[]){
    if(compact&&f.village)continue;
    const info=farmView(g,f,team);
    const x=(f.x-f.y)*HW*scale+ox,y=(f.x+f.y)*HH*scale+oy;
    if(compact||f.village)smallMark(c,x,y,1.35,markerColor(g,info),false);
    else{
      poly(c,[[x,y-3],[x+2.7,y-1],[x+2.7,y+2.5],[x-2.7,y+2.5],[x-2.7,y-1]],markerColor(g,info),'#15211e',1);
      line(c,x,y+2.4,x,y,'#4f3826',1.3);
    }
  }
}
