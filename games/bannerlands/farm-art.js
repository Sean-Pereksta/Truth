import {CityAtlas,cottage,dice,poly,oval,line} from './city-art.js';
import {farmView,farmVillages,RECOVERY_SECONDS,SUPPLY_GRACE_SECONDS} from './farms.js';
import {HALF_TILE_WIDTH as HW,HALF_TILE_HEIGHT as HH} from './projectile-flight.js';

// Bake the furrows and architecture independently. Troops walk on the crop
// rows and pass in front of or behind the mill in the normal depth queue.
const patches=[],hamlets=[],farmBuildings=[];
let ruralAtlas;
export function installFarmArt(atlas){
  ruralAtlas=atlas;
  patches.length=hamlets.length=0;
}
// Rural buildings share the city's timber and masonry atlas. Regional
// variations are tied to the site, independent of occupation or visibility.
function ruralHouse(c,variant,type,width){
  const frame=ruralAtlas?.frame({sigil:['wolf','lion','stag'][variant]},type);
  if(!frame)return false;
  const {image,left,top,width:w,height:h,ax,ay}=frame,scale=width/w;
  c.drawImage(image,left,top,w,h,-ax*scale,-ay*scale,w*scale,h*scale);
  return true;
}
let garlands,orchard;
const tierOf=f=>f.unseen?1:f.level||1;
// A single ruined mill is shared across all field variants. Empty furrows,
// broken sails and scorched fencing remain until the site recovers.
let ashes,smoke,blackened;
const additions=new Map();
const ornaments=new CityAtlas();
function layer(w,h,ox,oy,resolution=3){
  const a=document.createElement('canvas');
  a.width=w*resolution;a.height=h*resolution;
  const c=a.getContext('2d');
  c.scale(resolution,resolution);c.translate(ox,oy);c.lineJoin='round';
  return {c,a};
}
function reduced(source,w,h){
  const {a,c}=layer(w,h,0,0,1);
  c.imageSmoothingQuality='high';c.drawImage(source,0,0,w,h);
  return a;
}
function bake(variant){
  const r=dice(601+variant*251),field=layer(200,106,100,53),farm=layer(104,88,52,69),sail=layer(46,46,23,23);
  const grass=['#9c8c49','#83873d','#b77f41'][variant];
  const c=field.c;
  poly(c,[[0,-46],[92,0],[0,46],[-92,0]],'#453b26a6',null);
  poly(c,[[0,-45],[90,0],[0,43],[-90,0]],'#8a774a','#705930',.75);
  c.save();c.transform(1,.5,-1,.5,0,-43);
  for(let x=1;x<83;x+=43)for(let y=1;y<83;y+=43){
    c.fillStyle='#6c4e2f';c.fillRect(x,y,40,40);
    for(let row=1;row<=38;row+=4){
      c.fillStyle=row%3?grass:'#b89a50';c.fillRect(x+row,y,3,39);
      for(let k=0;k<39;k++){
        const a=x+row+r()*3,b=y+k;
        const h=1.1+r()*2;
        line(c,a+.7,b+.5,a-h+.4,b-h+.4,'#47361769',1.1);
        line(c,a,b,a-h,b-h,variant===1?'#c4bd69':r()<.5?'#ebcb7c':'#b9944d',.62);
        oval(c,a-h,b-h,.49,.72,variant===1?'#cec576':'#f1da94');
      }
    }
  }
  c.restore();
  for(const sign of [-1,1]){
    for(let x=0;x<84;x+=9){
      if(x>34&&x<51)continue;
      const a=sign*x,b=43-x*.5;
      line(c,a,b-3,a+sign*9,b-7.5,'#53351f',1.85);
      line(c,a,b-4,a+sign*9,b-8.5,'#d3ac72',.7);
      line(c,a,b,a,b-6,'#503322',1.9);line(c,a-.35,b-1,a-.35,b-6,'#deb676',.65);
    }
    for(let n=0;n<6;n++){
      const x=sign*(33+n*7),y=-20+n*3.5;
      oval(c,x+2,y+1,6,2.6,'#3028157c');
      for(let k=0;k<22;k++){
        const dx=r()*8-4,dy=r()*5-3;
        oval(c,x+dx,y+dy,1+r()*1.8,1+r(),dx+dy< -2?'#94a35d':dy>0?'#464f25':'#6e773a');
      }
    }
  }
  oval(c,3,-2,43,13,'#412d237a');
  // Project the mill cap and cottage onto the furrows in the cached field.
  poly(c,[[-29,1],[-12,8],[14,9],[32,4],[25,-3],[-6,-7]],'#17211e52');
  const m=farm.c;
  oval(m,-17,2,15,6,'#30292485');
  m.save();m.translate(10,4);
  if(!ruralHouse(m,variant,'storehouse',39))
    cottage(m,{stone:'#d2b58a',wood:'#765136',roof:['#64534b','#894332','#87612b'][variant],style:'slate'},r,true);
  m.restore();
  for(let n=0;n<3;n++){
    const x=29+n*5,y=2-n*3;
    oval(m,x,y,5,2,'#463023');
    poly(m,[[x-5,y],[x-3,y-8],[x,y-11],[x+4,y-7],[x+5,y]],'#d89a36','#774525');
    line(m,x-4,y-5,x+4,y-5,'#60351a',1);
    line(m,x-2,y-8,x,y-10,'#ffe299',2);
  }
  // Stone windmill, slate cap and projecting gallery.
  m.translate(-17,0);
  const stone=m.createLinearGradient(-14,0,14,0);
  ['#685448','#d5c19e','#b5a081','#857365','#484043'].forEach((v,i)=>stone.addColorStop(i/4,v));
  poly(m,[[-13,0],[-9,-34],[9,-34],[13,0],[3,4],[-6,3]],stone,'#402b21',1);
  for(let row=0;row<13;row++){
    const y=-31+row*2.5,w=8.5+row*.29;
    for(let x=-w+(row%2)*2;x<w-1;x+=4.5){
      const edge=Math.min(x+4.1,w),rise=.8*(1-x*x/(w*w));
      line(m,x,y+rise,edge,y+rise,'#392f2d77',.5);
      line(m,x,y+rise+.35,edge,y+rise+.35,'#fff1ce72',.37);
      line(m,x,y+rise,x,y+rise+2.3,'#3c2c282e',.48);
    }
  }
  const roof=m.createLinearGradient(-12,0,12,0);
  ['#2a2831','#777f86','#525966','#242331'].forEach((col,i)=>roof.addColorStop(i/3,col));
  poly(m,[[-13,-31],[0,-48],[13,-31],[1,-28]],roof);
  for(let j=1;j<=6;j++){
    const w=2*j,y=-48+j*2.75;
    line(m,-w,y,0,y+j*.37,'#abb3af',.58);
    line(m,0,y+j*.37,w,y,'#272931',.82);
  }
  line(m,0,-48,-13,-31,'#ac8053',1.1);
  oval(m,0,-48,1.2,1.5,'#c59d62');
  for(const y of [-16,-13])line(m,-13,y,13,y,'#5b3b2a',1.6);
  for(let x=-12;x<=12;x+=4)line(m,x,-12,x,-17,'#513624',1);
  oval(m,-3,-5,3,4,'#432d22');m.fillStyle='#432d22';m.fillRect(-6,-5,6,7);
  m.fillStyle='#3d281e';m.fillRect(4,-25,3,5);
  m.fillStyle='#ffc476';m.fillRect(4.5,-24.5,1.7,3.5);
  for(let i=0;i<5;i++)line(m,-5+i,-6,-5+i,1,i%2?'#805233':'#5c402e',.9);
  line(m,-6,-3,-1,-3,'#2c2525',1);
  line(m,-6,0,-1,0,'#281e1d',.7);
  const d=sail.c;
  for(let i=0;i<4;i++){
    d.rotate(Math.PI/2);
    poly(d,[[.3,-5],[.3,-20],[5,-20],[3,-5]],'#f8dfa9','#5e4028',.7);
    line(d,0,0,0,-21,'#452e21',1.4);
    for(let j=7;j<=19;j+=4)line(d,0,-j,2+j*.12,-j,'#95663c',.6);
  }
  oval(d,0,0,2.5,2.5,'#3c281b');oval(d,-.4,-.5,1.4,1.4,'#dfab58');
  // Distant fields and mills share one downsampled image. No rotating
  // sails, per-site dashed paths or high-resolution uploads in map view.
  const small=layer(100,66,50,38,1);
  small.c.imageSmoothingQuality='high';
  small.c.scale(.5,.5);
  small.c.drawImage(field.a,-100,-53,200,106);
  small.c.drawImage(farm.a,-52,-69,104,88);
  small.c.drawImage(sail.a,-39,-54,41,46);
  const medium={field:reduced(field.a,300,159),farm:reduced(farm.a,156,132),sail:reduced(sail.a,69,69)};
  return patches[variant]={field:field.a,farm:farm.a,sail:sail.a,small:small.a,medium};
}

