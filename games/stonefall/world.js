import * as T from './three.module.js';
import {buildDistrict,stationModels,skyEffects} from './district.js';

const PI = Math.PI, TAU = PI * 2;
function random(seed) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);
}

function surface(w,h=w) {
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}
function texture(ctx,scale=1) {
  const t = new T.CanvasTexture(ctx.canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  t.repeat.set(scale,scale);
  return t;
}

// Combine fine aggregate, broad patina and small chips. Borders wrap in both axes.
function weather(ctx, r, grain=1) {
  const n = ctx.canvas.width;
  for (let d=4; d<=n; d*=2) {
    const a = surface(d+2);
    const data = a.createImageData(d+2,d+2);
    const values = new Uint8Array(d*d);
    for(let i=0;i<values.length;i++) values[i] = r()*255;
    for(let y=0;y<d+2;y++) for(let x=0;x<d+2;x++) {
      const i=(y*(d+2)+x)*4;
      data.data[i]=data.data[i+1]=data.data[i+2]=values[(y%d)*d+x%d];
      data.data[i+3]=255;
    }
    a.putImageData(data,0,0);
    ctx.globalAlpha = (d===n?.145:.065)*grain;
    ctx.drawImage(a.canvas,-n/d,-n/d,n+2*n/d,n+2*n/d);
  }
  ctx.globalAlpha=1;
}
function stonework(r) {
  const c=surface(512);
  c.fillStyle='#ffeed7';
  c.fillRect(0,0,512,512);
  weather(c,r);
  for(let i=0;i<4000;i++) {
    c.fillStyle=r()>.65?'#5d35182a':'#fffff538';
    c.fillRect(r()*512,r()*512, r()**4*4+.5, r()*1.8);
  }
  return texture(c,.52);
}
function masonry(r) {
  const c=surface(1024);
  c.fillStyle='#715842'; c.fillRect(0,0,1024,1024);
  for(let j=0;j<8;j++) for(let i=-1; i<4; i++) {
    const x=256*i+j%2*128, y=128*j;
    const corners=[0,1,2,3].map(()=>2+r()**2*13);
    c.fillStyle='#b59f87'; c.beginPath();
    c.roundRect(x+1,y+1,254,126,corners); c.fill();
    c.fillStyle='#fff5df'; c.beginPath();
    c.roundRect(x+3,y+3,249,119,corners); c.fill();
    c.fillStyle='hsl('+ (31+r()*9)+' 52% '+(81+16*r())+'%)';
    c.beginPath(); c.roundRect(x+4,y+5,249,118,corners); c.fill();
    for(let k=0;k<35;k++) {
      const px=x+3+r()*248,py=y+(r()<.5?3:124);
      c.fillStyle=r()<.55?'#83665570':'#fffde88a';
      c.beginPath(); c.moveTo(px,py); c.lineTo(px+6,py+r()*15-8); c.lineTo(px+18,py); c.fill();
    }
    if(r()<.4) {
      let a=x+35+r()*170,b=y;
      c.strokeStyle='#6f563b9e'; c.lineWidth=1;
      c.beginPath(); c.moveTo(a,b);
      for(let k=0;k<8;k++) c.lineTo(a+=r()*20-9,b+=r()*13);
      c.stroke();
    }
  }
  weather(c,r,.77);
  return texture(c,.25);
}
function timber(r) {
  const c=surface(256); c.fillStyle='#f2d2b5'; c.fillRect(0,0,256,256);
  for(let i=0;i<1250;i++) {
    c.fillStyle=r()<.5?'#77431d42':'#fff6d550';
    c.fillRect(r()*256,r()*256,r()*96,r()**4*3+.5);
  }
  for(let j=0;j<6;j++) {
    c.fillStyle='#38200dc0'; c.fillRect(0,j*256/6,256,2);
    c.fillStyle='#ffeed997'; c.fillRect(0,j*256/6+2,256,2);
  }
  weather(c,r,.55);
  return texture(c,.6);
}

function courtyard(map, low, r) {
  const c=surface(low?1024:2048), scale=c.canvas.width/map.size;
  c.scale(scale,scale); c.translate(24,24);
  c.fillStyle='#846f5b'; c.fillRect(-24,-24,48,48);
  for(let j=0;j<32;j++) for(let i=-1;i<24;i++) {
    const x=i*2+j%2-24,z=j*1.5-24;
    const corners=[0,1,2,3].map(()=>.02+r()**4*.21);
    c.beginPath(); c.roundRect(x+.012,z+.012,1.98,1.48,corners);
    c.fillStyle='#faebce'; c.fill();
    c.beginPath(); c.roundRect(x+.014,z+.02,1.95,1.45,corners);
    c.fillStyle='hsl('+(30+r()*7)+' 43% '+(62+r()*14)+'%)'; c.fill();
    if(r()<.34) {
      let px=x+r()*1.8,pz=z;
      c.lineWidth=.017;c.strokeStyle='#7d644cad';
      c.beginPath(); c.moveTo(px,pz);
      for(let k=0;k<7;k++) c.lineTo(px+=r()*.2-.1,pz+=r()*.18);
      c.stroke();
    }
  }
  // A compass mosaic identifies the objective from every approach.
  c.save();
  c.fillStyle='#ab8053'; c.beginPath(); c.arc(0,0,3.75,0,TAU); c.fill();
  c.fillStyle='#ceaf88'; c.beginPath(); c.arc(0,0,3.5,0,TAU); c.fill();
  for(let i=0;i<32;i++) {
    c.rotate(TAU/32);
    c.fillStyle=i%2?'#697271':'#eed9af'; c.fillRect(-.3,3.18,.6,.27);
    if(i%2) continue;
    c.beginPath(); c.moveTo(-.34,.65); c.lineTo(0,i%4===1?3.1:2); c.lineTo(.34,.65);
    c.fillStyle=i%4===1?'#9f6240':'#ede0bc'; c.fill();
    c.fillStyle='#896049'; c.fillRect(-.08,3.51,.16,.23);
  }
  c.restore();
  for(let i=0;i<680;i++) {
    const x=r()*48-24,z=r()*48-24,t=r()*2.5+.25;
    const g=c.createRadialGradient(x,z,0,x,z,t);
    g.addColorStop(0,r()<.65?'#ffdfac75':'#a07e573b'); g.addColorStop(1,'#f2d9ae00');
    c.fillStyle=g; c.fillRect(x-t,z-t,2*t,2*t);
  }
  for(let i=0;i<36000;i++) {
    c.fillStyle=r()<.4?'#573e2d50':'#fff7dc70';
    c.fillRect(r()*48-24,r()*48-24,r()*.07+.01,r()*.04+.01);
  }
  // Contact shadows remain at the lower graphics preset, even without a shadow map.
  for(const {x,z,w,d,base,station} of map.blocks) {
    if(base || station!=null) continue;
    for(let i=1;i<=10;i++) {
      let p=i*.1;
      c.fillStyle='#3c261318'; c.beginPath();
      c.roundRect(x-w/2-p,z-d/2-p,w+2*p,d+2*p,p);
      c.fill();
    }
  }
  if(low) {
    c.fillStyle='#372e425c'; c.beginPath();
    for(const {x,z,w,d,h,station} of map.blocks) {
      if(station!=null) continue;
      const u=x-w/2,v=z-d/2, dx=-h*19/31,dz=h*23/31;
      c.moveTo(u,v); c.lineTo(u+w,v); c.lineTo(u+w,v+d); c.lineTo(u+w+dx,v+d+dz);
      c.lineTo(u+dx,v+d+dz); c.lineTo(u+dx,v+dz); c.closePath();
    }
    c.fill();
  }
  c.resetTransform();
  return texture(c);
}

// One indexed buffer per surface class instead of a draw call per piece of stone.
function batch(material) {
  const points=[], uvs=[], colors=[], index=[];
  const color=new T.Color();
  function face(a,b,c,d,tint,u=1,v=1) {
    const i=points.length/3;
    points.push(...a,...b,...c); uvs.push(0,0,u,0,u,v);
    color.set(tint);
    for(let j=0;j<(d?4:3);j++) {
      const y=(j===0?a:j===1?b:j===2?c:d)[1];
      // Bake a contact gradient into each face to darken the foot of walls.
      const ao=.54+.46*Math.min(1,Math.max(0,y)*1.45);
      colors.push(color.r*ao,color.g*ao,color.b*ao);
    }
    index.push(i,i+1,i+2);
    if(d) {
      points.push(...d); uvs.push(0,v);
      index.push(i,i+2,i+3);
    }
  }
  // x,z at center, y at bottom
  function box(x,y,z,w,h,d,tint,top=1) {
    const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],f=[x-w/2,y,z+d/2];
    const upper=q=>[x+(q[0]-x)*top,y+h,z+(q[2]-z)*top];
    const A=upper(a),B=upper(b),C=upper(c),F=upper(f);
    face(f,c,C,F,tint,w,h); face(b,a,A,B,tint,w,h);
    face(c,b,B,C,tint,d,h); face(a,f,F,A,tint,d,h);
    face(F,C,B,A,tint,w,d);
    if(y>.01) face(a,b,c,f,tint,w,d);
  }
  function turn(x,y,z,r1,r2,h,tint,n=10,flute=0) {
    let a=[x+r1,y,z],b=[x+r2,y+h,z];
    for(let i=1;i<=n;i++) {
      const angle=i*TAU/n, k=i%2?1-flute:1, u=k*Math.cos(angle), v=k*Math.sin(angle);
      const c=[x+r1*u,y,z+r1*v], d=[x+r2*u,y+h,z+r2*v];
      face(c,a,b,d,tint,TAU*r1/n,h);
      if(r2) face(d,b,[x,y+h,z],null,tint);
      a=c;b=d;
    }
  }
  function finish(root,shadow) {
    if(!points.length) {material.dispose(); return;}
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setIndex(index); g.computeVertexNormals();
    // Typed attributes own their data. Drop the larger assembly arrays.
    points.length=uvs.length=colors.length=index.length=0;
    const mesh=new T.Mesh(g,material);
    mesh.receiveShadow=mesh.castShadow=shadow;
    root.add(mesh);
    return mesh;
  }
  return {box,turn,face,finish};
}

