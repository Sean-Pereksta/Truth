// node build.mjs [--sync-magic path/to/Magic/game/hearthmouse] [--check]
// No packages, network requests or build-time Three.js dependency.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { giantDesigns, buildGiantGeometry } from './hearthmouse-giant-models.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const check = process.argv.includes('--check');
function output(file, bytes) {
  if (check) {
    assert(readFileSync(file).equals(bytes), 'Stale asset ' + file);
  } else {
    mkdirSync(dirname(file), {recursive:true});
    writeFileSync(file,bytes);
  }
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function validate(id, {positions, normals, colors, indices}) {
  const n = positions.length / 3;
  assert(n > 0 && n <= 65535 && colors.length === 3*n && normals.length === 3*n, id);
  assert(indices.length % 3 === 0 && indices.length <= 9000, id);
  assert(colors.every(x => x >= 0 && x <= 1),id);
  const min = [Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i++) {
    min[i%3]=Math.min(min[i%3],positions[i]);
    max[i%3]=Math.max(max[i%3],positions[i]);
  }
  assert.deepEqual(min,[-0.5,0,-0.5],id);
  assert.deepEqual(max,[0.5,1,0.5],id);
  for(let i=0;i<indices.length;i+=3) {
    const a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3;
    const diff = p => [0,1,2].map(k=>positions[p+k]-positions[a+k]);
    const [x,y,z]=diff(b), [u,v,w]=diff(c);
    const nx=y*w-z*v, ny=z*u-x*w, nz=x*v-y*u;
    const length=Math.hypot(nx,ny,nz);
    assert(length>0,id+': degenerate triangle');
    for(const j of [a,b,c]) {
      const ratio = (nx*normals[j]+ny*normals[j+1]+nz*normals[j+2])/length;
      assert(Math.abs(ratio-1)<1e-4,id+': winding or normal');
    }
  }
}

// One GLB per model for use outside of the game (e.g. in level editors).
// Position and normal are floats, colors use normalized 16-bit linear values.
function glb(name, {positions,normals,colors,indices}) {
  const arrays = [positions,normals,Uint16Array.from(colors,c=>Math.round(65535*c)),indices];
  const chunks = [];
  let length = 0;
  const bufferViews = arrays.map((array,i) => {
    const bytes = Buffer.alloc(Math.ceil(array.byteLength/4)*4);
    const size = array.BYTES_PER_ELEMENT;
    for(let j=0;j<array.length;j++) {
      if(size===4) bytes.writeFloatLE(array[j],size*j);
      else bytes.writeUInt16LE(array[j],size*j);
    }
    const view = {buffer:0,byteOffset:length,byteLength:array.byteLength,target:i===3?34963:34962};
    chunks.push(bytes);
    length+=bytes.length;
    return view;
  });
  const accessors = arrays.map((array,i)=>({
    bufferView:i, componentType:i>=2?5123:5126, count:i===3?array.length:array.length/3, type:i===3?'SCALAR':'VEC3',
    ...(i===0?{min:[-0.5,0,-0.5],max:[0.5,1,0.5]}:{}),
    ...(i===2?{normalized:true}:{}),
  }));
  const descriptor = {
    asset:{version:'2.0',generator:'Hearthmouse / A House of Giants'},
    scene:0,scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],
    meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0}]}],
    materials:[{name:'Hand painted',pbrMetallicRoughness:{metallicFactor:0.015,roughnessFactor:0.84}}],
    accessors,bufferViews,buffers:[{byteLength:length}],
  };
  const json=Buffer.from(JSON.stringify(descriptor));
  const padded=Buffer.alloc(Math.ceil(json.length/4)*4,32);
  json.copy(padded);
  const header=Buffer.alloc(20);
  header.write('glTF');
  header.writeUInt32LE(2,4);
  header.writeUInt32LE(length+padded.length+28,8);
  header.writeUInt32LE(padded.length,12);
  header.write('JSON',16);
  const binary=Buffer.alloc(8);
  binary.writeUInt32LE(length);
  binary.write('BIN\0',4);
  return Buffer.concat([header,padded,binary,...chunks]);
}

const file = 'hearthmouse-giant-models.mjs';
const bytes = readFileSync(join(root,file));
// The animated parts and room-sized batches consume the engine's Three.js
// primitives. Keep them as generator source, alongside the exportable props.
const art = ['character-sculpt','furnishings','planting','house-finishes','hunter-models'].map(name => {
  const file = 'hearthmouse-' + name + '.mjs';
  return {file, data:readFileSync(join(root,file))};
});
const sync = process.argv.indexOf('--sync-magic');
if(sync!==-1) {
  const dir=process.argv[sync+1];
  assert(dir && !dir.startsWith('--'),'Pass the path to Magic/game/hearthmouse after --sync-magic');
  output(join(dir,file),bytes);
  for (const part of art) output(join(dir,part.file),part.data);
}

const manifest = {
  title: 'Hearthmouse — A House of Giants',
  version: 1,
  axes: {front:'+Z',up:'+Y',origin:'bottom center',width:1,height:1,depth:1},
  runtime: {file,sha256:hash(bytes),bytes:bytes.length},
  procedural: art.map(({file,data}) => ({file,sha256:hash(data),bytes:data.length})),
  models: {},
};
for (const [id,name] of Object.entries(giantDesigns)) {
  const geometry = buildGiantGeometry(id);
  validate(id,geometry);
  const data = glb(name,geometry);
  const folder = {nest:'nest',cache:'food',ladder:'architecture',shelf:'architecture',backyard:'outdoors',greenhouse:'outdoors',books:'props',crate:'props'}[id] ?? 'furniture';
  const file = folder + '/' + id + '.glb';
  output(join(root,file),data);
  manifest.models[id] = {name,file,triangles:geometry.indices.length/3,bytes:data.length,sha256:hash(data)};
}
output(join(root,'manifest.json'),Buffer.from(JSON.stringify(manifest,null,2)+'\n'));
console.log(check?'Verified':'Exported', Object.keys(giantDesigns).length, 'Hearthmouse meshes.');
