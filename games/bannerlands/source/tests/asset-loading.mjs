import assert from 'node:assert/strict';
import {queueArtwork,artworkTimings,loadSpriteBitmap} from '../../asset-loader.js';
let current=0,peak=0,decoding=0,peakDecodes=0;
const attempts=new Map();
class ImageStub{
 async decode(){
  decoding++;peakDecodes=Math.max(peakDecodes,decoding);
  await new Promise(resolve=>setTimeout(resolve,8));decoding--;
 }
 set src(value){
  const attempt=(attempts.get(value)||0)+1;attempts.set(value,attempt);current++;peak=Math.max(peak,current);
  setTimeout(()=>{current--;if(value==='retry'&&attempt===1)this.onerror(new Error('Temporary network failure'));else this.onload();},5);
 }
}
const loaded=Array.from({length:24},(_,i)=>new Promise((resolve,reject)=>{const image=new ImageStub();image.onload=resolve;image.onerror=reject;queueArtwork(image,i===7?'retry':'image-'+i);}));
await Promise.all(loaded);
assert.ok(peak<=8,'Concurrent artwork requests stay bounded for several guests sharing a tunnel.');assert.equal(attempts.get('retry'),2);assert.equal(current,0);
assert.equal(peakDecodes,2);assert.equal(artworkTimings().loaded,24);assert.ok(artworkTimings().decodeMs>0);
// Sprite downloads and ordinary images share the same slots. Both decode
// failures and unavailable fetch responses must release the slot for retry.
const {fetch,createImageBitmap}=globalThis,recovered=[];
try{
  globalThis.fetch=async url=>{
    current++;peak=Math.max(peak,current);
    await new Promise(resolve=>setTimeout(resolve,5));current--;
    return {ok:url!=='broken',blob:async()=>url};
  };
  globalThis.createImageBitmap=async url=>{
    decoding++;peakDecodes=Math.max(peakDecodes,decoding);
    await new Promise(resolve=>setTimeout(resolve,10));decoding--;
    if(url==='unsupported')throw Error('Unsupported WebP');
    return {url};
  };
  const loadImage=source=>new Promise((resolve,reject)=>{
    recovered.push(source);
    const img=new ImageStub();img.onload=()=>resolve({url:source});img.onerror=reject;
    queueArtwork(img,source);
  });
  const jobs=Array.from({length:24},(_,i)=>{
    if(i%4===0)return loadImage('plain-'+i);
    const key=i===9?'broken':i===21?'unsupported':'sheet-'+i;
    return loadSpriteBitmap(key,loadImage);
  });
  const result=await Promise.all(jobs);
  assert.equal(result[9].url,'broken');assert.equal(result[21].url,'unsupported');
  assert.equal(result[23].url,'sheet-23');
  assert.deepEqual(recovered.filter(s=>!s.startsWith('plain-')).sort(),['broken','unsupported']);
  assert.equal(artworkTimings().loaded,48);
  assert.equal(current,0);assert.equal(decoding,0);
  assert.ok(peak<=8);assert.equal(peakDecodes,2);
  globalThis.createImageBitmap=undefined;
  assert.equal((await loadSpriteBitmap('no-bitmaps',loadImage)).url,'no-bitmaps');
  assert.equal(artworkTimings().loaded,49);
}finally{
  globalThis.fetch=fetch;globalThis.createImageBitmap=createImageBitmap;
}
console.log('PASS image and sprite requests share bounded downloads and decodes, retry failures and support older browsers.');