function skyDome(root,r,port,low,night,dusk,cursed) {
  const w=low?1024:2048, h=w/2;
  const c=surface(w,h), grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,night?'#05061c':dusk?'#162b4a':port?'#125b8a':'#154476');
  grad.addColorStop(.35,night?(cursed?'#551332':'#192e5b'):dusk?'#b35855':port?'#68b9dc':'#79b6d9');
  grad.addColorStop(.49,night?(cursed?'#bf4138':'#496394'):dusk?'#ffcb7b':port?'#f4e9cd':'#ffe4bc');
  grad.addColorStop(.56,night?'#161c44':'#e3b78c');
  c.fillStyle=grad; c.fillRect(0,0,w,h);
  // Render the cloud layer once. Six octaves of periodic noise give the
  // wisps fine, broken edges while keeping the dome seam continuous.
  const cloud=surface(1024,256);
  cloud.globalCompositeOperation='lighter';
  for(let octave=0;octave<6;octave++) {
    const d=16<<octave;
    const layer=surface(d+2,d/2+2);
    const source=layer.createImageData(d+2,d/2+2);
    for(let i=0;i<source.data.length;i+=4) {
      const x=(i/4)%(d+2);
      source.data[i]=x<d?Math.floor(r()*255):source.data[i-d*4];
      source.data[i+3]=255;
    }
    layer.putImageData(source,0,0);
    cloud.globalAlpha=.39*.64**octave;
    cloud.drawImage(layer.canvas,1,1,d,d/2,0,0,1024,256);
  }
  const vapor=cloud.getImageData(0,0,1024,256);
  for(let i=0;i<vapor.data.length;i+=4) {
    const y=Math.floor(i/4096)/256, density=vapor.data[i];
    const opacity=Math.min(1,Math.max(0,(density-152)/39));
    const shade=Math.max(0,density-175);
    vapor.data[i]=255-shade*.64; vapor.data[i+1]=252-shade*.54;
    vapor.data[i+2]=239-shade*.33;
    vapor.data[i+3]=Math.sin(y*PI)**.5*opacity*206;
  }
  cloud.putImageData(vapor,0,0);
  c.globalAlpha=night?.1:dusk?.38:1;
  c.drawImage(cloud.canvas,0,.05*h,w,.45*h);
  c.globalAlpha=1;
  c.scale(w,w);
  if(night) for(let i=0;i<760;i++){
    c.fillStyle=i%4?'#ecfaff8c':'#ffffff';
    const size=.0003+r()*.001;
    c.fillRect(r(),r()*.195,size,size);
  }
  const u=night?.758:1-Math.atan2(23,-19)/TAU, v=night?.18:dusk?.21:.25-Math.atan2(31,Math.hypot(19,23))/TAU;
  const glow=c.createRadialGradient(u,v,0,u,v,.18);
  glow.addColorStop(0,cursed?'#f15135':'#ffffff'); glow.addColorStop(night?.075:.024,cursed?'#ffab6a':'#fffdec');
  glow.addColorStop(night?.08:.035,cursed?'#ff482481':'#fff6bfbd');
  glow.addColorStop(.14,cursed?'#ff343d58':'#fff2c258'); glow.addColorStop(1,'#ffe6be00');
  c.fillStyle=glow; c.fillRect(u-.18,v-.18,.36,.36);
  const sky=new T.Mesh(new T.SphereGeometry(155,48,24),
    new T.MeshBasicMaterial({side:T.BackSide,map:texture(c),fog:false,depthWrite:false}));
  sky.renderOrder=20;
  root.add(sky);
}