function house(c,r,x,y,scale,roof,style='slate',large=false,mirror=false){
  c.save();c.translate(x,y);
  oval(c,scale*10,scale*2,scale*(large?24:19),scale*6,'#2024234d');
  c.scale(mirror?-scale:scale,scale);
  oval(c,3,-3,large?23:17,large?7:5,'#422a2075');
  if(!ruralHouse(c,Math.abs(Math.round(x+y))%3,large?'hall':'house',large?37:29))
    cottage(c,{stone:'#eac994',wood:'#84502f',roof,style},r,large);
  c.restore();
}
function fence(c,x,y,step,count){
  for(let i=0;i<count;i++){
    for(const h of [3,6]){
      line(c,x,y-h,x+step,y-h-3.5,'#604027',1.6);
      line(c,x,y-h-.6,x+step,y-h-4.1,'#e0b278',.5);
    }
    line(c,x,y,x,y-8,'#4e3221',2);
    line(c,x-.3,y-.5,x-.3,y-8,'#e0b278',.65);
    x+=step;y-=3.5;
  }
}
function pasture(c,x,y){
  c.save();c.translate(x,y);
  poly(c,[[-17,0],[0,-9],[17,0],[0,9]],'#899341','#7e6332');
  for(const s of [-1,1])fence(c,s*15,0,-7*s,2);
  for(const [px,py,d] of [[-8,2,1],[5,-1,-1],[2,6,1]]){
    oval(c,px,py,5,2,'#553d2680');
    for(const i of [-2,2])line(c,px+i,py,px+i,py-4,'#31241c',1.3);
    oval(c,px,py-4,4.5,2.8,'#beaa87');oval(c,px-.5,py-5,4,2.4,'#fff8da');
    oval(c,px+4*d,py-4,1.9,2.1,'#31231f');
    line(c,px+2*d,py-5,px+6*d,py-6,'#453529',1.1);
  }
  for(const s of [-1,1])fence(c,0,9,s*7,2);
  c.restore();
}
function garden(c,x,y){
  c.save();c.translate(x,y);c.transform(1,.5,-1,.5,0,-10);
  c.fillStyle='#744929';c.fillRect(0,0,18,19);c.strokeStyle='#b38c58';c.lineWidth=1.6;c.strokeRect(0,0,18,19);
  for(let i=3;i<18;i+=4)for(let j=3;j<19;j+=5){
    oval(c,i,j,2.3,2.7,'#3a5126');oval(c,i-.4,j-.5,1.8,2.3,i<9?'#81a645':'#d17028');
    oval(c,i-1,j-1.3,1,1,i<9?'#c2db6f':'#fbb852');
  }
  c.restore();
}
function granary(c,x,y,h,roof){
  c.save();c.translate(x,y);
  oval(c,3,0,13,4,'#55342285');
  const wall=c.createLinearGradient(-9,0,9,0);
  for(const [t,color] of [[0,'#91633f'],[.24,'#ffe4b5'],[.62,'#e1bd8d'],[1,'#624337']])wall.addColorStop(t,color);
  c.fillStyle=wall;c.fillRect(-9,-h,18,h);
  oval(c,0,0,9,3,wall);
  for(let j=0;j<h-1;j+=4){
    c.beginPath();c.ellipse(0,-j,9,3,0,0,Math.PI);c.lineWidth=j===0?1.6:.6;
    c.strokeStyle=j===0?'#725335':'#7d574883';c.stroke();
    for(let i=(j%8?-7:-4);i<9;i+=5){
      const b=-j+Math.sqrt(1-i*i/81)*3;
      line(c,i,b,i,b-3,'#825c446b',.5);
    }
  }
  for(const i of [-5,1,6])line(c,i,-h+6,i,-h+11,'#392821',2.5);
  poly(c,[[-12,-h],[0,-h-15],[12,-h],[5,3-h],[-5,3-h]],roof,'#4f2f22');
  poly(c,[[-11,-h],[0,-h-15],[-3,-h+2]],'#ffdf886e',null);
  poly(c,[[2,-h+3],[0,-h-15],[11,-h],[6,-h+2]],'#2e22264d',null);
  line(c,0,-h-14,0,-h-19,'#654624',1.5);oval(c,0,-h-19,1.7,1.7,'#f3bd4f');
  c.restore();
}
function awning(c,x,y,color){
  c.save();c.translate(x,y);
  oval(c,1,0,13,4,'#47271991');
  for(const s of [-10,10])line(c,s,0,s,-11,'#533726',1.7);
  c.fillStyle='#835032';c.fillRect(-9,-5,18,6);
  for(let i=0;i<7;i++){
    const x=i*3.5-12.25,fabric=i%2?'#ffdfa0':color;
    poly(c,[[x,-10],[x+3,-16],[x+6.5,-16],[x+3.5,-10]],fabric,'#513926',.4);
    oval(c,x+1.75,-10,1.75,1.8,fabric);
    oval(c,x*.8+1,-5,1.5,1.6,i%2?'#cf6d26':'#c8c746');
  }
  line(c,-10,-4,10,-4,'#e5b064',1.3);
  c.restore();
}
function well(c){
  c.save();c.translate(0,14);
  oval(c,3,0,15,5,'#4737258c');
  for(let i=0;i<7;i++)oval(c,0,-i,9,4.5,i===6?'#d9c29a':i%3?'#978166':'#635747');
  for(let i=-7;i<=7;i+=4)line(c,i,-4+Math.abs(i)*-.28,i,-.15,'#4c3e30',.8);
  oval(c,0,-6,6.8,3,'#35342f');oval(c,0,-5,5.6,1.8,'#507378');line(c,-4,-5,1,-5,'#b2d3cc',.8);
  for(const x of [-8,8])line(c,x,-5,x,-21,'#5d3720',2);
  line(c,-10,-17,11,-17,'#492d20',2.7);line(c,-10,-17.6,11,-17.6,'#d2a16f',.72);
  line(c,-1,-17,-1,-5,'#e9cf91',.84);
  poly(c,[[-12,-19],[-7,-26],[8,-26],[13,-19]],'#864630','#40291d',1);
  for(let x=-8;x<=8;x+=3)line(c,x,-25,x-1,-19,'#cf8754',.78);
  poly(c,[[9,0],[15,0],[14,6],[10,6]],'#a06339');
  oval(c,12,0,3,1.2,'#40291d');line(c,9,3,15,3,'#4a392c',.9);
  c.restore();
}

