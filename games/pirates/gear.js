import * as T from '../stonefall/three.module.js'
import {itemAt,catalog,initArmory} from './armory.js'

// Bake the fittings, edge, wood and ornament into one shared draw per piece.
// A fresh group can be attached to a sailor without cloning the GPU buffers.
const models=new Map(),dressed=new WeakMap()
const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.22,side:T.DoubleSide})
const walnut=0x824626,leather=0x542b21,brass=0xe5ad54,silver=0xcbdee5,steel=0x647f93,black=0x172130
const gems=[0xb18f79,0x44c89b,0x388df9,0xab56ed,0xffbe35,0xe22842]
const boreRadius=w=>w.weight>=5?.047:w.type==='musket'?.031:.026
// Height of the clear sight line above the bore, in model metres. Include
// the bell, incendiary bands and the Kraken's raised arms in the envelope.
export function sightHeight(w){
 const rim=boreRadius(w)*(w.pellets>1?2.61:w.burn?1.62:1.33)
 return Math.max(rim,w.id==='kraken'?.136:0)+.035
}
function build(w,holstered=false){
 const positions=[],colors=[],normals=[],matrix=new T.Matrix4(),normalMatrix=new T.Matrix3()
 const pos=new T.Vector3(),normal=new T.Vector3(),color=new T.Color(),rotation=new T.Quaternion()
 function add(geo,tint,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
  matrix.compose(pos.set(x,y,z),rotation.setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz))
  normalMatrix.getNormalMatrix(matrix)
  color.set(tint)
  const a=geo.attributes
  for(let i=0;i<(geo.index?.count??a.position.count);i++){
   const idx=geo.index?geo.index.getX(i):i
   pos.fromBufferAttribute(a.position,idx).applyMatrix4(matrix)
   normal.fromBufferAttribute(a.normal,idx).applyNormalMatrix(normalMatrix)
   positions.push(pos.x,pos.y,pos.z)
   normals.push(normal.x,normal.y,normal.z)
   colors.push(color.r,color.g,color.b)
  }
  geo.dispose()
 }
 function box(c,x,y,z,dx,dy,dz,rx=0,ry=0,rz=0){
  add(new T.BoxGeometry(dx,dy,dz),c,x,y,z,rx,ry,rz)
 }
 function tube(c,x,y,z,r,base,h,rx=0,rz=0,n=16){
  add(new T.CylinderGeometry(r,base,h,n),c,x,y,z,rx,0,rz)
 }
 function stone(c,x,y,z,rx,ry=rx,rz=rx){
  add(new T.IcosahedronGeometry(1,1),c,x,y,z,0,0,0,rx,ry,rz)
 }
 const trim=w.burn?0xec7e33:w.clip?0xf0c873:w.id==='widow'||w.id==='lastWord'?silver:w.rarity?brass:0xce8b39
 const wood=w.burn?0x521d19:w.clip?0x183442:['blackwater','widow','king'].includes(w.id)?0x301e22:w.rarity>=3?0x65222a:walnut
 const metal=w.rarity>=3?0x28394e:w.rarity?steel:0x686466
 const gem=gems[w.rarity],half=Math.PI/2
 function ornament(side,x,y,z,scale){
  for(let i=0;i<7;i++){
   const offset=(i-3)*.014*scale
   box(trim,x*side,y,z+offset,.006,.004*scale,(.046-.005*Math.abs(i-3))*scale,i%2?.69:-.69)
  }
  stone(gem,x*side,y,z,.009,.013*scale,.013*scale)
 }
 if(w.capacity){
  const long=w.type==='musket',L=w.barrel,flare=w.pellets>1
  const bore=boreRadius(w)
  if(long){
   box(wood,0,-.062,.195,.09,.118,.36,.13)
   box(trim,0,-.086,.37,.098,.125,.02,.13)
   box(wood,0,-.047,-L*.4,.073,.059,L*.82)
   box(metal,0,-.081,-L*.42,.015,.015,L*.91)
   if(w.rarity>1)for(const side of [-1,1])ornament(side,.046,-.061,.182,1.4)
   if(w.id==='rifle'||w.id==='blackwater'){
    box(trim,0,.036,-.194,.04,.018,.024)
    for(const z of [.47,.53,.59])tube(trim,0,0,-L*z,.044,.044,.009,half)
   }
  }else{
   box(wood,0,-.073,.028,.06,.181,.074,-.44)
   stone(trim,0,-.153,.065,.043,.024,.046)
   box(wood,0,-.029,-L*.35,.063,.04,L*.8)
   if(holstered){
    const radius=w.capacity===2?.069:.057
    tube(leather,0,-.008,-L*.55,radius*1.18,radius*.9,L*.67,half)
    tube(brass,0,-.008,-L*.24,radius*1.22,radius*1.22,.019,half)
    tube(0x372321,0,-.008,-L*.81,radius,radius,.036,half)
   }
   if(w.rarity>=2)for(const side of [-1,1]){
    stone(trim,side*.031,-.094,.037,.008,.033,.025)
    stone(gem,side*.036,-.094,.037,.008,.018,.016)
   }
  }
  if(w.clip){
   const height=.112+w.capacity*.012
   box(black,0,-height*.5-.029,-.168,.096,height,.115,-.11)
   box(trim,0,-height-.028,-.155,.104,.023,.126,-.11)
   for(const side of [-1,1])for(let i=0;i<4;i++){
    box(i===0?trim:steel,.049*side,-height*.5-.04,-.21+i*.029,.006,height*.73,.008,-.11)
   }
  }
  if(w.burn){
   for(let i=0;i<6;i++)tube(i%2?0xffbe47:0xbf371e,0,0,-L*(.39+i*.058),bore*1.62,bore*1.48,.027,half)
   for(const side of [-1,1]){
    tube(0x952016,.068*side,-.024,-L*.35,.027,.027,.22,half)
    for(const z of [-.105,.105])tube(brass,.068*side,-.024,-L*.35+z,.03,.03,.027,half)
   }
  }
  if(w.scope){
   const length=long?.29+w.scope*.03:.23
   const center=-length*.39
   for(const z of [-.31,.31]){
    box(metal,0,.061,center+z*length,.032,.08,.028)
    tube(brass,0,.106,center+z*length,.045,.045,.026,half)
   }
   tube(black,0,.106,center,.036,.036,length,half)
   if(w.scope>=10){
    tube(steel,0,.106,center-.4*length,.04,.072,.19,half)
    tube(trim,0,.106,center-.5*length,.077,.077,.057,half)
    tube(0x32d8c3,0,.106,center-.5*length-.032,.064,.064,.009,half)
    tube(trim,0,.154,center,.033,.031,.047)
    tube(black,0,.181,center,.039,.039,.024)
    for(let i=0;i<9;i++)tube(brass,0,.106,center+.13+i*.011,.039,.039,.004,half)
   }
   for(const side of [-1,1]){
    const end=center+side*length*.5
    tube(trim,0,.106,end,.054,.054,.051,half)
    tube(0x42b8c5,0,.106,end+side*.026,.042,.042,.005,half)
   }
  }
  for(const x of w.capacity===2?[-bore,bore]:[0]){
   tube(metal,x,0,-L*.5,bore*1.25,bore,L,half)
   tube(trim,x,0,-.041,bore*1.33,bore*1.33,.068,half)
   for(const at of [.32,.74,.945])tube(trim,x,0,-L*at,bore*1.27,bore*1.27,.018,half)
   if(flare){
    tube(metal,x,0,-L*.892,bore,bore*2.5,L*.21,half)
    tube(trim,x,0,-L*.992,bore*2.48,bore*2.61,.022,half)
   }
   tube(black,x,0,-L-.005,bore*(flare?2.28:.84),bore*(flare?2.28:.84),.015,half)
  }
  // Engraved side plate, frizzen, steel spring, ramrod and stepped breech.
  for(const side of [-1,1]){
   for(let i=0;i<3;i++)stone(i===1?black:brass,side*.045,-.016,-.095+.049*i,.009,.009,.01)
   box(trim,side*.032,-.04,-L*.39,.006,.006,L*.59)
  }
  tube(steel,0,-.061,-L*.5,.009,.009,L*.77,half)
  for(const z of [.21,.44,.8])tube(trim,0,-.06,-L*z,.013,.013,.034,half)
  tube(trim,0,0,.002,bore*1.3,bore*1.32,.022,half)
  tube(black,0,0,.019,bore*1.16,bore*1.29,.012,half)
  box(black,.038,.037,-.074,.022,.039,.014,.41)
  box(brass,.036,.012,-.069,.04,.017,.052)
  // Slung muskets share the same cached geometry as equipped ones.
  if(!w.scope&&(long||!holstered)){
   // An open rear notch with bright shoulders and a narrow brass bead.
   // A short bridge straddles both tubes on double-barrelled pieces.
   const eye=sightHeight(w),rear=-.105,front=-L*(flare?.977:.9)
   const base=bore*1.1,tip=eye-.014
   for(const z of [rear,front]){
    box(black,0,base,z,w.capacity===2?bore*2.5:.044,.019,.032)
   }
   const seat=eye-.029
   box(metal,0,(base+seat)/2,rear,.049,seat-base,.026)
   box(trim,0,seat-.005,rear,.052,.003,.028)
   for(const side of [-1,1]){
    box(black,side*.018,(seat+eye)/2,rear,.011,eye-seat,.025)
    box(trim,side*.018,eye,rear,.011,.004,.026)
   }
   box(black,0,(base+tip)/2,front,.011,tip-base,.024)
   box(trim,0,tip-.004,front,.012,.009,.027)
  }
  box(steel,.044,.035,-.016,.026,.089,.03,-.46)
  box(silver,.044,.069,-.043,.029,.026,.053)
  box(trim,0,-.078,-.046,.024,.013,.082)
  box(trim,0,-.052,-.089,.02,.065,.014)
  box(steel,0,-.052,-.042,.014,.039,.018,.33)
  for(const side of [-1,1]){
   box(trim,side*.04,-.018,-.049,.013,.033,.144)
   stone(gem,side*.049,-.017,-.05,.009,.019,.019)
   if(w.rarity>=3)for(let i=0;i<7;i++){
    const a=i*.98
    stone(i%2?trim:silver,side*.036,.006*Math.sin(a),-L*(.13+i*.037),.006,.009,.012)
   }
  }
  if(w.id==='kraken'){
   stone(0x2f877e,0,-.003,-.579,.086,.081,.114)
   for(const side of [-1,1]){
    stone(trim,side*.078,.008,-.62,.024,.03,.035)
    stone(gem,side*.098,.005,-.62,.013,.02,.014)
    stone(black,side*.109,.005,-.62,.004,.013,.005)
   }
   for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    for(let i=0;i<7;i++){
     const r=.059+i*.009,t=a+i*.19
     stone(i%2?brass:0x64857a,r*Math.cos(t),r*Math.sin(t),-.64-i*.028,.022,.022,.03)
    }
   }
  }
  if(w.style==='bayonet'){
   box(trim,.06,0,-L+.025,.082,.026,.039)
   tube(silver,.088,0,-L-.142,.024,.001,.361,half,0,4)
  }
 }else if(w.style==='fist'){
  box(leather,0,-.018,0,.133,.143,.123)
  for(let i=0;i<4;i++){
   const z=(i-1.5)*.035
   box(metal,0,-.054,z,.148,.091,.032)
   stone(w.id==='gauntlets'?brass:0xbf8143,0,-.106,z,.068,.026,.019)
  }
  for(let i=0;i<3;i++)tube(i===1?metal:trim,0,.042+i*.031,0,.086,.087,.029)
  stone(gem,.064,.016,0,.018,.033,.039)
 }else if(w.type==='melee'){
  const L=w.reach-.65,staff=['pike','spear'].includes(w.id)
  const handle=staff?L-.32:['axe','hammer'].includes(w.style)?L-.035:.123
  tube(wood,0,(.117-handle)/2,0,.026,.022,handle+.117)
  for(let i=0;i<6;i++)tube(i%2===0?leather:wood,0,.087-i*.032,0,.028,.028,.023)
  tube(trim,0,.113,0,.031,.036,.03)
  stone(trim,0,.14,0,.042)
  if(w.rarity>1)stone(gem,0,.141,.034,.023,.023,.015)
  if(staff){
   tube(trim,0,-handle,0,.039,.031,.077)
   tube(silver,0,-L+.174,0,.056,.003,.348,0,0,5)
   tube(trim,0,.27,0,.02,.024,.26)
   tube(wood,0,.53,0,.018,.024,.39)
   tube(trim,0,.722,0,.027,.027,.06)
  }else if(w.style==='hammer'){
   box(metal,0,-L+.109,0,.163,.218,.377)
   for(const side of [-1,1])box(silver,0,-L+.109,.187*side,.182,.216,.035)
   box(trim,0,-L+.108,0,.186,.223,.088)
  }else if(w.style==='axe'){
   const width=w.weight>=5?.274:.208
   box(metal,0,-L+.145,-.007,.084,.131,.234)
   const outline=new T.Shape()
   outline.moveTo(-.1,.07)
   outline.lineTo(.02,.172)
   outline.quadraticCurveTo(.168,.057,.137,-.207)
   outline.lineTo(-.08,-.05)
   outline.closePath()
   add(new T.ExtrudeGeometry(outline,{depth:.045,bevelThickness:.011,bevelSize:.008,bevelSegments:1,curveSegments:6}),w.id==='reaper'?0xe3d6b6:steel,.022,-L+.168,width-.103,0,-half,0,width/.235,1,1)
   tube(trim,0,-L+.154,0,.036,.036,.143,0,half)
   if(w.weight>=5){
    for(const side of [-1,1])ornament(side,.043,-L+.146,.042,1.32)
    tube(metal,0,-L+.142,-.167,.058,.003,.165,half,0,4)
    for(let i=0;i<5;i++)tube(w.id==='reaper'?0xf6dfb1:trim,0,-L+.29+i*.042,0,.031,.031,.022)
   }
  }else{
   const great=w.style==='great',fine=w.id==='rapier',short=['dagger','dual'].includes(w.style)
   const width=great?.083:w.id==='broad'?.063:fine?.016:short?.028:.041
   const curve=w.style==='sword'&&w.id!=='broad'?L*(w.id==='cavalry'?.19:.119):0
   const edge=w.id==='rustyCutlass'?0xe8d1a0:silver
   if(w.style==='sword')tube(trim,0,-.108,0,.014,.017,.204,half)
   else box(trim,0,-.108,0,.049,.035,great?.426:short?.149:.24)
   if(great){
    tube(leather,0,.212,0,.024,.027,.164)
    stone(trim,0,.306,0,.043)
    for(const side of [-1,1]){
     box(trim,0,-.137,.186*side,.054,.029,.118,side*.6)
     stone(gem,0,-.162,.237*side,.033)
    }
    stone(trim,0,-.13,0,.042,.081,.087)
    for(const side of [-1,1])stone(gem,side*.038,-.136,0,.021,.047,.042)
   }
   if(fine||w.style==='sword'){
    add(new T.TorusGeometry(.101,.009,9,24,Math.PI),trim,0,0,0,-half,half,0)
    if(fine)stone(trim,0,-.102,0,.079,.046,.093)
   }
   // A continuous curved outline keeps the polished edge unbroken at the tip.
   function bladeFace(breadth,depth,paint){
    const profile=new T.Shape()
    profile.moveTo(-breadth,0)
    if(w.id==='cantons'){
     // The edge and the darker fuller follow the same flamberge profile.
     for(const side of [-1,1])for(let i=0;i<=48;i++){
      const t=side<0?i/48:1-i/48
      profile.lineTo(.028*Math.sin(t*12*Math.PI)+side*breadth*(1-.23*t)*Math.min(1,(1-t)*8),-t*(L-.108))
     }
    }else{
     profile.quadraticCurveTo(-breadth,-.54*(L-.108),curve*.7-.82*breadth,-.84*(L-.108))
     profile.lineTo(curve,.108-L)
     profile.quadraticCurveTo(curve*.82+breadth,-.87*(L-.108),curve*.44+breadth,-.66*(L-.108))
     profile.quadraticCurveTo(breadth,-.35*(L-.108),breadth,0)
    }
    profile.closePath()
    add(new T.ExtrudeGeometry(profile,{depth,bevelEnabled:false,curveSegments:8}),paint,depth/2,-.108,0,0,-half,0)
   }
   if(w.style==='sword'&&!great){
    tube(trim,0,-.095,0,.072,.096,.032,0,0,16)
    tube(brass,0,-.118,0,.082,.082,.013,0,0,16)
    tube(black,0,-.127,0,.054,.055,.009,0,0,16)
    for(let j=0;j<16;j++)stone(brass,.092*Math.sin(j*.392699),-.095,.092*Math.cos(j*.392699),.004)
   }
   bladeFace(width,.018,edge)
   if(!fine){
    bladeFace(width*.81,.021,w.rarity>2?metal:0x8a99ab)
    bladeFace(width*.56,.022,w.rarity>2?steel:0x728599)
    bladeFace(width*.31,.023,w.rarity>2?metal:0x94a7b3)
    if(w.id==='rustyCutlass')for(const side of [-1,1])for(let j=0;j<24;j++){
     const t=.01+.49*((j*17)%27)/27
     stone(j%3?0x84634d:0xb58159,side*.011,-.127-t,curve*t*t+.018*Math.sin(17*j),.0014,.012+.008*Math.cos(j),.003+.001*Math.sin(j))
    }
   }
   if(w.rarity>=3)for(let i=0;i<7;i++){
    const h=(L-.108)/11,at=(i+1)/11
    box(trim,0,-.108-h*(i+1),curve*at*at,.024,h*.37,width*.23,.54)
   }
  }
 }else if(w.set){
  const {steel:plate,edge,sash,set}=w
  const swiss=set==='swiss',crown=set==='regent'
  const band=(y,r,h,d,c=plate)=>add(new T.CylinderGeometry(r,r*1.04,h,14),c,0,y,0,0,0,0,1,1,d)
  if(w.style==='head'){
   add(new T.SphereGeometry(1,16,10),plate,0,.226,.008,0,0,0,.174,.185,.19)
   band(.22,.176,.052,1.105,edge)
   if(set==='red'||set==='tide'){
    band(.235,set==='red'?.229:.204,.024,1.21,plate)
    for(const side of [-1,1])box(plate,side*.145,.107,-.021,.032,.169,.154,-.13)
    box(edge,0,.163,-.18,.026,.153,.023)
   }else{
    band(.072,.165,.166,1.19)
    box(black,0,.155,-.165,.266,.041,.094)
    box(edge,0,.182,-.197,.274,.015,.046)
    box(plate,0,.078,-.179,.248,.115,.083,-.18)
    for(const side of [-1,1]){
     tube(edge,side*.17,.18,0,.038,.038,.035,0,half)
     for(let i=0;i<4;i++)box(black,side*(.03+.022*i),.076,-.226,.009,.049,.008,-.18)
    }
    box(edge,0,.23,-.196,.014,.12,.024)
    box(edge,0,.052,-.223,.014,.152,.019,-.18)
   }
   if(crown)for(let i=0;i<9;i++){
    const a=i*2*Math.PI/9
    tube(edge,.154*Math.sin(a),.347,.159*Math.cos(a),.004,.049,.18,0,0,5)
   }
   if(swiss||set==='red'||crown){
    tube(edge,0,.393,.019,.046,.034,.108)
    for(let i=0;i<9;i++)add(new T.SphereGeometry(1,7,5),i%3?sash:0xffedd3,(i%3-1)*.028,.46+.011*i,.036+i*.026,.08+i*.21,0,0,.032,.113,.032)
   }
  }else if(w.style==='coat'){
   add(new T.CylinderGeometry(.285,.226,.396,14),plate,0,.27,0,0,0,0,1,1,.8)
   band(.455,.281,.027,.81,edge)
   for(let i=0;i<4;i++)band(.126-i*.053,.23+i*.014,.054,.786,i===3?edge:plate)
   for(let i=-4;i<=4;i++){
    const z=-Math.sqrt(1-(i*.047/.265)**2)*.211
    box(i%2?edge:steel,.047*i,.315,z,.011,.26,.012,-.1,0,-.038*i)
   }
   if(set==='tide'||set==='red')for(let i=0;i<4;i++)band(.169+i*.067,.25+i*.01,.032,.83,i%2?plate:edge)
   for(const face of [-1,1]){
    box(sash,0,.315,.222*face,.186,.212,.022,.105*face)
    if(swiss){
     box(0xfff6dc,0,.317,.239*face,.13,.044,.01)
     box(0xfff6dc,0,.317,.239*face,.044,.13,.01)
    }else stone(edge,0,.317,.24*face,.072,.096,.018)
   }
  }else if(w.style==='shoulder'){
   add(new T.SphereGeometry(1,12,8),plate,0,-.012,0,0,0,0,.155,.131,.142)
   for(let i=0;i<3;i++)band(-.061-i*.055,.148-i*.014,.054,.925,i===2?edge:plate)
   band(-.223,.099,.053,1,sash)
  }else if(w.style==='cuff'){
   tube(plate,0,-.146,0,.092,.077,.244)
   for(const y of [-.046,-.231])tube(edge,0,y,0,.094,.094,.021)
  }else if(w.style==='boots'){
   tube(plate,0,-.197,0,.112,.084,.377)
   stone(plate,0,-.003,-.079,.119,.139,.067)
   for(let i=0;i<4;i++)band(-.117-i*.066,.111-i*.006,.023,1,i%2?plate:edge)
   for(let i=0;i<3;i++)box(i===2?edge:plate,0,-.372-i*.019,-.061-i*.052,.17,.057,.075,-.23)
  }else{
   band(.47,.204,.075,.88,plate);band(.515,.167,.037,.86,edge)
   for(let i=-5;i<=5;i++)stone(edge,i*.033,.348+Math.abs(i)*.017,-.239+i*i*.002,.018)
   stone(sash,0,.334,-.253,.042,.054,.019)
  }
 }else if(w.style==='head'){
  stone(trim,0,0,0,.063,.058,.015)
  stone(w.id==='plume'?0xdd3538:gem,0,0,-.014,.039,.037,.016)
  for(let i=0;i<4;i++)add(new T.IcosahedronGeometry(1,0),i%2?0xffd5a2:0xbf2a32,.071*i,.073+i*.017,.015,0,0,-.22*i,.029,.121,.012)
 }else if(w.style==='coat'){
  const body=w.type==='armor'?metal:0x842d37
  add(new T.CylinderGeometry(.269,.218,.386,12),body,0,.262,0,0,0,0,1,1,.73)
  for(const y of [.1,.414])add(new T.CylinderGeometry(y>.2?.274:.234,y>.2?.274:.234,.029,12),trim,0,y,0,0,0,0,1,1,.736)
  for(const side of [-1,1])box(trim,.077*side,.255,-.18,.017,.32,.019,0,0,-.39*side)
  stone(gem,0,.18,-.182,.042,.042,.019)
 }else if(w.style==='boots'){
  tube(w.type==='armor'?steel:leather,0,-.231,0,.105,.08,.28)
  tube(trim,0,-.104,0,.11,.11,.031)
  box(trim,0,-.29,-.084,.044,.039,.02)
 }else{
  box(brass,0,.048,0,.039,.099,.012)
  stone(trim,0,0,0,.049,.054,.019)
  stone(gem,0,0,-.015,.034,.034,.015)
 }
 const geo=new T.BufferGeometry()
 for(const [name,list] of [['position',positions],['color',colors],['normal',normals]])geo.setAttribute(name,new T.Float32BufferAttribute(list,3))
 geo.computeBoundingSphere()
 return geo
}

