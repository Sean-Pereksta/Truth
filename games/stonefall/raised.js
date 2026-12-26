// Small pieces of repoussé are built on the actual painted triangles.
// Positions are authored in the 250-unit thumbnail of each atlas cell.
// Each [x,y,rx,ry] is the centre and reach of that piece's emblem.
const motifs={
  helm:[
    [127,57,50,46],[126,59,61,37],[125,56,47,41],[125,59,70,36],
    [127,51,51,37],[126,62,46,43],[125,54,46,45],[125,50,36,38],
    [125,51,30,29],[125,54,61,44],[125,52,49,39],[125,51,41,41]
  ],
  chest:[
    [139,102,54,56],[129,93,74,44],[123,98,52,52],[120,93,84,48],
    [138,81,57,41],[130,82,47,46],[122,80,43,48],[119,80,42,48],
    [135,74,38,34],[129,77,68,57],[123,73,54,54],[119,71,49,58]
  ],
  shoulder:[
    [127,88,64,61],[126,94,70,42],[125,93,57,46],[126,94,72,48],
    [126,82,61,43],[126,79,52,50],[125,82,47,54],[126,72,39,42],
    [123,82,34,30],[126,87,73,56],[125,88,62,52],[126,85,47,52]
  ],
  wrist:[
    [133,117,61,66],[129,117,81,62],[127,114,53,60],[127,113,82,66],
    [133,96,62,49],[128,91,51,48],[125,97,49,51],[126,86,41,45],
    [133,84,42,41],[129,94,80,75],[127,88,65,56],[127,85,39,54]
  ],
  shin:[
    [128,106,40,43],[127,101,49,33],[126,94,32,34],[126,93,49,34],
    [127,84,43,34],[127,85,33,33],[126,91,30,44],[127,78,25,30],
    [127,91,24,23],[127,91,44,43],[126,90,41,33],[126,89,29,35]
  ],
  belt:[
    [132,54,40,38],[128,58,64,32],[123,54,41,34],[120,57,65,32],
    [132,49,55,32],[128,49,43,31],[123,46,40,29],[120,48,48,31],
    [132,47,37,31],[128,47,52,32],[124,46,52,30],[120,45,40,32]
  ]
};
const {PI,cos,sin,abs,min,max}=Math, TAU=2*PI;
const mix=(a,b,f)=>a+(b-a)*f;
const heights={wrist:.011,helm:.018,shoulder:.017,shin:.014,chest:.025,belt:.016};
const between=(x,a,b)=>min(b,max(a,x));

// Invert each painted strip, including the back of the wrap and any
// tailoring done in wrapChart. Interpolate in the same diagonal as the
// index buffer so the new edges land on the rendered plate.
function projector(p,chart,rows,first,n,turn,back){
  const stride=n+1,last=rows.length-1;
  const tint=p.paint,xyz=p.p;
  const y=(j,k)=>tint[3*(first+j*stride+k)+1]*chart.height-chart.cy;
  const inclines=rows.map((row,j)=>{
    const a=rows[max(0,j-1)],b=rows[min(last,j+1)];
    return between(Math.atan2((b[1]+b[2]-a[1]-a[2])*.5,max(.001,a[0]-b[0])),-.65,1.38);
  });
  return (u,v,h)=>{
    let j=0;
    while(j<last-1&&rows[j+1][4]<v)j++;
    let f=between((v-rows[j][4])/(rows[j+1][4]-rows[j][4]),0,1);
    let k,dx,a;
    for(let pass=0;pass<2;pass++){
      const width=max(1,mix(rows[j][5],rows[j+1][5],f));
      const angle=Math.asin(between(u/width,-.969,.969));
      a=back?(angle<0?-PI:PI)-angle:angle;
      const col=(a/TAU+.5)*n;
      k=between(Math.floor(col),0,n-1);
      dx=col-k;
      if(pass)break;
      const at=row=>mix(y(row,k),y(row,k+1),dx);
      while(j>0&&at(j)>v)j--;
      while(j<last-1&&at(j+1)<v)j++;
      const low=at(j);
      f=between((v-low)/max(.01,at(j+1)-low),0,1);
    }
    const i=3*(first+j*stride+k),b=i+3*(stride+1),c=i+3*(dx>f?1:stride);
    const w=1-max(f,dx),t=min(f,dx),m=abs(dx-f);
    const tilt=mix(inclines[j],inclines[j+1],f),r=h*cos(tilt);
    return [
      xyz[i]*w+xyz[b]*t+xyz[c]*m-r*sin(a+turn),
      xyz[i+1]*w+xyz[b+1]*t+xyz[c+1]*m+h*sin(tilt),
      xyz[i+2]*w+xyz[b+2]*t+xyz[c+2]*m-r*cos(a+turn)
    ];
  };
}

