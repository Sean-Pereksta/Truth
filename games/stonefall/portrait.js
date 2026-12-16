import * as T from './three.module.js';

const {sin,cos,PI,exp,abs,pow,max,min}=Math;
const clamp=k=>max(0,min(1,k));
const bell=(x,w)=>exp(-(x*x)/(w*w));
const tau=2*PI;
const sheets=new Map();

// Load once across all rigs, including the split-screen inventory.
export function preloadPortrait(name){
  if(typeof document==='undefined')return;
  if(!sheets.has(name)){
    const ready={value:0};
    const texture=new T.TextureLoader().load(new URL(name+'.webp',import.meta.url).href,()=>ready.value=1);
    texture.flipY=false;
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
    sheets.set(name,{paintedFaces:{value:texture},facesReady:ready});
  }
}

// One shader per family. The integer part of U selects a sheet and Z
// blends to the underlying material in the seams and along the rear.
export function portraits(material,name){
  if(typeof document==='undefined')return;
  const undead=name==='hollow';
  const pages=undead?['hollow','burial','regents','restless','shrouds']:['heroes','cuirasses','panoply','bronze','profiles','tassets','casques'];
  for(const page of pages)preloadPortrait(page);
  const base=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-paint-'+name;
  material.defaultAttributeValues={portrait:[0,0,0],flank:[0,0,0]};
  material.onBeforeCompile=(shader,renderer)=>{
    base.call(material,shader,renderer);
    let samplers='',choose='';
    for(const [i,page] of pages.entries()){
      const sheet=sheets.get(page);
      shader.uniforms['pigment'+i]=sheet.paintedFaces;
      shader.uniforms['ready'+i]=sheet.facesReady;
      samplers+='uniform sampler2D pigment'+i+'; uniform float ready'+i+';\n';
      choose+=(i?'else ':'')+'if(src<'+(i+1)+'.){ rgb=texture2D(pigment'+i+',uv).rgb; weight*=ready'+i+'; }\n';
    }
    const side=undead?'varying vec3 vWear;\n':'varying vec3 vFlank;\n';
    shader.vertexShader='attribute vec3 portrait; varying vec3 vPortrait;\n'+side+
      (undead?'':'attribute vec3 flank;\n')+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvPortrait=portrait;\n'+(undead?'vWear=instanceColor.rgb;':'vFlank=flank;'));
    shader.fragmentShader=samplers+side+'varying vec3 vPortrait;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        if(vPortrait.z>0.){
          float src=vPortrait.x;
          float weight=vPortrait.z;
          vec2 uv=vec2(fract(src),vPortrait.y);
          vec3 rgb=vec3(0.);
          ${choose}
          ${undead?'':`
          if(vFlank.z>0.){
            if(src<1.)rgb=mix(rgb,texture2D(pigment4,vFlank.xy).rgb,vFlank.z*ready4);
            else rgb=mix(rgb,texture2D(pigment6,vFlank.xy).rgb,vFlank.z*ready6);
          }
          if(vFlank.z<0.){
            float red=smoothstep(3.,7.,rgb.r/(.0008+rgb.g));
            rgb=mix(rgb,vec3(.012*rgb.r,.69*rgb.r,.84*rgb.r),red);
          }`}
          ${undead?'':`
          // Mute the red in the sunlit oak while preserving the dark splits.
          if(src>3.33334&&src<3.66666&&uv.y<.5){
            float grain=dot(rgb,vec3(.42,.36,.22));
            rgb=.60*rgb+.36*grain*vec3(1.,.59,.46);
          }`}
          float incidence=dot(normal,vec3(-.59,.67,.45));
          float fill=.74+.26*smoothstep(-.42,.32,incidence)+.11*smoothstep(.6,.68,incidence);
          if(src>=1.)fill*=.84+.18*smoothstep(-.08,.12,incidence);
          vec3 wash=rgb*fill+.1*sqrt(max(vec3(0.),rgb*outgoingLight));
          float rim=smoothstep(.66,.94,1.-abs(dot(normal,normalize(vViewPosition))));
          wash+=rim*max(0.,normal.y-.42*normal.x)*vec3(.45,.34,.25);
          ${undead?'':`
          if(vFlank.x<0.){
            // A directional glint rolls across raised metal as the arm
            // turns. The contact edge stays dark even in bright arenas.
            float height=vFlank.y;
            float ridge=smoothstep(.02,.55,height);
            float facing=dot(normal,normalize(vViewPosition));
            float sky=smoothstep(-.16,.65,incidence);
            float shine=dot(reflect(-normalize(vViewPosition),normal),vec3(-.51,.77,.38));
            wash*=mix(.54,1.,ridge)*(.76+.35*sky);
            wash+=sqrt(rgb)*(.36*smoothstep(.82,.97,shine)+.11*rim)*ridge;
            wash*=mix(.73,1.,smoothstep(.05,.48,facing));
          }`}
          ${undead?'wash*=mix(vec3(1.),vWear,src<1.||src>=3.&&src<4.?.43:.9);wash+=rgb*2.5*smoothstep(.35,.77,rgb.g-rgb.r);':''}
          outgoingLight=mix(outgoingLight,wash,weight);
        }
        #include <opaque_fragment>`);
  };
}

