import * as T from './three.module.js';
const {sin,cos,PI}=Math;
const colors=[0x32f3e5,0xff5536,0xffc553];
const spells={plague:0xb0d954,fire:0xff5017,venom:0x45ff80,storm:0xffc17f,corruption:0xcc49ff,
  fissure:0xff3924,frost:0x70caff,lightning:0xb4ebff,sand:0xffc247,flood:0x438cdb,statue:0xe4ad46};
const shape=(parent,geo,options)=>{
  const m=new T.Mesh(geo,new T.MeshBasicMaterial(options));
  parent.add(m);
  return m;
};
function pool(parent,geo,count,opacity){
  const m=new T.InstancedMesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,
    depthWrite:false,transparent:true,opacity}),count);
  // Compile the same instanced variant the first ability will draw.
  m.setColorAt(0,tint);
  m.count=0;m.frustumCulled=false;
  parent.add(m);return m;
}
const tmp=new T.Object3D(),tint=new T.Color();
function instance(m,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0) {
  if(m.count>=m.instanceMatrix.count)return;
  tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);
  tmp.rotation.set(rx,ry,rz);
  tmp.updateMatrix();m.setMatrixAt(m.count,tmp.matrix);
  m.setColorAt(m.count++,tint.set(color));
}
function flush(m){
  m.visible=m.count>0;
  if(m.visible)m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=true;
}
function marker(parent){
  const group=new T.Group();
  parent.add(group);
  const ring=shape(group,new T.RingGeometry(.94,1,64),{side:T.DoubleSide});
  ring.rotation.x=-PI/2;
  const column=shape(group,new T.CylinderGeometry(1,1,.55,64,1,true),
    {transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false});
  column.position.y=.27;
  const disc=shape(group,new T.OctahedronGeometry(.26),{});
  disc.scale.set(1,1.73,1);
  const halo=shape(group,new T.TorusGeometry(.37,.024,5,20),{});
  const label=document.createElement('canvas'); label.width=label.height=128;
  const pen=label.getContext('2d');
  const tex=new T.CanvasTexture(label);
  const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
  group.add(sprite);sprite.scale.setScalar(.85);sprite.position.y=2.6;
  let last='';
  return {group,update(point,r,team,t,title='',loot=null){
    const c=colors[team<0?2:team];
    group.visible=true;
    group.position.set(point.x,(point.y||0)+.047,point.z);
    ring.scale.setScalar(r);
    column.scale.set(r,1,r);
    column.material.opacity=.11+.046*sin(t*4);
    ring.material.color.set(c);column.material.color.set(c);
    disc.visible=halo.visible=!!loot;
    if(loot){
      disc.material.color.set(c);halo.material.color.set(0xffedaf);
      disc.position.set(loot.x-point.x,loot.y-group.position.y+1.72+.15*sin(t*1.8),loot.z-point.z);
      halo.position.copy(disc.position);
      halo.rotation.set(.52,t*2,.21);
      disc.rotation.y=-t*1.8;
    }
    sprite.visible=!!title;sprite.material.color.set(c);
    if(title&&title!==last){
      last=title;
      pen.clearRect(0,0,128,128);pen.fillStyle='rgba(0,0,0,.6)';
      pen.beginPath();pen.moveTo(64,3);pen.lineTo(125,64);pen.lineTo(64,125);pen.lineTo(3,64);
      pen.closePath();pen.fill();pen.strokeStyle='#fff';pen.lineWidth=4;pen.stroke();
      pen.textAlign='center';pen.textBaseline='middle';pen.fillStyle='white';pen.font='bold 56px serif';
      pen.fillText(title,64,66,91);tex.needsUpdate=true;
    }
  }};
}
export class ArenaEffects {
  constructor(parent) {
    this.goals=Array.from({length:3},()=>marker(parent));
    this.fields=pool(parent,new T.CircleGeometry(1,36),24,.35);
    this.rims=pool(parent,new T.RingGeometry(.942,1,36),40,.85);
    this.sparks=pool(parent,new T.OctahedronGeometry(1),320,.79);
    this.flood=shape(parent,new T.PlaneGeometry(1,1),{transparent:true,opacity:.5,
      color:0x2d929e,depthWrite:false,side:T.DoubleSide});
    this.flood.rotation.x=-PI/2;
  }
  // Marker allegiance and the next race target are specific to each panel.
  objectives(m,p,t){
    const s=m.state,out=this.goals;
    for(const o of out)o.group.visible=false;
    const team=n=>n<0?-1:Number(n!==p.team);
    switch(m.mode){
      case 'race': {
        const i=s.race[p.id],j=(i+1)%s.checkpoints.length;
        out[0].update(s.checkpoints[i],1.75,-1,t,String(i+1));
        out[1].update(s.checkpoints[j],1.75,0,t,String(j+1));break;
      }
      case 'dom':s.points.forEach((q,i)=>out[i].update(q,2.85,team(q.owner),t,'ABC'[i]));break;
      case 'relic':s.bases.forEach((q,i)=>{
        const runner=m.players[s.carriers[i]];
        out[i].update(q,1.9,team(i),t,'',runner===p?null:runner?{...runner,y:runner.y+1.12}:q);
      });break;
      case 'hill':case 'siege':out[0].update(m.map.zone,m.zoneRadius,team(m.zoneTeam),t);break;
      case 'zombies': {
        const z=m.zstate;
        if(z.variant==='siege'||z.pause>0&&z.wave===15||z.boss==='The Hydra'||z.variant==='expedition')
          out[0].update(m.map.zone,3,0,t,'',m.map.zone);
        break;
      }
    }
  }
  update(m,t){
    const {fields,rims,sparks,flood}=this;
    fields.count=rims.count=sparks.count=0;
    flood.visible=!!m.zstate?.flood;
    if(flood.visible){flood.scale.setScalar(m.map.size);flood.position.y=m.zstate.flood+.037*sin(t*2);}
    for(const f of m.zstate?.hazards||[]){
      const c=spells[f.kind]??0xffc030, y=f.y+.043;
      instance(fields,f.x,y,f.z,f.r,f.r,1,c,-PI/2);
      instance(rims,f.x,y+.012,f.z,f.r,f.r,1,c,-PI/2);
      const storm=f.kind==='storm', bolt=f.kind==='lightning',stone=f.kind==='statue',fire=f.kind==='fire'||f.kind==='fissure';
      if(stone)instance(sparks,f.x,y+1.3,f.z,.63,1.3,.63,c);
      for(let i=0;i<13;i++){
        const a=2.4*i+(storm?4:1.34)*t,phase=(i*.31+t*(storm?.61:1.6))%1;
        const r=f.r*(storm?.93:bolt?.23:.19+.062*i),h=storm?3.25:bolt?4.2:fire?1.4:.78;
        const w=storm?.12:.046;
        instance(sparks,f.x+sin(a)*r,y+phase*h,f.z+cos(a)*r,w,storm?.71:bolt?.84:fire?.46:.104,w,c,
          storm?1.1:0,a,bolt?.32*sin(5*i+t*20):.1);
      }
    }
    for(const p of m.players)if(p.active>0||p.help>0||p.guard>0){
      const c=p.help>0?0xff5943:p.guard>0?0xffe4a0:({echo:0xffc768,renew:0x67ff80,wind:0xd8fbff,ward:0x58b1ff,
        flow:0x40efe1,haste:0xff9330,rally:0xffdc56,siphon:0xdb5aff,frost:0x70eaff,focus:0xc3abff})[p.ability];
      instance(rims,p.x,p.y+.042,p.z,.74,.74,1,c,-PI/2);
      for(let j=0;j<5;j++){
        const a=t*4+j*1.26;
        instance(sparks,p.x+sin(a)*.46,p.y+.26+(j*.23+t)%1,p.z+cos(a)*.46,.026,.079,.026,c);
      }
    }
    for(const m of [fields,rims,sparks])flush(m);
  }
}
