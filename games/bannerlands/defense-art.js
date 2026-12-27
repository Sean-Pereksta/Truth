import {surface,texture} from './materials.js';
import {P,block,timber,gate,bastion,roundWall,softShadow,stamp,standard} from './site-art.js';
import {longhouse,wheel,shield} from './works-art.js';
import {oval,line,poly,deckHeights} from './city-art.js';

const ink='#35251f',edge='#ecd399';
const cache=new Map();
const span=(c,a,b,color,w)=>line(c,...a,...b,color,w);
function merlons(c,x,y,z,n){
  for(let j=0;j<n;j++)block(c,x+j*5.65,y,z,3.15,2.46,3.32,'stone');
}
function curtain(c,type,h,team){
  const thick=type!=='stone_wall';
  // Adjacent cells have a pitch of (28,14). Each course spans one pitch
  // so reinforcements and the adjoining corners meet on both map axes.
  block(c,0,0,-.75,28.2,10,3,'stone','stone',.17);
  block(c,0,0,2,28.2,thick?9:7,h-4,'stone');
  block(c,0,0,h-2,28.2,10,2,'stone','paving');
  merlons(c,-11.35,3.7,h,5);
  if(type==='inner_wall')merlons(c,-11.35,-3.7,h,5);
  for(const x of [-9,0,9]){
    const p=P(x,thick?4.6:3.6,h*.47);
    line(c,p[0],p[1],p[0],p[1]-4.5,'#f1d4a1',1.88);
    line(c,p[0]+.3,p[1]+.1,p[0]+.3,p[1]-3.9,'#181519',1.45);
  }
  if(thick){
    for(const x of [-11,11]){
      block(c,x,5,0,5,5.75,3,'stone');
      block(c,x,4.7,3,4,5,h*.75-3,'stone');
    }
    standard(c,...P(0,5,h-2),6,11,team);
  }
  if(type==='inner_wall')for(let i=-2;i<=2;i++)block(c,i*5.65,3.7,h+3,3.3,2.72,1,'iron');
}
function stock(c,h,reinforced,portable=false){
  for(let i=0;i<11;i++){
    const x=-12.6+i*2.52,y=x*.5,l=h+(i%3)*.65;
    timber(c,[x,y+.5],[x,y-l],2.42);
    poly(c,[[x-1.28,y-l],[x+1.28,y-l],[x+.1,y-l-2.6]],'#bf9367',ink,.38);
    if(reinforced)line(c,x-1,y-l+1,x+1,y-l+2,'#45454a',1.49);
  }
  for(const z of [1.5,h*.68])timber(c,[-14,-7-z],[14,7-z],1.72);
  for(const x of [-10,0,10]){
    timber(c,[x-4,x*.5+3],[x,x*.5-h*.79],2.15);
    if(reinforced)oval(c,x,x*.5-h*.68,1.01,.92,'#5a534b',edge,.4);
  }
  if(portable){
    for(let i=-2;i<=2;i++){
      const x=i*5.15,y=x*.5;
      timber(c,[x,y],[x-6,y-5],1.56);
      poly(c,[[x-5.2,y-6.1],[x-6.9,y-4.6],[x-8,y-7]],'#c6b49d',ink,.46);
    }
  }
}
function gateway(c,h,great,team,lift){
  const clear=great?16:13;
  block(c,0,0,-1,28,9,1,'stone','paving');
  // The portcullis slides up inside the lintel. The view through the
  // open gate remains transparent, so passing soldiers can be seen.
  c.save();c.transform(1,.5,0,1,0,0);
  c.beginPath();c.rect(-8,-clear,16,clear+.3);c.clip();c.translate(0,-lift*clear);
  for(let i=-3;i<=3;i++){
    timber(c,[i*2,-clear],[i*2,0],1.73);
    poly(c,[[i*2-1,-2.3],[i*2+1,-2.3],[i*2,.1]],'#434047',ink,.31);
  }
  for(const y of [-3,-clear+3]){
    line(c,-8,y,8,y,ink,2.55);line(c,-8,y-.2,8,y-.2,'#76685c',1.35);
    for(const x of [-5,0,5])oval(c,x,y,.57,.59,edge);
  }
  c.restore();
  block(c,0,0,clear,27,7,h-clear,'stone','paving');
  merlons(c,-10.8,2.3,h,5);
  for(const s of [-1,1]){
    const x=s*12.3;
    if(great)bastion(c,x,x*.5,6.6,h+6,true);
    else{
      block(c,x,0,0,10.2,11.4,2.5,'stone');
      block(c,x,0,2.5,8.7,10,h-1.5,'stone','paving');
      merlons(c,x-2.7,2.75,h+1,2);
    }
    standard(c,...P(x,5,h-2),5.5,10,team);
  }
  shield(c,...P(0,3.6,h-.8),team.teamColor||team.color,3.6);
}
function moat(c,bridge,lift){
  const p=[P(-14,-12),P(14,-12),P(14,12),P(-14,12)];
  const g=c.createLinearGradient(-11,-5,9,8);
  g.addColorStop(0,'#1d4844');g.addColorStop(.62,'#388286');g.addColorStop(1,'#225556');
  poly(c,p,g,ink,.51);
  for(let i=0;i<26;i++){
    const x=i*23%25-12,y=i*41%21-10;
    span(c,P(x,y),P(x+2,y),'#aee1c88c',.45);
  }
  for(const s of [-1,1])block(c,0,s*11.5,-.75,28,2,1.91,'stone');
  if(!bridge)return;
  const theta=(1-lift)*1.25;
  const leaf=(x,y)=>P(x,11-y*Math.cos(theta),1.5+y*Math.sin(theta));
  for(let j=0;j<10;j++){
    const u=j*2.22;
    surface(c,[leaf(-8,u),leaf(8,u),leaf(8,u+2.24),leaf(-8,u+2.24)],'oak',.08,ink,.5);
  }
  for(const side of [-1,1]){
    const x=side*8;
    timber(c,leaf(x,0),leaf(x,22.2),1.69);
    timber(c,P(x,11,1),P(x,11,20),1.73);
    span(c,P(x,11,20),leaf(x,21.5),ink,1);
  }
}
function lookout(c,type,h,team){
  if(type==='fort_watchtower'){
    for(let s=-1;s<=1;s++){
      const x=s*11,y=s?0:6;
      timber(c,[x,y],[x,y-h],2.71);
      if(s)for(const z of [1,13]){
        timber(c,[x,-z],[0,-z-8],1.84);
        timber(c,[x,-z-12],[0,5-z],1.84);
      }
    }
    block(c,0,0,h-2,13,13,2,'oak');
    for(let k=0;k<4;k++){
      const j=k*4-6;
      timber(c,P(j,6,h),P(j,6,h+5),1.15);
      timber(c,P(6,j,h),P(6,j,h+5),1.15);
    }
    timber(c,P(-6,6,h+5),P(6,6,h+5),1.25);
    timber(c,P(6,6,h+5),P(6,-6,h+5),1.25);
    standard(c,0,-h+5,8.7,13,team);return;
  }
  const wide=type==='inner_keep',archer=type==='archer_tower',signal=type==='signal_tower';
  if(wide)for(const s of [-1,1])bastion(c,s*10,-2,6,h-6,true);
  bastion(c,0,0,wide?12:archer?8:10,h,wide||archer);
  gate(c,-.2,4.5,5.5,10,0);
  if(signal){
    roundWall(c,4,7,h,h+4,'iron');oval(c,0,-h-4,6.6,2.7,'#bb5f28',ink,.67);
  }
  if(type==='guardhouse'){
    block(c,-1,6,0,10,10,10,'stone','slate');
    gate(c,...P(4,6,.1),6,8,-.5);
  }
  if(type==='guard_tower'){
    for(const s of [-1,1])bastion(c,s*8.6,1.4,4,h+2,true);
  }
  standard(c,0,-h+4,wide?9:6.5,wide?16:10,team);
}
function bake(type,team,lift){
  const h=deckHeights[type];
  return stamp(64,96,32,76,c=>{
    if(type==='moat'||type==='drawbridge')return moat(c,type==='drawbridge',lift);
    softShadow(c,1,3,22,10,.6);
    if(type.endsWith('palisade')||type==='barricade')stock(c,h,type==='reinforced_palisade',type==='barricade');
    else if(type.endsWith('_wall'))curtain(c,type,h,team);
    else if(type.endsWith('gatehouse'))gateway(c,h,type==='great_gatehouse',team,lift);
    else if(type==='repair_yard'||type==='storehouse'){
      const repair=type==='repair_yard';
      block(c,0,0,-1,18,18,1,'stone','paving');
      if(repair){
        block(c,1,-6,0,4,4,22,'stone','iron');
        block(c,1,-6,21,5,5,2,'iron');
      }
      longhouse(c,0,-1,15,11,h,repair?'slate':'clay',{logs:true,pitch:7,open:repair,wide:true});
      if(repair)wheel(c,-7,0,5.4,true);
      else for(let i=0;i<3;i++)block(c,i*3-5,7,0,3,3,4+i%2*2,'oak');
    }else lookout(c,type,h,team);
  });
}
export function defenseModel(c,type,team,open=0){
  if(!texture('stone')||!Object.hasOwn(deckHeights,type))return false;
  const frame=Math.round(open*7);
  const neutral=type==='moat'||type==='drawbridge'||type==='barricade'||type.endsWith('palisade')||type==='stone_wall';
  const key=type+'|'+(neutral?'':(team.teamColor||team.color))+'|'+frame;
  let image=cache.get(key);
  if(!image){
    image=bake(type,team,frame/7);
    if(cache.size>=120)cache.delete(cache.keys().next().value);
    cache.set(key,image);
  }
  c.drawImage(image,-32,-76,64,96);
  return true;
}