// Three thatch palettes, then four distinct civic silhouettes. Choices such
// as walls and markets are independent stamps, never baked into level art.
function bakeHamlet(key,level){
  const {a,c}=layer(168,128,84,86,2.5),r=dice(8591+key*61);
  const width=49+level*5,stone=level>=4;
  oval(c,0,0,width+3,width/2+2,'#453a2866');
  oval(c,-1,-1,width,width/2,stone?'#79674f':'#9c8655');
  oval(c,0,0,width-4,width/2-2,stone?'#a99274':'#caa673');
  if(stone){
    c.save();c.transform(1,.5,-1,.5,0,0);
    for(let i=-49;i<=49;i+=3.5)for(let j=-48+(i%7?0:3);j<=48;j+=6){
      if(i*i+j*j>width*width*.4)continue;
      c.fillStyle=r()>.5?'#dfc89f':'#bfaa89';c.fillRect(i,j,3,5.6);
    }
    c.restore();
  }else for(let i=0;i<145;i++){
    const t=r()*Math.PI*2,rad=Math.sqrt(r())*width;
    oval(c,rad*Math.cos(t),rad/2*Math.sin(t),1+r()*2,.4+r(),i%3?'#76532c4a':'#fff1b95e');
  }
  for(const sign of [-1,1]){
    for(let j=0;j<10;j++)oval(c,sign*(width-19+r()*18),-7+r()*10,4+r()*2,2+r()*2,j%2?'#697632':'#869245');
    if(!stone)fence(c,sign*19,25,sign*7,4);
  }
  if(level===1){
    garden(c,25,2);
    house(c,r,-3,-10,1.1,['#ba8239','#c28d40','#aa592f'][key],'logs');
    house(c,r,-30,6,.94,'#b98743','logs',false,true);
  }else{
    if(level>=3)house(c,r,-34,-8,1,stone?'#586677':'#914127','slate',stone,true);
    if(stone)house(c,r,32,-10,.96,'#637478','slate',true);
    if(level===5){
      granary(c,-9,-17,45,'#265465');
      house(c,r,-4,-6,1.33,'#a03728','steeple',true);
      for(const s of [-1,1]){
        line(c,s*22,-17,s*22,-60,'#4a3321',1.5);
        poly(c,[[s*22,-59],[s*34,-55],[s*22,-51]],'#a32825','#ffc858',1);
      }
    }else house(c,r,-5,-11,stone?1.12:1,'#ac4c2c','steeple',true);
    house(c,r,-(level>=3?47:34),7,1,stone?'#934433':'#95532c',stone?'slate':'logs',stone,true);
    house(c,r,level>=3?40:29,6,1,stone?'#b24f35':'#ac772f','slate',stone);
    if(level<=3)pasture(c,28,17);
    if(level===3)granary(c,53,-2,18,'#524d47');
    if(level===4)awning(c,30,20,'#2b676c');
    if(level===5){
      awning(c,-45,20,'#b5362b');awning(c,-22,29,'#2a6860');
      awning(c,44,20,'#38678a');awning(c,21,29,'#bd4124');
    }
  }
  well(c);
  return hamlets[key]={full:a,medium:reduced(a,252,192),small:reduced(a,100,76)};
}
function hamlet(f,id){
  const level=tierOf(f),key=level===1?id%3:level+1;
  return hamlets[key]||bakeHamlet(key,level);
}
function farmEstate(level){
  if(farmBuildings[level])return farmBuildings[level];
  const {a,c}=layer(164,96,82,60,2.5),r=dice(level*113);
  if(level<4)pasture(c,-54,2);
  if(level<4)garden(c,0,21);
  if(level===2)house(c,r,49,5,.83,'#bd833a','logs');
  if(level>=3)granary(c,54,0,level>=4?28:17,level===5?'#334b56':'#9e4627');
  if(level>=4){
    house(c,r,-52,0,.94,'#a3432b','slate',true,true);
    house(c,r,35,17,.82,'#555f65','slate');
    pasture(c,-43,11);
  }
  if(level===5){
    granary(c,-59,-2,33,'#354b56');
    house(c,r,-28,18,.94,'#ac442c','slate',true,true);
    awning(c,5,28,'#32646a');
  }
  return farmBuildings[level]={full:a,small:reduced(a,98,58)};
}
function drawEstate(c,f,x,y,zoom){
  const level=tierOf(f);
  if(level>1&&!f.village){
    const art=farmEstate(level);
    c.drawImage(zoom<.68?art.small:art.full,x-82,y-60,164,96);
  }
}
function festival(c,x,y,village){
  if(!garlands){
    const flags=layer(144,56,72,32,2),fruit=layer(144,66,72,31,2);
    const r=dice(16337);
    for(const s of [-1,1]){
      for(const i of [14,60])line(flags.c,s*i,20-i*.3,s*i,-11-i*.3,'#55351d',1.8);
      for(let i=0;i<9;i++){
        const x=14+i*5,y=-11-x*.3+Math.sin(i*.35)*6;
        const nx=x+5,ny=-11-nx*.3+Math.sin((i+1)*.35)*6;
        poly(flags.c,[[s*x,y],[s*nx,ny],[s*(x+3),y+8]],['#d83e31','#ffe4a2','#359993'][i%3],'#613726',.6);
      }
      for(let i=0;i<60;i++){
        const x=12+r()*52,y=33-x*.43-r()*5;
        oval(fruit.c,s*x,y,2.2,2.9,i%2?'#597631':'#69912a');
        oval(fruit.c,s*x,y-1,1,1,i%3?'#ffce47':'#f55723');
      }
    }
    garlands=flags.a;orchard=fruit.a;
  }
  c.drawImage(orchard,x-72,y-31,144,66);
  if(village)c.drawImage(garlands,x-72,y-32,144,56);
}

