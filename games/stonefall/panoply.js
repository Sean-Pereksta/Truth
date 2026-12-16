// Images are painted in elevation. Wrap each row of the elevation over a
// cross section of the shell. Measurements are atlas texels and world metres.
const {abs,PI,sin,cos,max,min,pow}=Math;
const tau=PI*2,clamp=x=>min(1,max(0,x));
const origin=[0,0,0];

// Depth of the superciliary arch, width of the temples and jaw clearance.
// Keep these measurements in the same local frame as the facial sculpt.
const helmetFit=[
  [.145,.171,.1],[.138,.165,.095],[.14,.16,.093],[.13,.159,.085]
];

// Side charts share an atlas with the same set order as the elevations.
// Use an equal area in the painted cheek guards around the jaw hinge,
// rather than pulling the front emblem halfway around a curved shell.
function sidePaint(p,i,chart,x,y,strength){
  p.flank??=[];
  p.flank[3*i]=(chart.cx-181+x)/1448;
  p.flank[3*i+1]=(chart.cy+y)/1086;
  p.flank[3*i+2]=strength;
  p.paint[3*i+2]=1;
}

function cheek(p,chart,metal,rim,side,w,d,jaw,far){
  const edges=[
    [.033,.96,1.79,147,99,119,245,157,215,159],
    [.012,.961,1.805,176,102,119,248,176,215,178],
    [-.01,.913,1.797,194,96,116,256,194,216,197],
    [-.027,.817,1.782,209,84,113,271,209,216,210],
    [-.04,.713,1.76,218,66,112,289,219,216,223],
    [-.047,.662,1.747,225,59,111,297,223,217,230],
    [-.078,.63,1.704,266,54,108,302,262,217,265],
    [-.103,.615,1.606,294,50,102,307,294,218,284],
    [-.119,.618,1.284,314,48,84,310,313,251,305],
    [-.13,.623,.962,327,46,69,312,328,281,322],
    [-.14,.635,.65,338,46,47,313,340,310,339]
  ];
  const n=far?3:p.detail?12:8;
  const seam=[],back=[];
  for(let j=0;j<edges.length;j++){
    const [y,inside,outside,v,left,right,fx,fy,bx,by]=edges[j];
    for(let k=0;k<=n;k++){
      const t=k/n,a=inside+(outside-inside)*t;
      const bend=clamp((j-4)/4);
      const curve=(w-.008*bend)*sin(a)+.003*sin(PI*t);
      const x=curve+bend*(jaw-.094)*(1-t);
      // The temple tucks under the brow, then falls behind the hinge.
      const bevel=clamp(1-j*.4)*clamp(t*1.65);
      const pos=[side*x,y-.003*sin(t*PI)-.023*bevel,-(d-.028*bend)*cos(a)];
      const i=p.vertex(pos,metal,t,j/(edges.length-1));
      stamp(p,i,chart,-side*(left+(right-left)*t),v,1);
      sidePaint(p,i,chart,fx+(bx-fx)*t,fy+(by-fy)*t+11*bevel,clamp((t-.04)*2.68));
      if(j&&k)p.i.push(i-n-2,i,i-n-1,i-n-2,i-1,i);
      if(!k)seam.push(pos);
      if(k===n)back.push(pos);
    }
  }
  if(!far){
    p.tube(rim,seam,.0038,6);
    p.tube(rim,back,.003,5);
  }
}

