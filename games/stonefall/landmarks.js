// These district details share the static arena batches. Only the inlaid glass,
// passage signs and hot metal need an unlit surface (one draw per viewport).
const tau=Math.PI*2,sides=[-1,1];
const regions={
  greenwood:{granite:0x636461,sandstone:0xcba779,cedar:0xb87043,oak:0x674337,
    oxblood:0xb13236,blue:0x2b8078,haze:0xb8d7c5,bounce:0xced19a,sun:0xffe7af},
  harbor:{sandstone:0xf0d7ac,haze:0xdad8c2,sun:0xfff2df},
  gardens:{sandstone:0xe2ce96,granite:0x637255,blue:0x167d73},
  valley:{pale:0xf5d3a2,granite:0x966b50,blue:0x235d91},
  village:{pale:0xf4d1a6,granite:0x94745a,blue:0x386944},
  colosseum:{granite:0x8e6960,sandstone:0xf5c48e,oxblood:0x941932},
  forge:{pale:0x766f71,drum:0x968985,sandstone:0xbc7b52,granite:0x423942,
    brass:0xff9950,blue:0x286066,oxblood:0x9f3823,haze:0xc78b77,bounce:0xfa7648,sun:0xffcf95},
  oracle:{pale:0xccddfb,drum:0x9eb4e5,sandstone:0x8c9dc8,granite:0x515584,
    blue:0x225e9d,oxblood:0x7a4192,brass:0xffdc96,haze:0xb6bce5,bounce:0xa8a2eb,sun:0xecefff},
  bazaar:{pale:0xffdb9e,granite:0xad603d,sandstone:0xe49a55,cedar:0xb66b44,
    blue:0x008d90,oxblood:0xbc2b55,brass:0xffcc52,haze:0xf6c995},
  frost:{pale:0x9aaec1,drum:0xbccde1,sandstone:0xf7ffff,granite:0x495671,
    blue:0x15558b,oxblood:0x933955,cedar:0x70574c,oak:0x463641,
    brass:0xe8cb87,haze:0xd1e5fc,bounce:0xb1cbef,sun:0xf4fbff}
};
export function districtPalette(id){
  return {pale:0xfffffa,drum:0xfaf5e7,sandstone:0xeebc87,granite:0x8a7462,blue:0x216675,
    oxblood:0xa13824,brass:0xf9bb60,cedar:0x965c39,oak:0x653b26,
    haze:0xe3cca8,bounce:0xf6bb82,sun:0xffe5bb,...regions[id]};
}

// Broad, overlapping fans of needles with a broken snow line. Vary the
// length and pitch around each tree so even the distant silhouettes branch.
function fir(buf,r,low,x,z,h){
  const tiers=low?5:7,n=low?5:7;
  const lean=.055*h*(r()-.5),season=r();
  buf.turn(x,0,z,.026*h,.008*h,.9*h,0x453336,6);
  buf.turn(x,.19*h,z,.116*h,.004*h,.82*h,0x1e3841,7);
  for(let k=0;k<tiers;k++){
    const t=k/(tiers-1),y=h*(.19+.69*t);
    const radius=h*(.21-.151*t),high=h*(.215-.083*t);
    const offset=season+k*2.24+.32*r();
    for(let i=0;i<n;i++){
      const a=offset+tau*i/n,spread=.73*tau/n;
      const len=radius*(.78+.36*r()),dip=high*(.55+.31*r());
      const top=[x+lean*t,y+high,z];
      const at=(d,f,l)=>[x+lean*t+len*f*Math.cos(a+d*spread),
        y+high-f*dip+l*high,z+len*f*Math.sin(a+d*spread)];
      const l=at(-1,.69,-.32),tip=at(.12,1.1,-.26),b=at(1,.74,-.34);
      const ridge=at(-.05,.83,.015);
      const shade=(i+k)%3;
      buf.face(top,l,tip,ridge,[0x154448,0x193944,0x26565b][shade]);
      buf.face(top,ridge,tip,b,[0x21474a,0x1c3b48,0x163342][shade]);
      const cover=.72+r()*.18;
      const left=at(-.79,cover*.88,-.09),right=at(.83,cover*.79,-.096);
      const nose=at(.07,cover+.075,-.019);
      const crest=at(-.15,cover*.65,.116);
      buf.face(top,left,nose,crest,[0xc7dff4,0xe9f5ff,0xc1ddf6][shade]);
      buf.face(top,crest,nose,right,[0x98b5db,0xb1c9e0,0x93b5de][shade]);
      if(!low){
        buf.face(left,at(-.67,cover*.94,-.24),nose,null,0x739fca);
        buf.face(nose,at(.46,cover*.92,-.18),right,null,0x668cb0);
        buf.face(l,at(-.5,.98,-.46),tip,null,0x112f35);
        buf.face(tip,at(.62,.99,-.39),b,null,0x1b3a42);
      }
    }
  }
}

