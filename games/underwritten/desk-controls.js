// The same world-space picking works in the seated and overhead views. Edit
// moves run through the office's placement rules, including the rear ledge.
export function deskControls({T,stage,desk,cam,scene,mode,signal,hint,sound}) {
  let id='', drag=null;
  const history=[], ray=new T.Raycaster(), hitPlane=new T.Plane(new T.Vector3(0,1,0));
  const selected=()=>id, current=()=>desk.items().find(p=>p.id===id);
  const marker=new T.Group();
  marker.visible=false;scene.add(marker);
  const geometry=new T.BoxGeometry(1,1,1);
  const paint=c=>new T.MeshBasicMaterial({color:c,transparent:true,depthTest:false,depthWrite:false});
  const accent=paint(0xffdc44),edge=paint(0x16434d);
  // A two-tone footprint stays visible even against bright wooden surfaces.
  for(const mat of [edge,accent])for(let i=0;i<4;i++){
    const bar=new T.Mesh(geometry,mat);bar.renderOrder=mat===edge?150:151;
    marker.add(bar);
  }
  function show(valid=true){
    const p=current();marker.visible=!!p&&mode()==='edit';
    if(!marker.visible)return;
    marker.position.set(p.x,p.y+.02,p.z);
    accent.color.set(valid?0xffdc44:0xff7147);
    const w=p.w+.048,d=p.d+.048;
    marker.children.forEach((bar,i)=>{
      const t=i<4?.042:.023,s=i%2?1:-1;
      const vertical=i%4<2;
      bar.position.set(vertical?s*w/2:0,0,vertical?0:s*d/2);
      bar.scale.set(vertical?t:w+t,.006,vertical?d+t:t);
    });
  }
  function announce(){show();signal?.('select',id)}
  function select(key){
    if(mode()!=='edit'||!desk.items().some(p=>p.id===key))return false;
    id=key;announce();return true;
  }
  function remember(layout){
    history.push({layout,id});
    if(history.length>64)history.shift();
  }
  function clear(){
    const pid=drag?.pid;drag=null;
    if(pid!=null&&stage.hasPointerCapture(pid))stage.releasePointerCapture(pid);
    id='';history.length=0;marker.visible=false;stage.title='';stage.style.cursor='';
  }
  function command(dx,dz,turning){
    if(mode()!=='edit'||drag)return false;
    const p=current();
    if(!p){hint('Tap a desk item first.');return false}
    if(p.rail&&dz){hint('Move shelf items left or right.');return false}
    const before=desk.layout();
    const ok=desk.move(id,p.x+.05*dx,p.z+.05*dz,p.rotation+(turning?Math.PI/(p.rail?1:2):0));
    if(!ok){hint('Make a little more room first.');return false}
    const q=current();
    if(q.x===p.x&&q.z===p.z&&q.rotation===p.rotation)return false;
    remember(before);announce();sound('tap');return true;
  }
  function undo(){
    if(mode()!=='edit'||drag)return false;
    const last=history.pop();
    if(!last){hint('No changes to undo.');return false}
    desk.load(last.layout);id=last.id;announce();return true;
  }
  function reset(){
    if(mode()!=='edit'||drag)return false;
    remember(desk.layout());desk.reset();announce();return true;
  }
  function cast(e){
    const b=stage.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam);
    return b;
  }
  function pick(e){
    const b=cast(e),items=desk.items();
    const roots=new Map(items.map(p=>[p.object,p]));
    for(const p of items)p.object.updateWorldMatrix(true,true);
    const first=ray.intersectObjects([...roots.keys()],true)[0];
    if(first){
      let obj=first.object;
      while(obj&&!roots.has(obj))obj=obj.parent;
      if(obj)return roots.get(obj);
    }
    // Widen only missed taps to a finger-sized target. Prefer the closest
    // projected center, without stealing hits from adjacent tiny objects.
    let best=e.pointerType==='mouse'?10:23,nearest;
    const center=new T.Vector3();
    for(const p of items){
      center.set(p.x,p.y+.07,p.z).project(cam);
      if(Math.abs(center.z)>1)continue;
      const d=Math.hypot(b.left+(center.x+1)*b.width/2-e.clientX,b.top+(1-center.y)*b.height/2-e.clientY);
      if(d<best){best=d;nearest=p}
    }
    return nearest;
  }
  function project(y){
    hitPlane.constant=-y;
    return ray.ray.intersectPlane(hitPlane,new T.Vector3());
  }
  stage.addEventListener('pointerdown',e=>{
    const view=mode();
    if((view!=='edit'&&view!=='desk')||drag||e.button!==0||e.isPrimary===false)return;
    const p=pick(e);if(!p)return;
    const anchor=project(p.y);if(!anchor)return;
    e.preventDefault();stage.setPointerCapture(e.pointerId);
    drag={pid:e.pointerId,view,p,anchor,x:e.clientX,y:e.clientY,before:desk.layout()};
    if(view==='edit')select(p.id);
  });
  function move(e){
    const a=drag;
    if(!a&&e.pointerType==='mouse'&&(mode()==='desk'||mode()==='edit')){
      const target=pick(e);
      stage.title=target?.label||'';
      stage.style.cursor=target?(mode()==='edit'?'grab':'pointer'):'';
      return;
    }
    if(!a||a.pid!==e.pointerId||mode()!==a.view)return;
    if(!a.moved&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<5)return;
    a.moved=true;
    if(a.view!=='edit')return;
    cast(e);const point=project(a.p.y);if(!point)return;
    const ok=desk.move(id,a.p.x+point.x-a.anchor.x,a.p.z+point.z-a.anchor.z,a.p.rotation);
    a.blocked=!ok;show(ok);
  }
  stage.addEventListener('pointermove',move);
  stage.addEventListener('pointerup',e=>{
    if(drag?.pid!==e.pointerId)return;
    move(e);
    const a=drag;drag=null;
    if(mode()!==a.view)return;
    if(a.view==='desk'){
      if(!a.moved)signal?.('use',a.p.id);
      return;
    }
    const p=current();
    if(p&&(p.x!==a.p.x||p.z!==a.p.z)){
      remember(a.before);announce();sound('tap');
    }else show();
    if(a.blocked)hint('That space is occupied. Try an open spot.');
  });
  function cancel(e){
    if(drag?.pid!==e.pointerId)return;
    const a=drag;drag=null;
    if(a.view==='edit'&&mode()==='edit'){desk.load(a.before);announce()}
  }
  stage.addEventListener('pointercancel',cancel);
  stage.addEventListener('lostpointercapture',cancel);
  return {clear,select,turn:()=>command(0,0,true),step:(dx,dz)=>command(dx,dz,false),undo,reset,selected};
}
