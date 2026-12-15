// Each kind shares its body and joint buffers across the entire horde.
// Near creatures have independent limbs. Far ones bake into a single mesh.
import * as T from './three.module.js';
import {Part,shade,gleam} from './figures.js';

const {sin,cos,PI}=Math;
const colors={
  forgotten:[0x94a59a,0x744642,0xffa150], ravenous:[0xc87865,0x702834,0xff4d16],
  crawler:[0x8594a1,0x3c3c54,0x9cffec],climber:[0x879499,0x534273,0x8beeff],
  legionary:[0x75807c,0x912926,0xff7848],screamer:[0xb79793,0xaf3157,0xff2d74],
  brute:[0xa78b78,0x563432,0xff7828],plaguebearer:[0x8bac40,0x3a532d,0xa3ff24],
  shadow:[0x212936,0x251b3f,0xc894ff],warden:[0x728288,0x355079,0x45dfff],
  minotaur:[0x6f3922,0x9c2e20,0xff4412],pharaoh:[0xd4b483,0x197282,0x54fff6],
  hydra:[0x3e8b83,0x1a455d,0x67ff98],underworld:[0x534554,0x641535,0xff5910]
};
const brass=shade(0xbe893e),gold=shade(0xf7ce68),bone=shade(0xe3d6b8),dark=shade(0x261f25);
const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const pt=new T.Object3D(), joint=new T.Object3D(), mat=new T.Matrix4(), tint=new T.Color();
const parts=()=>new Part(false);

