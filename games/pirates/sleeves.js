export function sleeves(kit){
 const {loft,bead,pipe,band,box,tint,skin,gold,v,cap,shirt,grade,role,specialist,navy,color,leather,cream}=kit
 const {sin,cos}=Math
 for(const b of [3,6]){
  const side=b===3?-1:1,arm=b+1,hand=b+2
  const cloth=role?.coat??(cap?navy:shirt)
  const wrist=cap?navy:skin
  // A low sleeve head overlaps the yoke. Elbow and wrist loops are
  // double-weighted so flexion doesn't pull the limbs apart.
  loft(b,cloth,[
   [-.247,.069,.077,0,0,.72,arm,.11],[-.21,.083,.088,0,-.003,.85],
   [-.19,.089,.093,0,-.004],[-.177,.098,.097,0,-.004,1.07],
   [-.158,.088,.092,0,-.009,.86],[-.132,.092,.099,0,-.011],
   [-.095,.098,.095,0,-.007,1.04],[-.073,.095,.097,0,-.004,.88],
   [-.057,.104,.104,0,-.003],[-.024,.108,.111,-side*.006,.002],
   [.011,.105,.107,-side*.012,.004,1.04,1,.085],
   [.04,.088,.091,-side*.02,0,1.04,1,.22],
   [.063,.058,.064,-side*.03,0,1.06,1,.38],[.072,.027,.032,-side*.055,0,.96,1,.68]
  ],12,(x,y,z,a,i)=>[x+.004*sin(4*a+i),y+.006*cos(3*a-i*.56),z+.004*sin(a*5-i)])
  loft(b,cap?navy:cream,[
   [-.253,.08,.082,0,0,.69],[-.238,.087,.089],[-.228,.091,.093],
   [-.214,.089,.093,0,0,.81],[-.203,.095,.099],[-.193,.091,.094]
  ],12,(x,y,z,a,j)=>[x,y+.005*sin(2*a+j*.35)-.006*cos(a),z])
  if(!cap)band(b,tint(cloth,.76),-.241,.008,.089,.091)
  if(grade>1){
   band(b,navy,-.108,.125,.104,.108)
   band(b,gold,-.088,.02,.107,.112)
   if(grade===3)band(b,gold,-.133,.02,.107,.112)
  }
  if(cap||specialist&&role?.volley){
   // Braid and epaulette sit above the curve of the shoulder.
   loft(b,cap?color:cloth,[[.008,.114,.119],[.048,.111,.114],[.072,.095,.09,-side*.017],[.092,.052,.052,-side*.027]],12)
   band(b,gold,.043,.013,.116,.119)
   band(b,0xa2763e,.022,.024,.115,.12)
   for(let j=-3;j<=3;j++){
    const angle=j*.44
    const x=side*cos(angle)*.113,z=sin(angle)*.119
    pipe(b,j%2?gold:0xb78942,[[x,.026,z,.01],[x*1.06,-.009,z*1.03,.01],[x*1.075,-.028,z*1.06,.007]],5)
   }
  }
  loft(arm,wrist,[
   [-.308,.041,.044,0,0,.88,hand,.73],[-.267,.043,.042,0,0,.86,hand,.32],
   [-.228,.047,.044],[-.173,.054,.05,.003*side,-.004],
   [-.119,.066,.058,.004*side,-.006],[-.085,.07,.069,.006*side,-.009,1.06],
   [-.057,.068,.066,.009*side,-.004],[-.03,.058,.06,.006*side,.005,.89,b,.12],
   [-.006,.056,.067,.003*side,.009,.94,b,.39],[.018,.06,.066,0,.006,1,b,.71],
   [.04,.067,.067,0,0,.98,b,.91],[.081,.073,.073,0,-.001,.74,b,.99]
  ],12)
  if(cap||specialist||v%3===1){
   loft(arm,cap?color:leather,[[-.269,.054,.052,0,0,.68],[-.255,.058,.055],[-.19,.067,.065],[-.177,.062,.061]],10)
   band(arm,cap?gold:0xa0683e,-.25,.012,.059)
   band(arm,cap?gold:0xa0683e,-.189,.009,.068)
   box(arm,gold,side*.059,-.219,.005,.011,.022,.022)
  }
  const base=cap?leather:skin,digit=tint(base,.94)
  loft(hand,base,[[-.062,.025,.042,0,0,.66],[-.037,.036,.054,0,.002],[-.008,.04,.058,0,.002],[.022,.039,.053],[.049,.034,.044,0,0,.96,arm,.17]],10)
  // Arched knuckles and four folded digits with the thumb across the grip.
  for(let j=0;j<4;j++){
   const z=(j-1.5)*.025,h=j===3?-.045:j===0?-.051:-.057
   pipe(hand,tint(base,1.06-j*.045),[[side*.024,-.016,z,.016],[side*.03,h+.014,z,.015],[side*.009,h,z,.014],[-side*.025,h+.002,z,.013],[-side*.043,h+.018,z,.011]],6)
  }
  pipe(hand,digit,[[-side*.018,.019,-.025,.024],[-side*.039,.009,-.041,.022],[-side*.052,-.012,-.043,.019],[-side*.041,-.028,-.027,.015]],7)
  if(!cap)bead(hand,tint(skin,1.2),-side*.054,-.024,-.038,.005,.009,.009,5)
 }
}