function nape(p,chart,metal,rim,w,d,n,far){
  const rows=[[.054,.945,117],[.018,.982,163],[-.012,.986,204],
    [-.053,.966,233],[-.087,.981,258],[-.1,1.008,279]];
  const edge=[];
  for(let j=0;j<rows.length;j++){
    const [y,scale,v]=rows[j];
    for(let k=0;k<=n;k++){
      const a=(k/n-.5)*3.31,bend=1-Math.abs(sin(a)),drop=clamp((j-3)*.5)*bend;
      const pos=[w*scale*(1-.068*clamp((j-2)/3))*sin(a),y-drop*.013,d*(scale-.035)*cos(a)];
      const i=p.vertex(pos,metal,k/n,1-j/(rows.length-1));
      stamp(p,i,chart,0,60,1);
      sidePaint(p,i,chart,205-cos(a)*139,v-10*drop,1);
      if(j&&k)p.i.push(i-n-2,i,i-n-1,i-n-2,i-1,i);
      if(j===rows.length-1)edge.push(pos);
    }
  }
  if(!far)p.tube(rim,edge,.0048,6);

  // Wrap the repoussé band from pivot to pivot. The upper and lower
  // chamfers pick up light across the back of the helmet as it turns.
  const band=far?[[.01,1.045,172],[-.021,1.036,193]]:
    [[.011,.983,165],[.008,1.039,171],[.004,1.056,177],
      [-.014,1.05,185],[-.019,1.045,191],[-.022,.981,196]];
  const span=3.36;
  for(let j=0;j<band.length;j++){
    const [y,scale,v]=band[j];
    for(let k=0;k<=n;k++){
      const a=span*(k/n-.5),c=cos(a);
      const i=p.vertex([w*scale*sin(a),y+.007*c,d*(scale-.002)*c],metal,k/n,j/(band.length-1));
      stamp(p,i,chart,0,49,1);
      sidePaint(p,i,chart,205-c*147,v,1);
      if(j&&k)p.i.push(i-n-2,i,i-n-1,i-n-2,i-1,i);
    }
  }
}

function plume(p,cloth,rim,far,solar){
  const n=far?10:28;
  const curve=(a,r,h)=>[0,r*cos(a)+.015,h*sin(a)+.053];
  const crest=Array.from({length:n+1},(_,j)=>curve(-.47+2.32*j/n,.18,.16));
  p.tube(rim,crest,.025,far?4:7);
  for(let j=0;j<=n;j++){
    const a=-.47+j*2.32/n;
    if(solar){
      // Longer, swept-back vanes echo the rays on the Sunforged brow.
      const fan=sin(PI*j/n),along=a+.075+.13*fan;
      const band=curve(along,.263+.029*fan,.239+.018*fan);
      const end=curve(along,.299+.064*fan,.263+.062*fan);
      p.tube(cloth,[crest[j],curve(a+.018,.241,.21),band,end],
        [.021,.029,.025,.015],far?3:6);
      if(!far)p.tube(rim,[band,curve(along,.275+.03*fan,.251+.02*fan)],[.026,.025],6);
    }else p.tube(cloth,[crest[j],curve(a,.239,.217),curve(a,.297+.007*cos(j*4),.277)],
      [.021,.027,.02],far?3:6);
  }
}

