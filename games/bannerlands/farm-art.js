import {CityAtlas,cottage,dice,poly,oval,line} from './city-art.js';
import {farmView,farmVillages,RECOVERY_SECONDS,SUPPLY_GRACE_SECONDS} from './farms.js';
import {HALF_TILE_WIDTH as HW,HALF_TILE_HEIGHT as HH} from './projectile-flight.js';

// Bake the furrows and architecture independently. Troops walk on the crop
// rows and pass in front of or behind the mill in the normal depth queue.
const patches=[],hamlets=[];
// A single ruined mill is shared across all field variants. Empty furrows,
// broken sails and scorched fencing remain until the site recovers.
let ashes,smoke,blackened;
const additions=new Map();
const ornaments=new CityAtlas();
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
function bake(variant){
  const r=dice(601+variant*251),field=layer(200,106,100,53),farm=layer(104,88,52,69),sail=layer(46,46,23,23);
  const grass=['#a89347','#95a04b','#c2823a'][variant];
  const c=field.c;
  poly(c,[[0,-46],[92,0],[0,46],[-92,0]],'#453b26a6',null);
  poly(c,[[0,-45],[90,0],[0,43],[-90,0]],'#bda066','#755634',1.2);
  c.save();c.transform(1,.5,-1,.5,0,-43);
  for(let x=1;x<83;x+=43)for(let y=1;y<83;y+=43){
    c.fillStyle='#6c4e2f';c.fillRect(x,y,40,40);
    for(let row=1;row<=38;row+=4){
      c.fillStyle=row%3?grass:'#b89a50';c.fillRect(x+row,y,3,39);
      for(let k=0;k<39;k++){
        const a=x+row+r()*3,b=y+k;
        line(c,a,b,a-1.8,b-1.5,r()<.5?'#ffe693':'#d5b64b',.9);
      }
    }
  }
  c.restore();
  for(const sign of [-1,1]){
    for(let x=0;x<84;x+=9){
      if(x>34&&x<51)continue;
      const a=sign*x,b=43-x*.5;
      line(c,a,b-3,a+sign*9,b-7.5,'#53351f',1.85);
      line(c,a,b-4,a+sign*9,b-8.5,'#d3ac72',.7);
      line(c,a,b,a,b-6,'#503322',1.9);line(c,a-.35,b-1,a-.35,b-6,'#deb676',.65);
    }
    for(let n=0;n<6;n++)oval(c,sign*(33+n*7),-20+n*3.5,3+r()*3,2+r()*3,n%2?'#536934':'#788236');
  }
  oval(c,3,-2,43,13,'#412d237a');
  const m=farm.c;
  m.save();m.translate(10,4);
  cottage(m,{stone:'#e3bf89',wood:'#865130',roof:['#a7492c','#894332','#aa612b'][variant],style:'slate'},r,true);m.restore();
  for(let n=0;n<3;n++){
    const x=29+n*5,y=2-n*3;
    oval(m,x,y,5,2,'#463023');
    poly(m,[[x-5,y],[x-3,y-8],[x,y-11],[x+4,y-7],[x+5,y]],'#d89a36','#774525');
    line(m,x-4,y-5,x+4,y-5,'#60351a',1);
    line(m,x-2,y-8,x,y-10,'#ffe299',2);
  }
  // Stone windmill, slate cap and projecting gallery.
  m.translate(-17,0);
  const stone=m.createLinearGradient(-14,0,14,0);
  ['#7b5840','#f9dda6','#c99d66','#926944','#593e31'].forEach((v,i)=>stone.addColorStop(i/4,v));
  poly(m,[[-13,0],[-9,-34],[9,-34],[13,0],[3,4],[-6,3]],stone,'#402b21',1);
  for(let n=0;n<46;n++){const x=r()*17-9,y=r()*29-30;line(m,x,y,x+2,y,'#442c223f',.6);}
  poly(m,[[-13,-31],[0,-48],[13,-31],[1,-28]],'#743e2b');
  poly(m,[[-12,-32],[0,-48],[-4,-30]],'#cc7740');
  for(const y of [-16,-13])line(m,-13,y,13,y,'#5b3b2a',1.6);
  for(let x=-12;x<=12;x+=4)line(m,x,-12,x,-17,'#513624',1);
  oval(m,-3,-5,3,4,'#432d22');m.fillStyle='#432d22';m.fillRect(-6,-5,6,7);
  m.fillStyle='#3d281e';m.fillRect(4,-25,3,5);
  const d=sail.c;
  for(let i=0;i<4;i++){
    d.rotate(Math.PI/2);
    poly(d,[[.3,-5],[.3,-20],[5,-20],[3,-5]],'#f8dfa9','#5e4028',.7);
    line(d,0,0,0,-21,'#452e21',1.4);
    for(let j=7;j<=19;j+=4)line(d,0,-j,2+j*.12,-j,'#95663c',.6);
  }
  oval(d,0,0,2.5,2.5,'#3c281b');oval(d,-.4,-.5,1.4,1.4,'#dfab58');
  // Distant fields and mills share one downsampled image. No rotating
  // sails, per-site dashed paths or high-resolution uploads in map view.
  const small=layer(100,66,50,38,1);
  small.c.imageSmoothingQuality='high';
  small.c.scale(.5,.5);
  small.c.drawImage(field.a,-100,-53,200,106);
  small.c.drawImage(farm.a,-52,-69,104,88);
  small.c.drawImage(sail.a,-39,-54,41,46);
  const medium={field:reduced(field.a,300,159),farm:reduced(farm.a,156,132),sail:reduced(sail.a,69,69)};
  return patches[variant]={field:field.a,farm:farm.a,sail:sail.a,small:small.a,medium};
}

