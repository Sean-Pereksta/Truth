// Static prop geometry shares a single sheet and a compact index buffer.
// The same texel coordinates work on a square panel or a turned surface.
import * as T from './three.module.js';
import {paintedTile} from './paint.js';
const {PI,sin,cos,abs,max,min}=Math;
const tau=2*PI,white=0xffffff,bronze=0xd58435,gold=0xffcc65;
const sides=[-1,1];

function paintedBatch(page,batch,low){
  const {texture,ready}=paintedTile(page,-1,low?2:6);
  const fabric=page==='sailcloth';
  const options={side:T.DoubleSide,vertexColors:true,map:texture};
  const mat=low?new T.MeshLambertMaterial(options):new T.MeshStandardMaterial({
    ...options,roughness:fabric?.83:.58,envMapIntensity:.23
  });
  mat.name=page;
  mat.customProgramCacheKey=()=>page+'-coat';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.readyPaint=ready;
    shader.fragmentShader='uniform float readyPaint;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 pigment=texture2D(map,vMapUv).rgb;
        diffuseColor.rgb*=mix(vec3(.32,.14,.074),pigment,readyPaint);
        ${fabric?'totalEmissiveRadiance+=pigment*.225;':`
          totalEmissiveRadiance+=.131*pigment*vec3(1.4,1.38,1.);
          if(vMapUv.x<.333334&&vMapUv.y>.33334&&vMapUv.y<.66666){
            totalEmissiveRadiance+=pigment*vec3(3.2,2.45,1.74);
          }
        `}
      `);
    if(fabric){
      // Hold the head and foot on the spars. Billow the middle, and flutter
      // the trailing hem. This also runs for the reflected scene.
      shader.uniforms.saltWind=mat.wind;
      shader.vertexShader='uniform float saltWind;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`
          vec3 transformed=position;
          float v=uv.y;
          float gust=sin(saltWind*2.8+position.z+position.y*.74);
          float wave=sin(uv.x*22.+v*3.+saltWind*4.6);
          transformed.xz+=normal.xz*(gust*.5+.17*wave)*sin(v*3.141593);
          transformed.y+=.102*wave*(1.-v);
        `);
    }
  };
  mat.wind={value:0};
  const b=batch(mat);
  return {...b,wind:mat.wind};
}

export function fittings(batch,root,metal,wood,low){
  const b=paintedBatch('quayside',batch,low);
  // A few texels of inset prevent contrasting adjacent cells at grazing angles.
  const border=.012,span=1-border*2;
  function patch(id,a,c,d,e,u=0,v=0,w=1,h=1,tint=white,rise=0){
    b.face(a,c,d,e,tint,w*span/3,h*span/3,(id%3+border+span*u)/3,
      (2-Math.floor(id/3)+border+span*v)/3,false,rise*span/3);
  }
  function crate(x,y,z,w,h,d,tint){
    const a=w*.5,b=d*.5;
    for(const s of sides){
      const p=(u,v)=>[x+s*u*a,y+h*v,z+s*b];
      const q=(u,v)=>[x+s*a,y+h*v,z-s*u*b];
      for(const face of [p,q]){
        patch(0,face(-1,0),face(1,0),face(1,1),face(-1,1),0,0,1,1,tint);
        if(!low){
          // The framing and brace stand proud of the inset deck planks.
          const raised=(u,v)=>{
            const point=face(u,v);point[face===p?2:0]+=.024*s;return point;
          };
          const board=(u,v,w,h)=>patch(0,raised(u,v),raised(u+w,v),raised(u+w,v+h),raised(u,v+h),
            (u+1)/2,v,w/2,h,tint);
          board(-1,0,2,.132);board(-1,.872,2,.128);
          board(-1,.132,.254,.74);board(.746,.132,.254,.74);
          // Sample the true diagonal on the crate atlas. One quad keeps
          // the wood grain continuous across the entire raised brace.
          patch(0,raised(-.76,.136),raised(.76,.746),raised(.76,.865),
            raised(-.76,.255),.12,.136,.76,.119,tint,.61);
        }
      }
    }
    patch(1,[x-a,y+h,z+b],[x+a,y+h,z+b],[x+a,y+h,z-b],[x-a,y+h,z-b],0,0,1,1,tint);
  }
  function jar(x,y,z,k,turn=0){
    const n=low?12:24;
    const rows=[[0,.164,406],[.043,.179,392],[.072,.162,378],[.187,.231,331],
      [.291,.282,286],[.444,.322,214],[.559,.311,159],[.653,.26,116],
      [.747,.174,75],[.796,.153,57],[.863,.164,28],[.875,.183,26],[.916,.185,8]];
    for(let i=0;i<n;i++){
      const a=i*tau/n+turn,c=(i+1)*tau/n+turn;
      for(let j=1;j<rows.length;j++){
        const p=(a,row)=>[x+sin(a)*row[1]*k,y+row[0]*k,z+cos(a)*row[1]*k];
        const l=rows[j-1],r=rows[j];
        const phase=i*tau/n+PI/n;
        const radius=(r[1]+l[1])*.5/.322;
        const angle=t=>.5+radius*.387*sin(t);
        const u1=angle(phase-PI/n),u2=angle(phase+PI/n);
        patch(2,p(a,l),p(c,l),p(c,r),p(a,r),u1,1-l[2]/418,u2-u1,(l[2]-r[2])/418);
      }
    }
    wood.turn(x,y+.915*k,z,.148*k,.146*k,.004*k,0x371a18,n);
    metal.turn(x,y+.648*k,z,.27*k,.251*k,.012*k,gold,n);
    for(const s of sides){
      const handle=[];
      for(let i=0;i<=8;i++){
        const a=i*PI/8;
        const w=s*(.164+.164*sin(a))*k;
        handle.push([x+w*cos(turn),y+(.716+.137*cos(a))*k,z-w*sin(turn)]);
      }
      tube(wood,handle,.031*k,0xe18456,5);
    }
  }
  function hanging(x,y,z,w,h,teal,side=false){
    const n=low?5:11;
    const point=(u,t)=>{
      const q=(u-.5)*w;
      const fold=(.021+.039*t)*sin(15*u+1.3*t)+.052*sin(PI*t);
      const sag=.075*(1-abs(2*u-1))*t;
      return [x+(side?fold:q),y-h*t-sag,z+(side?q:fold)];
    };
    for(let i=0;i<n;i++)for(let j=0;j<3;j++){
      const u=i/n,v=(i+1)/n,t=j/3,r=(j+1)/3;
      patch(teal?5:4,point(u,r),point(v,r),point(v,t),point(u,t),u,1-r,v-u,r-t);
    }
  }
  function rope(x,y,z,r,h){
    const n=low?8:14;
    for(let i=0;i<n;i++){
      const p=(j,t)=>[x+r*sin(j*tau/n),y+t*h,z+r*cos(j*tau/n)];
      patch(6,p(i,0),p(i+1,0),p(i+1,1),p(i,1),(i%4)/4,0,.25,1);
    }
  }
  const lamps=[];
  function lantern(x,y,z,k=1){
    const w=.22*k,h=.64*k;
    for(let i=0;i<4;i++){
      const vert=(j,t)=>{
        const a=j*PI/2-PI/4,r=w*(1.24+t*.23);
        return [x+sin(a)*r,y+t*h,z+cos(a)*r];
      };
      patch(3,vert(i,0),vert(i+1,0),vert(i+1,1),vert(i,1),0,.035,1,.899);
    }
    metal.turn(x,y+h-.035*k,z,.369*k,.124*k,.171*k,bronze,8);
    metal.turn(x,y+h+.122*k,z,.128*k,.084*k,.074*k,gold,8);
    metal.turn(x,y-.035*k,z,.213*k,.31*k,.089*k,bronze,8);
    lamps.push({x,y:y+h*.52,z,k});
  }
  function finish(){
    if(lamps.length&&!low){
      const m=new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
        vertexShader:`
          varying vec2 v;
          void main(){
            v=uv-.5;
            vec4 lamp=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
            lamp.xy+=v*instanceMatrix[0].x;
            lamp.z+=.29;
            gl_Position=projectionMatrix*lamp;
          }`,
        fragmentShader:`
          varying vec2 v;
          void main(){
            float r=dot(v,v);
            float glow=(.33*exp(-r*19.)+.37*exp(-r*128.))*(1.-smoothstep(.16,.25,r));
            gl_FragColor=vec4(1.,.49,.13,glow);
          }`
      });
      const halos=new T.InstancedMesh(new T.PlaneGeometry(),m,lamps.length);
      const matrix=new T.Matrix4();
      lamps.forEach(({x,y,z,k},i)=>halos.setMatrixAt(i,matrix.makeScale(2.9*k,1,1).setPosition(x,y,z)));
      halos.renderOrder=2;
      root.add(halos);
    }
    return b.finish(root,true);
  }
  return {crate,jar,hanging,patch,lantern,lamps,rope,finish,moor:b.moor};
}

// Apply the same small pitch, roll and vertical heave to each vessel's
// tessellated hull, ropes and sails. The quay shares materials but stays put.
export function swell(root,clock){
  const seen=new Set();
  for(const o of root.children){
    if(!o.geometry?.attributes.mooring||seen.has(o.material))continue;
    const mat=o.material;
    seen.add(mat);
    const key=mat.customProgramCacheKey(),prepare=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>key+'-swell';
    mat.onBeforeCompile=function(shader,renderer){
      prepare.call(this,shader,renderer);
      shader.uniforms.swellClock=clock;
      shader.vertexShader='attribute vec2 mooring; uniform float swellClock;\n'+
        shader.vertexShader.replace('#include <project_vertex>',`
          if(dot(mooring,mooring)>0.){
            float swell=swellClock*1.21+dot(mooring,vec2(.47,.31));
            vec2 tilt=vec2(.011*sin(swell*.83),.013*cos(swell));
            transformed.xz+=tilt*position.y;
            transformed.y+=.142*sin(swell)-dot(position.xz-mooring,tilt);
          }
          #include <project_vertex>
        `);
    };
  }
}

// Local polyline for curved cables, rails, spars and loops, batched once
// with the existing scenery. Transport the frame to avoid twists at corners.
function tube(b,points,r,tint,n=5){
  let axis=new T.Vector3(0,0,1),last=null;
  for(let j=0;j<points.length;j++){
    const here=new T.Vector3(...points[j]);
    const tangent=new T.Vector3(...points[min(points.length-1,j+1)])
      .sub(new T.Vector3(...points[max(0,j-1)])).normalize();
    if(abs(tangent.dot(axis))>.97)axis=new T.Vector3(1,0,0);
    const across=axis.clone().cross(tangent).normalize();
    axis=tangent.clone().cross(across).normalize();
    const row=[];
    for(let i=0;i<=n;i++){
      const a=i*tau/n;
      const pt=here.clone().addScaledVector(across,r*sin(a)).addScaledVector(axis,r*cos(a));
      row.push(pt.toArray());
      if(i&&last)b.face(last[i-1],row[i-1],row[i],last[i],tint,.85,.17,0,i*.17);
    }
    last=row;
  }
}

// The two seaward boundaries follow the same square collision limit as
// the other maps. Keep posts outboard of the player's walkable area.
export function harbor({root,edge,batch,metal,wood,distant,flags,props,low,cursed}){
  const sails=paintedBatch('sailcloth',batch,low);
  const hemp=0xd7af75,tar=0x392524;
  const wire=(points,r=.041,tint=tar)=>tube(distant,points,r,tint,4);
  function ship(x,z,scale,yaw){
    const ends=[distant,metal,props,flags,sails].map(b=>b.moor(x,z));
    const c=cos(yaw),s=sin(yaw);
    const point=(u,v,t)=>[x+scale*(u*c-t*s),scale*v-.48,z+scale*(t*c+u*s)];
    const beam=(a,b,r,tint)=>tube(distant,[point(...a),point(...b)],r*scale,tint,6);
    const line=(a,b,r=.031,dip=.34)=>wire(Array.from({length:7},(_,j)=>{
      const f=j/6;
      return point(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f-dip*sin(f*PI),a[2]+(b[2]-a[2])*f);
    }),r*scale);
    for(const side of sides){
      const hull=(u,t,lift=0)=>{
        const up=abs(u/7);
        const w=2.22*(1-.996*up**2.68)*(.68+.32*t);
        return point(u,-.46+2.34*t+(u<0?1.03:1.51)*up**3*t+lift,side*w);
      };
      const rail=[],stripe=[];
      for(let i=-7;i<7;i++){
        const a=hull(i,0),b=hull(i+1,0),d=hull(i,.43),e=hull(i+1,.43);
        const g=hull(i,1),f=hull(i+1,1);
        distant.face(a,b,e,d,i%2?0x522732:0x642e28);
        if(i===3||i===4){
          props.patch(7,d,e,f,g,(i-3)*.5,0,.5,1);
        }else{
          props.patch(1,d,e,f,g,0,0,1,1,i%2?0xdd9688:0xe6927c);
        }
        rail.push(hull(i,1,.055));
        stripe.push(d);
        if(i===6){rail.push(hull(7,1,.055));stripe.push(hull(7,.43));}
        if(i>=-5&&i<=5){
          const tip=hull(i,1,.46),r=hull(i,1);
          tube(distant,[r,tip],.062*scale,0x8e4b32);
          tube(distant,[tip,hull(i+1,1,.46)],.058*scale,0xb4753f);
          if(!low){
            const slat=hull(i+.1,.57),end=point(i+1.42,.12,side*3.34);
            tube(distant,[slat,end],.066*scale,0x8d5334);
            tube(distant,[end,point(i+1.74,.01,side*3.61)],.093*scale,0x5b3034);
          }
        }
      }
      tube(distant,rail,.139*scale,gold,6);
      tube(distant,rail.map(([x,y,z])=>[x,y-.26*scale,z]),.053*scale,0xf19847,5);
      tube(distant,stripe,.077*scale,bronze);
      line([0,1.36,side*1.93],[0,3.89,0],.045,.04);
      line([side*6.9,3.5,0],[0,12.43,0],.047);
      line([0,12.53,0],[side*4.63,10.32,side*.35]);
      line([side*4.62,10.32,side*.35],[side*5.71,2.84,side*.85]);
      line([side*4.225+.55,3.935+side*.275,side*.345+.64-.13],[side*5.87,2.19,side*.65],.043,.21);
      const lip=Array.from({length:14},(_,i)=>{
        const a=PI*1.47*i/13;
        return point(side*(6.65+.612*sin(a)),(side>0?3.2:2.84)+.834*(1-cos(a)),0);
      });
      tube(distant,lip,.181*scale,0xb16c34,7);
      tube(metal,lip.map(([x,y,z])=>[x,y+.093,z]),.105*scale,gold,6);
    }
    beam([0,0,0],[0,12.64,0],.18,0x5a3029);
    beam([-5,10.1,-.38],[5,10.64,.38],.129,0x633429);
    for(let i=0;i<6;i++){
      const y=3.02+i*1.42;
      beam([0,y,0],[0,y+.151,0],.207,0xd1aa6d);
    }
    flags.face(point(0,12.62,0),point(-2.23,12.45,.06),point(-3,11.64,.57),point(0,11.49,0),0xad1a25,2,.6);
    const curve=(i,j)=>{
      const u=i-.5,w=1-j;
      return point(u*(9.42-w*.97)+.55*w,10.37-6.41*w+u*.55+(.187*sin(PI*i)+.13*sin(5*PI*i))*w,
        u*.69+.18+sin(w*PI)*1.9+.46*w+.13*cos(5*PI*i));
    };
    const nx=low?10:20,ny=low?6:12;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=i/nx,b=(i+1)/nx,c=j/ny,d=(j+1)/ny;
      sails.face(curve(a,c),curve(b,c),curve(b,d),curve(a,d),white,b-a,d-c,a,c);
    }
    if(!low){
      for(let i=0;i<=7;i++)line([0,11.3,0],[(i/7-.5)*9.18,10.4,.35],.017,.11);
    }
    for(const end of ends)end();
  }
  ship(-2,-edge-8,1.93,-.155);
  ship(edge+9,-16,1.76,1.36);
  ship(edge+13,14,1.22,1.77);
  ship(23,-edge-30,1.29,.53);
  ship(-28,-edge-23,.93,-.36);
  sails.finish(root,false);

  // Rails sag under their own weight. Taper the piles above and below
  // each rope coil, and hang the glass off a short cantilever.
  for(const east of [false,true]){
    const p=(u,y,v=0)=>east?[edge+.42+v,y,u]:[u,y,-edge-.42-v];
    const count=16,len=edge*2/count;
    for(let i=0;i<=count;i++){
      const pos=i*len-edge;
      const [x,,z]=p(pos,0);
      const beacon=i%4===2;
      const h=beacon?3.96:1.13+.134*sin(i*3);
      wood.turn(x,-1.3,z,.219,.189,h+1.3,0xb88156,10);
      metal.turn(x,h-.146,z,.201,.203,.104,bronze,10);
      props.rope(x,.57,z,.232,.31);
      if(i<count){
        const cable=Array.from({length:9},(_,k)=>p(pos+len*k/8,.78-.32*sin(k*PI/8),0));
        tube(wood,cable,.055,hemp,5);
        const a=p(pos+len/2,-.53);
        wood.box(a[0],-.68,a[2],east?.91:len,.69,east?len:.91,0x82432a);
      }
      if(beacon){
        const a=p(pos-1.5,3.71),b=p(pos+.33,3.71);
        tube(wood,[a,b],.102,0xb7865a,7);
        tube(wood,[p(pos,2.91),p(pos-.69,3.69)],.08,0xac7044,6);
        const [lx,,lz]=p(pos-1.33,0);
        props.rope(x,3.55,z,.237,.304);
        props.rope(x,2.82,z,.207,.137);
        metal.turn(lx,3.27,lz,.033,.033,.47,0x543b2c,6);
        props.lantern(lx,2.42,lz,1.07);
        const [bx,,bz]=p(pos+.48,0,-.025);
        props.hanging(bx,3.37,bz,.71,1.43,i%8===2,east);
        tube(wood,[p(pos,3.41),p(pos+.93,3.41)],.043,0x725442,6);
      }else if(i%4===0){
        props.lantern(x,h,z,.74);
      }
    }
  }
  return t=>sails.wind.value=t;
}
