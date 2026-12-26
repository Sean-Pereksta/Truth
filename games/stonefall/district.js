import * as T from './three.module.js';
import {FIRST_RUNG,RUNG_SPACING,RUNG_OUT,RUNG_HEIGHT,RUNG_DEPTH} from './maps.js';
import {shop} from './zombies.js';

const sides=[-1,1], TAU=Math.PI*2;
const matte=()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const glow=()=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});

// Palm ribs arch away from a bent trunk. The droop, length and colour of
// individual leaflets vary with the age of the frond and its place in the crown.
export function grove({distant,plants,r,low}) {
  function palm(x,z,h) {
    const a=TAU*r(),lean=h*(.05+.12*r()),steps=low?8:15,around=low?5:7;
    const trunk=(t,angle,w=1)=>{
      const center=lean*(t*1.65-.65*t*t),radius=(.26-.09*t)*w;
      return [x+center*Math.cos(a)+radius*Math.cos(angle),h*t,z+center*Math.sin(a)+radius*Math.sin(angle)];
    };
    for(let i=0;i<steps;i++) {
      const t=i/steps,q=(i+1)/steps;
      for(let j=0;j<around;j++) {
        const u=j*TAU/around,v=(j+1)*TAU/around;
        distant.face(trunk(t,u),trunk(t,v),trunk(q,v,1.18),trunk(q,u,1.18),i%3?0x866349:0x73523a,.22,h/steps);
        if(!low) distant.face(trunk(q,u,1.18),trunk(q,v,1.18),trunk(q,v),trunk(q,u),0x533722);
      }
    }
    x+=lean*Math.cos(a); z+=lean*Math.sin(a);
    distant.turn(x,h-.84,z,.2,.38,.8,0x675030,8,.12);
    const count=low?13:22, n=low?6:12;
    for(let i=0;i<count;i++) {
      const angle=a+2.4*i+r()*.25,u=Math.cos(angle),v=Math.sin(angle),age=i/count;
      const length=(2.8+r())*(1-.35*age**3),lift=.03+age*1.21+r()*.26;
      const col=age<.13?0x78703a:age<.48?0x36522b:age<.82?0x517037:0x7c9246;
      const p=(t,w,dy=0)=>[x+u*t*length+v*w,h+t*length*(lift-.69*t)-Math.abs(w)*.58+dy,z+v*t*length-u*w];
      for(let k=0;k<n;k++) {
        const t=k/n,b=(k+1)/n,width=.13+.34*Math.sin(t*Math.PI);
        plants.face(p(t,-.044),p(b,-.028),p(b,.028),p(t,.044),0x7c833d,.28,.07);
        for(const s of sides) {
          const reach=(.085+.07*r())*(1-t*.76),w=s*width*(.65+.36*r());
          plants.face(p(t,0),p(b,0),p(b+reach,w*.76,-.15),p(t+reach,w,-.09),r()<.26?0x6b813f:col,.32,.4);
        }
      }
    }
    if(!low) for(let i=0;i<7;i++) {
      const b=a+i*2.4;
      distant.turn(x+Math.cos(b)*.32,h-.75+r()*.3,z+Math.sin(b)*.32,.07,.17,.47,i%2?0x87411c:0xb77c2b,6,.24);
    }
  }
  function cypress(x,z,h=6+r()*4) {
    distant.turn(x,0,z,.21,.12,h*.34,0x493425,6);
    const tiers=low?6:9, spokes=low?7:10, spread=h*(.068+.044*r());
    const branch=(i,j,k=1)=>{
      const t=i/tiers,ang=j*TAU/spokes+.15*i;
      const w=spread*k*(1-t**1.7)*(.79+.21*Math.sin(73*j+2*i));
      return [x+w*Math.cos(ang),h*(.19+t*.81)+w*.23*Math.cos(j*13),z+w*Math.sin(ang)];
    };
    for(let i=0;i<tiers;i++) for(let j=0;j<spokes;j++) {
      const c=[0x263d2d,0x304932,0x3d5535,0x4d633b,0x586f42][Math.floor(3.8*i/tiers+1.22*r())];
      const next=(j+1)%spokes;
      plants.face(branch(i,j),branch(i,next),branch(i+1,next),branch(i+1,j),c,.44,1);
      if(!low) plants.face(branch(i,j),branch(i,next),branch(i+.7+r()*.6,j+.5,1.46),null,c,.32,.7);
    }
  }
  return {palm,cypress};
}