function bakeRuins(){
  const r=dice(2241),field=layer(200,106,100,53,2),farm=layer(104,88,52,69,2);
  const c=field.c;
  poly(c,[[0,-45],[90,0],[0,45],[-90,0]],'#695439','#453427',2);
  c.save();c.transform(1,.5,-1,.5,0,-43);
  for(let x=1;x<83;x+=43)for(let y=1;y<83;y+=43){
    c.fillStyle='#483933';c.fillRect(x,y,40,40);
    for(let i=0;i<40;i+=4){
      line(c,x+i,y,x+i,y+39,'#342c28',2.8);
      for(let j=0;j<39;j+=3)line(c,x+i,y+j,x+i-1,y+j-1,r()<.4?'#967b5c':'#604f41',1.3);
    }
  }
  c.restore();
  for(let i=0;i<85;i++){
    const x=(r()-.5)*126,y=(r()-.5)*(74-Math.abs(x));
    oval(c,x,y,3+r()*9,1+r()*4,i%5?'#211d1c88':'#beb1a265');
    if(i%4===0)line(c,x,y,x-3,y-1,'#f1773c',.9);
  }
  for(const sign of [-1,1])for(let n=0;n<=9;n++){
    const x=n*sign*9,y=43-n*4.5;
    if(n===4||n===7)continue;
    const h=r()*5+3;
    line(c,x,y,x,y-h,'#2a221c',2.8);
    line(c,x-.6,y-1,x-.6,y-h,'#997453',.8);
    line(c,x,y-3,x+sign*9,y-(n%3?7.5:1),'#39271f',2);
  }
  const m=farm.c;
  oval(m,0,0,40,8,'#211a1980');
  m.save();m.translate(10,4);
  cottage(m,{stone:'#8d735a',wood:'#4c362a',roof:'#503c32',style:'slate'},r,true);m.restore();
  poly(m,[[-30,0],[-27,-32],[-22,-31],[-20,-23],[-16,-27],[-9,-25],[-4,0],[-15,4]],'#55483e','#241917',1.5);
  poly(m,[[-30,0],[-27,-32],[-22,-31],[-19,-14],[-18,3]],'#98816c',null);
  for(let i=0;i<35;i++){
    const x=r()*14-25,y=r()*23-24;
    line(m,x,y,x+3,y,'#31262266',1);
  }
  for(const s of [-1,1])line(m,-17,-20,-17+s*13,-6,'#2e211d',2.8);
  line(m,-17,-20,-11,-26,'#2e211d',2.8);
  oval(m,-17,-20,3,3,'#1a1615');oval(m,-18,-21,1.7,1.7,'#b28a60');
  for(let n=0;n<22;n++){
    const x=r()*70-35,y=r()*11-4;
    line(m,x,y,x+7,y+r()*4-2,'#362822',2.8);
    line(m,x,y-1,x+7,y-1,r()<.16?'#ff9544':'#b59d82',.7);
  }
  const small=layer(100,66,50,38,1);
  small.c.drawImage(field.a,-50,-26.5,100,53);
  small.c.drawImage(farm.a,-26,-34.5,52,44);
  // One fading stamp of woodsmoke, independent of the combat fire system.
  const plume=layer(68,82,16,80,2);
  for(let i=0;i<28;i++){
    const t=i/28,x=30*t+7*r()-4,y=-63*t-6,w=t*11+5;
    oval(plume.c,x,y,w,w*.85,i%3?'#2d262327':'#cab69938');
  }
  smoke=plume.a;
  return ashes={field:field.a,farm:farm.a,small:small.a};
}
function damagedSquare(){
  const r=dice(8670);
  const square=layer(144,104,72,67,2);
  square.c.drawImage((hamlets[2]||bakeHamlet(2,1)).full,-84,-86,168,128);
  square.c.globalCompositeOperation='source-atop';
  square.c.fillStyle='#291e1aac';square.c.fillRect(-72,-67,144,104);
  square.c.globalCompositeOperation='source-over';
  for(let i=0;i<70;i++){
    const x=(r()-.5)*90,y=25-Math.abs(x)*.24-r()*5;
    line(square.c,x,y,x+r()*8-4,y-2,r()<.1?'#e67b44':'#3c2e24',1.5);
  }
  return blackened=square.a;
}

