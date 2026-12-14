import {DRAGON_BREATH_SECONDS} from './directional-art.js';
import {dragonMouthOffsets} from './dragon-art.js';
import {HALF_TILE_WIDTH,HALF_TILE_HEIGHT} from './projectile-flight.js';

// Layout shared with source/art/bake-fire.py. The older square grid of
// sixteen breath frames remains usable during a service worker update.
const jetW=448,jetH=200,flameW=112,flameH=160;
function packedScale(sheet){
  if(!sheet)return 0;
  const scale=sheet.width/(jetW*4);
  return (scale===1||scale===.5)&&sheet.height===(4*jetH+6*flameH)*scale?scale:0;
}

// Upright flames, soot and sparks are one precomposed sprite. Rows 0–2
// burn at ground level. Rows 3–5 wrap around a moving soldier's shoulders.
export function drawPackedFlame(c,sheet,frame,variant,x,y,w,h){
  const scale=packedScale(sheet);
  if(!scale)return false;
  c.drawImage(sheet,(frame&15)*flameW*scale,(jetH*4+variant*flameH)*scale,flameW*scale,flameH*scale,x-w*.5,y-h*.825,w,h);
  return true;
}

let radiance;
function glow(c,x,y,rx,ry){
  if(!radiance){
    radiance=document.createElement('canvas');
    radiance.width=radiance.height=96;
    const ctx=radiance.getContext('2d');
    const halo=ctx.createRadialGradient(48,48,0,48,48,47);
    halo.addColorStop(0,'#fffccadc');
    halo.addColorStop(.16,'#ffbe3d99');
    halo.addColorStop(.47,'#fa711442');
    halo.addColorStop(1,'#f1410000');
    ctx.fillStyle=halo;ctx.fillRect(0,0,96,96);
  }
  c.drawImage(radiance,x-rx,y-ry,rx*2,ry*2);
}

