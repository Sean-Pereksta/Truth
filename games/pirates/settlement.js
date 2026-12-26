// The smaller waterfront districts share the destructible lots, cover and
// save keys of the original town. Keep the central marching lanes clear.
import {height,floor} from './terrain.js'
const {abs,min,max,sin,cos,PI,hypot}=Math
const terracotta=0xce6436,cream=0xffe5ba,salt=0xffedcf,cool=0x398981,oak=0x835132,
  tile=0xac4b2c,shadow=0x342830,stone=0xc8b495,gold=0xedb756
const sides=[-1,1]
const capitals=new Set([0,1,4,8,9,12,16,19,23,25,29])
export function developed(p){return capitals.has(p.id)||p.level>=4}
export function terraces(p,lots){
  if(!developed(p))return
  const r=p.r,royal=p.id===4
  function add(key,x,z,w,d,h,style){
    const base=floor(p,x,z)-.18
    if(abs(x)<15||hypot(x,z)>r*.71||base<2.1||
       lots.some(l=>abs(x-l.x)<(w+l.w)*.5+1.38&&abs(z-l.z)<(d+l.d)*.5+.94))return
    if(sides.some(n=>abs(height(p,x,z+n*d*.5)-base)>2))return
    const tower=style==='tower'
    lots.push({key,x,z,w,d,h,base,kind:tower?'barracks':style==='arcade'?'warehouse':'timber',
      hp:tower?920:style==='arcade'?670:410,style})
    return true
  }
  const side=p.id===0||p.id===4?-1:1
  for(const [u,v] of [[.274,.124],[.338,.17],[.396,.21],[.486,.28],[.49,.128],[.578,.171]]){
    if(add(40,side*u*r,v*r,7.15,6.76,royal?24.6:20.6,'tower'))break
  }
  // Side streets climb away from the market. Leave turning room and
  // clear paths from both landing beaches to the square.
  for(const d of sides){
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
      const k=41+(d>0?25:0)+i*5+j
      const x=d*(16.6+9.7*i),z=r*.516-j*8.9+.53*cos(k)
      if(z<r*.064||(!i&&z<r*.29+3))continue
      add(k,x,z,7.1+.31*sin(k),5.87,(j>1||royal?6.98:4.42)+.86*sin(k),j===0?'arcade':'town')
    }
    for(let i=0;i<(royal?3:2);i++){
      const x=d*(21.3+10.14*i),z=r*.521+9.19
      add(92+(d>0?3:0)+i,x,z,7.9,6.07,i===0?7.15:4.87,i?'town':'arcade')
    }
  }
}

function arch(t,x,y,z,r,h,depth,tone,detail){
  const at=(a,f,d=0)=>[x+f*cos(a),y+h+f*sin(a),z+d]
  t.box(x,y+h*.5,z,2*r,h,.12,shadow)
  for(let j=0;j<8;j++){
    const a=j*PI/8,b=a+PI/8
    t.face([x,y+h,z+.07],at(a,r,.07),at(b,r,.07),null,shadow)
    t.face(at(a,r),at(b,r),at(b,r+.2),at(a,r+.2),tone)
  }
  if(!detail)return
  for(const s of sides){
    t.box(x+s*(r+.112),y+h*.5,z+.092,.23,h+.041,depth,tone)
    t.box(x+s*(r+.122),y+.17,z+.13,.36,.35,depth+.12,stone)
    t.box(x+s*(r+.122),y+h,z+.121,.39,.21,depth+.08,cream)
  }
  t.box(x,y+h+r+.078,z+.084,.26,.28,.22,salt)
}

export function belfry(t,p,l,detail){
  const {x,z,w,d,h,base:y}=l,F=z+d*.5,mid=y+h-11,roof=y+h-4.72
  const box=t.box.bind(t),tube=t.tube.bind(t)
  const stucco=p.id===4?0xffefcc:0xffdca4
  box(x,(y+mid-1)*.5,z,w,mid-y+1,d,stucco)
  box(x,y+.59,z,w+.32,1.66,d+.32,stone)
  box(x,mid-.033,z,w+.51,.34,d+.51,cream)
  box(x,mid+.21,z,w+.75,.23,d+.75,tile)
  const side=w*.742,front=z+side*.5
  box(x,(mid+roof)*.5,z,side,roof-mid,side,stucco)
  for(const [H,f,c] of [[.32,.19,cream],[.61,.09,terracotta],[.71,.28,salt]]){
    box(x,roof+H-.64,z,side+H*.8,f,side+H*.8,c)
  }
  for(const s of sides){
    box(x+s*(w*.5-.22),.5*(y+mid),F,.44,mid-y,.38,salt)
    box(x+s*(side*.5-.18),.5*(mid+roof),front,.37,roof-mid,.3,salt)
    box(x+s*side*.5,mid+2.97,z,.14,3.31,1.74,shadow)
  }
  arch(t,x,mid+1.48,front+.01,1.02,2.03,.24,cream,detail)
  arch(t,x,y+.49,F+.012,1.35,3.08,.41,cream,detail)
  const dial=mid-2.12
  tube([x,dial,F],[x,dial,F+.19],1.04,1.04,oak,12)
  tube([x,dial,F+.17],[x,dial,F+.24],.926,.927,salt,12)
  tube([x,dial,F+.3],[x-.45,dial+.46,F+.3],.083,.056,shadow,6)
  tube([x,dial,F+.3],[x+.32,dial+.12,F+.3],.074,.065,shadow,5)
  // Bronze bell framed by pilasters, and the terracotta dome.
  tube([x,mid+2.29,front+.32],[x,mid+3.51,front+.32],.633,.222,gold,9)
  tube([x,mid+2.11,front+.32],[x,mid+2.27,front+.32],.706,.61,0xbf772f,9)
  const dome=(a,r,h)=>[x+r*cos(a),roof+h,z+r*sin(a)]
  for(let i=0;i<12;i++){
    const a=i*PI/6,b=a+PI/6
    for(let j=0;j<4;j++){
      const rim=(ang,k)=>dome(ang,2.98*cos(k*PI/8),.24+3.17*sin(k*PI/8))
      t.face(rim(a,j),rim(b,j),rim(b,j+1),rim(a,j+1),i%3===0?0xe1562d:0xd94c24)
      if(detail&&i%2===0)tube(rim(a,j),rim(a,j+1),.064,.044,0xffad54,4)
    }
  }
  tube([x,roof+3.29,z],[x,roof+4.81,z],.269,.024,gold,8)
}

