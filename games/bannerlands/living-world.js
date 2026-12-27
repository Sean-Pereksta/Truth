import {farmFootprint} from './farms.js';
import {dwelling} from './site-art.js';
import {forestDepth} from './lands.js';
// The sky follows campaign time, including pauses and reconnections. Settings
// are private to the display. Nothing here mutates a tile or advances game RNG.
const forecasts={
  clear:[0,.18,0,0,0], overcast:[0,.42,0,.08,.94], rain:[.48,.55,0,.08,.82],
  downpour:[.9,.72,0,.14,.92], snow:[0,.38,1,.22,.64], fog:[0,.08,0,.95,.42],
  wind:[0,.92,0,0,.25], storm:[1,1,0,.26,1]
};
const hours={dawn:5.7,morning:9,afternoon:14,sunset:18.5,night:23};
const qualityNames=['performance','mobile','balanced','high','ultra'];
const clamp=n=>Math.max(0,Math.min(1,n));
const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a,b,f)=>a+(b-a)*f;
const hash=(x,y,s=0)=>{
  let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s+1,1274126177);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
};
export const worldSettings={weather:'dynamic',light:'cycle',quality:'auto'};
export function bindWorldSettings(doc){
  for(const key of Object.keys(worldSettings)){
    const el=doc.getElementById(key+'Select');
    if(!el)continue;
    const name='bannerlands.world.'+key;
    try{
      const saved=globalThis.localStorage?.getItem(name);
      if(saved&&Array.from(el.options).some(o=>o.value===saved))el.value=saved;
    }catch{}
    worldSettings[key]=el.value;
    el.addEventListener('change',()=>{
      worldSettings[key]=el.value;
      try{globalThis.localStorage?.setItem(name,el.value);}catch{}
    });
  }
}

// Several seconds of headroom are required to add detail back, so the terrain
// caches don't oscillate when a device is close to its frame budget.
// Scale only the battlefield backing store. HUD text and pointer positions
// stay in CSS pixels, including when automatic detail changes during combat.
export function battlefieldPixelRatio(level,deviceRatio){
  return Math.min(deviceRatio||1,[1,1.25,1.75,2,2][level]??2);
}

export function updateQuality(ui,fps,dt,playing=true){
  let level=qualityNames.indexOf(ui.quality);
  if(level<0){
    const adaptive=ui.adaptiveQuality??={level:globalThis.navigator?.maxTouchPoints>0?1:3,slow:0,fast:0};
    const target=adaptive.level>=2?45:26;
    if(playing){
      adaptive.slow=fps<target?adaptive.slow+dt:0;
      adaptive.fast=fps>(adaptive.level===0?34:56)?adaptive.fast+dt:0;
      if(adaptive.slow>1.2||adaptive.fast>7){
        adaptive.level=Math.max(0,Math.min(3,adaptive.level+(adaptive.slow>1.2?-1:1)));
        adaptive.slow=adaptive.fast=0;
      }
    }
    level=adaptive.level;
  }
  ui.qualityLevel=level;
  ui.lowDetail=level===0;
  return level;
}

const temperate=['clear','wind','overcast','rain','downpour','fog','clear','overcast','storm','rain','clear','fog'];
const alpine=['clear','fog','snow','wind','overcast','rain','storm','snow','clear','wind','snow','clear'];
export function worldClimate(g,settings=worldSettings){
  const t=Math.max(0,g?.time||0),seed=Number(g?.config?.seed)||0;
  const cold=['highlands','mountain-crown'].includes(g?.landscape?.id);
  const chart=cold?alpine:temperate;
  // An opening spell of morning sunshine, then 45–60 s weather fronts.
  const span=45+15*hash(seed,1),slot=Math.floor(t/span),ease=ramp(0,10,t-slot*span);
  const forecast=i=>i<=0?'clear':chart[(i+Math.floor(hash(seed,3)*chart.length))%chart.length];
  const manual=Object.hasOwn(forecasts,settings.weather);
  const weather=manual?settings.weather:forecast(slot);
  const from=forecasts[manual?weather:forecast(slot-1)],to=forecasts[weather];
  const [rain,wind,snow,fog,overcast]=to.map((v,i)=>mix(from[i],v,ease));
  const hour=hours[settings.light]??((7.25+t/22.5)%24);
  const night=1-ramp(4,7,hour)+ramp(17.5,20.75,hour);
  const dawn=1-ramp(0,2.55,Math.abs(hour-5.85));
  const sunset=1-ramp(0,2.45,Math.abs(hour-18.35));
  const strike=t%9-(2+hash(Math.floor(t/9),seed)*5);
  const thunder=weather==='storm'&&strike>=0&&strike<.8?Math.exp(-strike*4.6)*rain:0;
  return {weather,hour,night,dawn,sunset,rain,snow,wind,fog,overcast,thunder};
}

