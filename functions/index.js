'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {onSchedule}=require('firebase-functions/v2/scheduler');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore,Timestamp}=require('firebase-admin/firestore');
const {getStorage}=require('firebase-admin/storage');
const {randomUUID}=require('node:crypto');
const {isIP}=require('node:net');
const sharp=require('sharp');
const P=require('./policy');
initializeApp();
const db=getFirestore(), bucket=()=>{
 const project=process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT||'';
 if(process.env.FIREBASE_STORAGE_EMULATOR_HOST||project.startsWith('demo-')){
  if(!project.startsWith('demo-')||process.env.FIREBASE_STORAGE_EMULATOR_HOST!=='127.0.0.1:9199')throw Error('需隔離測試 bucket');
  return getStorage().bucket(project+'.appspot.com');
 }
 return getStorage().bucket('ultimate-raid-collection.firebasestorage.app');
};
const opts={region:'asia-east1',maxInstances:2,concurrency:10,memory:'512MiB',timeoutSeconds:90};
const fail=(code,msg)=>{throw new HttpsError(code,msg)};
const need=(v,msg,code='invalid-argument')=>{if(!v)fail(code,msg);return v};
const ref=(c,id)=>db.collection(c).doc(need(P.validId(id),'識別碼錯誤')&&id);
const obj=s=>s.exists?s.data():null;
const now=()=>new Date().toISOString();
const days=n=>Timestamp.fromMillis(Date.now()+n*86400000);
async function admin(req){if(req.auth?.token?.firebase?.sign_in_provider!=='google.com')return false;return (await db.collection('adminAccess').doc(req.auth.uid).get()).data()?.enabled===true;}
async function raid(id){return need(obj(await ref('raids',id).get()),'找不到副本','not-found')}
const accounts=require('./account').makeAccounts({db,Timestamp,need,admin,now,days,token:(uid,claims)=>require('firebase-admin/auth').getAuth().createCustomToken(uid,claims)});
const actor=(req,pid)=>accounts.identity(req,pid);
exports.urcAccount=onCall({...opts,concurrency:2},accounts.handle);
async function quota(uid,pid){const day=now().slice(0,10);const ids=[`uid_${uid}_${day}`,`player_${pid}_${day}`];const refs=ids.map(id=>db.collection('capsuleQuota').doc(id));await db.runTransaction(async tx=>{const ss=await tx.getAll(...refs);for(const s of ss)need((s.data()?.count||0)<20,'今日操作次數已達上限','resource-exhausted');ss.forEach((s,i)=>tx.set(refs[i],{count:(s.data()?.count||0)+1,expireAt:days(2)}));});}
const Core=require('./core');
exports.urcCoreAdmin=onCall(opts,Core.handler({db,need,Timestamp}));
async function recheck(tx,req,pid){
 const a=obj(await tx.get(ref('adventurerAccounts',pid)));
 need(a?.enabled&&a.uid===req.auth.uid&&a.epoch===req.auth.token.urcEpoch,'帳號已變更，請重新登入','permission-denied');
}
async function checkMember(tx,rid,pid,r){const [p,m]=await tx.getAll(ref('players',pid),ref('raidMembers',`${rid}__${pid}`));need(P.canPost(obj(p),obj(m),r),'此玩家沒有本副本投稿資格','permission-denied');}
async function checkSession(tx,rid,sid){if(sid){const s=obj(await tx.get(ref('sessions',sid)));need(s?.raidId===rid,'出團場次不屬於此副本');}}
function audit(req,action,id,rid,pid){let ip=req.rawRequest?.ip||req.rawRequest?.socket?.remoteAddress||'';if(!isIP(ip))ip=null;return {action,memoryId:id,raidId:rid,playerId:pid,uid:req.auth.uid,ip,createdAt:now(),expireAt:days(90)};}
const media=require('./media-control').controls({db,bucket});
const removeFiles=media.cleanup;
// ADV-1 uses the same verified account and restricted media infrastructure.
const adventure=require('./adventure').handlers({db,bucket,Timestamp,accounts,admin,need,sharp,media});
exports.urcAdventureList=onCall(opts,adventure.list);
exports.urcAdventureWrite=onCall({...opts,concurrency:2},adventure.write);
exports.urcAdventureImage=onCall(opts,adventure.image);

