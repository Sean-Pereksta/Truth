import {keepLighting} from './keep-light.js';
import {reflectionSky} from './daylight.js';
import {pendants} from './keep-wings.js';
import * as T from './three.module.js';
import {materialFactory} from './surfaces.js';
import {buildFire} from './keep-fire.js';
import {dressKeep} from './keep-art.js';
import {buildBallroom,sunGate} from './ballroom.js';
import {CELL,armory,BALLROOM,HEIGHTS,SUNBREAK,suitFor} from './forsaken.js';
import {equip,armorBust,sunbreakHammer} from './figures.js';

const {cos,sin,PI}=Math;
const brass=0xd29d53,iron=0x424151;
const relief=[0xaaa19a,0x9fbed0,0xe2cfaa,0xffefc6];
const rune=[0xf89a49,0x55e4ff,0xffcc5a,0xffe397];

// A single distant fork, visible through a different breach each time.
// Light the exterior briefly with the existing key instead of a new light.
function keepStorm(root,batch){
  const material=new T.MeshBasicMaterial({color:0xcddeff,side:T.DoubleSide,
    transparent:true,depthWrite:false,fog:false});
  const bolt=batch(material);
  for(const branch of [false,true]){
    const point=(i,d)=>[5+1.46*sin(i*7.09)+i*.31+d+(branch?(i-6)*1.07:0),
      41-1.9*i,-37];
    const width=branch?.078:.18;
    for(let i=branch?6:0;i<(branch?14:21);i++){
      bolt.face(point(i,0),point(i,width),point(i+1,width),point(i+1,0),0xffffff);
    }
  }
  const mesh=bolt.finish(root,false);
  mesh.name='Citadel lightning';
  mesh.visible=false;
  return (time,ambient)=>{
    const phase=(time+3)%19;
    mesh.visible=ambient&&phase<.66;
    if(!mesh.visible)return 0;
    mesh.rotation.y=Math.floor((time+3)/19)*PI/2;
    material.opacity=(1-phase/.66)**2;
    return material.opacity;
  };
}

