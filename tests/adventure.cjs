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
  put('players/'+k,{playerId:k,displayName:name,aliases:k==='a'?['小可愛']:[],active:true,memberType:'member'});
  put('adventurerAccounts/'+k,{enabled:true,uid:'uid-'+k,epoch:'e'});
 }
 put('adminAccess/admin',{enabled:true});put('adventureWriters/a',{enabled:true});put('adventureWriters/b',{enabled:true});
 put('siteMeta/main',{schemaVersion:1,coreContractVersion:'CORE-1',jobGroups:Array.from({length:21},(_,i)=>({jobs:['JOB'+i]}))});
 const pic=await sharp({create:{width:8,height:8,channels:3,background:'#994433'}}).webp().toBuffer();
 const base={action:'createRun',category:'極本',dutyName:'測試副本',date:'2026-12-29',isFirstClear:false,participants:[{displayName:'小可愛',role:'MT',job:'騎士'},{displayName:'外援甲',role:'D3',job:'舞者'}],note:'第一句',images:[pic.toString('base64')],authorId:'b',authorName:'偽造'};
 await bad(h.write({...req('a',base),auth:auth('b')}),'unauthenticated');
 await bad(call('c',base),'permission-denied');
 await bad(call('a',{...base,date:'2026-02-30'}),'invalid-argument');
 await bad(call('a',{...base,category:'絕本'}),'invalid-argument');
 await bad(call('a',{...base,participants:[{displayName:'小可愛',role:'MT',job:'錯誤'}]}),'invalid-argument');
 await bad(call('a',{...base,images:['dGVzdA==']}),'invalid-argument');
 await bad(call('a',{...base,images:[Buffer.alloc(500001).toString('base64')]}),'invalid-argument');
 assert.equal(rows('adventurePages').length,0);
 const reqId=randomUUID();
 const [first,replay]=await Promise.all([call('a',base,reqId),call('a',base,reqId)]);
 assert.deepEqual(first,replay);assert.equal(first.merged,false);
 assert.equal(rows('adventurePages').length,1);assert.equal(rows('adventureRuns').length,1);assert.equal(rows('adventureNotes').length,1);assert.equal(files.size,1);
 await bad(call('a',{...base,note:'changed'},reqId),'already-exists');
 const again=await call('b',{...base,isFirstClear:true,participants:[{displayName:'非典型小可愛',role:'ST',job:'戰士'},{displayName:'心黎',role:'D2',job:'武僧'}],note:'第二句'});
 assert.equal(again.merged,true);assert.equal(again.runId,first.runId);
 let p=(await list('a')).pages[0],r=p.runs[0];
 assert.equal(p.clearCount,1);assert.equal(p.firstClearDate,base.date);assert.equal(r.imageCount,2);assert.equal(r.participants.length,3);
 assert.deepEqual(r.participants.find(x=>x.playerId==='a').jobs,['騎士','戰士']);
 assert.equal(r.participants.find(x=>x.playerId==='a').job,'戰士');
 assert.equal(rows('players').find(x=>x.data.displayName==='外援甲').data.active,false);
 assert.equal(rows('players').find(x=>x.data.displayName==='外援甲').data.source,'adventure');
 assert.equal(rows('raidMembers').length,0);
 assert.equal(r.notes.find(n=>n.content==='第一句').authorName,'非典型小可愛');
 const own=r.notes.find(n=>n.authorId==='a'),other=r.notes.find(n=>n.authorId==='b');
 assert.equal(own.editable,true);assert.equal(other.editable,false);assert.equal((await list('')).pages[0].runs[0].notes.every(n=>!n.editable),true);
 await bad(call('a',{action:'editNote',noteId:other.noteId,content:'no',revision:1}),'permission-denied');
 await bad(call('a',{action:'deleteNote',noteId:other.noteId,revision:1}),'permission-denied');
 const editId=randomUUID(),edit={action:'editNote',noteId:own.noteId,content:'修改',revision:1};
 assert.deepEqual(await call('a',edit,editId),{ok:true,revision:2});assert.deepEqual(await call('a',edit,editId),{ok:true,revision:2});
 await bad(call('a',edit),'aborted');
 const add={action:'addNote',pageId:first.pageId,runId:first.runId,content:'追加'},addId=randomUUID();
 const added=await call('a',add,addId);assert.deepEqual(await call('a',add,addId),added);
 await call('a',{action:'deleteNote',noteId:added.noteId,revision:1});
 assert(!(await list('a')).pages[0].runs[0].notes.some(n=>n.noteId===added.noteId));
 await adm({action:'adminEdit',noteId:other.noteId,revision:1,content:'管理者修正'});
 await adm({action:'adminSetWriter',targetPlayerId:'a',enabled:false});
 await bad(call('a',add),'permission-denied');assert.equal((await list('a')).pages[0].runs[0].notes.every(n=>!n.editable),true);
 await adm({action:'adminSetWriter',targetPlayerId:'a',enabled:true});
 assert.equal((await adm({action:'adminListWriters'})).writers.find(x=>x.playerId==='a').enabled,true);
 const publicPic=await h.image({data:{runId:first.runId,index:0,playerId:''}});
 assert.equal((await sharp(Buffer.from(publicPic.base64,'base64')).metadata()).format,'webp');
 await bad(h.image({data:{runId:first.runId,index:5}}),'not-found');
 await bad(call('a',{...base,images:Array(4).fill(pic.toString('base64'))}),'invalid-argument');
 assert.equal(files.size,2);
 const fill={...base,note:null,images:Array(3).fill(pic.toString('base64'))},fillId=randomUUID();
 const both=await Promise.all([call('a',fill,fillId),call('a',fill,fillId)]);
 assert.deepEqual(both[0],both[1]);assert.equal(files.size,5);
 await bad(call('a',{...base,note:null,images:[pic.toString('base64')]}),'invalid-argument');
 assert.equal(files.size,5);
 await call('a',{...base,category:'幻本',note:null,images:[]});
 await call('a',{...base,date:'2026-12-30',note:null,images:[]});
 assert.equal((await list('')).pages.length,2);assert.equal((await list('')).pages.find(x=>x.category==='極本').clearCount,2);
 assert(rows('privateAudit').every(x=>x.data.expireAt.toMillis()>Date.now()+89*86400000));
 assert(rows('privateAudit').some(x=>x.data.ip==='192.0.2.1'));
 console.log('PASS: authenticated write grants, public read, server attribution, same-day merge, 2 jobs/1 visit, guest isolation, identical retry, changed payload rejection, concurrent duplicate (serialized mock), add/edit/delete and stale revision, admin moderation and allowlist, real WebP encoding/readback, image limit, date/category separation');
 // Use the actual backup callable, actual ZIP implementation and mock Firestore/Storage.
 const Z=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(process.argv[2])).toString('base64'));
 const backup=createBackupHandler({db,bucket,Timestamp,admin,need,sharp,project:'test-adv'});
 const backupCall=data=>backup({auth:adminAuth,data});
 const exported=await Z.exportBackup(backupCall),source=await Z.inspectZip(exported.blob,'test-adv');
 assert.equal(source.media.length,5);assert(source.media.every(x=>x.path.startsWith('adventure/')));
 for(const c of ['adventurePages','adventureRuns','adventureNotes','adventureRequests'])assert(source.archive.records.some(x=>x.collection===c));
 assert(!source.archive.records.some(x=>['adventureWriters','privateAudit','adventurerAccounts'].includes(x.collection)));
 // Missing media restore via existing safety/prepare/stage/commit protocol.
 const path=source.media[0].path;files.delete(path);
 const partial=await Z.previewBackup(backupCall,source,'missing');
 const safety=await Z.exportBackup(backupCall,{safety:true});
 await Z.restoreBackup(backupCall,source,partial,safety);
 assert(files.has(path));
 // Old backup leaves all journal docs untouched. Older note cannot overwrite a deletion or edit.
 const current=(await backupCall({action:'snapshot'})).archive;
 const old={...current,records:current.records.filter(x=>!x.collection.startsWith('adventure'))};
 assert.equal(B.plan(current,old,'missing').result.length,current.records.length);
 const stale=structuredClone(current),n=stale.records.find(x=>x.collection==='adventureNotes'&&x.id===own.noteId);n.data.revision=1;n.data.content='old';
 assert.throws(()=>B.plan(current,stale,'overlay'),/不可回溯/);
 const unsafe=source.archive.records.find(x=>x.collection==='adventureRuns'&&x.data.imagePaths.length);
 const copied=structuredClone(current);copied.records.find(x=>x.collection==='adventureRuns'&&x.id===unsafe.id).data.imagePaths=['capsule/x/y.webp'];
 assert.throws(()=>B.validate(copied,'test-adv'),/冒險圖片/);
 await media.cleanup([path]);assert(files.has(path));
 // Restore the complete journal into a simulated same-project database after all journal
 // records and images have been removed together. Keep credentials and writer grants live.
 for(const [key] of docs)if(/^adventure(?:Pages|Runs|Notes|Requests)\//.test(key))docs.delete(key);
 for(const [key] of files)if(key.startsWith('adventure/'))files.delete(key);
 const emptyPreview=await Z.previewBackup(backupCall,source,'missing');
 const emptySafety=await Z.exportBackup(backupCall,{safety:true});
 await Z.restoreBackup(backupCall,source,emptyPreview,emptySafety);
 assert.equal((await list('a')).pages.find(x=>x.category==='極本').clearCount,2);
 assert.equal((await list('a')).pages.find(x=>x.category==='極本').runs.find(x=>x.runId===first.runId).participants.find(x=>x.playerId==='a').jobs.length,2);
 assert.equal(rows('adventureWriters').length,2);
 assert.deepEqual(await call('a',base,reqId),first);
 assert.equal(files.size,5);
 console.log('PASS: full journal record/image restore and durable retry receipt after same-project restore');

 console.log('PASS: actual JS ZIP export/inspect, backup callable simulated Firestore/Storage, missing image restoration, old backup preservation, stale note protection, bad paths rejected, media referenced deletion blocked');
 console.log('NOT a live Firebase/emulator/Rules test.');
})().catch(e=>{console.error(e);process.exitCode=1});
