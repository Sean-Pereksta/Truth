import * as T from '../stonefall/three.module.js'
import {itemAt,catalog,initArmory} from './armory.js'

// Bake the fittings, edge, wood and ornament into one shared draw per piece.
// A fresh group can be attached to a sailor without cloning the GPU buffers.
const models=new Map(),dressed=new WeakMap()
const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.22,side:T.DoubleSide})
const walnut=0x824626,leather=0x542b21,brass=0xe5ad54,silver=0xcbdee5,steel=0x647f93,black=0x172130
const gems=[0xb18f79,0x44c89b,0x388df9,0xab56ed,0xffbe35,0xe22842]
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
 function tube(c,x,y,z,r,base,h,rx=0,rz=0,n=10){
  add(new T.CylinderGeometry(r,base,h,n),c,x,y,z,rx,0,rz)
 }
 function stone(c,x,y,z,rx,ry=rx,rz=rx){
  add(new T.IcosahedronGeometry(1,0),c,x,y,z,0,0,0,rx,ry,rz)
 }
 const trim=w.id==='widow'||w.id==='lastWord'?silver:w.rarity?brass:0xa17f57
 const wood=['blackwater','widow','king'].includes(w.id)?0x301e22:w.rarity>=3?0x65222a:walnut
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
  const long=w.type==='musket',L=w.barrel,flare=w.pellets>1,large=w.weight>=5
  const bore=large?.047:long?.031:.026
  if(long){
   box(wood,0,-.062,.195,.09,.118,.36,.13)
   box(trim,0,-.086,.37,.098,.125,.02,.13)
   box(wood,0,-.047,-L*.4,.073,.059,L*.82)
   box(metal,0,-.081,-L*.42,.015,.015,L*.91)
   if(w.rarity>1)for(const side of [-1,1])ornament(side,.046,-.061,.182,1.4)
   if(w.id==='rifle'||w.id==='blackwater'){
    box(trim,0,.04,-.194,.04,.04,.024)
    box(black,0,.052,-.184,.012,.016,.012)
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
  if(w.scope){
   const length=long?.29+w.scope*.03:.23
   const center=-length*.39
   for(const z of [-.31,.31]){
    box(metal,0,.061,center+z*length,.032,.08,.028)
    tube(brass,0,.106,center+z*length,.045,.045,.026,half)
   }
   tube(black,0,.106,center,.036,.036,length,half)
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
  box(trim,0,bore+.008,-L*.9,.012,.024,.028)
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
   const edge=w.id==='rustyCutlass'?0xb89370:silver
   box(trim,0,-.108,0,.049,.035,great?.426:short?.149:.24)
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
    add(new T.TorusGeometry(.101,.012,6,16,Math.PI),trim,0,0,0,-half,half,0)
    if(fine)stone(trim,0,-.102,0,.079,.046,.093)
   }
   // A continuous curved outline keeps the polished edge unbroken at the tip.
   function bladeFace(breadth,depth,paint){
    const profile=new T.Shape()
    profile.moveTo(-breadth,0)
    profile.quadraticCurveTo(-breadth,-.54*(L-.108),curve*.7-.82*breadth,-.84*(L-.108))
    profile.lineTo(curve,.108-L)
    profile.quadraticCurveTo(curve*.82+breadth,-.87*(L-.108),curve*.44+breadth,-.66*(L-.108))
    profile.quadraticCurveTo(breadth,-.35*(L-.108),breadth,0)
    profile.closePath()
    add(new T.ExtrudeGeometry(profile,{depth,bevelEnabled:false,curveSegments:8}),paint,depth/2,-.108,0,0,-half,0)
   }
   bladeFace(width,.018,edge)
   if(!fine)bladeFace(width*.5,.022,w.rarity>2?metal:0x899da5)
   if(w.rarity>=3)for(let i=0;i<7;i++){
    const h=(L-.108)/11,at=(i+1)/11
    box(trim,0,-.108-h*(i+1),curve*at*at,.024,h*.37,width*.23,.54)
   }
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
   if(w.reach>2)mount(w,1,-.27*side,-.17,.251,Math.PI,0,-.63*side)
   else mount(w,0,.283*side,.051,-.023,-.79,0,side*.12)
  }else if(i===4)mount(w,2,0,.319,-.296)
  else if(i===5)mount(w,1,0,0,0)
  else if(i===6){mount(w,10,0,0,0);mount(w,12,0,0,0)}
  else mount(w,1,.108,.328,-.211)
 }
}