const meadow=9,steppe=10,marsh=11,beach=12,snowfield=13;
const roads=new Set(['kingsroad','crownlands','mountain-crown']);
const tileAt=(g,x,y)=>x>=0&&x<g.W&&y>=0&&y<g.H?g.tiles[y*g.W+x]:null;
const axes=[[0,-1],[1,0],[0,1],[-1,0]];
const noise=(x,y,seed)=>{
  const a=Math.floor(x),b=Math.floor(y),u=ramp(0,1,x-a),v=ramp(0,1,y-b);
  return mix(mix(hash(a,b,seed),hash(a+1,b,seed),u),mix(hash(a,b+1,seed),hash(a+1,b+1,seed),u),v);
};

// Append five surface classes to the renderer's original nine. Roads, cover,
// fields and the bridge approaches remain available to the original painter.
export function addBiomes(surface,g,frames){
  if(!surface||!frames)return;
  const {ids,materials,bridgeApproaches}=surface;
  const map=g.landscape?.id,seed=g.config?.seed||0,cold=map==='highlands'||map==='mountain-crown';
  const coastal=map==='coast',wet=['riverlands','four-rivers','twin-lakes'].includes(map);
  // Soft, map-scale washes break up repeated brush marks. Sample the entire
  // map with a shared origin so differently sized chunk edges line up.
  if(globalThis.document?.createElement){
    const wash=surface.light=document.createElement('canvas');
    wash.width=g.W;wash.height=g.H;
    const c=wash.getContext('2d'),pixels=c.createImageData(g.W,g.H);
    for(let i=0;i<ids.length;i++){
      const {x,y}=g.tiles[i];
      const v=noise(x*.11,y*.13,seed^81)-.5+.45*(noise(x*.32,y*.25,seed^448)-.5);
      // The canopy shades the ground. Warm the open edge facing the same
      // northwest light as the roofs, leaving roads and water untouched.
      const wooded=g.tiles[i].terrain==='forest';
      const shelter=wooded&&forestDepth(g,g.tiles[i])===2;
      const exposure=v+(wooded?(shelter?-.46:-.06):0);
      const light=exposure>0;
      pixels.data[i*4]=light?243:22;
      pixels.data[i*4+1]=light?211:42;
      pixels.data[i*4+2]=light?126:65;
      pixels.data[i*4+3]=Math.abs(exposure)*(light?78:110);
    }
    c.putImageData(pixels,0,0);
  }
  materials.push(...frames.slice(0,5));
  if(roads.has(map)){
    materials[4]=frames[5];surface.cartway=null;
  }
  if(coastal)materials[6]=frames[3];
  for(let i=0;i<ids.length;i++){
    if(ids[i]!==0||bridgeApproaches.has(i))continue;
    const {x,y,terrain}=g.tiles[i];
    const n=noise(x*.088,y*.088,seed)+.22*(noise(x*.35,y*.35,seed^57)-.5);
    const latitude=y/g.H;
    if(cold&&latitude<.22+n*.28-(terrain==='hill'?-.05:.06)){
      ids[i]=snowfield;continue;
    }
    if(coastal||wet){
      const shore=axes.some(([dx,dy])=>tileAt(g,x+dx,y+dy)?.terrain==='water');
      if(coastal&&(shore||n<.24||latitude>.72+n*.22)){ids[i]=beach;continue;}
      if(wet&&(shore&&n>.32||n<.18)){ids[i]=marsh;continue;}
    }
    if(terrain==='hill')ids[i]=n>.54?steppe:2;
    else if(n>.68||latitude>.84&&n>.46)ids[i]=steppe;
    else if(n<.42)ids[i]=meadow;
  }
}

function cartRoute(g,x,y,axis){
  const dx=axis==='y'?0:1,dy=1-dx;
  let from=0,to=0;
  while(from>-7&&tileAt(g,x+(from-1)*dx,y+(from-1)*dy)?.feature==='road')from--;
  while(to<7&&tileAt(g,x+(to+1)*dx,y+(to+1)*dy)?.feature==='road')to++;
  return to-from>=5?{dx,dy,from,to}:null;
}