// Bake individual additions, never an atlas of every possible upgrade pair.
// Their footprints leave the mill and the square's central well unobscured.
const lots={
  fields:[-112,-10,224,66],market:[-74,-12,66,46],watch:[-74,-68,52,88],
  hall:[8,-40,76,80],palisade:[-92,-24,184,66]
};
function improvement(kind){
  if(additions.has(kind))return additions.get(kind);
  const [left,top,w,h]=lots[kind];
  const {a,c}=layer(w,h,-left,-top,2),r=dice(563);
  const team={sigil:'lion',color:'#bd3d2c'};
  const prop=(type,x,y,scale)=>{
    const cell=ornaments.get(team,type),h=cell.height/3;
    c.drawImage(cell,x-32*scale,y-(h-18)*scale,64*scale,h*scale);
  };
  if(kind==='fields'){
    for(const s of [-1,1]){
      poly(c,[[s*92,-2],[s*108,6],[s*30,45],[s*14,37]],'#815334','#4e4021',1.2);
      for(let j=0;j<5;j++)for(let i=0;i<40;i++){
        const x=s*(91+j*3-i*1.9),y=j*1.5+i*.95;
        line(c,x,y,x-1.5,y-4,r()<.55?'#d3a440':'#ad6726',2);
        line(c,x-1,y-2,x-2,y-4.5,r()<.48?'#ffde86':'#e5c15a',1);
      }
    }
    prop('crates',4,37,.85);
  }else if(kind==='market'){
    prop('market',-32,23,1.27);
    prop('crates',-56,15,.65);
    for(const x of [-20,-45]){
      oval(c,x,26,4,2,'#4a3521');oval(c,x,23,3.5,4,'#a06d38');
      oval(c,x,20,3.8,1.7,'#f1bb3d');line(c,x-3,24,x+3,24,'#563726',1.3);
    }
  }else if(kind==='watch'){
    prop('fort_watchtower',-48,3,1.17);
    line(c,-48,-34,-48,-63,'#513429',2);
    poly(c,[[-48,-63],[-31,-60],[-35,-56],[-30,-50],[-48,-53]],'#e7ac41','#5d3827',1);
    oval(c,-43,-57,2.8,2.8,'#6e3820');oval(c,-43,-57,1.2,1.2,'#ffeb99');
  }else if(kind==='hall'){
    prop('hall',37,24,1.22);
    prop('target',64,12,.78);
    for(const dx of [26,32,38]){
      poly(c,[[dx-3,13],[dx+3,13],[dx+2,20],[dx,22],[dx-2,20]],'#a03425','#ecb663',.9);
      line(c,dx,14,dx,19,'#f8da93',.8);
    }
  }else if(kind==='palisade'){
    for(const s of [-1,1]){
      for(let i=0;i<23;i++){
        const x=s*(12+i*3.3),y=45-Math.abs(x)*.5,h=(i%11?12:18)+r()*2;
        poly(c,[[x-2,y],[x-2,y-h],[x,y-h-3],[x+2,y-h],[x+2,y]],i%3?'#975b33':'#75422c','#402d22',.9);
        line(c,x-1,y-1,x-1,y-h,'#d5a16b',.85);
        line(c,x-1,y-h,x,y-h-3,'#ffdc90',1.2);
      }
      for(const h of [3,9])line(c,s*12,39-h,s*86,2-h,'#4b3124',1.8);
    }
    poly(c,[[-16,26],[0,20],[16,26],[11,29],[-11,29]],'#743c23','#412719',1);
    line(c,-15,26,0,20,'#edbb70',1.2);
  }
  const art={full:a,small:reduced(a,w/2,h/2),left,top,w,h};
  additions.set(kind,art);
  return art;
}

