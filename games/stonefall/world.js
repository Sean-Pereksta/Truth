import * as T from './three.module.js';
import {bounceLight} from './bounce.js';
import {materialFactory} from './surfaces.js';
import {reflectionSky,sea} from './daylight.js';
import {skyDome} from './sky.js';
import {groundMaterial} from './ground.js';
import {grove,buildDistrict,stationModels,skyEffects} from './district.js';
import {districtPalette,landmarks} from './landmarks.js';

const PI = Math.PI, TAU = PI * 2;
function random(seed) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);
}

// Group nearby triangles once, when the arena loads. Each tile shares the
// material, vertex attributes and sorted index buffer. Its own draw range and
// bounds let Three cull it separately for each player and for the sun camera.
export function tileScenery(mesh,size) {
  const g=mesh?.geometry;
  if(!g || g.index.count<12000)return;
  const pos=g.attributes.position.array, indices=g.index.array;
  const n=indices.length>90000?5:3;
  const tiles=Array.from({length:n*n},()=>({faces:[],bounds:new T.Box3()}));
  const cell=sum=>Math.max(0,Math.min(n-1,Math.floor((sum/(3*size)+.5)*n)));
  const v=new T.Vector3();
  for(let i=0;i<indices.length;i+=3) {
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const x=cell(pos[a]+pos[b]+pos[c]), z=cell(pos[a+2]+pos[b+2]+pos[c+2]);
    const tile=tiles[x+z*n];
    tile.faces.push(indices[i],indices[i+1],indices[i+2]);
    // Bound whole faces, including long beams crossing a tile boundary.
    tile.bounds.expandByPoint(v.fromArray(pos,a));
    tile.bounds.expandByPoint(v.fromArray(pos,b));
    tile.bounds.expandByPoint(v.fromArray(pos,c));
  }
  let offset=0;
  for(const {faces,bounds} of tiles) {
    if(!faces.length)continue;
    indices.set(faces,offset);
    const part=offset?new T.BufferGeometry():g;
    if(offset){
      for(const [key,attribute] of Object.entries(g.attributes))part.setAttribute(key,attribute);
      part.setIndex(g.index);
      const child=new T.Mesh(part,mesh.material);
      child.castShadow=mesh.castShadow;
      child.receiveShadow=mesh.receiveShadow;
      child.renderOrder=mesh.renderOrder;
      mesh.parent.add(child);
    }
    part.setDrawRange(offset,faces.length);
    part.boundingBox=bounds.expandByScalar(.05); // Cloth and leaf wind.
    part.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    offset+=faces.length;
  }
}

