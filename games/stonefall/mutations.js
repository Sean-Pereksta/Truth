import * as T from './three.module.js';

// All crests, venom trails and the Stalker's translucent silhouette share
// a single instance buffer. Per-panel visibility keeps a player's own
// crown out of first person, including when the screen is split.
export class MutationEffects {
  constructor(parent){
    this.pieces=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
      transparent:true,opacity:.77,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending
    }),176);
    this.pieces.frustumCulled=false;
    this.pieces.count=0;
    parent.add(this.pieces);
    this.tmp=new T.Object3D();
    this.color=new T.Color();
  }
  render(m,me,time){
    const mesh=this.pieces,o=this.tmp;
    mesh.count=0;
    const add=(x,y,z,w,h,d,color,tilt=0,turn=0)=>{
      if(mesh.count>=176)return;
      o.position.set(x,y,z);o.scale.set(w,h,d);
      o.rotation.set(0,turn,tilt,'YXZ');
      o.updateMatrix();mesh.setMatrixAt(mesh.count,o.matrix);
      mesh.setColorAt(mesh.count++,this.color.set(color));
    };
    if(m.mode==='infected'){
      for(const p of m.players){
        if(p===me||!p.hp||!p.team)continue;
        const {x,y,z,strain:k,yaw}=p;
        const c=[0xff5647,0xff9449,0x95baff,0xff352a,0xa0ff3c,0xb880ff,0xffcb53][k];
        const h=y+(p.crouch||p.slide?1.03:1.76);
        const sin=Math.sin(yaw),cos=Math.cos(yaw);
        if(p.veiled&&me.team!==p.team){
          add(x,h-.62,z,.25,.52,.2,0x122345);
          add(x,h-.1,z,.15,.2,.14,0x1a2346);
          for(const s of [-1,1])add(x+s*.07*cos-sin*.15,h-.1,z-s*.07*sin-cos*.15,.035,.015,.02,c);
          continue;
        }
        const count=[2,4,3,6,5,4,7][k]||2;
        for(let i=0;i<count;i++){
          const t=i/(count-1)-.5,l=t*(k===3?.87:.5);
          add(x+l*cos,h+(k===3?-.26:.16)+.045*Math.cos(i+time*3),z-l*sin,
            k===3?.105:.046,.13+(k===6?.19:.045)*Math.abs(Math.sin(i+1)),.055,c,-t*1.6,yaw);
        }
        if(p.morph||p.rally)for(let i=0;i<5;i++){
          const a=time*4+i*Math.PI*.4;
          add(x+.53*Math.cos(a),y+.19+(time+i*.27)%1.37,z+.53*Math.sin(a),.04,.12,.04,p.rally?0xffc445:c);
        }
      }
      for(const q of m.projectiles)if(m.players[q.owner].team&&q.weapon===12){
        for(let i=0;i<5;i++){
          const a=i*.008,r=.16-.024*i;
          add(q.x-a*q.vx,q.y-a*q.vy,q.z-a*q.vz,r,r,r,0x99ff1e);
        }
      }
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }
}