function decorate(c,f,x,y,zoom,village,burnt){
  if(burnt)return;
  if(f.prosperous)festival(c,x,y,village);
  if(!f.upgrades?.length)return;
  // A village owns one set of public buildings. Only the additional planted
  // rows are repeated on the three farms that surround its central square.
  for(const kind of f.upgrades){
    if(kind==='fields'&&village)continue;
    if(kind!=='fields'&&f.village&&!village)continue;
    if(!Object.hasOwn(lots,kind))continue;
    const art=improvement(kind);
    c.drawImage(zoom<.7?art.small:art.full,x+art.left,y+art.top,art.w,art.h);
  }
}

function colorFor(g,side){
  if(side==null)return '#f2cf75';
  const team=g.teams.find(t=>t.alliance===side);
  return team?.teamColor||team?.color||'#f2cf75';
}

// Never infer missing status from the underlying simulation. A village
// shares upgrades and raid state across its three sites, even online.
function villageInfo(g,site){
  let info;
  for(const farm of site.farms){
    info=farmView(g,farm,g.playerTeam??0);
    if(!info.unseen)break;
  }
  return info;
}
function markerColor(g,f){
  if(f.unseen)return '#b3b7a9';
  if(f.contested||f.capture||f.recoveryUntil>g.time)return '#ff715d';
  if(g.supplyOverlay){
    if(f.ownerAlliance==null)return '#b3b7a9';
    if(f.ownerAlliance===g.teams[g.playerTeam??0].alliance){
      if(f.cut||f.excess)return '#ffab4d';
      return f.cutAt!=null?'#ffe866':'#7deda2';
    }
  }
  return colorFor(g,f.ownerAlliance);
}
function outputLabel(g,f){
  if(f.unseen)return '?';
  if(f.recoveryUntil>g.time)return (f.recoveryBoosted?'2× · ':'')+'Recovering '+Math.ceil(f.recoveryUntil-g.time)+'s';
  if(f.capture)return 'Raid '+Math.floor(f.capture*100)+'%';
  if(f.contested)return 'Contested';
  if(f.ownerAlliance==null||f.ownerAlliance!==g.teams[g.playerTeam??0].alliance)return '';
  if(f.cut&&f.excess)return 'Cut + excess';
  const rate='+'+(Math.round(f.yieldRate*100)/100)+'/min';
  if(f.excess)return 'Excess '+rate;
  if(f.cut)return 'Cut '+rate;
  if(f.cutAt!=null)return 'Cut in '+Math.max(0,Math.ceil(f.cutAt+SUPPLY_GRACE_SECONDS-g.time))+'s';
  return rate;
}

// One line per district. Only the filtered castle list is eligible, so a
// farm cannot identify an unseen keep. Cull lines by their bounding boxes.
function supplyLinks(c,g,castles,scale,ox,oy,width,bounds){
  const team=g.playerTeam??0,side=g.teams[team].alliance,known=new Map();
  for(const castle of castles)known.set(castle.id,castle);
  function link(point,f){
    if(f.unseen||f.ownerAlliance!=null&&f.ownerAlliance!==side)return;
    const castle=known.get(f.castleId);
    if(!castle||Boolean(castle.ruined)!==(f.ownerAlliance==null))return;
    const a=(point.x-point.y)*HW*scale+ox,b=(point.x+point.y)*HH*scale+oy;
    const x=(castle.x-castle.y)*HW*scale+ox,y=(castle.x+castle.y)*HH*scale+oy;
    if(bounds&&(Math.max(a,x)<bounds.left||Math.min(a,x)>bounds.right||
      Math.max(b,y)<bounds.top||Math.min(b,y)>bounds.bottom))return;
    if(bounds)line(c,a,b,x,y,'#14231e',width*2.5);
    line(c,a,b,x,y,markerColor(g,f),width);
  }
  c.save();c.globalAlpha=.78;
  for(const v of farmVillages(g))link(v,villageInfo(g,v));
  for(const f of g.farms)if(!f.village)link(f,farmView(g,f,team));
  c.restore();
}

function smokeStamp(c,g,x,y,f){
  const remaining=(f.recoveryUntil-g.time)*(f.recoveryBoosted?2:1);
  if(remaining<=RECOVERY_SECONDS-18)return;
  c.save();c.globalAlpha=Math.min(1,(remaining-RECOVERY_SECONDS+18)/18);
  c.drawImage(smoke,x-16,y-80,68,82);c.restore();
}

// One shared timber frame for rebuilding sites. Double speed halves the time
// left, not the amount of work left, so the picture does not jump forward.
let framing;
function reconstruction(c,x,y,progress){
  if(progress<.3)return;
  if(!framing){
    const frame=layer(88,62,44,46,2);
    const timber=(x,y,a,b)=>{
      line(frame.c,x,y,a,b,'#462f21',3);line(frame.c,x-.3,y-.6,a-.3,b-.6,'#e1b273',1.45);
    };
    for(const s of [-1,1]){
      const a=s*38;
      for(const t of [1,.5,0])timber(a*t,12-19*t,a*t,-21-19*t);
      for(const h of [0,15,29])timber(0,11-h,a,-8-h);
      timber(0,8,a,-31);timber(0,-18,a,-9);
    }
    framing=frame.a;
  }
  c.save();c.globalAlpha=Math.min(1,5*(progress-.3));
  c.drawImage(framing,x-44,y-46,88,62);c.restore();
}
const rebuildProgress=(g,f)=>1-Math.min(1,(f.recoveryUntil-g.time)*(f.recoveryBoosted?2:1)/RECOVERY_SECONDS);
function recoveryBar(c,g,f,x,y,w){
  c.fillStyle='#2c211b';c.fillRect(x,y,w,3);
  c.fillStyle=f.recoveryBoosted?'#ffe079':'#a1d3ae';c.fillRect(x,y,w*rebuildProgress(g,f),3);
}
function rankLabel(g,info){
  if(info.unseen)return '';
  const manage=info.ownerTeam===(g.playerTeam??0)&&tierOf(info)<5;
  return (info.prosperous?'★ ':'')+'Lv '+tierOf(info)+(manage?' ↑ ':'  ');
}
function smallMark(c,x,y,size,color,village){
  c.fillStyle='#18231e';c.fillRect(x-size*1.3,y-size,size*2.6,size*2);
  c.fillStyle=color;c.fillRect(x-size,y-size*.7,size*2,1.4*size);
  if(village){
    c.fillStyle='#fff2b5';c.fillRect(x-size*.35,y-size*1.65,size*.7,size*1.8);
  }
}

