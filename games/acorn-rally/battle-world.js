(function(root){
  'use strict';
  const B=root.AcornBattle,{Mesh,matrix}=root.AcornWorld;
  const TAU=Math.PI*2, sin=Math.sin,cos=Math.cos, gold='#ffc95a', cream='#ffe0a0', brick='#b56843';
  const at=(angle,r,y,w=0)=>[sin(angle)*r+cos(angle)*w,y,cos(angle)*r-sin(angle)*w];
  const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
  const up=[0,1,0];
  function annulus(m,x,y,z,r,width,color,n=48,mat=0){
    const p=(i,d)=>[x+d*sin(i*TAU/n),y,z+d*cos(i*TAU/n)];
    for(let i=0;i<n;i++)m.quad(p(i,r),p(i+1,r),p(i+1,r-width),p(i,r-width),color,mat,up);
  }
  function sector(m,a,b,r,s,y,h,color,mat=0){
    m.quad(at(a,r,y),at(a,r,h),at(b,r,h),at(b,r,y),color,mat);
    m.quad(at(a,r,h),at(a,s,h),at(b,s,h),at(b,r,h),color,mat,up);
  }

  // Two orders of sandstone arches. Individual wedge stones frame dark recessed bays.
  function arcade(m,a,d,r,y,height,accent){
    const w=r*Math.tan(d*.5),p=(x,h,z=0)=>at(a,r+z,y+h,x),span=w*.71,base=height-span-1;
    m.quad(p(-w,0,.48),p(-w,height,.48),p(w,height,.48),p(w,0,.48),'#462838');
    for(const side of [-1,1]){
      const x=side*span,X=side*w;
      m.quad(p(x,0),p(X,0),p(X,base),p(x,base),'#cf9160',-4);
      m.quad(p(x,0),p(x,base),p(x,base,.48),p(x,0,.48),brick,-4);
    }
    for(let j=0;j<12;j++){
      const q=(k,R)=>p(cos(k*Math.PI/12)*R,base+sin(k*Math.PI/12)*R,-.1);
      const cap=k=>p(cos(k*Math.PI/12)*(span+.49),height);
      m.quad(q(j,span),q(j+1,span),q(j+1,span+.49),q(j,span+.49),j%2?'#ecbb80':cream);
      m.quad(q(j,span+.49),q(j+1,span+.49),cap(j+1),cap(j),'#c7875c',-4);
    }
    const pillar=(lo,hi,u,v,color)=>m.ring(p(-w,lo,-.2),p(-w,hi,-.2),u,v,color,10,-4);
    pillar(0,.45,.93,.93,cream);pillar(.45,height-.7,.68,.53,'#e7ae73');
    pillar(height-.7,height-.24,.57,.98,cream);pillar(height-.24,height,.99,.99,brick);
    sector(m,a-d/2,a+d/2,r-.98,r+2,y+height,y+height+.5,cream);
    if(!accent)return;
    const cloth=(x,h)=>p(x-w,h,-1.23);
    m.quad(cloth(-1,height),cloth(1,height),cloth(1,1.9),cloth(-1,1.9),accent);
    m.tri(cloth(-1,1.9),cloth(1,1.9),cloth(0,.95),accent);
    m.quad(cloth(0,5.6),cloth(.61,4.4),cloth(0,3.2),cloth(-.61,4.4),gold,5);
    m.quad(cloth(-1,2.4),cloth(1,2.4),cloth(1,2.16),cloth(-1,2.16),gold);
  }
  function terraces(m){
    const R=B.radius,N=48,d=TAU/N;
    let seed=127;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const jerseys=['#c93e42','#ffba43','#157785','#fff4ca','#953964','#4266b1','#fd7953'];
    const fur=['#965032','#d58a53','#a59d9b','#ffe7c1','#573a31'];
    const choose=palette=>palette[Math.floor(rand()*palette.length)];
    for(let i=0;i<N;i++){
      const a=d*i,b=a+d,team=jerseys[(i>>2)%3];
      for(let j=0;j<5;j++)sector(m,a,b,R,R+1,j*.64,(j+1)*.64,j%2?'#db9c66':'#e3af7e',-4);
      sector(m,a,b,R-.08,R+1,3.2,3.55,cream,-4);
      const p=(x,y)=>at(a+d/2,R-.23,y,x);
      if(i%2===0){
        m.quad(p(-1.21,3.52),p(1.21,3.52),p(1.21,1),p(-1.21,1),team,-4);
        m.tri(p(-1.21,1),p(1.21,1),p(0,.37),team,-4);
        m.quad(...[[0,3],[.63,2],[0,1],[-.63,2]].map(([x,y])=>at(a+d/2,R-.25,y,x)),gold,-4);
      }
      for(let row=0;row<8;row++){
        const r=R+1+row*1.26,h=3.5+row*.91;
        sector(m,a,b,r,r+1.28,h-.91,h,'#955039',-4);
        for(let j=0;j<8;j++){
          if((i%4===0&&j<2)||rand()<.07)continue;
          const angle=a+d*(j+.48+rand()*.13)/8,height=.78+.48*rand(),shirt=rand()<.38?team:choose(jerseys),head=choose(fur);
          // Each fan has a shared phase encoded as a negative material number.
          const phase=-10-rand()*6-angle*2;
          const q=(x,y,z=0)=>at(angle,r+.43+z,h+y*height,x);
          const quad=(points,color)=>m.quad(...points.map(v=>q(...v)),color,phase);
          quad([[-.25,-.22],[.25,-.22],[.34,.61],[-.34,.61]],shirt);
          quad([[-.22,.58],[.22,.58],[.25,1.02],[-.25,1.02]],head);
          for(const side of [-1,1]){
            m.tri(q(.1*side,.99),q(.25*side,.99),q(.26*side,1.2),head,phase);
            const lift=rand()<.45?1.02:.37;
            quad([[.21*side,.45],[.22*side,.6],[.53*side,lift+.08],[.45*side,lift-.08]],shirt);
            m.tri(q(.45*side,lift),q(.58*side,lift),q(.49*side,lift+.17),head,phase);
          }
        }
      }
      const r=R+12;
      arcade(m,a,d,r,10,8,i%2?null:team);
      arcade(m,a,d,r+.4,18.5,7,null);
      if(i%2===0){
        m.ring(at(a,r,26),at(a,r,31),.08,.055,gold,5);
        for(let j=0;j<6;j++){
          const flag=(k,top)=>at(a,r,30.8-(top?0:2.25-.17*k),k*.72);
          m.quad(flag(j,true),flag(j+1,true),flag(j+1,false),flag(j,false),j===1?gold:team,-30);
        }
      }
    }
  }
  function deck(m,o){
    const {halfLength:L,halfWidth:W,ramp,height:H}=o,F=L-ramp;
    const p=(u,v,h)=>o.axis==='x'?[o.x+u,h,o.z+v]:[o.x+v,h,o.z+u];
    const top=u=>H*Math.min(1,(L-Math.abs(u))/ramp);
    const q=(u,v,h=.018)=>p(u,v,top(u)+h);
    for(const [a,b] of [[-L,-F],[-F,F],[F,L]]){
      const normal=o.axis==='x'?[-(top(b)-top(a))/(b-a),1,0]:[0,1,-(top(b)-top(a))/(b-a)];
      m.quad(q(a,-W),q(b,-W),q(b,W),q(a,W),'#cc8652',-4,normal);
      for(const side of [-1,1]){
        const w=W*side;
        m.quad(p(a,w,0),p(b,w,0),q(b,w),q(a,w),'#ad5a39',-4);
        m.quad(q(a,w,.04),q(b,w,.04),q(b,w-side*.48,.04),q(a,w-side*.48,.04),cream,-4,normal);
        m.quad(q(a,w+side*.012,-.18),q(b,w+side*.012,-.18),q(b,w+side*.012,-.45),q(a,w+side*.012,-.45),gold,-4);
      }
    }
    for(const dir of [-1,1])for(let j=0;j<3;j++)for(const side of [-1,1]){
      const u=dir*(L-ramp*(.26+j*.23)),v=side*W*.56;
      m.quad(q(u,v,.055),q(u-dir*1.37,0,.055),q(u-dir*2.02,0,.055),q(u-dir*.65,v,.055),cream,-4);
    }
  }
  function floor(m){
    for(let i=0;i<128;i++)m.tri([0,0,0],at(TAU*i/128,B.radius+1,0),at(TAU*(i+1)/128,B.radius+1,0),'#e4ae69',-1,up);
    for(const o of B.platforms)deck(m,o);
    for(const {x,z,r} of B.obstacles){
      // Stepped, banded drums stay inside their collision radius.
      const tier=(a,b,s,t,color)=>m.ring([x,a,z],[x,b,z],s*r,t*r,color,18,-4);
      tier(0,.42,1,1,'#814431');tier(.42,.81,1,.91,cream);tier(.81,4.33,.9,.84,'#d89162');
      tier(1.24,1.41,.91,.91,gold);tier(1.41,2.18,.91,.9,'#8f273d');tier(2.18,2.34,.9,.9,gold);
      tier(4.33,4.74,.86,1,cream);tier(4.74,5,1,1,'#d89560');
      for(let j=0;j<14;j++){
        const a=TAU*j/14,v=(d,y)=>[x+sin(a)*r*d,y,z+cos(a)*r*d];
        m.ring(v(.86,2.38),v(.83,4.31),.10,.10,cream,6,-4);
      }
      annulus(m,x,.012,z,r+.54,.65,'#ac784b',32,-4);
    }
  }

  // A tapered latitude mesh with continuous normals gives the latex its moving
  // highlight, even in a small split-screen viewport. The knot sits at the origin.
  function balloon(color){
    const m=new Mesh(),c=rgb(color),N=20,H=14;
    const point=(i,j)=>{
      const a=i*TAU/N,t=Math.PI*(j/H-.5),v=sin(t),u=cos(t),r=.49*u*(1+.19*v);
      const dy=.62*u,dr=.49*(.19*u*u-v*(1+.19*v)),len=Math.hypot(dy,dr);
      return [sin(a)*r,.675+.62*v,cos(a)*r,sin(a)*dy/len,-dr/len,cos(a)*dy/len,...c,-2];
    };
    for(let j=0;j<H;j++)for(let i=0;i<N;i++){
      const a=point(i,j),b=point(i+1,j),d=point(i,j+1),e=point(i+1,j+1);
      m.data.push(...a,...b,...e,...a,...e,...d);
    }
    m.ring([0,-.07,0],[0,.11,0],.084,.032,color,9);
    return m;
  }
  function acorn(){
    const m=new Mesh();
    m.blob(0,0,0,.43,.53,.43,gold,10,7);
    m.blob(0,.25,0,.48,.22,.48,'#984830',10);
    m.ring([0,.38,0],[.13,.64,0],.087,.058,'#69422c',6);
    m.tri([0,.53,0],[.43,.75,0],[.31,.47,0],'#77c64c');
    return m;
  }
  function cord(a,b){
    // Shear a vertical unit cylinder to connect the bumper and the moving knot.
    const m=matrix(...a);m[4]=b[0]-a[0];m[5]=b[1]-a[1];m[6]=b[2]-a[2];return m;
  }
  class Arena {
    constructor(){
      this.palette={mist:'#ffd9aa',sky:'#65b5df'};
      this.vertexUniforms='uniform highp float clock;';
      this.vertexEffect=`
        if(m < -29.){
          world.xz+=vec2(.21,.25)*sin(clock*3.+wp.x*.86+wp.z*.64);
          world.y+=.13*sin(clock*4.+wp.z);
        }else if(m < -9.){
          float cheer=max(0.,sin(clock*2.2+atan(wp.x,wp.z)*4.));
          world.y+=.11*sin(clock*4.+m*7.)+.52*pow(cheer,5.);
        }
      `;
      this.fragmentEffect=`
        if(mat < -.5){
          vec3 result=tint;
          // When the chase camera crosses the perimeter, cut a window through
          // the spectators and masonry, keeping the ground beneath the kart.
          if(mat < -2.5 && wp.y > driverPoint.y-.76 && depth < 15.){
            vec3 ray=driverPoint-eye,delta=wp-eye;
            float t=dot(delta,ray)/dot(ray,ray);
            if(t>0.&&t<.97&&length(delta-ray*t)<mix(6.,2.3,t))discard;
          }
          if(mat > -1.5){
            vec2 p=wp.xz;
            result*=1.+1.24*paint(2.,p*.16);
            float grit=noise(p*14.),r=length(p);
            float ripple=sin(p.x*5.+p.y*2.+noise(p*.4)*5.);
            result*=.78+.22*noise(p*.18)+.12*grit+.035*ripple;
            float edge=abs(r-10.)-.28;
            edge=min(edge,abs(r-11.)-.1);
            edge=min(edge,abs(r-57.)-.23);
            edge=min(edge,abs(r-58.)-.1);
            float star=3.8+3.*pow(abs(cos(atan(p.x,p.y+.0001)*4.)),8.);
            edge=min(edge,abs(r-star)-.21);
            result=mix(result,vec3(1.,.87,.59),.78*(1.-smoothstep(-.04,.06,edge+.09*grit)));
            result*=1.-.19*smoothstep(60.,64.,r);
          }else if(mat > -2.5){
            vec3 v=normalize(eye-wp);
            float rim=pow(1.-max(0.,dot(norm,v)),2.4);
            vec3 reflection=reflect(-v,norm);
            float gloss=pow(max(0.,dot(reflection,sun)),42.);
            float glint=pow(max(0.,dot(reflection,normalize(vec3(.4,.8,.36)))),95.);
            result=tint*(.56+.45*max(dot(norm,sun),0.)+.14*norm.y);
            result+=tint*.38*rim+vec3(.23,.16,.14)*rim+vec3(gloss+.85*glint);
            result+=vec3(.08,.10,.14)*smoothstep(.45,.7,reflection.y);
          }else if(mat > -4.5){
            result*=1.+1.1*rockPaint(1.,wp*.19,norm);
            result*=.76+.23*abs(dot(norm,sun))+.1*noise((wp.xz+wp.y)*3.);
          }
          gl_FragColor=vec4(mix(result,fog,1.-exp(-depth*depth*.000011)),alpha);return;
        }
      `;
    }
    build(bake){
      this.bake=bake;this.colors=new Map();
      const arena=new Mesh();floor(arena);terraces(arena);
      this.arena=bake(arena);this.nut=bake(acorn());
      const mesh=fn=>{const m=new Mesh();fn(m);return bake(m);};
      this.string=mesh(m=>m.ring([0,0,0],[0,1,0],.018,.012,cream,5));
      this.pad=mesh(m=>{
        annulus(m,0,.045,0,1.55,.19,'#38f5e2',28,5);
        annulus(m,0,.048,0,1.27,.055,cream,28,5);
      });
      this.halo=mesh(m=>annulus(m,0,0,0,1.36,.1,gold,28,5));
      this.shadow=mesh(m=>annulus(m,0,0,0,1,1,'#4a2419',20));
      this.spark=mesh(m=>m.blob(0,0,0,.075,.16,.075,cream,5,5));
    }
    color(key){
      if(!this.colors.has(key)){
        const chip=new Mesh();
        chip.box(0,0,0,.14,.23,.025,0,key,5);
        this.colors.set(key,{balloon:this.bake(balloon(key)),chip:this.bake(chip)});
      }
      return this.colors.get(key);
    }
    camera(r,back,rect){
      const yaw=r.yaw+(back?Math.PI:0),x=sin(yaw),z=cos(yaw),dist=rect.w<rect.h?10.6:9;
      return {angle:yaw,eye:[r.x-dist*x,r.y+6.1,r.z-dist*z],target:[r.x+4*x,r.y+1.5,r.z+4*z]};
    }
    draw(world,draw,st,driver,eye,dt,split){
      const t=st.time,gl=world.gl;
      // Bake new colors before the first draw, so no active vertex bindings change.
      for(const r of st.racers)this.color(r.color);
      draw(this.arena,world.id);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      gl.uniform1f(world.un.alpha,.32);
      for(const r of st.racers)if(r.balloons){
        const ground=B.ground(r.x,r.z),m=matrix(r.x,ground+.066,r.z,r.yaw,1.13,0,-r.pitch);
        for(let j=8;j<11;j++)m[j]*=1.23;
        draw(this.shadow,m);
      }
      gl.uniform1f(world.un.alpha,1);gl.depthMask(true);gl.disable(gl.BLEND);
      for(const p of st.pickups)if(!p.cooldown){
        draw(this.pad,matrix(p.x,p.y,p.z));
        draw(this.nut,matrix(p.x,p.y+1.22+.16*sin(3*t+p.z),p.z,2*t+p.x,1.45,.17));
      }
      for(const s of st.shots){
        draw(this.nut,matrix(s.x,s.y,s.z,s.yaw,1.08,t*10,1.55));
        for(let i=1;i<=4;i++)draw(this.spark,matrix(s.x-i*.36*sin(s.yaw),s.y,s.z-i*.36*cos(s.yaw),s.yaw,1.6-i*.29,0,1.57));
      }
      const nearBalloons=[];
      for(const r of st.racers){
        if(!r.balloons)continue;
        const dist=Math.hypot(eye[0]-r.x,eye[2]-r.z);
        const kart=(r!==driver&&(split||dist>16)?world.kartLOD:world.karts)[r.driverIndex];
        if(kart.skin){
          const rig=root.AcornRig,model=root.AcornKartModels[r.driverIndex];
          gl.uniform1f(world.un.wheelExposure,rig.exposure(model,r.v,dt));
          gl.uniformMatrix4fv(world.un['bones[0]'],false,rig.pose(model,rig.motion(r)));
        }
        draw(kart,matrix(r.x,r.y+.046,r.z,r.yaw,1,0,-r.pitch));
        if(r.invulnerable>0)draw(this.halo,matrix(r.x,r.y+.38+.16*sin(t*14),r.z,r.yaw,1,0,-r.pitch));
        const local=(x,y,z)=>[r.x+x*cos(r.yaw)+z*sin(r.yaw),r.y+y,r.z-x*sin(r.yaw)+z*cos(r.yaw)];
        for(let i=0;i<r.balloons;i++){
          const side=i-(r.balloons-1)/2,phase=3*t+r.seat*2+i*.8;
          const anchor=local(side*.57,.72-.72*sin(r.pitch),-.72);
          const knot=local(side*1.16+.12*sin(phase)-r.steer*.16,2.42+.38*(1-Math.abs(side))+.09*cos(phase),-1.07-.022*r.v+.12*sin(phase*.7));
          draw(this.string,cord(anchor,knot));
          const mesh=this.color(r.color).balloon,pose=matrix(...knot,r.yaw,1,-.13*side+.07*sin(phase),-.013*r.v);
          // Keep opponents visible through the balloons nearest the chase camera.
          if(r===driver)nearBalloons.push([mesh,pose]);else draw(mesh,pose);
        }
      }
      for(const p of st.pops){
        const u=p.age/.7;
        if(u>=1)continue;
        for(let i=0;i<24;i++){
          const a=i*2.4,d=(1-(1-u)**3)*(1+i%5*.55);
          draw(i%3?this.color(p.color).chip:this.spark,matrix(p.x+d*sin(a),p.y+u*(2+i%7)-6*u*u,p.z+d*cos(a),a+t*7,1.4*(1-u),a+u*8,u*9));
        }
      }
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(world.un.alpha,.58);
      for(const [mesh,pose] of nearBalloons)draw(mesh,pose);
      gl.uniform1f(world.un.alpha,1);gl.disable(gl.BLEND);
    }
  }
  class World extends root.AcornWorld.World {
    constructor(canvas,course,textures){super(canvas,course,textures,new Arena());}
    render(st,seat,...args){super.render(st,B.spectator(st,seat),...args);}
  }
  root.AcornBattleWorld={World};
})(window);

