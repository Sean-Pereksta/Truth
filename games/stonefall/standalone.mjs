// Build the same game as a single local file. No bundler or server required.
// The private-room and Game Hub clients still load only on explicit request.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {dirname,extname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const dir=dirname(fileURLToPath(import.meta.url));
const output=resolve(process.argv[2]||'Stonefall.html');
if(extname(output)!=='.html'||output.toLowerCase()===join(dir,'index.html').toLowerCase())
  throw new Error('Choose an output HTML path distinct from the source index.html');
const read=(file,encoding='utf8')=>readFileSync(join(dir,file),encoding);
const files=readdirSync(dir).sort();
const types={'.svg':'image/svg+xml','.webp':'image/webp','.ttf':'font/ttf'};
const inline=file=>'data:'+types[extname(file)]+';base64,'+read(file,'base64');
const covers=new Set();
function sheet(_,name){
  const css=read(name).replace(/url\(([\w.-]+)\)/g,(_,asset)=>{
    covers.add(asset);
    return 'url('+inline(asset)+')';
  });
  return '<style>\n'+css+'\n</style>';
}
let html=read('index.html').replace(/<link rel="preload".*?>\s*/g,'')
  .replace(/<link rel="stylesheet" href="\.\/([\w.-]+\.css)[^"]*">/g,sheet)
  .replaceAll('./crest.svg',inline('crest.svg'));
const modules={},art={};
for(const file of files){
  if(file.endsWith('.webp')&&!covers.has(file))art[file]=read(file,'base64');
  if(!file.endsWith('.js'))continue;
  // Blob URLs have no directory. Give the local graph bare specifiers, then
  // resolve those via an import map before running the original entry point.
  const source=read(file)
    .replace(/(from\s*|import\s*(?:\(\s*)?)(['"])\.\/([\w.-]+\.js)\2/g,"$1$2stonefall/$3$2")
    .replace(/new URL\(([^,\n]+),\s*import\.meta\.url\)\.href/g,'globalThis.stonefallTexture($1)');
  if(source.includes('import.meta.url'))throw new Error('Unresolved asset path in '+file);
  modules['stonefall/'+file]=source;
}

function boot(graph,pages){
  const objectUrl=(data,type)=>URL.createObjectURL(new Blob([data],{type}));
  const imports={};
  for(const [key,source] of Object.entries(graph))imports[key]=objectUrl(source,'text/javascript');
  const map=document.createElement('script');
  map.type='importmap';
  map.textContent=JSON.stringify({imports});
  document.head.appendChild(map);

  const cache=new Map();
  globalThis.stonefallTexture=name=>{
    const key=name.replace(/^\.\//,'');
    if(!cache.has(key)){
      const data=atob(pages[key]);
      const bytes=new Uint8Array(data.length);
      for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
      cache.set(key,objectUrl(bytes,'image/webp'));
      delete pages[key];
    }
    return cache.get(key);
  };
}

const literal=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const licenses=['THREE-LICENSE.txt','barlowcondensed-OFL.txt','cinzel-OFL.txt'].map(name=>read(name)).join('\n\n');
const script='<script type="text/plain" id="licenses">\n'+licenses+'\n</script>\n'+
  '<script>('+boot+')('+literal(modules)+','+literal(art)+')</script>';
html=html.replace(/<script type="importmap">[\s\S]*?<\/script>/,()=>script)
  .replace("import('./main.js')","import('stonefall/main.js')");
writeFileSync(output,html);
console.log('Built '+output+' ('+Math.round(Buffer.byteLength(html)/1024)+' KiB)');
