(function(root){
  'use strict';
  const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const palette={sky:'#459ae1',mist:'#c7e6ff',soil:'#edf6ff',edge:'#6674bb',land:'#aacff5',wood:'#875637',accent:'#ffc767',leaf:['#fff8eb','#eceaff','#b6cef9'],water:'#72d5ff'};
  const files={day:'art/cloud-day.webp',night:'art/cloud-night.webp',road:'art/road-23.webp'};
  const source=key=>root.AcornFileTextures?.[files[key]]||files[key];
  function night(u){u-=Math.floor(u);return smooth(.43,.55,u)*(1-smooth(.91,.99,u));}
  const fog=t=>[.83-.69*t,.91-.74*t,1-.61*t];
  // Angular coordinates keep the curtains on the horizon when steering.
  // Two drifting folds each have a luminous lower hem and fine vertical rays.
  const skyShader=`precision highp float;
    varying vec2 uv;
    uniform sampler2D daySky,nightSky;
    uniform float dir,aspect,pitch,clock,night;
    float hash(vec2 p){return fract(sin(dot(p,vec2(39.34,17.71)))*41371.13);}
    float silk(float x){float i=floor(x),u=fract(x);return mix(hash(vec2(i,1.)),hash(vec2(i+1.,1.)),u*u*(3.-2.*u));}
    vec3 curtain(float x,float y,float offset){
      float t=clock*.27+offset*3.;
      float fold=x*5.+1.3*sin(3.*x+t*.64)+t*.31;
      float edge=.16+offset+.098*sin(fold)+.042*sin(2.6*fold+t*.31)+.017*sin(5.*fold-t*.5);
      float d=y-edge;
      float thread=x*82.+6.*sin(fold-t*.72)+d*14.;
      float rays=.35+.42*silk(thread)+.23*silk(thread*3.6);
      float fade=exp(-max(0.,d)*(8.+2.*sin(fold)))*smoothstep(-.045,.018,d);
      float glow=exp(-abs(d)*17.);
      vec3 base=mix(vec3(.03,1.,.51),vec3(.04,.79,1.),.5+.5*sin(fold*.63+t*.4));
      return (.24*glow*base+rays*fade*mix(base,vec3(.66,.15,1.),smoothstep(.005,.22,d)))*(.67+.29*sin(x*4.-t));
    }
    void main(){
      vec2 screen=(uv-.5)*vec2(aspect,1.)*1.06;
      float x=dir-atan(screen.x),y=atan(screen.y,length(vec2(1.,screen.x)))+pitch;
      // Pan within the painting without a mirrored seam across the view.
      float u=.5+.21*sin(dir-.9)-.18*atan(screen.x);
      // Leave room for the painted sky even on the steepest launches.
      float v=.53-(y-pitch)*.75-.25*pitch;
      if(v>.79)v=.997-.207*exp((.79-v)/.207);
      vec3 day=texture2D(daySky,vec2(u,v)).rgb;
      vec3 dark=texture2D(nightSky,vec2(u,v)).rgb;
      day=mix(vec3(.05,.39,.9),day,smoothstep(.0,.08,v));
      dark=mix(vec3(.035,.04,.18),dark,smoothstep(.0,.08,v));
      if(night>.001){
        vec2 field=vec2(x,y)*105.;
        float seed=hash(floor(field));
        float star=(1.-smoothstep(.0,.15,length(fract(field)-.5)))*step(.955,seed);
        dark+=vec3(.95,.97,1.)*star*(.65+.34*sin(clock*1.7+seed*920.))*smoothstep(.0,.18,y);
        dark+=curtain(x,y,0.)+.62*curtain(x+2.1,y,.12);
      }
      float dusk=4.*night*(1.-night);
      vec3 sky=mix(day,dark,night)+vec3(.24,.055,.012)*dusk*exp(-abs(y)*4.);
      gl_FragColor=vec4(sky,1.);
    }`;
  // The cloud mesh carries smooth ellipsoid normals. Painted wisps stay
  // anchored to the road while the outer vapor drifts very slowly.
  const surfaceShader=`
    // Indigo launch fabric and landing panels pick up the cloud pattern.
    if(encodedMaterial>54.5&&encodedMaterial<55.5){
      vec2 p=wp.xz+vec2(.31,-.27)*wp.y;
      float dye=texture2D(mythosAlbedo,p*.082).r;
      float grain=noise(p*9.);
      vec3 cloth=col*(.55+.48*dye+.13*grain);
      cloth+=vec3(.20,.38,.51)*smoothstep(.84,1.,dye);
      cloth*=mix(vec3(1.),vec3(.73,.86,1.),night);
      gl_FragColor=vec4(mix(cloth,fog,1.-exp(-depth*depth*.000025)),alpha);return;
    }
    if(mat< -0.5){
      bool road=mat> -1.5;
      vec2 p=road?wp.xz*.072:vec2(wp.x+.51*wp.z,wp.y+.43*wp.z)*.029;
      if(!road)p+=vec2(clock*.002,clock*.001);
      vec3 cloud=texture2D(mythosAlbedo,p).rgb;
      float grain=dot(cloud,vec3(.3,.55,.15));
      float variation=noise(wp.xz*.24+wp.y*.23);
      float sunlit=road?.68:.49+.46*dot(norm,normalize(vec3(-.38,.83,.42)));
      float brightness=clamp(sunlit+.78*(grain-.77)+.18*(variation-.5),0.,1.);
      vec3 day=mix(vec3(.47,.61,.86),vec3(1.,.985,.95),smoothstep(.02,.84,brightness));
      vec3 nocturne=mix(vec3(.115,.12,.34),vec3(.59,.76,.98),brightness);
      float wave=.5+.5*sin(wp.x*.055+wp.z*.035+clock*.33);
      nocturne+=mix(vec3(.14,.01,.15),vec3(.0,.14,.06),wave)*(.4+.6*brightness);
      if(road){
        day=mix(day,cloud,.33);
        nocturne+=vec3(.04,.052,.085);
      }else{
        float facing=abs(dot(normalize(eye-wp),norm));
        float vapor=texture2D(mythosAlbedo,wp.zy*.097+wp.x*.026).b;
        float rim=clamp(1.-facing+.38*(grain-.72)+.38*(vapor-.75),0.,1.);
        float light=rim*rim*(.72+.27*norm.y);
        day=mix(day,vec3(1.,.94,.84),light);
        nocturne=mix(nocturne,vec3(.36,.38,.87),.26);
        nocturne=mix(nocturne,vec3(.49,.85,1.),light);
      }
      vec3 lit=mix(day,nocturne,night);
      float haze=1.-exp(-depth*depth*.000025);
      gl_FragColor=vec4(mix(lit,fog,min(.95,haze)),alpha);return;
    }
    if(mat<4.5||mat>5.5)color*=mix(vec3(1.),vec3(.67,.78,.99),night);
  `;
  const at=(p,x=0,y=0,z=0)=>[p.x+p.nx*x+p.tx*z,p.y+y,p.z+p.nz*x+p.tz*z];
  // Concentrate rings on the visible upper lobes and share analytic normals.
  function puff(m,center,rx,ry,rz){
    const rings=[],sides=rx>4?10:9,steps=rx>4?5:4;
    for(let j=0;j<=steps;j++){
      const v=j===0?-Math.PI/2:Math.PI*(.5-.61*(steps-j)/(steps-1)),row=[];
      for(let k=0;k<sides;k++){
        const a=tau*k/sides,n=[Math.cos(v)*Math.cos(a),Math.sin(v),Math.cos(v)*Math.sin(a)];
        const pos=[center[0]+rx*n[0],center[1]+ry*n[1],center[2]+rz*n[2]];
        row.push([...pos,...n,1,1,1,-2]);
      }
      rings.push(row);
    }
    for(let j=0;j<steps;j++)for(let k=0;k<sides;k++){
      const l=(k+1)%sides,a=rings[j],b=rings[j+1];
      if(j)m.data.push(...a[k],...b[k],...a[l]);
      if(j<steps-1)m.data.push(...a[l],...b[k],...b[l]);
    }
  }
  function build(m,c,sim,clear){
    let seed=37641;
    const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    const ramps=root.AcornRamps.list(c);
    const cloudEdge=(p,side,s,branch)=>{
      if(ramps.some(r=>!!r.branch===branch&&s>r.lipS-4&&s<r.landingS+4))return;
      const radius=1.3+rand()*1.35;
      puff(m,at(p,side*(p.w+.96),-radius*1.01),radius,radius*.9,radius*1.25);
      if(rand()<.42)puff(m,at(p,side*(p.w+2.03),-1.34),1.24,1.1+rand()*.66,1.65);
    };
    for(let j=0;j<c.points.length;j++){
      const s=c.length*j/c.points.length,e=c.length*(j+1)/c.points.length;
      const fork=e>c.branchA*c.length&&s<c.branchB*c.length;
      for(const branch of fork?[false,true]:[false]){
        for(const [a,b] of root.AcornRamps.solidSpans(c,s,e,branch)){
          const p=sim.sample(c,a,0,branch),q=sim.sample(c,b,0,branch),dy=branch?.037:0;
          const strip=(l,r,L,R,h,col,mat)=>m.quad(at(p,l,h),at(q,L,h),at(q,R,h),at(p,r,h),col,mat,[0,1,0]);
          strip(-p.w,p.w,-q.w,q.w,dy,'#eef6ff',-1);
          for(const sign of [-1,1]){
            if(fork&&sign===(branch?-1:1)){
              const other=sim.sample(c,a,0,!branch);
              if(Math.hypot(p.x-other.x,p.z-other.z)<p.w+other.w+.6)continue;
            }
            const x=sign*p.w,y=sign*q.w;
            // A continuous indigo seam shows the exact fall boundary, even
            // when the white vapor beyond it would blend into the surface.
            strip(x,x-sign*.31,y,y-sign*.31,dy+.019,'#454184',5);
            strip(x-sign*.07,x-sign*.19,y-sign*.07,y-sign*.19,dy+.029,
              j%5===0?'#fff5c2':p.w<3.1?'#ff9e52':'#50ece7',5);
            m.quad(at(p,x,dy),at(q,y,dy),at(q,y,-2.4),at(p,x,-2.4),'#bbcde8',-2);
            cloudEdge(p,sign,a,branch);
          }
        }
      }
    }
    // Large banks below the jumps give parallax against the painted cloud
    // sea. Keep the horizon open for the aurora and the landing markers.
    for(let i=0;i<34;i++){
      const p=sim.sample(c,rand()*c.length,0),side=rand()<.5?-1:1;
      const base=at(p,side*rand()*56,-51-rand()*35);
      const radius=8+rand()*13;
      if(!clear(base,radius*1.9))continue;
      for(let j=-2;j<=2;j++){
        const size=radius*(1.05-Math.abs(j)*.23)*(.82+rand()*.28);
        const x=base[0]+p.nx*j*radius*.69,y=base[1]+rand()*3,z=base[2]+p.nz*j*radius*.69;
        puff(m,[x,y,z],size,size*(.54+rand()*.47),size);
        puff(m,[x+p.tx*size*.65,y-size*.22,z+p.tz*size*.65],size*.61,size*.53,size*.65);
      }
    }
    // Paired beacons frame the landing from far across each opening.
    for(const r of ramps){
      const p=sim.sample(c,r.landingS+1,0,r.branch);
      for(const sign of [-1,1]){
        const x=sign*(p.w+1.25),base=at(p,x,-1),tip=at(p,x,5.2);
        m.ring(base,tip,.14,.085,'#e0b157',7,5);
        m.ring(at(p,x,4.1),tip,.24,.22,'#52ffff',7,5);
        m.ring(tip,at(p,x,6.5),.34,.005,'#fff3b0',7,5);
        m.ring(at(p,x,6.5),at(p,x,7.5),.005,.32,'#5fffe8',7,5);
      }
    }
  }
  const images={};
  const patterns=new WeakMap();
  function image(key){
    if(!images[key]){const im=new Image();im.src=source(key);images[key]=im;}
    return images[key];
  }
  function paintSky(ctx,w,h,angle,u,time){
    const n=night(u);
    ctx.save();ctx.fillStyle=n>.5?'#18264b':'#8cc3f0';ctx.fillRect(0,0,w,h);
    for(const key of ['day','night']){
      const im=image(key);
      if(!im.naturalWidth)continue;
      ctx.globalAlpha=key==='day'?1:n;
      const sw=im.width*.46,phase=Math.abs(((angle/tau+2.5)%1)*2-1);
      ctx.drawImage(im,phase*(im.width-sw),0,sw,im.height,0,0,w,h);
    }
    if(n>0){
      ctx.globalCompositeOperation='lighter';
      const step=Math.max(2,w/220);
      for(let x=0;x<w;x+=step){
        const a=angle-(x/w-.5)*1.35,t=time*.29;
        const y=h*(.22+.055*Math.sin(6*a+t)+.038*Math.sin(14*a-t*.7));
        const gradient=ctx.createLinearGradient(0,y-h*.23,0,y+h*.026);
        gradient.addColorStop(0,'#7436e800');gradient.addColorStop(.48,'#8142c358');
        gradient.addColorStop(.9,'#18fdc7');gradient.addColorStop(1,'#16f8af00');
        ctx.fillStyle=gradient;ctx.globalAlpha=n*(.47+.15*Math.sin(a*117+t)+.09*Math.sin(a*249-t));
        ctx.fillRect(x,y-.23*h,step,h*.26);
      }
    }
    ctx.restore();
  }
  function paintRoad(c,s,e,branch,split,P,quad,ctx,u){
    const n=night(u);
    const im=image('road');
    if(im.naturalWidth&&!patterns.has(ctx))patterns.set(ctx,ctx.createPattern(im,'repeat'));
    const pattern=patterns.get(ctx);
    for(const [a,b] of root.AcornRamps.solidSpans(c,Math.min(s,e),Math.max(s,e),branch)){
      const A=root.AcornSim.sample(c,a,0,branch),B=root.AcornSim.sample(c,b,0,branch);
      const other=split&&root.AcornSim.sample(c,a,0,!branch);
      const joined=other&&Math.hypot(A.x-other.x,A.z-other.z)<A.w+other.w+.6;
      for(const sign of [-1,1]){
        if(joined&&sign===(branch?-1:1))continue;
        const q=P((a+b)/2,sign*(A.w+.55),-1.5,branch);
        if(q.z<1)continue;
        const size=q.k*(1.7+.32*Math.sin(a*.6));
        ctx.fillStyle=n>.5?'#56699d':'#dae9ff';
        ctx.beginPath();ctx.ellipse(q.x,q.y,size,size*.79,0,0,tau);ctx.fill();
      }
      const base=branch?.045:0;
      const ribbon=(l,r,L,R,col)=>quad(P(a,l,base,branch),P(b,L,base,branch),P(b,R,base,branch),P(a,r,base,branch),col);
      const shade=Math.round(235-114*n);
      ribbon(-A.w,A.w,-B.w,B.w,'rgb('+shade+','+(shade+10)+','+Math.round(255-50*n)+')');
      if(pattern?.setTransform&&b>a){
        // Fit the repeating paint to each projected slice, keeping the same
        // longitudinal texture phase at the next slice as it recedes.
        const o=P(a,0,base,branch),x=P(a,1,base,branch),z=P(b,0,base,branch);
        const dx=(z.x-o.x)/(b-a),dy=(z.y-o.y)/(b-a),scale=14/im.width;
        if(Math.abs((x.x-o.x)*dy-(x.y-o.y)*dx)>.001){
          pattern.setTransform({a:(x.x-o.x)*scale,b:(x.y-o.y)*scale,c:dx*scale,d:dy*scale,e:o.x-dx*(a%14),f:o.y-dy*(a%14)});
          ctx.save();ctx.globalAlpha*=.92-.65*n;
          ribbon(-A.w,A.w,-B.w,B.w,pattern);
          ctx.restore();
        }
      }
      for(const sign of [-1,1]){
        if(joined&&sign===(branch?-1:1))continue;
        const x=sign*A.w,y=sign*B.w;
        ribbon(x,x-sign*.37,y,y-sign*.37,'#353366');
        ribbon(x-sign*.07,x-sign*.21,y-sign*.07,y-sign*.21,A.w<3.1?'#ff9e52':'#50ece7');
      }
    }
  }
  root.AcornCloudWorld={palette,files,source,night,fog,skyShader,surfaceShader,build,paintSky,paintRoad};
})(typeof globalThis==='object'?globalThis:this);
