import * as T from './three.module.js';

const tau=Math.PI*2;
const polar=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];

// A single leaded-glass design supplies both the south window and its
// foreshortened projection. Draw at load time, never in the frame loop.
function rose(low){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas'),n=low?768:1536;
  canvas.width=canvas.height=n;
  const c=canvas.getContext('2d');
  c.translate(n/2,n/2);c.scale(n/1000,n/1000);
  const lead='#161128',gilt='#ffd880',ice='#c6ffff';
  c.lineJoin='round';
  function finish(fill,line=lead,w=4){
    if(fill){c.fillStyle=fill;c.fill()}
    c.lineWidth=w;c.strokeStyle=line;c.stroke();
  }
  function disk(x,y,r,...style){
    c.beginPath();c.arc(x,y,r,0,tau);finish(...style);
  }
  function pane(points,...style){
    c.beginPath();c.moveTo(...points[0]);
    for(const p of points.slice(1))c.lineTo(...p);
    c.closePath();finish(...style);
  }
  function repeat(count,fn){
    c.save();
    for(let i=0;i<count;i++){fn(i);c.rotate(tau/count)}
    c.restore();
  }
  function gradient(a,b,...colors){
    const g=c.createLinearGradient(a,0,b,0);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g;
  }
  function gem(x,y,r,color){
    disk(x,y,r,gilt,lead,3);disk(x,y,r*.73,color,lead,2);
    disk(x-.18*r,y-.18*r,r*.23,'#fffddd',ice,1);
  }
  disk(0,0,499,'#201453',lead,8);
  repeat(96,i=>{
    const a=tau/96;
    pane([polar(0,440),polar(a,440),polar(a,491),polar(0,491)],
      ['#2d69f0','#81ffec','#3ea4ff','#b666f6'][i%4]);
    pane([polar(0,464),polar(a/2,446),polar(a,464),polar(a/2,487)],i%2?gilt:'#f84650',lead,2);
  });
  for(const r of [437,493])disk(0,0,r,null,gilt,5);
  repeat(12,i=>{
    // In the spaces between lancets, little six-petalled ruby windows.
    c.save();c.rotate(tau/24);c.translate(361,0);
    disk(0,0,68,'#5b228b',gilt,4);
    repeat(6,()=>{
      disk(37,0,20,'#ff5377');disk(40,0,9,'#ffce60',lead,2);
    });
    gem(0,0,22,'#12ceef');c.restore();
    c.beginPath();c.moveTo(114,0);
    c.bezierCurveTo(192,-48,319,-122,430,0);
    c.bezierCurveTo(319,122,192,48,114,0);
    finish(gradient(132,430,'#ff5c26','#f44175','#6923ca','#218bff'),lead,13);
    finish(null,gilt,4);
    for(const s of [-1,1]){
      pane([[152,0],[258,s*52],[224,0]],'#ffb92d');
      pane([[224,0],[258,s*52],[320,0]],i%2?'#aeedff':'#50ffed');
      pane([[288,s*54],[358,s*40],[399,0],[345,s*8]],'#39befc',lead,3);
      pane([[308,s*43],[349,s*30],[369,s*13]],ice,lead,2);
    }
    gem(276,0,29,i%2?'#074acb':'#ef355b');
    gem(382,0,12,ice);
    pane([[109,0],[182,23],[221,0],[182,-23]],'#fffa9d');
    pane([[110,0],[178,0],[194,0],[153,-11]],'#ffbf28',gilt,1);
  });
  disk(0,0,141,'#d65238',lead,6);
  repeat(24,i=>{
    const a=tau/24;
    pane([polar(0,78),polar(0,136),polar(a,136),polar(a,78)],i%2?'#ffd75c':'#fe753a',lead,3);
    pane([polar(0,85),polar(a/2,132),polar(a,85)],'#fff5ad',lead,2);
  });
  disk(0,0,83,'#ffd745',lead,5);
  disk(0,0,72,'#fff8cb',gilt,4);
  repeat(8,()=>pane([[0,0],[46,-14],[70,0],[46,14]],'#fffefd','#ffc555',2));
  disk(0,0,33,'#ffffff','#fffdb3',3);
  // Small irregular flecks keep the panes from reading as flat plastic.
  let seed=41;
  for(let i=0;i<13000;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    c.fillStyle=i%2?'#ffffff17':'#25074820';
    c.fillRect(seed%1000-500,(seed>>>15)%1000-500,1+i%5,1+i%3);
  }
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

export function sunlight(parent,low,y,z){
  const map=rose(low),radius=7.86,rise=9.7;
  const glass=new T.Mesh(new T.CircleGeometry(radius,96),
    new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false,fog:false}));
  glass.name='Sunspire rose';glass.position.set(0,y+rise,z);glass.rotation.y=Math.PI;
  parent.add(glass);
  // Parallel rays fall from the south. Every point on the glass meets the
  // floor on the same line as its patch of coloured light.
  const dx=-.32,dz=-1.94;
  const footprint=new T.CircleGeometry(radius,96),v=footprint.attributes.position;
  for(let i=0;i<v.count;i++){
    const h=rise+v.getY(i);
    v.setXYZ(i,-v.getX(i)+h*dx,y+.034,z+h*dz);
  }
  const image=new T.Mesh(footprint,new T.MeshBasicMaterial({map,
    transparent:true,opacity:.43,depthWrite:false,side:T.DoubleSide,toneMapped:false,fog:false}));
  image.name='Light through the rose';image.renderOrder=1;parent.add(image);
  const rays=[],colors=[],indices=[];
  function shaft(x,h,r,color,power,vertical=false){
    const base=rays.length/3;
    const tint=new T.Color(color);
    for(const u of [-1,0,1])for(const t of [0,.06,.79,1]){
      const offset=r*u*(vertical?.8:0);
      rays.push(x+h*dx*t+(vertical?0:r*u),y+h*(1-t)+.045+offset,z+h*dz*t-.05-offset*.49);
      colors.push(tint.r,tint.g,tint.b,(1-Math.abs(u))*power*(t===0||t===1?0:1-t*.7));
    }
    for(let i=0;i<2;i++)for(let j=0;j<3;j++){
      const k=base+i*4+j;indices.push(k,k+1,k+4,k+4,k+1,k+5);
    }
  }
  shaft(0,rise,7.8,0xffdfad,.17);
  for(let j=0;j<(low?13:32);j++){
    const a=j*2.4,d=1+j*11%63*.098;
    shaft(Math.cos(a)*d,rise+Math.sin(a)*d,.18+(j%6)*.15,
      [0xffda9e,0xfff5ca,0xff9a83,0x92dfff][j%4],.105+j%4*.035,j%3===0);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(rays,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));geo.setIndex(indices);
  const beams=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,fog:false}));
  beams.name='Sunbeams';beams.renderOrder=2;parent.add(beams);
  const dust=new T.BufferGeometry(),points=[];
  for(let i=0;i<(low?70:330);i++){
    const h=rise+Math.sin(5.37*i)*4,t=(i*.618)%1;
    points.push(6*Math.sin(i*13)+h*dx*t,y+.28+h*(1-t),z+h*dz*t-.34);
  }
  dust.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const motes=new T.Points(dust,new T.PointsMaterial({size:.055,color:0xffedac,transparent:true,
    blending:T.AdditiveBlending,opacity:.8,depthWrite:false}));
  motes.renderOrder=3;parent.add(motes);
  return t=>{
    motes.position.set(.37*Math.sin(t*.41),.18*Math.cos(t*.53),.13*Math.sin(t*.32));
    beams.material.opacity=.92+.08*Math.cos(t*.54);
  };
}
