import {cottage,dice,poly,oval,line} from './city-art.js';
import {farmView,farmVillages,villageOwner,FARM_YIELD,FARM_BONUS} from './farms.js';
import {HALF_TILE_WIDTH as HW,HALF_TILE_HEIGHT as HH} from './projectile-flight.js';

// Bake the furrows and architecture independently. Troops walk on the crop
// rows and pass in front of or behind the mill in the normal depth queue.
const patches=[],hamlets=[];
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

function colorFor(g,side){
  if(side==null)return '#f2cf75';
  const team=g.teams.find(t=>t.alliance===side);
  return team?.teamColor||team?.color||'#f2cf75';
}

const income='+'+FARM_YIELD.toFixed(2)+'/s',bonus='+'+FARM_BONUS.toFixed(2)+'/s';
const markerColor=(g,f)=>f.contested?'#ff8152':f.unseen?'#b3b7a9':colorFor(g,f.ownerAlliance);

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
  const team=g.playerTeam??0,owner=villageOwner(g,site,team),color=colorFor(g,owner);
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
  const id=site.id%3,sprites=hamlets[id]||bakeHamlet(id);
  c.drawImage(v.zoom<.68?sprites.small:v.zoom<1.4?sprites.medium:sprites.full,x-72,y-67,144,104);
  if(v.zoom<.68){
    smallMark(c,x,y-51,3.3/v.zoom,color,true);
    return;
  }
  // Anchor the name away from the nearest field, after crops are in place.
  const near=site.farms[0],dx=(near.x-near.y)*HW-x,dy=(near.x+near.y)*HH-y;
  items.push({kind:22,depth:y+6,x:x-Math.sign(dx)*32,y:y+(dy>0?46:-69),site,owner});
}
function villageLabel(c,g,item,zoom){
  const {site,owner,x,y}=item,team=g.playerTeam??0;
  c.save();c.translate(x,y);c.scale(1/zoom,1/zoom);
  const caption=owner==null?site.name:zoom<.9?'3/3  '+bonus:site.name+'  '+bonus;
  const w=owner==null||zoom<.9?90:132;
  c.fillStyle='#142526ed';c.fillRect(-w/2,-9,w,19);
  c.textAlign='center';c.font='bold 11px Segoe UI';c.fillStyle=owner==null?'#f6ddac':'#ffebaa';
  c.fillText(caption,0,4,w-7);
  for(let i=0;i<site.farms.length;i++){
    const f=farmView(g,site.farms[i],team);
    c.fillStyle=f.ownerAlliance==null&&!f.contested?'#92856b':markerColor(g,f);
    c.fillRect(-w/2+i*w/3,9,w/3-1,3);
  }
  c.restore();
}

export function farmGround(c,g,v,bounds,items,low=false){
  const tiny=v.zoom<.21,compact=v.zoom<.62||low&&v.zoom<.84;
  for(const site of farmVillages(g))villageGround(c,g,v,bounds,site,items);
  for(const f of g.farms||[]){
    const x=(f.x-f.y)*HW,y=(f.x+f.y)*HH;
    if(x<bounds.left-112||x>bounds.right+112||y<bounds.top-56||y>bounds.bottom+100)continue;
    const info=farmView(g,f,g.playerTeam??0),color=markerColor(g,info);
    if(tiny){
      if(!f.village||info.contested||info.capture)smallMark(c,x,y,2.7/v.zoom,color,false);
      continue;
    }
    const sprites=patches[f.id%3]||bake(f.id%3);
    if(compact){
      c.drawImage(sprites.small,x-100,y-76,200,132);
      smallMark(c,x+22,y-42,3.3/v.zoom,color,false);
      if(info.capture){
        c.fillStyle='#201e16';c.fillRect(x-34,y+7,68,3/v.zoom);
        c.fillStyle=colorFor(g,info.claimant);c.fillRect(x-34,y+7,68*info.capture,3/v.zoom);
      }
      continue;
    }
    const art=v.zoom<1.4?sprites.medium:sprites;
    c.drawImage(art.field,x-100,y-53,200,106);
    if(info.contested||info.capture||!low&&v.zoom>=.86){
      c.save();c.beginPath();c.ellipse(x,y,HW*Math.SQRT2*f.radius,HH*Math.SQRT2*f.radius,0,0,Math.PI*2);
      c.lineWidth=1.4/v.zoom;c.strokeStyle=color;c.globalAlpha=(info.contested||info.capture) ? .95 : .56;
      c.setLineDash([6/v.zoom,4/v.zoom]);c.stroke();c.restore();
    }
    items.push({kind:22,depth:y+3,x,y,info,art,color,grouped:!!f.village,front:f.village&&y>(f.cx+f.cy)*HH+70});
  }
}

export function farmMill(c,g,item,zoom,low){
  if(item.site)return villageLabel(c,g,item,zoom);
  const {art,info,color,x,y}=item;
  c.save();c.translate(x,y);c.drawImage(art.farm,-52,-69,104,88);
  c.save();c.translate(-19,-31);c.scale(.89,1);
  c.rotate(g.time*.48+info.id);c.drawImage(art.sail,-23,-23,46,46);c.restore();
  line(c,20,-29,20,-58,'#453021',2.2);line(c,19.5,-32,19.5,-58,'#efcd81',.8);
  poly(c,[[20,-57],[41,-54],[36,-50],[41,-45],[20,-48]],color,'#422719',1.2);
  if(zoom>=(item.grouped?1.28:.83)||info.capture||info.contested){
    const scale=1/zoom;
    c.translate(0,item.front?72:-62);c.scale(scale,scale);
    c.fillStyle='#142526ed';c.fillRect(-40,-16,80,17);
    c.textAlign='center';c.font='bold 10px Segoe UI';c.fillStyle='#fff0ba';
    c.fillText(info.contested?'CONTESTED':info.unseen?'FARM  ?':info.ownerAlliance==null?'FARM':'FARM  '+income,0,-5);
    c.fillStyle=color;c.fillRect(-40,0,80,1.7);
    if(info.capture){
      c.fillStyle='#2f221b';c.fillRect(-36,1,72,4);
      c.fillStyle=colorFor(g,info.claimant);c.fillRect(-36,1,72*info.capture,4);
    }
  }
  c.restore();
}

export function farmMap(c,g,scale,ox,oy){
  const compact=scale*HW<1.18;
  const team=g.playerTeam??0;
  for(const v of farmVillages(g)){
    const id=villageOwner(g,v,team);
    const color=v.farms.some(f=>farmView(g,f,team).contested)?'#ff8152':colorFor(g,id);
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
