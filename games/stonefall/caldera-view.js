import * as T from './three.module.js';
import {lavaHeight,crownRadius,CROWN_EDGE,BRIDGE_FALL} from './caldera.js';
import {materialFactory} from './surfaces.js';

// The collision plane follows the host clock. Only the shallow ripples,
// advected crust and cinders run on the local presentation clock.
const noise=`
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float rock(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}`;
const output=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function calderaWorld(scene,map,quality,batch,rand){
  const low=quality==='low',root=new T.Group(),fog=scene.fog,bg=scene.background;
  scene.add(root);
  scene.fog=new T.FogExp2(0xc45746,.016);
  scene.background=new T.Color(0xf17638);
  const clock={value:0},level={value:-.5},uniforms={t:clock,level};
  const sky=new T.HemisphereLight(0xffe4cf,0xff5019,1.45);
  const key=new T.DirectionalLight(0xffc076,3.4);
  key.position.set(-34,26,-28);
  key.castShadow=!low;
  Object.assign(key.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:1,far:110});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.025;
  key.shadow.mapSize.setScalar(quality==='medium'?1024:2048);
  root.add(sky,key);
  const dome=new T.Mesh(new T.SphereGeometry(158,36,18),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:noise+`
    uniform float t; varying vec3 dir;
    void main(){
      vec3 d=normalize(dir);
      float h=max(0.,d.y),r=length(d-normalize(vec3(-34.,26.,-28.)));
      vec2 p=d.xz/(h+.18)*2.+t*.012;
      float smoke=.64*rock(p)+.26*rock(p*2.7)+.1*rock(p*7.);
      vec3 col=mix(vec3(2.4,.42,.075),vec3(.057,.018,.107),smoothstep(.03,.73,h+smoke*.21));
      col=mix(col,vec3(.11,.028,.065),smoothstep(.43,.76,smoke)*.81);
      col+=vec3(1.,.32,.066)*.065/(.018+r*r)+vec3(5.,3.,1.)*(1.-smoothstep(.092,.095,r));
      col*=.34+.66*smoothstep(.073,.076,r);
      gl_FragColor=vec4(col,1.);`+output}));
  root.add(dome);
  const surface=materialFactory(quality),rock=batch(surface('masonry')),tile=batch(surface('stone'));
  const fire=batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  const distant=batch(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  // Broken volcanic skyline with glowing veins, a basalt curtain and lava falls.
  for(let i=0;i<92;i++){
    const a=i*Math.PI/46,x=Math.cos(a),z=Math.sin(a),r=73+rand()*21;
    distant.turn(r*x,-5,r*z,10+rand()*14,rand()*3,15+rand()*32,rand()<.5?0x372434:0x231c32,6);
    const h=5+rand()*13,R=51+rand()*4;
    rock.turn(R*x,-1,R*z,3.2,2.3,h,0x443548,6);
    if(i%5===0){
      fire.turn((R-2.2)*x,-1,(R-2.2)*z,.64,.28,h-1,0xff5818,7);
      fire.turn((R-2.34)*x,-1,(R-2.34)*z,.41,.18,h-1,0xffc147,6);
    }
  }
  // All spans share two stone batches. Their alternating segments separate
  // after the warning, with no per-tile objects or draw calls.
  const spans=[batch(surface('stone')),batch(surface('stone'))];
  const fissures=batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  const falls=batch(new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`varying vec2 flow;void main(){
      flow=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:noise+`
    varying vec2 flow;uniform float t;
    void main(){
      float hot=rock(vec2(flow.x*12.,flow.y*1.5+t*4.));
      float veil=smoothstep(.15,.48,abs(flow.x-.5));
      vec3 c=mix(vec3(4.,.28+.93*hot,.045),vec3(.42,.027,.009),veil*(1.-.6*hot));
      gl_FragColor=vec4(c,1.);`+output
  }));
  for(const b of map.blocks){
    const {x,z,base:y,h,w,d,kind}=b;
    if(kind==='step'){
      tile.box(x,y,z,w,h-y,d,0xb77643);
      fire.box(x,h-.06,z,w+.012,.039,d+.012,0xffce67);
    }else if(kind==='vent'){
      rock.box(x,y,z,w,h-y,d,0x423449,.8);
      fire.box(x,h-.16,z,1.48,.065,1.48,0xff7130);
      tile.box(x,h-.08,z,1.56,.08,1.56,0x8b6452);
      fire.turn(x,h+.004,z,.53,.38,.018,0xffbb33,8);
    }else if(kind==='bridge'){
      const alongX=w>d,dx=alongX?1:0,dz=1-dx;
      const at=(u,v)=>[x+dx*u+dz*v,h+.009,z+dz*u+dx*v];
      for(let j=0;j<8;j++){
        const u=(j-3.5)*1.25;
        spans[j%2].box(x+dx*u,y,z+dz*u,alongX?1.23:w,h-y,alongX?d:1.23,
          j%2?0x896454:0x73524b);
        // Branching fissures cross each seam before the blocks fall.
        const seam=u+.625;
        if(j<7)for(const s of [-1,1]){
          const v=rand()-.5,a=seam-.19-s*.15;
          fissures.face(at(seam-.04,v),at(seam+.04,v),at(a+.03,s*.76),at(a-.03,s*.76),0xffb326);
          fissures.face(at(a-.03,s*.76),at(a+.03,s*.76),at(a+.21,s*1.2),null,0xff5b10);
        }
      }
    }else{
      rock.box(x,y,z,w,h-y-.21,d,0x39303f);
      tile.box(x,h-.21,z,w,.21,d,kind==='islet'?0xab6946:0x88695c);
      fire.box(x,h-.27,z,w+.024,.045,d+.024,0xff9329);
      if(h<1)continue;
      for(const s of [-1,1])for(const swap of [false,true]){
        const length=swap?d:w,edge=s*(swap?w:d)/2;
        const at=(u,v,Y)=>[x+(swap?v:u),Y,z+(swap?u:v)];
        // Leave the stairs clear. An exposed scupper midway down each side
        // spills into the same moving lava plane as the distant waterfalls.
        const exposed=kind==='landing'&&(swap?Math.abs(z)>Math.abs(x):Math.abs(x)>Math.abs(z));
        if(exposed){
          const a=edge+s*.09;
          falls.face(at(-.37,a,map.bed),at(.37,a,map.bed),at(.31,a,h-.29),
            at(-.31,a,h-.29),0xffffff,1,h-.29-map.bed);
          tile.box(...at(0,edge,h-.47),swap?.31:1.12,.28,swap?1.12:.31,0x74433b);
        }
        for(const dir of [-1,1]){
          const u=dir*(length/2-.56);
          rock.box(...at(u,edge,y),.21,h-y-.29,.21,0x322338);
          fire.box(...at(u,edge,h-.99),.13,.36,.24,0xff8a1c);
        }
      }
      if(kind==='islet'||kind==='tower'){
        for(const s of [-1,1]){
          fire.box(x+s*(w/2-.16),h+.005,z,.065,.01,d-.25,0xffc75e);
          fire.box(x,h+.005,z+s*(d/2-.16),w-.25,.01,.065,0xffc75e);
        }
      }
    }
  }
  const spanMeshes=spans.map(parts=>parts.finish(root,true));
  const seams=fissures.finish(root,false);
  seams.name='Bridge warning';
  for(const span of spanMeshes)span.name='Bridge slabs';
  falls.finish(root,false);
  // A compass rose cut into the upper landing.
  for(let i=0;i<32;i++){
    const at=(a,r)=>[Math.sin(a)*r,9.012,Math.cos(a)*r],a=i*Math.PI/16,b=(i+1)*Math.PI/16;
    fire.face(at(a,3.7),at(b,3.7),at(b,3.78),at(a,3.78),0xffc862);
    fire.face(at(a,1.35),at((a+b)/2,i%4===0?3.45:i%2===0?2.55:1.76),at(b,1.35),null,0xff9940);
  }
  distant.finish(root,false);rock.finish(root,true);tile.finish(root,true);fire.finish(root,false);
  const moltenSurface=noise+`
    uniform float t;
    #ifdef CROWN
    uniform float dry;
    varying float depth;
    #endif
    varying vec2 uvw;
    void main(){
      #ifdef CROWN
      float edge=max(abs(uvw.x),abs(uvw.y))-dry;
      if(edge<0.)discard;
      #endif
      vec2 p=uvw*.67;
      #ifdef CROWN
      p+=depth*vec2(.4,.7);
      #endif
      #ifdef LIGHT
      p+=.27*vec2(sin(p.y+t*.4),cos(p.x-t*.37));
      #else
      p+=.51*vec2(rock(p+t*.14),rock(p.yx-t*.17));
      #endif
      p+=vec2(.072,-.08)*t;
      #ifdef LIGHT
      float grain=rock(p*2.63);
      float n=rock(p)*.73+.27*grain;
      #else
      float n=rock(p)*.63+.25*rock(p*2.63)+.12*rock(p*6.4);
      float grain=rock(p*19.);
      #endif
      float crack=abs(n-.51);
      vec3 c=mix(vec3(.024,.008,.019),vec3(.36,.026,.006),grain*(1.-smoothstep(.07,.32,crack)));
      c+=vec3(3.,.19,.004)*exp(-crack*19.);
      c+=vec3(3.,1.52,.13)*exp(-crack*58.);
      #ifdef CROWN
      c+=vec3(4.,1.5,.1)*exp(-edge*12.);
      #endif
      gl_FragColor=vec4(c,1.);`+output;
  const defines=low?{LIGHT:1}:{};
  const lava=new T.Mesh(new T.PlaneGeometry(110,110,low?48:112,low?48:112),new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,defines,
    vertexShader:`uniform float t,level;varying vec2 uvw;
      void main(){uvw=position.xy;vec3 p=vec3(uvw.x,level+.032*sin(t*2.+uvw.x)*cos(t+uvw.y),uvw.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:moltenSurface
  }));
  lava.frustumCulled=false;lava.renderOrder=2;root.add(lava);
  // Render the same square shoreline the host uses for heat and bot navigation.
  // Reuse the moving crust and add a bright meniscus on the advancing edge.
  const rim=new T.Mesh(new T.BoxGeometry(2*CROWN_EDGE,2,2*CROWN_EDGE),new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...uniforms,dry:{value:CROWN_EDGE}},
    vertexShader:`varying vec2 uvw;varying float depth;void main(){
      uvw=position.xz;
      depth=1.-position.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(uvw.x,9.1-depth,uvw.y,1.);
    }`,
    defines:{...defines,CROWN:1},fragmentShader:moltenSurface
  }));
  rim.frustumCulled=false;rim.visible=false;root.add(rim);
  const geometry=new T.BufferGeometry(),seeds=[];
  for(let i=0;i<(low?220:950);i++)seeds.push(rand()*72-36,rand(),rand()*72-36);
  geometry.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  const ash=new T.Points(geometry,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float t,level; varying float fade;
    void main(){
      float f=fract(position.y+t*(.053+.07*position.y));
      vec4 p=modelViewMatrix*vec4(position.x+sin(position.z+t)*.62,level+f*17.,position.z+f*4.,1.);
      fade=sin(3.14*f);gl_PointSize=clamp(55./max(.1,-p.z),1.,6.);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float fade; void main(){gl_FragColor=vec4(1.,.51,.09,fade*(1.-smoothstep(.11,.51,length(gl_PointCoord-.5))));}`
  }));
  ash.frustumCulled=false;root.add(ash);
  // Vapor gathers along the advancing contact line, not across the
  // player's crosshair. One transparent draw, disabled on light presets.
  let vapor;
  if(!low){
    const vents=[];
    for(let i=0;i<120;i++)vents.push(i%4,rand()*2-1,rand());
    const cloud=new T.BufferGeometry();
    cloud.setAttribute('position',new T.Float32BufferAttribute(vents,3));
    vapor=new T.Points(cloud,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:`uniform float t,level;varying float fade;
      void main(){
        float f=fract(position.z+t*.43),r=25.3-5.*floor(level/1.8);
        vec2 xz=vec2(r+f*.6,position.y*r+f*.64);
        if(position.x>=2.)xz=xz.yx;
        if(mod(position.x,2.)>.5)xz=-xz;
        vec4 pos=modelViewMatrix*vec4(xz.x,level+f*1.6,xz.y,1.);
        gl_Position=projectionMatrix*pos;gl_PointSize=clamp(740./max(.3,-pos.z),2.,140.);
        fade=.24*sin(f*3.14159)*smoothstep(1.,3.,-pos.z);
      }`,fragmentShader:noise+`
      varying float fade; uniform float t;
      void main(){
        vec2 uv=gl_PointCoord;
        float mist=rock(uv*6.+vec2(0.,t*.64));
        gl_FragColor=vec4(.96,.77,.58,fade*mist*(1.-smoothstep(.08,.5,length(uv-.5))));
      }`}));
    vapor.frustumCulled=false;root.add(vapor);
  }
  return {key,sky,update(t,m,pressure=0,ambient=true){
    clock.value=t;level.value=m?lavaHeight(m):-.4;
    const age=m?m.time*150/m.duration-BRIDGE_FALL:-BRIDGE_FALL;
    seams.visible=age>=-8&&age<0;
    if(seams.visible)seams.material.color.setScalar((1+age/10)*(1.65+.62*Math.sin(t*11)));
    for(let i=0;i<spanMeshes.length;i++){
      const span=spanMeshes[i];
      span.position.y=age>0?-(i?14:25)*age*age:0;
      span.visible=span.position.y+3.6>=level.value-.06;
    }
    const dry=m?crownRadius(m):CROWN_EDGE;
    rim.visible=dry<CROWN_EDGE&&level.value<9.14;
    rim.material.uniforms.dry.value=dry;
    if(vapor)vapor.visible=ambient&&!pressure&&level.value>=0.&&level.value<9.;
    ash.visible=ambient;
    ash.geometry.setDrawRange(0,pressure?150:seeds.length/3);
    sky.intensity=1.45+.09*Math.sin(t*3)+Math.max(0,level.value)*.055;
  },dispose(){
    scene.remove(root);scene.fog=fog;scene.background=bg;key.shadow.dispose();
    root.traverse(o=>{if(o.material){o.geometry.dispose();o.material.map?.dispose();o.material.normalMap?.dispose();o.material.dispose();}});
  }};
}
