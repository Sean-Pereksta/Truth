import * as T from './three.module.js';
import {SPENT_CAP,FADE} from './rebound.js';
import {tintOf} from './strokes.js';
import {castForm} from './figures.js';
import {WEAPONS,weaponSlot} from './loadouts.js';

const capacity=96+SPENT_CAP,up=new T.Vector3(0,1,0);
const sizes=[1.14,1,0,1.11,1.57,0,1.48,1.18,0,1.16,1.26,0,1.12,1.26,0,1.13,1.14];

function batch(root,geometry,material){
  const mesh=new T.InstancedMesh(geometry,material,capacity);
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
    this.links=batch(root,new T.TorusGeometry(.026,.008,4,8),new T.MeshBasicMaterial({color:0xf3c07e}));
    this.batches=[this.links,...this.forms.filter(Boolean),this.trails,this.flares];
    this.tmp=new T.Object3D();this.tint=new T.Color();this.dir=new T.Vector3();
  }
  add(b,spent,me,cam,time){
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
        tmp.position.addScaledVector(dir.set(.22,weaponSlot(w)===0?-.086:.075,0).applyQuaternion(cam.quaternion),offset*offset);
      }
    }
    const alpha=spent?Math.min(1,b.left/FADE):1;
    const magic=w>=6&&w<19,accent=tintOf(w,b.id);
    const slow=spent?Math.max(0,.72-b.left):0;
    const spin=(time-slow*slow/.72*.5)*19+b.id;
    if(!spent&&[24,25,26,30].includes(w)){
      tmp.quaternion.setFromUnitVectors(up,dir.set(b.vx,b.vy,b.vz).normalize());
    }else if(w===6||w===15||w===16||w===22||w===29){
      tmp.rotation.set(spent?spin*.63:.39,spent?spin*.41:.15*Math.sin(spin),spin);
    }else tmp.rotation.set(spin*.6,spin,spent?spin*.73:.21);
    tmp.scale.setScalar((sizes[w]??1)*(.78+.22*alpha));
    tmp.updateMatrix();
    mesh.setMatrixAt(mesh.count,tmp.matrix);
    mesh.geometry.attributes.fade.setX(mesh.count,alpha);
    mesh.setColorAt(mesh.count++,tint.set(w===10?accent:0xffffff));
    const startX=tmp.position.x,startY=tmp.position.y,startZ=tmp.position.z;
    if(magic){
      tmp.quaternion.copy(cam.quaternion);
      tmp.scale.setScalar((.78+.14*Math.sin(time*30+b.id))*alpha);
      tmp.position.addScaledVector(dir.copy(tmp.position).sub(cam.position).normalize(),.105);
      tmp.updateMatrix();
      flares.setMatrixAt(flares.count,tmp.matrix);
      flares.setColorAt(flares.count++,tint.set(accent).multiplyScalar(alpha));
    }
    if(spent||d<.92)return;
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
    for(const b of m.projectiles){
      this.add(b,false,me,cam,time);
      if(b.weapon!==30)continue;
      const p=m.players?.[b.owner],{links,tmp,tint,dir}=this;
      if(!p)continue;
      const delta=dir.set(b.x-p.x,b.y-p.y-1.27,b.z-p.z);
      const count=Math.ceil(delta.length()/.14);
      if(!count)continue;
      tmp.scale.set(1,2.5,1);
      tmp.quaternion.setFromUnitVectors(up,delta.normalize());
      for(let j=0;j<count&&links.count<capacity;j++){
        const u=j/count;
        tmp.position.set(p.x+(b.x-p.x)*u,p.y+1.27+(b.y-p.y-1.27)*u,p.z+(b.z-p.z)*u);
        tmp.rotateY(1.57);tmp.updateMatrix();
        links.setMatrixAt(links.count,tmp.matrix);
        links.setColorAt(links.count++,tint.set(0xffdca2));
      }
    }
    for(const b of m.spent)this.add(b,true,me,cam,time);
    for(const mesh of this.batches){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
      if(mesh.geometry.attributes.fade)mesh.geometry.attributes.fade.needsUpdate=true;
    }
  }
}