export function paintAttribute(part,g){
  for(const [list,key] of [[part.paint,'portrait'],[part.flank,'flank']]){
    if(!list)continue;
    const buffer=new Float32Array(part.p.length);
    for(let i=0;i<list.length;i++)buffer[i]=list[i]??0;
    g.setAttribute(key,new T.BufferAttribute(buffer,3));
  }
}

// [pixel row, half-width in pixels, facial depth, rear depth, rear centre].
// Profiles follow the brows, zygomatic arches, masseters and chin in each
// painting. Depth is in millimetres and independent of the UV projection.
const heads=[
  {x:322,eye:270,lip:424,eyes:72,unit:.641,profile:[
    [5,0,6,8],[24,107,92,97],[68,169,148,145],[110,198,163,165],[145,212,151,168],
    [188,186,133,162],[229,162,131,156],[271,154,119,148],[306,151,124,141],
    [358,145,117,124],[387,159,122,106],[430,173,121,80],[474,169,127,56],
    [510,157,131,24],[551,129,128,-29],[583,102,120,-64],[603,53,114,-80],[613,0,103,-103]]},
  {x:946,eye:273,lip:431,eyes:74,unit:.64,profile:[
    [22,0,3,4],[35,95,83,92],[71,152,131,139],[123,202,154,164],[160,203,145,166],
    [206,173,133,163],[240,157,127,159],[274,151,118,151],[318,157,124,134],
    [368,150,116,114],[418,159,117,95],[463,154,117,56],[508,128,119,13],
    [548,93,114,-38],[576,51,102,-73],[582,0,87,-87]]},
  {x:316,eye:901,lip:1089,eyes:82,unit:.602,profile:[
    [634,0,3,4],[659,113,97,102],[708,166,131,145],[764,187,140,161],
    [824,181,130,157],[868,171,129,151],[901,169,116,142],[937,173,121,126],
    [1000,160,111,102],[1061,163,112,77],[1104,158,115,62],[1150,136,114,15],
    [1200,98,103,-32],[1230,49,95,-64],[1236,0,77,-77]]},
  {x:944,eye:924,lip:1101,eyes:81,unit:.585,profile:[
    [632,0,3,5],[651,113,91,102],[691,182,133,155],[746,211,151,172],[786,209,146,167],
    [827,180,130,163],[867,172,125,157],[895,165,129,153],[907,163,132,151],
    [921,161,121,149],[934,162,118,146],[953,164,120,140],[971,165,122,135],
    [995,160,118,130],[1021,155,114,117],[1048,151,115,104],[1077,146,113,91],
    [1101,144,110,73],[1130,134,111,47],[1145,126,112,21],[1155,115,109,-6],
    [1171,98,112,-34],[1187,77,114,-50],[1198,61,112,-63],[1207,42,105,-78],[1211,25,101,-89],[1213,0,96,-96]]}
];
const dead=[
  {x:326,eye:269,lip:422,eyes:70,unit:.687,profile:[
    [24,0,5,6],[48,81,91,94],[99,135,125,139],[175,164,133,144],[224,166,135,147],
    [269,156,109,133],[309,153,121,121],[343,133,108,104],[389,125,127,84],
    [435,118,118,49],[476,95,128,8],[527,69,132,-58],[551,45,114,-81],[556,0,97,-97]]},
  {x:939,eye:247,lip:403,eyes:74,unit:.698,profile:[
    [25,0,5,6],[54,85,94,97],[115,144,131,147],[181,168,139,159],[217,168,136,151],
    [250,154,108,141],[298,166,118,129],[337,142,112,116],[382,138,126,95],
    [430,126,121,54],[485,94,132,-9],[532,64,131,-68],[552,52,112,-80],[555,0,97,-97]]},
  {x:321,eye:797,lip:971,eyes:79,unit:.719,profile:[
    [607,0,6,6],[639,99,87,102],[712,143,125,144],[762,157,134,151],[799,171,114,144],
    [837,171,129,135],[894,152,111,104],[951,173,126,83],[998,181,134,76],[1051,174,139,52],
    [1102,146,139,18],[1151,101,141,-31],[1180,74,125,-70],[1196,0,105,-105]]},
  {x:935,eye:813,lip:1012,eyes:73,unit:.625,profile:[
    [603,0,3,5],[628,85,84,97],[677,127,118,139],[742,159,132,152],[785,157,135,147],
    [815,148,105,139],[857,151,117,121],[890,126,115,94],[937,115,126,53],[994,115,123,22],
    [1055,86,119,-21],[1092,68,138,-39],[1141,51,137,-80],[1182,35,125,-93],[1190,0,111,-111]]},
  {x:322,eye:252,lip:412,eyes:72,unit:.667,profile:[
    [17,0,6,8],[36,74,86,88],[86,133,124,122],[155,163,141,145],[212,157,144,141],
    [251,151,118,136],[296,156,123,127],[339,135,122,115],[367,125,126,100],
    [417,125,117,62],[444,131,127,31],[487,105,130,7],[532,67,123,-48],[563,45,106,-84],[567,0,101,-101]]},
  {x:938,eye:241,lip:405,eyes:73,unit:.679,profile:[
    [17,0,5,6],[46,97,104,97],[98,142,132,133],[155,173,144,147],
    [203,173,138,145],[240,155,118,137],[288,146,124,133],[353,128,119,104],
    [431,136,106,56],[475,112,124,33],[522,87,129,-16],[559,51,124,-97],[567,0,109,-109]]},
  {x:322,eye:837,lip:1001,eyes:81,unit:.686,profile:[
    [601,0,5,5],[638,94,103,88],[685,151,124,131],[772,180,137,150],[805,176,142,144],
    [839,165,113,141],[889,171,118,125],[952,157,117,88],[1008,169,128,72],
    [1045,175,129,53],[1083,148,141,30],[1122,135,136,-23],[1171,80,124,-86],[1179,0,104,-104]]},
  {x:938,eye:833,lip:1034,eyes:73,unit:.628,profile:[
    [594,0,3,3],[635,104,102,107],[686,147,131,139],[754,171,142,154],[803,168,145,153],
    [837,155,115,145],[880,162,125,124],[925,134,117,101],[964,120,116,88],
    [1039,118,112,40],[1092,89,129,-6],[1146,58,128,-45],[1186,37,117,-87],[1200,0,111,-111]]}
];