export function helmet(p,id,actor,{metal,rim,gem},cloth,far=false){
  const chart=gear(id,0,0),[w,d,jaw]=helmetFit[actor];
  const high=[.187,.191,.194,.201,.208,.184,.196,.204,.218,.21,.202,.217][id];
  const h=high-.033;
  const n=far?12:p.detail?64:32;
  const sideY=[16,24,38,59,85,110,132,149,172,175];
  const sideX=[0,36,61,84,101,114,124,127,128,123];
  const border=[];
  wrapChart(p,metal,chart,[
    [high,0,0,.009,11,0],[.033+h*.959,w*.31,d*.34,.007,18,37],
    [.033+h*.876,w*.495,d*.54,.006,31,58],[.033+h*.729,w*.713,d*.735,.005,51,85],
    [.033+h*.548,w*.852,d*.867,.002,78,105],[.033+h*.37,w*.948,d*.95,0,101,118],
    [.033+h*.193,w*.992,d*.99,0,121,123],[.042,w,d,0,132,126],
    [.026,w,d,0,142,127],[.019,w*.916,d*.92,0,145,123]
  ],{n,secondary(i,j,c){
    const cx=183+clamp(j/8)*13;
    const width=sideX[j]*(.762+.225*clamp((j-4)*.28));
    sidePaint(p,i,chart,cx-sideX[j]+width*(1+c),sideY[j],clamp((.54-c)*3.8));
  },curve(pt,uv,j,c,s){
    if(j<6)return;
    const fall=clamp((j-5)/3),x=abs(s);
    const arch=c>0?Math.sin(min(PI,x*3.4)):0;
    const drop=clamp((.7-c)*2.4);
    pt[1]+=fall*(.022*arch-.026*drop-.004);
    pt[2]+=fall*.011*max(0,c);
    uv[1]+=fall*(14-24*arch+17*drop);
    if(j===8&&c>.12)border.push([...pt]);
  }});
  if(!far){
    p.tube(rim,border,.0042,6);
  }
  // Only the rear and temple are closed. The mouth stays free to move.
  nape(p,chart,metal,rim,w,d,n>>1,far);
  for(const s of [-1,1]){
    cheek(p,chart,metal,rim,s,w,d,jaw,far);
    const x=w+.006;
    p.oval(rim,[s*x,-.005,-.016],[.007,.027,.027],origin,far?5:10);
    if(!far){
      // Concentric rings match the painted rosette in the side chart.
      const n=p.detail?18:10;
      const rows=[[.002,.026],[.008,.026],[.011,.022],[.011,.018],[.014,.015],[.019,.009],[.02,0]];
      for(let j=0;j<rows.length;j++){
        const [h,r]=rows[j];
        for(let k=0;k<=n;k++){
          const a=tau*k/n,c=cos(a),b=sin(a);
          const i=p.vertex([s*(x+h*.71),-.005+r*b,-.016+r*c],metal,k/n,j/6);
          stamp(p,i,chart,0,60,1);
          sidePaint(p,i,chart,221-r*c*966,178-r*b*966,1);
          if(j&&k)p.i.push(i-n-2,i,i-n-1,i-n-2,i-1,i);
          if(k===n)p.seams.push(i-n,i);
        }
      }
    }
    // A forged edge, fin, leaf or diadem projects beyond the basic dome.
    if(id===2||id===7){
      const base=[s*w,.029,-.03],bend=[s*(w+.039),.111,.016];
      const tip=[s*(w+.025),.197,.08];
      p.tube(rim,[base,bend,tip],[.019,.022,.001],5);
      if(id===7)p.tube(metal,[bend,[s*(w+.071),.145,-.008]],[.012,.001],4);
    }else if(id===3){
      // Follow the curve of the shell with three swept, bevelled feathers.
      // Keep their tips behind the hinge and outside the eye opening.
      for(let j=0;j<3;j++){
        const count=far?3:8;
        const ridges=[];
        for(let k=0;k<=count;k++){
          const t=k/count,curve=sin(PI*t);
          const x=s*(w+.001+.012*curve+.012*t);
          const y=.004+(.135-j*.043)*t-.014*j;
          const z=-.026+t*(.114+.023*j);
          const width=.022*(1-t)+.013*curve;
          for(let l=0;l<3;l++){
            const pt=[x+s*(l===1?.009*curve:0),y+(l-1)*width,z-(l-1)*width*.39];
            const i=p.vertex(pt,metal,t,l/2);
            // Paint each projecting feather from the pearl-white blades.
            sidePaint(p,i,chart,207-91*t,116-47*t+j*13+(1-l)*6,1);
            stamp(p,i,chart,-s*(31+t*66),73-21*t+j*12+(1-l)*6,1);
            if(l===2)ridges.push(pt);
            if(l&&k)p.i.push(i-4,i,i-3,i-4,i-1,i);
          }
        }
        if(!far)p.tube(rim,ridges,.0022,4);
      }
    }else if(id===5||id===10||id===11){
      const reach=id===5?.028:id===10?.067:.055;
      for(let j=0;j<3;j++){
        const x=s*(w-.009+j*.004),y=.045-.03*j;
        const tip=[x+s*reach,y+.116-j*.016,.061+j*.053];
        const root=[x,y,-.048],spine=[x+s*.029,y+.048,.023],heel=[x,y-.014,.075];
        const inner=[x+s*.007,y+.044,.022];
        p.patch(rim,[root,spine,tip]);
        p.patch(metal,[spine,heel,tip]);p.patch(metal,[root,spine,heel]);
        p.patch(metal,[root,tip,inner]);p.patch(rim,[inner,tip,heel]);p.patch(metal,[root,heel,inner]);
        if(!far)p.tube(rim,[root,spine,tip],[.006,.006,.001],4);
      }
    }else if(id===6){
      p.tube(metal,[[s*w,.024,0],[s*.184,.113,.035],[s*.178,.167,.105]],[.027,.021,.001],6);
    }
  }
  if(id===0||id===9)plume(p,cloth,rim,far,id===9);
  if(id===1||id===4||id===8){
    const radius=id===1?.007:.016;
    const band=Array.from({length:21},(_,k)=>{
      const a=2.19*(k/20)-.57;
      return [0,.033+(high-.033)*cos(a),d*sin(a)+.007*cos(a)];
    });
    p.tube(id===1?rim:metal,band,band.map((v,i)=>radius*min(1,i*.33,(20-i)*.34)),6);
    if(id!==1)p.oval(gem,[0,.116,-d*.861],[.014,.022,.014],origin,8);
  }
}

