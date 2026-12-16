import * as T from './three.module.js';

// A loft through beveled elliptical sections, in millimetres. Duplicate the
// long edges for clean planes, sharing the joints between sections. The
// width axis follows each bend so the finger pads never twist inside out.
const octagon=[[.67,1],[-.67,1],[-1,.56],[-1,-.56],[-.67,-1],[.67,-1],[1,-.56],[1,.56]];
function loft(p,tone,rows,digit=0,root=null){
  const guide=[0,1,0];
  const centres=rows.map(([x,y,z])=>new T.Vector3(x,y,z).multiplyScalar(.001));
  const last=rows.length-1;
  const up=new T.Vector3(...guide);
  const loops=rows.map(([, , ,width,height],i)=>{
    const axis=centres[Math.min(i+1,last)].clone().sub(centres[Math.max(0,i-1)]).normalize();
    const side=axis.clone().cross(up).normalize();
    up.crossVectors(side,axis);
    return octagon.map(([a,b])=>centres[i].clone()
      .addScaledVector(up,a*width*.001).addScaledVector(side,b*height*.001).toArray());
  });
  p.swatch(.08);
  for(let k=0;k<8;k++){
    const l=(k+1)%8;
    for(let i=root?1:0;i<=last;i++){
      const shade=rows[i][5]??1;
      const a=p.vertex(loops[i][k],tone,k/8,i/last,shade);
      p.vertex(loops[i][l],tone,(k+1)/8,i/last,shade);
      if(i===1&&root){
        const b=root.corners[k],c=root.corners[l];
        if(k===0||k===4){
          const mid=k?root.front:root.back;
          p.i.push(b,mid,a,mid,c,a+1,mid,a+1,a);
        }else p.i.push(b,c,a+1,b,a+1,a);
      }else if(i)p.i.push(a-2,a-1,a+1,a-2,a+1,a);
    }
  }
  if(!root)p.patch(tone,loops[0].reverse());
  p.patch(tone,loops[last]);
  // The nail bed follows the faceted tip, including the crook of the
  // thumb. Cut a soft arc at the root, with a narrow lighter free edge.
  if(p.detail&&digit){
    const start=digit<0?4:0;
    const nail=[tone[0].clone().lerp(new T.Color(0xffba85),.27),4];
    const half=(i,side,k)=>{
      const a=loops[i][start],b=loops[i][start+1];
      return a.map((u,j)=>u+(b[j]-u)*(.5+.5*side*k)+(u+b[j]-2*centres[i].getComponent(j))*.026);
    };
    const rings=[[last-4,.43,.82],[last-3,.77,1.01],[last-2,.89,1.09],[last-1,.61,1.25]];
    for(const [i,width,shade] of rings){
      const a=p.vertex(half(i,-1,width),nail,0,(i-last+4)/3,shade);
      p.vertex(half(i,1,width),nail,1,(i-last+4)/3,shade);
      if(i>last-4)p.i.push(a-2,a-1,a+1,a-2,a+1,a);
    }
  }
}

