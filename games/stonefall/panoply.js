// Images are painted in elevation. Wrap each row of the elevation over a
// cross section of the shell. Measurements are atlas texels and world metres.
import {emboss} from './raised.js';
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
  const n=far?3:p.detail?12:6;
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
    // Fold the bevel around the open tip, down the rear return and
    // back underneath the hinge. Join both sides at the chin.
    const chin=seam.at(-1);
    p.tube(rim,[...back,chin],[...back.map(()=>.0033),.0041],5);
    p.tube(rim,seam,.0038,6);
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

// Small inlaid leaves or crystal fins growing out of the joint. The bright
// spine, two slopes and darker return form a solid section even in profile.
// Reuse each design's own enamel and cut stone from its cuff painting.
const facets={
  2:[3,246,22,43],5:[0,257,23,33],6:[1,134,26,68],
  7:[0,117,24,52],10:[2,126,32,56],11:[1,130,26,64]
};
function quill(p,id,metal,rim,start,end,normal,width,depth){
  const [cx,cy,sw,sh]=facets[id],chart=gear(id,0,1);
  const crystal=id===6||id>=10;
  const norm=v=>{
    const d=Math.hypot(...v);
    return v.map(x=>x/d);
  };
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  const axis=end.map((x,j)=>x-start[j]);
  const side=norm(cross(axis,normal)),out=norm(cross(side,axis));
  const arc=p.reduced?[0,.44,1]:!p.detail?[0,.31,.63,1]:crystal?[0,.34,.53,.94,1]:[0,.2,.42,.57,.79,.94,1];
  const section=p.detail?[[-1,0],[-.82,.33],[-.23,.74],[0,1],[.19,.72],[.8,.3],[1,0],[0,-.61]]:
    [[-1,0],[0,1],[1,0],[0,-.5]];
  const n=section.length;
  p.swatch(.12);
  for(let j=0;j<arc.length;j++){
    const t=arc[j],rise=sin(t*PI);
    const flare=crystal?(t<.34?.3+2.06*t:(1-t)/.66):.32*(1-t)+.8*rise;
    const curve=depth*(crystal?.2:.8)*rise;
    const ring=p.p.length/3;
    for(const [w,h] of section){
      const d=w*width*flare;
      const pt=start.map((x,l)=>x+axis[l]*t+side[l]*d+out[l]*(curve+h*depth*flare));
      const edge=abs(w)>.79,light=edge?.72:h<0?.38:h===1?1.14:.94;
      const i=p.vertex(pt,edge?rim:metal,(w+1)*.5,t,light);
      const weight=abs(w)>=.99||h<0?0:edge?.53:1;
      stamp(p,i,chart,cx+w*sw*flare,cy+sh*(1-2*t),weight);
    }
    for(let i=0;i<n;i++){
      const a=ring+i,b=ring+(i+1)%n;
      if(j){
        p.i.push(a-n,b-n,a);
        if(t<1)p.i.push(b-n,b,a);
      }else if(i&&i<n-1)p.i.push(ring,b,a);
    }
  }
}

// A thick, ridged blade in a radial plane. The lower point sits inside
// the shell. Independent faces keep hard specular breaks along the spine.
// At distance just keep the outline and the two opposing slopes.
function blade(p,{metal,edge,inlay},angle,root,tip,width,depth,cut=.38){
  const x=sin(angle),z=cos(angle);
  const at=(t,w,h)=>[
    root[0]+t*(tip[0]-root[0])+w*z+h*x,
    root[1]+t*(tip[1]-root[1]),
    root[2]+t*(tip[2]-root[2])-w*x+h*z
  ];
  const left=at(cut,-width,0),right=at(cut,width,0);
  const keel=at(cut,0,-depth*.75),spine=at(cut,0,depth);
  if(p.reduced){
    p.patch(metal,[root,left,tip]);
    p.patch(edge,[root,tip,right]);
    return;
  }
  for(const side of [left,right]){
    p.patch(metal,[root,side,keel]);
    p.patch(metal,[keel,side,tip]);
    p.patch(edge,[root,side,spine]);
    p.patch(metal,[spine,side,tip]);
  }
  // A narrow enamel channel runs from the foot to the point.
  for(const w of [-1,1]){
    const lip=at(cut,w*width*.16,depth*.85);
    const crown=at(cut,0,depth*1.12);
    p.patch(inlay,[root,lip,crown]);
    p.patch(inlay,[crown,lip,tip]);
  }
}

