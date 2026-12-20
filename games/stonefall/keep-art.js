import {pave,dressBay} from './keep-wings.js';
import {CELL,EDGE,BALLROOM} from './forsaken.js';

const tau=Math.PI*2,brass=0xd3a154,ink=0x171521;
const enamel=[0x681d32,0x10345d,0x48185b],gold=0xe1ae60;
const jewel=[0xff6037,0x69efff,0xffcf58];

function fitting({point,box},f,standard,flame,{metal,cloth}){
  const silk=[0x982f3f,0x145681,0x63298f],iron=0x424151;
  if(standard){
    box(metal,0,5.58,.15,1.52,.09,.11,brass);
    box(cloth,0,3.1,.12,1.18,2.5,.039,silk[f]);
    cloth.face(point(-.59,3.1,.14),point(.59,3.1,.14),point(0,2.45,.14),null,silk[f]);
    for(const sign of [-1,1])box(metal,.52*sign,3.1,.15,.026,2.5,.02,brass);
    for(let j=0;j<=f;j++){
      const u=(j-f/2)*.28;
      metal.face(point(u-.12,4,.16),point(u,4.7,.16),point(u+.12,4,.16),point(u,3.54,.16),brass);
    }
  }else{
    // A hammered shield behind the torch catches the light.
    metal.face(point(-.39,2.39,.025),point(0,3.27,.025),point(.39,2.39,.025),point(0,1.55,.025),brass);
    metal.face(point(-.32,2.39,.04),point(0,3.13,.04),point(.32,2.39,.04),point(0,1.69,.04),iron);
    box(metal,0,1.93,.2,.125,.15,.58,iron);
    flame(...point(0,2.34,.47),f);
  }
}

// Painted arch panels. Coordinates are relative to the centre of the halo.
// Each crest is built into the same batches as the walls and fittings.
function mural({point,box},f,{metal,stone,lit}){
  box(stone,0,.48,.054,2.14,3.46,.08,0x484052);
  box(metal,0,.54,.107,2.03,3.4,.036,brass);
  box(stone,0,.60,.132,1.92,3.34,.04,enamel[f]);
  for(const s of [-1,1]){
    box(metal,s*.88,.76,.16,.024,3.16,.02,brass);
    for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6;
      const arc=(k,r)=>point(s*r*Math.cos(k*Math.PI/2),3.94+r*Math.sin(k*Math.PI/2),.14);
      stone.face(arc(a,.96),arc(b,.96),point(0,3.94,.14),null,enamel[f]);
      metal.face(arc(a,.96),arc(b,.96),arc(b,1.03),arc(a,1.03),brass);
    }
  }
  // Overlay in thin layers, keeping each outline clear of its fill.
  function tile(layer,c,a,b,d,e){
    const p=([u,v])=>point(u,2.64+v,.18+layer*.006);
    lit.face(p(a),p(b),p(d),e?p(e):null,c);
  }
  for(let j=0;j<24;j++){
    const at=(i,r)=>[Math.cos(i*tau/24)*r,Math.sin(i*tau/24)*r];
    tile(0,gold,at(j,.658),at(j+1,.658),at(j+1,.69),at(j,.69));
    tile(0,j%2?0x98613b:gold,at(j+.12,.71),at(j+.5,j%2?.78:.86),at(j+.88,.71));
    tile(0,ink,at(j,.658),at(j+1,.658),[0,0]);
  }
  // Hanging lozenges and a finial above the nimbus.
  for(const s of [-1,1]){
    tile(1,gold,[-.13,s*1.23],[0,s*.91],[.13,s*1.23],[0,s*1.74]);
    tile(2,jewel[f],[-.07,s*1.23],[0,s*1.08],[.07,s*1.23],[0,s*1.47]);
  }
  for(const s of [-1,1]){
    const side=(l,c,...pts)=>tile(l,c,...pts.map(([x,y])=>[s*x,y]));
    if(f===0){
      // Ivory death mask with split horns and burning eye sockets.
      side(1,gold,[.24,.12],[.5,.18],[.58,.44],[.38,.3]);
      side(1,0xffddac,[0,.42],[.23,.36],[.34,.16],[0,.09]);
      side(1,0xe7bf8d,[0,.09],[.34,.16],[.29,-.19],[0,-.24]);
      side(2,ink,[.047,.035],[.29,.11],[.23,-.082],[.1,-.12]);
      side(3,jewel[f],[.1,-.01],[.237,.042],[.166,-.063]);
      side(2,ink,[0,-.1],[.067,-.21],[0,-.207]);
      for(const u of [.032,.115,.198])
        side(1,0xe7bf8d,[u-.028,-.19],[u+.032,-.19],[u+.023,-.38+u*.4],[u-.028,-.38+u*.4]);
    }else if(f===1){
      // Winged prism of the ice armory.
      for(let j=0;j<3;j++){
        const y=.19-.144*j,x=.61-.07*j;
        side(1,j?0x60bacc:0xc3f6ff,[.22,y],[x,y+.10],[x-.115,y-.03],[.21,y-.10]);
      }
      side(2,s>0?0x60dff7:0xe6ffff,[0,.56],[.19,.08],[0,0]);
      side(2,s>0?0x1368c5:0x269ce1,[0,0],[.19,.08],[0,-.55]);
    }else{
      // Eclipsed sun and the three points of the crown.
      side(1,0xffde93,[0,.48],[.208,.044],[.52,.285],[.35,-.18]);
      side(1,gold,[0,.48],[.35,-.18],[0,-.18]);
      side(2,jewel[f],[0,.19],[.10,-.02],[0,-.15]);
      side(1,0xffdf87,[0,-.215],[.34,-.215],[.31,-.29],[0,-.29]);
      side(1,gold,[0,-.33],[.31,-.33],[0,-.48]);
    }
  }
}