function model(kind,far) {
  const [c,s,e]=colors[kind]||colors.forgotten;
  const skin=shade(c),cloth=shade(s),eye=gleam(e,5);
  const hydra=kind==='hydra', bull=kind==='minotaur', crawl=kind==='crawler';
  const ruler=kind==='pharaoh',god=kind==='underworld',oracle=kind==='screamer';
  const armored=kind==='legionary'||kind==='warden'||bull||ruler||god;
  const width=bull||kind==='brute'||kind==='warden'?.32:kind==='ravenous'||kind==='climber'?.145:.21;
  const count=far?5:9, body=parts(), limbs=[];
  const bind=(p,x,y,z,part,side)=>{
    if(!far)limbs.push({geo:p.geometry(),x,y,z,part,side});
    else {
      const base=body.p.length/3;
      for(let i=0;i<p.p.length;i+=3)body.p.push(p.p[i]+x,p.p[i+1]+y,p.p[i+2]+z);
      body.i.push(...p.i.map(i=>i+base));body.c.push(...p.c);body.uv.push(...p.uv);
    }
  };
  if(hydra){
    body.oval(cloth,[0,.32,.24],[.65,.33,.74],undefined,count);
    body.tube(skin,[[0,.42,.45],[.45,.23,1],[.41,.12,1.7],[-.2,.15,2]], [.38,.25,.11,.008],count);
    for(let side=-1;side<=1;side++){
      const p=parts(), x=side*.43, h=side?.95:1.31;
      p.tube(skin,[[0,0,0],[x*.51,.35,-.06],[x*.86,h*.78,0],[x,h,-.17]],[.205,.183,.132,.12],count);
      p.tube(brass,[[0,0,-.18],[x*.51,.35,-.224],[x*.86,h*.78,-.123],[x,h,-.25]],[.073,.061,.053,.05],5);
      p.oval(skin,[x,h,-.24],[.17,.132,.27],undefined,count);
      p.oval(cloth,[x,h-.111,-.27],[.145,.05,.2],[.28,0,0]);
      for(const d of [-1,1]){
        p.oval(eye,[x+d*.123,h+.045,-.387],[.04,.026,.049]);
        p.tube(brass,[[x+d*.126,h,-.1],[x+d*.187,h+.186,.068]],[.072,.001]);
        p.tube(bone,[[x+d*.084,h-.039,-.42],[x+d*.073,h-.167,-.44]],[.023,.001]);
        if(!far)for(let j=1;j<=5;j++){
          const k=j/6;
          p.tube(cloth,[[x*k,h*k,.091],[x*k+d*.16,h*k+.092,.228]],[.062,.001]);
        }
      }
      bind(p,side*.16,.41,0,'neck',side);
    }
  }else{
    const chest=crawl?.37:1.29, pelvis=crawl?.27:.83, face=crawl?.51:1.56;
    const front=crawl?-.35:bull?-.19:-.113;
    body.rings(skin,[[pelvis-.06,.147,.132,crawl?.35:.04],[pelvis+.08,width*.66,.117],
      [chest-.045,width,.169,-.06],[chest+.1,width*.92,.15,-.068],[face,.074,.071,front]],count);
    if(!crawl){
      const robe=ruler||oracle||god||kind==='shadow';
      body.rings(cloth,[[robe?.07:.62,robe?.35:.24,robe?.26:.185,.092],[.77,.18,.151],[.921,width*.83,.15]],count);
      if(armored) {
        body.rings(brass,[[.87,width*.79,.166],[.91,width*.84,.164],[1.21,width+.021,.192,-.04],
          [1.36,width+.026,.195,-.064],[1.41,.14,.16,-.081]],count);
        body.tube(gold,[[0,.94,-.155],[0,1.26,-.25],[0,1.42,-.261]],.018);
        body.oval(eye,[0,1.23,-.254],[.049,.083,.033]);
      }else if(!far){
        for(let i=0;i<5;i++)for(const d of [-1,1])body.tube(i%2?cloth:bone,
          [[0,1.24-i*.058,-.238+i*.018],[width*.67*d,1.27-i*.053,-.21+i*.025],[width*d,1.2-i*.065,-.05]],.013);
      }
      if(!far)for(let i=0;i<8;i++){
        const a=i*PI/4, v=(k,y,r)=>[sin(a+k)*r,y,cos(a+k)*r*.88+.042];
        body.patch(i%2?cloth:dark,[v(0,.85,.18),v(.74,.85,.18),v(.58,robe?.02:.477+.09*sin(i*8),robe?.34:.27)]);
      }
    }
    body.oval(skin,[0,face,front],[bull?.18:.123,.158,bull?.206:.138],undefined,count);
    body.oval(dark,[0,face-.058,front-.114],[.082,oracle?.087:.039,.049]);
    if(bull)body.oval(skin,[0,face-.063,front-.177],[.119,.091,.124]);
    if(armored||oracle||kind==='shadow'){
      body.rings(armored?brass:cloth,[[face+.022,.15,.157,front],[face+.101,.143,.164,front],
        [face+.178,.088,.074,front],[face+.195,0,0,front]],count);
    }
    if(oracle||ruler||god||kind==='warden'){
      for(let j=-3;j<=3;j++){
        const a=j*.4;
        body.tube(j%2?gold:brass,[[.1*sin(a),face+.11*cos(a),front],[.284*sin(a),face+.298*cos(a),front+.034]],
          [.038,(j+3)%2?.004:.021]);
      }
    }
    for(const d of [-1,1]){
      body.oval(eye,[d*(bull?.09:.052),face+.013,front-(bull?.18:.129)],[.036,.019,.022],[0,-d*.33,d*.24]);
      if(!far)body.tube(bone,[[d*.052,face-.04,front-.139],[d*.038,face-.105,front-.154]],[.016,.001]);
      if(bull||god||kind==='brute')body.tube(bull?bone:brass,
        [[d*.096,face+.084,front],[d*.227,face+.07,front+.03],[d*.34,face+.146,front],[d*.383,face+.285,front-.064]],
        [.078,.064,.038,.002],count);
      if(kind==='plaguebearer')for(let j=0;j<3;j++)body.oval(j===1?eye:shade(0x7ddb25),
        [d*(.11+.053*j),1.36-.063*j,.065],[.124,.141,.12]);
      if(!crawl){
        const leg=parts();
        leg.tube(skin,[[0,0,0],[d*.026,-.389,-.077],[d*.047,-.77,.029]],[.103,.067,.045],count);
        leg.oval(dark,[d*.047,-.764,-.048],[.07,.06,.136]);
        if(armored)leg.oval(brass,[d*.026,-.51,-.054],[.073,.176,.073]);
        if(!ruler)bind(leg,d*.11,pelvis,0,'leg',d);
      }else{
        body.tube(cloth,[[d*.097,.28,.2],[d*.15,.135,.46],[d*.101,.071,.82]],[.122,.091,.039]);
      }
      const arm=parts(), reach=kind==='climber'?1.1:crawl?.45:.74;
      arm.tube(skin,[[0,0,0],[d*.07,-reach*.51,.058],[d*.04,-reach,-.106]],
        [width*.42,width*.322,width*.233],count);
      arm.oval(skin,[d*.04,-reach,-.133],[width*.36,.085,.071]);
      if(armored) {
        arm.oval(brass,[0,0,0],[width*.57,.129,.162]);
        arm.tube(gold,[[d*.057,-reach*.69,-.014],[d*.045,-reach*.87,-.076]],[.092,.081]);
      }
      if(!far)for(let i=-1;i<=1;i++)arm.tube(bone,[[d*.04+.032*i,-reach,-.156],[d*.04+.052*i,-reach-.108,-.211],
        [d*.04+.051*i,-reach-.129,-.269]],[.017,.012,.002]);
      bind(arm,d*width,chest,crawl?-.193:-.069,'arm',d);
    }
  }
  limbs.unshift({geo:body.geometry(),part:'body'});
  return limbs;
}

