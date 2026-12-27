// Plates use logical screen pixels so the title stays sharp and readable
// while the underlying building scales. The origin is the bottom centre.
export function sitePlate(c,title,color,kind,defense=0,fraction=1){
  const fort=kind==='keep',size=fort?12:11;
  c.font='600 '+size+'px "Segoe UI",sans-serif';
  c.textAlign='center';c.textBaseline='alphabetic';
  const width=Math.min(195,Math.max(fort?138:84,Math.ceil(c.measureText(title).width)+(fort?50:32)));
  const x=-width/2,h=fort?27:23;
  c.fillStyle='#091522f2';c.strokeStyle='#c7d9e15e';c.lineWidth=1;
  c.beginPath();
  if(c.roundRect)c.roundRect(x,-h,width,h,6);
  else c.rect(x,-h,width,h);
  c.fill();c.stroke();
  c.fillStyle='#030a11';c.fillRect(x+5,-3,width-10,2);
  c.fillStyle=color;c.fillRect(x+5,-3,(width-10)*fraction,2);
  c.save();c.translate(x+12,-h/2-1);
  c.fillStyle='#efd192';
  if(fort||kind==='village'){
    c.fillRect(-5,-3,10,7);
    if(fort)for(let i=-5;i<5;i+=4)c.fillRect(i,-5,2,2);
    else {c.beginPath();c.moveTo(-6,-2);c.lineTo(0,-6);c.lineTo(6,-2);c.fill();}
    c.fillStyle='#122639';c.fillRect(-1.35,0,2.7,4);
  }else{
    c.fillRect(-.5,-4,1,10);
    c.beginPath();
    for(let j=0;j<3;j++)for(const sign of [-1,1]){
      const y=3-j*3;
      c.moveTo(0,y);c.lineTo(3.8*sign,y-3.4);c.lineTo(3.3*sign,y-.9);c.lineTo(0,y+1.5);
    }
    c.fill();
  }
  c.restore();
  c.fillStyle='#f7eedb';c.fillText(title,fort?-1:7,fort?-10:-8,width-(fort?44:27));
  if(fort){
    const q=-x-13;
    c.strokeStyle='#efca84';c.lineWidth=1.15;c.beginPath();c.moveTo(q-7,-22);
    c.lineTo(q+7,-22);c.lineTo(q+6,-11);c.lineTo(q,-7);c.lineTo(q-6,-11);c.closePath();c.stroke();
    c.font='700 10px "Segoe UI",sans-serif';c.fillStyle='#f5ce89';c.fillText(defense,q,-12);
  }
  return width;
}
