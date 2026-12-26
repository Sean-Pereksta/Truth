// Fixed port IDs keep the old campaign, trades and discovered ports valid.
const regions=[
 ['Sapphire Keys',0,0,'Tropical',1],
 ['Cinder Strait',3780,-490,'Volcanic',3],
 ['Reedwater Delta',-3660,400,'Mangrove',4],
 ['Marble Sound',550,-3600,'Limestone',1],
 ['Brass Coast',-3020,-3570,'Arid',2],
 ['Highwind Isles',4330,-4120,'Highland',4],
 ['Glasswater',7490,0,'Coral',2],
 ['The Maelstrom',8250,-3680,'Tempest',5]
]
const newNames=[
 'Kingfisher','Mussel Knot','Fern Haven','Orchid Landing','Port Verdant',
 'Dover Spit','Whalebone','Carillon','White Arch','Gannet Bay','Vesper Point','Fairwater','Chalk Hill','New Exeter','Starlight','Admiralty Rock','Sunspire',
 'The Kilns','Cape Saffron','Sunken Dunes','Mina Roja','Sandglass','Brine Wells','Crown Mesa','Sentinel','Marigold','Amber Isle','Nueva Estrella','Gilded Gate',
 'Old Anchor','Northwatch','Sable Bluff','Blackpine','Ward Sound','Turning Point','Cairn Head','Cedar Hold','Twin Crags','High Pass','Cloud Harbor','Stormwall',
 'Coral Crown','Flying Fish','Opal Bay','Blue Hole','Coconut Row','The Aquarium','Starfish Bank','Salt Pearl','Gull Rock','Sunray','Prism Bay','Brightwater',
 'Bell Toll','Shipwright’s End','Crossbones','Crow’s Rest','Scar Reef','Iron Teeth','Bone Market','Black Lantern','Widow’s Walk','Nightfall','Last Passage'
]
// Three nested anchorages and nine on a broken outer ring. No repeated island grid.
export function geography(i){
 const region=i===31?7:i<31?Math.floor(i/12):Math.floor((i-1)/12)
 const k=i===31?11:i<31?i%12:(i-1)%12
 let [,cx,cz,biome,house]=regions[region]
 let angle=region*1.267+(k<3?k*2*Math.PI/3:(k-3)*2*Math.PI/9+.19)+.061*Math.cos(i*19)
 let radius=k<3?375:1050+175*Math.sin((i+2)*3.94)
 let x=cx+Math.round(radius*Math.sin(angle)),z=cz-Math.round(radius*Math.cos(angle))
 if(i===0){x=-182;z=42}
 if(i===1){x=324;z=-354}
 if(i===2){x=254;z=343}
 const faction=i===0?0:i===31?5:i<12?i%4+1:k%4===0?(region+k)%4+1:house
 return {region,biome,x,z,faction,name:newNames[i-32],rank:k}
}
export function regionList(){
 return regions.map(([name,x,z,biome,faction],id)=>({id,name,x,z,biome,faction,r:1350}))
}
export function coast(g,s){
 // Quantize only the lookup; precise navigation and hull contacts still use metres.
 const ix=Math.floor(s.x/512),iz=Math.floor(s.z/512),key=ix+iz*1048576
 if(!g._grid)Object.defineProperty(g,'_grid',{value:new Map(),configurable:true})
 if(!g._grid.has(key)){
  if(g._grid.size>1024)g._grid.clear()
  g._grid.set(key,g.ports.filter(p=>Math.abs(p.x-ix*512-256)<585&&Math.abs(p.z-iz*512-256)<585))
 }
 return g._grid.get(key)
}