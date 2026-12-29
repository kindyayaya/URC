'use strict';
const {validId}=require('./policy');
function target(d){if(!validId(d.playerId)||!['profile','collection','member'].includes(d.scope)||(d.scope==='collection'&&!validId(d.collectionId)||d.scope==='member'&&!validId(d.raidId)))throw Error('肖像識別碼錯誤');if(d.scope==='member')return {name:'raidMembers',id:d.raidId+'__'+d.playerId,key:'member_'+d.raidId+'__'+d.playerId};return {name:d.scope==='profile'?'players':'collections',id:d.scope==='profile'?d.playerId:d.collectionId,key:d.scope==='profile'?'profile_'+d.playerId:'collection_'+d.collectionId};}
function owns(p,c,d){return !!p&&p.playerId===d.playerId&&(d.scope==='profile'||(d.scope==='member'?c?.raidId===d.raidId&&c.playerId===d.playerId&&c.collectionEligible===true:c?.collectionId===d.collectionId&&c.playerId===d.playerId));}
function canEdit(p,c,d,isAdmin,anonymous){return owns(p,c,d)&&(isAdmin||anonymous&&(d.scope!=='member'||c.interactionAllowed!==false)&&p.active!==false&&['member','companion'].includes(p.memberType));}
function state(old,asset,restore=false){const initial=old?.initial||asset;const current=restore?old?.initial:asset;if(!current)throw Error('尚無初始肖像');return {initial,current,discard:old?.current?.path!==initial?.path&&old?.current?.path!==current.path?old?.current?.path:null};}
const publicMeta=a=>({version:a.version,width:a.width,height:a.height});
module.exports={target,owns,canEdit,state,publicMeta};