// Each cluster shares one of three baked squares. Houses flank a public
// well, leaving the middle of the square open to marching troops.
function bakeHamlet(variant){
  const {a,c}=layer(144,104,72,67),r=dice(8591+variant*61);
  oval(c,0,0,62,31,'#453a2866');
  oval(c,-1,-1,60,29,'#9c8655');
  oval(c,0,0,48,22,'#caa673');
  for(let i=0;i<225;i++){
    const t=r()*Math.PI*2,rad=Math.sqrt(r());
    oval(c,58*rad*Math.cos(t),28*rad*Math.sin(t),1+r()*2.2,.4+r(),
      i%3?'#76532c4a':'#fff1b95e');
  }
  const roofs=['#ac4c2c','#4e6465','#884431'];
  const lots=[[-6,-12],[-37,4],[32,5]];
  for(let i=0;i<lots.length;i++){
    const [x,y]=lots[i];
    for(let j=0;j<7;j++){
      const side=i===1?-1:1;
      oval(c,x+side*(13+r()*9),y-5+r()*10,4+r()*2,2+r()*2,j%2?'#697632':'#869245');
    }
    oval(c,x+4,y-3,21,7,'#45292073');
    c.save();c.translate(x,y);
    if(i===1)c.scale(-1,1);
    cottage(c,{stone:'#e7c698',wood:'#8a5233',roof:roofs[(i+variant)%3],
      style:i===0?'steeple':i===1?'logs':'slate'},r,i===0,i===1);
    c.restore();
  }
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const x=s*(19+i*7),y=25-i*3.5;
      line(c,x,y,x,y-8,'#513724',2);
      line(c,x-.3,y-.5,x-.3,y-8,'#e0b278',.6);
      for(const h of [3,6])line(c,x,y-h,x+s*7,y-h-3.5,'#704328',1.3);
    }
  }
  // Stone curb, reflected water, windlass, rope and an oak bucket.
  c.translate(0,14);
  oval(c,3,0,15,5,'#4737258c');
  for(let i=0;i<7;i++)oval(c,0,-i,9,4.5,i===6?'#d9c29a':i%3?'#978166':'#635747');
  for(let i=-7;i<=7;i+=4)line(c,i,-4+Math.abs(i)*-.28,i,-.15,'#4c3e30',.8);
  oval(c,0,-6,6.8,3,'#35342f');oval(c,0,-5,5.6,1.8,'#507378');line(c,-4,-5,1,-5,'#b2d3cc',.8);
  for(const x of [-8,8])line(c,x,-5,x,-21,'#5d3720',2);
  line(c,-10,-17,11,-17,'#492d20',2.7);line(c,-10,-17.6,11,-17.6,'#d2a16f',.72);
  line(c,-1,-17,-1,-5,'#e9cf91',.84);
  poly(c,[[-12,-19],[-7,-26],[8,-26],[13,-19]],'#864630','#40291d',1);
  for(let x=-8;x<=8;x+=3)line(c,x,-25,x-1,-19,'#cf8754',.78);
  poly(c,[[9,0],[15,0],[14,6],[10,6]],'#a06339');
  oval(c,12,0,3,1.2,'#40291d');line(c,9,3,15,3,'#4a392c',.9);
  return hamlets[variant]={full:a,medium:reduced(a,216,156),small:reduced(a,86,62)};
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
  cottage(m,{stone:'#8d735a',wood:'#4c362a',roof:'#503c32',style:'slate'},r,true);m.restore();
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
  square.c.drawImage((hamlets[2]||bakeHamlet(2)).full,-72,-67,144,104);
  square.c.globalCompositeOperation='source-atop';
  square.c.fillStyle='#291e1aac';square.c.fillRect(-72,-67,144,104);
  square.c.globalCompositeOperation='source-over';
  for(let i=0;i<70;i++){
    const x=(r()-.5)*90,y=25-Math.abs(x)*.24-r()*5;
    line(square.c,x,y,x+r()*8-4,y-2,r()<.1?'#e67b44':'#3c2e24',1.5);
  }
  return blackened=square.a;
}