export function buildWorld(scene,map,quality='high',options={}) {
  const root=new T.Group(), port=map.id==='harbor', low=quality==='low';
  const cursed=options.mode==='zombies', night=cursed || options.timeOfDay==='night';
  const dusk=!night && options.timeOfDay==='sunset', weather=options.weather;
  const storm=weather==='storm' || weather==='rain', mist=weather==='fog';
  const r=random(port?1091:3781);
  scene.add(root);
  const haze=night?(cursed?0x532339:0x25395d):dusk?0xdb8464:storm?0x94adc3:port?0xdad8c2:0xf1daba;
  const bg=scene.background, previousFog=scene.fog;
  scene.background=new T.Color(haze);
  scene.fog=new T.FogExp2(haze,mist?.039:storm?.026:night?.021:port?.012:.013);
  skyDome(root,random(8531),port,low,night,dusk,cursed);

  const key=new T.DirectionalLight(night?0x9cbfff:dusk?0xffb267:port?0xffefd9:0xffe8c8,night?1.26:storm?1.56:3.04);
  key.position.set(19,dusk?12:31,-23); key.castShadow=!low;
  const shadowSize=quality==='ultra'?3072:quality==='high'?2048:1024;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  key.shadow.normalBias=.028; key.shadow.bias=-.00018;
  Object.assign(key.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:.5,far:100});
  key.shadow.camera.updateProjectionMatrix();
  const fill=new T.DirectionalLight(cursed?0xff6250:night?0xa6a5fc:0xfff5dd,night?.55:.83);
  fill.position.set(-8,12,17);
  root.add(key,fill,new T.HemisphereLight(night?0x95b9ff:0xc9e1ff,night?0xab757f:0xffc994,night?1.04:1.44));

  const floor=new T.Mesh(new T.PlaneGeometry(48,48),new T.MeshLambertMaterial({map:courtyard(map,low,random(451))}));
  floor.rotation.x=-PI/2; floor.receiveShadow=true;
  floor.material.color.set(({gardens:0xd6e4ca,village:0xc6ba80,valley:0xffdb98,colosseum:0xf6d5b6})[map.id]||0xffffff);
  root.add(floor);

  const surfaceMat=map=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map});
  const pores=stonework(r);
  // The floor carries the arena-wide painting, with high-frequency grain at foot level.
  floor.material.onBeforeCompile=shader=>{
    shader.uniforms.pores={value:pores};
    shader.fragmentShader='uniform sampler2D pores;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float grit=texture2D(pores,vMapUv*27.0).g;
      diffuseColor.rgb *= (0.20 + 1.44 * grit);
    `);
  };
  const wallMap=masonry(r);
  const wallMaterial=quality==='ultra'||quality==='high' ?
    new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map:wallMap,bumpMap:wallMap,bumpScale:.043,roughness:.87})
    :surfaceMat(wallMap);
  const stone=batch(surfaceMat(pores)), bricks=batch(wallMaterial);
  const wood=batch(surfaceMat(timber(r))), plants=batch(surfaceMat(null));
  const distant=batch(surfaceMat(null)), flags=batch(surfaceMat(null));
  const pale=0xfffffa, sandstone=port?0xf0d7ac:0xeebc87, granite=0x8a7462;
  const blue=0x216675, oxblood=0xa13824, brass=0xf9bb60, cedar=0x965c39, oak=0x653b26;
  const accent=z=>z>=0?blue:oxblood;
  const {box,turn,face}=stone;

  // Jagged ridges built in staggered strips to preserve the far skyline.
  for(let j=0;j<3;j++) {
    const n=152, rad=107-j*21;
    const peaks=[];
    for(let i=0;i<n;i++) {
      const a=TAU*i/n, x=Math.cos(a), z=Math.sin(a);
      let h=(1+Math.sin(a*6+j*2)*.26+Math.sin(a*12+j*4)*.18+r()*.24)*(26-j*7);
      if(port) h*=.6+.45*z;
      const d=rad-5*r();
      peaks.push([[x*d,h,z*d],[x*(d-7),h*.6,z*(d-7)],[x*(d-11),-3,z*(d-11)]]);
    }
    for(let i=0;i<n;i++) {
      const p=peaks[i],q=peaks[(i+1)%n];
      for(let k=0;k<2;k++) {
        const tint=[0x67788b,0xa49381,0xbd9577][j];
        distant.face(p[k+1],q[k+1],q[k],p[k],tint);
      }
    }
  }

  function cypress(x,z,h=6+r()*4) {
    distant.turn(x,0,z,.2,.11,h*.32,oak,6);
    for(let i=0;i<4;i++) {
      const radius=(.062+r()*.038)*(1-i*.16)*h;
      distant.turn(x,h*(.16+i*.14),z,radius,radius*.73,h*.14,[0x2f4531,0x3d5335,0x506035,0x627042][i],8,.22);
      distant.turn(x,h*(.3+i*.14),z,radius*.73,0,h*(i===3?.26:.15),0x5a683a,8,.2);
    }
  }
  function palm(x,z,h) {
    const bend=(r()-.5)*1.8;
    for(let i=0;i<10;i++) {
      const t=i/10;
      distant.turn(x+bend*t,t*h,z,.26-.09*t,.215-.09*t,h*.115,i%2?0x816747:0x6d543e,7);
    }
    x+=bend;
    for(let i=0;i<(low?11:18);i++) {
      const a=i*2.4, u=Math.cos(a),v=Math.sin(a),rise=r()*.9, len=2.2+r()*1.5;
      const tint=i%3===0?0x597344:i%3===1?0x7f8e41:0x365837;
      const pos=(t,w)=>[x+u*t*len+v*w,h+t*len*(rise-.92*t)-Math.abs(w)*.5,z+v*t*len-u*w];
      for(let j=0;j<7;j++) {
        const t=j/7,w=Math.sin(t*PI)*.26+.052;
        for(const s of [-1,1]) distant.face(pos(t,0),pos(t+.146,0),pos(t+.19,s*w*.76),pos(t+.064,s*w),tint);
      }
    }
  }
  function pillar(x,z,h,rad,paint) {
    box(x,0,z,rad*2.85,.31,rad*2.85,granite);
    box(x,.31,z,rad*2.73,.22,rad*2.73,pale,.88);
    turn(x,.53,z,rad*1.15,rad*1.23,.18,sandstone,12);
    turn(x,.71,z,rad*1.23,rad,.16,pale,12);
    turn(x,.87,z,rad,rad*.85,h-1.75,pale,low?16:24,.075);
    turn(x,h-.88,z,rad*.9,rad*.9,.18,paint,14);
    turn(x,h-.7,z,rad*.94,rad,.1,brass,14);
    turn(x,h-.6,z,rad,rad*1.34,.33,pale,14);
    box(x,h-.27,z,rad*2.82,.27,rad*2.82,sandstone);
  }
  function beam(x,y,z,w,d,paint) {
    box(x,y,z,w,.16,d,sandstone);
    box(x,y+.16,z,w-.15,.48,d-.15,paint);
    box(x,y+.64,z,w+.16,.17,d+.16,pale);
    const count=Math.floor(w/.8);
    for(let i=0;i<count;i++) box(x+(i-(count-1)*.5)*.8,y+.2,z,.23,.36,d,pale);
  }
  function pediment(x,y,z,w,d,h) {
    for(const s of [-1,1]) {
      face([x-w/2,y,z+s*d/2],[x+w/2,y,z+s*d/2],[x,y+h,z+s*d/2],null,sandstone,w,h);
      face([x+s*w/2,y,z-d/2],[x+s*w/2,y,z+d/2],[x,y+h,z+d/2],[x,y+h,z-d/2],0xb45133,d,w/2);
      // A projecting raking cornice and an inlaid sunburst in the tympanum.
      const edge=(t,lift,side)=>[x+s*w*.5*(1-t),y+h*t+lift,z+(d*.5+.14)*side];
      face(edge(0,.12,-1),edge(0,.12,1),edge(1,.12,1),edge(1,.12,-1),0xb05635,d,w/2);
      for(const k of [-1,1]) {
        face(edge(0,-.08,k),edge(0,.12,k),edge(1,.12,k),edge(1,-.08,k),pale,.2,w/2);
      }
      const emblem=(a,r)=>[x+Math.cos(a)*h*r,y+h*(.4+Math.sin(a)*r),z+s*(d*.5+.03)];
      for(let i=0;i<16;i++) {
        const a=TAU*i/16,b=TAU*(i+1)/16;
        face(emblem(a,.155),emblem(b,.155),emblem(a,0),null,accent(z));
        face(emblem(a,.19),emblem((a+b)/2,.37),emblem(b,.19),null,i%2?brass:accent(z));
      }
    }
  }

  // Sanctuary and tiers of houses beyond the playable walls.
  function temple(x,z,w,h) {
    for(let s=0;s<4;s++) {
      const d=s*.48;
      box(x,s*.32,z,w+1-d,.32,8-d,sandstone);
    }
    for(let i=0;i<6;i++) pillar(x+(i-2.5)*(w-4)/5,z-Math.sign(z)*3,h,.74,accent(z));
    bricks.box(x,1,z,w-3,h-1,3,0xb49e88);
    const front=z-Math.sign(z)*1.53;
    wood.box(x,1,front,3.8,h*.67,.19,oak);
    for(const sign of [-1,1]) {
      box(x+sign*2,1,front,.3,h*.67,.3,sandstone);
      hanging(x+sign*(w-4)/5,h-.3,z-Math.sign(z)*4.23,1.45,h*.56,accent(z));
    }
    box(x,h*.67+1,front,4.55,.38,.34,sandstone);
    beam(x,h,z,w,8,accent(z)); pediment(x,h+.81,z,w+.3,8,3.1);
    box(x,h+3.72,z,1.3,.43,1.3,pale);
    turn(x,h+4.15,z,.45,.04,1.65,brass);
  }
  if(map.id==='citadel'||map.id==='gardens') temple(0,-30,22,10.6);
  if(port||map.id==='citadel') temple(port?-9:0,32,port?15:20,port?7:9);
  for(let i=0;i<44;i++) {
    const a=i*2.4,rad=36+r()*16,x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    if(port && (x>22||z< -23)) continue;
    const h=r()*9+3,w=4+r()*5;
    distant.box(x,-2,z,w,h+2,6,i%3?0xe6bf95:0xe0d1b0);
    distant.box(x,h,z,w+.45,.4,6.4,0x994c32);
    distant.box(x+w*.22,h,z,1.2,1.5,1.3,0xe6bf95);
    for(const s of [-1,1]) {
      distant.box(x+w*.51,h-2.6,z+s*1.5,.2,1.5,1,0x493a30);
      distant.box(x+s*w*.22,h-2.6,z+Math.sign(-z)*3.01,1,1.5,.12,0x493a30);
    }
  }

  // The harbor's seaward edges are marked by a low stone parapet.
  let water;
  if(port) {
    const c=surface(512);
    c.fillStyle='#237d86';c.fillRect(0,0,512,512);
    for(let i=0;i<3200;i++) {
      c.fillStyle=i%3?'#4eacb8a0':'#e0fff350';
      c.fillRect(r()*512,r()*512,1+r()**3*54,r()*2+.4);
    }
    const mapTex=texture(c,7);
    water=new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshPhongMaterial({map:mapTex,specular:0x98e3ff,shininess:54,side:T.DoubleSide}));
    water.rotation.x=-PI/2;water.position.y=-1;root.add(water);
    function ship(x,z,scale) {
      const point=(u,v,t)=>[x+scale*u,scale*v-1,z+scale*t];
      for(const s of [-1,1]) {
        const hull=(i,edge)=>point(i,edge?2+.032*i*i:-.2,s*(edge?2:1.2)*Math.cos(i/6*PI/2));
        for(let i=-6;i<6;i++) {
          distant.face(hull(i,0),hull(i+1,0),hull(i+1,1),hull(i,1),i%2?oak:cedar);
          const a=hull(i,1),b=hull(i+1,1);
          distant.face(a,b,[b[0],b[1]+.22,b[2]],[a[0],a[1]+.22,a[2]],brass);
        }
      }
      distant.turn(x,0,z,.16*scale,.1*scale,11*scale,oak,7);
      flags.face(point(0,11.65,0),point(0,10.9,0),point(-2.36,11.02,0),null,oxblood);
      for(const sign of [-1,1]) {
        distant.face(point(0,10.6,.07),point(sign*5.76,3,.1),
          point(sign*5.71,3,.1),point(0,10.51,.07),oak);
      }
      distant.box(x,9*scale-1,z,9*scale,.2,.22,oak);
      for(let i=-4;i<4;i++) for(let j=0;j<6;j++) {
        const p=(i,j)=>point(i*(1-j*.025),9-j*.96+Math.sin(i*PI*.5)*j*.03,.17+Math.sin(j*.55));
        distant.face(p(i,j+1),p(i+1,j+1),p(i+1,j),p(i,j),i===-3||i===2?oxblood:0xffefd5);
      }
    }
    ship(6,-39,1.48); ship(-13,-45,.87); ship(35,-18,1.2); ship(41,4,1);
    for(const s of [-1,1]) {
      const x=s*19,z=-32;
      bricks.box(x,-1,z,6,7,6,sandstone,.83);
      bricks.box(x,6,z,5,7,5,pale,.79);
      box(x,13,z,5,.5,5,sandstone);
      for(const u of [-1,1])for(const v of [-1,1]) turn(x+u*1.6,13.5,z+v*1.6,.28,.25,2.7,granite);
      box(x,16.2,z,5,1.7,5,oxblood,.04);
      turn(x,13.6,z,.58,0,2.1,brass);
    }
  }

  function hanging(x,y,z,w,h,paint,side=false) {
    const p=(a,b)=>[x+(side?.08*Math.cos(a*18):a*w),y-b*h,z+(side?a*w:.08*Math.cos(a*18))];
    for(let i=0;i<12;i++) {
      const u=i/12-.5, v=(i+1)/12-.5;
      const edge=a=>1-Math.abs(a)*.36;
      flags.face(p(u,edge(u)),p(v,edge(v)),p(v,0),p(u,0),(i===1||i===10)?brass:paint);
    }
    for(const sign of [-1,1]) {
      const emblem=(u,v)=>[x+(side?sign*.12:u*w),y-v*h,z+(side?u*w:sign*.12)];
      flags.face(emblem(0,.21),emblem(-.22,.44),emblem(0,.7),emblem(.22,.44),brass);
    }
  }
  for(const s of [-1,1]) {
    const paint=accent(s), a=s*24.6;
    for(const alongZ of [false,true]) {
      const sea=port&&(alongZ?s===1:s===-1);
      const h=sea?.87:(alongZ?3.65:3.05);
      const wall=(pos,y,len,height,depth,tint,mat=stone)=>{
        if(alongZ) mat.box(a,y,pos,depth,height,len,tint);
        else mat.box(pos,y,a,len,height,depth,tint);
      };
      wall(0,-1,49,h+1,1.19,pale,bricks);
      wall(0,h-.34,49,.19,1.29,sea?granite:paint);
      wall(0,h-.15,49,.15,1.42,sandstone);
      for(let i=-24;i<=24;i+=6) {
        wall(i,0,1.4,h+.38,1.45,sandstone);
        wall(i,h+.38,1.53,.21,1.53,pale);
        if(sea) {
          wall(i,h+.59,.48,.48,.55,oak);
          continue;
        }
        if(alongZ || i!==0) {
          const px=alongZ?s*26.5:i, pz=alongZ?i:s*26.5;
          if(port || i%12===0) palm(px,pz,7+r()*3);
          else cypress(px,pz);
        }
        if(i%12===0) {
          if(alongZ) hanging(a-s*.99,h+.28,i,1.22,2.76,accent(i),true);
          else hanging(i,h+.3,a-s*.99,1.22,2.68,paint);
        }
      }
    }
  }

  function frieze(x,z,w,d,h,tint) {
    // Wrap raised gilt dentils around the entire frieze.
    box(x,h,z,w,.27,d,tint);
    for(const s of [-1,1]) {
      for(let i=0;i<Math.floor(w/.55);i++) box(x-w/2+.29+i*.55,h+.04,z+s*d/2,.16,.16,.05,brass);
      for(let i=0;i<Math.floor(d/.55);i++) box(x+s*w/2,h+.04,z-d/2+.29+i*.55,.05,.16,.16,brass);
    }
  }
  function amphora(x,y,z,k,paint) {
    const pot=0xd68554;
    const parts=[[0,.14,pot],[.15,.22,pot],[.41,.3,paint],[.52,.3,pot],[.63,.27,pot],[.72,.103,pot],[.88,.095,paint],[.91,.136,pot]];
    for(let i=1;i<parts.length;i++) {
      const [a,b]=parts[i-1], [c,d,tint]=parts[i];
      turn(x,y+a*k,z,b*k,d*k,(c-a)*k,tint,8);
    }
    turn(x,y+.91*k,z,.101*k,.101*k,.008*k,0x4d281e,8);
    for(const q of [-1,1]) {
      const p=(u,v)=>[x+q*u*k,y+v*k,z];
      face(p(.12,.82),p(.285,.81),p(.285,.75),p(.12,.76),pot);
      face(p(.285,.81),p(.28,.59),p(.218,.6),p(.223,.79),pot);
    }
  }
  function cargo(x,z,w,d,h) {
    const cols=Math.max(1,Math.round(w/1.8)),rows=Math.max(1,Math.round(d/1.95));
    const a=w/cols-.045,b=d/rows-.045,c=1.32;
    for(let u=0;u<cols;u++) for(let v=0;v<rows;v++) for(let j=0;j<h-.2;j+=1.35) {
      const px=x+(u+.5-cols/2)*w/cols,pz=z+(v+.5-rows/2)*d/rows;
      wood.box(px,j,pz,a-.11,c,b-.11,r()>.5?0xc88b54:0xe7a36b);
      for(const s of [-1,1]) {
        wood.box(px,s===1?j:j+c-.17,pz,a,.17,b,oak);
        for(const t of [-1,1]) wood.box(px+(a/2-.11)*s,j,pz+(b/2-.11)*t,.21,c,.21,cedar);
        const zz=pz+s*b/2,xx=px+s*a/2;
        wood.face([px-a/2,j,zz],[px-a/2,j+.21,zz],[px+a/2,j+c,zz],[px+a/2,j+c-.21,zz],oak,a,c);
        wood.face([xx,j,pz-b/2],[xx,j+.21,pz-b/2],[xx,j+c,pz+b/2],[xx,j+c-.21,pz+b/2],oak,b,c);
      }
    }
  }
  function market(x,z,w,d,h,paint) {
    bricks.box(x,0,z,w-.25,h-.41,d-.25,sandstone);
    for(const s of [-1,1]) {
      for(const t of [-1,1]) wood.box(x+s*(w/2-.12),0,z+t*(d/2-.12),.23,h,.23,oak);
      wood.box(x,0,z+s*(d/2-.09),w,1.1,.14,cedar);
      wood.box(x+s*(w/2-.09),0,z,.14,1.1,d,cedar);
      wood.box(x+s*(w/2-.05),1.1,z,.48,.13,d,oak);
      box(x+s*(w/2-.15),1.22,z,.09,1.47,d-.6,0x3f2a22);
      for(let i=-2;i<=2;i++) amphora(x+s*(w/2-.06),1.23,z+i*1.07,.74+r()*.54,paint);
    }
    const count=13;
    for(let i=0;i<count;i++) {
      const a=z+(i/count-.5)*(d+.7),b=a+(d+.7)/count;
      for(const s of [-1,1]) {
        const u=x+s*(w/2+.08),v=h-.14;
        const tint=i%2?paint:0xffe9bd;
        flags.face([x,h,a],[u,v,a],[u,v,b],[x,h,b],tint);
        flags.face([u,v,a],[u,v-.22,a],[u,v-.36,(a+b)/2],[u,v-.22,b],tint);
        flags.face([u,v,a],[u,v-.22,b],[u,v,b],null,tint);
      }
    }
  }
  function rubble(x,z) {
    const u=r();
    if(u<.53) {
      const h=.12+r()*.22;
      for(let i=0;i<7;i++) {
        const dx=(r()-.5)*.38, dz=(r()-.5)*.38;
        plants.face([x+dx,0,z+dz],[x+dx+.035,0,z+dz+.035],[x+dx*2,.04+h*r(),z+dz*2],null,i%2?0x8a8b40:0xa09351);
      }
    } else {
      const t=.032+r()**2*.112;
      plants.turn(x,-.014,z,t,t*.61,t*.71,r()<.4?0xae9478:0xd9c9a6,5,.3);
    }
  }

  for(const {x,z,w,d,h,kind,base,station} of map.blocks) {
    const paint=accent(z);
    switch(kind) {
      case 'column': pillar(x,z,h,w/2.85,paint); break;
      case 'obelisk':
        box(x,0,z,w,.55,d,granite); box(x,.55,z,w,.4,d,sandstone,.8);
        box(x,.95,z,w*.79,h-1.91,d*.79,pale,.7);
        box(x,h-.96,z,w*.57,.15,d*.57,paint);
        box(x,h-.81,z,w*.57,.81,d*.57,brass,0);
        for(let s=0;s<4;s++) for(let i=0;i<6;i++){
          const dx=Math.cos(s*PI/2),dz=Math.sin(s*PI/2);
          const p=(a,b)=>[x+dx*(.697-(i*.5+b)*.054)+dz*a,1.38+i*.5+b,z+dz*(.697-(i*.5+b)*.054)-dx*a];
          face(p(0,.19),p(.14,0),p(0,-.19),p(-.14,0),paint);
        }
        break;
      case 'cargo': cargo(x,z,w,d,h); break;
      case 'awning': market(x,z,w,d,h,paint); break;
    }
    if(base || station!=null || kind==='step') continue;
    for(let i=0;i<(low?9:18);i++) {
      const s=r()<.5?-1:1, shift=.09+r()**2*1.2;
      if(i%2===0) rubble(x+s*(w/2+shift),z+(r()-.5)*d);
      else rubble(x+(r()-.5)*w,z+s*(d/2+shift));
    }
  }
  const district=buildDistrict({map,root,batch,stone,bricks,wood,flags,plants,distant,
    palette:{pale,sandstone,granite,blue,oxblood,brass,cedar,oak},accent,hanging,palm,
    frieze,cypress,r,low,cursed});
  const stations=cursed?stationModels(root,map,batch):null;
  const weatherUpdate=skyEffects({root,r,low,key,scene,weather,cursed,port});
  for(let i=0;i<(low?60:165);i++) {
    const a=23.9-r()*.43,b=(r()-.5)*47;
    rubble(i%2?a:-a,b);rubble(b,i%2?a:-a);
  }

  stone.finish(root,true); bricks.finish(root,true); wood.finish(root,true);
  distant.finish(root,false); const leaves=plants.finish(root,false);
  const cloth=flags.finish(root,true);
  // Vary the wind in the vertex shader; the static buffers never re-upload.
  const clock={value:0};
  for(const clothMesh of [cloth,leaves]) if(clothMesh) clothMesh.material.onBeforeCompile=shader=>{
    shader.uniforms.uTime=clock;
    shader.vertexShader='uniform float uTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed = position;
      float ripple = sin(3.75 * position.x + position.y * 2.5 + 3.2 * position.z + uTime * 2.4);
      transformed.x += ripple * .021;
      transformed.z += ripple * .026;
    `);
  };

  const flock=batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  for(let i=0;i<16;i++) {
    const x=34+r()*5, y=11+r()*7,z=(r()-.5)*29;
    for(const s of [-1,1]) flock.face([x,y,z-.16],[x+s*.46,y+.16,z],[x,y,z+.18],null,0x39352e);
  }
  const birds=flock.finish(root,false);
  return {
    update(time,match) {
      weatherUpdate(time,match);
      district(time);
      stations?.(time,match?.zstate);
      clock.value=time;
      if(water) water.material.map.offset.x=time*.016;
      birds.rotation.y=time*.1; birds.position.y=Math.sin(time*.81);
    },
    dispose() {
      scene.remove(root);
      scene.background=bg; scene.fog=previousFog;
      root.traverse(o=>{
        if(o.isMesh || o.isPoints || o.isSprite) {
          o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose();
        }
      });
      key.shadow.dispose();
    }
  };
}