async function mediaCheck(fn){
 try{return await fn()}catch(e){fail('failed-precondition',e.message)}
}
async function prepareImages(raw,id,tickets){need(Array.isArray(raw)&&raw.length<=5,'每篇最多五張照片');const paths=[];try{for(const v of raw){need(typeof v==='string'&&v.length<=700000&&/^[A-Za-z0-9+/]+={0,2}$/.test(v),'照片格式錯誤');const b=Buffer.from(v,'base64');need(b.length<=500000&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP','僅接受 500KB 以下 WebP');let meta;try{meta=await sharp(b,{limitInputPixels:1920*1920}).metadata()}catch{fail('invalid-argument','無法讀取照片');}need(meta.format==='webp'&&meta.width<=1920&&meta.height<=1920&&(meta.pages||1)===1,'照片尺寸超過限制或含動畫');let out=await sharp(b,{limitInputPixels:1920*1920}).webp({quality:82}).toBuffer();if(out.length>500000)out=await sharp(b).webp({quality:60}).toBuffer();need(out.length<=500000,'照片壓縮後仍超過500KB');const path=`capsule/${id}/${randomUUID()}.webp`;tickets.push(...await mediaCheck(()=>media.snapshot([path])));await bucket().file(path).save(out,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:'image/webp',cacheControl:'private,no-store'}});paths.push(path);}return paths;}catch(e){await removeFiles(paths);throw e;}}
exports.urcCapsuleList=onCall(opts,async req=>{const d=req.data||{},r=await raid(d.raidId),isAdmin=d.admin===true&&await admin(req);if(d.admin===true&&!isAdmin)fail('permission-denied','未授權');const pid=d.playerId,uid=await accounts.identity(req,pid,false);const snap=await db.collection('memories').where('raidId','==',d.raidId).limit(501).get();need(snap.size<=500,'此副本回憶超過本版顯示上限，請聯絡管理者','resource-exhausted');const posts=[],counts={};for(const s of snap.docs){const m=s.data();if(m.sessionId)counts[m.sessionId]=(counts[m.sessionId]||0)+1;if(P.canSee(m,r,uid,pid,isAdmin))posts.push(P.publicPost(m,s.id,r,uid,pid,isAdmin));}posts.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));let allowed=false;if(uid&&P.validId(pid)){const [p,m]=await db.getAll(ref('players',pid),ref('raidMembers',`${d.raidId}__${pid}`));allowed=P.canPost(obj(p),obj(m),r);}const sessionRows=allowed?(await db.collection('sessions').where('raidId','==',d.raidId).get()).docs.map(x=>{const s=x.data();return {sessionId:s.sessionId,sessionNumber:s.sessionNumber,date:s.date??null,videoLinks:s.videoLinks||[]};}):null;
 return {sessionRows,pendingNumbers:allowed?[...new Set(snap.docs.map(x=>x.data()).filter(x=>x.associationState==='pending').map(x=>x.pendingSessionNumber))].sort((a,b)=>a-b):[],posts,total:snap.size,counts,allowed,status:r.status};});
exports.urcCapsuleImage=onCall(opts,async req=>{const d=req.data||{},s=await ref('memories',d.memoryId).get(),m=need(obj(s),'回憶不存在','not-found'),r=await raid(m.raidId);const isAdmin=d.admin===true&&await admin(req);need(P.canSee(m,r,await accounts.identity(req,d.playerId,false),d.playerId,isAdmin),'未解封','permission-denied');need(Number.isInteger(d.index)&&d.index>=0&&d.index<(m.imagePaths||[]).length,'照片不存在','not-found');const path=m.imagePaths[d.index];need(path.startsWith(`capsule/${s.id}/`),'照片路徑錯誤');const [b]=await bucket().file(path).download();need(b.length<=500000,'照片超過限制');return {base64:b.toString('base64')};});
exports.urcCapsuleWrite=onCall(opts,async req=>{const d=req.data||{},op=d.action;need(['create','edit','delete','append','adminEdit','adminDelete'].includes(op),'不支援操作');const isAdmin=op.startsWith('admin');const uid=isAdmin?(need(await admin(req),'未授權','permission-denied')&&req.auth.uid):await actor(req,d.playerId);const rid=need(P.validId(d.raidId),'副本格式錯誤')&&d.raidId,pid=need(P.validId(d.playerId),'玩家格式錯誤')&&d.playerId;
 if(!isAdmin){need(d.consent===true,'請確認投稿隱私說明');const r=await raid(rid);const [p,m]=await db.getAll(ref('players',pid),ref('raidMembers',`${rid}__${pid}`));need(P.canPost(obj(p),obj(m),r),'此玩家沒有本副本投稿資格','permission-denied');}
 const creating=op==='create'||op==='append',deleting=op==='delete'||op==='adminDelete';const id=creating?need(P.validId(d.requestId),'請求識別碼錯誤')&&d.requestId:need(P.validId(d.memoryId),'回憶識別碼錯誤')&&d.memoryId;const mr=ref('memories',id);let fields={};if(!deleting){try{fields=P.clean(d)}catch(e){fail('invalid-argument',e.message)}}
 need(d.contract===Core.VERSION,'請更新投稿頁面');
 const g=Core.guard(db,rid),receipt=ref('siteMeta/main/coreRequests','post_'+id);
 const hash=require('./backup-policy').digest([uid,d]);
 const existing=creating&&obj(await receipt.get());
 if(existing)need(existing.hash===hash,'不同投稿不可共用請求識別碼');
 const tickets=[];let newPaths=null,oldPaths=[];
 if(!existing&&!deleting&&(creating||d.replaceImages===true))newPaths=await prepareImages(d.images||[],id,tickets);
 // Never delete newly uploaded paths on ambiguous transaction failure.
 let duplicate=false,queued=false;
 try{await db.runTransaction(async tx=>{
 duplicate=false;queued=false;oldPaths=[];
 const [rs,ms,meta,,prior]=await tx.getAll(ref('raids',rid),mr,ref('siteMeta','main'),g,receipt),r=need(obj(rs),'副本不存在'),m=obj(ms);
 need(meta.data()?.coreContractVersion===Core.VERSION,'核心契約尚未啟用');
 need(Core.sameGeneration(meta.data(),d),'備份已復原，請重新載入','aborted');
 let quotas=[];
 if(isAdmin)need((await tx.get(ref('adminAccess',uid))).data()?.enabled===true,'權限已撤銷','permission-denied');
 else{
  await recheck(tx,req,pid);await checkMember(tx,rid,pid,r);
  if(creating&&prior.exists){need(prior.data().hash===hash,'不同投稿不可共用請求識別碼');need(m&&m.ownerUid===uid&&m.raidId===rid&&m.playerId===pid&&
    (m.parentId??null)===(op==='append'?d.parentId:null)&&
    (prior.data().generation??0)===(meta.data().restoreGeneration??0),
    '投稿曾成功，但原回憶已刪除或失效，請重新讀取','failed-precondition');
   duplicate=true;return;}
  quotas=await tx.getAll(...['uid_'+uid,'player_'+pid].map(k=>ref('capsuleQuota',k+'_'+now().slice(0,10))));
  for(const q of quotas)need((q.data()?.count||0)<20,'今日操作次數已達上限','resource-exhausted');
 }
 if(tickets.length)await mediaCheck(()=>media.verify(tx,tickets));
 if(!deleting){
  const sessions=(await tx.get(db.collection('sessions').where('raidId','==',rid))).docs.map(x=>x.data());
  if(!creating&&m&&d.intent==='preserve'&&d.strategyDate===m.strategyDate){
   delete fields.sessionId;
  }else{
   try{Object.assign(fields,Core.association(d,r,sessions,m));}catch(e){fail('invalid-argument',e.message);}
  }
 }
 if(creating){need(!m,'此投稿已存在，請重新讀取','already-exists');need(['progressing','cleared'].includes(r.status),'副本尚未開放');const tally=await tx.get(db.collection('memories').where('raidId','==',rid).limit(500));need(tally.size<500,'已達每副本500則上限','resource-exhausted');if(op==='append'){const parent=obj(await tx.get(ref('memories',d.parentId)));need(r.status==='cleared'&&parent?.raidId===rid&&parent.playerId===pid&&parent.ownerUid===uid,'只能追加自己的已解封回憶','permission-denied');}need(fields.content||fields.videoLinks.length||newPaths?.length,'請至少提供文字、照片或相關連結');tx.create(mr,{...fields,raidId:rid,playerId:pid,ownerUid:uid,parentId:op==='append'?d.parentId:null,imagePaths:newPaths||[],published:false,createdAt:now(),updatedAt:now(),revision:1});}
 else {need(m&&m.raidId===rid&&m.playerId===pid,'回憶不存在','not-found');need(P.canEdit(m,r,uid,pid,isAdmin),'解封後原文不可修改或刪除','permission-denied');need(m.revision===d.revision,'資料已變更，請重新讀取','aborted');if(deleting){
   const children=await tx.get(db.collection('memories').where('parentId','==',id).limit(1));
   need(children.empty,'此回憶仍有追加回顧，為保留完整的回憶紀錄，無法直接刪除原文。請先個別處理相關追加回顧。','failed-precondition');
   oldPaths=m.imagePaths||[];tx.delete(mr);}else{const paths=newPaths??m.imagePaths??[];need(fields.content||fields.videoLinks.length||paths.length,'回憶不可空白');if(newPaths!==null)oldPaths=m.imagePaths||[];tx.update(mr,{...fields,imagePaths:paths,updatedAt:now(),revision:m.revision+1});}}
 for(const q of quotas)tx.set(q.ref,{count:(q.data()?.count||0)+1,expireAt:days(2)});
 if(creating)tx.create(receipt,{hash,generation:meta.data().restoreGeneration??0});
 tx.set(g,{token:randomUUID()});
 tx.create(db.collection('privateAudit').doc(),audit(req,op,id,rid,pid));
 queued=true;
 });}catch(e){
  if(newPaths?.length){
   // Fence a delayed commit using the same per-raid guard read by the
   // original transaction. No Storage side effects inside a retryable callback.
   let proof;
   try{
    proof=await db.runTransaction(async tx=>{
     const [post,prior,meta]=await tx.getAll(mr,receipt,ref('siteMeta','main'),g);
     if(!Core.sameGeneration(meta.data(),d))return null;
     const live=obj(post),saved=obj(prior);
     if(queued){
      if(isAdmin)need((await tx.get(ref('adminAccess',uid))).data()?.enabled,'未授權','permission-denied');
      else await recheck(tx,req,pid);
      if(!live&&!saved&&creating)tx.set(g,{token:randomUUID()});
     }
     const committed=creating&&saved?.hash===hash&&live?.ownerUid===uid&&live.raidId===rid&&live.playerId===pid&&
      (saved.generation??0)===(meta.data()?.restoreGeneration??0);
     // Edits without a receipt may still be in flight. Keep ambiguous files.
     const safe=!queued||creating&&(!live&&!saved||committed);
     return {success:queued&&committed,unused:safe?newPaths.filter(path=>!live?.imagePaths?.includes(path)):[]};
    });
   }catch(e){console.error('ambiguous upload retained',id,e.code||'unknown')}
   if(proof?.unused.length)await removeFiles(proof.unused);
   if(proof?.success)return {memoryId:id};
  }
  throw e;
 }
 const obsolete=duplicate?newPaths:oldPaths;
 if(obsolete?.length){
  try{
   const [post,meta]=await db.getAll(mr,ref('siteMeta','main'));
   if(Core.sameGeneration(meta.data(),d))await removeFiles(obsolete.filter(p=>typeof p==='string'&&p.startsWith('capsule/'+id+'/')&&!post.data()?.imagePaths?.includes(p)));
  }catch(e){console.error('confirmed post: cleanup check failed',id,e.code||'unknown')}
 }
 return {memoryId:id};});
exports.urcCapsuleAudit=onCall(opts,async req=>{need(await admin(req),'未授權','permission-denied');const rid=req.data?.raidId;need(P.validId(rid),'副本格式錯誤');const s=await db.collection('privateAudit').where('raidId','==',rid).limit(1000).get();return {entries:s.docs.map(x=>x.data()).filter(x=>x.expireAt?.toMillis()>Date.now()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(x=>({action:x.action,memoryId:x.memoryId,playerId:x.playerId,uid:x.uid,ip:x.ip,createdAt:x.createdAt})),truncated:s.size===1000};});
exports.urcCapsuleCleanup=onSchedule({region:'asia-east1',schedule:'every 24 hours',timeZone:'Asia/Taipei',maxInstances:1},async()=>{await media.retry().catch(e=>console.error('media retry scan failed',e.code||e.message));for(const name of ['privateAudit','capsuleQuota']){for(let i=0;i<10;i++){const s=await db.collection(name).where('expireAt','<=',Timestamp.now()).limit(400).get();if(s.empty)break;const b=db.batch();s.docs.forEach(d=>b.delete(d.ref));await b.commit();if(s.size<400)break;}}});
// Acknowledgement cannot create an entitlement or change a certificate.
exports.urcClaimClear=onCall(opts,async req=>{
 const {raidId:rid,playerId:pid,collectionId:id,contract}=req.data||{};
 await actor(req,pid);need(contract===Core.VERSION,'請更新紀念頁');
 return db.runTransaction(async tx=>{
  await recheck(tx,req,pid);
  const cr=ref('collections',id),meta=ref('siteMeta','main');
  const [cs,ms,ps,rs]=await tx.getAll(cr,meta,ref('players',pid),ref('raidMembers',rid+'__'+pid));
  const c=obj(cs);
  need(!c?.legacyAcknowledged&&c?.playerId===pid&&c.raidId===rid&&ms.data()?.coreContractVersion===Core.VERSION&&ps.data()?.active!==false&&rs.data()?.collectionEligible&&rs.data()?.interactionAllowed!==false,'無法確認此收藏','permission-denied');
  need(Core.sameGeneration(ms.data(),req.data),'備份已復原，請重新載入','aborted');
  if(!c.acknowledgedAt){
   tx.update(cr,{acknowledgedAt:now()});
   tx.update(meta,{adminRevision:(ms.data().adminRevision??0)+1,adminUpdatedAt:Timestamp.now()});
  }
  return {alreadyClaimed:!!c.acknowledgedAt,collectionId:id,firstClear:c.firstClear,certificate:c.certificate};
 });
});

// Alpha.5: each raid/sender/receiver/badge has one deterministic document, including hidden records.
// All checks, dedup, separate rate limit and private audit commit atomically. No private fields in kudos.
exports.urcKudos=onCall(opts,async req=>{
 const d=req.data||{},K=require('./kudos-policy'),B=require('./badge-policy');
 if(d.action==='adminBadgeOrder'){
  need(await admin(req),'未授權','permission-denied');
  const ids=d.ids;
  need(Array.isArray(ids)&&ids.length>0&&ids.length<=400&&ids.every(P.validId)&&new Set(ids).size===ids.length,'徽章排序清單錯誤或超過 400 枚');
  const meta=ref('siteMeta','main');
  return db.runTransaction(async tx=>{
   const [a,m]=await tx.getAll(ref('adminAccess',req.auth.uid),meta);
   need(a.data()?.enabled===true,'未授權','permission-denied');
   need(m.exists&&Number.isInteger(d.revision)&&(m.data().adminRevision??0)===d.revision,'管理資料已變動，請重新讀取','failed-precondition');
   const rows=await tx.get(db.collection('badgeDefinitions').limit(401));
   const map=new Map(rows.docs.map(x=>[x.id,x]));
   need(rows.size===ids.length&&ids.every(id=>map.has(id)),'徽章清單已變動，請重新讀取','failed-precondition');
   ids.forEach((id,i)=>{const doc=map.get(id);if(doc.data().sortOrder!==i+1)tx.update(doc.ref,{sortOrder:i+1});});
   tx.update(meta,{adminRevision:d.revision+1,adminUpdatedAt:Timestamp.now()});
   return {revision:d.revision+1};
  });
 }
 // Beta.8: all badge changes, including hidden history, are handled atomically.
 if(['adminBadgeSave','adminBadgeDelete','adminIconImport','adminCustomEdit'].includes(d.action)){
  need(await admin(req),'未授權','permission-denied');
  let value;try{if(d.action==='adminBadgeSave')value=B.definition(d.badge);if(d.action==='adminIconImport')value=B.asset(d);if(d.action==='adminCustomEdit')value=B.custom(d.custom);}catch(e){fail('invalid-argument',e.message);}
  const meta=ref('siteMeta','main'),adminRef=ref('adminAccess',req.auth.uid);
  const resolveIcon=async(tx,v)=>{if(B.imported(v.icon)){const asset=obj(await tx.get(ref('badgeIcons',v.icon)));need(asset&&B.safePath(asset.path),'找不到已匯入的圖示');v.iconPath=asset.path;}return v;};
  return db.runTransaction(async tx=>{
   const [a,m]=await tx.getAll(adminRef,meta);
   need(a.data()?.enabled===true,'未授權','permission-denied');need(m.exists&&Number.isInteger(d.revision)&&(m.data().adminRevision??0)===d.revision,'資料已變動，請重新載入','failed-precondition');
   const at=now();
   if(d.action==='adminIconImport'){
    const ar=ref('badgeIcons',value.iconId);need(!(await tx.get(ar)).exists,'素材代號已存在，請使用新代號','already-exists');
    tx.create(ar,value);
   }else if(d.action==='adminCustomEdit'){
    const kr=ref('kudos',d.kudosId),k=obj(await tx.get(kr));need(k?.customBadge&&k.raidId===d.raidId,'找不到本副本自創徽章','not-found');
    await resolveIcon(tx,value);tx.update(kr,{customBadge:value,updatedAt:at});
   }else{
    const id=d.action==='adminBadgeSave'?value.badgeId:d.badgeId,br=ref('badgeDefinitions',id),old=obj(await tx.get(br));
    need(d.action==='adminBadgeDelete'?!!old:!!old===!!d.editExisting,'徽章代號已存在或不存在，請重新載入','failed-precondition');
    // Includes unpublished grants. A simultaneous grant reads this definition in its own transaction.
    const rows=await tx.get(db.collection('kudos').where('badgeIds','array-contains',id).limit(401));
    need(rows.size<=400,'歷史讚譽超過單次安全處理上限','resource-exhausted');
    if(d.action==='adminBadgeDelete'){need(rows.size===0,'已有授予歷史，只能停用，不可刪除','failed-precondition');tx.delete(br);}
    else{
     need(B.validIcon(value.icon)||value.icon==='星'||old?.icon===value.icon,'請選擇有效圖示');
     if(old)need(old.scope===value.scope&&(old.raidId??null)===value.raidId,'已建立的徽章適用範圍不可變更');
     if(value.scope==='raid')need(!!obj(await tx.get(ref('raids',value.raidId))),'找不到副本');
     await resolveIcon(tx,value);
     // Preserve existing frozen versions; update only previously live grants when preserving.
     const changed=old&&JSON.stringify(B.snapshot({...old,version:0}))!==JSON.stringify(B.snapshot({...value,version:0}));
     const version=old?(old.version||1)+(changed?1:0):1;
     if(old&&changed){for(const row of rows.docs){const k=row.data(),snap={...(k.badgeSnapshots||{})};if(d.preserve===true){if(!Object.hasOwn(snap,id))snap[id]=B.snapshot({...old,version:old.version||1});}else delete snap[id];tx.update(row.ref,{badgeSnapshots:snap});}}
     tx.set(br,{...value,version,createdAt:old?.createdAt||at,updatedAt:at});
    }
   }
   tx.update(meta,{adminRevision:d.revision+1,adminUpdatedAt:Timestamp.now()});
   tx.create(db.collection('privateAudit').doc(),audit(req,d.action,d.badgeId||d.badge?.badgeId||d.kudosId||d.iconId,d.raidId||null,null));return {changed:true};
  });
 }
 if(d.action==='adminList'){
  need(await admin(req),'未授權','permission-denied');need(P.validId(d.raidId),'副本格式錯誤');
  const s=await db.collection('kudos').where('raidId','==',d.raidId).limit(1001).get();
  return {entries:s.docs.slice(0,1000).map(x=>{const k=x.data();return {kudosId:x.id,raidId:k.raidId,senderId:k.senderId,receiverId:k.receiverId,badgeIds:k.badgeIds||[],badgeSnapshots:k.badgeSnapshots||{},customBadge:k.customBadge||null,message:k.message||'',createdAt:k.createdAt||'',published:k.published===true};}).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))),truncated:s.size>1000};
 }
 if(d.action==='adminHide'||d.action==='adminRestore'){
  need(await admin(req),'未授權','permission-denied');need(P.validId(d.raidId)&&P.validId(d.kudosId),'讚譽格式錯誤');
  const kr=ref('kudos',d.kudosId),publish=d.action==='adminRestore';
  return db.runTransaction(async tx=>{
   const [a,r,s]=await tx.getAll(ref('adminAccess',req.auth.uid),ref('raids',d.raidId),kr);
   need(a.data()?.enabled===true,'未授權','permission-denied');const k=obj(s);need(k&&k.raidId===d.raidId,'找不到本副本讚譽','not-found');
   if(publish)need(r.data()?.status==='cleared','副本尚未全員通關','failed-precondition');
   if(k.published===publish)return {changed:false};
   tx.update(kr,{published:publish,updatedAt:now()});tx.create(db.collection('privateAudit').doc(),{...audit(req,d.action==='adminHide'?'kudosHide':'kudosRestore',d.kudosId,d.raidId,k.senderId),kudosIds:[d.kudosId]});return {changed:true};
  });
 }
 const uid=await actor(req,d.senderId);
 need(P.validId(d.raidId)&&P.validId(d.senderId),'副本或玩家格式錯誤');
 const rid=d.raidId,sid=d.senderId,rr=ref('raids',rid),sr=ref('players',sid),smr=ref('raidMembers',`${rid}__${sid}`);
 const history=db.collection('kudos').where('raidId','==',rid).where('senderId','==',sid).limit(1001);
 if(d.action==='status'){
  const [r,s,m]=await db.getAll(rr,sr,smr);need(K.canSend(obj(r),obj(s),obj(m),d),'全員通關後才開放授勳','permission-denied');
  const rows=await history.get();need(rows.size<=1000,'讚譽資料超過上限','resource-exhausted');return K.spent(rows.docs.map(x=>x.data()));
 }
 need(d.action==='ceremony','請更新網站後使用統一授勳介面');let f;try{f=K.cleanCeremony(d)}catch(e){fail('invalid-argument',e.message)}
 const grants=f.grants,ids=grants.map(g=>K.slotId(rid,sid,g.badgeId,!!g.custom));
 const kr=ids.map(id=>ref('kudos',id));
 const day=now().slice(0,10),qr=[ref('capsuleQuota','kudos_uid_'+K.hash([uid,day])),ref('capsuleQuota','kudos_player_'+K.hash([sid,day]))];
 return db.runTransaction(async tx=>{
  await recheck(tx,req,sid);
  const [r,s,sm]=await tx.getAll(rr,sr,smr);need(K.canSend(obj(r),obj(s),obj(sm),f),'全員通關後，僅本副本正式團員或指定協力夥伴可讚譽正式團員','permission-denied');
  const prev=await tx.get(history);need(prev.size<=1000,'讚譽資料超過上限','resource-exhausted');const used=K.spent(prev.docs.map(x=>x.data()));
  const existing=await tx.getAll(...kr);const quotas=await tx.getAll(...qr);
  for(let i=0;i<grants.length;i++){
   const g=grants[i];const [p,pm]=await tx.getAll(ref('players',g.receiverId),ref('raidMembers',`${rid}__${g.receiverId}`));
   need(K.canGive(obj(r),obj(s),obj(sm),obj(p),obj(pm),{raidId:rid,senderId:sid,receiverId:g.receiverId}),'只能讚譽其他正式團員','permission-denied');
   need(!existing[i].exists&&!(g.custom?used.custom:used.badgeIds.includes(g.badgeId)),'至少一枚徽章已給予過（含管理隱藏），請重新選擇','already-exists');
   if(!g.custom){const b=await tx.get(ref('badgeDefinitions',g.badgeId));need(K.validBadge(obj(b),g.badgeId,rid),'徽章已停用、不存在或不適用此副本','failed-precondition');}else if(B.imported(g.custom.icon)){const asset=obj(await tx.get(ref('badgeIcons',g.custom.icon)));need(asset&&B.safePath(asset.path),'圖示不存在','failed-precondition');g.custom.iconPath=asset.path;}
  }
  for(const q of quotas)need((q.data()?.count||0)+grants.length<=50,'今日讚譽已達50枚上限','resource-exhausted');
  const created=now();grants.forEach((g,i)=>tx.create(kr[i],{kudosId:ids[i],raidId:rid,senderId:sid,receiverId:g.receiverId,badgeIds:g.custom?[]:[g.badgeId],...(g.custom?{customBadge:g.custom}:{}),message:g.message,createdAt:created,updatedAt:created,published:true}));
  quotas.forEach((q,i)=>tx.set(qr[i],{count:(q.data()?.count||0)+grants.length,expireAt:days(2)}));
  tx.create(db.collection('privateAudit').doc(),{...audit(req,'kudosGive',ids[0],rid,sid),kudosIds:ids});return {kudosIds:ids};
 });
});

