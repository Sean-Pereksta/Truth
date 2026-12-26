// Private rooms use ordered reliable channels. Always diff against a full
// frame, never another patch. Skipping any number of motion samples is safe.
function rowDiff(row,base){
  if(!base||base.length!==row.length)return row;
  const patch=[0];
  for(let i=0;i<row.length;i++)if(row[i]!==base[i]){
    patch[0]|=1<<i;patch.push(row[i]);
  }
  return patch;
}
function restore(row,base,max){
  if(!Array.isArray(row)||row.length>max+1)return null;
  if(!base||base.length!==max)return row;
  const mask=row[0];
  if(!Number.isInteger(mask)||mask<0||mask>=2**max)return null;
  let j=1;
  const copy=base.map((v,i)=>mask&(1<<i)?row[j++]:v);
  return j===row.length?copy:null;
}
export function encode(f,base){
  if(!base||!f.extra||!f.players||f.over||f.seq-base.seq>=15||f.state.round!==base.state.round||
    f.players.length!==base.players.length||f.state.intermission!==base.state.intermission)return f;
  const extra=f.extra.map((a,i)=>{
    const prev=base.extra[i],data=[rowDiff(a[0],prev[0])];
    for(let j=1;j<a.length;j++){
      if(a[j]===prev[j])continue;
      if(typeof a[j]==='object'&&JSON.stringify(a[j])===JSON.stringify(prev[j]))continue;
      data.push(j,a[j]);
    }
    return data;
  });
  return {...f,base:base.seq,extra,players:f.players.map((r,i)=>rowDiff(r,base.players[i])),
    undead:f.undead.map((r,i)=>rowDiff(r,base.undead[i]))};
}
export function expand(f,base){
  if(!base||!Array.isArray(base.players)||!Array.isArray(base.extra)||!Array.isArray(base.undead)||
      base.seq!==f.base||!Array.isArray(f.extra)||f.extra.length!==base.extra.length||
      !Array.isArray(f.players)||f.players.length!==base.players.length||
      !Array.isArray(f.undead)||f.undead.length>60)return null;
  const extra=[];
  for(let i=0;i<f.extra.length;i++){
    if(!Array.isArray(base.extra[i])||!Array.isArray(base.extra[i][0]))return null;
    const data=f.extra[i],copy=base.extra[i].slice();
    if(!Array.isArray(data)||data.length%2!==1||data.length>23)return null;
    copy[0]=restore(data[0],copy[0],copy[0].length);
    if(!copy[0])return null;
    for(let j=1;j<data.length;j+=2){
      if(!Number.isInteger(data[j])||data[j]<1||data[j]>=copy.length)return null;
      copy[data[j]]=data[j+1];
    }
    extra.push(copy);
  }
  return {...f,extra,players:f.players.map((r,i)=>restore(r,base.players[i],24)),
    undead:f.undead.map((r,i)=>restore(r,base.undead[i],23))};
}