// Geometry is indexed once per map. A 16×16 sector queries no game state and
// a moving camera never scans all tiles for waves, settlements or wildlife.
export function prepareWorld(g,fields,surface){
  const chunks=new Map(),seed=g.config?.seed||0,map=g.landscape?.id;
  const anchor=(kind,x,y,variant,scale=1,route=null)=>{
    if((kind==='farm'||kind==='fold'||kind==='ruin')&&farmFootprint(g,x+.5,y+.5,true))return;
    const key=(x>>4)+(y>>4)*256;
    if(!chunks.has(key))chunks.set(key,[]);
    const phase=hash(x,y,seed+22)*40;
    const px=x+.5,py=y+.5;
    const scatter=kind==='grass'||kind==='wave'?.6:0;
    chunks.get(key).push({kind,x:px+scatter*(hash(x,y,seed+4)-.5),y:py+scatter*(hash(x,y,seed+5)-.5),variant,scale,route,phase});
  };
  for(let i=0;i<g.tiles.length;i++){
    const tile=g.tiles[i],{x,y,terrain,feature}=tile,r=hash(x,y,seed+97);
    if(feature){
      if(feature==='road'&&r>.989){
        const route=cartRoute(g,x,y,tile.featureAxis);
        if(route)anchor('merchant',x,y,r>.995?13:12,.33,route);
      }
      continue;
    }
    if(terrain==='water'){
      const west=tileAt(g,x-1,y)?.terrain==='hill',north=tileAt(g,x,y-1)?.terrain==='hill';
      const bank=west||north;
      if(bank&&x>1&&y>1&&x<g.W-2&&y<g.H-2&&r>(map==='coast'?.34:.78)&&
         axes.every(([u,v])=>!tileAt(g,x+u,y+v)?.feature)){
        anchor('rock',x-(west?.34:0),y-(north?.34:0),r>.87?5:4,.59+r*.2);
      }else if(r>.55)anchor('wave',x,y,0);
      continue;
    }
    if(terrain==='mountain')continue;
    if(terrain==='forest'){
      if(r>.966)anchor('birds',x,y,0);
      continue;
    }
    if(surface?.bridgeApproaches.has(i))continue;
    if(fields?.[i]&1&&fields[i]&8){
      // Rotating windmills identify functioning capture sites only.
      const variant=!g.farms?.length&&r<.37?14:r<.68?0:1;
      anchor('farm',x+1,y+1,variant,variant===14?.67:.61);
      anchor('fold',x+2,y+1,3,.67);
      continue;
    }
    if(fields?.[i])continue;
    if(r>.996&&axes.every(([u,v])=>{
      const neighbor=tileAt(g,x+u,y+v);
      return neighbor&&neighbor.terrain!=='water'&&!neighbor.feature;
    })){
      if(terrain==='hill')anchor('ruin',x,y,2,.55);
      else anchor('farm',x,y,r>.998?0:1,.6);
    }else if(r<.15&&surface?.ids[i]!==snowfield&&surface?.ids[i]!==beach){
      anchor('grass',x,y,surface?.ids[i]===marsh||r<.084?6:7,.16+hash(x,y,seed+9)*.24);
    }
  }
  return chunks;
}

function blit(c,atlas,index,x,y,width){
  c.drawImage(atlas,index%4*192,(index>>2)*192,192,192,x-width*.5,y-width*(75/96),width,width);
}
function dot(c,color,x,y,rx,ry){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
}
const visibleAt=(g,x,y)=>!g.config?.fogOfWar||!!g.vision?.isVisible(g.playerTeam??0,x,y);
const activeAt=(effects,point)=>effects.some(({f})=>(f.x-point.x)**2+(f.y-point.y)**2<7*7);

function farmland(c,atlas,p,X,Y,time,sky,level,visible,alarmed){
  const {variant,scale}=p;
  if(variant===14)blit(c,atlas,variant,X,Y,96*scale);
  else{
    dwelling(c,variant,X+9*scale,Y-5*scale,scale*1.12);
    dwelling(c,variant===0?3:2,X-13*scale,Y+2*scale,scale*.77);
  }
  if(variant===14){
    // Windmill axle is fixed on the tower. Only the sails rotate.
    c.save();c.translate(X,Y-34*scale);c.rotate((visible?time*.72:0)+p.phase);
    blit(c,atlas,15,0,27*scale*.78,96*scale*.78);c.restore();
  }else if(visible&&level>0){
    const sx=X+20*scale,sy=Y-34*scale;
    if(!alarmed)for(let j=0;j<4;j++){
      const f=(time*.24+j/4)%1;
      dot(c,'rgba(224,212,190,'+(.26*(1-f))+')',sx+f*(7+sky.wind*15),sy-f*17,1.2+f*3,1.1+f*3);
    }
    if(sky.night>.09){
      const glow=c.createRadialGradient(X-7,Y-4,.25,X-7,Y-4,9);
      glow.addColorStop(0,'rgba(255,204,104,'+sky.night*.76+')');glow.addColorStop(1,'rgba(239,141,38,0)');
      c.fillStyle=glow;c.fillRect(X-16,Y-13,18,18);
      dot(c,'#ffda87',X-7,Y-4,1,1.4);
    }
  }
  if(!visible||level<1||sky.night>.82)return;
  const path=Math.sin(time*.65);
  const offset=alarmed?0:14;
  if(!alarmed||path>.72)blit(c,atlas,8+Math.floor(time*2)%2,X+path*offset,Y+(alarmed?0:11),18);
}