// Build static geometry by material. The same solids that stop the actors
// define every wall face, shaft, threshold and exterior opening.
export function buildKeepWorld(scene,map,quality,batch){
  const oldFog=scene.fog,oldBackground=scene.background;
  const root=new T.Group(),low=quality==='low',surface=materialFactory(quality,false,true);
  scene.add(root);
  scene.background=new T.Color(0x24213c);
  scene.fog=new T.FogExp2(0x38304a,.026);
  const sky=new T.HemisphereLight(0xbcd9ff,0xbd8477,1.62);
  const key=new T.DirectionalLight(0xc1cdff,1.43);
  key.position.set(23,38,-18);
  root.add(key,sky);
  const oldEnvironment=scene.environment;
  const environment=low?null:reflectionSky({key,night:true});
  scene.environment=environment;
  const stone=batch(surface('stone')),walls=batch(surface('masonry')),metal=batch(surface('bronze'));
  const wood=batch(surface('wood')),cloth=batch(surface('cloth'));
  const lit=batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const gates=[],fires=[],racks=[],accents=[];
  function accent(panel,key,color){
    const [x,y,z]=panel.point(0,2.16,1.06);
    accents.push({x,y,z,color});
    if(key==='forge')for(let j=-2;j<=2;j++){
      const [x,y,z]=panel.point(j*.36,.74+.16*(j%2)**2,.211);
      fires.push({x,y,z,f:0,hearth:true});
    }
  }
  const {entries,shafts,floors}=map.keep;
  // Local x runs along the face and local z points into the room.
  function face(x,y,z,nx,nz){
    const point=(u,v,w=0)=>[x+u*nz+w*nx,y+v,z-u*nx+w*nz];
    const box=(b,u,v,w,width,height,depth,color,top=1)=>
      b.box(...point(u,v,w),nx?depth:width,height,nx?width:depth,color,top);
    return {point,box};
  }
  function arch(x,y,z,nx,nz,f){
    const {point,box}=face(x,y,z,nx,nz);
    const tint=relief[f];
    for(const sign of [-1,1]){
      const u=1.58*sign;
      box(stone,u,0,0,.23,4.58,.39,tint);
      box(stone,u,0,0,.31,.43,.49,tint,.82);
      box(stone,u,4.32,0,.28,.23,.46,tint,1.28);
      box(metal,u,4.28,0,.29,.065,.48,brass);
      // Two converging arcs with recessed voussoirs and a gilt intrados.
      const at=(t,band,d)=>point(sign*(1-t)*(1.47+band),4.55+1.53*Math.sqrt(t)+band,d);
      for(let i=0;i<7;i++){
        const a=i/7,b=(i+.97)/7;
        for(const w of [-.18,.18]){
          stone.face(at(a,0,w),at(b,0,w),at(b,.28,w),at(a,.28,w),i%2?tint:0x897f7c);
          if(f)metal.face(at(a,.07,w*1.05),at(b,.07,w*1.05),at(b,.1,w*1.05),at(a,.1,w*1.05),brass);
        }
        stone.face(at(a,0,-.18),at(b,0,-.18),at(b,0,.18),at(a,0,.18),tint);
      }
    }
    box(metal,0,5.88,0,.22,.5,.49,brass,1.5);
    box(lit,0,6,0,.09,.21,.51,rune[f]);
  }
  for(const b of map.blocks){
    const {x,z,w,d,base:y,h,floor:f}=b;
    if(b.kind==='iron'){
      const group=new T.Group(),bars=batch(surface('bronze'));
      const {box}=face(0,0,0,Number(w<d),Number(w>=d));
      for(let i=-5;i<=5;i++){
        box(bars,i*.31,0,0,.12,6.5,.17,iron);
        box(bars,i*.31,.03,0,.025,.29,.21,brass,7);
      }
      for(const v of [.34,1.25,2.68,4.26,5.62])box(bars,0,v,0,CELL,.15,.23,brass);
      box(bars,0,1.32,0,.55,.58,.37,brass);
      box(bars,0,1.49,0,.1,.21,.39,iron);
      group.position.set(x,y,z);
      bars.finish(group,false);root.add(group);
      gates.push({group,b});
      arch(x,y,z,Number(w<d),Number(w>=d),f);
    }else if(b.kind==='vault'||b.kind==='foundation'){
      stone.box(x,y,z,w,h-y,d,b.kind==='foundation'?0x877a71:0x9a9493);
    }else{
      walls.box(x,y,z,w,h-y,d,[0x918386,0x73839b,0x9c8d99,0xcba77f][f]);
      if(b.kind==='lintel')continue;
      stone.box(x,y,z,w+.075,.32,d+.075,0x615863);
      stone.box(x,h-.42,z,w+.15,.4,d+.15,relief[f]);
      if(f)metal.box(x,h-.52,z,w+.14,.07,d+.14,brass);
    }
  }
  for(const e of [...entries,...map.ladders]){
    const {x,z,nx,nz,base,h}=e;
    const {box}=face(x,base,z,nx,nz);
    const large=!!e.landing,span=large?1.55:1.05;
    for(const side of [-1,1]){
      box(wood,side*span/2,0,.13,.105,h-base,.12,0x814934);
      for(let j=.23;j<h-base;j+=1.6)box(metal,side*span/2,j,.13,.13,.105,.19,brass);
    }
    for(let j=.18;j<h-base-.07;j+=.32)box(wood,0,j,.16,span,.083,.102,0xb77d48);
    if(large)arch(x-nx*2.94,h,z-nz*2.94,nx,nz,e.floor);
  }
  for(const s of shafts){
    const {nz,z}=s.ladder;
    arch(s.x,s.h,z,0,-nz,s.floor+1);
    // Brass hand rails and a bright sill identify the descent from above.
    const lip=face(s.x,s.h,z,0,-nz);
    for(const j of [-1,1]){
      lip.box(metal,j*.64,0,.12,.084,.87,.095,brass);
      lip.box(lit,j*.64,.84,.12,.1,.085,.11,rune[s.floor+1]);
    }
    lip.box(lit,0,.018,.16,1.3,.012,.055,rune[s.floor+1]);
    if(s.floor===BALLROOM-1){
      for(const upper of [false,true])sunGate(face,{metal,lit,stone},s,upper);
      for(const j of [-1,1])flame(s.x+j*1.59,s.y+2.52,s.z+nz*(CELL/2+.33),s.floor);
    }
    // A bright chevron at the foot of a ladder, visible through the gate.
    const {point}=face(s.x,s.y,z,0,nz);
    for(const j of [-1,1])for(const v of [2.5,3.1])
      lit.face(point(j*.4,v,.23),point(0,v+.37,.23),point(0,v+.47,.23),point(j*.4,v+.1,.23),rune[s.floor+1]);
  }
  function flame(x,y,z,f){
    metal.turn(x,y-.44,z,.08,.17,.14,brass,8);
    metal.turn(x,y-.31,z,.17,.29,.3,iron,10,.08);
    metal.turn(x,y-.09,z,.298,.31,.095,brass,10);
    lit.turn(x,y+.006,z,.255,.235,.012,f===1?0x2e9cdb:0xde3911,10);
    const spikes=low?4:8;
    for(let j=0;j<spikes;j++){
      const a=j*Math.PI*2/spikes,dx=Math.cos(a),dz=Math.sin(a);
      metal.turn(x+.28*dx,y-.11,z+.28*dz,.043,.009,.24,iron,4);
      stone.box(x+.173*dx,y+.014,z+.173*dz,.112,.048,.112,0x39292c,.7);
    }
    fires.push({x,y:y+.024,z,f});
  }
  // Batch the extra interiors by storey so split views can cull independently.
  const decks=HEIGHTS.slice(0,BALLROOM).map((y,f)=>{
    const deck=new T.Object3D();
    deck.name='Citadel wing '+(f+1);
    root.add(deck);
    return deck;
  });
  const interiors=decks.map(()=>({
    stone:batch(surface('stone')),wood:batch(surface('wood')),metal:batch(surface('bronze')),
    lit:batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  }));
  dressKeep(map,low,face,flame,{stone,metal,lit,cloth},interiors,accent);
  for(const [f,materials] of interiors.entries()){
    pendants(map,f,materials,low);
    for(const b of Object.values(materials))b.finish(decks[f],false);
  }
  for(const [f,nodes] of floors.entries()){
    if(f===BALLROOM)continue;
    const cells=new Set(nodes.map(n=>n.row*15+n.col));
    for(const {x,y,z,col,row} of nodes){
      if(!row||!col||row===14||col===14)continue;
      const i=row*15+col,seed=17*col+7*row+3*f;
      const across=cells.has(i-1)&&cells.has(i+1);
      const along=cells.has(i-15)&&cells.has(i+15);
      if(seed%3===0&&((across&&!cells.has(i-15)&&!cells.has(i+15))||
          (along&&!cells.has(i-1)&&!cells.has(i+1)))){
        arch(x,y,z,Number(across),Number(!across),f);
      }
      if(f===2&&across&&along&&!(col===7&&row===10)){
        // Gilded ribs and suspended crown lights over the high crossing.
        for(const axis of [0,1]){
          stone.box(x,y+6.13,z,axis?6.8:.29,.36,axis?.29:6.8,relief[f]);
          metal.box(x,y+6.08,z,axis?6.8:.22,.05,axis?.22:6.8,brass);
        }
        metal.turn(x,y+5.45,z,.04,.04,.68,iron);
        metal.turn(x,y+5.38,z,.75,.5,.12,brass,12);
        for(let j=0;j<8;j++)lit.turn(x+.6*Math.cos(j*Math.PI/4),y+5.5,z+.6*Math.sin(j*Math.PI/4),.065,.01,.27,0xffde92,6);
      }
    }
  }
  for(const s of map.stations){
    const {x,y,z,floor:f}=s;
    if(s.type==='armor'||s.weapon===SUNBREAK){
      const ultimate=s.weapon===SUNBREAK;
      const {box,point}=face(x,y,z,-s.nx,-s.nz);
      const tint=ultimate?0x86eeff:[0xd0eaff,0x47ffc1,0xff6b34,0xffd245][f];
      // Recessed shield and tier pips behind the real wearable bust.
      if(!ultimate){
        box(wood,0,.32,-.44,1.94,2.65,.14,0x272338);
        for(const j of [-1,1]){
          box(metal,j*.93,.28,-.36,.092,2.72,.1,brass);
          box(lit,j*.83,.47,-.35,.025,2.36,.07,tint);
        }
        for(const v of [.31,2.93])box(metal,0,v,-.34,2.1,.105,.15,brass);
        for(let i=0;i<=f;i++)box(lit,(i-f/2)*.19,2.63,-.31,.09,.21,.04,tint);
      }else{
        // Radial bronze corona under the rose window.
        const ray=(i,r)=>point(Math.cos(i*PI/16)*r,1.83+Math.sin(i*PI/16)*r,-.42);
        for(let i=0;i<32;i++){
          metal.face(ray(i-.44,.87),ray(i, i%4?1.13:1.47),ray(i+.44,.87),null,brass);
          lit.face(ray(i,.82),ray(i+1,.82),ray(i+1,.87),ray(i,.87),tint);
        }
      }
      for(const [v,r,top,h,color,b] of [[0,.69,.61,.15,brass,metal],[.15,.6,.41,.42,0x292a43,stone],
        [.57,.44,.65,.12,brass,metal],[.69,.65,.65,.04,tint,lit],[.73,.65,.59,.06,iron,metal]])
        b.turn(x,y+v,z,r,top,h,color,12);
      const geometry=ultimate?sunbreakHammer(true):armorBust(s.armor,!low);
      geometry.center();geometry.computeBoundingBox();
      const size=geometry.boundingBox.getSize(new T.Vector3());
      const model=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,
        side:T.DoubleSide,roughness:.39,metalness:.29,emissive:tint,emissiveIntensity:.075}));
      model.name=ultimate?armory.get(s.weapon).name:suitFor(s.armor).name+' armor';
      model.rotation.order='YXZ';
      model.rotation.y=Math.atan2(s.nx,s.nz)+(ultimate?PI+.22:0);
      model.rotation.z=ultimate?-.47:0;
      model.scale.setScalar((ultimate?1.72:1.59)/size.y);
      model.position.set(x,y+(ultimate?1.91:1.67),z);
      root.add(model);
      if(ultimate)racks.push({model,s,center:1.91});
      accents.push({x:x-s.nx*.92,y:y+2.23,z:z-s.nz*.92,color:tint,rack:true});
    }else if(s.type==='rack'){
      const {box}=face(x,y,z,-s.nx,-s.nz);
      box(wood,0,.34,-.16,2.17,2.64,.19,0x563435);
      for(const sign of [-1,1]){
        box(metal,sign*1.04,.29,-.04,.095,2.79,.15,brass);
        box(lit,sign*.9,.46,-.04,.025,2.36,.04,rune[f]);
      }
      for(const v of [.3,2.9])box(metal,0,v,-.06,2.32,.13,.16,brass);
      for(let i=0;i<=f;i++)box(lit,(i-f/2)*.15,2.54,.05,.07,.24,.06,rune[f]);
      const geometry=equip(s.weapon,true,0,0);
      geometry.center();geometry.computeBoundingBox();
      const size=geometry.boundingBox.getSize(new T.Vector3());
      const material=new T.MeshStandardMaterial({vertexColors:true,emissive:rune[f],emissiveIntensity:.23});
      const model=new T.Mesh(geometry,material);
      model.scale.setScalar(Math.min(4.5,1.93/Math.max(size.x,size.y,size.z)));
      model.rotation.order='YXZ';model.rotation.y=Math.atan2(-s.nx,-s.nz);
      model.rotation.z=armory.get(s.weapon).speed?-.28:-.74;
      model.position.set(x-.19*s.nx,y+1.57,z-.19*s.nz);
      root.add(model);racks.push({model,s});
    }else if(!s.cost){
      const tint=s.type==='revive'?0x86ffc2:s.type==='fountain'?0x60dbff:0xffc758;
      stone.turn(x,y,z,.61,.42,.63,relief[f]);
      metal.turn(x,y+.63,z,.44,.58,.12,brass);
      lit.turn(x,y+.75,z,.45,.25,.11,tint);
      lit.turn(x,y+1,z,.01,.19,.31,tint);
      lit.turn(x,y+1.31,z,.19,.01,.31,tint);
    }
  }
  const altar=map.zone;
  for(let j=0;j<32;j++){
    const a=j*Math.PI/16;
    lit.box(altar.x+2.55*Math.cos(a),altar.y+.006,altar.z+2.55*Math.sin(a),.15,.01,.15,0xffcd67);
  }
  // Broken tombs and spires below the wall. None provides a landing.
  stone.box(0,-.6,0,176,.6,176,0x3d394b);
  // Each breach looks onto its own skyline beyond the playable bounds.
  for(let j=-3;j<=3;j++){
    const u=j*8;
    // Northern aqueduct with two illuminated galleries.
    walls.box(u,0,-43,2.25,33,3,0x797389,.76);
    for(const h of [14,31]){
      stone.box(u,h,-43,8,.86,3.4,0xaba4ae);
      lit.box(u,h+.7,-43,8,.09,3.46,0x89ecff);
      for(let k=0;k<12;k++){
        const arc=(a,r)=>[u+4+r*cos(a*PI/12),h-4.2+r*sin(a*PI/12),-41.43];
        stone.face(arc(k,3.12),arc(k+1,3.12),arc(k+1,4.23),arc(k,4.23),0x9292ab);
      }
    }
    // Eastern amethyst cliffs.
    for(let k=0;k<3;k++){
      const h=18+8*cos(j*2+k)+k*6,depth=u+2.31*k;
      stone.turn(44+k,0,depth,3.9,2.22,h,0x50457a,5);
      lit.turn(44+k,h,depth,2.23,.02,6.7,k%2?0x8793ed:0xb283ed,5);
    }
    // Southern cypresses and bronze watch fires to the west.
    for(let k=0;k<4;k++){
      const h=12+13*sin(j*4+k)**2;
      wood.turn(u+2*k,0,43+k,.59,.34,5,0x563c45,7);
      for(let i=0;i<3;i++)stone.turn(u+2*k,3+i*h*.22,43+k,3-i*.56,0,h*.7,0x215557+i*0x041009,8);
    }
    const h=17+4*(j%2);
    walls.turn(-44,0,u,3.92,2.44,h,0x723c40,8);
    metal.turn(-44,h,u,2.56,3.6,2.7,brass,8);
    for(let k=-2;k<=2;k++)lit.turn(-44,h+2.7,u+1.14*k,1.13,0,7.7-2.48*Math.abs(k),k%2?0xff7e29:0xffc353,6);
  }
  for(let i=0;i<108;i++){
    const a=i*2.4,r=54+(i*13)%17,x=Math.cos(a)*r,z=Math.sin(a)*r;
    const h=4+(i*17)%24;
    walls.box(x,0,z,3,h,3,0x393447,.78);
    stone.turn(x,h,z,2.06,0,h*.52,0x28283e,8);
    for(let j=2;j<h;j+=4)lit.box(x,j,z,.27,.78,3.05,0xff9256);
  }
  for(const b of [walls,stone,wood,cloth,metal,lit])b.finish(root,false);
  const ballroom=buildBallroom(root,map,face,batch,surface,low);
  const animateFire=buildFire(root,fires,low);
  const lights=Array.from({length:low?1:3},()=>{
    const light=new T.PointLight(0xffa457,0,8,1.65);
    root.add(light);return light;
  });
  const daySky=new T.Color(0xfff3df),sunlight=new T.Color(0xffd48c);
  const sources=fires.filter(p=>!p.hearth).concat(accents);
  for(const s of map.stations){
    if(s.type==='rack'&&s.weapon!==SUNBREAK){
      sources.push({x:s.x-s.nx*.8,y:s.y+1.51,z:s.z-s.nz*.8,color:rune[s.floor],rack:true});
      continue;
    }
    if(s.cost)continue;
    const color={revive:0x64ffab,fountain:0x64dcff,blessing:0xffc354}[s.type];
    if(color)sources.push({x:s.x,y:s.y+1.9,z:s.z,color});
  }
  const lighting=keepLighting(root,map,sources,lights,low);
  const storm=keepStorm(root,batch);
  let clock=0,flash=0;
  return {key,sky,
    update(t,m,pressure=0,ambient=true){
      clock=t;
      flash=storm(t,ambient&&pressure<2);
      for(const {group,b} of gates)group.visible=!m?.zstate?.open.includes(b.station);
      for(const {model,s,center=1.57} of racks){
        model.position.y=s.y+center+.052*Math.sin(2*t+s.weapon);
        model.material.emissiveIntensity=(s.weapon===SUNBREAK?.12:.17+.08*s.floor)+.068*Math.cos(3*t+s.weapon);
      }
      animateFire(t);
      ballroom.update(t);
    },
    frameStations(cam){
      const {x,y,z}=cam.position;
      const sun=T.MathUtils.smoothstep(y,HEIGHTS[BALLROOM]-1.8,HEIGHTS[BALLROOM]+.7);
      ballroom.room.visible=sun>0||Math.max(Math.abs(x),Math.abs(z))>map.keep.edge;
      const outside=Math.max(Math.abs(x),Math.abs(z))>map.keep.edge-CELL;
      for(const [f,deck] of decks.entries())deck.visible=outside||y>=HEIGHTS[f]-1.9&&y<=HEIGHTS[f]+9;
      scene.fog.density=.026-.016*sun;
      sky.color.set(0xd7e4ff).lerp(daySky,sun);
      sky.intensity=2.05+sun*.39;
      key.color.set(0xc1cdff).lerp(sunlight,sun);
      key.intensity=1.56+sun*1.44+flash*.86*(1-sun);
      key.position.set(23-16*sun,38-18*sun,-18+57*sun);
      key.updateMatrixWorld();
      lighting.frame(cam.position,clock);
    },
    dispose(){
      lighting.dispose();scene.environment=oldEnvironment;environment?.dispose();
      scene.remove(root);scene.background=oldBackground;scene.fog=oldFog;
      const free=new Set();
      root.traverse(o=>{
        if(!o.material)return;
        free.add(o.geometry);free.add(o.material);
        if(o.isInstancedMesh)free.add(o);
        for(const v of Object.values(o.material))if(v?.isTexture)free.add(v);
      });
      for(const v of free)v.dispose();
    }
  };
}
