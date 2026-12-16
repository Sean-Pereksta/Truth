import * as T from './three.module.js';

const {sin,cos,PI}=Math;

// The sun, border and key pattern follow the same curved cloth as the
// hem. Two GPU morph targets carry the large lift and a travelling fold.
export function capeCloth(p,cloth,lining,embroidery){
  const n=p.reduced?8:p.detail?40:24,rows=p.reduced?4:10;
  const at=(u,t,offset=0)=>{
    const w=.188+.203*t+.043*sin(PI*t);
    const fold=.026*sin(4*PI*u+1.36*t)+.013*sin(7*PI*u-2*t);
    // Tuck the pleats beneath the woven collar, then sweep over the
    // thickest back plate. Keep the same anchors on both animated meshes.
    const shoulder=(1-t)**4;
    return [w*u,.476-t*(.94+.047*cos(PI*u)+.029*sin(8*u)),
      .091+.159*(1-shoulder)+.137*t-(.108-.047*t)*u*u
        +shoulder*(.061+.029*u*u+.19*t*shoulder)+fold*(1-.82*shoulder)*(.28+.72*Math.min(1,Math.abs(u)*1.5))+offset];
  };
  const first=p.p.length;
  for(let i=0;i<=rows;i++){
    for(let j=0;j<=n;j++){
      const u=2*j/n-1,t=i/rows;
      const c=p.vertex(at(u,t),t===1?lining:cloth,j/n,t,.86+.14*cos(4*PI*u+1.3*t));
      if(i&&j)p.i.push(c-n-2,c-n-1,c,c-n-2,c,c-1);
    }
  }
  for(const t of [.862,.951]){
    for(let j=0;j<n;j++){
      const u=2*j/n-1,b=u+2/n;
      p.patch(embroidery,[at(u,t,.004),at(b,t,.004),at(b,t+.014,.004),at(u,t+.014,.004)]);
    }
  }
  for(let j=0;j<12;j++){
    const u=j/6-1;
    const line=[[0,0],[0,1],[.78,1],[.78,.25],[.31,.25],[.31,.64]];
    if(p.detail)p.tube(embroidery,line.map(([a,b])=>at(u+.162*a,.888+.049*b,.008)),.006,4);
    else p.patch(embroidery,[at(u+.03,.913,.009),at(u+.08,.882,.009),at(u+.13,.913,.009),at(u+.08,.944,.009)]);
  }
  // Sample the strip's actual triangles. The badge follows the pleats,
  // including on the coarse cloth, without a flat disc floating behind it.
  const point=(a,r)=>{
    const x=n*(.5+.275*sin(a)*r),y=rows*(.455+.177*cos(a)*r);
    const j=Math.floor(x),k=Math.floor(y),u=x-j,v=y-k;
    const i=first+3*(k*(n+1)+j),next=i+3*(n+1),lo=Math.min(u,v);
    const q=[0,0,p.reduced?.016:p.detail?.006:.01];
    for(let d=0;d<3;d++)q[d]+=p.p[i+d]*(1-Math.max(u,v))+p.p[i+3+d]*(u-lo)
      +p.p[next+d]*(v-lo)+p.p[next+d+3]*lo;
    return q;
  };
  const cuts=p.reduced?1:p.detail?5:3;
  for(let i=0;i<24;i++){
    const a=i*PI/12,b=a+PI/12;
    let l=point(a,0),r=l;
    for(let j=1;j<=cuts;j++){
      const u=point(a,.41*j/cuts),v=point(b,.41*j/cuts);
      p.patch(embroidery,j===1?[l,u,v]:[l,u,v,r]);
      l=u;r=v;
    }
    if(i%2)continue;
    const reach=i%4?.78:1;
    l=point(a-.189,.45);r=point(a+.189,.45);
    for(let j=1;j<=cuts;j++){
      const t=j/cuts,d=.189*(1-t),s=.45+(reach-.45)*t;
      const u=point(a-d,s),v=point(a+d,s);
      p.patch(embroidery,j===cuts?[l,u,r]:[l,u,v,r]);
      l=u;r=v;
    }
  }
}

export function mantleCape(parent,p,cloth,lining,embroidery){
  capeCloth(p,cloth,lining,embroidery);
  const mesh=p.mesh(parent,false),g=mesh.geometry;
  mesh.name='Cape';
  const xyz=g.attributes.position.array;
  const lift=new Float32Array(xyz.length),fold=new Float32Array(xyz.length);
  for(let i=0;i<xyz.length;i+=3){
    const x=xyz[i],k=Math.max(0,.476-xyz[i+1]);
    lift[i]=x*.14*k;
    lift[i+1]=.53*k*k;
    lift[i+2]=.69*k-.055*k*k;
    fold[i]=.19*k*k;
    fold[i+1]=.065*k*sin(5*x+3*k);
    fold[i+2]=.09*k*cos(6*x+5*k);
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=[lift,fold].map(a=>new T.BufferAttribute(a,3));
  // Recompute normals only twice at construction. Interpolating those
  // deltas keeps the light on the animated folds instead of the idle cloth.
  const scratch=new T.BufferGeometry();
  scratch.setIndex(g.index);
  const position=new T.BufferAttribute(new Float32Array(xyz.length),3);
  scratch.setAttribute('position',position);
  g.morphAttributes.normal=[lift,fold].map(delta=>{
    for(let i=0;i<xyz.length;i++)position.array[i]=xyz[i]+delta[i];
    scratch.computeVertexNormals();
    const normals=scratch.attributes.normal.clone();
    for(let i=0;i<xyz.length;i++)normals.array[i]-=g.attributes.normal.array[i];
    return normals;
  });
  scratch.dispose();
  mesh.updateMorphTargets();
  return (time,pace,air,swing,stride)=>{
    const wind=.13+.04*sin(time*3.4);
    mesh.morphTargetInfluences[0]=Math.min(1,wind+pace*.72+air*.66+swing*.34);
    mesh.morphTargetInfluences[1]=.51*sin(time*3.1)+.32*stride+.12*sin(4.7*time);
    return mesh.morphTargetInfluences;
  };
}
