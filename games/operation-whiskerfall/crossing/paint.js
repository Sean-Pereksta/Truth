'use strict';
const $=id=>document.getElementById(id), field=$('field'), ctx=field.getContext('2d',{alpha:false});
const art={},tiles=new Map(),patterns=[],cam={x:0,y:0,z:1},D=.75;
let c=ctx,W=0,H=0,dpr=1,sky=0;
const url=id=>window.crossingArt?.[id]||(id.startsWith('inn-')?'assets/tavern/'+id.slice(4):'crossing/art/'+id)+'.webp';
async function loadPaint(){
 const names=[...minnowArt.map(s=>'inn-'+s),'limestone','stone','town0','town1','town2','town3','town5','town6','town7','town8','a8','a9','a10','stonefloor','ground','shop','row0','row1','rear','wet','viaduct'];
 for(const [k,n] of Object.entries({portico:9,detail:9,edge:16,royal:16,alcove:9,plinth:9,vendor:9,gate:9,relic:9,cast:32,stance:24,tell:9,effect:16,crypt:9,camp:9,farm:9,s:16,l:9,b:9,t:9,n:15,v:9,e:16,a:4}))for(let i=0;i<n;i++)names.push(k+i);
 for(const item of all)if(!names.includes(item.icon))names.push(item.icon);
 for(let i=0;i<motions.length;i++)for(let n=1;n<=(i<15?3:1);n++)names.push('stance'+i+'-'+n);
 // Bound concurrent image decodes on phones. The loading bar advances on
 // decoded, usable art and covers the same assets in the offline build.
 const bar=$('loadProgress'),status=$('loadLabel');
 let next=0;bar.max=names.length;
 async function loadNext(){
  while(next<names.length){
   const k=names[next++],img=new Image();
   if(window.crossingArt?.[k]?.startsWith("data:")){
    // Short object URLs also keep inventory searches fast in the standalone file.
    const raw=window.crossingArt[k].split(",")[1];
    const bytes=typeof Uint8Array.fromBase64==="function"?Uint8Array.fromBase64(raw):Uint8Array.from(atob(raw),ch=>ch.charCodeAt(0));
    window.crossingArt[k]=URL.createObjectURL(new Blob([bytes],{type:"image/webp"}))
   }
   img.src=url(k);
   try {await img.decode()}catch{throw Object.assign(new Error('Could not decode '+k),{asset:k})}
   art[k]=img;
   bar.value++;
   if(bar.value===names.length)status.textContent='Opening the gates…';
   else if(bar.value%9===0)status.textContent='Lighting the station lamps… '+floor(bar.value/names.length*100)+'%'
  }
 }
 await Promise.all(Array.from({length:12},loadNext));
 // Coal smoke uses the same curl silhouettes as a smoke bomb.
 const steam=document.createElement('canvas');steam.width=128;steam.height=112;
 const vapour=steam.getContext('2d');vapour.filter='saturate(.18) brightness(1.62)';
 vapour.drawImage(art.effect6,0,0,steam.width,steam.height);art.steam=steam;
 // Mirror texture edges to avoid seams between streamed ground cells.
 for(let j=0;j<8;j++){
  const i=j%4;
  const canvas=document.createElement('canvas'),s=(j<4?[449,315,410,322]:[349,292,357,356])[i];
  canvas.width=2*s;canvas.height=2*round(s*.68);
  let g=canvas.getContext('2d');
  g.translate(s,canvas.height/2);
  for(let a of [-1,1])for(let b of [-1,1]){
   g.save();g.scale(a,b);g.drawImage(j<4?art.ground:art.stone,3+i%2*627,3+floor(i/2)*627,621,621,0,0,s,canvas.height/2);g.restore()
  }
  patterns[j<4?i:i+6]=ctx.createPattern(canvas,'repeat')
 }
 patterns[0]=ctx.createPattern(art.wet,'repeat');patterns[0].setTransform(new DOMMatrix().scale(.52,.34));patterns[4]=patterns[0];patterns[5]=ctx.createPattern(art.stonefloor,'repeat')
}
function resize(){
 W=innerWidth;H=innerHeight;dpr=min(1.6,devicePixelRatio,Math.sqrt(3400000/W/H));
 field.width=round(W*dpr);field.height=round(H*dpr)
}
function line(x,y,u,v,color,w=1){
 c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function oval(x,y,w,h,fill,stroke,lw=1){
 c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
}
function glow(x,y,r,rgb,a=1,sy=1){
 c.save();c.translate(x,y);c.scale(1,sy);
 const g=c.createRadialGradient(0,0,0,0,0,r);
 g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(1,'rgba('+rgb+',0)');
 c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2);c.restore()
}
function pic(id,x,y,w,h,flip=false){
 const a=art[id];h=h||w*a.height/a.width;
 if(flip){c.save();c.translate(x,y);c.scale(-1,1);c.drawImage(a,-w/2,-h,w,h);c.restore()}
 else c.drawImage(a,x-w/2,y-h,w,h)
}
function label(str,x,y,col='#fff1c2',size=14){
 c.font='bold '+size+'px Georgia';c.textAlign='center';c.strokeStyle='#111326';c.lineWidth=3.5;
 c.lineJoin='round';c.strokeText(str,x,y);c.fillStyle=col;c.fillText(str,x,y)
}
function tile(i,j){
 const k=i+':'+j;if(tiles.has(k)){const old=tiles.get(k);tiles.delete(k);tiles.set(k,old);return old}
 const a=document.createElement('canvas'),x=i*512,y=j*512;
 a.width=a.height=514;c=a.getContext('2d');c.translate(1-x,1-y);
 c.fillStyle=patterns[1];c.fillRect(x-1,y-1,514,514);
 c.fillStyle='#13243774';c.fillRect(x-1,y-1,514,514);
 const rand=seed(8987254+i*35791+j*736);
 terrainCell(x,y);
 if(x<1850&&x+512>-1100&&y<720&&y+512>-1100)berlinStreets();
 for(let row of rows)if(row.district!=null&&x<row.x+row.w+133&&x+512>row.x-133&&abs(y+256-row.base*D)<616)districtGutter(row);
 for(let town of towns)if(town.i&&abs(x+256-town.x)<717&&abs(y+256-town.y*D)<557)villageWalk(town);
 groundDetails(x,y);
 // Flecks of fallen leaves and pale seeds, generated once per tile.
 for(let q=0;q<535;q++){
  const u=x+rand()*512,v=y+rand()*512;
  c.fillStyle=['#ffa324b0','#f4cc6b98','#ff6028a3','#3c202a91'][q%4];
  c.beginPath();c.ellipse(u,v,rand()*3+.7,rand()*1.4+.2,rand()*PI,0,TAU);c.fill()
 }
 c=ctx;if(tiles.size>=max(52,(Math.ceil(W/512/cam.z)+3)*(Math.ceil(H/512/cam.z)+3)))tiles.delete(tiles.keys().next().value);tiles.set(k,a);return a
}
function water(col,top,bottom,t,queue){
 const bank=new Path2D();
 const edge=(side,y)=>river(col,y)+side*(bankSpan(y)+3.1*sin(y*.08+col)+1.8*cos(y*.189+side));
 for(let y=top;y<=bottom;y+=6)bank.lineTo(edge(-1,y),y*D);
 for(let y=bottom;y>=top;y-=6)bank.lineTo(edge(1,y),y*D);
 bank.closePath();
 c.save();c.lineJoin='round';
 for(let [width,color] of [[24,'#1f182863'],[15,'#392d3273'],[9,'#67543e'],[6,'#292536']]){
  c.lineWidth=width;c.strokeStyle=color;c.stroke(bank)
 }
 c.restore();
 c.save();c.clip(bank);c.fillStyle=patterns[2];c.translate(0,mod(t*13,558));
 c.fillRect(col*DX+128,top*D-570,1110,(bottom-top)*D+580);c.restore();
 c.save();c.clip(bank);c.globalAlpha=.34;c.fillStyle=patterns[2];c.translate(sin(t)*13,-mod(t*9,558));c.fillRect(col*DX+128,top*D,1110,(bottom-top)*D+580);c.restore();
 c.save();c.clip(bank);
 for(const [width,color] of [[43,'#0416344a'],[19,'#0c153976'],[8,'#3aa3c23b'],[3,'#80cce96f']]){
  c.strokeStyle=color;c.lineWidth=width;c.stroke(bank)
 }
 for(let y=top;y<=bottom;y+=8){
  let x=river(col,y),d=sin(y*13.74+t*.65)*111;
  line(x+d-6,y*D,x+d+8+4*sin(y+t),y*D+sin(y),y%3?'#afffff85':'#ffcc72ce',1.4);
  for(const side of [-1,1]){
   const q=edge(side,y)-side*(6+sin(y*.07+t*2)*3);
   line(q,y*D,q-side*(4+6*sin(t*3+y)),y*D+1.5,'#c8f4fd69',1.4)
  }
 }
 c.restore();
 // Tuck the stone footings into the banks. Vary size and facing on
 // opposite shores, with a few short ripples at the waterline.
 for(let y=bridgeY(top)-1000;y<bottom+285;y+=1000){
  for(const span of (y+1000)%DY===0?[y,y+273]:[y]){
   if(span+265<top||span-164>bottom)continue;
   const railway=span!==y,x=river(col,span);
   for(const side of [-1,1]){
    for(const delta of railway?[159]:[-80,180]){
     const v=span+delta,w=delta>0?68:57;
     const px=edge(side,v)+side*6,py=v*D;
     oval(px,py-2,w*.5,6,'#0e143697');
     pic(side<0?'s0':'s1',px,py,w,0,side>0);
     for(let k=0;k<3;k++){
      const u=mod(t*.74+k/3,1);
      c.beginPath();c.ellipse(px-side*w*.14,py,w*(.31+.25*u),3+6*u,0,side<0?-.31:1.45,side<0?1.46:3.44);
      c.strokeStyle='rgba(170,230,255,'+(.75-.75*u)+')';c.lineWidth=1.5;c.stroke()
     }
    }
   }
  }
 }
 for(let y=bridgeY(top);y<bottom+210;y+=1000){

  const x=river(col,y);
  pic('v3',x,y*D+120,411,235);
  // The foreground rail must cover feet on the south edge, never the deck.
  queue.push({x,y:y+59,render:()=>c.drawImage(art.v3,0,138,art.v3.width,132,x-205.5,y*D+5.1,411,114.9)});
  for(let dx of [-106,0,106])reflection(x+dx,y*D+83,t,.56)
 }
 if(col===0||col===1){
  let y=-3000+305+110*sin(t*.17);
  if(y>top&&y<bottom)pic('v4',river(col,y),y*D+sin(t*2)*3,155)
 }
}
function rail(y,left,right,t,q){
 let h=y*D;
 for(let i=-1;i<=1;i++){
  const bx=river(i,y);if(bx<left-275||bx>right+275)continue;
  oval(bx,h+48,238,65,'#1514235c');
  line(bx-223,h,bx+223,h,'#49302b',76);
  line(bx-222,h-30,bx+222,h-30,'#cd9959',6);
  pic('viaduct',bx,h+137,484,154);
  for(let dx of [-119,0,119])reflection(bx+dx,h+61,t,.58)
 }
 drawRailBed(y,left,right);
 const x=trainX(round((y+727)/DY),t);
 if(x>right+175||x<left-555)return;
 q.push({x,y:y+22,render:()=>{
  for(let i=2;i>=0;i--)carriage(x+i*194,h+16,t,!i);
  glow(x-71,h-23,65,'255,190,48',.7);
  for(let i=0;i<8;i++){
   const u=mod(t*.85+i/8,1),w=22+u*70;
   c.save();c.globalAlpha=.81*(1-u);pic('steam',x-63+u*246,h-78-u*93+sin(i*5)*7,w,0,i%2);c.restore()
  }
 }})
}
function scenery(p,t){
 const {id,x,w}=p,y=p.y*D,h=w*art[id].height/art[id].width;
 const tree=/^n[0-3]$/.test(id),lamp=id==='n8',chest=id==='n12',open=chest&&S.opened.includes(p.code);
 let behind=(tree||p.house||p.monument||p.stall||chamber&&p.r||id==='n13'||id==='n14')&&abs(S.x-x)<w*.48+16&&(p.y-S.y)*D<h+25&&S.y<=p.y+4;
 c.save();
 if(behind)c.globalAlpha=clamp(.62+.46*abs(S.x-x)/(w*.5),.62,1);
 if(tree||/^n[567]$/.test(id)||['s2','s10','s11','s7'].includes(id)){
  c.translate(x,y);c.transform(1,0,.023*sin(t*1.7+x*.006)+.014*sin(t*3.2+p.y),1,0,0);
  pic(id,0,0,w)
 }else if(p.livestock){
  pic(id,x+sin(t*.67+p.x)*6,y+sin(t*3.1+x)*1.4,w,h,cos(t*.67+p.x)<0)
 }else if(chest){
  if(!open)glow(x,y-20,46,'255,185,31',.57+.2*sin(t*4));
  pic(open?'v7':id,x,y,w,open?48:0);
  if(!open)label('✦',x,y-52+sin(t*3)*4,'#fff490',18)
 }else pic(id,x,y,w,h,p.flip);
 if(!chamber&&(p.house||id==='n14'))drawCap(id,x,y,w,h,p.flip,zone(p.x,p.y),t);
 if(id==='v5'||id==='farm0'){
  c.translate(x,y-h*.76);c.rotate(t*.56);pic('farm1',0,w*.55,w*1.1,w*1.1)
 }
 c.restore();
 if(lamp)glow(x,y-h*.81,47,'255,160,29',.58+sin(t*5+x)*.055);
 if(p.house&&!behind){
  glow(x,y-33,w*.36,'255,153,25',.17+.025*sin(x+t*2));
  if(id==='b2'){
   for(let i=0;i<7;i++){const u=mod(t*.74+i*.143,1);oval(x+w*.19+sin(i*25+t)*12,y-42-u*70,1.2,1.6,'rgba(255,204,75,'+(1-u)+')')}
   if(dist(S,p)<385)label('⚒',x+w*.19,y-84+sin(t*3)*3,'#fff4bc',24)
  }
 }
 if(p.fire){c.save();c.globalAlpha=.73;drawVfx(29,x,y-68,53+sin(t*8)*5);c.restore()}
 if(id==='camp6'){
  glow(x,y-22,82,'255,112,22',.56+.07*sin(t*11));
  for(let j=0;j<12;j++){let u=mod(j*.618+t*.65,1);oval(x+sin(j+t)*8,y-12-79*u,1.3,2,'rgba(255,201,36,'+(1-u)+')')}
 }
 if(id==='n13')fountain(p,t);
 if(p.monument&&!behind)townClockwork(p,t,h);
 if(id==='l2'){
  glow(x,y-h*.82,65,'255,199,41',.54+.26*sin(2*t));
  reflection(x,y-6,t,.9)
 }
 if(p.stall&&!behind)glow(x-w*.29,y-w*.46,w*.28,'255,189,80',.27);
}
function lighting(p,t){
 let y=p.y*D,w=p.w;
 if(p.id==='n8')reflection(p.x,y,t);
 if(p.house){
  const r=p.house?w*.46:59;
  glow(p.x,y+22,r*.83,'255,145,42',.18,.48);
  for(let i=0;i<59;i++){
   let u=mod(i*23+p.x,59)/59,sz=(1-u)*14+4,a=(.73+.21*sin(i+t*3))*(1-u);
   let x=(p.door?.x??p.x)+sin(i*231+p.x)*sz+sin(i+t*3)*2,v=y+8+u*139;
   line(x-1,v,x+1+abs(sin(i))*sz*.43,v,'rgba(255,198,85,'+a+')',1+abs(cos(i))*1.4)
  }
 }
 if(p.monument||p.id==='n13')glow(p.x,y-13,64,'17,8,20',.72,.34);else if(p.r||p.box)glow(p.x,y-3,w*.56,'13,6,22',.74,.29)
}