// The last cross section splits into four octagons. Adjacent roots share
// the web between them and each finger continues from the very same
// vertices. Tendons fan out from the wrist to the four round knuckles.
// The underside has a shallow hollow between the two padded edges.
const bell=x=>Math.exp(-x*x);
function palm(p,skin,closed){
  // centre, wrist distance, width, depth, occlusion, blend to finger arc
  const rows=closed?[
    [0,0,94,33,28,.74,0],[5,0,76,40,29,.83,0],[11,0,63,47,31,.91,0],
    [19,0,53,51,31,.948,0],[28,0,40,54,30,.964,0],[36,0,28,57,28,.96,0],
    [42,0,14,58,25,.976,.11],[45,0,4,58,23,.99,.23],[47,0,-7,58,21,.999,.53],
    [47,0,-14,58,19,.985,.76],[45,0,-22,58,17,.97,1]
  ]:[
    [0,-4,96,34,29,.75,0],[0,-4,75,40,29,.84,0],[1,-5,63,44,29,.91,0],
    [6,-6,48,47,27,.94,0],[9,-6,29,51,26,.96,0],[12,-7,10,55,25,.98,0],
    [13,-7,-4,56,24,.98,.12],[15,-7,-14,56,23,.98,.58],[15,-7,-22,56,22,.99,.81],
    [15,-7,-28,56,21,1,1],[15,-7,-34,56,19,.985,1]
  ];
  const base=p.p.length/3,n=16,loop=2*(n+1);
  p.swatch(.128);
  const cap=[];
  let first;
  for(let i=0;i<rows.length;i++){
    const [x,y,z,w,d,shade,split]=rows[i],t=i/(rows.length-1);
    first=p.p.length/3;
    for(let j=0;j<loop;j++){
      const back=j<=n,k=back?j:loop-1-j;
      // Spread the pad under the thumb toward the heel of a clenched
      // hand. The open pose keeps the thinner web by the index finger.
      const pad=back?0:Math.min((16-k)/2,k/14)*bell((i-4.5)/2);
      const u=k/8-1-pad*(closed?.68:.24);
      const dome=Math.sqrt(1-.92*Math.pow(u,4));
      const u2=u*u;
      const across=k%4,peak=[0,.72,1,.72][across];
      const arc=bell((z-10)/51);
      const joint=bell((z+(closed?13:24))/16);
      const top=bell((u-.24)*2.2);
      let ridge=0;
      for(let f=0;f<4;f++){
        const axis=(f*.5-.75)*(.73+.27*Math.min(1,(94-z)/89));
        ridge+=bell((u-axis)/(.139+.06*joint));
      }
      const cord=arc*(ridge-.42);
      const knuckle=joint*(peak-.49);
      const bridge=back?dome*d+cord*(closed?4:5.3)+knuckle*(closed?7.6:12.8):
        -dome*d+3.9*arc*bell(u*2.3)-4.8*arc*bell((u-.59)*4)-(closed?10:3)*pad;
      const contour=split*(closed?top-1.6*u2:top*4-5.2*u2)+(back?0:split*(1.1-peak)*3);
      const pt=[(x+bridge+contour)*.001,(y+w*u)*.001,
        (z+split*((closed?7.6:11.6)*u2-3.7*u-2.1*top+(1-peak)*2.7))*.001];
      const light=back?(.225*cord+.238*knuckle):-.112+.092*arc*u2;
      const a=p.vertex(pt,skin,j/loop,t,shade+light);
      if(i){
        // Leave room for the thumb pad between the wrist and index.
        if(i>3&&i<=6&&j>17&&j<=19)continue;
        const b=j?a-1:first+loop-1;
        p.i.push(b-loop,b,a,b-loop,a,a-loop);
      }else cap.push(pt);
    }
  }
  p.patch(skin,cap);
  const roots=Array.from({length:4},(_,j)=>{
    const left=first+4*(3-j),inside=first+loop-1-4*(3-j);
    return {corners:[left+3,left+1,left,inside,inside-1,inside-3,inside-4,left+4],
      back:left+2,front:inside-2};
  });
  const a=base+6*loop+17,b=a-loop,c=b-loop,d=c-loop;
  return {roots,thumb:{corners:[a,a+2,b+2,c+2,d+2,d,c,b],back:a+1,front:d+1}};
}

