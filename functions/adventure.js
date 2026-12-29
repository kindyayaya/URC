'use strict';
const {createHash,randomUUID}=require('node:crypto');
const {isIP}=require('node:net');
const {validId}=require('./policy');
const {digest}=require('./backup-policy');
const CONTRACT='ADV-1';
const CATEGORIES=['零式','滅本','極本','幻本'];
// The accepted names are exactly the submitted V1.1.0 adventure form's 21 choices.
const JOBS=['騎士','戰士','暗黑騎士','絕槍戰士','白魔道士','占星術師','學者','賢者','武僧','龍騎士','忍者','武士','奪魂者','毒蛇劍士','吟遊詩人','機工士','舞者','黑魔道士','召喚士','赤魔道士','繪靈法師'];
const ROLES=['MT','ST','H1','H2','D1','D2','D3','D4'];
const id=(kind,...parts)=>kind+'_'+createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const normalize=s=>String(s??'').normalize('NFKC').trim().toLocaleLowerCase('en');
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const pageKey=(category,dutyName)=>id('advpage',category,dutyName);
const runKey=(pageId,date)=>id('advrun',pageId,date);
const guestKey=name=>id('advplayer',normalize(name));
const imagePath=(runId,path)=>typeof path==='string'&&path.startsWith('adventure/'+runId+'/')&&/^adventure\/[A-Za-z0-9_-]{1,160}\/[A-Za-z0-9_-]{1,160}\.webp$/.test(path);
const data=s=>s?.exists?s.data():null;
const sortedNotes=(a,b)=>a.createdAt.localeCompare(b.createdAt)||a.noteId.localeCompare(b.noteId);
const active=p=>p?.active!==false&&['member','companion'].includes(p?.memberType);
const text=(value,limit,need,optional=false)=>{
 if(optional&&(value===null||value===undefined||value===''))return '';
 need(typeof value==='string'&&value.length<=limit,'文字格式錯誤或超過 '+limit+' 字');
 const s=value.trim();need(optional||s.length>0,'文字不可空白');return s;
};
function cleanRun(d,need){
 need(CATEGORIES.includes(d.category),'分類錯誤');
 const dutyName=text(d.dutyName,160,need);
 need(!/[\u0000-\u001f\u007f]/u.test(dutyName),'副本名格式錯誤');
 need(validDate(d.date),'日期格式錯誤');
 need(typeof d.isFirstClear==='boolean','初通關標記格式錯誤');
 need(Array.isArray(d.participants)&&d.participants.length>=1&&d.participants.length<=8,'請提供 1 至 8 位在場者');
 const participants=d.participants.map(p=>{
  need(p&&ROLES.includes(p.role)&&JOBS.includes(p.job),'職業或位置錯誤');
  const displayName=text(p.displayName,80,need);
  need(!/[\u0000-\u001f\u007f]/u.test(displayName),'玩家名稱格式錯誤');
  return {displayName,role:p.role,job:p.job};
 });
 need(new Set(participants.map(x=>normalize(x.displayName))).size===participants.length,'同一筆紀錄玩家不得重複');
 const note=text(d.note,5000,need,true);
 need(Array.isArray(d.images)&&d.images.length<=5,'每場最多五張照片');
 for(const v of d.images)need(typeof v==='string'&&v.length<=666668&&/^[A-Za-z0-9+/]+={0,2}$/.test(v),'照片格式錯誤');
 return {category:d.category,dutyName,date:d.date,isFirstClear:d.isFirstClear,participants,note,images:d.images};
}
function resolvePlayers(input,players,need,when){
 const newPlayers=[],seen=new Set(),parts=[];
 for(const p of input){
  const name=normalize(p.displayName);
  const matches=players.filter(x=>[x.displayName,...(x.aliases||[]).map(a=>typeof a==='string'?a:a?.name)].some(a=>normalize(a)===name));
  need(matches.length<2,'玩家名稱或別名有重複，請管理者核對');
  let row=matches[0];
  if(!row){
   const playerId=guestKey(p.displayName);
   need(!players.some(x=>x.playerId===playerId),'玩家識別碼衝突');
   row={playerId,displayName:p.displayName,aliases:[],memberType:'companion',active:false,source:'adventure',joinedAt:when.slice(0,10)};
   players.push(row);newPlayers.push(row);
  }
  need(validId(row.playerId)&&!seen.has(row.playerId),'同一筆紀錄玩家不得重複');seen.add(row.playerId);
  parts.push({playerId:row.playerId,displayName:row.displayName,role:p.role,job:p.job,jobs:[p.job]});
 }
 return {newPlayers,parts};
}
function mergeParts(old,parts){
 const map=new Map((old||[]).map(x=>[x.playerId,{...x,jobs:[...new Set([...(x.jobs||[]),x.job])]}]));
 for(const x of parts){
  const before=map.get(x.playerId);
  map.set(x.playerId,{...x,jobs:[...new Set([...(before?.jobs||[]),...x.jobs])]});
 }
 return [...map.values()];
}
const dutyKey=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/gu,'').toLocaleLowerCase('en');
const dutyNames=p=>[p.dutyName,...(p.aliases||[])];
const imageOrigin=path=>typeof path==='string'&&/^adventure\/[A-Za-z0-9_-]{1,160}\/[A-Za-z0-9_-]{1,160}\.webp$/.test(path)?path.split('/')[1]:null;
function findDuty(pages,category,name,need){
 const active=pages.filter(p=>!p.redirectTo&&p.category===category);
 const exact=active.filter(p=>dutyNames(p).includes(name));
 if(exact.length){need(exact.length===1,'副本名稱重複，請管理者先合併','failed-precondition');return exact[0];}
 const matches=active.filter(p=>dutyNames(p).some(n=>dutyKey(n)===dutyKey(name)));
 need(matches.length<=1,'副本名稱重複，請選擇確切名稱或聯絡管理者合併','failed-precondition');
 return matches[0]||null;
}
function canonicalPage(pages,pageId,need){
 const map=pages instanceof Map?pages:new Map(pages.map(p=>[p.pageId,p]));
 const p=map.get(pageId);need(p,'副本頁面不存在','not-found');
 if(!p.redirectTo)return p;
 const target=map.get(p.redirectTo);
 need(target&&!target.redirectTo&&target.category===p.category&&target.pageId!==p.pageId,'副本合併關聯異常','failed-precondition');
 return target;
}
// Keep original image objects in their original folders. Archived runs remain
// immutable provenance for their images; only canonical runs are listed.
function validRunImage(run,path,runs,pages){
 const originId=imageOrigin(path);
 if(!originId)return false;
 if(originId===run.runId)return true;
 const origin=runs.get(originId),p=pages.get(run.pageId),q=origin&&pages.get(origin.pageId);
 return !!(origin&&p&&q&&q.redirectTo&&origin.date===run.date&&origin.imagePaths?.includes(path)&&(p.redirectTo||p.pageId)===q.redirectTo);
}
function mergeRosterRetainTarget(target,source){
 const roster=new Map(target.map(x=>[x.playerId,{...x,jobs:[...new Set([...(x.jobs||[]),x.job])]}]));
 for(const x of source){
  const old=roster.get(x.playerId);
  if(old)old.jobs=[...new Set([...old.jobs,...(x.jobs||[]),x.job])];
  else roster.set(x.playerId,{...x,jobs:[...new Set([...(x.jobs||[]),x.job])]});
 }
 return [...roster.values()];
}
function planPageMerge(pages,runs,notes,sourceId,targetId,need){
 const source=pages.find(p=>p.pageId===sourceId),target=pages.find(p=>p.pageId===targetId);
 need(source&&target&&source!==target&&!source.redirectTo&&!target.redirectTo&&source.category===target.category,'僅能合併同分類的不同有效副本','failed-precondition');
 const redirects=pages.filter(p=>p.redirectTo===sourceId);
 const sourceRuns=runs.filter(r=>r.pageId===sourceId),targetRuns=runs.filter(r=>r.pageId===targetId);
 const sourceNotes=notes.filter(n=>n.pageId===sourceId),targetNotes=notes.filter(n=>n.pageId===targetId);
 const targetByDate=new Map(targetRuns.map(r=>[r.date,r])),sourceById=new Map(sourceRuns.map(r=>[r.runId,r]));
 const aliases=[...new Set([...(target.aliases||[]),source.dutyName,...(source.aliases||[]),...redirects.flatMap(dutyNames)])].filter(n=>n!==target.dutyName);
 const others=pages.filter(p=>!p.redirectTo&&p.category===target.category&&p.pageId!==sourceId&&p.pageId!==targetId);
 need(!aliases.some(n=>others.some(p=>dutyNames(p).some(a=>dutyKey(a)===dutyKey(n)))),'別名與其他副本名稱重複，請先管理者核對','failed-precondition');
 const sameDates=[],overflow=[],updates=[];
 for(const s of sourceRuns){
  const t=targetByDate.get(s.date),runId=runKey(targetId,s.date);
  need(s.runId===runKey(sourceId,s.date)&&(!t||t.runId===runId),'場次識別異常','failed-precondition');
  if(t)sameDates.push(s.date);
  const paths=[...new Set([...(t?.imagePaths||[]),...s.imagePaths])];
  if(paths.length>5)overflow.push(s.date);
  updates.push({...t||s,pageId:targetId,runId,date:s.date,isFirstClear:!!(s.isFirstClear||t?.isFirstClear),
   participants:t?mergeRosterRetainTarget(t.participants,s.participants):s.participants,imagePaths:paths});
 }
 const noteUpdates=sourceNotes.map(n=>{
  const run=n.runId&&sourceById.get(n.runId);need(n.runId===null||run,'心得關聯異常','failed-precondition');
  return {...n,pageId:targetId,runId:run?runKey(targetId,run.date):null};
 });
 const targetPatch={...target,aliases};
 const pageUpdates=[targetPatch,{...source,redirectTo:targetId},...redirects.map(p=>({...p,redirectTo:targetId}))];
 const nextRuns=new Map(targetRuns.map(r=>[r.date,r]));for(const r of updates)nextRuns.set(r.date,r);
 const token=digest([source,target,[...redirects].sort((a,b)=>a.pageId.localeCompare(b.pageId)),[...sourceRuns,...targetRuns].sort((a,b)=>a.runId.localeCompare(b.runId)),[...sourceNotes,...targetNotes].sort((a,b)=>a.noteId.localeCompare(b.noteId))]);
 const summary={sourcePageId:sourceId,targetPageId:targetId,sourceName:source.dutyName,targetName:target.dutyName,sourceCount:sourceRuns.length,targetCount:targetRuns.length,clearCount:nextRuns.size,sameDates:sameDates.sort(),overflow:overflow.sort(),aliases,notes:[...sourceNotes,...targetNotes].filter(n=>!n.deleted).length,images:[...nextRuns.values()].reduce((n,r)=>n+r.imagePaths.length,0),previewToken:token};
 const changes=[...pageUpdates,...updates,...noteUpdates];
 need(changes.length+4<=400&&Buffer.byteLength(JSON.stringify(changes))<=4*1024*1024,'合併資料超過安全交易上限，未寫入任何資料','failed-precondition');
 return {summary,pageUpdates,runUpdates:updates,noteUpdates};
}

