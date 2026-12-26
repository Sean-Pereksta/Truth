// Decorative joinery in ship space. Outboard of the walkable hull, using
// the hull and scenery batches so a broken wale or rail loses its gilding.
const gold=0xffbd4c, shine=0xffdf83, antique=0xb37130, pitch=0x302028,
  teak=0xad5230, dark=0x562725, iron=0x293546, sides=[-1,1]
const {sin,cos,PI,min,max}=Math

export function sheer(s,wall,half,side,z,Z,close){
  const B=s.beam,D=s.deck,L=s.length,armor=s.refit?.[0]||0
  const p=(v,d,h)=>[side*(half(v,h)+d),h,v]
  const lift=v=>min(1.44,B*.107)*Math.pow(2*Math.abs(v)/L,5)*(v>0?.49:.64)
  function band(y,Y,d,color,curl){
    const a=curl*lift(z),b=curl*lift(Z)
    wall.quad(p(z,d,y+a),p(Z,d,y+b),p(Z,d,Y+b),p(z,d,Y+a),color,(Z-z)/5,(Y-y)/3,z/5,.03)
  }
  // The armour follows the waterline. Keep even a full refit below
  // the sills of the lowest battery.
  band(.41,.65,.025,0x472127,.15)
  if(armor){
    band(.07,1.17,.05,armor>=3?0x61847e:0xc07545,.12)
    band(1.14,1.22,.07,gold,.12)
    if(close)band(.82,.865,.072,antique,.12)
  }
  for(let l=0;l<s.rows;l++){
    const y=D-l*2.65
    band(y-.37,y-.16,.061,dark,.64)
    band(y-.19,y-.06,.078,l===0?gold:antique,.64)
    if(close){
      band(y-.365,y-.31,.086,antique,.64)
      band(y-.12,y-.075,.092,shine,.64)
      band(y-.055,y-.012,.102,pitch,.64)
    }
  }
  if(close){
    // A beaded moulding merging into the bow cheeks.
    const top=v=>p(v,.113,D-.254+.53*lift(v))
    wall.rod(top(z),top(Z),.105,teak,.104,5)
  }
}