// Paint roads before the crops and the square after them. Otherwise a
// high roof can be clipped by the nearest field on the upper approach.
function approach(c,v,bounds,site){
  const x=(site.x-site.y)*HW,y=(site.x+site.y)*HH;
  if(x<bounds.left-188||x>bounds.right+188||y<bounds.top-100||y>bounds.bottom+100)return;
  for(const f of site.farms){
    const fx=(f.x-f.y)*HW,fy=(f.x+f.y)*HH;
    if(v.zoom>=.54)line(c,x,y,fx,fy,'#5343289c',10);
    line(c,x,y,fx,fy,'#bba16d',7.5);
    if(v.zoom>=.84)line(c,x,y,fx,fy,'#91794e',2);
  }
}
// Offsets are in world pixels. The nameplates themselves stay screen sized.
export function villagePlateOffset(site,info,burnt){
  const near=site.farms[0],dx=(near.x-near.y)-(site.x-site.y),dy=(near.x+near.y)-(site.x+site.y);
  return {x:-Math.sign(dx)*32,y:dy>0?55:!burnt&&tierOf(info)>=4?-96:-73};
}
export function farmHasLabel(g,f,zoom,low){
  return !f.village&&zoom>=.62&&(!low||zoom>=.84)&&
    (zoom>=.83||f.capture||f.contested||f.recoveryUntil>g.time||g.supplyOverlay);
}
function villageGround(c,g,v,bounds,site,items){
  const x=(site.x-site.y)*HW,y=(site.x+site.y)*HH;
  if(x<bounds.left-112||x>bounds.right+112||y<bounds.top-88||y>bounds.bottom+120)return;
  const info=villageInfo(g,site),color=markerColor(g,info),burnt=info.recoveryUntil>g.time;
  if(v.zoom<.21){
    smallMark(c,x,y,4/v.zoom,color,true);
    return;
  }
  if(burnt){
    if(!ashes)bakeRuins();
    c.drawImage(blackened||damagedSquare(),x-72,y-67,144,104);
    if(v.zoom>=.68){
      smokeStamp(c,g,x-6,y-36,info);
      reconstruction(c,x,y,rebuildProgress(g,info));
    }
  }else{
    const sprites=hamlet(info,site.id);
    c.drawImage(v.zoom<.68?sprites.small:v.zoom<1.4?sprites.medium:sprites.full,x-84,y-86,168,128);
  }
  decorate(c,info,x,y,v.zoom,true,burnt);
  if(v.zoom<.68){
    smallMark(c,x,y-51,3.3/v.zoom,color,true);
    return;
  }
  // Anchor the name away from the nearest field, after crops are in place.
  const offset=villagePlateOffset(site,info,burnt);
  items.push({kind:22,depth:y+6,x:x+offset.x,y:y+offset.y,site,info,color});
}
function villageLabel(c,g,item,zoom){
  const {site,info,color,x,y}=item;
  c.save();c.translate(x,y);c.scale(1/zoom,1/zoom);
  const status=outputLabel(g,info),short=zoom<.9||status.length>12;
  const burnt=info.recoveryUntil>g.time;
  const caption=burnt?status:rankLabel(g,info)+(!status||info.unseen?site.name:short?status:site.name+'  '+status);
  const w=burnt?128:!status||short?116:164;
  c.fillStyle='#142526ed';c.fillRect(-w/2,-9,w,19);
  c.textAlign='center';c.font='bold 11px Segoe UI';c.fillStyle='#ffebaa';
  c.fillText(caption,0,4,w-7);
  c.fillStyle=color;c.fillRect(-w/2,9,w,3);
  if(burnt)recoveryBar(c,g,info,-w/2,12,w);
  if(info.capture){
    c.fillStyle='#2f221b';c.fillRect(-w/2,12,w,4);
    c.fillStyle=colorFor(g,info.claimant);c.fillRect(-w/2,12,w*info.capture,4);
  }
  c.restore();
}

