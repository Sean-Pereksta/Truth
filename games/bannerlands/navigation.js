import {isPassableTile, tileTravelCost} from './lands.js';

const SQRT2=Math.SQRT2;
const neighborDX=[-1,1,0,0,-1,1,-1,1],neighborDY=[0,0,-1,1,-1,-1,1,1],neighborLength=[1,1,1,1,SQRT2,SQRT2,SQRT2,SQRT2];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

// A duplicate-entry binary heap keeps both searches allocation-light. Old entries
// are discarded against the current distance when popped.
class MinHeap {
  constructor(){this.ids=[];this.scores=[];this.score=0;}
  get length(){return this.ids.length;}
  push(id,score){
    let i=this.ids.length;this.ids.push(id);this.scores.push(score);
    while(i){const parent=(i-1)>>1;if(this.scores[parent]<=score)break;this.ids[i]=this.ids[parent];this.scores[i]=this.scores[parent];i=parent;}
    this.ids[i]=id;this.scores[i]=score;
  }
  pop(){
    const id=this.ids[0];this.score=this.scores[0];
    const lastId=this.ids.pop(),lastScore=this.scores.pop(),length=this.ids.length;
    if(length){let i=0;while(i*2+1<length){let child=i*2+1;if(child+1<length&&this.scores[child+1]<this.scores[child])child++;if(this.scores[child]>=lastScore)break;this.ids[i]=this.ids[child];this.scores[i]=this.scores[child];i=child;}this.ids[i]=lastId;this.scores[i]=lastScore;}
    return id;
  }
}