export function weaponModel(w,holstered=false){
 const key=w.type==='pistol'&&holstered?w.id+'-belt':w.id
 if(!models.has(key))models.set(key,build(w,holstered))
 const group=new T.Group(),mesh=new T.Mesh(models.get(key),finish)
 mesh.castShadow=true;group.name=w.name;group.add(mesh)
 return group
}
export function wearGear(g,group,showAll=false){
 const bones=group?.children[0]?.skeleton?.bones
 if(!bones)return
 const a=initArmory(g),cache=dressed.get(group),serial=a.slots.join('/')+'-'+(showAll?'all':a.active)
 if(cache?.serial===serial)return
 for(const old of cache?.pieces||[])old.removeFromParent()
 const pieces=[]
 group.userData.helmet?.(!!catalog[itemAt(g,4)?.id]?.set)
 dressed.set(group,{serial,pieces})
 function mount(w,bone,x,y,z,rx=0,ry=0,rz=0){
  const model=weaponModel(w,true)
  model.position.set(x,y,z);model.rotation.set(rx,ry,rz,w.type==='musket'?'ZXY':'XYZ')
  bones[bone].add(model);pieces.push(model)
 }
 for(let i=0;i<8;i++){
  if(!a.slots[i]||(!showAll&&i===a.active))continue
  const w=catalog[itemAt(g,i).id],side=i%2?1:-1
  if(w.type==='musket')mount(w,1,-.18*side,-.02,.22+i*.012,Math.PI/2,0,-side*.69)
  else if(w.type==='pistol')mount(w,0,.18*side,.04,-.168,-1.25,side*.06,0)
  else if(w.type==='melee'){
   if(w.style==='fist')mount(w,0,.241*side,-.032,.045,0,0,.23*side)
   else if(w.reach>2)mount(w,1,-.27*side,-.17,.251,Math.PI,0,-.63*side)
   else mount(w,0,.283*side,.051,-.023,-.79,0,side*.12)
  }else if(w.set){
   if(i===4)mount(w,2,0,0,0)
   else if(i===6)for(const bone of [10,12])mount(w,bone,0,0,0)
   else{
    mount(w,1,0,0,0)
    if(i===5)for(const bone of [3,6]){
     mount({...w,id:w.id+'-shoulder',style:'shoulder'},bone,0,0,0)
     mount({...w,id:w.id+'-cuff',style:'cuff'},bone+1,0,0,0)
    }
   }
  }else if(i===4)mount(w,2,0,.319,-.296)
  else if(i===5)mount(w,1,0,0,0)
  else if(i===6){mount(w,10,0,0,0);mount(w,12,0,0,0)}
  else mount(w,1,.108,.328,-.211)
 }
}