export function emboss(p,tone,chart,rows,base,n,turn,repeat,kind,id,stamp,inlay){
  if(p.reduced)return;
  const [cx,cy,sw,sh]=motifs[kind][id];
  const bronze=chart.sheet===3;
  const x0=bronze?-2:(cx+id%4*250)*1.448-chart.cx%1448;
  const y0=bronze?900:(cy+Math.floor(id/4)*250)*1.448-chart.cy%1086;
  const sx=bronze?123:sw*1.448,sy=bronze?142:sh*1.448;
  const height=heights[kind],fine=p.detail;
  // Both faces of a folded design can turn towards the inspection camera.
  // At match distances only the front needs the extra contour.
  const both=fine&&repeat;
  for(let side=0;side<=(both?1:0);side++){
    const surface=projector(p,chart,rows,base,n,turn,side);
    // The steep walls of an emboss show the metal beneath the paint.
    // Bake these into the parent mesh and keep every original draw group.
    const point=(x,y,z,coat=1)=>{
      const u=x0+sx*x,v=y0+sy*y;
      const i=p.vertex(surface(u,v,z*height),tone,.5+.25*x,between(.5+.25*y,0,1),coat<1?.38:1);
      stamp(p,i,chart,u,v,coat);
      // Side portraits never use negative U. Reuse that channel on the
      // stamped metal for contact shade and glints, preserving team dye.
      p.flank??=[];
      p.flank[i*3]=-1;
      p.flank[i*3+1]=z;
      return i;
    };
    function coin(x,y,rx,ry,h,sides=fine?14:8){
      const little=rx<.23;
      const profile=!fine?[[1,-.06,0],[.74,.66,1]]:!little?[[1.076,-.11,0],[1,.31,.55],[.86,.55,1],[.68,.76,1],[.38,.95,1]]:
        [[1.05,-.07,0],[.91,.38,.85],[.61,.8,1]];
      let ring;
      for(const [size,d,coat] of profile){
        ring=p.p.length/3;
        for(let i=0;i<sides;i++){
          const a=TAU*i/sides;
          const k=point(x+rx*sin(a)*size,y-ry*cos(a)*size,h*d,coat);
          if(d>0){
            const l=i===0?ring+sides-1:k-1;
            p.i.push(l-sides,k-sides,k,l-sides,k,l);
          }
        }
      }
      const peak=point(x,y,h);
      for(let j=0;j<sides;j++)p.i.push(ring+j,ring+(j+1)%sides,peak);
    }
    // A tapered strip with a central ridge and two rolled edges.
    function blade(a,b,w,h,bow=0,width=.8){
      const dx=b[0]-a[0],dy=b[1]-a[1],inv=1/Math.hypot(dx,dy);
      const nx=-dy*inv,ny=dx*inv;
      const steps=fine?4:2;
      for(let j=0;j<=steps;j++){
        const t=j/steps,f=sin(PI*t);
        const x=a[0]+dx*t+bow*f*nx,y=a[1]+dy*t+bow*f*ny;
        const r=w*mix(width,.026,t)+w*f*(1-.66*width);
        const dz=h*(.13+.55*(1-t)+.54*f);
        point(x-r*nx,y-r*ny,-.086,0);
        if(fine)point(x-r*nx*.88,y-r*ny*.88,.33*dz,.95);
        point(x,y,dz);
        if(fine)point(x+r*nx*.88,y+r*ny*.88,.33*dz,.95);
        const end=point(x+r*nx,y+r*ny,-.086,0);
        const n=fine?5:3;
        if(j)for(let i=end-n+2;i<=end;i++)p.i.push(i-n-1,i-n,i,i-n-1,i,i-1);
      }
    }
    // Travel along the edge of a curved plate. Each knot is an x/y pair
    // and a half-width. The lower strip sinks into its own parent shell.
    function band(nodes,h){
      for(let j=0;j<nodes.length;j++){
        const [x,y,w]=nodes[j];
        const a=nodes[max(j-1,0)],b=nodes[min(nodes.length-1,j+1)];
        const dx=b[0]-a[0],dy=b[1]-a[1],r=w/Math.hypot(dx,dy);
        const section=fine?[-1,-.78,0,.78,1]:[-1,0,1];
        const n=section.length;
        for(const q of section){
          const edge=abs(q)===1;
          const i=point(x+dy*r*q,y-dx*r*q,edge?-.08:q?h*.59:h,edge?0:1);
          if(j&&q!==-1)p.i.push(i-n-1,i-n,i,i-n-1,i,i-1);
        }
      }
    }
    // Set hot glass between the banks of the basalt or around the cut
    // stone. Project both sides of the seam onto the same shell as the
    // emboss so the wrist and chest can share the design at any size.
    function channel(nodes){
      if(!inlay)return;
      for(const [j,[x,y,w]] of nodes.entries()){
        for(const side of [-1,1]){
          const at=surface(x0+sx*(x+side*w),y0+sy*y,.2*height);
          const i=p.vertex(at,inlay,.5+side*.4,j/(nodes.length-1));
          if(j&&side===1)p.i.push(i-3,i-2,i,i-3,i,i-1);
        }
      }
    }
    // Build the overlapping face of a plate from its upper seam down
    // to the polished lower edge. Leave the underside in shadow and
    // taper the two short ends back into their parent surface.
    function lap(nodes,height){
      const profile=fine?[[0,-.06],[.19,.27],[.64,.61],[.89,.97],[.962,1],[1,-.09]]:
        [[0,-.06],[.83,.87],[1,-.09]];
      for(let j=0;j<nodes.length;j++){
        const [x,y,h,w=1]=nodes[j];
        for(let k=0;k<profile.length;k++){
          const [u,lift]=profile[k];
          const i=point(x/sw,(y-cy-h*(1-u))/sh,lift*height*w,lift<0?.55:1);
          if(j&&k){
            const a=i-profile.length;
            p.i.push(a-1,a,i,a-1,i,i-1);
          }
        }
      }
    }
    function sun(count,rx,ry){
      for(let i=0;i<count;i++){
        const a=TAU*i/count,x=sin(a),y=cos(a),k=i%2?.83:1;
        blade([x*rx*.83,y*ry*.83],[x*k,y*k],.115,.76,0,1);
      }
      coin(0,0,rx,ry,1.17);
    }
    function crystal(rx,ry,h){
      const corners=[[0,-ry],[rx,0],[0,ry],[-rx,0]];
      // Use separate facets at the cut edges rather than smoothing the
      // four sides together, with a nested bevel for the setting.
      for(let j=0;j<4;j++){
        const [x,y]=corners[j],[u,v]=corners[(j+1)%4];
        if(!fine){
          const b=point(x,y,-.07,0);
          point(u,v,-.07,0);
          point(.7*x,.7*y,h*.65);
          point(.7*u,.7*v,h*.65);
          point(0,0,h);
          p.i.push(b,b+1,b+3,b,b+3,b+2,b+2,b+3,b+4);
          continue;
        }
        const a=point(x,y,-.1,0);
        point(u,v,-.1,0);
        point(.94*x,.94*y,h*.35,.8);
        point(.94*u,.94*v,h*.35,.8);
        point(.78*x,.78*y,h*.51);
        point(.78*u,.78*v,h*.51);
        point(.42*x,.42*y,h*.89);
        point(.42*u,.42*v,h*.89);
        point(0,0,h);
        for(let k=a;k<a+6;k+=2)p.i.push(k,k+1,k+3,k,k+3,k+2);
        p.i.push(a+6,a+7,a+8);
      }
    }
    // These shapes use the relief's local axes. The eagle's head, tail,
    // wing primaries and shield are separate ridges. The ruby set uses
    // the same feather construction at a different angle.
    switch(id){
      case 0:{
        const rays=bronze?8:kind==='wrist'||kind==='shoulder'||kind==='helm'?10:12;
        sun(rays,.41,.39);
        break;
      }
      case 1:case 3:{
        const eagle=id===1,count=fine?5:3;
        if(fine)for(const s of [-1,1]){
          lap([[s*sw*.12,cy+.3*sh,.48*sh,.51],[s*sw*.39,cy+.31*sh,.74*sh],
            [s*sw*.6,cy+.105*sh,.73*sh],[s*sw*.79,cy-.179*sh,.53*sh],
            [s*sw*.93,cy-.529*sh,.22*sh,.46]],.38);
        }
        for(const s of [-1,1]){
          for(let j=0;j<count;j++){
            const t=j/(count-1);
            blade([s*(eagle?.12:.2),-.16+.53*t],
              [s*(1-.5*t*t),(eagle?-.87:-.78)+1.24*t],
              fine?.123:.17,.69-.18*t,-s*.078,1);
          }
        }
        if(eagle){
          for(const s of [-1,0,1])
            blade([0,.12],[s*.26,.97-.26*abs(s)],.128,.7);
          blade([0,-.58],[0,.53],.19,1);
          coin(0,-.63,.139,.208,1.04,9);
        }else crystal(.314,.62,1.37);
        break;
      }
      case 2:{
        for(const s of [-1,1]){
          band([[s*.13,-.35,.063],[s*.27,-.65,.063],[s*.54,-.87,.085],
            [s*.77,-.77,.074],[s*.8,-.62,.087],[s*.68,-.53,.035]],.57);
          blade([s*.42,-.04],[s*.99,.04],.129,.62);
          blade([s*.36,.33],[s*.107,.94],.146,.72,s*.075);
        }
        coin(0,0,.53,.5,1.18);
        break;
      }
      case 4:{
        // Each scarab wing has an upper bar, three enamel cells, a lower
        // rolled border and a socket tucked behind the two wing cases.
        for(const s of [-1,1]){
          if(fine)lap([[s*sw*.21,cy+.41*sh,.675*sh],[s*sw*.51,cy+.38*sh,.75*sh],
            [s*sw*.742,cy+.24*sh,.703*sh],[s*sw*.9,cy+.04*sh,.601*sh],
            [s*sw*.962,cy-.231*sh,.41*sh,.51]],.52);
          for(let j=0;j<3;j++){
            const t=j/2;
            blade([s*.205,-.085+.237*t],[s*(.975-.305*t*t),-.573+.938*t],
              .154,.67-.079*t,s*.033,1);
          }
          band([[s*.22,-.22,.052],[s*.51,-.345,.052],[s*.78,-.513,.052],
            [s*.957,-.626,.056],[s*.973,-.31,.049],[s*.911,.009,.046],
            [s*.781,.22,.043],[s*.585,.357,.05],[s*.324,.409,.056]],.65);
          blade([s*.102,-.01],[s*.074,.81],.135,1.01,-s*.061);
        }
        coin(0,-.674,.223,.26,1.12);
        if(fine){
          // Split the two enamel wing cases along the inlaid midrib.
          for(const s of [-1,1])coin(s*.125,.282,.156,.453,1.17,12);
          band([[-.28,-.001,.036],[-.15,.018,.042],[0,.04,.04],[.15,.018,.042],[.28,-.001,.036]],1.03);
        }else coin(0,.282,.29,.473,1.14);
        coin(0,-.154,.235,.205,1.32);
        band([[0,.04,.027],[0,.32,.026],[0,.57,.024],[0,.73,.012]],1.187);
        break;
      }
      case 5:{
        const count=fine?4:3;
        for(let j=1-count;j<count;j++){
          const a=1.09*j/(count-1);
          blade([0,.44],[sin(a),.065-1.05*cos(a)],.182,.8,a*.024,.45);
        }
        coin(0,.49,.266,.365,1.31);
        break;
      }
      case 6:{
        // Stepped basalt banks leave the central ember channel exposed.
        channel([[0,-.94,.008],[.033,-.53,.04],[-.047,-.29,.035],
          [.013,.067,.051],[-.095,.39,.027],[0,.87,.003]]);
        for(const s of [-1,1]){
          band([[s*.043,-.94,.032],[s*.177,-.45,.089],[s*.074,-.33,.053],
            [s*.094,.023,.046],[s*.18,.16,.048],[s*.46,-.04,.052],[s*.59,-.44,.041]],.65);
          blade([s*.43,.172],[s*.083,.87],.13,.91);
          blade([s*.51,.103],[s*.956,-.348],.12,.59);
        }
        break;
      }
      case 7:{
        for(const s of [-1,1]){
          blade([s*.04,.64],[s*.951,-.29],.246,.82,-s*.073,.32);
          blade([s*.076,.205],[s*.768,-.663],.17,.74,-s*.023,.32);
          band([[s*.071,.972,.052],[s*.458,.633,.064],[s*.874,.479,.07],
            [s*1.17,.174,.077],[s*1.128,-.22,.076],[s*.98,-.475,.023]],.63);
        }
        blade([0,.627],[0,-.987],.35,1.19,0,.12);
        band([[0,.837,.036],[0,.378,.038],[0,-.245,.035],[0,-.83,.008]],1.18);
        break;
      }
      case 8:{
        const knots=[];
        for(let k=0;k<=12;k++){
          const t=k/12,a=-1.47-4.57*t;
          knots.push([.781*cos(a),.76*sin(a),.018+.253*sin(t*PI)]);
        }
        band(knots,.98);
        for(const s of [-1,1]){
          const x=s*.78,y=s<0?.084:-.64;
          blade([x-.201,y],[x+.2,y],.061,.54,0,.012);
          blade([x,y-.247],[x,y+.247],.07,.63,0,.012);
        }
        break;
      }
      case 9:sun(10,.37,.39);break;
      case 10:{
        for(let i=0;i<8;i++){
          const a=i*PI*.25,k=i%2?.78:1;
          blade([sin(a)*.241,cos(a)*.21],[sin(a)*k,cos(a)*k],.185,.82,0,1);
        }
        crystal(.335,.65,1.41);break;
      }
      case 11:{
        for(const s of [-1,1]){
          channel([[s*.089,-.92,.007],[s*.482,-.34,.044],[s*.629,.003,.026],
            [s*.359,.464,.036],[s*.09,.93,.004]]);
          blade([s*.21,.51],[s*.812,-.43],.253,.84);
          blade([s*.126,.88],[s*.87,.014],.183,.72);
        }
        crystal(.595,.977,1.49);
        break;
      }
    }
    // Secondary relief follows each design's construction. A folded sash,
    // an articulated abdominal plate and a row of scales need different
    // outlines, even on the same underlying body. The outermost silhouettes
    // and the central crest remain when a fighter drops to match detail.
    if(kind==='chest'||fine&&(kind==='wrist'||kind==='shin')){
      const shin=kind==='shin',wrist=kind==='wrist',chest=kind==='chest';
      const span=shin?29:wrist?65:69;
      const line=(pts,h)=>band(pts.map(([x,y,w])=>[x/sw,(y-cy)/sh,w/sh]),h);
      const ridge=(x,y,dx,dy,r,h)=>blade([x/sw,(y-cy)/sh],[(x+dx)/sw,(y+dy-cy)/sh],r/sw,h,0,.5);
      const fasten=(x,y,r)=>coin(x/sw,(y-cy)/sh,r/sw,r/sh,.36,8);
      // Polished ridges cast a dark lower lip on the plate beneath.
      if(id===1||id===3||id===9||id===11){
        const steel=id===1,split=id===11;
        const levels=steel?[119,153,186]:split?[127,154,185]:[139,165,191];
        if(chest||shin){
          for(let j=0;j<levels.length;j++){
            const y=levels[j],r=(span-j*3.6)*(steel?1:.88);
            const lift=steel?13:split?-22:-8;
            const pts=[[-r,y+lift+3,2.6],[-r*.74,y+lift+6,3],[-r*.35,y+lift*.43,3],
              [0,y,3],[r*.35,y+lift*.43,3],[r*.74,y+lift+6,3],[r,y+lift+3,2.6]];
            lap(pts.map(([x,y])=>[x,y+2,steel?33:26,.24+.76*(1-(x/r)**6)]),steel?.51:.38);
            if(steel&&chest)for(const s of [-1,1])fasten(s*r*.97,y+19,3.25);
          }
        }
        if(wrist&&split)for(const s of [-1,1]){
          ridge(s*4,162,s*51,-36,9,.37);
          ridge(s*4,191,s*50,-31,8,.42);
        }
        if(wrist&&steel)for(const s of [-1,1])
          line([[s*77,63,2],[s*61,109,3],[s*71,150,3],[s*66,181,2]],.41);
      }
      if(id===2||id===5||id===10){
        // Scales overlap from the sides towards the centre. The ice set
        // has a sharp keel, the other two have rounded scalloped edges.
        const ice=id===10;
        const wide=shin?12:wrist?20:22;
        const firstY=ice?147:158;
        for(let row=0;row<(wrist?2:3);row++){
          const y=firstY+row*(ice?24:22);
          for(let s=-1;s<=1;s++){
            if(shin&&s)continue;
            const x=s*wide*1.89,fall=y-abs(s)*(ice?14:9);
            const scale=ice?[[-1,-23],[-.57,-13],[0,0],[.57,-13],[1,-23]]:
              [[-1,-14],[-.72,-7],[-.35,-2],[0,0],[.35,-2],[.72,-7],[1,-14]];
            lap(scale.map(([t,d])=>[x+wide*t,fall+d,30+d*.42,.33+.67*(1-abs(t))]),ice?.62:.48);
          }
        }
      }
      if(id===4||id===8){
        // Overlapping linen or silk. A fold rises gradually from its seam
        // and has a crisp lip along the lower edge.
        const silk=id===8;
        for(let j=0;j<2;j++){
          const top=(silk?169:177)+j*(silk?19:12);
          const drop=silk?55:33;
          const fold=Array.from({length:9},(_,i)=>{
            const t=i/8,x=span*(t*2-1);
            return [x,top-drop*t-(silk?18:8)*t*t,silk?7.1:5.4];
          });
          lap(fold.map(([x,y,w])=>[x,y+4,w*2.55,1-.75*(x/span)**6]),.38+j*.116);
        }
        if(!silk)for(const s of [-1,1]){
          line([[s*18,121,5],[s*span*.61,138,6],[s*span,149,5]],.285);
          line([[s*span*.49,66,3],[s*span*.76,55,4],[s*span,43,5]],.25);
        }
      }
      if(id===7||id===6){
        for(const s of [-1,1]){
          if(id===7){
            line([[s*span,61,4],[s*span*.7,81,5],[s*span*.82,104,4],
              [s*span*.64,117,5],[s*17,128,4],[0,146,2]],.48);
            line([[s*span,128,3],[s*span*.56,141,5],[s*span*.31,159,3],
              [s*4,177,4],[-s*span*.26,wrist?189:208,3]],.49);
            ridge(s*span*.47,145,s*span*.1,-18,6,.46);
          }else{
            const seam=shin?23:span;
            line([[s*seam,107,1.8],[s*seam*.78,124,3],[s*seam*.46,113,3],
              [s*seam*.24,120,2.5],[s*4,143,1.9]],.5);
            line([[s*seam,139,1.3],[s*seam*.69,157,3],[s*seam*.35,169,3],
              [s*seam*.22,188,1.5]],.44);
          }
        }
      }
      if(shin){
        const tall=id===0||id===1||id===2||id===3||id===5||id===7||id>=8;
        const lip=id<4?61:id<8?48:45;
        if(tall)for(const s of [-1,1]){
          line([[0,lip-6,3],[s*18,lip-4,3],[s*31,lip-1,3],[s*47,lip+7,4]],.43);
          fasten(s*46,lip+8,5.1);
        }
        if(id!==4&&id!==6&&id!==7&&id!==10){
          line([[0,lip-22,.46],[0,lip-11,9],[0,lip-4,12],[0,lip+12,.67]],.69);
        }
        line([[-31,215,3],[-19,214,4],[0,213,4],[19,214,4],[31,215,3]],.29);
      }
      if(id===0&&chest)for(const s of [-1,1]){
        line([[s*14,149,2.3],[s*39,142,2.7],[s*77,112,3.6]],.34);
        line([[s*9,178,1.8],[s*34,176,3.4],[s*58,154,2.9]],.29);
        fasten(s*54,202,4);
      }
    }
    if(!fine&&kind!=='chest')continue;
    if(kind==='wrist'){
      // Sit each fastening on the painted band, not a fixed arm radius.
      const top=[26,26,26,26,21,20,21,21,14,14,14,14][id];
      const bottom=[210,210,210,210,207,206,207,207,209,208,208,208][id];
      for(const y of [top,bottom])for(const k of [-1,0,1]){
        const x=k*(bronze?134:98)/sx;
        const v=bronze?((y===top?689:1146)-y0)/sy:(y-cy+(y===top&&k?4:0))/sh;
        const r=(k?.91:1)*(bronze?17:13);
        coin(x,v,r/sx,r/sy,k?.38:.53,fine?10:6);
      }
    }else if(kind==='belt'){
      const y=id<4?78:id<8?81:64;
      for(const k of [-1,1])coin((k*118-x0)/sx,(y-y0)/sy,8/sx,8/sy,.56,9);
    }else if(kind==='shoulder'){
      for(const k of [-1,0,1]){
        const r=k?11:19;
        coin(k*55/sw,((id<8?184:182)-cy)/sh,r/sw,r/sh,k?.46:.71,fine?10:6);
      }
    }else if(kind==='chest'&&id===0){
      for(const k of [-1,1])coin(k*1.094,-.806,.318,.3,.85);
    }else if(kind==='shin'&&id!==7){
      for(const k of [-1,1])coin(k*29/sw,(198-cy)/sh,5/sw,6/sh,.35,7);
    }
  }
}