// Each live flame, plume and scatter of sparks shares one vertical billboard.
// Deriving the right vector from viewMatrix keeps the base fixed to the bowl
// when the two split-screen cameras look in opposite directions.
function kindle(root,fires,cursed,clock) {
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{uClock:clock,uGlow:{value:new T.Color(cursed?0x399bff:0xff7620)}},
    vertexShader:`
      varying vec2 vPoint;
      varying float vSeed;
      void main(){
        vec3 source=instanceMatrix[3].xyz;
        float k=instanceMatrix[0].x;
        vSeed=dot(source.xz,vec2(2.7,1.1));
        vPoint=vec2(position.x*1.82,position.y*2.54+1.13);
        vec3 right=vec3(viewMatrix[0].x,0.,viewMatrix[2].x);
        vec3 p=source+k*(vPoint.x*right+vec3(0.,vPoint.y,0.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vPoint;
      varying float vSeed;
      uniform float uClock;
      uniform vec3 uGlow;
      float hash(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float t=uClock+vSeed,y=vPoint.y;
        vec2 wind=vec2(vPoint.x,y-t*.94);
        float roll=noise(wind*vec2(5.,3.))-.5;
        float x=vPoint.x-.07*y+.27*y*roll;
        float f=noise(wind*vec2(12.,4.)+roll)-.5;
        float heat=1.-length(vec2(x*4.8,(y-.08)*1.79))+.81*f+.53*roll;
        float mask=smoothstep(-.04,.025,y);
        float flame=smoothstep(-.12,.21,heat)*mask;
        float halo=exp(-8.*length(vec2(x,y-.21)))*.9;
        float smoke=smoothstep(.32,1.06,y)*(1.-smoothstep(1.48,2.36,y))
          *exp(-x*x*11.)*max(.0,.34+.55*roll+.19*f);
        vec2 p=vec2(x*12.,(y-t*.76)*5.);
        float spark=step(.82,hash(floor(p)))*(1.-smoothstep(.02,.18,length(fract(p)-.5)))
          *(1.-smoothstep(.25,1.65,y))*exp(-x*x*5.)*mask;
        float a=min(1.,smoke+halo+flame+spark)*(1.-smoothstep(.67,.9,abs(vPoint.x)));
        if(a<.003) discard;
        vec3 core=mix(uGlow*2.5,vec3(3.,2.58,1.55),smoothstep(.28,.83,heat));
        vec3 light=core*flame+uGlow*(2.*halo+spark*3.)+vec3(.082,.078,.073)*smoke;
        gl_FragColor=vec4(light/max(a,.001),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const flame=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,fires.length);
  const matrix=new T.Matrix4();
  fires.forEach(({x,y,z,k=1},i)=>flame.setMatrixAt(i,matrix.makeScale(k,k,k).setPosition(x,y,z)));
  flame.frustumCulled=false;
  root.add(flame);
}

// All static pieces join the world's shared buffers. Only moving props, water,
// weather and interactive stations need extra draw calls.
export function buildDistrict({map,root,batch,stone,bricks,wood,flags,plants,distant,
  palette,accent,hanging,palm,frieze,cypress,r,low,cursed,surface=matte,fires=[]}) {
  const {pale,sandstone,granite,blue,oxblood,brass,cedar,oak}=palette;
  const {box,turn,face}=stone;
  const {id}=map, gardens=id==='gardens', village=id==='village', harbor=id==='harbor';
  const edge=map.size/2, bazaar=id==='bazaar',oracle=id==='oracle';
  const rotors=[], liquid=batch(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    specular:0x74fff5,shininess:54,transparent:true,opacity:.84}));
  function brazier(x,y,z,wall=0,k=1) {
    if(wall) {
      box(x+.32*wall,y,z,.61,.094,.12,0x473728);
      box(x+.52*wall,y-.2,z,.11,.56,.29,0x705139);
      turn(x,y-.12,z,.03,.12,.16,brass,8);
    } else {
      turn(x,y,z,.34,.26,.12,granite,10);
      turn(x,y+.12,z,.24,.16,.37,0x51402f,12,.18);
      turn(x,y+.36,z,.17,.17,.08,brass,12);
      y+=.45;
    }
    turn(x,y+.04,z,.14*k,.32*k,.19,0x514235,12,.08);
    turn(x,y+.23,z,.32*k,.33*k,.054,brass,12);
    turn(x,y+.284,z,.28*k,.19*k,.034,0x281c1a,12);
    for(let i=0;i<5;i++) turn(x+k*.155*Math.cos(i*2.51),y+.31,z+k*.155*Math.sin(i*2.51),.089,.047,.055,i%2?0x4f2e20:0xb4491b,5);
    fires.push({x,y:y+.345,z,k});
  }
  function ladder({x,z,nx,nz,base,h}) {
    // Standoffs reach the supporting slab under the lip. The rails clear
    // the wall trim and extend slightly above the ledge for the pull-up.
    const piece=(a,y,w,height,tint,depth=.11,out=RUNG_OUT)=>{
      wood.box(x+nx*out+nz*a,y,z+nz*out+nx*a,nx?depth:w,height,nx?w:depth,tint);
    };
    for(const t of sides) {
      piece(t*.45,base,.11,h-base+.21,gardens?0x447944:oak);
      piece(t*.45,base,.146,.137,0x604738,.15);
      piece(t*.45,h+.08,.148,.145,brass,.154);
      piece(t*.45,h-.31,.161,.117,0x705033,.27,.1);
    }
    for(let y=base+FIRST_RUNG;y<h-.075;y+=RUNG_SPACING) {
      const last=y+RUNG_SPACING>=h-.075;
      piece(0,y-RUNG_HEIGHT/2,1.094,RUNG_HEIGHT,last?brass:gardens?0x95b679:0xd3a06b,RUNG_DEPTH);
      if(!low) for(const t of sides) {
        piece(t*.446,y-.063,.126,.126,0x896542,.133);
        piece(t*.446,y-.02,.131,.04,0xcf9c65,.137);
      }
      if(harbor && !last) piece(0,y,.043,RUNG_SPACING,oak);
      if(gardens) piece(.54*Math.sign(Math.cos(y*10)),y-.1,.19,.2,0x729a3b);
    }
  }
  function fronds(x,y,z,size,colour=0x568343) {
    for(let i=0;i<(low?6:10);i++) {
      const u=Math.cos(i*2.4),v=Math.sin(i*2.4),len=size*(.35+.46*r());
      const slope=.51+.76*r(),width=len*(.12+.12*r());
      const p=(a,b)=>[x+u*a*len+v*b,y+len*a*(slope-.48*a)-.28*Math.abs(b),z+v*a*len-u*b];
      for(const s of sides) {
        const tint=i%4===1?0x879543:i%4===0?0x34542b:colour;
        plants.face(p(0,0),p(.46,0),p(.63,s*width),p(.24,s*width*.65),tint,.22,.1);
        plants.face(p(.46,0),p(1,0),p(.63,s*width),null,tint,.22,.1);
      }
    }
  }
  function ivy(x,y,z,s,length) {
    const c=[0x23462a,0x375629,0x556b2d,0x698543];
    const sway=.14*r(),p=(a,b,d)=>[x+a+sway*Math.sin(b*7),y-b,z+s*(d+.04*b)];
    const n=Math.ceil(length/(low?.23:.13));
    const flower=r()>.77;
    for(let j=0;j<n;j++) {
      const u=length*j/n,v=length*(j+1)/n;
      plants.face(p(0,u,0),p(.025,u,0),p(.025,v,0),p(0,v,0),0x44592b);
      for(const k of sides) {
        const w=(.1+.105*r())*(1-.46*j/n)*k,h=u+r()*.07;
        plants.face(p(.01,h,0),p(w,h-.034,.049),p(w*.97,h+.145,.092),p(w*.31,h+.104,.05),c[Math.floor(r()*4)]);
        if(flower && j<4 && r()>.6)
          plants.face(p(w,h,.09),p(w+.052,h+.02,.11),p(w+.063,h+.082,.093),p(w-.03,h+.06,.12),j%2?0xd63361:0xffb0a8);
      }
    }
  }
  // Hand-cut voussoirs and projecting keystone in a local wall frame.
  function arch(buffer,point,inner,outer,depth,n=9) {
    const p=(t,r,d)=>point(r*Math.cos(t),r*Math.sin(t),d);
    for(let i=0;i<n;i++) {
      const a=Math.PI*i/n,b=Math.PI*(i+1)/n,mid=i===(n-1)/2;
      const d=depth+(mid?.067:0),rim=outer+(mid?.065:0);
      buffer.face(p(a,inner,d),p(b,inner,d),p(b,rim,d),p(a,rim,d),mid?0xe1bb82:i%2?0xd4b386:0xe8d3ae,.56,.36);
      buffer.face(p(a,inner,d),p(b,inner,d),p(b,inner,0),p(a,inner,0),0x856848,.54,depth);
      buffer.face(p(a,rim,d),p(b,rim,d),p(b,rim,0),p(a,rim,0),sandstone,.54,depth);
    }
  }
  function arcade(x,z,s) {
    const pane=harbor||village||bazaar;
    const frame=pane?wood:stone,beam=pane?oak:sandstone;
    // Shallow, blocked niches and shutters do not imply an open route.
    for(let j=-1;j<=1;j++) {
      const center=x+2.28*j,front=z+.30*s;
      if(map.ladders?.some(l=>l.nz===s && Math.abs(l.z-front)<.01 && Math.abs(l.x-center)<1.6)) continue;
      const p=(a,b,d)=>[center+a,1.54+b,front+s*d];
      const trim=(a,b,w,h,depth,tint)=>frame.box(center+a,b,front+s*depth*.5,w,h,depth,tint);
      if(pane) {
        trim(0,.74,1.68,1.22,.059,0x34221b);
        for(const k of sides) {
          trim(.785*k,.71,.14,1.35,.19,beam);
          trim(.35*k,.8,.65,1.08,.087,j===0?accent(z):cedar);
          for(let i=0;i<3;i++) trim(.35*k,.87+.41*i,.68,.058,.12,0x624a34);
          frame.face(p(.06*k,-.55,.129),p(.64*k,.24,.129),p(.64*k,.12,.129),p(.06*k,-.67,.129),0xae8455,.94,.1);
        }
        trim(0,1.95,1.96,.15,.24,beam);
        trim(0,.66,1.87,.1,.23,0x9a714f);
        if(village) {
          for(let i=0;i<11;i++) {
            const a=(i-5)*.168;
            face(p(a-.08,.62,.01),p(a+.08,.62,.01),p(a+.08,.48,.38),p(a-.08,.48,.38),i%2?0x9d3e23:0xb9512e);
          }
        }
      } else {
        trim(0,.53,1.14,1.02,.038,0x6f5340);
        for(let i=0;i<9;i++) {
          const a=i*Math.PI/9,b=(i+1)*Math.PI/9;
          face(p(0,0,.039),p(.57*Math.cos(a),.57*Math.sin(a),.039),p(.57*Math.cos(b),.57*Math.sin(b),.039),null,0x6f5340);
        }
        arch(stone,p,.56,.76,.124);
        for(const k of sides) {
          trim(k*.66,.45,.2,1.1,.12,beam);
          trim(k*.66,1.43,.31,.11,.18,pale);
          trim(k*.66,.43,.28,.17,.16,granite);
          trim(k*.33,.54,.04,1.35,.051,0x2d2922);
        }
        trim(0,.42,1.8,.11,.22,sandstone);
        trim(0,.66,.37,.11,.13,brass);
        trim(0,.77,.29,.74,.105,accent(z));
        face(p(-.155,-.01,.126),p(0,.33,.126),p(.155,-.01,.126),p(0,-.25,.126),brass);
      }
    }
    frame.box(x,.078,z+s*.3,7.5,.24,.16,pane?oak:granite);
    frame.box(x,2.35,z+s*.3,7.5,.14,.21,pane?oak:beam);
    for(let i=-3;i<=3;i++) frame.box(x+i*1.12,2.48,z+s*.3,.17,.215,.43,pane?cedar:granite);
  }
  function cornice(x,y,z,w,d,paint) {
    box(x,y,z,w+.04,.13,d+.04,paint);
    box(x,y+.13,z,w+.09,.06,d+.09,brass);
    box(x,y-.037,z,w+.07,.037,d+.07,0x7f6345);
  }
  function glyphs(x,y,z,w,d,h) {
    for(const s of sides) {
      const n=Math.floor(w/.653),height=Math.min(.57,h*.4);
      for(let i=0;i<n;i++) {
        const a=x+(i-(n-1)/2)*.653,b=z+s*(d/2+.014);
        const ink=i%2?0x274544:0x6c4134,red=0x9e492e;
        const p=(u,v)=>[a+s*u*height,y+h*.47+v*height,b];
        const stroke=(x1,y1,x2,y2,c=ink,t=.077)=>{
          const l=Math.hypot(x2-x1,y2-y1),u=(y2-y1)*t*.5/l,v=(x1-x2)*t*.5/l;
          face(p(x1-u,y1-v),p(x2-u,y2-v),p(x2+u,y2+v),p(x1+u,y1+v),c,l*height,t*height);
        };
        switch((i+Math.round(w*2))%5) {
          case 0: // Looped cross
            stroke(0,-.43,0,.09);
            stroke(-.29,.06,.29,.06);
            for(let j=0;j<8;j++) {
              const u=j*TAU/8,v=(j+1)*TAU/8;
              stroke(.14*Math.sin(u),.26-.19*Math.cos(u),.14*Math.sin(v),.26-.19*Math.cos(v),ink,.063);
            }
            break;
          case 1: // Open lotus
            stroke(0,-.44,0,-.015);
            stroke(-.21,-.41,.21,-.41);
            face(p(-.32,.26),p(-.08,.16),p(0,-.11),null,ink);
            face(p(.32,.26),p(.08,.16),p(0,-.11),null,ink);
            face(p(-.083,.23),p(0,.47),p(.083,.23),p(0,-.08),red);
            break;
          case 2: // Painted water sign
            for(let j=-1;j<=1;j++) for(let k=0;k<4;k++) {
              const v=j*.25,t=k%2?-.078:.078;
              stroke(k*.19-.38,v+t,k*.19-.19,v-t,ink,.061);
            }
            break;
          case 3: // Sun above a reed boat
            for(let j=0;j<10;j++) {
              const u=j*TAU/10,v=(j+1)*TAU/10;
              face(p(0,.19),p(.21*Math.sin(u),.19+.21*Math.cos(u)),p(.21*Math.sin(v),.19+.21*Math.cos(v)),null,red);
            }
            face(p(-.42,-.11),p(.42,-.11),p(.22,-.28),p(-.22,-.28),ink);
            stroke(-.19,-.41,.19,-.41);
            break;
          default: // Reed plume
            stroke(-.14,-.4,.09,.41);
            for(let j=0;j<4;j++) stroke(-.083+j*.04,-.16+j*.14,.22+j*.024,-.016+j*.14,ink,.066);
            stroke(-.3,-.41,.14,-.41);
        }
      }
    }
  }
  function fan(x,h,z) {
    const mill=batch(surface('wood'));
    mill.box(0,-.06,0,5.65,.12,.14,oak);
    mill.box(0,-2.825,0,.12,5.65,.14,oak);
    for(const s of sides) {
      for(let i=0;i<6;i++) {
        const v=.68+i*.35;
        mill.box(s*.27,s*v,0,.54,.31,.09,i===1?oxblood:pale);
        mill.box(-s*v,s*.27,0,.31,.54,.09,i===1?oxblood:pale);
      }
    }
    const rotor=mill.finish(root,false);
    rotor.position.set(x,h*.61,z-Math.sign(z)*2.18);
    rotors.push(rotor);
  }
  for(const b of map.blocks) {
    if(b.fort)continue;
    const {kind,x,z,w,d,h,base}=b,paint=accent(z),dy=h-base;
    if(b.ladders) for(const route of b.ladders) ladder(route);
    if(id==='greenwood')continue; // The woodland shares ladders and fire effects only.
    if(w===7.5 && d===.6 && kind!=='tomb') arcade(x,z,Math.sign(z)*(Math.abs(z)<5.5?-1:1));
    if(w===8.5 && d===6) {
      const beam=harbor||village||bazaar?wood:stone;
      for(let i=0;i<6;i++) {
        const a=x+(i-2.5)*1.41;
        beam.box(a,base-.14,z,.21,.15,d+.34,beam===wood?oak:granite);
        for(const s of sides) beam.box(a,base-.26,z+s*2.3,.295,.146,.43,beam===wood?cedar:sandstone);
      }
    }
    switch(kind) {
      case 'step': case 'seating': case 'buttress':
        bricks.box(x,base,z,w,dy-.08,d,id==='forge'||id==='frost'||oracle?pale:0xdbbe92);
        box(x,h-.08,z,w,.08,d,kind==='seating'?pale:sandstone);
        if(kind==='seating') {
          const f=z-Math.sign(z)*d/2;
          box(x,h-.17,f,w,.087,.048,0xa97b48);
          for(const s of sides) {
            const a=x+s*w*.37;
            flags.box(a,h,z,.55,.015,d,paint);
            flags.box(a,h-.27,f,.55,.28,.063,paint);
            for(const t of sides) flags.box(a+t*.21,h+.011,z,.036,.01,d,brass);
          }
        } else if(kind==='step') {
          box(x,h-.097,z,w+.05,.062,d+.05,0xcfa575);
        }
        break;
      case 'post': case 'tower': case 'warehouse':
        wood.box(x,base,z,w,dy,d,cedar);
        for(const v of [.15,dy*.68,dy-.18]) wood.box(x,base+v,z,w+.06,.13,d+.06,oak);
        if(kind==='tower') {
          wood.box(x,h-.31,z,w+.16,.31,d+.16,oak);
          const front=Math.sign(z), banner=b.ladders?.some(l=>l.nz===front)?-front:front;
          hanging(x,h-.45,z+banner*(d/2+.08),1.1,2.6,paint);
          for(const s of sides) for(const k of sides) wood.box(x+s*w/2,0,z+k*d/2,.21,h,.21,oak);
          for(const s of sides) for(const k of sides) {
            const p=(a,y)=>[x+a*w*.48,y,z+s*(d/2+.059)];
            wood.face(p(-k,.35),p(k,h-.43),p(k,h-.87),p(-k,.78),0xb4855c,5.9,.2);
          }
        } else if(kind==='post') {
          // Wound rope and iron collars at each cap.
          for(const s of sides) for(let j=0;j<3;j++) {
            wood.box(x,s>0?h-.34-j*.048:.28+j*.048,z,w+.09,.039,d+.09,j===1?0x99704b:0xd3ae78);
          }
        }
        break;
      case 'deck': case 'planks': {
        wood.box(x,base,z,w,dy,d,kind==='deck'?0xd1a271:0xbb8453);
        for(const s of sides) {
          wood.box(x+s*(w/2-.04),base,z,.12,dy,d,oak);
          wood.box(x,base,z+s*(d/2-.04),w,dy,.12,oak);
        }
        const span=Math.max(w,d),n=Math.ceil(span/.94);
        for(let i=0;i<n;i++) {
          const a=((i+.5)/n-.5)*span;
          if(w>d) wood.box(x+a,base-.054,z,.15,.169,d+.2,cedar);
          else wood.box(x,base-.054,z+a,w+.2,.169,.15,cedar);
          if(!low) for(const s of sides)
            turn(w>d?x+a:x+s*(w/2-.21),h,w>d?z+s*(d/2-.21):z+a,.041,.031,.012,0x433630,6);
        }
        if(kind==='deck') {
          // Raked prow and stern with brass strakes along the waterline.
          for(const s of sides) for(const k of sides) {
            const side=(v,q)=>[x+s*(w/2+.02)*(1-.76*v),q*h,z+k*(d/2+1.5*v)];
            wood.face(side(0,.04),side(0,1),side(1,1),side(1,.45),oak);
            const band=(v,q)=>{const p=side(v,q);p[0]+=.027*s;return p;};
            face(band(0,.8),band(0,.86),band(1,.86),band(1,.8),brass);
            wood.box(x+s*w/2,base-.02,z+k*d*.25,.13,.052,d/2,0x43291c);
            for(let i=0;i<3;i++) wood.box(x+s*w/2,base+.035+i*.045,z+k*d*.25,.13,.024,d/2,i===2?brass:0x966241);
          }
        }
        break;
      }
      case 'wall': case 'crypt': case 'gallery': case 'bench':
        bricks.box(x,base,z,w,dy-.16,d,pale);
        box(x,h-.16,z,w,.16,d,sandstone);
        if(kind==='gallery') {
          cornice(x,base+.03,z,w+.015,d+.015,paint);
          if(w>3 && d<3) {
            // Projecting stone ribs frame the recessed underside above the plaza.
            const bays=Math.ceil(w/1.16);
            for(const s of sides) {
              box(x,base-.106,z+s*(d*.5-.177),w,.13,.273,0xc79d72);
              box(x,base-.104,z+s*(d*.5-.32),w,.053,.075,0x965c3d);
              box(x,h-.215,z+s*d*.5,w,.049,.044,0x704932);
            }
            for(let i=0;i<=bays;i++) {
              const u=x+(i/bays-.5)*(w-.17);
              box(u,base-.131,z,.164,.137,d+.08,sandstone);
              for(const s of sides) box(u,base-.069,z+s*d*.5,.097,.129,.119,brass);
              if(i===bays || low) continue;
              const p=(a,b)=>[u+(w-.17)*.5/bays+a,base-.012,z+b];
              face(p(-.205,0),p(0,-.28),p(.205,0),p(0,.28),paint);
            }
          }
        }
        if(kind==='wall') {
          frieze(x,z,w,d,h-.49,paint);
          for(const s of sides) for(const t of sides) box(x+s*(w/2-.2),.16,z+t*(d/2-.2),.39,h-.7,.39,sandstone);
        }
        if(kind==='bench' || kind==='wall') {
          box(x,base+.04,z,w+.071,.139,d+.071,granite);
          box(x,h-.252,z,w+.065,.069,d+.065,0x956e4e);
          box(x,h-.185,z,w+.121,.084,d+.121,sandstone);
          if(kind==='bench') for(const s of sides) {
            const u=x+s*(w*.5-.25);
            box(u,h-.15,z,.24,.143,d+.131,pale);
            for(const k of sides) box(u,h-.452,z+k*d*.5,.19,.21,.084,paint);
          }
        }
        if(kind==='crypt' && w>5) cornice(x,h-.42,z,w,d,paint);
        break;
      case 'tomb': case 'capstone':
        bricks.box(x,base,z,w,dy,d,kind==='capstone'?brass:0xffce83);
        if(kind==='capstone') {
          box(x,h-.21,z,w,.21,d,brass);
          box(x,h-.48,z,w+.04,.14,d+.04,blue);
        }
        if(w>1 && !oracle) glyphs(x,base,z,w,d,dy);
        cornice(x,h-.2,z,w,d,blue);
        break;
      case 'garden': case 'aqueduct': {
        const canal=kind==='aqueduct';
        bricks.box(x,base,z,w,dy,d,canal?0x99cfc1:0xbbcc9d);
        cornice(x,h-.28,z,w,d,blue);
        if(canal) {
          liquid.box(x,h,z,w-.3,.064,d-.3,0x419c9f);
          for(const s of sides) {
            if(w>d) box(x,h,z+s*(d/2-.081),w,.085,.162,0xbec6a1);
            else box(x+s*(w/2-.081),h,z,.162,.085,d,0xbec6a1);
          }
        } else {
          box(x,h-.09,z,w+.018,.099,d+.018,0x6b813e);
          for(const s of sides) {
            const f=x+s*(w/2-.12);
            for(let i=0;i<=d;i+=.75) {
              const a=z+i-d/2;
              if(!b.ladders?.some(l=>l.nx===s && Math.abs(l.z-a)<.96)) fronds(f,h,a,.6);
            }
            for(let i=.07;i<w;i+=low?.46:.29) {
              const v=x+i-w/2, l=Math.min(dy,.21+r()**2*1.62), a=z+s*(d/2+.084);
              if(!map.ladders?.some(route=>route.nz===s && Math.abs(route.z-a)<.1 &&
                  Math.abs(route.x-v)<.8)) ivy(v,h,a,s,l);
            }
          }
          if(h>5 && base===0 && !b.ladders?.some(l=>l.nx===Math.sign(x))) {
            const s=Math.sign(x),outside=x+s*(w/2+.11);
            box(outside,h-.11,z,.34,.116,1.33,granite);
            liquid.box(outside,h+.008,z,.4,.04,1.14,0x52a7a3);
            // A parabolic lip gives way to a fan of flowing strands.
            for(let i=0;i<13;i++) {
              const u=(i/13-.5)*1.14,v=u+.096,speed=.57+r()*.16;
              const p=(t,b)=>[outside+s*(.17+speed*t+.03*Math.sin(t*11+i)),h+.04-(h+.01)*t*t,z+b*(1+.49*t)];
              for(let j=0;j<7;j++) {
                const a=j/7,b=(j+1)/7;
                liquid.face(p(a,u),p(a,v),p(b,v),p(b,u),j>5||i%5===0?0xa1deda:0x66bcc3);
              }
            }
            liquid.turn(outside+s*.79,.012,z,1.12,1.05,.031,0x43898f,23,.1);
            for(let i=0;i<21;i++) liquid.turn(outside+s*(.45+r()*.71),.042,z+r()*1.62-.81,.24,.08,.16*r(),0xe4ffea,7);
          }
        }
        break;
      }
      case 'mill': case 'adobe':
        box(x,base,z,w,dy,d,kind==='mill'?0xf3d8af:0xca8656);
        wood.box(x,h-.25,z,w+.08,.2,d+.08,oak);
        for(const s of sides) {
          wood.box(x+s*(w/2-.08),base,z,.16,dy,d+.04,cedar);
          if(w>3 && d>2) for(const t of sides) {
            const a=x+t*w*.24, f=z+s*(d/2+.036);
            box(a,1.16,f,.76,.85,.07,0x443431);
            for(let i=-1;i<=1;i++) wood.box(a+i*.24,1.16,f+s*.04,.07,.85,.08,oak);
          }
        }
        if(kind==='mill') fan(x,h,z);
        break;
      case 'farm':
        box(x,base,z,w,dy,d,0x77553c);
        for(let i=0;i<6;i++) {
          liquid.box(x+i-w/2+.15,h,z,.18,.014,d,0x40a8a0);
          for(let j=0;j<10;j++) fronds(x+i-w/2+.55,h,z+j*.5-d/2+.2,.73,0x9cb13b);
        }
        break;
      case 'fence':
        for(const v of [.13,.58]) wood.box(x,v,z,w,.21,d,cedar);
        for(let i=.25;i<Math.max(w,d);i+=1.2)
          wood.box(w>d?x+i-w/2:x,0,d>w?z+i-d/2:z,.22,h,.22,oak);
        break;
      case 'hay':
        box(x,base,z,w,dy,d,0xdca95c,.965);
        for(const s of sides) {
          for(const f of [-.046,.046]) box(x+s*w*.32+f,base,z,.067,dy+.015,d+.02,0x876336,.965);
          if(!low) for(let j=0;j<98;j++) {
            const u=x+w*(r()-.5)*.97,v=.04+(dy-.1)*r(),l=.08+r()*.31;
            const p=(a,b)=>[u+a,v+b,z+s*(d/2*(1-.035*(v+b)/dy)+.009)];
            face(p(-l/2,.01),p(l/2,.057),p(l/2,.04),p(-l/2,0),j%2?0xffdd8d:0xaa7338);
          }
        }
        break;
    }
  }
  // Dress the skyline beyond the collision boundary. Local coordinates keep
  // the curved Colosseum arcade and its arches aligned at every angle.
  function colosseum(s) {
    const radius=edge*Math.SQRT2+2,span=radius*Math.tan(Math.PI/44);
    for(let i=-11;i<11;i++) {
      const a=i*TAU/44,u=s*Math.sin(a),v=s*Math.cos(a);
      const p=(x,y,d)=>[u*(radius-d)+v*x,y,v*(radius-d)-u*x];
      const trim=(x,y,w,h,d,c)=>{
        distant.face(p(x-w,y,d),p(x+w,y,d),p(x+w,y+h,d),p(x-w,y+h,d),c,w*2,h);
        distant.face(p(x-w,y,d),p(x+w,y,d),p(x+w,y,0),p(x-w,y,0),0x946f56,w*2,d);
      };
      distant.face(p(-span,0,0),p(span,0,0),p(span,3.9,0),p(-span,3.9,0),0xb88e67);
      for(let j=0;j<2;j++) {
        const y=3.9+j*4.58;
        for(const k of sides) {
          const edge=span*k;
          distant.face(p(edge,y,0),p(edge,y+4.58,0),p(1.31*k,y+4.58,0),p(1.31*k,y,0),0xd5ae82,1.18,4.58);
          distant.face(p(1.31*k,y,0),p(1.31*k,y+2.48,0),p(1.31*k,y+2.48,-1.58),p(1.31*k,y,-1.58),0x8e7258,1.58,2.48);
        }
        const [x,,z]=p(-span,0,.06);
        distant.turn(x,y,z,.38,.31,3.89,0xe2c49a,8,.08);
        distant.turn(x,y+3.89,z,.33,.53,.29,pale,8);
        const point=(x,h,d)=>p(x,y+2.53+h,d);
        arch(distant,point,1.3,1.63,.27,low?7:11);
        for(let k=0;k<8;k++) {
          const a=Math.PI*k/8,b=Math.PI*(k+1)/8;
          const crown=angle=>point(Math.cos(angle)*1.32,Math.sin(angle)*1.32,0);
          const top=angle=>point(Math.cos(angle)*1.32,2.05,0);
          distant.face(crown(a),crown(b),top(b),top(a),0xd5ae82);
        }
        trim(0,y,span,.22,.3,0xab8057);
        trim(0,y+4.18,span,.4,.52,pale);
      }
      trim(0,13.06,span,.43,.11,0xc99c6b);
      if(i%2===0) {
        const [x,,z]=p(-span,0,.61);
        distant.turn(x,12.87,z,.093,.062,3.1,oak,6);
        flags.face(p(-span,15.89,.61),p(-span+2.56,15.56,.84),p(-span,14.96,.61),null,accent(z));
        flags.face(p(-span-.51,12.72,.61),p(-span+.51,12.72,.61),p(-span+.51,9.84,.61),p(-span-.51,9.84,.61),accent(z));
        flags.face(p(-span-.51,9.84,.61),p(-span+.51,9.84,.61),p(-span,9.19,.61),null,brass);
      }
    }
  }
  if(id!=='greenwood')for(const s of sides) {
    // Gate jambs, recessed vault lights and a distinct silhouette on each horizon.
    for(const t of sides) {
      brazier(s*10.51,1.02,s*5.5+t*2.54,s,.85);
      brazier(s*18.49,1.16,s*5.5+t*1.5,s,.83);
      hanging(s*10.88,2.56,s*5.5+t*2.54,.78,.38,accent(s),true);
      if(!harbor||s>0)brazier(t*edge/5,3.64,s*(edge+.6),0,1.36);
    }
    if(id==='valley') {
      for(const t of [-1,0,1]) {
        const count=t?21:32,x=(edge+2)*t,z=(edge+(t?27:20))*s;
        for(let i=0;i<count;i++) {
          const w=(count-i)*1.07;
          distant.box(x,i*.65,z,w,.65,w,i===count-1?brass:i%3===0?0xd4a168:0xe6b878,1-.91/w);
        }
        distant.box(x,.65*count,z,1.02,1.35,1.02,brass,.01);
      }
      for(const t of sides) {
        const x=t*8,z=(edge+3)*s;
        distant.box(x,0,z,4,1.7,4,0xc99559,.85);
        distant.box(x,1.7,z,2.43,9.83,2.43,0xd8a16a,.71);
        distant.box(x,11.53,z,1.76,1.72,1.76,brass,.008);
        for(let i=0;i<8;i++) {
          const y=2.3+i*1.1,f=z-s*(1.229-i*.038);
          distant.box(x,y,f,.19,.58,.084,0x624638);
          distant.box(x,y+.35,f,.7,.103,.084,0x684932);
        }
      }
      for(const x of [-14,14]) palm(x,(edge+5)*s,9.5);
    } else if(id==='colosseum') {
      colosseum(s);
    } else if(village) {
      for(let i=0;i<13;i++) cypress((i-6)*edge/6,s*(edge+4+r()*4),6+r()*8);
      for(let i=-2;i<=2;i++) {
        const x=i*9,z=(edge+10)*s,h=5.1+r()*4.3;
        distant.box(x,0,z,7.18,h,5.7,0xdfaf7a);
        distant.box(x+2.15,h,z,1.12,2.03,1.19,0xb57657);
        for(const t of sides) {
          const p=(a,b)=>[x+t*4.06*a,h+1.74*(1-a),z+3.27*b];
          distant.face(p(0,1),p(0,-1),p(1,-1),p(1,1),0xa3492d,6.54,4.42);
          distant.face(p(0,-s),p(1,-s),[x,h,z-s*3.27],null,0xe6b983);
          distant.box(x+t*1.53,h-2.4,z-s*2.87,1.13,1.6,.12,0x583a2a);
          distant.box(x+t*1.53,h-2.56,z-s*2.92,1.52,.17,.24,0x90603a);
        }
      }
    } else if(gardens) {
      for(let i=0;i<4;i++) {
        const w=38-i*6,y=i*3.25,f=(edge+2.5+i)*s;
        distant.box(0,y,(edge+10)*s,w,3.25,15-i*2,0xd69e5c);
        distant.box(0,y+2.74,(edge+10)*s,w+.71,.32,15.58-i*2,0x427a6b);
        distant.box(0,y+3.06,(edge+10)*s,w+.87,.2,15.75-i*2,0x8fa04d);
        for(let j=-w/2+1;j<w/2;j+=2.2) {
          distant.box(j,y+.04,f,.44,2.69,.61,sandstone);
          if(!low) ivy(j,y+3.26,f-.51*s,-s,.66+r()*1.6);
          fronds(j,y+3.24,f-.17*s,1.73);
        }
      }
      for(let i=-3;i<=3;i++) palm(i*5,(edge+3)*s,8+r()*6);
    } else if(harbor) {
      fires.push({x:s*19,y:13.6,z:-edge-8,k:2.85});
    } else if(id==='citadel') {
      for(const t of sides) {
        const x=18*t,z=(edge+7)*s;
        distant.box(x,0,z,6.3,7.58,6.3,0xc69262,.84);
        distant.box(x,7.58,z,6.1,.67,6.1,pale);
        for(const u of sides) for(const v of sides) {
          distant.turn(x+2*u,8.25,z+2*v,.39,.29,2.91,pale,10,.16);
          distant.turn(x+2*u,10.93,z+2*v,.29,.48,.28,brass,10);
        }
        distant.box(x,11.21,z,6.35,.44,6.35,sandstone);
        distant.box(x,11.65,z,6.55,2.8,6.55,0x974226,.02);
        distant.turn(x,14.45,z,.19,.016,1,brass);
        hanging(x,7.91,z-3.26*s,1.81,3.82,accent(z));
      }
    }
    if(cursed) for(let i=-4;i<=4;i++) {
      const x=s*(edge+.6),z=i*edge/5,sea=harbor&&s===1;
      if(!sea)brazier(x,4.24,z,0,2.08);
    }
  }
  const time={value:0};
  const streams=liquid.finish(root,false);
  if(streams) {
    streams.material.depthWrite=false;
    streams.material.forceSinglePass=true;
    streams.material.onBeforeCompile=shader=>{
      shader.uniforms.uTime=time;
      // Work in world coordinates so corresponding ripples line up in all views.
      const fields='varying vec3 vStream; varying float vDrop;\n';
      shader.vertexShader=fields+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vStream=position;
        vDrop=1.-abs(normal.y);
      `);
      shader.fragmentShader='uniform float uTime;\n'+fields+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=vStream.xz;
        float t=uTime;
        float bend=sin(p.x*6.7+p.y*5.23+t*1.6)+sin(p.x*10.2-p.y*12.4-t*2.);
        float glint=sin(p.x*17.+t*2.1+bend)*cos(p.y*23.-t*2.5+.48*bend);
        float sheet=sin(vStream.y*7.+t*23.+sin(p.y*32.));
        float streak=sin(p.y*96.+sheet*.43)+.7*sin(p.y*39.+t*1.6);
        float drop=smoothstep(.3,.82,vDrop);
        diffuseColor.rgb*=1.+mix(.31*glint,.21*streak+.18*sheet,drop);
        diffuseColor.rgb+=vec3(.41,.61,.58)*mix(smoothstep(.81,1.,glint),smoothstep(.8,1.6,streak),drop);
        diffuseColor.a=mix(.82,.68+streak*.13,drop);
      `);
    };
  }
  kindle(root,fires,cursed,time);
  return t=>{
    time.value=t;
    for(const rotor of rotors) rotor.rotation.z=t*.72;
  };
}

export function stationModels(root,map,batch,surface=matte) {
  const gilt=0xffb44b, timber=0x663828, dark=0x203445, jade=0x50d3a5;
  const stations=map.stations.map((s,i)=>{
    const {type,x,z}=s;
    const wall=map.blocks.find(b=>b.station===i);
    const body=batch(surface(wall||type==='chest'?'wood':'stone'));
    const {box,turn,face}=body;
    const gold=type==='district'?0xd67d41:gilt;
    if(wall) {
      if(type==='barricade') {
        for(const k of sides) {
          box(k*1.3,0,0,.24,1.65,.4,dark);
          box(k*1.3,1.54,0,.28,.11,.42,0xbd834c);
          for(let j=0;j<5;j++) box(k*1.3,.32*j+.1,0,.084,.084,.42,0xd5a275);
          const p=(u,h)=>[u,1.18*u*k+h,k*.178];
          face(p(-.59,.74),p(.59,.74),p(.59,.94),p(-.59,.94),0xb07546,1.97,.19);
        }
        for(let j=0;j<5;j++) box(0,.32*j,0,3.8,.26,.27,j%2?0xba8153:timber);
      } else {
        for(let j=0;j<14;j++) box(0,0,(j-6.5)*.285,.37,2.7,.273,j%3?timber:0x774732);
        for(const k of sides) {
          for(const h of [.32,1.91,2.47]) {
            box(0,h,k, .49,.146,1.988,0x997243);
            for(let j=0;j<6;j++) box(0,h+.044,k*(.24+j*.29),.515,.06,.06,gold);
          }
          for(let j=0;j<3;j++) box(0,0,k*(.09+j*.88),.48,2.7,.13,dark);
          box(0,1.06,k*.19,.56,.34,.18,gold);
          for(const f of sides) {
            const p=(a,r,d)=>[f*d,1.22+Math.cos(a)*r,.74*k+Math.sin(a)*r];
            for(let j=0;j<16;j++) {
              const a=j*TAU/16,b=(j+1)*TAU/16;
              face(p(a,.28,.274),p(b,.28,.274),p(b,.34,.274),p(a,.34,.274),gold);
              face(p(a,.3,.272),p((a+b)/2,.52,.243),p(b,.3,.272),null,j%2?0x9d6b3d:gold);
              face(p(a,.28,.271),p(b,.28,.271),p(0,0,.366),null,j%2?dark:0x374551);
            }
            box(.363*f,1.162,k*.74,.054,.118,.118,gold);
          }
        }
      }
    } else if(type==='chest') {
      box(0,.06,0,1.24,.53,.78,timber);
      for(const h of [.06,.54]) box(0,h,0,1.28,.067,.82,0xc28a43);
      // Riveted hoops follow the barrel lid instead of intersecting it.
      const p=(a,x,r)=>[x,.608+Math.sin(a)*r*.84,Math.cos(a)*r];
      for(let j=0;j<12;j++) {
        const a=j*Math.PI/12,b=(j+1)*Math.PI/12;
        face(p(a,-.63,.4),p(a,.63,.4),p(b,.63,.4),p(b,-.63,.4),j%3?0x8e573d:0x744328,1.26,.1);
        for(const k of sides) {
          face(p(a,.63*k,.4),p(b,.63*k,.4),p(a,.63*k,0),null,timber);
          face(p(a,.4*k,.418),p(a,.5*k,.418),p(b,.5*k,.418),p(b,.4*k,.418),gold);
        }
      }
      for(const k of sides) {
        box(k*.45,.042,0,.1,.58,.838,0xe8a94f);
        box(0,.412,k*.424,.226,.285,.06,gilt);
        box(0,.475,k*.456,.06,.096,.033,dark);
        for(const f of sides) {
          box(.46*k,0,.27*f,.18,.105,.16,dark);
          for(let j=0;j<3;j++) box(k*.45,.126+j*.182,.421*f,.042,.042,.016,0x624535);
        }
      }
    } else if(type==='fountain') {
      turn(0,0,0,.86,.78,.18,dark,18);
      turn(0,.18,0,.68,.48,.12,gilt,18);
      turn(0,.3,0,.48,.79,.29,0x536475,24,.1);
      turn(0,.59,0,.79,.78,.066,gilt,24);
      turn(0,.656,0,.71,.71,.017,0x268477,24);
      turn(0,.67,0,.23,.11,.38,dark,16,.12);
      turn(0,1.05,0,.11,.29,.17,gilt,16,.09);
      turn(0,1.22,0,.284,.034,.18,0x78beae,12);
      for(let j=0;j<8;j++) {
        const a=TAU*j/8,u=Math.cos(a),v=Math.sin(a);
        const p=(t,w)=>[u*(.21+.38*t)+v*w,1.25+.39*t-.96*t*t,v*(.21+.38*t)-u*w];
        for(let k=0;k<6;k++) {
          const a=k/6,b=(k+1)/6;
          face(p(a,-.022),p(a,.022),p(b,.022),p(b,-.022),0x9be7ef);
        }
      }
    } else {
      turn(0,0,0,.65,.56,.149,dark,12);
      turn(0,.149,0,.56,.462,.092,gilt,12);
      turn(0,.241,0,.455,.36,.539,dark,24,.12);
      turn(0,.78,0,.39,.51,.17,gilt,16);
      turn(0,.95,0,.51,.44,.06,0x364654,16);
      const c=type==='revive'?jade:type==='upgrade'?0xff8840:0x72b8fd;
      for(let j=0;j<8;j++) {
        const a=j*TAU/8;
        turn(.41*Math.sin(a),.25,.41*Math.cos(a),.041,.018,.54,0xdcac70,6);
      }
      if(type==='revive') {
        box(0,1,0,.19,.7,.16,c);
        box(0,1.26,0,.69,.19,.16,c);
      } else {
        turn(0,1.02,0,.01,.28,.34,c,5);
        turn(0,1.36,0,.28,0,.36,c,5);
      }
    }
    const model=body.finish(root,true);
    model.position.set(wall?.x??x,0,wall?.z??z);
    const aura=batch(glow());
    const col=type==='fountain'||type==='revive'?jade:type==='blessing'?0x71c6ff:gilt;
    aura.turn(0,0,0,.009,.13,.21,col,4);
    aura.turn(0,.21,0,.13,0,.21,col,4);
    if(type==='fountain') for(let j=0;j<12;j++) {
      const a=j*TAU/12;
      aura.turn(.55*Math.sin(a),-1.181+.066*Math.cos(5*a),.55*Math.cos(a),.016,.009,.046,0x85e9d1,4);
    }
    const beacon=aura.finish(root,false);
    beacon.position.set(x,1.85,z);
    const [title,cost]=shop[type];
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=82;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='rgba(8,16,21,.95)';ctx.beginPath();ctx.roundRect(2,2,508,78,9);ctx.fill();
    ctx.strokeStyle='#be9055';ctx.lineWidth=3;ctx.stroke();
    ctx.textBaseline='middle';ctx.font='bold 33px sans-serif';
    ctx.fillStyle='#f5e4c7';ctx.fillText(title,24,43,323);
    ctx.fillStyle='#a58652';ctx.fillRect(362,14,2,54);
    ctx.fillStyle='#f4c477';ctx.textAlign='right';ctx.fillText(String(cost),487,43,99);
    const labelMap=new T.CanvasTexture(canvas);
    labelMap.colorSpace=T.SRGBColorSpace;
    const label=new T.Sprite(new T.SpriteMaterial({map:labelMap,depthWrite:false,toneMapped:false}));
    label.position.set(x,type==='chest'?1.85:2.48,z);
    label.scale.set(2.45,.39,1);
    // Clamp billboard size separately for each camera, especially in narrow splits.
    label.onBeforeRender=(_renderer,_scene,camera)=>{
      const d=camera.position.distanceTo(label.position);
      const size=Math.min(1,d*.14);
      label.scale.set(2.45*size,.39*size,1);
      label.updateMatrixWorld(true);
    };
    root.add(label);
    return {model,beacon,wall,type,label};
  });
  function update(t,state){
    for(let i=0;i<stations.length;i++) {
      const {model,beacon,wall,type,label}=stations[i];
      const open=state?state.open.includes(i):type==='barricade';
      model.visible=wall?!open:type!=='chest'||i===(state?.chest??3);
      stations[i].active=beacon.visible=type==='barricade'?open:model.visible;
      stations[i].tag=label.visible=!!state && beacon.visible && !(type==='fountain' && open);
      beacon.rotation.y=t*2.3;
      beacon.position.y=(wall?1.8:type==='chest'?1.2:1.95)+.09*Math.sin(t*2+i);
    }
  }
  // Walk-through shrines lower their ornaments under the eye line at
  // arm's length. Each local camera gets its own view of the same shrine.
  const eyeSpace=new T.Vector3(),inverse=new T.Quaternion();
  function frame(cam){
    const half=Math.tan(cam.fov*Math.PI/360);
    inverse.copy(cam.quaternion).invert();
    for(const {model,beacon,label,wall,active,tag} of stations){
      const d=Math.hypot(beacon.position.x-cam.position.x,beacon.position.z-cam.position.z);
      beacon.visible=active&&d>1.42;
      label.visible=tag&&d>2.37;
      if(label.visible){
        eyeSpace.copy(label.position).sub(cam.position).applyQuaternion(inverse);
        const span=-eyeSpace.z*half,scale=Math.min(1,eyeSpace.length()*.14);
        label.visible=Math.abs(eyeSpace.x)+1.23*scale<span*cam.aspect&&
          Math.abs(eyeSpace.y)+.2*scale<span;
      }
      if(wall||!model.visible)continue;
      const t=Math.max(0,Math.min(1,(d-.53)/1.17));
      model.position.y=-1.58*(1-t*t*(3-2*t));
      model.updateMatrixWorld(true);
    }
  }
  return {update,frame};
}

export function skyEffects({root,r,low,key,scene,weather,cursed,port,edge,forge,frost}) {
  const sand=weather==='sand', rain=weather==='rain'||weather==='storm';
  const base=key.intensity, fog=scene.fog, density=fog.density;
  const natural=fog.color.clone(), sandColor=new T.Color(cursed?0x873f26:0xd49a52);
  const count=(low?560:1650)*(rain?4:sand||frost?2:1),span=edge+1;
  const positions=Float32Array.from({length:count*3},(_,i)=>i%3===1?r()*15:(r()*2-1)*span);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  const mat=new T.PointsMaterial({color:0xffd78a,size:.04,transparent:true,opacity:.64,depthWrite:false});
  const clock={value:0}, velocity={value:new T.Vector3()}, streak={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uClock=clock;
    shader.uniforms.uWind=velocity;
    shader.uniforms.uRain=streak;
    shader.uniforms.uRadius={value:span};
    const fields='uniform float uRain; varying float vScatter; varying vec2 vDir;\n';
    shader.vertexShader=fields+'uniform float uClock, uRadius; uniform vec3 uWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      vScatter=.5+.5*sin(position.x*17.4+position.z*8.1);
      transformed+=uClock*uWind*(.78+.39*vScatter);
      transformed.xz+=.25*vec2(sin(position.y+uClock),cos(position.x+uClock*.72))*(1.-uRain);
      vec3 offset=vec3(uRadius,0.,uRadius);
      transformed=mod(transformed+offset,offset*2.+vec3(0.,15.,0.))-offset;
      vec2 dir=(viewMatrix*vec4(uWind,0.)).xy*vec2(1.,-1.);
      vDir=dir/max(.001,length(dir));
    `).replace('#include <worldpos_vertex>',`
      gl_PointSize=clamp(gl_PointSize*(.61+.69*vScatter),1.5+uRain*5.,12.+uRain*36.);
      #include <worldpos_vertex>
    `);
    shader.fragmentShader=fields+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=gl_PointCoord*2.-1.;
      vec2 along=vec2(dot(p,vDir),dot(p,vec2(-vDir.y,vDir.x))*15.);
      float dist=length(mix(p,along,uRain));
      diffuseColor.a*=(1.-smoothstep(.03,1.,dist))*(.29+.71*vScatter);
      if(diffuseColor.a<.007) discard;
    `);
  };
  const motes=new T.Points(geometry,mat);
  motes.frustumCulled=false;
  root.add(motes);
  return (t,m,pressure=0,ambient=true)=>{
    const state=m?.zstate, dust=sand||state?.boss==='The Fallen Pharaoh';
    // Preserve the chosen weather while dropping incidental motes first.
    // Keep the storm and boss cues even on the lowest effects budget.
    motes.visible=rain||dust||ambient;
    geometry.setDrawRange(0,Math.floor(count*(pressure>=2?.25:pressure?.55:1)));
    const gale=cursed&&port?Math.max(0,Math.sin(t*.32)):0;
    clock.value=t;
    mat.color.set(dust?0xffc870:rain?0xbce1ff:frost?0xecfaff:forge||cursed?0xff7850:0xffdb93);
    streak.value=rain&&!dust?1:0;
    mat.size=dust?.071:rain?.66:frost?.103:.041;
    if(dust) velocity.value.set(4.3,-.68,.87);
    else if(rain) velocity.value.set(-3.1,-12.8,1.55);
    else if(frost) velocity.value.set(.85,-1.48,.42);
    else velocity.value.set(.52,forge?.91:cursed?.59:-.11,.31);
    fog.color.copy(natural).lerp(sandColor,dust?.91:0);
    fog.density=density+(dust?.014:0)+gale*.012+.0015*Math.sin(.8*t);
    const flash=(rain||cursed) && Math.cos(.46*t+1)>.997 ? Math.max(0,Math.cos(33*t)) : 0;
    key.intensity=base+flash*2.7-(state?.wave>=16?.22:0);
  };
}
