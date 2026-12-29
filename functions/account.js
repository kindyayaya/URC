'use strict';
const {randomBytes,randomUUID,scrypt,timingSafeEqual,createHash}=require('node:crypto');
const {promisify}=require('node:util');
const derive=promisify(scrypt);
const {validId}=require('./policy');
const normalize=s=>typeof s==='string'?s.replace(/[A-Z]/g,c=>c.toLowerCase()):'';
const validPassword=s=>typeof s==='string'&&Array.from(s).length>=4&&Array.from(s).length<=128&&Buffer.byteLength(s)<=512&&!/[\u0000-\u001f\u007f]/.test(s);
async function hashPassword(s,salt=randomBytes(16).toString('hex')){return {salt,hash:(await derive(normalize(s),salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString('hex')};}
async function verifyPassword(s,a){const h=await hashPassword(s,a?.salt||'00000000000000000000000000000000');return !!a&&typeof a.hash==='string'&&a.hash.length===128&&timingSafeEqual(Buffer.from(h.hash,'hex'),Buffer.from(a.hash,'hex'));}
const active=p=>p?.active!==false&&['member','companion'].includes(p?.memberType);
function makeAccounts({db,Timestamp,need,admin,token,now,days}){
 const acct=pid=>db.collection('adventurerAccounts').doc(pid),player=pid=>db.collection('players').doc(pid);
 const val=s=>s.exists?s.data():null;
 async function identity(req,pid,strict=true){const a=req.auth,t=a?.token;let ok=!!(a?.uid&&validId(pid)&&t?.firebase?.sign_in_provider==='custom'&&t.urcPlayer===pid&&typeof t.urcEpoch==='string');if(ok){const [s,p]=await db.getAll(acct(pid),player(pid)),v=val(s);ok=!!(v?.enabled&&v.uid===a.uid&&v.epoch===t.urcEpoch&&active(val(p)));}if(strict)need(ok,'請以自己的冒險者帳號登入','unauthenticated');return ok?a.uid:null;}
 async function attempt(req,pid){const ip=req.rawRequest?.ip||req.rawRequest?.socket?.remoteAddress||'unknown';const digest=s=>createHash('sha256').update(s).digest('hex');const window=Math.floor(Date.now()/900000),refs=[db.collection('capsuleQuota').doc('login_account_'+digest(pid+'|'+window)),db.collection('capsuleQuota').doc('login_ip_'+digest(ip+'|'+window))];await db.runTransaction(async tx=>{const rows=await tx.getAll(...refs);rows.forEach((s,i)=>need((s.data()?.count||0)<[10,50][i],'嘗試次數過多，請稍後再試','resource-exhausted'));rows.forEach((s,i)=>tx.set(refs[i],{count:(s.data()?.count||0)+1,expireAt:days(2)}));});}
 async function issue(pid,a){return {playerId:pid,token:await token(a.uid,{urcPlayer:pid,urcEpoch:a.epoch})};}
 async function handle(req){const d=req.data||{},op=d.action,pid=d.playerId;need(validId(pid),'玩家識別碼錯誤');
  if(op==='login'){need(validPassword(d.password),'帳號或密碼錯誤','unauthenticated');await attempt(req,pid);const [s,p]=await db.getAll(acct(pid),player(pid)),a=val(s);const verified=await verifyPassword(d.password,a);need(verified&&a.enabled&&active(val(p)),'帳號或密碼錯誤','unauthenticated');await db.runTransaction(async tx=>{const x=val(await tx.get(acct(pid)));need(x?.enabled&&x.epoch===a.epoch,'帳號已更新，請重新登入','unauthenticated');tx.update(acct(pid),{lastLoginAt:now()});});return issue(pid,a);}
  if(op==='session'){await identity(req,pid);return {playerId:pid};}
  if(op==='change'){const uid=await identity(req,pid);need(validPassword(d.password)&&validPassword(d.newPassword),'密碼須為4～128字元');await attempt(req,pid);const a=val(await acct(pid).get());need(await verifyPassword(d.password,a),'原密碼不正確','unauthenticated');const h=await hashPassword(d.newPassword),epoch=randomUUID();await db.runTransaction(async tx=>{const cur=val(await tx.get(acct(pid)));need(cur?.enabled&&cur.uid===uid&&cur.epoch===req.auth.token.urcEpoch&&cur.epoch===a.epoch,'帳號已更新，請重新登入','unauthenticated');tx.update(acct(pid),{...h,epoch,updatedAt:now()});});return issue(pid,{uid,epoch});}
  need(await admin(req),'未授權','permission-denied');
  if(op==='status'){const a=val(await acct(pid).get());return {exists:!!a,enabled:!!a?.enabled,lastLoginAt:a?.lastLoginAt||null};}
  if(op==='set'||op==='disable'||op==='enable'){const p=val(await player(pid).get());need(p&&['member','companion'].includes(p.memberType),'找不到玩家');if(op==='set')need(validPassword(d.password),'密碼須為4～128字元');const h=op==='set'?await hashPassword(d.password):null;await db.runTransaction(async tx=>{const a=val(await tx.get(acct(pid)));need(op==='set'||a,'請先設定密碼');const epoch=randomUUID();if(op==='set')tx.set(acct(pid),{uid:a?.uid||'urc_'+randomUUID(),...h,epoch,enabled:true,lastLoginAt:a?.lastLoginAt||null,updatedAt:now()});else tx.update(acct(pid),{enabled:op==='enable',epoch,updatedAt:now()});});return {ok:true};}
  if(op==='legacyList'){const a=val(await acct(pid).get());need(a,'請先建立帳號');const [meta,s]=await db.runTransaction(async tx=>[await tx.get(db.collection('siteMeta').doc('main')),await tx.get(db.collection('memories').where('playerId','==',pid).limit(501))]);need(s.size<=500,'超過500筆，請由管理者另行處理','resource-exhausted');return {restoreGeneration:meta.data()?.restoreGeneration??0,entries:s.docs.filter(x=>x.data().ownerUid!==a.uid).map(x=>{const m=x.data();return {id:x.id,raidId:m.raidId,createdAt:m.createdAt,content:m.content||'',imageCount:(m.imagePaths||[]).length,ownerUid:m.ownerUid,revision:m.revision};})};}
  if(op==='migrate'){need(validId(d.memoryId)&&typeof d.ownerUid==='string'&&Number.isInteger(d.revision)&&d.confirm===true,'請核對舊投稿');const mr=db.collection('memories').doc(d.memoryId);await db.runTransaction(async tx=>{const [as,ms,meta,access]=await tx.getAll(acct(pid),mr,db.collection('siteMeta').doc('main'),db.collection('adminAccess').doc(req.auth.uid)),a=val(as),m=val(ms);
   need(access.data()?.enabled===true,'未授權','permission-denied');
   need(meta.exists&&require('./core').sameGeneration(meta.data(),d),'備份已復原，請重新預覽','aborted');
   need(validId(d.ownerUid)&&d.ownerUid.length<=128&&validId(a?.uid)&&a.uid.length<=128,'所有權資料異常，請另行核對');
   need(a&&m&&m.playerId===pid&&m.ownerUid===d.ownerUid&&m.revision===d.revision,'資料已變更，請重新預覽','aborted');if(m.ownerUid===a.uid)return;
   const g=require('./core').guard(db,m.raidId);await tx.get(g);
   const compatible=x=>x&&x.raidId===m.raidId&&x.playerId===pid&&x.ownerUid===a.uid;
   const denial='單筆移轉會破壞原文與追加回顧的所有權，請另行核對';
   if(m.parentId!=null){
    need(validId(m.parentId)&&m.parentId!==d.memoryId&&compatible(val(await tx.get(db.collection('memories').doc(m.parentId)))),denial,'failed-precondition');
   }
   const children=await tx.get(db.collection('memories').where('parentId','==',d.memoryId).limit(501));
   need(children.size<=500&&children.docs.every(c=>compatible(c.data())),denial,'failed-precondition');
   tx.set(g,{token:randomUUID()});tx.update(mr,{ownerUid:a.uid,revision:m.revision+1});tx.create(db.collection('privateAudit').doc(),{action:'memoryOwnerMigration',memoryId:d.memoryId,raidId:m.raidId,playerId:pid,uid:req.auth.uid,previousOwnerUid:m.ownerUid,createdAt:now(),expireAt:days(90),ip:null});});return {ok:true};}
  need(false,'不支援操作');
 }
 return {identity,handle};
}
module.exports={makeAccounts,validPassword,normalize,hashPassword,verifyPassword};