/** Static terrain navigation. Call invalidate after editing terrain at runtime. */
export class LandsNavigation {
  constructor(game,root=null,alliance=null){
    this.root=root||this;this.alliance=alliance;
    this.game=game;this.W=game.W;this.H=game.H;this.version=0;
    this.maxFields=64;this.maxRoutes=256;this.fields=new Map();this.routes=new Map();
    this.fieldWorkBudget=8000;this.fieldWorkRemaining=Infinity;this.fieldWorkTime=NaN;
    this.stats={fieldBuilds:0,routeSearches:0,fieldHits:0,fieldSteps:0,fieldBudgetStops:0};this.invalidate();
  }
  // A barred gate is still a passage for the garrison and allied armies.
  // Build a private grid only for alliances with a closed gate. All grids
  // share one field quota and one bounded cache, even with sixteen houses.
  forTeam(team){
    if(!this.gates?.size)return this;
    const alliance=this.game.teams?.[team]?.alliance;
    if(!this.gates.has(alliance))return this;
    let nav=this.gates.get(alliance);
    if(!nav){
      nav=new LandsNavigation(this.game,this,alliance);
      nav.stats=this.stats;
      this.gates.set(alliance,nav);
    }
    return nav;
  }
  beginUpdate(workBudget=this.fieldWorkBudget){this.fieldWorkRemaining=Math.max(1,workBudget);this.fieldWorkTime=this.game.time;}
  invalidate(){
    this.version++;this.lastField=null;this.fields.clear();this.routes.clear();this.costs=new Map();
    this.walkable=Uint8Array.from(this.game.tiles,tile=>isPassableTile(tile)?1:0);
    // No terrain mutations. The same grid drives swept motion and routing.
    this.gates=null;
    if(this.game.fortObstacles)for(const [i,b]of this.game.fortObstacles){
      if(b.type==='gatehouse'||b.type==='great_gatehouse'||b.type==='drawbridge'){
        const owner=this.game.teams[b.team].alliance;
        if(this===this.root)(this.gates??=new Map()).set(owner,null);
        else if(owner===this.alliance)continue;
      }
      this.walkable[i]=0;
    }
    // Static terrain lets an entire swept rectangle be certified in four reads.
    // Near shores and blocked corners we still use the precise swept checks below.
    const stride=this.W+1;this.obstacleStride=stride;this.obstacles=new Uint32Array(stride*(this.H+1));
    for(let y=0;y<this.H;y++){let row=0;for(let x=0;x<this.W;x++){row+=1-this.walkable[y*this.W+x];this.obstacles[(y+1)*stride+x+1]=this.obstacles[y*stride+x+1]+row;}}
    this.neighbors=new Int32Array(this.walkable.length*8);this.neighbors.fill(-1);
    for(let i=0;i<this.walkable.length;i++)if(this.walkable[i]){
      const x=i%this.W,y=Math.floor(i/this.W);
      for(let d=0;d<8;d++){const xx=x+neighborDX[d],yy=y+neighborDY[d];if(xx<0||yy<0||xx>=this.W||yy>=this.H||!this.walkable[yy*this.W+xx])continue;if(d>3&&(!this.walkable[y*this.W+xx]||!this.walkable[yy*this.W+x]))continue;this.neighbors[i*8+d]=yy*this.W+xx;}
    }
    // Connectivity is independent of movement costs. Reject impossible orders
    // before allocating a flow field or repeatedly flooding an isolated island.
    this.regions=new Int32Array(this.walkable.length);this.regions.fill(-1);
    const queue=new Int32Array(this.walkable.length);let region=0;
    for(let start=0;start<this.walkable.length;start++)if(this.walkable[start]&&this.regions[start]<0){
      let head=0,tail=1;queue[0]=start;this.regions[start]=region;
      while(head<tail){const offset=queue[head++]*8;for(let d=0;d<8;d++){const next=this.neighbors[offset+d];if(next>=0&&this.regions[next]<0){this.regions[next]=region;queue[tail++]=next;}}}
      region++;
    }
  }
  index(point){
    if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return -1;
    const x=Math.floor(point.x),y=Math.floor(point.y);return x<0||y<0||x>=this.W||y>=this.H?-1:y*this.W+x;
  }
  point(index){return {x:index%this.W+.5,y:Math.floor(index/this.W)+.5};}
  kind(kind){return kind==='cavalry'||kind==='siege'?kind:'infantry';}
  costGrid(kind){
    kind=this.kind(kind);if(this.costs.has(kind))return this.costs.get(kind);
    const values=Float32Array.from(this.game.tiles,(tile,i)=>this.walkable[i]?Math.max(.1,tileTravelCost(tile,kind)):Infinity);
    let minimum=Infinity;for(let i=0;i<values.length;i++)if(values[i]<minimum)minimum=values[i];
    const grid={values,minimum};this.costs.set(kind,grid);return grid;
  }
  remember(map,key,value,limit){if(map.has(key))map.delete(key);map.set(key,value);if(map.size>limit)map.delete(map.keys().next().value);return value;}
  nearestPassable(point){
    if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return null;
    const x=clamp(Math.floor(point.x),0,this.W-1),y=clamp(Math.floor(point.y),0,this.H-1),index=y*this.W+x;
    if(this.walkable[index]&&point.x>=0&&point.y>=0&&point.x<this.W&&point.y<this.H)return {x:point.x,y:point.y};
    // Search complete square rings, choosing the nearest tile on the first
    // intersecting ring. This is used only for blocked command/spawn endpoints.
    for(let radius=1;radius<Math.max(this.W,this.H);radius++){
      let best=-1,bestDistance=Infinity;
      const accept=(xx,yy)=>{if(xx<0||yy<0||xx>=this.W||yy>=this.H)return;const i=yy*this.W+xx;if(!this.walkable[i])return;const distance=(xx+.5-point.x)**2+(yy+.5-point.y)**2;if(distance<bestDistance){best=i;bestDistance=distance;}};
      for(let xx=x-radius;xx<=x+radius;xx++){accept(xx,y-radius);accept(xx,y+radius);}
      for(let yy=y-radius+1;yy<y+radius;yy++){accept(x-radius,yy);accept(x+radius,yy);}
      if(best>=0)return this.point(best);
    }
    return null;
  }
  forNeighbors(index,visit){
    const offset=index*8;for(let d=0;d<8;d++){const next=this.neighbors[offset+d];if(next>=0)visit(next,neighborLength[d]);}
  }
  createField(target,kind,origin){
    if(origin>=0&&this.regions[origin]!==this.regions[target])return null;
    if(origin>=0&&Number.isFinite(this.game.time)&&this.root.fieldWorkTime!==this.game.time)this.root.beginUpdate();
    // A spent search budget must also stop allocations. Otherwise a large set
    // of new goals evicts every unfinished field without advancing any of them.
    if(origin>=0&&this.root.fieldWorkRemaining<=0){this.stats.fieldBudgetStops++;return null;}
    const {values}=this.costGrid(kind),distance=new Float32Array(this.walkable.length),next=new Int32Array(this.walkable.length),heap=new MinHeap(),settled=new Uint8Array(this.walkable.length);
    distance.fill(Infinity);next.fill(-1);distance[target]=0;heap.push(target,0);
    this.stats.fieldBuilds++;return {distance,next,target,kind,values,heap,settled,complete:false};
  }
  field(goal,kind,origin=-1){
    const target=this.index(goal);if(target<0||!this.walkable[target])return null;
    // Consecutive files of a formation usually share the last flow field.
    // Reuse the most recent entry without churning the LRU map on each hit.
    kind=this.kind(kind);
    const root=this.root;
    let field=root.lastField;
    if(field&&field.target===target&&field.kind===kind&&root.lastGrid===this.alliance)this.stats.fieldHits++;
    else{
      const key=`${this.alliance}:${kind}:${target}`;
      field=root.fields.get(key);
      if(field)this.stats.fieldHits++;
      else{field=this.createField(target,kind,origin);if(!field)return null;}
      this.remember(root.fields,key,field,this.maxFields);
      root.lastField=field;root.lastGrid=this.alliance;
    }
    if(field.complete||origin>=0&&field.settled[origin])return field;
    // Expand only as far as this company needs, preserving the heap for the next
    // soldier. A nearby home order no longer floods the entire continent.
    const {distance,next,values,heap,settled}=field;
    if(origin>=0&&this.regions[origin]!==this.regions[target])return null;
    if(origin>=0&&Number.isFinite(this.game.time)&&this.root.fieldWorkTime!==this.game.time)this.root.beginUpdate();
    while(heap.length){
      if(origin>=0){if(this.root.fieldWorkRemaining<=0){this.stats.fieldBudgetStops++;return field;}this.root.fieldWorkRemaining--;}
      this.stats.fieldSteps++;
      const i=heap.pop(),base=distance[i];if(settled[i]||heap.score>base+1e-4)continue;settled[i]=1;
      const offset=i*8,travel=values[i];
      for(let d=0;d<8;d++){
        const neighbor=this.neighbors[offset+d];
        // All movement costs are positive. A finalized cell cannot be
        // improved by traversing the same edge in the opposite direction.
        if(neighbor<0||settled[neighbor])continue;
        const cost=base+neighborLength[d]*(travel+values[neighbor])*.5;
        if(cost<distance[neighbor]-1e-5){
          distance[neighbor]=cost;next[neighbor]=i;heap.push(neighbor,distance[neighbor]);
        }
      }
      if(i===origin)return field;
    }
    field.complete=true;field.heap=null;return field;
  }
  route(from,to,kind='infantry',options={}){
    const nav=this.forTeam(from?.team);
    if(nav!==this)return nav.route(from,to,kind,options);
    const origin=this.nearestPassable(from),goal=this.nearestPassable(to),empty={points:[],distance:Infinity,cost:Infinity,reachable:false,crossings:[]};
    if(!origin||!goal)return empty;
    const start=this.index(origin),target=this.index(goal),className=this.kind(kind),key=`${this.alliance}:${className}:${start}:${target}`;
    if(this.regions[start]!==this.regions[target])return empty;
    let path=this.root.routes.get(key);
    if(path){this.remember(this.root.routes,key,path,this.maxRoutes);}else{
      this.stats.routeSearches++;
      const {values,minimum}=this.costGrid(className);
      // Only completed paths are cached. Synchronous A* searches share a
      // workspace across alliances, separate from resumable steering fields.
      const {distance,previous,heap}=this.root.routeWork??={
        distance:new Float32Array(this.walkable.length),previous:new Int32Array(this.walkable.length),heap:new MinHeap()
      };
      heap.ids.length=heap.scores.length=0;
      distance.fill(Infinity);distance[start]=0;previous[start]=-1;
      const tx=target%this.W,ty=Math.floor(target/this.W),heuristic=i=>{const dx=Math.abs(i%this.W-tx),dy=Math.abs(Math.floor(i/this.W)-ty);return minimum*(Math.max(dx,dy)+(SQRT2-1)*Math.min(dx,dy));};
      heap.push(start,heuristic(start));let found=false,visited=0;
      while(heap.length){
        const i=heap.pop();if(heap.score>distance[i]+heuristic(i)+1e-4)continue;
        if(i===target){found=true;break;}if(++visited>(options.maxVisited||this.walkable.length*2))break;
        const offset=i*8;for(let d=0;d<8;d++){const neighbor=this.neighbors[offset+d];if(neighbor<0)continue;const cost=distance[i]+neighborLength[d]*(values[i]+values[neighbor])*.5;if(cost<distance[neighbor]-1e-5){distance[neighbor]=cost;previous[neighbor]=i;heap.push(neighbor,distance[neighbor]+heuristic(neighbor));}}
      }
      if(!found)return empty;
      const indices=[];for(let i=target;i>=0;i=previous[i]){indices.push(i);if(i===start)break;}
      indices.reverse();path={indices,cost:distance[target]};this.remember(this.root.routes,key,path,this.maxRoutes);
    }
    const points=[origin,...path.indices.slice(1,-1).map(i=>this.point(i)),goal],crossings=[];
    if(start!==target&&path.indices.length===2)points.splice(1,0,this.point(start),this.point(target));
    let distance=0;for(let i=1;i<points.length;i++)distance+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
    for(const index of path.indices){const tile=this.game.tiles[index];if(['bridge','ford','pass'].includes(tile.feature))crossings.push({...this.point(index),kind:tile.feature});}
    const cost=path.cost+(Math.hypot(origin.x-(start%this.W+.5),origin.y-(Math.floor(start/this.W)+.5))+Math.hypot(goal.x-(target%this.W+.5),goal.y-(Math.floor(target/this.W)+.5)))*this.costGrid(className).values[start];
    return {points,distance,cost:start===target?distance*this.costGrid(className).values[start]:cost,reachable:true,crossings,goal};
  }
  isOpen(x,y){return x>=0&&y>=0&&x<this.W&&y<this.H&&this.walkable[Math.floor(y)*this.W+Math.floor(x)]===1;}
  openRectangle(x0,y0,x1,y1){
    if(!(x0>=0&&y0>=0&&x1<this.W&&y1<this.H))return false;
    const left=Math.floor(x0),top=Math.floor(y0),right=Math.floor(x1)+1,bottom=Math.floor(y1)+1,stride=this.obstacleStride,a=this.obstacles;
    return a[bottom*stride+right]-a[top*stride+right]-a[bottom*stride+left]+a[top*stride+left]===0;
  }
  isClearPoint(x,y,radius=0){
    if(!this.isOpen(x,y))return false;if(!radius)return true;
    if(this.openRectangle(x-radius,y-radius,x+radius,y+radius))return true;
    const diagonal=radius*.707;
    return this.isOpen(x-radius,y)&&this.isOpen(x+radius,y)&&this.isOpen(x,y-radius)&&this.isOpen(x,y+radius)&&this.isOpen(x-diagonal,y-diagonal)&&this.isOpen(x+diagonal,y-diagonal)&&this.isOpen(x-diagonal,y+diagonal)&&this.isOpen(x+diagonal,y+diagonal);
  }
  clearSegment(from,to,radius=0){
    return this.clearSegmentXY(from.x,from.y,to.x,to.y,radius);
  }
  clearSegmentXY(fromX,fromY,toX,toY,radius=0){
    if(!Number.isFinite(fromX)||!Number.isFinite(fromY)||!Number.isFinite(toX)||!Number.isFinite(toY))return false;
    if(this.openRectangle(Math.min(fromX,toX)-radius,Math.min(fromY,toY)-radius,Math.max(fromX,toX)+radius,Math.max(fromY,toY)+radius))return true;
    const dx=toX-fromX,dy=toY-fromY,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.22));let previous=Math.floor(fromY)*this.W+Math.floor(fromX);
    if(!this.isClearPoint(fromX,fromY,radius))return false;
    for(let step=1;step<=steps;step++){
      const x=fromX+dx*step/steps,y=fromY+dy*step/steps,index=Math.floor(y)*this.W+Math.floor(x);if(!this.isClearPoint(x,y,radius))return false;
      if(index!==previous&&index%this.W!==previous%this.W&&Math.floor(index/this.W)!==Math.floor(previous/this.W)){
        if(!this.walkable[Math.floor(previous/this.W)*this.W+index%this.W]||!this.walkable[Math.floor(index/this.W)*this.W+previous%this.W])return false;
      }
      previous=index;
    }
    return true;
  }
  steer(unit,goal,kind='infantry'){
    const nav=this.forTeam(unit.team);
    if(nav!==this)return nav.steer(unit,goal,kind);
    const destination=this.nearestPassable(goal);if(!destination)return {x:unit.x,y:unit.y,blocked:true};
    const originIndex=this.index(unit);if(originIndex<0||!this.walkable[originIndex])return this.nearestPassable(unit)||{x:unit.x,y:unit.y,blocked:true};
    const distance=Math.hypot(destination.x-unit.x,destination.y-unit.y),order=unit.order,radius=Math.min(.44,unit.radius||.1);

    // Keep marching directly toward a clear slot instead of turning back
    // to a company center behind the soldier or inside a sealed courtyard.
    if(distance<8&&this.clearSegment(unit,destination,radius))return destination;
    const followsOrder=order&&Number.isFinite(order.groupX)&&Number.isFinite(order.groupY)&&Math.hypot(goal.x-order.x,goal.y-order.y)<.2;
    let shared=destination;
    if(followsOrder){
      const cx=order.groupX-unit.x,cy=order.groupY-unit.y;
      const offset=Math.hypot(destination.x-order.groupX,destination.y-order.groupY);
      if(distance>=8&&distance<offset+5&&this.clearSegment(unit,destination,radius))return destination;
      if(cx*cx+cy*cy>9&&cx*(destination.x-unit.x)+cy*(destination.y-unit.y)>0){
        const center=this.nearestPassable({x:order.groupX,y:order.groupY});
        if(center&&this.regions[this.index(center)]===this.regions[originIndex])shared=center;
      }
    }
    const field=this.field(shared,kind,originIndex);
    if(!field||!field.settled[originIndex]){
      // A new order needn't wait for a continent-wide field when the whole
      // swept route is already clear. Never step toward a blocked segment.
      if(distance>=8&&this.clearSegment(unit,destination,radius))return destination;
      return {x:unit.x,y:unit.y,blocked:true};
    }
    if(originIndex===field.target){if(this.clearSegment(unit,destination,radius))return destination;return this.point(originIndex);}
    const next=field.next[originIndex];if(next<0)return {x:unit.x,y:unit.y,blocked:true};
    let point=this.point(next);
    // Follow tile centers through bends; a short safe look-ahead avoids sawtooth
    // marching along straight roads without skipping their terrain cost.
    if(!this.clearSegment(unit,point,radius))return this.point(originIndex);
    let cursor=next;
    for(let i=0;i<2;i++){
      const after=field.next[cursor];if(after<0)break;const candidate=this.point(after),tile=this.game.tiles[after],current=this.game.tiles[next];
      if(tile.feature!==current.feature||tile.terrain!==current.terrain||!this.clearSegment(unit,candidate,radius))break;
      point=candidate;cursor=after;
    }
    // Wide crossings are traffic lanes, not a single waypoint. Preserve the
    // soldier's lateral position across the deck/pass while the flow advances
    // longitudinally; local separation can then use the full crossing width.
    const crossing=this.game.tiles[originIndex].feature?this.game.tiles[originIndex]:this.game.tiles[next];
    if(['bridge','ford','pass'].includes(crossing.feature)){
      const axis=crossing.featureAxis,lane=axis==='x'?{x:point.x,y:unit.y}:axis==='y'?{x:unit.x,y:point.y}:null;
      if(lane&&Math.hypot(lane.x-unit.x,lane.y-unit.y)>.1&&this.clearSegment(unit,lane,radius))point=lane;
    }
    if(cursor===field.target&&shared===destination&&this.clearSegment(unit,destination,radius))return destination;
    return point;
  }
  /** Returns true when any part of the attempted displacement hit solid terrain. */
  constrain(unit,oldX,oldY){
    if(!Number.isFinite(unit.x)||!Number.isFinite(unit.y)){unit.x=oldX;unit.y=oldY;return true;}
    const nav=this.forTeam(unit.team);
    if(nav!==this)return nav.constrain(unit,oldX,oldY);
    const radius=Math.min(.44,unit.radius||.1);
    if(this.openRectangle(Math.min(oldX,unit.x)-radius,Math.min(oldY,unit.y)-radius,Math.max(oldX,unit.x)+radius,Math.max(oldY,unit.y)+radius))return false;
    const start={x:oldX,y:oldY};
    if(!this.isClearPoint(oldX,oldY)){
      const rescued=this.nearestPassable(start);if(rescued){unit.x=rescued.x;unit.y=rescued.y;}return true;
    }
    const dx=unit.x-oldX,dy=unit.y-oldY,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.18)),stepX=dx/steps,stepY=dy/steps;
    // Unit data does not duplicate definition radii. A small navigation margin
    // keeps every class on the deck; troop spacing remains the combat engine's job.
    if(!this.isClearPoint(oldX,oldY,radius)){const center=this.point(this.index(start));unit.x=center.x;unit.y=center.y;return true;}
    let x=oldX,y=oldY,blocked=false;
    for(let i=0;i<steps;i++){
      const nextX=x+stepX,nextY=y+stepY;
      if(this.clearSegmentXY(x,y,nextX,nextY,radius)){x=nextX;y=nextY;continue;}
      blocked=true;
      if(this.clearSegmentXY(x,y,x+stepX,y,radius))x+=stepX;
      if(this.clearSegmentXY(x,y,x,y+stepY,radius))y+=stepY;
    }
    unit.x=x;unit.y=y;return blocked;
  }
}
