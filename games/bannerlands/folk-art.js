// The three northern kits share the levy rig's scale, camera, cloth mask and
// pose numbers. Bake only the cells actually seen and keep them in the normal
// evictable atlas. No animated objects, canvas readbacks or downloads per unit.
export function folkKit(type){
  return type==='freefolk_spear'||type==='freefolk_slinger'||type==='freefolk_archer';
}

const coal=0x251d20,boot=0x4a3027,hide=0x905637,oak=0xb87540,rawhide=0xd5a36a;
const bone=0xffedc9,skin=0xdb9869,cloth=0x1545ce,fold=0x112d85;
const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const sides=[-1,1],tau=Math.PI*2;

// Orthographic depth-tested tapered limbs. Only a single small scratch
// surface survives a bake, shared across headings, teams and detail levels.
let depth,pigment,dimension=0;
function painter(angle,scale,fall,tilt){
  const n=Math.ceil(156*scale)+5,size=n*2;
  if(size>dimension){
    dimension=size;
    depth=new Float32Array(size*size);
    pigment=new Uint32Array(size*size);
  }
  depth.fill(-1000,0,size*size);
  const cs=Math.cos(angle),sn=Math.sin(angle),cn=Math.cos(fall),sf=Math.sin(fall);
  const ct=Math.cos(tilt),st=Math.sin(tilt);
  let left=size,right=0,top=size,bottom=0;
  function project([x,y,z]){
    const a=x*cn-z*sf,b=z*cn+x*sf,d=y*ct+b*st;
    const up=b*ct-y*st+Math.abs(sf)*12,front=a*sn+d*cs;
    return [n+scale*(a*cs-d*sn),n+scale*(front*.46-up*.888),scale*(front*.888+up*.46)];
  }
  function limb(a,b,r,color,end=r){
    const [x,y,z]=project(a),[ex,ey,ez]=project(b);
    const dx=ex-x,dy=ey-y,dz=ez-z,inv=1/(dx*dx+dy*dy||1);
    const radius=Math.max(.52,r*scale),change=Math.max(.38,end*scale)-radius;
    const pad=Math.max(radius,radius+change)+.5;
    const x0=Math.floor(Math.min(x,ex)-pad),x1=Math.ceil(Math.max(x,ex)+pad);
    const y0=Math.floor(Math.min(y,ey)-pad),y1=Math.ceil(Math.max(y,ey)+pad);
    left=Math.min(left,x0);top=Math.min(top,y0);right=Math.max(right,x1);bottom=Math.max(bottom,y1);
    const red=color>>16,green=(color>>8)&255,blue=color&255;
    for(let j=y0;j<=y1;j++){
      const ry=j-y,row=j*size;
      for(let i=x0;i<=x1;i++){
        const rx=i-x,t=Math.max(0,Math.min(1,(rx*dx+ry*dy)*inv));
        const u=rx-t*dx,v=ry-t*dy,rad=radius+change*t;
        const h2=rad*rad-u*u-v*v;
        if(h2<=0)continue;
        const k=row+i,h=Math.sqrt(h2),value=z+dz*t+h;
        if(value<=depth[k])continue;
        depth[k]=value;
        const light=Math.max(0,(-.49*u-.73*v+.475*h)/rad);
        const shade=.46+.53*light-.16*v/rad;
        const rim=7+Math.max(0,.38-h/rad)*48;
        pigment[k]=Math.min(255,red*shade+rim+10*light)<<16|
          Math.min(255,green*shade+rim+4*light)<<8|Math.min(255,blue*shade+rim);
      }
    }
  }
  function ball(p,r,color){limb(p,p,r,color);}
  function capture(){
    left--;top--;right++;bottom++;
    if(left<1||top<1||right>=size-1||bottom>=size-1)throw Error('Free Folk frame outside its cell');
    const w=right-left+1,h=bottom-top+1,data=new Uint8ClampedArray(w*h*4);
    for(let y=top,o=0;y<=bottom;y++)for(let x=left;x<=right;x++,o+=4){
      const k=y*size+x,z=depth[k],l=depth[k-1],r=depth[k+1],u=depth[k-size],b=depth[k+size];
      if(z===-1000){
        if(Math.max(l,r,u,b)>-1000){data[o]=15;data[o+1]=11;data[o+2]=12;data[o+3]=scale<.7?74:139;}
        continue;
      }
      const shade=1-.15*((l>z+2)+(r>z+2)+(u>z+2)+(b>z+2));
      const rgb=pigment[k],grain=((Math.imul(x,251892251)^Math.imul(y,754713871))>>>28)-8;
      data[o]=(rgb>>16)*shade+grain;
      data[o+1]=(rgb>>8&255)*shade+grain;
      data[o+2]=(rgb&255)*shade+grain;
      data[o+3]=255;
    }
    return {data,w,h,ax:n-left,ay:n-top};
  }
  return {limb,ball,capture};
}

