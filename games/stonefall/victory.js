import * as T from './three.module.js';
import {WEAPONS} from './loadouts.js';
import {armory,SUNBREAK} from './forsaken.js';
import {icon,weaponIcon} from './icons.js';
import {pads} from './pads.js';
import {poses,bossTitles} from './honors.js';
import {bands} from './warrior-surface.js';

const weapon=(m,p)=>(m.map.keep?armory.get(p.weapon):WEAPONS[p.weapon])?.name||'';
const pressed=()=>pads().some(p=>[0,1,9].some(i=>p.buttons[i]?.pressed));
const mix=(x,y,k)=>x+(y-x)*k;
const ease=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3);
const metric=(name,value)=>'<span><b>'+value+'</b>'+name+'</span>';

// A stepped bronze dais and etched solar disc sit in the same lit scene as
// the wardrobe models. Geometry is shared across post-match presentations.
function stage(scene){
  const group=new T.Group(),sun=new T.Group();
  scene.add(group);group.add(sun);
  sun.position.set(0,1.36,-1.72);
  const gold=new T.MeshBasicMaterial({color:0xffce75,toneMapped:false});
  const metal=new T.MeshStandardMaterial({color:0xad763d,roughness:.32,metalness:.76});
  const slate=new T.MeshStandardMaterial({color:0x192c34,roughness:.46,metalness:.35});
  const mesh=(parent,g,m,y)=>{
    const item=new T.Mesh(g,m);item.position.y=y;parent.add(item);return item;
  };
  for(const [radius,y,h,mat] of [[5,-.42,.3,slate],[5,-.265,.018,metal],[.96,-.23,.08,metal],
    [.90,-.15,.11,slate],[.90,-.079,.024,gold],[.84,-.035,.07,metal],[.8,-.006,.015,slate]]){
    mesh(group,new T.CylinderGeometry(radius,radius,h,64),mat,y);
  }
  for(const radius of [.93,1.01,1.33]){
    mesh(sun,new T.TorusGeometry(radius,radius===1.01?.018:.006,4,96),radius===1.33?metal:gold,0);
  }
  const rays=new T.InstancedMesh(new T.OctahedronGeometry(1),metal,48),dummy=new T.Object3D();
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24;
    dummy.position.set(1.2*Math.cos(a),1.2*Math.sin(a),0);
    dummy.rotation.z=a;
    dummy.scale.set(i%6===0?.4:i%2?.14:.21,.042,.035);
    dummy.updateMatrix();rays.setMatrixAt(i,dummy.matrix);
  }
  sun.add(rays);
  const glow=mesh(sun,new T.PlaneGeometry(4,4),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){float r=length(v);float g=1.-smoothstep(0.,.48,r);gl_FragColor=vec4(1.,.51,.13,g*g*.85);}'
  }),0);
  glow.position.z=-.08;
  return {group,sun,glow};
}

// Temporary podium finishes never alter the shared weapon geometry cache.
function enamel(root,plate){
  const restore=[];
  root.traverse(o=>{
    const gear=o.parent?.userData.inventory;
    if(!o.isMesh||(!gear&&(!plate||o.name!=='Cuirass')))return;
    const source=o.geometry;
    const copy=source.clone(),{color,uv}=copy.attributes;
    if(!uv||!color)return;
    for(let i=0;i<color.count;i++){
      const band=Math.floor(uv.getY(i)*bands);
      if(!gear&&band!==1&&band!==7)continue;
      const v=Math.max(.16,color.getX(i),color.getY(i),color.getZ(i));
      color.setXYZ(i,v*(gear?.28:.04),v*.74,v);
    }
    o.geometry=copy;
    restore.push(()=>{o.geometry=source;copy.dispose();});
  });
  return ()=>restore.forEach(fn=>fn());
}

