// Only public WebP assets. Cache Storage is optional, local to this browser, not a service worker.
// No network requests are issued for these synthetic cache keys.
const CACHE_NAME='urc-public-webp-v1';
const MAX_ITEMS=48,MAX_AGE=7*24*60*60*1000;
const validVersion=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(v);
export const validImageHash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export function validWebP(v,maxBytes=1000000){
 if(typeof v!=='string'||v.length<16||v.length>4*Math.ceil(maxBytes/3)||v.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(v))return false;
 try{const bytes=v.length/4*3-(v.endsWith('==')?2:v.endsWith('=')?1:0);const h=atob(v.slice(0,16));return bytes<=maxBytes&&h.slice(0,4)==='RIFF'&&h.slice(8,12)==='WEBP';}catch{return false;}
}
export function imageCacheContext(db){
 const c=globalThis.URC_FIREBASE_CONFIG,g=db?.restoreGeneration;
 if(!c?.projectId||!c?.appId||!Number.isSafeInteger(g)||g<0)return null;
 let reload=true;try{reload=globalThis.performance?.getEntriesByType('navigation')?.[0]?.type==='reload';}catch{}
 return {scope:[c.projectId,c.appId,g],reuse:!reload};
}
export function createPublicImageCache({open=()=>globalThis.caches.open(CACHE_NAME),origin=()=>globalThis.location.origin,clock=Date.now}={}){
 let writes=Promise.resolve();
 function key(ctx,parts){
  if(!ctx?.scope||!Array.isArray(parts))return null;
  try{return new URL('/.urc-image-cache/v1/'+encodeURIComponent(JSON.stringify([...ctx.scope,...parts])),origin()).href;}catch{return null;}
 }
 async function read(ctx,parts,max){
  const k=key(ctx,parts);if(!k||!ctx.reuse)return null;
  try{
   const c=await open(),r=await c.match(k);if(!r)return null;
   const stored=Number(r.headers.get('x-urc-at')),age=clock()-stored,version=r.headers.get('x-urc-version');
   if(!stored||!Number.isFinite(age)||age<0||age>=MAX_AGE||!validVersion(version)){await c.delete(k);return null;}
   const base64=await r.text();
   if(!validWebP(base64,max)){await c.delete(k);return null;}
   return {version,base64};
  }catch{return null;}
 }
 async function forget(ctx,parts){const k=key(ctx,parts);if(k)try{await (await open()).delete(k);}catch{}}
 function remember(ctx,parts,entry,max){
  const k=key(ctx,parts);if(!k||!validVersion(entry?.version)||!validWebP(entry?.base64,max))return Promise.resolve();
  const task=async()=>{try{
   const c=await open();
   // Serialize local writes so eviction cannot affect a partially stored item.
   await c.delete(k);
   await c.put(k,new Response(entry.base64,{headers:{'Content-Type':'text/plain','x-urc-at':String(clock()),'x-urc-version':entry.version}}));
   const keys=await c.keys();
   for(const old of keys.slice(0,Math.max(0,keys.length-MAX_ITEMS)))await c.delete(old);
  }catch{/* disabled storage/quota/eviction: always fall back to the existing callable */}};
  writes=writes.then(task,task);return writes;
 }
 // Portrait/Adventure: a version from the current public dataset permits a direct cache hit.
 async function versioned({ctx,parts,version,max=1000000,fetchImage}){
  const enabled=ctx&&validVersion(version);
  const names=[...parts,version||''];
  const hit=enabled?await read(ctx,names,max):null;
  if(hit?.version===version)return hit.base64;
  const d=await fetchImage();
  if(!validWebP(d?.base64,max))throw Error('圖片格式錯誤');
  if(version&&d.version!==version)throw Error('圖片已更新，請重新整理');
  if(enabled&&d.version===version)await remember(ctx,names,d,max);
  return d.base64;
 }
 // Even for a previously public memory, ALWAYS ask the server to validate CURRENT permission.
 // No bytes are persisted or reused for a sealed memory. The server can omit the download only
 // when its permission check, public status and immutable image version all match.
 async function conditionalMemory({ctx,parts,publicNow,fetchImage,max=500000}){
  const enabled=!!ctx&&publicNow===true;
  const hit=enabled?await read(ctx,parts,max):null;
  const token=hit&&validImageHash(hit.version)?hit.version:null;
  if(!enabled&&ctx&&publicNow===false)await forget(ctx,parts);
  try{
   let d=await fetchImage(enabled?{cachePublic:true,...(token?{ifImageVersion:token}:{})}:{});
   if(d?.notModified===true){
    if(enabled&&token&&d.publicVersion===token)return hit.base64;
    // A malformed or incompatible conditional response never authorizes displaying old bytes.
    d=await fetchImage(enabled?{cachePublic:true}:{});
   }
   if(!validWebP(d?.base64,max))throw Error('照片格式錯誤');
   if(enabled&&validImageHash(d.publicVersion))await remember(ctx,parts,{version:d.publicVersion,base64:d.base64},max);
   else if(ctx)await forget(ctx,parts);
   return d.base64;
  }catch(e){if(ctx)await forget(ctx,parts);throw e;}
 }
 return {versioned,conditionalMemory,read,remember,forget};
}
export const publicImages=createPublicImageCache();
