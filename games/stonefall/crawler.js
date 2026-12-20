import {armRotation,undeadPose} from './undead-pose.js';

const {sin,cos}=Math;
// The .36 crawler scale describes height only. These are metre offsets
// along the actual shoulder, elbow, wrist, palm and outstretched fingers.
const arm=[
  [0,0,0,.128],[.048,-.10,.051,.104],[.075,-.19,.046,.099],
  [.07,-.277,-.015,.105],[.05,-.35,-.10,.086],
  [.04,-.42,-.137,.093],[.04,-.515,-.115,.098]
];
export const CRAWLER_REACH=1.36;

// Apply the same YXZ body and XYZ shoulder frames as HordeView, without
// loading Three on the host. No randomness, observer or graphics setting.
export function crawlerParts(q,time,visit,distant=false){
  const p=undeadPose(q,time);
  const cy=cos(p.yaw),sy=sin(p.yaw),cx=cos(p.pitch),sx=sin(p.pitch),cz=cos(p.roll),sz=sin(p.roll);
  function part(x,y,z,r,zone){
    y*=p.emerge;
    const u=x*cz-y*sz,v=x*sz+y*cz,w=v*sx+z*cx;
    visit(p.x+u*cy+w*sy,p.y+v*cx-z*sx,p.z+w*cy-u*sy,r,zone);
  }
  part(0,.497,-.351,.175,'head');
  part(0,.345,-.148,.202,'body');
  part(0,.25,.068,.201,'body');
  part(0,.228,.29,.184,'body');
  for(const side of [-1,1]){
    const [a,b,c]=armRotation(p,side);
    const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),cc=cos(c),sc=sin(c);
    for(const [x,y,z,r] of arm){
      const u=side*x*cc-y*sc,v=side*x*sc+y*cc,w=z*cb-u*sb;
      part(side*.238+u*cb+z*sb,.362+v*ca-w*sa,-.193+v*sa+w*ca,r,'arm');
    }
    // The low-detail model bakes its arms in the resting position.
    if(distant)for(const [x,y,z,r] of arm.slice(2))
      part(side*(.238+x),.362+y*cos(.76)-z*sin(.76),-.193+y*sin(.76)+z*cos(.76),r*.82,'arm');
    const drag=p.grip*(.12*side*sin(.5*p.cycle)-.23*p.pull)-Math.max(0,p.tilt-q.y);
    for(const [x,y,z,r] of [[.15,-.145,.26,.098],[.127,-.18,.435,.093],[.101,-.21,.628,.102]])
      part(side*x,.28+y*cos(drag)-z*sin(drag),.2+y*sin(drag)+z*cos(drag),r,'leg');
  }
}

// Sweep the whole segment so that a fast sling cannot skip a narrow wrist.
export function crawlerHit(q,time,x,y,z,dx,dy,dz,pad=0,distant=false){
  let t=Infinity,headshot=false;
  const length2=dx*dx+dy*dy+dz*dz;
  crawlerParts(q,time,(u,v,w,r,zone)=>{
    const a=x-u,b=y-v,c=z-w;
    const outside=a*a+b*b+c*c-(r+pad)**2;
    let entry=0;
    if(outside>0){
      const dot=a*dx+b*dy+c*dz;
      if(dot>=0)return;
      const disc=dot*dot-length2*outside;
      if(disc<0)return;
      entry=(-dot-Math.sqrt(disc))/length2;
    }
    if(entry<=1&&entry<t){t=entry;headshot=zone==='head';}
  },distant);
  return {t,headshot};
}