export function quarter(s,kit,lights,half,close){
  const {rod,box,quad}=kit,L=s.length,D=s.deck,B=s.beam,end=L/2,W=2*half(end),
    paint=s.color,capital=s.rows>=3||[8,12].includes(s.kind),
    light=s.role==='raider'||s.role==='galley'||s.kind===7||s.role==='gunship',
    high=capital?1.52:light?.74:1.09
  // Broken pediment, wreathed shell and gilt ribbon over the name board.
  // It stands outside the stern rail, with its own back facing the deck.
  const z=end+.285,H=high*min(1.3,W/6)
  const arch=t=>D+H*(.57+.52*cos(PI*t*.82)**4+.18*t*t)
  for(const d of sides){
    const pt=(t,h=0,offset=0)=>[d*W*.526*t,arch(t)+h,z+offset]
    const N=close?15:7
    for(let j=0;j<N;j++){
      const a=j/N,b=(j+1)/N,lo=v=>[d*W*.526*v,D-.105,z]
      quad(lo(a),lo(b),pt(b),pt(a),paint,.08,.52,.06*j,.02)
      quad(pt(a),pt(b),pt(b,0,-.35),pt(a,0,-.35),teak)
      rod(pt(a),pt(b),.099,gold,.102,6)
      if(close){
        rod(pt(a,.079,.029),pt(b,.079,.029),.027,shine,.027,4)
        rod(pt(a,-.165,.033),pt(b,-.165,.033),.04,antique,.04,5)
      }
    }
    rod([0,D-.108,z+.047],[d*W*.525,D-.1,z+.047],.112,gold,.118,6)
    if(close){
      // Leaves curve up from the lower side rails, meeting the fan.
      const vine=t=>[d*W*(.285+t*.212),D+H*(.24+.28*t+.088*sin(t*5)),z+.122]
      for(let i=0;i<8;i++){
        const a=vine(i/8),b=vine((i+1)/8)
        rod(a,b,.042,gold,.041,5)
        rod(a,[b[0],b[1]+(i%2?-.116:.17)*H,z+.147],.07,i%2?antique:shine,.008,5)
      }
      for(let i=0;i<6;i++){
        const theta=(i+.5)*.223
        const x=d*sin(theta)*min(.72,W*.131)
        rod([x*.12,D+.388*H,z+.089],[x,D+(.42+.48*cos(theta))*H,z+.144],.034,gold,.086,7)
        rod([x,D+(.42+.48*cos(theta))*H,z+.144],[x*1.07,D+(.45+.51*cos(theta))*H,z+.122],.086,shine,.005,7)
      }
    }
  }
  // Swept quarter galleries: facets wrap the glazing onto the stern.
  // Start aft of the final gun on each deck.
  const ornate=s.role==='citadel'||s.major&&s.role==='battery'||[8,12,16,17,18,19,21,22].includes(s.kind)
  const n=light?0:min(s.rows,3)
  const span=min(1.84,B*(capital?.12:.107)),run=min(L*.112,7.1)
  if(n&&!ornate)for(const side of sides){
    const profile=[[0,-.09],[.124,.62],[.35,.94],[.595,1],[.85,.99],[1,.67],[1.056,-.134]]
    const vertex=(t,out,y,lift=0)=>{
      const v=end-run*(1-t)
      return [side*(half(min(v,end))+out*span+lift),y,v]
    }
    for(let j=1;j<profile.length;j++){
      const [a,A]=profile[j-1],[b,C]=profile[j]
      const at=(u,y,f=0)=>vertex(a+(b-a)*u,A+(C-A)*u,y,f)
      const base=D-2.65*n
      // Curved supporting knees and the gilt fan under the sill.
      const point=(u,r)=>vertex(a+(b-a)*u,(A+(C-A)*u)*r,max(.023,base-1.4*(1-r)**1.42))
      for(let i=0;i<3;i++){
        const r=i/3,R=(i+1)/3
        quad(point(0,r),point(0,R),point(1,R),point(1,r),i?paint:dark)
        rod(point(0,r),point(0,R),.095,gold,.091,5)
      }
      for(let l=0;l<n;l++){
        const y=D-2.65*(l+1)
        const panel=(u,v,h,H,f,c)=>quad(at(u,y+h,f),at(v,y+h,f),at(v,y+H,f),at(u,y+H,f),c,.41,.62)
        const cornice=(h,r,c,f=0)=>rod(at(0,y+h,f),at(1,y+h,f),r,c,r,6)
        panel(0,1,0,2.69,0,paint)
        cornice(.12,.14,gold,.02)
        cornice(2.41,.167,teak,.051)
        cornice(2.58,.095,gold,.108)
        if(j!==1){
          panel(.087,.913,.47,2.136,.04,0x14283a)
          panel(.147,.853,.61,1.98,.057,0x256372)
          rod(at(.067,y+.31,.08),at(.067,y+2.39,.08),.088,gold,.07,5)
          if(close){
            for(const u of [.19,.5,.81])rod(at(u,y+.53,.085),at(u,y+2.078,.085),.033,gold,.037,5)
            for(const h of [.5,1.06,1.57,2.079])panel(.098,.905,h,h+.061,.105,gold)
            panel(.21,.78,1.87,1.93,.08,0x7db4b2)
            rod(at(.07,y+2.06,.095),at(.5,y+2.28,.095),.054,shine,.066,5)
            rod(at(.5,y+2.28,.095),at(.925,y+2.06,.095),.066,shine,.052,5)
          }
        }
      }
      const roof=(u,r)=>vertex(a+(b-a)*u,(A+(C-A)*u)*(1-r),D+.033+r*.58)
      quad(roof(0,0),roof(1,0),roof(1,1),roof(0,1),0x273744)
      rod(roof(0,0),roof(0,1),.052,gold,.054,5)
    }
    if(close){
      const x=(W*.5+span*.64)*side
      rod([x,D+.034,end],[x,D+.51,end],.136,teak,.113,7)
      lights.rod([x,D+.49,end],[x,D+1,end],.15,0xffcd6b,.22,6)
      rod([x,D+.99,end],[x,D+1.32,end],.26,iron,.016,6)
      for(let i=0;i<6;i++){
        const a=PI*i/3
        rod([x+.151*cos(a),D+.48,end+.151*sin(a)],[x+.223*cos(a),D+1,end+.223*sin(a)],.024,gold,.028,4)
      }
    }
  }
  const base=D-2.65*min(3,s.rows)
  // Rudder post and pintles. Bronze reinforcing straps show the steering refit.
  const fittings=s.refit?.[3]?gold:iron
  box(0,base*.5-.52,end+.35,.285,base+1.2,.32,dark)
  for(const u of [.12,.43,.74])box(0,base*u,end+.353,.351,.136,.48,fittings)
  if(close||capital)for(const side of sides){
    const k=min(.47,B*.039),z=end+.44
    for(let j=0;j<4;j++){
      const a=j/4,b=(j+1)/4,at=t=>[side*(W*(.39-.098*t*t)),base-.31-1.4*t,z-.38*t]
      rod(at(a),at(b),k*.42,antique,k*.42,6)
    }
  }
}

