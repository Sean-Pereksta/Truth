// The patrol rigs share the game's yard, rigging, damage and cloth solvers.
// Positions, cut, mast height, spread, bow, stern, strake, canvas.
export const patrolRigs=[
 [[-.274,-.054,.146],'LSL', .92,1.07,3.3,.39,0x4c304b,0xcabae5],
 [[-.235,.063],      'SS',  .87,1.22,5.2,.14,0x9c481b,0xffe7ac],
 [[-.29,-.076,.132], 'LLL', .68,1,   3.2,.47,0x155446,0x93dbb6],
 [[-.263,-.06,.137], 'FSG', .97,1.16,3.5,.34,0x175580,0xe4f7ff],
 [[-.292,-.079,.123],'SSG',1.15,1.2, 3.1,.33,0xae6224,0xfff5d8],
 [[-.215,.081],      'SG',  .78,1.13,5.9,.09,0x1f4a54,0xeece98],
 [[-.271,-.09,.116], 'SSL',1.04,1.1, 5.6,.08,0x932738,0xffca8c],
 [[-.301,-.14,.013,.146],'LLSL',.74,1.05,3.4,.41,0x274365,0xe7f3ff],
 [[-.285,-.078,.135],'FFF', .91,1.16,5.3,.18,0x751f1b,0xf69957],
 [[-.291,-.142,.01,.144],'FSSL',1,1.1,4.5,.14,0xaa3115,0xffb872],
 [[-.3,-.15,0,.148], 'SSSF',1.11,1.16,3.8,.2,0x144a66,0xbce7e9],
 [[-.307,-.212,-.126,-.04,.048,.143],'FSSSSG',1.12,1.16,5.5,.07,0x312142,0xd7cae3]
]
// Cut as silhouettes, readable in the folds of the main course. Leave the
// dyed edges visible on both faces even when the prize changes allegiance.
const charges=[
 'M0 -42 Q-145 -180 -300 -90 L-190 -49 -218 -22 -68 19 -19 60 -65 154 0 125 65 154 19 60 68 19 218 -22 190 -49 300 -90 Q145 -180 0 -42',
 'M22 -179 -138 35 -27 35 -75 184 141 -31 18 -31 105 -179Z M-190 -62 -298 -104 -252 -26 -136 -17Z M162 17 294 32 228 102 110 68Z',
 'M0 -154 42 -106 22 -24 93 -62 187 -153 150 -14 43 27 171 26 256 130 109 65 32 87 0 182 -32 87 -109 65 -256 130 -171 26 -43 27 -150 -14 -187 -153 -93 -62 -22 -24 -42 -106Z',
 'M-280 -71 -132 -121 Q8 -164 -29 7 Q58 -112 265 -149 L184 -69 227 -71 99 29 259 45 108 65 37 86 64 164 22 153 -18 101 -99 174 -75 86 Q-173 51 -87 -3 Q-20 -123 -123 -82Z',
 'M0 -194 29 -47 191 -145 73 -23 290 0 73 23 191 145 29 47 0 194 -29 47 -191 145 -73 23 -290 0 -73 -23 -191 -145 -29 -47Z',
 'M-25 -132 A30 30 0 1 1 25 -132 Q116 -100 114 -34 Q114 52 177 86 L177 105 -177 105 -177 86 Q-114 52 -114 -34 Q-116 -100 -25 -132 M-44 123 A44 44 0 0 0 44 123',
 'M-199 -111 -87 -27 0 -165 87 -27 199 -111 147 62 -147 62Z M-143 82 H143 V116 H-143Z M0 129 36 152 0 178 -36 152Z',
 'M0 -185 80 -49 24 -73 24 47 132 -83 182 -83 72 55 233 30 132 115 40 109 0 181 -40 109 -132 115 -233 30 -72 55 -182 -83 -132 -83 -24 47 -24 -73 -80 -49Z',
 'M-26 166 -217 -21 Q-195 -93 -142 -98 L-63 72 -112 -124 Q-79 -164 -21 -163 L0 83 21 -163 Q79 -164 112 -124 L63 72 142 -98 Q195 -93 217 -21 L26 166Z',
 'M4 -192 Q22 -75 -65 -41 Q-109 -67 -101 -123 Q-207 101 -65 143 Q-101 72 4 7 Q-14 69 64 143 Q189 116 138 -72 L86 -28 Q106 -126 4 -192',
 'M-167 -156 H167 L38 0 167 156 H-167 L-38 0Z M-232 -71 -174 0 -232 71 -290 0 M232 -71 290 0 232 71 174 0',
 'M0 -185 28 -136 99 -164 106 -93 201 -87 146 -28 261 0 146 28 201 87 106 93 99 164 28 136 0 185 -28 136 -99 164 -106 93 -201 87 -146 28 -261 0 -146 -28 -201 -87 -106 -93 -99 -164 -28 -136Z M0 -81 A81 81 0 1 0 0 81 A81 81 0 1 0 0 -81Z'
]
export function patrolSeal(c,index){
 c.fill(new Path2D(charges[index]),'evenodd')
 c.lineWidth=3;c.strokeRect(-338,-211,676,422)
 for(const side of [-1,1])for(const edge of [-1,1]){
  c.save();c.scale(side,edge);c.translate(315,188);c.rotate(.7854)
  c.fillRect(-13,-13,26,26);c.restore()
 }
}

export function patrolProw(s,index,kit,lights,detail){
 const {rod,quad}=kit,B=s.beam,D=s.deck,L=s.length
 const bronze=0xb45a23,gold=0xffbe48,ivory=0xffefc0,azure=0x2aa3bd
 const jade=[0x9b69bc,0xfa6431,0x2b9771,azure,0xffc340,0x259894,0xd23730,0x688dbe,0xff8443,0xf72a26,azure,0x754189][index]
 const pt=(x,y,z)=>[x*B,D+B*y,z*B-.549*L]
 const oar=s.role==='galley',wing=[0,3,4,10].includes(index)
 rod(pt(0,-.19,.16),pt(0,.045,0),B*.048,bronze,B*.029,8)
 // Swept blades, folded wings, and scalloped fans share a gilt spine.
 for(const d of [-1,1])for(let i=0;i<5;i++){
  const u=i/5,span=wing?.34:oar?.13:.22
  const A=pt(d*.028,-.013-.07*u,.015),P=pt(d*.104,.078-.154*u,.075)
  const B1=pt(d*(span-.048*u),.16-.245*u,(wing?.12:.04)+.33*u)
  const C=pt(d*(span-.046-.05*u),.105-.235*u,.103+.38*u)
  quad(A,P,B1,C,i%2?bronze:jade)
  rod(P,B1,B*.008,gold,B*.002,5)
  if(detail)rod(A,C,.076,ivory,.02,5)
 }
 if(oar){
  for(const i of [-1,0,1])rod(pt(0,-.062,.03),pt(i*.074,-.035,i?-.155:-.244),B*.034,i?gold:ivory,.024,6)
 }else{
  const n=wing?5:8+index%3
  for(let i=0;i<n;i++){
   const a=i*Math.PI*2/n,at=r=>pt(r*Math.sin(a),.018+r*Math.cos(a),-.052)
   rod(at(.049),at(wing?.131:.109),B*.016,gold,.017,5)
  }
  rod(pt(0,.018,.031),pt(0,.018,-.066),B*.069,gold,B*.053,12)
  lights.rod(pt(0,.018,-.066),pt(0,.018,-.088),B*.043,jade,.05,10)
 }
}
