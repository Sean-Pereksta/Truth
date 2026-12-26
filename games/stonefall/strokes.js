import * as T from './three.module.js';
import {SPEAR,weaponSlot} from './loadouts.js';

export const tints=[0xffc072,0xffe693,0xffb137,0xbc7eff,0xff732e,0xff6019,
  0xffc429,0x39baff,0xff8122,0x60eaff,0xff547b,0x26eaca,0xff591f,
  0x57ff90,0xcf52ff,0xa09aff,0xffcd32,0x9950ff,0xffedb7,
  0x54ffd9,0xff643a,0xffe38d,0xff9179,0xffb354,0x93ffdf,0xa9dfff,0xffe553,0x49cfff,0xdb8dff,0x45ffe3,0xffb39f];
export const tintOf=(w,id)=>w===10&&id%2?0xa27bff:tints[w];

// Trail vertices follow the equipped head through the actual wrist, elbow
// and torso transforms. Sample in rig space so a camera turn doesn't leave
// streaks across the screen. History and strip buffers are allocated once.
const steps=12,rows=4;
export class Stroke {
  constructor(root) {
    root.traverse(o=>{if(o.userData.inventory)this.mount=o;});
    this.root=root;
    this.matrix=new T.Matrix4();
    const g=new T.BufferGeometry(), indices=[];
    this.xyz=new T.Float32BufferAttribute(new Float32Array(steps*rows*3),3);
    this.color=new T.Float32BufferAttribute(new Float32Array(steps*rows*4),4);
    for(let i=0;i<steps-1;i++)for(let j=0;j<rows-1;j++){
      const k=i*rows+j;
      indices.push(k,k+1,k+rows,k+rows,k+1,k+rows+1);
    }
    g.setAttribute('position',this.xyz);g.setAttribute('color',this.color);
    g.setIndex(indices);
    const material=new T.MeshBasicMaterial({transparent:true,vertexColors:true,
      depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    material.forceSinglePass=true;
    this.mesh=new T.Mesh(g,material);
    this.mesh.visible=this.mesh.frustumCulled=false;
    this.mesh.renderOrder=6;
    root.add(this.mesh);
    this.stamps=new Float32Array(steps);
    this.shade=new T.Color();
    this.count=0;
  }
  update({weapon,attack,swing,time,climb,guard,downed,dead,reviving,win,shots,strikeStyle},opening=false){
    const {mount,mesh,matrix,xyz,color,stamps,shade}=this;
    // Bind the ribbon shader during loading without drawing an old trail.
    mesh.visible=opening;
    if(opening)mesh.geometry.setDrawRange(0,0);
    if(!mount?.visible||!attack||strikeStyle==='throw'||strikeStyle==='bash'||
        weaponSlot(weapon)!==2||climb||guard||downed||dead||reviving||win){
      this.count=0;return;
    }
    const t=1-attack,thrust=weapon===SPEAR;
    if(t<this.prev||weapon!==this.weapon||swing!==this.swing)this.count=0;
    this.prev=t;this.weapon=weapon;this.swing=swing;
    const start=thrust?.132:swing===1?.21:.145;
    if(t<start||t>(thrust?.61:.78))return;
    const heavy=weapon===5||weapon===8||weapon===17||weapon===20||weapon===23;
    const ttl=heavy?.146:.102;
    while(this.count&&time-stamps[this.count-1]>ttl)this.count--;
    if(t<(thrust?.454:.585)&&(!this.count||time-stamps[0]>=.005)){
      const offhand=weapon===19&&strikeStyle!=='heavy'&&(shots??swing)%2===1;
      if(offhand&&!this.leftBlade){
        this.root.traverse(o=>{if(o.userData.leftBlade)this.leftBlade=o;});
      }
      const item=offhand&&this.leftBlade?this.leftBlade:mount.children[0];
      matrix.identity();
      for(let node=item;node&&node!==this.root;node=node.parent){
        node.updateMatrix();matrix.premultiply(node.matrix);
      }
      stamps.copyWithin(1,0,steps-1);stamps[0]=time;
      this.count=Math.min(steps,this.count+1);
      xyz.array.copyWithin(3*rows,0,3*rows*(steps-1));
      const e=matrix.elements;
      for(let j=0;j<rows;j++){
        const length=weapon===19?.39:weapon===26||weapon===21?.84:heavy?.64:.58;
        const h=thrust?2.82:length*[.38,.77,.86,1][j];
        const w=thrust?[-.11,-.015,.015,.11][j]:0;
        xyz.setXYZ(j,e[12]+e[4]*h+e[0]*w,e[13]+e[5]*h+e[1]*w,e[14]+e[6]*h+e[2]*w);
      }
    }
    if(this.count<2)return;
    shade.set(tints[weapon]);
    for(let i=0;i<this.count;i++){
      const a=Math.max(0,1-(time-stamps[i])/ttl)*(1-i/this.count);
      color.setXYZW(i*4,shade.r,shade.g,shade.b,0);
      color.setXYZW(i*4+1,shade.r,shade.g,shade.b,.48*a);
      color.setXYZW(i*4+2,.48+.52*shade.r,.48+.52*shade.g,.48+.52*shade.b,.92*a);
      color.setXYZW(i*4+3,shade.r,shade.g,shade.b,0);
    }
    xyz.needsUpdate=color.needsUpdate=true;
    mesh.geometry.setDrawRange(0,(this.count-1)*18);
    mesh.visible=true;
  }
}