// Bake individual additions, never an atlas of every possible upgrade pair.
// Their footprints leave the mill and the square's central well unobscured.
const lots={
  fields:[-112,-10,224,66],market:[-74,-12,66,46],watch:[-74,-68,52,88],
  hall:[8,-40,76,80],palisade:[-92,-24,184,66]
};
function improvement(kind){
  if(additions.has(kind))return additions.get(kind);
  const [left,top,w,h]=lots[kind];
  const {a,c}=layer(w,h,-left,-top,2),r=dice(563);
  const team={sigil:'lion',color:'#bd3d2c'};
  const prop=(type,x,y,scale)=>{
    const cell=ornaments.get(team,type),h=cell.height/3;
    c.drawImage(cell,x-32*scale,y-(h-18)*scale,64*scale,h*scale);
  };
  if(kind==='fields'){
    for(const s of [-1,1]){
      poly(c,[[s*92,-2],[s*108,6],[s*30,45],[s*14,37]],'#815334','#4e4021',1.2);
      for(let j=0;j<5;j++)for(let i=0;i<40;i++){
        const x=s*(91+j*3-i*1.9),y=j*1.5+i*.95;
        line(c,x,y,x-1.5,y-4,r()<.55?'#d3a440':'#ad6726',2);
        line(c,x-1,y-2,x-2,y-4.5,r()<.48?'#ffde86':'#e5c15a',1);
      }
    }
    prop('crates',4,37,.85);
  }else if(kind==='market'){
    prop('market',-32,23,1.27);
    prop('crates',-56,15,.65);
    for(const x of [-20,-45]){
      oval(c,x,26,4,2,'#4a3521');oval(c,x,23,3.5,4,'#a06d38');
      oval(c,x,20,3.8,1.7,'#f1bb3d');line(c,x-3,24,x+3,24,'#563726',1.3);
    }
  }else if(kind==='watch'){
    prop('fort_watchtower',-48,3,1.17);
    line(c,-48,-34,-48,-63,'#513429',2);
    poly(c,[[-48,-63],[-31,-60],[-35,-56],[-30,-50],[-48,-53]],'#e7ac41','#5d3827',1);
    oval(c,-43,-57,2.8,2.8,'#6e3820');oval(c,-43,-57,1.2,1.2,'#ffeb99');
  }else if(kind==='hall'){
    prop('hall',37,24,1.22);
    prop('target',64,12,.78);
    for(const dx of [26,32,38]){
      poly(c,[[dx-3,13],[dx+3,13],[dx+2,20],[dx,22],[dx-2,20]],'#a03425','#ecb663',.9);
      line(c,dx,14,dx,19,'#f8da93',.8);
    }
  }else if(kind==='palisade'){
    for(const s of [-1,1]){
      for(let i=0;i<23;i++){
        const x=s*(12+i*3.3),y=45-Math.abs(x)*.5,h=(i%11?12:18)+r()*2;
        poly(c,[[x-2,y],[x-2,y-h],[x,y-h-3],[x+2,y-h],[x+2,y]],i%3?'#975b33':'#75422c','#402d22',.9);
        line(c,x-1,y-1,x-1,y-h,'#d5a16b',.85);
        line(c,x-1,y-h,x,y-h-3,'#ffdc90',1.2);
      }
      for(const h of [3,9])line(c,s*12,39-h,s*86,2-h,'#4b3124',1.8);
    }
    poly(c,[[-16,26],[0,20],[16,26],[11,29],[-11,29]],'#743c23','#412719',1);
    line(c,-15,26,0,20,'#edbb70',1.2);
  }
  const art={full:a,small:reduced(a,w/2,h/2),left,top,w,h};
  additions.set(kind,art);
  return art;
}

