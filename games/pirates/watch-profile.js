// Full skeleton for people who project to only a few dozen pixels. Retain
// the same hand, boot and weapon bones so sightlines and poses never change.
export function distantUniform({loft,box,band,skin,headHair,v,cap,helm,role,specialist,navy,scarf,gold,color,leather,jacket}){
 const pants=cap?0x303d51:specialist?navy:[0x624536,0x422e27,0x403137,0x53362a,0x232e3b,0x3c4142][v]
 for(const i of [9,11]){
  loft(i,pants,[[-.438,.081,.087,0,0,.58],[-.25,.104,.097],[.031,.112,.124]],5)
  loft(i+1,leather,[[-.39,.077,.074],[-.13,.093,.091],[.018,.073,.082]],5)
  loft(i===9?20:21,0x402725,[[-.109,.087,.148,0,-.047,.53],[-.048,.088,.148,0,-.05],[.02,.067,.074]],5)
 }
 if(cap)loft(0,navy,[[-.28,.28,.159,0,.035,.65],[.06,.185,.13]],6)
 loft(1,jacket,[[-.07,.203,.137,0,0,.67],[.117,.182,.132],[.39,.247,.146],[.478,.196,.119],[.512,.093,.081]],6)
 band(1,specialist?color:scarf,.064,.104,.206,.156,0,0,6)
 band(1,scarf,.509,.069,.118,.103,0,0,5)
 for(let i=3;i<=6;i+=3){
  loft(i,jacket,[[-.34,.087],[-.156,.106],[.075,.09]],5)
  band(i+1,cap||specialist?jacket:skin,-.151,.33,.077,.077,0,0,5)
  if(cap)band(i+1,gold,-.25,.05,.085,.085,0,0,5)
  band(i+2,skin,-.049,.151,.066,.075,0,0,5)
 }
 loft(2,skin,[[-.024,.074,.072],[.074,.138,.14],[.208,.145,.136],[.285,.102,.103]],6)
 loft(2,headHair,[[.011,.079,.059,0,.077],[.182,.151,.105,0,.049],[.26,.146,.122,0,.03]],6)
 if(helm||role?.armor)band(2,0x455765,.222,.153,.165,.174,0,0,6)
 else if(role?.volley||role?.blast||role?.bayonet){
  band(2,0x1a2428,.366,.25,.159,.173,0,0,6)
  band(2,gold,.456,.034,.16,.176,0,0,6)
 }else if(cap||!role&&!specialist&&v===4){
  loft(2,0x201d22,[[.249,.298,.267],[.319,.205,.177],[.41,.118,.128]],6,
   (x,y,z,a,i)=>[x,y+(i===0?.052*Math.cos(3*a):0),z])
  band(2,gold,.293,.031,.261,.233,0,0,6)
 }else band(2,scarf,.249,.114,.157,.161,0,0,6)
 // Active weapons are scaled by the exact same bones as the full outfit.
 band(13,0xdda347,-.079,.06,.087,.064,0,0,4)
 if(role?.axe)box(13,0x808892,0,-.77,-.07,.09,.265,.316)
 band(13,role?.axe?leather:0xc8d8e2,role?.pike?-.725:-.437,role?.pike?2.31:.937,.038,.028,0,0,4)
 box(14,leather,0,-.073,0,.055,.41,.052)
 box(14,0x627282,0,-.27,0,.091,.103,.251)
 box(15,leather,0,-.147,-.05,.068,.45,.079)
 box(16,0x934827,0,-.064,-.36,.081,.105,.74)
 const length=role?.bayonet?1.854:role?.sniper?1.635:1.431
 box(16,0x384555,0,0,-(length+.238)*.5,.064,.062,length-.238)
 if(role?.sniper)box(16,0xb08c49,0,.08,-.53,.064,.064,.546)
 loft(17,0xffd16a,[[0,.038],[.108,.109],[.431,.001]],5,(x,d,z)=>[x,z,-d])
 box(18,0xb9985a,0,0,-.45,.024,.024,.90)
 box(19,0xefe3b5,0,.07,0,.041,.12,.04)
}