// Inlaid bands on the exposed ends of pillars.
function frieze({point,box},f,{metal,stone,lit}){
  box(stone,0,.66,.04,CELL,.48,.093,enamel[f]);
  for(const h of [.66,1.12])box(metal,0,h,.085,CELL,.032,.036,brass);
  const at=(x,y)=>point(x,y,.104);
  for(let i=-2;i<=2;i++){
    const x=i*.68;
    metal.face(at(x-.34,.9),at(x,1.11),at(x+.34,.9),at(x,.69),brass);
    lit.face(point(x-.065,.9,.112),point(x,1.02,.112),point(x+.065,.9,.112),point(x,.78,.112),jewel[f]);
  }
}

// Flat stone chips, with a broken perimeter and an off-centre ridge.
function scatter(stone,point,count,random){
  const origin=random()*1.8-.9;
  const shades=[0x827671,0x514f59,0xb3a18d,0x686370,0x968986];
  for(let i=0;i<count;i++){
    const u=origin+random()-.5,w=.17+random()**2*.78;
    const r=.043+random()**2*.143,h=r*(.35+.4*random());
    const tint=shades[Math.floor(random()*shades.length)];
    const angle=tau*random(),peak=point(u+r*.18,h,w-r*.12);
    const rim=Array.from({length:5},(_,j)=>{
      const a=angle+tau*j/5,rad=r*(.78+.33*random());
      return point(u+rad*Math.cos(a),-.006,w+.76*rad*Math.sin(a));
    });
    // Keep grit cheap. Larger fragments have a chipped sloping top.
    if(r<.10){
      for(let j=0;j<5;j++)stone.face(rim[(j+1)%5],rim[j],peak,null,tint);
    }else{
      const cap=rim.map(([x,,z],j)=>[(x+peak[0])*.5,peak[1]-j*h*.075,(z+peak[2])*.5]);
      for(let j=0;j<5;j++){
        const k=(j+1)%5;
        stone.face(rim[k],rim[j],cap[j],cap[k],tint);
        stone.face(cap[j],cap[k],peak,null,tint);
      }
    }
  }
}

function compass({x,y,z},f,r,{stone,metal,lit}){
  const at=(j,d,h=.009)=>[x+r*d*Math.sin(j*tau/32),y+h,z+r*d*Math.cos(j*tau/32)];
  for(let j=0;j<32;j++){
    metal.face(at(j,.88),at(j+1,.88),at(j+1,.93),at(j,.93),brass);
    stone.face(at(j,.88),at(j+1,.88),[x,y+.009,z],null,enamel[f]);
    if(j%2)continue;
    const tip=j%4?.53:.83;
    const p=(i,d)=>at(i,d,.015);
    lit.face(p(j,.21),p(j-1,.33),p(j,tip),null,gold);
    lit.face(p(j,.21),p(j+1,.33),p(j,tip),null,j%4?0x9f6448:jewel[f]);
  }
}