function decorate(c,f,x,y,zoom,village,burnt){
  if(!f.upgrades?.length)return;
  // A village owns one set of public buildings. Only the additional planted
  // rows are repeated on the three farms that surround its central square.
  for(const kind of f.upgrades){
    if(kind==='fields'&&(village||burnt))continue;
    if(kind!=='fields'&&f.village&&!village)continue;
    if(!Object.hasOwn(lots,kind))continue;
    const art=improvement(kind);
    c.drawImage(zoom<.7?art.small:art.full,x+art.left,y+art.top,art.w,art.h);
  }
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
  if(f.recoveryUntil>g.time)return 'Recovering '+Math.ceil(f.recoveryUntil-g.time)+'s';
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
  const remaining=f.recoveryUntil-g.time;
  if(remaining<=RECOVERY_SECONDS-18)return;
  c.save();c.globalAlpha=Math.min(1,(remaining-RECOVERY_SECONDS+18)/18);
  c.drawImage(smoke,x-16,y-80,68,82);c.restore();
}

function smallMark(c,x,y,size,color,village){
  c.fillStyle='#18231e';c.fillRect(x-size*1.3,y-size,size*2.6,size*2);
  c.fillStyle=color;c.fillRect(x-size,y-size*.7,size*2,1.4*size);
  if(village){
    c.fillStyle='#fff2b5';c.fillRect(x-size*.35,y-size*1.65,size*.7,size*1.8);
  }
}