function sectionAt(profile,y){
  const j=profile.findIndex(row=>row[0]>=y);
  if(j===0)return profile[0];
  const a=profile[j-1],b=profile[j],t=(y-a[0])/(b[0]-a[0]);
  // Monotone Hermite interpolation rounds the profile between landmarks
  // without overshooting a narrow lip, a nostril, or the underside of a jaw.
  const prev=profile[j-2]||a,next=profile[j+1]||b;
  const tangent=(f,g)=>f*g>0?2*f*g/(f+g):0;
  const span=b[0]-a[0];
  return b.map((x,i)=>{
    const step=(x-a[i])/span;
    const left=prev===a?step:tangent((a[i]-prev[i])/(a[0]-prev[0]),step);
    const right=next===b?step:tangent(step,(next[i]-x)/(next[0]-b[0]));
    return a[i]+t*t*(3-2*t)*(x-a[i])+span*t*(1-t)*(left*(1-t)-right*t);
  });
}

// The line through the centre of the face has more inflections than the
// skull. Sample the brow pad, radix, alar base, philtrum, vermilion borders,
// labiomental fold and chin separately from the arches of the cheeks.
// Millimetres measured forward of the ear, with a width in chart pixels.
const profileKyra=[
  [-86,128,83],[-58,130,81],[-35,132,77],[-20,132,65],[-11,130,49],
  [-2,126,39],[7,125,34],[19,127,30],[40,132,29],[68,142,34],
  [85,149,36],[96,152,40],[104,150,43],[112,142,44],[121,132,45],
  [127,131,48],[136,133,56],[143,135,63],[150,136,66],[157,134,65],
  [163,130,66],[171,128,66],[179,128,66],[190,128,66],[196,131,65],
  [202,132,69],[210,132,70],[218,128,70],[224,124,71],[230,122,72],
  [237,122,75],[247,125,76],[259,127,79],[270,125,75],[278,119,76],
  [284,112,76],[287,106,76],[289,96,76]
];

