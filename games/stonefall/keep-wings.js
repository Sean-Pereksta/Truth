import {wings,wingAt} from './wings.js';
import {CELL} from './forsaken.js';
import {relief} from './keep-reliefs.js';

const {PI,cos,sin}=Math,brass=0xe1ad55,iron=0x352839;
const compass=['N','W','S','E'];
const timber=new Set(['cellar','stacks','mill']);
const court=new Set(['throne','bell','chapel','stars','vault']);

// Slightly different minerals and stains on each block. Keep the
// variation stable for every viewpoint and graphics setting.
function weather(tint,index){
  const gain=.91+.18*Math.sin(index*19.731);
  const fade=n=>Math.min(255,Math.round((n&255)*gain));
  return (fade(tint>>16)<<16)|(fade(tint>>8)<<8)|fade(tint);
}

// Flush surfaces only. Leave every shaft, breach, purchase and spawn intact.
export function pave(node,batches){
  const {x,y,z,row,col,floor}=node,key=wingAt(floor,col,row);
  const {metal,wood,stone,lit}=batches;
  const [,base,edge,light]=wings[key];
  const plank=timber.has(key),royal=court.has(key);
  const rows=plank?7:royal?2:3,cols=plank?1:royal?2:3;
  const w=CELL/cols,d=CELL/rows;
  function tile(mat,c,u,v,a,b,h,cut=false){
    const draw=cut?mat.cut:mat.face;
    draw([x+u,y+h,z+v+b],[x+u+a,y+h,z+v+b],[x+u+a,y+h,z+v],[x+u,y+h,z+v],c,a,b,x+u,z+v);
  }
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const alt=royal?(i+j)%2===0:!plank&&(j+col*3+i*5+row)%7===1;
    const tint=weather(alt?edge:base,col+row*21+i*31+j*13);
    tile(plank?wood:stone,tint,j*w-CELL/2,i*d-CELL/2,w,d,.004,true);
  }
  // Coffers in the courts, rough beams in the working wings and
  // contrasting ribs elsewhere. Entry lintels have a lower ceiling.
  if(row>0&&row<14&&col>0&&col<14){
    tile(plank?wood:stone,base,-1.695,-1.695,3.39,3.39,6.487);
    if(royal){
      for(const s of [-1,1]){
        metal.box(x+1.43*s,y+6.39,z,.099,.099,2.95,edge);
        metal.box(x,y+6.39,z+1.43*s,2.76,.099,.099,edge);
      }
    }else if(plank){
      wood.box(x,y+6.14,z,CELL,.34,.32,0x61351f);
      for(const s of [-1,1])metal.box(x+s*1.27,y+6.11,z,.15,.37,.361,iron);
    }else stone.box(x,y+6.29,z,.15,.19,CELL,edge);
  }
  if(royal||key==='water'||key==='forge'){
    const a=.46;
    for(let j=0;j<4;j++){
      const p=(k,r)=>[x+cos(k*PI/2)*r,y+.006,z+sin(k*PI/2)*r];
      metal.face(p(j,a),p(j+1,a),p(j+1,a-.059),p(j,a-.059),edge);
    }
    tile(lit,light,-.053,-.053,.106,.106,.007);
  }
}

// A continuous dado carries the colour through connecting passages.
export function dressBay(node,panel,direction,seed,low,batches,accent){
  const {floor,col,row}=node,key=wingAt(floor,col,row),palette=wings[key];
  const {metal,stone,wood,lit}=batches;
  const [,base,edge,light,addresses]=palette;
  const {box,point}=panel;
  // A continuous surface prevents bright cracks between the dressed blocks.
  if(timber.has(key)){
    for(let i=-3;i<=3;i++){
      const u=i*CELL/7,b=CELL/14;
      wood.cut(point(u-b,.32,.009),point(u+b,.32,.009),point(u+b,5.91,.009),point(u-b,5.91,.009),weather(base,seed+i),2*b,5.59,u,seed*.218,true);
    }
  }else{
    for(let i=0;i<7;i++){
      const y=.34+i*.793;
      for(let j=i%2?-1:0;j<2;j++){
        const l=-1.7+j*1.7+(i%2)*.85;
        const u=Math.max(-1.7,l),v=Math.min(1.7,l+1.7);
        stone.cut(point(u,y,.009),point(v,y,.009),point(v,y+.793,.009),point(u,y+.793,.009),
          weather(base,seed+i*9+j),v-u,.793,u+seed*.337,y+i*.137);
      }
    }
  }
  const bay=addresses.indexOf([col,row,compass[direction]].join(','));
  if(bay>=0){
    if(!bay||key==='forge'||key==='chapel'||key==='water')accent(panel,key,light);
    relief(panel,batches,key,palette,seed,low,bay);
    return true;
  }
  const rustic=timber.has(key);
  box(rustic?wood:stone,0,.31,.016,CELL,1.08,.057,base);
  box(rustic?wood:metal,0,1.39,.019,CELL,.081,.097,edge);
  box(stone,0,5.21,.021,CELL,.68,.058,base);
  box(metal,0,5.15,.055,CELL,.062,.097,edge);
  if(key==='ice'||key==='garden'){
    for(let i=-3;i<=3;i++){
      const x=i*.437,l=4.25+.68*sin(seed+i*1.86);
      stone.face(point(x-.19,5.9,.124),point(x+.19,5.9,.124),point(x+.06,l,.182),null,i%2?base:edge);
      if(i%2)lit.face(point(x+.01,l+.24,.19),point(x+.09,l+.24,.19),point(x+.06,l,.195),null,light);
    }
  }else if(rustic||key==='prison'){
    box(rustic?wood:metal,-1.55,.32,.062,.23,5.64,.18,edge);
    for(const h of [.51,4.96])box(metal,-1.55,h,.105,.28,.129,.205,iron);
  }else{
    const n=key==='storm'?5:key==='water'?4:key==='swords'?3:1;
    for(let j=0;j<n;j++){
      const x=(j-(n-1)/2)*.46,h=j%2?.24:.31;
      lit.face(point(x-.11,5.56,.071),point(x,5.56+h,.071),point(x+.11,5.56,.071),point(x,5.56-h,.071),light);
    }
  }
  return false;
}