const gear=(id,column,row)=>({
  sheet:2,width:2896,height:2172,
  cx:181+362*(id%4)+column*1448,
  cy:362*Math.floor(id/4)+row*1086
});

function stamp(p,i,chart,x,y,weight){
  p.paint??=[];
  p.paint[i*3]=chart.sheet+(chart.cx+x)/chart.width;
  p.paint[i*3+1]=(chart.cy+y)/chart.height;
  p.paint[i*3+2]=weight;
  if(chart.teal){
    p.flank??=[];
    p.flank[i*3+2]=-1;
  }
}

// Sections run from the crown to the rim. The last two columns specify
// where the centre and sides of this row sit in the painted design.
// Keeping both endpoints makes the seam and normals continuous.
export function wrapChart(p,tone,chart,rows,{
  n=p.reduced?8:p.detail?32:16,turn=0,offset=origin,curve,repeat=false,secondary
}={}){
  p.swatch(abs(rows[0][0]-rows.at(-1)[0]));
  for(let j=0;j<rows.length;j++){
    const [y,w,d,z,v,r]=rows[j];
    for(let k=0;k<=n;k++){
      const a=tau*(k/n-.5),c=cos(a),s=sin(a);
      const u=repeat?abs(c):c;
      const point=[-sin(a+turn)*w+offset[0],y+offset[1],z-cos(a+turn)*d+offset[2]];
      const texel=[s*r,v,clamp((u+.08)*2.4)];
      curve?.(point,texel,j,c,s,a);
      const i=p.vertex(point,tone,k/n,j/(rows.length-1));
      stamp(p,i,chart,...texel);
      secondary?.(i,j,c);
      if(j&&k)p.i.push(i-n-2,i,i-n-1,i-n-2,i-1,i);
      if(k===n)p.seams.push(i-n,i);
    }
  }
}

// Heavy plate, wrapped linen, gilded scale and crystal have different
// silhouettes in addition to different emblems. Values for each set give
// extra chest depth, shoulder flare, cuff flare and the rise of the greave.
const fit=[
  [10, 7, 2,16],[23,16, 8,20],[15,10, 4,33],[21,12, 6,39],
  [ 1, 0,-2, 9],[11, 5, 1,31],[27,21,10,37],[ 8, 3, 3,23],
  [ 3, 2, 0,11],[19,14, 5,29],[18,18, 7,42],[24,19, 9,48]
].map(row=>row.map(x=>x*.001));