// Portraits: only current display is public; original backup is private, never returned.
const PT=require('./portrait-policy');
exports.urcPortrait=onCall({...opts,concurrency:2},async req=>{
 const d=req.data||{},op=d.action;need(['read','set','restore'].includes(op),'不支援肖像操作');let t;try{t=PT.target(d)}catch(e){fail('invalid-argument',e.message)}
 const tr=ref(t.name,t.id),pr=ref('players',d.playerId),ar=db.collection('portraitAssets').doc(t.key),meta=db.collection('siteMeta').doc('main');
 const snapshots=await db.getAll(...(d.scope==='profile'?[pr,ar]:[pr,tr,ar]));const p=obj(snapshots[0]),c=d.scope==='profile'?p:obj(snapshots[1]),old=obj(snapshots.at(-1));need(PT.owns(p,c,d),'肖像不存在','not-found');
 if(op==='read'){
  const a=old?.current;need(a&&c.portraitDisplay?.version===a.version,'尚無肖像或資料已更新','not-found');need(a.path.startsWith(`portraits/${t.key}/`),'肖像路徑錯誤');
  const [b]=await bucket().file(a.path).download();need(b.length<=1000000,'肖像超過限制');return {...PT.publicMeta(a),base64:b.toString('base64')};
 }
 const isAdmin=d.admin===true&&await admin(req);if(d.admin===true)need(isAdmin,'未授權','permission-denied');const uid=isAdmin?req.auth.uid:await actor(req,d.playerId);
 need(PT.canEdit(p,c,d,isAdmin,!!uid),'無權修改肖像','permission-denied');need(op!=='restore'||isAdmin,'僅管理者可恢復初始肖像','permission-denied');
 need((d.expectedVersion||'')===(c.portraitDisplay?.version||''),'肖像已更新，請重新讀取','aborted');
 need(Core.sameGeneration((await meta.get()).data(),d),'備份已復原，請重新讀取肖像','aborted');
 if(!isAdmin){need(d.consent===true,'請確認肖像公開及身分說明');await quota('portrait_'+uid,'portrait_'+d.playerId);}
 const tickets=[];
 if(op==='restore'){
  need(old?.initial?.path,'尚無初始肖像','failed-precondition');
  tickets.push(...await mediaCheck(()=>media.snapshot([old.initial.path])));
 }
 let asset=null,discard=null,queued=false;
 if(op==='set'){
  need(typeof d.image==='string'&&d.image.length<=1333340&&/^[A-Za-z0-9+/]+={0,2}$/.test(d.image),'肖像格式錯誤');const b=Buffer.from(d.image,'base64');need(b.length<=1000000&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP','僅接受1MB以下WebP');
  let m,out;try{m=await sharp(b,{limitInputPixels:2560*2560}).metadata();need(m.format==='webp'&&m.width>0&&m.height>0&&m.width<=2560&&m.height<=2560&&(m.pages||1)===1,'肖像尺寸錯誤或含動畫');out=await sharp(b,{limitInputPixels:2560*2560}).webp({quality:88}).toBuffer();if(out.length>1000000)out=await sharp(b).webp({quality:68}).toBuffer();}catch(e){fail('invalid-argument','無法處理肖像或尺寸超過限制');}
  need(out.length<=1000000,'肖像壓縮後仍超過1MB');const version=randomUUID(),path=`portraits/${t.key}/${version}.webp`;asset={path,version,width:m.width,height:m.height};tickets.push(...await mediaCheck(()=>media.snapshot([path])));await bucket().file(path).save(out,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:'image/webp',cacheControl:'private,no-store'}});
 }
 try{const result=await db.runTransaction(async tx=>{
  queued=false;const ss=await tx.getAll(...(d.scope==='profile'?[pr,ar,meta]:[pr,tr,ar,meta]));const player=obj(ss[0]),target=d.scope==='profile'?player:obj(ss[1]),prev=obj(ss.at(-2)),m0=ss.at(-1);need(PT.canEdit(player,target,d,isAdmin,!!uid),'無權修改肖像','permission-denied');need((d.expectedVersion||'')===(target.portraitDisplay?.version||''),'肖像已更新，請重新讀取','aborted');need(m0.exists,'尚未初始化');need(Core.sameGeneration(m0.data(),d),'備份已復原，請重新讀取肖像','aborted');
  if(op==='restore')need(prev?.initial?.path===tickets[0].path,'初始肖像已變更','failed-precondition');
  await mediaCheck(()=>media.verify(tx,tickets));
  if(isAdmin)need((await tx.get(ref('adminAccess',req.auth.uid))).data()?.enabled===true,'未授權','permission-denied');
  else await recheck(tx,req,d.playerId);
  const s=PT.state(prev,asset,op==='restore');if(op==='restore')s.current={...s.current,version:randomUUID()};
  queued=true;tx.set(ar,{initial:s.initial,current:s.current,updatedAt:now()});tx.update(tr,{portraitDisplay:PT.publicMeta(s.current)});tx.update(meta,{adminRevision:(m0.data().adminRevision||0)+1,adminUpdatedAt:Timestamp.now()});
  tx.create(db.collection('privateAudit').doc(),{...audit(req,op==='restore'?'portraitRestore':'portraitSet',t.key,d.scope==='profile'?'PROFILE':target.raidId,d.playerId),portraitScope:d.scope});return {display:PT.publicMeta(s.current),discard:s.discard};
 });discard=result.discard;
 if(discard)await discardUnused(discard);
 return result.display;
 }catch(e){
  if(asset&&!queued)await discardUnused(asset.path);
  throw e;
 }
 async function discardUnused(path){
  try{
   const [current,m]=await db.getAll(ar,meta),live=obj(current);
   if(typeof path==='string'&&path.startsWith('portraits/'+t.key+'/')&&Core.sameGeneration(m.data(),d)&&live?.initial?.path!==path&&live?.current?.path!==path)await removeFiles([path]);
  }catch(e){console.error('portrait cleanup check failed',t.key,e.code||'unknown')}
 }
});

