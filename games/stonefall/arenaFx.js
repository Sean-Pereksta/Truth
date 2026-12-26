import * as T from './three.module.js';
import {attackerTeam} from './siege.js';
const {sin,cos,PI}=Math;
const colors=[0x32f3e5,0xff5536,0xffc553];
const spells={warning:0xff5b13,ring:0xe965ff,web:0xdcfaff,hook:0xffac20,victory:0xffce5f,debris:0xef6d37,plague:0xb0d954,fire:0xff5017,venom:0x45ff80,storm:0xffc17f,corruption:0xcc49ff,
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
// Alternate the cuts on successive rings so even in darkness the crystal
// has distinct facets. Cracks share the exact triangles of the outer skin.
const rows=[[0,-1],[.94,-.46],[1,.43],[.59,.73],[0,1]];
function vertex(i,j){
  const [r,y]=rows[j],a=(i+(j%2)*.32)*PI/4;
  return [r*sin(a),y,r*cos(a)];
}
function cutGem(){
  const vertices=[],rgb=[];
  const tones=[0x087197,0xc0ffff,0x42ddfa,0x335ae6,0x56ffce,0xf0ffff,0x0781bf,0x52caff];
  const corner=(i,j)=>vertices.push(...vertex(i,j));
  for(let j=0;j<4;j++)for(let i=0;i<8;i++){
    corner(i,j);corner(i+1,j);corner(i,j+1);
    corner(i,j+1);corner(i+1,j);corner(i+1,j+1);
    for(const k of [0,1]){
      tint.set(tones[(i*3+j+k)%8]);
      for(let v=0;v<3;v++){
        const light=.19+.23*j+.1*k+(v===1?.34:0);
        rgb.push(tint.r*light,tint.g*light,tint.b*light);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  const edges=new Float32Array(vertices.length);
  for(let i=0;i<edges.length;i+=3)edges[i+i/3%3]=1;
  g.setAttribute('facet',new T.BufferAttribute(edges,3));
  return g;
}
// One draw for the three cut stones and their orbiting satellites. A pale
// rim, narrow glints and internal bands move with the actual viewing angle.
function glass(shader){
  const vary='varying vec3 cutEdge,cutNormal,cutView,cutLocal;\n';
  shader.vertexShader='attribute vec3 facet;\n'+vary+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    cutEdge=facet;
    cutLocal=position;
    cutView=-mvPosition.xyz;
    mat3 im=mat3(instanceMatrix);
    vec3 n=normal/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));
    cutNormal=normalMatrix*im*n;
  `);
  shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 N=normalize(cutNormal),V=normalize(cutView);
    vec3 R=reflect(-V,N);
    float rim=pow(1.-abs(clamp(dot(N,V),-1.,1.)),2.);
    vec3 d=smoothstep(vec3(0.),max(fwidth(cutEdge)*1.4,vec3(.002)),cutEdge);
    float seam=1.-min(d.x,min(d.y,d.z));
    float glint=pow(max(0.,dot(R,normalize(vec3(.35,.6,.59)))),24.);
    float rays=sin(9.*cutLocal.y+5.*R.y-3.*cutLocal.x);
    float heart=pow(max(0.,1.-abs(cutLocal.y)),3.);
    outgoingLight*=.58+.28*rays+.38*R.y;
    outgoingLight+=vec3(.05,.37,.58)*heart+vec3(.32,.71,.94)*(rim+.32*seam)+vec3(2.6*glint);
    #include <opaque_fragment>
  `);
}
function fractures(parent){
  // Barycentric coordinates keep the dark split and hot inner edge on
  // the same facet, even across a bevel or the back seam of the gem.
  const verts=[],rgb=[],ends=[];
  function point(u,y,lift){
    const i=Math.floor(u),j=rows.findIndex(r=>r[1]>y)-1;
    const a=u-i,b=(y-rows[j][1])/(rows[j+1][1]-rows[j][1]);
    const hi=Math.max(0,a+b-1),lo=Math.max(0,1-a-b);
    const A=vertex(i,j),B=vertex(i+1,j),C=vertex(i,j+1),D=vertex(i+1,j+1);
    return A.map((n,k)=>lift*(n*lo+B[k]*(a-hi)+C[k]*(b-hi)+D[k]*hi));
  }
  function fissure(path,width){
    for(let n=1;n<path.length;n++){
      const [x,y]=path[n-1],[u,v]=path[n],dx=u-x,dy=v-y;
      const len=Math.hypot(dx*.44,dy),count=Math.ceil(len/.046);
      for(const core of [false,true]){
        const k=core?1.016:1.008;
        const pt=(t,side)=>{
          const w=width*(core?.31:1)*(1-.85*(n-1+t)/(path.length-1))*side/len;
          return point(x+dx*t-dy*w/.44,y+dy*t+dx*w*.44,k);
        };
        for(let i=0;i<count;i++){
          const t=i/count,f=(i+1)/count;
          const a=pt(t,-1),b=pt(t,1),c=pt(f,1),d=pt(f,-1);
          verts.push(...a,...b,...c,...a,...c,...d);
          tint.set(core?0xffef9c:0x100b34);
          for(let l=0;l<6;l++)rgb.push(tint.r,tint.g,tint.b);
        }
      }
    }
  }
  // Five nested damage levels. Even the first chip branches, then the
  // fissures grow towards the crown, across other facets and down the foot.
  for(let stage=0;stage<5;stage++){
    for(let j=0;j<4;j++){
      const x=2*j+.36+.28*sin(5*j),y=.13*sin(13*j+1),s=j%2?1:-1;
      const trace=(w,...points)=>fissure(points.map(([a,b])=>[x+a*s,y+b]),w);
      if(stage===0){
        trace(.034,[0,0],[.23,.085],[.14,.21],[.39,.32]);
        trace(.024,[0,0],[-.15,-.05],[-.37,.012]);
      }else if(stage===1){
        trace(.039,[0,0],[.16,-.14],[-.06,-.21],[.18,-.36],[.09,-.54]);
        trace(.017,[.16,-.14],[.39,-.19],[.52,-.168]);
      }else if(stage===2){
        trace(.031,[.23,.085],[.54,.16],[.51,.24],[.82,.25],[1.07,.38]);
        trace(.024,[.39,.32],[.33,.47],[.62,.6],[.54,.76]);
      }else if(stage===3){
        trace(.035,[0,0],[-.29,.11],[-.69,.067],[-.62,.19],[-1.2,.3]);
        trace(.023,[-.69,.067],[-.91,-.04],[-.84,-.23]);
      }else{
        trace(.038,[-.06,-.21],[-.56,-.31],[-.44,-.41],[-.6,-.62],[-.57,-.81]);
        trace(.022,[-.56,-.31],[-1.03,-.42],[-1.26,-.35]);
        trace(.022,[.14,.21],[-.23,.35],[-.2,.45],[-.5,.63]);
      }
    }
    ends.push(verts.length/3);
  }
  const position=new T.Float32BufferAttribute(verts,3),color=new T.Float32BufferAttribute(rgb,3);
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  const shells=Array.from({length:3},()=>{
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',position);
    geometry.setAttribute('color',color);
    const mesh=new T.Mesh(geometry,material);
    mesh.scale.set(.595,1.03,.595);
    parent.add(mesh);
    return mesh;
  });
  return {shells,ends};
}
function crystalModels(parent){
  // These opaque batches and the existing spark pool are shared by every
  // split-screen view. No transient meshes, lights or textures per impact.
  const solid=(geo,n,material)=>{
    const mesh=new T.InstancedMesh(geo,material,n);
    mesh.frustumCulled=false;
    parent.add(mesh);
    return mesh;
  };
  const material=new T.MeshBasicMaterial({vertexColors:true});
  material.onBeforeCompile=glass;
  const gems=solid(cutGem(),24,material);
  const tiers=solid(new T.CylinderGeometry(.91,1,1,10),15,
    new T.MeshStandardMaterial({metalness:.55,roughness:.37,flatShading:true}));
  tiers.receiveShadow=true;
  return {gems,tiers,...fractures(parent)};
}
function updateCrystals(fx,m,t){
  if(!m.crystals&&!fx.models)return;
  const {gems,tiers,shells,ends}=fx.models??=crystalModels(fx.parent);
  gems.count=tiers.count=0;
  for(const mesh of shells)mesh.visible=false;
  for(const c of m.crystals||[]){
    const {x,y,z,hp,crystal}=c;
    const age=Math.max(0,m.time-c.lastHit+(m.over?t-fx.endTime:0));
    const flash=Math.max(0,1-age*5),f=hp/c.maxHp;
    // A broken socket sinks flush with the ground as collision opens.
    instance(tiers,x,y+.018,z,.76,.035,.76,0x2c2736);
    if(!hp){
      if(age<.86){
        const k=1-age/.86;
        instance(fx.rims,x,y+.09,z,1+age*4,1+age*4,1,0x8ffaff,-PI/2);
        for(let i=0;i<34;i++){
          const a=i*2.4,r=(.4+age*(1.1+i%7*.43)),w=(.045+i%4*.022)*k;
          const h=1.23+age*(2+i%6*.77)-age*age*9.8;
          if(h>0)instance(fx.sparks,x+r*sin(a),y+h,z+r*cos(a),w,w*2.45,w,
            i%3?0x65faff:0xfff7da,t*8+i,a,t*3);
        }
      }
      continue;
    }
    const hue=flash>.3?0xfffdef:f<.33?0xff8652:0x56f6ff;
    instance(tiers,x,y+.11,z,.74,.16,.74,0x95643c);
    instance(tiers,x,y+.25,z,.66,.17,.66,0x352f48);
    instance(tiers,x,y+.36,z,.7,.055,.7,0xffce72);
    instance(tiers,x,y+.405,z,.54,.045,.54,hue);
    const a=crystal+t*.36+flash*.11*sin(age*76),bob=.045*sin(2.8*t+crystal);
    const lift=y+1.48+bob+flash*.068*sin(age*54);
    const color=tint.set(f<.33?0xff91dc:0xffffff).multiplyScalar(.98+.14*sin(t*3)+flash*3);
    instance(gems,x,lift,z,.595,1.03,.595,color,0,a,0);
    if(f<1){
      const shell=shells[crystal];
      shell.visible=true;
      shell.geometry.setDrawRange(0,ends[Math.min(4,Math.floor((1-f)*5))]);
      shell.position.set(x,lift,z);
      shell.rotation.y=a;
      if(age<.31){
        const r=.61+age*2.9;
        instance(fx.rims,x,lift,z,r,r,1,hue,-PI/2+.35*sin(a),0,.35*cos(a));
      }
    }
    for(let j=0;j<6;j++){
      const angle=j*PI/3-a,r=.595,dx=sin(angle),dz=cos(angle);
      instance(gems,x+r*dx,y+.61,z+r*dz,.117,.295,.117,0x92fffb,.33,angle);
      const phase=(t*.45+j*.17)%1;
      const size=.027+.035*flash;
      instance(fx.sparks,x+.77*dx,y+.47+phase*2,z+.77*dz,size,size*2,size,hue,0,angle);
    }
    instance(fx.rims,x,y+1.15+bob,z,.83,.83,1,hue,-PI/2+.39*cos(a),0,.39*sin(a));
  }
  flush(gems);flush(tiers);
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
    sprite.position.y=point.kind==='crystal'?3.25:2.6;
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
    this.parent=parent;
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
      case 'siege':
        if(m.crystals){
          m.crystals.forEach((c,i)=>{if(c.hp)out[i].update(c,1.23,team(1-attackerTeam(m)),t,'ABC'[i]);});
          break;
        }
        // The original Siege uses a single capture zone like Hill.
      case 'hill':out[0].update(m.map.zone,m.zoneRadius,team(m.zoneTeam),t);break;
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
    if(!m.over||this.endTime==null)this.endTime=t;
    updateCrystals(this,m,t);
    flood.visible=!!m.zstate?.flood;
    if(flood.visible){flood.scale.setScalar(m.map.size);flood.position.y=(m.map.keep?m.map.zone.y:0)+m.zstate.flood+.037*sin(t*2);}
    for(const f of m.zstate?.hazards||[]){
      const c=spells[f.kind]??0xffc030, y=f.y+.043;
      if(f.kind==='wail')continue;
      if(f.kind!=='ring')instance(fields,f.x,y,f.z,f.r,f.r,1,c,-PI/2);
      if(f.kind==='hook'||f.kind==='debris'){
        const z=m.actor(f.owner);
        if(z?.hp){
          const bone=f.kind==='debris',q=Math.min(1,Math.max(0,1-f.ttl/(bone?1.27:.81)));
          const count=bone?1:18;
          for(let i=1;i<=count;i++){
            const a=q*i/count,dy=bone?2.8*sin(PI*a)+z.scale*(1-a):.91;
            const w=bone?.52:.047;
            instance(sparks,z.x+(f.x-z.x)*a,y+dy,z.z+(f.z-z.z)*a,w,bone?w:.079,w,
              bone?0xe6c493:i%2?0xfeeab3:0xf58739,4*a,3*a,i);
          }
        }
      }
      if(f.kind==='web')for(let j=0;j<6;j++){
        instance(sparks,f.x,y+.06,f.z,.03,.03,f.r,c,0,j*PI/6,0);
      }
      if(f.kind==='warning'||f.kind==='debris'||f.kind==='hook'){
        const r=f.r*Math.min(1,Math.max(.08,f.ttl));
        instance(rims,f.x,y+.013,f.z,r,r,1,0xffeca9,-PI/2);
      }
      if(f.kind==='victory'){
        for(let j=0;j<24;j++){
          const u=1-f.ttl/1.55,a=j*2.4,d=u*3;
          instance(sparks,f.x+sin(a)*d,y+sin(PI*u)*(3+sin(a)),f.z+cos(a)*d,.06,.37,.06,c,u,a);
        }
      }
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
