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
  varying float effect;
  #include <fog_pars_vertex>
  void main() {
    effect = shape.w;
    vec4 mvPosition = modelViewMatrix * vec4(origin,1.);
    coord=uv;
    col=tint;
    col.a *= smoothstep(.12,.9,-mvPosition.z);
    vec2 offset=position.xy*shape.xy;
    if (effect==4.) {
      mvPosition.xyz += mat3(viewMatrix)*vec3(offset.x,0.,-offset.y);
    } else {
      vec2 axis=vec2(sin(shape.z),cos(shape.z));
      if (effect==1. || effect==2.) {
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
  varying float effect;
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

const CLOUD=0, DROP=1, EMBER=2, FLAME=3, FOAM=4, GLOW=5;
const rand=Math.random, signed=()=>rand()*2-1;
const spray=0xacf2ff, foam=0xfaffff;
export function createFX(scene,g={}) {
  const skipped={};
  const fraction=key=>(g.graphics?.[key]??100)/100;
  const flash=new T.PointLight(0xffa03a,0,12,1.6);
  scene.add(flash);
  const max=2600, maxChips=320;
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
  const mist=new T.Mesh(geometry,material);
  const chips=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),maxChips);
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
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
  function emit(type,origin,velocity,seconds,color,w,h,alpha,growth=0,accel=0,drag=0){
    const density=fraction(type===CLOUD?'smoke':'particles');
    if(type!==GLOW&&type!==FLAME&&density<1&&rand()>density)return skipped;
    const p=particles[active<max?active++:(overwrite++%max)];
    p.p.copy(origin); p.v.copy(velocity); p.type=type; p.age=0; p.life=seconds;
    p.tint=tint(color); p.w=w; p.h=h; p.a=alpha; p.grow=growth;
    p.spin=type===CLOUD?signed()*.57:0;
    p.angle=type===CLOUD?rand()*6.28:signed()*.29;
    p.accel=accel; p.drag=drag; p.parent=null;
    return p;
  }
  const vector=new T.Vector3(), offset=new T.Vector3(), aim=new T.Vector3();
  function burst(type,position,direction=up,scale=1){
    const s=T.MathUtils.clamp(scale,.1,4);
    aim.copy(direction).normalize();
    const cone=(speed,rise,spread)=>vector.set(signed()*spread,rise+signed()*spread,signed()*spread)
      .addScaledVector(aim,speed).multiplyScalar(Math.sqrt(s));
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
        emit(FLAME,offset,cone(6,.2,1.5),.12+rand()*.08,0xff6c0a,k*2.1,k*2.2,1.5,-.5);
      }
      for(let i=0;i<7;i++){
        const r=(1+rand()*1.8)*k;
        emit(CLOUD,position,cone(3+rand()*14,1.4,2.2),1.4+rand()*2,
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
    if(type==='sink'||type==='wood'){
      const debris=type==='sink';
      const radius=debris?5:.25;
      for(let i=0;i<Math.round((debris?36:15)*fraction('debris'));i++){
        const c=timber[count<maxChips?count++:(reuse++%maxChips)];
        c.p.copy(position).add(offset.set(signed()*radius,.1,signed()*radius));
        c.v.copy(cone(debris?2:6,4,6)); c.age=0; c.float=debris;
        c.life=debris?8+rand()*7:1+rand()*1.2; c.spin=signed()*10;
        c.length=(.16+rand()*.56)*s*(debris?3:1);
        c.color=tint([0x784628,0xc98950,0x4c2817,0xecc17d][i%4]);
        if(i<5) emit(CLOUD,position,cone(3,1,3),.71,0xca996a,1*s,1*s,.63,2,0,2);
      }
    }
    if(type==='water'||type==='sink'){
      const big=type==='sink';
      const r=s*(big?2.8:1);
      emit(FOAM,position,vector.set(0,.08,0),1.9,foam,2*r,2*r,1,6);
      for(let i=0;i<(big?75:26);i++){
        const phi=rand()*Math.PI*2, speed=rand()*4.8*r;
        vector.set(Math.cos(phi)*speed,(4+rand()*8)*Math.sqrt(r),Math.sin(phi)*speed);
        emit(DROP,position,vector,.5+rand()*.8,i%2?spray:foam,.12*r,.75*r,1,-.7,-17,.43);
        if(i%4===0) {
          vector.multiplyScalar(.68);
          emit(CLOUD,position,vector,.55+rand()*.68,foam,.97*r,2.75*r,.9,.66,-8,.92);
        }
      }
    }
    if(type==='blood'){
      for(let i=0;i<6;i++)
        emit(DROP,position,cone(1,.5,1.4),.35,0x8c2420,.064*s,.12*s,.86,-.5,-9);
    }
  }

  // Keep spray and flame in deck coordinates. Rising soot detaches into the wind.
  function hazards(dt,time,ships){
    let budget=68;
    const events=rate=>Math.floor(time*rate)-Math.floor((time-dt)*rate);
    for(const s of ships) {
      if(!s.view||(!s.fire&&!s.holes?.length)) continue;
      s.view.updateWorldMatrix(true,false);
      if(s.fire>0){
        const sites=Math.ceil(s.fire*4);
        for(let i=0;i<sites;i++){
          const x=(i%2?1:-1)*s.beam*.31;
          const z=[.11,-.24,.33,-.08][i]*s.length;
          const k=.58+1.3*s.fire;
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
        if(h.patched||h.y>2.7+s.flood*s.deck) continue;
        for(let j=events(19);j>0;j--){
          const k=h.size;
          pos.set(h.x,h.y+signed()*.27*k,h.z+signed()*.46*k);
          dir.set(-Math.sign(h.x)*(3+rand()*2),signed()*.9,signed()*.7);
          emit(DROP,pos,dir,.46+rand()*.14,rand()>.5?spray:foam,.34*k,.76*k,.9,.13,-12).parent=s.view;
          if(--budget<=0) return;
        }
      }
    }
  }
  function update(dt,time,ships){
    dt=Math.min(.12,dt);
    if(dt>0) hazards(dt,time,ships);
    flash.intensity*=Math.exp(-dt*16);
    if(flash.intensity<.1)flash.intensity=0;
    const drift=dt*(.84+2*(g.weather||0)),dx=Math.sin(g.wind||0)*drift,dz=Math.cos(g.wind||0)*drift;
    for(let i=0;i<active;){
      const p=particles[i];
      p.age+=dt;
      if(p.age>=p.life||(p.parent&&!p.parent.parent)){
        p.parent=null;
        particles[i]=particles[--active]; particles[active]=p; continue;
      }
      const f=p.age/p.life, size=1+p.grow*f;
      p.v.multiplyScalar(1/(1+p.drag*dt));
      p.v.y+=p.accel*dt;
      p.p.addScaledVector(p.v,dt);
      if(p.type===CLOUD&&!p.parent){p.p.x+=dx*f;p.p.z+=dz*f}
      pos.copy(p.p); dir.copy(p.v);
      if(p.parent){
        pos.applyMatrix4(p.parent.matrixWorld);
        dir.transformDirection(p.parent.matrixWorld);
      }
      let idx=i*14;
      pos.toArray(data,idx); dir.toArray(data,idx+3);
      data[idx+6]=p.w*size; data[idx+7]=p.h*size;
      data[idx+8]=p.angle+p.spin*p.age; data[idx+9]=p.type;
      p.tint.toArray(data,idx+10); data[idx+13]=p.a*(1-f*f);
      ++i;
    }
    geometry.instanceCount=active;
    mist.visible=active>0;
    if(active) stream.needsUpdate=true;
    for(let i=0;i<count;){
      const c=timber[i];
      c.age+=dt;
      if(c.age>=c.life||(!c.float&&c.p.y<-.8)){
        timber[i]=timber[--count]; timber[count]=c; continue;
      }
      c.v.y-=14*dt;
      c.p.addScaledVector(c.v,dt);
      if(c.float&&c.p.y<=.09&&c.v.y<0){
        c.p.y=.07; c.v.multiplyScalar(Math.exp(-dt*3)); c.v.y=0;
        tmp.rotation.set(.08*Math.sin(time*2+i),c.spin,.07);
      }else tmp.rotation.set(c.age*c.spin,c.spin,c.age*6);
      tmp.position.copy(c.p);
      const length=c.length*Math.min(1,(c.life-c.age)*2);
      tmp.scale.set(length,.068*length,.18*length);
      tmp.updateMatrix();
      chips.setMatrixAt(i,tmp.matrix);
      chips.setColorAt(i,c.color);
      ++i;
    }
    chips.count=count;
    chips.visible=count>0;
    if(count){ chips.instanceMatrix.needsUpdate=true; chips.instanceColor.needsUpdate=true; }
  }
  return {burst,update};
}