export function balconies(t,l,detail,paint){
  const {x,z,w,d,h,base:y,key,kind,style}=l,F=z+d*.5
  const upper=h>5.6,jetty=style==='arcade'||kind==='warehouse'
  if(jetty){
    for(let i=-1;i<=1;i++)arch(t,x+i*w*.305,y+.34,F+.216,w*.116,1.86,.39,cream,detail)
    t.box(x,y+3.34,F+.31,w+.33,.23,.89,0xe99353)
  }
  if(!detail)return
  if(upper){
    const cloth=key%2?cool:0x953e33
    for(let i=-1;i<=1;i++){
      const u=x+w*.281*i,H=y+h-2.19
      t.box(u,H,F+.094,.94,1.73,.18,0x243338)
      t.box(u,H,F+.204,.067,1.67,.095,gold)
      t.box(u,H+.23,F+.204,.97,.07,.095,0xe3bf8c)
      t.box(u,H-.932,F+.242,1.62,.164,.64,cream)
      for(const s of sides)t.box(u+s*.614,H,F+.136,.29,1.78,.22,cloth)
      if((key+i)%2===0){
        t.box(u,H-.84,F+.616,1.39,.26,.31,tile)
        for(let j=0;j<6;j++){
          const a=u-.52+j*.208,b=H-.71+.082*sin(j*5)
          t.box(a,b,F+.655,.27,.22,.31,0x669831)
          t.box(a,b+.129,F+.753,.172,.167,.143,key%2?0xf93c51:0xe352a2)
        }
      }
    }
  }
  // Deep eaves, small ridge tiles and projecting corbels catch the sun.
  t.box(x,y+h-.33,F+.19,w+.45,.196,.34,salt)
  for(let j=-3;j<=3;j++)t.box(x+w*.146*j,y+h-.424,F+.23,.131,.23,.396,oak)
  if(!upper&&key%3===0)t.box(x,y+3.44,F+.044,1.68,.44,.06,paint)
}

export function dock(p,t,detail){
  if(!developed(p))return
  const r=p.r,z=r+.6,width=min(40,r*.46)
  const box=t.box.bind(t),tube=t.tube.bind(t)
  const h=2.124
  box(0,h-.344,z,width,.32,3.91,0x57331e)
  for(const d of sides){
    const end=width*.5
    const count=detail?Math.round((end-2.89)/.52):1
    const piece=(end-2.89)/count
    for(let i=0;i<count;i++){
      box(d*(2.915+piece*(i+.5)),h-.092,z,piece-.014,.18,3.71,[0xab714e,0xb3794c,0xbf8a60][i%3])
    }
    for(let k=4;k<end+1;k+=3.81){
      for(const u of sides){
        const x=d*k,Z=z+u*1.853
        box(x,.16,Z,.41,5.67,.417,oak)
        box(x,2.72,Z,.424,.255,.45,0xc39c6f)
        if(k>5&&detail)tube([x,1.48,Z],[x-3.77*d,-.37,Z],.132,.126,oak,5)
      }
    }
    for(let j=0;j<(detail?4:2);j++){
      const x=d*(end-1.1-1.42*j)
      box(x,2.766,z-.24,1.292,1.25,1.29,0xa37248)
      box(x,3.427,z-.24,1.317,.12,1.31,oak)
      if(detail)for(const a of sides)box(x+a*.47,2.77,z+.413,.13,1.22,.112,0x402720)
    }
    if(d===1&&detail){
      // A simple cargo derrick over the timber stage.
      const x=end-5.29
      tube([x,h,z],[x,9.42,z],.23,.154,oak,8)
      tube([x,3.11,z],[x+5.26,7.38,z],.212,.092,oak,8)
      tube([x,9.37,z],[x+5.22,7.42,z],.052,.044,0x39292a,4)
      tube([x+5.22,7.42,z],[x+5.22,4.33,z],.041,.046,0x39292a,5)
      tube([x+5.22,4.43,z],[x+5.22,4.16,z],.134,.184,gold,6)
    }
  }
}