// Knuckles, pads and the web of the thumb belong to the same palm mesh.
// The grip runs down local Y. The free fingers curl towards local +X on
// the left hand, with a shorter arc and more flex on the little finger.
export function sculptHand(p,skin,s,closed){
  const {roots,thumb}=palm(p,skin,closed);
  if(closed){
    for(let j=0;j<4;j++){
      const y=43-29*j,r=[14.9,15.25,14.5,13.2][j],h=j===3?8:j===0?2:0;
      const offset=[-1,2,0,-5][j];
      loft(p,skin,[
        [46,y,-20+h,r,18,.93],[43,y,-32+h,r*.995,17],[31,y,-43.5+h,r,15,.95],
        [-5,y,-46+h,r*.94,13,.87],[-23,y-1,-43+h,r*.96,14.4,.96],
        [-35,y-1,-36+h,r*1.02,15.4,1.04],[-42,y-1,-27+h,r,16.3,1.11],
        [-44,y-2,-20+h,r*.936,14.4,.94],[-44,y-2,-15+h,r*.892,12.5,.77],
        [-45,y-1,-10+h,r*.928,12.9,.95],[-46,y,-4+h,r*.954,14.25,1.08],
        [-46,y+1,2+h,r*.972,14.4,1.11],[-45,y+1,8+h,r*.912,12.7,.88],
        [-44,y+1,11+h+offset*.3,r*.889,11.81,.84],
        [-43,y+1,15+h+offset*.4,r*.901,12.5,.99],[-40,y+1,20+h+offset*.66,r*.851,11.92,1.03],
        [-37,y+2,24+h+offset,r*.76,10.6,.98],[-34,y+2,27+h+offset,r*.68,7,.82],
        [-32,y+2,29+h+offset,r*.35,4.5,.72]
      ],1,roots[j]);
    }
    loft(p,skin,[
      [10,26,32,23,20,.86],[-2,25,44,28,24],[-16,34,45,27,22],
      [-32,49,38,23,20,1.04],[-44,49,34,20,18,1.09],[-53,46,28,18,16,.93],
      [-59,42,23,16,15,1.02],[-64,37,17,16,15,.98],
      [-67,34,11,14,12,.92],[-68,33,7,10,10,.82],[-67,32,4,5,6,.76]
    ],-1,thumb);
  }else{
    for(let j=0;j<4;j++){
      const y=35-28*j,r=[14.25,14.8,13.9,12.7][j],w=[17,0,-17,-27][j];
      const l=[.955,1,.852,.635][j],x=[13,22,15,6][j],flex=[35,37,41,47][j];
      const k=[2,1,4,11][j],z=-35+k;
      loft(p,skin,[
        [x+3,y,z-1,r*1.009,18.5,.99],
        [x+5,y+w*.13,z-10,r*.93,15.2,.96],
        [x+5,y+w*.23,z-18*l-2,r*.91,13.9,.935],
        [x+5,y+w*.46,z-36*l,r*.861,r*.877,.92],
        [x+7,y+w*.6,z-48*l,r*.936,r*.973,1.03],
        [x+6,y+w*.72,z-55*l,r*.968,r*1.018,1.097],
        [x+2,y+w*.817,z-62*l,r*.916,r*.887,.976],
        [x-6,y+w*.92,z-79*l,r*.816,r*.795,.94],
        [x-11,y+w,z-86*l,r*.87,r*.843,1.072],
        [x-19,y+w+1,z-95*l,r*.83,r*.76,.978],
        [x-flex+6,y+w+3,z-103*l,r*.786,r*.75,.914],
        [x-flex,y+w+4,z-105*l,r*.578,r*.58,.853],
        [x-flex-2,y+w+5,z-104*l,r*.353,r*.38,.803]
      ],1,roots[j]);
    }
    loft(p,skin,[
      [-9,31,22,21,21,.99],[-19,36,13,20,19,.97],[-24,38,7,18.4,17.4,.95],
      [-34,42,2,17,15],[-44,47,-3,15.15,13.8,1.07],[-51,50,-9,13.1,11.95,.94],
      [-56,53,-16,12.55,11.55],[-60,60,-27,13.2,11.9],[-64,64,-33,11.8,10.3,.96],
      [-67,65,-36,9.1,8.25,.91],[-70,65,-38,4,4,.83]
    ],1,thumb);
  }
  if(s<0)for(let i=0;i<p.p.length;i+=3)p.p[i]*=-1;
}