// Both grips rotate in weapon space, including when Nyx faces left.
// The sleeve ends under the barrel and the four knuckles sit over it.
function glove(x,y,s,far){
 c.save();c.translate(x,y);c.scale(s,s);c.rotate(far?-.48:.13);
 oval(-1,1,5.6,5.5,'#302129','#180e1c',1.2);
 oval(-2.1,2.5,4.9,2.9,'#563935');
 for(let k=0;k<3;k++){
  const y=-1.5+abs(k-1)*1.1,x=(k-1)*3.31;
  oval(x,y,2.34,3.4,'#382832','#1c1123',.74);
  oval(x-.42,y-1.75,1.45,.66,'#936153')
 }
 oval(4,1.9,2.4,3.1,'#573639','#190f1e',.84);
 c.restore()
}
function hand(i,aim,scale=1,stowed=false){
 const gun=i.gun,two=gun&&i.kind!=='pistol',w=scale*(gun?gunWidth(i):i.kind==='Knife'?31:i.kind==='Lance'?76:i.kind==='Hammer'?53:48);
 const a=art[i.icon],h=w*a.height/a.width;
 c.save();c.rotate(aim);
 if(!gun)c.rotate(.75+(i.id==='talon'?PI:0));
 const grip=gun?gunGrip(i):.18;
 const x=w*.193,y=-h*.083;
 if(!stowed&&two){
  c.save();c.lineCap='round';
  line(-1,4,x,y,'#170f1c',11);line(-1,3,x,y,'#603729',8);line(0,2,x-2,y-1,'#ab6236',3);
  oval(x-2,y+1,5.3,6.1,'#a35229','#1d1120',1);
  oval(x-2,y+1,4.5,5.5,'#442430','#e9a844',1);c.restore()
 }
 if(i.id==='talon')c.drawImage(a,-w*.78,-h*.21,w,h);else c.drawImage(a,-w*grip,gun?-h*.62:-h*.78,w,h);
 if(!stowed){
  if(two)glove(x,y,.86*scale,true);
  glove(0,1.75,scale,false)
 }
 if(level(i.id)>1)for(let n=1;n<level(i.id);n++)oval((n*3+4)*scale,gun?-4:-n*2*scale,1.45*scale,1.45*scale,'#ffd04e','#301413',.7);
 c.restore()
}
function cat(x,y,t,m=P,preview=false){
 const aim=preview?-.19:m.aim,f=cos(aim)<0?-1:1,walk=!preview&&m.walk,dash=!preview&&m.dash>0;
 let id=dash?'a3':walk?['a1','a2','a1','a0'][floor(m.step*10)%4]:'a0';
 const h=dash?48:69+(walk?abs(sin(m.step*16))*4:sin(3*t)*1.1);
 c.save();c.translate(x,y);c.scale(f,1);
 if(!preview&&m.inv>0)c.globalAlpha=m.hide>0?.43:.68+.24*sin(t*38);
 if(m.hit>0)c.filter='brightness(2.3)';
 c.save();c.translate(-11,-h*.34);hand(items[S.load[1-S.active]],-2.45,.73,true);c.restore();
 // Scarf follows run cadence and wind, independent of facing direction.
 for(let i=0;i<2;i++){
  c.beginPath();c.moveTo(-6,-h*.45);
  for(let u=0;u<2;u+=.06){
   const k=1-abs(1-u),l=(dash?84:walk?53:38)-i*7;
   c.lineTo(-6-k*l,-h*.45-k*(9-i*14)+sin(t*7-6*k)*k*4+(u>1?1:-1)*(1-k)*5)
  }
  c.closePath();c.strokeStyle='#09202d';c.lineWidth=2;c.stroke();c.fillStyle=i?'#058e94':'#1dd9cd';c.fill()
 }
 pic(id,-(id==='a0'?3:8),0,h*art[id].width/art[id].height,h);
 const kit=S.kit;
 if(!dash){
  if(kit.armor&&kit.armor!=='armor_0')pic(items[kit.armor].icon,1,-h*.16,30,22);
  if(kit.boots&&!walk)pic(items[kit.boots].icon,2,1,31,15);
  if(kit.helmet)pic(items[kit.helmet].icon,2,-h*.726,43,23);
  if(kit.accessory)pic(items[kit.accessory].icon,4,-h*.31,9);
  if(kit.gadget!=='smoke')pic(items[kit.gadget].icon,-15,-h*.16,14+level(kit.gadget));
 }
 let a=f<0?turn(PI,aim)*-1:turn(0,aim),i=weapon();
 if(!preview){
  if(m.swing>0&&i.kind!=='Lance')a+=f*m.swingDir*(1-m.swing/m.duration*2)*i.arc;
  if(m.reload>0)a+=.92*sin(PI*m.reload/i.reload);
  if(m.charge>0&&i.blade)a-=min(1,m.charge)*1.1;
  if(m.recoil>0)a-=m.recoil*1.5
 }
 const thrust=i.kind==='Lance'&&m.swing>0?29*sin(PI*m.swing/m.duration):0;
 c.translate((i.gun&&i.kind!=='pistol'?4:13)+thrust-(m.recoil||0)*29,-h*.31);
 hand(i,a);
 if(i.gun&&m.recoil>.026)muzzle(i,a,m.recoil);
 if(m.charge>0){
  const q=min(1,m.charge/(i.chargeTime||.42));
  c.rotate(a);c.globalAlpha*=q;
  glow(i.blade?32:barrelEnd(i),-4,21+q*24,i.blade?'255,159,35':'65,232,255',.74);
  if(q>=.87)drawVfx(i.blade?19:17,i.blade?32:barrelEnd(i),-3,24+6*sin(t*26),t*3.2);
 }
 c.restore()
}
function weather(){return chamber?'Clear':climate(region(),S.seconds).wx}
function render(t){
 sky=t;
 const z=cam.z,l=cam.x-W*.5/z-2,r=cam.x+W*.5/z+2,top=cam.y-H*.5/z/D-2,bot=cam.y+H*.5/z/D+2;
 c=ctx;c.setTransform(dpr,0,0,dpr,0,0);c.save();
 c.translate(W/2+P.shake*sin(t*172),H/2+P.shake*cos(t*147));c.scale(z,z);c.translate(-cam.x,-cam.y*D);
 const q=[];
 if(chamber)vaultGround();
 else {
 for(let y=floor(top*D/512);y<=floor(bot*D/512);y++)for(let x=floor(l/512);x<=floor(r/512);x++)c.drawImage(tile(x,y),x*512-1,y*512-1);
 warmTerrain(l,r,top*D,bot*D);
 let a=floor((top-192)/24)*24,b=Math.ceil((bot+280)/24)*24;
 for(let col=-1;col<=1;col++)if(col*DX+150<r&&col*DX+1040>l)water(col,a,b,t,q);
 for(let row=-1;row<=1;row++)if(row*DY-727>top-70&&row*DY-727<bot+210)rail(row*DY-727,l,r,S.seconds,q);
 paintRows(q,t);
 }
 const visible=nearby(cam.x,cam.y+145,W*.5/z+200,H*.5/z/D+320).filter(o=>!o.broken);
 for(const p of visible){lighting(p,t);q.push(p)}
 drawAlly(q,t);
 if(!chamber)for(const o of civilians)if((o.crew==null||o.crew!==S.ally)&&(!o.lib||S.dead.includes(o.r))&&dist(o,S)<1600)q.push({...o,render:()=>{
  oval(o.x,o.y*D,23,7,'#100c1f66');pic(o.id,o.x,o.y*D,42,52+1.4*sin(t*3+o.phase),o.left)
 }});
 drawCombat(q,t,false);
 q.push({x:S.x,y:S.y,render:()=>{
  oval(S.x,S.y*D,28,8,'#130e22ad');
  cat(S.x,S.y*D-(P.roof||0)-sin((P.leap||0)/.44*PI)*66,t)
 }});
 q.sort((a,b)=>a.y-b.y);
 for(let p of q)if(p.render)p.render();else scenery(p,t);
 if(chamber)vaultLight(t);
 drawCombat(q,t,true);
 c.restore();
 if(chamber){
  const shade=c.createRadialGradient(W/2,H/2,H*.24,W/2,H/2,hypot(W,H)*.52);
  shade.addColorStop(0,'#07061600');shade.addColorStop(1,'#05031cba');c.fillStyle=shade;c.fillRect(0,0,W,H);
  return
 }
 const night=(1-cos(S.seconds*TAU/360))*.5;
 c.fillStyle='rgba(17,23,61,'+night*.28+')';c.fillRect(0,0,W,H);
 const wx=weather(),air=climate(region(),S.seconds);
 if(wx==='Mist'){c.fillStyle='#bcc8e944';c.fillRect(0,0,W,H)}
 for(let i=1;i<=round(W*H/4400);i++){
  const leaf=i%8===0&&wx!=='Snow',rain=wx==='Rain',snow=wx==='Snow';
  if(!leaf&&!rain&&!snow)continue;
  if(snow&&mod(i*.618,1)>clamp(air.remaining/air.fade,.06,1))continue;
  let x=mod(i*793.21+(leaf?72:rain?-110:27)*t+sin(i+t*1.5)*18-cam.x*z,W+40)-20;
  let y=mod(i*317.77+(leaf?51:rain?635:76)*t-cam.y*z*D,H+40)-20;
  if(leaf){c.save();c.translate(x,y);c.rotate(i+t*2);oval(0,0,4.7,1.8+sin(i+t),i%3?'#f39c2bc9':'#e24d1abd');c.restore()}
  else if(rain)line(x,y,x-2,y+11+i%11,'#c9e2fc50',1);
  else oval(x,y,1.9,1.9,'#fffefaaf')
 }
 const shade=c.createRadialGradient(W/2,H/2,H*.24,W/2,H*.5,hypot(W,H)*.52);
 shade.addColorStop(0,'#0e112000');shade.addColorStop(1,'#0e11206e');c.fillStyle=shade;c.fillRect(0,0,W,H);
}