function handlers({db,bucket,Timestamp,accounts,admin,need,sharp,media}){
 const ref=(c,k)=>db.collection(c).doc(k);
 const current=()=>new Date().toISOString();
 const expiry=()=>Timestamp.fromMillis(Date.now()+90*86400000);
 const get=(tx,c,k)=>tx.get(ref(c,k)).then(data);
 const rows=async(tx,name)=>(await tx.get(db.collection(name))).docs.map(x=>x.data());
 const mergePlan=async(tx,fields)=>{const [pages,runs,notes]=await Promise.all(['adventurePages','adventureRuns','adventureNotes'].map(n=>rows(tx,n)));return planPageMerge(pages,runs,notes,fields.sourcePageId,fields.targetPageId,need);};
 const canWrite=async(req,pid)=>{
  await accounts.identity(req,pid);
  const w=data(await ref('adventureWriters',pid).get());
  need(w?.enabled===true,'沒有冒險手帳寫入權限','permission-denied');
 };
 async function verified(tx,req,pid,isAdmin){
  if(isAdmin){
   need(req.auth?.token?.firebase?.sign_in_provider==='google.com'&&(await get(tx,'adminAccess',req.auth.uid))?.enabled===true,'管理者權限已撤銷','permission-denied');return null;
  }
  const [p,a,w]=await tx.getAll(ref('players',pid),ref('adventurerAccounts',pid),ref('adventureWriters',pid)),player=data(p),account=data(a);
  need(active(player)&&account?.enabled===true&&account.uid===req.auth.uid&&account.epoch===req.auth.token.urcEpoch&&req.auth.token.urcPlayer===pid&&data(w)?.enabled===true,'帳號或寫入權限已變更','permission-denied');return player;
 }
 function audit(req,action,recordId,pid,when){
  let ip=req.rawRequest?.ip||req.rawRequest?.socket?.remoteAddress||'';if(!isIP(ip))ip=null;
  return {scope:'adventure',action,recordId,playerId:pid||null,uid:req.auth.uid,ip,createdAt:when,expireAt:expiry()};
 }
 const noteDTO=(n,editable)=>({noteId:n.noteId,authorId:n.authorId,authorName:n.authorName,content:n.content,revision:n.revision,editable,createdAt:n.createdAt});
 async function list(req){
  const pid=req.data?.playerId||'';
  const uid=await accounts.identity(req,pid,false),isAdmin=await admin(req);
  return db.runTransaction(async tx=>{
   const allowed=!!uid&&(await get(tx,'adventureWriters',pid))?.enabled===true;
   const [ps,rs,ns]=await Promise.all(['adventurePages','adventureRuns','adventureNotes'].map(n=>tx.get(db.collection(n))));
   const allPages=ps.docs.map(x=>x.data());
   const archived=new Set(allPages.filter(p=>p.redirectTo).map(p=>p.pageId));
   const pages=ps.docs.filter(x=>!archived.has(x.id)).map(x=>{const p=x.data();return {pageId:x.id,category:p.category,dutyName:p.dutyName,aliases:p.aliases||[],firstClearDate:null,clearCount:0,runs:[],notes:[]};});
   const pm=new Map(pages.map(p=>[p.pageId,p])),rm=new Map();
   for(const doc of rs.docs){
    const r=doc.data();if(archived.has(r.pageId))continue;const p=pm.get(r.pageId);need(p,'手帳資料關聯異常','failed-precondition');
    const run={runId:doc.id,date:r.date,isFirstClear:r.isFirstClear===true,imageCount:(r.imagePaths||[]).length,participants:r.participants.map(x=>({playerId:x.playerId,displayName:x.displayName,job:x.job,role:x.role,jobs:[...new Set([...(x.jobs||[]),x.job])]})),notes:[]};
    p.runs.push(run);rm.set(doc.id,{run,pageId:r.pageId});
    if(run.isFirstClear&&(!p.firstClearDate||r.date<p.firstClearDate))p.firstClearDate=r.date;
   }
   for(const doc of ns.docs){
    const n=doc.data();if(n.deleted)continue;
    const p=pm.get(n.pageId);need(p,'手帳心得關聯異常','failed-precondition');
    const dto=noteDTO(n,isAdmin||allowed&&n.authorId===pid);
    if(n.runId){const r=rm.get(n.runId);need(r?.pageId===n.pageId,'手帳心得場次異常','failed-precondition');r.run.notes.push(dto);}
    else p.notes.push(dto);
   }
   for(const p of pages){p.clearCount=p.runs.length;p.notes.sort(sortedNotes);p.runs.forEach(r=>r.notes.sort(sortedNotes));}
   return {pages};
  },{readOnly:true});
 }
 async function image(req){
  const {runId,index}=req.data||{};need(validId(runId),'場次識別碼錯誤');
  // Public reading is identical to the public journal list; never expose Storage paths.
  await accounts.identity(req,req.data?.playerId||'',false);
  const r=data(await ref('adventureRuns',runId).get());
  need(r&&Number.isInteger(index)&&index>=0&&index<(r.imagePaths||[]).length,'照片不存在','not-found');
  const path=r.imagePaths[index];
  if(!imagePath(runId,path)){
   const originId=imageOrigin(path);need(originId,'照片路徑錯誤','failed-precondition');
   const origin=data(await ref('adventureRuns',originId).get());need(origin,'照片來源不存在','failed-precondition');
   const [p,q]=await Promise.all([ref('adventurePages',r.pageId).get(),ref('adventurePages',origin.pageId).get()]);
   const pages=new Map([p,q].filter(x=>x.exists).map(x=>[x.id,x.data()]));
   need(validRunImage(r,path,new Map([[originId,origin]]),pages),'照片來源關聯錯誤','failed-precondition');
  }
  const [buf]=await bucket().file(path).download();
  need(buf.length>0&&buf.length<=500000&&buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP','照片格式或大小錯誤','failed-precondition');
  return {base64:buf.toString('base64')};
 }
 async function prepareImages(images,runId,paths,tickets){
  // Unique immutable object names: index comes from the run's ordered imagePaths.
  for(const encoded of images){
   const b=Buffer.from(encoded,'base64');
   need(b.length>0&&b.length<=500000&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP','僅接受 500KB 以下 WebP');
   let m,out;
   try{
    m=await sharp(b,{limitInputPixels:1920*1920}).metadata();
    need(m.format==='webp'&&m.width>0&&m.height>0&&m.width<=1920&&m.height<=1920&&(m.pages||1)===1,'照片尺寸超過限制或含動畫');
    out=await sharp(b,{limitInputPixels:1920*1920}).webp({quality:82}).toBuffer();
    if(out.length>500000)out=await sharp(b,{limitInputPixels:1920*1920}).webp({quality:60}).toBuffer();
   }catch(e){if(e.code==='invalid-argument')throw e;need(false,'無法讀取 WebP 照片');}
   need(out.length<=500000,'照片壓縮後仍超過500KB');
   const path='adventure/'+runId+'/'+randomUUID()+'.webp';
   tickets.push(...await media.snapshot([path]));paths.push(path);
   await bucket().file(path).save(out,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType:'image/webp',cacheControl:'private,no-store'}});
  }
 }
 async function write(req){
  const d=req.data||{},op=d.action,pid=d.playerId||'';
  need(d.contract===CONTRACT,'請更新冒險手帳頁面');
  need(uuid(d.requestId),'請求識別碼錯誤');
  const adminOp=['adminSetWriter','adminListWriters','adminEdit','adminDelete','adminMergePreview','adminMergePages'].includes(op);
  // An authenticated Google administrator can moderate through the same note actions.
  const isAdmin=adminOp||(['editNote','deleteNote'].includes(op)&&await admin(req));
  if(isAdmin)need(await admin(req),'未授權','permission-denied');else{need(validId(pid),'玩家識別碼錯誤');await canWrite(req,pid);}
  need(['createRun','addNote','editNote','deleteNote','adminSetWriter','adminListWriters','adminEdit','adminDelete','adminMergePreview','adminMergePages'].includes(op),'不支援操作');
  if(op==='adminListWriters'){
   const snap=await db.collection('adventureWriters').get();
   return {writers:snap.docs.map(x=>({playerId:x.id,enabled:x.data().enabled===true}))};
  }
  let fields={};
  if(op==='createRun')fields=cleanRun(d,need);
  else if(op==='addNote'){
   need(validId(d.pageId)&&(d.runId===null||validId(d.runId)),'心得關聯錯誤');fields={pageId:d.pageId,runId:d.runId,content:text(d.content,5000,need)};
  }else if(op==='adminMergePreview'||op==='adminMergePages'){
   need(validId(d.sourcePageId)&&validId(d.targetPageId)&&d.sourcePageId!==d.targetPageId,'副本識別碼錯誤');
   fields={sourcePageId:d.sourcePageId,targetPageId:d.targetPageId};
   if(op==='adminMergePages'){need(typeof d.previewToken==='string'&&/^[a-f0-9]{64}$/.test(d.previewToken),'請先預覽合併結果');fields.previewToken=d.previewToken;}
   else return db.runTransaction(async tx=>{await verified(tx,req,pid,true);await tx.get(ref('siteMeta','main'));return (await mergePlan(tx,fields)).summary;},{readOnly:true});
  }else if(op==='adminSetWriter'){
   need(validId(d.targetPlayerId)&&typeof d.enabled==='boolean','名單設定錯誤');fields={targetPlayerId:d.targetPlayerId,enabled:d.enabled};
  }else{
   need(validId(d.noteId)&&Number.isSafeInteger(d.revision)&&d.revision>=1,'心得識別碼或版本錯誤');
   fields={noteId:d.noteId,revision:d.revision};
   if(op==='editNote'||op==='adminEdit')fields.content=text(d.content,5000,need);
  }
  const scope=isAdmin?'admin_'+req.auth.uid:pid,receiptId=id('advreq',scope,d.requestId.toLowerCase()),receipt=ref('adventureRequests',receiptId);
  const payloadDigest=digest([op,fields]);
  const when=current(),noteId=id('advnote',receiptId);
  const prior=data(await receipt.get());
  if(prior){need(prior.payloadDigest===payloadDigest,'不同操作不可共用 requestId','already-exists');return prior.result;}
  const paths=[],tickets=[];
  let uploadRunId=null;
  try{
   if(op==='createRun'&&fields.images.length){
    const pages=(await db.collection('adventurePages').get()).docs.map(x=>x.data());
    const existing=findDuty(pages,fields.category,fields.dutyName,need);
    uploadRunId=runKey(existing?.pageId||pageKey(fields.category,fields.dutyName),fields.date);
    await prepareImages(fields.images,uploadRunId,paths,tickets);
   }
   const outcome=await db.runTransaction(async tx=>{
    const actor=await verified(tx,req,pid,isAdmin);
    const previous=await tx.get(receipt);
    // Read meta to conflict with a concurrent backup restore.
    const meta=await tx.get(ref('siteMeta','main'));
    if(previous.exists){need(previous.data().payloadDigest===payloadDigest,'不同操作不可共用 requestId','already-exists');return {result:previous.data().result,duplicate:true};}
    let result;
    const writes=[];
    const create=(c,k,v)=>writes.push(()=>tx.create(ref(c,k),v));
    const put=(c,k,v)=>writes.push(()=>tx.set(ref(c,k),v));
    // Serializes name changes with other writes and backup restore.
    const bumpNames=()=>writes.push(()=>tx.update(ref('siteMeta','main'),{adventureNameRevision:(meta.data()?.adventureNameRevision||0)+1}));
    const newNote=(pageId,runId,content)=>create('adventureNotes',noteId,{noteId,pageId,runId,authorId:actor.playerId,authorName:actor.displayName,content,createdAt:when,updatedAt:when,revision:1,deleted:false});
    if(op==='createRun'){
     const pages=await rows(tx,'adventurePages'),p=findDuty(pages,fields.category,fields.dutyName,need);
     const pageId=p?.pageId||pageKey(fields.category,fields.dutyName),runId=runKey(pageId,fields.date);
     need(!uploadRunId||uploadRunId===runId,'副本名稱已變更，請重新整理後再送出','aborted');
     const [r,all]=await Promise.all([get(tx,'adventureRuns',runId),tx.get(db.collection('players'))]);
     need(p||!pages.some(x=>x.pageId===pageId),'副本名稱已被合併，請重新整理','aborted');
     need(!r||p&&r.pageId===pageId&&r.date===fields.date,'場次資料異常','failed-precondition');
     const {newPlayers,parts}=resolvePlayers(fields.participants,all.docs.map(x=>x.data()),need,when);
     const imagePaths=[...(r?.imagePaths||[]),...paths];need(imagePaths.length<=5,'合併後每場最多五張照片');
     if(tickets.length)await media.verify(tx,tickets);
     for(const player of newPlayers)create('players',player.playerId,player);
     if(!p){create('adventurePages',pageId,{pageId,category:fields.category,dutyName:fields.dutyName,createdAt:when,createdBy:pid});bumpNames();}
     put('adventureRuns',runId,{runId,pageId,date:fields.date,isFirstClear:!!r?.isFirstClear||fields.isFirstClear,participants:mergeParts(r?.participants,parts),imagePaths,createdAt:r?.createdAt||when,createdBy:r?.createdBy||pid,updatedAt:when});
     if(fields.note)newNote(pageId,runId,fields.note);
     result={ok:true,pageId,runId,merged:!!r,dutyName:p?.dutyName||fields.dutyName};
    }else if(op==='addNote'){
     const pages=await rows(tx,'adventurePages'),p=canonicalPage(pages,fields.pageId,need);
     let runId=null;
     if(fields.runId){
      const r=await get(tx,'adventureRuns',fields.runId);
      need(r&&canonicalPage(pages,r.pageId,need).pageId===p.pageId,'場次不屬於此頁面','not-found');
      runId=runKey(p.pageId,r.date);const target=await get(tx,'adventureRuns',runId);
      need(target?.pageId===p.pageId,'場次關聯錯誤','failed-precondition');
     }
     newNote(p.pageId,runId,fields.content);result={ok:true,noteId};
    }else if(op==='adminMergePages'){
     const plan=await mergePlan(tx,fields);
     need(plan.summary.previewToken===fields.previewToken,'資料已更新，請重新預覽合併結果','aborted');
     need(!plan.summary.overflow.length,'同日合併後每場最多五張照片，請先處理圖片','failed-precondition');
     for(const p of plan.pageUpdates)put('adventurePages',p.pageId,p);
     for(const r of plan.runUpdates)put('adventureRuns',r.runId,r);
     for(const n of plan.noteUpdates)put('adventureNotes',n.noteId,n);
     bumpNames();result={ok:true,pageId:fields.targetPageId,clearCount:plan.summary.clearCount,merged:true};
    }else if(op==='adminSetWriter'){
     const p=await get(tx,'players',fields.targetPlayerId);need(p&&(!fields.enabled||active(p)),'玩家不存在或未啟用');
     put('adventureWriters',fields.targetPlayerId,{enabled:fields.enabled,updatedAt:when});result={ok:true};
    }else{
     const n=await get(tx,'adventureNotes',fields.noteId);
     need(n&&!n.deleted,'心得不存在','not-found');
     need(isAdmin||n.authorId===actor.playerId,'只能修改或刪除自己的心得','permission-denied');
     need(n.revision===fields.revision,'心得已變更，請重新整理後再試','aborted');
     const deleting=op==='deleteNote'||op==='adminDelete';
     put('adventureNotes',n.noteId,{...n,content:deleting?'':fields.content,deleted:deleting,revision:n.revision+1,updatedAt:when});
     result=deleting?{ok:true}:{ok:true,revision:n.revision+1};
    }
    writes.forEach(f=>f());
    tx.create(receipt,{requestRecordId:receiptId,payloadDigest,result,createdAt:when});
    tx.create(db.collection('privateAudit').doc(),audit(req,op,result.runId||fields.noteId||result.noteId||fields.targetPlayerId||fields.targetPageId||'',pid,when));
    return {result,duplicate:false};
   });
   if(outcome.duplicate&&paths.length)await media.cleanup(paths);
   return outcome.result;
  }catch(e){
   // The existing media guard checks durable references and fences transactions before deleting.
   // A failed or ambiguous commit must never delete images attached to a committed run.
   if(paths.length)await media.cleanup(paths).catch(()=>{});
   throw e;
  }
 }
 return {list,write,image};
}
module.exports={handlers,CONTRACT,CATEGORIES,JOBS,ROLES,validDate,pageKey,runKey,guestKey,imagePath,imageOrigin,validRunImage,dutyKey,dutyNames,planPageMerge,mergeParts,cleanRun,resolvePlayers};
