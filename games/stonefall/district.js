import * as T from './three.module.js';
import {shop} from './zombies.js';

const sides=[-1,1], TAU=Math.PI*2;
const matte=()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
const glow=()=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});

// All static pieces join the world's shared buffers. Only moving props, water,
// weather and interactive stations need extra draw calls.
export function buildDistrict({map,root,batch,stone,bricks,wood,flags,plants,distant,
  palette,accent,hanging,palm,frieze,cypress,r,low,cursed}) {
  const {pale,sandstone,granite,blue,oxblood,brass,cedar,oak}=palette;
  const {box,turn,face}=stone;
  const {id}=map, gardens=id==='gardens', village=id==='village', harbor=id==='harbor';
  const rotors=[], liquid=batch(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    specular:0x74fff5,shininess:54,transparent:true,opacity:.84}));
  const fires=[];
  function brazier(x,y,z) {
    turn(x,y,z,.24,.17,.17,granite,8);
    turn(x,y+.17,z,.17,.12,.54,oak,8);
    turn(x,y+.71,z,.14,.34,.23,brass,8);
    turn(x,y+.94,z,.34,.33,.08,granite,8);
    fires.push({x,y:y+1,z});
  }
  function ladder({x,z,w,d,h,kind}) {
    // Roof ladders rest against the outside wall. Thin access bridges carry
    // their own ropes. Gold rung tips repeat the mantle edge colour.
    const vault=d===6 && w===8.5;
    const alongZ=vault || d>w;
    for(const s of sides) {
      if(kind==='seating' && Math.sign(z)===s) continue;
      // Keep the main doorway, objective circle and hanging banners clear.
      if(vault && Math.sign(x)!==s) continue;
      const offset=kind==='gallery' && w>=8 && d<2 ? 3*s : 0;
      const piece=(a,y,u,v,c)=>{
        const dx=alongZ?s*(w/2+.036):a+offset,dz=alongZ?a+offset:s*(d/2+.036);
        wood.box(x+dx,y,z+dz,alongZ?.11:u,v,alongZ?u:.11,c);
      };
      for(const t of sides) piece(t*.45,0,.1,h,gardens?0x447944:oak);
      for(let j=.18;j<h;j+=.32) {
        piece(0,j,.99,.083,j+.32>h?brass:gardens?0x95b679:0xe4b976);
        if(harbor && j+.32<h) piece(0,j,.043,.32,oak);
        if(gardens) piece(.54*Math.sign(Math.cos(j*10)),j,.19,.2,0x729a3b);
      }
    }
  }
  function fronds(x,y,z,size,colour=0x568343) {
    for(let i=0;i<(low?6:11);i++) {
      const u=Math.cos(i*2.4),v=Math.sin(i*2.4),len=size*(.4+.48*r());
      const p=(a,b,h)=>[x+u*a+v*b,y+h,z+v*a-u*b];
      plants.face(p(0,0,0),p(.4*len,.09,.35*len),p(len,0,.51*len),p(.4*len,-.09,.35*len),i%3?colour:0x91a647);
    }
  }
  function cornice(x,y,z,w,d,paint) {
    box(x,y,z,w,.13,d,paint);
    box(x,y+.13,z,w+.05,.06,d+.05,brass);
  }
  function glyphs(x,y,z,w,d,h) {
    for(const s of sides) {
      const n=Math.floor(w/.58);
      for(let i=0;i<n;i++) {
        const a=x+(i-(n-1)/2)*.58,b=z+s*(d/2+.012);
        const c=i%2?0x1b565b:0x9c5836;
        box(a,y+h*.3,b,.046,h*.36,.03,c);
        if(i%3===1) box(a,y+h*.45,b,.35,.05,.03,c);
        else face([a-.18,y+h*.68,b],[a,y+h*.8,b],[a+.18,y+h*.68,b],[a,y+h*.52,b],c);
      }
    }
  }
  function fan(x,h,z) {
    const mill=batch(matte());
    mill.box(0,-.06,0,5.65,.12,.14,oak);
    mill.box(0,-2.825,0,.12,5.65,.14,oak);
    for(const s of sides) {
      for(let i=0;i<6;i++) {
        const v=.68+i*.35;
        mill.box(s*.27,s*v,0,.54,.31,.09,i===1?oxblood:pale);
        mill.box(-s*v,s*.27,0,.31,.54,.09,i===1?oxblood:pale);
      }
    }
    const rotor=mill.finish(root,false);
    rotor.position.set(x,h*.61,z-Math.sign(z)*2.18);
    rotors.push(rotor);
  }
  for(const b of map.blocks) {
    const {kind,x,z,w,d,h,base}=b,paint=accent(z),dy=h-base;
    if(b.ladder) ladder(b);
    switch(kind) {
      case 'step': case 'seating': case 'buttress':
        bricks.box(x,base,z,w,dy-.08,d,0xdbbe92);
        box(x,h-.08,z,w,.08,d,kind==='seating'?pale:sandstone);
        if(kind==='seating') for(const s of sides) box(x+s*w*.37,h,z,.35,.015,d,paint);
        break;
      case 'post': case 'tower': case 'warehouse':
        wood.box(x,base,z,w,dy,d,cedar);
        for(const v of [.15,dy*.68,dy-.18]) wood.box(x,base+v,z,w+.06,.13,d+.06,oak);
        if(kind==='tower') {
          wood.box(x,h-.31,z,w+.16,.31,d+.16,oak);
          hanging(x,h-.45,z+Math.sign(z)*(d/2+.08),1.1,2.6,paint);
        }
        break;
      case 'deck': case 'planks': {
        wood.box(x,base,z,w,dy,d,kind==='deck'?0xd1a271:0xbb8453);
        for(const s of sides) {
          wood.box(x+s*(w/2-.04),base,z,.12,dy,d,oak);
          wood.box(x,base,z+s*(d/2-.04),w,dy,.12,oak);
        }
        if(kind==='deck') {
          // Raked prow and stern with brass strakes along the waterline.
          for(const s of sides) for(const k of sides) {
            const side=(v,q)=>[x+s*(w/2+.02)*(1-.76*v),q*h,z+k*(d/2+1.5*v)];
            wood.face(side(0,.04),side(0,1),side(1,1),side(1,.45),oak);
            face(side(0,.8),side(0,.86),side(1,.86),side(1,.8),brass);
          }
        }
        break;
      }
      case 'wall': case 'crypt': case 'gallery': case 'bench':
        bricks.box(x,base,z,w,dy-.16,d,pale);
        box(x,h-.16,z,w,.16,d,sandstone);
        if(kind==='gallery') cornice(x,base+.03,z,w+.015,d+.015,paint);
        if(kind==='wall') {
          frieze(x,z,w,d,h-.49,paint);
          for(const s of sides) for(const t of sides) box(x+s*(w/2-.2),.16,z+t*(d/2-.2),.39,h-.7,.39,sandstone);
        }
        if(kind==='crypt' && w>5) cornice(x,h-.42,z,w,d,paint);
        break;
      case 'tomb': case 'capstone':
        bricks.box(x,base,z,w,dy,d,kind==='capstone'?brass:0xffce83);
        if(kind==='capstone') {
          box(x,h-.21,z,w,.21,d,brass);
          box(x,h-.48,z,w+.04,.14,d+.04,blue);
        }
        if(w>1) glyphs(x,base,z,w,d,dy);
        cornice(x,h-.2,z,w,d,blue);
        break;
      case 'garden': case 'aqueduct': {
        const canal=kind==='aqueduct';
        bricks.box(x,base,z,w,dy,d,canal?0x99cfc1:0xbbcc9d);
        cornice(x,h-.28,z,w,d,blue);
        if(canal) {
          liquid.box(x,h,z,w-.3,.04,d-.3,0x45bbc9);
        } else {
          box(x,h-.09,z,w,.09,d,0x789345);
          for(const s of sides) {
            const f=x+s*(w/2-.12);
            for(let i=0;i<=d;i+=.75) fronds(f,h,z+i-d/2,.6);
            for(let i=0;i<w;i+=.3) {
              const v=x+i-w/2, l=Math.min(dy,.23+r()**2*1.65), a=z+s*(d/2+.05);
              plants.face([v,h,a],[v+.24,h,a],[v+.16,h-l,a+.04*s],null,r()>.5?0x487334:0x739440);
            }
          }
          if(h>5 && base===0) {
            const outside=x+Math.sign(x)*(w/2+.06);
            liquid.box(outside,.04,z,.12,h-.08,1.14,0x52c7e1);
            liquid.box(outside,.009,z,1.75,.02,2.3,0x48b0c8);
            for(let i=0;i<9;i++) liquid.turn(outside+r()-.5,.03,z+r()*1.5-.75,.28,.1,.12,0xdcf8ff,5);
          }
        }
        break;
      }
      case 'mill': case 'adobe':
        box(x,base,z,w,dy,d,kind==='mill'?0xf3d8af:0xca8656);
        wood.box(x,h-.25,z,w+.08,.2,d+.08,oak);
        for(const s of sides) {
          wood.box(x+s*(w/2-.08),base,z,.16,dy,d+.04,cedar);
          if(w>3) for(const t of sides) {
            const a=x+t*w*.24, f=z+s*(d/2+.036);
            box(a,1.16,f,.76,.85,.07,0x443431);
            for(let i=-1;i<=1;i++) wood.box(a+i*.24,1.16,f+s*.04,.07,.85,.08,oak);
          }
        }
        if(kind==='mill') fan(x,h,z);
        break;
      case 'farm':
        box(x,base,z,w,dy,d,0x77553c);
        for(let i=0;i<6;i++) {
          liquid.box(x+i-w/2+.15,h,z,.18,.014,d,0x40a8a0);
          for(let j=0;j<10;j++) fronds(x+i-w/2+.55,h,z+j*.5-d/2+.2,.73,0x9cb13b);
        }
        break;
      case 'fence':
        for(const v of [.13,.58]) wood.box(x,v,z,w,.21,d,cedar);
        for(let i=.25;i<Math.max(w,d);i+=1.2)
          wood.box(w>d?x+i-w/2:x,0,d>w?z+i-d/2:z,.22,h,.22,oak);
        break;
      case 'hay':
        box(x,base,z,w,dy,d,0xe3ae5a);
        for(const s of sides) box(x+s*w*.32,base,z,.11,dy+.015,d+.02,0x876336);
        break;
    }
  }
  for(const s of sides) {
    // Gate jambs, recessed vault lights and a distinct silhouette on each horizon.
    for(const t of sides) {
      brazier(s*10.88,1.34,s*5.5+t*2.54);
      brazier(s*18.76,1.13,s*5.5+t*1.5);
      hanging(s*10.88,2.56,s*5.5+t*2.54,.78,.38,accent(s),true);
      brazier(t*6,3,s*24);
    }
    if(id==='valley') {
      for(let j=0;j<13;j++) {
        const w=31-j*2.2;
        distant.box(0,j*1.47,s*43,w,1.5,w,j===12?brass:0xefbc71,.96);
      }
      for(const x of [-14,14]) palm(x,29*s,9.5);
    } else if(id==='colosseum') {
      for(let i=-11;i<11;i++) {
        const a=i*TAU/44, x=37*Math.sin(a)*s, z=37*Math.cos(a)*s;
        for(let j=0;j<3;j++) {
          distant.box(x,j*4,z,2.4,4,2.4,pale);
          distant.box(x,j*4+3.4,z,5.9,.63,5.9,sandstone);
          if(j===2) hanging(x,11.4,z-1.38,1.55,3.2,accent(z));
        }
      }
    } else if(village) {
      for(let i=0;i<17;i++) cypress((i-8)*3,s*(28+r()*4),6+r()*8);
    } else if(gardens) {
      for(let i=0;i<4;i++) {
        distant.box(0,i*3,34*s,38-i*6,3,15-i*2,0xf8c878);
        distant.box(0,i*3+2.7,34*s,39-i*6,.31,16-i*2,0x659965);
      }
      for(let i=-4;i<=4;i++) palm(i*4,26*s,8+r()*6);
    }
    if(cursed) for(let i=0;i<8;i++) fires.push({x:s*(25+r()*6),y:4+r()*2,z:r()*38-19});
  }
  const streams=liquid.finish(root,false);
  if(streams) {
    const time={value:0};
    streams.material.onBeforeCompile=shader=>{
      shader.uniforms.uTime=time;
      shader.fragmentShader='uniform float uTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float caustic = sin(gl_FragCoord.y*.27 + uTime*4.) * sin(gl_FragCoord.x*.12 + uTime);
        diffuseColor.rgb *= 1. + .24 * caustic;
      `);
    };
    streams.userData.time=time;
  }
  const flame=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending}),fires.length*2);
  const unit=new T.Object3D(), tint=new T.Color();
  for(let i=0;i<flame.count;i++) flame.setColorAt(i,tint.set(i%2?0xffef9c:cursed?0x308fff:0xfe651c));
  flame.frustumCulled=false;
  root.add(flame);
  return t=>{
    if(streams) streams.userData.time.value=t;
    for(const rotor of rotors) rotor.rotation.z=t*.72;
    for(let i=0;i<flame.count;i++) {
      const {x,y,z}=fires[i>>1], k=Math.abs(x)>24?4:1, a=t*11+i*7;
      unit.position.set(x+.06*Math.sin(a),y+k*.22,z);
      unit.scale.setScalar((i%2?.115:.206)*k);
      unit.scale.y*=1.8+.38*Math.sin(a*1.65);
      unit.rotation.z=.13+.16*Math.cos(a);
      unit.updateMatrix();
      flame.setMatrixAt(i,unit.matrix);
    }
    flame.instanceMatrix.needsUpdate=true;
  };
}

export function stationModels(root,map,batch) {
  const gilt=0xffb44b, timber=0x663828, dark=0x203445, jade=0x50d3a5;
  const stations=map.stations.map((s,i)=>{
    const {type,x,z}=s;
    const wall=map.blocks.find(b=>b.station===i);
    const body=batch(matte());
    const {box,turn}=body;
    const gold=type==='district'?0xd67d41:gilt;
    if(wall) {
      if(type==='barricade') {
        for(const k of sides) box(k*1.3,0,0,.24,1.65,.4,dark);
        for(let j=0;j<5;j++) box(0,.32*j,0,3.8,.26,.27,j%2?0xba8153:timber);
      } else {
        for(let j=0;j<14;j++) box(0,0,(j-6.5)*.285,.37,2.7,.273,timber);
        for(const k of sides) {
          box(0,1.08+k*.76,0,.49,.16,4,gold);
          for(let j=0;j<3;j++) box(0,0,k*(.09+j*.88),.48,2.7,.13,dark);
          box(0,1.06,k*.19,.56,.34,.18,gold);
        }
      }
    } else if(type==='chest') {
      box(0,.06,0,1.24,.66,.78,timber);
      box(0,.74,0,1.26,.23,.79,gilt,.86);
      for(const k of [-1,0,1]) box(k*.48,.05,0,.1,.79,.82,k?gilt:dark);
      for(const k of sides) box(0,.49,k*.43,.22,.31,.07,gilt);
    } else if(type==='fountain') {
      turn(0,0,0,.86,.7,.25,dark,14);
      turn(0,.25,0,.5,.8,.36,gilt,14);
      turn(0,.61,0,.71,.71,.04,jade,14);
      turn(0,.65,0,.11,.05,.55,0x74deff,10);
    } else {
      turn(0,.06,0,.65,.48,.25,gilt);
      turn(0,.31,0,.46,.36,.47,dark);
      turn(0,.78,0,.39,.51,.17,gilt);
      const c=type==='revive'?jade:type==='upgrade'?0xff8840:0x72b8fd;
      if(type==='revive') {
        box(0,1,0,.19,.7,.16,c);
        box(0,1.26,0,.69,.19,.16,c);
      } else {
        turn(0,1.02,0,.01,.28,.34,c,5);
        turn(0,1.36,0,.28,0,.36,c,5);
      }
    }
    const model=body.finish(root,true);
    model.position.set(wall?.x??x,0,wall?.z??z);
    const aura=batch(glow());
    const col=type==='fountain'||type==='revive'?jade:type==='blessing'?0x71c6ff:gilt;
    aura.turn(0,0,0,.009,.13,.21,col,4);
    aura.turn(0,.21,0,.13,0,.21,col,4);
    const beacon=aura.finish(root,false);
    beacon.position.set(x,1.85,z);
    const [title,cost]=shop[type];
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=82;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='rgba(7,18,25,.92)';ctx.fillRect(0,0,512,82);
    ctx.fillStyle='#eac582';ctx.fillRect(0,0,512,4);
    ctx.font='bold 32px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(title+'  /  '+cost,256,44,482);
    const labelMap=new T.CanvasTexture(canvas);
    labelMap.colorSpace=T.SRGBColorSpace;
    const label=new T.Sprite(new T.SpriteMaterial({map:labelMap,depthWrite:false}));
    label.position.set(x,type==='chest'?1.85:2.48,z);
    label.scale.set(2.45,.39,1);
    // Clamp billboard size separately for each camera, especially in narrow splits.
    label.onBeforeRender=(_renderer,_scene,camera)=>{
      const d=camera.position.distanceTo(label.position);
      const size=Math.min(1,d*.14);
      label.scale.set(2.45*size,.39*size,1);
      label.updateMatrixWorld(true);
    };
    root.add(label);
    return {model,beacon,wall,type,label};
  });
  return (t,state)=>{
    for(let i=0;i<stations.length;i++) {
      const {model,beacon,wall,type,label}=stations[i];
      const open=state?state.open.includes(i):type==='barricade';
      model.visible=wall?!open:type!=='chest'||i===(state?.chest??3);
      beacon.visible=type==='barricade'?open:model.visible;
      label.visible=!!state && beacon.visible && !(type==='fountain' && open);
      beacon.rotation.y=t*2.3;
      beacon.position.y=(wall?1.8:type==='chest'?1.2:1.95)+.09*Math.sin(t*2+i);
    }
  };
}

export function skyEffects({root,r,low,key,scene,weather,cursed,port}) {
  const sand=weather==='sand', rain=weather==='rain'||weather==='storm';
  const base=key.intensity, fog=scene.fog, density=fog.density;
  const natural=fog.color.clone(), sandColor=new T.Color(cursed?0x873f26:0xd49a52);
  const count=(low?480:1300)*(rain||sand?2:1);
  const positions=Float32Array.from({length:count*3},(_,i)=>i%3===1?r()*15:r()*50-25);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  const mat=new T.PointsMaterial({color:0xffd78a,size:.04,transparent:true,opacity:.64,depthWrite:false});
  const clock={value:0}, velocity={value:new T.Vector3()};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uClock=clock;
    shader.uniforms.uWind=velocity;
    shader.vertexShader='uniform float uClock; uniform vec3 uWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      transformed+=uClock*uWind*(.9+.2*sin(position.x*17.4));
      transformed=mod(transformed+vec3(25.,0.,25.),vec3(50.,15.,50.))-vec3(25.,0.,25.);
    `);
  };
  const motes=new T.Points(geometry,mat);
  motes.frustumCulled=false;
  root.add(motes);
  return (t,m)=>{
    const state=m?.zstate, dust=sand||state?.boss==='The Fallen Pharaoh';
    const gale=cursed&&port?Math.max(0,Math.sin(t*.32)):0;
    clock.value=t;
    mat.color.set(dust?0xffc870:rain?0xbce1ff:cursed?0xff7850:0xffdb93);
    mat.size=dust?.075:rain?.043:.025;
    if(dust) velocity.value.set(4.3,-.68,.87);
    else if(rain) velocity.value.set(1.6,-10.8,.5);
    else velocity.value.set(.52,cursed?.59:-.11,.31);
    fog.color.copy(natural).lerp(sandColor,dust?.91:0);
    fog.density=density+(dust?.014:0)+gale*.012+.0015*Math.sin(.8*t);
    const flash=(rain||cursed) && Math.cos(.46*t+1)>.997 ? Math.max(0,Math.cos(33*t)) : 0;
    key.intensity=base+flash*2.7-(state?.wave>=16?.22:0);
  };
}
