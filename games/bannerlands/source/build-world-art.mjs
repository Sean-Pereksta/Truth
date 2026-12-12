// Rebuild the two transparent game atlases with node source/build-world-art.mjs.
// @napi-rs/canvas is an offline build dependency only. No external art or network.
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
for(const [name,image] of Object.entries(paint())){
  writeFileSync(new URL('../assets/world/'+name+'.webp',import.meta.url),image.toBuffer('image/webp',95));
}

function paint(){
  const sheet=createCanvas;
  const materials=sheet(768,512),scenery=sheet(768,768);
  let c=materials.getContext('2d'),seed=16007;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(random()*a.length)];
  const tau=Math.PI*2;
  function stroke(color,w,x,y,x2,y2){
    c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
  }
  function oval(color,x,y,w,h,r=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,r,0,tau);c.fill();
  }
  function shape(color,...pts){
    c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();c.fill();
  }
  function noise(n){
    const samples=Float32Array.from({length:n*n},()=>random()*2-1);
    return (x,y)=>{
      const wx=x*n/256,wy=y*n/256,a=Math.floor(wx),b=Math.floor(wy);
      const u=wx-a,v=wy-b,l=b*n,m=(b+1)%n*n,h=(a+1)%n;
      return (samples[a+l]*(1-u)+samples[h+l]*u)*(1-v)+(samples[a+m]*(1-u)+samples[h+m]*u)*v;
    };
  }
  // Ground swatches are periodic. Coarse washes, middle-distance daubs and
  // small dry-brush highlights survive at different camera scales.
  const textures=[
    [100,121,62], [162,139,83], [90,111,78],
    [194,174,130], [187,201,202], [110,95,75]
  ];
  for(let k=0;k<textures.length;k++){
    const ox=k%3*256,oy=Math.floor(k/3)*256;
    const im=c.createImageData(256,256),[large,medium,fine,tooth]=[4,13,44,96].map(noise);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const q=large(x,y),z=medium(x,y),n=fine(x,y);
      const l=q*18+z*15+n*10+tooth(x,y)*8+(random()-.5)*14;
      const stream=Math.sin(tau*(x+3*y)/256+q*4);
      const i=(y*256+x)*4;
      for(let j=0;j<3;j++)im.data[i+j]=textures[k][j]+l*(j===2?.7:1)+
        (k===2?stream*5+Math.max(0,stream-.56)*[6,25,42][j]:
        k===4?Math.min(0,q+.4)*[62,45,32][j]+n*5:
        k===3?Math.sin(tau*(x+11*y)/256+q*3)*5:z*[8,3,-5][j]);
      im.data[i+3]=255;
    }
    c.putImageData(im,ox,oy);c.save();c.translate(ox,oy);c.beginPath();c.rect(0,0,256,256);c.clip();
    for(let i=0;i<6000;i++){
      const x=random()*256,y=random()*256,r=.45+random()*1.6;
      if(k<=2){
        const h=k===2?4:2+random()*3,bright=random()>.52;
        stroke(bright?'#f4db963b':'#263a1944',r,x,y,x+h*.6,y-h);
        if(i%29===0){
          for(let j=-2;j<3;j++)stroke(j<0?'#26351f80':'#f8da867f',.7,x,y,x+j*2,y-4-random()*5);
        }
      }else{
        oval(i%2?'#38272332':'#ffffff4a',x,y,r,r*.45,-.2);
      }
    }
    if(k===0){
      for(let i=0;i<22;i++){
        const x=8+random()*240,y=8+random()*240,col=pick(['#edb52a','#ece8c9','#c47b6d','#9b91ca']);
        for(let j=0;j<30;j++){
          const px=x+random()*20-10,py=y+random()*12-6;
          oval('#384025a8',px-.5,py+1.1,1.7,1.2);
          oval(col,px,py,1.4,.95);oval('#ffeaa2',px,py-.75,.6,.5);
        }
      }
    }
    if(k===5){
      for(let j=0;j<26;j++)for(let i=-1;i<17;i++){
        const x=(i+j%2*.5)*16,y=j*256/26,r=random()*2;
        const color=pick(['#786e60','#a49982','#94816d','#ad9d80','#827868','#968977','#867461']);
        shape('#493e32',x,y+2,x+2,y,x+14,y,x+16,y+6,x+12,y+10,x+1,y+9);
        shape(color,x+.4,y+2+r,x+2+r,y,x+13,y+.3,x+15,y+4,x+13-r,y+8,x+2,y+8);
        stroke('#d3c8ad9a',.75,x+2+r,y+.7,x+11,y+.3);
        for(let m=0;m<6;m++)oval(m%2?'#4e432d40':'#e8dbbc45',x+random()*15,y+random()*8,random()*1.9,.65);
      }
    }
    c.restore();
  }
  c=scenery.getContext('2d');
  function cell(i,draw){
    c.save();c.translate(i%4*192,Math.floor(i/4)*192);
    c.beginPath();c.rect(0,0,192,192);c.clip();
    c.scale(2,2);c.translate(48,75);draw();c.restore();
  }
  function tuft(x,y,s){
    for(let i=0;i<14;i++){
      const tx=x+random()*s-s*.5,ty=y+random()*s*.28;
      stroke(i<6?'#434529':i<9?'#727335':'#beb463',.55,tx,ty,tx+random()*3-2,ty-random()*s*.45);
    }
  }
  function shrub(x,y,s){
    oval('#27332485',x+1,y,s*.68,s*.26);
    for(let i=0;i<50;i++){
      const angle=random()*tau,length=Math.sqrt(random())*s*.46,dx=Math.cos(angle)*length,dy=Math.sin(angle)*length*.7;
      const light=dx+dy+s*(random()-.5)*.42;
      oval(light<-.3*s?'#b4ad56':light<0?'#7e883a':light<s*.2?'#536a38':'#30452c',x+dx,y+dy-s*.22,s*.13,s*.092);
    }
  }
  function roof(x,y,w,d,h,p,tile){
    c.save();c.translate(x,y);
    oval('#1d241a77',2,.5,w*.83,d*.8);
    shape('#533e2b',-w,0,0,d,w,0,w,-h,0,-h-d,-w,-h);
    shape('#dcc594',-w+.5,-.5,0,d-1,0,d-h,-w,-h);
    shape('#8b7d65',0,d-1,w-1,0,w,-h,w*.5,-h-p+d*.5,0,d-h);
    stroke('#563721',1,-w,-h,-w,0);stroke('#543622',1,0,d-h,0,d);
    for(let i=1;i<5;i++)stroke('#72503a',.7,-w*i/5,d*(1-i/5),-w*i/5,d*(1-i/5)-h);
    stroke('#72503a',.85,-w,-h*.5,0,d-h*.5);
    for(const f of [.32,.74]){
      stroke('#34291f',w*.11,-w*f,d*(1-f)-h*.56,-w*f,d*(1-f)-h*.82);
      stroke('#d29e49',w*.052,-w*f,d*(1-f)-h*.57,-w*f,d*(1-f)-h*.76);
    }
    stroke('#412e23',w*.25,w*.5,d*.5-.6,w*.5,d*.5-h*.55);
    stroke('#3f3025',w*.16,w*.5,d*.5-h-.5,w*.5,d*.5-h-p*.44);
    c.translate(0,-h);
    shape('#412d21',-w-2,-1,-w*.5,-d*.5-p-1,w*.5+2,d*.5-p,w+2,1,w,1,w*.5,d*.5-p,1,d+2,-2,d+2,-w-2,1);
    const pal=tile?['#873c29','#b4532d','#cc6f38','#823c24','#d48342']:['#653f21','#b68842','#c99a53','#a87537','#dfbc71'];
    for(let i=0;i<35;i++){
      const f=i/34,px=-w-1+(w+2)*f,py=d*f;
      stroke(pick(pal),w*.07+1,px,py+random(),px+w*.5+1,py-d*.5-p);
    }
    stroke('#e5b376',1,-w*.5-1,-d*.5-p,w*.5+2,d*.5-p);
    stroke('#5b4834',3,-w*.35,-d*.15-p*.65,-w*.35,-d*.15-p-4);
    stroke('#c4ae8b',1,-w*.35-.8,-d*.15-p*.65,-w*.35-.8,-d*.15-p-4);
    stroke('#3d342b',4,-w*.35,-d*.15-p-4,-w*.35,-d*.15-p-5);
    c.restore();
  }
  function rail(x,y,u,v){
    for(const offset of [-1,-3])stroke('#674322',1,x,y+offset,u,v+offset);
    for(let i=0;i<=6;i++){
      const px=x+(u-x)*i/6,py=y+(v-y)*i/6;
      stroke('#483821',1.25,px,py,px,py-4.6);stroke('#e0b566',.6,px-.4,py-1.5,px-.4,py-4.6);
    }
  }
  cell(0,()=>{
    shrub(-28,-12,20);shrub(18,-11,15);
    roof(-5,-12,18,8,12,9,true);
    roof(16,-1,16,8,9,9,false);roof(-19,2,13,6,8,8,false);
    shrub(-7,9,8);shrub(24,6,8);rail(-6,12,16,3);tuft(-16,10,8);
  });
  cell(1,()=>{
    shrub(18,-16,21);shrub(28,-11,8);shrub(-24,-12,9);
    roof(11,-5,19,9,11,12,false);roof(-12,1,15,7,8,8,true);
    rail(-22,8,-8,15);tuft(-22,10,10);shrub(17,6,10);
  });
  cell(2,()=>{
    for(let i=0;i<52;i++){
      const x=random()*68-34,y=random()*14-7;
      oval('#423d2f',x,y,3,1.6);oval('#8f8666',x,y-1,2.8,1.5);
    }
    for(let i=-5;i<=5;i++){
      const h=i===-4?10:i===-3?8:i===5?6:Math.floor(random()*4+1);
      for(let j=0;j<h;j++){
        const x=i*5.1+(j%2)*2.5,y=i*2.55-j*3-8;
        shape('#595748',x,y,x+5,y+2.5,x+9,y+.5,x+9,y-2.5,x+4,y-5,x,y-3);
        shape(pick(['#a6a087','#ae9876','#908b71','#736c5c']),x,y-.25,x+5,y+2,x+5,y-.6,x,y-3);
        shape('#c9bb9c',x,y-3,x+4,y-5,x+9,y-2.5,x+5,y-.6);
      }
    }
    shrub(-23,-8,14);shrub(12,5,9);tuft(-14,8,16);
  });
  cell(3,()=>{
    rail(-35,-3,0,-18);rail(0,-18,35,-3);rail(35,-3,0,13);rail(0,13,-35,-3);
    tuft(-9,-1,12);tuft(23,-4,7);tuft(8,2,9);
  });
  function cliff(falls){
    oval('#111f21ab',0,0,39,8);
    for(let i=-6;i<=6;i++){
      const x=i*6,h=(1-Math.abs(i)/9)*(27+random()*11),y=random()*6;
      shape('#363735',x-5,y,x-4,y-h,x+3,y-h-1,x+6,y-h*.7,x+5,y+1);
      shape('#746653',x-5,y-2,x-3,y-h,x+1,y-h-1,x+2,y-h*.5,x-1,y-h*.45,x+1,y-4);
      for(let j=0;j<14;j++){
        const py=y-random()*h,px=x+random()*6-3;
        stroke(pick(['#544f4599','#2a302bb0','#b7a58d6e']),random()*1.8,px,py,px+random()*3-2,py-random()*6);
      }
      shape('#ae956f',x-5,y-h,x+1,y-h-4,x+6,y-h-1,x+1,y-h+1);
      if(Math.abs(i)>=2||!falls)shrub(x,y-h-2,8+random()*5);
    }
    if(falls){
      for(let j=0;j<90;j++){
        const x=random()*14-7;
        stroke(pick(['#3d6d71','#8ecccf','#aecfd2a1','#eff6edd9']),random()*2,x,-33-random()*2,x*1.6,random()*5);
        oval(pick(['#d3e9e4a4','#b4e7e589','#fffbdc8e']),x*1.92,random()*8,random()*4,random()*2);
      }
    }
    for(let i=0;i<42;i++){
      const x=random()*78-39,y=random()*10;
      stroke('#c5e6dba3',.65,x,y,x+random()*7,y-.6);
    }
  }
  cell(4,()=>cliff(false));cell(5,()=>cliff(true));
  cell(6,()=>{
    for(let i=0;i<8;i++)tuft(random()*32-14,random()*6,19);
    for(let i=0;i<20;i++){
      const x=random()*30-15;
      stroke('#674125',1,x,-7,x+1,-10);
    }
  });
  cell(7,()=>{
    for(let i=0;i<12;i++)tuft(random()*31-15,random()*7,12);
    for(let i=0;i<40;i++)oval(pick(['#fffad9','#e7bd3f','#e98e68']),random()*30-15,-random()*5,1.2,.95);
  });
  function villager(step){
    oval('#241f187a',0,0,17,5);
    stroke('#3d2f28',4,-3,-15,-4-step,-1);stroke('#624930',4,4,-15,5+step,-1);
    shape('#a76038',-9,-11,-7,-32,0,-35,7,-32,10,-11);
    shape('#cda55c',-9,-12,-7,-32,-1,-34,1,-15);
    stroke('#47352c',3,-6,-22,7,-23);
    oval('#b17c4f',1,-37,5,7);oval('#e8b883',3,-38,3,5);
    oval('#583823',1,-42,11,3);oval('#d4a04d',0,-43,11,3);oval('#bc8a3d',0,-45,6,5);
    stroke('#73462a',2,9,-9+step,20,-34+step);stroke('#d8bb79',1,9,-9+step,20,-34+step);
    stroke('#58351c',3,14,-36+step,26,-31+step);
    stroke('#e2c087',5,-5,-30,0,-22+step);stroke('#b67a4a',4,0,-22+step,13,-18+step);
  }
  cell(8,()=>villager(-2));cell(9,()=>villager(4));
  cell(10,()=>{
    oval('#171c1a73',0,0,30,7);
    for(const x of [-18,-12,12,17])stroke('#40362c',4,x,-12,x+2,0);
    oval('#998361',0,-21,26,16);oval('#eedbb3',-4,-25,22,13);
    for(let i=0;i<40;i++)oval(pick(['#e7d5b2','#f0ddb3','#f7eedb']),random()*36-21,-random()*13-20,6,6);
    oval('#342b24',21,-18,9,9);oval('#534437',25,-14,7,6);oval('#fffbea',23,-20,1.4,1.4);
    stroke('#30211a',5,18,-22,10,-20);
  });
  function horse(){
    oval('#221a1573',0,0,33,7);
    for(const x of [-21,-15,13,19])stroke('#38261e',4,x,-23,x*1.14,0);
    stroke('#321d18',6,-22,-27,-31,-9);
    oval('#582e21',-1,-25,25,11);oval('#86422a',-4,-29,23,10);
    stroke('#321e17',13,15,-29,21,-46);stroke('#a05531',10,18,-29,22,-45);
    stroke('#9b5431',10,23,-45,33,-36);stroke('#321e17',5,31,-37,34,-35);
    shape('#3f261b',17,-44,16,-54,24,-45);oval('#eec793',25,-45,1.4,1.5);
    stroke('#d59763',1.7,-18,-34,9,-36);stroke('#e1a465',1.5,21,-46,30,-41);
  }
  cell(11,horse);
  cell(12,()=>{
    c.save();c.translate(20,-1);c.scale(.63,.63);horse();c.restore();
    stroke('#60411d',2,-16,-13,22,-12);
    shape('#684526',-38,-9,-38,-22,-9,-25,0,-19,-1,-9);
    for(let j=0;j<3;j++)stroke('#bc8648',1.8,-37,-10-j*4,-2,-11-j*4);
    oval('#d7bb86',-20,-24,19,12);oval('#70543c',-6,-23,6,8);
    for(const x of [-31,-11]){
      oval('#332920',x,-7,8,8);oval('#a48057',x,-7,6,6);
      for(let j=0;j<4;j++)stroke('#443325',1.3,x,-7,x+Math.sin(j*tau/4)*6,-7+Math.cos(j*tau/4)*6);
    }
  });
  cell(13,()=>{
    c.save();c.scale(.84,.84);villager(1);c.restore();
    oval('#8b4a28',-10,-23,7,10);stroke('#d8b268',2,-14,-24,-6,-27);
  });
  cell(14,()=>{
    oval('#3231258a',1,0,21,6);
    shape('#e8d2a7',-16,1,-10,-41,10,-41,16,1,0,6);
    shape('#998364',0,6,1,-40,11,-41,16,1);
    shape('#612f25',-16,-38,0,-59,16,-38,1,-33);
    shape('#b75834',-16,-38,0,-59,1,-33);
    stroke('#563923',6,-5,-12,-5,2);stroke('#563923',3,-3,-24,-3,-20);
    shrub(12,0,10);tuft(-12,3,9);
  });
  cell(15,()=>{
    c.translate(0,-27);
    for(let j=0;j<4;j++){
      c.rotate(Math.PI/2);
      shape('#f2daa0',1,-9,9,-9,9,-39,1,-39);
      for(let i=0;i<6;i++)stroke('#c1a06b',1,1,-10-i*5,9,-10-i*5);
      stroke('#674225',2,0,0,0,-41);
    }
    oval('#522d1d',0,0,4,4);oval('#d29552',-.6,-.7,2.5,2.5);
  });
  // Fine pigment grain binds distant objects and breaks up flat surfaces.
  const im=c.getImageData(0,0,768,768);
  for(let i=0;i<im.data.length;i+=4){
    const shade=(random()-.5)*26;
    for(let j=i;j<i+3;j++)im.data[j]+=shade;
  }
  c.putImageData(im,0,0);
  return {country:scenery,ground:materials};
}