function birds(c,X,Y,time,phase,alarmed){
  const flight=(time+phase)%19;
  if(!alarmed&&flight>6)return;
  const progress=alarmed?flight%6:flight;
  c.beginPath();c.lineWidth=1.1;c.strokeStyle='#25332bcd';
  for(let j=0;j<4;j++){
    const x=X+progress*21-j*7,y=Y-42-progress*11+j%3*4;
    const h=Math.sin(time*9+j*.8)*2.5;
    c.moveTo(x-3,y-h);c.lineTo(x,y);c.lineTo(x+3,y-h);
  }
  c.stroke();
}

const budgets=[16,45,80,130,190];
export function drawWorldSurface(c,r,g,v,bounds,range,scene,effects){
  if(!r.countryArt||!r.countryChunks||v.zoom<.42)return;
  const level=r.qualityLevel,sky=r.sky,atlas=r.countryArt;
  const hz=[5,10,14,20,30][level],time=Math.floor(g.time*hz)/hz;
  let decorBudget=v.zoom<.68?12:budgets[level],waveBudget=budgets[level];
  const buildings=scene.buildings.filter(b=>b.hp>0&&!b.remembered);
  c.save();
  const columns=Math.ceil(g.W/16),rows=Math.ceil(g.H/16);
  const x0=Math.max(0,(range.x0-7)>>4),x1=Math.min(columns-1,(range.x1+7)>>4);
  const y0=Math.max(0,(range.y0-7)>>4),y1=Math.min(rows-1,(range.y1+7)>>4);
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
    const chunk=r.countryChunks.get(i+j*256);
    if(!chunk)continue;
    for(const p of chunk){
      let x=p.x,y=p.y;
      const t=time+p.phase,kind=p.kind;
      if(kind==='merchant'){
        if(level===0||v.zoom<.68)continue;
        const {dx,dy,from,to}=p.route,step=mix(from,to,.5+.5*Math.sin(t*.17));
        x+=step*dx;y+=step*dy;
      }
      const X=(x-y)*28,Y=(x+y)*14;
      if(X<bounds.left||X>bounds.right||Y<bounds.top||Y>bounds.bottom)continue;
      if(kind==='wave'){
        if(waveBudget<=0||v.zoom<.52||!visibleAt(g,x,y))continue;
        waveBudget--;
        const drift=(t*.34)%1,a=.045+.20*Math.sin(drift*Math.PI);
        const width=2+4*(1+Math.sin(p.phase*4));
        const xx=X+(drift-.5)*19,yy=Y+Math.sin(x+y)*4;
        c.globalAlpha=a;c.strokeStyle='#bcffff';c.lineWidth=.9;
        c.beginPath();c.moveTo(xx-width,yy);c.quadraticCurveTo(xx-2,yy-.95,xx+width*.53,yy-.3);
        if(width>7){c.moveTo(xx,yy+3);c.lineTo(xx+5,yy+2);}c.stroke();c.globalAlpha=1;
        continue;
      }
      if(kind==='grass'){
        if(decorBudget<=0||v.zoom<.85||!visibleAt(g,x,y))continue;
        decorBudget--;
        c.save();c.translate(X,Y);c.transform(1,0,.24*sky.wind*Math.sin(time*2+x*.4+y*.3),1,0,0);
        blit(c,atlas,p.variant,0,0,p.scale*96);c.restore();
        continue;
      }
      const visible=visibleAt(g,x,y);
      if(kind==='birds'){
        if(visible&&level>=2&&v.zoom>=.78)birds(c,X,Y,time,p.phase,activeAt(effects,p));
        continue;
      }
      if(kind==='rock'){
        blit(c,atlas,p.variant,X,Y,p.scale*96);
        if(visible&&p.variant===5&&level>0){
          for(let l=0;l<8;l++){
            const f=(t*1.75+l*.19)%1;
            dot(c,'#e1f5eb91',X+Math.sin(17*l)*5,Y-21+f*23,.55,2.8);
          }
        }
        continue;
      }
      if(buildings.some(b=>(b.x-x)**2+(b.y-y)**2<(b.type==='keep'?28:3)))continue;
      if(kind==='ruin')blit(c,atlas,2,X,Y,p.scale*96);
      else if(kind==='farm')farmland(c,atlas,p,X,Y,t,sky,level,visible,visible&&activeAt(effects,p));
      else if(kind==='fold'){
        blit(c,atlas,3,X,Y,p.scale*96);
        if(visible&&level>0){
          const close=activeAt(effects,p)?2:7;
          blit(c,atlas,11,X-Math.cos(t*.35)*close,Y-2,20);
          blit(c,atlas,10,X+Math.sin(t*.4)*close,Y+4,13);
        }
      }else if(kind==='merchant'&&visible&&!activeAt(effects,{x,y})){
        c.save();c.translate(X,Y+Math.sin(t*6)*.7);
        c.scale(Math.sign(Math.cos(t*.17))*(p.route.dx?1:-1),1);
        blit(c,atlas,p.variant,0,0,p.variant===12?34:20);c.restore();
      }
    }
  }
  c.restore();
}

