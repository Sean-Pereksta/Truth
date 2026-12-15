import * as T from './three.module.js';
import {createWarrior,createHands} from './figures.js';
import {buildWorld} from './world.js';
import {getMap} from './maps.js';

const TAU=Math.PI*2;
const clip=x=>Math.max(0,Math.min(1,x));
const Y=new T.Vector3(0,1,0);
const colors=[0x32f3e5,0xff5536,0xffc553];

function mesh(parent,geometry,material) {
  const m=new T.Mesh(geometry,material);
  parent.add(m);
  return m;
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

export class ArenaView {
  constructor(canvas,settings) {
    this.settings=settings;
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:settings.quality==='high',powerPreference:'high-performance',alpha:false});
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.autoClear=false;
    this.scene=new T.Scene();
    this.cam=new T.PerspectiveCamera(65,1,.035,320);
    this.cam.rotation.order='YXZ';
    this.hero=createWarrior(0,0,true);
    this.portrait=new T.Scene();
    this.portrait.add(this.hero.root);
    const soft=new T.PointLight(0xffe7c5,6.1,4);
    soft.position.set(.5,2.26,1.5);
    const back=new T.DirectionalLight(0xffedbf,4.75);
    back.position.set(2,2,-3);
    this.portrait.add(soft,back,new T.HemisphereLight(0xd7e8ff,0xf0ac80,1.42));
    this.characters=new Map();
    this.actors=new T.Group();
    this.scene.add(this.actors);
    this.hands=createHands();
    this.foreground=new T.Scene();
    this.handcam=new T.PerspectiveCamera(65,1,.022,5);
    const light=new T.DirectionalLight(0xffe0b9,2.8);
    light.position.set(-2,4,1);
    this.foreground.add(this.hands.root,light,new T.HemisphereLight(0xfff2e0,0xdebd98,1.78));
    this.rim=new T.DirectionalLight(0xffbf62,2.2);
    this.rim.position.set(-3,1,-3);
    this.portrait.add(this.rim);
    this.ring=mesh(this.actors,new T.RingGeometry(3.55,3.8,80),new T.MeshBasicMaterial({side:T.DoubleSide}));
    this.ring.position.y=.042;
    this.ring.rotation.x=-Math.PI/2;
    this.column=mesh(this.actors,new T.CylinderGeometry(3.8,3.8,.66,80,1,true),new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.15,side:T.DoubleSide}));
    this.column.position.y=.34;
    this.marker=pool(this.actors,new T.OctahedronGeometry(.095),new T.MeshBasicMaterial(),12);
    this.shade=pool(this.actors,new T.PlaneGeometry(1.52,1.26),
      new T.MeshBasicMaterial({map:halo(),color:0x1d130a,transparent:true,depthWrite:false,opacity:.64}),12);
    this.rocks=pool(this.actors,new T.IcosahedronGeometry(.092,1),new T.MeshLambertMaterial({color:0x605247,flatShading:true}),64);
    this.trails=pool(this.actors,new T.ConeGeometry(.046,1,6),new T.MeshBasicMaterial({transparent:true,opacity:.54,depthWrite:false}),64);
    this.specks=pool(this.actors,new T.TetrahedronGeometry(.045),new T.MeshBasicMaterial(),192);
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
    this.resize();
  }
  resize() {
    this.repaint=true;
    const w=innerWidth,h=innerHeight;
    const hi=this.settings.quality==='high';
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,hi?1.75:1.15,Math.sqrt((hi?2350000:980000)/(w*h)))*this.scale);
    this.renderer.setSize(w,h,false);
    for(const cam of [this.cam,this.handcam]) {
      cam.aspect=w/h;
      cam.updateProjectionMatrix();
    }
  }
  load(id) {
    if(this.map===id && this.quality===this.settings.quality) return;
    this.map=id;
    this.quality=this.settings.quality;
    this.world?.dispose();
    this.renderer.shadowMap.enabled=this.quality==='high';
    this.world=buildWorld(this.scene,getMap(id),this.quality);
    this.scale=1;
    this.resize();
  }
  lobby(id) {
    this.load(id);
    this.actors.visible=false;
    this.hero.root.visible=this.dust.visible=true;
    this.rim.intensity=2.2;
    this.cam.clearViewOffset();
    this.scale=1;
    this.resize();
  }
  showHero(dt,gear,kit=0,armory=false) {
    const t=this.clock+=dt, cam=this.cam;
    this.hero.root.rotation.y=Math.PI-.45+Math.sin(t*.37)*.075;
    this.hero.update({time:t,weapon:gear,kit,speed:0},dt);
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
    // Cache the arena behind the animated fighter on map/viewport changes.
    // A single soft-focus pass keeps the menu light on phone GPUs.
    if(this.repaint) {
      this.repaint=false;
      this.draw(false);
      const image=document.createElement('canvas'), ctx=image.getContext('2d');
      image.width=Math.min(1200,innerWidth);
      image.height=Math.round(image.width/cam.aspect);
      ctx.filter='blur(3px) saturate(.78) brightness(.87)';
      ctx.drawImage(this.renderer.domElement,-8,-8,image.width+16,image.height+16);
      this.portrait.background?.dispose();
      const photo=this.portrait.background=new T.CanvasTexture(image);
      photo.colorSpace=T.SRGBColorSpace;
    }
    this.renderer.clear();
    this.renderer.render(this.portrait,cam);
  }
  start(match,me) {
    this.load(match.map.id);
    this.hero.root.visible=this.dust.visible=false;
    this.portrait.background?.dispose();
    this.portrait.background=null;
    this.cam.clearViewOffset();
    this.cam.aspect=innerWidth/innerHeight;
    this.actors.visible=true;
    this.nextShadow=0;
    this.ring.visible=this.column.visible=match.mode==='hill';
    this.units=[];
    this.attacks=new Float32Array(12);
    this.falls=new Float32Array(12);
    this.bits=[];
    this.aim=this.bump=this.jog=this.elapsed=this.frames=0;
    for(const u of this.characters.values()) u.root.visible=false;
    for(const p of match.players) {
      if(p===me) continue;
      const team=+match.isEnemy(p,me), key=team+'-'+p.id;
      let u=this.characters.get(key);
      if(!u) {
        u=createWarrior(team,p.id);
        this.characters.set(key,u);
        this.actors.add(u.root);
      }
      this.units[p.id]=u;
      u.root.visible=true;
    }
  }
  effect(e,me) {
    if(e.type==='shot') this.attacks[e.by]=1;
    if(e.type==='hit' && e.target===me.id) this.bump=1;
    if(e.type!=='hit' && e.type!=='impact') return;
    const impact=e.type==='impact';
    for(let i=0;i<(impact?8:12) && this.bits.length<192;i++){
      this.bits.push({x:e.x,y:e.y,z:e.z,vx:Math.random()*5-2.5,vy:Math.random()*3.4,vz:Math.random()*5-2.5,life:.18+Math.random()*.32,color:impact?0xdfbd90:Math.random()<.5?0xfff5b7:0xff9b32});
    }
  }
  effects(match,me,dt) {
    const {tmp,tint,rocks,trails,dir,specks}=this;
    let n=0;
    for(const b of match.projectiles) {
      if(n>=64) break;
      tmp.position.set(b.x,b.y,b.z);
      if(b.owner===me.id && tmp.position.distanceToSquared(this.cam.position)<.5) continue;
      tmp.rotation.set(b.x,b.z,b.y);
      tmp.scale.set(1.08,.91,1);
      tmp.updateMatrix();
      rocks.setMatrixAt(n,tmp.matrix);
      dir.set(b.vx,b.vy,b.vz).normalize();
      tmp.quaternion.setFromUnitVectors(Y,dir);
      tmp.scale.set(1,1,1);
      tmp.position.addScaledVector(dir,-.51);
      tmp.updateMatrix();
      trails.setMatrixAt(n,tmp.matrix);
      trails.setColorAt(n,tint.set(match.isEnemy(match.players[b.owner],me)?0xff7849:0xffde8d));
      n++;
    }
    rocks.count=trails.count=n;
    tmp.quaternion.identity();
    for(let i=this.bits.length-1;i>=0;i--) {
      const b=this.bits[i];
      b.life-=dt;
      if(b.life<0) {this.bits.splice(i,1); continue;}
      b.x+=b.vx*dt; b.z+=b.vz*dt; b.y+=(b.vy-=dt*8)*dt;
    }
    this.bits.forEach((b,i)=>{
      tmp.position.set(b.x,b.y,b.z); tmp.scale.setScalar(b.life*2.8); tmp.updateMatrix();
      specks.setMatrixAt(i,tmp.matrix); specks.setColorAt(i,tint.set(b.color));
    });
    specks.count=this.bits.length;
    for(const m of [specks,trails,rocks,this.marker,this.shade]) {
      if(!m.count) continue;
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor) m.instanceColor.needsUpdate=true;
    }
  }
  play(match,me,look,dt) {
    const t=this.clock+=dt;
    const cam=this.cam;
    this.jog+=dt*me.speed*2.05;
    this.aim+=(Number(look.aim)-this.aim)*(1-Math.exp(-15*dt));
    this.bump=Math.max(0,this.bump-dt*4.5);
    const bob=me.y===0?.023*Math.sin(this.jog)*me.speed/7:0;
    const kick=this.attacks[me.id];
    let n=0;
    for(const p of match.players) {
      const i=p.id;
      const attack=this.attacks[i]=Math.max(0,this.attacks[i]-dt/.45);
      const dead=this.falls[i]=p.hp?0:clip(this.falls[i]+dt/.45);
      const state={time:t,speed:Math.min(1,p.speed/7),kit:p.kit,weapon:p.weapon,attack,dead,aim:i===me.id?this.aim:+p.aim,pitch:p.pitch,aspect:cam.aspect};
      if(p===me) {
        cam.position.set(p.x,p.y+1.57+bob-1.04*dead,p.z);
        cam.rotation.set(look.pitch+this.bump*.02+Math.sin(kick*TAU)*.009,look.yaw,.05*this.bump+.16*dead,'YXZ');
        const fov=65-15*this.aim+(p.sprint?4:0);
        if(Math.abs(cam.fov-fov)>.01) {
          cam.fov=this.handcam.fov=fov;
          cam.updateProjectionMatrix(); this.handcam.updateProjectionMatrix();
        }
        this.hands.update(state,dt);
      } else {
        const u=this.units[i];
        u.root.visible=p.hp>0 || p.respawn>1.15;
        if(!u.root.visible) continue;
        u.root.position.set(p.x,p.y,p.z);
        u.root.rotation.y=p.yaw;
        u.update(state,dt);
        if(!p.hp) continue;
        const ally=!match.isEnemy(me,p);
        this.tmp.position.set(p.x,.025,p.z);
        this.tmp.scale.setScalar(1-p.y*.35);
        this.tmp.rotation.set(-Math.PI/2,0,0);
        this.tmp.updateMatrix();
        this.shade.setMatrixAt(n,this.tmp.matrix);
        this.tmp.position.set(p.x,p.y+2.28,p.z);
        this.tmp.scale.set(1,1.45,1);
        this.tmp.rotation.set(0,t*1.8,0);
        this.tmp.updateMatrix();
        this.marker.setMatrixAt(n,this.tmp.matrix);
        this.marker.setColorAt(n++,this.tint.set(p.shield>0?0xffedb7:colors[+!ally]));
      }
    }
    this.marker.count=n;
    this.shade.count=n;
    if(this.ring.visible) {
      this.ring.material.color.set(colors[match.zoneTeam<0?2:+(match.zoneTeam!==me.team)]);
      this.column.material.color.copy(this.ring.material.color);
      this.column.material.opacity=.13+.05*Math.sin(t*4);
    }
    this.effects(match,me,dt);
    this.draw(me.hp>0);
    // Avoid sustained fill-rate pressure on smaller GPUs.
    this.elapsed+=dt; this.frames++;
    if(this.elapsed>2.5) {
      const rate=this.frames/this.elapsed;
      const scale=Math.max(.68,Math.min(1,this.scale+(rate<34?-.12:rate>55?.04:0)));
      if(this.scale!==scale) {this.scale=scale; this.resize();}
      this.frames=this.elapsed=0;
    }
  }
  draw(hands) {
    this.world.update(this.clock);
    this.renderer.clear();
    // Refresh moving shadows at a lower rate than the main view.
    const shadows=this.renderer.shadowMap;
    shadows.autoUpdate=false;
    if(!this.actors.visible || this.nextShadow===undefined || this.clock>=this.nextShadow) {
      this.nextShadow=this.clock+1/30;
      shadows.needsUpdate=true;
    }
    this.renderer.render(this.scene,this.cam);
    if(hands) {
      this.renderer.clearDepth();
      this.renderer.render(this.foreground,this.handcam);
    }
  }
}