// Male heads share landmarks, not dimensions. Offsets refer to the eyes
// and lip opening in each painting. A broader moustache projects farther
// than bare lips, while the beard continues the line of the jaw.
const profiles=heads.map(({eye,lip,profile},id)=>{
  if(id===3)return profileKyra;
  const m=lip-eye,w=id===2?1.24:1,beard=id===0;
  const depth=id===0?1:id===1?.968:.958;
  const rows=[[-79,132,84],[-51,134,72],[-32,136,58],[-17,134,49],
    [-6,130,38],[6,128,32],[21,132,29],[40,140,27],[59,149,28],
    [77,158,31],[85,162,36],[94,161,40],[103,156,43],[113,147,44]];
  if(m>170)rows.push([125,141,48],[137,138,55]);
  rows.push([m-31,beard?148:140,64],[m-19,beard?149:141,72],
    [m-11,beard?146:139,72],[m-4,beard?141:135,68],
    [m+4,beard?139:134,63],[m+11,beard?140:135,64],
    [m+19,beard?143:138,64],[m+27,beard?144:139,67],
    [m+39,beard?142:133,69],[m+50,beard?139:129,72],
    [m+62,beard?141:131,78],[m+77,beard?143:133,79],
    [m+96,beard?143:132,79],[m+116,beard?140:127,78]);
  const end=profile.at(-1)[0]-eye;
  if(beard)rows.push([m+142,134,78],[m+165,123,71]);
  rows.push([end-7,beard?116:99,76],[end,-profile.at(-1)[3]/depth,71]);
  return rows.map(([y,z,b])=>[y,z*depth,b*(y>8&&y<119?w:1)]);
});