function diadem(p,id,colors,w,d){
  // The royal coronet curves around the temples. The volcanic sets
  // break into swept horns while Moonveil forms a rising crescent.
  const royal=id===3,moon=id===8;
  const count=royal?3:moon?4:2;
  for(let j=-count;j<=count;j++){
    if(!royal&&!j)continue;
    const t=abs(j)/count,a=PI-j*(royal?.44:moon?.29:.65);
    const r=royal?.91:moon?.99:1.15,high=royal?.264-.049*t+.019*cos(PI*j):
      moon?.122+.14*t*t:id===6?.177+.083*t:.26-.037*t;
    const point=(f,h,z)=>[w*f*sin(a),h,d*f*cos(a)+z];
    blade(p,colors,a,point(.954,.052,0),point(r,high,royal?.041:moon?.024:.105),
      royal?.038:moon?.028:.039,moon?.012:.023,royal?.52:.32);
  }
}

export function helmet(p,id,actor,colors,cloth,far=false){
  const {metal,rim}=colors;
  const chart=gear(id,0,0),[w,d,jaw]=helmetFit[actor];
  const high=[.187,.191,.194,.201,.208,.184,.196,.204,.218,.21,.202,.217][id];
  const h=high-.033;
  const n=far?12:p.detail?64:24;
  const sideY=[16,24,38,59,85,110,132,149,172,175];
  const sideX=[0,36,61,84,101,114,124,127,128,123];
  const border=[];
  wrapChart(p,metal,chart,[
    [high,0,0,.009,11,0],[.033+h*.959,w*.31,d*.34,.007,18,37],
    [.033+h*.876,w*.495,d*.54,.006,31,58],[.033+h*.729,w*.713,d*.735,.005,51,85],
    [.033+h*.548,w*.852,d*.867,.002,78,105],[.033+h*.37,w*.948,d*.95,0,101,118],
    [.033+h*.193,w*.992,d*.99,0,121,123],[.042,w,d,0,132,126],
    [.026,w,d,0,142,127],[.019,w*.916,d*.92,0,145,123]
  ],{n,crest:far?null:'helm',id,secondary(i,j,c){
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
    p.oval(rim,[s*x,-.005,-.016],[.007,.027,.027],origin,far?5:p.detail?10:8);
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
      const base=[s*w,.012,-.023],tip=[s*(w+.027),.185,.089];
      quill(p,id,metal,rim,base,tip,[s,.1,-.1],.033,.017);
      quill(p,id,metal,rim,base,[s*(w+.039),.098,.126],[s,0,.03],.024,.012);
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
      const reach=id===5?.028:id===10?.06:.052;
      for(let j=0;j<3;j++){
        const x=s*(w-.002+j*.005),y=.017-.008*j;
        const end=[x+s*(reach-.009*j),y+.126-j*.042,.062+j*.046];
        quill(p,id,metal,rim,[x,y,-.027],end,[s,0,0],.032-j*.002,.013);
      }
    }else if(id===6){
      quill(p,id,metal,rim,[s*w,.01,-.02],[s*.172,.167,.105],[s,.04,0],.035,.022);
    }
  }
  if(id===0||id===9)plume(p,cloth,rim,far,id===9);
  if(id===3||id===6||id===8||id===11)diadem(p,id,colors,w,d);
  if(id===1||id===4||id===8){
    const radius=id===1?.007:.016;
    const count=far?7:p.detail?20:12;
    const band=Array.from({length:count+1},(_,k)=>{
      const a=1.94*(k/count)-.32;
      return [0,.033+(high-.033)*cos(a),d*sin(a)+.007*cos(a)];
    });
    p.tube(id===1?rim:metal,band,band.map((v,i)=>radius*min(1,i*6/count,(count-i)*6/count)),far?4:6);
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
  n=p.reduced?8:p.detail?32:16,turn=0,offset=origin,curve,repeat=false,secondary,crest,id,inlay
}={}){
  // A distant articulated body only needs the outside silhouette. Skip
  // the small lip loops without changing the coordinates of kept rows.
  const keep=p.reduced&&({
    shoulder:[0,2,4,7,9,12,13],shin:[0,2,4,6,10,11],
    wrist:[0,2,4,7,10,12],belt:[0,2,5]
  })[crest];
  const first=p.p.length/3;
  p.swatch(abs(rows[0][0]-rows.at(-1)[0]));
  for(let j=0;j<rows.length;j++){
    if(keep&&!keep.includes(j))continue;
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
  if(crest)emboss(p,tone,chart,rows,first,n,turn,repeat,crest,id,stamp,inlay);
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

export function breastplate(p,id,team,{metal,rim,inlay},far=false){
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
    n:far?10:p.detail?64:32,crest:far?null:'chest',id,inlay,
    curve(pt,uv,j,c,s){
      const y=pt[1],front=clamp(c);
      // Tideguard flares at the collar like its scallop and narrows
      // toward the pearl. Keep this silhouette even on the distant rig.
      if(id===5){
        const flare=peak(y-.377,.123);
        pt[0]*=1+.032*flare-.025*peak(y-.215,.093);
        pt[2]-=front*.01*flare*(.35+.65*front);
      }
      // Extra thickness belongs on the front plate. The back follows
      // the ribs so the raised details stay under the resting cape.
      if(c<0)pt[2]+=c*(r+.007)*clamp((y-.205)*9)*clamp((.46-y)*12);
      // Raised pectoral planes and a tucked-in, bevelled waist.
      if(y>.24&&y<.417){
        const ridge=.5+.5*cos((y-.327)*35);
        pt[2]-=front*ridge*(.008+.019*abs(sin(s*3.6)));
      }
      if(front>.18&&y>.084&&y<.458){
        const rise=relief(id,uv[0],uv[1])*clamp((front-.18)*2.3)*(far?1:.4);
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

// Outward reach, elevation and sweep (mm) of the ridges on each cap.
// Keep their roots on the outer half so lifting an arm clears the jaw.
const fans={
  2:[[27,99,-28],[49,136,26],[44,116,81],[27,77,138]],   // jade leaves
  3:[[27,93,-81],[46,132,-39],[64,159,0],[46,132,39],[27,93,81]],
  5:[[18,113,10],[27,118,60],[35,96,114],[23,53,161]], // shell fin
  6:[[43,97,-81],[77,135,-34],[56,115,8],[98,173,50],[65,106,104]],
  7:[[58,83,-64],[86,165,0],[44,102,65]],              // bone thorns
  9:[[28,71,-115],[58,125,-86],[66,145,-45],[87,189,0],
    [66,145,45],[58,125,86],[28,71,115]],
  10:[[35,92,-96],[41,145,-54],[78,203,-8],[65,163,50],[47,103,106]],
  11:[[69,143,-61],[95,197,29],[70,119,121]]
};

// Turn the hem out over the upper arm. Hard plates have a deep, dark
// return under a polished lip. The cloth sets fall into smaller folds.
function shoulderHem(p,id,side,{metal,edge},binding,w,d){
  const soft=id===4||id===8,n=p.detail?22:10;
  const start=side*PI/2-1.49;
  const flare=id===1?.029:soft?.006:.015;
  const fall=id===0?.033:id===1?.009:id===4?.043:.021;
  const rows=[[-.102,-.018,metal,.44],[-.138,flare,metal,1],
    [-.15,flare,edge,1.06],[-.158,-.021,binding,.47]];
  p.swatch(.072);
  for(const [j,[y,r,color,shade]] of rows.entries()){
    for(let k=0;k<=n;k++){
      const t=k/n,a=start+2.98*t,bulge=sin(PI*t);
      const lip=-.022+(r+.022)*bulge;
      const scallop=soft?.009*cos(6*PI*t):0;
      const i=p.vertex([(w+lip)*sin(a)+side*.017,
        y-(fall+scallop)*bulge*min(j,1),(d+lip)*cos(a)],color,t,j/3,shade);
      if(j&&k)p.i.push(i-n-2,i,i-n-1,i-n-2,i-1,i);
    }
  }
  if(id===1&&p.detail)for(let k=-2;k<=2;k++){
    const a=k*.43;
    p.oval(edge,[side*(.017+(w+.024)*cos(a)),-.142,(d+.024)*sin(a)],
      [.008,.009,.009],origin,6);
  }
}

export function shoulder(p,id,side,colors,binding,team){
  const {metal}=colors;
  const chart=gear(id,1,0),f=fit[id][1];
  chart.teal=!team&&!id;
  const h=.113+f,w=.119+f,d=.138+f;
  p.rings(binding,[[-.161,.096,.108],[-.123,.102,.122],[-.072,.108,.127]],p.reduced?6:p.detail?22:10);
  wrapChart(p,metal,chart,[
    [h,0,0,0,18,0],[h-.009,w*.37,d*.37,0,29,48],
    [h-.029,w*.63,d*.65,0,50,84],[h-.063,w*.84,d*.85,0,89,114],
    [.016,w*.939,d*.95,0,124,133],[-.02,w*.983,d*.988,0,165,141],
    [-.046,w,d,0,195,144],[-.061,w+.003,d+.002,0,214,143],
    [-.071,w-.004,d-.003,0,227,143],[-.074,w-.018,d-.02,0,238,127],
    [-.091,w-.013,d-.014,0,257,121],[-.119,w-.011,d-.018,0,292,129],
    [-.146,w-.009,d-.017,0,330,136],[-.151,w-.018,d-.024,0,335,122]
  ],{
    turn:-side*.8,repeat:true,n:p.reduced?8:p.detail?30:14,crest:'shoulder',id,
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
  if(!p.reduced)shoulderHem(p,id,side,colors,binding,w,d);
  const fan=fans[id];
  if(!fan)return;
  for(const [k,[reach,rise,sweep]] of fan.entries()){
    if(id===7&&side<0&&k!==1)continue;
    const z=(k-(fan.length-1)*.5)*.16/fan.length;
    const root=[side*(w+.007-.37*abs(z)),-.04,z];
    const tip=[side*(w+.018+reach*.001),rise*.001,sweep*.001];
    const width=id===7?.017:id===11?.049:id===6?.036:.026;
    blade(p,colors,side*PI/2,root,tip,width,id===6?.037:.021,id===7?.22:.43);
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
    turn:-s*.1,crest:'shin',id,
    curve(pt,uv,j,c,x){
      const peak=clamp(1-j*.22)*clamp(c);
      pt[1]-=abs(x)*.005;
      pt[1]+=lift*peak;
      pt[2]-=(lift*.23+.008)*clamp(c)*pow(1-abs(x),3);
      if(j<=2)uv[1]+=abs(x)*11;
      if(j>=8)uv[1]+=abs(x)*5;
    }
  });
  if(p.reduced)return;
  for(const [y,r,d,z] of [[-.104,.117,.139,.008],[-.297,.083,.105,.012]]){
    p.rings(leather,[[y-.013,r,d,z],[y-.01,r+.003,d+.003,z],[y+.011,r+.002,d+.003,z],
      [y+.014,r,d,z]],p.detail?16:8,origin,origin,-1.71,1.71);
    p.oval(rim,[s*(r+.003),y,-.003],[.006,.012,.013],origin,6);
  }
}

// Roll the metal back into the cuff on both ends. Sample the same angles
// and flare as the plate, so the lip stays seated through a wrist turn.
function cuffEdge(p,trim,n,turn,f,elbow){
  const width=(elbow?.075:.059)+f,depth=width+(elbow?.004:.001);
  const sign=elbow?1:-1, edge=elbow?-.104:-.294;
  const sleeve=elbow?.057:.044,flare=elbow?.008+f:f*.5;
  const section=p.detail?[
    [-.005,width-.002,depth-.002,.55],[-.003,width+.002,depth+.002,.91],
    [.001,width+.0026,depth+.0026,1.13],[.004,width,depth,1],
    [.004,sleeve+.003,sleeve+.003,.66],[.002,sleeve,sleeve,.48]
  ]:[
    [-.004,width-.002,depth-.002,.61],[.001,width+.002,depth+.002,1.1],
    [.003,sleeve,sleeve,.54]
  ];
  p.swatch(.018);
  for(let j=0;j<section.length;j++){
    const [offset,rx,rz,light]=section[j];
    for(let k=0;k<=n;k++){
      const a=tau*(k/n-.5),y=edge+sign*(offset+flare*abs(cos(a)));
      const i=p.vertex([-sin(a+turn)*rx,y,-cos(a+turn)*rz],trim,k/n,j/(section.length-1),light);
      if(j&&k)p.i.push(i-n-2,i,i-n-1,i-n-2,i-1,i);
      if(k===n)p.seams.push(i-n,i);
    }
  }
}

// Join the two sides of a rigid cuff over the hinge line. A raised
// middle rib and two sockets cover the point where the painted panels
// meet. Soft wrappings instead carry their folds across the join.
function sideClasp(p,id,metal,trim,rows,turn,chart,top){
  const soft=id===4||id===8;
  const n=8;
  for(const side of [-1,1]){
    const angle=turn+side*PI/2;
    const point=(a,y,r,d)=>[-sin(angle+a)*r,y,-cos(angle+a)*d];
    if(soft){
      // A compound fold hooks into the edge of each wrap. Record the
      // widening on the sides in the two adjacent chart projections.
      const folds=id===4?[[5,.01],[6,-.018],[7,-.011]]:[[5,-.017],[7,.005]];
      for(const [row,offset] of folds){
        const [y,r,d,,,w]=rows[row];
        for(let j=0;j<=n;j++){
          const x=j/n*2-1,f=1-x*x,curve=.013*x*x;
          for(let k=0;k<5;k++){
            const t=k/4,h=f*[0,.002,.004,.003,0][k]-.0008;
            const dy=offset+curve+.013*(.5-t);
            const roll=(dy<0?1.08:1);
            const delta=h+.095*dy;
            const i=p.vertex(point(.59*x,y+dy,(r+delta)*1.003,d+delta),metal,j/n,t);
            const u=side*w*cos(.59*x);
            stamp(p,i,chart,u,rows[row][4]-dy*1460*roll,1);
            if(j&&k)p.i.push(i-6,i-5,i,i-6,i,i-1);
          }
        }
      }
      continue;
    }
    const width=id===6||id===11?.183:.137;
    const strip=[[-1,-.002,.22],[-.98,.002,.44],[-.76,.004,.93],
      [-.53,.003,.77],[0,.006,.88],[.53,.003,.77],[.76,.004,.93],[.98,.002,.44],[1,-.002,.22]];
    for(let j=3;j<=9;j++){
      const [y,r,d]=rows[j];
      const flare=j===3||j===9?1.48:j===6?(id===1||id===5?1.49:1.28):1;
      for(const [u,h,shade] of strip){
        const end=(j===3||j===9)?.003:0;
        const i=p.vertex(point(u*width*flare,y,r+h-end,d+h-end),
          abs(u)<.72?metal:trim,(u+1)*.5,(j-3)/6,shade);
        if(abs(u)<.72)stamp(p,i,chart,(chart.sheet===3?72:49)+(j-6)*8,top+u*13,.69);
        if(u!==-1&&j>3)p.i.push(i-n-2,i-n-1,i,i-n-2,i,i-1);
      }
    }
    for(const row of [4,6,8]){
      const [y,r,d]=rows[row],pos=point(0,y,r+.005,d+.005);
      p.oval(trim,pos,row===6?[.01,.011,.006]:[.007,.0075,.0045],[0,angle,0],10);
    }
  }
}

export function vambrace(p,id,s,teamCloth,colors,fp,team){
  const {metal,edge}=colors;
  const f=fit[id][2],r=.073+f;
  const n=p.reduced?7:p.detail?36:16;
  const turn=s*(fp?1.06:-.58);
  // Only the two ends of the padded sleeve are exposed. The inner ends
  // tuck under the lip, even on the narrowest split linen bracer.
  if(p.reduced){
    p.rings(teamCloth,[[-.31,.043],[-.285,.047]],n);
    p.rings(teamCloth,[[-.117,.062],[-.074,.068]],n);
  }else{
    p.rings(teamCloth,[[-.313,.037],[-.309,.048],[-.304,.05],[-.298,.049],
      [-.29,.046],[-.282,.042]],n);
    p.rings(teamCloth,[[-.124,.057,.062],[-.109,.063,.068],[-.101,.065,.069],
      [-.091,.067,.071],[-.079,.068,.072],[-.075,.067,.07],[-.072,.059,.062]],n);
  }
  const chart=fp&&!id?{sheet:3,width:1881,height:1254,cx:316,cy:0}:gear(id,0,1);
  chart.teal=!id&&!team&&!fp;
  const rows=[
    [-.101,r-.009,r-.005,0,0,110],[-.104,r+.002,r+.006,0,0,130],
    [-.115,r+.003,r+.007,0,0,136],[-.127,r+.002,r+.004,0,0,132],
    [-.134,r-.002,r+.001,0,0,116],[-.179,.069+f,.071+f,0,137,107],
    [-.205,.066+f,.068+f,0,180,104],[-.238,.062+f,.064+f,0,226,104],
    [-.266,.058+f,.06+f,0,0,108],[-.273,.062+f,.063+f,0,0,121],
    [-.282,.061+f,.062+f,0,0,126],[-.291,.059+f,.06+f,0,0,117],
    [-.296,.051,.052,0,0,110]
  ];
  const top=chart.sheet===3?689:[37,30,20][Math.floor(id/4)];
  const bottom=chart.sheet===3?1146:[304,299,302][Math.floor(id/4)];
  const band=chart.sheet===3?1.7:1;
  for(let j=0;j<rows.length;j++){
    const row=rows[j];
    if(j<=4)row[4]=max(2,top+[-19,-16,0,20,29][j]*band);
    else if(j>=8)row[4]=bottom+[-24,-16,0,14,18][j-8]*band;
    else if(chart.sheet===3)row[4]=666+(row[4]-31)*1.74;
    else row[4]-=8*Math.floor(id/4);
    if(chart.sheet===3){
      row[0]-=.019*sin(PI*j/12)**2;
      row[5]*=1.43;
    }
  }
  wrapChart(p,metal,chart,rows,{n,repeat:true,turn,crest:'wrist',id,inlay:colors.inlay,
    curve(pt,uv,j,c,x){
      uv[2]=1;
      if(j<4){
        uv[1]+=22*x*x*(1-j*.26)*band;
        pt[1]+=(.008+f)*abs(c);
      }
      if(j>8)pt[1]-=f*.5*abs(c);
    }});
  if(p.detail)sideClasp(p,id,metal,edge,rows,turn,chart,top);
  if(!p.reduced&&(id===2||id===6||id===10||id===11)){
    // Two fluted edge guards, set clear of the three central fastenings.
    const vertex=(a,h,b)=>[-b*sin(a+turn),h,-b*cos(a+turn)];
    const rimHeight=id===2?-.068:id===6?-.076:id===10?-.051:-.06;
    for(const side of [-1,1]){
      const a=side*PI/2;
      for(const k of [-1,0,1]){
        const angle=a+.268*k;
        const tip=vertex(angle+.138*k,rimHeight-.018*abs(k),r+.013);
        const heel=vertex(angle,-.139,r-.003);
        quill(p,id,metal,edge,heel,tip,[-sin(angle+turn),0,-cos(angle+turn)],.014,.008);
      }
    }
  }
  if(!p.reduced){
    cuffEdge(p,edge,n,turn,f,true);
    cuffEdge(p,edge,n,turn,f,false);
    if(p.detail){
      // Riveted matching inlays on the elbow lip. Both faces pass in
      // front of the camera during the throw and guard animations.
      for(const face of [0,PI])for(const k of [-1,0,1]){
        const angle=turn+face+PI+k*.42;
        const point=(r,y)=>[sin(angle)*r,y,cos(angle)*r];
        const lift=(!k?.012:0)+f;
        blade(p,colors,angle,point(r-.001,-.141),point(r+.011,-.096+lift),
          k?.009:.014,k?.008:.012,.57);
      }
    }
  }
}

// Give each hanging plate a turned hem with a dark return on its inside.
// Its vertices live in the same deforming mesh as the skirt, so the metal
// edges follow the fabric when the wearer kneels, lunges or takes a step.
function foldedHem(p,first,n,metal,lining,chart,id,rank,sign){
  const steps=n+1;
  const side=Array.from({length:4},(_,j)=>first+j*steps);
  const foot=Array.from({length:steps},(_,j)=>first+4*steps+j);
  const edge=[...side,...foot,...side.reverse().map(i=>i+n)];
  const thick=(id===4||id===8?.0045:.008);
  const section=p.detail?[[0,0],[.0017,.0007],[.0011,.002],[-thick,.003],[-thick,-.005]]:
    [[0,0],[.0005,.0015],[-thick,.002]];
  const count=section.length;
  for(let j=0;j<edge.length;j++){
    const k=3*edge[j],x=p.p[k],y=p.p[k+1],z=p.p[k+2],r=Math.hypot(x,z);
    const [dx,dy,dz]=[x/r,.26,z/r];
    const dir=j<=4?-1:j>=4+n?1:0;
    for(let i=0;i<count;i++){
      const [depth,drop]=section[i],inside=depth<0;
      const out=depth/r,flare=drop*dir;
      const v=p.vertex([x+x*out+dz*flare,y+depth*dy-(dir?0:drop),z+z*out-dx*flare],
        inside?lining:metal,j/edge.length,i/(count-1),inside?.41:.93);
      if(!inside)stamp(p,v,chart,p.paint[k]%1*chart.width-chart.cx,p.paint[k+1]*chart.height-chart.cy,.96);
      if(j&&i)p.i.push(v-count-1,v-count,v,v-count-1,v,v-1);
    }
  }
  if(p.detail)chasePanel(p,first,n,metal,chart,id,rank,sign);
}

// The eleven neighbours of a hanging plate can all be at different
// angles. Work in a single plate's grid and use its own triangle and
// atlas coordinates so even the rim of a rivet sits on the bent surface.
function chasePanel(p,first,n,metal,chart,id,rank,sign){
  const steps=n+1;
  function point(u,v,h){
    const col=(u+1)*n*.5,k=min(n-1,Math.floor(col)),dx=col-k;
    // Solve the painted height on this column, then the triangle
    // diagonal. A stud stays round even beside the angled hem.
    const y=i=>p.paint[3*i+1]*chart.height-chart.cy;
    const start=first+k;
    const height=i=>y(i)*(1-dx)+y(i+1)*dx;
    let i=start;
    while(i<start+steps*3&&height(i+steps)<v)i+=steps;
    const top=height(i),diagonal=y(i)*(1-dx)+y(i+steps+1)*dx;
    const dy=clamp(v<diagonal?(v-top)/max(.01,y(i+steps+1)-y(i+1)):
      dx+(v-diagonal)/max(.01,y(i+steps)-y(i)));
    const a=3*i,b=a+3*(steps+1),c=a+3*(dx>dy?1:steps);
    const f=1-max(dx,dy),g=min(dx,dy),m=abs(dx-dy);
    const at=(arr,i)=>arr[a+i]*f+arr[b+i]*g+arr[c+i]*m;
    const x=at(p.p,0),z=at(p.p,2);
    const lift=h/Math.hypot(x,z);
    const q=p.vertex([x+x*lift,at(p.p,1)+.27*h,z+z*lift],metal,.5+u*.5,v/344,h>0?1:.48);
    stamp(p,q,chart,(at(p.paint,0)%1)*chart.width-chart.cx,at(p.paint,1)*chart.height-chart.cy,h>0?1:.48);
    p.flank??=[];
    p.flank[3*q]=-1;
    p.flank[3*q+1]=h*153;
    return q;
  }
  function stud(row,rx,ry,h,seg){
    const profile=[[1.08,-.27],[.99,.39],[.74,.88],[.4,1.04]];
    for(let j=0;j<profile.length;j++){
      const [r,lift]=profile[j],start=p.p.length/3;
      for(let k=0;k<seg;k++){
        const t=k/seg*tau;
        point(r*rx*cos(t),row+r*ry*sin(t),h*lift);
        if(!j)continue;
        const a=start+k,b=start+(k+1)%seg;
        p.i.push(a-seg,a,b,b,b-seg,a-seg);
      }
    }
    const cap=point(0,row,1.1*h);
    for(let k=0;k<seg;k++)p.i.push(cap-seg+k,cap,cap-seg+(k+1)%seg);
  }
  const studY=id<4?[296,281,255]:id<8?[297,279,252]:[303,285,257];
  stud(studY[rank],rank===0?.198:.211,10.8,.008,9);
  if(!id&&!rank){
    // The lower bronze sun, including the narrow rays beside the belt.
    for(let j=0;j<8;j++){
      const a=tau*j/8,x=sin(a),y=cos(a);
      const ray=(r,w,h)=>point(.955*(x*r-y*w),210+58*(y*r+x*w),h);
      const tip=ray(.31,.146,-.001);
      ray(.31,-.146,-.001);
      ray(j%2?.816:.97,0,-.001);
      ray(.56,0,.016);
      p.i.push(tip,tip+3,tip+1,tip+1,tip+3,tip+2,tip+2,tip+3,tip);
    }
    stud(210,.535,24,.016,14);
  }
  // Pixel heights of the scale tips in the front, flank and hip strips.
  // They do not all have the same number of overlapping plates.
  const folds=panelFolds[id]?.[rank];
  if(!folds)return;
  const fabric=id===4||id===8;
  const round=id===2||id===5;
  const profile=[[0,-.001],[.16,.0028],[.88,.0061],[.969,.007],[1,-.002]];
  for(const v of folds){
    for(let i=0;i<=n;i++){
      const u=i*2/n-1,edge=abs(u);
      const corner=round?u*u:edge;
      const end=fabric?v-u*(rank?-17*sign:29):
        v-(rank?(round?15:19):(round?22:28))*corner;
      for(let j=0;j<profile.length;j++){
        const [t,h]=profile[j],fall=(1-t)*(fabric?32:42);
        const q=point(.94*u,max(109,end-fall),h*(1-.86*edge**6));
        const a=q-profile.length;
        if(i&&j)p.i.push(a-1,q,q-1,a-1,a,q);
      }
    }
  }
}

const panelFolds={
  2:[[206,258],[168,222],[157,205]],
  3:[[205,260],[216],[197]],
  4:[[208,264],[189,243],[179,219]],
  5:[[181,232,282],[192,251],[178,231]],
  8:[[237],[],[163]],
  9:[[223,278],[188,248],[166,221]],
  10:[[242],[191,252],[168,224]],
  11:[[219,284],[191,246],[172,227]]
};

// Drop from the belt at centre, flank and hip, then the drop of each
// panel's pointed tip. Soft cloth drapes lower, crystal has a sharper cut.
const tassetCut=[
  [294,270,246,38],[284,266,245,31],[291,265,240,37],[299,272,252,44],
  [314,294,263,35],[289,268,245,32],[281,263,253,28],[305,278,243,41],
  [319,289,253,43],[297,267,235,52],[303,281,252,49],[307,276,249,47]
];

// The belt stays on the pelvis as the chest twists. Separate overlapping
// plates use individual strips of the painting and lift with each thigh.
export function tassets(p,id,team,metal,lining,build){
  const chart={sheet:5,width:1448,height:1086,cx:[190,546,904,1263][id%4],
    cy:[0,350,704][Math.floor(id/4)],teal:!id&&!team};
  const width=.19+fit[id][0]*.38;
  const start=p.p.length/3;
  const segments=p.reduced?12:p.detail?36:22;
  wrapChart(p,metal,chart,[
    [.077,width-.017,.133,0,49,136],[.068,width,.16,0,53,142],
    [.048,width+.004,.164,0,65,141],[.017,width+.003,.166,0,86,143],
    [-.006,width+.003,.163,0,101,142],[-.024,width,.162,0,111,141]
  ],{n:segments,repeat:true,crest:'belt',id,curve(pt,uv,j,c,s){
    const buckle=clamp(1-abs(s)*2.4);
    const f=(j/5-.5)*2;
    pt[2]-=.022*buckle*c;
    pt[1]-=f*buckle*.018;
    uv[1]+=f*buckle*18;
  }});
  if(p.detail){
    // Stop the rolled edges where they meet each buckle. A continuous
    // band here would run across the feathers and the crystal setting.
    for(const row of [1,4])for(const half of [0,segments/2]){
      const rim=Array.from({length:segments/2-9},(_,k)=>{
        const i=3*(start+row*(segments+1)+half+5+k);
        return [p.p[i],p.p[i+1],p.p[i+2]];
      });
      p.tube(metal,rim,.0036,6);
    }
  }
  p.rings(lining,[[-.194,.254,.19],[-.086,.223,.17],[-.005,.179,.15]],18);
  const n=p.reduced?2:p.detail?6:4;
  for(let i=-5;i<=6;i++){
    const k=i>3?i-6:i< -3?i+6:i;
    const rank=min(2,abs(k)),sgn=Math.sign(k);
    const cut=tassetCut[id],reach=cut[rank]*.001,tip=cut[3]*.001;
    const first=p.p.length/3;
    for(let j=0;j<=4;j++){
      for(let m=0;m<=n;m++){
        const u=m/n*2-1;
        const edge=abs(u),middle=1-edge;
        const rounded=id===2||id===5;
        const tipEdge=rounded?edge*edge:edge;
        const t=[0,.279,.552,.724-.44*tip*tipEdge/reach,1-tip*tipEdge/reach][j];
        const a=(i+(.563-.031*t)*u)*PI/6;
        // The fabric sets round over the thigh. In the heavier sets the
        // middle of each strip breaks to a raised central keel.
        const ridge=(id===4||id===8)?.004*(1-u*u):.012*middle;
        const layer=.0045*(2-rank)+ridge;
        const spread=clamp((1.24-build)*5);
        const w=width+(.092+spread*.026)*Math.sqrt(t)+layer,d=.159+.087*t+layer;
        const h=-.002-reach*t;
        const x=-sin(a)*w*(1+.054*sin(PI*t)),z=-cos(a)*d*(1+.18*sin(a)**2);
        const left=[0,40+t*9,94+t*12][rank];
        const right=[40+9*t,94+12*t,129+t*27][rank];
        const foot=(id<4?332:id<8?334:340)-[0,17,43][rank];
        const v=[108,162,222,264-16*edge,foot-(rank?21:42)*edge][j]-
          (j===4?0:[0,17,43][rank]*t);
        const col=rank===0?u*right:sgn*(right+left)*.5+u*(right-left)*.5;
        const q=p.vertex([x,h,z],metal,m/n,j/4);
        stamp(p,q,chart,col,v,1);
        if(m&&j)p.i.push(q-n-2,q,q-n-1,q-n-2,q-1,q);
      }
    }
    if(!p.reduced)foldedHem(p,first,n,metal,lining,chart,id,rank,sgn);
  }
}
