// Accessory meshes share the face draw, but never stretch with the jaw.
import * as T from './three.module.js';
import {sculpt,expression} from './portrait.js';
export {expression};
const {sin,cos,PI}=Math;
const color=(rgb,band=4)=>[new T.Color(rgb),band];
const multiply=([c,b],factor)=>[c.clone().multiplyScalar(factor),b];
const mane=[0x842617,0x45251a,0x27151b,0x54231f].map(c=>color(c,6));
const brass=color(0xc8882c,1),light=color(0xffd977,1);
const zero=[0,0,0];

// Sweep locks from the roots, narrowing and rolling each curl at its tip.
// Reuse the painted streaks from the corresponding character's hairline.
const strokes=[[222,46,83,57],[862,73,81,65],null,[848,722,96,52]];
function curl(p,id,path,swatch,shade,type=0){
  const [x,y,w,h]=strokes[id],sides=p.reduced?3:p.detail?8:5;
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const segments=(path.length-1)*(p.detail?3:1);
  const first=p.p.length;
  const pts=[],widths=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments,k=t*(path.length-1),j=Math.min(path.length-2,Math.floor(k));
    pts.push(curve.getPoint(t).toArray());
    widths.push(path[j][3]+(path[j+1][3]-path[j][3])*(k-j));
  }
  p.tube(swatch,pts,widths,sides);
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    for(let j=0;j<=sides;j++){
      const a=2*PI*j/sides+t*.83+type;
      const u=.51+.45*cos(a)+.03*sin(t*PI*2);
      const index=first+3*(i*(sides+1)+j);
      p.paint[index]=(x+w*u)/1254;
      p.paint[index+1]=(y+h*t)/1254;
      p.paint[index+2]=shade*(.73+.16*sin(a)+.095*cos(a*3));
    }
  }
}

function coiffure(p,id,hair,deep,animated){
  const slim=id===3;
  // Sweep the crown backward over the scalp and curl it under the occiput.
  for(let j=-3;j<=3;j++){
    const a=j*.37,x=.105*sin(a),z=.134*cos(a);
    const end=(slim?-.083:id===0?-.145:-.078)+.016*Math.abs(sin(1.72*j))+.008*sin(j*3.77);
    const flick=id===0?.013*cos(j*2.3):.005*sin(j);
    curl(p,id,[[x*.63,.119,z*.58,.021],[x*.91,.088,z,.034],
      [x,.041,z+.019,.036],[x*.94+flick,-.005,z+.022,.029],
      [x*.84-flick,end*.72,z*.87,.024],[x*.86+flick,end,z*.71,.002]],j%2?hair:deep,.8,j*.53);
  }
  if(id===0){
    // A crest with a taller centre and swept temples, clear of the brow band.
    for(let j=-3;j<=3;j++){
      const x=j*.032,f=Math.abs(j)/3;
      curl(p,id,[[x*.75,.096,-.112+.034*f,.018],[x,.139,-.088+.045*f,.031],
        [x*1.14,.161-.026*f,-.043+.04*f,.036],[x*1.12,.154-.023*f,.026,.031],
        [x*1.01,.106+.009*sin(j*4),.096-.017*f,.025],[x*.86,.065+.023*cos(j*4),.139-.057*f,.002]],j%2?hair:deep,.9,j*.76);
    }
    return;
  }
  curl(p,id,[[0,.112,.052,.059],[0,.162,.099,.045],[0,.193,.121,.038]],deep,.77);
  for(let k=0;k<2;k++)p.rings(k?brass:light,[[0,.049],[.009,.049]],14,[0,.157+.012*k,.097],[.52,0,0]);
  for(let j=0;j<4;j++){
    const a=j*PI*.5;
    const loop=[];
    for(let k=0;k<=6;k++){
      const b=k*PI/3+a;
      loop.push([.048*cos(b),.202+.036*sin(b),.121+.011*sin(a)+.034*cos(a),k===0||k===6?.013:.024]);
    }
    curl(p,id,loop,j%2?hair:deep,.8,a);
  }
  if(!slim)return;
  const start=p.p.length-animated.first;
  for(let j=-2;j<=2;j++){
    const x=.018*j,f=Math.abs(j)/2;
    curl(p,id,[[x*.74,.217,.139,.026],[x,.193,.19,.03],
      [x*1.34,.132,.223,.034],[x*1.25,.065,.235,.033],
      [x*.86,.012,.257,.028],[x*.55,-.044+.026*f,.269,.021],
      [x*1.07,-.111+.043*f,.257,.012],[x*1.38,-.133+.055*f,.223,.001]],j%2?hair:deep,.86,j);
  }
  // Retain the knot and the roots while the ends lift with a sprint.
  const fly=animated.fly=Array(start).fill(0);
  for(let k=animated.first+start;k<p.p.length;k+=3){
    const t=Math.max(0,(.193-p.p[k+1])/.334);
    fly.push(.041*t*t,.102*t*t,.129*t*t);
  }
  for(const d of [-1,1]){
    curl(p,id,[[d*.069,.092,-.105,.011],[d*.095,.05,-.064,.009],
      [d*.091,.004,-.063,.01],[d*.088,-.036,-.078,.008],
      [d*.097,-.077,-.064,.006],[d*.091,-.105,-.052,.003],
      [d*.086,-.125,-.064,.0005]],deep,.85,d);
  }
}

export function sculptFace(p,skin,id,armor,cloth){
  const slim=id===3;
  const hair=mane[id],deep=multiply(hair,.6);
  const n=p.detail?24:14;
  const enclosed=armor!==0||id===2;
  const animated=sculpt(p,id,skin,zero,false,enclosed);
  if(enclosed)return animated;
  if(p.reduced){
    coiffure(p,id,hair,deep,animated);
    p.rings(brass,[[.042,.13,.15],[.068,.128,.15]],n);
    return animated;
  }
  for(const d of [-1,1]){
    const x=slim?.099:.104;
    if(id===1||slim){
      p.oval(light,[d*x,-.051,-.006],[.01,.011,.011],zero,8);
      p.tube(brass,Array.from({length:11},(_,i)=>[d*(x+.006+.012*sin(i*PI/5)),-.07+.018*cos(i*PI/5),-.01+.007*sin(i*PI/5)]),.0039,5);
    }
  }
  coiffure(p,id,hair,deep,animated);
  p.rings(brass,[[.042,.124,.146],[.047,.129,.151],[.063,.132,.153],[.068,.128,.152]],n);
  p.rings(light,[[.041,.127,.15],[.047,.13,.153]],n);
  for(let j=-3;j<=3;j++){
    const a=j*.4;
    p.oval(j?light:cloth,[.131*sin(a),.054,-.153*cos(a)],j?[.006,.006,.006]:[.016,.016,.009],zero,7);
  }
  return animated;
}