function drawCombat(q,t,front){
 if(!front){
  for(let h of hazards)paintHazard(h);
  for(const hit of impacts)if(styleFor[hit.kind][1]===0)aftermath(hit);
  for(let f of foes){
   if(f.hp<=0||f.vanish||abs(f.x-cam.x)>W/2/cam.z+290||abs(f.y-cam.y)>H/2/D/cam.z+360)continue;
   if(f.cast)tell(f);
   q.push({...f,render:()=>enemyPaint(f,t)})
  }
  paintDash();
  for(const e of echoes){
   c.save();c.globalAlpha=e.t*.98;c.filter='brightness(2)';cat(e.x,e.y*D,t,{...P,aim:e.aim});c.restore()
  }
  return
 }
 for(const hit of impacts)if(styleFor[hit.kind][1]!==0)aftermath(hit);
 for(const p of trails){
  const u=1-p.t/p.duration;
  c.save();c.globalAlpha=min(1,(1-u)*2);
  if(p.target)tether(p,u);
  else if(p.arc)sweepPaint(p,u);
  else{
   c.translate(p.x,p.y*D);c.scale(1,D);
   if(p.r>130&&p.hue!=='#ffbb47')pic('tell1',0,p.r*u,p.r*u*2,p.r*u*2);
   else oval(0,0,p.r*u,p.r*u,null,p.hue,1+(1-u)*6)
  }
  c.restore()
 }
 burstPaint();
 for(const b of bullets)projectileArt(b);
 for(let p of dust){
  c.globalAlpha=min(1,p.t*3);
  let y=p.y*D-max(0,p.z);
  if(p.print)oval(p.x,y,4,2,p.hue);
  else line(p.x,y,p.x-p.vx*.048,y+p.vz*.05,p.hue,p.case?3:1.9)
 }
 c.globalAlpha=1;
 for(const p of calls)label(p.str,p.x,p.y*D-68-(.85-p.t)*62,p.color,16);
 if(P.charge||P.reload||P.heat>.09||P.counter){
  let i=weapon(),pct=P.reload?1-P.reload/i.reload:P.counter?P.counter/1.35:P.heat||P.charge/(i.chargeTime||.42);
  let x=S.x,y=S.y*D+13;
  line(x-23,y,x+23,y,'#0c1225',7);line(x-22,y,x-22+44*min(1,pct),y,P.heat?'#ff8153':P.reload?'#ffce72':'#74f9f5',4)
 }
 if(P.guard||P.counter)oval(S.x,S.y*D,38,16,null,'#72fff9',2);
 const ty=track(S.y),tx=trainX(round((ty+727)/DY),S.seconds);
 if(!chamber&&abs(S.y-ty)<170&&tx>S.x&&tx-S.x<667)label('⚠   Train approaching',S.x,ty*D-38,'#ffc85b',18)
}
