// AsianWide • Bangkok. All artwork and geometry is generated locally.
// Bake a room's primitives into one indexed mesh per material, retaining a
// separate group per island so the follow camera can cut away the foreground.
export function makeOffice(T,scene) {
  const PI=Math.PI, TAU=PI*2, floorY=0, stations={}, blocks=[], cuts=[], decor={};
  const bounds={minX:-14,minZ:-10,maxX:14,maxZ:10};
  let seed=1492;
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const cream='#fff2d9',paper='#fffdf6',navy='#233952',ice='#c8dcde',
        teal='#177978',mint='#65ceba',sun='#ffbc47',hazel='#ad6244',
        clay='#ed7856',oak='#eeb677',rose='#ec6583',ink='#233043';
  const colors=[teal,sun,clay,navy,rose,mint,ice,'#9892dd'];
  function tex(w,h,draw,repeat=false) {
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const m=new T.CanvasTexture(c);
    m.colorSpace=T.SRGBColorSpace;
    m.anisotropy=2;
    if(repeat) m.wrapS=m.wrapT=T.RepeatWrapping;
    return m;
  }
  const lit=map=>new T.MeshLambertMaterial({vertexColors:true,map:map||null});
  const flat=map=>new T.MeshBasicMaterial({vertexColors:true,map:map||null});
  const solid=lit(),bright=flat();
  const wood=lit(tex(256,128,(c,w,h)=>{
    c.fillStyle='#fff7e7';c.fillRect(0,0,w,h);
    for(let i=0;i<110;i++){
      const y=rnd()*h,x=rnd()*w-45;
      c.strokeStyle=i%3?'#ae734020':'#fff9dfeb';
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+22,y-1,x+30,y+2,x+53+rnd()*50,y);c.stroke();
    }
  },true));
  const weave=lit(tex(128,128,(c,w,h)=>{
    c.fillStyle='#eae9ea';c.fillRect(0,0,w,h);
    for(let n=0;n<128;n+=4){
      c.fillStyle='#ffffff88';c.fillRect(0,n,w,1);c.fillRect(n,0,1,h);
    }
    for(let i=0;i<2000;i++){c.fillStyle=rnd()<.5?'#ffffff99':'#483e5622';c.fillRect(rnd()*w,rnd()*h,1.5,1.5)}
  },true));
  const floorMat=lit(tex(1024,1024,(c,w,h)=>{
    c.fillStyle='#d2c4b5';c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      c.fillStyle=pick(['#fff3dc','#f6ede0','#fff4df','#fbefdb','#f9efde']);c.fillRect(i*128+1,j*128+1,127,127);
    }
    for(let i=0;i<17000;i++){
      c.fillStyle=pick(['#98786635','#a4aeae76','#ffffffd9','#dec4a196']);
      const x=rnd()*w,y=rnd()*h,a=rnd()*2+.6;
      c.beginPath();c.moveTo(x,y-a);c.lineTo(x+a,y-a*.3);c.lineTo(x+a*.3,y+a);c.lineTo(x-a,y+a*.5);c.fill();
    }
  },true));
  floorMat.map.repeat.set(3.25,2.375);
  const shadow=new T.MeshBasicMaterial({
    map:tex(128,128,c=>{const g=c.createRadialGradient(64,64,1,64,64,64);
      g.addColorStop(0,'#352640ee');g.addColorStop(.5,'#35264099');g.addColorStop(1,'#35264000');
      c.fillStyle=g;c.fillRect(0,0,128,128)}),transparent:true,depthWrite:false,opacity:.41
  });
  const glass=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.19,vertexColors:true});
  const boxGeo=new T.BoxGeometry(1,1,1), ballGeo=new T.SphereGeometry(.5,10,6), discGeo=new T.CylinderGeometry(.5,.5,1,12), potGeo=new T.CylinderGeometry(.5,.365,1,12), plane=new T.PlaneGeometry(1,1);
  // Six planar faces with a small rounded shoulder; reuse this bevel for each fitting.
  const softGeo=new T.BoxGeometry(1,1,1,3,3,3);
  const a=softGeo.attributes;
  for(let i=0;i<a.position.count;i++){
    const v=new T.Vector3().fromBufferAttribute(a.position,i);
    const n=new T.Vector3().fromBufferAttribute(a.normal,i);
    const q=v.clone().multiplyScalar(3).clampScalar(-1,1).multiplyScalar(.42);
    n.multiplyScalar(1.8).add(v).normalize();
    const p=q.addScaledVector(n,.08);
    a.position.setXYZ(i,p.x,p.y,p.z);a.normal.setXYZ(i,n.x,n.y,n.z);
  }
  const leafGeo=new T.BufferGeometry();
  leafGeo.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -.39,.38,0, 0,.47,.10, .39,.38,0, -.42,.74,-.08, 0,.78,.02, .42,.74,-.08,0,1,-.25
  ],3));
  leafGeo.setIndex([0,2,1,0,3,2,1,2,4,4,2,5,2,3,5,5,3,6,4,5,7,5,6,7]);leafGeo.computeVertexNormals();
  const leaves=lit();leaves.side=T.DoubleSide;
  const tmp=new T.Object3D(),matrix=new T.Matrix3(),v=new T.Vector3(),n=new T.Vector3(),color=new T.Color();
  let group,batches;
  function start(x=0,z=0,yaw=0,y=0) {
    group=new T.Group();group.position.set(x,y,z);group.rotation.y=yaw;
    batches=new Map();
  }
  function finish() {
    for(const [mat,b] of batches){
      const g=new T.BufferGeometry();
      for(const key of ['position','normal','color','uv']) g.setAttribute(key,new T.Float32BufferAttribute(b[key],key==='uv'?2:3));
      g.setIndex(b.index);
      const mesh=new T.Mesh(g,mat);
      group.add(mesh);
    }
    batches=null;scene.add(group);return group;
  }
  function add(g,x,y,z,w,h,d,col,mat=solid,rx=0,ry=0,rz=0) {
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix();matrix.getNormalMatrix(tmp.matrix);
    let b=batches.get(mat);
    if(!b){b={position:[],normal:[],color:[],index:[],uv:[]};batches.set(mat,b)}
    const base=b.position.length/3,att=g.attributes;
    color.set(col);
    for(let i=0;i<att.position.count;i++){
      v.fromBufferAttribute(att.position,i).applyMatrix4(tmp.matrix);
      n.fromBufferAttribute(att.normal,i).applyMatrix3(matrix).normalize();
      b.position.push(v.x,v.y,v.z); b.normal.push(n.x,n.y,n.z);
      b.color.push(color.r,color.g,color.b);
      b.uv.push(att.uv?att.uv.getX(i):0,att.uv?att.uv.getY(i):0);
    }
    if(g.index)for(const k of g.index.array)b.index.push(k+base);
    else for(let i=0;i<att.position.count;i++)b.index.push(i+base);
  }
  const B=(...p)=>add(boxGeo,...p), S=(...p)=>add(softGeo,...p), E=(...p)=>add(ballGeo,...p),C=(x,y,z,w,h,col,mat=solid)=>add(discGeo,x,y,z,w,h,w,col,mat);
  const shade=(x,z,w,d,y=.018)=>add(plane,x,y,z,w,d,1,0xffffff,shadow,-PI/2);
  function face(x,y,z,w,h,paint,scale=144) {
    const map=tex(Math.ceil(w*scale),Math.ceil(h*scale),paint);
    add(plane,x,y,z,w,h,1,0xffffff,flat(map));
  }
  // A single coordinate transform drives the model, directions and navigation mesh.
  function world(x,z) {
    const c=Math.cos(group.rotation.y),s=Math.sin(group.rotation.y);
    return {x:group.position.x+c*x+s*z,z:group.position.z+c*z-s*x}
  }
  function block(x,z,w,d) {
    const p={...world(x,z),w,d};blocks.push(p);return p;
  }
  function station(id,x,z,angle=0,range=1.72){
    const p=world(x,z),t=world(x+Math.sin(angle)*range,z+Math.cos(angle)*range);
    stations[id]={...p,yaw:angle+group.rotation.y,tx:t.x,tz:t.z};
  }
  function plant(x,y,z,r,tall=1,pot=cream) {
    const h=r*.79;
    shade(x,z,r*1.65,r*1.4,y+.012);
    add(potGeo,x,y+h*.5,z,r,h,r,pot);C(x,y+h*.94,z,r*1.06,h*.14,pot);
    C(x,y+h*1.02,z,r*.89,.014,'#70503d');
    // Bent, folded leaves grow in overlapping spirals.
    for(let i=0;i<15;i++){
      const u=i*2.4,lean=i*.071,ht=r*tall*(1.9-lean*.55+rnd()*.27);
      add(leafGeo,x,y+h,z,r*(.61+rnd()*.35),ht,r*.72,
          pick(['#127b63','#3aa971','#79bd65','#397c6e','#82cf75','#35a77f']),
          leaves,-lean,u,.1);
    }
  }
  function books(x,y,z,count,ht=.36) {
    for(let i=0;i<count;i++){
      let h=ht*(.84+.22*rnd());
      B(x,y+h*.5,z,.092,h,.24,pick(colors));B(x,y+h*.73,z+.123,.06,.05,.009,paper);
      x+=.104;
    }
  }
  function lamp(x,y,z,c=sun) {
    shade(x,z,.55,.35,y+.013);C(x,y+.04,z,.32,.08,navy);
    B(x+.065,y+.27,z,.047,.49,.047,navy,solid,0,0,-.32);
    E(x+.14,y+.49,z,.125,.125,.125,c);
    B(x+.003,y+.65,z,.042,.41,.042,navy,solid,0,0,.78);
    add(potGeo,x-.16,y+.73,z,.34,.24,.34,c,solid,0,0,PI-.37);
    E(x-.2,y+.65,z,.24,.15,.24,'#ffeb8c',bright);
  }
  function mug(x,y,z,col) {
    shade(x,z,.37,.29,y+.014);C(x,y+.105,z,.2,.21,col);
    C(x,y+.212,z,.16,.008,'#6b3e2c');E(x+.103,y+.12,z,.12,.12,.06,col);
  }
  function chair(x,z,c=teal) {
    shade(x,z,1.22,1.04);
    C(x,.29,z,.114,.44,ink);
    for(let i=0;i<5;i++){
      const q=i*TAU/5;
      B(x+Math.sin(q)*.19,.128,z+Math.cos(q)*.19,.066,.058,.4,ink,solid,0,q);
      E(x+Math.sin(q)*.36,.082,z+Math.cos(q)*.36,.134,.15,.134,navy);
    }
    S(x,.56,z,.81,.18,.77,c,weave);S(x,.995,z-.351,.816,.818,.17,c,weave,-.1);
    S(x,.982,z-.457,.32,.34,.071,ink);
    for(const side of [-.44,.44]){
      B(x+side,.69,z,.046,.32,.046,navy);S(x+side,.86,z,.102,.078,.39,navy);
    }
  }
  const screen=flat(tex(256,152,(c,w,h)=>{
    c.fillStyle='#213952';c.fillRect(0,0,w,h);c.fillStyle='#277b87';c.fillRect(0,0,45,h);
    c.fillStyle='#ffffff';c.font='bold 13px sans-serif';c.fillText('AsianWide',55,22);
    for(let i=0;i<6;i++) {
      c.fillStyle=i%2?'#6bada7':'#bcebe1';c.fillRect(9,29+16*i,24,5);
      c.fillStyle=i%2?'#62c9b2':'#ffba5a';c.fillRect(60+17*i,108-i*9,12,23+i*9);
      c.fillStyle='#9ec9d2';c.fillRect(175,47+i*15,i%2?45:58,6);
    }
  }));
  function pc(x,y,z,s=1,keyboard=true) {
    shade(x,z,1.52*s,.65,y+.01);S(x,y+.042,z, .58*s,.08,.33,navy);B(x,y+.182,z,.147,.28,.096,ink);
    S(x,y+.564,z,1.25*s,.764,.104,ink);
    add(plane,x,y+.575,z+.057,1.143*s,.66,1,paper,screen);
    if(!keyboard)return;
    S(x,y+.041,z+.456,.96*s,.085,.285,navy);
    for(let j=0;j<3;j++)B(x,y+.088,z+.366+.085*j,.86*s,.012,.05,ice);
    E(x+.64*s,y+.045,z+.425,.151,.103,.22,ink);
  }
  function pad(x,y,z,col) {
    B(x,y+.03,z,.49,.059,.619,col);B(x,y+.065,z,.459,.022,.593,paper);
    for(let i=0;i<4;i++)B(x-.022,y+.077,z-.164+i*.068,.296,.008,.011,ice);
    B(x+.13,y+.093,z+.069,.031,.029,.444,clay,solid,0,.21);
  }
  function table(x,z,w,d,col) {
    shade(x+.18,z+.107,w*1.46,d*2.12);
    for(const s of [-1,1]){
      let u=x+s*(w*.5-.24);
      shade(u,z,.751,d*1.52);
      S(u,.464,z,.288,.89,d*.84,col);
      B(u,.062,z,.303,.108,d*.85,navy);
    }
    B(x,.609,z-.227,w-.31,.45,.153,col);
    S(x,.88,z,w-.095,.099,d-.074,hazel);
    S(x,.955,z,w,.133,d,oak,wood);
  }

  function carpet(x,z,w,d,c) {
    B(x,.003,z,w,.013,d,c,weave);
    for(const s of [-1,1]){
      B(x+s*(w*.5-.125),.012,z,.024,.004,d-.224,cream);
      B(x,.012,z+s*(d*.5-.125),w-.226,.004,.024,cream);
    }
  }
  function badge(x,y,z,label,num,c,w=3.52) {
    S(x,y,z,w+.09,.798,.124,navy);
    face(x,y,z+.067,w,.66,(a,W,H)=>{
      a.fillStyle=c;a.fillRect(0,0,W,H);a.fillStyle=paper;
      a.fillRect(0,0,H,H);a.textAlign='center';a.textBaseline='middle';
      a.font='900 '+Math.floor(H*.47)+'px Arial';a.fillStyle=c;a.fillText(num,H*.5,H*.543);
      a.font='bold '+Math.floor(H*.444)+'px Arial';a.fillStyle=paper;
      a.fillText(label,(W+H)*.5,H*.533,W-H-20);
    });
  }
  function cubbies(x,z,w,c,topPlant=true) {
    block(x,z,w,.62);shade(x,z,w*1.33,1.72);
    S(x,.845,z,w,1.652,.543,oak,wood);B(x,.857,z+.28,w-.111,1.51,.021,hazel);
    for(let i=0;i<2;i++){
      const y=.149+i*.752;
      B(x,y,z+.164,w,.072,.409,cream);
      books(x-w*.5+.14,y+.042,z+.222,Math.floor((w-.973)/.105),.51);
      S(x+w*.5-.45,y+.257,z+.206,.717,.423,.351,i===1?c:cream);
      B(x+w*.5-.45,y+.287,z+.386,.271,.081,.016,paper);
    }
    if(topPlant)plant(x+w*.5-.354,1.673,z,.363,.78,c);
  }
  function board(x,z,w,style,c) {
    S(x,1.635,z,w,1.811,.127,oak,wood);
    face(x,1.635,z+.068,w-.124,1.686,(a,W,H)=>{
      a.fillStyle='#fff9ed';a.fillRect(0,0,W,H);
      a.fillStyle=navy;a.font='bold 24px sans-serif';
      if(style==='Mali'){
        a.fillText('Who pays?',31,40);
        a.fillStyle=teal;a.font='bold 18px sans-serif';a.fillText('Plan 80%',W*.57,113);
        a.fillStyle='#e66a46';a.fillText('You 20%',W*.57,149);
        for(let i=0;i<10;i++){
          a.beginPath();a.moveTo(W*.282,H*.564);
          a.arc(W*.282,H*.564,H*.295,-PI/2+i*TAU/10,-PI/2+(i+1)*TAU/10-.036);
          a.closePath();a.fillStyle=i<8?teal:clay;a.fill();
        }
        a.fillStyle='#f2c256';a.save();a.translate(W-60,15);a.rotate(.18);a.fillRect(0,0,45,44);a.restore();
        a.strokeStyle='#286c91';a.lineWidth=4;a.beginPath();a.moveTo(27,54);a.lineTo(175,51);a.stroke();
      } else {
        a.fillText(style==='Kwan'?'Renewal':'Q4 reports',28,40);
        for(let i=0;i<8;i++){
          a.fillStyle=i%2?c:mint;const h=30+rnd()*73+i*7;
          a.fillRect(37+i*(W-56)/8,H-h-30,(W-62)/10,h);
        }
      }
    });
    B(x, .83,z+.141,w,.058,.213,navy);
    for(let i=0;i<3;i++)B(x+w*.21+i*.204,.886,z+.161,.17,.052,.058,[teal,clay,navy][i]);
  }
  function canopy(id,x,z,yaw,label,num,c){
    start(x,z,yaw);
    const facing=id==='Kwan'||id==='Somchai', office=id==='Somchai', reception=id==='Pim', mentor=id==='Mali', shop=id==='Shop';
    const signHeight=mentor||facing?3.018:2.71;
    const signX=mentor?.48:0;
    carpet(0,.095,4.72,3.308,office?'#597a7b':reception?'#3d9796':c);
    // Low wood and fabric dividers, planted storage and a department sign.
    block(0,-1.183,4.62,.416);
    B(0,.584,-1.235,4.536,1.124,.208,c,weave);
    B(0,1.14,-1.235,4.658,.089,.256,oak,wood);
    for(const u of [-2.224,2.224]){
      B(u,.617,-1.235,.087,1.201,.241,cream);
      if(!reception)B(u,signHeight*.5,-1.266,.064,signHeight,.083,navy);
    }
    if(!reception){
      B(0,signHeight,-1.265,4.513,.069,.085,navy);
      badge(signX,signHeight,-1.12,label,num,c,mentor?3.415:3.56);
    }
    if(reception){
      // Inlaid brand wall behind the front desk.
      S(0,2.44,-1.34,4.85,4.863,.36,teal);
      for(let i=-10;i<=10;i++){
        B(.222*i,2.403,-1.141,.081,4.778,.061,'#329589');
      }
      S(0,2.96,-1.053,4.573,1.344,.166,cream);
      face(0,2.96,-.956,4.422,1.22,(a,W,H)=>{
        a.fillStyle=cream;a.fillRect(0,0,W,H);a.save();a.translate(93,86);a.rotate(-.11);
        a.fillStyle=sun;a.beginPath();a.arc(8,-5,49,0,TAU);a.fill();
        a.strokeStyle=teal;a.lineCap='round';a.lineWidth=24;a.beginPath();a.moveTo(-48,38);a.lineTo(-6,-28);a.lineTo(35,38);a.stroke();a.restore();
        a.textBaseline='middle';a.fillStyle=teal;a.font='bold 85px Arial';a.fillText('AsianWide',174,H*.411,425);
        a.fillStyle=hazel;a.font='bold 23px Arial';a.fillText('I N S U R A N C E    /    B K K',186,H*.774);
      });
      for(let i=-1;i<=1;i++){
        const yy=i?3.88:4.084;
        C(i*1.67,yy+.39,-.812,.032,.87,navy);
        add(potGeo,i*1.67,yy,-.812,.533,.319,.533,sun,solid,PI);
        E(i*1.67,yy-.15,-.812,.315,.167,.315,'#fff8a9',bright);
      }
    }
    if(shop){
      station(id,0,.07);
      block(0,-.342,4.17,1.699);
      S(0,1.121,-.706,4.123,2.22,.689,cream);
      for(let i=0;i<2;i++){
        const y=1.14+i*.54;
        B(0,y,-.42,3.985,.081,.681,oak,wood);
        for(let j=0;j<8;j++){
          const u=-1.726+j*.494;
          S(u,y+.222,-.342,.364,.36,.306,pick(colors));
          B(u,y+.236,-.184,.146,.087,.037,cream);
        }
      }
      for(let j=0;j<11;j++){
        let u=(j-5)*.372;
        S(u,2.344,-.621,.37,.117,1.053,j%2?cream:clay,solid,.226);
        S(u,2.15,-.112,.369,.203,.083,j%2?cream:clay);
      }
      table(0,.124,4.078,.861,c);
      S(.53,1.264,.143,.668,.464,.475,cream);
      B(.53,1.337,.388,.534,.204,.038,navy);
      C(-.439,1.062,.22,.346,.078,navy);E(-.439,1.139,.22,.269,.204,.269,sun);
      plant(-1.477,1.023,.087,.416,.742,teal);
      mug(1.486,1.023,.161,clay);
    } else {
      const npcX=mentor?2.163:1.599;
      station(id,npcX,.119,mentor?-.04:-.218);
      if(mentor||facing)board(mentor?.544:.626,-1.067,2.97,id,c);
      if(id==='Nida'||id==='Arun'||id==='Lek')cubbies(.272,-.9,3.459,c);
      if(id==='Jin'||id==='Dao'){
        S(0,1.62,-1.098,3.551,1.34,.16,cream);
        for(let i=0;i<6;i++){
          const yy=.276+i*.108;
          B(-1.348+i*.481,1.17+yy*.5,-.955,.309,yy,.118,pick([c,mint,sun]));
        }
      }
      block(-.578,.065,3.042,1.266);
      table(-.578,.068,3.037,1.177,office?navy:c);
      if(reception){
        S(-.582,.477,.536,3.058,.942,.216,teal);
        for(let i=0;i<18;i++)B(-1.961+i*.16,.477,.641,.056,.81,.04,mint);
        C(.408,1.066,.324,.331,.082,navy);E(.408,1.16,.324,.258,.196,.258,sun);
        C(.408,1.3,.324,.072,.124,navy);
      }
      if(mentor) {
        pad(-.166,1.022,.16,teal);lamp(-1.691,1.027,-.096,clay);
        books(-1.31,1.03,-.151,6,.405);mug(.589,1.028,.257,sun);
      } else if(id==='Jin') {
        for(let j=0;j<7;j++){
          const h=.211+rnd()*.59;
          C(-1.663+j*.299,1.024+h*.5,-.06,.245,h,pick([sun,c,mint,clay]));
        }
        pad(.508,1.024,.053,navy);
      } else if(id==='Kwan'){
        for(let i=0;i<3;i++)pad(-1.453+i*.852,1.033,.093,pick(colors));
        mug(.669,1.03,.112,rose);
      } else {
        pc(-.751,1.027,-.108,.844);
        if(id==='Dao')for(let j=0;j<3;j++)S(.459,1.096+.117*j,.066,.594,.11,.704,[sun,clay,c][j]);
        else if(!reception)pad(.424,1.024,.096,c);
        if(id==='Lek'||office)lamp(-1.799,1.03,.033,sun);
        else plant(-1.767,1.024,.093,.297,.87,id==='Arun'?sun:cream);
      }
    }
    // Side filing cabinet doubles as the divider between these bays.
    if(!shop&&!reception&&!mentor){
      const side=-2.118;
      block(side,.49,.646,1.72);
      S(side,.601,.559,.626,1.183,1.602,ice);
      for(let j=0;j<3;j++){
        S(side,.238+j*.366,1.369,.546,.321,.052,paper);
        S(side,.305+j*.366,1.414,.191,.038,.061,navy);
      }
      plant(side,1.192,.931,.425,.866,c);
    }
    cuts.push({obj:finish(),x,z,w:2.41,d:1.49,h:reception?4.82:3.084});
  }
  canopy('Nida',-11,-7.21,0,'Enrollment','01','#387a73');
  canopy('Arun',-5.5,-7.21,0,'Claims','02','#ba5540');
  canopy('Pim',0,-7.21,0,'Reception','00',teal);
  canopy('Dao',5.5,-7.21,0,'Benefits','03','#a44667');
  canopy('Lek',11,-7.21,0,'Records','04','#3766a1');
  canopy('Jin',-11,-1.025,0,'Actuarial','05','#7061ab');
  canopy('Mali',-3.813,-1.025,0,'Training','06','#147776');
  canopy('Shop',11,-1.025,0,'Supplies','07','#be573d');
  canopy('Kwan',-10.46,7.38,PI,'Brokers','08','#376893');
  canopy('Somchai',10.46,7.38,PI,'Director','09','#32525b');

  // McGoofy's personal office. Decor occupies pre-cleared shelves and an
  // equipment strip; buying or storing an item never blocks the walkway.
  const dx=3.3,dz=-.85;
  start(dx,dz);
  station('Desk',0,0,0,1.7);station('Beam',3,-.05,-.143);
  block(0,.013,4.12,1.25);block(.694,-1.144,5.618,1.458);
  table(0,0,4.086,1.171,teal);
  B(.639,.641,-1.718,5.69,1.22,.174,teal,weave);
  B(.639,1.279,-1.717,5.73,.091,.226,oak,wood);
  B(.12,1.392,-1.609,1.632,.905,.058,hazel);
  for(let i=0;i<5;i++) B(-.46+i*.286,1.457+(i%3)*.059,-1.569,.227,.225,.041,[cream,sun,mint,paper,rose][i],solid,0,0,rnd()*.29-.1);
  for(const side of [-1,1])B(1.57*side,.996,-1.546,.065,1.99,.069,navy);
  badge(0,2.302,-1.501,'Underwriting','10',teal);
  pc(-.418,1.023,-.18,.875);pad(.708,1.026,.159,teal);
  S(1.205,1.066,.229,.293,.084,.404,navy);
  B(1.207,1.116,.117,.219,.012,.095,mint);
  for(let j=0;j<3;j++)for(let i=0;i<3;i++)B(1.125+i*.081,1.114,.21+.067*j,.053,.018,.045,j===2&&i===2?clay:cream);
  S(0,.681,.575,1.672,.395,.104,teal);
  face(0,.686,.634,1.602,.314,(a,w,h)=>{
    a.fillStyle=teal;a.fillRect(0,0,w,h);
    a.fillStyle=paper;a.font='bold 28px Arial';a.textAlign='center';a.fillText('McGoofy',w/2,h*.731);
  });
  B(2.772,.419,-1.041,1.371,.828,.884,teal);
  S(2.772,.856,-1.041,1.445,.115,.927,oak,wood);
  pc(2.772,.921,-1.192,.824);
  const workGroup=finish();
  
  function upgrade(key,build,x=dx,z=dz,y=0){
    start(x,z,0,y);build();const ob=finish();ob.visible=false;
    (decor[key]||=[]).push(ob);return ob;
  }
  upgrade('plant',()=>plant(-1.748,1.023,.226,.401,.976,clay));
  upgrade('lamp',()=>lamp(-1.344,1.029,-.105,sun));
  upgrade('mug',()=>mug(.276,1.034,.025,rose));
  upgrade('monitor',()=>pc(.661,1.035,-.426,.704,false));
  upgrade('chair',()=>chair(-.545,-.907,clay));
  upgrade('gold',()=>{
    S(0,.879,.596,3.881,.071,.076,sun);
    S(0,.436,.596,1.97,.058,.092,sun);
    C(1.32,1.104,-.29,.342,.144,ink);C(1.32,1.335,-.29,.113,.383,sun);
    add(potGeo,1.32,1.585,-.29,.381,.362,.381,sun);
  });
  upgrade('art',()=>{
    B(.017,.68,-1.597,.081,1.423,.058,navy);
    S(.095,1.526,-1.492,1.552,.749,.083,sun);
    face(.094,1.526,-1.443,1.409,.646,(c,w,h)=>{
      c.fillStyle='#9bdcd0';c.fillRect(0,0,w,h);
      c.fillStyle='#ffd77e';c.beginPath();c.arc(w*.72,h*.38,27,0,TAU);c.fill();
      for(let i=0;i<3;i++){c.fillStyle=[teal,'#457679','#304459'][i];c.beginPath();c.moveTo(-30,h);c.lineTo(w*(.36+i*.28),h*(.23+i*.21));c.lineTo(w*1.3,h);c.fill()}
    });
  },dx-1.951,dz+.233,.825);
  upgrade('rug',()=>carpet(.033,.499,4.632,3.812,'#398a8d'));
  upgrade('shelf',()=>cubbies(-1.722,-1.188,1.376,teal,false));
  upgrade('garden',()=>{
    S(1.667,1.396,-1.767,1.766,.251,.481,cream);
    for(let i=0;i<5;i++)plant(1.04+i*.315,1.489,-1.79,.265,1.231,cream);
  });
  upgrade('aquarium',()=>{
    for(const x of [.89,2.035])B(x,.511,-1.446,.085,1.109,.085,teal);
    S(1.461,1.085,-1.103,1.391,.094,.691,navy);
    B(1.461,1.488,-1.405,1.349,.817,.031,'#45abc5');
    B(1.461,1.481,-1.09,1.341,.822,.649,'#42b5ee',glass);
    plant(1.831,1.14,-1.105,.185,1.297,mint);
    S(1.461,1.932,-1.103,1.411,.115,.722,navy);
  },dx+1.247,dz,.965);
  const fish=upgrade('aquarium',()=>{
    E(0,0,0,.242,.153,.105,'#ff801e',bright);
    E(-.109,0,0,.098,.181,.038,sun);
    E(.059,.018,.046,.032,.032,.032,ink);
  },dx+2.627,dz-.918,2.465);
  upgrade('train',()=>{
    S(-.746,1.188,.474,1.064,.216,.197,paper);
    B(-.746,1.198,.578,.944,.084,.021,navy);
    B(-.746,1.14,.578,1.014,.04,.021,clay);
    for(let i=0;i<4;i++)E(-1.122+i*.253,1.072,.5,.136,.127,.192,navy);
  });
  upgrade('fan',()=>{
    C(1.772,1.063,.206,.33,.073,navy);C(1.772,1.243,.211,.066,.37,cream);
    E(1.772,1.566,.222,.625,.625,.156,navy);
  });
  const blades=upgrade('fan',()=>{
    for(let i=0;i<3;i++){const q=i*TAU/3;E(-Math.sin(q)*.14,Math.cos(q)*.14,0,.171,.26,.07,mint,solid,0,0,q)}
    E(0,0,.042,.145,.145,.093,sun);
  },dx+1.772,dz+.312,1.567);
  cuts.push({obj:workGroup,x:dx+.51,z:dz-.452,w:2.81,d:1.31,h:2.78});
  const owned=new Set();
  function decorate(ids=[]) {
    owned.clear();for(const key of ids)owned.add(key);
    for(const key in decor)for(const o of decor[key])o.visible=owned.has(key)&&workGroup.visible;
  }
  // Interior floor, aisle inlays, window planters, atrium and lounge
  start();
  B(0,-.279,0,29.66,.532,21.714,teal);
  add(plane,0,floorY,0,29.54,21.57,1,paper,floorMat,-PI/2);
  for(let s of [-1,1]){
    B(s*14.588,.155,0,.323,.311,21.436,oak,wood);
    B(0,.155,s*10.602,29.44,.311,.323,oak,wood);
    for(let z of [-8,-4,1,5,8.56])plant(s*14.46,.299,z,.625,1.63,cream);
    for(let x of [-13,-8,-3,3,8,13])plant(x,.299,s*10.619,.606,1.437,cream);
    for(const j of [-1,1]){
      const x=s*5.335+j*4.36;
      B(x,.004,3.751,.048,.006,1.661,'#ce9d67');
    }
    B(s*5.334,.007,2.921,8.753,.004,.047,'#ce9d67');
    B(s*5.334,.007,4.581,8.753,.004,.047,'#ce9d67');
    // Two comfortable corner lounges. Keep the middle aisle open.
    const u=s*4.621,z=8.29;
    block(u,z,3.825,1.53);shade(u,z,5.566,2.446);carpet(u,z,4.487,2.741,s===1?'#557dad':'#c6634f');
    S(u,.317,z,3.71,.459,1.269,navy);
    S(u, .798,z+.449,3.719,1.38,.339,s===1?mint:clay,weave);
    for(let j=-1;j<=1;j++)S(u+j*1.079,.624,z-.109,1.042,.326,.957,s===1?mint:clay,weave);
    for(let j of [-1,1]){
      S(u+j*1.686,.71,z,.35,.731,1.199,s===1?mint:clay,weave);
      S(u+j*1.148,1.043,z,.63,.629,.281,j===1?sun:cream,weave,-.168,0,j*.241);
    }
    block(s*7.051,7.912,.868,.871);
    plant(s*7.051,0,7.912,.821,1.412,cream);
  }
  // Sunbeams from the rear arcade, with softly feathered edges. This single
  // texture costs one draw call instead of drawing a second depth pass.
  const indirect=new T.MeshBasicMaterial({transparent:true,depthWrite:false,
    map:tex(1024,768,(a,w,h)=>{
      a.save();a.transform(1,0,.36,1,-182,0);
      for(let x=-260;x<1300;x+=96){
        const sunshade=a.createLinearGradient(x,0,x+96,0);
        for(const [p,v] of [[0,.15],[.07,.113],[.14,.019],[.76,.026],[.93,.077],[1,.15]])
          sunshade.addColorStop(p,'rgba(59,58,119,'+v+')');
        a.fillStyle=sunshade;a.fillRect(x,0,97,h);
      }
      a.restore();
      a.globalCompositeOperation='destination-in';
      const fade=a.createLinearGradient(0,0,0,h);
      fade.addColorStop(0,'#000');fade.addColorStop(.74,'#0005');fade.addColorStop(1,'#0000');
      a.fillStyle=fade;a.fillRect(0,0,w,h);a.globalCompositeOperation='source-over';
      a.save();a.transform(1,0,-.23,1,45,0);
      const band=a.createLinearGradient(0,225,0,410);
      for(const [p,v] of [[0,0],[.06,.17],[.91,.096],[1,0]])band.addColorStop(p,'rgba(255,227,150,'+v+')');
      a.fillStyle=band;a.fillRect(-100,224,1400,191);a.restore();
    })
  });
  add(plane,0,.023,0,29.54,21.57,1,paper,indirect,-PI/2);
  for(let i=-6;i<=6;i++){
    const x=i*2.14;
    B(x,.033,-10.121,2.128,.054,.799,oak,wood);
    // Sun through the tall windows, slanted shadows on the far aisle.
    B(x+.391,.012,-8.067,.107,.004,4.262,'#7c7071',glass,0,.179);
  }
  finish();
  const windows=[];
  for(const side of [-1,0,1]){
    const span=side?21.335:29.416,count=side?7:11;
    start(side*14.689,side?0:-10.627,-side*PI/2);
    for(let i=0;i<=count;i++){
      const u=span*(i/count-.5);
      B(u,3.776,0,.112,7.605,.105,'#4c727b');
      B(u+.066,3.776,.016,.042,7.605,.119,cream);
      if(i<count){
        const w=span/count;
        B(u+w*.5,1.418,.013,w-.121,2.197,.018,'#a9fafc',glass);
        B(u+w*.5-.476,1.503,.035,.087,2.009,.014,paper,glass,0,0,-.22);
        B(u+w*.5-.229,1.503,.035,.184,2.009,.014,paper,glass,0,0,-.22);
      }
    }
    B(0,2.529,0,span,.069,.118,cream);
    B(0,5.636,0,span,.097,.118,'#598189');
    B(0,6.007,0,span,.378,.217,oak,wood);
    windows.push({side,obj:finish()});
  }

  // Skyline: a blend of pastel concrete towers, sunlight on glass offices,
  // sky gardens, scooters' roofs, a raised commuter line and clouds.
  const tower=flat(tex(128,256,(c,w,h)=>{
    c.fillStyle='#fffbf2';c.fillRect(0,0,w,h);
    for(let j=0;j<12;j++)for(let i=0;i<5;i++){
      c.fillStyle=pick(['#88bfce','#c3dbe0','#aed3df','#90c1cb','#fff2b3']);
      c.fillRect(9+i*23,6+j*21,20,15);
    }
  }));
  start();
  B(0,-9.927,0,142,1,120,'#89a7a8',bright);
  const towers=['#ffe1cf','#f2eacb','#cfeced','#bce2e8','#b2d7e0','#ced7ec'];
  for(let ring=0;ring<2;ring++)for(let i=0;i<32;i++) {
    const ang=TAU*(i+ring*.69)/32,R=29+ring*14+rnd()*4;
    const x=Math.sin(ang)*R,z=Math.cos(ang)*R;
    const w=3.7+rnd()*2.7,h=7+ring*6+rnd()*13;
    B(x,h*.5-10,z,w,h,w,pick(towers),tower);
    B(x,h-10,z,w+.132,.417,w+.123,pick(towers),bright);
    if(i%3===0){
      B(x,h-9.374,z,w*.6,1.309,w*.641,'#99bacb',bright);
      C(x,h-8.085,z,.106,3.622,'#7ca9b9',bright);
    }
    if(i%4===0){
      B(x,h-9.644,z,w*.714,.419,w*.688,'#75a589',bright);
      for(let j=0;j<4;j++)E(x-.78+rnd()*2,h-9.328,z-.6+rnd()*2,1.5,1.389,1.426,'#8bca99',bright);
    }
    if(ring)for(let j=0;j<4;j++)E(x+1.712*j,12+(i%5)*2,z,6,2.56+rnd()*3,4,'#fff8e9',bright);
  }
  for(let i=0;i<24;i++){
    const x=-34+i*2.98;
    if(i%3===0)B(x,-5.09,-17.408,.66,9.281,1.279,'#7c9ea1');
    for(const sign of [-1,1]){
      const z=sign*(14+rnd()*2);
      E(x,-6.337,z,3.866,3.872,3.915,pick(['#428876','#75bd8e','#86c6a8']),bright);
      if(i%3===0)B(x,-6.998,z-sign*1.919,1.932,.74,1.527,pick([cream,clay,sun]),bright);
    }
  }
  B(0,-.77,-17.351,68,.748,2.421,'#91acb1');
  B(0,-.485,-16.121,68,.149,.109,cream);
  B(0,-.341,-17.034,68,.113,.211,navy);
  finish();
  start();
  for(let j=0;j<3;j++){
    const x=j*6.605;
    S(x,.569,0,6.529,1.654,1.931,'#fffbeb');
    S(x,1.428,0,5.831,.15,1.374,'#b7d9e5');
    B(x,.653,0,6.539,.741,1.963,navy);
    B(x,.113,0,6.526,.179,1.959,clay);
    for(let k=-3;k<=3;k++){
      B(x+.868*k,.682,.99,.116,.864,.033,cream);
      if(k%3===0)B(x+.868*k,.594,.993,.431,.471,.033,'#647e94');
    }
    E(x+3.261,.12,.656,.066,.217,.216,'#ffecac',bright);
  }
  const trainLine=finish();trainLine.position.z=-17.41;
  function update(t,dt,camera,player) {
    trainLine.position.x=((t*3.753+21)%86)-40;
    if(blades.visible)blades.rotation.z=t*5.13;
    if(fish.visible){
      fish.position.x=dx+2.607+.371*Math.sin(t*1.69);
      fish.position.y=2.525+Math.sin(t*3)*.066;
      fish.rotation.y=Math.cos(t*1.69)>0?0:PI;
    }
    const eye=camera?.position;
    if(!eye)return;
    for(const {side,obj} of windows)obj.visible=side?eye.x*side<14.529:eye.z> -10.523;
    if(!player||!Number.isFinite(player.x+player.z))return;
    // Hide only islands between the character and camera. A short swept
    // segment test handles near-parallel view directions without division.
    for(const cut of cuts){
      const steps=10,end=Math.min(1,(cut.h-.67)/Math.max(.1,eye.y-.67));
      let visible=true;
      for(let i=1;i<=steps;i++){
        const p=i/steps*end;
        const u=player.x+(eye.x-player.x)*p,v=player.z+(eye.z-player.z)*p;
        if(Math.abs(u-cut.x)<cut.w-.057&&Math.abs(v-cut.z)<cut.d-.06){visible=false;break}
      }
      if(cut.obj.visible===visible)continue;
      cut.obj.visible=visible;
      if(cut.obj===workGroup)for(const key in decor)for(const ob of decor[key])ob.visible=visible&&owned.has(key);
    }
  }
  return {stations,blocks,bounds,update,decorate};
}