// Player may update only their own public optional story after a collection exists.
// Retired in beta.5. Keep a disabled endpoint for cached clients; existing data remains untouched.
exports.urcPersonalStory=onCall(opts,async()=>fail('failed-precondition','個人通關感言功能已停止，請重新整理網站。'));
// Delete an unreferenced session only. Never delete memories, collections, or images.
exports.urcDeleteSession=onCall(opts,async req=>{need(await admin(req),'未授權','permission-denied');const d=req.data||{};need(P.validId(d.raidId)&&P.validId(d.sessionId)&&Number.isInteger(d.revision),'場次格式錯誤');const sr=ref('sessions',d.sessionId),rr=ref('raids',d.raidId),meta=ref('siteMeta','main');return db.runTransaction(async tx=>{const [ss,rs,ms,as]=await tx.getAll(sr,rr,meta,ref('adminAccess',req.auth.uid));const g=Core.guard(db,d.raidId);await tx.get(g);need(d.contract===Core.VERSION&&ms.data()?.coreContractVersion===Core.VERSION,'請更新管理頁');const s=obj(ss),r=obj(rs);need(as.data()?.enabled===true,'未授權','permission-denied');need(s?.raidId===d.raidId&&r&&ms.exists,'找不到場次','not-found');need((ms.data().adminRevision||0)===d.revision,'資料已更新，請重新讀取','aborted');need(!s.qualifiedClearParticipants?.length&&!s.clearConfirmed&&r.firstClearSession!==s.sessionNumber&&r.teamClearSession!==s.sessionNumber,'場次已有通關紀錄，不可刪除','failed-precondition');const [mem,cols]=await Promise.all([tx.get(db.collection('memories').where('sessionId','==',d.sessionId).limit(1)),tx.get(db.collection('collections').where('raidId','==',d.raidId))]);need(mem.empty&&!cols.docs.some(x=>[x.data().firstClear,...(x.data().jobClears||[])].some(j=>j?.clearSession===s.sessionNumber)),'場次已有回憶或收藏，不可刪除','failed-precondition');need(r.firstPartyClear?.sessionId!==d.sessionId&&r.teamCompletion?.sessionId!==d.sessionId&&!Object.values(r.certificateLedger||{}).some(x=>x.sessionId===d.sessionId),'受永久引用保護');tx.set(g,{token:randomUUID()});tx.delete(sr);if(Array.isArray(r.specialThanks))tx.update(rr,{specialThanks:r.specialThanks.map(t=>typeof t==='string'?t:{...t,sessionIds:(t.sessionIds||[]).filter(id=>id!==d.sessionId)})});tx.update(meta,{adminRevision:(ms.data().adminRevision||0)+1,adminUpdatedAt:Timestamp.now()});return {deleted:true};});});

