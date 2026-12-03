(function(root){
  'use strict';
  const palettes=[
    {sky:'#69bce6',mist:'#c2dfef',soil:'#535969',edge:'#303c50',land:'#489755',wood:'#30374c',accent:'#fff9e7',leaf:['#3b8650','#80b548','#3a6d46'],water:'#3988a6'},
    {sky:'#291934',mist:'#503645',soil:'#776063',edge:'#372438',land:'#32223e',wood:'#613d32',accent:'#ffc15c',leaf:['#755196','#833c64','#30416b'],water:'#ed6329'}
  ];
  const tau=2*Math.PI,white='#fff6de',red='#ed3941',navy='#15253d',amber='#ffb32a',cyan='#5bf6fa';
  const at=(p,x,y=0,z=0)=>[p.x+p.nx*x+p.tx*z,p.y+y,p.z+p.nz*x+p.tz*z];
  const yaw=p=>Math.atan2(p.tx,p.tz);
  const box=(m,p,x,y,z,w,h,d,color,mat=24)=>m.box(...at(p,x,y,z),w,h,d,yaw(p),color,mat);
  const beam=(m,a,b,r,color,mat=24)=>m.ring(a,b,r,r,color,5,mat);
  const mod=(s,n)=>(s%n+n)%n;
  const materials=`
    if(trackId>20.5&&trackId<22.5){
      if(mat>19.5&&mat<20.5){
        tex=.95+.10*noise(wp.xz*.37);
        if(trackId>21.5){
          float vein=abs(noise(wp.xz*.41+noise(wp.xz*.75))-.51);
          tint*=.67+.33*smoothstep(.004,.024,vein);
          tint+=vec3(.14,.04,.015)*noise(wp.xz*.09);
        }
      }
      if(mat>4.5&&mat<5.5){light=1.08;tex=1.;}
      // Each spectator shares the static draw call. Clip its two triangles
      // into a little cheering woodland fan, with a different phase per seat.
      if(trackId<21.5&&mat>5.09&&mat<5.31){
        float seed=(mat-5.1)*5.;
        vec2 p=normal.xy;
        float cheer=sin(clock*3.9+seed*23.);
        p.y-=.047*cheer;
        float x=abs(p.x);
        vec3 fur=mix(vec3(.47,.23,.14),vec3(.97,.78,.49),fract(seed*5.7));
        vec3 coat=col*(.73+.26*(1.-x));
        bool body=p.y<.47&&x<.49+.17*p.y;
        bool head=length(vec2(p.x,(p.y-.585)*2.65))<.52;
        bool ears=length(vec2(x-.375,(p.y-.735)*2.4))<.204;
        float paw=.39+.145*sin(clock*4.+seed*31.+sign(p.x));
        bool hand=length(vec2(x-.69,(p.y-paw)*2.5))<.16;
        bool arm=x>.38&&x<.74&&abs(p.y-mix(.27,paw,(x-.38)/.31))<.065;
        if(!(body||head||ears||hand||arm))discard;
        tint=hand||head||ears?fur:coat;
        if(ears&&length(vec2(x-.375,(p.y-.735)*2.4))<.11)tint*=.65;
        if(head&&length(vec2(p.x,(p.y-.51)*3.))<.25)tint=mix(fur,vec3(1.,.92,.76),.68);
        if(length(vec2(x-.19,(p.y-.60)*2.5))<.06||length(vec2(p.x,(p.y-.535)*2.5))<.068)tint=vec3(.14,.08,.09);
        if(body&&p.y>.34&&p.y<.4)tint=mix(col,vec3(1.),.68);
        light=.94;
      }
      if(trackId>21.5&&mat>21.5&&mat<22.5){
        float pulse=.5+.5*sin(clock*1.8+wp.y*.43+wp.x*.09);
        float seam=pow(max(0.,sin(dot(wp,vec3(.72,3.1,.43))+noise(wp.xz*1.2))),28.);
        float rim=pow(1.-abs(dot(norm,normalize(eye-wp))),2.);
        tint=mix(tint,vec3(.88,.96,1.),.18*seam+.29*rim);
        light+=.18+.17*pulse;
        highlight+=.14*rim+.12*seam;
      }
    }`;
  function verge(strip,side,a,b,y,j,index){
    const line=(inner,outer,color,mat=5)=>strip(a-side*inner,a-side*outer,b-side*inner,b-side*outer,y+.026,color,mat);
    if(index===21){
      line(.01,.49,j%4<2?red:white);
      line(.57,.66,white);
      line(.93,1.21,'#494f5e',20);
      if(j%6===0)line(1.47,1.56,'#d8d9cc');
      if(j%4<2)line(.18,.22,'#d0c7af');
    }else{
      line(.02,.42,'#352537',23);
      line(.09,.18,j%9<6?amber:'#935238');
      if(j%4===0)line(.44,.72,'#dd8342');
    }
  }

  // A single cavern shell spans both ribbons at a fork. Each outside wall
  // follows its own lane, so branches never punch through an inner wall.
  function section(c,s,sim){
    const a=sim.sample(c,s,0),b=a.u>c.branchA&&a.u<c.branchB?sim.sample(c,s,0,true):a;
    const phase=a.u*tau,wide=2.2+2.1*Math.sin(phase*6),vault=20+2.4*Math.sin(phase*5);
    const height=Math.max(a.y,b.y)+vault;
    function flank(p,sign){
      const wall=p.w+6.5+wide,position=(d,h)=>at(p,sign*d,h-p.y);
      return [position(wall,-22),position(wall, p.y+1.2),position(wall+1.6,p.y+8),
        position(wall-.35,height-3.4),position(wall*.62,height)];
    }
    const left=flank(a,-1),right=flank(b,1);
    const center=[(left[4][0]+right[4][0])/2,height+1.4,(left[4][2]+right[4][2])/2];
    return [...left,center,...right.reverse()];
  }
  function crystals(m,p,x,seed){
    const colors=seed%2?[cyan,'#398dd8','#9377ff','#bdf8ff']:['#e586ff','#823ec9','#5192ff','#ffd1fa'];
    for(let i=-1;i<=1;i++){
      const h=(i?2.1:4.2)+.7*Math.cos(seed+i),width=i?.48:.8;
      const point=(j,t)=>at(p,x+Math.cos(j*tau/5)*width+t*i*.54,-.56+t*h,i*1.1+Math.sin(j*tau/5)*width+i*t);
      for(let j=0;j<5;j++){
        m.quad(point(j,0),point(j+1,0),point(j+1,.69),point(j,.69),colors[(j+seed)%4],22);
        m.tri(point(j,.69),point(j+1,.69),at(p,x+i*.64,h-.56,i*2.1),colors[(j+seed+1)%4],22);
      }
    }
  }
  function tunnel(m,c,sim){
    const n=Math.ceil(c.length/4.5),rock=['#423145','#543551','#472f42','#594056','#362840'];
    // Bake reflected colour into the cavern vertices. These pools remain
    // anchored to light fixtures, even around bends and on split routes.
    const wallStart=m.data.length,lights=[];
    let prev=section(c,0,sim);
    for(let j=1;j<=n;j++){
      const s=j*c.length/n,next=section(c,s,sim);
      for(let k=0;k<10;k++){
        const color=rock[(j*7+k*3)%5];
        m.tri(prev[k],prev[k+1],next[k],color,23);
        m.tri(next[k],prev[k+1],next[k+1],rock[(j+k+1)%5],23);
      }
      // Timber ribs, steel straps and paired caged lamps.
      if(j%5===0){
        for(let k=1;k<9;k++){
          const a=next[k],b=next[k+1];
          beam(m,a,b,.38,'#986747',26);
          beam(m,a,a.map((v,i)=>v+(b[i]-v)*.12),.44,'#525362');
        }
        for(const k of [1,9]){
          const [x,y,z]=next[k];
          m.box(x,y+3,z,1.09,.19,1.09,0,navy,24);
          m.box(x,y+3.19,z,.94,1.05,.94,0,'#ffda73',5);
          m.box(x,y+4.24,z,1.12,.21,1.12,0,navy,24);
          m.box(x,y+3.67,z,.96,.065,.96,0,'#654328',24);
          lights.push([x,y+3.7,z,.64,.30,.055]);
        }
        const [x,y,z]=next[5];
        beam(m,[x,y,z],[x,y-1.5,z],.09,navy);
        m.box(x,y-1.55,z,2.7,.23,.8,0,navy,24);
        m.box(x,y-1.8,z,2.5,.27,.6,0,white,5);
        lights.push([x,y-1.8,z,.34,.23,.09]);
      }
      const a=sim.sample(c,s,0),fork=a.u>c.branchA&&a.u<c.branchB;
      const side=j%2?1:-1,p=fork&&side>0?sim.sample(c,s,0,true):a;
      if(j%3===0){
        const x=side*(p.w+3.45);
        crystals(m,p,x,j);
        lights.push([...at(p,x,2),...(j%2?[.02,.43,.72]:[.47,.06,.64])]);
      }
      if(j%9===0){
        const base=next[side<0?1:9],top=next[side<0?2:8];
        const edge=(v,dx,y)=>[v[0]+p.tx*dx-side*p.nx*.45,v[1]+y,v[2]+p.tz*dx-side*p.nz*.45];
        m.quad(edge(top,-.6,0),edge(top,.6,0),edge(base,1.1,-18),edge(base,-1.1,-18),'#ff6320',21);
        lights.push([...base,.89,.24,.015]);
      }
      prev=next;
    }
    const d=m.data;
    for(let i=wallStart;i<d.length;i+=10){
      if(d[i+9]!==23&&d[i+9]!==26)continue;
      for(const l of lights){
        const dx=d[i]-l[0],dz=d[i+2]-l[2];
        if(Math.abs(dx)>15||Math.abs(dz)>15)continue;
        const dy=d[i+1]-l[1],falloff=1-(dx*dx+dy*dy+dz*dz)/225;
        if(falloff<=0)continue;
        for(let k=0;k<3;k++)d[i+6+k]+=l[3+k]*falloff*falloff;
      }
    }
  }
  function grandstand(m,p,side,id){
    const x=side*(p.w+7.6),seats=['#f54949','#27b6ca','#fff4bc','#355795','#ffc54c','#8e4f97'];
    const pos=(d,h,z)=>at(p,x+side*d,h,z);
    for(let row=0;row<6;row++){
      const y=.55+row*.84;
      box(m,p,x+side*row,-28,0,1.04,28+y+.02,15.9,row%2?'#4a5c79':navy,25);
      for(let j=0;j<17;j++){
        if((row*7+j*5+id)%19===0)continue;
        const seed=.5+.49*Math.sin(id*7+j*11+row*2.73),z=(j-8)*.9+.06*Math.sin(row+j),h=y+1.03+.25*seed;
        const paint=seats[(j*j+row*7+id+j*row)%6];
        const color=[1,3,5].map(i=>parseInt(paint.slice(i,i+2),16)/255);
        // Unlit cutouts repurpose the normal attribute for local coordinates.
        // Angle each toward approaching karts so the crowd stays visible at speed.
        for(const [u,v] of fanCorners)
          m.data.push(...pos(row+u*.23,v?h:y,z-u*.41),u,v,1,...color,5.1+.2*seed);
      }
    }
    for(const z of [-7.8,7.8]){
      beam(m,pos(6,-28,z),pos(6,9,z),.16,navy);
      beam(m,pos(6,7.1,z),pos(-1,7.9,z),.13,white);
    }
    for(let j=0;j<8;j++){
      const z=-8+2*j;
      m.quad(pos(-1,8,z),pos(-1,8,z+2),pos(6,9.1,z+2),pos(6,9.1,z),j%2?white:id%2?'#ef7560':'#72bed3',24);
    }
    box(m,p,x-side,7.65,0,.2,.4,16,id%2?red:'#128ab5');
    beam(m,pos(-.55,.9,-7.8),pos(-.55,.9,7.8),.055,white);
    for(const z of [-7.8,0,7.8])beam(m,pos(-.55,-.12,z),pos(-.55,.9,z),.05,white);
    // Matching pennants and diamond emblems on the front rail.
    for(const z of [-5,5]){
      const front=(h,d)=>pos(-.63,h,z+d),badge=(h,d)=>pos(-.64,h,z+d);
      m.quad(front(.86,-1.4),front(.86,1.4),front(.04,1.4),front(.04,-1.4),id%2?red:'#128ab5',5);
      m.quad(badge(.81,0),badge(.45,.43),badge(.09,0),badge(.45,-.43),amber,5);
    }
  }
  const fanCorners=[[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]];
  function pit(m,p,side){
    const x=side*(p.w+9);
    box(m,p,x,-28,0,8,35,22,white,25);
    box(m,p,x-side*4,4,0,.15,2.1,21.9,'#244362');
    box(m,p,x,7,0,9,.38,23,red);
    for(let k=-2;k<=2;k++){
      box(m,p,x-side*4,0,k*4.2,.18,3.4,3.8,navy);
      box(m,p,x-side*4.1,3,k*4.2,.23,.32,3.8,k%2?amber:red,5);
    }
  }
  function stadium(m,c,sim,clear){
    let pitBuilt=false;
    for(let s=5,j=0;s<c.length;s+=18,j++){
      const a=sim.sample(c,s,0),fork=a.u>c.branchA&&a.u<c.branchB;
      for(const side of [-1,1]){
        const p=fork&&side>0?sim.sample(c,s,0,true):a;
        const open=(x,z,r)=>clear(at(p,side*(p.w+x),0,z),r,true);
        if(open(10,-8,5.4)&&open(10,8,5.4)&&open(10,0,5.4)){
          if(!pitBuilt&&side===1){pit(m,p,side);pitBuilt=true;}
          else if(j%5!==3)grandstand(m,p,side,j);
        }
        if(j%3===0&&open(5,0,2.7)){
          const x=side*(p.w+5);
          beam(m,at(p,x,-28),at(p,x,15),.22,navy);
          box(m,p,x,13.5,0,4.6,2.2,.4,navy);
          for(let row=0;row<2;row++)for(let k=-2;k<=2;k++)
            box(m,p,x+k*.84,13.8+row*.92,-.22,.66,.62,.09,'#fff6ca',5);
        }
      }
    }
    const p=sim.sample(c,0,0);
    for(const side of [-1,1])box(m,p,side*(p.w+.94),0,0,.48,9,.7,navy);
    box(m,p,0,7.4,0,2*p.w+2,1.8,.65,navy);
    for(let j=-2;j<=2;j++)m.blob(...at(p,j*.95,8.23,-.39),.32,.32,.13,'#63ff96',7,5);
    for(const side of [-1,1])for(let i=0;i<6;i++)for(let j=0;j<2;j++)
      box(m,p,side*(3+i*.45),7.8+j*.45,-.36,.45,.45,.06,(i+j)%2?white:navy,5);
  }
  function build(m,c,sim,clear){
    const cave=c.index===22;
    // The basin sits well below both routes and stays visible through every gap.
    const min=Math.min(...c.points.map(p=>p.y))-(cave?17:9);
    m.quad([-650,min,-650],[-650,min,650],[650,min,650],[650,min,-650],cave?'#ff6122':'#43824c',cave?21:27,[0,1,0]);
    if(cave)tunnel(m,c,sim);else stadium(m,c,sim,clear);
    for(const r of root.AcornRamps.list(c)){
      if(r.style!=='trampoline')continue;
      for(const s of [r.lipS,r.landingS]){
        const p=sim.sample(c,s,0,r.branch);
        m.quad(at(p,-p.w,-.12),at(p,p.w,-.12),at(p,p.w,-15),at(p,-p.w,-15),cave?'#61394a':navy,cave?23:25);
        for(let j=0;j<18;j++){
          const x=p.w*(j/9-1),end=x+p.w/9;
          m.quad(at(p,x,-.13,.03),at(p,end,-.13,.03),at(p,end,-.52,.03),at(p,x,-.52,.03),j%2?amber:navy,5);
        }
      }
      if(!cave){
        // The trench cuts through the embankment. Turf continues behind its
        // retaining walls to support the floodlights and grandstands.
        for(const sign of [-1,1])for(let j=0;j<8;j++){
          const point=(i,d,y)=>{
            const p=sim.sample(c,r.lipS+r.gap*i/8,0,r.branch);
            return at(p,sign*(p.w+d),y);
          };
          m.quad(point(j,2,-.2),point(j+1,2,-.2),point(j+1,2,-25),point(j,2,-25),navy,25);
          if(!r.branch||sign>0)
            m.quad(point(j,2,-.2),point(j+1,2,-.2),point(j+1,16,-.9),point(j,16,-.9),'#59894a',27);
        }
      }
    }
    // Roadside crash walls break at the jumps and on the inside of every fork.
    const n=Math.ceil(c.length/2);
    for(let j=0;j<n;j++){
      const s=j*c.length/n,e=(j+1)*c.length/n;
      const fork=e>c.branchA*c.length&&s<c.branchB*c.length;
      for(const side of [-1,1]){
        const branch=fork&&side>0;
        for(const [u,v] of root.AcornRamps.solidSpans(c,s,e,branch)){
          const a=sim.sample(c,u,0,branch),b=sim.sample(c,v,0,branch);
          const edge=(p,d,y)=>at(p,side*(p.w+d),y);
          const wall=(d,y,h,col,mat)=>m.quad(edge(a,d,y),edge(b,d,y),edge(b,d,h),edge(a,d,h),col,mat);
          if(!cave){
            const turf=j%6<3?'#53904c':'#619c51';
            wall(0,-25,-.06,'#42536b',25);
            m.quad(edge(a,0,-.09),edge(b,0,-.09),edge(b,16,-.9),edge(a,16,-.9),turf,27);
            m.quad(edge(a,16,-.9),edge(b,16,-.9),edge(b,21,-26),edge(a,21,-26),'#437740',27);
          }
          if(a.exposed)continue;
          if(cave){
            wall(1.35,.19,.30,'#67556b',23);wall(1.35,.69,.76,amber,5);
            if(j%2===0)beam(m,edge(a,1.35,-.2),edge(a,1.35,.82),.075,'#946349');
          }else{
            wall(1.25,-.18,.89,j%8<4?white:red,25);
            wall(1.21,.33,.47,navy,24);
            m.quad(edge(a,1.25,.89),edge(b,1.25,.89),edge(b,1.57,.89),edge(a,1.57,.89),navy,24);
          }
        }
      }
    }
  }

  function pitHazards(parts,Mesh){
    const gate=parts.envBamboo=new Mesh(),tires=parts.envBasket=new Mesh();
    gate.box(0,-.21,0,2,.42,.42,0,white);
    for(let j=0;j<5;j++)gate.box(-.84+j*.4,-.21,0,.18,.42,.445,0,red,5);
    for(let j=0;j<3;j++){
      const y=-.74+j*.48;
      tires.ring([0,y,0],[0,y+.44,0],1,1,'#262635',18);
      tires.ring([0,y+.15,0],[0,y+.21,0],1.01,1.01,j===1?amber:red,18,5);
    }
    tires.ring([0,.65,0],[0,.68,0],.52,.52,'#111524',16);
    for(const side of [-1,1])tires.box(side*.58,-.76,0,.12,1.47,1.7,0,amber);
  }

  // Canvas draws the same solid spans and leaves the same chasms open.
  function paintRoad(c,s,e,branch,split,P,quad){
    const sim=root.AcornSim,cave=c.index===22,pal=palettes[c.index-21];
    const tile=Math.floor(mod((s+e)*.5,c.length)/2.6);
    const point=(u,x,y=0)=>P(u,x,y,branch);
    if(!branch&&cave){
      const limits=u=>{
        const a=sim.sample(c,u,0),b=sim.sample(c,u,0,true);
        const offset=a.u>c.branchA&&a.u<c.branchB?Math.max(0,(b.x-a.x)*a.nx+(b.z-a.z)*a.nz+b.w-a.w):0;
        return [-a.w-7,a.w+7+offset];
      };
      const a=limits(s),b=limits(e);
      const rock=['#45293e','#50334c','#40283c','#513949'][tile%4];
      for(let k=0;k<2;k++){
        quad(point(s,a[k],-10),point(e,b[k],-10),point(e,b[k],18),point(s,a[k],18),tile%8?rock:'#966455',tile%8?6:7);
        if(tile%4===0)quad(point(s,a[k],.2),point(e,b[k],.2),point(e,b[k],2.1),point(s,a[k],4),tile%3?cyan:'#b775ff');
      }
      quad(point(s,a[0],18),point(e,b[0],18),point(e,b[1],18),point(s,a[1],18),tile%8?'#30243d':'#875642',tile%8?6:7);
    }
    if(root.AcornRamps.gapAt(c,(s+e)*.5,branch)){
      const w=sim.sample(c,s,0,branch).w+2;
      quad(point(s,-w,-9),point(e,-w,-9),point(e,w,-9),point(s,w,-9),cave?(tile%2?'#ff7632':'#da4322'):'#315d74');
    }
    for(const [u,v] of root.AcornRamps.solidSpans(c,s,e,branch)){
      const a=sim.sample(c,u,0,branch),b=sim.sample(c,v,0,branch);
      quad(point(u,-a.w),point(v,-b.w),point(v,b.w),point(u,a.w),tile%2?pal.soil:cave?'#725b61':'#505665',cave?6:3);
      for(const side of [-1,1]){
        if(split&&side===(branch?-1:1))continue;
        const x=side*a.w,z=side*b.w;
        const strip=(d,f,h,k,color,material)=>quad(point(u,x+d*side,h),point(v,z+d*side,h),point(v,z+f*side,k),point(u,x+f*side,k),color,material);
        strip(-.48,0,0,0,cave?amber:tile%2?white:red);
        if(!cave)strip(0,18,-.02,-.8,tile%6<3?'#53904c':'#619c51',4);
        if(a.exposed)continue;
        strip(0,7,0,-.15,pal.land,cave?6:4);
        strip(1.25,1.25,0,.85,cave?pal.edge:tile%3?red:white,cave?8:5);
        if(!cave&&tile%18<14){
          strip(7,13,0,6,navy,5);
          for(let row=0;row<5;row++)strip(7+row,7.75+row,row,row+.8,[red,white,cyan,amber][(tile+row*3)%4]);
          strip(6,13,7,8,white,8);
        }
      }
    }
  }
  root.AcornSpeedway={palettes,materials,verge,build,paintRoad,pitHazards};
})(typeof globalThis==='object'?globalThis:this);
