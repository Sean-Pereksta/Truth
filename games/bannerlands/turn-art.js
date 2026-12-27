import {turnSheets} from './turn-sheets.js';
import {actionSheets} from './action-sheets.js';
import {heroFrames} from './hero-poses.js';

const sources={...turnSheets,...actionSheets};

const heroTurns=['idle','guard','walk0','walk1','walk2','walk3','run0','run1','run2','run3',
  'carry','carryGuard','carry0','carry1','carry2','carry3','command','carryCommand','rally','carryRally'];
const heroIndex=new Map(heroTurns.map((pose,index)=>[pose,index]));
const heroActionIndex=new Map(heroFrames.filter(pose=>!heroIndex.has(pose)&&!/^(fall|down|carryFall|carryDown)$/.test(pose))
  .map((pose,index)=>[pose,index]));

export function actionCell(pose,action){
  return pose==null||pose<0||!(action&1)?-1:pose*8+(action>>1);
}

export function turnCell(pose,step){
  // Multiples of four live in the original, fully animated sheets.
  return pose==null||pose<0||!(step&3)?-1:pose*24+step-(step>>2)-1;
}

// The existing loader limits simultaneous decodes. Reserve space before
// starting a load and only retire off-camera kits to prevent cache thrashing.
export class TurnArt{
  constructor(load,limit=192*1024*1024){
    this.load=load;this.limit=limit;this.used=0;this.frame=0;this.sheets=new Map();this.deferred=new Map();
  }
  makeRoom(bytes){
    if(this.used+bytes<=this.limit)return true;
    for(const [key,sheet] of this.sheets){
      if(sheet.loading||!sheet.img||this.frame-sheet.last<90)continue;
      this.sheets.delete(key);this.used-=sheet.bytes;
      sheet.img.close?.();sheet.img=null;
      if(this.used+bytes<=this.limit)return true;
    }
    return false;
  }
  request(id,small=false){
    const existing=this.sheets.get(id);
    if(existing){
      existing.last=this.frame;
      if(small||existing.loading||existing.failed||!existing.compact||existing.retry>this.frame)return existing;
    }
    if(this.deferred.get(id)>this.frame)return;
    const data=sources[id];
    if(!data)return;
    // A distant formation needs only half the source resolution. Keep its
    // compact image visible until any close-up replacement has decoded.
    const full=data.w*data.h*4;
    const compact=!!globalThis.createImageBitmap&&(small||!this.makeRoom(full));
    if(existing&&compact){existing.retry=this.frame+90;return existing;}
    const width=compact?Math.ceil(data.w/2):data.w,height=compact?Math.ceil(data.h/2):data.h;
    const bytes=width*height*4;
    if(!this.makeRoom(bytes)){this.deferred.set(id,this.frame+30);return;}
    const sheet=existing??{...data,bytes:0,cache:new Map(),sx:1,sy:1,last:this.frame};
    this.used+=bytes;sheet.loading=true;
    this.sheets.set(id,sheet);
    sheet.ready=this.load(data.src).then(async img=>{
      if(img.width!==data.w||img.height!==data.h){img.close?.();throw Error('Invalid turn sheet: '+id);}
      let next=img;
      if(compact){
        try{
          next=await globalThis.createImageBitmap(img,{resizeWidth:width,resizeHeight:height,resizeQuality:'low'});
          if(next.width!==width||next.height!==height){next.close?.();throw Error('Unsupported turn sheet resize');}
        }catch{
          next=document.createElement('canvas');next.width=width;next.height=height;
          next.getContext('2d').drawImage(img,0,0,width,height);
        }finally{img.close?.();}
      }else if(globalThis.createImageBitmap&&!(globalThis.ImageBitmap&&img instanceof ImageBitmap)){
        try{next=await globalThis.createImageBitmap(img);}catch{/* Use the decoded image directly. */}
      }
      this.used-=sheet.bytes;
      sheet.img?.close?.();sheet.img=next;
      sheet.bytes=bytes;sheet.compact=compact;
      sheet.sx=width/data.w;sheet.sy=height/data.h;
    }).catch(()=>{sheet.failed=true;this.used-=bytes;this.deferred.clear();}).finally(()=>{sheet.loading=false;});
    return sheet;
  }
  hero(c,id,pose,motion,x,y,scale,small){
    if(motion.step&1){
      if(pose==='breath'||pose==='watch')pose='idle';
      if(pose==='carryBreathe'||pose==='carryWatch')pose='carry';
    }
    const move=heroIndex.get(pose);
    const idx=move==null?actionCell(heroActionIndex.get(pose),motion.action):turnCell(move,motion.step);
    const sheet=this.request(move==null?id+'-action':id,small);
    if(!sheet?.img||idx<0)return false;
    const f=sheet.frames,k=idx*6,w=f[k+2],h=f[k+3];
    c.drawImage(sheet.img,f[k]*sheet.sx,f[k+1]*sheet.sy,w*sheet.sx,h*sheet.sy,
      x-f[k+4]*scale,y-f[k+5]*scale,w*scale,h*scale);
    return true;
  }
}