// Build once, using a private seed so visual quality never changes the match RNG.
export function dressKeep(map,low,face,flame,batches,interiors,accent){
  const {stone,metal,lit}=batches;
  let seed=2716;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const dirs=[[0,1],[1,0],[0,-1],[-1,0]];
  for(const [f,nodes] of map.keep.floors.entries()){
    if(f===BALLROOM)continue;
    const detail={...interiors[f],cloth:batches.cloth};
    const solid=new Set();
    for(const w of map.blocks)if(w.kind==='ashlar'&&w.floor===f){
      for(let j=0;j<Math.round(w.w/CELL);j++){
        const x=w.x-w.w/2+CELL*(j+.5);
        solid.add(Math.round(7+w.z/CELL)*15+Math.round(7+x/CELL));
      }
    }
    for(const node of nodes){
      const {x,y,z,col,row}=node;
      pave(node,interiors[f]);
      if(!row||!col||row===14||col===14)continue;
      const i=row*15+col,pattern=17*col+7*row+3*f;
      const walls=dirs.filter(([a,b])=>solid.has(i-a-b*15));
      const nearStation=map.stations.some(s=>s.floor===f&&Math.hypot(x-s.x,z-s.z)<2.8);
      const flank=col===7&&row===7&&f===0;
      for(const [j,[nx,nz]] of walls.entries()){
        const panel=face(x-nx*CELL/2,y,z-nz*CELL/2,nx,nz);
        const rack=map.stations.some(s=>s.floor===f&&(s.type==='rack'||s.type==='armor')&&s.nx===-nx&&s.nz===-nz&&Math.hypot(x-s.x,z-s.z)<1.6);
        if(rack||dressBay(node,panel,dirs.findIndex(([a,b])=>a===nx&&b===nz),pattern,low,detail,accent))continue;
        if(nearStation&&!flank)continue;
        if((i+j)%3!==1||row===9)scatter(stone,panel.point,low?3:7,random);
        const behind=i-nx-nz*15,along=nz-15*nx;
        const endCap=!solid.has(behind+along)&&!solid.has(behind-along);
        const occupied=!j&&pattern%3===0;
        if(occupied)fitting(panel,f,pattern%2,flame,batches);
        const entryHall=f===0&&row===7&&Math.abs(col-7)===1&&nz===1;
        if(!occupied&&(entryHall||(!j&&(pattern%5===1||pattern%7===2)))){
          mural(panel,f,batches);
        }else if(endCap&&(!low||f===0)){
          frieze(panel,f,batches);
        }
      }
      if(flank){
        for(const sign of [-1,1]){
          const side=face(sign*1.98,y,z-1.7,0,1);
          side.box(metal,0,1.92,.23,.11,.15,.59,0x392e35);
          flame(...side.point(0,2.34,.47),f);
        }
      }
    }
  }
  compass(map.zone,0,2.54,batches);
  for(const s of map.stations){
    if(s.type==='rack'||s.type==='armor'){
      compass({x:s.x-s.nx,y:s.y,z:s.z-s.nz},s.floor,1.13,batches);
    }else if(!s.cost)compass(s,s.floor,1.43,batches);
  }
  // Recessed gilded courses and alternating buttresses break up the outer
  // silhouette. Only decorate wall bays without an exterior ladder.
  for(const [nx,nz] of dirs)for(let j=-6;j<=6;j++){
    const x=nx*EDGE+nz*j*CELL,z=nz*EDGE-nx*j*CELL;
    const bay=face(x,0,z,nx,nz);
    if(map.keep.entries.some(e=>Math.hypot(x-e.x,z-e.z)<1))continue;
    scatter(stone,bay.point,low?4:10,random);
    bay.box(stone,0,0,.24,1.16,1.4,.56,0x787077,.73);
    bay.box(stone,0,1.4,.14,.79,28.4,.38,0x736876);
    for(const [tier,h] of [8.6,15.6,22.6,29.3].entries()){
      bay.box(stone,0,h,.22,.94,.36,.5,0xa09584,1.2);
      bay.box(metal,0,h+.27,.24,1.08,.065,.55,brass);
      bay.box(lit,0,h-1.47,.348,.085,1.13,.03,jewel[Math.min(2,tier)]);
    }
    bay.box(stone,0,29.8,.18,1.15,1.35,.82,0x655a6e,.76);
    bay.box(metal,0,31.15,.18,.9,1.53,.66,brass,.05);
    if(j%2===0){
      bay.box(metal,0,4.37,.46,.12,.125,.42,brass);
      flame(...bay.point(0,4.8,.63),0);
    }
  }
}
