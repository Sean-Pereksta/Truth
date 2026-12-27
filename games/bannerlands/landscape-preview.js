// Deterministic relief map of the actual campaign sample. A map change
// paints this once. The selection menu keeps only its finished raster.
export function drawLandscape(c,sample,width,height){
  const sx=width/sample.W,sy=height/sample.H;
  const palette={grass:'#859460',hill:'#95834e',mountain:'#887763',forest:'#465f3f',water:'#387889'};
  const path=(points,fill,stroke)=>{
    c.beginPath();c.moveTo(...points[0]);
    for(let j=1;j<points.length;j++)c.lineTo(...points[j]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.stroke();}
  };
  const seed=t=>((Math.imul(t.x+11,76457)^Math.imul(t.y+311,30413))>>>0)%997/997;
  c.fillStyle=palette.grass;c.fillRect(0,0,width,height);
  c.save();c.lineWidth=1;c.lineJoin='round';
  for(const t of sample.tiles){
    const x=t.x*sx,y=t.y*sy,noise=seed(t);
    c.fillStyle=palette[t.terrain]||palette.grass;c.fillRect(x,y,sx+1,sy+1);
    c.fillStyle=noise>.5?'#fff5ae14':'#1e261215';c.fillRect(x,y,sx+1,sy+1);
    if(t.terrain==='water'&&noise>.61){
      c.fillStyle='#aed9be60';c.fillRect(x+1,y+sy*.6,sx*.75,1);
    }
  }
  for(const t of sample.tiles){
    const x=(t.x+.5)*sx,y=(t.y+.5)*sy,r=seed(t),h=(.67+.42*r)*sx;
    if(t.terrain==='mountain'&&r>.42){
      path([[x-h,y],[x,y-h*1.45],[x+h,y]],'#b6a483','#4f5145');
      path([[x,y-h*1.45],[x+h,y],[x-.13*h,y-.16*h]],'#635d53');
      path([[x-.32*h,y-h],[x,y-h*1.45],[x+.28*h,y-1.03*h],[x,y-.8*h]],'#f6e7c9');
    }else if(t.terrain==='forest'){
      const u=x+(r-.5)*sx;
      path([[u-.58*h,y+2],[u,y-1.03*h],[u+.58*h,y+2]],'#3f623e','#283c33');
      path([[u-.4*h,y],[u,y-h],[u,y-h*.18]],r>.5?'#8e994c':'#749156');
    }
    if(['bridge','pass','road','ford'].includes(t.feature)){
      c.fillStyle=t.feature==='ford'?'#b3cfbe':t.feature==='bridge'?'#f6d490':'#d7b676';
      c.fillRect(x-sx*.5,y-sy*.4,sx+1,sy);
    }
  }
  const wash=c.createLinearGradient(0,0,width,height);
  wash.addColorStop(0,'#ffc66933');wash.addColorStop(.61,'#ebd59d08');wash.addColorStop(1,'#15264177');
  c.fillStyle=wash;c.fillRect(0,0,width,height);
  for(const {home} of sample.teams){
    const x=home.x*sx,y=home.y*sy;
    c.save();c.translate(x,y);
    c.beginPath();c.arc(0,0,12,0,Math.PI*2);
    c.fillStyle='#11263a';c.fill();c.strokeStyle='#f9d493';c.lineWidth=2;c.stroke();
    c.fillStyle='#ffe2a3';c.fillRect(-6,-4,12,9);
    for(const i of [-6,-1.5,3])c.fillRect(i,-6,3,3);
    c.fillStyle='#182635';c.fillRect(-1.5,0,3,5);
    c.restore();
  }
  c.restore();
}