export function stem(s,kit,half,close){
  const {rod,quad}=kit,L=s.length,B=s.beam,D=s.deck,paint=s.color
  const prow=s.role==='raider',rise=min(2.49,B*.19)
  for(const d of sides){
    // Sweep the beakhead up from the forefoot to the base of the jib.
    const rail=(t,h)=>{
      const z=-L*(.38+.164*t),r=half(z)
      const x=(r+min(.22,.1+.16*t))*(1-.76*t**9)
      return [d*x,D+rise*t**3*.59-h*(1-.739*t*t),z]
    }
    for(let i=0;i<13;i++){
      const a=i/13,b=(i+1)/13
      quad(rail(a,.03),rail(b,.03),rail(b,.59),rail(a,.59),paint)
      for(const h of [0,.64])rod(rail(a,h),rail(b,h),.093,h?antique:gold,.098,6)
      if(close&&i>4)rod(rail(a,.89),rail(a,-.09),.079,teak,.057,6)
    }
    const cut=t=>[d*.132,D+rise*.51-(D+.56)*t,-L*(.548-.054*t**1.34)]
    for(let i=0;i<6;i++){
      const a=i/6,b=(i+1)/6
      quad(cut(a),cut(b),[d*.133,cut(b)[1],-L*.49],[d*.133,cut(a)[1],-L*.49],dark)
      rod(cut(a),cut(b),.127,teak,.142,6)
    }
    if(!close||s.major||[1,6,7,12,15,17,18,19,20,21,22].includes(s.kind))continue
    // A diving petrel at the prow, feathers raking aft.
    const neck=[0,D+.41*rise,-L*.545]
    for(let j=0;j<7;j++){
      const r=j/7,c=d*rise*(.31+.74*r)
      const base=[d*.194,neck[1]+(.04-.37*r)*rise,neck[2]+r*.72]
      const bend=[c,base[1]+rise*.248,base[2]+.65]
      rod(base,bend,.147,antique,.113,7)
      rod(bend,[c*1.16,base[1]+rise*(prow?.18:.42),base[2]+rise*1.42],.115,gold,.012,7)
    }
    rod(neck,[0,neck[1]+rise*.24,neck[2]-.28],.174,gold,.125,8)
    rod([0,neck[1]+rise*.24,neck[2]-.28],[0,neck[1]+rise*.185,neck[2]-.65],.127,shine,.01,6)
  }
}