export function landmarks({map,edge,palette,accent,low,r,stone,wood,distant,flags,metal,luminous,fires}){
  const {id}=map,{pale,sandstone,granite,brass,oak}=palette;
  const forge=id==='forge', frost=id==='frost', oracle=id==='oracle', bazaar=id==='bazaar';
  const {box,turn}=distant;
  const glow=oracle?0x98efff:forge?0xff6a1c:0xffc863;
  for(const {x,z,w,d,h,base,kind,slide} of map.blocks){
    if(slide) for(const s of sides){
      // Downward chevrons are attached to the lintel, never in the opening.
      const front=z+s*(d*.5+.11),y=(base+h)/2,scale=Math.min(.23,(h-base)*.41);
      metal.box(x,y-scale,front,w,.025,.05,brass);
      for(const i of [-1,0,1]) for(const a of sides){
        const p=(u,v)=>[x+i*w*.285+a*.27*u,y+scale*v,front+.028*s];
        luminous.face(p(0,-.72),p(1,.29),p(1,.78),p(0,-.23),0x5dffee);
      }
    }
    if(frost && (kind==='tower'||kind==='wall'||kind==='crypt'||kind==='bench')){
      stone.box(x,h-.045,z,w+.07,.049,d+.07,sandstone,.972);
      if(!low && h>1.9) for(const s of sides) for(let a=-w/2+.15;a<w/2;a+=.19+r()*.27){
        const end=z+s*(d/2+.061);
        stone.turn(x+a,h-.08,end,.061,.046,.04,0xe2f5ff,5);
        const len=.11+r()**2*.45;
        stone.turn(x+a,h-.08-len,end,.006,.061,len,0xbedfff,5);
      }
    }
    if(forge && kind==='wall'){
      for(const s of sides){
        const zz=z+s*(d/2+.04);
        metal.box(x,.38,zz,w-.18,.52,.056,granite);
        const bars=Math.max(2,Math.floor(w/.2));
        for(let i=1;i<bars;i++)
          luminous.box(x+(i/bars-.5)*(w-.32),.44,zz+.034*s,.068,.36,.028,i%3?0xff6e24:0xffa935);
      }
    }
  }

  if(id==='greenwood')return;
  // Stonework in the spaces between perimeter piers. Use a local wall frame
  // to keep relief shallow along both axes and away from the play space.
  for(const s of sides) for(const side of [true,false]){
    if(id==='harbor' && (side?s===1:s===-1))continue;
    for(let i=-5;i<5;i++){
      const mid=edge*(i+.5)/5,base=side?1.64:1.32,tint=accent(side?mid:s);
      const p=(a,b,k=.024)=>side?[s*(edge-k),base+b,mid+a]:[mid+a,base+b,s*(edge-k)];
      const plaque=(a,b,w,h,c,k=.024,buf=stone)=>buf.face(p(a,b,k),p(a+w,b,k),p(a+w,b+h,k),p(a,b+h,k),c,w,h);
      const length=edge/5-1.56;
      plaque(-length/2,-.53,length,1.06,granite);
      plaque(-length/2+.07,-.46,length-.14,.92,tint,.031);
      for(const q of sides){
        plaque(-length/2,q*.5-.018,length,.036,brass,.043,metal);
        // Gilt wing feathers, with different lengths in each course.
        for(let j=0;j<(low?2:4);j++){
          const y=.27-.14*j,a=q*(.49-.03*j),b=q*(length*.43-j*.22);
          metal.face(p(a,y,.049),p(b,y+.09,.049),p(b-.17*q,y-.008,.049),p(a,y-.105,.049),brass);
        }
      }
      metal.face(p(-.37,0,.055),p(0,.43,.055),p(.37,0,.055),p(0,-.43,.055),brass);
      luminous.face(p(-.17,0,.06),p(0,.22,.06),p(.17,0,.06),p(0,-.22,.06),glow);
    }
  }

  // Roof lanterns and brass finials on the market and lunar sanctuaries.
  function dome(x,y,z,radius,ink){
    const n=low?12:24, profile=oracle?[1,.98,.88,.68,.4,.08]:[.84,1,1.07,.93,.54,.19,.07];
    const step=radius*(oracle?.2:.219);
    for(let i=1;i<profile.length;i++)
      turn(x,y+(i-1)*step,z,radius*profile[i-1],radius*profile[i],step,ink,n,.056);
    turn(x,y,z,radius*1.05,radius*1.06,.17,brass,n);
    const top=y+(profile.length-1)*step;
    turn(x,top,z,.18,.04,radius*.57,brass,8);
    luminous.turn(x,top+radius*.32,z,.22,.065,.35,glow,8);
  }

  for(const s of sides){
    const z=s*(edge+6),paint=accent(s);
    if(forge){
      // Foundry gate with ribbed chimneys, hot grilles and glowing runnels.
      box(0,0,z,17,9,7,granite,.87);
      for(const t of sides){
        for(let j=0;j<3;j++){
          const x=t*(5+j*7.4),height=j===0?15:j===1?10:18,zz=z+s*(3*j);
          turn(x,0,zz,3.1,1.27,height,pale,10,.08);
          for(let k=0;k<4;k++){
            const u=.25+k*.24,a=3.25-1.83*u;
            turn(x,height*u,zz,a,a-.07,.33,sandstone,10);
          }
          luminous.turn(x,height,zz,1.32,1.42,.31,glow,10);
          turn(x,height+.31,zz,1.55,1.58,.24,granite,10);
          fires.push({x,y:height+.5,z:zz,k:j===0?4:2.2});
        }
        box(t*7.2,0,z-s*3,1.74,10.5,2.4,sandstone,.87);
        box(t*7.2,10.45,z-s*3,2.04,.34,2.62,granite);
        const run=z-s*4.25;
        luminous.box(t*7.2,.35,run,.69,10.19,.13,glow);
        luminous.box(t*7.2,.35,run-s*.09,.19,10.14,.09,0xffc351);
      }
      luminous.box(0,3,z-3.61*s,7,4,.25,0xff5718);
      for(let i=-5;i<=5;i++) box(i*.63,3,z-3.8*s,.29,4.1,.26,granite);
      for(const y of [3,4.4,7])box(0,y,z-s*3.8,8.5,.32,.45,sandstone);
      for(let i=-4;i<=4;i++)fires.push({x:i*1.49,y:8.98,z:z-s*2,k:1.25});
    } else if(oracle){
      // Stepped observatory with a crescent in tilted armillary rings.
      for(let j=0;j<4;j++)box(0,j*1.27,z,21-j*1.46,1.27,8-j*.42,pale,.96);
      for(let j=-3;j<=3;j++){
        const x=j*2.23;
        turn(x,5,z-2*s,.61,.51,4.5,pale,12,.13);
        turn(x,9.3,z-2*s,.53,.74,.29,brass,12);
      }
      box(0,9.56,z,16,.58,7,granite);
      box(0,10.14,z,16.4,.25,7.3,brass);
      const n=low?28:56;
      const ring=(i,radius,tilt)=>[Math.cos(i*tau/n)*radius,15.2+Math.sin(i*tau/n)*radius*Math.cos(tilt),z+Math.sin(i*tau/n)*radius*Math.sin(tilt)];
      const moon=(i,k)=>{
        const a=i*Math.PI/n, dx=Math.sin(a);
        return [(k?1.37:-.93)*dx,15.2+Math.cos(a)*2.83,z+dx*.31];
      };
      for(let i=0;i<n;i++){
        for(const tilt of [0,1.21,-.8])
          metal.face(ring(i,4,tilt),ring(i+1,4,tilt),ring(i+1,4.17,tilt),ring(i,4.17,tilt),brass);
        luminous.face(moon(i,0),moon(i+1,0),moon(i+1,1),moon(i,1),0xffefb6);
      }
      for(const t of sides){
        const x=t*15;
        turn(x,0,z,4.4,3.28,8.4,granite,16);
        turn(x,8.4,z,3.6,3.89,.37,brass,16);
        dome(x,8.77,z,3.4,paint);
      }
    } else if(bazaar){
      // Silk exchange lit by rows of suspended lanterns.
      for(let j=-3;j<=3;j++){
        const x=j*8.15,h=j===0?12:6.7+3*r(),front=z-s*3.1;
        box(x,0,z,8.19,h,6,pale);
        box(x,h-.39,z,8.41,.41,6.5,paint);
        if(j%2===0) dome(x,h,z,j===0?4.1:2.66,j===0?brass:paint);
        for(let k=-2;k<=2;k++){
          const u=x+k*1.42;
          box(u,h-2.69,front,1.03,1.53,.25,oak);
          for(const t of sides)box(u+t*.47,h-2.7,front-s*.15,.13,1.66,.13,sandstone);
          box(u,h-1.15,front,1.39,.19,.54,brass);
        }
        for(let k=0;k<12;k++){
          const p=(i,t)=>[x-4+i*2/3,h-2.71-.69*t,front-s*(.21+t*1.14)];
          flags.face(p(k,0),p(k,1),p(k+1,1),p(k+1,0),k%2?paint:0xffdf88);
        }
      }
      for(let j=-4;j<=4;j++){
        const x=j*6.4,a=z-s*4.61;
        wood.box(x,.1,a,.14,10,.14,oak);
        if(j===4) continue;
        for(let i=0;i<12;i++){
          const p=(u,v)=>[x+u*6.4/12,9.96-2.18*Math.sin(u*Math.PI/12)-v,a];
          distant.face(p(i,0),p(i,.05),p(i+1,.05),p(i+1,0),oak);
          if(i%3)flags.face(p(i,.05),p(i+.89,.05),p(i+.45,.79),null,i%2?brass:paint);
          else {
            const [xx,y]=p(i+.45,.33);
            luminous.turn(xx,y-.21,a,.095,.21,.24,glow,6);
            luminous.turn(xx,y+.03,a,.21,.095,.23,glow,6);
            turn(xx,y+.26,a,.12,.02,.11,oak,6);
          }
        }
      }
    } else if(frost){
      // Snow-covered battlements cut into the far mountain pass.
      box(0,0,z,51,7.6,4.6,granite);
      for(let i=-14;i<=14;i++){
        box(i*1.76,7.6,z,.96,1.12,4.6,pale);
        box(i*1.76,8.72,z,1.03,.14,4.74,sandstone);
      }
      for(let j=-2;j<=2;j++){
        const x=j*11,h=j===0?15:j%2?10.5:13.5;
        turn(x,0,z,4.77,3.4,h,pale,8);
        turn(x,h-.48,z,3.95,4.15,.51,granite,8);
        for(let k=0;k<8;k++){
          const a=tau*(k+.5)/8,u=x+Math.cos(a)*3.33,v=z+Math.sin(a)*3.33;
          const post=(d,height,rad,dy,c,buf=distant)=>buf.turn(
            u+d*Math.cos(a),height,v+d*Math.sin(a),rad,rad,dy,c,5);
          post(.07,h-2.82,.328,1.75,granite);
          post(.28,h-2.67,.226,1.45,0xffb549,luminous);
          post(.34,h-1.94,.266,.115,oak);
        }
        turn(x,h-.09,z,4.52,4.53,.18,sandstone,8);
        for(const k of [.18,.39,.58,.79]){
          const r=4.77-1.37*k;
          turn(x,h*k,z,r+.16,r+.09,.25,granite,8);
          turn(x,h*k+.24,z,r+.09,r+.025,.12,sandstone,8);
        }
        turn(x,h,z,4.64,.08,6.12,paint,8);
        turn(x,h+.45,z,4.38,.05,5.76,sandstone,8);
        turn(x,h+6.2,z,.087,.057,2.11,oak,6);
        flags.face([x,h+8.31,z],[x+2.59,h+8.12,z-.12],[x,h+7.34,z],null,paint);
      }
      for(let j=-9;j<=9;j++){
        const x=s*(edge+3.8+r()*3.8),a=j*3.56,h=5+r()*8;
        fir(distant,r,low,x,a,h);
      }
    }
  }
}