export function createScorchBed(){
  const tile=document.createElement('canvas');
  tile.width=tile.height=96;
  const c=tile.getContext('2d');
  const shade=c.createRadialGradient(48,48,0,48,48,47);
  shade.addColorStop(0,'rgba(108,43,20,.50)');
  shade.addColorStop(.52,'rgba(72,40,28,.31)');
  shade.addColorStop(.84,'rgba(43,30,22,.18)');
  shade.addColorStop(1,'rgba(43,30,22,0)');
  c.fillStyle=shade;c.fillRect(0,0,96,96);
  for(let i=0;i<8;i++){
    const angle=i*2.39996,r=Math.sqrt((i+.5)/8)*35;
    const x=48+r*Math.cos(angle),y=48+r*Math.sin(angle),radius=9+i%4;
    const coal=c.createRadialGradient(x,y,1,x,y,radius);
    coal.addColorStop(0,'rgba(249,107,26,.3)');
    coal.addColorStop(.35,'rgba(193,64,18,.24)');
    coal.addColorStop(1,'rgba(137,44,18,0)');
    c.fillStyle=coal;c.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  // Fragments of char and ember flecks across the cooling edge.
  for(let i=1;i<=72;i++){
    const a=i*2.39996,r=10+((i*47)%31),x=48+Math.cos(a)*r,y=48+Math.sin(a)*r;
    c.fillStyle=i%4?'#39201764':'#ffc151bd';
    c.fillRect(x,y,.75+i%3,1+i%2);
  }
  return tile;
}

// Build these once while loading the artwork. A compact resident sheet avoids
// resampling the 3.15 MP WebP for every shoulder, every frame. The sixteen
// ground frames include the char, embers and differently timed fire tongues.
const patchW=192,patchH=144;
async function bakedTexture(canvas){
  // Immutable snapshots let the renderer reuse one texture instead of
  // synchronizing a writable source canvas at every crop.
  if(globalThis.createImageBitmap){
    try{return await globalThis.createImageBitmap(canvas);}catch{/* Older webviews can draw the canvas directly. */}
  }
  return canvas;
}
export async function prepareFireArt(sheet){
  const scorchBed=createScorchBed();
  if(packedScale(sheet)!==1)return {scorchBed,dragonFlame:sheet,compactFlame:null,groundFire:null};
  const half=document.createElement('canvas');
  half.width=sheet.width/2;half.height=sheet.height/2;
  half.getContext('2d').drawImage(sheet,0,0,half.width,half.height);
  const compactFlame=await bakedTexture(half);
  const groundFire=document.createElement('canvas');
  groundFire.width=4*patchW;groundFire.height=4*patchH;
  const c=groundFire.getContext('2d');
  for(let frame=0;frame<16;frame++){
    const x=(frame%4)*patchW+96,y=(frame>>2)*patchH+96;
    c.drawImage(scorchBed,x-66,y-33,132,66);
    // Back row first. All tongues stay inside their frame, even at full lift.
    for(let i=0;i<9;i++){
      const column=i%3,row=(i/3)|0;
      const px=x+(column-1)*(row===1?46:32)+5*Math.sin(i*4.5);
      const py=y+(row-1)*17+4*Math.cos(i*2.3);
      const phase=frame*Math.PI/8+i*2.4;
      const h=47+9*Math.cos(i*2.4)+6*Math.sin(phase);
      drawPackedFlame(c,compactFlame,frame+i*5,(column+row)%3,px+3*Math.sin(phase),py,h*.92,h);
    }
  }
  const [dragonFlame,atlas]=await Promise.all([bakedTexture(sheet),bakedTexture(groundFire)]);
  return {scorchBed,dragonFlame,compactFlame,groundFire:atlas};
}

export function drawGroundFire(c,atlas,x,y,rx,ry,frame,heat,grow){
  // Match the scorch footprint to the damaging radius even as the fire dies.
  const w=rx*patchW/66,h=ry*patchH/33;
  const alpha=c.globalAlpha;
  c.globalAlpha=alpha*(.6+.4*heat)*(.68+.32*grow);
  c.drawImage(atlas,(frame&3)*patchW,((frame&15)>>2)*patchH,patchW,patchH,x-w*.5,y-h*(2/3),w,h);
  c.globalAlpha=alpha;
}

// Bake a few upright tongues from different moments of the same flame atlas.
// Cropping the incandescent middle produces a broad burning base while the
// original frayed end remains free to roll upward. Reuse the baked frame at
// every ground contact or burning soldier with no per-frame gradients.
export function createGroundFlameFrame(sheet,frame,variant){
  const tile=document.createElement('canvas');
  if(packedScale(sheet)){
    tile.width=flameW;tile.height=flameH;
    drawPackedFlame(tile.getContext('2d'),sheet,frame,variant,flameW/2,132,flameW,flameH);
    return tile;
  }
  tile.width=88;tile.height=104;
  const c=tile.getContext('2d'),w=sheet.width/4,h=sheet.height/4;
  const tongues=variant===1?2:3;
  for(let i=0;i<tongues;i++){
    const seed=variant*2.52+i*3.91;
    const phase=(frame+variant*4+i*5)&15;
    const heat=.5+.5*Math.sin(phase/16*Math.PI*2+seed);
    const width=23+12*heat+(i===0?8:0),length=(i===0?67:44)+heat*12;
    const foot=44+(i===0?0:(i===1?-1:1)*(6+variant*2));
    const lean=(i===0?-.10:i===1?-.36:.27)+Math.sin(frame/16*Math.PI*2+seed)*.14;
    c.save();c.translate(foot,88);
    c.rotate(-Math.PI/2+lean);
    const offset=.32+.075*i;
    c.drawImage(sheet,w*((phase%4)+offset),h*(phase>>2),w*(1-offset),h,-4,-width*.5,length,width);
    c.restore();
  }
  c.globalCompositeOperation='destination-in';
  const edge=c.createLinearGradient(0,79,0,94);
  edge.addColorStop(0,'#fff');edge.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=edge;c.fillRect(0,0,88,104);
  c.globalCompositeOperation='destination-over';
  c.translate(44,86);c.scale(1,.42);
  const halo=c.createRadialGradient(0,0,0,0,0,34);
  halo.addColorStop(0,'rgba(255,172,64,.33)');
  halo.addColorStop(.5,'rgba(255,105,32,.18)');
  halo.addColorStop(1,'rgba(240,80,22,0)');
  c.fillStyle=halo;c.fillRect(-34,-34,68,68);
  return tile;
}

// Sixteen looping frames contain the hot jet, turbulent flame and softer
// smoke at its rim. Bend narrow strips along an arc from jaw to impact.
export function drawDragonBreath(c,ground,attack,row,age,lowDetail,sheet,airborne=0,jaw=dragonMouthOffsets[row]){
  if(!sheet||!(age>=0&&age<DRAGON_BREATH_SECONDS&&attack.distance>0))return;
  const [jawX,jawY]=jaw;
  const x=ground.x+jawX,y=ground.y+jawY-airborne;
  const endX=ground.x+(attack.dx-attack.dy)*attack.distance*HALF_TILE_WIDTH;
  const endY=ground.y+(attack.dx+attack.dy)*attack.distance*HALF_TILE_HEIGHT-4;
  const dx=endX-x,dy=endY-y,length=Math.hypot(dx,dy)||1;
  const nx=-dy/length,ny=dx/length;
  const texture=packedScale(sheet);
  const width=Math.min(1/Math.hypot(nx/75,ny/42),length*.44+18);
  // The core reaches the enemy first, then the billowing wake expands.
  const pulse=.85+.13*Math.sin(11*age)+.055*Math.sin(30*age+row);
  // At close quarters the snout can already project past the target.
  // Direct the short blast down instead of looping back up over the face.
  const lift=Math.min(29,10+length*.12,Math.abs(dx)*.42+length*.19)*Math.min(1,attack.distance/2.5);
  const front=Math.min(1,age/.15);
  const tail=Math.max(0,(age-(DRAGON_BREATH_SECONDS-.15))/.15);
  const span=front-tail;
  if(span<=0)return;
  const plume=width*pulse*(.58+.42*front);
  const frame=Math.floor(age*23+(attack.at||0)*7)&15;
  const w=sheet.width/4,h=texture?jetH*texture:sheet.height/4,sx=(frame%4)*w,sy=(frame>>2)*h;
  const scaleY=2*plume/h;
  const segments=length*span<36?1:lowDetail?2:4;
  c.save();c.globalAlpha*=Math.min(1,age*32,(DRAGON_BREATH_SECONDS-age)*15);
  if(tail===0)glow(c,x,y,15+8*pulse,14+7*pulse);
  if(!lowDetail){
    const t=tail+.64*span,r=13+plume*t;
    glow(c,x+dx*t,y+dy*t-lift*4*t*(1-t),r*1.46,r);
  }
  for(let i=0;i<segments;i++){
    const s0=i/segments,s1=(i+1)/segments;
    const t0=tail+s0*span,t1=tail+s1*span;
    const x0=x+dx*t0,y0=y+dy*t0-lift*4*t0*(1-t0);
    const x1=x+dx*t1,y1=y+dy*t1-lift*4*t1*(1-t1);
    const crop=w*(s1-s0);
    // Preserve a subpixel overlap when a steep descent foreshortens the jet.
    const overlap=i<segments-1?Math.min(crop*.14,.54*crop/(Math.hypot(x1-x0,y1-y0)||1)):0;
    c.save();
    c.transform((x1-x0)/crop,(y1-y0)/crop,nx*scaleY,ny*scaleY,x0-nx*plume,y0-ny*plume);
    c.drawImage(sheet,sx+w*s0,sy,crop+overlap,h,0,0,crop+overlap,h);
    c.restore();
  }
  // Debris fans out and cools on landing. Keep the turbulent wake on the
  // target even in a head-on view where the projected jet is very short.
  if(front>.82){
    const spread=Math.min(1,(age-.12)/.25);
    const flares=lowDetail?0:2,opacity=c.globalAlpha;
    glow(c,endX,endY,36+39*spread,21+17*spread);
    if(texture)for(let i=0;i<flares;i++){
      const side=2*i/(flares-1)-1;
      const heat=.72+.21*Math.sin(age*17+i*1.9);
      const height=(27+heat*21)*(1-.24*Math.abs(side));
      c.globalAlpha=opacity*heat;
      drawPackedFlame(c,sheet,frame+i*5,i%3,endX+side*spread*36,endY+5*Math.cos(i*2.4),height*.82,height);
    }
    c.globalAlpha=opacity;
    if(lowDetail){c.restore();return;}
    c.strokeStyle='#ffac37c2';c.lineCap='round';c.lineWidth=1.05;c.beginPath();
    for(let i=0;i<6;i++){
      const phase=(age*1.84+i*.618034)%1,theta=i*2.39996+row;
      const x1=endX+Math.cos(theta)*phase*47*spread,y1=endY+Math.sin(theta)*phase*19-145*phase*(1-phase);
      c.moveTo(x1,y1);
      c.lineTo(x1-Math.cos(theta)*1.8,y1+3.6*(1-phase*2));
    }
    c.stroke();
  }
  // Embers move independently of the flame texture. One batched stroke
  // renders them and no particles enter the simulation or network snapshot.
  c.strokeStyle='#ffdc86cd';c.lineCap='round';c.lineWidth=lowDetail?1.17:.84;c.beginPath();
  const sparks=lowDetail?3:9,seed=(attack.at||0)*3.17+row;
  for(let i=0;i<sparks;i++){
    const s=(age*1.4+i*.618034)%1,t=tail+s*span;
    const offset=Math.sin(i*2.39996+seed)*width*s*(.65+.42*Math.sin(i*3.3+age));
    const px=x+dx*t+nx*offset;
    const py=y+dy*t-lift*4*t*(1-t)+ny*offset-s*s*(7+(i%5)*5);
    c.moveTo(px,py);c.lineTo(px+dx/length*(.4+s*3),py+dy/length*1.8-1.6*s);
  }
  c.stroke();c.restore();
}
