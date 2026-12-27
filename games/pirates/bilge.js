import * as T from '../stonefall/three.module.js'

// One surface per wet ship. The three real sectors on each gun deck keep
// independent levels. A dry ship allocates no water geometry or draw call.
const strips=16,cols=6
const patch=(strips+1)*(cols+1)
function surface(s,half){
 const capacity=s.rows*3,geometry=new T.BufferGeometry()
 const pos=new Float32Array(capacity*patch*3),uv=new Float32Array(capacity*patch*2),indices=[]
 for(let k=0;k<capacity;k++){
  for(let i=0;i<=strips;i++){
   const z=s.length*(((k%3)+i/strips)/3-.5)
   const width=half(z)*.98
   for(let j=0;j<=cols;j++){
    const index=k*patch+i*(cols+1)+j
    const x=(j/cols*2-1)*width
    pos[index*3]=x
    pos[index*3+2]=z
    uv[index*2]=j/cols*2-1
    if(i<strips&&j<cols)indices.push(index,index+cols+1,index+1,index+1,index+cols+1,index+cols+2)
   }
  }
 }
 geometry.setIndex(indices)
 geometry.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage))
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2).setUsage(T.DynamicDrawUsage))
 geometry.boundingSphere=new T.Sphere(new T.Vector3(0,s.deck*.5,0),s.length*.7)
 const m=new T.Mesh(geometry,bilgeMaterial())
 m.renderOrder=3;m.name='Flooded gun decks'
 return m
}
export function bilgeMaterial(){
 const material=new T.ShaderMaterial({
  uniforms:{clock:{value:0}},
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   uniform float clock;
   varying vec3 point;
   varying vec2 side;
   void main(){
    point=position;
    float rocking=sin(1.84*clock+.4*point.z+1.28*point.x)*.029+sin(2.41*clock-.78*point.z)*.026;
    point.y+=min(.11,uv.y)*(.85*uv.x*sin(clock*1.14)-.28*sin(.33*point.z+clock*.92))+rocking*min(1.,uv.y*5.);
    side=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
   }`,
  fragmentShader:`
   uniform float clock;
   varying vec3 point;
   varying vec2 side;
   void main(){
    if(side.y<.008)discard;
    vec2 p=point.xz;
    float a=sin(p.x*5.1-p.y*2.31+clock*1.92)+sin(p.y*5.7+p.x*2.36-clock*2.53);
    float b=sin(p.y*13.9+p.x*5.27+a*.82-clock*3.7);
    float wave=a*.36+b*.23+.12*sin(p.x*19.+b*2.+p.y*9.);
    float wrinkle=sin(p.y*42.+4.*b+p.x*12.+clock*6.)*.127+sin(p.x*24.-p.y*14.+wave*4.)*.103;
    float ripple=wave+wrinkle;
    float lamp=pow(max(0.,cos(p.y*.77+ripple*.49)),12.)*smoothstep(.24,.92,abs(side.x));
    float glow=pow(max(0.,cos(3.1*p.x+.58*sin(1.72*p.y)+ripple*1.28)),6.);
    float edge=smoothstep(.934,.997,abs(side.x)+wave*.04);
    float light=smoothstep(.6,.82,ripple)*(.43+.52*smoothstep(-.19,.12,wrinkle));
    vec3 color=mix(vec3(.012,.08,.102),vec3(.028,.169,.18),.58+wave*.5);
    color+=vec3(.087,.237,.252)*light+lamp*vec3(.71,.3,.072)*(.26+light*.68);
    color+=glow*vec3(.54,.261,.061)*(.096+light*1.5+smoothstep(.1,.23,wrinkle)*.66);
    color+=edge*vec3(.32,.42,.35)*(.21+.59*light);
    gl_FragColor=vec4(color,min(.94,.27+min(.48,side.y*.81)+light*.18+edge*.12));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 material.forceSinglePass=true
 return material
}

export function waterDepth(s,index){
 const base=s.deck-(Math.floor(index/3)+1)*2.65
 return Math.min(2.5,Math.max(2.48*(s.water?.[index]||0),1.25+(s.flood||0)*(s.deck-1)-base))
}

export function updateBilge(root,s,time,half){
 const d=root.userData
 let mesh=d.bilge
 if(!s.flood&&!s.water?.some(q=>q>.003)){
  if(mesh)mesh.visible=false
  return
 }
 if(!mesh){
  d.bilge=mesh=surface(s,half)
  root.add(mesh)
 }
 const {geometry,material}=mesh,{position,uv}=geometry.attributes
 const depths=mesh.userData.depths??=[]
 let wet=false,changed=false
 for(let k=0;k<s.rows*3;k++){
  const h=waterDepth(s,k)
  if(h>.008)wet=true
  if(depths[k]!=null&&Math.abs(depths[k]-h)<.002&&(depths[k]>.008)===(h>.008))continue
  depths[k]=h
  const base=s.deck-(Math.floor(k/3)+1)*2.65
  for(let i=k*patch;i<(k+1)*patch;i++){
   position.setY(i,base+.023+h)
   uv.setY(i,h)
  }
  changed=true
 }
 mesh.visible=wet
 material.uniforms.clock.value=time
 if(changed)position.needsUpdate=uv.needsUpdate=true
}
