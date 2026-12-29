'use strict';
const Core=require('./core'),Archive=require('./core-archive');
const B=require('./backup-policy'),MA=require('./media-control');
const {randomUUID}=require('node:crypto');
const EXPIRE=30*60*1000;
function createBackupHandler({db,bucket,Timestamp,admin,need,sharp,project}){
 const assert=(v,m,code='failed-precondition')=>need(v,m,code);
 const checked=f=>{try{return f()}catch(e){assert(false,e.message,'invalid-argument')}};
 const control=MA.controls({db,bucket});
 const safe=async f=>{try{return await f()}catch(e){assert(false,e.message)}};
 const auditRef=id=>db.collection('backupAudit').doc(id);
 const planRef=id=>db.collection('backupPlans').doc(id);
 const goodId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
 const metaRef=db.collection('siteMeta').doc('main');
 async function snapshot(tx){
  const meta=await tx.get(metaRef);assert(meta.exists,'網站尚未初始化');
  const records=[];
  for(const collection of B.COLLECTIONS){const s=await tx.get(db.collection(collection).limit(B.MAX_DOCS+1));assert(records.length+s.size<=B.MAX_DOCS,'超過 400 筆備份上限，拒絕截斷','resource-exhausted');for(const doc of s.docs)records.push({collection,id:doc.id,data:checked(()=>B.encode(doc.data(),Timestamp))});}
  records.sort((a,b)=>(a.collection+'/'+a.id)<(b.collection+'/'+b.id)?-1:1);
  const archive={format:'URC-archive-v1',project,meta:checked(()=>B.encode(meta.data(),Timestamp)),records};
  const paths=checked(()=>B.validate(archive,project));return {archive,paths,hash:B.digest(archive)};
 }
 const readSnapshot=()=>db.runTransaction(snapshot,{readOnly:true});
 async function readMedia(path){
  assert(B.pathOK(path),'不支援的圖片路徑','invalid-argument');const f=bucket().file(path);let meta,buf;
  try{[meta]=await f.getMetadata()}catch(e){if(Number(e.code)===404)return null;throw e;}
  assert(Number(meta.size)>0&&Number(meta.size)<=(path.startsWith('adventure/')?500000:1000000),'圖片超過大小上限');const generation=MA.version(meta);[buf]=await f.download();
   assert(MA.version((await f.getMetadata())[0])===generation&&buf.length===Number(meta.size),'圖片版本已變更，請重新驗證');
  assert(buf.length>0&&buf.length<=(path.startsWith('adventure/')?500000:1000000),'圖片大小錯誤');assert(buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP','圖片格式非 WebP');return {buf,size:buf.length,sha256:B.byteHash(buf)};
 }
 const entry=(type,uid,extra={})=>({type,uid,createdAt:new Date().toISOString(),...extra});
 async function eachLimit(items,fn){for(let i=0;i<items.length;i+=6)await Promise.all(items.slice(i,i+6).map(fn));}
 function projection(current,source,plan){
  let patch={};
  if(plan.changes.length||plan.metaChanged||plan.targetMedia.length){
     patch={restoreGeneration:(current.meta.restoreGeneration||0)+1,adminRevision:(current.meta.adminRevision||0)+1,adminUpdatedAt:Timestamp.now()};if(plan.metaChanged)patch.jobGroups=checked(()=>B.decode(source.meta.jobGroups,Timestamp));
     const suppress={...(current.meta.restoredTeamRituals||{})},affected=new Set(plan.changes.flatMap(r=>r.collection==='raids'?[r.id]:['collections','raidMembers'].includes(r.collection)?[r.data.raidId]:[]));
     for(const rid of affected){const r=plan.changes.find(x=>x.collection==='raids'&&x.id===rid)||current.records.find(x=>x.collection==='raids'&&x.id===rid);if(r?.data.partyEventId||r?.data.status==='cleared')suppress[rid]=r.data.partyEventId||r.data.teamClearDate||'';}
     if(Object.keys(suppress).length)patch.restoredTeamRituals=suppress;
  }
  const meta={...current.meta,...B.encode(patch,Timestamp)};
  const projected={...current,meta,records:plan.result};
  const paths=checked(()=>B.validate(projected,project));
  return {patch,paths,jsonBytes:Buffer.byteLength(B.canonical(projected))};
 }
 async function capacity({paths,jsonBytes},plan,media,mode){
  const targets=new Set(plan.targetMedia),sizes=new Map(media.map(x=>[x.path,x.size]));
  let bytes=0,unknown=0;
  await eachLimit(paths,async path=>{
   if(targets.has(path)){bytes+=sizes.get(path);return;}
   // Only retained references need metadata. Never download their content here.
   try{
    const [info]=await bucket().file(path).getMetadata(),n=Number(info.size);
    assert(Number.isInteger(n)&&n>0&&n<=(path.startsWith('adventure/')?500000:1000000),'現有圖片大小錯誤');
    bytes+=n;
   }catch(e){
    if(Number(e.code)!==404)throw e;
    assert(mode==='missing','現有圖片缺失，請先使用補充模式修復');unknown++;
   }
  });
  assert(bytes<=B.MAX_BYTES,'復原後圖片總量超過 150 MiB');
  // STORE: exact known payload + headers. Manifest/README and missing bytes are not yet known.
  const names=['manifest.json','archive.json','README.txt',...paths.map(x=>'media/'+x)];
  const minimum=bytes+jsonBytes+22+names.reduce((n,k)=>n+76+2*Buffer.byteLength(k),0);
  assert(minimum<=156*1024*1024,'復原後已知內容超過 ZIP 156 MiB');
  if(unknown)plan.warnings.push('仍有 '+unknown+' 張現場缺圖無法計算大小，僅核對已知容量。');
  return paths;
 }
 async function recentExport(){
  // Walk the existing single-field index, including older pages beyond the history panel.
  const q=db.collection('backupAudit').orderBy('createdAt','desc');
  let cursor;
  for(;;){
   const page=await (cursor?q.startAfter(cursor):q).limit(cursor?30:1).get();
   for(const doc of page.docs){
    const x=doc.data();
    if(x.type==='export'&&x.missing===0&&x.complete!==false&&
       (x.status==null||x.status==='success')&&Number.isFinite(Date.parse(x.createdAt)))return x.createdAt;
   }
   if(page.size<(cursor?30:1))return null;
   cursor=page.docs[page.docs.length-1];
  }
 }
 async function getPlan(id,uid,history=false){assert(goodId(id),'復原計畫識別碼錯誤');const s=await planRef(id).get(),p=s.data();assert(p&&p.core===Core.VERSION&&p.ownerChecked===true&&p.liteChecked===true&&p.uid===uid&&p.mediaProtocol===MA.PROTOCOL&&((history&&p.status==='committed'&&p.result)||p.status==='prepared'&&p.expiresAt.toMillis()>Date.now()),'復原計畫已失效，請重新預覽');return p;}
 return async req=>{
  assert(await admin(req),'僅授權 Google 管理者可執行','permission-denied');const d=req.data||{},uid=req.auth.uid;
  if(d.action==='snapshot'){const s=await readSnapshot();return s;}
  if(d.action==='readMedia'){const m=await readMedia(d.path);return m?{size:m.size,sha256:m.sha256,base64:m.buf.toString('base64')}:{missing:true};}
  if(d.action==='inspectMedia'){const m=await readMedia(d.path);return m?{size:m.size,sha256:m.sha256}:{missing:true};}
  if(d.action==='latestExport')return {createdAt:await recentExport(),notice:await control.notice()};
  if(d.action==='history'){const q=await db.collection('backupAudit').orderBy('createdAt','desc').limit(30).get();return {entries:q.docs.map(s=>{const x=s.data();return {id:s.id,type:x.type,createdAt:x.createdAt,records:x.records??null,media:x.media??null,missing:x.missing??0,mode:x.mode??null,added:x.added??null,overwritten:x.overwritten??null};})};}
  if(d.action==='finishExport'){
   const s=await readSnapshot();assert(s.hash===d.hash,'備份期間資料已異動，請重新建立備份','aborted');if(!d.safety&&s.archive.meta.coreContractVersion)checked(()=>Archive.verify(s.archive));const items=d.media,missing=d.missing||[];
   assert(Array.isArray(items)&&Array.isArray(missing)&&new Set(missing).size===missing.length&&missing.every(p=>s.paths.includes(p)),'備份圖片清單錯誤');
   const expected=new Set(s.paths),seen=new Set(missing);let bytes=0;
   for(const x of items){assert(x&&expected.has(x.path)&&!seen.has(x.path)&&Number.isInteger(x.size)&&x.size>0&&x.size<=(x.path.startsWith('adventure/')?500000:1000000)&&/^[a-f0-9]{64}$/.test(x.sha256),'備份圖片清單錯誤');seen.add(x.path);bytes+=x.size;}
   assert(seen.size===expected.size&&bytes<=B.MAX_BYTES,'備份圖片清單不完整或超過 150 MiB');assert(!missing.length||d.safety===true,'正式備份不能缺少圖片');
   // Check the current bytes independently. For a safety backup only, record already-missing files explicitly.
   await eachLimit(items,async x=>{const m=await readMedia(x.path);assert(m&&m.size===x.size&&m.sha256===x.sha256,'圖片已異動，請重新建立備份：'+x.path);});
   await eachLimit(missing,async p=>assert(!(await readMedia(p)),'圖片已恢復，請重新建立備份'));
   assert((await readSnapshot()).hash===s.hash,'備份期間資料已異動，請重新建立備份','aborted');
   const id=randomUUID();const audit=entry(d.safety?'safetyExport':'export',uid,{archiveHash:s.hash,records:s.archive.records.length,media:items.length,missing:missing.length,complete:missing.length===0});await auditRef(id).create(audit);return {id,createdAt:audit.createdAt};
  }
  if(d.action==='preview'||d.action==='prepare'){
   const source=d.archive;checked(()=>B.validate(source,project));if(source.meta.coreContractVersion)checked(()=>Archive.verify(source));const media=checked(()=>B.mediaManifest(source,d.media));const s=await readSnapshot();const mode=d.mode||'check';const p=checked(()=>B.plan(s.archive,source,mode));
   let limits;
   if(mode!=='check'){
    const {paths,jsonBytes}=projection(s.archive,source,p);
    limits={paths,jsonBytes};
    await capacity(limits,p,media,mode);
   }
   if(d.action==='preview')return {currentHash:s.hash,sourceHash:B.digest(source),summary:p.summary,details:p.details,targetMedia:p.targetMedia,metaChanged:p.metaChanged,warnings:p.warnings};
   assert(['missing','overlay'].includes(mode)&&d.confirm===true,'請確認復原範圍');assert(d.currentHash===s.hash,'預覽後正式資料已異動，請重新預覽','aborted');assert(goodId(d.safetyId),'缺少復原前備份');const safety=(await auditRef(d.safetyId).get()).data();assert(safety?.type==='safetyExport'&&safety.uid===uid&&safety.archiveHash===s.hash&&Date.now()-Date.parse(safety.createdAt)<EXPIRE,'請重新建立並下載復原前備份');
   if(mode==='overlay')assert(safety.missing===0&&safety.complete===true,'安全備份不完整，禁止覆蓋，請重新建立完整安全備份');
   await safe(()=>control.snapshot(limits.paths));
   const id=randomUUID(),target=media.filter(x=>p.targetMedia.includes(x.path));const batch=db.batch();batch.create(planRef(id),{uid,limits,mediaProtocol:MA.PROTOCOL,core:Core.VERSION,ownerChecked:true,liteChecked:true,status:'prepared',expiresAt:Timestamp.fromMillis(Date.now()+EXPIRE),sourceHash:B.digest(source),currentHash:s.hash,mediaHash:B.digest(media),mode,target,safetyId:d.safetyId});batch.create(auditRef(id),entry('restorePending',uid,{mode,records:p.changes.length,media:target.length,safetyId:d.safetyId}));await batch.commit();return {id,target};
  }
  if(d.action==='stage'){
   const p=await getPlan(d.id,uid),item=p.target.find(x=>x.path===d.path);assert(item,'圖片不在已確認的復原計畫','invalid-argument');
   const snap=await readSnapshot();assert(snap.archive.meta.coreContractVersion===Core.VERSION&&snap.hash===p.currentHash,'資料已更新，停止補圖');const ticket=await safe(()=>control.snapshot([item.path]));
   const revalidate=()=>safe(()=>db.runTransaction(tx=>control.verify(tx,ticket),{readOnly:true}));
   const old=await readMedia(item.path);if(old){assert(old.sha256===item.sha256&&old.size===item.size,'同一路徑已有不同圖片，停止復原');await revalidate();return {status:'identical'};}
   assert(typeof d.base64==='string'&&d.base64.length<=1333340&&/^[A-Za-z0-9+/]+={0,2}$/.test(d.base64),'圖片編碼錯誤','invalid-argument');const b=Buffer.from(d.base64,'base64');assert(b.length===item.size&&B.byteHash(b)===item.sha256,'圖片校驗失敗');
   const small=item.path.startsWith('capsule/')||item.path.startsWith('adventure/');const limit=small?1920:2560;assert(small?b.length<=500000:b.length<=1000000,'圖片大小超過原始限制');
   const m=await sharp(b,{limitInputPixels:limit*limit}).metadata();assert(m.format==='webp'&&m.width>0&&m.height>0&&m.width<=limit&&m.height<=limit&&(m.pages||1)===1,'圖片格式或尺寸錯誤');
   try{await bucket().file(item.path).save(b,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:'image/webp',cacheControl:'private,no-store'}});}catch(e){if(Number(e.code)!==412)throw e;const latest=await readMedia(item.path);assert(latest&&latest.sha256===item.sha256&&latest.size===item.size,'圖片路徑發生衝突');}
   await revalidate();return {status:'restored'};
  }
  if(d.action==='commitStatus'){
   const p=await getPlan(d.id,uid,true);
   assert(p.sourceHash===d.sourceHash,'計畫來源不符');
   return p.status==='committed'?{...p.result,historical:true}:{unknown:true};
  }
  if(d.action==='commit'){
   const p=await getPlan(d.id,uid,true),source=d.archive;checked(()=>B.validate(source,project));if(source.meta.coreContractVersion)checked(()=>Archive.verify(source));const media=checked(()=>B.mediaManifest(source,d.media));assert(d.confirm===true&&B.digest(source)===p.sourceHash&&B.digest(media)===p.mediaHash,'復原內容與已確認計畫不符');
   if(p.status==='committed')return {...p.result,historical:true};
   const before=await safe(()=>control.snapshot(p.limits.paths));
   await eachLimit(p.target,async x=>{const m=await readMedia(x.path);assert(m&&m.sha256===x.sha256&&m.size===x.size,'復原圖片驗證失敗：'+x.path);});
   const checkedPaths=await capacity(p.limits,{targetMedia:p.target.map(x=>x.path),warnings:[]},media,p.mode);
   return db.runTransaction(async tx=>{
    const planDoc=await tx.get(planRef(d.id)),authDoc=await tx.get(db.collection('adminAccess').doc(uid));assert(authDoc.data()?.enabled===true,'管理者權限已撤銷','permission-denied');const live=planDoc.data();
    assert(live?.uid===uid&&live.mediaProtocol===MA.PROTOCOL&&live.core===Core.VERSION&&live.ownerChecked===true&&live.liteChecked===true&&
     ['sourceHash','currentHash','mediaHash','mode','safetyId'].every(k=>live[k]===p[k])&&B.digest(live.limits)===B.digest(p.limits)&&B.digest(live.target)===B.digest(p.target),'復原計畫已變更');
    if(live.status==='committed'&&live.result)return {...live.result,historical:true};
    assert(planDoc.data()?.status==='prepared'&&planDoc.data()?.expiresAt?.toMillis()>Date.now(),'復原計畫已失效');
    const s=await snapshot(tx);assert(s.hash===p.currentHash,'正式資料已異動，未寫入任何 Firestore 資料；請重新預覽','aborted');const change=checked(()=>B.plan(s.archive,source,p.mode));assert(JSON.stringify(change.targetMedia)===JSON.stringify(p.target.map(x=>x.path).sort()),'復原圖片計畫已異動');
    const {patch,paths}=projection(s.archive,source,change);
    // The document hash and the target manifest bind the external checks to this transaction.
    assert(JSON.stringify(paths)===JSON.stringify(checkedPaths),'復原圖片引用已異動');
    const liveKeys=new Set(s.archive.records.map(x=>x.collection+'/'+x.id));let added=0,overwritten=0;
    await safe(()=>control.verify(tx,before));
    const guards=Archive.affected(change.changes).map(rid=>Core.guard(db,rid));
    if(guards.length)await tx.getAll(...guards);
    for(const g of guards)tx.set(g,{token:d.id});
    // All reads precede writes. Preserve unrelated documents and permanent identifiers.
    for(const r of change.changes){const exists=liveKeys.has(r.collection+'/'+r.id);exists?overwritten++:added++;tx.set(db.collection(r.collection).doc(r.id),checked(()=>B.decode(r.data,Timestamp)));}
    if(change.changes.length||change.metaChanged||change.targetMedia.length){
     tx.update(metaRef,patch);
    }
    tx.update(planRef(d.id),{status:'committed',result:{added,overwritten,media:p.target.length}});tx.set(auditRef(d.id),entry('restore',uid,{mode:p.mode,records:change.changes.length,added,overwritten,media:p.target.length,sourceHash:p.sourceHash,safetyId:p.safetyId}));
    return {added,overwritten,media:p.target.length};
   });
  }
  assert(false,'不支援的備份操作','invalid-argument');
 };
}
module.exports={createBackupHandler};