// Model the relief in the painted plate's own coordinates. A crest follows
// the torso's curvature and moves as part of the same indexed shell.
const peak=(x,r)=>clamp(1-abs(x)/r);
const oval=(x,y,w,h)=>clamp(1-(x/w)**2-(y/h)**2);
function relief(id,u,v){
  const x=abs(u),y=v-134;
  switch(id){
    case 0: // Domed bronze boss with a rolled edge.
      return .021*oval(x,y-13,35,34)+.006*peak(Math.hypot(x,y-13)-34,11);
    case 1: // Eagle keel and swept wings.
      return .016*peak(x,28)*peak(y,82)+.01*peak(y+x*.43-6,36)*peak(x,116);
    case 2:
      return .019*oval(x,y-5,47,48)+.006*peak(y-.46*x-29,21)*peak(x,89);
    case 3: // Ruby cut to a point, recessed between its wings.
      return .029*clamp(1-x/28-abs(y)/48)+.012*peak(y+x*.49-19,32)*peak(x-53,62);
    case 4: // Scarab sitting over crossed linen.
      return .014*oval(x,y-9,25,34)+.006*peak(y+.5*x-21,19)*peak(x-42,69);
    case 5: { // Radiating, fluted shell and pearl.
      const flute=.5+.5*cos(13*Math.atan2(x,27-y));
      return .024*oval(x,y-24,24,29)+(.009+.008*flute)*oval(x,y+13,68,51);
    }
    case 6: // Three hollow channels in the basalt.
      return .012*peak(y-.56*x-9,24)*peak(x,90)-.007*peak(x,11)*peak(y,104);
    case 7: { // Leaf midrib, two blades and a branching thorn rim.
      const leaf=peak(x,24)*peak(y+22,67)+.65*peak(y+.84*x-16,19)*peak(x-28,27);
      const thorn=peak(x-48-.0018*(y+18)**2,12)*peak(y+10,81);
      return .025*leaf+.013*thorn+.009*peak(abs(u-(y-119)*.62),14)*peak(y-83,80);
    }
    case 8: { // Crescent over a diagonal sash.
      const moon=max(0,oval(x,y+23,47,51)-oval(u-12,y+35,39,43));
      return .011*moon+.009*peak(y+.68*u-63,28);
    }
    case 9: { // Raised disk on a fluted sunburst.
      const radius=Math.hypot(x,y),spoke=cos(12*Math.atan2(x,y));
      return .041*oval(x,y,41,41)+(.006+.005*spoke)*peak(radius-49,43);
    }
    case 10: // Overlapping scales and a beveled crystal.
      return .031*clamp(1-x/27-abs(y+6)/55)+.01*peak(y-.53*x-27,18)*peak(x,84);
    case 11: // An elongated faceted stone with a split outer bevel.
      return .034*clamp(1-x/37-abs(y+9)/71)+.008*peak(y+.65*x-45,22);
  }
}

function plateRows(rows,detail){
  const section=[];
  for(let i=0;i<rows.length;i++){
    const current=rows[i],previous=rows[i-1];
    if(previous&&i>=2&&i<=8){
      const count=detail?3:2;
      for(let j=1;j<count;j++)
        section.push(current.map((v,k)=>previous[k]+(v-previous[k])*j/count));
    }
    section.push(current);
  }
  return section;
}

