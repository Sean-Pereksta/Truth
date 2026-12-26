import {farmFootprint} from './farms.js';
import {CityAtlas,cityStyle,dice,line,oval,poly,glow,deckHeights,battlementLift} from './city-art.js';
import {HALF_TILE_WIDTH as HW,HALF_TILE_HEIGHT as HH} from './projectile-flight.js';
import {worldClimate} from './living-world.js';

const iso=(x,y)=>({x:(x-y)*HW,y:(x+y)*HH});
const square=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const clamp=x=>Math.max(0,Math.min(1,x));
const districtRadius=[0,3.1,4.25,5.25,6.45];
const dimensions=[0,76,96,118,140];
const names=['','VILLAGE','TOWNSHIP','BOROUGH','CITY','CAPITAL'];
const cityRadius=b=>districtRadius[b.appearance?.stage||b.stage||1]+((b.appearance?.city||b.cityLevel||1)-1)*.15;
const keepSize=b=>dimensions[b.appearance?.stage||b.stage||1]+((b.appearance?.city||b.cityLevel||1)-1)*4;
const royalCourt=['monument','fountain','market','forge','hall','garden','market','house','hall'];
const groundOkay=t=>t&&!t.feature&&!['mountain','water','forest'].includes(t.terrain);
const gates=new Set(['gatehouse','great_gatehouse','drawbridge']);
const sharedYards=['market','house','house','garden','tent','hall','house','forge','market','watch','house'];
const armedYards=['tent','crates','picket','tent','watch','picket','paddock'];
const siteYards={
  spear_camp:['picket','tent'],warband_camp:['target','crates'],
  range:['target','crates'],barracks:['tent','crates'],stables:['paddock','crates'],
  workshop:['forge','crates'],tower:['fire','crates'],dragonspire:['fire','forge']
};
const nearby=(p,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1));
  return (p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;
};
function roadClear(g,a,b){
  const steps=Math.ceil(Math.sqrt(square(a,b))*2);
  for(let i=1;i<=steps;i++){
    const tile=g.tileAt(a.x+(b.x-a.x)*i/steps,a.y+(b.y-a.y)*i/steps);
    if(!tile||tile.terrain==='water'||tile.terrain==='mountain'||['bridge','pass','ford'].includes(tile.feature))return false;
  }
  return true;
}
// A pure plan built from the player's known structures and public geography.
// Plots are cosmetic and are vacated when a real building occupies the site.
export function planDistrict(g,k,buildings){
  const stage=k.appearance?.stage||k.stage||1,level=k.appearance?.city||k.cityLevel||1,radius=cityRadius(k),style=cityStyle(g.teams[k.team]);
  const plots=[],roads=[],seed=k.id*37+Math.round(k.x*13+k.y*73);
  // A changed footprint must not reroll the rest of the neighborhood.
  const plotSeed=p=>seed+Math.round(p.x*100)*4099+Math.round(p.y*100)*19;
  const footprints=buildings.filter(b=>b.hp>0&&square(k,b)<121);
  const posts=footprints.filter(b=>b.team===k.team&&b.id!==k.id&&!b.fort&&b.type!=='keep'&&square(k,b)<(radius+1.5)**2);
  const breaches=k.breaches||[],gateways=footprints.filter(b=>b.fort===k.id&&gates.has(b.type));
  const road=(a,b,width=1)=>{
    if(roadClear(g,a,b))roads.push({a:{x:a.x,y:a.y},b:{x:b.x,y:b.y},width});
  };
  for(const [x,y]of [[-1,0],[1,0],[0,1],[0,-1]]){
    const gate=gateways.filter(b=>(b.x-k.x)*x+(b.y-k.y)*y>.5&&Math.abs((b.x-k.x)*y+(b.y-k.y)*x)<.55)
      .sort((a,b)=>square(b,k)-square(a,k))[0];
    const d=gate?Math.min(radius+1.5,Math.sqrt(square(k,gate))+.5):radius;
    road(k,{x:k.x+x*d,y:k.y+y*d},1);
  }
  for(const b of [...posts,...gateways])if(square(k,b)<(radius+1.5)**2)road(k,b,.76);
  if(stage>=2){
    const reach=stage===4?3.42:2.48;
    for(const side of [-1,1]){
      road({x:k.x-reach,y:k.y+side*reach},{x:k.x+reach,y:k.y+side*reach},.68);
      road({x:k.x+side*reach,y:k.y-reach},{x:k.x+side*reach,y:k.y+reach},.68);
    }
  }
  function put(p,type,scale,nearRoad=false){
    const tile=g.tileAt(p.x,p.y);
    if(!groundOkay(tile)||farmFootprint(g,p.x,p.y)||plots.some(a=>square(a,p)<(.39*(scale+a.scale)+.18)**2)
      ||footprints.some(a=>square(a,p)<((a.type==='keep'?1.14:(a.radius||.5))+.36*scale)**2)
      ||breaches.some(a=>square(a,p)<1.1)
      ||!nearRoad&&roads.some(({a,b,width})=>nearby(p,a,b)<(.17*width+.21*scale)**2))return false;
    const id=plots.length,r=dice(plotSeed(p));
    plots.push({...p,type,id,scale,flip:r()<.5,seed:r()*18});
    return true;
  }
  // Keep military and trade props attached to the building that earns them.
  for(const b of posts){
    const types=siteYards[b.type]||(/stabl|paddock|corral/.test(b.type)?['paddock']:['crates']);
    for(const [index,type] of types.entries())for(let j=0;j<9;j++){
      const angle=(j+1+(b.id%2)*3+index*2)*Math.PI/4;
      const p={x:b.x+Math.cos(angle)*1.08,y:b.y+Math.sin(angle)*1.08};
      if(put(p,type,.88))break;
    }
  }
  const special=stage===1?['fire','watch','tent','picket','picket','tent']:stage===2?['market','watch',style.plot,'forge']:
    stage===3?['market','forge','house','hall',style.plot,'watch','paddock']:
    ['fountain','monument','garden',style.plot,'market','market','hall','forge','garden','watch','garden',style.plot];
  if(level>1)special.unshift(...(level===5?royalCourt:['market','house','forge',style.plot]));
  const candidates=[];
  const reach=Math.ceil(radius);
  for(let dx=-reach;dx<=reach;dx++)for(let dy=-reach;dy<=reach;dy++){
    if(Math.hypot(dx,dy)>radius||Math.hypot(dx,dy)<1.55)continue;
    const r=dice(seed+dx*4567+dy*257),p={x:k.x+dx+r()*.32-.16,y:k.y+dy+r()*.32-.16};
    const water=style.plot==='quay'||style.plot==='waterwheel'||style.plot==='crossing';
    if(water&&stage>=2&&[[1,0],[0,-1],[-1,0],[0,1]].some(([x,y])=>g.tileAt(p.x+x,p.y+y)?.terrain==='water')){
      if(put(p,style.plot,1.15))continue;
    }
    candidates.push({p,order:r()*3+Math.hypot(dx,dy)*.4});
  }
  candidates.sort((a,b)=>a.order-b.order);
  let n=0;
  for(const {p}of candidates){
    const r=dice(plotSeed(p)+221);
    if(n>=[0,7,17,30,51][stage]+(level-1)*3)break;
    const types=stage===1?armedYards:sharedYards;
    const type=special[n]||types[Math.floor(r()*types.length)];
    // Keep tall buildings away from the front of the central entrance.
    if(Math.abs(p.x-k.x-p.y+k.y)<.65&&p.x+p.y>k.x+k.y&&square(k,p)<10){
      put(p,stage===1?'fire':'garden',.78);continue;
    }
    if(put(p,type,.87+r()*.24))n++;
  }
  const mainRoads=roads.slice();
  for(const plot of plots){
    let best=3.6,end=null;
    for(const {a,b}of mainRoads){
      const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((plot.x-a.x)*dx+(plot.y-a.y)*dy)/(dx*dx+dy*dy||1));
      const dest={x:a.x+t*dx,y:a.y+t*dy},cost=square(plot,dest);
      if(cost<best){best=cost;end=dest;}
    }
    if(end)road(plot,end,.37);
  }
  return {plots,roads,stage,radius};
}
function bakeRoads(k,plan){
  const span=Math.ceil((plan.radius+2.2)*HW*1.65),surface=document.createElement('canvas');
  surface.width=span*2;surface.height=span;
  const c=surface.getContext('2d'),r=dice(k.id);
  c.translate(span,span/2);c.scale(1,.5);c.lineCap='round';
  const xy=p=>{const a=iso(p.x-k.x,p.y-k.y);a.y*=2;return a;};
  const stone=plan.stage>=3;
  // Worn earth and uneven cobbles join individual paths into little courts.
  for(const point of [{x:k.x,y:k.y,keep:true},...plan.plots]){
    const p=xy(point),extent=point.keep?72:stone?32:25;
    const dust=c.createRadialGradient(p.x,p.y,0,p.x,p.y,extent);
    dust.addColorStop(0,stone?'#b8a48aef':'#b49263dd');
    dust.addColorStop(.67,stone?'#8f7a5a92':'#aa935887');dust.addColorStop(1,'#bba47800');
    oval(c,p.x,p.y,extent,extent,dust);
    for(let j=0;j<(stone?45:21);j++){
      const x=p.x+(r()-.5)*extent*1.6,y=p.y+(r()-.5)*extent*1.6;
      c.fillStyle=r()<.5?'#48362750':'#ffda9454';c.fillRect(x,y,1+r()*4,.76+r()*2);
    }
  }
  for(const {a,b,width}of plan.roads){
    const p=xy(a),q=xy(b),length=Math.hypot(q.x-p.x,q.y-p.y),w=(stone?17:13)*width;
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(q.y-p.y,q.x-p.x));
    line(c,0,0,length,0,'#5c462841',w+8);line(c,0,0,length,0,stone?'#7b6e58':'#a38655',w+2);
    line(c,0,0,length,0,stone?'#a39477':'#b99869',w);
    for(let side=-1;side<=1;side+=2){
      line(c,0,side*w*.39,length,side*w*.39,stone?'#dfcaa3':'#84623770',stone?1.7:1);
      for(let i=0;i<length;i+=3)oval(c,i,side*(w*.6+r()*3),1+r()*2,r()*2,r()<.5?'#aa8b5f8a':'#5f542772');
    }
    if(stone){
      for(let y=-w*.42;y<w*.3;y+=3.9){
        for(let x=r()*3;x<length;x+=6){
          c.fillStyle=r()<.5?'#d8c9ab9a':'#766c5f8c';c.fillRect(x,y,5.2,3.3);
        }
      }
    }else for(let i=0;i<length;i++)oval(c,r()*length,r()*w-w/2,r()*2,.65,r()<.5?'#62462b66':'#f5dc9e88');
    c.restore();
  }
  for(const plot of plan.plots){
    const p=xy(plot);
    const g=c.createRadialGradient(p.x,p.y,1,p.x,p.y,21*plot.scale);
    g.addColorStop(0,'#694d2b86');g.addColorStop(.57,'#92734739');g.addColorStop(1,'#967a4900');
    oval(c,p.x,p.y,23,23,g);
  }
  return surface;
}
function walk(c,x,y,t,color,builder=false){
  const stride=builder?0:Math.sin(t*9)*1.5,swing=builder?Math.sin(t*7)*3:stride;
  oval(c,x,y,3.2,1.4,'#191d245a');
  for(const sign of [-1,1])line(c,x,y-4,x+sign*(.75+stride),y,'#493225',1.1);
  poly(c,[[x-1.25,y-8],[x+1.3,y-8],[x+2.3,y-3],[x-2.3,y-3]],color,'#3c2f24',.65);
  oval(c,x,y-9,1.55,1.8,'#c49870');oval(c,x,y-10,1.7,1,builder?'#bf8a4c':'#583727');
  line(c,x+1,y-7,x+2+swing*.45,y-6-swing,'#d7ad85',1);
  if(builder){line(c,x+2,y-5-swing,x+4,y-8-swing,'#593827',.9);line(c,x+3,y-9-swing,x+5,y-8-swing,'#463e35',1.9);}
}
function horse(c,t){
  const a=Math.sin(t*.9),x=a*8,b=Math.cos(t*.9)<0?-1:1;
  c.save();c.translate(x,-6);c.scale(b,1);
  for(let j=0;j<4;j++){
    const dx=j<2?-3:3;
    line(c,dx,0,dx+Math.sin(t*6+j*1.8),4.5,'#412a1e',1);
  }
  oval(c,0,-1.2,5,2.6,'#593120');oval(c,-.3,-1.9,4.5,1.9,'#9a5432');
  line(c,3,-1,5,-6.2,'#78422d',3.4);line(c,4,-6,7.5,-4.8,'#b3673f',2.4);
  line(c,-4,-2,-6,2+Math.sin(t),'#34261f',1.65);c.restore();
}
function flame(c,x,y,t,scale=1){
  const h=(5+Math.sin(t*12)+Math.cos(t*19))*scale;
  glow(c,x,y-1,12*scale,'#ff831ea1');
  oval(c,x,y-h*.4,2.4*scale,h*.58,'#f17b20');
  oval(c,x+.35,y-h*.37,1.15*scale,h*.48,'#fff29b');
}
function smoke(c,x,y,t,dark=false){
  c.save();const alpha=c.globalAlpha;
  for(let i=0;i<5;i++){
    const f=(t*.42+i*.2)%1;
    c.globalAlpha=alpha*(1-f)*.45;
    oval(c,x+f*f*13+Math.sin(t*2+f*8)*1.7,y-24*f,1.5+5*f,2+6*f,dark?'#3a302c':'#d7cabc');
  }
  c.restore();
}
function flag(c,r,team,t,x,y,size){
  c.save();c.translate(x,y);c.scale(size,size);
  line(c,0,2,0,-34,'#443220',2.4);line(c,-.4,0,-.4,-34,'#edce81',.74);oval(c,0,-35,1.7,1.7,'#ffdf8d');
  const wave=i=>Math.sin(i*.4-t*4.25)*2.1*i/25-i*.035;
  for(let i=0;i<27;i++){
    const top=wave(i)-33,bottom=top+17-(i>21?(i-21)*.86:0);
    line(c,i,top,i,bottom,team.teamColor||team.color,1.32);
    line(c,i,top,i,bottom,'rgba(20,15,20,'+(.24+.23*Math.cos(i*.4-t*4.25))+')',1.25);
    line(c,i,top,i+1,wave(i+1)-33,'#f6cd77',.75);line(c,i,bottom,i+1,bottom-.54,'#f6cd77',.8);
  }
  r.drawHouseCrest(c,team,11,-24.8+wave(11),15);
  c.restore();
}
function scaffold(c,h,t,worker){
  for(const x of [-13,0,13]){
    line(c,x,x*.5+3,x,x*.5-h,'#483025',2.5);line(c,x-.4,x*.5+3,x-.4,x*.5-h,'#d19d61',.72);
  }
  for(let y=0;y<h;y+=9){
    line(c,-14,-7-y,14,7-y,'#523421',2.6);line(c,-14,-8-y,14,6-y,'#e0ad6d',1);
    line(c,-13,-7-y,0,-9-y,'#b88149',1);line(c,0,-y,13,-2-y,'#d8a470',1);
  }
  if(worker)walk(c,-9,5,t,'#dca566',true);
}
function fracture(c,x,y,h,n){
  const r=dice(n);
  for(let i=0;i<6;i++){
    const u=x+(r()-.5)*5,v=y+h/6;
    line(c,x+.7,y,u+.7,v,'#d0af87',.9);line(c,x,y,u,v,'#2e201a',1.35);
    if(i%3===0)line(c,x,y,x+4,y-2,'#39281d',.84);
    x=u;y=v;
  }
}
export function damagedFacade(c,b,t,w,h,low){
  const health=clamp(b.hp/b.maxHp);
  if(health>.78)return;
  const lowWall=h<33;
  fracture(c,-w*.19,-h*.52,h*.38,b.id);
  if(health<.52){
    fracture(c,w*.18,-h*.47,h*.37,b.id+12);
    if(!low&&!b.remembered)smoke(c,w*.18,-h*.43,t+b.id,true);
  }
  if(health<.28){
    if(!low&&!b.remembered)flame(c,-w*.17,-h*.49,t+b.id,lowWall?.9:1.35);
    for(let j=-5;j<=5;j++)oval(c,j*1.45,3+Math.abs(j%3),1.6+Math.abs(j%2),1.5,j%2?'#8d7557':'#655343');
  }
}
// Reveal an irregular breach in the actual sprite, leaving the ground and any
// troops behind it visible. Avoid compositing modes that erase the map.
function damagedOutline(c,b,w,h,base){
  const health=b.hp/b.maxHp;
  if(health>=.5)return;
  const dir=b.id%2?-1:1,drop=health<.24?.7:.43;
  c.beginPath();c.moveTo(-dir*w,-h*1.65);c.lineTo(-dir*w*.16,-h*1.65);
  for(const [x,f]of [[-.15,.19],[-.06,.11],[.02,drop],[.16,drop-.15],[.25,drop+.08],[.38,drop-.2],[1,drop-.19]])c.lineTo(dir*w*x,base-h*(1-f));
  c.lineTo(dir*w,h);c.lineTo(-dir*w,h);c.closePath();c.clip();
}
function paintCell(c,cell,scale=1){
  if(cell.image){
    const {image,left,top,width,height,ax,ay,wall}=cell;
    const u=scale/3;
    if(wall){
      line(c,-14*scale,-5*scale,14*scale,9*scale,'#24161965',8*scale);
      line(c,-15*scale,-4*scale,13*scale,10*scale,'#493d32',3*scale);
      line(c,-15*scale,-5*scale,13*scale,9*scale,'#c3ad87',.9*scale);
    }
    else if(!cell.water){
      oval(c,2*scale,0,width*u*.52,width*u*.21,'#1c151b40');
      oval(c,0,0,width*u*.4,width*u*.15,'#21162250');
    }
    c.drawImage(image,left,top,width,height,-ax*u,-ay*u,width*u,height*u);
    return;
  }
  const h=cell.height/3;
  c.drawImage(cell,-32*scale,(18-h)*scale,64*scale,h*scale);
}
function inBounds(p,bounds,border=0){
  return p.x>bounds.left-border&&p.x<bounds.right+border&&p.y>bounds.top-border&&p.y<bounds.bottom+border;
}

