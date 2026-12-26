import * as T from './three.module.js';
import {createWarrior,createHands,retireModel} from './figures.js';
import {buildFor,masteryLevel} from './career.js';
import {startSlot,slotWeapon,SPEAR,weaponSlot} from './loadouts.js';
import {flash,motif} from './flash.js';
import {preloadPortrait} from './portrait.js';
import {studio,poseCamera,tallCrown} from './inspection.js';
import {localHit,flinch} from './contact.js';
import {FrameMotion,stride,cameraHeight,cameraBob,motionFov} from './motion.js';
import {eye,floorAt} from './movement.js';
import {LAST_UNDEAD,MAX_BODIES} from './horde-size.js';
import {HordeView} from './fallen.js';
import {ArenaEffects} from './arenaFx.js';
import {lightHands} from './daylight.js';
import {Stroke,tintOf} from './strokes.js';
import {Ordnance} from './ordnance.js';
import {armory,SUNBREAK} from './forsaken.js';
import {MutationEffects} from './mutations.js';
import {spectate} from './caldera.js';
import {buildWorld} from './world.js';
import {getMap,RUNG_SPACING,FIRST_RUNG} from './maps.js';

// Filter only supported steps. Collision, jumps and ladder paths keep their
// exact heights. Store the two low-pass stages per fighter, never per camera.
export function smoothSteps(v,p,dt,y=p.y) {
  const dy=y-v.lastY;
  if(!p.hp || (p.displayClimb??p.climb) || !Number.isFinite(dy) || Math.abs(dy)>.7) {
    v.stepY=v.floorY=y;
  } else {
    // Carry any remaining visual offset into a jump without delaying takeoff.
    if(!p.grounded || !v.supported) {v.stepY+=dy;v.floorY+=dy;}
    const blend=1-Math.exp(-27*dt);
    v.stepY+=(y-v.stepY)*blend;
    v.floorY+=(v.stepY-v.floorY)*blend;
  }
  v.lastY=y;
  v.supported=p.grounded;
  return v.floorY;
}
const TAU=Math.PI*2;
const clip=x=>Math.max(0,Math.min(1,x));
const Y=new T.Vector3(0,1,0);
const colors=[0x32f3e5,0xff5536,0xffc553];
const relics=['Thunderstone','Phoenix Sling','Club of Atlas','Obsidian Meteor',
  'Frostbound Stone','Echoing Fang',"Sun God\'s Wrath",'The Eye of Ra'];
const quality={competitive:[1,1050000,12],low:[1,680000,9],medium:[1.2,1200000,14],high:[1.75,2350000,19],ultra:[2,4000000,26]};

// Coarse view cones for the shared instance batches. Include a generous
// margin for the arm span, bob, hit kick and camera roll. Each creature
// still gets one pose for all local players, even in the four-seat grid.
export function hordeVisibility(players,looks,tiles){
  const cones=players.map((p,i)=>{
    const look=looks[i]||p;
    const yaw=look.yaw??p.yaw,pitch=look.pitch??p.pitch;
    const aspect=tiles[i].w/tiles[i].h;
    const half=(71+Math.min(14,Math.max(0,(1.13-aspect)*24)))*Math.PI/360;
    const slope=Math.tan(half);
    const wide=Math.atan(slope*aspect)+.12,high=Math.atan(slope)+.13;
    return {
      x:p.x,y:p.y+eye(p),z:p.z,sy:Math.sin(yaw),cy:Math.cos(yaw),
      sp:Math.sin(pitch),cp:Math.cos(pitch),left:Math.cos(wide),ahead:Math.sin(wide),
      top:Math.cos(high),rise:Math.sin(high),slack:!p.hp||p.climb||p.slide?1.4:.25
    };
  });
  return (z,fall)=>{
    if(z.boss||z.kind==='hydra')return true;
    const scale=Math.max(1,z.scale||1),radius=(fall?2.65:1.62)*scale;
    for(const c of cones){
      const dx=z.x-c.x,dz=z.z-c.z,dy=z.y+.93*scale-c.y;
      const along=-dx*c.sy-dz*c.cy,forward=along*c.cp+dy*c.sp;
      if(Math.abs(dx*c.cy-dz*c.sy)*c.left>forward*c.ahead+radius+c.slack)continue;
      if(Math.abs(dy*c.cp-along*c.sp)*c.top<=forward*c.rise+radius+c.slack)return true;
    }
    return false;
  };
}

// Layer zero is common to all panels. Each camera also reads one bit
// for the body detail appropriate at its own distance. Keep the switching
// margin independent for each player when they pass one another.
export function distantPanels(p,players,radius,previous=0){
  let mask=0;
  for(let i=0;i<players.length;i++){
    const q=players[i],bit=2<<i;
    const cutoff=radius*((previous&bit)?.94:1.06);
    if(q===p||(p.x-q.x)**2+(p.z-q.z)**2>cutoff*cutoff)mask|=bit;
  }
  return mask;
}

export function panels(n,layout,w,h) {
  const across=n>2||n===2&&layout!=='horizontal'?2:1;
  const down=n>2||n===2&&layout==='horizontal'?2:1;
  return Array.from({length:n},(_,i)=>{
    const x=i%across,y=Math.floor(i/across);
    return {x:w*x/across,y:h*(down-y-1)/down,w:w/across,h:h/down};
  });
}

function pool(parent,shape,mat,count) {
  const m=new T.InstancedMesh(shape,mat,count);
  m.frustumCulled=false; m.count=0; parent.add(m);
  return m;
}
function halo() {
  const el=document.createElement('canvas');
  el.height=el.width=64;
  const ctx=el.getContext('2d'), g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'white'); g.addColorStop(.26,'#ffea'); g.addColorStop(1,'#ff00');
  ctx.fillStyle=g; ctx.fillRect(0,0,64,64);
  return new T.CanvasTexture(el);
}

