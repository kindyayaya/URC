'use strict';
const {createHash,randomUUID}=require('node:crypto');
const {pathOK}=require('./backup-policy');
const PROTOCOL='MA-1', MAX=6, BATCH=12, WINDOW=40000;
const ensure=(v,msg)=>{if(!v)throw Error(msg)};
const key=path=>{
 ensure(pathOK(path),'非法圖片路徑');
 return createHash('sha256').update(path).digest('hex');
};
const fixed=g=>typeof g==='string'&&/^[1-9][0-9]{0,19}$/.test(g);
function version(metadata){
 const g=metadata?.generation;
 ensure(fixed(g),'無法確認圖片 generation，已停止');
 return g;
}
// Send the decimal string in the JSON API query. No conversion through Number.
// The caller must already own a durable, pinned operation for this object.
function deletePinned(bucket,path,generation){
 key(path);ensure(fixed(generation),'缺少固定圖片版本');
 return new Promise((resolve,reject)=>bucket.request({
  method:'DELETE',timeout:10000,uri:'/o/'+encodeURIComponent(path),qs:{ifGenerationMatch:generation}
 },err=>err?reject(err):resolve()));
}
function controls({db,bucket}){
 const guards=db.collection('mediaCleanupGuards');
 const ref=path=>guards.doc(key(path));
 function checked(s,path){
  if(!s.exists)return null;
  const d=s.data();
  ensure(d.path===path&&typeof d.token==='string'&&d.token&&['active','idle'].includes(d.state)&&
   (d.generation===null||fixed(d.generation)),'媒體控制資料不一致');
  return d;
 }
 async function snapshot(paths,tx){
  const keys=[...new Set(paths)],refs=keys.map(ref);
  if(!keys.length)return [];
  const docs=tx?await tx.getAll(...refs):await db.getAll(...refs);
  return keys.map((path,i)=>{
   const d=checked(docs[i],path);
   ensure(!d||d.state==='idle','相關圖片仍在清理，請稍後重新驗證或重新建立計畫');
   return {path,token:d?.token??null};
  });
 }
 async function verify(tx,before){
  const after=await snapshot(before.map(x=>x.path),tx);
  ensure(before.every((x,i)=>x.token===after[i].token),'圖片控制已變更，請重新驗證');
 }
 async function referenced(tx,path){
  const [kind,id]=path.split('/'),photo=kind==='portraits';
  const row=(await tx.get(db.collection(photo?'portraitAssets':kind==='adventure'?'adventureRuns':'memories').doc(id))).data();
  if(row?.imagePaths?.includes(path)||row?.initial?.path===path||row?.current?.path===path)return true;
  for(const [name,field,op] of [['memories','imagePaths','array-contains'],['adventureRuns','imagePaths','array-contains'],['portraitAssets','initial.path','=='],['portraitAssets','current.path','==']]){
   if(!(await tx.get(db.collection(name).where(field,op,path).limit(1))).empty)return true;
  }
  return false;
 }
 async function acquire(path){
  const r=ref(path),token=randomUUID();
  return db.runTransaction(async tx=>{
   const d=checked(await tx.get(r),path);
   if(d?.state==='active'||await referenced(tx,path))return null;
   const now=Date.now(),op={path,state:'active',token,generation:null,attempts:0,updatedAt:now,retryAfter:now};
   tx.set(r,op);return op;
  });
 }
 // Every state transition is a compare-and-set against token and pinned version.
 async function change(op,mutate){
  const r=ref(op.path);
  return db.runTransaction(async tx=>{
   const d=checked(await tx.get(r),op.path);
   if(d?.state!=='active'||d.token!==op.token||d.generation!==op.generation)return null;
   const patch=mutate(d);if(!patch)return null;
   const next={...d,...patch,updatedAt:Date.now()};
   tx.set(r,next);return next;
  });
 }
 async function current(path){
  try{return version((await bucket().file(path).getMetadata())[0])}
  catch(e){if(Number(e.code)!==404)throw e;
   // Do not treat a missing bucket or a failed existence check as a missing object.
   const [exists]=await bucket().exists();
   ensure(exists===true,'無法確認儲存空間');return null;}
 }
 async function close(op){
  return change(op,()=>({state:'idle',retryAfter:null,error:null,attention:false}));
 }
 async function processOne(input){
  let op=input;
  try{
   op=await change(input,d=>d.attempts<MAX&&d.retryAfter<=Date.now()?{
    attempts:d.attempts+1,retryAfter:d.attempts+1===MAX?null:Date.now()+300000,attention:d.attempts+1===MAX
   }:null);
   if(!op)return;
   if(op.generation===null){
    const g=await current(op.path);
    if(g===null){
     if(await current(op.path)===null)return await close(op);
     throw Error('metadata changed');
    }
    try{op=await change(op,()=>({generation:g}))}
    catch(e){
     const pinned=checked(await ref(op.path).get(),op.path);
     if(pinned?.state!=='active'||pinned.token!==op.token||pinned.generation!==g)throw e;
     op=pinned;
    }
    if(!op)return;
   }
   const proof=checked(await ref(op.path).get(),op.path);
   if(proof?.state!=='active'||proof.token!==op.token||proof.generation!==op.generation)return;
   try{await deletePinned(bucket(),op.path,op.generation)}
   catch(e){if(![404,412].includes(Number(e.code)))throw e}
   const generation=await current(op.path);
   if(generation===op.generation||generation===null&&await current(op.path)!==null)throw Error('原物件狀態待確認');
   await close(op);
  }catch(e){
   const reason=String(e.code||e.message||'unknown').slice(0,180);
   console.error('media cleanup pending',key(input.path),reason);
   if(op)await change(op,d=>({error:reason,attention:d.attempts>=MAX})).catch(()=>{});
  }
 }
 async function cleanup(paths){
  for(const path of new Set(paths)){
   try{const op=await acquire(path);if(op)await processOne(op)}
   catch(e){console.error('media cleanup deferred',String(e.code||e.message))}
  }
 }
 async function retry(){
  const until=Date.now()+WINDOW;
  const q=await guards.where('retryAfter','>=',0).orderBy('retryAfter').limit(BATCH).get();
  for(const row of q.docs){
   if(Date.now()>=until)break;
   const d=row.data();
   try{
    ensure(row.id===key(d.path),'清理文件識別錯誤');
    if(checked(row,d.path).state==='active'&&d.retryAfter<=Date.now())await processOne(d);
   }catch(e){console.error('media retry blocked',row.id,String(e.code||e.message))}
  }
 }
 async function notice(){
  const q=await guards.where('state','==','active').limit(1).get();
  return q.empty?'':'部分圖片實體清理尚未確認。請核對後端清理紀錄，勿手動解除保護。';
 }
 return {snapshot,verify,cleanup,retry,notice};
}
module.exports={controls,key,version,PROTOCOL};
