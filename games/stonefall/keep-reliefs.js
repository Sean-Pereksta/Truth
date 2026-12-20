// Each relief occupies one solid 3.4 m bay. The back extends into the
// masonry and the foreground stays within the actors' wall clearance.
const {cos,sin,PI,hypot}=Math;
const brass=0xdba34e,iron=0x383344,shadow=0x161424,ivory=0xffe4aa;
export function relief(panel,batches,key,palette,seed,low,bay){
  const {point:p,box}=panel,{lit,stone,wood,metal}=batches;
  const [,base,edge,light]=palette;
  const slab=(b,c,x,y,w,h,d)=>box(b,x,y,d-.035,w,h,.07,c);
  function sheet(b,c,d,...vertices){
    const pts=vertices.map(([x,y])=>p(x,y,d));
    b.face(pts[0],pts[1],pts[2],pts[3],c);
  }
  function beam(b,c,d,x,y,u,v,w){
    const s=w/(2*hypot(u-x,v-y)),a=(v-y)*s,h=(x-u)*s;
    sheet(b,c,d,[x+a,y+h],[u+a,v+h],[u-a,v-h],[x-a,y-h]);
  }
  function wheel(b,c,x,y,r,width,d,n=low?16:28){
    const at=(j,a,z=d)=>p(x+a*cos(j*2*PI/n),y+a*sin(j*2*PI/n),z);
    for(let j=0;j<n;j++){
      if(width>=r)b.face(at(j,r),at(j+1,r),p(x,y,d),null,c);
      else b.face(at(j,r),at(j+1,r),at(j+1,r-width),at(j,r-width),c);
      b.face(at(j,r),at(j+1,r),at(j+1,r,d-.045),at(j,r,d-.045),c);
    }
  }
  const kite=(c,x,y,w,h,d)=>sheet(lit,c,d,[x-w,y],[x,y+h],[x+w,y],[x,y-h]);
  const sides=[-1,1];
  if(key==='forge'){
    // Corbelled brick furnace, grate, molten core and tapering chimney.
    box(stone,0,3.23,.035,3.1,2.8,.19,0x643631,.39);
    for(let i=0;i<7;i++)slab(stone,i%2?0x834535:0x66302e,0,.36+.45*i,3.1,.435,.13);
    slab(lit,0x882512,0,.62,2.22,1.39,.16);
    wheel(lit,0x882512,0,2,1.1,1.1,.164);
    for(let j=-5;j<=5;j++){
      const x=j*.181,h=.64+.41*cos(x*1.42)+.17*sin(21*x+seed);
      sheet(lit,j%2?0xffbb37:0xff7321,.18+j*.002,[x-.19,.65],[x+.19,.65],[x+.06,h+.65]);
      if(j%2===0)slab(metal,iron,x,.6,.07,1.42+.97*cos(x*1.36),.235);
    }
    for(let j=0;j<13;j++){
      const a=j*PI/13,b=a+.232;
      const at=(r,t)=>[r*cos(t),2+r*sin(t)];
      sheet(stone,j===6?brass:0xb5613c,.255,at(1.07,a),at(1.43,a),at(1.43,b),at(1.07,b));
    }
    for(const y of [.49,1.36,3.46,4.6,5.43])slab(metal,iron,0,y,y>4?1.92:3.04,.136,.271);
  }else if(key==='mill'||key==='clock'){
    const mill=key==='mill',mat=mill?wood:metal;
    slab(stone,shadow,0,.35,2.94,5.36,.085);
    if(mill)for(let j=-6;j<=6;j++)slab(lit,j%3?0x227785:light,j*.21,.4,.16,5.25,.1);
    const y=mill?2.74:3.91;
    if(!mill){
      slab(metal,brass,0,1.21,.08,2.5,.13);
      wheel(metal,brass,0,1.27,.54,.54,.16);
      wheel(lit,light,0,1.27,.41,.053,.18);
      wheel(stone,base,0,y,1.34,1.34,.13);
    }
    wheel(mat,edge,0,y,1.42,.18,.18);
    wheel(metal,brass,0,y,1.24,.038,.197);
    for(let j=0;j<12;j++){
      const a=j*PI/6,u=cos(a),v=sin(a);
      beam(mat,mill?0x87462b:ivory,.2,u*(mill?.05:.95),y+v*(mill?.05:.95),u*1.21,y+v*1.21,.103);
      if(mill)beam(wood,0xb67238,.222,1.4*u-.22*v,y+1.4*v+.22*u,1.4*u+.22*v,y+1.4*v-.22*u,.15);
      else kite(light,u*1.11,y+v*1.11,.065,.086,.231);
    }
    if(!mill){
      wheel(metal,edge,0,y,.91,.018,.214);
      for(let i=0;i<60;i++){
        const a=i*PI/30;
        if(i%5)beam(metal,brass,.22,.99*cos(a),y+.99*sin(a),1.07*cos(a),y+1.07*sin(a),.023);
      }
      for(const s of sides){
        beam(metal,edge,.211,0,y+.32,.14*s,y,.036);
        beam(metal,edge,.211,.14*s,y,0,y-.32,.036);
      }
      beam(lit,light,.24,0,y,-.62,y+.51,.086);
      beam(lit,light,.245,0,y,.4,y+.96,.057);
    }
    wheel(metal,brass,0,y,mill?.36:.125,1,.27);
    if(mill){
      wheel(metal,iron,0,y,.25,.25,.286);
      wheel(metal,edge,0,y,.14,.14,.305,8);
      for(let j=0;j<12;j++)wheel(metal,brass,1.36*cos(j*PI/6),y+1.36*sin(j*PI/6),.061,.061,.269,6);
    }
  }else if(key==='prison'){
    slab(stone,shadow,0,.38,2.96,4.77,.097);
    for(let j=-3;j<=3;j++){
      slab(metal,0x85818c,j*.416,.34,.12,4.96,.182);
      for(const y of [1,3.84])slab(metal,brass,j*.416,y,.078,.078,.243);
    }
    for(const y of [.92,3.76,5.14])slab(metal,iron,0,y,3.14,.22,.203);
    for(const s of sides){
      beam(metal,edge,.231,1.38*s,3.82,0,2.02,.145);
      for(let j=0;j<8;j++)beam(metal,shadow,.237,s*(.04+.17*j),2.05+.22*j,s*(.12+.17*j),2.15+.22*j,.075);
      for(const j of [1,2])kite(light,s*(.41*j-.21),2.46,.063,.031,.113);
    }
    wheel(metal,brass,0,2.04,.35,.098,.26);
    slab(metal,0xaa7347,0,1.45,.81,.62,.287);
    slab(lit,shadow,0,1.59,.106,.29,.295);
  }else if(key==='cellar'){
    for(const y of [.35,1.83,3.31,4.79])slab(wood,0x643120,0,y,3.3,.154,.29);
    for(const x of [-.74,.74])for(const y of [1.15,2.63,4.11]){
      wheel(wood,0xaf6440,x,y,.66,.66,.134,14);
      for(let j=-2;j<=2;j++){
        const h=Math.sqrt(.33-j*j*.039);
        beam(wood,0x5e311f,.159,x+j*.198,y-h,x+j*.198,y+h,.024);
      }
      wheel(metal,iron,x,y,.681,.102,.225,14);
      wheel(wood,brass,x,y-.34,.084,.084,.22,8);
    }
  }else if(key==='garden'){
    for(const s of sides){
      for(let j=0;j<7;j++){
        const x=s*(.17+j*.169),y=1.1+j*.46;
        beam(wood,0x703d29,.154,x,y,x+.22*s,y+.57,.26-j*.028);
        beam(wood,0x633726,.157,x,y,x-.62*s,y+.9,.1);
      }
    }
    box(wood,0,.28,.065,.88,2.7,.24,0x70452e,.34);
    for(let j=0;j<(low?36:68);j++){
      const a=j*2.4,r=Math.sqrt(j/(low?36:68)),x=1.32*r*cos(a),y=4.11+1.45*r*sin(a);
      const c=[0x308155,0x6caa44,0x175948,0x91be61][j%4];
      // Each cluster has a folded blade, a midrib and a shadowed underside.
      const leaf=(u,v,d=0)=>p(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),.19+.0013*j+d);
      for(const sign of sides)
        stone.face(leaf(-.31,0),leaf(-.03,sign*.205),leaf(.425,0),leaf(.04,0,.047),sign>0?c:0x1a6841,.52,.3,x,y);
      if(!low)wood.face(leaf(-.24,.016,.02),leaf(.03,.011,.05),leaf(.31,0,.019),leaf(.03,-.011,.05),0xc0c755);
      if(j%5===1)kite(light,x,y-.29,.069,.117,.328);
    }
    for(const s of sides)for(let j=0;j<4;j++)
      beam(wood,0x663b28,.218,.1*s,1.17-j*.15,s*(1.5-j*.21),.34,.156);
  }else if(key==='stacks'){
    slab(wood,0x3d2222,0,.34,3.18,5.26,.12);
    for(let row=0;row<6;row++){
      const bottom=.37+row*.85;
      slab(wood,edge,0,bottom,3.2,.096,.267);
      for(let j=0;j<14;j++){
        const n=(j*31+17*row+seed)%23,h=.44+n*.012;
        const x=(j-6.5)*.21;
        slab(wood,[0x923837,0x296063,0x36375c,0x99613b,0x5c3248][n%5],x,bottom+.1,.192,h,.203);
        slab(metal,brass,x,bottom+h,.166,.027,.21);
        if(!low){
          beam(metal,brass,.211,x-.08,bottom+.19,x+.08,bottom+.19,.022);
          if(n%3===1)kite(ivory,x,bottom+.17+h*.39,.037,.05,.214);
        }
      }
    }
    for(const s of sides)slab(wood,edge,s*1.54,.34,.11,5.26,.273);
    for(const x of [-.34,.34])beam(wood,0xd3a264,.29,x-.66,.17,x+.41,4.79,.081);
    for(let i=0;i<10;i++)slab(wood,0xcda264,-.59+i*.103,.44+i*.445,.71,.069,.307);
  }else if(key==='water'){
    for(let j=-5;j<=5;j++){
      const h=4.7+.69*cos(j*.46);
      slab(stone,0x125280,j*.246,.4,.244,h,.144);
      slab(lit,j%2?0x389dec:light,j*.246,.62,.05,h-.31,.161);
      for(let k=0;k<3;k++)slab(lit,0xe3ffff,j*.246+.076,.67+1.25*k+.63*sin(j+3*k)**2,.035,.67,.184);
    }
    for(let i=0;i<3;i++)box(stone,0,.41+i*1.34,.082,2.36-i*.44,.37,.22,0x97b8cf,1.26);
    slab(metal,brass,0,5.71,2.8,.16,.24);
  }else if(key==='swords'){
    for(const s of sides){
      const at=(a,w)=>[s*(a*.437+w),3+a-w*.437];
      for(const j of sides)sheet(metal,j>0?0xc6d6e3:0x758fa3,.16+s*.036,at(-1.26,0),at(-1.26,j*.24),at(1.68,j*.15),at(2.61,0));
      beam(wood,0x642625,.218,...at(-2.39,0),...at(-1.23,0),.18);
      beam(metal,brass,.226,...at(-1.26,-.52),...at(-1.26,.52),.144);
      kite(light,...at(-2.45,0),.17,.18,.25);
    }
    wheel(metal,brass,0,3,.81,.81,.25);
    wheel(stone,base,0,3,.72,.72,.268);
    kite(light,0,3,.42,.61,.286);
  }else if(key==='ice'){
    for(let j=-3;j<=3;j++){
      const x=j*.405,y=3.51+1.26*sin(seed+4*j),u=x+.31*cos(j);
      const d=.16+.021*j;
      sheet(stone,0x528bc9,d,[x-.39,.24],[x,.24],[u,y],[u-.31,y-.76]);
      sheet(lit,j%2?0x70cfee:light,d+.004,[x,.24],[x+.39,.24],[u+.31,y-.76],[u,y]);
      sheet(lit,0xd6ffff,d+.008,[u-.31,y-.76],[u,y],[u+.31,y-.76],[u,y-1.14]);
      sheet(stone,0x99d6ed,d+.03,[x-.23,6.39],[x+.23,6.39],[x+.08,5.27-.51*sin(j)]);
    }
  }else if(key==='throne'&&bay){
    // Crown standards lead down the gallery to a single high seat.
    const {cloth}=batches;
    for(let i=0;i<12;i++){
      const u=(i-6)*.22,v=u+.22;
      const flag=(x,h,fold)=>p(x,h,.12+.064*(fold%2));
      const tip=x=>.49+Math.abs(x)*.89;
      cloth.face(flag(u,tip(u),i),flag(v,tip(v),i+1),flag(v,5.61,i+1),flag(u,5.61,i),i%2?0xa91c37:0x7a172f);
    }
    slab(metal,brass,0,5.61,3.09,.113,.226);
    for(const s of sides){
      sheet(metal,brass,.23,[0,2.68],[s*.73,2.68],[s*1.01,4.3],[0,3.42]);
      sheet(metal,ivory,.24,[0,2.68],[s*.44,3.4],[0,4.91]);
      kite(light,s*.97,4.3,.094,.118,.253);
    }
    slab(metal,brass,0,2.43,1.43,.166,.257);
    kite(0xff414e,0,3.06,.166,.309,.268);
  }else if(key==='throne'){
    slab(stone,0x7a152f,0,.46,2.46,4.54,.116);
    for(let j=-4;j<=4;j++){
      const h=4.61+.78*cos(j*1.42);
      slab(metal,brass,j*.296,2.4,.16,h-2.4,.149);
      kite(light,j*.296,h,.136,.44,.189);
    }
    box(stone,0,.38,.092,2.82,1.07,.28,0xb08050,.79);
    slab(wood,0xa52d42,0,1.42,2.51,.31,.251);
    for(const s of sides){
      slab(metal,brass,s*1.17,1.46,.259,.98,.28);
      wheel(metal,brass,s*1.17,2.51,.25,.25,.29,10);
    }
    wheel(metal,brass,0,3.46,.77,.77,.23);
    wheel(stone,base,0,3.46,.655,.655,.25);
    kite(light,0,3.46,.37,.59,.265);
  }else if(key==='storm'){
    for(let j=-5;j<=5;j++){
      const h=3.88+1.73*cos(j*.65);
      slab(metal,0x837c9e,j*.26,.44,.231,h,.184);
      slab(metal,0xd3c0ea,j*.26-.042,.44,.041,h,.228);
      slab(stone,shadow,j*.26,h-.03,.197,.26,.246);
      slab(metal,brass,j*.26,h+.31,.25,.107,.251);
    }
    slab(wood,iron,0,.63,3.18,.92,.238);
    for(let j=-9;j<=9;j++)slab(stone,j%3?ivory:shadow,.148*j,1.03,.131,.39,.26);
    if(!bay){
      sheet(lit,light,.279,[.22,5.84],[-.78,3.36],[.18,3.36]);
      sheet(lit,ivory,.28,[-.09,3.69],[.72,3.69],[-.52,1.83]);
    }
    for(const s of sides)beam(lit,light,.28,s*1.49,2,s*1.49,5.72,.064);
  }else if(key==='vault'){
    slab(metal,iron,0,.37,3.14,4.88,.113);
    wheel(metal,edge,0,3.11,1.49,1.49,.165);
    wheel(stone,base,0,3.11,1.25,1.25,.194);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      kite(light,1.366*cos(a),3.11+1.366*sin(a),.084,.092,.202);
      if(j%2)beam(metal,brass,.223,0,3.11,.97*cos(a),3.11+.97*sin(a),.119);
    }
    wheel(metal,brass,0,3.11,.98,.109,.246);
    kite(light,0,3.11,.36,.44,.26);
    for(let j=-3;j<=3;j++)for(let k=0;k<3-(j*j%3);k++)
      box(metal,j*.423,.39+.23*k,.14,.414,.222,.28,0xfac34b,.8);
  }else if(key==='chapel'){
    for(const j of [-1,0,1]){
      const x=.934*j,h=j?4.05:4.87;
      slab(metal,brass,x,.51,.934,h,.154);
      slab(lit,0x572048,x,.61,.827,h-.19,.18);
      for(let k=0;k<5;k++){
        const y=.67+(k+.49)*(h-.28)/5;
        kite([0xf58441,0xeb3857,0xfece72,0x43c7ce][(k+j+4)%4],x,y,.38,(h-.43)/10,.2);
        kite(ivory,x,y,.12,.19,.21);
      }
      sheet(lit,0xffad50,.211,[x-.414,h+.43],[x+.414,h+.43],[x,h+1.32]);
      for(const s of sides){
        beam(metal,brass,.222,x+.432*s,h+.41,x,h+1.35,.047);
        for(let i=0;i<=5;i++)kite(0x76cefe,x+.397*s,.67+i*(h-.28)/5,.046,.07,.216);
      }
      kite(ivory,x,h+.78,.165,.329,.223);
    }
    // Amber rosette. Lead around the individual petals breaks up what
    // would otherwise be a large, featureless emissive disk.
    wheel(metal,brass,0,3.56,.92,.92,.232);
    wheel(stone,shadow,0,3.56,.851,.851,.244);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      const at=(r,w)=>[r*cos(a)-w*sin(a),3.56+r*sin(a)+w*cos(a)];
      sheet(lit,j%2?0xff7137:0xf6384f,.251,at(.175,0),at(.54,-.123),at(.79,0),at(.54,.123));
      sheet(lit,0xffcf65,.26,at(.204,0),at(.51,-.072),at(.65,0),at(.51,.072));
      kite(j%2?0x63e2ff:ivory,.73*cos(a+PI/12),3.56+.73*sin(a+PI/12),.064,.072,.265);
    }
    wheel(metal,brass,0,3.56,.215,.215,.272);
    wheel(lit,ivory,0,3.56,.159,.16,.288,12);
  }else{
    // Celestial charts under the central pendants.
    wheel(stone,base,0,3.18,1.51,1.51,.114);
    for(const r of [.46,1.04,1.48])wheel(metal,brass,0,3.18,r,.044,.174);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      kite(light,1.26*cos(a),3.18+1.26*sin(a),.08,j%3?.09:.23,.195);
    }
    if(key==='stars'){
      for(let i=0;i<6;i++)beam(lit,light,.213,.91*cos(i),3.18+.74*sin(i*3),.91*cos(i+1),3.18+.74*sin((i+1)*3),.038);
    }else{
      for(const s of sides)beam(metal,brass,.22,0,4.12,.87*s,2.55,.14);
      slab(metal,brass,0,2.47,1.94,.14,.26);
      wheel(lit,light,0,2.24,.19,.19,.244);
    }
  }
}