export function sculpt(p,id,skin,origin=[0,0,0],undead=false,enclosed=false){
  const {x,eye,eyes,lip,unit,profile}=(undead?dead:heads)[id];
  const n=p.reduced?14:undead?28:p.detail?56:36;
  const amount=unit*.001,first=p.p.length;
  const jaw=[],blink=[],scowl=[],breath=[];
  const hair=undead?skin:[new T.Color([0x761e0e,0x422118,0x24141b,0x59211b][id]),6];
  const rows=new Set(profile.map(q=>q[0]));
  // Preserve edge loops at the lids and on both sides of the mouth.
  for(const j of [-45,-23,-13,-7,0,8,14,23,45,61,79,90,101,111,121])rows.add(eye+j);
  if(!undead)for(const j of [-21,-13,-7,-3,0,3,7,13,27,46])rows.add(lip+j);
  p.paint??=Array(first).fill(0);
  if(!undead)p.flank=[];
  const kyra=!undead&&id===3;
  const contourRows=undead?null:profiles[id];
  if(contourRows)for(const [y] of contourRows)rows.add(y+eye);
  if(p.detail&&!undead)for(let y=profile[1][0];y<profile.at(-1)[0];y+=13)rows.add(y);
  const sorted=[...rows].sort((a,b)=>a-b);
  const sample=p.reduced?sorted.filter((y,i)=>!(i%5)||i===sorted.length-1||y===eye||y===lip):sorted;
  for(let j=0;j<sample.length;j++){
    const py=sample[j],dy=py-eye,[,width,front,back]=sectionAt(profile,py);
    const rx=width*amount;
    const median=contourRows&&dy>=contourRows[0][0]?sectionAt(contourRows,dy):null;
    for(let k=0;k<=n;k++){
      const a=tau*(k/n-.5),c=cos(a),u=sin(a),dx=width*u;
      const ax=abs(dx),side=clamp(c*6),mask=clamp((c+.18)*2.24);
      const depth=(back+front)*.5;
      let z=(back-front)*.5-depth*(c<0?c:pow(c,.64));
      const socket=bell(ax-eyes,49)*bell(dy,27);
      const brow=bell(ax-eyes,71)*bell(dy+31,21);
      const cheek=bell(ax-107,47)*bell(dy-45,32);
      if(median){
        const [,projection,width]=median;
        const zygoma=bell(ax-99,54)*bell(dy-45,39);
        const temple=bell(ax-122,37)*bell(dy+3,43);
        const hollow=bell(ax-114,42)*bell(dy-113,45);
        const jawline=bell(ax-101,35)*bell(dy-177,40);
        const contour=(projection-front)*bell(dx,width)+(kyra?7:10)*brow-6*socket+
          (kyra?9:12)*zygoma-4*temple-4*hollow+(kyra?4:7)*jawline;
        z-=side*contour;
      }else if(undead){
        const lift=18*socket-22*brow-13*cheek-15*bell(dx,25)*bell(dy-52,65)-
          bell(dx,35)*bell(dy-86,20)-14*bell(dx,68)*bell(py-lip,41)-
          8*bell(dx,72)*bell(py-lip-65,40)+36*bell(py-lip,56)*bell(dx,48);
        z+=side*lift;
      }
      const ear=undead?0:.011*bell(z,27)*bell(dy-42,70);
      const cap=enclosed?clamp((-dy-35)/92):0;
      const point=[origin[0]-(rx+ear)*u*(1-.28*cap),origin[1]-dy*amount*(1-.24*cap),origin[2]+z*.001*(1-.28*cap)];
      const hairline=dy<-102||dy<-59&&c<.4||dy<-28&&c<.16;
      const beard=id!==3&&dy>72&&(dy>122||ax>123);
      const i=p.vertex(point,hairline||beard?hair:skin,k/n,j/(sample.length-1));
      p.paint[3*i]=(undead&&id>=4?3:0)+(x+dx)/1254;p.paint[3*i+1]=py/1254;p.paint[3*i+2]=mask;
      if(k===n)p.seams.push(i-n,i);
      if(j&&k)p.i.push(i-n-2,i,i-n-1,i-n-2,i-1,i);
      if(undead)continue;
      // A second orthographic chart wraps the jawline, ear and hair
      // around the temples. The paint stays locked to each turning vertex.
      const originX=[283,886,241,861][id];
      const originY=[270,275,900,921][id];
      const sx=originX-z*[1.53,1.58,1.53,1.66][id];
      const sy=originY+dy*(kyra?.98:.964);
      const angle=clamp((.62-c)*2.54)*clamp((c+.96)*1.96);
      const coverage=angle*clamp((200-dy)*.021)*clamp((sy-(id>1?625:0)-61)/78);
      p.flank.push(sx/1254,sy/1254,coverage);
      p.paint[3*i+2]=max(mask,coverage);
      if(p.reduced)continue;
      const lower=clamp((py-lip+4)/8)*clamp((c+.61)*1.3);
      const pull=lower*(.032-.024*clamp(ax/135));
      const tension=side*bell(dy+32,20)*bell(ax-54,64);
      jaw.push(0,-pull+.009*tension*(ax/57-1),.19*pull);
      const eyelid=side*bell(ax-eyes,36)*clamp(1-(abs(dy)-14)/21);
      blink.push(0,dy*amount*.96*eyelid,-.005*eyelid);
      // Pull the inner brow inward and down, compressing the cheek
      // against the lower lid. Keep the pupils and hairline stationary.
      const pinch=tension*bell(ax-29,48),squint=side*cheek;
      const snarl=side*bell(ax-60,25)*bell(py-lip+18,29);
      const dir=Math.sign(dx);
      scowl.push(dir*(.006*pinch-.003*snarl),-.009*pinch+.005*squint+.006*snarl,
        -.005*pinch-.004*squint+.004*snarl);
      const flare=side*bell(ax-32,19)*bell(dy-80,17);
      const lipLift=side*bell(dx,48)*bell(py-lip+20,16);
      breath.push(-dir*.003*flare,.002*flare+.003*lipLift,-.002*lipLift);
    }
  }
  return {first,jaw,blink,scowl,breath};
}
// Four relative positions, as on the tassets. All heads share the same
// color and shadow programs even when a ponytail comes into view mid-fight.
export function expression(mesh,{first,jaw,blink,fly,scowl,breath}){
  const g=mesh.geometry;
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[jaw,blink,scowl,fly||breath].map(offsets=>{
    const xyz=new Float32Array(g.attributes.position.array.length);
    xyz.set(offsets,first);
    return new T.BufferAttribute(xyz,3);
  });
  mesh.updateMorphTargets();
}
