import * as T from './three.module.js';

// One vertically aligned billboard per brazier. Deform the silhouette in
// local coordinates so it still reads from the side and in split screen.
export function buildFire(root,fires,low){
  const time={value:0};
  const geometry=new T.PlaneGeometry(1.84,2.18);
  const material=new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,toneMapped:false,
    defines:{SPARKS:low?2:6},
    vertexShader:`
      attribute float ice;
      varying vec2 local;
      varying float seed;
      varying float frost;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        seed=dot(center,vec3(2.31,3.67,5.13));
        frost=ice;
        local=position.xy+vec2(0.,.41);
        vec4 eye=modelViewMatrix*vec4(center,1.);
        // Project the upright axis, keeping the base fixed in the bowl.
        eye.xyz+=vec3(position.x,0.,0.)+modelViewMatrix[1].xyz*local.y;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying float seed;
      varying float frost;
      uniform float time;
      float tongue(vec2 p,float h,float r,float t){
        float v=p.y/h;
        p.x+=v*(.082*sin(6.*t-5.*v)+.051*sin(9.*t-8.*v)+.037*sin(15.*t-12.*v));
        float width=r*(1.-smoothstep(.12,1.,v))*(.94+.13*sin(14.*v-9.*t));
        float d=min(width-abs(p.x),min(h-p.y,p.y+.04));
        return smoothstep(-.036,.025,d);
      }
      void main(){
        vec2 p=local;
        float t=time+seed;
        float height=.81+.097*sin(8.*t)+.058*sin(15.*t);
        float flame=tongue(p,height,.145,t);
        flame=max(flame,tongue(p-vec2(.13,0.),.43+.14*cos(10.*t),.083,t+2.));
        flame=max(flame,tongue(p+vec2(.13,0.),.51+.12*sin(7.*t),.086,t-1.));
        // A thinning wisp breaks free of the centre as the flame rises.
        float ageTip=fract(t*1.84);
        vec2 wisp=p-vec2(.092*sin(t*5.+ageTip*3.),height-.17+.43*ageTip);
        flame=max(flame,tongue(wisp,.21,.056,t*.7)*(1.-ageTip));
        float core=tongue(p,.43+.07*sin(11.*t),.09,t+.2);
        vec3 edge=mix(vec3(1.,.22,.038),vec3(.025,.34,1.),frost);
        vec3 hot=mix(vec3(1.,.80,.18),vec3(.11,.99,1.),frost);
        vec3 color=mix(edge,hot,1.-smoothstep(.08,.67,p.y));
        color=mix(color,vec3(1.,1.,.90),core);
        float glow=max(0.,1.-length((p-vec2(0.,.24))*vec2(1.2,1.12)));
        float alpha=glow*glow*(.52+.055*sin(t*8.));
        color=mix(edge,color,flame);
        alpha=mix(alpha,1.,flame);
        for(int i=0;i<SPARKS;i++){
          float id=float(i);
          float age=fract(t*(.68+.043*id)+id*.371);
          vec2 ember=vec2(.15*sin(7.*id+seed)+age*.27*sin(t*3.+id+age*4.),.18+1.29*age);
          float d=length((p-ember)*vec2(1.,.49));
          float spark=(1.-smoothstep(.004,.023,d))*(1.-smoothstep(.64,1.,age));
          color=mix(color,hot,spark);
          alpha=max(alpha,spark);
        }
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  });
  geometry.setAttribute('ice',new T.InstancedBufferAttribute(
    Float32Array.from(fires,p=>Number(p.f===1)),1));
  const mesh=new T.InstancedMesh(geometry,material,fires.length);
  mesh.name='Citadel fire';
  const transform=new T.Matrix4();
  fires.forEach(({x,y,z},i)=>mesh.setMatrixAt(i,transform.makeTranslation(x,y,z)));
  root.add(mesh);
  return t=>{time.value=t;};
}
