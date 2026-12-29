'use strict';
const M=require('./admin-model.mjs');
const {digest}=require('./backup-policy');
const {validId}=require('./policy');
const VERSION='CORE-1';
const guard=(db,rid)=>db.collection('siteMeta/main/sessionAssociationGuards').doc(rid);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const number=n=>Number.isSafeInteger(n)&&n>0&&n<=999999;
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
function association(d,r,sessions,previous){
 const date=d.strategyDate;
 check((date===null&&previous?.strategyDate===null)||(typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&date>=r.startDate&&date<=today()&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date),'請核對攻略日期');
 const own=sessions.filter(s=>s.raidId===r.raidId);
 const a={strategyDate:date,associationState:'unassigned',pendingSessionNumber:null,sessionId:null,associationUpdatedAt:new Date().toISOString()};
 if(d.intent==='unassigned')return a;
 if(d.intent==='number'){
  check(number(d.number),'請輸入 1 至 999999 的場次整數');
  check(!own.some(s=>s.sessionNumber===d.number),'場次已建立，請重新整理並選擇正式場次');
  return {...a,associationState:'pending',pendingSessionNumber:d.number};
 }
 const s=own.find(s=>s.sessionId===d.sessionId);
 check(d.intent==='linked'&&s&&s.sessionNumber===d.expectedNumber&&(s.date??null)===d.expectedDate,'正式場次已變更，請重新整理');
 check(!date||!s.date||date===s.date||d.dateConfirmed===true,'請確認攻略日期差異');
 return {...a,associationState:'linked',sessionId:s.sessionId};
}
function linkChanges(changes,db,memories){
 const out=[];
 for(const c of changes.filter(c=>c.name==='sessions')){
  const s=c.data,old=db.sessions.find(x=>x.sessionId===c.id);
  if(!s.sessionNumber)continue;
  if(old?.sessionNumber===s.sessionNumber){
   check(!memories.some(m=>m.raidId===s.raidId&&m.associationState==='pending'&&m.pendingSessionNumber===s.sessionNumber),'已有正式場次及預登衝突，請核對');
   continue;
  }
  const matches=memories.filter(m=>m.raidId===s.raidId&&m.associationState==='pending'&&m.pendingSessionNumber===s.sessionNumber);
  check(!old||!matches.length,'目標編號已有預登，不能改編號');
  check(!old||!old.clearConfirmed,'已確認通關場次不能改編號');
  for(const m of matches){
   check(m.sessionId===null&&Number.isSafeInteger(m.revision),'預登引用異常');
   out.push({name:'memories',id:m.id,exists:true,data:{associationState:'linked',sessionId:c.id,pendingSessionNumber:null,revision:m.revision+1,associationUpdatedAt:new Date().toISOString()}});
  }
 }
 return out;
}
function budget(rows,extra){
 const bytes=rows.map(x=>Buffer.byteLength(JSON.stringify(x)));
 check(rows.length+extra<=400&&bytes.every(b=>b<900000)&&bytes.reduce((a,b)=>a+b,0)<=4194304,'超過安全交易容量，整筆停止。批次請縮小後重新預覽，單場請聯絡管理者');
}
// A missing token from a cached client can only denote the original generation.
function sameGeneration(meta,input){
 const g=meta?.restoreGeneration??0;
 return Number.isSafeInteger(g)&&g>=0&&g===(input.restoreGeneration===undefined?0:input.restoreGeneration);
}
async function replay(tx,db,h,hash,root){
 check(h.hash===hash,'請求識別碼重複');
 const stale='此操作曾成功，但回執或目標已失效，請重新讀取';
 check(h.generation===(root.restoreGeneration??0)&&Array.isArray(h.targets)&&h.targets.length&&h.targets[0].id===h.result?.id,stale);
 const docs=await tx.getAll(...h.targets.map(t=>db.collection(t.name).doc(t.id)));
 h.targets.forEach((t,i)=>{
  const x=docs[i].data();
  if(t.remove)return check(!docs[i].exists,stale);
  check(x&&(t.name==='raidMembers'?M.memberKey(x.raidId,x.playerId):x[M.IDS[t.name]])===t.id,stale);
  if(t.name==='sessions')check(x.raidId===t.raidId&&x.sessionNumber===t.number,stale);
  if(i===0&&h.result.certificateNo)check(x.certificate?.certificateNo===h.result.certificateNo,stale);
 });
 return h.result;
}
function handler({db,need,Timestamp}){
 return async req=>{
 const {action,form:f,revision,requestId,contract}=req.data||{},uid=req.auth?.uid;
 need(uid&&req.auth.token.firebase?.sign_in_provider==='google.com','未授權','permission-denied');
 need(contract===VERSION&&validId(requestId)&&Number.isSafeInteger(revision)&&f,'請更新管理頁面');
 const receipt=db.collection('siteMeta/main/coreRequests').doc(digest([uid,requestId])),hash=digest(req.data);
 const meta=db.collection('siteMeta').doc('main');
 try{return await db.runTransaction(async tx=>{
  const [a,m,h]=await tx.getAll(db.collection('adminAccess').doc(uid),meta,receipt);
  need(a.data()?.enabled===true,'管理權限已撤銷','permission-denied');
  const root=m.data();check(root?.coreContractVersion===VERSION,'核心契約尚未啟用');
  check(sameGeneration(root,req.data),'備份已復原，請重新讀取');
  if(h.exists)return await replay(tx,db,h.data(),hash,root);
  check((root.adminRevision??0)===revision,'資料已更新，請重新讀取並核對');
  let counter=0;
  const data={jobGroups:root.jobGroups,coreContractVersion:VERSION,freshId:()=>digest([uid,requestId,counter++]).slice(0,40)};
  for(const name of M.CORE){
   const snap=await tx.get(db.collection(name));
   data[name]=snap.docs.map(doc=>{
    const x=doc.data();check((name==='raidMembers'?M.memberKey(x.raidId,x.playerId):x[M.IDS[name]])===doc.id,'永久識別不一致');return x;
   });
  }
  check(action!=='badge','請使用徽章管理服務');
  if(action==='issue')check(f.confirm===true&&Number.isSafeInteger(f.sessionNumber),'缺少核發來源');
  const changes=action==='import'?M.planImport(data,f).changes:M.plan(data,action,f);
  const sessionWrite=['session','import','firstClear','jobClear','confirmClearLineup','promoteCompanion'].includes(action);
  // A player identity save can atomically promote one or more independent raids.
  const sessionRaids=sessionWrite?[f.raidId]:action==='player'?[...new Set(changes.filter(c=>c.name==='sessions').map(c=>data.sessions.find(s=>s.sessionId===c.id)?.raidId))]:[];
  const guards=[];
  for(const rid of sessionRaids){
   check(typeof rid==='string'&&rid,'場次副本識別不一致');
   const g=guard(db,rid);await tx.get(g);guards.push(g);
   const rows=await tx.get(db.collection('memories').where('raidId','==',rid).limit(501));
   check(rows.size<=500,'回憶容量異常');
   changes.push(...linkChanges(changes,data,rows.docs.map(x=>({...x.data(),id:x.id}))));
  }
  const projected=changes.map(c=>{
   const old=data[c.name]?.find(x=>(c.name==='raidMembers'?M.memberKey(x.raidId,x.playerId):x[M.IDS[c.name]])===c.id);
   return {...old,...c.data};
  });
  const result={id:changes[0].id,certificateNo:changes[0].data?.certificate?.certificateNo??null,...(action==='player'&&sessionRaids.length?{promotedRaidIds:sessionRaids}:{})};
  // A session update may contain only clear confirmation fields. Use the
  // complete projected document, not the partial patch, for replay identity.
  const targets=changes.flatMap((c,i)=>{
   if(i!==0&&c.name!=='sessions'&&!(action==='player'&&['collections','raidMembers','raids'].includes(c.name)))return [];
   const target={id:c.id,name:c.name,remove:!!c.remove};
   if(c.name==='sessions'){
    const s=projected[i];
    check(s.sessionId===c.id&&sessionRaids.includes(s.raidId)&&number(s.sessionNumber),'場次識別不一致，請重新讀取');
    Object.assign(target,{raidId:s.raidId,number:s.sessionNumber});
   }
   return [target];
  });
  const proof={hash,result,targets,generation:root.restoreGeneration??0};
  budget([...projected,proof],guards.length+1);
  for(const c of changes){
   const ref=db.collection(c.name).doc(c.id);
   if(c.remove)tx.delete(ref);else if(c.exists)tx.update(ref,c.data);else tx.create(ref,c.data);
  }
  for(const g of guards)tx.set(g,{token:requestId});
  tx.update(meta,{adminRevision:revision+1,adminUpdatedAt:Timestamp.now()});
  tx.create(receipt,proof);
  return result;
 });}catch(e){if(e.code)throw e;need(false,e.message,'failed-precondition');}
 };
}
module.exports={sameGeneration,VERSION,guard,number,association,linkChanges,budget,handler};
