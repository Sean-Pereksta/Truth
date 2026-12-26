import * as T from './three.module.js';

// One tiny indexed model per district. The instance matrices never change;
// the shader gets a phase from the anchor point so both split views agree.
export function districtLife(root,id,random,low){
  const leaves=id==='greenwood'||id==='gardens';
  const lunar=id==='oracle', lanterns=id==='bazaar', frost=id==='frost';
  const forge=id==='forge', gulls=id==='harbor';
  const points=[],colors=[],indices=[];
  const color=new T.Color();
  function triangle(a,b,c,tint){
    const i=points.length/3;
    points.push(...a,...b,...c);
    color.set(tint);
    for(let j=0;j<3;j++)colors.push(color.r,color.g,color.b);
    indices.push(i,i+1,i+2);
  }
  let count,pose,animation,name;
  if(leaves||frost){
    const petals=id==='gardens';
    name=petals?'Blossom shower':frost?'Windblown ice':'Falling leaves';
    count=petals?240:340;
    const tip=frost?0xe6faff:petals?0xffcacf:0xe7b445;
    const base=frost?0x84bbde:petals?0xe46376:0x759342;
    const a=[-.072,0,0],b=[.115,0,0];
    triangle(a,b,[0,.025,.046],tip);
    triangle(a,[0,.025,-.046],b,base);
    pose=()=>[(random()-.5)*62,random()*12,(random()-.5)*62];
    animation=`
      float spin=t*2.7+seed;
      transformed.yz=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*position.yz;
      float height=mod(anchor.y-t*(.8+.26*sin(seed)),12.);
      transformed*=smoothstep(.0,.6,height)*(1.-smoothstep(11.,12.,height));
      transformed.y+=height-anchor.y;
      transformed.x+=mod(anchor.x+32.+t*${frost?'4.8':'1.1'},64.)-32.-anchor.x;
      transformed.xz+=vec2(.42*sin(spin*.7),1.28*cos(spin*.38));
    `;
  }else if(lanterns||lunar){
    name=lunar?'Moonstones':'Festival lanterns';
    count=lunar?24:52;
    const side=(i,y,r)=>[r*Math.sin(i*Math.PI/3),y,r*Math.cos(i*Math.PI/3)];
    for(let i=0;i<6;i++){
      const r=lunar?.54:.36,a=side(i,0,r),b=side(i+1,0,r);
      if(lunar){
        triangle(a,b,[0,1.26,0],i%2?0x83deff:0xe5f9ff);
        triangle(a,[0,-.91,0],b,i%2?0x713ecc:0x409dce);
      }else{
        const c=side(i,.67,.29),d=side(i+1,.67,.29);
        triangle(a,b,c,0xff9831);
        triangle(b,d,c,0xffc564);
        triangle(a,[0,-.25,0],b,0xffda79);
        triangle(c,d,[0,.79,0],0xb54924);
      }
    }
    pose=i=>{
      const a=i*2.4,r=lunar?24:32+random()*8;
      return [Math.cos(a)*r,10+random()*(lunar?3:14),Math.sin(a)*r];
    };
    animation=lunar?`
      float a=t*.114;
      transformed.xz+=mat2(cos(a),sin(a),-sin(a),cos(a))*anchor.xz-anchor.xz;
      transformed.y+=sin(seed+t*1.31)*.87;
      transformed.xz*=.8+.19*sin(seed+t*1.31);
    `:`
      float height=mod(anchor.y-10.+t*.73,14.);
      transformed*=smoothstep(0.,1.,height)*(1.-smoothstep(13.,14.,height));
      transformed.y+=height+10.-anchor.y;
      transformed.x+=1.87*sin(seed+t*.39);
      transformed.z+=.68*cos(seed+t*.83);
    `;
  }else if(forge){
    name='Kiln sparks';
    count=224;
    triangle([-.029,0,0],[.029,0,0],[0,.22,0],0xffd767);
    triangle([0,0,-.03],[0,0,.03],[0,.22,0],0xff862c);
    pose=i=>[(i%2?1:-1)*(9+random()-.5),random()*3,(i%4<2?1:-1)*31];
    animation=`
      float u=fract(anchor.y+.71*t);
      transformed*=1.-u;
      transformed.y+=3.*u-anchor.y;
      transformed.z-=sign(anchor.z)*u*(.53+sin(seed));
      transformed.x+=u*cos(seed+t*2.);
    `;
  }else{
    name=gulls?'Harbor gulls':'Swifts';
    count=gulls?27:16;
    const back=gulls?0xd7deeb:0x473841;
    for(const s of [-1,1]){
      const joint=[s*.35,.07,0],tip=[s*.67,.04,.12];
      triangle([0,.01,-.16],joint,[0,.02,.17],back);
      triangle([0,.02,.17],joint,tip,0x383744);
      triangle([0,0,-.24],[s*.062,0,.18],[0,.105,0],gulls?0xffffff:0x433c47);
    }
    pose=()=>[gulls?25+random()*7:32+random()*9,10+random()*6,(random()-.5)*29];
    animation=`
      float a=t*.14;
      float flap=sin(t*6.7+seed)*smoothstep(-.7,.6,sin(t*1.43+seed));
      transformed.y+=abs(position.x)*flap*.61+sin(t*.92+seed);
      transformed.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*(anchor.xz+position.xz)-anchor.xz;
    `;
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  const clock={value:0};
  material.customProgramCacheKey=()=>name;
  material.onBeforeCompile=shader=>{
    shader.uniforms.lifeTime=clock;
    shader.vertexShader='uniform float lifeTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      vec3 anchor=instanceMatrix[3].xyz;
      float t=lifeTime,seed=dot(anchor,vec3(3.61,21.2,4.7));
      ${animation}
    `);
  };
  if(low)count=Math.ceil(count*.4);
  const mesh=new T.InstancedMesh(geometry,material,count);
  const matrix=new T.Matrix4();
  for(let i=0;i<count;i++)mesh.setMatrixAt(i,matrix.makeTranslation(...pose(i)));
  mesh.name=name;
  mesh.frustumCulled=false;
  root.add(mesh);
  return (time,pressure,enabled)=>{
    mesh.visible=enabled&&pressure<2;
    mesh.count=pressure?Math.ceil(count*.4):count;
    clock.value=time;
  };
}
