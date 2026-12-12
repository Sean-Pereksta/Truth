// The bake and the client share cell offsets. Sizes are world pixels at 1x,
// before applying the event's radius. Only the charge has a directional wake.
export const impactCell=128;
export const impactFrames=16;
export const impactRows={
  hit:[34,18],blockImpact:[49,20],braceImpact:[78,13],hammerImpact:[89,7],chargeImpact:[86,11],
  turf:[98,10],stone:[98,10],ford:[98,10],forest:[98,10],fire:[98,13],sweep:[77,6],
  guard:[55,20],pierce:[56,20],cleave:[68,19],finish:[64,21],fury:[51,21],
  heal:[54,27],loot:[53,26],poison:[52,24],snare:[54,8],shock:[59,22],cripple:[48,9],dust:[37,5]
};
const rows=new Map(Object.entries(impactRows).map(([key,[size,lift]],i)=>[key,{size,lift,top:i*impactCell}]));

export function validImpactSheet(image){
  return image.width===impactCell*impactFrames&&image.height===impactCell*rows.size;
}

export function drawImpact(c,sheet,f,p,tile){
  let key=f.type==='specialHit'?f.kind:f.type;
  let scale=1,x=p.x,y=p.y;
  if(f.type==='explosion'){
    scale=Math.min(1.9,Math.max(.7,f.radius||1));
    if(f.kind==='catapult'||f.kind==='trebuchet'){
      if(f.kind==='trebuchet')scale*=1.15;
      key=tile?.feature==='ford'?'ford':tile?.feature==='pass'||tile?.feature==='bridge'||tile?.terrain==='hill'?'stone':tile?.terrain==='forest'?'forest':'turf';
    }else key=f.strength>=1?'fire':'sweep';
  }else if(key==='blockImpact'){
    const dx=(f.dx||0)-(f.dy||0),dy=((f.dx||0)+(f.dy||0))*.5;
    const length=Math.hypot(dx,dy)||1;
    x-=5*dx/length;y-=5*dy/length;
  }else if(key==='chargeImpact')scale=Math.min(1.3,Math.max(.65,f.strength??1));
  const row=rows.get(key);
  if(!row)return false;
  const age=1-f.life/(f.maxLife||1);
  if(age>=1)return true;
  const left=Math.max(0,Math.floor(age*impactFrames))*impactCell;
  const seed=Math.imul(Math.round(f.x*977),137)^Math.round(f.y*233);
  const size=row.size*scale*(.95+(seed&15)/150);
  y-=row.lift*scale;
  if(key==='chargeImpact'||(seed&16)){
    c.save();
    c.translate(x,y);
    if(key==='chargeImpact'){
      const dx=f.dx??1,dy=f.dy??0;
      c.rotate(Math.atan2((dx+dy)*.5,dx-dy));
    }else c.scale(-1,1);
    x=y=0;
  }
  c.drawImage(sheet,left,row.top,impactCell,impactCell,x-size/2,y-size/2,size,size);
  if(key==='chargeImpact'||(seed&16))c.restore();
  return true;
}