function villageGround(c,g,v,bounds,site,items){
  const x=(site.x-site.y)*HW,y=(site.x+site.y)*HH;
  if(x<bounds.left-188||x>bounds.right+188||y<bounds.top-100||y>bounds.bottom+100)return;
  const info=villageInfo(g,site),color=markerColor(g,info),burnt=info.recoveryUntil>g.time;
  if(v.zoom<.21){
    smallMark(c,x,y,4/v.zoom,color,true);
    return;
  }
  // All three public approach paths meet here. The square is scenery and
  // sits below units, keeping the approach through the village unobstructed.
  for(const f of site.farms){
    const fx=(f.x-f.y)*HW,fy=(f.x+f.y)*HH;
    if(v.zoom>=.54)line(c,x,y,fx,fy,'#5343289c',10);
    line(c,x,y,fx,fy,'#bba16d',7.5);
    if(v.zoom>=.84)line(c,x,y,fx,fy,'#91794e',2);
  }
  if(burnt){
    if(!ashes)bakeRuins();
    c.drawImage(blackened||damagedSquare(),x-72,y-67,144,104);
    if(v.zoom>=.68)smokeStamp(c,g,x-6,y-36,info);
  }else{
    const id=site.id%3,sprites=hamlets[id]||bakeHamlet(id);
    c.drawImage(v.zoom<.68?sprites.small:v.zoom<1.4?sprites.medium:sprites.full,x-72,y-67,144,104);
  }
  decorate(c,info,x,y,v.zoom,true,burnt);
  if(v.zoom<.68){
    smallMark(c,x,y-51,3.3/v.zoom,color,true);
    return;
  }
  // Anchor the name away from the nearest field, after crops are in place.
  const near=site.farms[0],dx=(near.x-near.y)*HW-x,dy=(near.x+near.y)*HH-y;
  items.push({kind:22,depth:y+6,x:x-Math.sign(dx)*32,y:y+(dy>0?51:-73),site,info,color});
}
function villageLabel(c,g,item,zoom){
  const {site,info,color,x,y}=item;
  c.save();c.translate(x,y);c.scale(1/zoom,1/zoom);
  const status=outputLabel(g,info),short=zoom<.9||status.length>12;
  const caption=!status||info.unseen?site.name:short?status:site.name+'  '+status;
  const w=!status||short?96:138;
  c.fillStyle='#142526ed';c.fillRect(-w/2,-9,w,19);
  c.textAlign='center';c.font='bold 11px Segoe UI';c.fillStyle='#ffebaa';
  c.fillText(caption,0,4,w-7);
  c.fillStyle=color;c.fillRect(-w/2,9,w,3);
  if(info.capture){
    c.fillStyle='#2f221b';c.fillRect(-w/2,12,w,4);
    c.fillStyle=colorFor(g,info.claimant);c.fillRect(-w/2,12,w*info.capture,4);
  }
  c.restore();
}

export function farmGround(c,g,v,bounds,items,low=false,castles=[]){
  const tiny=v.zoom<.21,compact=v.zoom<.62||low&&v.zoom<.84;
  if(g.supplyOverlay)supplyLinks(c,g,castles,1,0,0,1.6/v.zoom,bounds);
  for(const site of farmVillages(g))villageGround(c,g,v,bounds,site,items);
  for(const f of g.farms||[]){
    if(tiny&&f.village)continue;
    const x=(f.x-f.y)*HW,y=(f.x+f.y)*HH;
    if(x<bounds.left-112||x>bounds.right+112||y<bounds.top-56||y>bounds.bottom+100)continue;
    const info=farmView(g,f,g.playerTeam??0),color=markerColor(g,info);
    if(tiny){
      smallMark(c,x,y,2.7/v.zoom,color,false);
      continue;
    }
    const burnt=info.recoveryUntil>g.time;
    const sprites=burnt?ashes||bakeRuins():patches[f.id%3]||bake(f.id%3);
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
}

export function farmMill(c,g,item,zoom,low){
  if(item.site)return villageLabel(c,g,item,zoom);
  const {art,info,color,x,y,burnt}=item;
  c.save();c.translate(x,y);c.drawImage(art.farm,-52,-69,104,88);
  if(burnt){
    if(!low)smokeStamp(c,g,-14,-18,info);
  }else{
    c.save();c.translate(-19,-31);c.scale(.89,1);
    c.rotate(g.time*.48+info.id);c.drawImage(art.sail,-23,-23,46,46);c.restore();
  }
  decorate(c,info,0,0,zoom,false,burnt);
  line(c,20,-29,20,-58,'#453021',2.2);line(c,19.5,-32,19.5,-58,'#efcd81',.8);
  poly(c,[[20,-57],[41,-54],[36,-50],[41,-45],[20,-48]],colorFor(g,info.ownerAlliance),'#422719',1.2);
  // Keep the original house pennant even when a raid interrupts production.
  // A village has one label for the combined output, never three copies.
  if(!info.village&&(zoom>=.83||info.capture||info.contested||burnt||g.supplyOverlay)){
    const scale=1/zoom;
    c.translate(0,-62);c.scale(scale,scale);
    c.fillStyle='#142526ed';c.fillRect(-46,-16,92,17);
    c.textAlign='center';c.font='bold 10px Segoe UI';c.fillStyle='#fff0ba';
    const status=outputLabel(g,info);
    c.fillText(status.length>8||info.capture?status:'FARM  '+status,0,-5,86);
    c.fillStyle=color;c.fillRect(-46,0,92,1.7);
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
