import * as T from '../stonefall/three.module.js'

// The raft is a single vertex-coloured mesh, shared by every salvage cache.
function chest(){
 const pos=[],rgb=[],obj=new T.Object3D(),v=new T.Vector3()
 function add(shape,c,x,y,z,a=0,b=0,d=0){
  const geo=shape.index?shape.toNonIndexed():shape
  const col=new T.Color(c)
  obj.position.set(x,y,z);obj.rotation.set(a,b,d);obj.updateMatrix()
  for(let i=0;i<geo.attributes.position.count;i++){
   v.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(obj.matrix)
   pos.push(v.x,v.y,v.z);rgb.push(col.r,col.g,col.b)
  }
  geo.dispose();shape.dispose()
 }
 const gold=0xfab94b, copper=0xbf692b, rope=0xdcb876, dark=0x402120
 const box=(x,y,z,w,h,l,c,...args)=>add(new T.BoxGeometry(w,h,l),c,x,y,z,...args)
 const ring=(x,y,z,r,thick,c,a,b,d=0)=>add(new T.TorusGeometry(r,thick,4,14),c,x,y,z,a,b,d)
 for(let i=-3;i<=3;i++){
  const z=i*.41
  box(i*.024,.07,z,4.03+.35*Math.sin(i*7),.39,.39,[0x794528,0x9a542c,0xa55b26][(i+3)%3])
 }
 for(let s of [-1,1]){
  box(s*1.45,.31,0,.23,.15,2.92,0x663518)
  for(let z of [-1.22,1.22])for(let n=-1;n<=1;n++)
   ring(s*1.45+n*.083,.13,z,.285,.049,rope,0,Math.PI*.5)
 }
 box(0,.83,0,2.4,1.14,1.39,dark)
 for(let j=0;j<4;j++)box(0,.43+.26*j,0,2.455,.237,1.428,[0xa65927,0xbc642e,0x944923,0x813818][j])
 for(let y of [.38,1.32])box(0,y,0,2.54,.14,1.5,gold)
 for(let x of [-1.08,1.08])box(x,.87,0,.16,1.07,1.51,copper)
 for(let z of [-.77,.77]){
  box(0,1.18,z,.42,.37,.09,gold)
  box(0,1.17,z*1.07,.082,.15,.02,dark)
 }
 box(0,1.63,-.44,2.5,.34,1.39,0x8b3d25,-.61)
 for(let x of [-1.08,1.08])box(x,1.63,-.44,.165,.41,1.405,gold,-.61)
 for(let i=0;i<22;i++){
  const x=Math.sin(i*5.8), z=.35+.19*Math.sin(i*3.1)
  add(new T.CylinderGeometry(.19,.19,.113,8),i%3?0xffca42:0xffed84,x,1.51+Math.cos(i*2)*.1,z,i*.34,.1,Math.cos(i))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.computeVertexNormals()
 return g
}

export function salvageView(scene,sea){
 const count=80, cache=new T.InstancedMesh(chest(),new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.48}),count)
 const rings=new T.InstancedMesh(new T.RingGeometry(2.9,3.04,40),new T.MeshBasicMaterial({
  color:0xffdc6f,transparent:true,opacity:.79,side:T.DoubleSide,depthWrite:false
 }),count)
 const shine=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`varying vec2 p;
    void main(){
     p=uv*2.-1.;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`varying vec2 p;
    void main(){
      vec2 q=abs(p);
      float halo=max(0.,1.-length(p));
      float a=pow(halo,3.)+pow(1.-q.x,17.)*halo+pow(1.-q.y,17.)*halo;
      gl_FragColor=vec4(1.,.69,.22,a);
    }`
 }),count*6)
 for(const m of [cache,rings,shine]){scene.add(m);m.frustumCulled=false;m.count=0}
 const obj=new T.Object3D()
 function put(mesh,x,y,z,scale){
  obj.position.set(x,y,z);obj.scale.setScalar(scale);obj.updateMatrix()
  mesh.setMatrixAt(mesh.count++,obj.matrix)
 }
 return function update(camera,flag,g){
  cache.count=rings.count=shine.count=0
  for(const pile of g.loot||[]){
   if(cache.count>=count)break
   const dx=flag.x-pile.x,dz=flag.z-pile.z
   if(dx*dx+dz*dz>410*410)continue
   const phase=Number(pile.id)||0,age=pile.age??g.t,t=g.t+phase
   const progress=pile.collected??0,flight=progress*progress
   const to=pile.pickup||flag
   const x=pile.x+(to.x-pile.x)*flight,z=pile.z+(to.z-pile.z)*flight
   const y=sea.height(x,z,g.t,g.weather)+.21+.105*Math.sin(t*2.76)+
    4.4*Math.sin(Math.PI*progress)+to.deck*flight
   const scale=(1-flight)*Math.min(1,age*3)
   obj.rotation.set(.08*Math.sin(1.9*t),phase*1.17+.18*Math.sin(t),.1*Math.cos(t*1.4))
   put(cache,x,y,z,scale)
   obj.rotation.set(-Math.PI*.5,0,0)
   put(rings,x,y-.015,z,scale*(1.05+.12*Math.sin(3*t)))
   obj.quaternion.copy(camera.quaternion)
   for(let j=0;j<6;j++){
    let a=t*.9+j*2.4
    let r=j===0?0:1.25+progress*2.5
    let size=j===0?3.8+.97*Math.sin(4*t):.9+Math.sin(t*5+j*2)*.65
    put(shine,x+r*Math.sin(a),y+1.91+(j===0?0:(age*.8+j*.217)%1*2.8),z+r*Math.cos(a),size*(1-flight))
   }
  }
  for(const m of [cache,rings,shine]){m.visible=!!m.count;if(m.visible)m.instanceMatrix.needsUpdate=true}
 }
}