// Sculptures hang above the largest boss. The bell is hollow so that
// the lip, dark inner shell and clapper are visible from the spawn.
export function pendants(map,floor,{metal,lit,stone,wood},low){
  const segments=low?20:36;
  if(floor===0){
    const {x,y,z}=map.zone;
    const ring=(i,r,h)=>[x+r*cos(i*2*PI/segments),y+h,z+r*sin(i*2*PI/segments)];
    const profile=[[.16,6.42],[.16,6.09],[.64,5.98],[.81,5.72],[.96,5.03],
      [1.21,4.81],[1.26,4.69],[1.15,4.62],[.91,4.79],[.53,5.68],[0,5.81]];
    for(let i=0;i<segments;i++)for(let j=1;j<profile.length;j++){
      const a=profile[j-1],b=profile[j];
      metal.face(ring(i,...a),ring(i+1,...a),ring(i+1,...b),ring(i,...b),
        j>=8?iron:j===3||j===6?brass:0xa85e30);
    }
    metal.turn(x,y+4.51,z,.068,.068,1.34,iron);
    metal.turn(x,y+4.32,z,.13,.243,.19,brass,12);
    metal.turn(x,y+4.51,z,.243,.11,.19,brass,12);
    wood.box(x,y+6.17,z,10.2,.28,.53,0x682e1f);
    for(const [h,r] of [[4.74,1.28],[5.02,.99],[5.74,.84]]){
      for(let i=0;i<segments;i++)
        metal.face(ring(i,r,h),ring(i+1,r,h),ring(i+1,r-.02,h+.056),ring(i,r-.02,h+.056),brass);
    }

  }else if(floor===1){
    const spring=map.stations.find(s=>s.type==='fountain');
    for(let j=0;j<3;j++){
      const h=spring.y+4.62+j*.68,r=.69+j*.31;
      metal.turn(spring.x,h,spring.z,r*.61,r,.29,0x2a878c,16);
      lit.turn(spring.x,h+.29,spring.z,r,r,.047,0x78eeff,16);
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        lit.turn(spring.x+r*.87*cos(a),h-.29,spring.z+r*.87*sin(a),.013,.067,.51,0x89ecff,5);
      }
    }
    metal.turn(spring.x,spring.y+4.57,spring.z,.118,.139,1.93,brass);
  }else{
    const star=map.stations.find(s=>s.type==='blessing');
    const orbit=(a,r,t)=>[star.x+r*cos(a),star.y+5.36+r*sin(a)*sin(t),star.z+r*sin(a)*cos(t)];
    for(const [i,t] of [-.54,.03,.63].entries()){
      const r=1.19+i*.205;
      for(let j=0;j<segments;j++){
        const a=j*2*PI/segments,b=(j+1)*2*PI/segments;
        metal.face(orbit(a,r,t),orbit(b,r,t),orbit(b,r+.079,t),orbit(a,r+.079,t),brass);
      }
      const [ox,oy,oz]=orbit(i*2.55,r,t);
      stone.turn(ox,oy-.16,oz,.07,.187,.16,0x588db4);
      lit.turn(ox,oy,oz,.187,.07,.16,0x94f2ff);
    }
    metal.turn(star.x,star.y+5.43,star.z,.038,.038,1.07,brass);
    for(let j=0;j<10;j++){
      const a=j*PI/10,b=a+PI/10;
      lit.turn(star.x,star.y+5.36-.54*cos(a),star.z,.54*sin(a),.54*sin(b),.54*(cos(a)-cos(b)),0xffce6e,20);
    }
  }
}