// Beta.7: authenticated, bounded archive export and non-deleting restoration.
exports.urcBackup=onCall({...opts,concurrency:2,timeoutSeconds:300,memory:'512MiB'},require('./backup').createBackupHandler({db,bucket,Timestamp,admin,need,sharp,project:process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT||'ultimate-raid-collection'}));

// Personal job history is public player metadata. Only the authenticated
// owner can change it. No collection, raid, session or roster writes.
exports.urcJobCollection=onCall(opts,async req=>{
 const {playerId:pid,raidId:rid,revision,changes}=req.data||{};
 const uid=await actor(req,pid);
 need(P.validId(rid)&&Number.isSafeInteger(revision)&&Array.isArray(changes)&&changes.length>0&&changes.length<=21,'職業收藏格式錯誤');
 const pr=ref('players',pid),meta=ref('siteMeta','main');
 return db.runTransaction(async tx=>{
  const [ps,rs,ms,as,member]=await tx.getAll(pr,ref('raids',rid),meta,ref('adventurerAccounts',pid),ref('raidMembers',rid+'__'+pid));
  const p=obj(ps),r=obj(rs),m=obj(ms),a=obj(as);
  need(a?.enabled&&a.uid===uid&&a.epoch===req.auth.token.urcEpoch&&p?.playerId===pid&&p.active!==false&&['member','companion'].includes(p.memberType),'帳號已變更，請重新登入','permission-denied');
  need(r?.raidId===rid&&Array.isArray(m?.jobGroups),'找不到副本或職業資料');
  need(Core.sameGeneration(m,req.data),'備份已復原，請重新載入職業收藏','aborted');
  need((p.jobRevision??0)===revision,'職業收藏已變更，請重新整理後再試','aborted');
  const allowed=new Set(m.jobGroups.flatMap(g=>g.jobs));
  const cs=await tx.get(db.collection('collections').where('playerId','==',pid));
  const c=cs.docs.map(s=>s.data()).find(x=>x.raidId===rid);
  const team=[c?.firstClear,...(c?.jobClears||[])].filter(Boolean);
  const seen=new Set(),today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  let rows=[...(p.selfJobClears||[])];
  for(const item of changes){
   const {job,action,clearDate}=item||{};
   need(allowed.has(job)&&!seen.has(job),'職業無效或重複');seen.add(job);
   const i=rows.findIndex(x=>x.raidId===rid&&x.job===job);
   if(action==='remove'){need(i>=0,'僅能取消自主紀錄');rows.splice(i,1);continue;}
   need(action==='save'&&(clearDate===null||typeof clearDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(clearDate)&&Number.isFinite(Date.parse(clearDate))&&new Date(clearDate).toISOString().slice(0,10)===clearDate&&clearDate<=today),'請確認通關日期，不得晚於今天');
   const limit=team.find(x=>x.job===job)?.clearDate;
   need(!limit||!clearDate||clearDate<=limit,'個人首次通關日期不可晚於固團首次通關');
   const row={raidId:rid,job,clearDate};
   if(i<0)rows.push(row);else rows[i]=row;
  }
  const patch={selfJobClears:rows,jobRevision:revision+1};
  tx.update(pr,patch);
  tx.update(meta,{adminRevision:(m.adminRevision??0)+1,adminUpdatedAt:Timestamp.now()});
  return patch;
 });
});
