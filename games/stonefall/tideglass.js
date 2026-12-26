import * as T from './three.module.js';

// The wet layer samples a small, time-sliced planar reflection. Reproject
// with the CAMERA THAT WROTE THE TEXTURE, so turning the view doesn't slide
// the reflected world across the floor between updates. No extra passes
// for split screen, modest graphics presets or a sustained frame drop.
export function wetFloor(material,port){
  const uniforms={
    mirrorFrame:{value:null},mirrorMatrix:{value:new T.Matrix4()},
    mirrorWeight:{value:0},rainClock:{value:0}
  };
  const old=material.onBeforeCompile;
  material.onBeforeCompile=shader=>{
    old(shader);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 deck;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      deck=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    shader.fragmentShader=`
      uniform sampler2D mirrorFrame;
      uniform mat4 mirrorMatrix;
      uniform float mirrorWeight,rainClock;
      varying vec3 deck;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 viewRay=normalize(cameraPosition-deck);
      float horizon=pow(1.-clamp(viewRay.y,0.,1.),2.);
      float pool=smoothstep(.26,.74,mineral.b+(.48-relief.a)*.73);
      // Sparse, short-lived rings disturb the reflection at drop sites.
      vec2 grid=deck.xz*1.68;
      vec2 id=floor(grid);
      float phase=fract(dot(fract(id*.618),vec2(37.1,17.01)));
      float age=fract(rainClock*1.23+phase);
      vec2 off=fract(grid)-.5+.34*(fract(id.yx*.319+phase)-.5);
      float d=length(off)-age*.207;
      float ripple=(1.-smoothstep(.002,.016,abs(d)))*(1.-age)*step(phase,.22);
      vec4 hit=mirrorMatrix*vec4(deck,1.);
      vec2 uv=.5+.5*hit.xy/max(.01,hit.w);
      float frame=step(.01,hit.w)*(1.-smoothstep(.39,.5,max(abs(uv.x-.5),abs(uv.y-.5))));
      vec2 rough=relief.xy-.5+(mineral.rg-.5)*.41;
      uv+=vec2(.016,.073)*rough+.033*off*ripple;
      vec3 reflected=mix(vec3(.11,.19,.37),vec3(.39,.61,1.),horizon);
      if(mirrorWeight>0.){
        reflected=mix(reflected,texture2D(mirrorFrame,uv).rgb*1.22,frame*mirrorWeight);
      }
      float sheen=pool*(.095+.59*horizon);
      outgoingLight=mix(outgoingLight,reflected,sheen);
      outgoingLight+=pool*ripple*vec3(.134,.182,.241);
      #include <opaque_fragment>`);
  };
  const camera=new T.PerspectiveCamera(),point=new T.Vector3();
  camera.up.set(0,-1,0);
  const hidden=[],nearest=[],standins=[];
  let next=0,buffer;
  material.addEventListener('dispose',()=>buffer?.dispose());
  return function reflect(view,split,time){
    const {renderer,scene,cam,actors,quality,scale}=view;
    uniforms.rainClock.value=time;
    const high=quality==='high'||quality==='ultra';
    if(!high||split||scale<.8||!port||cam.position.y<.15){
      uniforms.mirrorWeight.value=0;
      return;
    }
    if(time<next&&uniforms.mirrorWeight.value)return;
    next=time+1/(view.pressure?6:quality==='ultra'?22:13);
    const width=quality==='ultra'?768:512;
    const height=Math.max(144,Math.min(768,Math.round(width/cam.aspect)));
    if(!buffer)buffer=new T.WebGLRenderTarget(width,height);
    buffer.setSize(width,height);
    const floor=view.world.floor;
    camera.position.copy(cam.position);camera.position.y*=-1;
    cam.getWorldDirection(point);point.y*=-1;
    camera.lookAt(point.add(camera.position));
    camera.fov=cam.fov+15;camera.aspect=cam.aspect;camera.near=.08;camera.far=cam.far;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    uniforms.mirrorMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const shadow=renderer.shadowMap,refresh=shadow.needsUpdate;
    const previous=renderer.getRenderTarget();
    // Use the full rig only for nearby warriors. At a distance, use the
    // existing single-draw silhouette. Never reflect tags or horde batches.
    const limit=quality==='ultra'?4:2;
    cam.getWorldDirection(point);
    for(const u of view.units){
      if(!u?.root.visible||!u.show)continue;
      const p=u.root.position,dx=p.x-cam.position.x,dz=p.z-cam.position.z;
      const d=dx*dx+dz*dz;
      const ahead=dx*point.x+dz*point.z;
      if(d>441||ahead<-.6||ahead*2.6+1<Math.sqrt(d))continue;
      u.depth=d;
      let i=0;
      while(i<nearest.length&&nearest[i].depth<d)i++;
      nearest.splice(i,0,u);
    }
    for(let i=0;i<nearest.length;i++){
      const u=nearest[i];
      if((i<limit&&u.depth<144)||!u.rig.visible||!u.distant||u.distant.visible||u.pose.dead)continue;
      u.rig.visible=false;
      u.distant.visible=true;
      standins.push(u);
    }
    const showFloor=floor.visible;
    shadow.needsUpdate=false;
    floor.visible=false;
    for(const child of actors.children){
      if(child.visible&&!nearest.some(u=>u.root===child)){
        child.visible=false;hidden.push(child);
      }
    }
    try{
      renderer.setRenderTarget(buffer);renderer.clear();renderer.render(scene,camera);
    }finally{
      renderer.setRenderTarget(previous);floor.visible=showFloor;
      for(const child of hidden)child.visible=true;
      for(const u of standins){
        u.rig.visible=true;
        u.distant.visible=false;
      }
      nearest.length=hidden.length=standins.length=0;
      shadow.needsUpdate=refresh;
    }
    uniforms.mirrorFrame.value=buffer.texture;
    uniforms.mirrorWeight.value=1;
  };
}