// One indexed buffer per surface class instead of a draw call per piece of stone.
function batch(material) {
  const points=[], uvs=[], colors=[], index=[];
  const color=new T.Color();
  function face(a,b,c,d,tint,u=1,v=1,s=0,t=0,vertical=false) {
    const i=points.length/3;
    points.push(...a,...b,...c); if(vertical)uvs.push(t,s,t,s+u,t+v,s+u);
    else uvs.push(s,t,s+u,t,s+u,t+v);
    color.set(tint);
    for(let j=0;j<(d?4:3);j++) {
      const y=(j===0?a:j===1?b:j===2?c:d)[1];
      // Bake a contact gradient into each face to darken the foot of walls.
      const ao=.43+.57*Math.min(1,Math.max(0,y)*1.54);
      colors.push(color.r*ao,color.g*ao,color.b*ao);
    }
    index.push(i,i+1,i+2);
    if(d) {
      points.push(...d); if(vertical)uvs.push(t+v,s);else uvs.push(s,t+v);
      index.push(i,i+2,i+3);
    }
  }
  // x,z at center, y at bottom
  function box(x,y,z,w,h,d,tint,top=1) {
    const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],f=[x-w/2,y,z+d/2];
    const upper=q=>[x+(q[0]-x)*top,y+h,z+(q[2]-z)*top];
    const A=upper(a),B=upper(b),C=upper(c),F=upper(f);
    const post=material.name==='wood'&&h>Math.max(w,d);
    face(f,c,C,F,tint,w,h,a[0],y,post); face(b,a,A,B,tint,w,h,-b[0],y,post);
    face(c,b,B,C,tint,d,h,-c[2],y,post); face(a,f,F,A,tint,d,h,a[2],y,post);
    face(F,C,B,A,tint,w,d,a[0],-c[2]);
    if(y>.01) face(a,b,c,f,tint,w,d,a[0],a[2]);
  }
  function turn(x,y,z,r1,r2,h,tint,n=10,flute=0) {
    let a=[x+r1,y,z],b=[x+r2,y+h,z];
    for(let i=1;i<=n;i++) {
      const angle=i*TAU/n, k=i%2?1-flute:1, u=k*Math.cos(angle), v=k*Math.sin(angle);
      const c=[x+r1*u,y,z+r1*v], d=[x+r2*u,y+h,z+r2*v];
      const run=TAU*Math.max(r1,r2)/n;
      face(c,a,b,d,tint,run,h,x+z-run*i,y,material.name==='wood');
      if(r2) {
        face(d,b,[x,y+h,z],null,tint);
        const end=uvs.length;
        uvs[end-6]=d[0];uvs[end-5]=d[2];uvs[end-4]=b[0];uvs[end-3]=b[2];uvs[end-2]=x;uvs[end-1]=z;
      }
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

export function buildWorld(scene,map,quality='high',options={}) {
  const root=new T.Group(), port=map.id==='harbor', low=quality==='low';
  const edge=map.size/2, frost=map.id==='frost', forge=map.id==='forge';
  const palette=districtPalette(map.id), {pale,sandstone,granite,blue,oxblood,brass,cedar,oak}=palette;
  const cursed=options.mode==='zombies', night=cursed || options.timeOfDay==='night';
  const dusk=!night && options.timeOfDay==='sunset', weather=options.weather;
  const storm=weather==='storm' || weather==='rain', mist=weather==='fog';
  const r=random(port?1091:3781);
  scene.add(root);
  const haze=night?(cursed?0x431c32:0x203351):dusk?0xdb8464:storm?0x94adc3:palette.haze;
  const bg=scene.background, previousFog=scene.fog;
  scene.background=new T.Color(haze);
  scene.fog=new T.FogExp2(haze,mist?.039:storm?.026:night?.019:port?.011:.0115);
  const previousEnv=scene.environment;

  const key=new T.DirectionalLight(night?0x9ec7ff:storm?0xd6e6ff:dusk?0xffad63:palette.sun,
    night?1.72:storm?1.37:dusk?3.05:3.13);
  key.position.set(...(night?[11,14,-30]:[19,dusk?12:31,-23])).setLength(map.size);
  key.castShadow=!low;
  const shadowSize=quality==='ultra'?3072:quality==='high'?2048:1024;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  key.shadow.normalBias=.021; key.shadow.bias=-.00014;
  // Cover the full diagonal when the light points toward a corner.
  const reach=Math.ceil(edge*Math.SQRT2+2);
  Object.assign(key.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.1,far:map.size*2});
  key.shadow.camera.updateProjectionMatrix();
  const fill=new T.DirectionalLight(cursed?0xff6042:night?0x9996ff:dusk?0xd9b8ff:0xffe7c1,cursed?1.11:night?.39:.37);
  fill.position.set(-12,7,17);
  const sky=new T.HemisphereLight(night?0x86afff:storm?0xb4d1f1:0xb1d2ff,
    night?0xb96270:dusk?0xff9460:palette.bounce,(night?.98:storm?1.64:1.13)+(low?.25:0));
  root.add(key,fill,sky);
  const environment=low?null:reflectionSky({key,night,dusk,storm,cursed});
  scene.environment=environment;
  const floor=new T.Mesh(new T.PlaneGeometry(map.size,map.size),groundMaterial(map,quality,options));
  floor.rotation.x=-PI/2; floor.receiveShadow=true;
  // Resolve near walls first so hidden floor and skyline fragments can
  // fail the depth test before their more expensive shading work.
  floor.renderOrder=4;
  root.add(floor);
  const surface=materialFactory(quality,storm);
  const stone=batch(surface('stone')),bricks=batch(surface('masonry')),wood=batch(surface('wood'));
  const plants=batch(surface('foliage')),flags=batch(surface('cloth')),metal=batch(surface('bronze'));
  const distant=batch(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:surface('stone').map}));
  const luminous=batch(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  const accent=z=>z>=0?blue:oxblood;
  const {box,turn,face}=stone;

  const updateSky=skyDome(root,random(8531),{port,low,night,dusk,cursed,weather,key,quality,map,tileScenery});
  const {palm,cypress}=grove({distant,plants,wood,r,low});
  function pillar(x,z,h,rad,paint) {
    box(x,0,z,rad*2.85,.31,rad*2.85,granite);
    box(x,.31,z,rad*2.73,.22,rad*2.73,pale,.88);
    turn(x,.53,z,rad*1.15,rad*1.23,.18,sandstone,12);
    turn(x,.71,z,rad*1.23,rad,.16,pale,12);
    const segments=low?16:32;
    const count=low?1:Math.ceil((h-1.75)/1.42);
    const drum=(h-1.75)/count;
    for(let j=0;j<count;j++){
      const base=.87+j*drum,lo=rad*(1-.15*j/count),hi=lo-.15*rad/count;
      turn(x,base,z,lo,hi,drum-.015,j%3?palette.drum:pale,segments,.069);
      turn(x,base+drum-.015,z,hi*.985,hi*.985,.015,0x806f5b,segments,.069);
    }
    if(!low) {
      metal.turn(x,.75,z,rad*1.21,rad*1.21,.054,brass,segments);
      turn(x,.91,z,rad*1.017,rad*1.03,.05,paint,segments);
      turn(x,h-.98,z,rad*.875,rad*.885,.054,sandstone,segments);
    }
    turn(x,h-.88,z,rad*.9,rad*.94,.18,paint,segments);
    metal.turn(x,h-.7,z,rad*.97,rad,.066,brass,segments);
    turn(x,h-.634,z,rad,rad*1.27,.251,pale,segments,.058);
    turn(x,h-.383,z,rad*1.27,rad*1.35,.113,sandstone,segments);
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
      for(const dir of [-1,1]){
        face([x,y,z+s*d/2],[x+dir*w/2,y,z+s*d/2],[x,y+h,z+s*d/2],null,sandstone,w/2,h);
        // Radiating bronze feathers recessed under the roof moulding.
        for(let j=0;j<10;j++){
          const inner=h*(.37+.11*j),len=w*(.173-.011*j),rise=h*(.19-.016*j);
          const p=(u,v)=>[x+dir*(inner+u),y+h*(.18-.012*j)+v,z+s*(d*.5+.04)];
          metal.face(p(0,0),p(.12,rise),p(len,rise*1.13),p(len*.72,rise*.48),j%2?brass:0xcd8246,len,rise);
        }
      }
      face([x+s*w/2,y,z-d/2],[x+s*w/2,y,z+d/2],[x,y+h,z+d/2],[x,y+h,z-d/2],0xb45133,d,w/2);
      // A projecting raking cornice and an inlaid sunburst in the tympanum.
      const edge=(t,lift,side)=>[x+s*w*.5*(1-t),y+h*t+lift,z+(d*.5+.14)*side];
      if(!low)for(let i=0;i<24;i++){
        const u=i/24,v=(i+1)/24;
        face(edge(u,.16,-1),edge(u,.16,1),edge(v,.13,1),edge(v,.13,-1),i%3?0xb95a39:0xa34e2c,d,.48);
      }
      face(edge(0,.12,-1),edge(0,.12,1),edge(1,.12,1),edge(1,.12,-1),0xb05635,d,w/2);
      for(const k of [-1,1]) {
        face(edge(0,-.08,k),edge(0,.12,k),edge(1,.12,k),edge(1,-.08,k),pale,.2,w/2);
      }
      const emblem=(a,r)=>[x+Math.cos(a)*h*r,y+h*(.4+Math.sin(a)*r),z+s*(d*.5+.03)];
      for(let i=0;i<16;i++) {
        const a=TAU*i/16,b=TAU*(i+1)/16;
        face(emblem(a,.155),emblem(b,.155),emblem(a,0),null,accent(z));
        metal.face(emblem(a,.19),emblem((a+b)/2,.37),emblem(b,.19),null,i%2?brass:accent(z));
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
    const outside=front-Math.sign(z)*.105;
    metal.box(x,1,outside,.084,h*.67,.065,brass);
    for(let j=0;j<4;j++) {
      const y=1.34+j*(h*.67-.8)/3;
      metal.box(x,y,outside,3.78,.12,.048,0x8a663c);
      if(!low)for(let i=-4;i<=4;i++) metal.box(x+i*.39,y+.016,outside,.078,.078,.092,brass);
    }
    box(x,h*.67+1,front,4.55,.38,.34,sandstone);
    beam(x,h,z,w,8,accent(z)); pediment(x,h+.81,z,w+.3,8,3.1);
    box(x,h+3.72,z,1.3,.43,1.3,pale);
    turn(x,h+4.15,z,.45,.04,1.65,brass);
  }
  if(map.id==='citadel') temple(0,-edge-6,22,10.6);
  if(port||map.id==='citadel') temple(port?-9:0,edge+8,port?15:20,port?7:9);
  // Distant buildings must clear the corners as well as the straight walls.
  const houses=forge||frost||map.id==='oracle'?0:44;
  for(let i=0;i<houses;i++) {
    const a=i*2.4,rad=edge*Math.SQRT2+8+r()*14,x=Math.cos(a)*rad,z=Math.sin(a)*rad;
    if(port && (x>edge-2||z<1-edge)) continue;
    const h=r()*9+3,w=4+r()*5;
    distant.box(x,-2,z,w,h+2,6,i%3?0xe6bf95:0xe0d1b0);
    distant.box(x,h-.19,z,w+.16,.19,6.15,0x603d2f);
    distant.box(x,h,z,w+.45,.3,6.4,0x994c32);
    if(!low)for(let j=0;j<9;j++) {
      const u=x+(j-4)*w/9;
      distant.box(u,h+.28,z,.098,.09,6.36,0xc5784b);
      distant.box(u,h-.36,z,.21,.21,6.45,oak);
    }
    distant.box(x+w*.22,h,z,1.2,1.5,1.3,0xe6bf95);
    for(const s of [-1,1]) {
      const front=z+Math.sign(-z)*3.01,wx=x+s*w*.22;
      for(const side of [-1,1]) {
        distant.box(x+side*w*.502,h-2.6,z+s*1.5,.2,1.5,1,0x372721);
        distant.box(x+side*w*.508,h-2.7,z+s*1.5,.36,.13,1.37,sandstone);
      }
      if(!low){
        distant.box(wx,h-2.72,front,1.38,.14,.4,pale);
        distant.box(wx,h-1.13,front,1.21,.16,.24,oak);
        distant.box(wx,h-2.6,front,.057,1.5,.175,cedar);
        for(const k of [-1,1])distant.box(wx+.71*k,h-2.57,front,.42,1.42,.13,i%3?0x51636a:0x854325);
      }
      distant.box(x+s*w*.22,h-2.6,z+Math.sign(-z)*3.01,1,1.5,.12,0x493a30);
    }
  }

  // The harbor's seaward edges are marked by a low stone parapet.
  let water;
  if(port) {
    water=sea(root,{key,night,storm,dusk,haze,edge});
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
        flags.face(p(i,j+1),p(i+1,j+1),p(i+1,j),p(i,j),i===-3||i===2?oxblood:0xffefd5);
      }
    }
    ship(6,-edge-15,1.48); ship(-13,-edge-21,.87); ship(edge+11,-18,1.2); ship(edge+17,4,1);
    for(const s of [-1,1]) {
      const x=s*19,z=-edge-8;
      bricks.box(x,-1,z,6,7,6,sandstone,.83);
      bricks.box(x,6,z,5,7,5,pale,.79);
      box(x,13,z,5,.5,5,sandstone);
      for(const u of [-1,1])for(const v of [-1,1]) turn(x+u*1.6,13.5,z+v*1.6,.28,.25,2.7,granite);
      box(x,16.2,z,5,1.7,5,oxblood,.04);
      turn(x,13.6,z,.58,0,2.1,brass);
    }
  }

  function hanging(x,y,z,w,h,paint,side=false) {
    const p=(a,b,lift=0)=>{
      const fold=.056*Math.cos(a*18)+.082*b*Math.sin(a*8+b)+lift;
      return [x+(side?fold:a*w),y-b*h,z+(side?a*w:fold)];
    };
    const edge=a=>1-Math.abs(a)*.38;
    const band=(u,v,a,b,c,d,tint)=>flags.face(p(u,a),p(v,b),p(v,c),p(u,d),tint,(v-u)*w,(a-d)*h,u*w,-a*h);
    for(let i=0;i<16;i++){
      const u=i/16-.5,v=(i+1)/16-.5,lowU=edge(u),lowV=edge(v);
      const border=i===1||i===14;
      band(u,v,lowU,lowV,lowV-.033,lowU-.033,paint);
      band(u,v,lowU-.033,lowV-.033,lowV-.05,lowU-.05,brass);
      band(u,v,lowU-.05,lowV-.05,.06,.06,border?brass:paint);
      band(u,v,.06,.06,.04,.04,brass);
      band(u,v,.04,.04,0,0,paint);
    }
    for(const sign of [-1,1]){
      const sun=(a,r)=>p(Math.cos(a)*r,.41+Math.sin(a)*r*w/h,sign*.022);
      for(let j=0;j<16;j++) {
        const a=TAU*j/16,b=TAU*(j+1)/16;
        flags.face(sun(a,.084),sun(b,.084),sun(b,.143),sun(a,.143),brass,.085,.064);
        flags.face(sun(a,.168),sun((a+b)*.5,j%2?.224:.315),sun(b,.168),null,0xffcd7e,.12,.15);
      }
      for(const t of [-1,1]) {
        const q=(a,b)=>p(a,.41+t*b,sign*.029);
        flags.face(q(0,.156),q(.056,.205),q(0,t<0?.291:.342),q(-.056,.205),brass,.07,.19);
      }
    }
  }
  for(const s of [-1,1]) {
    const paint=accent(s), a=s*(edge+.6);
    for(const alongZ of [false,true]) {
      const sea=port&&(alongZ?s===1:s===-1);
      const h=sea?.87:(alongZ?3.65:3.05);
      const wall=(pos,y,len,height,depth,tint,mat=stone)=>{
        if(alongZ) mat.box(a,y,pos,depth,height,len,tint);
        else mat.box(pos,y,a,len,height,depth,tint);
      };
      wall(0,-1,map.size+1,h+1,1.19,pale,bricks);
      wall(0,h-.34,map.size+1,.19,1.29,sea?granite:paint);
      wall(0,h-.15,map.size+1,.15,1.42,sandstone);
      for(let j=-5;j<=5;j++) {
        const i=edge*j/5;
        wall(i,0,1.4,h+.38,1.45,sandstone);
        wall(i,h+.38,1.53,.21,1.53,pale);
        if(sea) {
          wall(i,h+.59,.48,.48,.55,oak);
          continue;
        }
        if((alongZ || i!==0) && !frost && !forge) {
          const px=alongZ?s*(edge+2.5):i, pz=alongZ?i:s*(edge+2.5);
          if((port || j%3===0) && map.id!=='oracle') palm(px,pz,7+r()*3);
          else cypress(px,pz);
        }
        if(j%2===0) {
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
      turn(x,y+a*k,z,b*k,d*k,(c-a)*k,tint,low?8:16);
    }
    turn(x,y+.91*k,z,.101*k,.101*k,.008*k,0x4d281e,low?8:16);
    if(!low) {
      metal.turn(x,y+.412*k,z,.303*k,.303*k,.019*k,brass,16);
      metal.turn(x,y+.497*k,z,.303*k,.303*k,.017*k,brass,16);
      turn(x,y+.72*k,z,.126*k,.118*k,.035*k,paint,16);
    }
    for(const q of [-1,1]) {
      const p=(u,v)=>[x+q*u*k,y+v*k,z];
      face(p(.12,.82),p(.285,.81),p(.285,.75),p(.12,.76),pot);
      face(p(.285,.81),p(.28,.59),p(.218,.6),p(.223,.79),pot);
    }
  }
  function cargo(x,z,w,d,h) {
    const cols=Math.max(1,Math.round(w/1.8)),rows=Math.max(1,Math.round(d/1.95));
    const layers=Math.max(1,Math.round(h/1.35)),a=w/cols-.045,b=d/rows-.045,c=h/layers-.03;
    for(let u=0;u<cols;u++) for(let v=0;v<rows;v++) for(let n=0;n<layers;n++) {
      const j=n*h/layers;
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
    // Keep scattered grass and stones away from the first handholds.
    if(map.ladders?.some(l=>!l.base && Math.abs(l.x-x)<1 && Math.abs(l.z-z)<1)) return;
    const u=r();
    if(u<.53 && !frost && !forge) {
      const h=.12+r()*.22;
      for(let i=0;i<7;i++) {
        const dx=(r()-.5)*.38, dz=(r()-.5)*.38;
        plants.face([x+dx,0,z+dz],[x+dx+.035,0,z+dz+.035],[x+dx*2,.04+h*r(),z+dz*2],null,i%2?0x8a8b40:0xa09351);
      }
    } else {
      const t=.032+r()**2*.112;
      stone.turn(x,-.014,z,t,t*.61,t*.71,r()<.4?granite:sandstone,5,.3);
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
        box(x,h-.81,z,w*.57,.81,d*.57,brass,.01);
        for(let s=0;s<4;s++) for(let i=0;i<6;i++){
          const dx=Math.cos(s*PI/2),dz=Math.sin(s*PI/2);
          const p=(a,b)=>{
            const y=1.38+i*.5+b, radius=.395*w*(1-.3*(y-.95)/(h-1.91))+.015;
            return [x+dx*radius+dz*a,y,z+dz*radius-dx*a];
          };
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
  const fires=[];
  landmarks({map,edge,palette,accent,low,r,stone,wood,distant,flags,metal,luminous,fires});
  const district=buildDistrict({map,root,batch,surface,fires,stone,bricks,wood,flags,plants,distant,
    palette,accent,hanging,palm,
    frieze,cypress,r,low,cursed});
  const stations=cursed?stationModels(root,map,batch,surface):null;
  const weatherUpdate=skyEffects({root,r,low,key,scene,weather,cursed,port,edge,forge,frost});
  for(let i=0;i<(low?60:165);i++) {
    const a=edge-.1-r()*.43,b=(r()-.5)*(map.size-1);
    rubble(i%2?a:-a,b);rubble(b,i%2?a:-a);
  }

  for(const surface of [metal,stone,bricks,wood])tileScenery(surface.finish(root,true),map.size);
  luminous.finish(root,false);
  tileScenery(distant.finish(root,false),map.size*1.5);
  const leaves=plants.finish(root,false);
  const cloth=flags.finish(root,true);
  tileScenery(leaves,map.size);
  tileScenery(cloth,map.size);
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

  const freeLight=low?null:bounceLight(root,map.blocks,fires,night,cursed,clock,map.size);
  const flock=batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  for(let i=0;i<16;i++) {
    const x=34+r()*5, y=11+r()*7,z=(r()-.5)*29;
    for(const s of [-1,1]) flock.face([x,y,z-.16],[x+s*.46,y+.16,z],[x,y,z+.18],null,0x39352e);
  }
  const birds=flock.finish(root,false);
  return {
    key,sky,
    update(time,match) {
      updateSky(time,match);
      weatherUpdate(time,match);
      district(time);
      stations?.(time,match?.zstate);
      clock.value=time;
      water?.(time);
      birds.rotation.y=time*.1; birds.position.y=Math.sin(time*.81);
    },
    dispose() {
      scene.remove(root);
      scene.background=bg; scene.fog=previousFog;
      scene.environment=previousEnv;
      environment?.dispose();
      freeLight?.();
      const resources=new Set();
      root.traverse(o=>{
        if(!o.material)return;
        if(!o.isSprite)resources.add(o.geometry);
        resources.add(o.material);
        for(const value of Object.values(o.material))if(value?.isTexture)resources.add(value);
      });
      for(const resource of resources) resource.dispose();
      key.shadow.dispose();
    }
  };
}
