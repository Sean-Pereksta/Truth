import {P,block,softShadow,timber,gate,bastion,roundWall,arcPoint,standard,stamp,campfire} from './site-art.js';
import {texture,surface} from './materials.js';
import {line,oval,poly} from './city-art.js';

// One silhouette per trade. The armory, mill and citadel share the same
// masonry and joinery. Extra props are part of the model, including in UI.
const plans={
  barracks:['armory','clay','swords'],
  range:['range','slate','targets'],
  stables:['stable','clay','shoe'],
  workshop:['foundry','slate','winch'],
  tower:['watch','slate','guard'],
  winter_hall:['lodge','slate','wolf'],
  mercenary_guild:['guild','clay','chest'],
  dragonfire_foundry:['foundry','iron','fire'],
  storm_paddock:['stable','slate','bolt'],
  garden_stables:['stable','clay','garden'],
  sunspear_yard:['court','clay','sun'],
  raider_longhall:['lodge','oak','prow'],
  falcon_roost:['spire','slate','falcon'],
  dreadfort_yard:['armory','iron','spikes'],
  twin_guardhouse:['twins','slate','bridge'],
  bear_lodge:['lodge','oak','claw'],
  riverside_lodge:['range','slate','waterwheel'],
  marsh_hideout:['lodge','wheat','reeds'],
  engineers_college:['guild','slate','compass'],
  huntsman_lodge:['range','wheat','antlers'],
  spear_camp:['camp','lime','spears'],
  warband_camp:['camp','oak','drums'],
  winter_pike_hall:['armory','slate','pikes'],
  gilded_guard_hall:['twins','clay','guard'],
  thornwall_pavilion:['court','slate','roses'],
  bear_lance_lodge:['stable','oak','claw'],
  sun_lance_court:['court','clay','lances'],
  sky_lance_stable:['stable','slate','falcon'],
  dragonspire:['spire','iron','dragon'],
  dread_siege_yard:['foundry','oak','counterweight'],
  hightower_siege_yard:['foundry','clay','beacon'],
  giant_camp:['camp','oak','skull'],
  sharpshooter_lodge:['range','clay','scope'],
  stormbreaker_forge:['foundry','slate','hammer'],
  saltwind_lodge:['lodge','slate','axes'],
  tollhouse_range:['twins','clay','targets'],
  crannog_spear_lodge:['lodge','wheat','spears'],
  hornhill_drill_hall:['armory','clay','halberds'],
  sunbow_corral:['stable','clay','targets'],
  siege_camp:['camp','lime','siege']
};
const ink='#2f211e',rim='#ffe0a1',steel='#c7d9dd';
const segment=(c,a,b,color,w)=>line(c,...a,...b,color,w);
const set=(c,x,y,scale,fn,flip=false)=>{
  c.save();c.translate(x,y);c.scale(flip?-scale:scale,scale);fn();c.restore();
};
function stripe(c,points,tint,tone=.18){
  surface(c,points,'lime',tone,ink,.5);
  c.save();c.globalAlpha*=.74;poly(c,points,tint,null);c.restore();
  segment(c,points[2],points[3],rim,.54);
}
function roof(c,x,y,z,w,d,rise,material,snow=false){
  const a=x-w/2,b=x+w/2,u=P(a,y,z+rise),v=P(b,y,z+rise);
  const l=P(b,y+d/2,z),r=P(b,y-d/2,z);
  surface(c,[l,v,r],'lime',.36,ink,.67,l,r,[l[0],l[1]-rise]);
  for(const f of [-.32,0,.32])timber(c,v,P(b,y+f*d,z),1.02);
  for(const sign of [-1,1]){
    const left=P(a,y+sign*d/2,z),right=P(b,y+sign*d/2,z);
    const n=Math.ceil(w/20);
    for(let j=0;j<n;j++){
      const h=a+j*w/n,k=a+(j+1)*w/n;
      surface(c,[P(h,y,z+rise),P(k,y,z+rise),P(k,y+sign*d/2,z),P(h,y+sign*d/2,z)],
        material,sign===1?.04:.3,null);
    }
    timber(c,left,right,1.65);timber(c,right,v,1.3);
    if(sign===1)timber(c,left,u,1.18);
    if(snow)segment(c,left,right,'#d6e4f0db',1.32);
  }
  timber(c,u,v,1.65);if(snow)segment(c,u,v,'#f3f6ff',1.45);
}
// Exposed braces, a different entrance and a longer ridge than a cottage.
export function longhouse(c,x,y,w,d,h,material,options={}){
  const a=x-w/2,b=x+w/2,r=y+d/2,l=y-d/2;
  const stone=options.masonry;
  block(c,x,y,-.6,w+1.7,d+1.7,3.7,'stone');
  block(c,x,y,3,w,d,h-3,stone?'stone':options.logs?'oak':'lime');
  const count=options.wide?3:4;
  for(let j=0;j<=count;j++){
    const s=a+j*w/count;
    if(!stone||j===0||j===count)timber(c,P(s,r,2),P(s,r,h),1.46);
    if(j===count)break;
    if(options.open){
      const q=[P(s+.9,r,h-1.3),P(s+w/count-.9,r,h-1.3),P(s+w/count-.9,r,1),P(s+.9,r,1)];
      poly(c,q,'#241a1c','#d09954',.65);
      timber(c,q[0],P(s+3.1,r,h-4.1),.97);
    }else{
      gate(c,...P(s+w/count*.48,r,h-7.3),3,5,.5,true);
      if(!stone)timber(c,P(s,r,h-4),P(s+3.2,r,h-.6),.86);
    }
  }
  for(const v of [l,r])timber(c,P(b,v,2),P(b,v,h),1.51);
  for(const z of [3,h]){
    if(!options.open||z===h)timber(c,P(a,r,z),P(b,r,z),1.16);
    timber(c,P(b,r,z),P(b,l,z),1.22);
  }
  gate(c,...P(b,y,.45),d*.58,h*.76,-.5);
  block(c,b+.8,y,-.7,2.5,d*.66,1.42,'stone','paving');
  roof(c,x,y,h,w+3,d+3,options.pitch||11,material,options.snow);
}
export function rail(c,x,y,x2,y2,count=4,h=6){
  for(const z of [1.6,h-1.1])timber(c,P(x,y,z),P(x2,y2,z),1.07);
  for(let i=0;i<=count;i++){
    const a=x+(x2-x)*i/count,b=y+(y2-y)*i/count;
    timber(c,P(a,b),P(a,b,h),1.37);
  }
}
export function target(c,x,y,r){
  softShadow(c,x,y,r*1.36,r*.51);
  for(const k of [-1,1])timber(c,[x+k*r*.65,y+.3],[x,y-r*1.98],1.14);
  c.save();c.translate(x,y-r*1.59);c.transform(.92,-.25,0,1,0,0);
  for(const [f,t]of [[1.17,ink],[1.06,'#b57e46'],[.92,'#f6d7a0'],[.73,'#a02b21'],[.52,'#fcdea7'],[.31,'#b22f1d'],[.11,'#ffe6a5']])
    oval(c,0,0,r*f,r*f,t);
  c.restore();
}
function spears(c,x,y,n,h,halberd=false){
  for(let i=0;i<n;i++){
    const q=x+(i-(n-1)*.5)*2.8,z=y-h+(i%2)*2;
    timber(c,[q,y],[q,z],.83);
    poly(c,[[q-1.1,z],[q,z-5],[q+1.1,z],[q,z+1.4]],steel,ink,.45);
    if(halberd)poly(c,[[q,z-1],[q+2.8,z-2],[q+2.7,z+2],[q,z+1]],'#b7b6aa',ink,.5);
  }
  for(const z of [1,6])timber(c,[x-n*1.7,y-z],[x+n*1.7,y-z],1.45);
}
export function shield(c,x,y,color,r=5){
  c.save();c.translate(x,y);c.scale(r/5,r/5);
  const outline=[[-5,-5],[0,-6],[5,-5],[4.5,1],[3,4],[0,6],[-3,4],[-4.5,1]];
  poly(c,outline,color,ink,1.67);poly(c,outline,null,'#ecc679',.9);
  poly(c,[[0,-5.4],[4.5,-4.6],[4,1],[3,3],[0,5.6]],'#1715255e',null);
  poly(c,[[0,-3],[2,0],[0,3],[-2,0]],'#ffe2a4',ink,.44);
  c.restore();
}
function blade(c,x,y,f,axe=false){
  c.save();c.translate(x,y);c.rotate(f*.7);
  timber(c,[0,4],[0,-7],1.44);
  if(axe)poly(c,[[-4,-10],[1,-8],[4,-10],[4,-4],[1,-6],[-4,-4]],steel,ink,.69);
  else{
    poly(c,[[-1,-1],[-1,-9],[0,-12],[1,-9],[1,-1]],steel,ink,.72);
    line(c,-2.5,-1,2.5,-1,'#deb15e',1.4);
  }
  c.restore();
}
export function wheel(c,x,y,r,gear=false){
  c.save();c.translate(x,y);c.transform(.88,-.22,0,1,0,0);
  for(let i=0;i<10;i++){
    c.rotate(Math.PI/5);
    timber(c,[0,0],[0,-r],.96);
    if(gear)timber(c,[-1,-r-.6],[1,-r-.6],2);
  }
  for(const [f,color,w]of [[1,ink,2.94],[1,'#b98043',1.77],[1.07,rim,.46]]){
    c.beginPath();c.arc(0,0,r*f,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  oval(c,0,0,2.5,2.5,ink);oval(c,-.36,-.4,1.65,1.65,'#bf9e69');c.restore();
}
function fabric(c,x,y,width,length,h,color){
  const z=h-5;
  for(const u of [x,x+width]){
    timber(c,P(u,y+length),P(u,y+length,z),1.37);
    timber(c,P(u,y,h),P(u,y+length,z),1.17);
  }
  const d=width/7;
  for(let j=0;j<7;j++){
    const a=x+j*d,b=a+d;
    const q=[P(a,y,h),P(b,y,h),P(b,y+length,z),P(a,y+length,z)];
    stripe(c,q,j%2?'#fff0c7':color);
    stripe(c,[q[3],q[2],P(b,y+length,z-2.45),P(a,y+length,z-2.45)],j%2?'#edd6a1':color,.26);
  }
}
function armory(c,roofKind,mark,color){
  const pikes=mark!=='swords';
  if(pikes)spears(c,16,-3,5,36,mark==='halberds');
  longhouse(c,-3,-5,24,15,18,roofKind,{masonry:true,pitch:pikes?14:10,snow:mark==='pikes'});
  bastion(c,19,0,6.4,mark==='spikes'?34:24,mark==='spikes');
  standard(c,19,-17,6.5,13,{color});
  const face=P(-2,3,10);
  for(const side of [-1,1])blade(c,face[0],face[1]-4,side);
  shield(c,...face,color,5.33);
  rail(c,-13,12,5,12,4,5);
  for(let i=0;i<3;i++)shield(c,...P(-10+i*6,12,5),i===1?'#9a342a':color,3.2);
  if(pikes)spears(c,1,11,4,18,mark==='halberds');
  if(mark==='halberds')horns(c,-7,-22);
  if(mark==='spikes')for(let i=0;i<5;i++){
    const x=i*4-9,y=-35+i*2;
    poly(c,[[x-1.6,y],[x,y-8],[x+1.4,y]],'#6d686a',ink,.72);
    line(c,x-.33,y-5,x-.92,y-1,steel,.51);
  }
}
function archery(c,roofKind,mark,color){
  longhouse(c,-4,-7,21,12,15,roofKind,{logs:true,open:true,pitch:9});
  const shade=mark==='scope'?'#993e32':mark==='waterwheel'?'#315579':mark==='antlers'?'#698243':'#307768';
  fabric(c,-15,-.6,22,9,15,shade);
  rail(c,-14,13,-5,13,2,4.2);
  // Layered straw targets and fletching are visible even at low zoom.
  if(mark==='scope'){
    for(const x of [15,21])timber(c,[x,-1],[x,-14],1.36);
    timber(c,[14,-8],[22,-8],1.22);target(c,18,-9,5.8);
  }
  target(c,-9,10,5.1);target(c,3,12,5.9);target(c,15,6,6.6);
  const r=mark==='targets'?4:3;
  for(let i=0;i<r;i++){
    const x=22+i*1.72,y=-16-i%2*3;
    line(c,22+i,1,x,y,'#69412c',1.2);
    line(c,x,y,x-.5,y+3.8,i%2?color:rim,1.95);
  }
  block(c,14,-10,0,6,5,6,'oak');
  if(mark==='waterwheel')wheel(c,-20,-4,9,true);
  if(mark==='antlers'){
    // Split tines sit above the ridge like the rack of a stag.
    for(const side of [-1,1])set(c,5,-25,1,()=>{
      const horn=[[0,0],[4,-2],[9,-6],[12,-13],[11,-6],[16,-9],[10,-3],[3,1]];
      poly(c,horn,'#e9ce94',ink,.69);
      poly(c,[[3,-1],[5,-9],[6,-4],[9,-8],[7,-2]],'#d9c68a',ink,.53);
    },side===-1);
  }
  if(mark==='scope'){
    // A roof-mounted arbalest. The cord and stock read against the clay.
    timber(c,[3,-22],[3,-34],2.4);
    const bow=[[-11,-31],[-4,-36],[3,-37],[10,-36],[17,-31]];
    for(let i=0;i<4;i++)timber(c,bow[i],bow[i+1],2.3);
    for(const end of [bow[0],bow[4]])segment(c,end,[3,-24],rim,1);
    timber(c,[3,-23],[3,-40],2.15);
    poly(c,[[.55,-39],[3,-45],[5.45,-39]],steel,ink,.73);
    oval(c,3,-36,1.65,1.65,rim,ink,.72);
  }
}
function horse(c,x,y,brown){
  const coat=c.createLinearGradient(x-4,y-9,x+6,y-7);
  for(const [n,v] of (brown?[[0,'#4b2720'],[.33,'#9d5226'],[.69,'#cc8250'],[1,'#602f23']]:
    [[0,'#595154'],[.36,'#a49b89'],[.73,'#e8dcc1'],[1,'#897865']]))coat.addColorStop(n,v);
  poly(c,[[x-3,y],[x-3,y-10],[x-5,y-13],[x-3,y-17],[x-1,y-14],[x+2,y-15],
    [x+4,y-18],[x+4,y-13],[x+6,y-9],[x+7,y-6],[x+4,y-5],[x+1,y-7],[x+2,y]],coat,ink,.84);
  line(c,x-3,y-12,x-4,y-5,'#322323',2.45);
  line(c,x+1,y-7,x+5,y-10,'#513227',1.1);
  line(c,x-2,y-14,x+3,y-8,'#5d3321',.72);
  line(c,x+.8,y-14,x+4,y-8,'#fee8beaf',.64);
  oval(c,x+2.1,y-8,.87,.83,'#ddaf60',ink,.32);
  for(let i=0;i<6;i++)line(c,x-2,y-13+i*1.8,x-4.3,y-10+i*1.6,i%2?'#332322':'#64412d',.68);
  oval(c,x+1.6,y-11,.76,.82,ink);oval(c,x+5.4,y-6.7,.65,.51,ink);
}
function roseGate(c,x,y,scale){
  set(c,x,y,scale,()=>{
    softShadow(c,.2,.2,12,4);
    for(const s of [-1,1]){
      timber(c,[s*6,0],[s*6,-11],1.8);
      timber(c,[s*6,-11],[0,-16],1.7);
      timber(c,[s*6,-6],[s*3,-13],.82);
    }
    for(let j=-8;j<=8;j++){
      const x=Math.sign(j)*Math.min(6,Math.abs(j)*1.6),y=-16+Math.abs(j)*1.62;
      for(let k=0;k<3;k++){
        const a=j*3.32+k*2,px=x+Math.cos(a)*1.4,py=y+Math.sin(a)*1.35;
        oval(c,px,py,1.8,1.4,['#28422e','#486237','#85934b'][k],ink,.28);
        line(c,px-.84,py-.4,px+.1,py-.73,'#b8bf61',.35);
      }
      if((j&1)===0){
        oval(c,x,y,1.76,1.72,'#922935',ink,.43);
        oval(c,x-.48,y-.52,1.3,1.14,'#e26665');
        oval(c,x-.33,y-.39,.54,.54,'#ffe58c');
      }
    }
  });
}
function stable(c,kind,mark,color){
  const pitch=mark==='falcon'?16:9;
  longhouse(c,-4,-6,24,16,15,kind,{open:true,wide:true,logs:true,pitch});
  const x=15.1,y=-14.5;
  c.save();c.translate(x,y);c.transform(.84,-.5,0,1,0,0);
  for(const [tone,width] of [[ink,3.65],['#ffce75',2.2]]){
    c.beginPath();c.arc(0,0,4.45,-.76,Math.PI+.76);
    c.strokeStyle=tone;c.lineWidth=width;c.stroke();
  }
  c.restore();
  horse(c,-12,6,true);horse(c,-2,10,false);
  rail(c,-12,13,12,13,4);rail(c,12,13,14,2,2);
  if(mark==='garden')roseGate(c,-18,6,1.18);
  else if(mark==='targets')target(c,19,6,5.2);
  else if(mark==='shoe')block(c,14,-8,0,6,7,6,'wheat');
  else{
    spears(c,22,1,3,24);
    if(mark==='bolt'){
      timber(c,[19,2],[19,-37],1.36);
      standard(c,19,-35,12,19,{color:'#3f495c'});
      poly(c,[[18,-33],[23,-33],[20,-28],[24,-28],[16,-20],[19,-26],[15,-26]],'#ffd577',ink,.58);
    }else standard(c,22,-21,6,10,{color});
    if(mark==='falcon')bastion(c,-22,-2,5.8,23,true);
    if(mark==='claw')shield(c,-21,3,color);
  }
}
function crane(c,x,y,counterweight){
  softShadow(c,x,y,11,4);
  timber(c,[x-7,y],[x+1,y-23],2.9);timber(c,[x+6,y+1],[x+1,y-23],2.4);
  timber(c,[x-9,y-16],[x+15,y-31],3.12);
  oval(c,x,y-21.5,2.4,2.7,ink);oval(c,x,y-21.8,1.4,1.6,'#d7b077');
  if(counterweight){
    line(c,x-8,y-16,x-8,y-11,'#322614',1.1);
    set(c,x-8,y-6,1,()=>block(c,0,0,0,4.8,4,6,'iron'));
  }
  for(const shift of [-1,1]){
    line(c,x+13+shift,y-30,x+13+shift,y-15,ink,.74);
    line(c,x+13+shift*.5,y-30,x+13+shift*.5,y-15,'#daba84',.47);
  }
  wheel(c,x+13,y-13,3);
}
function foundry(c,kind,mark,color){
  const forge=['fire','hammer'].includes(mark);
  for(let i=0;i<(forge?2:1);i++){
    const x=-14+i*8,h=forge?38-i*4:31;
    block(c,x,-7,0,6,6,h,'stone','iron',.18);
    block(c,x,-7,h,7.7,7.7,3,'iron','stone');
    block(c,x,-7,h+3,5,5,.7,'iron','iron',.4);
  }
  longhouse(c,-6,-3,14,21,14,kind,{masonry:true,pitch:7});
  if(!forge)crane(c,13,3,mark==='counterweight'||mark==='beacon');
  if(mark==='beacon'){
    bastion(c,-19,-1,6.7,32,false);
    set(c,-19,-34,.55,()=>campfire(c,0,false));
  }
  if(mark==='counterweight'){
    for(let i=0;i<3;i++)oval(c,18+i*3,4-(i%2)*3,3,2.9,'#766b62',ink,.72);
    spears(c,-19,-5,4,23);
  }
  set(c,2,8,1,()=>{
    if(forge){
      roundWall(c,10,8,0,11,'iron');roundWall(c,8,5,11,21,'stone');
      oval(c,0,-21,5,2.3,ink);oval(c,0,-21,4,1.7,'#ff8b2a');
      gate(c,0,3,9,11,0,true);
    }else wheel(c,0,-6,7.2,true);
  });
  if(mark==='hammer'){
    timber(c,[18,1],[13,-19],2.4);set(c,13,-16,1,()=>block(c,0,0,0,10,5,5,'iron'));
  }
  if(mark==='fire')horns(c,3,-13);
  if(mark!=='fire')wheel(c,-14,0,6);
}
function horns(c,x,y){
  for(const j of [-1,1]){
    const a=[[0,0],[5,0],[10,-5],[9,-12],[8,-6],[4,-4],[0,-3]].map(([u,v])=>[x+j*u,y+v]);
    poly(c,a,'#e1cc9d',ink,.6);
    line(c,x+j*5,y-1,x+j*9,y-6,'#ad8c60',.68);
  }
}
function lodge(c,material,mark,color){
  const snow=mark==='wolf';
  if(mark==='spears')spears(c,20,0,5,31);
  if(mark==='axes'){
    // A spar and reefed, two-tone sail at the boathouse.
    timber(c,[-24,0],[-24,-37.2],1.78);
    timber(c,[-24,-36],[-20,-39],1.43);
    timber(c,[-30,-32],[-10,-38],1.49);
    for(let i=0;i<5;i++){
      const u=-29+i*3.5,v=-31-i;
      stripe(c,[[u,v],[u+3.5,v-1],[u+4,v+12],[u+2,v+17],[u-1.5,v+14]],i%2?'#91342a':'#eee1b8');
    }
    oval(c,-20,-39,1,1,rim,ink,.5);
    timber(c,[-27,1],[-24,-7],1.22);
  }
  longhouse(c,-2,-4,25,18,snow?20:16,material,{logs:!snow,masonry:snow,pitch:mark==='prow'?16:12,snow});
  if(mark==='prow')for(const s of [-1,1]){
    const p=P(-2+s*14,-4,32);
    timber(c,p,[p[0]+s*4,p[1]-6],2.8);
    timber(c,[p[0]+s*4,p[1]-6],[p[0]+s*7,p[1]-4],1.8);
    oval(c,p[0]+s*4,p[1]-6,.89,.78,rim);
  }
  if(['axes','wolf'].includes(mark)){
    for(const side of [-1,1])blade(c,-9,-11,side,mark==='axes');
    shield(c,-9,-10,color,4.1);
  }
  if(mark==='claw')horns(c,15,-14);
  if(snow)bastion(c,-20,-1,7.2,24,true);
  for(let i=0;i<3;i++){
    const x=-14+6*i,y=4+3*i;
    if(mark==='prow'||mark==='axes'){
      oval(c,x,y,3.6,4.2,i%2?color:'#954934',ink,.8);
      oval(c,x,y,1.4,1.6,'#e2b65e',ink,.68);
    }else if(i===1)block(c,4,11,0,5.6,6,6,'oak');
  }
  if(mark==='claw')for(const i of [-3,0,3])line(c,i-10,-17,i-14,-10,'#e3d1a9',1.4);
  if(mark==='reeds'){
    for(let j=0;j<21;j++){
      const x=-21+Math.cos(j*2)*5,y=2+Math.sin(j)*2;
      const tip=[x+Math.sin(j)*3,y-18+j%8];
      line(c,x,y,...tip,j%2?'#485426':'#a4aa51',.76);
      if(j%3===0){
        line(c,...tip,tip[0]-.5,tip[1]-3,'#623a23',1.62);
        line(c,tip[0]-.35,tip[1],tip[0]-.8,tip[1]-3,'#dfa550',.63);
      }
    }
    // A dugout is beached beside the reeds.
    set(c,-9,8,.91,()=>{
      c.rotate(.4);softShadow(c,2,0,15,3.5);
      surface(c,[[-14,-6],[-6,-1],[9,-2],[15,-6],[10,1],[-7,2]],'oak',.15,ink,.68,[-14,-6],[15,-6],[-14,2]);
      poly(c,[[-14,-6],[-4,-7],[9,-6],[15,-6],[8,-2],[-6,-1]],'#35281c','#d8995a',1);
      for(const x of [-5,4])timber(c,[x,-2],[x+1,-6],1.5);
      timber(c,[2,1],[11,-11],1.2);
      poly(c,[[8,-10],[12,-15],[15,-13],[11,-8]],'#a65e34',ink,.5);
    });
  }
  if(mark==='spears'){rail(c,-14,11,11,11,5);spears(c,-11,3,4,19);}
}
function guild(c,material,mark,color){
  longhouse(c,0,-4,20,20,26,material,{masonry:true,pitch:13});
  const compass=mark==='compass';
  if(compass){
    bastion(c,-18,0,7,28,true);
    wheel(c,20,-5,6.9,true);
    wheel(c,-6,-17,5.7,true);
  }else{
    fabric(c,-11,6,20,7,14,'#ac3830');
    set(c,15,6,1,()=>{
      block(c,0,0,0,8,5,6,'oak','iron');
      for(let i=0;i<12;i++)oval(c,Math.sin(i*2)*5,Math.sin(i)*2-7,1.4,.94,i%2?rim:'#c38926',ink,.26);
    });
  }
  shield(c,14,-20,color,4.3);
}
function twins(c,kind,mark,color){
  block(c,0,-5,0,18,11,19,'stone',kind);
  for(let j=-2;j<=2;j++)block(c,j*3.5,0,19,2,2,2.9,'stone');
  const gilded=mark==='guard';
  for(const side of [-1,1]){
    bastion(c,side*16,0,8,mark==='targets'?20:27,!gilded);
    standard(c,side*16,-16,7.4,14,{color});
    if(gilded)shield(c,side*16,-16,'#994835',5);
  }
  gate(c,0,3,13,17,0);
  for(let j=0;j<6;j++){
    const y=5+j*2;
    surface(c,[[-6,y],[6,y],[7,y+2],[-7,y+2]],'oak',.12,ink,.48);
  }
  if(mark==='targets')for(const side of [-1,1])target(c,side*12,10,4.9);
}
function spire(c,material,mark,color){
  const dragon=mark==='dragon',h=dragon?48:42;
  for(const x of [-1,1])bastion(c,x*18,-2,7,dragon?32:22,true);
  bastion(c,0,0,12,h,!dragon);
  if(dragon){
    for(let j=0;j<7;j++){
      const p=arcPoint(j,13,h);
      poly(c,[[p[0]-1.5,p[1]],[p[0]+1.5,p[1]],[p[0]*1.16,p[1]-8]],'#694740',ink,.74);
    }
    for(const sign of [-1,1])set(c,sign*6,-28,1,()=>{
      const points=[[0,0],[11,-15],[23,-18],[19,-10],[18,-2],[11,-5],[6,1]];
      surface(c,points,'clay',.24,ink,.78,[0,-18],[24,-18],[0,2]);
      for(const i of [2,3,4])segment(c,points[1],points[i],ink,1.17);
    },sign<0);
    horns(c,0,-49);
  }else{
    for(const sign of [-1,1])for(let j=0;j<3;j++)
      poly(c,[[0,-39+j*3],[sign*21,-46+j*5],[sign*10,-36+j*4]],'#dfe6ef',ink,.65);
  }
  gate(c,0,6,9,14,0);standard(c,0,-28,8.6,17,{color});
}
function marquee(c,x,y,w,h,cloth,material){
  set(c,x,y,1,()=>{
    const tip=[0,-h];
    softShadow(c,0,0,w*1.42,w*.6);
    roundWall(c,w,w,0,6,material);
    for(let i=0;i<6;i++){
      const a=arcPoint(i,w+1,6),b=arcPoint(i+1,w+1,6);
      surface(c,[tip,a,b],material,[.34,.24,.07,-.08,.14,.26][i],ink,.55,[-w,-h],[w,-h],[-w,0]);
      if(i%2){c.save();c.globalAlpha=.69;poly(c,[tip,a,b],cloth,null);c.restore();}
      segment(c,tip,a,'#dbc194',.62);
    }
    poly(c,[[-4,w*.46],[0,-12],[5,w*.47]],'#261e1a','#c59464',1);
    for(const s of [-1,1]){
      line(c,s*w*.7,-9,s*(w+3),4,'#efcf94',.67);
      timber(c,[s*(w+3),6],[s*(w+3),1],.89);
    }
    timber(c,tip,[0,-h-4],1.12);
    poly(c,[[0,-h-4],[8,-h-3],[6,-h-1],[0,-h]],cloth,ink,.55);
  });
}
function camp(c,kind,mark,color){
  const giant=mark==='skull';
  if(!giant)marquee(c,-12,-6,10,mark==='siege'?23:18,color,'lime');
  marquee(c,giant?0:7,-3,giant?22:14,giant?39:29,color,kind);
  if(mark==='siege'){
    marquee(c,-7,5,9,18,color,'lime');
    set(c,13,5,.79,()=>{block(c,0,0,0,8,6,6,'oak');wheel(c,1,-3,6);});
  }
  if(mark==='spears')spears(c,-15,4,6,25);
  if(mark==='drums'){
    for(let j=0;j<2;j++)set(c,-16+9*j,3+j*4,1,()=>{
      roundWall(c,4.9,4.2,0,8,'oak');oval(c,0,-8,4.2,2.1,'#dab489',ink,.71);
    });
  }
  if(giant){horns(c,0,-13);shield(c,0,-14,'#d4bf93',4.2);}
}
function court(c,kind,mark,color){
  const rose=mark==='roses';
  marquee(c,0,-6,17,32,rose?'#37674c':'#b54d29','lime');
  for(const s of [-1,1]){
    if(rose){
      roseGate(c,s*17,4,.97);
    }else spears(c,s*18,3,3,mark==='lances'?30:17);
  }
  if(mark==='sun')wheel(c,0,-20,6.2,true);
  rail(c,-12,13,4,13);
}
const trades={armory,range:archery,stable,foundry,lodge,guild,twins,spire,camp,court};
const cells=new Map();
export function watch(c,kind,mark,color,level){
  const h=26+level*5;
  if(level===1){
    block(c,0,0,0,15,15,4,'stone');
    for(const k of [-1,1]){
      timber(c,[13*k,0],[13*k,-h],2.9);
      timber(c,[0,6],[0,5-h],3.45);
      for(const y of [0,14]){
        timber(c,[k*13,-y],[0,-y-10],1.71);
        timber(c,[k*13,-14-y],[0,4-y],1.71);
      }
    }
    block(c,0,0,h,16,16,6,'oak');
  }else bastion(c,0,0,13,h+5,false);
  for(const u of [-1,1]){
    timber(c,[u*13,-h-6],[u*13,-h-14],1.78);
    for(const i of [1,2,3])timber(c,[u*13*i/4,-h-7+6-i*1.5],[u*13*i/4,-h-12],.79);
  }
  timber(c,[0,1-h],[0,-h-10],2);
  for(const k of [-1,1]){
    const a=P(-8*k,8*k,h+13),b=P(8,8,h+13),q=[0,-h-28];
    surface(c,[q,a,b],level===3?'clay':'slate',k<0?.32:.02,ink,.8,[-16,q[1]],[16,q[1]],[-16,b[1]]);
    timber(c,a,b,1.53);timber(c,a,q,1.13);
  }
  timber(c,[0,-h-28],[0,-h-5],1.32);
  standard(c,0,-h+2,9.2,15,{color});
  oval(c,0,-h-28,1.24,1.51,rim);
  if(level>=3)for(const s of [-1,1])bastion(c,13*s,6,6,22,true);
}
trades.watch=watch;
export function worksBounds(type,level=1){
  const plan=Object.hasOwn(plans,type)&&plans[type];if(!plan)return null;
  const size=type==='tower'?[46,66+level*5]:type==='dragonspire'?[80,94]:
    type==='falcon_roost'?[73,84]:['dragonfire_foundry','stormbreaker_forge'].includes(type)?[73,81]:
    type==='dreadfort_yard'?[73,75]:['barracks','range','spear_camp','warband_camp'].includes(type)?[61,57]:[73,70];
  return {drawWidth:size[0],drawHeight:size[1]};
}
function bake(type,team,level){
  const [family,material,feature]=plans[type];
  const color=team.teamColor||team.color||'#648dac';
  const w=worksBounds(type,level).drawWidth;
  const scale=type==='tower'?1:type==='dragonspire'?1.04:w/70;
  const a=stamp(96,112,48,84,c=>{
    c.scale(scale,scale);
    softShadow(c,3,4,type==='tower'?22:40,type==='tower'?11:18,.64);
    if(type!=='tower'){
      const field=['stable','camp','range'].includes(family);
      block(c,0,0,-2,33,33,2,'stone',field?'earth':'paving',.12);
      softShadow(c,1,-2,30,13,.78);
    }
    const model=trades[family];
    if(!model)throw Error('Missing works model '+type);
    model(c,material,feature,color,level);
    if(type!=='tower'&&family!=='camp'){
      // Anchor the owner's enamel badge to the closest corner of the plinth.
      block(c,14.5,14.5,0,3,3,4.6,'stone','slate');
      shield(c,0,12,color,2.8);
    }
  },3);
  return a;
}
export function drawWorks(c,type,team,level=1){
  if(!Object.hasOwn(plans,type))return false;
  const key=type+'|'+(team.teamColor||team.color)+'|'+(type==='tower'?level:0)+'|'+!!texture('stone');
  let image=cells.get(key);
  if(!image){
    image=bake(type,team,level);
    if(cells.size>=128)cells.delete(cells.keys().next().value);
    cells.set(key,image);
  }
  c.drawImage(image,-48,-84,96,112);
  return true;
}
export function worksPortrait(canvas,type,team,level=1){
  const size=worksBounds(type,level);
  if(!size)return false;
  const c=canvas.getContext('2d'),s=Math.min(canvas.width/(size.drawWidth+7),canvas.height/(size.drawHeight+7));
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();c.translate(canvas.width/2,canvas.height/2+(size.drawHeight*.5-(type==='tower'?10:19))*s);
  c.scale(s,s);drawWorks(c,type,team,level);c.restore();return true;
}