function cloudCanvas(){
  const image=document.createElement('canvas');image.width=352;image.height=160;
  const ctx=image.getContext('2d');
  for(let i=0;i<16;i++){
    const x=82+hash(i,3)*188,y=61+hash(i,5)*41,r=36+hash(i,4)*24;
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,'rgba(213,228,219,.47)');grad.addColorStop(1,'rgba(213,228,219,0)');
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  return image;
}

const precipBudget=[45,105,180,285,405];
const wrap=(value,size)=>((value%size)+size)%size;
export function drawWorldSky(c,r,g,v){
  const s=r.sky,w=v.w,h=v.h,level=r.qualityLevel,t=g.time;
  c.save();
  // One broad diagonal gradient for dawn, long evening light and blue night.
  // The field stays readable, even with heavy rain and tactical overlays.
  const warm=Math.max(s.dawn,s.sunset);
  if(s.night>.002||warm>.002||s.overcast>.002){
    const strength=.33*s.night+.09*s.overcast+.135*warm;
    const a=c.createLinearGradient(0,0,w,h*.6);
    a.addColorStop(0,'rgba('+Math.round(24+221*warm)+','+Math.round(45+95*warm)+','+Math.round(88-35*warm)+','+strength+')');
    a.addColorStop(1,'rgba(16,31,70,'+strength+')');
    c.fillStyle=a;c.fillRect(0,0,w,h);
  }
  if(s.fog>.04){
    c.fillStyle='rgba(198,211,205,'+(.13*s.fog)+')';c.fillRect(0,0,w,h);
    if(level>0){
      const cloud=r.weatherCloud??=cloudCanvas();
      c.globalAlpha=s.fog*.20;
      for(let i=0;i<4+level;i++){
        const x=wrap(hash(i,5)*w+t*(9+i*.23)-v.x*v.zoom*.12,w+660)-660;
        const y=wrap(hash(i,13)*h-v.y*v.zoom*.12,h+240)-240;
        c.drawImage(cloud,x,y,660,240);
      }
      c.globalAlpha=1;
    }
  }
  if(s.thunder>.07&&!r.reducedMotion){
    c.fillStyle='rgba(205,223,255,'+s.thunder*.115+')';c.fillRect(0,0,w,h);
  }
  if((s.rain+s.snow)>.03){
    const snow=s.snow>s.rain;
    const count=Math.ceil(precipBudget[level]*(snow?s.snow:s.rain)*Math.min(1.5,w*h/700000));
    c.lineCap='round';c.lineWidth=snow?2.2:1;
    c.strokeStyle=snow?'rgba(251,251,250,.74)':'rgba(208,232,239,.42)';
    c.beginPath();
    for(let i=0;i<count;i++){
      const depth=.6+.6*hash(i,21),drift=snow?Math.sin(i+t)*12:0;
      const x=wrap(hash(i,74)*w+t*depth*s.wind*(snow?58:160)+drift-v.x*v.zoom*.16,w+16)-8;
      const y=wrap(hash(i,55)*h+t*depth*(snow?46:430)-v.y*v.zoom*.16,h+16)-8;
      c.moveTo(x,y);c.lineTo(x+(snow?.3:4*s.wind*depth),y+depth*(snow?.7:11));
    }
    c.stroke();
  }
  c.restore();
}
