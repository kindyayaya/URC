'use strict';
const {isDeepStrictEqual:eq}=require('node:util');
const {VERSION,number,budget}=require('./core');
const {validId}=require('./policy');
const M=require('./admin-model.mjs');
const must=(ok,msg)=>{if(!ok)throw Error(msg)};
const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
function unpack(a){
 const db={...a.meta};
 for(const n of [...M.CORE,'memories'])db[n]=a.records.filter(x=>x.collection===n).map(x=>x.data);
 return db;
}
function verifyOwners(records){
 const errors=[],parents=new Map(records.filter(r=>r.collection==='memories').map(r=>[r.id,r.data]));
 for(const [id,m] of parents){
  const problem=why=>errors.push('memories/'+id+' '+why);
  if(!validId(m?.ownerUid)||m.ownerUid.length>128)problem('缺少或不合法的所有權 ownerUid');
  if(!validId(m?.playerId)||!validId(m?.raidId))problem('玩家或副本識別錯誤');
  if(m?.parentId!=null){
   const p=parents.get(m.parentId);
   if(!p||id===m.parentId||p.raidId!==m.raidId||p.playerId!==m.playerId||p.ownerUid!==m.ownerUid)problem('原文引用或所有權不符');
  }
 }
 must(!errors.length,errors.join('；'));
 // Check each edge once. A shared ancestor is safe only after its path reached a root.
 const rooted=new Set();
 for(const start of parents.keys()){
  if(rooted.has(start))continue;
  const path=new Set();
  let id=start;
  while(id!=null&&!rooted.has(id)){
   if(path.has(id)){
    const chain=[...path];
    const cycle=chain.slice(chain.indexOf(id));
    throw Error('回憶引用循環，無法追溯原文：'+cycle.join(' → ')+' → '+id);
   }
   path.add(id);
   id=parents.get(id).parentId;
  }
  for(const entry of path)rooted.add(entry);
 }
}
function verify(a){
 verifyOwners(a.records);
 const db=unpack(a);
 must(db.coreContractVersion===VERSION,'舊版備份，僅供查閱及比對');
 const jobs=db.jobGroups.flatMap(g=>g.jobs);
 must(jobs.length===21&&new Set(jobs).size===21,'職業資料異常');
 for(const x of [...db.sessions,...db.collections,...db.memories,...db.raidMembers])must(db.raids.some(r=>r.raidId===x.raidId),'缺少副本');
 for(const r of db.raids){
  const rid=r.raidId,own=x=>x.raidId===rid,ss=db.sessions.filter(own),cs=db.collections.filter(own),ms=db.raidMembers.filter(own);
  const nums=new Map(ss.map(s=>[s.sessionNumber,s])),ledger=r.certificateLedger,seq=r.certificateSequences,t=r.teamCompletion;
  must(nums.size===ss.length&&ss.every(s=>number(s.sessionNumber)),'正式場次重複或超界 '+rid);
  for(const m of db.memories.filter(own)){
   const {associationState:k,pendingSessionNumber:n,sessionId:id,strategyDate:d}=m;
   must((d===null||date(d)&&d>=r.startDate&&d<=today())&&Number.isSafeInteger(m.revision)&&m.revision>=1,'攻略日期或版本錯誤');
   if(k==='pending')must(number(n)&&id===null&&!nums.has(n),rid+' 預登編號無效或已有正式場次 '+n);
   else must(n===null&&(k==='linked'?ss.some(s=>s.sessionId===id):k==='unassigned'&&id===null),'無效永久場次關聯 '+rid);
  }
  must(ledger&&seq&&!Array.isArray(ledger)&&!Array.isArray(seq)&&typeof ledger==='object'&&typeof seq==='object','缺少永久核發資料');
  for(const [role,n] of Object.entries(seq))must(M.ROLES.includes(role)&&Number.isInteger(n)&&n>=0&&n<=99,'順位錯誤');
  const slots=new Set();
  must(new Set(cs.map(c=>c.playerId)).size===cs.length,'同人重複收藏');
  for(const c of cs){
   const p=c.playerId,b=c.certificate;
   must(ms.some(m=>m.playerId===p)&&db.players.some(x=>x.playerId===p),'收藏缺少玩家或名單');
   must(Object.hasOwn(c,'certificate')&&c.jobClears.length&&new Set(c.jobClears.map(x=>x.job)).size===c.jobClears.length,'缺少證書狀態或職業紀錄異常');
   const ev=M.evidence(db,c);
   for(const x of [c.firstClear,...c.jobClears])must(ev.some(y=>y.job===x.job&&y.role===x.role&&y.clearDate===x.clearDate&&y.sessionNumber===x.clearSession&&(!x.sessionId||y.sessionId===x.sessionId)),'歷史通關來源錯誤');
   if(b===null){must(!Object.hasOwn(ledger,p),'不可移除證書');continue;}
   must(b&&eq(ledger[p],{collectionId:c.collectionId,...b})&&ledger[p].collectionId===c.collectionId,'證書與永久核發資料不符');
   must(b.source==='legacy'?b.legacyCertificateNo===c.collectionId&&b.migratedAt&&b.job===c.firstClear.job&&b.role===c.firstClear.role&&b.clearDate===c.firstClear.clearDate:b.source==='issued'&&Number.isFinite(Date.parse(b.issuedAt)),'證書核發來源錯誤');
   const {role,job,serial}=b,key=role+'-'+serial;
   must(Number.isInteger(serial)&&serial>0&&serial<=seq[role]&&!slots.has(key),'重複或無效順位');slots.add(key);
   must(b.certificateNo===['URC',rid,role,job,String(serial).padStart(2,'0')].join('-')&&ev.some(x=>Object.keys(x).every(k=>x[k]===b[k])),'證書編號或來源錯誤');
  }
  for(const [pid,x] of Object.entries(ledger))must(cs.some(c=>c.playerId===pid&&c.certificate&&c.collectionId===x.collectionId),'缺少原核發收藏');
  for(const s of ss){
   const q=s.qualifiedClearParticipants||[];
   must(q.length<=8&&new Set(q.map(x=>x.playerId)).size===q.length&&new Set(q.map(x=>x.role)).size===q.length,'重複通關配置');
   for(const x of q)must(s.clearConfirmed&&s.clearParticipants.some(y=>['playerId','role','job'].every(k=>x[k]===y[k]))&&cs.some(c=>c.playerId===x.playerId&&c.jobClears.some(j=>j.job===x.job&&j.clearDate<=s.date)),'資格快照與收藏不符');
  }
  if(r.firstPartyClear){
   must(r.partyEventId,'缺少同場事件識別');
   const w=r.firstPartyClear;
   const ids=w.lineup.map(x=>x.playerId);
   // Legacy eight-member awards remain valid even if a historical roster changed.
   // Smaller awards require the full official roster, not a selected subset.
   must(ids.length===8||eq([...ids].sort(),ms.filter(m=>m.collectionEligible).map(m=>m.playerId).sort()),'並肩至終正式成員不符');
   must(eq(w,M.firstPartyCandidate({...db,sessions:ss.filter(s=>s.sessionId===w.sessionId)},r,ids)),'並肩至終來源不符');
  }
  if(r.companionPromotions!==undefined){
   const history=r.companionPromotions;
   must(Array.isArray(history)&&history.length<=8&&new Set(history.map(e=>e.playerId)).size===history.length,'轉正補登紀錄重複或不正確');
   for(const e of history){
    const s=ss.find(s=>s.sessionId===e.sessionId),c=cs.find(c=>c.collectionId===e.collectionId&&c.playerId===e.playerId);
    must(t&&e.sessionId===t.sessionId&&e.date===t.completedDate&&e.sessionNumber===t.sessionNumber&&t.memberIds.includes(e.playerId)&&ms.some(m=>m.playerId===e.playerId&&m.collectionEligible)&&Number.isFinite(Date.parse(e.recordedAt))&&s?.clearConfirmed&&s.date===e.date&&s.sessionNumber===e.sessionNumber&&s.qualifiedClearParticipants?.some(x=>x.playerId===e.playerId&&x.role===e.role&&x.job===e.job)&&c?.firstClear.sessionId===e.sessionId&&c.firstClear.job===e.job&&c.firstClear.role===e.role,'轉正補登來源不符');
   }
  }
  must(!!t===(r.status==='cleared'),'完成事件與解封狀態不符');
  if(t){
   const ids=ms.filter(m=>m.collectionEligible).map(m=>m.playerId).sort();
   const last=cs.filter(c=>ids.includes(c.playerId)).map(c=>c.firstClear).sort((x,y)=>y.clearDate.localeCompare(x.clearDate)||y.clearSession-x.clearSession);
   must(t.eventId&&ids.length&&r.rosterConfirmed&&ids.length===last.length&&eq([...t.memberIds].sort(),ids)&&date(r.startDate)&&r.startDate===t.startDateUsed&&r.teamClearDate===t.completedDate&&r.teamClearSession===t.sessionNumber&&last[0].clearDate===t.completedDate&&last[0].clearSession===t.sessionNumber&&nums.get(t.sessionNumber)?.sessionId===t.sessionId&&t.totalDays===(Date.parse(t.completedDate)-Date.parse(r.startDate))/86400000&&t.totalSessions===t.sessionNumber,'固定攻略統計不符');
  }
 }
}
function protect(current,source,result,changes){
 must(current.meta.coreContractVersion===VERSION&&source.meta.coreContractVersion===VERSION,'舊版備份，僅供查閱及比對');
 must(eq(current.meta.jobGroups,source.meta.jobGroups),'禁止變更職業分類');
 verify(source);verify({...current,records:[...result.values()]});
 for(const {collection:n,id,data:x} of current.records){
  const y=result.get(n+'/'+id).data;
  if(eq(x,y))continue;
  if(n==='raids'){
   for(const [role,v] of Object.entries(x.certificateSequences||{}))must(y.certificateSequences[role]>=v,'禁止回溯順位');
   for(const [pid,v] of Object.entries(y.certificateLedger)){
    if(!Object.hasOwn(x.certificateLedger||{},pid))must(v.serial>(x.certificateSequences?.[v.role]||0),'不可重用已保留順位');
   }
   for(const [pid,v] of Object.entries(x.certificateLedger||{}))must(eq(v,y.certificateLedger[pid]),'永久核發紀錄不可變更');
   if(x.companionPromotions)must(eq(x.companionPromotions,y.companionPromotions),'轉正補登紀錄不可回溯');
   if(x.teamCompletion)must(eq(x.teamCompletion,y.teamCompletion)&&x.startDate===y.startDate,'完成事件不可回溯');
   if(x.firstPartyClear)must(x.partyEventId===y.partyEventId&&(!x.partyReplaySuppressed||y.partyReplaySuppressed)&&eq(x.firstPartyClear,y.firstPartyClear)&&eq(x.partyClearHistory,y.partyClearHistory),'禁止回溯同場紀錄');
  }
  if(n==='collections')must((!x.legacyAcknowledged||y.legacyAcknowledged)&&eq(x.firstClear,y.firstClear)&&(!x.certificate||eq(x.certificate,y.certificate))&&(!x.acknowledgedAt||x.acknowledgedAt===y.acknowledgedAt)&&x.jobClears.every(j=>y.jobClears.some(k=>eq(j,k))),'不可改寫初通關、證書或職業歷史');
  if(n==='sessions'&&x.clearConfirmed)must(y.clearConfirmed&&x.date===y.date&&eq(x.clearParticipants,y.clearParticipants)&&eq(x.qualifiedClearParticipants,y.qualifiedClearParticipants),'不可修改通關證據');
  if(n==='memories')must(x.ownerUid===y.ownerUid&&x.createdAt===y.createdAt&&x.parentId===y.parentId&&y.revision>x.revision&&(!x.sessionId||y.sessionId===x.sessionId)&&x.associationState===y.associationState&&x.pendingSessionNumber===y.pendingSessionNumber,'回憶版本或永久關聯衝突 '+id);
  if(n==='portraitAssets')must(eq(x.initial,y.initial),'初始肖像受保護');
 }
 budget(changes,3+affected(changes).length);
}
const affected=changes=>[...new Set(changes.filter(c=>['sessions','memories'].includes(c.collection)).map(c=>c.data.raidId))];
module.exports={verifyOwners,verify,protect,affected,unpack};
