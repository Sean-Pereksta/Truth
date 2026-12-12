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

// These short accents use only the event clock. No particle state, timers or
// gameplay randomness persist after an impact leaves the visible budget.
const tau=Math.PI*2;
export function drawBurst(c,f,p,tile,low){
  const t=1-f.life/(f.maxLife||1);
  if(t<0||t>=1)return;
  const seed=(Math.imul(Math.round(f.x*977),137)^Math.round(f.y*233))>>>0;
  const blast=f.type==='explosion',charge=f.type==='chargeImpact',brace=f.type==='braceImpact';
  const wet=tile?.feature==='ford',stone=tile?.feature==='bridge'||tile?.feature==='pass'||tile?.terrain==='hill';
  const fire=blast&&!f.kind,heavy=f.kind==='trebuchet';
  const strength=blast?Math.min(1.9,f.radius||1)*(heavy?1.12:1):Math.min(1.4,f.strength||1);
  const tint=wet?'#dcffff':fire?'#ffb13d':stone||brace?'#d4ebff':'#ffe1a1';
  const alpha=c.globalAlpha;
  c.save();
  c.translate(p.x,p.y);
  c.scale(strength,strength);
  if(blast){
    // A broken pressure ring expands along the ground. The bright core
    // falls off before the terrain-coloured spray reaches its highest point.
    const spread=Math.sqrt(t),r=5+spread*42;
    if(t<.56){
      c.strokeStyle=tint;c.lineWidth=(1-t*1.7)*2.6;
      c.globalAlpha=alpha*.72*(1-t/.56);
      c.beginPath();
      for(let k=0;k<4;k++){
        const a=k*tau/4+(seed%31)*.2;
        c.moveTo(r*Math.cos(a),r*.5*Math.sin(a));
        c.ellipse(0,0,r,r*.5,0,a,a+1.33);
      }
      c.stroke();
    }
    if(t<.21){
      c.globalAlpha=alpha*.65*(1-t/.21);
      c.fillStyle=fire?'#fff5ad':wet?'#edffff':'#ffe9bd';
      c.beginPath();c.ellipse(0,-7,8+spread*23,6+spread*13,0,0,tau);c.fill();
    }
    if(!low){
      const count=heavy?16:10;
      c.fillStyle=wet?'#dcffff':fire?'#ffc65e':stone?'#c7b7a5':tile?.terrain==='forest'?'#afbc78':'#c39e64';
      c.globalAlpha=alpha*(1-t*t);
      c.beginPath();
      for(let i=0;i<count;i++){
        const a=(seed%57)+i*2.4,variation=((seed+i*37)%101)/100;
        const age=t/(.54+variation*.44);
        if(age>=1)continue;
        const reach=age*(22+variation*21),lift=(14+variation*23)*4*age*(1-age);
        const x=Math.cos(a)*reach,y=Math.sin(a)*reach*.48-lift;
        const size=(wet?1:1.7)*(1-age*.6);
        c.moveTo(x-size,y);c.lineTo(x+size,y-size);
        c.lineTo(x+size*.4,y+size*(wet?4:1.6));c.closePath();
      }
      c.fill();
    }
  }else{
    const dx=f.dx??1,dy=f.dy??0;
    c.translate(0,f.type==='blockImpact'?-19:-11);
    c.rotate(Math.atan2((dx+dy)*.5,dx-dy)+(brace?Math.PI:0));
    const range=(charge?36:brace?28:19)*Math.sqrt(t);
    c.globalAlpha=alpha*(1-t)**1.35;
    c.strokeStyle=tint;c.lineWidth=1.8-t;
    c.beginPath();
    for(let i=0;i<(low?4:9);i++){
      const a=(i%2?1:-1)*(.14+i*.19),r=range*(.67+((seed+i*17)%19)/42);
      const x=Math.cos(a)*r,y=Math.sin(a)*r;
      c.moveTo(x*.54,y*.54);c.lineTo(x,y);
    }
    c.stroke();
    if(charge||brace){
      c.strokeStyle=brace?'#deffff':'#fff4c7';
      c.lineWidth=3*(1-t);
      c.beginPath();c.arc(-5,0,7+range*.68,-1.12,1.12);c.stroke();
    }
  }
  c.restore();
}

// Motion follows the recorded strike vector, even as the attacker turns.
export function drawStrike(c,p,axis,u,definition,mounted){
  const t=Math.min(1,(1-u.attackAnim)/.52);
  const thrust=mounted||u.attackVisual?.action!=='swing'&&(definition?.spearWeapon||definition?.spearBrace||definition?.weaponKind==='halberd');
  const heavy=definition?.hammer;
  c.save();c.translate(p.x,p.y-(mounted?23:15));
  c.rotate(Math.atan2(axis.y,axis.x));
  c.globalAlpha*=.78*(1-t);
  c.fillStyle=thrust?'#d8f4ff':heavy?'#ffd38c':'#fff1c1';
  c.beginPath();
  if(thrust){
    const tip=(mounted?32:26)-8*t;
    c.moveTo(4,0);c.lineTo(tip-6,-1.55);c.lineTo(tip,0);c.lineTo(tip-6,1.55);
  }else{
    const reach=heavy?22:17;
    // Two curves meet in a tapered crescent instead of a uniform ring.
    c.rotate((t-.45)*(u.id%2?1:-1)*1.65);
    c.moveTo(6,-12);
    c.quadraticCurveTo(reach*1.65,0,6,12);
    c.quadraticCurveTo(reach*(heavy?1.13:1.32),0,6,-12);
  }
  c.closePath();c.fill();c.restore();
}

export function drawChargeWake(c,p,dx,dy,beat,wet){
  c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(dy,dx));
  c.fillStyle=wet?'#c2eeef':'#e5ca95';
  for(let i=0;i<3;i++){
    const t=(beat+i/3)%1,tail=8+t*26,side=(i%2?1:-1)*(2+t*5);
    c.globalAlpha=(1-t)*.44;
    c.beginPath();c.ellipse(-tail,side,4+t*5,1+t*1.7,0,0,tau);c.fill();
  }
  c.restore();
}