function celebrate(u,style,t){
  if(!u.reach)return;
  const pulse=Math.sin(t*3),k=ease(t*1.8);
  for(const {s,upper,lower,palm} of u.reach){
    let x=.25,y=.23*s,bend=.14,twist=0;
    switch(style){
      case 0:x=s>0?2.93+.13*pulse:1.8;y=.34*s;break;
      case 1:x=.86+.13*s;y=-.68*s;bend=1.36;twist=-.78*s;break;
      case 2:x=s>0?.74:.22;bend=.42;twist=s>0?Math.PI:0;break;
      case 3:x=.81;y=.23*s;bend=.68;break;
      case 4:x=s<0?1.35:1.9;y=.36*s;bend=s<0?1.25:.2;break;
      case 5:x=s>0?1.42:.38;twist=s>0?t*4:0;break;
      case 6:x=s<0?1.53+.05*pulse:.14;y=.12*s;break;
      case 7:x=2.28+.48*Math.sin(t*7);y=.93*s;break;
      case 8:x=.57;y=-.31*s;bend=1.2;break;
      case 9:x=s>0?2.45:.33;y=.6*s;break;
    }
    upper.rotation.x=mix(upper.rotation.x,x,k);
    upper.rotation.z=mix(upper.rotation.z,y,k);
    lower.rotation.x=mix(lower.rotation.x,bend,k);
    palm.rotation.z=twist*k;
  }
  if(style===8)u.chest.rotation.x-=.61*Math.sin(Math.min(Math.PI,t*1.35));
  if(style===3||style===9){
    const {hip,knee}=u.strides[0];
    hip.rotation.x+=k*1.16;knee.rotation.x-=k*1.52;
    if(style===3){u.hips.position.y-=.37*k;u.strides[1].knee.rotation.x-=1.3*k;}
  }
}

