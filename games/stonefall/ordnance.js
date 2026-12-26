import * as T from './three.module.js';
import {SPENT_CAP,FADE} from './rebound.js';
import {tintOf} from './strokes.js';
import {castForm} from './figures.js';
import {WEAPONS,weaponSlot} from './loadouts.js';

const capacity=96+SPENT_CAP,up=new T.Vector3(0,1,0);
const maxLinks=1536;
const sizes=[1.14,1,0,1.11,1.57,0,1.48,1.18,0,1.16,1.26,0,1.12,1.26,0,1.13,1.14];

function batch(root,geometry,material,size=capacity){
  const mesh=new T.InstancedMesh(geometry,material,size);
  mesh.count=0;
  mesh.frustumCulled=false;
  mesh.visible=false;
  root.add(mesh);
  return mesh;
}

// All twelve item meshes share a shader and the rig's existing texture.
// Only the forms currently in flight (or fading) submit a draw.
function shell(root,weapon){
  const {geometry,atlas}=castForm(weapon);
  geometry.setAttribute('fade',new T.InstancedBufferAttribute(new Float32Array(capacity),1));
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{grain:{value:atlas}},
    vertexShader:`
      attribute float fade;
      attribute vec3 color;
      varying float opacityFx;
      varying vec3 ink,normalView;
      varying vec2 surface;
      void main(){
        surface=uv;
        ink=color*instanceColor;
        normalView=normalMatrix*mat3(instanceMatrix)*normal;
        opacityFx=fade;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      varying float opacityFx;
      varying vec3 ink,normalView;
      varying vec2 surface;
      void main(){
        vec3 n=normalize(normalView)*(gl_FrontFacing?1.:-1.);
        float light=dot(n,vec3(-.48,.72,.5));
        float rim=1.-clamp(n.z,0.,1.);
        vec3 paint=ink*mix(vec3(.54,.45,.54),vec3(1.32,1.13,.97),smoothstep(-.17,.11,light));
        paint+=ink*vec3(.55,.48,.42)*smoothstep(.54,.6,light);
        paint*=.52+.64*texture2D(grain,surface).rgb;
        paint*=1.-.48*smoothstep(.68,.95,rim);
        paint+=smoothstep(.55,.84,rim)*smoothstep(.04,.51,n.y-.22*n.x)*vec3(.61,.62,.66);
        gl_FragColor=vec4(paint,opacityFx);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return batch(root,geometry,mat);
}

export class Ordnance {
  constructor(root,halo){
    this.forms=WEAPONS.map(({speed},w)=>speed||w===26?shell(root,w):null);
    this.trails=batch(root,new T.ConeGeometry(.055,1,6).rotateX(Math.PI),
      new T.MeshBasicMaterial({transparent:true,opacity:.56,depthWrite:false,blending:T.AdditiveBlending}));
    this.flares=batch(root,new T.PlaneGeometry(.79,.79),new T.MeshBasicMaterial({
      map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.68
    }));
    this.links=batch(root,new T.TorusGeometry(.026,.008,4,8),new T.MeshLambertMaterial(),maxLinks);
    this.batches=[this.links,...this.forms.filter(Boolean),this.trails,this.flares];
    this.tmp=new T.Object3D();this.tint=new T.Color();this.dir=new T.Vector3();
    this.start=new T.Vector3();
  }
  add(b,spent,me,cam,time,drop=false){
    const {tmp,tint,dir,flares,trails}=this;
    const w=b.weapon,mesh=this.forms[w];
    if(!mesh||mesh.count>=capacity)return;
    tmp.position.set(b.x,b.y,b.z);
    const d=b.owner===me.id&&!spent?tmp.position.distanceTo(cam.position):Infinity;
    if(d!==Infinity){
      if(d<.48)return;
      // Perspective correction over the first metre joins the release at
      // the hand to the crosshair. The simulation always uses the aim ray.
      if(d<1.64){
        const offset=(1.64-d)/1.16;
        const x=w===24?-.115:w===25?.126:w===26?.091:w===22&&me.axes===0?-.1:.15;
        const y=w===24||w===25?-.078:w===26?.036:weaponSlot(w)===0?-.045:.075;
        tmp.position.addScaledVector(dir.set(x,y,0).applyQuaternion(cam.quaternion),offset*offset);
      }
    }
    const alpha=spent&&!drop?Math.min(1,b.left/FADE):1;
    const magic=w>=6&&w<19,accent=tintOf(w,b.id);
    const slow=spent&&!drop?Math.max(0,.72-b.left):0;
    const spin=(time-slow*slow/.72*.5)*19+b.id;
    if(b.stuck){
      // Impact coordinates mark the tip, not the centre of a 1.7 m shaft.
      // Retain the terminal velocity so a wall hit stays at its entry angle.
      dir.set(b.vx,b.vy,b.vz).normalize();
      tmp.quaternion.setFromUnitVectors(up,dir);
      tmp.position.addScaledVector(dir,w===26?-.765:w===24?-.357:w===25?-.225:-.16);
      if(w===22)tmp.rotateZ(-.64);
    }else if(b.rest){
      tmp.rotation.set(-Math.PI/2,0,b.id*2.39);
    }else if(!spent&&(w===24||w===25||w===26||w===30)){
      dir.set(b.vx,b.vy,b.vz).normalize();
      if(w===30&&b.returning)dir.negate();
      tmp.quaternion.setFromUnitVectors(up,dir);
    }else if(w===22){
      tmp.rotation.set(0,Math.atan2(b.vx,b.vz)-Math.PI/2,spin*1.38,'YXZ');
    }else if(w===29){
      tmp.rotation.set(-1.36+.1*Math.sin(time*8),.07,spin*1.5);
    }else if(w===6||w===15||w===16){
      tmp.rotation.set(spent?spin*.63:.39,spent?spin*.41:.15*Math.sin(spin),spin);
    }else tmp.rotation.set(spin*.6,spin,spent?spin*.73:.21);
    tmp.scale.setScalar((sizes[w]??1)*(.78+.22*alpha));
    tmp.updateMatrix();
    mesh.setMatrixAt(mesh.count,tmp.matrix);
    mesh.geometry.attributes.fade.setX(mesh.count,alpha);
    mesh.setColorAt(mesh.count++,tint.set(w===10?accent:0xffffff));
    const startX=tmp.position.x,startY=tmp.position.y,startZ=tmp.position.z;
    if((magic||drop&&b.owner===me.id)&&flares.count<capacity){
      tmp.quaternion.copy(cam.quaternion);
      tmp.scale.setScalar(drop?.95+.15*Math.sin(time*5):(.78+.14*Math.sin(time*30+b.id))*alpha);
      tmp.position.addScaledVector(dir.copy(tmp.position).sub(cam.position).normalize(),.105);
      tmp.updateMatrix();
      flares.setMatrixAt(flares.count,tmp.matrix);
      flares.setColorAt(flares.count++,tint.set(drop?0xffd377:accent).multiplyScalar(alpha));
    }
    if(spent||d<.92||trails.count>=capacity)return;
    tmp.position.set(startX,startY,startZ);
    dir.set(b.vx,b.vy,b.vz);
    const len=Math.min(1.65,dir.length()*.026,(d-.92)*.58);
    dir.normalize();
    tmp.quaternion.setFromUnitVectors(up,dir);
    tmp.scale.set(1,len,1);
    tmp.position.addScaledVector(dir,-len*.5);
    tmp.updateMatrix();
    trails.setMatrixAt(trails.count,tmp.matrix);
    trails.setColorAt(trails.count++,tint.set(accent));
  }
  update(m,me,cam,time){
    for(const mesh of this.batches)mesh.count=0;
    let hooks=0;
    for(const b of m.projectiles)if(b.weapon===30)hooks++;
    for(const b of m.projectiles){
      this.add(b,false,me,cam,time);
      if(b.weapon!==30)continue;
      const p=m.players?.[b.owner],{links,tmp,tint,dir,start}=this;
      if(!p)continue;
      if(p.id===me.id&&cam.position.distanceToSquared(tmp.position)<.25)continue;
      if(p.id===me.id&&Math.abs(cam.position.x-p.x)<1&&Math.abs(cam.position.z-p.z)<1)
        start.set(.135,-.155,-.48).applyQuaternion(cam.quaternion).add(cam.position);
      else start.set(p.x+.21*Math.cos(p.yaw),p.y+1.26,p.z-.21*Math.sin(p.yaw));
      const dx=b.x-start.x,dy=b.y-start.y,dz=b.z-start.z;
      const length=Math.hypot(dx,dy,dz);
      const count=Math.min(Math.floor(maxLinks/hooks),Math.ceil(length/.096));
      if(!count||length<.12)continue;
      // Equal budget per cast keeps every chain visible in simultaneous pulls.
      const sag=Math.min(b.returning?.34:.135,length*.055);
      for(let j=0;j<count;j++){
        const u=(j+.5)/count;
        const dip=4*u*(1-u)*sag;
        tmp.position.set(start.x+dx*u,start.y+dy*u-dip,start.z+dz*u);
        dir.set(dx,dy-4*(1-2*u)*sag,dz);
        tmp.scale.set(1,dir.length()/(count*.044),1);
        tmp.quaternion.setFromUnitVectors(up,dir.normalize());
        if(j%2)tmp.rotateY(Math.PI/2);
        tmp.updateMatrix();
        links.setMatrixAt(links.count,tmp.matrix);
        links.setColorAt(links.count++,tint.set(j%5===0?0xe9ac65:0x9daab3));
      }
    }
    if(m.drops)for(const b of m.drops)this.add(b,true,me,cam,time,true);
    for(const b of m.spent)this.add(b,true,me,cam,time);
    for(const mesh of this.batches){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      if(mesh.geometry.attributes.fade)mesh.geometry.attributes.fade.needsUpdate=true;
    }
  }
}
