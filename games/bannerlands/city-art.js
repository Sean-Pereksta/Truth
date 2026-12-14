// A small, procedurally painted sprite atlas. Buildings are in the same
// isometric projection as the map. Baked cells are shared across the realm.
const TAU=Math.PI*2;
const ink='#302321',gold='#edc67b',timber='#94613d';
const styles={
  // stone, slate, timber, roof silhouette, favourite civic plot
  wolf:['#858481','#475765','#926241','snow','hall'],
  lion:['#dba662','#ae3131','#81432a','steeple','monument'],
  dragon:['#635960','#852e2d','#4c3942','spike','forge'],
  stag:['#948b79','#564f45','#865539','battlement','watch'],
  rose:['#d8c6a5','#417158','#925837','dome','garden'],
  sun:['#dfae68','#ca8531','#aa5835','dome','market'],
  kraken:['#787975','#354852','#966241','prows','quay'],
  falcon:['#dad8ce','#7678a2','#706353','steeple','watch'],
  flayed:['#7f7476','#683740','#67433f','spike','watch'],
  bridge:['#a8a49a','#555e79','#926041','slate','crossing'],
  bear:['#908271','#536146','#814d31','logs','hall'],
  fish:['#be9377','#4c6593','#955133','slate','waterwheel'],
  frog:['#9d8b67','#b99a4b','#987043','stilt','quay'],
  beacon:['#d5c8b3','#746286','#99693c','steeple','beacon'],
  huntsman:['#a68069','#846b4d','#744428','logs','target'],
  bone:['#a59982','#b1a48c','#72533b','snow','tent']
};
export function cityStyle(team){
  const [stone,roof,wood,style,plot]=styles[team.sigil]||styles.wolf;
  return {stone,roof,wood,style,plot,cloth:team.color||roof};
}
export function dice(seed){
  let n=(seed|0)^0x76697a;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
function shade(hex,scale){
  const n=parseInt(hex.slice(1),16),f=v=>Math.min(255,Math.round(v*scale));
  return 'rgb('+f(n>>16)+','+f(n>>8&255)+','+f(n&255)+')';
}
export function line(c,x,y,u,v,color,w=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
export function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fillStyle=color;c.fill();
}
export function poly(c,points,fill,stroke=ink,w=.55){
  c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.closePath();
  c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke();}
}
function ramp(c,x,y,dx,dy,...colors){
  const grad=c.createLinearGradient(x,y,x+dx,y+dy);
  colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));
  return grad;
}
export function glow(c,x,y,r,color){
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);glow.addColorStop(1,'rgba(255,143,24,0)');
  oval(c,x,y,r,r,glow);
}
function place(c,x,y,fn,s=1,mirror=false){
  c.save();c.translate(x,y);c.scale(mirror?-s:s,s);fn();c.restore();
}
// One plane seen from the southeast. Mortar and timber slats are painted
// in elevation so that joints stay parallel over adjacent wall sections.
function face(c,x,y,dir,fn){
  c.save();c.transform(dir,.5,0,1,x,y);fn();c.restore();
}
function masonry(c,w,h,color,light,r){
  c.fillStyle=shade(color,.40*light);c.fillRect(0,-h,w,h);
  const rows=Math.ceil(h/3.2),size=h/rows;
  for(let j=0;j<rows;j++){
    let x=0;
    while(x<w){
      const sw=Math.min(w-x,4+r()*3-(j%2&&x===0?2.5:0)),y=-h+j*size;
      c.fillStyle=shade(color,(.8+r()*.37)*(1-j/rows*.33)*light);
      c.fillRect(x+.15,y+.15,Math.max(.1,sw-.26),size-.28);
      line(c,x+.35,y+.18,x+sw-.25,y+.18,'rgba(255,233,187,.5)',.33);
      if(sw>3&&r()<.33)line(c,x+.8,y+1.3,x+sw*.68,y+1,'rgba(58,40,34,.24)',.27);
      x+=sw;
    }
  }
  c.fillStyle=ramp(c,0,-h,0,h,'rgba(33,20,24,.28)','rgba(70,54,36,0)','rgba(24,18,21,.37)');c.fillRect(0,-h,w,h);
}
function box(c,w,d,h,color,r,wood=false){
  for(const dir of [1,-1]){
    const length=dir===1?w:d;
    face(c,dir===1?-w:d,-length*.5,dir,()=>{
      const light=dir===1?1:.69;
      if(wood){
        c.fillStyle=shade(color,.5);c.fillRect(0,-h,length,h);
        for(let x=0;x<length;x+=2){
          c.fillStyle=shade(color,light*(.79+r()*.48));c.fillRect(x,-h,Math.min(length-x,1.75),h);
        }
        for(const y of [-1,-h+1])line(c,0,y,length,y,shade(color,.58),1.3);
        line(c,0,-h,length,0,shade(color,light*1.35),1.2);
      }else masonry(c,length,h,color,light,r);
      c.strokeStyle='#302526';c.lineWidth=.5;c.strokeRect(0,-h,length,h);
    });
  }
  poly(c,[[-w,-w/2-h],[d-w,-(d+w)/2-h],[d,-d/2-h],[0,-h]],shade(color,1.24));
}
function door(c,x,y,w,h,lit=false){
  c.beginPath();c.moveTo(x-w/2,y);c.lineTo(x-w/2,y-h+w/2);c.arc(x,y-h+w/2,w/2,Math.PI,TAU);c.lineTo(x+w/2,y);
  c.strokeStyle='#d1b48b';c.lineWidth=1.3;c.stroke();c.fillStyle=lit?'#f3b452':'#262125';c.fill();
  if(lit){line(c,x,y-h,x,y,'#573a29',.6);line(c,x-w/2,y-h*.56,x+w/2,y-h*.56,'#573a29',.6);}
}
function cloth(c,x,y,color){
  poly(c,[[x-3,y],[x+3,y],[x+3,y+8],[x,y+11],[x-3,y+8]],ramp(c,x-3,0,6,0,shade(color,.43),color,shade(color,.75)),gold,.45);
  poly(c,[[x,y+2],[x-1.5,y+4.7],[x,y+7],[x+1.5,y+4.7]],gold,null);
}
function roof(c,s,w,d,h,r){
  const high=s.style==='steeple'||s.style==='spike',snow=s.style==='snow';
  if(s.style==='dome'){
    oval(c,0,-w/2,w,w/2,'#48353a');
    const y=-w*.48;
    const dome=ramp(c,-w,0,w*2,0,shade(s.roof,.64),gold,s.roof,shade(s.roof,.45));
    c.beginPath();c.arc(0,y,w*.86,Math.PI,0);
    c.bezierCurveTo(w*.72,y+w*.49,-w*.72,y+w*.49,-w*.86,y);c.fillStyle=dome;c.fill();
    for(const i of [-3,-2,-1,0,1,2,3]){
      c.beginPath();c.moveTo(0,y-w*.86);c.quadraticCurveTo(i*w*.32,y-w*.64,i*w*.26,y+w*.31-Math.abs(i)*w*.07);
      c.strokeStyle='#fff1a3aa';c.lineWidth=.48;c.stroke();
    }
    oval(c,0,y+w*.16,w*.96,w*.28,shade(s.roof,.6));
    oval(c,0,y+w*.1,w*.96,w*.24,gold);
    for(let j=-3;j<=3;j++)line(c,j*w*.24,y+w*.15,j*w*.24,y+w*.4-Math.abs(j)*w*.05,shade(s.roof,.65),1.2);
    line(c,0,-w,0,-w*1.8,gold,1);oval(c,0,-w*1.8,1,1,gold);return;
  }
  h*=high?1.35:1;
  const e=w/2;
  poly(c,[[1,0],[-e,-e/2-h],[-w,-w/2]],shade(s.wood,1.1));
  for(let i=1;i<w;i+=2)line(c,-i,-i/2,-i,-i/2-h*(1-Math.abs(e-i)/e),shade(s.wood,.67),.75);
  line(c,-e,-e/2,-e,-e/2-h,s.wood,1.7);
  const a=[-e,-e/2-h],b=[d-e,-(d+e)/2-h];
  poly(c,[[0,0],a,b,[d,-d/2]],ramp(c,0,-h,0,0,shade(s.roof,1.21),s.roof,shade(s.roof,.42)));
  for(let j=0;j<h;j+=2.1){
    const x=-j/h*e,y=-j-e*.5*j/h;
    line(c,x,y,d+x,y-d/2,'rgba(17,9,20,.55)',.72);
    line(c,x,y-.48,d+x,y-d/2-.48,snow?'#d8e2e7':'rgba(255,220,170,.36)',snow?.88:.36);
    for(let k=1+r();k<d;k+=2.1+r())line(c,k+x,y-k/2,k+x-.8,y-k/2-1.8,'rgba(18,13,25,.34)',.42);
  }
  line(c,...a,...b,snow?'#fff6ea':gold,.82);line(c,0,0,...a,'#e7b777',.88);line(c,-w,-w/2,...a,'#be8050',.9);
  if(['prows','logs','snow','spike'].includes(s.style)){
    for(const [x,y]of [a,b]){
      line(c,x-2,y+3,x+2,y-3,s.wood,1.25);line(c,x+2,y+3,x-2,y-3,snow?'#e3dcc5':gold,1.1);
    }
  }
}
export function cottage(c,s,r,large=false,forge=false){
  const w=large?15:11,d=large?20:14,h=large?19:13,wood=['logs','stilt','prows','snow'].includes(s.style);
  if(s.style==='stilt'){
    for(const x of [-w+1,0,d-1])line(c,x,-Math.abs(x)/2,x,-6-Math.abs(x)/2,s.wood,1.6);
    c.translate(0,-4);
  }
  box(c,w,d,h,wood?s.wood:s.stone,r,wood);
  face(c,-w,-w/2,1,()=>{door(c,w/2,0,4,8);if(large)door(c,w/2,-10,3,5,true);});
  face(c,d,-d/2,-1,()=>{
    for(let i=0;i<d;i+=6){line(c,i,-h,i,0,'#422a25',1.25);door(c,i+2.9,-5,2.4,4.8,true);}
    if(large)for(let i=2;i<d;i+=5)door(c,i,-12,2.1,4,true);
    line(c,0,-h+1,d,-h+1,'#3b241d',2);
  });
  place(c,0,-h,()=>roof(c,s,w+1,d+1,large?11:8,r));
  if(s.style!=='dome'&&(forge||r()<.33))place(c,d-6,-h-d/2+1,()=>box(c,3,3,13,'#84644d',r));
  if(forge){door(c,-4,-1,6,6,true);glow(c,-4,-4,8,'#ff9827af');}
}
function crenells(c,w,d,h,s,r){
  place(c,0,-h,()=>{
    for(const sign of [1,-1]){
      const side=sign===1?w:d;
      for(let i=1;i<side;i+=6)place(c,-sign*(side-i),-(side-i)*.5,()=>box(c,sign===1?3:2,sign===1?2:3,3.7,s.stone,r));
    }
  });
}
function turret(c,s,r,w,h,style){
  const timber=style==='timber';
  box(c,w,w,h,timber?s.wood:s.stone,r,timber);
  for(const dir of [1,-1])face(c,-dir*w,-w/2,dir,()=>{
    if(h>25)door(c,w/2,-5,2,6);
    if(w>10)cloth(c,w/2,3-h,s.cloth);else line(c,w/2,3-h,w/2,8-h,ink,1.2);
  });
  place(c,0,2-h,()=>box(c,w+1.35,w+1.35,4,timber?s.wood:s.stone,r,timber));
  if(style==='steeple'||style==='timber'){
    place(c,0,-h-2,()=>roof(c,s,w+2,w+2,7,r));
  }else crenells(c,w+1,w+1,h+2,s,r);
}
function curtain(c,s,r,h,reinforced){
  const d=reinforced?10:8;
  c.translate(14.5-d/2,7.25+d/4);
  box(c,29,d,h,s.stone,r);
  face(c,-29,-14.5,1,()=>{
    for(const x of [6,21])door(c,x,-h+10,1.5,5);
    line(c,0,1-h,29,1-h,'#50443c',1.8);line(c,0,-h,29,-h,shade(s.stone,1.4),.95);
  });
  crenells(c,29,1,h,s,r);
  if(reinforced)place(c,-14,-4.8,()=>box(c,4,4,h-3,s.stone,r));
}
function palisade(c,h,s,r,reinforced){
  for(let i=-15;i<15;i+=2.6){
    const y=i*.5,top=y-h-r()*2;
    poly(c,[[i,y],[i+2.9,y+1.45],[i+2.9,top+1.45],[i+1.6,top-3],[i,top]],ramp(c,i,0,3,0,'#6b3723','#b3794b','#583421'));
    line(c,i+.6,top,i+.6,y-1,'#e9b57c',.38);
  }
  for(const y of [-4,-h+3]){
    line(c,-15,y-7.5,15,y+7.5,ink,2.4);line(c,-15,y-8,15,y+7,reinforced?'#88888c':'#ae7750',1.6);
    for(let i=-14;i<16;i+=5)oval(c,i,y+i*.5,.6,.6,'#f5d5a2');
  }
  if(reinforced)for(const x of [-10,10])place(c,x,2+x/2,()=>box(c,3,3,18,s.stone,r));
}
function gate(c,s,r,great,open){
  const h=great?28:23,w=great?8:7;
  face(c,-14,-7,1,()=>{
    c.fillStyle='#201d1a';c.fillRect(4,-h,21,h-18);
    if(!open){
      c.fillStyle='#513323';c.fillRect(5,-19,18,19);
      for(let x=6;x<=22;x+=2)line(c,x,-18,x,0,x===14?ink:'#9a693f',1);
      for(let y=-16;y<0;y+=6)line(c,5,y,23,y,'#332523',1.6);
    }else{
      for(let x=6;x<=22;x+=3)line(c,x,-20,x,-14,'#362d26',1.4);
    }
    c.beginPath();c.arc(14,-9,8,Math.PI,TAU);c.lineWidth=3;c.strokeStyle='#cab69b';c.stroke();
  });
  place(c,14,7-h+5,()=>box(c,28,8,6,s.stone,r));
  for(const dir of [-1,1])place(c,dir*13,dir*6.5+3,()=>turret(c,s,r,w,h+3,great?'steeple':'open'));
  cloth(c,0,-h+1,s.cloth);
}
function moat(c,r,open,bridge){
  poly(c,[[-29,0],[-1,-14.5],[29,0],[1,14.5]],'#463c2e');
  poly(c,[[-24,-2],[0,-14],[25,1],[1,12]],ramp(c,0,-10,0,22,'#1e3742','#325b62','#639993'),null);
  for(let i=0;i<19;i++){
    const x=r()*23-11,y=r()*10-5;
    line(c,x,y,x+1+r()*4,y,'#afc3ac88',.5);
  }
  for(const side of [-1,1]){
    const x=12*side;line(c,x-14,-x/2-7,x+14,-x/2+7,'#766142',2.8);
    line(c,x-14,-x/2-8,x+14,-x/2+6,'#cab182',.85);
  }
  if(bridge){
    const y=open?1:-1.5;
    for(let i=0;i<11;i++){
      const x=open?11-i*2.2:11,dy=-5+i*y;
      line(c,x-8,dy-4,x+8,dy+4,ink,3.7);
      line(c,x-8,dy-4,x+8,dy+4,i%2?'#a06b43':'#876042',2.7);
    }
    for(const dx of [-9,9])line(c,12+dx,-19+dx*.5,dx+(open?-10:10),(open?6:-21)+dx*.5,ink,1.2);
  }
}
function tent(c,s){
  oval(c,0,0,13,4,'#615036');poly(c,[[-13,0],[0,-18],[13,0],[0,5]],ramp(c,-13,0,26,0,'#805436','#fff2be','#86654e'));
  poly(c,[[-13,0],[0,-18],[-2,4]],'#f4e7b9',null);
  poly(c,[[0,-18],[7,2],[13,0]],'#866448',null);
  for(const sign of [-1,1]){
    for(let x=3;x<12;x+=3)line(c,0,-18,x*sign,4-x*.3,'#6c481c6b',.68);
    line(c,0,-18,sign*14,1,'#e7c48a',.68);line(c,sign*14,-1,sign*14,3,'#624120',1.4);
  }
  poly(c,[[-4,3],[0,-9],[3,4]],'#423325');line(c,0,-18,0,-23,timber,1);
  poly(c,[[0,-24],[8,-22],[0,-20]],s.cloth,gold,.3);
}
// This is a production sprite, so both the build card and the battlefield
// use the same painted frame. Leave the same lower margin as the regular
// structure atlas and keep the lodge low so it clears the stronghold gate.
export function spearCampFrame(){
  const image=document.createElement('canvas'),w=76,h=64,res=3;
  image.width=w*res;image.height=h*res;
  const c=image.getContext('2d'),r=dice(514);
  c.scale(res,res);c.translate(w/2,h-12);c.lineJoin=c.lineCap='round';
  oval(c,1,-2,36,13,'#221b21aa');
  oval(c,-1,-3,34,12,ramp(c,-25,-14,40,22,'#936e44','#b99265','#59412f'));
  for(let i=0;i<145;i++){
    const a=r()*TAU,d=Math.sqrt(r());
    oval(c,33*d*Math.cos(a)-1,11*d*Math.sin(a)-3,.35+r()*1.6,.3+r()*.5,i%2?'#60452e70':'#f4d8a16e');
  }
  // Rough pickets curve behind the lodge.
  for(let i=0;i<13;i++){
    const a=i*Math.PI/12,x=30*Math.cos(a),y=-4-11*Math.sin(a),top=y-9-r()*5;
    poly(c,[[x-2,y],[x-2,top],[x,top-3],[x+2,top],[x+2,y]],'#633f2c');
    line(c,x-1,y,x-1,top,'#c79358',1.2);
  }
  // Faceted hide panels with a russet border, seams and rawhide lacing.
  const crown=[-6,-40],hem=[[-31,-6],[-25,0],[-16,3],[-4,5],[7,2],[15,-2],[20,-8]];
  const skins=['#c98c55','#e4b37d','#ffe3b3','#e1b184','#ac7850','#926446'];
  for(let i=0;i<skins.length;i++){
    const a=hem[i],b=hem[i+1],hide=skins[i];
    const seam=([x,y],t)=>[x+(crown[0]-x)*t,y+(crown[1]-y)*t];
    poly(c,[crown,a,b],ramp(c,0,-36,0,39,shade(hide,1.12),hide,shade(hide,.52)));
    poly(c,[seam(a,.16),seam(b,.16),seam(b,.26),seam(a,.26)],shade('#ad4023',1.1-i*.09));
    line(c,...seam(a,.26),...seam(b,.26),gold,.8);
    for(let t=.33;t<.87;t+=.085){
      const [x,y]=seam(a,t);
      line(c,x-1,y,x+1,y-.8,'#412925',1.3);line(c,x-.8,y,x+.8,y-.8,'#ffecc2',.65);
    }
    line(c,...crown,...a,'#422c24',1.1);
    line(c,crown[0]+.4,crown[1],a[0]+.6,a[1],'#e3b77b',.55);
  }
  for(const dx of [-6,0,6]){
    const x=-6+dx,y=-46-(dx?0:2);
    line(c,-6,-37,x,y,'#533527',2.4);
    line(c,-6.5,-37,x-.5,y,'#bf8950',.8);
    oval(c,x,y,1.1,.6,'#deb278');
  }
  for(let i=0;i<4;i++)line(c,-8-i*.35,-40+i,-4+i*.35,-40+i,i%2?'#965832':'#f1be78',1);
  poly(c,[[-21,2],[-10,-21],[-2,5]],ramp(c,0,-19,0,24,'#100f15','#332022','#e58c3a'),ink,1.4);
  poly(c,[[-10,-21],[-22,1],[-26,-3]],'#f2ce97');
  poly(c,[[-10,-21],[-2,5],[3,0]],'#916143');
  for(let i=0;i<8;i++){
    line(c,-12-i*1.66,-18+i*2.25,-10-i*1.68,-17+i*2.25,'#815437',.5);
    line(c,-10+i*1.48,-19+i*2.58,-12+i*1.48,-18+i*2.58,'#f9d484',.55);
  }
  // A pale antler crest makes the dark doorway legible at map scale.
  for(const s of [-1,1]){
    line(c,-10,-20,-10+s*8,-25,'#583421',3.1);
    line(c,-10,-20,-10+s*8,-25,'#f6e6be',1.9);
    for(let i=0;i<2;i++)line(c,-10+s*(4+i*4),-22-i*3,-10+s*(5+i*4),-26-i*3,'#f6e6be',1.3);
  }
  poly(c,[[-14,-22],[-6,-22],[-9,-15],[-11,-15]],'#ffebbf');
  for(const x of [-12,-8])oval(c,x,-20,.9,1.2,ink);
  // The fan of tall wooden spears gives a distinct silhouette alongside
  // the slingers' Warband Camp. It is painted once, including the shadows.
  for(let i=4;i>=0;i--){
    const x=11+i*4,y=4-i*2,dx=(i-2)*3,height=39-Math.abs(i-2)*4;
    place(c,x,y,()=>{
      c.transform(1,0,-dx/height,1,0,0);
      line(c,0,0,0,-height,ink,2.6);
      line(c,-.3,0,-.3,-height,'#d29551',1.35);
      poly(c,[[-2.3,-height],[0,-height-8],[2.3,-height],[0,3-height]],'#ad743c',ink,.9);
      poly(c,[[-1.9,-height],[0,-height-7],[0,2-height]],'#ffdc90',null);
      for(let k=0;k<3;k++)line(c,-1,2-height+k,1,2-height+k,k%2?'#d04a26':'#ffb562',.9);
    });
  }
  for(const x of [8,30]){
    const y=10-x*.5;
    line(c,x,y,x,y-16,ink,4);line(c,x-.4,y,x-.4,y-16,'#b77945',2);
  }
  for(const y of [-4,3]){
    line(c,6,y,32,y-13,ink,3.8);line(c,6,y-.45,32,y-13.45,'#c58a54',1.6);
    for(const x of [8,30]){
      const j=y-(x-6)*.5;
      for(let k=-1;k<2;k++)line(c,x-1.7+k,j-1.7,x+1+k,j+1.3,'#f7dfa6',.66);
    }
  }
  glow(c,-2,1,10,'#fa772eb3');
  for(let i=0;i<12;i++)oval(c,-2+6*Math.cos(i*.52),3+3*Math.sin(i*.52),1.7,1.3,i%2?'#756253':'#433833');
  poly(c,[[-6,3],[-5,-3],[-3,0],[-2,-7],[0,-1],[2,-4],[1,3]],'#f16a24');
  poly(c,[[-4,3],[-2,-3],[0,3]],'#ffe77a',null);
  c.globalCompositeOperation='source-atop';
  for(let i=0;i<1200;i++){
    const x=r()*w-w/2,y=12-r()*h;
    c.fillStyle=i%2?'#ffe7a345':'#2617223b';
    c.fillRect(x,y,.3+r()*1.45,.35+r()*.6);
  }
  const scale=68/image.width;
  return {image,left:0,top:0,width:image.width,height:image.height,scale,drawWidth:68,drawHeight:image.height*scale,house:'bone'};
}
function market(c,s,r){
  for(const x of [-11,10])line(c,x,0,x,-15,timber,1.5);
  poly(c,[[-11,-5],[9,-5],[9,1],[-11,1]],'#976340');
  for(let j=0;j<13;j++)oval(c,-9+r()*16,-3-r()*3,1.1,1,['#e7af28','#bc412a','#78933a'][j%3]);
  for(let j=0;j<7;j++){
    const x=j*3.6-13,col=j%2?'#f5dbac':s.cloth;
    poly(c,[[x,-16],[x+3.7,-16],[x+4.5,-10],[x+1,-10]],col,'#5e3b26',.34);
    oval(c,x+2.75,-10,1.7,1.7,shade(col,.76));
  }
}
function garden(c,s,r){
  poly(c,[[-16,0],[0,-8],[16,0],[0,8]],'#628042','#d1b58e',1.3);
  for(let j=0;j<39;j++){
    const a=j*TAU/39,x=12*Math.cos(a),y=4*Math.sin(a);
    oval(c,x,y-2,3.1,2.7,r()<.3?'#657837':'#3d5329');
    oval(c,x,y-4,2.4,1.3,'#869643');
    oval(c,x,y-5,1,1,r()<.5?'#f2b258':s.style==='dome'?'#ed7288':'#f3d4cc');
  }
  for(let i=0;i<3;i++)oval(c,0,-4-i*3,3.6-i*.65,5,i===0?'#243e25':i===1?'#416228':'#698542');
}
function fountain(c,s,r,statue){
  for(let i=0;i<3;i++){
    oval(c,0,-i*1.35,14-i,6-i*.4,i===0?'#544a42':i===1?s.stone:'#e2cdb1');
  }
  if(statue){
    place(c,0,-2,()=>box(c,6,6,6,s.stone,r));
    poly(c,[[-4,-10],[0,-21],[4,-10]],'#a37936',gold);
    line(c,0,-18,5,-15,gold,1.8);line(c,5,-11,5,-23,gold,.95);
    oval(c,0,-22,2.2,2.6,gold);
  }else{
    oval(c,0,-3.5,10,3.7,'#598c96');
    for(const y of [-5,-12]){
      line(c,0,y,0,y-6,'#cbb896',2.7);oval(c,0,y-5,7+y*.25,2,'#ecdcbb');oval(c,0,y-6,6.5+y*.25,1.35,'#86b6b6');
      for(const dir of [-1,1])line(c,dir*(6.5+y*.25),y-6,dir*(7+y*.25),y+1,'#d1f2e8',1);
    }
  }
}
function yard(c,s,r,type){
  if(type==='target'){
    for(const x of [-7,6]){
      line(c,x,0,x,-9,s.wood,1.35);line(c,x+4,-2,x,-8,s.wood,1.1);
      for(let i=0;i<5;i++)oval(c,x,-9,4.4-i,5-i,['#633e29','#dfaa68','#fff1c7','#c53a29','#ffe7c8'][i]);
    }
  }else if(type==='paddock'){
    for(let j=-12;j<=12;j+=6)line(c,j,0,j,-8,s.wood,1.6);
    for(let y=-6;y<0;y+=3)line(c,-13,y,13,y,'#c3915e',1.35);
    place(c,10,3,()=>box(c,10,4,3,timber,r,true));line(c,1,-8,12,-3,'#6695a2',1.25);
    oval(c,-12,-3,5,4,'#b79247');oval(c,-13,-5,4.5,2.2,'#ead37f');
  }else if(type==='fire'){
    for(let i=0;i<10;i++)oval(c,6*Math.cos(i),2*Math.sin(i),1.8,1.8,r()<.4?'#8c8271':'#6a655d');
    line(c,-3,-2,3,0,'#bf4823',2);line(c,-3,0,3,-2,'#f28f23',2);
  }else{
    for(const [x,y]of [[-6,0],[3,2],[1,-4]])place(c,x,y,()=>box(c,6,6,6,s.wood,r,true));
  }
}
function dock(c,s,r,type){
  for(let i=-6;i<=6;i++)line(c,-13+i,-6-i/2,12+i,6-i/2,i%3?'#905c36':'#764934',1.65);
  for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
    const x=i*11+j*5,y=i*5.5-j*2.5;line(c,x,y+2,x,y-5,ink,2.6);oval(c,x,y-5,1.4,.9,gold);
  }
  if(type==='waterwheel'){
    oval(c,0,-8,10,10,s.wood);oval(c,0,-8,8,8,'#594233');
    for(let i=0;i<12;i++)line(c,0,-8,9*Math.cos(i*TAU/12),9*Math.sin(i*TAU/12)-8,gold,.85);
  }else if(type==='quay'){
    line(c,-5,-3,-5,-22,s.wood,1.5);poly(c,[[-5,-22],[6,-7],[-6,-9]],'#e7d5a5');
    poly(c,[[-13,-8],[5,-3],[1,1],[-10,-3]],s.wood);
  }else{
    for(const x of [-9,9])place(c,x,x*.5,()=>turret(c,s,r,5,12,'open'));
  }
}
export const deckHeights={
  palisade:12,reinforced_palisade:17,stone_wall:19,reinforced_wall:24,inner_wall:22,
  fort_watchtower:28,archer_tower:34,guard_tower:38,gatehouse:23,great_gatehouse:28,
  drawbridge:1,moat:0,barricade:6,inner_keep:41,guardhouse:22,signal_tower:44,repair_yard:14,storehouse:17
};
export function battlementLift(g,u){
  const b=u.onWall&&g.byId?.get(u.onWall);
  return b?(deckHeights[b.type]??(b.type==='tower'?28:0))*(b.progress??1):0;
}
function sprite(c,type,s,open,r){
  const h=deckHeights[type];
  if(type!=='moat'&&type!=='drawbridge'&&type!=='breach'){
    const wall=type.endsWith('_wall')||type.endsWith('palisade')||type.endsWith('gatehouse');
    if(wall){
      line(c,-15,-5,14,10,'#20141040',7);line(c,-15,-6,14,9,'#21130f50',3);
    }else{
      const x=h?16:14;
      const shadow=c.createRadialGradient(0,0,0,0,0,x*1.55);
      shadow.addColorStop(0,'#19141b9a');shadow.addColorStop(.64,'#19121466');shadow.addColorStop(1,'#23131900');
      c.save();c.scale(1,.48);oval(c,0,0,x*1.55,x*1.55,shadow);c.restore();
    }
  }
  switch(type){
    case 'stone_wall':case 'inner_wall':case 'reinforced_wall':curtain(c,s,r,h,type!=='stone_wall');break;
    case 'palisade':case 'barricade':case 'reinforced_palisade':palisade(c,h,s,r,type==='reinforced_palisade');break;
    case 'gatehouse':case 'great_gatehouse':gate(c,s,r,h===28,open);break;
    case 'moat':case 'drawbridge':moat(c,r,open,type==='drawbridge');break;
    case 'fort_watchtower':case 'archer_tower':case 'guard_tower':case 'signal_tower':
      place(c,0,5,()=>{
        box(c,16,16,8,s.stone,r);
        turret(c,s,r,14,h+3,type==='fort_watchtower'?'timber':'open');
      });
      if(type==='signal_tower')oval(c,0,-h-6,6,3,'#483430');
      if(type==='archer_tower')for(const x of [-9,9])line(c,x,-h-3,x,-h-10,'#735031',1.2);
      break;
    case 'inner_keep':
      for(const x of [-12,12])place(c,x,-3,()=>turret(c,s,r,7,h-4,'steeple'));
      turret(c,s,r,13,h-2,'open');break;
    case 'guardhouse':turret(c,s,r,15,h-2,'open');break;
    case 'repair_yard':case 'forge':cottage(c,s,r,false,true);break;
    case 'storehouse':case 'hall':case 'house':
      cottage(c,s,r,type!=='house');break;
    case 'watch':case 'beacon':turret(c,s,r,9,26,type==='watch'?'steeple':'open');break;
    case 'picket':
      palisade(c,5,s,r,false);break;
    case 'tent':tent(c,s);break;
    case 'garden':garden(c,s,r);break;
    case 'market':market(c,s,r);break;
    case 'monument':case 'fountain':fountain(c,s,r,type==='monument');break;
    case 'target':case 'fire':case 'paddock':case 'crates':yard(c,s,r,type);break;
    case 'quay':case 'waterwheel':case 'crossing':dock(c,s,r,type);break;
    case 'breach':
      for(let i=0;i<30;i++){
        const x=r()*34-17,y=x*.4+r()*10-5;
        place(c,x,y,()=>box(c,2+r()*2,1+r()*3,1+r()*3,s.stone,r));
      }
      break;
  }
}
export class CityAtlas{
  constructor(){this.cells=new Map();}
  // The atlas shares one decoded texture across the map. Keep the small
  // procedural cells for ornaments and as a fallback on missing artwork.
  install(image,sheet){
    if(image.width!==sheet.width||image.height!==sheet.height)return false;
    this.frames=new Map();
    for(const [key,[left,top,width,height,ax,ay]] of Object.entries(sheet.frames)){
      const wall=/_wall$|palisade$|barricade$|gatehouse(_open)?$/.test(key);
      const water=/_moat$|_drawbridge(_open)?$/.test(key);
      this.frames.set(key,{image,left,top,width,height,ax,ay,wall,water});
    }
    return true;
  }
  frame(team,type,open=false){
    return this.frames?.get(team.sigil+'_'+type+(open?'_open':''));
  }
  get(team,type,open=false){
    const frame=this.frame(team,type,open);
    if(frame)return frame;
    const key=team.sigil+'|'+team.color+'|'+type+'|'+Number(open);
    if(this.cells.has(key))return this.cells.get(key);
    const cell=document.createElement('canvas'),large=type in deckHeights;
    cell.width=64*3;cell.height=(large?92:72)*3;
    const c=cell.getContext('2d');c.scale(3,3);c.translate(32,cell.height/3-18);
    c.lineJoin='round';sprite(c,type,cityStyle(team),open,dice(type.length*431));
    // Stipple in local coordinates to break up large sunlit planes. The
    // source-atop blend never creates pixels outside the sprite silhouette.
    c.globalCompositeOperation='source-atop';const brush=dice(1783+type.length);
    for(let i=0;i<(large?340:140);i++){
      const x=brush()*42-21,y=brush()*(large?61:44)-(large?51:33);
      c.fillStyle=i%2?'#fff6be2b':'#17162430';c.fillRect(x,y,.45+brush()*1.4,.32+brush()*.53);
    }
    // Bounded across long campaigns, including house and team changes.
    if(this.cells.size>=176)this.cells.delete(this.cells.keys().next().value);
    this.cells.set(key,cell);return cell;
  }
}
