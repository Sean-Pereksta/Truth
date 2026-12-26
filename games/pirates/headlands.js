// All distances are island-local, relative to the same origin as the
// harbor mesh, depth soundings, fort plan and navigation chart.
const places={
 0:['Twin coves','West cove',-.63,'Lookout above two landing beaches'],
 3:['Caldera','Ash beach',-.79,'Overlapping entrance guns. The west shoulder screens the ash beach.'],
 4:['King’s harbor','Warehouse beach',.64,'Stone curtains guard the square. Approach beside the warehouses.'],
 5:['Mangroves','East inlet',.72,'Marksmen watch the narrow approach through the trees.'],
 6:['Coral ring','Lagoon',-.56,'Shallow reefs. Send launches through the gap.']
}
export function headland(p){
 const [name,beach,cross,intel]=places[p.id]||
  [p.biome||'Island','Outer beach',p.id%2?.54:-.54,'Land outside the fort entrance.']
 return {name,beach,cross,intel}
}
export function coastalShape(id,u,v){
 if(v<0||Math.abs(u)<.23)return 0
 const inlet=(center,size)=>Math.max(0,1-((u-center)/size)**2)**2
 if(id===0)return .073*inlet(.59,.28)+.069*inlet(-.59,.28)
 if(id===3)return -.066*inlet(.68,.32)-.067*inlet(-.66,.29)
 if(id===5)return .061*(inlet(.69,.17)+inlet(.43,.14)+inlet(-.67,.22))
 if(id===6)return .029*Math.cos(18*u)
 return 0
}
export function beachPoint(p,lane=0){
 const r=p.r,u=headland(p).cross+.034*lane,v=Math.sqrt(1-u*u)
 const d=(.914-coastalShape(p.id,u,v))*r
 return {x:u*d,z:v*d}
}
export function hasRedoubt(p){
 return p.id===0||p.id===4||p.level>=5&&p.id!=null&&![3,5,6].includes(p.id)
}
export function landmark(p){
 const side=p.id%2?-.34:.33
 return {x:side*p.r,z:-.28*p.r}
}
// Angles use chart coordinates, clockwise from east. The same sectors
// bound the coastal battery controller and the explored chart.
export function fireSector(p,w){
 if(w.hill){
  return {angle:Math.PI/2+Math.sign(w.x)*.18,half:p.id===0?.58:.7,range:p.r*1.26+151}
 }
 const flank=Math.sign(w.x),outer=!w.keep&&w.z>p.r*.52
 const aim=({0:.54,3:-.08,4:.13,5:.21,6:.36})[p.id]??.26
 return {angle:Math.PI/2-flank*(outer?aim:.14),
  half:({0:.49,3:.49,4:.53,5:.41,6:.57})[p.id]??.86,
  range:p.r+140-w.z+(p.id===3?32:0)}
}
export const redoubtHeight=p=>p.id===3?2.2:p.id===4?1.22:0
