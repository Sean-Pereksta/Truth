// Greenwood Bastion. Static geometry uses the world's existing material
// batches and spatial tiles, including the foliage that moves in the wind.
const {sin,cos,PI,abs,min,max,hypot,ceil}=Math, tau=PI*2, sides=[-1,1];
const oak=0x654033, split=0xbc8250, brass=0xffc35c, hemp=0xd9ae76;
const green=[0x345d44,0x517947,0x80a74e,0xbacc63];
const spruce=[0x264d43,0x34694e,0x53925b,0x94b859];
const amber=[0x7a4926,0xaa662a,0xe09b36,0xffcf65];

// A tapered section in an arbitrary direction, used for branching limbs,
// diagonal braces and rope. Keep the grain parallel with the axis.
function beam(buf,a,b,start,end,tint,n=5) {
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],len=hypot(x,y,z),h=hypot(x,z);
  const c=h?x/h:1,s=h?z/h:0;
  const ring=(o,r,i)=>{
    const t=i*tau/n,u=r*cos(t),v=r*sin(t)/len;
    return [o[0]-s*u-c*y*v,o[1]+h*v,o[2]+c*u-s*y*v];
  };
  let p=ring(a,start,0),q=ring(b,end,0);
  const span=tau*start/n;
  for(let i=1;i<=n;i++){
    const u=ring(a,start,i),v=ring(b,end,i);
    buf.face(p,u,v,q,tint,span,len,span*i,0);
    p=u;q=v;
  }
}

