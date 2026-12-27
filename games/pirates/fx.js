import {spindrift} from './spindrift.js'
import {surface} from './swell.js'
import * as T from '../stonefall/three.module.js';

// One tiling noise map for powder clouds, sea spray, foam and tongues of fire.
function noiseTexture() {
  const n = 128, pixels = new Uint8Array(n*n);
  let seed = 687;
  const grid = Float32Array.from(pixels, () => ((seed = Math.imul(seed,16807)>>>0) / 4294967296));
  const smooth = t => t*t*(3-2*t);
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    let value=0;
    for (let cells=4, gain=.49; cells<=128; cells*=2,gain*=.53) {
      const a=x*cells/n, b=y*cells/n, i=a|0, j=b|0;
      const u=smooth(a-i), v=smooth(b-j);
      const sample=(dx,dy)=>grid[((j+dy)%cells)*n+((i+dx)%cells)];
      value += gain*((1-v)*((1-u)*sample(0,0)+u*sample(1,0))+
                            v*((1-u)*sample(0,1)+u*sample(1,1)));
    }
    pixels[y*n+x]=Math.min(255,value*255);
  }
  const texture=new T.DataTexture(pixels,n,n,T.RedFormat);
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

const vertexShader = `
  attribute vec3 origin, velocity;
  attribute vec4 shape, tint;
  varying vec4 col;
  varying vec2 coord;
  flat varying float effect;
  #include <fog_pars_vertex>
  void main() {
    effect = shape.w;
    vec4 mvPosition = modelViewMatrix * vec4(origin,1.);
    coord=uv;
    col=tint;
    col.a *= smoothstep(.12,.9,-mvPosition.z);
    // Keep nearby powder clear of high-magnification optics.
    if(projectionMatrix[1][1]>5.)col.a*=smoothstep(1.8,5.,-mvPosition.z);
    vec2 offset=position.xy*shape.xy;
    if (effect==4.) {
      mvPosition.xyz += mat3(viewMatrix)*vec3(offset.x,0.,-offset.y);
    } else {
      vec2 axis=vec2(sin(shape.z),cos(shape.z));
      if (effect==1. || effect==2. || effect==6.) {
        vec2 v=(mat3(viewMatrix)*velocity).xy;
        if (dot(v,v)>.001) axis=normalize(v);
      }
      mvPosition.xy += mat2(axis.y,-axis.x,axis.x,axis.y)*offset;
    }
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;
const fragmentShader = `
  varying vec4 col;
  varying vec2 coord;
  flat varying float effect;
  uniform sampler2D noiseMap;
  #include <fog_pars_fragment>
  void main(){
    vec2 p=coord*2.-1.;
    float r2=dot(p,p);
    if (r2>1.) discard;
    float a=col.a;
    vec3 rgb=col.rgb;
    bool luminous=false;
    if (effect==0.) {
      float f=texture2D(noiseMap,coord).r;
      float cloud=clamp(1.-r2+1.35*(f-.54),0.,1.);
      a *= cloud*(1.-smoothstep(.55,1.,r2));
      rgb *= .62+.75*f+.14*p.y;
    } else if (effect==3.) {
      float f=texture2D(noiseMap,coord).r;
      p.x *= 1.22+p.y*.63;
      float heat=clamp((1.-dot(p,p))*(f+.52)-.22*p.y,0.,1.);
      a *= heat*(1.-r2);
      rgb=mix(rgb,vec3(1.,.89,.22),heat*heat);
      luminous=true;
    } else if (effect==4.) {
      float f=texture2D(noiseMap,coord*2.).r;
      a*=f*(1.-smoothstep(.01,.19,abs(sqrt(r2)-.77+.13*(f-.5))));
    } else if (effect==7.) {
      float n=texture2D(noiseMap,coord).r;
      float d=sqrt(r2)+.69*(n-.44);
      float hot=(1.-smoothstep(.31,1.,d))*(.28+.72*a);
      a*=1.-smoothstep(.42,1.,d);
      rgb=mix(vec3(.165,.046,.029),rgb,smoothstep(.093,.41,hot));
      rgb=mix(rgb,vec3(1.58,1.15,.42),smoothstep(.38,.87,hot));
    } else if (effect==6.) {
      // Backlit beads have a hard leading face and a soft, cool tail.
      a*=1.-smoothstep(.18,1.,r2);
      rgb=mix(vec3(.06,.37,.635),rgb,.7+.25*p.y);
      rgb+=.45*(1.-smoothstep(.05,.58,length(p-vec2(.2,.32))));
    } else if (effect==5.) {
      a*=pow(1.-sqrt(r2),3.);
      luminous=true;
    } else {
      a*=1.-r2;
      luminous=effect==2.;
    }
    if (a<.008) discard;
    gl_FragColor=vec4(rgb,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
    // Premultiplication allows additive embers and normal smoke in the same batch.
    gl_FragColor.rgb*=a;
    if(luminous) gl_FragColor.a=0.;
  }
`;

const CLOUD=0, DROP=1, EMBER=2, FLAME=3, FOAM=4, GLOW=5, SALT=6, POWDER=7;
// Particle budgets change with camera/quality, never with simulation rolls.
let fxSeed=0xaf1273
const rand=()=>((fxSeed=(Math.imul(fxSeed,1664525)+1013904223)>>>0)/4294967296),signed=()=>rand()*2-1;
const spray=0xacf2ff, foam=0xfaffff;
export function createFX(scene,g={},coast) {
  const skipped={};
  const fraction=key=>(g.graphics?.[key]??100)/100;
  const flash=new T.PointLight(0xffa03a,0,12,1.6);
  scene.add(flash);
  const max=2600, maxChips=520;
  const plane=new T.PlaneGeometry(1,1);
  const geometry=new T.InstancedBufferGeometry();
  geometry.setIndex(plane.index);
  for (const k of ['position','uv']) geometry.setAttribute(k,plane.attributes[k]);
  const data=new Float32Array(max*14);
  const stream=new T.InstancedInterleavedBuffer(data,14).setUsage(T.DynamicDrawUsage);
  for(const [key,count,start] of [['origin',3,0],['velocity',3,3],['shape',4,6],['tint',4,10]])
    geometry.setAttribute(key,new T.InterleavedBufferAttribute(stream,count,start));
  const material=new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),noiseMap:{value:noiseTexture()}},
    vertexShader,fragmentShader,transparent:true,depthWrite:false,fog:true,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
  });
  const waves=spindrift(scene,g,material.uniforms.noiseMap.value,coast)
  const mist=new T.Mesh(geometry,material);
  // A raw split end catches the light as the planks tumble. All splinters
  // use the same jagged wedge and one instance stream, including wreckage.
  const shard=new T.BoxGeometry(),points=shard.attributes.position,shades=[];
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
    points.setXYZ(i,x+(x>0?.33:-.16)*z+.18*y,y*(x>0?.4:1),z*(x>0?.29:1));
    const grain=i<8?1.44:y>0?1:.63;
    shades.push(grain,grain*.92,grain*.8);
  }
  shard.computeVertexNormals();shard.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  const chips=new T.InstancedMesh(shard,new T.MeshLambertMaterial({vertexColors:true}),maxChips);
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  chips.setColorAt(0,new T.Color());
  mist.name='Salt spray and gunpowder';
  chips.name='Broken planking';
  mist.renderOrder=6;
  mist.frustumCulled=chips.frustumCulled=false;
  mist.visible=chips.visible=false;
  scene.add(chips,mist);
  const tmp=new T.Object3D(), pos=new T.Vector3(), dir=new T.Vector3(), up=new T.Vector3(0,1,0);
  const colors = new Map();
  function tint(hex){
    if(!colors.has(hex)) colors.set(hex,new T.Color(hex));
    return colors.get(hex);
  }
  const pool=size=>Array.from({length:size},()=>({p:new T.Vector3(),v:new T.Vector3()}));
  const particles=pool(max), timber=pool(maxChips);
  let active=0, count=0, overwrite=0, reuse=0;
  function emit(type,origin,velocity,seconds,color,w,h,alpha,growth=0,accel=0,drag=0,essential=false){
    const density=fraction(type===CLOUD?'smoke':'particles');
    if(!essential&&type!==GLOW&&type!==FLAME&&density<1&&rand()>density)return skipped;
    const p=particles[active<max?active++:(overwrite++%max)];
    p.p.copy(origin); p.v.copy(velocity); p.type=type; p.age=0; p.life=seconds;
    p.tint=tint(color); p.w=w; p.h=h; p.a=alpha; p.grow=growth;
    p.spin=type===CLOUD?signed()*.57:0;
    p.angle=type===CLOUD?rand()*6.28:signed()*.29;
    p.accel=accel; p.drag=drag; p.parent=null;p.splash=false;
    return p;
  }
  const vector=new T.Vector3(), offset=new T.Vector3(), aim=new T.Vector3();
  // Strike, release the outer planking, then let the powder and sawdust
  // billow out behind it. Keep a readable core for heavy hits on Low.
  const wood=[0x774021,0xe4a255,0x4b2417,0xffcd85,0x9a5226,0x422518];
  let nextRipples=0;
  function woodStrike(at,d,s){
    const radius=d.radius||0,blast=s>=1.18||radius>.51,hot=!!d.hot;
    const magnitude=Math.max(.19,s*.76,radius*.93);
    const dx=aim.x,dz=aim.z,ux=d.vx||0,uz=d.vz||0;
    const shock=Math.min(1,Math.max(0,(s-.65)*1.15));
    const spread=Math.sqrt(magnitude);
    const jet=(speed,side,rise)=>vector.set(ux*.73+(dx*speed-dz*side)*spread,
      rise*spread,uz*.73+(dz*speed+dx*side)*spread);
    const core=at.clone().addScaledVector(aim,.23*magnitude);
    if(hot&&!blast){
      emit(GLOW,core,jet(1,0,0),.19,0xff6317,2.1,2.1,1.19);
      for(let i=0;i<4;i++)emit(FLAME,core,jet(2,signed()*2,2+rand()*3),
        .24+rand()*.16,0xff5815,.47,.79,1.58,-.53,-6,1);
    }
    if(blast){
      const power=(hot?126:39)*magnitude;
      if(flash.intensity<power){flash.position.copy(core).addScaledVector(aim,1);flash.intensity=power}
      emit(GLOW,core,jet(2,0,.7),hot?.31:.19,hot?0xff6915:0xffbe70,
        6.3*magnitude,6.3*magnitude,hot?1.7:1.12,.44);
      const sparks=Math.ceil((hot?13:6)*spread*(.55+fraction('particles')));
      for(let i=0;i<sparks;i++){
        const a=i*2.4,q=3+rand()*7;
        emit(EMBER,core,jet(2+rand()*7,Math.cos(a)*q,Math.sin(a)*q+2.1),
          .28+rand()*.33,i%2?0xff9f32:0xffefa5,.076*spread,.73*spread,1.9,-.6,-12,1.3,i<5);
      }
      if(hot)for(let i=0;i<6;i++){
        const a=i*2.4;
        emit(FLAME,core,jet(1+rand()*3,Math.cos(a)*2,2.2+Math.sin(a)*2),
          .21+rand()*.22,i%3?0xff7514:0xffb643,1.39*magnitude,1.86*magnitude,1.3,.33,-3,1.3);
      }
    }
    const n=Math.ceil((blast?10:1)*spread+(blast?23:6)*spread*fraction('debris'));
    for(let i=0;i<n;i++){
      const c=timber[count<maxChips?count++:(reuse++%maxChips)];
      const plank=blast&&i%4===0,angle=i*2.4+signed()*.33;
      const radius0=(.13+rand()*.74)*Math.max(.09,radius);
      const side=Math.cos(angle),rise=Math.sin(angle);
      c.p.copy(core);c.p.x-=dz*side*radius0;c.p.z+=dx*side*radius0;c.p.y+=rise*radius0;
      const speed=plank?1.6+rand()*3.6:3+rand()*8;
      c.v.copy(jet(speed,side*(2+speed*.74),3+rise*(2+speed*.54)));
      c.age=-(i%4)*.016;c.life=plank?2.8+rand()*1.7:.54+rand()*.97;
      c.float=plank;c.spin=signed()*(plank?9:21);c.angle=Math.atan2(dx,dz)+Math.PI/2;
      c.length=(plank?.5+rand()*.67:.095+rand()*.39)*spread;
      c.width=plank?.2:.108;c.color=tint(wood[i%wood.length]);
      c.splash=blast&&(plank||i%6===0);c.drag=plank?.72:1.2;
    }
    const clouds=blast?9:s>.48?3:1;
    for(let i=0;i<clouds;i++){
      const smoke=hot&&i>3,shade=smoke?(i%2?0x574f48:0x837568):i%2?0xcc945c:0xf7d092;
      const r=magnitude*(.88+rand()*.64);
      const puff=emit(CLOUD,core,jet(1.4+3*rand(),signed()*3.3,1.1+signed()*2.2),
        (smoke?1.35:blast?.69:.36)+rand()*.39,shade,r,r,smoke?.76:.65,1.83,smoke?1.5:-.3,2,blast&&i<5);
      puff.age=-i*.024;
    }
    if(at.y<2.9&&blast){
      offset.copy(core).addScaledVector(aim,.6);offset.y=.16;
      emit(FOAM,offset,vector.set(0,.04,0),1.47,foam,magnitude*2.3,magnitude*2.3,.93,3.5);
      for(let i=0;i<14;i++)emit(DROP,offset,jet(1+rand()*3,signed()*3,1+rand()*6),
        .52+rand()*.46,i%2?foam:spray,.16*spread,.58*spread,1,-.53,-14,1,i<4);
    }
  }
  function splash(at,v,size,sink){
    const shot=v.shot,scale=size*(sink?1.97:1),small=scale<.45
    const strength=sink?.57:shot?(small?.76:.94+.29*(v.steep||0)):.49
    const energy=Math.sqrt(scale)
    const direction=shot?1.92:0
    waves.strike(at,v,scale,strength)
    // Wind separates the thinner outer spray from the central jet.
    if(!small)for(let i=0;i<(shot?15:8);i++){
      const a=i*2.398,r=.37+.93*rand()
      const width=(.6+.97*rand())*scale
      const kick=(4.72+rand()*6.37)*strength
      vector.set((Math.cos(a)*r+v.x*direction*.56)*energy,kick*energy,
          (Math.sin(a)*r+v.z*direction*.56)*energy)
      const sheet=emit(CLOUD,at,vector,(.75+.51*rand())*energy,
        i%4?foam:0x77cce8,width,width*1.47,.47,.86,-14,.47,i%3===1)
      sheet.age=-.011*i
    }
    const dots=Math.ceil((small?3:9)+(small?6:sink?72:63)*fraction('particles'))
    for(let i=0;i<dots;i++){
      const phi=i*2.39996+signed()*.29
      const fast=i%3!==0,speed=fast?1.8+rand()*3.89:1.69+rand()*8.8
      const lift=(fast?7.2+rand()*10.28:3+rand()*7.19)*(.64+.36*strength)
      const angle=fast?.63:1.1
      vector.set(Math.cos(phi)*speed*angle+direction*v.x,lift,
        Math.sin(phi)*speed*angle+direction*v.z)
      vector.multiplyScalar(energy)
      const radius=small?.042:(.029+.105*rand()**1.53)*energy
      const drop=emit(SALT,at,vector,(.59+lift*.064)*energy,i%4?foam:spray,
        radius,radius*(1.29+2.17*rand()),1.06,-.55,-18,.44,i<(small?2:8))
      drop.splash=true
      if(!small&&i%5===0){
        const w=(.48+rand()*.99)*scale
        vector.multiplyScalar(.73)
        const top=emit(CLOUD,at,vector,(.59+rand()*.46)*energy,foam,w,w*1.73,.74,
          1.09,-11,1.12,i===0)
        top.age=-.048*(i%4)
      }
    }
  }
  // The loss is decided before this call. The magazine and subsequent
  // bursts only kick up light, smoke and splinters, never additional hits.
  const wrecks=new WeakMap()
  function magazine(at,k,initial){
    const force=k*(initial?1:.59)
    const power=force*(initial?435:143)
    if(flash.intensity<power){flash.position.copy(at).addScaledVector(up,1.6);flash.intensity=power}
    const pop=(kind,i,seconds,hex,diameter,alpha,expansion,gravity,drag,essential)=>{
      const p=emit(kind,offset,vector,seconds,hex,diameter,diameter,alpha,expansion,gravity,drag,essential)
      p.age=-i*(initial?.022:.019)
      if(p!==skipped)p.spin=signed()
    }
    offset.copy(at)
    vector.set(0,1.9,0)
    pop(GLOW,0,.35,0xffab39,18*force,1.81,1.15,0,.1,true)
    for(let i=0;i<(initial?21:8);i++){
      const a=i*2.4,expansion=.64+rand()*1.37
      const reach=(.65+rand()*2.62)*force
      offset.copy(at);offset.x+=Math.cos(a)*reach*.6;offset.z+=Math.sin(a)*reach*.84;offset.y+=rand()*force
      const drift=(1.8+rand()*3.8)*force
      vector.set(Math.cos(a)*drift,(3.1+rand()*6.84)*force,Math.sin(a)*drift)
      pop(POWDER,i,.41+rand()*.37,i%4?0xff6115:0xffab32,(2.86+rand()*3.24)*force,1.45,expansion,-2.11,1.72,i<7)
      vector.multiplyScalar(.88)
      pop(CLOUD,i+4,2.62+rand()*2.57,i%2?0x473836:0x736256,
        (3.29+rand()*2.2)*force,.83,1.27,1.16,1,i<4)
    }
    const amount=Math.round((initial?65:26)*(.42+.58*fraction('particles')))
    for(let i=0;i<amount;i++){
      const a=i*2.4,d=(1.87+9.76*rand())*force,v=(6+11.31*rand())*force
      offset.copy(at);offset.x+=signed()*force;offset.z+=signed()*force
      vector.set(d*Math.cos(a),v,d*Math.sin(a))
      const fire=i%5===0
      pop(fire?FLAME:EMBER,i%7,fire?.74:.47+rand()*1.26,i%2?0xff9627:0xffda76,
        force*(fire?.92:.119),fire?1.27:1.48,fire?-.42:-.18,-17,1.12,i<9)
    }
  }
  function sinking(s){
    if(!s.sinking)return
    const t=s.sinking,prev=wrecks.get(s)??Math.max(t-.08,0)
    wrecks.set(s,t)
    const k=Math.min(2.5,1.37+s.beam*.043)
    const major=s.hp<=0&&!s.split&&(s.fire>.18||s.flood<.63)
    const from=(side,z,y)=>{
      const a=s.a,x=side*s.beam*.49,Z=z*s.length
      return pos.set(s.x+x*Math.cos(a)+Z*Math.sin(a),y,s.z-x*Math.sin(a)+Z*Math.cos(a))
    }
    if(major)for(const [when,sense,lane] of [[.62,1,.214],[1.47,-1,-.247]]){
      if(prev<when&&t>=when)magazine(from(.53*sense,lane,s.deck*.96-.32*t),k*.744,false)
    }
    for(const [when,side,z] of [[.35,1,.03],[.58,-1,.11],[1.87,1,-.31],[2.85,-1,.28],[4.1,1,.05],[4.4,-1,-.04],[5.18,1,.3]]){
      if(prev>=when||t<when)continue
      const p=from(side,z,0);p.y=surface(g,p.x,p.z)
      splash(p,dir.set(side*Math.cos(s.a),1,-side*Math.sin(s.a)),k*(when>3?1.29:.74),false)
    }
  }
  function burst(type,position,direction=up,scale=1,impact=direction){
    const s=T.MathUtils.clamp(scale,.1,4);
    aim.copy(direction).normalize();
    const cone=(speed,rise,spread)=>vector.set(signed()*spread,rise+signed()*spread,signed()*spread)
      .addScaledVector(aim,speed).multiplyScalar(Math.sqrt(s));
    if(type==='flame'){
      emit(GLOW,position,up,.25,0xff5c10,1.55*s,1.55*s,.91)
      for(let i=0;i<4;i++)emit(FLAME,position,cone(.85,1,.48),.32+rand()*.24,0xff6a07,.62*s,1.27*s,1.45,-.62)
      emit(EMBER,position,cone(1,2,1),.59,0xffc142,.058,.18,1.1,-.4)
      return
    }
    if(type==='cannon'&&impact.distant){
      emit(GLOW,position,aim,.21,0xffb157,11*s,6*s,1.48)
      for(let i=0;i<3;i++){
        offset.copy(position)
        offset.x+=(i-1)*aim.z*5*s;offset.z-=(i-1)*aim.x*5*s
        emit(CLOUD,offset,cone(4,1,1),2.34,0xe9dfce,4*s,3*s,.66,2.7,1,2)
      }
      return
    }
    if(type==='cannon'&&impact.rotary){
      // Nine shots a second. A narrow jet and a little smoke keep the sights open.
      const heat=impact.burn?0xff3c09:0xffe5ab;
      offset.copy(position).addScaledVector(aim,.13);
      emit(GLOW,offset,cone(3,0,0),.089,heat,1.55,1.55,1.34);
      for(let i=0;i<3;i++){
        offset.addScaledVector(aim,.16);
        if(impact.burn)emit(FLAME,offset,cone(4,.15,impact.scatter?1.6:.47),.093,heat,.54-i*.1,.62,1.7,-.75);
        emit(EMBER,offset,cone(12,.7,3),.19,0xffd677,.042,.28,1.55,-.62,-13);
      }
      emit(CLOUD,position,cone(7,.45,.82),.54,0xcdc6b5,.31,.37,.39,2.68,2,2);
      if(flash.intensity<11){flash.position.copy(offset);flash.intensity=11}
      return;
    }
    if(type==='cannon'||type==='shot'){
      const power=type==='cannon'?85:17;
      if(flash.intensity<power*s){
        flash.position.copy(position).addScaledVector(up,1.2);
        flash.intensity=power*s;
      }
      const k=s*(type==='shot'?.29:1);
      offset.copy(position).addScaledVector(aim,.76*k);
      emit(GLOW,offset,cone(4,0,0),.19,0xff821d,9*k,9*k,1.4);
      for(let i=0;i<5;i++) {
        offset.copy(position).addScaledVector(aim,i*k*.56);
        emit(FLAME,offset,cone(6,.2,impact.scatter?2.7:1.5),.12+rand()*.08,
          impact.burn?0xff3400:0xff6c0a,k*(impact.scatter?3.3:2.1),k*2.2,1.5,-.5);
      }
      for(let i=0;i<(impact.clip?2:7);i++){
        const r=(1+rand()*1.8)*k;
        emit(CLOUD,position,cone(3+rand()*14,1.4,2.2),impact.clip?.54:1.4+rand()*2,
          i%2?0xffeed5:0xccc3b3,r,r,.53,2.4,1,2);
      }
    }
    if(type==='spark'||type==='cannon'||type==='shot'){
      for(let i=0;i<(type==='shot'?5:12);i++){
        emit(EMBER,position,cone(type==='spark'?1:9,2,5),.13+rand()*.36,
          i%3?0xffbb59:0xfff2d2,.048*s,.38*s,1.45,-.72,-16,1.1);
      }
      if(type==='spark') emit(GLOW,position,cone(0,0,0),.14,0xffc273,2*s,2*s,1);
    }
    if(type==='wood')woodStrike(position,impact,s);
    if(type==='dust'){
      for(let i=0;i<6;i++){
        const size=(.54+rand()*.7)*s;
        emit(CLOUD,position,cone(.72,1.2,1.7),.64+rand()*.65,
          i%2?0xd6c5ae:0x98836e,size,size,.6,1.9,-.35,1.9,i===0);
      }
    }
    if(type==='sink'){
      const radius=Math.max(3.7,(impact.beam||9)*.47)
      if(impact.blast)magazine(position,s*impact.blast,true)
      for(let i=0;i<Math.round(36*fraction('debris'));i++){
        const c=timber[count<maxChips?count++:(reuse++%maxChips)];
        c.p.copy(position).add(offset.set(signed()*radius,.1,signed()*radius));
        if(impact.len){
          const z=signed()*impact.len*.29
          c.p.x+=Math.sin(impact.heading)*z;c.p.z+=Math.cos(impact.heading)*z
        }
        c.v.copy(cone(2,4,6)).multiplyScalar(impact.blast?1.19:.71)
        c.age=0;c.float=true;c.splash=true;c.drag=.25;c.angle=0;c.width=.18;
        c.life=8+rand()*7;c.spin=signed()*10;
        c.length=(.16+rand()*.56)*s*3;
        c.color=tint([0x784628,0xc98950,0x4c2817,0xecc17d][i%4]);
        if(i<5) emit(CLOUD,position,cone(3,1,3),.71,0xca996a,1*s,1*s,.63,2,0,2);
      }
    }
    if(type==='water'||type==='sink')splash(position,impact,s,type==='sink')
    if(type==='blood'){
      for(let i=0;i<9;i++)
        emit(DROP,position,cone(1.8,.8,2.3),.38,i%3?0x98161c:0xe2372c,.09*s,.15*s,.94,-.5,-9);
    }
  }

  // Keep spray and flame in deck coordinates. Rising soot detaches into the wind.
  function hazards(dt,time,ships){
    let budget=68;
    const events=rate=>Math.floor(time*rate)-Math.floor((time-dt)*rate);
    for(const s of ships)sinking(s)
    for(const s of ships) {
      if(!s.view||(!s.fire&&!s.holes?.length)) continue;
      s.view.updateWorldMatrix(true,false);
      // Each burning plank follows the moving ship. Hot fragments and smoke
      // detach in world space. Show the bucket spray at the actual fire.
      for(const f of s.fires||[]){
        const spread=Math.min(1,f.age/Math.max(.01,f.spread));
        const side=Math.sign(f.plank.x);
        const k=(.46+.52*f.heat)*(.86+.42*Math.min(1,f.age/9));
        for(let j=events(18);j>0;j--){
          const atHull=f.level>0||spread===1&&rand()<.45;
          const source=atHull?f.plank:f;
          const out=atHull?side*(j%3===0||rand()<.2?-.19:.19):0;
          pos.set(source.x+out+signed()*.12,source.y+.23*k,source.z+signed()*.43*k);
          dir.set(out*1.55,1.55*k,-.23+signed()*.25);
          emit(FLAME,pos,dir,.27+rand()*.34,0xff4606,1.04*k,2.25*k,1.23,-.6).parent=s.view;
          if(rand()<.38)emit(GLOW,pos,dir,.28,0xff5e0c,2.76*k,2.76*k,.72).parent=s.view;
          if(f.workers||f.dousing>time){
            for(let n=0;n<3;n++){
              dir.set(side*(1+rand()*2),rand()*1.75,signed()*2.8);
              emit(DROP,pos,dir,.46,n?spray:foam,.16,.36,.94,-.15,-14).parent=s.view;
            }
            if(rand()<.44)emit(CLOUD,pos,dir.set(side*.7,1.45,0),.94,foam,.65,.69,.73,1.86).parent=s.view;
          }
          pos.applyMatrix4(s.view.matrixWorld);
          if(rand()<.52)emit(EMBER,pos,dir.set(signed(),3.2,signed()),.87,0xffab32,.064,.19,1,-.4);
          if(rand()<.32)emit(CLOUD,pos,dir.set(.69,2.95,.1),2.5,0x332b26,1.54*k,1.7*k,.81,1.31);
          if(--budget<=0)return;
        }
      }
      const background=Math.max(0,s.fire-(s.localHeat||0));
      if(background>0){
        const sites=Math.ceil(background*4);
        for(let i=0;i<sites;i++){
          const x=(i%2?1:-1)*s.beam*.31;
          const z=[.11,-.24,.33,-.08][i]*s.length;
          const k=.58+1.3*background;
          for(let j=events(15);j>0;j--){
            pos.set(x+signed()*k*.53,s.deck+.38*k,z+signed()*k*.51);
            dir.set(signed()*.6,2.3*k,-.37);
            emit(FLAME,pos,dir,.36+rand()*.42,0xff5404,1.36*k,3.1*k,1.54,-.67).parent=s.view;
            if(rand()<.34) emit(GLOW,pos,dir,.32,0xff530d,4*k,4*k,.49).parent=s.view;
            pos.applyMatrix4(s.view.matrixWorld);
            if(rand()<.5) emit(EMBER,pos,dir,.9,0xff8830,.08,.16,1,-.3);
            if(rand()<.36) emit(CLOUD,pos,dir.set(1.4,3.8,0),3.15,0x443a37,k*2.3,k*2.3,.77,1.77);
            if(--budget<=0) return;
          }
        }
      }
      for(const h of s.holes||[]){
        const depth=2.35+s.flood*s.deck-h.y
        if(h.patched||depth<=0)continue;
        const head=Math.min(1,depth)*(1-.85*Math.min(1,h.progress||0))
        for(let j=events(7+24*head);j>0;j--){
          const k=h.size*(.58+.42*head);
          pos.set(h.x,h.y+signed()*.27*k,h.z+signed()*.46*k);
          dir.set(-Math.sign(h.x)*(1.1+head*3+rand()*1.33),signed()*.75,signed()*.88);
          emit(DROP,pos,dir,.46+rand()*.14,rand()>.5?spray:foam,.34*k,.76*k,.9,.13,-12).parent=s.view;
          if(--budget<=0) return;
        }
      }
    }
  }
  const view=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere();
  function upload(buffer,size){
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0,size);
    buffer.needsUpdate=true;
  }
  function update(dt,time,ships,camera){
    // Keep all trajectories alive, but pack only visible, active sprites
    // into this viewport's upload. A camera turn can reveal them again.
    let shown=0;
    if(camera){
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    dt=Math.min(.12,dt);
    waves.update(dt,time,camera&&view)
    if(dt>0) hazards(dt,time,ships);
    flash.intensity*=Math.exp(-dt*16);
    if(g.view?.flash===false)flash.intensity=0;
    if(flash.intensity<.1)flash.intensity=0;
    const drift=dt*(.84+2*(g.weather||0)),dx=Math.sin(g.wind||0)*drift,dz=Math.cos(g.wind||0)*drift;
    for(let i=0;i<active;){
      const p=particles[i];
      p.age+=dt;
      if(p.age>=p.life||(p.parent&&!p.parent.parent)){
        p.parent=null;
        particles[i]=particles[--active]; particles[active]=p; continue;
      }
      const f=Math.max(0,p.age/p.life), size=1+p.grow*f;
      if(p.age<0){++i;continue}
      p.v.multiplyScalar(1/(1+p.drag*dt));
      p.v.y+=p.accel*dt;
      p.p.addScaledVector(p.v,dt);
      if(p.splash&&p.v.y<0&&p.p.y<3.3&&p.p.y<surface(g,p.p.x,p.p.z,time)){
        if(time>=nextRipples){
          nextRipples=time+.049
          offset.copy(p.p);offset.y=surface(g,p.p.x,p.p.z,time)+.11
          emit(FOAM,offset,vector.set(0,0,0),.61,foam,.66,.66,.91,3.66)
        }
        p.age=p.life
        ++i;continue
      }
      if(p.type===FOAM)p.p.y=surface(g,p.p.x,p.p.z,time)+.147
      if(p.type===CLOUD&&!p.parent){p.p.x+=dx*f;p.p.z+=dz*f}
      pos.copy(p.p); dir.copy(p.v);
      if(p.parent){
        pos.applyMatrix4(p.parent.matrixWorld);
        dir.transformDirection(p.parent.matrixWorld);
      }
      if(camera){
        bounds.center.copy(pos);
        bounds.radius=.71*Math.max(p.w,p.h)*size;
        if(!view.intersectsSphere(bounds)){++i;continue}
      }
      const idx=shown++*14;
      pos.toArray(data,idx); dir.toArray(data,idx+3);
      data[idx+6]=p.w*size; data[idx+7]=p.h*size;
      data[idx+8]=p.angle+p.spin*p.age; data[idx+9]=p.type;
      p.tint.toArray(data,idx+10)
      const reduce=g.view?.flash===false
      const tone=reduce?(p.type===GLOW?.08:p.type===EMBER?.47:p.type===FLAME||p.type===POWDER?.62:1):1
      data[idx+13]=tone*p.a*(1-f*f);
      ++i;
    }
    geometry.instanceCount=shown;
    mist.visible=shown>0;
    if(shown)upload(stream,shown*14);
    for(let i=0;i<count;){
      const c=timber[i];
      c.age+=dt;
      if(c.age>=c.life||(!c.float&&c.p.y<-.8)){
        timber[i]=timber[--count]; timber[count]=c; continue;
      }
      if(c.age<0){
        tmp.scale.setScalar(0);tmp.updateMatrix();chips.setMatrixAt(i,tmp.matrix);
        chips.setColorAt(i,c.color);++i;continue;
      }
      c.v.x/=1+c.drag*dt;c.v.z/=1+c.drag*dt;
      c.v.y-=12.5*dt;
      c.p.addScaledVector(c.v,dt);
      const water=(c.splash||c.float)&&c.p.y<3.55?surface(g,c.p.x,c.p.z,time):0
      if(c.splash&&c.p.y<=water+.14&&c.v.y<0){
        c.splash=false;
        if(time>=nextRipples){
          nextRipples=time+.055;
          offset.copy(c.p);offset.y=.15;
          emit(FOAM,offset,vector.set(0,0,0),.86,foam,.68,.68,.96,2.5);
          for(let j=0;j<4;j++)emit(DROP,offset,vector.set(signed(),2+3*rand(),signed()),
            .42,foam,.075,.35,.97,-.6,-14);
        }
      }
      if(c.float&&c.p.y<=water+.09&&c.v.y<0){
        c.p.y=water+.07; c.v.multiplyScalar(Math.exp(-dt*3)); c.v.y=0;
        tmp.rotation.set(.08*Math.sin(time*2+i),c.spin,.07);
      }else tmp.rotation.set(c.age*c.spin,c.angle+c.age*c.spin*.73,c.age*6);
      tmp.position.copy(c.p);
      const length=c.length*Math.min(1,(c.life-c.age)*2);
      tmp.scale.set(length,.084*length,c.width*length);
      tmp.updateMatrix();
      chips.setMatrixAt(i,tmp.matrix);
      chips.setColorAt(i,c.color);
      ++i;
    }
    chips.count=count;
    chips.visible=count>0;
    if(count){upload(chips.instanceMatrix,count*16);upload(chips.instanceColor,count*3)}
  }
  return {burst,update};
}
