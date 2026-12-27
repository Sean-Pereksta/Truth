// Irregular folded backs of rock, low scrub and clustered flowering trees.
// All vertex tints, shadow gradients and silhouettes go in the town batch.
import {floor} from './terrain.js'
const {PI,min,max,abs,sin,cos}=Math
const tau=2*PI
const foliage=[0x206449,0x408538,0x619b38,0x7ea831,0xa0b939]
const bloom=[[0xa02b40,0xe74d54,0xff7771],[0xc56b1c,0xffac24,0xffdf52],[0x8e245f,0xc73470,0xff7d99]]

export function outcrop(t,x,y,z,w,h,d,col,k=7,island){
 const angle=7.4*x-z
 const top=[x+.22*w*sin(angle),y+h,z+.18*d*cos(angle)]
 const toe=[],crest=[]
 for(let i=0;i<k;i++){
  const a=tau*i/k+angle,b=.82+.2*sin(i*15.614+z)
  const X=w*cos(a),Z=d*sin(a),p=b*(.74+.23*sin(48.144*i+x))
  const a0=x+X*b*1.27,b0=z+Z*b*1.28
  const sole=island?min(y-h*.58,floor(island,a0,b0)-h*.28-.23):y-h*.91
  toe.push([a0,sole,b0])
  crest.push([x+X*p+.12*w*sin(y),y+h*(.58+.19*sin(i*58+z)+.13*cos(a*2)),z+Z*p])
 }
 for(let i=0;i<k;i++){
  const j=(i+1)%k
  const shade=.91+.15*sin(i*15.26+z)+.23*cos(tau*i/k+angle)
  t.face(toe[j],toe[i],crest[i],null,col,.8*shade)
  t.face(toe[j],crest[i],crest[j],null,col,.97*shade)
  t.face(crest[j],crest[i],top,null,col,shade*1.24)
 }
}
function crown(t,x,y,z,w,h,d,color,angle,k){
 // Offset a rounded cap over a tucked-in, self-shadowed skirt. Angle
 // each facet separately so the sun catches the edges in broad patches.
 const fine=w<.36
 const base=[x,y-h*.86,z]
 const top=[x+.25*w*cos(angle),y+h,z+.2*d*sin(angle)]
 const ring=[],cap=[]
 for(let i=0;i<k;i++){
  const a=tau*i/k+angle,b=1+.18*sin(4*a+z)
  ring.push([x+w*b*cos(a),y+h*(-.16+.19*cos(2*a+y)),z+d*b*sin(a)])
  cap.push([x+w*.765*cos(a+.19),y+h*(.54+.19*sin(3*a+y)),z+d*.73*sin(a+.19)])
 }
 for(let i=0;i<k;i++){
  const j=(i+1)%k
  const tint=.88+.18*cos(tau*i/k+angle)+.106*sin(i*1.93+x)
  t.face(base,ring[i],ring[j],null,color,tint*.55,fine)
  t.face(ring[j],ring[i],cap[i],cap[j],color,tint*.87,fine)
  t.face(cap[j],cap[i],top,null,color,tint*1.38,fine)
 }
}
export function thicket(t,x,y,z,w,detail,flower=0){
 const phase=y*.49+x*.31+z
 const size=w*(.87+.18*sin(phase))
 const colors=flower?bloom[flower-1]:foliage
 const band=sin(phase*4.19)>0?1:0
 const k=detail?6:4
 crown(t,x,y+.21*size,z,w,.58*size,.93*w,foliage[band],phase,k)
 for(let i=0;i<(detail?5:2);i++){
  const a=i*2.4+phase
  const radius=w*(.47+.13*sin(a+1.51)+.096*cos(i*14.17))
  const r=w*(.71-i*.123)
  const slot=flower?(i%3):min(4,1+band+Math.floor(i*.5))
  crown(t,x+r*cos(a),y+size*(.23+i*.124),z+r*sin(a),radius,radius*.81,radius*.84,colors[slot],a,k)
 }
}
export function herb(t,x,y,z,r,flower){
 const phase=x*.8+z*.47
 for(let j=0;j<9;j++){
  const a=j*2.398+phase,b=r*(.88+.31*sin(a+2.7))
  const pt=(u,h,v)=>[x+b*(cos(a)*u-sin(a)*v),y+b*h,z+b*(sin(a)*u+cos(a)*v)]
  const m=pt(.37,.45,0),tip=pt(.93,.5+.37*sin(a*2),0)
  const leaf=j%3+1
  for(const d of [-1,1]){
   t.face(pt(0,-.12,0),pt(.38,.34,d*.177),tip,m,foliage[leaf],d>0?1:.77)
  }
  if(flower&&j%2)crown(t,...pt(.61,.66,0),.177*r,.144*r,.15*r,bloom[flower-1][j%3],a,4)
 }
}

// Bake an irregular contact shadow directly into the terrain vertices.
// It remains attached to the ground even when the moving shadow frustum
// is over the player's ship a hundred metres off the beach.
export function occlusion(coast,step,n){
 return (x,z,width,depth,widthShade=.41)=>{
  const i0=max(0,Math.floor((x-width)/step+n/2)),i1=min(n,Math.ceil((x+width)/step+n/2))
  const j0=max(0,Math.floor((z-depth)/step+n/2)),j1=min(n,Math.ceil((z+depth)/step+n/2))
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const k=3*(i+j*(n+1)),u=(coast.pos[k]-x)/width,v=(coast.pos[k+2]-z)/depth
   const fade=1-widthShade*max(0,1-u*u-v*v)
   for(let h=0;h<3;h++)coast.col[k+h]*=fade
  }
 }
}