export function buildForest({map,edge,bark,wood,bricks,stone,flags,plants,distant,metal,props,r,low,fires,luminous}) {
  const pick=list=>list[Math.floor(r()*list.length)];
  const closeToLadder=(x,z)=>map.ladders.some(l=>abs(l.x-x)<1.1&&abs(l.z-z)<1.1);
  function fern(x,z,size){
    if(closeToLadder(x,z))return;
    const count=low?5:8;
    for(let i=0;i<count;i++){
      const angle=i*2.4+r()*.32,c=cos(angle),s=sin(angle);
      const L=size*(.7+r()*.6),w=L*.16,H=size*(.66+r()*.7),y=.01;
      const p=(u,v)=>[x+L*c*u-s*v,y+H*u*(1-.69*u)-abs(v)*.48,z+L*s*u+c*v];
      const shade=pick([0x3d683b,0x688c38,0x9db846,0x87a848]);
      for(const dir of sides){
        const tint=dir>0?shade:0x537938;
        plants.face(p(0,0),p(.62,0),p(.59,w*dir),p(.27,.71*w*dir),tint);
        plants.face(p(.62,0),p(1,0),p(.59,w*dir),null,tint);
      }
    }
  }

  // Each crown is made of interlocking lobes with shaded undersides and
  // ragged edges. Tufts along their silhouette break up the distant mass.
  function crown(buf,x,y,z,size,colors,detail){
    const n=detail?10:7,phase=r()*tau,top=[x,y+size*.7,z],bottom=[x,y-size*.31,z];
    const rim=Array.from({length:n},(_,i)=>{
      const a=phase+i*tau/n,R=size*(.75+r()*.37);
      return [x+cos(a)*R,y+size*(r()-.5)*.36,z+sin(a)*R];
    });
    for(let j=0;j<n;j++) {
      const a=rim[j],b=rim[(j+1)%n];
      buf.face(a,b,bottom,null,colors[j%2],size*.47,size*.45);
      buf.face(b,a,top,null,colors[1+Math.floor(2.2*r())],size*.53,size*.69);
      if(!detail)continue;
      const angle=phase+j*tau/n,c=cos(angle),s=sin(angle);
      for(let i=0;i<3;i++) {
        const f=(i+r())/3,H=size*(.1+r()*.23);
        const p=(u,v,h)=>[a[0]+(b[0]-a[0])*f+(c*u-s*v)*H,
          a[1]+(b[1]-a[1])*f+h*H,a[2]+(b[2]-a[2])*f+(s*u+c*v)*H];
        buf.face(p(-.55,-.24,.1),p(.39,-.43,-.11),p(.91,0,-.58),p(.28,.36,-.03),colors[i+1]);
        buf.face(p(-.42,-.1,.18),p(.38,-.28,.16),p(.66,.21,.51),p(.07,.32,.14),colors[i+1]);
      }
    }
  }

  function tree({x,z,w,h}){
    const R=w*.5,n=low?12:20,phase=r()*tau,ink=pick([0x946549,0x86634d,0x745044,0x916d50]);
    const colors=pick([spruce,green,spruce,green,green,amber]);
    // Round just the corners of the trunk at eye level, keeping the bark
    // tight to the square collision footprint on every side of the tree.
    const rings=[[0,1.09],[1.3,1],[h*.59,.995],[h*.83,.78],[h,.37]];
    const step=4*w/n;
    for(let j=0;j<n;j++){
      const point=(i,[y,width])=>{
        const a=i*tau/n,u=cos(a),v=sin(a);
        const radius=R*width*(1+.039*sin(9*a+phase+y*.4))/(u**6+v**6)**(1/6);
        return [x+u*radius,y,z+v*radius];
      };
      for(let i=1;i<rings.length;i++){
        const a=rings[i-1],b=rings[i];
        bark.face(point(j+1,a),point(j,a),point(j,b),point(j+1,b),ink,step,b[0]-a[0],-j*step,a[0]);
      }
      if(j%2===0){
        const a=j*tau/n,u=cos(a),v=sin(a),reach=R+.42+r()*.93;
        const p=(d,y,k)=>[x+u*d-v*k,y,z+v*d+u*k];
        const A=p(R*.81,1.1+r(),0),B=p(reach,-.045,.16),C=p(R+.2,.28,0);
        for(const s of sides){
          const D=p(R,-.04,s*.31);
          bark.face(D,B,C,null,ink,.42,.95);
          bark.face(D,C,A,null,ink,.39,1.4);
        }
        if(r()<.54)fern(x+reach*u,z+reach*v,.36+r()*.52);
      }
    }
    // Small overlapping bracket fungi grow against the shaded bark.
    if(!low&&r()<.52){
      const side=cos(phase)>0?1:-1;
      for(let j=0;j<4;j++){
        const y=.37+j*.14,k=.2-j*.017,X=x+side*(R-.036),Z=z+sin(j*2.6)*.21;
        bark.turn(X,y,Z,k*.58,k,.062,0xd29c65,8);
        bark.turn(X,y+.062,Z,k,k*.53,.055,0xc65a2d,8);
      }
    }
    // Reserve room for warriors standing on the highest treehouse roof.
    const rise=max(11.25,h*.67),forks=low?4:6;
    for(let i=0;i<forks;i++){
      const a=phase+2.4*i,u=cos(a),v=sin(a),L=2.36+R*1.65+r()*1.7;
      const base=rise+(h-rise)*i/forks;
      const p=(d,dy,t)=>[x+u*d-v*t,base+dy,z+v*d+u*t];
      const elbow=p(.54*L,.82+r(),.34),tip=p(L,2.1+r()*2,-.14);
      beam(bark,p(.23*R,0,0),elbow,.32*R,.19*R,ink,low?4:6);
      beam(bark,elbow,tip,.21*R,.058*R,ink);
      crown(plants,...tip,L*.59,colors,!low);
      if(!low) {
        const second=p(.7*L,1.4+r()*2.1,1.65);
        beam(bark,elbow,second,.14*R,.037*R,ink,4);
        crown(plants,...second,L*.36,colors,false);
      }
    }
    crown(plants,x,h+.58,z,3.2+R,colors,!low);
  }

  // A wall and a bridge can run along either axis. Use their actual block
  // dimensions as the frame, including the height of every window reveal.
  function frame({x,z,w,d}){
    const along=w>=d;
    const at=(u,y,v)=>along?[x+u,y,z+v]:[x+v,y,z+u];
    const panel=(buf,u,y,v,a,b,c,tint)=>buf.box(...at(u,y,v),along?a:c,b,along?c:a,tint);
    return {at,panel,length:max(w,d),width:min(w,d)};
  }

  function bridge(b){
    const {at,panel,length:L,width:W}=frame(b),{base,h}=b;
    const count=ceil(L/.33),pitch=L/count;
    const posts=ceil(L/2.65);
    // Dark backing below the slat joints keeps the crossing solid even
    // when looking up at the bridge from the trail.
    panel(wood,0,base+.045,0,L,.208,W-.09,0x513326);
    for(let i=0;i<count;i++){
      const len=W-.05+r()*.1,u=pitch*(i+.5)-L*.5;
      panel(wood,u,h-.19,0,pitch-.012,.19,len,pick([0xa66b42,0xd69051,0xc78b59,0xad774b]));
      if(!low&&i%2)for(const s of sides)panel(metal,u,h,s*W*.36,.043,.012,.05,0x59392d);
    }
    for(const s of sides){
      const v=s*(W*.5-.086),rope=low?3:5;
      panel(wood,0,base,v*.76,L,h-base-.19,.22,oak);
      for(let i=0;i<=posts;i++){
        const d=L-.26,u=d*(i/posts-.5);
        panel(wood,u,base,v,.145,.94,.145,oak);
        panel(wood,u,h+.3,v,.172,.118,.176,hemp);
        if(i===posts)continue;
        // A slack handline and a lower tension rope are ornamental only.
        // The upper cord stays below a crouching warrior's view.
        const cord=(j,t)=>at(u+d*j/posts,h+t-.18*sin(PI*j),v);
        for(let j=0;j<rope;j++) {
          beam(wood,cord(j/rope,.36),cord((j+1)/rope,.36),.036,.036,hemp,4);
          if(!low)beam(wood,cord(j/rope,-.32),cord((j+1)/rope,-.32),.053,.053,oak,4);
        }
      }
    }
  }

  function deck(b){
    const {x,z,base,h,w,d,lookout,tower,kind}=b;
    const roof=kind==='canopyRoof'||tower,cabin=kind==='cabin';
    const {panel,length:L,width:W}=frame(b);
    wood.box(x,base,z,w,h-base-.135,d,oak);
    wood.box(x,h-.135,z,w,.135,d,roof?0x477464:0xca8958);
    for(const s of sides){
      panel(wood,0,h-.19,.5*W*s,L+.08,.118,.095,roof?0x1b473f:split);
      panel(wood,s*L*.5,base+.012,0,.072,.096,W+.13,0x513326);
      if(tower||cabin||lookout)panel(metal,0,h-.24,W*.5*s,L+.012,.044,.03,brass);
    }
    if(roof){
      // Overlapping cedar shakes, arranged in alternating offset courses.
      // Keep the upper silhouette flush with the traversable roof.
      const n=ceil(d/.47);
      for(let i=0;i<n;i++){
        const a=z+d*(i/n-.5),e=a+d/n;
        const step=low?1.1:.49;
        for(let j=-w/2-(i%2)*step*.5;j<w/2;j+=step){
          const left=x+max(-w/2,j),right=x+min(j+step,w/2)-.012;
          if(right<=left)continue;
          wood.face([left,h+.007,a],[left,h+.032,e],[right,h+.032,e],[right,h+.007,a],
            pick([0x437364,0x345855,0x6b8e6a,0x416b58]),step,.41);
        }
      }
      for(const s of sides)for(const t of sides){
        wood.box(x+s*(w*.5-.19),base-.14,z+t*(d*.5-.19),.36,.16,.36,split);
        metal.box(x+s*(w*.5-.19),base-.13,z+t*(d*.5-.19),.39,.043,.39,brass);
      }
      return;
    }
    for(let i=-L/2+.52;i<L/2;i+=1.24){
      panel(wood,i,base-.13,0,.19,.137,W+.16,0x825237);
      if(!low)for(const s of sides)panel(metal,i,base-.086,s*(W*.5+.08),.067,.067,.024,brass);
    }
    if(!cabin&&!lookout)return;
    // The corner trees carry the cabin via paired struts and rope lashings.
    // Use the actual trees so that the deck never acquires phantom stilts.
    const roots=map.blocks.filter(t=>t.kind==='tree'&&
      abs(t.x-x)<=w/2+t.w/2+.01&&abs(t.z-z)<=d/2+t.d/2+.01);
    for(const t of roots){
      const dx=t.x-x,dz=t.z-z,L=hypot(dx,dz);
      for(const s of sides){
        beam(wood,[t.x,base-1.67,t.z],[x+dx*.45+s*dz/L,base+.06,z+dz*.45-s*dx/L],.18,.14,split,4);
      }
      if(!low)for(let i=0;i<3;i++){
        const y=base-.5+i*.085;
        wood.box(t.x,y,t.z,t.w+.076,.069,t.d+.072,hemp);
      }
    }
    if(cabin)for(const s of sides){
      props.lantern(x+s*3.4,base-.76,z-3.86,.75);
      wood.box(x+s*3.4,base-.26,z-3.86,.044,.26,.044,oak);
    }
  }

  function timber(b){
    const {x,z,w,d,h,base}=b,H=h-base;
    const {at,panel,length:L,width:W}=frame(b);
    wood.box(x,base,z,w,H,d,0xad7746);
    const post=L<.65;
    for(const s of sides){
      const y=s===1?h-.127:base+.012;
      panel(wood,0,y,0,L+.082,.11,W+.095,oak);
      if(post){
        panel(metal,0,y+.026,0,L+.11,.052,W+.126,brass);
        continue;
      }
      panel(wood,s*(L/2-.083),base+.02,0,.165,H-.04,W+.038,oak);
      // Diagonal timber braces are confined to the solid rectangles. The
      // aperture between the header and sill is always an actual hole.
      if(L>=1.24 && H>1.51){
        const bays=ceil(L/3.6);
        for(let i=0;i<bays;i++){
          const start=-L/2+i*L/bays+.09,end=start+L/bays-.18;
          const a=base+.18,B=h-.18;
          beam(wood,at(start,i%2?B:a,s*W/2),at(end,i%2?a:B,s*W/2),.103,.103,split,4);
        }
      }
    }
    if(!post&&base>5&&H<=1.1)panel(wood,0,h-.088,0,L+.007,.088,W+.133,0xc8985f);
  }

  // The same cut-stone piers and carved oak crosspieces frame the outer
  // curtain, its open gates, the keep and the exterior firing windows.
  function curtain(b){
    const {x,z,w,d,h,base}=b,H=h-base;
    const {at,panel,length:L,width:W}=frame(b);
    const cap=b.kind==='parapet';
    bricks.box(x,base,z,w,H,d,cap?0x827a66:0xb4a78e);
    panel(stone,0,base,0,L+.025,.16,W+.086,0x645949);
    panel(wood,0,h-.21,0,L+.03,.21,W+.135,0x73452f);
    panel(wood,0,h-.096,0,L+.047,.093,W+.162,0xc28b52);
    const n=ceil(L/(cap?2.7:3.25));
    for(let i=0;i<=n;i++){
      const u=(L-.29)*(i/n-.5);
      panel(wood,u,base+.06,0,.25,H-.07,W+.12,oak);
      panel(metal,u,h-.23,0,.283,.128,W+.149,brass);
      if(H>2.4){
        panel(stone,u,base,0,.43,.54,W+.196,0x766555);
        panel(wood,u,base+.55,0,.33,.142,W+.164,split);
        if(!low)for(const s of sides)panel(metal,u,h-.186,s*(W/2+.08),.06,.06,.038,0x663715);
      }
    }
    if(H<2.6)return;
    for(const s of sides)for(let j=0;j<n;j++){
      const u=(L-.29)*((j+.5)/n-.5),span=(L-.29)/n;
      for(const t of sides){
        beam(wood,at(u+t*span*.48,h-1.25,s*(W/2+.015)),
          at(u+t*span*.19,h-.14,s*(W/2+.015)),.124,.124,0x90552f,4);
      }
    }
  }

  function log({x,z,w,d,h}){
    const a=x-w/2,b=x+w/2,R=h*.5,n=low?10:16;
    const point=(u,i,k=1)=>[u,R+R*k*sin(i*tau/n),z+d*.5*k*cos(i*tau/n)];
    for(let i=0;i<n;i++){
      bark.face(point(a,i),point(b,i),point(b,i+1),point(a,i+1),0x8b623e,w,.27);
      for(const s of sides){
        const end=x+s*w*.5;
        for(let j=0;j<5;j++){
          const v=j*.2;
          if(!j)bark.face(point(end,i,0),point(end,i+1,.2),point(end,i,.2),null,0xc68848);
          else bark.face(point(end,i,v),point(end,i+1,v),point(end,i+1,v+.2),
            point(end,i,v+.2),j===4?0x684731:j%2?0xf2b972:0xc68848);
        }
      }
    }
    for(const s of sides)fern(x+s*w*.33,z+s*d*.55,.48);
  }
  function rock({x,z,w,d,h}){
    const n=12,ring=(scale,y)=>Array.from({length:n},(_,i)=>{
      const c=cos(i*tau/n),s=sin(i*tau/n),k=.5*scale/(c**6+s**6)**(1/6);
      return [x+k*w*c,y,z+k*d*s];
    });
    const a=ring(1,0),b=ring(.982,h*.76),c=ring(.84,h);
    for(let i=0;i<n;i++){
      b[i][1]+=h*(r()-.5)*.24;
      c[i][0]+=w*(r()-.5)*.06;
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      stone.face(a[j],a[i],b[i],b[j],pick([0x655f57,0x7b796c,0x6a706e]),.84,h);
      stone.face(b[j],b[i],c[i],c[j],i%3?0x83897c:0x808447);
      stone.face(c[j],c[i],[x,h,z],null,0x879060);
    }
    for(const s of sides)fern(x+s*w*.41,z+s*d*.52,.53);
  }

  // Crimson standards carry a gilded branching tree. Restrict them to
  // solid stone rather than the guard slots or open bridge landings.
  function standard(x,y,z,w,h){
    const p=(u,t,offset=0)=>[x+u*w,y-t*h,z+offset+.056*sin(11*u+2*t)];
    const count=8;
    for(let i=0;i<count;i++){
      const u=i/count-.5,v=(i+1)/count-.5;
      flags.face(p(u,0),p(v,0),p(v,1-.28*abs(v)),p(u,1-.28*abs(u)),i===0||i===count-1?0xdd8f3c:0xa12728);
    }
    const leaf=(x,y,a,b,c,d,e,f)=>flags.face(p(x,y,.075),p(a,b,.075),p(c,d,.075),p(e,f,.075),0xffcf71);
    leaf(-.062,.77,.062,.77,.017,.17,-.017,.17);
    for(const s of sides)for(let i=0;i<3;i++){
      const y=.6-i*.135,X=s*(.315-.074*i);
      leaf(0,y,X,y-.109,X*.96,y-.19,0,y-.049);
    }
    wood.box(x,y,z,w+.24,.085,.09,oak);
    for(const s of sides)metal.box(x+s*(w/2+.073),y-.035,z,.095,.15,.14,brass);
  }
  function fortress(){
    for(const s of sides){
      standard(s*10.36,4.63,-11.17,1.45,3.36);
      standard(s*22.64,4.63,-11.17,1.25,2.84);
      standard(s*3.54,4.5,-11.17,1.15,2.27);
      // Gate lamps stand well above head height on masonry brackets.
      const x=s*2.92,z=-10.83;
      wood.box(x,2.62,-11.08,.18,.23,.8,oak);
      metal.turn(x,2.85,z,.17,.36,.22,0x593a2b,8);
      metal.turn(x,3.07,z,.36,.37,.066,brass,8);
      fires.push({x,y:3.12,z,k:1.14});
      props.lantern(s*22.7,7.62,-11.56,.97);
      props.lantern(s*24,2.65,-22,1);
      wood.box(s*24,3.44,-22,.073,.12,.07,oak);
    }
    standard(0,4.55,-22.8,1.83,3.16);
    // Both drop shafts have a visible direction marker at eye height as
    // well as an inlaid floor guide on the approach, even at night.
    for(const {x,y,z,w,d} of map.sanctumDrops||[]){
      for(const s of sides) {
        metal.box(x,y,z+s*(d/2+.055),w+.2,.017,.11,brass);
        metal.box(x+s*(w/2+.055),y,z,.11,.017,d,brass);
        luminous.box(x,y-.23,z+s*(d/2-.072),w-.175,.05,.045,0xffc047);
        for(let j=0;j<3;j++){
          const p=(u,v)=>[x+s*u,y+.021,z-d/2-.28-j*.53+v];
          luminous.face(p(0,0),p(.68,-.3),p(.68,-.47),p(0,-.17),0xffd576);
          const q=(u,v)=>[x+s*u,y+.58+j*.5+v,z+d/2-.17];
          luminous.face(q(0,0),q(.55,.3),q(.55,.45),q(0,.15),0xffd576);
        }
      }
      wood.box(x,y+.41,z+d/2-.1,1.47,1.84,.115,0x612627);
      props.lantern(x,y+2.85,z,.92);
    }
  }
  // The perimeter is an uneven wooded escarpment, with a darker second
  // row of firs behind it. Keep every root outside the walkable boundary.
  function treeline(){
    for(const s of sides)for(const along of [true,false]){
      const at=(u,v)=>along?[u,s*(edge+v)]:[s*(edge+v),u];
      const length=2*edge,steps=ceil(length/3.75);
      for(let i=0;i<steps;i++) {
        const len=length/steps,u=len*(i+.5)-edge;
        const [x,z]=at(u,1.8),h=2.4+r()*2.35;
        distant.box(x,-.41,z,along?len+.18:3.6,h,along?3.6:len+.18,0x615f4d,.97);
        distant.box(x,h-.48,z,along?len+.22:3.58,.61,along?3.58:len+.22,0x4e6b3b,.79);
        const [a,b]=at(u+.6,3.65);
        crown(distant,a,h+.2,b,2.25+r(),spruce,false);
        fern(...at(u,-.17),.52+r()*.43);
      }
      for(let i=0;i<(low?28:43);i++) {
        const [x,z]=at(r()*(length+12)-edge-6,i%2?4+r()*4:10+r()*10);
        const h=12+r()*18;
        distant.turn(x,0,z,.48,.13,h*.88,0x65503a,5);
        if(i%4){
          const shade=i%2?spruce:green;
          for(let j=0;j<4;j++){
            const radius=h*(.175-.028*j),y=h*(.29+j*.145);
            const top=[x,y+h*.3,z],n=low?6:9;
            const base=Array.from({length:n},(_,k)=>{
              const a=tau*k/n+j*.41,R=radius*(.76+r()*.42);
              return [x+R*cos(a),y+r()*1.16,z+R*sin(a)];
            });
            for(let k=0;k<n;k++)distant.face(base[k],base[(k+1)%n],top,null,shade[k%2+1]);
          }
        }else crown(distant,x,h*.84,z,4+r()*4,i%3?green:amber,false);
      }
    }
  }
  for(const b of map.blocks){
    if(b.fort||b.station!=null||b.kind==='crystal')continue;
    switch(b.kind){
      case 'tree':tree(b);break;
      case 'bridge':bridge(b);break;
      case 'cabin':case 'canopyRoof':case 'rampart':deck(b);break;
      case 'timber':timber(b);break;
      case 'bulwark':case 'parapet':curtain(b);break;
      case 'log':log(b);break;
      case 'boulder':rock(b);break;
    }
  }
  fortress();
  treeline();
}
