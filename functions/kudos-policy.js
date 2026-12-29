'use strict';
const {createHash}=require('node:crypto');
const {validId}=require('./policy');
const hash=parts=>createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const grantId=(raid,sender,receiver,badge)=>'k_'+hash([raid,sender,receiver,badge]);
function clean(d){
 if(![d.raidId,d.senderId,d.receiverId].every(validId)||d.senderId===d.receiverId)throw Error('玩家或副本格式錯誤，不可自我讚譽');
 if(!Array.isArray(d.badgeIds)||d.badgeIds.length<1||d.badgeIds.length>10||!d.badgeIds.every(validId)||new Set(d.badgeIds).size!==d.badgeIds.length)throw Error('請選擇1至10枚不重複的徽章');
 if(typeof d.message!=='string'||d.message.length>500)throw Error('留言最多500字元');
 if(d.consent!==true)throw Error('請確認公開留言與私人稽核說明');
 return {raidId:d.raidId,senderId:d.senderId,receiverId:d.receiverId,badgeIds:[...d.badgeIds],message:d.message.trim()};
}
function canGive(r,p,m,target,tm,d){return !!(r?.raidId===d.raidId&&r.status==='cleared'&&r.rosterConfirmed===true&&p?.playerId===d.senderId&&p.active!==false&&m?.raidId===d.raidId&&m.playerId===d.senderId&&m.interactionAllowed!==false&&m.active!==false&&!['former','inactive','disabled'].includes(m.status)&&((m.collectionEligible===true)||(['member','companion'].includes(p.memberType)&&m.status==='companion'))&&target?.playerId===d.receiverId&&tm?.raidId===d.raidId&&tm.playerId===d.receiverId&&tm.collectionEligible===true&&d.senderId!==d.receiverId);}
const validBadge=(b,id,rid)=>!!(b&&b.badgeId===id&&b.active!==false&&(b.scope==='universal'||(b.scope==='raid'&&b.raidId===rid)));
function publicRecord(d,b,id,createdAt){return {kudosId:id,raidId:d.raidId,senderId:d.senderId,receiverId:d.receiverId,badgeIds:[b],message:d.message,createdAt,updatedAt:createdAt,published:true};}
module.exports={hash,grantId,clean,canGive,validBadge,publicRecord};

// Alpha.5h1: one slot per raid/sender/badge, plus a distinct custom slot.
const B=require("./badge-policy"); const ICONS=B.ICONS;
const slotId=(raid,sender,badge,custom=false)=>'k_'+hash(['slot-v2',raid,sender,custom?'custom':'standard',custom?'':badge]);
function cleanCeremony(d){
 if(!validId(d.raidId)||!validId(d.senderId)||d.consent!==true)throw Error('請確認副本、玩家及公開與稽核說明');
 if(!Array.isArray(d.grants)||d.grants.length<1||d.grants.length>10)throw Error('每次請選擇1至10枚徽章');
 const seen=new Set();const grants=d.grants.map(g=>{
  if(!g||!validId(g.receiverId)||g.receiverId===d.senderId)throw Error('贈送對象格式錯誤，不可自我讚譽');
  if(typeof g.message!=='string'||g.message.length>500)throw Error('留言最多500字元');
  let out={receiverId:g.receiverId,message:g.message.trim()};let token;
  if(g.custom!==undefined){if(g.badgeId!==undefined)throw Error('自創徽章不可同時指定一般徽章');out.custom=B.custom(g.custom);token='custom';}
  else{if(!validId(g.badgeId))throw Error('徽章格式錯誤');out.badgeId=g.badgeId;token='standard:'+g.badgeId;}
  if(seen.has(token))throw Error('同一枚徽章只能給予一位隊友');seen.add(token);return out;
 });return {raidId:d.raidId,senderId:d.senderId,grants};
}
function canSend(r,p,m,d){return !!(r?.raidId===d.raidId&&r.status==='cleared'&&r.rosterConfirmed===true&&p?.playerId===d.senderId&&p.active!==false&&m?.raidId===d.raidId&&m.playerId===d.senderId&&m.interactionAllowed!==false&&m.active!==false&&!['former','inactive','disabled'].includes(m.status)&&((m.collectionEligible===true)||(['member','companion'].includes(p.memberType)&&m.status==='companion')));}
function spent(rows){return {badgeIds:[...new Set(rows.flatMap(k=>Array.isArray(k.badgeIds)?k.badgeIds:[]))],custom:rows.some(k=>!!k.customBadge)};}
module.exports={...module.exports,ICONS,slotId,cleanCeremony,canSend,spent};