export function breastplate(p,id,team,{metal,rim},far=false){
  const chart={sheet:1,width:1448,height:1086,cx:[200,550,902,1256][id%4],
    cy:[0,350,701][Math.floor(id/4)],teal:!team&&!id};
  const [r]=fit[id],v=r*.58;
  const rows=[
    [.491,.086,.071,0,28,71],[.461,.196,.123,-.001,38,133],
    [.418,.224+v,.15,-.005,67,153],[.368,.229+v,.172+r,-.006,98,153],
    [.327,.228+v,.18+r,-.006,135,149],[.293,.221+v,.174+r,-.006,158,141],
    [.246,.203+v,.154+r,-.004,189,128],[.205,.192+v,.147+r,-.002,215,118],
    [.153,.186+v,.144+v,-.001,248,108],[.109,.183+v,.14+v,0,276,107],
    [.072,.185+v,.143+v,0,303,107],[.051,.18,.137,0,316,73]
  ];
  const surface=far?rows.filter((_,i)=>[0,2,4,7,11].includes(i)):plateRows(rows,p.detail);
  wrapChart(p,metal,chart,surface,{
    n:far?10:p.detail?64:32,
    curve(pt,uv,j,c,s){
      const y=pt[1],front=clamp(c);
      // Extra thickness belongs on the front plate. The back follows
      // the ribs so the raised details stay under the resting cape.
      if(c<0)pt[2]+=c*(r+.007)*clamp((y-.205)*9)*clamp((.46-y)*12);
      // Raised pectoral planes and a tucked-in, bevelled waist.
      if(y>.24&&y<.417){
        const ridge=.5+.5*cos((y-.327)*35);
        pt[2]-=front*ridge*(.008+.019*abs(sin(s*3.6)));
      }
      if(front>.18&&y>.084&&y<.458){
        const rise=relief(id,uv[0],uv[1])*clamp((front-.18)*2.3);
        pt[2]-=front*rise;
        pt[0]-=.52*s*rise;
      }
      if(y<.21){
        const edge=abs(s);
        pt[1]+=(.008+r*.28)*edge;
        uv[1]-=17*edge;
      }
    }
  });
  if(!far)for(const s of [-1,1]){
    const rail=[[s*.163,.45,-.095],[s*(.192+v),.384,-.109],[s*(.209+v),.29,-.077],
      [s*(.178+v),.187,-.069],[s*.164,.07,-.069]];
    p.tube(rim,rail,[.012,.009,.006,.005,.008],5);
  }
}

export function shoulder(p,id,side,{metal,rim},binding,team){
  const chart=gear(id,1,0),f=fit[id][1];
  chart.teal=!team&&!id;
  const h=.113+f,w=.119+f,d=.138+f;
  p.rings(binding,[[-.161,.096,.108],[-.123,.102,.122],[-.072,.108,.127]],p.detail?22:12);
  wrapChart(p,metal,chart,[
    [h,0,0,0,18,0],[h-.009,w*.37,d*.37,0,29,48],
    [h-.029,w*.63,d*.65,0,50,84],[h-.063,w*.84,d*.85,0,89,114],
    [.016,w*.939,d*.95,0,124,133],[-.02,w*.983,d*.988,0,165,141],
    [-.046,w,d,0,195,144],[-.061,w+.003,d+.002,0,214,143],
    [-.071,w-.004,d-.003,0,227,143],[-.074,w-.018,d-.02,0,238,127],
    [-.091,w-.013,d-.014,0,257,121],[-.119,w-.011,d-.018,0,292,129],
    [-.146,w-.009,d-.017,0,330,136],[-.151,w-.018,d-.024,0,335,122]
  ],{
    turn:-side*.8,repeat:true,n:p.reduced?8:p.detail?30:16,
    curve(pt,uv,j,c,s){
      const l=abs(s);
      pt[0]+=side*(.014+f*.4);
      if(j>=5&&j<=9){
        pt[1]-=l*l*.014;
        uv[1]+=l*l*12;
      }
      if(j>=10){
        pt[1]+=.031*l;
        uv[1]-=l*37;
      }
    }
  });
  if(id===2||id===5||id===7||id===10||id===11){
    // Sweep the rim back into small layered leaves. Keep their inside edge
    // buried in the cap so it cannot cross the cheek in a raised-arm pose.
    for(let k=0;k<3;k++){
      const z=.015+.051*k,b=side*(w-.01-.018*k);
      const peak=[b+side*(.038+f),.072+f*2+.01*k,z+.026];
      const low=[b,-.045,z-.044],back=[b-side*.018,.02,z+.033];
      const spine=[b+side*.036,.006,z];
      p.patch(metal,[low,peak,spine]);p.patch(rim,[spine,peak,back]);p.patch(metal,[back,spine,low]);
    }
  }
}