// One feathered verge per crop colour, reused at every zoom. Its irregular
// grass and earth extend past the straight fences into the surrounding soil.
const verges=[];
function verge(index){
  if(verges[index])return verges[index];
  const {a,c}=layer(252,132,126,66,1.5),r=dice(329+index);
  c.scale(1,.5);
  const grass=c.createRadialGradient(0,0,48,0,0,123);
  grass.addColorStop(0,'#897343');
  grass.addColorStop(.4,['#918343ed','#898448ed','#967447ed'][index]);
  grass.addColorStop(.68,'#89824d95');grass.addColorStop(1,'#79774600');
  c.fillStyle=grass;c.fillRect(-126,-126,252,252);
  for(let i=0;i<490;i++){
    const theta=r()*Math.PI*2,dist=60+r()*54,x=dist*Math.cos(theta),y=dist*Math.sin(theta);
    oval(c,x,y,1+r()*4,1+r()*2,i%3?'#48552c59':'#e7c47961');
    if(i%4===0)line(c,x,y,x+1,y-4,'#c5b9728a',.8);
  }
  return verges[index]=a;
}
export function farmGround(c,g,v,bounds,items,low=false,castles=[]){
  const tiny=v.zoom<.21,compact=v.zoom<.62||low&&v.zoom<.84;
  if(g.supplyOverlay)supplyLinks(c,g,castles,1,0,0,1.6/v.zoom,bounds);
  const villages=farmVillages(g);
  if(!tiny)for(const site of villages)approach(c,v,bounds,site);
  for(const f of g.farms||[]){
    if(tiny&&f.village)continue;
    const x=(f.x-f.y)*HW,y=(f.x+f.y)*HH;
    if(x<bounds.left-112||x>bounds.right+112||y<bounds.top-56||y>bounds.bottom+100)continue;
    const info=farmView(g,f,g.playerTeam??0),color=markerColor(g,info);
    if(tiny){
      smallMark(c,x,y,2.7/v.zoom,color,false);
      continue;
    }
    c.drawImage(verge(f.id%3),x-126,y-66,252,132);
    const burnt=info.recoveryUntil>g.time;
    const sprites=burnt?ashes||bakeRuins():patches[f.id%3]||bake(f.id%3);
    if(compact){
      c.drawImage(sprites.small,x-100,y-76,200,132);
      if(!burnt)drawEstate(c,info,x,y,v.zoom);
      decorate(c,info,x,y,v.zoom,false,burnt);
      smallMark(c,x+22,y-42,3.3/v.zoom,color,false);
      if(info.capture){
        c.fillStyle='#201e16';c.fillRect(x-34,y+7,68,3/v.zoom);
        c.fillStyle=colorFor(g,info.claimant);c.fillRect(x-34,y+7,68*info.capture,3/v.zoom);
      }
      continue;
    }
    const art=!burnt&&v.zoom<1.4?sprites.medium:sprites;
    c.drawImage(art.field,x-100,y-53,200,106);
    if(!burnt&&(info.contested||info.capture||g.supplyOverlay||!low&&v.zoom>=.86)){
      c.save();c.beginPath();c.ellipse(x,y,HW*Math.SQRT2*f.radius,HH*Math.SQRT2*f.radius,0,0,Math.PI*2);
      c.lineWidth=1.4/v.zoom;c.strokeStyle=color;c.globalAlpha=(info.contested||info.capture) ? .95 : .56;
      c.setLineDash([6/v.zoom,4/v.zoom]);c.stroke();c.restore();
    }
    items.push({kind:22,depth:y+3,x,y,info,art,color,burnt});
  }
  for(const site of villages)villageGround(c,g,v,bounds,site,items);
}

export function farmMill(c,g,item,zoom,low){
  if(item.site)return villageLabel(c,g,item,zoom);
  const {art,info,color,x,y,burnt}=item;
  c.save();c.translate(x,y);
  if(!burnt)drawEstate(c,info,0,0,zoom);
  c.drawImage(art.farm,-52,-69,104,88);
  if(burnt){
    if(!low)smokeStamp(c,g,-14,-18,info);
    if(!info.village)reconstruction(c,0,0,rebuildProgress(g,info));
  }else{
    c.save();c.translate(-19,-31);c.scale(.89,1);
    c.rotate(g.time*.48+info.id);c.drawImage(art.sail,-23,-23,46,46);c.restore();
  }
  decorate(c,info,0,0,zoom,false,burnt);
  line(c,20,-29,20,-58,'#453021',2.2);line(c,19.5,-32,19.5,-58,'#efcd81',.8);
  poly(c,[[20,-57],[41,-54],[36,-50],[41,-45],[20,-48]],colorFor(g,info.ownerAlliance),'#422719',1.2);
  // Keep the original house pennant even when a raid interrupts production.
  // A village has one label for the combined output, never three copies.
  if(farmHasLabel(g,info,zoom,low)){
    const scale=1/zoom;
    c.translate(0,-62);c.scale(scale,scale);
    const status=outputLabel(g,info);
    const caption=burnt?status:rankLabel(g,info)+(status.length>8||info.capture?status:'FARM  '+status);
    const w=caption.length>17?116:100;
    c.fillStyle='#142526ed';c.fillRect(-w/2,-16,w,17);
    c.textAlign='center';c.font='bold 10px Segoe UI';c.fillStyle='#fff0ba';
    c.fillText(caption,0,-5,w-6);
    c.fillStyle=color;c.fillRect(-w/2,0,w,1.7);
    if(burnt)recoveryBar(c,g,info,-w/2,2,w);
    if(info.capture){
      c.fillStyle='#2f221b';c.fillRect(-36,1,72,4);
      c.fillStyle=colorFor(g,info.claimant);c.fillRect(-36,1,72*info.capture,4);
    }
  }
  c.restore();
}

export function farmMap(c,g,scale,ox,oy,castles=[]){
  const compact=scale*HW<1.18;
  const team=g.playerTeam??0;
  if(g.supplyOverlay)supplyLinks(c,g,castles,scale,ox,oy,1,null);
  for(const v of farmVillages(g)){
    const color=markerColor(g,villageInfo(g,v));
    smallMark(c,(v.x-v.y)*HW*scale+ox,(v.x+v.y)*HH*scale+oy,compact?2:2.9,color,true);
  }
  for(const f of g.farms||[]){
    if(compact&&f.village)continue;
    const info=farmView(g,f,team);
    const x=(f.x-f.y)*HW*scale+ox,y=(f.x+f.y)*HH*scale+oy;
    if(compact||f.village)smallMark(c,x,y,1.35,markerColor(g,info),false);
    else{
      poly(c,[[x,y-3],[x+2.7,y-1],[x+2.7,y+2.5],[x-2.7,y+2.5],[x-2.7,y-1]],markerColor(g,info),'#15211e',1);
      line(c,x,y+2.4,x,y,'#4f3826',1.3);
    }
  }
}
