import * as T from './three.module.js';
import {paintedTile} from './paint.js';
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

export function sea(root,{key,night,storm,dusk,haze,edge,low,quality,coast}){
  // The sea wraps all four corners, with fewer vertices behind the walls.
  // The short rows next to the player catch steep crests. Vertices thin
  // toward the horizon where the fragment shader supplies the finer chop.
  const geometry=new T.BufferGeometry(),positions=[],indices=[];
  const lanes=low?18:quality==='medium'?26:36;
  const stations=low?58:quality==='medium'?86:112;
  const back=low?4:8,n=2*(stations+back)+1;
  for(let j=0;j<=lanes+2;j++){
    const step=j*36/lanes,d=j>lanes?(j===lanes+1?104:216):.25*step+.043*step*step;
    const span=edge+d;
    for(let i=0;i<n;i++){
      const a=i<=2*stations?i/stations:2+(i-2*stations)/back;
      const x=a<=1?2*a-1:a<=2?1:a<=3?5-2*a:-1;
      const z=a<=1?-1:a<=2?2*a-3:a<=3?1:7-2*a;
      positions.push(x*span,0,z*span);
      const k=positions.length/3-1;
      if(i&&j)indices.push(k-n-1,k-n,k,k-n-1,k,k-1);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  const {texture,ready}=paintedTile('aegean',-1,low?2:4);
  const material=new T.ShaderMaterial({
    uniforms:{
      ...coast,current:{value:texture},seaReady:ready,
      clock:{value:0},sun:{value:key.position.clone().normalize()},
      lightTint:{value:key.color},mist:{value:new T.Color(haze)},
      tint:{value:new T.Color(night?0x06122a:storm?0x007395:dusk?0x126887:0x0383a1)},
      gust:{value:storm?1.9:1},quay:{value:edge}
    },
    vertexShader:`
      varying vec3 point;
      varying float crest;
      uniform float clock,gust,quay;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        vec2 p=point.xz;
        float t=clock;
        float coast=max(abs(p.x),abs(p.y))-quay;
        // Wind shears the wave fronts, breaking up straight parallel
        // rows when looking diagonally out to sea.
        vec2 drift=vec2(sin(.32*p.y+.18*p.x+.37*t),cos(.49*p.x-.16*p.y-.25*t));
        vec2 wave=p+.81*drift;
        crest=.53*sin(dot(wave,vec2(.72,1.46))+t*2.1)
          +.35*sin(dot(wave,vec2(1.21,-.63))+t*1.87)
          +.23*sin(dot(p,vec2(1.56,2.48))+t*2.23);
        crest*=1.-smoothstep(23.,86.,coast);
        point.y+=gust*mix(.113,.246,smoothstep(0.,3.,coast))*(crest+.27*crest*crest);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      uniform sampler2D current,panorama;
      uniform float seaReady,flash,painted;
      uniform vec2 skyline;
      uniform vec3 sun,lightTint,mist,tint;
      uniform float clock,gust,quay;
      varying vec3 point;
      varying float crest;
      void main(){
        vec3 look=cameraPosition-point;
        vec3 v=normalize(look);
        vec2 p=point.xz;
        float t=clock;
        // Fade frequencies as a pixel covers more water. Without this
        // filter distant foam breaks into moiré on a small split panel.
        float footprint=length(fwidth(p));
        float ripple=1.-smoothstep(.24,1.8,footprint);
        float chop=1.-smoothstep(.08,.61,footprint);
        vec2 wind=sin(p.yx*.31+.09*p+vec2(.28,-.32)*t);
        vec2 swell=p+.61*wind;
        float a=sin(dot(swell,vec2(.74,1.32))+t*1.51)*ripple;
        float b=cos(dot(swell,vec2(-1.58,3.08))+t*1.93+a*.51)*ripple;
        float c=sin(dot(p,vec2(3.3,6.7))-t*2.5+b*.72)*chop;
        float d=sin(dot(p,vec2(2.7,-11.7))+t*3.1+2.8*c+b)*chop;
        vec3 n=normalize(vec3((a-b+.42*c)*.061*gust,1.,(.53*a+b+.63*c+.7*d)*.074*gust));
        float slope=clamp(dot(v,n),0.,1.);
        float fr=.065+.78*pow(1.-slope,4.);
        vec3 refl=reflect(-v,n);
        vec3 sky=mix(mist,tint,clamp(refl.y*1.4,0.,.91));
        float spark=max(dot(refl,sun),0.);
        vec3 col=mix(tint*(.92+.14*b+.15*c),sky,fr)+lightTint*(pow(spark,134.)*3.8+pow(spark,21.)*.33);
        float shore=max(abs(p.x),abs(p.y))-quay;
        vec2 flow=p*.109+vec2(.019,-.042)*t+.016*vec2(a,c)+.13*wind;
        vec3 water=texture2D(current,flow).rgb;
        vec2 crosswind=mat2(.85,.53,-.53,.85)*p;
        vec3 spray=texture2D(current,crosswind*vec2(.149,-.173)-.01*vec2(t,2.53*t)+.012*vec2(d,b)-.082*wind).rgb;
        float brine=c*.21+d*.16+b*.28+a*.13;
        float froth=crest+brine;
        float foam=smoothstep(.72,.95,froth)*(.46+.54*smoothstep(.1,.41,c+d*.57));
        foam=max(foam,smoothstep(.32,.82,brine+crest*.41+.51)*exp(-1.33*shore));
        float ribbon=smoothstep(.28,.34,crest+.4*brine)-smoothstep(.35,.42,crest+.4*brine);
        vec3 emerald=vec3(.025,.54,.65)*(.31+gust*.27);
        col=mix(col,emerald,smoothstep(.02,.72,froth)*.65);
        col+=vec3(.13,.29,.36)*ribbon;
        col=mix(col,vec3(.72,.98,1.08),foam*.24);
        vec3 blue=mix(water,spray,.28+.24*b);
        blue*=vec3(.87,1.46,1.32)*(.96+crest*.49);
        float lace=smoothstep(.49,.67,max(water.g,spray.g)+.3*froth);
        vec3 whitecaps=mix(blue,vec3(.79,1.03,1.1),lace);
        float night=1.-smoothstep(.015,.13,tint.g);
        col=mix(col,whitecaps*(1.-night*.67),seaReady*.78);
        col+=vec3(.046,.14,.19)*max(.0,crest-.1);
        // The coast breaks into short streaks on the waves. The painted
        // heading stays tied to the player even in a split-screen panel.
        float range=length(look);
        float fade=smoothstep(21.,99.,range);
        float longitude=atan(-v.x,v.z)*.31830989;
        float slip=.026*b+.018*a+.015*c+.022*wind.y;
        float horizon=smoothstep(84.,203.,range);
        vec2 bearing=skyline+vec2(longitude,0.)+
          mix(vec2(.008*b+.012*crest,min(.39,abs(v.y)*.75)+.029+slip),
              vec2(0.,-.98*v.y),horizon);
        vec3 reflection=texture2D(panorama,bearing,-.85).rgb;
        reflection=mix(mist,reflection,painted)+flash*vec3(.22,.34,.57);
        vec3 channel=mix(tint,vec3(.018,.066,.16),.64);
        vec3 bay=mix(channel,reflection,clamp(.33+.19*b+.13*wind.x,.07,.68));
        bay+=smoothstep(.49,.9,brine+.26*wind.y)*vec3(.21,.38,.49)*(1.-.59*night);
        col=mix(col,bay,.87*fade);
        col+=reflection*fr*(.16+.18*crest)*smoothstep(4.,28.,range);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,reflection,horizon*painted);
        #include <colorspace_fragment>
      }`
  });
  const water=new T.Mesh(geometry,material);
  water.position.y=-.322;
  water.renderOrder=5;
  material.addEventListener('dispose',()=>texture.dispose());
  root.add(water);
  return time=>material.uniforms.clock.value=time;
}
