import {ASSET_VERSION} from './multiplayer/protocol.js';

const requests=[];
const decodes=[];
let activeRequests=0;
let activeDecodes=0;
const timings={loaded:0,requestMs:0,decodeMs:0};
const localArtworkSession=Date.now().toString(36);
let lastFailure=null;

export function artworkTimings(){return {...timings};}
export function lastArtworkFailure(){return lastFailure;}

function requestSource(source){
  const page=globalThis.location;
  // A previously installed worker may still serve crops from the old layout
  // on first launch. Keep local filesystem paths and embedded data URLs intact.
  if(page&&/^assets\/((levies|turns)\/.+|directions\/(hero-[a-z]+|dragon)|dragon\/(dragon-icon|dragon-detail-[0-3]|fire-breath)|world\/(cities|impacts)|portraits\/(regiments|train-crew))\.webp$/.test(source))source+='?v='+ASSET_VERSION;
  const worker=globalThis.navigator?.serviceWorker?.controller;
  if(!globalThis.bannerlandsHost||!page||worker?.scriptURL!==new URL('./sw.js',page.href).href)return source;
  const url=new URL(source,page.href);
  if(url.origin!==page.origin||!url.pathname.startsWith('/assets/'))return source;
  // An unregistered worker still controls the current page. Give that worker
  // a fresh asset URL until the next load can use the pack without a cache.
  url.searchParams.set('local-pack',localArtworkSession);
  return url.href;
}

function failureFor(source,error){
  const name=source.startsWith('data:')?'embedded artwork':source.split(/[?#]/,1)[0].slice(0,160);
  return {source:name,reason:String(error?.message||'The image request failed.').slice(0,160)};
}

function drain(){
  while(activeDecodes<2&&decodes.length){
    activeDecodes++;
    decodes.shift()();
  }
  // Keep backpressure on downloads while decoded frames are being prepared.
  while(activeRequests+activeDecodes+decodes.length<8&&requests.length){
    activeRequests++;
    requests.shift()();
  }
}

// An Image decoded for display can still synchronously decode again when
// copied to a bitmap for CPU reads. Give the browser the compressed bytes
// directly, using the same request and decode slots as the rest of the art.
export function loadSpriteBitmap(source,loadImage){
  if(!globalThis.createImageBitmap||!globalThis.fetch||!globalThis.AbortController||
    (globalThis.location?.protocol==='file:'&&!source.startsWith('data:')))return loadImage(source);
  return new Promise((resolve,reject)=>{
    requests.push(async()=>{
      const start=performance.now(),controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),30000);
      try{
        const response=await fetch(requestSource(source),{signal:controller.signal});
        if(!response.ok)throw Error('Unable to fetch troop sheet.');
        const bytes=await response.blob();
        decodes.push(async()=>{
          const tick=performance.now();
          try{
            const bitmap=await globalThis.createImageBitmap(bytes);
            timings.loaded++;
            resolve(bitmap);
          }catch(error){reject(error);}
          finally{
            timings.decodeMs+=performance.now()-tick;
            activeDecodes--;drain();
          }
        });
      }catch(error){reject(error);}
      finally{
        clearTimeout(timer);timings.requestMs+=performance.now()-start;
        activeRequests--;drain();
      }
    });
    drain();
  }).catch(()=>loadImage(source));
}

export function queueArtwork(image,source){
  const loaded=image.onload,failed=image.onerror;
  let attempts=0;
  function finish(callback,event){
    image.onload=loaded;
    image.onerror=failed;
    try{callback?.call(image,event);}finally{drain();}
  }
  function retry(error){
    if(attempts>=3){
      lastFailure=failureFor(source,error);
      finish(failed,error);
      return;
    }
    setTimeout(()=>{requests.push(request);drain();},attempts*500);
    drain();
  }
  function request(){
    attempts++;
    const start=performance.now();
    let pending=true;
    const timer=setTimeout(()=>onError(new Error('Artwork request timed out.')),30000);
    function endRequest(){
      if(!pending)return false;
      pending=false;
      clearTimeout(timer);
      image.onload=null;
      image.onerror=null;
      activeRequests--;
      timings.requestMs+=performance.now()-start;
      return true;
    }
    function onError(error){
      if(endRequest())retry(error);
    }
    image.onerror=onError;
    image.onload=event=>{
      if(!endRequest())return;
      decodes.push(async()=>{
        const startDecode=performance.now();
        let error;
        try{await image.decode?.();}catch(reason){error=reason;}
        timings.decodeMs+=performance.now()-startDecode;
        activeDecodes--;
        if(error){retry(error);return;}
        timings.loaded++;
        finish(loaded,event);
      });
      drain();
    };
    try{image.src=requestSource(source);}catch(error){onError(error);}
  }
  requests.push(request);
  drain();
}