export class HordeView {
  constructor(parent){this.parent=parent;this.batches=new Map();}
  batch(kind,far){
    const key=kind+(far?'-far':'');
    if(!this.batches.has(key)){
      const parts=model(kind,far);
      for(const part of parts){
        const m=part.mesh=new T.InstancedMesh(part.geo,material,40);
        m.count=0;m.frustumCulled=false;
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        this.parent.add(m);
      }
      this.batches.set(key,parts);
    }
    return this.batches.get(key);
  }
  update(list,observers,time,range,attacks,falls){
    for(const parts of this.batches.values())for(const p of parts)p.mesh.count=0;
    for(const z of list){
      const fall=falls?.[z.id]||0;
      if(z.hidden||fall>=1)continue;
      const far=!z.boss&&observers.every(p=>(p.x-z.x)**2+(p.z-z.z)**2>range*range);
      const kind=Object.hasOwn(colors,z.kind)?z.kind:'forgotten';
      const fly=kind==='pharaoh',crawl=kind==='crawler',action=z.action;
      const phase=time*(3+Math.min(9,z.speed*2||0))+z.id*2.1;
      const stride=sin(phase)*Math.min(1,(z.speed||0)*.38),scale=crawl?1:z.scale||1;
      const aim=action==='charge'?.31:action==='stunned'?.41:0;
      const swing=sin(PI*(attacks[z.id]||0)),chant=['howl','summon','flood','venom','fire'].includes(action);
      const lift=fly?.25+.093*sin(time*3):.026*Math.abs(stride);
      const emerge=action==='rise'?Math.min(1,Math.max(.1,1-(z.actionUntil-time||.18)/.78)):1;
      pt.position.set(z.x,z.y+lift+.21*fall,z.z);
      pt.rotation.set(-aim-.06*swing+1.45*fall,z.yaw+.087*stride,.039*sin(phase),'YXZ');
      pt.scale.setScalar(scale*(1-Math.pow(fall,5)));
      pt.scale.y*=emerge;
      pt.updateMatrix();
      tint.set(z.phase===2?0xff9463:action==='stunned'?0xb0beff:0xffffff);
      for(const part of this.batch(kind,far)){
        const {mesh,side}=part;
        if(mesh.count===mesh.instanceMatrix.count)continue;
        if(part.part==='body')mat.copy(pt.matrix);
        else{
          joint.position.set(part.x,part.y,part.z);
          if(part.part==='leg')joint.rotation.set(.49*stride*side,0,side*.022);
          if(part.part==='arm')joint.rotation.set(crawl?.76+side*.45*stride:
            chant?2.66:action==='smash'?2.98-swing*1.55:kind==='ravenous'?.46-side*.77*stride:
            1.09-.29*stride*side+.57*swing+.17*cos(phase*.66+side),0,side*(chant?.79:.153));
          if(part.part==='neck')joint.rotation.set(-.16*sin(phase+side)-swing*.47,
            .18*cos(time*2.3+side*2),.124*sin(time*1.67+side*3));
          joint.updateMatrix();
          mat.multiplyMatrices(pt.matrix,joint.matrix);
        }
        mesh.setMatrixAt(mesh.count,mat);mesh.setColorAt(mesh.count++,tint);
      }
    }
    for(const parts of this.batches.values())for(const p of parts){
      const m=p.mesh;
      m.visible=m.count>0;
      if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  }
}
