import {heroSightMultiplier} from './hero-benefits.js';
import {forestDepth} from './lands.js';
import {markFarmWatches} from './farms.js';
// Keep the map legend public while withholding ownership, the purse and timers.
function publicFlag({id,name,x,y,radius,required,expiresAt,wave,kind,perk,reward,stipend}){
  return {id,name,x,y,radius,required,expiresAt,wave,kind,perk,reward,stipend};
}
// Shared alliance sight and deliberately stale observations. Terrain is public;
// enemy armies and changing structures are intelligence, never global truth.
export class WarVision {
  constructor(game){
    this.game=game;this.revision=0;this.nextUpdate=-Infinity;this.alliances=new Map();
    // One bit for each of the sixteen possible observers of a tile.
    this.seenBy=new Uint16Array(game.W*game.H);
    this.canopy=new Uint8Array(this.seenBy.length);
    this.flashes=new Map();
  }
  get enabled(){return !!this.game.config.fogOfWar;}
  alliance(team){return this.game.teams[team]?.alliance??team;}
  dataFor(team){
    const alliance=this.alliance(team);let data=this.alliances.get(alliance);
    if(!data){data={current:new Uint8Array(this.game.W*this.game.H),explored:new Uint8Array(this.game.W*this.game.H),owners:new Int16Array(this.game.W*this.game.H).fill(-1),territoryCounts:new Int32Array(this.game.teams.length),units:new Map(),buildings:new Map(),castles:new Map(),castleOwners:new Map(),objectives:new Map(),campaignEvents:[]};this.alliances.set(alliance,data);}
    return data;
  }
  gridFor(team){if(!this.enabled)return null;this.update();return this.dataFor(team).current;}
  exploredFor(team){if(!this.enabled)return null;this.update();return this.dataFor(team).explored;}
  ownersFor(team){if(!this.enabled)return null;this.update();return this.dataFor(team).owners;}
  sightRadius(entity){
    if(entity.ownerAlliance!=null)return entity.perk==='watch'&&!entity.contested?12:5;
    if(entity.fort){
      if(entity.progress<1)return 2;
      if(entity.type==='signal_tower')return 14;
      if(entity.type==='fort_watchtower'||entity.defenseLevel>=2&&['archer_tower','guard_tower'].includes(entity.type))return 12;
      return entity.manned?7:2;
    }
    if(entity.type==='tower')return 12+Math.max(0,(entity.level||1)-1)*3;
    if(entity.type==='keep')return 9+Math.max(0,(entity.level||1)-1);
    const kind=this.game.unitClass(entity);
    const base=kind==='cavalry'||kind==='hero'?8:kind==='siege'?5:['infantry','archer'].includes(kind)?6:4;
    return base*heroSightMultiplier(this.game,entity);
  }
  isVisible(team,x,y){
    if(!this.enabled)return true;this.update();const xx=Math.floor(x),yy=Math.floor(y);
    return Number.isFinite(xx)&&Number.isFinite(yy)&&xx>=0&&yy>=0&&xx<this.game.W&&yy<this.game.H&&!!this.dataFor(team).current[yy*this.game.W+xx];
  }
  // Reveal the occupied firing tile to the attacked alliance, never a unit
  // reference. Falling back after a volley can break contact again.
  giveAwayPosition(source,team){
    const g=this.game,i=Math.floor(source.y)*g.W+Math.floor(source.x);
    if(!this.enabled||!this.canopy[i]||!g.teams[team])return;
    const alliance=this.alliance(team);
    if(!this.flashes.has(alliance))this.flashes.set(alliance,new Map());
    this.flashes.get(alliance).set(i,g.time+1.5);
  }
  mark(data,entity,bit){
    const g=this.game,r=this.sightRadius(entity),rr=r*r,x0=Math.max(0,Math.floor(entity.x-r)),x1=Math.min(g.W-1,Math.floor(entity.x+r)),y0=Math.max(0,Math.floor(entity.y-r)),y1=Math.min(g.H-1,Math.floor(entity.y+r));
    const {current,explored}=data,seen=this.seenBy,canopy=this.canopy;
    // Close contact is always visible. Scouts and high watches retain
    // their range advantage. Cover affects looking in, not looking out.
    const woods=Math.max(4,rr*.36),deep=Math.max(4,rr*.1225);
    for(let y=y0;y<=y1;y++){
      const row=y*g.W,dy2=(y+.5-entity.y)**2;
      for(let x=x0;x<=x1;x++){
        const i=row+x;
        if(current[i])continue;
        const d=(x+.5-entity.x)**2+dy2;
        if(d<=rr&&(!canopy[i]||d<=(canopy[i]===2?deep:woods))){
          current[i]=explored[i]=1;seen[i]|=bit;
        }
      }
    }
  }
  buildingSnapshot(b){return Object.freeze({id:b.id,type:b.type,team:b.team,x:b.x,y:b.y,hp:b.hp,maxHp:b.maxHp,level:b.level,radius:b.radius,castleId:b.castleId,fort:b.fort,axis:b.axis,open:b.open,progress:b.progress,stage:b.stage,appearance:b.appearance,cityLevel:b.cityLevel,defenseLevel:b.defenseLevel,repairing:b.repairing,restoredCastle:b.restoredCastle,remembered:true,lastSeen:this.game.time});}
  unitSnapshot(u){return Object.freeze({id:u.id,type:u.type,team:u.team,x:u.x,y:u.y,hp:u.hp,maxHp:u.maxHp,isKing:!!u.isKing,remembered:true,lastSeen:this.game.time});}
  castleSnapshot(site){return Object.freeze({...site,progress:Object.freeze([...(site.progress||[])]),remembered:true,lastSeen:this.game.time});}
  update(force=false){
    if(!this.enabled)return;const g=this.game;if(!force&&g.time<this.nextUpdate)return;this.nextUpdate=g.time+.2;
    for(const s of g.teams)this.dataFor(s.id);
    if(force||this.canopyTiles!==g.tiles||this.canopyVersion!==g.navigation?.version){
      for(let i=0;i<g.tiles.length;i++)this.canopy[i]=forestDepth(g,g.tiles[i]);
      this.canopyTiles=g.tiles;this.canopyVersion=g.navigation?.version;
    }
    this.seenBy.fill(0);
    for(const data of this.alliances.values())data.current.fill(0);
    for(const flag of g.objectives)if(flag.ownerAlliance!=null&&this.alliances.has(flag.ownerAlliance)){
      this.mark(this.alliances.get(flag.ownerAlliance),flag,1<<flag.ownerAlliance);
    }
    if(g.farms?.length)markFarmWatches(g,this);
    for(const [alliance,shots] of this.flashes){
      const data=this.alliances.get(alliance);
      for(const [i,until] of shots){
        if(until<=g.time||!data){shots.delete(i);continue;}
        data.current[i]=data.explored[i]=1;this.seenBy[i]|=1<<alliance;
      }
      if(!shots.size)this.flashes.delete(alliance);
    }
    const units=new Map(),buildings=new Map();
    for(const list of [g.units,g.buildings]){
      const live=list===g.units?units:buildings;
      for(const entity of list)if(entity.hp>0){
        live.set(entity.id,entity);
        const team=g.teams[entity.team];
        if(team?.alive)this.mark(this.alliances.get(team.alliance),entity,1<<team.alliance);
      }
    }
    // Read each tile once. Its actual owner knows their land even outside
    // sight, but only direct observation can confirm an expansion event.
    // Ascending tile order keeps every council's event history unchanged.
    for(let i=0;i<g.tiles.length;i++){
      const owner=g.tiles[i].owner;
      let observers=this.seenBy[i];
      if(owner>=0&&g.teams[owner])observers|=1<<g.teams[owner].alliance;
      for(;observers;observers&=observers-1){
        const data=this.alliances.get(31-Math.clz32(observers&-observers));
        const previous=data.owners[i];if(previous===owner)continue;
        if(previous>=0)data.territoryCounts[previous]--;if(owner>=0)data.territoryCounts[owner]++;
        if(data.current[i]&&previous>=0&&owner>=0)data.campaignEvents.push({kind:'expansion',team:owner,time:g.time,amount:1});
        data.owners[i]=owner;
      }
    }
    const castles=new Map((g.castles||[]).map(site=>[site.id,site])),objectives=new Map(g.objectives.map(value=>[value.id,value]));
    for(const [alliance,data]of this.alliances){
      const visible=point=>{const x=Math.floor(point.x),y=Math.floor(point.y);return x>=0&&y>=0&&x<g.W&&y<g.H&&!!data.current[y*g.W+x];};
      for(const [id,memory]of data.units){
        const current=units.get(id);
        // Seeing the old position empty disproves that position; a hidden
        // death or movement elsewhere cannot update the observation.
        if(g.time-memory.lastSeen>120||visible(memory)&&(!current||!visible(current)||g.teams[current.team]?.alliance===alliance))data.units.delete(id);
      }
      for(const [id,memory]of data.buildings)if(visible(memory)&&(!buildings.has(id)||g.teams[buildings.get(id).team]?.alliance===alliance))data.buildings.delete(id);
      for(const [id,memory]of data.castles)if(visible(memory)&&!castles.has(id))data.castles.delete(id);
      for(const site of castles.values())if(visible(site)){
        const previous=data.castleOwners.get(site.id);
        // Castle sites survive destruction. Keep the last observed holder
        // through a neutral ruin and replacement keep with a different ID.
        if(site.team>=0){if(previous!==undefined&&previous!==site.team)data.campaignEvents.push({kind:'victory',team:site.team,time:g.time,amount:1});data.castleOwners.set(site.id,site.team);}
        data.castles.set(site.id,this.castleSnapshot(site));
      }
      for(const [id,memory]of data.objectives)if(!objectives.has(id)&&(visible(memory)||memory.expiresAt<=g.time))data.objectives.delete(id);
      for(const value of objectives.values())if(visible(value))data.objectives.set(value.id,Object.freeze({...value,progress:Object.freeze([...(value.progress||[])])}));else if(!data.objectives.has(value.id))data.objectives.set(value.id,Object.freeze(publicFlag(value)));
      data.campaignEvents=data.campaignEvents.filter(event=>g.time-event.time<=120).slice(-256);
    }
    // A crowded battle can be visible to many alliances. Make one frozen
    // observation per entity, then file it only for the alliances that saw
    // that tile. Updating a report replaces it, never mutates old intel.
    for(const live of [units,buildings]){
      const field=live===units?'units':'buildings';
      for(const entity of live.values()){
        const x=Math.floor(entity.x),y=Math.floor(entity.y);
        if(x<0||y<0||x>=g.W||y>=g.H)continue;
        let observers=this.seenBy[y*g.W+x];
        const own=g.teams[entity.team]?.alliance;
        if(own!=null)observers&=~(1<<own);
        if(!observers)continue;
        const record=live===units?this.unitSnapshot(entity):this.buildingSnapshot(entity);
        for(;observers;observers&=observers-1){
          const alliance=31-Math.clz32(observers&-observers);
          this.alliances.get(alliance)[field].set(entity.id,record);
        }
      }
    }
    this.revision++;
  }
  knownUnits(team){
    if(!this.enabled)return this.game.units.filter(u=>u.hp>0);
    this.update();
    const g=this.game,grid=this.dataFor(team).current;
    // Positions keep changing between vision refreshes. Re-test the live
    // position instead of keeping a list that could follow units into cover.
    return g.units.filter(u=>u.hp>0&&(g.allied(team,u.team)||
      u.x>=0&&u.y>=0&&u.x<g.W&&u.y<g.H&&grid[Math.floor(u.y)*g.W+Math.floor(u.x)]));
  }
  // Campaign estimates may use stale reports. Combat acquisition deliberately
  // continues to use knownUnits(), which includes current sight only.
  campaignUnits(team){
    if(!this.enabled)return this.game.units.filter(u=>u.hp>0);
    const current=this.knownUnits(team),ids=new Set(current.map(u=>u.id));
    return [...current,...[...this.dataFor(team).units.values()].filter(memory=>!ids.has(memory.id))];
  }
  campaignTerritory(team){this.update();return this.dataFor(team).territoryCounts;}
  campaignEvents(team){this.update();return this.dataFor(team).campaignEvents;}
  knownBuildings(team){
    this.update();const current=this.game.buildings.filter(b=>b.hp>0&&(this.game.allied(team,b.team)||this.isVisible(team,b.x,b.y))),ids=new Set(current.map(b=>b.id));
    return [...current,...[...this.dataFor(team).buildings.values()].filter(memory=>!ids.has(memory.id))];
  }
  knownCastleSites(team){
    this.update();const current=(this.game.castles||[]).filter(site=>this.game.allied(team,site.team)||this.isVisible(team,site.x,site.y)),ids=new Set(current.map(site=>site.id));
    return [...current,...[...this.dataFor(team).castles.values()].filter(memory=>!ids.has(memory.id))];
  }
  knownObjectives(team){
    if(!this.enabled)return this.game.objectives;
    this.update();const game=this.game,data=this.dataFor(team),current=new Map(game.objectives.map(value=>[value.id,value]));
    const visible=value=>this.isVisible(team,value.x,value.y);
    // Read queries never change intelligence. Otherwise extra guest polls
    // could refresh an allied bot's memory between its strategic turns.
    // Publicly announced new waves may appear before the next sight refresh.
    const values=[...data.objectives.values()];for(const value of game.objectives)if(!data.objectives.has(value.id))values.push(publicFlag(value));
    return values.filter(value=>!(value.expiresAt<=game.time)&&(!visible(value)||current.has(value.id))).map(value=>visible(value)?current.get(value.id)||value:{...publicFlag(value),progress:[],controller:null,contested:false,cooldownUntil:0,unseen:true});
  }
}
