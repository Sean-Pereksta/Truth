// Canvas ornaments drawn in screen units, independent of chart scale.
const {PI,sin,cos}=Math
export const gold='#ffdc8e',ink='#0a2030',mint='#75fff1',amber='#ffdc58'
export function disk(c,x,y,r,fill,stroke,w=1){
 c.beginPath();c.arc(x,y,r,0,2*PI)
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
export function line(c,points,stroke,w=1,fill){
 c.beginPath()
 for(const [x,y] of points)c.lineTo(x,y)
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
export function legend(c,text,x,y,color=gold,size=15,face='Georgia'){
 c.save();c.translate(x,y);c.textAlign='center';c.textBaseline='middle'
 c.font='bold '+size+'px '+face;c.lineWidth=3.5;c.strokeStyle='#032035';c.strokeText(text,0,0)
 c.fillStyle=color;c.fillText(text,0,0);c.restore()
}
export function ribbon(c,x,y,text,selected,size){
 c.save();c.translate(Math.round(x),Math.round(y))
 c.font='italic bold '+size+'px Georgia';c.textAlign='center';c.textBaseline='middle'
 const r=Math.ceil(c.measureText(text).width/2)+size*.81,h=size*.79
 const strip=c.createLinearGradient(-r,0,r,0)
 for(const [n,t] of [[0,'#a4612f'],[.07,'#f4ce8c'],[.25,'#ffebc1'],[.62,'#fff2ce'],[.94,'#ebc180'],[1,'#a86832']])strip.addColorStop(n,t)
 c.shadowColor='#00141aaf';c.shadowBlur=6;c.shadowOffsetY=3
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  line(c,[[r-11,1],[r+7,3],[r+15,17],[r+6,13],[r+8,20],[r-10,h+1]],'#3f2114',1.4,'#d79b56')
  line(c,[[r-12,h+2],[r-11,h-8],[r+1,h-1]],'#482817',1,'#7c4422');c.restore()
 }
 c.beginPath();c.moveTo(-r,-h+4);c.quadraticCurveTo(0,-h-6,r,-h+4)
 c.quadraticCurveTo(r-6,1,r-1,h+2);c.quadraticCurveTo(0,h-5,1-r,h+2);c.quadraticCurveTo(6-r,1,-r,-h+4);c.closePath()
 c.fillStyle=strip;c.fill();c.shadowColor='transparent';c.lineWidth=selected?3:1.5;c.strokeStyle=selected?amber:'#53331c';c.stroke()
 c.beginPath();c.moveTo(-r+4,-h+6);c.quadraticCurveTo(0,-h-3,r-4,-h+6);c.moveTo(-r+4,h-1);c.quadraticCurveTo(0,h-7,r-4,h-1);c.strokeStyle='#7c481790';c.lineWidth=.8;c.stroke()
 c.fillStyle=selected?'#882b18':'#2c2018';c.fillText(text,0,0);c.restore()
 return r
}
export function rose(c,x,y,k){
 c.save();c.translate(x,y);c.scale(k,k);c.lineJoin='round'
 disk(c,0,0,43,'#02182a99',ink,5);disk(c,0,0,43,null,gold,1.5);disk(c,0,0,36,null,gold)
 for(let i=0;i<48;i++){
  c.rotate(PI/24);line(c,[[0,-42],[0,i%3?-39:-36]],gold,1)
 }
 for(let j=0;j<2;j++)for(let i=0;i<4;i++){
  c.save();c.rotate(PI*.5*i+(1-j)*PI*.25)
  const d=j?55:34,b=j?8:5
  line(c,[[-b,-b],[0,-d],[b,-b],[0,0]],ink,2,gold)
  line(c,[[0,-d+5],[b-1,-b],[0,0]],'#59381f',1,'#64391e')
  c.restore()
 }
 disk(c,0,0,10,ink,gold,2);disk(c,0,0,3,gold)
 for(const [i,l] of ['N','E','S','W'].entries())legend(c,l,64*sin(i*PI*.5),-64*cos(i*PI*.5),gold,17)
 c.restore()
}
export function colorsOf(flag){return '#'+flag.toString(16).padStart(6,'0')}
export function pennant(c,x,y,color,k=1){
 c.save();c.translate(x,y);c.scale(k,k)
 line(c,[[0,2],[0,-27]],ink,3);line(c,[[0,2],[0,-27]],gold,1)
 line(c,[[1,-26],[11,-27],[22,-23],[18,-18],[21,-12],[10,-15],[1,-14]],ink,1.7,color)
 line(c,[[2,-24],[11,-25],[19,-22]],'#ffefbfbb',1)
 disk(c,0,-28,1.6,gold,ink);c.restore()
}
export function vessel(c,x,y,s,tint,k,selected){
 c.save();c.translate(x,y);c.scale(k,k)
 if(selected){
  disk(c,0,0,27,'#20e9c027',gold,2)
  c.setLineDash([2,5]);disk(c,0,0,31,null,'#fff4b9',1);c.setLineDash([])
 }
 // Keep the sails upright, with a heading tick and wake in true world space.
 c.save();c.rotate(-s.a)
 if(s.speed>.25)for(let i=-2;i<=2;i++){
  line(c,[[i*4,9],[i*5+1,17],[i*7-1,23],[i*8,26+Math.min(27,s.speed*2)-Math.abs(i)*6]],'#c4f7eead',1.35)
 }
 line(c,[[-4,-24],[0,-34],[4,-24]],ink,1.5,selected?amber:'#f9efd6')
 c.restore()
 if(Math.sin(s.a)>0)c.scale(-1,1)
 line(c,[[-23,6],[-14,7],[-3,8],[17,5],[23,2],[15,14],[4,16],[-15,15]],'#05182b',2.5,'#79432b')
 line(c,[[-21,8],[0,11],[18,7]],gold,1.65)
 line(c,[[-12,14],[10,13],[15,11]],ink,1.5)
 for(const z of [-9,5]){
  const d=z>0?-18:-13
  line(c,[[z,9],[z,d]],ink,2.5)
  line(c,[[z,9],[z,d]],gold,.8)
  line(c,[[z-8,d+4],[z+6,d+3],[z+5,-3],[z+7,3],[z-1,1],[z-10,3],[z-7,-3]],ink,1.5,tint)
  line(c,[[z-8,d+5],[z+5,d+4]],'#ffe4a5',1)
  line(c,[[z-6,d+6],[z-7,0],[z-4,-2],[z-3,d+6]],null,0,'#fff0d653')
 }
 line(c,[[13,3],[15,-10],[22,2]],ink,1.25,'#ffebb4')
 line(c,[[5,-18],[0,-21],[-8,-18],[0,-16]],ink,1,gold)
 c.restore()
}
export function insignia(c,x,y,attack){
 c.save();c.translate(x,y)
 if(!attack){
  line(c,[[-13,-10],[0,-14],[13,-10],[12,3],[7,10],[0,15],[-8,9],[-12,3]],ink,5,'#045368')
  line(c,[[-13,-10],[0,-14],[13,-10],[12,3],[7,10],[0,15],[-8,9],[-12,3]],gold,2,'#0d7286')
  line(c,[[0,12],[0,-11],[-10,-8],[-9,3]],null,0,'#53d6c1')
 }else for(const m of [-1,1]){
  c.save();c.scale(m,1);c.rotate(-.81)
  line(c,[[-2.5,12],[-2.5,-14],[0,-22],[2.5,-14],[2.5,12]],ink,1.5,'#fff3c8')
  line(c,[[-7,10],[7,10]],ink,5);line(c,[[-7,10],[7,10]],amber,2.5)
  line(c,[[0,12],[0,19]],ink,6);line(c,[[0,12],[0,19]],'#dc8d45',3);disk(c,0,20,3,gold,ink);c.restore()
 }
 c.restore()
}