export function greave(p,id,s,{metal,rim},leather,team){
  const lift=fit[id][3];
  wrapChart(p,metal,{...gear(id,1,1),teal:!team&&!id},[
    [-.06,.094,.104,.004,24,69],[-.065,.112,.125,.004,33,76],
    [-.087,.118,.139,.006,56,79],[-.113,.119,.141,.01,88,87],
    [-.149,.116,.136,.016,128,77],[-.198,.107,.124,.018,172,65],
    [-.256,.091,.11,.015,221,52],[-.299,.084,.101,.011,265,49],
    [-.319,.082,.096,.009,297,52],[-.342,.081,.093,.008,321,54],
    [-.357,.078,.091,.009,339,52],[-.362,.068,.077,.009,342,49]
  ],{
    turn:-s*.1,
    curve(pt,uv,j,c,x){
      const peak=clamp(1-j*.22)*clamp(c);
      pt[1]-=abs(x)*.005;
      pt[1]+=lift*peak;
      pt[2]-=(lift*.23+.008)*clamp(c)*pow(1-abs(x),3);
      if(j<=2)uv[1]+=abs(x)*11;
      if(j>=8)uv[1]+=abs(x)*5;
    }
  });
  for(const [y,r,d,z] of [[-.104,.117,.139,.008],[-.297,.083,.105,.012]]){
    p.rings(leather,[[y-.013,r,d,z],[y-.01,r+.003,d+.003,z],[y+.011,r+.002,d+.003,z],
      [y+.014,r,d,z]],p.detail?16:8,origin,origin,-1.71,1.71);
    p.oval(rim,[s*(r+.003),y,-.003],[.006,.012,.013],origin,6);
  }
}

export function vambrace(p,id,s,teamCloth,{metal,rim},fp,team){
  const f=fit[id][2],r=.073+f;
  const n=p.reduced?7:p.detail?36:16;
  // Leave a narrow strip of the team sleeve visible at each end.
  p.rings(teamCloth,[[-.309,.044],[-.299,.053],[-.248,.06],[-.121,.071],[-.089,.071],[-.084,.066]],n);
  const chart=fp&&!id?{sheet:3,width:1881,height:1254,cx:316,cy:0}:gear(id,0,1);
  chart.teal=!id&&!team&&!fp;
  const rows=[
    [-.101,r-.009,r-.005,0,31,110],[-.104,r+.002,r+.006,0,36,130],
    [-.114,r+.003,r+.007,0,45,136],[-.133,r+.002,r+.004,0,69,132],
    [-.14,r-.002,r+.001,0,79,116],[-.179,.069+f,.071+f,0,137,107],
    [-.205,.066+f,.068+f,0,180,104],[-.238,.062+f,.064+f,0,226,104],
    [-.263,.058+f,.06+f,0,270,108],[-.269,.062+f,.063+f,0,279,121],
    [-.285,.061+f,.062+f,0,305,126],[-.293,.059+f,.06+f,0,319,117],
    [-.296,.051,.052,0,322,110]
  ];
  for(const row of rows){
    if(chart.sheet===3){
      row[4]=666+(row[4]-31)*1.74;
      row[0]-=.029*sin(PI*(row[4]-666)/506);
      row[5]*=1.43;
    }else row[4]-=8*Math.floor(id/4);
  }
  wrapChart(p,metal,chart,rows,{n,repeat:true,turn:s*(fp?1.06:-.58),
    curve(pt,uv,j,c,x){
      if(j<4)pt[1]+=(.008+f)*abs(c);
      if(j>8)pt[1]-=f*.5*abs(c);
    }});
  if(id===2||id===6||id===10||id===11){
    // A fluted crest at the elbow, outside the sleeve.
    const angle=s*(fp?1.06:-.58);
    const vertex=(a,h,b)=>[-b*sin(a+angle),h,-b*cos(a+angle)];
    const rimHeight=id===2?-.068:id===6?-.076:id===10?-.051:-.06;
    for(const k of [-1,0,1]){
      const a=k*.47;
      const tip=vertex(a,rimHeight-.016*abs(k),r+(id===11?.019:.008));
      const heel=vertex(a,-.134,r+.001);
      p.patch(rim,[tip,vertex(a-.25,-.11,r+.005),heel]);
      p.patch(metal,[tip,heel,vertex(a+.25,-.11,r+.005)]);
    }
  }
  if(p.detail)for(const y of [-.103,-.292]){
    const b=y<-.2?.06+f:r+.002;
    p.rings(rim,[[y-.002,b,b+.002],[y,b+.001,b+.003],[y+.002,b,b+.002]],n);
  }
}

