// A banner's drill changes the shape of its files. Collision, reachability,
// rotation and passage compression still use the regular formation engine.
export const DRILLS=Object.freeze({
  auto:'Automatic',shield:'Shield wall',line:'Battle line',pike:'Pike block',
  spear:'Spear formation',dense:'Heavy block',wedge:'Wedge',loose:'Loose',
  firing:'Firing ranks',stagger:'Staggered ranks',infantry:'Combined infantry',
  combined:'Combined arms',escort:'Siege escort',square:'Defensive square',
  column:'Assault column',reserve:'Reserve'
});
export function chooseDrill(g,troops,defs,threats,pref='auto'){
  if(pref!=='auto'&&Object.hasOwn(DRILLS,pref))return pref;
  const counts={};
  for(const u of troops){
    const d=defs[u.type],kind=g.unitClass(u);
    const key=kind==='hero'?'hero':kind==='siege'?'escort':kind==='cavalry'?(d.ranged?'loose':'wedge'):
      d.crossbow?'stagger':kind==='archer'||d.ranged?'firing':d.shieldType==='heavy'||d.shieldBearer?'shield':
      d.spearBrace||d.spearWeapon?(/pike/i.test(u.type+d.label)?'pike':'spear'):d.hp>=190?'dense':'line';
    counts[key]=(counts[key]||0)+1;
  }
  if(threats.surrounded&&troops.length>=6)return 'square';
  if(counts.escort)return 'escort';
  const sorted=Object.keys(counts).filter(k=>k!=='hero').sort((a,b)=>counts[b]-counts[a]);
  if(!sorted.length)return 'line';
  const foot=counts.line||counts.dense||counts.spear||counts.shield||counts.pike;
  if(foot&&(counts.wedge||counts.loose||counts.firing||counts.stagger))return 'combined';
  if(foot&&sorted.length>1&&counts[sorted[0]]<.7*(troops.length-(counts.hero||0)))return 'infantry';
  return sorted[0];
}
const fit=(x,min,max)=>Math.min(max,Math.max(min,x));
export const MAX_RANKS=32;
// Keep a broad front as the force grows. A column is about twice as deep
// as it is wide, while the block aims for a square footprint.
export function compactFiles(count,kind){
  const width=Math.ceil(Math.sqrt(count*(kind==='column'?.5:1)));
  return Math.min(count,Math.max(2,width,Math.ceil(count/MAX_RANKS)));
}
export const BATTLE_FORMS=Object.freeze(['shield','column','wedge']);

// A complete wedge of N ranks has 1 + 3 + … + (2N−1) troops. Scale
// cumulative row counts for other sizes so the rear stays broad. Distribute
// a wall's short files across the back ranks instead of a lone final file.
export function battleRanks(n,preset){
  if(preset==='wedge'){
    const ranks=Math.max(1,Math.round(Math.sqrt(n)));
    const end=r=>Math.round(n*r*r/(ranks*ranks));
    return Array.from({length:ranks},(_,r)=>end(r+1)-end(r));
  }
  if(preset==='shield'){
    const ranks=Math.min(Math.ceil(n/4),Math.max(3,Math.ceil(Math.sqrt(n)/2)));
    return Array.from({length:ranks},(_,r)=>Math.floor(n/ranks)+(r<n%ranks?1:0));
  }
}
const DEPTH={shield:1.8,line:2.2,pike:1.03,spear:1.32,dense:1,wedge:1.5,loose:1.7,firing:2.1,stagger:1.5,escort:1.3,infantry:1.5,reserve:1};
const SPACING={shield:.46,pike:.49,column:.52,dense:.48,loose:.84,stagger:.66,firing:.65,wedge:.62};
export function companyGeometry(g,troops,options,settings,minSpacing=0){
  const n=troops.length,kind=options.drill;
  if(settings.rowWidths&&n){
    const points=[],spacing=settings.spacing;
    const offset=settings.rowWidths.reduce((total,width,i)=>total+width*i,0)/n;
    settings.frontDepth=offset*spacing;
    settings.rowWidths.forEach((num,rank)=>{
      for(let file=0;file<num;file++)points.push({rank,side:(file-(num-1)*.5)*spacing,back:(rank-offset)*spacing});
    });
    return points;
  }
  if(!kind||!n)return null;
  const spacing=Math.max(minSpacing,(SPACING[kind]||.56)*(options.spacing||1));
  const columns=fit(options.files||(options.depth?Math.ceil(n/options.depth):kind==='column'||kind==='dense'?compactFiles(n,kind):Math.ceil(Math.sqrt(n)*(DEPTH[kind]||1.45))),1,n);
  const rows=Math.ceil(n/columns),points=[];
  for(let i=0;i<n;i++){
    const rank=Math.floor(i/columns),file=i%columns,num=Math.min(columns,n-rank*columns);
    let side=(file-(num-1)*.5)*spacing,back=(rank-(rows-1)*.5)*spacing;
    if(kind==='wedge')back+=(Math.abs(side)-(columns-1)*spacing*.25)*.86;
    if(kind==='stagger'||kind==='spear'||kind==='firing')side+=(rank%2===0?-.25:.25)*spacing;
    if(kind==='reserve'||options.reserve)back+=rank>=Math.ceil(rows*.67)?1.34:0;
    if(kind==='escort')back+=rank===rows-1?.6:0;
    points.push({side,back,rank});
  }
  // Assign in the same order as formationRole, with the safest files held
  // for vulnerable units. A square defends all four faces, from outside in.
  if(kind==='square'){
    points.sort((a,b)=>Math.max(Math.abs(b.side),Math.abs(b.back))-Math.max(Math.abs(a.side),Math.abs(a.back)));
  }else if(['combined','escort','infantry'].includes(kind)){
    const seats=points.slice(),assigned=new Array(n);
    const reserve=(i,score)=>{
      let best=0,value=Infinity;
      for(let j=0;j<seats.length;j++){const v=score(seats[j]);if(v<value){best=j;value=v;}}
      assigned[i]=seats.splice(best,1)[0];
    };
    for(let i=0;i<n;i++){
      const u=troops[i],role=g.unitClass(u);
      if(role==='cavalry')reserve(i,p=>-Math.abs(p.side)*3+Math.abs(p.back)+(p.side>0===(i%2===0)?.1:0));
      else if(role==='hero')reserve(i,p=>Math.abs(p.side)+Math.abs(p.back));
      else if(role==='siege')reserve(i,p=>Math.abs(p.side)*.55-p.back);
    }
    let next=0;
    for(let i=0;i<n;i++)points[i]=assigned[i]||seats[next++];
  }
  Object.assign(settings,{spacing,columns,ranks:rows,width:(columns-1)*spacing,depth:(rows-1)*spacing});
  return points;
}
