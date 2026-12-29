'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const A=require('../functions/adventure'),B=require('../functions/backup-policy'),MA=require('../functions/media-control'),{makeAccounts}=require('../functions/account');
const {createBackupHandler}=require('../functions/backup');
const sharp=require(require.resolve('sharp',{paths:[require('node:path').join(__dirname,'../functions')]}));
const imageMock=require('./media-mock.cjs');
class Timestamp{constructor(seconds,nanoseconds=0){this.seconds=seconds;this.nanoseconds=nanoseconds}toMillis(){return this.seconds*1000+this.nanoseconds/1e6}static fromMillis(v){return new Timestamp(Math.floor(v/1000),Math.floor(v%1000)*1e6)}static now(){return this.fromMillis(Date.now())}}
const docs=new Map(),files=new Map();
const snap=k=>({id:k.split('/').at(-1),exists:docs.has(k),data:()=>docs.get(k),ref:ref(k)});
const ref=k=>({key:k,get:async()=>snap(k),create:async v=>{assert(!docs.has(k));docs.set(k,v)}});
function query(name,filters=[],limit=Infinity,ordered=false,after=null){
 const o={doc:(key=randomUUID())=>ref(name+'/'+key),where:(...f)=>query(name,[...filters,f],limit,ordered,after),limit:n=>query(name,filters,n,ordered,after),orderBy:()=>query(name,filters,limit,true,after),startAfter:x=>query(name,filters,limit,ordered,x.id),
 get:async()=>{let items=[...docs.keys()].filter(k=>k.startsWith(name+'/')&&k.split('/').length===2).map(snap);
 for(const [field,op,v] of filters)items=items.filter(x=>{const val=field.split('.').reduce((a,k)=>a?.[k],x.data());return op==='=='?val===v:op==='array-contains'?val?.includes?.(v):op==='>='?val>=v:op==='<='?val<=v:false;});
 if(ordered)items.sort((a,b)=>(b.data().createdAt||'').localeCompare(a.data().createdAt||''));if(after)items=items.slice(items.findIndex(x=>x.id===after)+1);items=items.slice(0,limit);return {docs:items,size:items.length,empty:items.length===0};}};
 return o;
}
const write=(ops,method,r,v)=>ops.push(()=>{if(method==='create')assert(!docs.has(r.key));docs.set(r.key,method==='update'?{...docs.get(r.key),...v}:v)});
let queue=Promise.resolve();
// Serial mock transaction: tests real handler logic and read-before-write discipline,
// not Firestore's network, rules or contention algorithm.
const db={collection:query,getAll:async(...rs)=>rs.map(r=>snap(r.key)),runTransaction:(fn,o)=>{const task=queue.then(async()=>{const ops=[];const tx={getAll:async(...rs)=>{assert.equal(ops.length,0);return db.getAll(...rs)},get:async r=>{assert.equal(ops.length,0,'all reads precede writes');return r.get()},...Object.fromEntries(['set','create','update'].map(m=>[m,(r,v)=>write(ops,m,r,v)]))};const out=await fn(tx);if(o?.readOnly)assert.equal(ops.length,0);ops.forEach(x=>x());return out});queue=task.catch(()=>{});return task},batch:()=>{const ops=[];return {create:(r,v)=>write(ops,'create',r,v),commit:async()=>ops.forEach(x=>x())}}};
const bucketObj=imageMock(files),bucket=()=>bucketObj,media=MA.controls({db,bucket});
const need=(v,m,code='invalid-argument')=>{if(!v)throw Object.assign(Error(m),{code});return v};
const auth=pid=>({uid:'uid-'+pid,token:{firebase:{sign_in_provider:'custom'},urcPlayer:pid,urcEpoch:'e'}});
const adminAuth={uid:'admin',token:{firebase:{sign_in_provider:'google.com'}}};
const admin=async req=>req.auth?.token?.firebase?.sign_in_provider==='google.com'&&docs.get('adminAccess/'+req.auth.uid)?.enabled===true;
const accounts=makeAccounts({db,Timestamp,need,admin,now:()=>new Date().toISOString(),days:n=>Timestamp.fromMillis(Date.now()+n*86400000),token:async()=>{throw Error('unused')}});
const h=A.handlers({db,bucket,Timestamp,accounts,admin,need,sharp,media});
const put=(k,v)=>docs.set(k,v),rows=c=>[...docs].filter(([k])=>k.split('/')[0]===c).map(([k,v])=>({collection:c,id:k.slice(c.length+1),data:v}));
const list=pid=>h.list({auth:pid?auth(pid):null,data:{playerId:pid||''}});
const req=(pid,extra,id=randomUUID())=>({auth:auth(pid),rawRequest:{ip:'192.0.2.1'},data:{playerId:pid,contract:'ADV-1',requestId:id,...extra}});
const call=(pid,d,id)=>h.write(req(pid,d,id));
const adm=(d,id=randomUUID())=>h.write({auth:adminAuth,data:{contract:'ADV-1',requestId:id,...d}});
const bad=(p,code)=>assert.rejects(p,e=>e.code===code);
(async()=>{
 for(const [k,name] of [['a','非典型小可愛'],['b','心黎'],['c','未授權']]){
  put('players/'+k,{playerId:k,displayName:name,aliases:[],active:true,memberType:'member'});
  put('adventurerAccounts/'+k,{enabled:true,uid:'uid-'+k,epoch:'e'});
 }
 put('adminAccess/admin',{enabled:true});put('adventureWriters/a',{enabled:true});put('adventureWriters/b',{enabled:true});
 put('siteMeta/main',{schemaVersion:1,coreContractVersion:'CORE-1',jobGroups:Array.from({length:21},(_,i)=>({jobs:['JOB'+i]}))});
 const pic=await sharp({create:{width:8,height:8,channels:3,background:'#994433'}}).webp().toBuffer();
 const image=pic.toString('base64');
 const base={action:'createRun',category:'滅本',date:'2026-12-28',isFirstClear:true,participants:[{displayName:'非典型小可愛',role:'MT',job:'騎士'}],note:'保留頁心得',images:[image]};
 const targetId=randomUUID();
 const target=await call('a',{...base,dutyName:'滅暗雲'},targetId);
 const sourceRequest=randomUUID(),sourceData={...base,dutyName:'滅暗黑之雲',participants:[{displayName:'非典型小可愛',role:'ST',job:'戰士'},{displayName:'心黎',role:'H2',job:'學者'}],note:'來源頁心得'};
 const source=await call('b',sourceData,sourceRequest);
 await call('b',{...sourceData,date:'2026-12-20',note:'較早心得'});
 await call('b',{action:'addNote',pageId:source.pageId,runId:null,content:'全頁心得'});
 const cross=await call('a',{...base,category:'幻本',dutyName:'滅暗雲',note:null,images:[]});
 const payload={sourcePageId:source.pageId,targetPageId:target.pageId};
 const preview=async (p=payload)=>adm({action:'adminMergePreview',...p});
 const commit=(p,v,id)=>adm({action:'adminMergePages',...p,previewToken:v.previewToken},id);
 await bad(call('a',{action:'adminMergePreview',...payload}),'permission-denied');
 await bad(call('a',{action:'adminMergePages',...payload,previewToken:'a'.repeat(64)}),'permission-denied');
 await bad(preview({sourcePageId:source.pageId,targetPageId:cross.pageId}),'failed-precondition');
 const p0=await preview();
 assert.equal(p0.clearCount,2);assert.deepEqual(p0.sameDates,['2026-12-28']);assert.equal(p0.notes,4);assert.equal(p0.images,3);
 const backup=createBackupHandler({db,bucket,Timestamp,admin,need,sharp,project:'test-adv'}),bk=d=>backup({auth:adminAuth,data:d});
 const old=(await bk({action:'snapshot'})).archive;
 // Preview invalidated if a new note arrives; no partial writes.
 await call('a',{action:'addNote',pageId:target.pageId,runId:target.runId,content:'後來追加'});
 await bad(commit(payload,p0),'aborted');assert(!(docs.get('adventurePages/'+source.pageId).redirectTo));
 const p=await preview(),mergeRequest=randomUUID(),out=await commit(payload,p,mergeRequest);
 assert.deepEqual(await commit(payload,p,mergeRequest),out);assert.equal(out.clearCount,2);
 let page=(await list('a')).pages.find(x=>x.pageId===target.pageId);
 assert.equal(page.clearCount,2);assert(page.aliases.includes('滅暗黑之雲'));assert(!(await list('')).pages.some(x=>x.pageId===source.pageId));
 let run=page.runs.find(r=>r.date===base.date);
 assert.equal(run.imageCount,2);assert.equal(run.participants.length,2);
 assert.deepEqual(run.participants.find(x=>x.playerId==='a').jobs,['騎士','戰士']);
 assert.equal(run.participants.find(x=>x.playerId==='a').job,'騎士');assert.equal(run.participants.find(x=>x.playerId==='a').role,'MT');
 assert(run.notes.some(n=>n.content==='來源頁心得'&&n.authorId==='b'&&!n.editable));assert(page.notes.some(n=>n.content==='全頁心得'&&n.authorId==='b'));
 const sourceNote=run.notes.find(n=>n.content==='來源頁心得');await bad(call('a',{action:'editNote',noteId:sourceNote.noteId,revision:1,content:'錯誤'}),'permission-denied');
 assert.deepEqual(await call('b',sourceData,sourceRequest),source);
 assert.equal(files.size,3);
 for(const r of page.runs)for(let i=0;i<r.imageCount;i++)assert((await h.image({data:{runId:r.runId,index:i}})).base64);
 // An old page and run ID can still be used to append a note to the canonical page.
 await call('b',{action:'addNote',pageId:source.pageId,runId:source.runId,content:'舊連結留言'});
 const alias=await call('b',{...sourceData,dutyName:'滅 暗黑之雲',note:null,images:[image]});
 assert.equal(alias.pageId,target.pageId);assert.equal(alias.runId,target.runId);assert(alias.merged);
 page=(await list('')).pages.find(x=>x.pageId===target.pageId);
 assert.equal(page.clearCount,2);assert.equal(page.runs.find(r=>r.date===base.date).imageCount,3);
 assert(page.runs.find(r=>r.date===base.date).notes.some(n=>n.content==='舊連結留言'));
 // A second merge flattens the redirects. Images from both earlier pages still work.
 const third=await call('a',{...base,dutyName:'暗雲殲滅戰',note:null,images:[image]});
 const p2={sourcePageId:target.pageId,targetPageId:third.pageId};
 await commit(p2,await preview(p2));
 assert.equal(docs.get('adventurePages/'+source.pageId).redirectTo,third.pageId);
 const chain=(await list('')).pages.find(x=>x.pageId===third.pageId);
 assert.equal(chain.clearCount,2);assert(chain.aliases.includes('滅暗雲'));assert(chain.aliases.includes('滅暗黑之雲'));
 for(const r of chain.runs)for(let i=0;i<r.imageCount;i++)assert((await h.image({data:{runId:r.runId,index:i}})).base64);
 const name=await call('a',{...base,dutyName:'滅暗黑之雲',images:[],note:null});
 assert.equal(name.pageId,third.pageId);
 const fourth=await call('a',{...base,dutyName:'另名測試',note:null,images:[image,image]});
 const p3={sourcePageId:fourth.pageId,targetPageId:third.pageId};
 const over=await preview(p3);assert.deepEqual(over.overflow,['2026-12-28']);
 await bad(commit(p3,over),'failed-precondition');assert(!docs.get('adventurePages/'+fourth.pageId).redirectTo);
 // The old backup cannot undo the redirect or lose the migrated notes.
 const current=(await bk({action:'snapshot'})).archive;
 assert.throws(()=>B.plan(current,old,'overlay'));
 const Z=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(process.argv[2])).toString('base64'));
 const exported=await Z.exportBackup(bk),saved=await Z.inspectZip(exported.blob,'test-adv');
 assert.equal(saved.media.length,files.size);
 const restorePath=saved.media[0].path;files.delete(restorePath);
 const partial=await Z.previewBackup(bk,saved,'missing'),safety=await Z.exportBackup(bk,{safety:true});
 await Z.restoreBackup(bk,saved,partial,safety);assert(files.has(restorePath));
 for(const r of chain.runs)for(let i=0;i<r.imageCount;i++)assert((await h.image({data:{runId:r.runId,index:i}})).base64);
 // Untrusted backup may not attach an image from an unrelated run.
 const broken=structuredClone(current),runRecord=broken.records.find(r=>r.collection==='adventureRuns'&&r.id===A.runKey(third.pageId,base.date)),otherRun=broken.records.find(r=>r.collection==='adventureRuns'&&r.data.pageId===fourth.pageId);
 runRecord.data.imagePaths=[otherRun.data.imagePaths[0]];
 assert.throws(()=>B.validate(broken,'test-adv'),/冒險圖片索引錯誤/);
 console.log('PASS: admin-only preview/atomic merge, stale preview rejection, exact alias normalization, same-day deduplication, player jobs, notes/attribution, both original and canonical images, old IDs/retries, redirect flattening, overflow protection, backup/restore and invalid image provenance.');
 console.log('NOT a live Firebase/emulator/Rules test.');
})().catch(e=>{console.error(e);process.exitCode=1});
