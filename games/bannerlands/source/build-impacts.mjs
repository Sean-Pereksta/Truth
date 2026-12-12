// Rebuild with node source/build-impacts.mjs and @napi-rs/canvas.
// Everything here runs once offline. Each event costs one sprite in the client.
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {impactCell as cell,impactFrames as frames,impactRows} from '../battle-effects.js';
const {createCanvas}=createRequire(import.meta.url)(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');
const sheet=createCanvas(cell*frames,cell*Object.keys(impactRows).length);
const c=sheet.getContext('2d');
const {PI,sin,cos,sqrt,pow}=Math;
const tau=2*PI;
const clamp=v=>Math.max(0,Math.min(1,v));
let seed;
function rand(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return seed/4294967296;
}
function fill(color,a){
  c.globalAlpha=clamp(a);
  c.fillStyle=color;
  c.fill();
}
function poly(points,color,a=1){
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();fill(color,a);
}
function oval(x,y,w,h,col,a=1){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);fill(col,a);
}
function haze(x,y,w,h,col,a){
  const grad=c.createRadialGradient(x,y,0,x,y,w);
  grad.addColorStop(0,col);grad.addColorStop(.48,col+'94');grad.addColorStop(1,col+'00');
  c.save();c.translate(x,y);c.scale(1,h/w);c.translate(-x,-y);
  oval(x,y,w,w,grad,a);c.restore();
}
function shard(x,y,angle,length,width,col,a){
  c.save();c.translate(x,y);c.rotate(angle);
  poly([0,0,-length*.18,width*.5,-length,0,-length*.24,-width*.5],col,a);
  c.restore();
}
function glint(x,y,s,col,a,angle){
  haze(x,y,s,s,col,a*.73);
  for(let i=0;i<4;i++)shard(x,y,i*PI/2+angle,s*(i%2?.55:1),s*.19,'#ffffe3',a);
  oval(x,y,s*.14,s*.14,'#ffffff',a);
}
// Set the RNG back to the same state at every timestep. Position, rotation,
// brightness and lift change with age while a fragment keeps its identity.
function spray(t,amount,col,mode='radial'){
  for(let i=0;i<amount;i++){
    const theta=mode==='fan'?(rand()-.5)*1.94:rand()*tau;
    const age=clamp(t*(1+rand()*.75)-rand()*.085);
    const reach=(.43+rand()*.57)*(mode==='embers'?42:49);
    const dx=cos(theta)*reach,dy=sin(theta)*reach*(mode==='embers'?.38:.8);
    const lift=mode==='embers'?36*rand():8+16*rand();
    const x=dx*(1-(1-age)**2),y=dy*(1-(1-age)**2)-lift*age+(mode==='embers'?0:18*age*age);
    const angle=Math.atan2(dy*2*(1-age)-lift+(mode==='embers'?0:36*age),dx*2*(1-age));
    const width=(1.3+rand()*2.6)*(1-.5*age),length=(5+rand()*15)*(1-age)+2;
    const a=clamp((1-age)*2.5);
    haze(x,y,width*2.1,width*1.7,col,a*.55);
    shard(x,y,angle,length,width,col,a);
    shard(x,y,angle,length*.64,width*.6,'#fffbea',a);
  }
}
const earth={
  turf:['#463426','#987449','#e3c999','#bf9c69'],
  forest:['#352e20','#776339','#c5b483','#9d875e'],
  stone:['#39352f','#817e77','#e1d9c8','#b5aba0'],
  ford:['#415e63','#83aaa9','#f0fffa','#bad7d8'],
  smoke:['#2b2423','#4a3830','#b7a084','#78675e']
};
function plume(t,colors,style){
  const [dark,mid,light,body]=colors;
  const fan=style==='chargeImpact',water=style==='ford',smoke=style==='fire';
  const y0=fan?0:14;
  const progress=1-pow(1-t,3);
  const alpha=clamp((1-t)*1.55);
  haze(0,y0,12+progress*33,7+progress*13,dark,alpha*.57);
  for(let i=0;i<23;i++){
    const theta=fan?(rand()-.5)*2.1:i*2.4;
    const r=(.34+rand()*.66)*progress*(smoke?24:39);
    const lift=(smoke?30:water?22:13)*(rand()+.35);
    const x=cos(theta)*r+t*5-(fan?12:0),y=y0+sin(theta)*r*.43-lift*sqrt(t);
    const size=(.45+rand()*.55)*(5+progress*11+t*5);
    const a=alpha*(.44+rand()*.28);
    haze(x,y,size,size*.72,mid,a*.7);
    haze(x-1,y-2,size*.9,size*.78,body,a);
    for(let j=0;j<10;j++){
      const u=rand()*tau,d=size*rand()*.71,s=size*(.11+.36*rand());
      haze(x+cos(u)*d,y-4+sin(u)*d*.84,s,s*.86,j%3?light:body,a*(.16+rand()*.4));
    }
  }
  if(smoke)return;
  for(let i=0;i<38;i++){
    const theta=fan?(rand()-.5)*2:i*2.4;
    const age=clamp(t*(1+rand()*.72));
    const r=(.38+rand()*.62)*49*age;
    const x=cos(theta)*r,y=y0+sin(theta)*r*.4;
    const lift=(10+rand()*40)*4*age*(1-age);
    const a=clamp((1-age)*5);
    const w=(.42+rand()**2*3.8)*(water?.7:1);
    oval(x,y,w*1.3,w*.5,dark,a*.3);
    c.save();c.translate(x,y-lift);c.rotate(theta+age*7);
    if(water){
      oval(0,0,w,w*1.6,light,a);
    }else{
      poly([-w,-w*.6,0,-w,w,0,w*.32,w,-w*.7,w*.64],dark,a);
      poly([-w,-w*.6,0,-w,w,0,0,.24*w,-w*.7,.36*w],mid,a);
      poly([-w,-w*.6,0,-w,.73*w,-w*.2,-w*.36,-w*.21],light,a);
    }
    c.restore();
  }
}
function blaze(t){
  plume(t,earth.smoke,'fire');
  const a=clamp((1-t)*1.7);
  haze(0,11,49,29,'#ff6b0e',a*.87);
  for(let i=0;i<31;i++){
    const x=cos(i*2.4)*(5+rand()*27)*sqrt(t),y=12+sin(i*2.4)*9*sqrt(t);
    const height=(14+31*rand())*(1-.65*t);
    const w=(3+9*rand())*(1-.58*t);
    const curl=sin(t*8+i*5)*w*.65;
    const fade=clamp((.9-t-rand()*.2)*4);
    for(const [s,col] of [[1,'#dc4214'],[.75,'#ff8416'],[.46,'#ffd454'],[.28,'#fffaac']]){
      const h=height*s;
      c.beginPath();c.moveTo(x-w*s,y);
      c.bezierCurveTo(x-w*s*1.2,y-h*.52,x+curl,y-h*.55,x-curl,y-h);
      c.bezierCurveTo(x+w*s*.7+curl,y-h*.67,x+w*s*1.2,y-h*.31,x+w*s,y);
      c.quadraticCurveTo(x,y+w*s,x-w*s,y);
      fill(col,fade*.88);
    }
  }
  haze(0,6,32,20,'#fff597',clamp(1-2*t));
  c.translate(0,7);spray(t,31,'#ff8a20','embers');
}
function arc(t,start,angle,rx,ry,width,color,a){
  const points=[];
  for(let j=0;j<=1;j++)for(let i=0;i<=36;i++){
    const k=j?1-i/36:i/36,theta=start+k*angle;
    const d=j?width*sin(k*PI)*sqrt(k):0;
    points.push(cos(theta)*(rx-d),sin(theta)*(ry-d));
  }
  poly(points,color,a);
}
function technique(t,key){
  const a=clamp((1-t)*2),r=sqrt(t);
  if(key==='heal'||key==='poison'||key==='loot'){
    const loot=key==='loot',heal=key==='heal',color=loot?'#ffbd35':heal?'#78ecac':'#bbdc46';
    haze(0,10-29*t,34,35,color,.57*a);
    for(let i=0;i<12;i++){
      const x=(rand()-.5)*57+sin(i+t*5)*4,y=(rand()-.5)*33+26-t*45;
      const size=2+rand()*4;
      if(loot){
        if(i>4)continue;
        const w=2+5*Math.abs(cos(t*6+i));
        oval(x,y,w+1,8,'#884019',a);oval(x,y-1,w,7,'#ffc63a',a);
        oval(x-w*.16,y-2,w*.73,5,'#d5891b',a);oval(x,y-6,w*.57,1.6,'#fff7a1',a);
      }else if(heal){
        if(i<3){
          const s=i?8:13;
          c.globalAlpha=a;c.fillStyle='#ddffcb';
          c.fillRect(x-s,y-s*.28,s*2,s*.56);c.fillRect(x-s*.28,y-s,s*.56,s*2);
        }else glint(x,y,size,color,a,.15);
      }else{
        oval(x,y,size,size,'#d2eb57',a*.82);oval(x,y+1,size*.72,size*.7,'#577331',a);
        oval(x-1,y-size*.45,size*.35,size*.23,'#ffffcc',a);
      }
    }
  }else if(key==='guard'){
    const w=19+11*r;
    for(const [s,col] of [[1,'#c0fcff'],[.85,'#4787a0']]){
      c.beginPath();c.moveTo(0,-w*s);c.lineTo(w*s,-w*.63*s);
      c.quadraticCurveTo(w*s,w*.73*s,0,w*1.18*s);
      c.quadraticCurveTo(-w*s,w*.73*s,-w*s,-w*.63*s);
      fill(col,s===1?.68*a:.76*a);
    }
    glint(w*.8,-w*.5,19,'#a5ffff',a,.22);
  }else if(key==='snare'||key==='cripple'){
    for(let j=0;j<3;j++)arc(t,t*4+j*2,4.4,45-17*t-j*3,23-j*3,6,'#ffd28a',a);
    if(key==='cripple')for(let i=0;i<3;i++)shard((i-1)*15,10,PI*.5,36,6,'#ffaa4e',a);
  }else if(key==='shock'){
    for(let i=0;i<4;i++){
      c.rotate(PI/2);
      const x=8+sin(i+t*5)*7;
      poly([0,-12,x+1,-33,x-6,-34,x+7,-51,x,-37,x+10,-36],'#fff5a1',a);
    }
    spray(t,10,'#ffe152');glint(0,0,19,'#fff77a',a,.23);
  }else if(key==='fury'){
    for(let i=-1;i<=1;i++)shard(i*15,-14-24*t,-1.43,57,10,'#ff8038',a);
    spray(t,14,'#ff7935','embers');
  }else{
    const color=key==='finish'?'#ff7043':key==='pierce'?'#b3e5ff':'#ffcd82';
    c.rotate(key==='finish'?-.76:key==='pierce'?-.35:.23);
    if(key==='pierce')shard(-12+65*r,0,0,36+38*r,7,color,a);
    else{
      arc(t,-3.48+t*1.8,2.8,39+13*r,22+12*r,16,color,a*.65);
      arc(t,-3.48+t*1.8,2.8,39+13*r,22+12*r,5,'#fff8df',a);
    }
    spray(t,9,color);
  }
}
function paint(t,key){
  if(earth[key])return plume(t,earth[key],key);
  if(key==='fire')return blaze(t);
  if(key==='dust'||key==='sweep'||key==='hammerImpact'||key==='chargeImpact'){
    plume(t,earth.turf,key);
    if(key==='dust')return;
    if(key==='chargeImpact')return spray(t,16,'#ffdf8d','fan');
    arc(t,t*2,5.1,14+39*sqrt(t),8+20*sqrt(t),5,'#ffe6a8',1-t);
    if(key==='sweep')return;
    glint(0,6,36,'#ffa41c',clamp(1-t*3),.03);
    spray(t,22,'#ffc353');
  }else if(key==='hit'||key==='blockImpact'||key==='braceImpact'){
    const block=key==='blockImpact',brace=key==='braceImpact',col=block?'#9ce1ff':'#ffab36';
    if(brace){
      plume(t,earth.stone,key);
      for(let i=-1;i<=1;i+=2)shard(40*i,-24,i>0?-.58:PI+.58,95,7,i<0?'#c0eeff':'#ffbe87',clamp(1-t*2));
    }
    glint(0,0,35,col,clamp(1-t*2.2),block?-.58:.42);
    spray(t,brace?20:block?15:9,col);
  }else technique(t,key);
}
for(const [row,key] of Object.keys(impactRows).entries()){
  for(let i=0;i<frames;i++){
    seed=91873+row*77;
    c.save();
    c.translate((i+.5)*cell,(row+.5)*cell);
    c.beginPath();c.rect(2-cell/2,2-cell/2,cell-4,cell-4);c.clip();
    paint((i+.38)/frames,key);
    c.restore();
  }
}
writeFileSync(new URL('../assets/world/impacts.webp',import.meta.url),sheet.toBuffer('image/webp',94));
