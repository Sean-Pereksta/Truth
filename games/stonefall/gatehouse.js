import * as T from './three.module.js';
import {paintedTile} from './paint.js';
import {progress} from './siege.js';

// Static architecture joins the existing district batches. Only the four
// breakable sections and their fractures need independent transforms.
const sides=[-1,1],gold=0xffbc47,bright=0xffe19b,iron=0x413646;
function sun(metal,x,y,z,r,s){
  const point=(a,k,d=0)=>[x+r*k*Math.cos(a),y+r*k*Math.sin(a),z+s*d];
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=a+Math.PI/8,mid=(a+b)/2;
    metal.face(point(a,.46),point(b,.46),point(a,0,.092),null,i%3?gold:bright);
    metal.face(point(a,.53),point(mid,i%2?.8:1,.02),point(mid,.5,.044),null,bright);
    metal.face(point(b,.53),point(mid,i%2?.8:1,.02),point(mid,.5,.044),null,0xd48322);
  }
}

// Each board keeps its own portion of the painting right through the
// break. Two halves per board plus small chips occupy a single draw.
function planks(panel,b,page,inner,cursed){
  const [left,top,right,bottom]=cursed?
    (inner?[631,632,1249,1248]:[6,635,622,1248]):
    (inner?[840,80,1247,539]:[7,10,828,619]);
  const boards=inner?9:12,w=b.w/boards,count=boards*3;
  const g=new T.BoxGeometry(1,1,1);
  const {position,normal,uv}=g.attributes;
  const colors=[];
  for(let i=0;i<position.count;i++){
    const face=Math.abs(normal.getZ(i))>.5;
    if(face)uv.setXY(i,position.getX(i)+.5,position.getY(i)+.5);
    const light=face?1:.64;
    colors.push(light,light,light);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const chart=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  g.setAttribute('cut',chart);
  // Progress and collision share the existing board instances. Keep a
  // transparent preview non-occluding until the host seals the opening.
  const assembly={value:new T.Vector2()};
  const material=new T.MeshLambertMaterial({vertexColors:true,map:page.texture,transparent:true});
  material.name='Painted timber';
  material.onBeforeCompile=shader=>{
    shader.uniforms.ready=page.ready;
    shader.uniforms.assembly=assembly;
    shader.vertexShader='attribute vec4 cut; varying vec2 plank;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 board=(instanceMatrix*vec4(position,1.)).xyz;
        plank=vec2(board.y/3.2,instanceMatrix[3].x);
        // The return faces expose raw grain from a clean piece of oak.
        vMapUv=abs(normal.z)>.5?cut.xy+uv*cut.zw:
          vec2(.772+.066*uv.x,.86+.119*uv.y);
      `);
    shader.fragmentShader='uniform float ready; uniform vec2 assembly; varying vec2 plank;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',
        'diffuseColor.rgb*=mix(vec3(.39,.13,.048),texture2D(map,vMapUv).rgb,ready);')
      .replace('#include <opaque_fragment>',`
        outgoingLight=.65*diffuseColor.rgb+.58*outgoingLight;
        outgoingLight+=diffuseColor.rgb*smoothstep(.27,.72,diffuseColor.g-diffuseColor.r);
        if(assembly.x>0.){
          float cutLine=assembly.x*1.16-.08+.067*sin(12.7*plank.y);
          float gap=cutLine-plank.x;
          if(assembly.y>.5){
            if(gap<0.) discard;
            float grain=.105*sin(272.*plank.x);
            outgoingLight=mix(outgoingLight,vec3(.06,.72,.87),.42+grain);
            diffuseColor.a=.58+.22*(1.-smoothstep(.0,.09,abs(gap)));
          }
          float edge=1.-smoothstep(.006,.037,abs(gap));
          outgoingLight+=vec3(1.85,.95,.29)*edge;
        }
        #include <opaque_fragment>`);
  };
  const parts=new T.InstancedMesh(g,material,count);
  parts.castShadow=parts.receiveShadow=true;
  parts.frustumCulled=false;
  parts.instanceMatrix.setUsage(T.DynamicDrawUsage);
  panel.add(parts);
  const pt=new T.Object3D(),pieces=[];
  const u=t=>{
    const x=t-.5;
    if(!inner&&!cursed)t=.5+x*(.8+.8*x*x);
    return (left+t*(right-left))/1254;
  };
  for(let i=0;i<count;i++){
    const index=i%boards,kind=Math.floor(i/boards),chip=kind===2;
    const seed=13.97*i+b.z,v=Math.cos(seed);
    const x=(index+.5)*w-b.w/2;
    const split=1.51+.37*Math.sin(index*8.9);
    const length=chip?.14:kind?b.h-split:split;
    const y=chip?1.56+v*.67:kind?split+length*.5:length*.5;
    const u0=u(index/boards);
    const vSpan=(bottom-top)/(1254*b.h);
    chart.setXYZW(i,u0,1-bottom/1254+(y-.5*length)*vSpan,u((index+1)/boards)-u0,vSpan*length);
    const vy=chip?2.7+v:1.37+v*1.8;
    const contact=(vy+Math.sqrt(vy*vy+24*y))/12;
    pieces.push({x,y,length,chip,vy,contact,u:Math.sin(seed),v});
  }
  let intact=false;
  return (age,work,ghost)=>{
    assembly.value.set(work,ghost?1:0);
    parts.castShadow=material.depthWrite=!ghost;
    const breaking=age>=0&&age<1.18;
    if(!breaking&&intact)return;
    parts.count=breaking?count:boards*2;
    intact=!breaking;
    const dir=-Math.sign(b.z);
    for(let i=0;i<parts.count;i++){
      const {x,y,length,chip,vy,contact,u,v}=pieces[i];
      const width=chip?.082:w-.003,depth=chip?.067:b.d;
      if(!breaking){
        pt.position.set(x,y,0);
        pt.rotation.set(0,0,0);
        pt.scale.set(width,length,depth);
      }else{
        const dt=Math.max(0,age-contact);
        const drop=age<contact?y+age*(vy-6*age):Math.max(0,dt*((12*contact-vy)*.24-6*dt));
        const time=Math.min(age,contact)+Math.min(dt,.35)*.25;
        const tip=Math.min(1,age/contact),fade=Math.min(1,(1.18-age)*4.1);
        const sign=x<0?-1:1;
        pt.position.set(x+sign*time*(.53+.45*u),.45*depth*tip+drop,dir*time*((chip?2.4:1.43)+u));
        pt.rotation.set(dir*tip*Math.PI*.5,(v+sign*.6)*time,sign*Math.sin(tip*Math.PI)*u*.9,'YXZ');
        pt.scale.set(width*fade,length*fade,depth*fade*(1-.46*tip));
      }
      pt.updateMatrix();parts.setMatrixAt(i,pt.matrix);
    }
    parts.instanceMatrix.needsUpdate=true;
  };
}

function barrierModel({batch,root,cursed},b,page){
  const panel=new T.Group();
  const r=b.d/2,inner=b.kind==='palisade';
  const tumble=planks(panel,b,page,inner,cursed);
  const backing=batch(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  // Interleave both faces so defenders also see the first fractures.
  const cracks=[];
  for(const [x,y,len,slope] of [[-.63,.78,1.44,.19],[.87,1.39,1.59,.075],[.17,.09,1.92,-.12],
    [-1.32,.81,2.18,.19],[1.07,.38,.97,-.165]]){
    for(const s of sides){
      const chart=(along,side,depth)=>[x+along*slope+side,y+along*len,s*(r+depth)];
      const edge=(j,extra,depth)=>{
        const t=j/10,cut=Math.sin(Math.PI*t);
        return chart(t,cut*(.049*Math.sin(j*3.51+x)+.061*Math.sin(j*1.739+y)+extra),depth);
      };
      for(let j=0;j<10;j++){
        backing.face(edge(j,-.011,.004),edge(j+1,-.011,.004),edge(j+1,.021,.004),edge(j,.031,.004),0x270e0e);
        backing.face(edge(j,-.015,.006),edge(j+1,-.015,.006),edge(j+1,-.022,.006),edge(j,-.042,.006),j%3?0xb86234:0xffad6c);
        if(j===4||j===7){
          const side=j===4?-1:1;
          backing.face(edge(j,0,.008),edge(j+1,.011,.008),chart(.18+j/10,.127*side,.008),null,0x371617);
        }
      }
    }
    cracks.push(2*(10*12+2*3)*(cracks.length+1));
  }
  const split=backing.finish(panel,false);
  panel.position.set(0,0,b.z);root.add(panel);
  let previous,preview=0,hit=-Infinity,rise=-Infinity,breakAt=-Infinity,contact=-Infinity;
  function update(t,block,work){
    if(!block)return;
    const hp=block.hp;
    if(hp&&previous===0){
      rise=preview>0?-Infinity:t;
      breakAt=contact=hit=-Infinity;
    }
    if(hp<previous){
      hit=Math.max(contact,t);
      if(!hp)breakAt=hit;
      contact=-Infinity;
    }
    const ghost=!hp&&work>0;
    panel.visible=!!hp||ghost||t-breakAt<1.18;
    previous=hp;
    preview=work;
    if(!panel.visible)return;
    tumble(t-breakAt,work,ghost);
    const k=hp/block.maxHp;
    split.visible=k<.76&&(hp>0||t<breakAt);
    split.geometry.setDrawRange(0,cracks[Math.min(4,Math.floor((1-k)*5))]);
    panel.scale.y=t-rise<.22?.05+Math.max(0,(t-rise)/.22)*.95:1;
    const age=t-hit;
    panel.position.z=b.z+(hp&&age>=0&&age<.22?.085*Math.sin(age*55)*(1-age/.22):0);
  }
  update.impact=(z,when)=>{
    if(Math.abs(z-b.z)<.34)contact=when;
  };
  return update;
}

export function gatehouse(ctx){
  const {map,bricks,stone,metal,wood,fires,luminous,hanging,cursed}=ctx;
  const page=paintedTile('bulwarks',-1,2);
  const update=[];
  const trim=cursed?0x167384:0x9d2433,light=cursed?0x36ebef:0xffad34;
  for(const b of map.blocks){
    if(!b.fort)continue;
    const {x,z,w,d,h,base,kind}=b;
    if(b.destructible){
      const model=barrierModel(ctx,b,page);
      update.push({b,model});
      continue;
    }
    if(kind==='balcony'){
      const dir=Math.sign(x),edge=x-dir*(w/2-.075);
      wood.box(x,base,z,w,h-base,d,0x975938);
      metal.box(edge,h-.19,z,.16,.19,d,gold);
      // Inlaid chevrons point from each birth position over the open lip.
      for(const at of [-2.75,-1.65,-.55,.55,1.65,2.75]){
        wood.box(x,base-.13,at,w,.15,.2,0x73432a);
        for(const side of sides){
          const p=(u,v)=>[edge+dir*u,h+.009,at+side*v];
          const pts=[p(.14,0),p(.48,.32),p(.64,.32),p(.30,0)];
          if(dir*side<0)pts.reverse();
          luminous.face(...pts,0xffd27a);
        }
      }
      continue;
    }
    bricks.box(x,base,z,w,h-base,d,kind==='tower'?0xb99683:0xdfbe97);
    const cap=kind==='sill';
    stone.box(x,h-.16,z,w+.12,.16,d+.12,0xf3d39f);
    stone.box(x,base,z,w+.105,.15,d+.1,0x907268);
    if(!cap){
      stone.box(x,h-.56,z,w+.1,.34,d+.12,trim);
      metal.box(x,h-.54,z,w+.135,.046,d+.145,gold);
      const n=Math.max(1,Math.round(Math.max(d,w)/1.18));
      for(let j=0;j<n;j++){
        const t=(j+.5)/n-.5;
        stone.box(x+(w>d?t*w:0),h,z+(w>d?0:t*d),Math.min(w,.69),.56,Math.min(d,.79),0xe8c49a,.91);
      }
    }
    if(kind==='tower'){
      for(let i=1;i<4;i++)stone.box(x,i*1.42,z,w+.12,.14,d+.12,0xbd9779);
      for(const s of sides)hanging(x,5.83,z+s*.98,1.07,3.45,trim);
      wood.turn(x,h,z,.065,.05,2.51,0x673737,7);
      metal.turn(x,h+2.51,z,.13,0,.36,gold,8);
      hanging(x+.61,h+2.32,z,1.13,1.4,trim);
    }
    if(kind==='jamb')for(const s of sides){
      const f=z+s*.83;
      metal.turn(x,2.08,f,.11,.23,.29,iron,8);
      metal.turn(x,2.35,f,.25,.22,.062,gold,8);
      luminous.turn(x,2.41,f,.19,.07,.21,light,8);
      fires.push({x,y:2.4,z:f,k:.83});
    }
    if(kind==='lintel')for(const s of sides){
      stone.box(x,3.25,z,3.28,.36,1.45,trim);
      metal.box(x,3.28,z,3.28,.046,1.48,gold);
      sun(metal,x,4.39,z+s*.68,.73,s);
    }
    if(kind==='curtain'){
      for(const j of [-3,0,3]){
        stone.box(x,0,j,1.04,5,.44,0xe4bc94);
        metal.box(x,4.86,j,1.14,.12,.55,gold);
      }
      for(const j of [-1.55,1.55])hanging(x-Math.sign(x)*.58,cursed?4.83:3.12,j,1.68,cursed?2.61:2.05,trim,true);
    }
  }
  return {
    update(t,m){
      for(const {b,model} of update){
        const block=m?.gates?.[b.gate][b.kind==='door'?'door':'wall'];
        if(block)model(t,block,progress(m,block));
      }
    },
    impact(z,when){for(const {model} of update)model.impact(z,when);}
  };
}
