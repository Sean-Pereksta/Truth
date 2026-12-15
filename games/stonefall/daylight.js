import * as T from './three.module.js';
import {blockTime} from './movement.js';

// Small linear HDR sky for Three's prefiltered reflections. Broad bounces
// remain legible on rough surfaces and the horizon gives polished edges shape.
export function reflectionSky({key,night,dusk,storm,cursed}){
  const w=128,h=64,pixels=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat;
  const up=new T.Color(night?0x394780:storm?0x8faac7:dusk?0x596e95:0x77acd9);
  const horizon=new T.Color(night?cursed?0xcc5941:0x7394c4:storm?0xccd9eb:dusk?0xffaf70:0xffe4bc);
  const ground=new T.Color(night?0x5d4053:dusk?0xb86c52:0xb4906d);
  const dir=key.position.clone().normalize(),p=new T.Vector3(),rgb=new T.Color();
  for(let y=0;y<h;y++){
    const phi=((y+.5)/h-.5)*Math.PI,q=Math.sin(phi),f=Math.cos(phi);
    for(let x=0;x<w;x++){
      const theta=((x+.5)/w-.5)*Math.PI*2;
      p.set(f*Math.cos(theta),q,f*Math.sin(theta));
      const land=.08+.046*Math.sin(8*theta)+.032*Math.cos(theta*19);
      if(q<land)rgb.copy(ground).multiplyScalar(.38+.36*Math.abs(q));
      else rgb.copy(horizon).lerp(up,Math.sqrt(q)).multiplyScalar(.68);
      const l=Math.max(0,p.dot(dir));
      const sun=(storm?.12:night?.47:1)*(3*l**18+30*l**490);
      rgb.r+=key.color.r*sun;rgb.g+=key.color.g*sun;rgb.b+=key.color.b*sun;
      const k=(y*w+x)*4;
      pixels[k]=half(rgb.r); pixels[k+1]=half(rgb.g); pixels[k+2]=half(rgb.b);pixels[k+3]=half(1);
    }
  }
  const texture=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType);
  texture.mapping=T.EquirectangularReflectionMapping;
  texture.minFilter=texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

// The hands use a short near camera. Rotate the main light into this
// player's view space, and ease through shadows independently per panel.
export function lightHands(light,ambient,world,camera,state,dt,blocks){
  const {key,sky}=world,{x,y,z}=camera.position,s=key.position;
  const shaded=blocks.some(b=>blockTime(b,x,y,z,s.x,s.y,s.z)!==Infinity);
  const direct=shaded?.085:1;
  state.sun=state.sun==null?direct:state.sun+(direct-state.sun)*(1-Math.exp(-16*dt));
  light.position.copy(s).transformDirection(camera.matrixWorldInverse);
  light.color.copy(key.color);
  light.intensity=key.intensity*state.sun;
  ambient.color.copy(sky.color);
  ambient.groundColor.copy(sky.groundColor);
  ambient.intensity=sky.intensity*(1.26+.26*state.sun);
}

export function sea(root,{key,night,storm,dusk,haze,edge}){
  const geometry=new T.PlaneGeometry(184,184);
  geometry.rotateX(-Math.PI/2);
  const material=new T.ShaderMaterial({
    uniforms:{
      clock:{value:0},sun:{value:key.position.clone().normalize()},
      lightTint:{value:key.color},mist:{value:new T.Color(haze)},
      tint:{value:new T.Color(night?0x06122a:storm?0x193d54:dusk?0x19586b:0x096776)},
      gust:{value:storm?1.9:1},quay:{value:edge+1}
    },
    vertexShader:`
      varying vec3 point;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      uniform vec3 sun,lightTint,mist,tint;
      uniform float clock,gust,quay;
      varying vec3 point;
      void main(){
        vec3 look=cameraPosition-point;
        vec3 v=normalize(look);
        vec2 p=point.xz;
        float t=clock;
        float a=sin(dot(p,vec2(.74,1.32))+t*1.51);
        float b=cos(dot(p,vec2(-1.58,3.08))+t*1.93+a*.51);
        float c=sin(dot(p,vec2(3.3,6.7))-t*2.5+b*.72);
        float d=sin(dot(p,vec2(2.7,-11.7))+t*3.1+2.8*c+b);
        vec3 n=normalize(vec3((a-b+.42*c)*.061*gust,1.,(.53*a+b+.63*c+.7*d)*.074*gust));
        float slope=clamp(dot(v,n),0.,1.);
        float fr=.065+.78*pow(1.-slope,4.);
        vec3 refl=reflect(-v,n);
        vec3 sky=mix(mist,tint,clamp(refl.y*1.4,0.,.91));
        float spark=max(dot(refl,sun),0.);
        vec3 col=mix(tint*(.92+.14*b+.15*c),sky,fr)+lightTint*(pow(spark,134.)*3.8+pow(spark,21.)*.33);
        float shore=smoothstep(.95,1.18,.86*a+.27*d+.41*b)*exp(-.15*abs(max(abs(p.x),abs(p.y))-quay));
        col=mix(col,mist,.62*shore);
        gl_FragColor=vec4(mix(col,mist,smoothstep(22.,123.,length(look))),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const water=new T.Mesh(geometry,material);
  water.position.y=-1;
  root.add(water);
  return time=>material.uniforms.clock.value=time;
}