// Two batches shared by the entire roster. Rebuild each panel from live
// timers so an expired effect cannot follow a recycled rig or zombie ID.
export class StatusEffects {
  constructor(parent,map=null) {
    const layer={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
    this.mist=pool(parent,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({...layer,map,opacity:.46}),MAX_BODIES*2);
    this.motes=pool(parent,new T.OctahedronGeometry(1),new T.MeshBasicMaterial({...layer,opacity:.86}),MAX_BODIES*10);
    this.tmp=new T.Object3D();
    this.color=new T.Color();
  }
  begin(){
    this.mist.count=this.motes.count=0;
  }
  add(q,cam,t,range,y,at=q) {
    if(!(q.chill>0||q.burn>0)||!(q.hp>0)||q.downed||q.hidden)return;
    const {mist,motes,tmp,color}=this;
    const distance=Math.hypot(cam.position.x-at.x,cam.position.z-at.z);
    const crawler=q.kind==='crawler',w=crawler?1:q.scale||1;
    const h=crawler?.39:q.slide||q.crouch?.7:w;
    if(q.kind==='pharaoh')y+=.25+.093*Math.sin(t*3);
    const proximity=clip(distance/w-.28);
    if(!proximity)return;
    for(let i=0;i<2;i++){
      const ice=i===0,remaining=ice?q.chill:q.burn;
      if(!(remaining>0)||mist.count>=mist.instanceMatrix.count)continue;
      const fade=proximity*clip(remaining/(ice?.28:.48));
      const phase=t*(ice?3.7:13)+q.id*2.4;
      const pulse=1+(ice?.045:.09)*Math.sin(phase);
      tmp.position.set(at.x,y+h*(ice?.99:.75),at.z);
      tmp.quaternion.copy(cam.quaternion);
      tmp.scale.set(w*pulse*(ice?1.76:1.35),h*pulse*(ice?2.52:1.84),1);
      tmp.updateMatrix();
      mist.setMatrixAt(mist.count,tmp.matrix);
      mist.setColorAt(mist.count++,color.set(ice?0x268eff:0xff500b).multiplyScalar(fade*(ice?1:.44)));
      if(distance>range&&!q.boss)continue;
      // Cold flecks spiral down. Smaller sparks lift from the lower torso.
      for(let j=0;j<(ice?6:4)&&motes.count<motes.instanceMatrix.count;j++){
        const life=(q.id*.37+j*.382+t*(ice?.68:1.45))%1;
        const a=q.id+j*2.4+t*(ice?1.7:-.82);
        const r=w*(ice?.43:.3+.14*life);
        const size=(ice?.032:.021)*w*Math.sin(Math.PI*life)*fade;
        tmp.position.set(at.x+r*Math.sin(a),y+h*(ice?1.74-1.57*life:.41+life*1.19),at.z+r*Math.cos(a));
        tmp.rotation.set(.23,a,.4*Math.sin(a));
        tmp.scale.set(size,size*(ice?1.7:2.5),size);
        tmp.updateMatrix();
        motes.setMatrixAt(motes.count,tmp.matrix);
        motes.setColorAt(motes.count++,color.set(ice?(j%2?0x73ceff:0xc7faff):(j%2?0xffbd54:0xff570a)));
      }
    }
  }
  finish(){
    for(const m of [this.mist,this.motes]){
      m.visible=m.count>0;
      if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  }
}

const contactTint={wood:0xc8844c,metal:0xffcf70,shield:0xffe4a8,stone:0xc5bbaa,dirt:0xb8966c,slam:0xf1bc6c};
function fissureMap(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');ctx.translate(128,128);
  for(let i=0;i<11;i++){
    ctx.rotate(2.4);ctx.strokeStyle='#401d0c';
    let y=0;
    for(let j=1;j<=7;j++){
      ctx.beginPath();ctx.moveTo((j-1)*15,y);
      y+=9*Math.sin(j*13.4+i*4.9);
      ctx.lineTo(j*15,y);
      if(j===4){ctx.moveTo(60,y);ctx.lineTo(72,y+9);ctx.lineTo(88,y+8);}
      ctx.lineWidth=4-j*.5;ctx.stroke();
    }
  }
  return new T.CanvasTexture(c);
}

export class ArenaView {
  constructor(canvas,settings) {
    this.settings=settings;
    for(const page of ['heroes','profiles','cuirasses','panoply','casques','bronze','tassets','hollow','burial','regents','restless','shrouds'])preloadPortrait(page);
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:['high','ultra'].includes(settings.quality),powerPreference:'high-performance',alpha:false});
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.autoClear=false;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.08;
    this.scene=new T.Scene();
    this.cam=new T.PerspectiveCamera(65,1,.035,320);
    this.cam.rotation.order='YXZ';
    this.portrait=new T.Scene();
    this.lineup=[];
    this.camp=new T.Group();
    this.scene.add(this.camp);
    this.soldiers=[];
    this.undead=new HordeView(this.camp);
    const soft=new T.PointLight(0xffe1b4,4.4,5);
    soft.position.set(.5,2.26,1.5);
    const back=new T.DirectionalLight(0xffdfa7,3.05);
    back.position.set(2,2,-3);
    this.portrait.add(soft,back,new T.HemisphereLight(0xc6e1ff,0xf0ac80,1.21));
    this.units=[];
    this.local=[];
    this.actors=new T.Group();
    this.scene.add(this.actors);
    this.mutations=new MutationEffects(this.actors);
    this.foreground=new T.Scene();
    this.handcam=new T.PerspectiveCamera(65,1,this.cam.near,this.cam.far);
    const light=this.handLight=new T.DirectionalLight(0xffe0b9,2.8);
    light.position.set(-2,4,1);
    this.handSky=new T.HemisphereLight();
    // Warm fill keeps the silhouette readable in the temple and at night.
    const fill=new T.DirectionalLight(0xffc88b,1.32);
    fill.position.set(-.6,1,.57);
    this.foreground.add(light,this.handSky,fill);
    this.rim=new T.DirectionalLight(0xffbf62,2.2);
    this.rim.position.set(-3,1,-3);
    this.portrait.add(this.rim);
    this.arena=new ArenaEffects(this.actors);
    this.horde=new HordeView(this.actors);
    this.marker=pool(this.actors,new T.OctahedronGeometry(.062),new T.MeshBasicMaterial(),12);
    this.shade=pool(this.actors,new T.PlaneGeometry(1.52,1.26),
      new T.MeshBasicMaterial({map:halo(),color:0x1d130a,transparent:true,depthWrite:false,opacity:.64}),MAX_BODIES);
    const glow=halo();
    this.ordnance=new Ordnance(this.actors,glow);
    this.status=new StatusEffects(this.actors,glow);
    const additive={depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false};
    this.flares=pool(this.actors,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({...additive,map:glow}),48);
    this.waves=pool(this.actors,new T.RingGeometry(.91,1,36),new T.MeshBasicMaterial({
      ...additive,side:T.DoubleSide,opacity:.75
    }),48);
    this.specks=pool(this.actors,new T.OctahedronGeometry(1),new T.MeshBasicMaterial({...additive}),256);
    this.cracks=pool(this.actors,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      map:fissureMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
    }),48);
    this.flashes=flash(this.actors);
    // Allocate the instance colour stream before compiling the program.
    // Otherwise its first real hit would produce a different shader key.
    const white=new T.Color(0xffffff);
    this.fx=new T.Group();
    this.actors.add(this.fx);
    this.fx.add(this.cracks,this.flashes,this.flares,this.waves,this.specks,this.marker,
      this.status.mist,this.status.motes,...this.ordnance.batches);
    for(const particle of this.fx.children)particle.setColorAt(0,white);
    this.reactions=[];
    this.collapseAt=new Float64Array(LAST_UNDEAD+1);
    this.displaceX=new Float32Array(LAST_UNDEAD+1);
    this.displaceZ=new Float32Array(LAST_UNDEAD+1);
    this.deflections=[];
    this.restores=[];
    this.contacts=new Float32Array(LAST_UNDEAD+1);
    this.hitStop=new Float32Array(12);
    this.tmp=new T.Object3D();
    this.dir=new T.Vector3();
    this.tint=new T.Color();
    const dustPositions=Float32Array.from({length:260*3},()=>Math.random()*8-4);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(dustPositions,3));
    this.dust=new T.Points(geo,new T.PointsMaterial({map:halo(),size:.032,color:0xffce6f,transparent:true,opacity:.78,depthWrite:false,blending:T.AdditiveBlending}));
    this.dust.position.y=1.6;
    this.portrait.add(this.dust);
    this.clock=0;
    this.scale=1;
    this.attacks=new Float32Array(LAST_UNDEAD+1);
    this.castTimes=new Float32Array(LAST_UNDEAD+1);
    this.strikes=[];
    this.falls=new Float32Array(LAST_UNDEAD+1);
    this.bumps=new Float32Array(12);
    this.thumb=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    this.thumb.texture.colorSpace=T.SRGBColorSpace;
    this.resize();
  }
  resize() {
    this.repaint=true;
    const w=innerWidth,h=innerHeight;
    const [dpr,pixels]=quality[this.settings.quality]||quality.medium;
    this.renderer.setDrawingBufferSize(w,h,Math.min(devicePixelRatio,dpr,Math.sqrt(pixels/(w*h)))*this.scale);
    const thumb=this.quality==='low'?Math.min(w*.55,720):Math.min(w*.79,1280);
    this.thumb.setSize(Math.max(1,Math.round(thumb)),Math.max(1,Math.round(thumb*h/w)));
    for(const cam of [this.cam,this.handcam]) {
      cam.aspect=w/h;
      cam.updateProjectionMatrix();
    }
  }
  load(id,options=this.settings) {
    const fort=!!(options.gates||options.crystals);
    const key=[id,this.settings.quality,options.mode==='zombies',fort,options.weather,options.timeOfDay].join('|');
    if(this.sceneKey===key)return;
    this.sceneKey=key;
    this.map=id;
    this.quality=this.settings.quality==='competitive'?'low':this.settings.quality;
    this.pressure=0;
    this.prepared=null;
    this.world?.dispose();
    this.renderer.shadowMap.enabled=this.quality!=='low';
    this.world=buildWorld(this.scene,fort?options.map:getMap(id,options),this.quality,options);
    // Start compiling both horde materials before the first creature
    // reaches the near boundary. The empty batches are reused by wave one.
    this.firstWave=options.mode==='zombies'?
      [this.horde.batch('forgotten',true)[0].mesh,this.horde.batch('forgotten',false)[0].mesh]:null;
    this.foreground.environment=this.portrait.environment=this.scene.environment;
    this.scale=1;
    this.resize();
  }
  lobby(id) {
    this.load(id);
    this.actors.visible=false;
    this.camp.visible=true;
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0,0,innerWidth,innerHeight);
    this.cam.clearViewOffset();
    this.cam.layers.set(0);
    this.scale=1;
    this.resize();
  }
  showHero(dt,gear,kit=0,armory=false,roster=[],inspection=null) {
    this.load(this.settings.map);
    const t=this.clock+=dt, cam=this.cam;
    const profile=this.settings,cursed=profile.mode==='zombies';
    const count=armory||inspection?1:Math.min(4,Math.max(1,roster?.length||profile.locals||1));
    const flash=cursed?Math.pow(Math.max(0,Math.cos(t*.96)),81)*Math.max(0,Math.cos(32*t)):0;
    this.rim.color.set(cursed?0x55cfff:0xffbf62);this.rim.intensity=cursed?3.8+flash*6:2.2;
    this.dust.material.color.set(cursed?0x6ee7ff:0xffce6f);
    let elevated=false;
    for(const p of this.lineup)p.root.visible=false;
    for(let i=0;i<count;i++){
      const slot=i?profile.localSlots?.[i-1]??i:profile.selected;
      const member=i?roster?.[i]:null;
      const style=member?.build??(profile.builds?.[slot]?buildFor(profile,slot):{warrior:i});
      const warrior=this.model(this.lineup,i,inspection?{...style,armor:inspection.armor}:style,0,this.portrait,!i);
      const code=i?member?.kit??profile.loadouts[slot].code:kit;
      const weapon=i?slotWeapon(code,startSlot(code)):gear;
      warrior.root.position.set(i?i===3?-1.24:i===2?.74:-.64:0,0,i?i===3?-1.05:-.69:0);
      warrior.root.rotation.y=Math.PI-.45+Math.sin(t*.37+i)*.075+(cursed?.39*Math.sin(.67*t):0);
      if(inspection){
        warrior.root.rotation.y=Math.PI+inspection.angle;
        elevated=tallCrown(style.warrior,inspection.armor);
      }
      warrior.update({time:t+i,weapon,kit:code,speed:0,mastery:i?style.mastery:masteryLevel(profile.mastery?.[gear])},dt);
    }
    this.dust.rotation.y=t*.12;
    this.dust.position.y=1.6+.23*Math.sin(t*.63);
    const portrait=cam.aspect<=1 || (innerWidth<=660 && innerHeight>560);
    const compact=innerHeight<=620 && !portrait;
    const drift=.06*Math.sin(.28*t);
    cam.fov=portrait?45:36;
    cam.position.set(.55+drift,1.36,portrait?2.89:2.64);
    cam.lookAt(0,portrait?.99:compact?1.47:1.44,0);
    // Leave the fighter's right hand visible beside the loadout controls.
    const shiftX=armory?(portrait?.16:compact?.29:.225):(portrait?0:compact?.09:.17);
    const shiftY=portrait?(armory?-.196:.076):0;
    cam.setViewOffset(innerWidth,innerHeight,-shiftX*innerWidth,-shiftY*innerHeight,innerWidth,innerHeight);
    if(inspection){
      this.studio??=studio();
      poseCamera(cam,this.studio,innerWidth,innerHeight,inspection.frame,elevated);
      this.portrait.background=this.studio;
      this.renderer.clear();
      this.renderer.render(this.portrait,cam);
      this.repaint=true;
      return;
    }
    // Downsample the moving camp on the GPU. The portrait still draws at full
    // resolution while the wind, torches and sparring pair update less often.
    if(this.repaint||t>=this.nextCamp) {
      this.repaint=false;
      const interval=this.quality==='low'?.14:.074;
      this.nextCamp=t+interval;
      for(const s of this.soldiers)s.root.visible=false;
      if(!cursed)for(let i=0;i<2;i++){
        const s=this.model(this.soldiers,i,{warrior:i+1},i,this.camp);
        s.root.position.set(-2.85+i*1.65,0,-3.63+.22*Math.sin(t+i));
        s.root.rotation.y=i?Math.PI/2:-Math.PI/2;
        const beat=t*.81+i*.5;
        s.update({time:t,weapon:2,attack:1-beat%1,swing:Math.floor(beat)%3,speed:.24},interval);
      }
      this.undead.update(cursed?Array.from({length:5},(_,i)=>({
        id:i,hp:1,kind:['climber','legionary','forgotten','brute','plaguebearer'][i],scale:i===3?1.35:1,
        x:-3+i*1.39,y:0,z:-3.15-.47*i+.73*Math.sin(.58*t+i),yaw:Math.PI,speed:1.6
      })):[],[{x:0,z:0}],t,11,this.attacks);
      const lava=profile.mode==='lava';
      if(lava){
        this.lavaCam??=new T.PerspectiveCamera(54,1,.1,300);
        const c=this.lavaCam;
        c.aspect=cam.aspect;c.updateProjectionMatrix();
        c.position.set(30*Math.sin(.045*t+.67),19,30*Math.cos(.045*t+.67));
        c.lookAt(0,5,0);
      }
      this.world.update(t,lava?{time:31+9*Math.sin(t*.15),duration:150}:null,0,profile.ambient!==false);
      this.renderer.setRenderTarget(this.thumb);
      this.renderer.clear();
      this.renderer.shadowMap.needsUpdate=true;
      this.renderer.render(this.scene,lava?this.lavaCam:cam);
      this.renderer.setRenderTarget(null);
      this.portrait.background=this.thumb.texture;
    }
    this.renderer.clear();
    this.renderer.render(this.portrait,cam);
  }
  model(list,i,p,team,parent,hero=false,hands=false) {
    const key=(p.warrior&3)+4*(p.armor??0)+64*team;
    let unit=list[i];
    if(unit?.key!==key){
      if(unit)retireModel(unit);
      unit=list[i]=hands?createHands(p.warrior,p.armor,team):createWarrior(team,p.warrior,hero,p.armor);
      unit.key=key;
      if(!hero||hands)unit.stroke=new Stroke(unit.root);
      parent.add(unit.root);
    }
    unit.root.visible=true;
    return unit;
  }
  // Start the GPU work once, while the painted lobby is on screen. Both
  // rigs are reused for actual play or the camp. Rendering to a texture
  // requests a different program from rendering the very same mesh to
  // the canvas, so precompile that pass for the reflective harbor too.
  prepare(split=false){
    const reflection=this.map==='harbor'&&this.world.reflect&&!split&&
      (this.quality==='high'||this.quality==='ultra');
    if(this.prepared===this.world&&(!reflection||this.reflectionReady))return;
    const r=this.renderer;
    if(!this.soldiers[0])this.model(this.soldiers,0,{warrior:1},0,this.camp);
    if(!this.local[0])this.model(this.local,0,buildFor(this.settings),0,this.foreground,false,true);
    r.compile(this.scene,this.cam);
    r.compile(this.foreground,this.handcam);
    if(reflection){
      const prev=r.getRenderTarget();
      try{
        r.setRenderTarget(this.thumb);
        r.compile(this.scene,this.cam);
      }finally{
        r.setRenderTarget(prev);
      }
    }
    this.prepared=this.world;
    this.reflectionReady=!!reflection;
  }
  start(match,split=false) {
    this.load(match.map.id,match);
    this.crystalSiege=!!match.crystals;
    this.camp.visible=false;
    this.portrait.background=null;
    this.cam.clearViewOffset();
    this.cam.aspect=innerWidth/innerHeight;
    this.actors.visible=true;
    this.prepare(split);
    this.warmRigs=[];
    this.nextShadow=0;
    this.views=[];
    this.motion=new FrameMotion();
    this.undeadPositions=[];
    this.attacks.fill(0);
    this.strikes.length=0;
    this.reactions.length=0;
    this.collapseAt.fill(0);
    this.deflections.length=this.restores.length=0;
    this.contacts.fill(0);
    this.hitStop.fill(0);
    this.falls.fill(0);
    this.bumps.fill(0);
    this.bits=[];
    this.freeBits=[];
    this.pulses=[];
    this.elapsed=this.frames=this.fastWindows=this.slowFrames=0;
    for(const u of this.units)if(u)u.root.visible=false;
    for(const h of this.local)h.root.visible=false;
  }
  effect(e) {
    if(e.type==='shot'){
      this.attacks[e.by]=1;
      this.strikes[e.by]=e;
    }
    if(e.type==='spawn'){
      this.falls[e.by]=this.attacks[e.by]=0;
      this.strikes[e.by]=null;
      if(this.deflections)this.deflections[e.by]=this.restores[e.by]=null;
      if(this.reactions)this.reactions[e.by]=null;
      if(this.collapseAt)this.collapseAt[e.by]=0;
      if(this.hitStop&&e.by<this.hitStop.length)this.hitStop[e.by]=0;
      if(this.views)this.views[e.by]=undefined;
      if(this.motion)this.motion.start[e.by]=undefined;
      if(this.units?.[e.by])this.units[e.by].shown=false;
    }
    if(e.type==='kill')return this.collapseAt?.[e.target]||0;
    if(e.type==='purchase')e={...e,type:'impact',target:null};
    if(e.type==='climb'||e.type==='land')e={...e,type:'impact'};
    if(e.type!=='hit' && e.type!=='impact') return;
    if(!Number.isFinite(e.x+e.y+e.z))return;
    const strike=this.strikes[e.by];
    const melee=strike?.swing!=null&&weaponSlot(e.weapon)===2&&strike.weapon===e.weapon&&this.attacks[e.by]>.15&&
      !(e.weapon===26&&strike.swingMs===500&&strike.swing===0);
    // The host has already advanced to the contact frame.
    const delay=0;
    if(e.type==='impact'&&e.target!=null&&this.deflections){
      this.deflections[e.target]={at:this.clock,force:e.broken?1.6:.62};
      if(e.parry)this.deflections[e.by]={at:this.clock,force:1.15,parried:true};
    }
    if(e.type==='hit'&&e.weapon===14&&this.restores)this.restores[e.by]=this.clock;
    if(e.type==='impact'&&e.damage>0)this.world?.impactGate?.(e.z,this.clock+delay);
    this.pulses??=[];
    if(this.pulses.length>=48)this.pulses.shift();
    const born=this.clock+delay;
    this.pulses.push({...e,born,melee,body:e.target!=null});
    if(e.type==='hit'&&e.hp===0&&this.collapseAt)this.collapseAt[e.target]=born;
    return born;
  }
  burst(q){
    const w=q.weapon,parry=q.type==='impact'&&q.target!=null;
    const heavy=q.melee&&this.strikes?.[q.by]?.swing===2||w===4||w===5||w===8||w===17||w===20||w===23||q.broken||q.damage&&!q.hp;
    const splinters=q.material==='wood'||q.type==='impact'&&q.damage>0;
    const crystal=splinters&&q.damage>0&&this.crystalSiege;
    if(q.material==='slam'&&q.by<this.bumps.length)this.bumps[q.by]=1.6;
    const tint=q.tint=q.broken?0xff8527:q.parry?0xfff7a3:contactTint[q.material]??(parry?0xc9faff:crystal?0x66eeff:splinters?0xffb451:tintOf(w,q.by)??0xffdc81);
    q.size=parry?1.18:heavy?1.39:q.type==='hit'?1:splinters?.89:.58;
    if(q.body||w!=null||splinters){
      q.motif=crystal?motif(9,false,false):motif(w,parry,splinters);
      q.duration=w===9||w===12?.204:q.motif===5?.128:.167;
      q.sign=q.melee?(this.strikes[q.by]?.swing===1?1:-1):Math.random()<.5?1:-1;
      q.angle=(q.melee?-.18:.075)+.74*(Math.random()-.5);
    }
    q.floor=w===8||w===17||w===23;
    q.lifetime=q.material==='slam'?.76:q.floor?.36:q.body?.19:.235;
    if(q.melee){
      this.hitStop[q.by]=heavy?.054:.032;
      this.contacts[q.by]=1;
    }
    if(q.type==='hit'&&q.local){
      this.reactions[q.target]=q.local;
      q.local.born=q.born;
      if(q.target<this.bumps.length)this.bumps[q.target]=.76;
    }
    const count=(this.pressure?4:this.quality==='low'?6:12)*q.size;
    for(let i=0;i<count&&this.bits.length<256;i++){
      const a=i*2.39996+q.z,speed=(1+Math.random()*3)*q.size;
      const frost=crystal||w===9,up=frost||w===12||splinters;
      const b=this.freeBits?.pop()??{};
      b.x=q.x;b.y=q.y;b.z=q.z;b.born=q.born;
      this.bits.push(b);
      b.vx=Math.cos(a)*speed;b.vy=(Math.random()-(up?.14:.39))*7;b.vz=Math.sin(a)*speed;
      b.life=.09+Math.random()*(frost?.51:q.body?.14:.32);b.width=frost||splinters?.034:.016;
      b.color=q.type==='hit'&&q.damage&&i%3===0?0xa42226:i%4===1?0xfff1cf:tint;
    }
  }
  effects(match,me) {
    const {tmp,tint,dir,specks,flares,waves,flashes}=this;
    this.ordnance.update(match,me,this.cam,this.clock);
    this.cracks.count=flashes.count=waves.count=flares.count=specks.count=0;
    for(const q of this.pulses){
      if(!q.lifetime)continue;
      const t=(this.clock-q.born)/q.lifetime;
      const power=(1-t)**2;
      if(q.body&&q.target===me.id)continue;
      tmp.position.set(q.x,q.y,q.z);
      tmp.quaternion.copy(this.cam.quaternion);
      if(q.motif!=null){
        tmp.position.addScaledVector(dir.subVectors(this.cam.position,tmp.position).normalize(),q.body?.107:.039);
        const beat=(this.clock-q.born)/q.duration;
        if(beat<1){
          tmp.rotateZ(q.sign*(q.angle+.15*beat));
          const size=(.208+q.size*.376)*(.66+.54*(1-(1-beat)**6));
          tmp.scale.set(size,size,1);
          tmp.updateMatrix();
          flashes.addStrike(tmp.matrix,tint.set(q.tint),q.motif,beat,q.sign);
        }
      }
      tmp.scale.setScalar(q.body?.27+.17*q.size:q.size*(.71+t));
      tmp.updateMatrix();
      flares.setMatrixAt(flares.count,tmp.matrix);
      flares.setColorAt(flares.count++,tint.set(q.tint).multiplyScalar(1.6*power));
      if(!q.floor)continue;
      if(q.floor){
        tmp.position.y=q.material==='slam'?q.y+.025:Math.max(.045,(q.base??q.y-1.16)+.045);
        tmp.rotation.set(-Math.PI/2,0,0);
      }
      if(q.material==='slam'){
        tmp.scale.setScalar(4.75*Math.min(1,t*6));tmp.updateMatrix();
        this.cracks.setMatrixAt(this.cracks.count,tmp.matrix);
        this.cracks.setColorAt(this.cracks.count++,tint.setScalar(1-t));
      }
      tmp.scale.setScalar(q.material==='slam'?.18+2.82*(1-power):(.14+(1-power)*(q.weapon===8?1.71:1.25))*Math.min(1,q.size));
      tmp.updateMatrix();
      waves.setMatrixAt(waves.count,tmp.matrix);
      waves.setColorAt(waves.count++,tint.set(q.tint).multiplyScalar(1-t));
    }
    this.cracks.instanceMatrix.needsUpdate=true;
    if(this.cracks.instanceColor)this.cracks.instanceColor.needsUpdate=true;
    for(const b of this.bits){
      const t=this.clock-b.born,k=1-t/b.life;
      tmp.position.set(b.x+b.vx*t,b.y+(b.vy-t*5.5)*t,b.z+b.vz*t);
      dir.set(b.vx,b.vy-t*11,b.vz);
      tmp.scale.set(b.width*k,b.width*k*(2+dir.length()),b.width*k);
      tmp.quaternion.setFromUnitVectors(Y,dir.normalize());
      tmp.updateMatrix();
      specks.setMatrixAt(specks.count,tmp.matrix);
      specks.setColorAt(specks.count++,tint.set(b.color).multiplyScalar(k*1.7));
    }
    for(const m of [specks,waves,flares,flashes,this.marker,this.shade]) {
      m.visible=m.count>0;
      if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  }
  pose(p,t,match,handsOnly=false,at=p) {
    const deflect=this.deflections?.[p.id];
    const state={
      vitality:p.hp/(p.maxHp||150),restore:clip(1-(t-(this.restores?.[p.id]??-1))/.42),
      deflect:deflect?deflect.force*Math.sin(Math.PI*clip((t-deflect.at)/.31)):0,parried:deflect?.parried,
      time:t,speed:clip((p.speed||0)/7),kit:p.kit,weapon:p.weapon,
      sunbreak:!!match.map?.keep&&p.weapon===SUNBREAK,
      reaction:this.reactions?.[p.id],
      attack:this.attacks[p.id],swing:this.strikes[p.id]?.swing,dead:this.falls[p.id],aim:+!!p.aim,pitch:p.pitch,
      crouch:p.crouch,slide:p.slide,climb:p.displayClimb??p.climb,
      climbProgress:p.displayClimbProgress??at.climbProgress??0,
      air:p.grounded===false,verticalSpeed:p.vy,landing:p.landing,guard:p.guard,downed:p.downed,charge:p.charge,cooldown:p.cooldown,
      axes:p.axes,javelin:p.javelin,boomerang:p.boomerang,hook:p.hook,reload:p.reload,
      pickup:p.pickup,pickupWeapon:p.pickupWeapon,strikeStyle:p.strikeStyle,windup:p.windup,shots:p.shots,
      reviving:p.reviveProgress>0,mastery:p.mastery,relic:relics.indexOf(p.relic),
      win:match.over&&!this.attacks[p.id]&&match.winner===(match.teamMode?p.team:p.id)
    };
    const ladder=state.climb?.ladder;
    if(ladder)state.ladderPhase=(at.y-ladder.base-FIRST_RUNG)*Math.PI/RUNG_SPACING;
    if(!handsOnly&&!state.air&&!state.climb&&p.hp) {
      const dx=.165*Math.cos(p.yaw),dz=-.165*Math.sin(p.yaw);
      state.feet=[-1,1].map(s=>clip(floorAt(match,p.x+dx*s,p.z+dz*s,p.y+.35)-p.y)*1.68);
    }
    return state;
  }
  animate(match,players,dt,visible) {
    const t=this.clock+=dt;
    this.soloPose=null;
    const range=(quality[this.quality]||quality.medium)[2];
    this.world.update(t,match,this.pressure,this.settings?.ambient!==false);
    this.displaceX?.fill(0);this.displaceZ?.fill(0);
    // A strike freezes just the attacking rig at contact, never the clock
    // or another player's simulation. Age debris once for every camera.
    for(let i=(this.pulses?.length||0)-1;i>=0;i--){
      const q=this.pulses[i];
      if(q.body&&(!q.lifetime||q.push)){
        const actor=match.actor(q.target);
        if(actor){
          // Authoritative movement starts on the input tick. Hold back
          // only its measured shove, then play that displacement on the
          // strike beat. Locomotion, collision and cameras stay responsive.
          if(q.melee&&!q.local&&q.type==='hit')q.push=actor.push;
          const weight=q.push?(1-clip((t-q.born)/.155))**2:0;
          const x=weight?-q.push.dx*weight:0,z=weight?-q.push.dz*weight:0;
          if(weight){
            this.displaceX[q.target]=x;this.displaceZ[q.target]=z;
          }
          if(!q.lifetime){
            q.local??=localHit(actor,q,x,z);
            q.x=actor.x+x+q.local.dx;
            q.y=actor.y+q.local.dy;
            q.z=actor.z+z+q.local.dz;
            q.base=actor.y;
          }
        }
      }
      if(t<q.born)continue;
      if(!q.lifetime)this.burst(q);
      if(t-q.born>=q.lifetime)this.pulses.splice(i,1);
    }
    for(let i=(this.bits?.length||0)-1;i>=0;i--)
      if(t-this.bits[i].born>=this.bits[i].life){
        this.freeBits?.push(this.bits[i]);
        const tail=this.bits.pop();
        if(i<this.bits.length)this.bits[i]=tail;
      }
    let n=0;
    for(const p of match.actors()) {
      const id=p.id;
      const shot=this.strikes[id];
      const at=this.motion?.sample(p)??p;
      const x=at.x+(this.displaceX?.[id]||0),z=at.z+(this.displaceZ?.[id]||0);
      if(p.isZombie&&this.undeadPositions)this.undeadPositions[id]=at;
      const hit=this.reactions?.[id];
      if(hit){
        hit.weight=flinch(hit,t-hit.born);
        if(t-hit.born>=.32)this.reactions[id]=null;
      }
      const pause=Math.min(this.hitStop?.[id]||0,dt);
      if(pause)this.hitStop[id]-=pause;
      if(this.contacts?.[id])this.contacts[id]=Math.max(0,this.contacts[id]-dt*5.6);
      // Fit the cast, belt reach and return to the actual recovery of this
      // shot, including haste and runes. Prediction may precede cooldown.
      let duration=(shot?.swingMs||450)*.001;
      const casting=(!shot||p.weapon===shot.weapon)&&this.attacks[id]>0&&!p.isZombie&&p.weapon<18&&weaponSlot(p.weapon)!==2;
      if(casting){
        if(this.attacks[id]===1){
          const recovery=p.cooldown||match.stats?.(p)?.cooldown||duration;
          this.castTimes[id]=Math.max(.15,Math.min(.78,recovery));
        }
        duration=this.castTimes[id]||duration;
      }
      // Never replay an interrupted attack when a quick vault finishes.
      this.attacks[id]=p.climb||(shot&&p.weapon!==shot.weapon)?0:
        Math.max(0,this.attacks[id]-(dt-pause)/duration);
      this.falls[id]=p.hp||p.downed||t<this.collapseAt?.[id]?0:clip(this.falls[id]+dt/(p.isZombie?.81:.45));
      if(!p.isZombie){
        this.bumps[id]=Math.max(0,this.bumps[id]-dt*4.5);
        // A lone camera never sees its own body. In split-screen, every
        // fighter still needs a full rig for the other players' views.
        const state=this.views[id]??={aim:0,height:eye(p)};
        const floor=smoothSteps(state,p,dt,at.y);
        const solo=players.length===1&&p===players[0]&&!match.finishCam;
        // Keep the pose for each local seat. For a distant opponent outside
        // every camera, sample a cheap shadow pose at most ten times per second.
        const offscreen=!this.warmRigs&&visible&&!players.includes(p)&&!visible(p,true);
        const pose=this.pose(p,t,match,solo||offscreen,at);
        stride(state,p,at,pose,dt);
        cameraHeight(state,p,match,dt);
        if(solo)this.soloPose=pose;
        else {
          const u=this.model(this.units,id,p,match.teamMode?p.team:1,this.actors);
          u.pose=pose;
          u.offscreen=!!offscreen;
          const radius=range*(this.split?.51:.64)*(this.pressure>=2?.77:1);
          u.farPanels=distantPanels(p,players,radius,u.farPanels);
          pose.far=!this.warmRigs&&u.farPanels===(2<<players.length)-2;
          pose.farPanels=this.warmRigs||pose.far?0:u.farPanels;
          u.show=!!(p.hp||p.downed||this.falls[id]<1||p.respawn>1.15);
          u.root.position.set(x,at.y+Math.max(-.16,Math.min(.16,floor-at.y)),z);
          const ladder=pose.climb?.ladder;
          const facing=ladder?Math.atan2(ladder.nx,ladder.nz):p.yaw;
          const turn=facing-u.root.rotation.y;
          u.root.rotation.y=u.shown&&dt?u.root.rotation.y+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-23*dt)):facing;
          u.shown=u.show;
          const refresh=offscreen?t>=(u.shadowPoseAt||0):
            u.wasOffscreen||!pose.far||!this.pressure||this.attacks[id]||!p.hp||t>=(u.poseAt||0);
          u.wasOffscreen=offscreen;
          if(u.show&&refresh){
            u.shadowPoseAt=t+.10;
            const elapsed=Math.min(.1,t-(u.poseTime??(t-dt)));
            u.poseAt=t+.048;u.poseTime=t;
            u.update(pose,elapsed);
            // Three uploads deformation textures on the first actual draw.
            // Bind faces, skirts and capes in the opening frame even when
            // another player spawns outside every local view.
            if(this.warmRigs)u.root.traverse(o=>{
              if(o.morphTargetInfluences&&o.frustumCulled){
                o.frustumCulled=false;
                this.warmRigs.push(o);
              }
            });
            match.finishPose?.(u,id);
            u.stroke.update(pose,!!this.warmRigs);
          }
        }
        if(pose.climb&&!state.climbing)this.effect({type:'climb',x:p.x,y:p.y+.99,z:p.z});
        state.climbing=!!pose.climb;
      }
      if((!p.hp&&!p.downed)||p.hidden||n>=MAX_BODIES)continue;
      const y=floorAt(match,p.x,p.z,p.y);
      this.tmp.position.set(x,y+.021,z);
      this.tmp.scale.setScalar(Math.max(.24,1-(p.y-y)*.32)*Math.max(1,p.scale||1));
      this.tmp.rotation.set(-Math.PI/2,0,0);
      this.tmp.updateMatrix();
      this.shade.setMatrixAt(n++,this.tmp.matrix);
    }
    this.shade.count=n;
    if(match.zstate?.pause>0)this.horde.prime(match.zstate.wave+1);
    const poseTime=this.motion?.clock(match)??match.displayTime??match.time;
    this.horde.update(match.zombies,players,poseTime,range,this.attacks,this.falls,this.reactions,visible,this.displaceX,this.displaceZ,this.undeadPositions);
    this.arena.update(match,t);
  }
  drawPanel(match,me,look,dt,panel,index) {
    const t=this.clock,cam=this.cam,renderer=this.renderer;
    const {x,y,w,h}=panel, ratio=renderer.getPixelRatio();
    cam.layers.mask=this.split?(1|(2<<index)):1;
    // Three floors logical coordinates after DPR multiplication. Quantize both
    // ends at the same boundary, so odd window sizes leave no unpainted seam.
    const span=(a,b)=> (Math.floor(b*ratio)-Math.floor(a*ratio)+.001)/ratio;
    renderer.setViewport(x,y,span(x,x+w),span(y,y+h));
    renderer.setScissor(x,y,span(x,x+w),span(y,y+h));
    renderer.clear();
    const v=this.views[me.id]??={aim:0,height:eye(me),glide:0};
    if(v.aimAt!==t){
      v.aim+=(Number(!!look.aim)-v.aim)*(1-Math.exp(-15*dt));
      v.aimAt=t;
    }
    const shake=this.settings.shake??1,bump=this.bumps[me.id]*shake,kick=this.attacks[me.id],dead=this.falls[me.id];
    const motion=this.settings.motion??1;
    const bob=cameraBob(v)*(this.settings.bob??1);
    const lean=-.021*(v.side||0)*(v.weight||0)*(1-v.aim);
    const pose=match.finishCam?this.units[me.id].pose:this.soloPose||this.units[me.id].pose;
    const progress=pose.climb?pose.climbProgress:0;
    const climb=Math.sin(progress*Math.PI)**2;
    const ladder=pose.climb?.ladder;
    const sink=pose.climb ? (ladder?.035:.098)*climb+.0455*progress**3
      : .091*(v.landDip||0)*motion;
    const roll=ladder ? .006*Math.sin(pose.ladderPhase) : .012;
    cam.position.set(v.x??me.x,(v.floorY??me.y)+Math.max(.29,v.height+bob-sink-1.04*dead),v.z??me.z);
    cam.rotation.set((look.pitch??me.pitch)+bump*.02+Math.sin(kick*TAU)*.009*shake+(ladder ? .076 : -.029)*climb*motion,
      look.yaw??me.yaw,.05*bump+.16*dead+(.052*v.glide+roll*climb+lean)*motion,'YXZ');
    if(this.localPrediction){cam.position.x=this.localPrediction.x;cam.position.z=this.localPrediction.z;}
    const contact=(this.contacts?.[me.id]||0)*shake;
    if(contact)cam.rotation.x+=Math.sin(contact*8)*contact*.028;
    if(kick&&weaponSlot(me.weapon)===2){
      const tilt=pose.swing===1?-1:pose.swing===2||me.weapon===SPEAR?0:1;
      cam.rotation.z+=tilt*Math.sin(kick*TAU)*.026*shake;
    }
    if(match.finishCam){
      const c=match.finishCam;
      cam.position.set(c.x,c.y,c.z);cam.lookAt(c.tx,c.ty,c.tz);
    }else if(match.replayCam){
      const q=match.replayCam,scale=1.3/(Math.hypot(q.vx,q.vy,q.vz)||1);
      cam.position.set(q.x-q.vx*scale,q.y-q.vy*scale+.25,q.z-q.vz*scale);
      cam.lookAt(q.x+q.vx*.1,q.y+q.vy*.1,q.z+q.vz*.1);
    }
    const aspect=w/h;
    const fov=65-15*v.aim+motionFov(v)*motion+Math.min(14,Math.max(0,(1.13-aspect)*24));
    if(Math.abs(cam.fov-fov)>.01||cam.aspect!==aspect) {
      cam.aspect=this.handcam.aspect=aspect;
      cam.fov=this.handcam.fov=fov;
      cam.updateProjectionMatrix();this.handcam.updateProjectionMatrix();
    }
    const range=(quality[this.quality]||quality.medium)[2];
    this.mutations?.render(match,me,t);
    this.status.begin();
    let n=0;
    for(const p of match.players) {
      const u=this.units[p.id];
      if(p===me){if(u)u.root.visible=!!match.finishCam;continue;}
      u.root.visible=u.show&&!(p.veiled&&p.team!==me.team)&&!(match.mode==='race'&&Math.hypot(me.x-p.x,me.y-p.y,me.z-p.z)<.8);
      if(u.offscreen){
        // Preserve casters on shadow frames, skip badges and line-of-sight rays.
        u.root.visible=u.root.visible&&index===0&&renderer.shadowMap.enabled&&t>=this.nextShadow;
        continue;
      }
      if(!u.root.visible||(!p.hp&&!p.downed))continue;
      const enemy=match.isEnemy(me,p);
      if(enemy&&!match.visible(me,p))continue;
      const at=u.shown?u.root.position:p;
      this.status.add(p,cam,t,range,at.y,at);
      this.tmp.position.set(at.x,at.y+eye(p)+.72,at.z);
      const k=p.help?.195*Math.sin(t*8)+1.45:1;
      this.tmp.scale.set(k,1.23*k,k);
      this.tmp.rotation.set(0,t*1.8,0);
      this.tmp.updateMatrix();
      this.marker.setMatrixAt(n,this.tmp.matrix);
      this.marker.setColorAt(n++,this.tint.set(p.downed?0xffa12e:p.shield>0?0xffedb7:colors[+enemy]));
    }
    this.marker.count=n;
    for(const z of match.zombies){
      if((z.chill>0||z.burn>0)&&z.hp>0&&!z.hidden&&match.visible(me,z)){
        const at=this.undeadPositions?.[z.id]??z;
        this.status.add(z,cam,t,range,at.y,at);
      }
    }
    this.status.finish();
    this.arena.objectives(match,me,t);
    this.effects(match,me);
    if(this.warmRigs&&index===0){
      for(const b of this.fx.children)b.visible=true;
      this.arena.sparks.visible=this.arena.rims.visible=this.arena.fields.visible=true;
    }
    const shadows=renderer.shadowMap;
    shadows.autoUpdate=false;
    if(index===0&&t>=this.nextShadow) {
      const rate=this.quality==='ultra'?30:this.quality==='high'?20:12;
      this.nextShadow=t+1/(this.pressure>=2?rate*.45:this.scale<.85?rate*.6:rate)-.0001;
      shadows.needsUpdate=true;
    }
    // All cameras share the same pose matrices. Only the objective markers
    // move between panels (for example, different race checkpoints).
    if(index){
      this.scene.matrixWorldAutoUpdate=false;
      for(const o of this.arena.goals||[])if(o.group.visible)o.group.updateMatrixWorld();
    }
    this.world?.frameStations?.(cam);
    this.world?.reflect?.(this,this.split,t);
    // Leave the full set of casters available whenever the sun is updated.
    if(this.split&&!shadows.needsUpdate)this.world?.frameTiles?.(cam);
    renderer.render(this.scene,cam);
    this.scene.matrixWorldAutoUpdate=true;
    if((me.hp||me.downed)&&!match.replayCam&&!match.finishCam){
      for(const h of this.local)if(h)h.root.visible=false;
      const h=this.model(this.local,index,me,match.teamMode?me.team:0,this.foreground,false,true);
      const mastery=match.map?.keep?[0,10,20,25,25][armory.get(me.weapon).tier]:this.settings.mastery?masteryLevel(this.settings.mastery[me.weapon]):me.mastery;
      h.update({...pose,aim:v.aim,aspect,mastery,viewCamera:cam},dt);
      h.stroke.update(pose,!!this.warmRigs);
      h.root.position.z=ladder?0:contact*.039;
      if(this.handLight)lightHands(this.handLight,this.handSky,this.world,cam,v,dt,match.blocks);
      // On ladders both cameras have the same projection and hands are in
      // view space. Preserve the rung depth to hide the hooked fingertips.
      if(!ladder)renderer.clearDepth();
      renderer.render(this.foreground,this.handcam);
    }
  }
  play(match,meOrIds,lookOrArray,dt,layout='vertical') {
    // Resizing clears the drawing buffer. Do it before drawing the new frame.
    this.adapt(dt);
    const players=Array.isArray(meOrIds)?meOrIds.map(p=>typeof p==='number'?match.players[p]:p):[meOrIds];
    const looks=Array.isArray(lookOrArray)?lookOrArray.slice():[lookOrArray];
    if(match.mode==='lava'&&!match.replayCam)players.forEach((p,i)=>{
      if(!p.hp){
        players[i]=spectate(match,p);looks[i]=players[i];
        if(i===0)this.localPrediction=null;
      }
    });
    const renderer=this.renderer;
    const tiles=panels(players.length,layout,innerWidth,innerHeight);
    this.split=players.length>1;
    // Advance shared rigs, weather and effects exactly once. Each player keeps
    // independent look, stance, recoil, view model and sighted team markers.
    // Free cameras have different sight lines from the controlled fighters.
    const visible=match.finishCam||match.replayCam?null:hordeVisibility(players,looks,tiles);
    this.animate(match,players,dt,visible);
    if(this.firstWave){
      // A zero-instance draw binds the atlas and uploads the relief maps
      // during the opening frame without placing a fake zombie in play.
      // The horde sets visibility from the live counts on the next tick.
      for(const body of this.firstWave)body.visible=true;
      this.firstWave=null;
    }
    if(players.length===3){
      renderer.setScissorTest(false);
      renderer.clear();
    }
    renderer.setScissorTest(players.length>1);
    for(let i=0;i<players.length;i++){
      this.drawPanel(match,players[i],looks[i]||players[i],dt,tiles[i],i);
    }
    if(this.split)this.world?.frameTiles?.();
    if(this.warmRigs){
      for(const o of this.warmRigs)o.frustumCulled=true;
      this.warmRigs=null;
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,innerWidth,innerHeight);
  }
  adapt(dt){
    if(dt<=0)return;
    // A single texture upload or an OS stall won't be helped by fewer
    // pixels. Bound its weight, still reacting to sustained low frame rate.
    this.elapsed+=Math.min(.04,dt);this.frames++;
    if(dt>.027)this.slowFrames++;
    // Ten consistently slow frames are enough to identify sustained
    // overload. A full second of capped samples can take several seconds
    // of real time on a struggling GPU.
    const overloaded=this.frames>=10&&this.slowFrames>=this.frames*.9&&this.elapsed/this.frames>.032;
    if(overloaded||this.elapsed>=1) {
      const rate=this.frames/this.elapsed;
      const preferred=this.settings?.quality==='competitive'?120:this.quality==='ultra'?90:60;
      // Avoid chasing unreachable refresh rates on a 60 Hz display.
      const target=Math.min(preferred,Math.max(60,this.peakHz||0));
      this.peakHz=Math.max(this.peakHz||0,rate);
      // Growing buffers stalls the driver. Recover only after six stable
      // seconds, and leave some headroom for the extra pixels. In particular,
      // a split view hovering just under 45 Hz shouldn't keep upscaling.
      const spare=rate>target*.93&&this.slowFrames<=this.frames*.046;
      this.fastWindows=spare?this.fastWindows+1:0;
      const raise=rate>target*1.2?.1:.075;
      this.pressure??=0;
      const slow=rate<target*.87||this.slowFrames>this.frames*.12;
      let change=0;
      if(overloaded&&this.pressure<2)this.pressure=2;
      else if(slow&&this.pressure<2)this.pressure++;
      else if(slow&&(rate<target*.72||this.scale>.84))change=rate<target*.60?-.18:-.09;
      else if(this.fastWindows>=6){
        if(this.scale<1)change=raise;
        else {this.pressure=Math.max(0,this.pressure-1);this.fastWindows=0;}
      }
      const desired=this.scale+change;
      const scale=change>0&&desired>=.97?1:Math.max(.62,Math.min(1,desired));
      if(change)this.fastWindows=0;
      if(this.scale!==scale){this.scale=scale;this.resize();}
      this.frames=this.elapsed=this.slowFrames=0;
    }
  }
}
