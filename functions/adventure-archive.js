'use strict';
// Validate the journal portion of a full backup without changing legacy archive contracts.
const {validId}=require('./policy');
const A=require('./adventure');
const {isDeepStrictEqual:eq}=require('node:util');
const check=(v,m)=>{if(!v)throw Error(m);return v;};
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
function validate(records){
 const map=new Map(records.map(r=>[r.collection+'/'+r.id,r.data]));
 const get=(c,id)=>map.get(c+'/'+id),player=id=>validId(id)&&get('players',id);
 const pages=new Map(records.filter(r=>r.collection==='adventurePages').map(r=>[r.id,r.data]));
 const runs=new Map(records.filter(r=>r.collection==='adventureRuns').map(r=>[r.id,r.data]));
 const live=[...pages.values()].filter(p=>!p.redirectTo);
 for(const p of live)for(const alias of Array.isArray(p.aliases)?p.aliases:[]){
  check(!live.some(q=>q!==p&&q.category===p.category&&A.dutyNames(q).some(n=>A.dutyKey(n)===A.dutyKey(alias))),'冒險副本別名重複');
 }

 for(const r of records){
  const d=r.data,k=r.id;
  if(r.collection==='adventurePages'){
   check(d.pageId===k&&A.CATEGORIES.includes(d.category)&&typeof d.dutyName==='string'&&d.dutyName.trim()===d.dutyName&&d.dutyName.length>0&&d.dutyName.length<=160&&k===A.pageKey(d.category,d.dutyName)&&player(d.createdBy)&&stamp(d.createdAt),'冒險手帳頁面錯誤 '+k);
   if(d.aliases!==undefined)check(Array.isArray(d.aliases)&&new Set(d.aliases).size===d.aliases.length&&d.aliases.every(n=>typeof n==='string'&&n.trim()===n&&n.length>0&&n.length<=160&&!/[\u0000-\u001f\u007f]/u.test(n)),'冒險副本別名錯誤 '+k);
   if(d.redirectTo!==undefined){
    const target=pages.get(d.redirectTo);
    check(validId(d.redirectTo)&&d.redirectTo!==k&&target&&!target.redirectTo&&target.category===d.category&&A.dutyNames(target).some(n=>A.dutyKey(n)===A.dutyKey(d.dutyName)),'冒險副本合併關聯錯誤 '+k);
   }

  }else if(r.collection==='adventureRuns'){
   const p=get('adventurePages',d.pageId);
   check(p&&d.runId===k&&A.validDate(d.date)&&k===A.runKey(d.pageId,d.date)&&typeof d.isFirstClear==='boolean'&&player(d.createdBy)&&stamp(d.createdAt)&&stamp(d.updatedAt),'冒險場次錯誤 '+k);
   check(Array.isArray(d.participants)&&d.participants.length>0&&new Set(d.participants.map(x=>x.playerId)).size===d.participants.length,'冒險場次參與者重複或空白');
   for(const x of d.participants)check(player(x.playerId)&&typeof x.displayName==='string'&&x.displayName.length>0&&A.ROLES.includes(x.role)&&A.JOBS.includes(x.job)&&Array.isArray(x.jobs)&&x.jobs.includes(x.job)&&new Set(x.jobs).size===x.jobs.length&&x.jobs.every(j=>A.JOBS.includes(j)),'冒險參與者或職業錯誤 '+k);
   check(Array.isArray(d.imagePaths)&&d.imagePaths.length<=5&&new Set(d.imagePaths).size===d.imagePaths.length&&d.imagePaths.every(x=>A.validRunImage(d,x,runs,pages)),'冒險圖片索引錯誤');
   if(p.redirectTo){
    const target=runs.get(A.runKey(p.redirectTo,d.date));
    check(target&&target.pageId===p.redirectTo&&target.date===d.date&&(!d.isFirstClear||target.isFirstClear)&&d.imagePaths.every(x=>target.imagePaths.includes(x))&&d.participants.every(x=>target.participants.some(y=>y.playerId===x.playerId&&x.jobs.every(j=>y.jobs.includes(j)))),'冒險合併紀錄缺漏 '+k);
   }
  }else if(r.collection==='adventureNotes'){
   check(d.noteId===k&&get('adventurePages',d.pageId)&&!get('adventurePages',d.pageId).redirectTo&&(d.runId===null||get('adventureRuns',d.runId)?.pageId===d.pageId)&&player(d.authorId)&&typeof d.authorName==='string'&&d.authorName.length>0&&typeof d.content==='string'&&d.content.length<=5000&&Number.isSafeInteger(d.revision)&&d.revision>=1&&typeof d.deleted==='boolean'&&(d.deleted?d.content==='':d.content.trim().length>0)&&stamp(d.createdAt)&&stamp(d.updatedAt),'冒險心得資料錯誤 '+k);
  }else if(r.collection==='adventureRequests'){
   check(d.requestRecordId===k&&/^advreq_[a-f0-9]{64}$/.test(k)&&/^[a-f0-9]{64}$/.test(d.payloadDigest)&&d.result?.ok===true&&stamp(d.createdAt),'冒險操作回執錯誤 '+k);
  }
 }
}
function protect(current,result){
 for(const r of current){
  if(!r.collection.startsWith('adventure'))continue;
  const x=r.data,y=result.get(r.collection+'/'+r.id)?.data;
  check(y,'禁止移除現有冒險資料');
  if(eq(x,y))continue;
  if(r.collection==='adventureRequests'||r.collection==='adventurePages')check(false,'不可改寫冒險頁面或操作回執 '+r.id);
  if(r.collection==='adventureNotes')check(x.authorId===y.authorId&&x.authorName===y.authorName&&x.pageId===y.pageId&&x.runId===y.runId&&x.createdAt===y.createdAt&&y.revision>x.revision&&(!x.deleted||y.deleted),'不可回溯心得版本或恢復已刪除心得 '+r.id);
  if(r.collection==='adventureRuns'){
   check(x.pageId===y.pageId&&x.date===y.date&&x.createdBy===y.createdBy&&x.createdAt===y.createdAt&&(!x.isFirstClear||y.isFirstClear),'不可改寫冒險場次原始識別');
   check(x.participants.every(p=>y.participants.some(q=>q.playerId===p.playerId&&p.jobs.every(j=>q.jobs.includes(j)))),'復原會遺失在場者或職業歷程 '+r.id);
   check(x.imagePaths.every(p=>y.imagePaths.includes(p)),'復原會遺失冒險截圖 '+r.id);
  }
 }
}
module.exports={validate,protect};
