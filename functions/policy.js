'use strict';
const categories=['','照片','影片','迷因','語錄','故事'];
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
const canPost=(p,m,r)=>!!(p&&m&&r&&p.active!==false&&['member','companion'].includes(p.memberType)&&m.interactionAllowed!==false&&m.active!==false&&(m.collectionEligible===true||m.status==='companion')&&!['former','inactive','disabled'].includes(m.status)&&['progressing','cleared'].includes(r.status));
const canSee=(m,r,uid,pid,admin=false)=>admin||r.status==='cleared'||!!(uid&&m.ownerUid===uid&&m.playerId===pid);
const canEdit=(m,r,uid,pid,admin=false)=>admin||(r.status==='progressing'&&!!uid&&m.ownerUid===uid&&m.playerId===pid);
function clean(d){
 if(typeof d.content!=='string'||d.content.length>5000)throw Error('文字最多 5000 字元');
 const content=d.content.trim(),category=d.category||'';
 if(!categories.includes(category))throw Error('分類錯誤');
 if(d.sessionId&&!validId(d.sessionId))throw Error('場次格式錯誤');
 if(!Array.isArray(d.videoLinks)||d.videoLinks.length>5)throw Error('相關連結最多五個');
 const videoLinks=[...new Set(d.videoLinks.map(v=>{if(typeof v!=='string'||v.length>500||!/^https:\/\//i.test(v)||/[\s\\\u0000-\u001f\u007f]/u.test(v))throw Error('相關連結網址錯誤');let u;try{u=new URL(v)}catch{throw Error('相關連結網址錯誤')}if(u.protocol!=='https:'||u.username||u.password||!u.hostname||u.href.length>500)throw Error('請使用有效的 HTTPS 網址（不得含帳密）');return u.href;}))];
 return {content,category,sessionId:d.sessionId||null,videoLinks};
}
function publicPost(m,id,r,uid,pid,admin=false){return {strategyDate:m.strategyDate??null,associationState:m.associationState??(m.sessionId?"linked":"unassigned"),pendingSessionNumber:m.pendingSessionNumber??null,memoryId:id,raidId:m.raidId,playerId:m.playerId,sessionId:m.sessionId||null,content:m.content||'',category:m.category||'',videoLinks:m.videoLinks||[],imageCount:(m.imagePaths||[]).length,createdAt:m.createdAt||'',updatedAt:m.updatedAt||'',parentId:m.parentId||null,revision:m.revision||0,editable:canEdit(m,r,uid,pid,admin),appendable:!admin&&r.status==='cleared'&&m.ownerUid===uid&&m.playerId===pid};}
module.exports={validId,canPost,canSee,canEdit,clean,publicPost};
