import {queueArtwork} from './asset-loader.js';

// All surfaces use the same hand-painted source. Downsample a tile once,
// rather than filtering a 576 px atlas for every beam in a moving battery.
const names=['oak','iron','stone','slate','clay','lime','paving','wheat','earth'];
const fallback=['#85532e','#51545a','#ab9a82','#4d5360','#b65631','#d0b892','#8f806b','#c59740','#917145'];
const tiles=new Map();
export function installMaterials(image){
  const side=image.width/3;
  if(side<32||image.width!==image.height)return false;
  names.forEach((name,i)=>{
    const variants=[];
    for(const size of [24,64,128]){
      const a=document.createElement('canvas');a.width=a.height=size;
      const ctx=a.getContext('2d');ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,(i%3)*side+2,Math.floor(i/3)*side+2,side-4,side-4,0,0,size,size);
      variants.push(a);
    }
    tiles.set(name,variants);
  });
  return true;
}
export function loadMaterials(src){
  return new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>resolve(installMaterials(image));
    image.onerror=()=>resolve(false);
    queueArtwork(image,src);
  });
}
export function texture(name,size=64){
  return tiles.get(name)?.[size<=24?0:size>64?2:1];
}
// Map a rectangular texture to the two local axes of a face. Polygon clipping
// handles gables and tapered stone courses. Positive shade faces away from sun.
export function surface(c,points,name,shade=0,edge='#322920',weight=.45,origin=points[0],right=points[1],bottom=points.at(-1)){
  c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.closePath();
  // A merlon seen exactly edge-on has no face to texture. Feeding a
  // singular transform to Canvas can leave stray strokes above a roof.
  const area=(right[0]-origin[0])*(bottom[1]-origin[1])-(right[1]-origin[1])*(bottom[0]-origin[0]);
  const tile=Math.abs(area)>1e-6&&texture(name);
  if(tile){
    c.save();c.clip();
    c.transform(right[0]-origin[0],right[1]-origin[1],bottom[0]-origin[0],bottom[1]-origin[1],...origin);
    c.drawImage(tile,-.009,-.009,1.018,1.018);c.restore();
  }else{
    c.fillStyle=fallback[names.indexOf(name)]||fallback[0];c.fill();
  }
  if(shade){
    c.save();c.globalAlpha*=Math.abs(shade);c.fillStyle=shade>0?'#171722':'#ffe2a2';c.fill();c.restore();
  }
  if(edge){c.strokeStyle=edge;c.lineWidth=weight;c.stroke();}
}