// One controller per Renderer. Reconciliation uses stable ids, since a
// multiplayer snapshot can replace a complete building object every tick.
export class CityDistricts{
  constructor(){
    this.atlas=new CityAtlas();this.districts=new Map();this.transitions=new Map();this.facades=new Map();
    this.drawList=[];this.workers=0;this.night=0;this.far=false;
  }
  portrait(canvas,type,team){
    const cell=this.atlas.get(team,type),c=canvas.getContext('2d');
    const {width:w,height:h}=canvas;
    c.clearRect(0,0,w,h);
    c.imageSmoothingQuality='high';
    if(cell.image){
      const {image,left,top,width,height}=cell,s=Math.min((w-8)/width,(h-8)/height);
      c.drawImage(image,left,top,width,height,(w-width*s)/2,(h-height*s)/2,width*s,height*s);
    }else{
      // The fallback painter uses centered 3x canvases.
      const top=deckHeights[type]+19,scale=Math.min((w-6)/53,(h-6)/(top+14));
      c.save();c.translate(w/2,h/2+(top-14)*scale/2);
      paintCell(c,cell,scale);c.restore();
    }
  }
  layout(c,g,scene,bounds,zoom,low,building){
    if(g!==this.source){
      this.source=g;this.districts.clear();this.transitions.clear();this.facades.clear();
    }
    this.drawList.length=0;
    this.workers=low?0:38;this.low=low;this.far=zoom<.28;
    this.night=worldClimate(g).night;this.building=building;
    this.zoom=zoom;
    if(this.far)return;
    const visible=scene.buildings,municipal=new Set();
    for(const k of visible){
      if(k.type!=='keep'||k.hp<=0)continue;
      const p=iso(k.x,k.y);
      if(!inBounds(p,bounds,300))continue;
      const team=g.teams[k.team];if(!team)continue;
      // Cache geometry, never transient damage or hidden enemy positions.
      let stamp=(k.appearance?.stage||k.stage||1)+'|'+(k.appearance?.city||k.cityLevel||1)+'|'+k.team+'|'+k.x+'|'+k.y+'|'+(k.breaches?.length||0);
      for(const b of visible){
        const distance=square(k,b);
        if(b.hp>0&&distance<121){
          stamp+='|'+b.id+','+b.type+','+b.x+','+b.y;
          if(!b.fort&&b.team===k.team&&distance<(cityRadius(k)+1.5)**2)municipal.add(b.id);
        }
      }
      let d=this.districts.get(k.id);
      if(!d||d.stamp!==stamp){
        const plan=planDistrict(g,k,visible);
        // Preserve the character of surviving plots when walls fall or a
        // neighboring workshop is lost. A new growth phase may add buildings.
        if(d){
          const old=new Map(d.plots.map(p=>[p.x+'|'+p.y,p]));
          for(const p of plan.plots){
            const prior=old.get(p.x+'|'+p.y);
            if(prior){
              if(d.stage===plan.stage&&d.city===(k.appearance?.city||k.cityLevel||1))p.type=prior.type;
              p.born=prior.born;
            }else p.born=g.time;
          }
        }
        d={...plan,city:k.appearance?.city||k.cityLevel||1,stamp,surface:bakeRoads(k,plan)};
        if(this.districts.size>=30)this.districts.delete(this.districts.keys().next().value);
        this.districts.set(k.id,d);
      }
      c.save();if(k.remembered)c.globalAlpha*=.36;
      c.drawImage(d.surface,p.x-d.surface.width*.5,p.y-d.surface.height*.5);c.restore();
      for(const plot of d.plots){
        // Adaptive quality can simplify motion, never change the town layout.
        const point=iso(plot.x,plot.y);
        if(inBounds(point,bounds))this.drawList.push({depth:point.y,kind:21,plot,p:point,team,k});
      }
      if(!low&&!k.remembered&&k.hp>k.maxHp*.3){
        for(let i=0;i<Math.min(d.stage+d.city,d.roads.length);i++){
          const {a,b}=d.roads[i],t=g.time+i*4+k.id;
          const f=.64+.31*Math.sin(t*.27);
          const point=iso(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f);
          if(inBounds(point,bounds))this.drawList.push({depth:point.y,kind:21,walker:true,t,p:point,team,k});
        }
      }
      for(const rubble of k.breaches||[]){
        const point=iso(rubble.x,rubble.y);
        if(!inBounds(point,bounds)||g.config?.fogOfWar&&!g.isVisibleTo(g.playerTeam??0,rubble))continue;
        c.save();c.translate(point.x,point.y);
        if(rubble.axis==='y')c.scale(-1,1);
        paintCell(c,this.atlas.get(team,'breach'));
        const age=g.time-rubble.at;
        if(!k.remembered&&!low&&age<2.4){
          const alpha=c.globalAlpha;
          for(let i=0;i<8;i++){
            c.globalAlpha=alpha*clamp(1-age*.43)*.36;
            oval(c,Math.sin(i)*age*12,Math.cos(i)*age*4-9*age,6+age*4,4+age*4,'#baa689');
          }
        }
        c.restore();
      }
    }
    // Forward posts outside a keep's district still receive a working yard.
    // Only inspect the immediate neighbours of posts inside the viewport.
    if(!low){
      const posts=visible.filter(b=>!municipal.has(b.id)&&!b.fort&&b.type!=='keep'&&b.hp>0&&inBounds(iso(b.x,b.y),bounds,50));
      if(posts.length){
        const occupied=new Set(),cell=(x,y)=>Math.floor(y)*g.W+Math.floor(x);
        for(const b of visible)if(b.hp>0)occupied.add(cell(b.x,b.y));
        for(const item of this.drawList)if(item.plot)occupied.add(cell(item.plot.x,item.plot.y));
        for(const b of posts){
          const types=siteYards[b.type]||(/stabl|paddock|corral/.test(b.type)?['paddock']:['crates']);
          for(const [index,type]of types.entries()){
            for(let i=0;i<4;i++){
              const angle=(i+index+b.id%4)*Math.PI*.5;
              const x=b.x+Math.cos(angle)*1.24,y=b.y+Math.sin(angle)*1.24;
              if(occupied.has(cell(x,y))||!groundOkay(g.tileAt(x,y)))continue;
              occupied.add(cell(x,y));
              const p=iso(x,y),plot={type,id:index,x,y,scale:.97,flip:index===0,seed:b.id};
              this.drawList.push({depth:p.y,kind:21,plot,p,team:g.teams[b.team],k:b});
              break;
            }
          }
        }
      }
    }
  }
  prop(c,item,g,selectedColumns){
    const {plot,p,team,k}=item;
    c.save();c.translate(p.x,p.y);
    if(item.walker){walk(c,0,0,item.t,team.color);c.restore();return;}
    const t=g.time+plot.seed,live=!this.low&&!k.remembered;
    let blocked=this.building;
    if(!blocked)for(let x=Math.floor((p.x-24)/48);x<=Math.floor((p.x+24)/48);x++){
      if(selectedColumns.get(x)?.some(a=>a.y<=p.y&&a.y>p.y-45&&Math.abs(a.x-p.x)<24)){blocked=true;break;}
    }
    if(blocked||k.remembered)c.globalAlpha*=.33;
    if(plot.born!=null)c.globalAlpha*=clamp((g.time-plot.born)*.55);
    if(live&&['market','house','forge','hall','watch'].includes(plot.type))
      oval(c,plot.scale*8,plot.scale*3,plot.scale*16,plot.scale*5,'#1d252459');
    c.scale(plot.flip?-plot.scale:plot.scale,plot.scale);
    if(live&&plot.type==='paddock')horse(c,t);
    paintCell(c,this.atlas.get(team,plot.type));
    if(live){
      if(plot.type==='fire'||plot.type==='beacon'){
        flame(c,0,plot.type==='fire'?-1:-32,t,1.35);
        if(plot.type==='fire')smoke(c,0,-5,t);
      }
      if(plot.type==='forge'){
        smoke(c,8,-20,t);
        if(this.workers>0){walk(c,-9,3,t,'#85694a',true);this.workers--;}
      }
      if(plot.type==='paddock'||plot.type==='market'||plot.type==='target'){
        walk(c,Math.sin(t*.83)*8,5+Math.sin(t*.45)*1.8,t,plot.type==='target'?team.color:'#9f673c');
      }
      if(plot.type==='fountain')for(let j=0;j<5;j++){
        const f=(t*1.3+j*.2)%1;oval(c,(j%2?1:-1)*f*9,-16-10*f+22*f*f,.65,.87,'#c7f2fa');
      }
      if(this.night>.1&&['house','hall','market','forge'].includes(plot.type)){
        c.globalAlpha*=this.night;glow(c,4,-7,13,'#ffaf4ea0');
      }
    }
    c.restore();
  }
  fort(c,r,b,g,team){
    const t=b.remembered?(b.lastSeen||0):g.time,p=iso(b.x,b.y),h=deckHeights[b.type],progress=b.progress??1;
    const active=!this.low&&!this.far&&!b.remembered;
    c.save();c.translate(p.x,p.y);
    if(h>4&&progress>0){
      const run=Math.min(14,h*.36)*progress;
      oval(c,run,2+run*.28,17,7,'#15202252');
    }
    if(b.axis==='y')c.scale(-1,1);
    if(progress<1){
      poly(c,[[-19,-3],[-8,-9],[19,4],[8,10]],'#876542','#e3bd74',.9);
      for(const x of [-15,-6,6,14])line(c,x,x*.5-2,x,x*.5+3,'#583a27',2);
    }
    c.save();
    if(progress<1){
      // Grow to the actual finial, so tall roofs never pop in at completion.
      const cell=this.atlas.frame(team,b.type,!!b.open);
      const top=cell?cell.ay/3:h+25;
      c.beginPath();c.rect(-32,12-progress*(top+12),64,110);c.clip();
    }else if(h>4)damagedOutline(c,b,32,h+8,4);
    if((b.type==='drawbridge'||b.type.endsWith('gatehouse'))&&active){
      let state=this.transitions.get(b.id);
      if(!state||state.open!==b.open){
        state={open:b.open,at:state?t:t-1};
        if(this.transitions.size>=220)this.transitions.delete(this.transitions.keys().next().value);
        this.transitions.set(b.id,state);
      }
      const f=clamp((t-state.at)/.52);
      if(f<1){
        // The leaf rises about the hinge while the old aperture fades out.
        c.save();c.globalAlpha*=1-f;
        if(b.type==='drawbridge')c.transform(1,b.open?f*.53:-f*.53,0,1,0,-f*3);
        paintCell(c,this.atlas.get(team,b.type,!b.open));c.restore();c.globalAlpha*=f;
      }
    }
    paintCell(c,this.atlas.get(team,b.type,!!b.open));c.restore();
    if((progress>.14&&progress<1)||b.repairing||b.upgrading){
      const worker=active&&this.workers>0;
      scaffold(c,Math.max(7,(h+6)*progress),t+b.id,worker);
      if(worker)this.workers--;
    }
    if(progress>=1&&h>4)damagedFacade(c,b,t,31,h,this.low);
    if(active&&progress===1){
      if(b.type==='signal_tower')flame(c,0,-h-5,t,1.7);
      if(b.type==='repair_yard')smoke(c,8,-23,t);
      if(b.type.endsWith('gatehouse')||b.type==='guard_tower'){
        flame(c,-10,-h*.45-5,t,.68);
        if(this.night>.1)glow(c,-10,-h*.45-5,21,'rgba(255,161,57,'+this.night*.58+')');
      }
    }
    if(progress<1||b.hp<b.maxHp*.86||gates.has(b.type)){
      const ratio=progress<1?progress:clamp(b.hp/b.maxHp);
      c.fillStyle='#1b272a';c.fillRect(-10,9,20,2.75);
      c.fillStyle=progress<1?'#e4be6e':ratio<.4?'#e48046':gates.has(b.type)&&!b.open?'#dd905d':'#96c491';
      c.fillRect(-9.5,9.5,19*ratio,1.65);
    }
    if(!b.remembered&&(b.dragonBurnUntil||g.dragonBurns?.size))r.drawBurningVictim(c,g,b,0,-h*.35,true);
    c.restore();
  }
  keep(c,r,b,g,team){
    const stage=b.appearance?.stage||b.stage||1,city=b.appearance?.city||b.cityLevel||1,defense=b.appearance?.defense||b.defenseLevel||1;
    const size=keepSize(b),at=b.appearance?.at??0;
    let model=this.facades.get(b.id);
    if(!model||model.at!==at){
      const previous=model;
      model={size,stage,at,from:previous?.size??size,fromStage:previous?.stage??stage,damage:previous?.damage||0};
      this.facades.set(b.id,model);
    }
    const fraction=clamp((g.time-at)/2.8),fade=fraction*fraction*(3-2*fraction);
    const width=model.from+(size-model.from)*fade;
    // Keep a new outpost visually separate from the recruitment hall.
    const frame=(stage===1&&this.atlas.frame(team,'outpost'))||r.houseKeepFrames[team.sigil];
    const t=b.remembered?(b.lastSeen||0):g.time,p=iso(b.x,b.y),color=team.teamColor||team.color;
    const h=Math.min(width*1.1,width*frame.height/frame.width);
    const w=h*frame.width/frame.height;
    const health=clamp(b.hp/b.maxHp);
    c.save();c.translate(p.x,p.y);
    // The keep rises on a coursed stone terrace, including the opening outpost.
    const span=w*.53,rise=3+stage,lip=span*.36;
    oval(c,w*.11,3,w*.57,w*.2,'#19222242');
    poly(c,[[-span,1],[0,1+lip],[0,1+lip+rise],[-span,1+rise]],'#9e8562','#4d4034');
    poly(c,[[0,1+lip],[span,1],[span,1+rise],[0,1+lip+rise]],'#584d40','#342c28');
    poly(c,[[-span,1],[0,1-lip],[span,1],[0,1+lip]],'#82735b','#c4ab80');
    if(!this.far){
      for(let i=-5;i<=5;i++){
        const x=i*span/6,y=1+lip*(1-Math.abs(i)/6);
        line(c,x,y+1,x,y+rise,'#3029239c',.9);
      }
      // Paving follows the projected diagonals. The stair bridges the
      // exposed lip at the front of the court.
      for(let i=-4;i<=4;i++){
        const x=i*span/7,y=1+lip*(1-Math.abs(i)/7);
        line(c,x,y,x+(i<0?1:-1)*span/7,y-lip/7,'#5149399e',.86);
        line(c,x,y-1,x+(i<0?1:-1)*span/7,y-lip/7-1,'#caba9670',.8);
      }
      for(let i=0;i<4;i++){
        const y=lip*.58+i*(rise+lip*.45)/4,half=span*.18+i;
        poly(c,[[-half,y],[half,y],[half+1,y+3],[-half-1,y+3]],'#ad9877','#514335',.85);
        line(c,-half,y,half,y,'#e3c695',.9);
      }
      oval(c,1,-1,w*.43,w*.12,'#23141a52');
    }
    // The ancestral keep, in its original painted house livery. At higher
    // stages add enclosed halls, elevated bastions and twin royal standards.
    if(stage===1&&defense===1){
      for(const side of [-1,1]){
        c.save();c.translate(24*side,3);c.scale(-side,1);
        paintCell(c,this.atlas.get(team,'picket'),.96);c.restore();
      }
    }
    if(stage>=2||defense>=2){
      for(const side of [-1,1]){
        c.save();c.translate(w*.41*side,-w*.14);
        const post=defense>=4?'guard_tower':defense>=3?'archer_tower':defense===2?'fort_watchtower':stage===2?'watch':'inner_keep';
        paintCell(c,this.atlas.get(team,post),(stage===4?1.25:.95)+(defense-1)*.06);
        c.restore();
      }
    }
    if(city===5){
      const f=r.houseProductionFrames?.[team.sigil];
      if(f)for(const side of [-1,1]){
        c.save();c.translate(w*.49*side,-w*.06);c.scale(side,1);
        c.drawImage(f.image,f.left,f.top,f.width,f.height,-30,-60*f.height/f.width,60,60*f.height/f.width);
        c.restore();
      }
    }
    c.save();
    // Repairs can hover at half health. Only change the missing masonry
    // once the keep has moved well past the previous damage threshold.
    model.damage=health<.24||model.damage===2&&health<.32?2:health<.5||model.damage>0&&health<.61?1:0;
    if(model.damage)damagedOutline(c,{id:b.id,hp:model.damage===2?.2:.4,maxHp:1},w,h,10);
    if(model.fromStage===1&&stage>1&&fade<1){
      const old=this.atlas.frame(team,'outpost');
      if(old){
        const alpha=c.globalAlpha;
        c.globalAlpha=alpha*(1-fade);
        c.drawImage(old.image,old.left,old.top,old.width,old.height,-w/2,10-h,w,h);
        c.globalAlpha=alpha*fade;
      }
    }
    c.drawImage(frame.image,frame.left,frame.top,frame.width,frame.height,-w/2,10-h,w,h);
    c.restore();
    if(stage===1&&frame.ax&&!model.damage)r.drawHouseCrest(c,team,0,10-h*.48,w*.21);
    if(!model.damage){
      if(!this.low)flag(c,r,team,t,0,22-h,stage===4?1.15:.55+stage*.08);
      else r.flag(c,0,21-h,color,t,.48);
    }
    if(defense>=2){
      // Wing walls are part of the keep sprite. Freestanding defenses use
      // their own world positions, collisions and health bars.
      const masonry=defense===2?'reinforced_palisade':defense===3?'stone_wall':'reinforced_wall';
      for(const side of [-1,1]){
        c.save();c.translate(w*.29*side,6);c.scale(-side,1);
        paintCell(c,this.atlas.get(team,masonry),.62+w/480);
        c.restore();
      }
      if(defense===5)paintCell(c,this.atlas.get(team,'great_gatehouse',true),.77+w/400);
    }
    if((city===5||defense>=4)&&!this.low)for(const side of [-1,1])flag(c,r,team,t+side,w*.42*side,-w*.43,.62);
    damagedFacade(c,b,t,w,h,this.low);
    if(!b.remembered&&!this.low){
      for(const side of [-1,1]){
        const x=side*w*.16,y=10-h*.23;
        flame(c,x,y,t+side,.68);
        if(this.night>.1)glow(c,x,y,29,'rgba(255,159,57,'+this.night*.62+')');
      }
    }
    if(b.repairing)scaffold(c,h*.45,t,!this.low);
    if(!b.remembered&&(b.dragonBurnUntil||g.dragonBurns?.size))r.drawBurningVictim(c,g,b,0,10-h*.34,true);
    if(!this.far){
      const y=-h-(stage===4?37:26);
      c.fillStyle='#10202cec';c.fillRect(-44,y,88,16);
      c.textAlign='center';c.font='bold 8px Segoe UI';c.fillStyle='#fae4ae';
      c.fillText(names[b.cityLevel||1]+' · '+Math.ceil(b.hp),-5,y+9);
      poly(c,[[29,y+2],[41,y+2],[40,y+9],[35,y+12],[30,y+9]],'#253745','#edcf8c',.9);
      c.fillStyle='#fff6d9';c.fillText(b.defenseLevel||1,35,y+9);
      c.fillStyle='#55372a';c.fillRect(-43,y+13,86,2);c.fillStyle=color;c.fillRect(-43,y+13,86*health,2);
    }
    c.restore();
  }
  drawStructure(c,r,b,g){
    const team=g.teams[b.team];
    if(!team)return false;
    if(Object.hasOwn(deckHeights,b.type)){this.fort(c,r,b,g,team);return true;}
    if(b.type==='keep'&&r.houseKeepFrames?.[team.sigil]&&(!b.restoredCastle||(b.appearance?.stage||b.stage)>1||(b.appearance?.defense||b.defenseLevel)>1)){
      this.keep(c,r,b,g,team);return true;
    }
    return false;
  }
}
export function cityHitbox(b,frame){
  if(Object.hasOwn(deckHeights,b.type))return {drawWidth:b.type.endsWith('gatehouse')?40:33,drawHeight:deckHeights[b.type]+(b.type==='inner_keep'?28:25)};
  if(b.type==='keep')return {drawWidth:keepSize(b),drawHeight:keepSize(b)*1.1};
  if(frame&&(b.type==='range'||b.type==='barracks'))return {drawWidth:frame.drawWidth*.72,drawHeight:frame.drawHeight*.72};
  return frame;
}
export function wallFoot(g,u,p){
  const lift=battlementLift(g,u);
  if(lift)p.y-=lift;
  return lift;
}
