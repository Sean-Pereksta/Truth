import * as T from './three.module.js';

// Sunforged has a plumed helm. On Bronze, leave room for Nuru's
// crest, Darius's knot and Kyra's high ponytail.
export const tallCrown=(warrior,armor)=>armor===9||(!armor&&warrior!==0);

// Centre the subject in the area beside (or above) the equipment card.
// Keep the lens back on close-ups so perspective doesn't stretch the face.
export function framing(w,h,frame,crest=false){
  const tall=h>=w;
  const width=tall?w:Math.max(.43*w,w-Math.min(.39*w,380)-32);
  const height=tall?Math.max(.36*h,h-268):h;
  const span=Math.max([crest?2.4:2.32,crest?1.56:1.415,crest?.92:.735][frame],
    [1.39,1.26,crest?.88:.702][frame]*height/width);
  const range=[4.31,3.76,3.31][frame];
  return {
    x:(w-width)/2,y:(h-height)/2,
    center:[crest?1.045:1.01,crest?1.425:1.317,crest?1.706:1.638][frame],
    range,fov:360/Math.PI*Math.atan(span*h/(height*range*2)),
    diameter:Math.min(width*1.42,height*1.52)
  };
}

// One small texture, shared across every set and zoom. The amber engraving
// sits behind the silhouette, leaving a dark edge for bright metal and hair.
export function studio(){
  const page=document.createElement('canvas');
  page.width=page.height=768;
  const ctx=page.getContext('2d');
  ctx.translate(384,384);
  const glow=ctx.createRadialGradient(0,0,34,0,0,383);
  glow.addColorStop(0,'#44617a');
  glow.addColorStop(.44,'#213858');
  glow.addColorStop(.78,'#101d37');
  glow.addColorStop(1,'#071022');
  ctx.fillStyle=glow;
  ctx.fillRect(-384,-384,768,768);
  const tau=Math.PI*2;
  ctx.lineWidth=.85;
  ctx.strokeStyle='#ffdd9270';
  for(const r of [172,191,196]){
    ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.stroke();
  }
  for(let i=0;i<96;i++){
    ctx.rotate(tau/96);
    ctx.beginPath();
    ctx.moveTo(-1,176);ctx.lineTo(0,i%4===0?188:182);ctx.lineTo(1,176);
    ctx.stroke();
    if(i%8===0){
      ctx.fillStyle='#ffce7540';
      ctx.beginPath();ctx.moveTo(0,197);ctx.lineTo(6,210);
      ctx.lineTo(0,239);ctx.lineTo(-6,210);ctx.fill();
    }
  }
  const background=new T.CanvasTexture(page);
  background.colorSpace=T.SRGBColorSpace;
  return background;
}

export function poseCamera(cam,bg,w,h,frame,crest){
  const {x,y,center,range,fov,diameter}=framing(w,h,frame,crest);
  cam.fov=fov;
  cam.position.set(0,center+(frame===0?.16:0),range);
  cam.lookAt(0,center,0);
  cam.setViewOffset(w,h,x,y,w,h);
  bg.repeat.set(w/diameter,h/diameter);
  bg.offset.set(.5-(w*.5-x)/diameter,.5-(h*.5+y)/diameter);
}
