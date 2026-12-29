'use strict';
const assert=(v,m)=>{if(!v)throw Error(m);return v};
const roles={MT:['PLD','WAR','DRK','GNB'],ST:['PLD','WAR','DRK','GNB'],H1:['WHM','SCH','AST','SGE'],H2:['WHM','SCH','AST','SGE']};
for(const r of ['D1','D2','D3','D4'])roles[r]=['MNK','DRG','NIN','SAM','RPR','VPR','BRD','MCH','DNC','BLM','SMN','RDM','PCT'];
const validPart=p=>p&&typeof p.playerId==='string'&&Object.hasOwn(roles,p.role)&&roles[p.role].includes(p.job);
const order=(a,b)=>a.clearDate.localeCompare(b.clearDate)||a.clearSession-b.clearSession;
function candidates(sessions,pid){return sessions.filter(s=>s.clearConfirmed===true&&Array.isArray(s.clearParticipants)&&/^\d{4}-\d{2}-\d{2}$/.test(s.date)&&Number.isInteger(s.sessionNumber)).flatMap(s=>s.clearParticipants.filter(p=>validPart(p)&&p.playerId===pid&&s.participants?.some(x=>x.playerId===pid&&x.job===p.job&&x.role===p.role)).map(p=>({sessionId:s.sessionId,job:p.job,role:p.role,clearDate:s.date,clearSession:s.sessionNumber}))).sort(order);}
function planClaim({r,p,m,sessions,collections,members,sessionId,job}){
 assert(r&&['progressing','cleared'].includes(r.status)&&r.rosterConfirmed,'請先確認正式名單及攻略狀態');
 assert(p?.active!==false&&p?.memberType==='member'&&m?.collectionEligible===true&&m.interactionAllowed!==false,'此玩家沒有領取資格');
 const existing=collections.filter(c=>c.playerId===p.playerId);assert(existing.length<=1,'收藏資料重複，請聯絡管理者');const c=existing[0];
 const all=candidates(sessions,p.playerId);const selected=assert(all.find(x=>x.sessionId===sessionId&&x.job===job),'未確認的通關配置');
 const prev=c&&[c.firstClear,...(c.jobClears||[])].find(j=>j.job===job);if(prev)return {existing:true,collection:c,record:prev};
 const earliest=all.find(x=>x.job===job);assert(earliest.sessionId===sessionId,'請領取此職業最早的確認通關場次');
 const {sessionId:ignore,...record}=selected;let result;
 if(c){assert(order(record,c.firstClear)>=0,'追加職業早於原收藏，請聯絡管理者');result={...c,jobClears:[...(c.jobClears||[c.firstClear]),record]};}
 else {assert(r.status!=='cleared','團隊已解封但缺少個人收藏，請聯絡管理者');assert(all[0].sessionId===sessionId,'請先領取最早確認的個人初通關');const prefix=`URC-${r.raidId}-${record.role}-`;const used=collections.map(x=>x.collectionId).filter(x=>x.startsWith(prefix)).map(x=>Number(x.slice(prefix.length))).filter(Number.isInteger);const serial=Math.max(0,...used)+1;assert(serial<=99,'此職位編號已用完');const collectionId=prefix+String(serial).padStart(2,'0');result={collectionId,raidId:r.raidId,playerId:p.playerId,firstClear:{...record,characterName:String(p.characterName||p.displayName||'').trim().slice(0,100),server:String(p.server||'').trim().slice(0,100)||null,portrait:null},jobClears:[record]};assert(result.firstClear.characterName,'角色名稱缺失');}
 const merged=[...collections.filter(x=>x.playerId!==p.playerId),result],required=members.filter(x=>x.collectionEligible===true),patch={};
 if(!r.firstClearDate||order(record,{clearDate:r.firstClearDate,clearSession:r.firstClearSession||Infinity})<0){patch.firstClearDate=record.clearDate;patch.firstClearSession=record.clearSession;}
 if(r.status!=='cleared'&&required.length&&required.every(x=>merged.some(c=>c.playerId===x.playerId))){const latest=required.map(m=>merged.find(c=>c.playerId===m.playerId).firstClear).sort(order).at(-1);patch.status='cleared';patch.teamClearDate=latest.clearDate;patch.teamClearSession=latest.clearSession;}
 return {existing:false,collection:result,record,raidPatch:patch,newCollection:!c};
}
module.exports={candidates,planClaim};