export class Ceremony {
  constructor(r,view){
    this.r=r;this.view=view;this.elapsed=0;
    this.panel=document.createElement('div');
    this.panel.className='laureate';
    this.panel.setAttribute('role','dialog');
    this.panel.setAttribute('aria-label','Match highlights');
    document.body.append(this.panel);
    this.key=e=>{
      if(!e.repeat&&['Escape','Space','Enter'].includes(e.code)){
        e.preventDefault();e.stopImmediatePropagation();this.skip=true;
      }
    };
    addEventListener('keydown',this.key,true);
    this.held=pressed();
    this.replay=r.encore.start(r.match,view);
    if(this.replay){
      const {players}=r.match,{kill:e,distance}=r.encore;
      this.panel.classList.add('film');
      this.panel.innerHTML='<div class="film-top"><i></i>Final elimination</div><div class="film-credit"><bdi></bdi>'+
        (e.lava?'Lava':icon(weaponIcon(e.weapon))+WEAPONS[e.weapon].name)+'<bdi></bdi>'+
        '<small>'+(e.headshot?'Headshot · ':'')+distance+' m</small></div><div class="film-meter"></div>';
      const names=this.panel.querySelectorAll('bdi');
      names[0].textContent=e.lava&&e.by===e.target?'':players[e.by].name;
      names[1].textContent=players[e.target].name;
      this.button('Skip replay');
    }else this.open();
  }
  button(label){
    const button=document.createElement('button');
    button.className='frame';
    button.textContent=label;button.onclick=()=>{this.skip=true;};
    this.panel.append(button);button.focus({preventScroll:true});
  }
  open(){
    this.replay=false;this.skip=false;this.elapsed=0;
    const {match:m,me}=this.r,{podium,mvp:p,awards,stats}=m.honors;
    const s=stats[p.id],self=p===me;
    const title=m.winner<0?'Draw':m.zstate?(m.winner?'Last stand':'Warriors victorious'):
      m.teamMode?(m.mode==='infected'?['Survivors','Infected']:['Gold','Crimson'])[m.winner]+' victory':'Champion';
    const profile=this.view.settings.honors;
    const names=awards.get(p.id)||[];
    const earnedTitle=self?bossTitles[profile.title]:Object.values(bossTitles)[p.victoryTitle-1];
    const detail=m.zstate?['Revives',p.revives]:m.crystals?['Crystal damage',s.objective]:
      ['dom','relic','race'].includes(m.mode)?['Captures',p.captures]:m.mode==='hill'?['On hill',Math.round(p.objectiveTime)+'s']:['Streak',p.bestStreak];
    this.panel.className='laureate podium'+(self&&profile.laurels>=5?' cinder':'');
    this.finish=profile.regalia?profile.laurels:0;
    if(self&&profile.laurels>=1)this.panel.classList.add('ivory');
    this.panel.innerHTML='<div class="laurel-title"><div><span></span></div><h1><bdi></bdi></h1>'+
      '<div class="laurel-rank">'+(earnedTitle?earnedTitle+' · ':self&&profile.laurels>=4?'Vanguard · ':'')+'Most valuable player</div></div>'+
      '<div class="laurel-honors"><div class="laurel-gear">'+icon(weaponIcon(p.weapon))+weapon(m,p)+
      (names.length?' · '+names.slice(0,2).join(' · '):'')+'</div><div class="laurel-metrics">'+
      metric('Kills',p.kills)+metric('Deaths',p.deaths)+metric('Assists',s.assists)+metric('Damage',s.dealt)+
      metric('Accuracy',p.shots?Math.min(100,Math.round(100*p.hits/p.shots))+'%':'—')+metric(...detail)+
      '</div><div class="laurel-roster"></div></div>';
    this.panel.querySelector('.laurel-title span').textContent=(m.map.name||'Stonefall')+'   /   '+title;
    this.panel.querySelector('bdi').textContent=p.name;
    const roster=this.panel.querySelector('.laurel-roster');
    for(const o of podium.slice(1)){
      const el=document.createElement('span');
      const award=awards.get(o.id)?.[0];
      el.textContent=o.name+(award?' · '+award:'');
      roster.append(el);
    }
    this.button('Scoreboard');
    const v=this.view;
    v.actors.visible=false;v.camp.visible=false;
    v.dais??=stage(v.portrait);
    v.dais.group.visible=true;
    v.dais.glow.scale.setScalar(self&&this.finish>=10?1.4:1);
    v.portrait.background=null;
    for(const u of v.lineup)u.root.visible=false;
    this.models=podium.map((p,i)=>{
      const u=v.model(v.lineup,i,p,m.teamMode?p.team:0,v.portrait,!i);
      const style=p===me?profile.pose:p.pose??(p.id+2)%poses.length;
      const side=i%2?-1:1,slot=Math.ceil(i/2);
      u.root.position.set(side*slot*1.04,i?-.255:0,-slot*.48);
      u.root.rotation.y=Math.PI-side*slot*.145;
      return {p,u,style};
    });
    v.rim.intensity=3.45;
    v.rim.color.set(m.zstate?0x58eaff:0xffb560);
    v.dust.material.color.set(self&&profile.laurels>=1?0xfffbd6:0xffbb51);
    this.back=new T.PerspectiveCamera(61,1,.05,320);
    this.cam=new T.PerspectiveCamera(34,1,.04,100);
  }
  frame(dt){
    const hold=pressed();
    if(hold&&!this.held)this.skip=true;
    this.held=hold;
    this.elapsed+=dt;
    if(this.replay){
      if(!this.skip&&this.r.encore.play(this.view,dt)){
        this.panel.style.setProperty('--progress',Math.min(1,this.elapsed/5.5));
        return true;
      }
      this.open();
    }
    if(this.skip||this.elapsed>8)return false;
    const v=this.view,r=v.renderer,t=this.elapsed,{match:m}=this.r;
    const aspect=innerWidth/innerHeight,back=this.back,cam=this.cam;
    r.setScissorTest(false);r.setViewport(0,0,innerWidth,innerHeight);
    const zone=m.map.zone,high=m.mode==='lava'?6:m.map.keep?0:5;
    back.position.set(zone.x+Math.sin(t*.12)*3,zone.y+high+1.75,zone.z+(m.map.keep?1:m.mode==='lava'?14:10));
    back.aspect=aspect;back.lookAt(zone.x,zone.y+(m.mode==='lava'?0:high+.2),zone.z);back.updateProjectionMatrix();
    r.clear();r.render(v.scene,back);r.clearDepth();
    const pull=ease((t-.65)/2.15),slots=Math.ceil((this.models.length-1)/2);
    const distance=mix(4.9,Math.max(7,(slots*1.04+.68)*3.54/aspect-slots*.48),pull);
    cam.position.set((1-pull)*.63+Math.sin(t*.62)*.27,1.26+.34*pull,distance);
    cam.aspect=aspect;cam.lookAt(0,.99,0);cam.updateProjectionMatrix();
    v.dais.sun.rotation.z=t*.07;
    v.dust.rotation.y=t*.19;v.dust.position.y=1+Math.sin(t)*.35;
    for(const {p,u,style} of this.models){
      u.update({time:t,weapon:p.weapon,kit:p.kit,mastery:p.mastery,relic:p===this.r.me&&this.finish>=10?6:-1,sunbreak:!!m.map.keep&&p.weapon===SUNBREAK},dt);
      if(p===this.r.me&&this.finish>=11&&!this.restoreFinish)this.restoreFinish=enamel(u.root,this.finish>=12);
      celebrate(u,style,t);
    }
    r.render(v.portrait,cam);
    return true;
  }
  close(){
    removeEventListener('keydown',this.key,true);this.panel.remove();
    this.restoreFinish?.();this.restoreFinish=null;
    if(this.view.dais)this.view.dais.group.visible=false;
    this.view.actors.visible=true;
  }
}