// The belt stays on the pelvis as the chest twists. Separate overlapping
// plates use individual strips of the painting and lift with each thigh.
export function tassets(p,id,team,metal,lining,build){
  const chart={sheet:5,width:1448,height:1086,cx:[190,546,904,1263][id%4],
    cy:[0,350,704][Math.floor(id/4)],teal:!id&&!team};
  const width=.19+fit[id][0]*.38;
  wrapChart(p,metal,chart,[
    [.077,width-.017,.133,0,49,136],[.068,width,.16,0,53,142],
    [.048,width+.004,.164,0,65,141],[.017,width+.003,.166,0,86,143],
    [-.006,width+.003,.163,0,101,142],[-.024,width,.162,0,111,141]
  ],{n:p.reduced?12:p.detail?36:22,repeat:true,curve(pt,uv,j,c,s){
    const buckle=clamp(1-abs(s)*2.4);
    const f=(j/5-.5)*2;
    pt[2]-=.022*buckle*c;
    pt[1]-=f*buckle*.018;
    uv[1]+=f*buckle*18;
  }});
  p.rings(lining,[[-.194,.254,.19],[-.086,.223,.17],[-.005,.179,.15]],18);
  const n=p.reduced?2:p.detail?6:4;
  for(let i=-5;i<=6;i++){
    const k=i>3?i-6:i< -3?i+6:i;
    const rank=min(2,abs(k)),sgn=Math.sign(k);
    const reach=[.291,.271,.247][rank];
    for(let j=0;j<=4;j++){
      for(let m=0;m<=n;m++){
        const u=m/n*2-1;
        const edge=abs(u),middle=1-edge;
        const t=[0,.33,.7,.875,.94+.06*middle][j];
        const a=(i+(.563-.031*t)*u)*PI/6;
        const layer=.0045*(2-rank)+middle*.005;
        const spread=clamp((1.24-build)*5);
        const w=width+(.092+spread*.026)*Math.sqrt(t)+layer,d=.159+.087*t+layer;
        const h=-.002-reach*t;
        const x=-sin(a)*w*(1+.054*sin(PI*t)),z=-cos(a)*d*(1+.18*sin(a)**2);
        const left=[0,40+t*9,94+t*12][rank];
        const right=[40+9*t,94+12*t,129+t*27][rank];
        const v=[108,162,231,263,288+42*middle][j]-(rank===1?16:rank===2?39:0)*t;
        const col=rank===0?u*right:sgn*(right+left)*.5+u*(right-left)*.5;
        const q=p.vertex([x,h,z],metal,m/n,j/4);
        stamp(p,q,chart,col,v,1);
        if(m&&j)p.i.push(q-n-2,q,q-n-1,q-n-2,q-1,q);
      }
    }
  }
}