export function folkFrame(type,pose,heading,divisor=1){
  const spear=type==='freefolk_spear',bow=type==='freefolk_archer';
  const walk=pose>=15&&pose<31,run=walk&&pose>=23,guard=pose>=3&&pose<=5;
  const strike=pose>=31&&pose<46,step=strike?(pose-31)%5:-1;
  const variant=strike?Math.floor((pose-31)/5):0;
  const fallen=pose>=46,fall=fallen?[.43,1.08,1.53][(pose-46)%3]:0;
  const impact=pose===6,cheer=pose===9;
  const {limb,ball,capture}=painter(heading*tau/32,.88/divisor,pose>=52?-fall:fall,pose>=49&&pose<52?fall*.41:0);
  const phase=walk?(pose-15)*tau/8:0,gait=Math.sin(phase);
  const bend=guard?6:pose===8?5:strike?3:0;
  const drive=strike?[0,-2,9,6,3][step]:run?7:impact?-7:0;
  const bob=walk?Math.cos(phase*2)*(run?2.6:1.4):pose===1?1.3:0;
  const hips=[0,0,48+bob-bend],chest=add(hips,2+drive,0,27-Math.abs(drive)*.23);
  const head=add(chest,2,pose===2?2:0,17);
  const fur=spear?0xb2997b:bow?0x787568:0x9e5431;
  const tips=spear?0xf4dfb5:bow?0xbebfb1:0xe09a59;
  const pelt=spear?0x78513c:bow?0x424838:0x73362a;
  // Boots, wrapped gaiters and knees share the standard eight-step cycle.
  for(const s of sides){
    const heel=[s*(walk?gait*(run?23:15):strike||guard?-13:5),s*(guard?13:8),
      5+(walk?Math.max(0,s*Math.cos(phase))*(run?17:10):0)];
    const thigh=add(hips,0,s*7,-2),knee=add(mix(thigh,heel,.5),6+bend+heel[2]*.31,0,1);
    limb(thigh,knee,7,boot,5.8);
    limb(knee,heel,5.1,hide,4);
    limb(heel,add(heel,8,0,-1),5.2,boot,4.2);
    limb(mix(heel,knee,.57),mix(heel,knee,.68),5.8,fur);
    for(const sign of sides)limb(add(heel,4,sign*3,2),add(mix(heel,knee,.6),5,-sign*3,0),.9,rawhide);
  }
  // Split hide panels trail the gait. A broad sash shows the player's color
  // from the front as well as behind a company marching away.
  limb(hips,chest,10,pelt,13);
  for(let i=0;i<12;i++){
    const a=i*tau/12,x=Math.cos(a),y=Math.sin(a);
    const hem=add(hips,x*13+y*gait*5,y*15,-10-(i%3)*3);
    limb(add(hips,x*7,y*9,5),hem,5.5,i===0||i===6?cloth:i%2?hide:pelt,2.8);
    limb(add(hem,0,0,4),add(hem,x*2,y*2,-4),3.31,i===0?fold:i%2?fur:hide,.3);
  }
  limb(add(hips,0,-6,6),add(hips,0,6,6),10.3,boot);
  ball(add(hips,11,0,6),3.7,rawhide);
  for(const s of sides){
    limb(add(chest,6,12*s,3),add(hips,11,-7*s,10),1.9,rawhide);
    limb(add(hips,-7,s*13,8),add(hips,-9,s*15,0),4.6,hide,5.7);
    ball(add(hips,-8,s*20,2),1.4,bone);
  }
  for(let j=-4;j<=4;j++){
    const hem=add(hips,-17-Math.max(0,drive)-gait*2,j*4,Math.abs(j)*4-16+bob+(j%2)*3);
    limb(add(chest,-9,j*3.2,0),hem,5,j%2?fold:cloth,2.6);
    limb(add(hem,-1,0,3),add(hem,-2,0,-5),2.88,pelt,.42);
  }
  const badge=add(mix(chest,hips,.55),-17-Math.max(0,drive)*.7,0,2);
  for(const s of sides)limb(add(badge,0,6*s,6),add(badge,-3,-5*s,-7),1.28,boot);
  if(bow){
    const rim=add(chest,-16,13,10);
    limb(add(hips,-21,-9,0),rim,5.1,hide,6.1);
    ball(rim,6.3,rawhide);
    for(let i=-2;i<=2;i++){
      const fletch=add(rim,-6+i*2,7+i*2,13+3*(i%2));
      limb(add(rim,i,0,0),fletch,.95,oak);
      limb(add(fletch,2,-3,-6),fletch,1.7,bone,1);
    }
  }

  // Set the grip in the same coordinate system as the shoulders. Windup,
  // contact, recovery and the empty sling all follow the simulated attack.
  let left=add(chest,9+gait*8,-17,-20),right=add(chest,12-gait*6,17,-15);
  if(spear){
    const low=strike||guard||run||fallen||pose===11;
    right=add(chest,strike?drive-5:2,16,cheer?15:strike?-12+variant*4:-18);
    const angle=low?(strike?.23-.08*variant-.14*(step===2):.16):.9+.04*bob;
    const shaft=t=>add(right,t*Math.cos(angle),t*-.09,t*Math.sin(angle));
    if(low)left=shaft(23);
    limb(shaft(-33),shaft(59),1.97,oak,1.68);
    limb(shaft(58),shaft(70),2.6,rawhide,.1);
    for(let i=0;i<4;i++)limb(shaft(49+2.4*i),shaft(50+2.4*i),2.35,i%2?boot:bone);
    limb(shaft(48),add(shaft(48),-6,3,-12),2.2,cloth,.63);
  }else if(bow){
    const draw=strike?[14,26,6,5,4][step]:10;
    left=add(chest,strike?25:21+gait*3,-11,strike?3:-10);
    const slope=strike?(variant-1)*.18:-.46;
    const bowPoint=(d,h)=>add(left,d-h*slope,h*.24,h+d*slope);
    const string=bowPoint(-draw,0);
    right=add(string,0,12,1);
    if(strike&&step>=3)right=add(chest,-4,17,8);
    for(const s of sides){
      const middle=bowPoint(-3,s*20),end=bowPoint(-9-draw*.28,s*36);
      limb(left,middle,2.25,oak,1.8);
      limb(middle,end,1.86,rawhide,1.24);
      limb(end,string,.68,bone);
      ball(end,1.53,bone);
    }
    if(step===0||step===1){
      limb(string,bowPoint(11,0),.96,rawhide);
      limb(bowPoint(10,0),bowPoint(15,0),2.2,bone,.23);
    }
  }else{
    // Split leather cords, stone cradle, then a trailing loose end.
    const release=step>=2,turn=strike?[-2.64,-1.4,.35,1.18,1.8][step]:-1.03+gait*.25;
    right=add(chest,strike?[-12,-3,22,24,19][step]:0-gait*5,27,
      strike?[5,19,11,-2,-11][step]:cheer?19:fallen?-22:4+bob);
    if(strike)left=add(chest,step<2?23:-4,-19,-7);
    const cup=add(right,Math.cos(turn)*31,3,-Math.sin(turn)*31);
    for(const s of sides){
      const mid=add(mix(right,cup,.5),4*s*Math.sin(turn),s*2,4*s*Math.cos(turn));
      if(release&&s===1){limb(cup,add(cup,-16,3,-16),1.1,rawhide,.72);continue;}
      limb(right,mid,1.1,rawhide);
      limb(mid,cup,1.1,bone);
    }
    ball(cup,release?2.8:4.7,boot);
    if(!release)ball(add(cup,1,1,2),3.56,0xbab5a7);
  }
  for(const s of sides){
    const arm=add(chest,0,s*14,0),hand=s<0?left:right;
    const len=Math.hypot(arm[0]-hand[0],arm[1]-hand[1],arm[2]-hand[2]);
    const bend=Math.sqrt(Math.max(1,17*17-len*len/4));
    const elbow=add(mix(arm,hand,.5),-.44*bend,s*.56*bend,-.69*bend);
    limb(arm,elbow,6.5,hide,4.8);
    limb(elbow,hand,5.1,boot,3.7);
    limb(mix(elbow,hand,.25),mix(elbow,hand,.67),5.1,rawhide,4.2);
    ball(hand,4.48,skin);
    ball(add(arm,0,s*1.5,2),8.46,fur);
  }
  // Layer overlapping tufts over each shoulder and all around the collar.
  for(let i=0;i<18;i++){
    const a=i*tau/18,x=Math.cos(a),y=Math.sin(a);
    limb(add(chest,9*x,16*y,6),add(chest,16*x,22*y,-6-(i%3)*3),
      5.4,i%3===0?tips:i%3===1?fur:pelt,.64);
    limb(add(chest,11*x,17*y,8),add(chest,17*x+3*y,24*y-3*x,-(i%4)*2),
      4.4,i%3?fur:tips,.28);
  }
  for(const s of sides)limb(add(chest,13,s*7,4),add(chest,16,s*5,-6),2.33,bone,.47);
  ball(add(chest,14,0,2),3.8,cloth);
  // Pale wolf hood, moss-green hunter's cowl and uncovered auburn knot
  // keep the silhouettes readable even when the equipment points away.
  const hood=spear?0xa9987e:bow?0x596044:0x6b2916;
  ball(add(head,-3,0,1),12.2,hood);
  ball(add(head,3,0,-1),9.97,skin);
  limb(add(head,5,0,-6),add(head,10,0,-14),7.53,bow?coal:0x6f321c,3.1);
  for(const s of sides){
    limb(add(head,1,s*8,4),add(head,0,s*11,-10),4.1,hood,2.5);
    limb(add(head,11,s*2,2),add(head,10,s*6,2.8),1.6,coal);
    ball(add(head,11.8,s*3.7,.25),1.2,coal);
    if(spear){
      limb(add(head,-3,s*7,8),add(head,-5,s*10,17),4.7,tips,.33);
      ball(add(head,6,s*5,10),1.5,coal);
    }
  }
  limb(add(head,12,0,1),add(head,14,0,-3),1.96,skin);
  if(spear){
    ball(add(head,4,0,10),7.4,fur);
    ball(add(head,10,0,9),5.1,tips);
    ball(add(head,14,0,10),2.5,coal);
  }else if(bow){
    limb(add(head,-9,0,1),add(head,-18,0,14),8.8,hood,.45);
    limb(add(head,5,-6,8),add(head,5,6,8),4.25,hood);
  }else{
    limb(add(head,-2,-7,7),add(head,-2,7,7),5.83,0x85351b);
    ball(add(head,-6,0,11),4.3,cloth);
    ball(add(head,-9,0,16),5.4,0x87351a);
    limb(add(head,10,-7,6),add(head,10,7,6),2.28,cloth);
  }
  return capture();
}
