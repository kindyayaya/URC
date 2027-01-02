// Story scope uses the existing immutable archive key, so historical document IDs
// and all existing session associations survive the upgrade unchanged.
// A second story is an independent scope record, with parentRaidId pointing
// to its canonical raid. The first legacy story keeps the canonical raid ID.
export const STORY_VERSION='STORY-1';
export const STORY_ACTIONS=['createStory','editStory','orderStories','deleteStory'];
const need=(ok,msg)=>{if(!ok)throw Error(msg);return ok};
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase();
const str=(v,max)=>{v=String(v??'').trim();need(v.length<=max&&!/[\x00-\x1f\x7f]/.test(v),'文字格式或長度錯誤');return v};
const validNo=n=>Number.isSafeInteger(n)&&n>0;
const fresh=db=>db.freshId?.()??globalThis.crypto.randomUUID().replaceAll('-','');
export const canonicalRaidId=r=>r?.parentRaidId||r?.raidId;
export const raidRoots=db=>db.raids.filter(r=>!r.parentRaidId);
export const storyExists=r=>!!r&&!r.storyRetired&&(r.storyCreated===true||!!r.parentRaidId||!!r.startDate||r.status==='cleared');
export const storyName=r=>String(r?.storyName??'').trim();
export function archiveNumbers(db){
 const numbers=new Map(),used=new Set();
 let high=0;
 for(const r of db.raids){
  if(validNo(r.storyArchiveHighWater))high=Math.max(high,r.storyArchiveHighWater);
  if(!validNo(r.archiveNumber))continue;
  need(!used.has(r.archiveNumber),'典藏編號重複，請先核對');
  numbers.set(r.raidId,r.archiveNumber);used.add(r.archiveNumber);high=Math.max(high,r.archiveNumber);
 }
 const unnumbered=db.raids.filter(r=>storyExists(r)&&!numbers.has(r.raidId)).sort((a,b)=>
  String(a.startDate??'').localeCompare(String(b.startDate??''))||(a.releaseOrder??0)-(b.releaseOrder??0)||a.raidId.localeCompare(b.raidId));
 for(const r of unnumbered)numbers.set(r.raidId,++high);
 return {numbers,high};
}
export const storyOrder=r=>Number.isSafeInteger(r.storyOrder)&&r.storyOrder>0?r.storyOrder:1;
export function storiesFor(db,rid){return db.raids.filter(r=>canonicalRaidId(r)===rid&&storyExists(r)).sort((a,b)=>storyOrder(a)-storyOrder(b)||String(a.storyCreatedAt??'').localeCompare(String(b.storyCreatedAt??''))||a.raidId.localeCompare(b.raidId))}
export function newestStory(db,rid){const stories=storiesFor(db,rid),{numbers}=archiveNumbers(db);return stories.sort((a,b)=>numbers.get(b.raidId)-numbers.get(a.raidId))[0]||null}
export const storyLabel=(db,r)=>storyName(r)||('Collection No. '+String(archiveNumbers(db).numbers.get(r.raidId)??0).padStart(3,'0'));
export const storyRoster=(db,rid)=>db.raidMembers.filter(m=>m.raidId===rid&&m.collectionEligible===true);
const rowsFor=(db,n,rid)=>(db[n]||[]).filter(x=>x.raidId===rid);
const lookup=(db,n,id)=>db[n].find(x=>x[n==='raids'?'raidId':n==='players'?'playerId':'collectionId']===id);
const mk=(r,p)=>r+'__'+p;
export function validateStories(db){
 const roots=new Set(raidRoots(db).map(r=>r.raidId));
 for(const r of db.raids){
  if(r.parentRaidId)need(roots.has(r.parentRaidId)&&r.parentRaidId!==r.raidId&&storyExists(r),'故事缺少原副本');
  if(r.storyName!=null)str(r.storyName,60);
  if(r.storyCreated===true||r.parentRaidId)need(validNo(r.archiveNumber)&&validNo(r.storyOrder),'故事缺少永久典藏編號或頁序');
 }
 archiveNumbers(db);
 for(const rid of roots){
  const ss=storiesFor(db,rid),named=ss.map(storyName).filter(Boolean);
  need(new Set(named.map(norm)).size===named.length,'故事名稱重複');
  need(new Set(ss.map(storyOrder)).size===ss.length,'故事頁序重複');
 }
}
function historical(db,r){
 const rid=r.raidId;
 return ['sessions','collections','memories','kudos'].some(n=>rowsFor(db,n,rid).length)||
  ['teamCompletion','firstPartyClear','firstClearDate','teamClearDate','firstClearSession','teamClearSession','partyEventId','clearVideo'].some(k=>!!r[k])||
  !!Object.keys(r.certificateLedger||{}).length&& !r.parentRaidId||
  !!r.partyClearHistory?.length||!!r.companionPromotions?.length||!!r.specialThanks?.length||
  rowsFor(db,'raidMembers',rid).some(m=>m.portraitDisplay||m.portraitAssetId);
}
export function canDeleteStory(db,r){return storyExists(r)&&!historical(db,r)}
const playerMatch=(db,n)=>db.players.filter(p=>[p.playerId,p.displayName,p.characterName,...(p.aliases||[])].some(x=>norm(x)===norm(n)));
function resolveRoster(db,ids,names){
 need(Array.isArray(ids)&&Array.isArray(names)&&ids.length<=8&&names.length<=8,'名單格式錯誤');
 const chosen=new Set(),created=[];
 for(const id of ids){const p=lookup(db,'players',id);need(p&&p.active!==false,'找不到玩家或玩家已停用');chosen.add(p.playerId)}
 for(const raw of names){
  const name=str(raw,80);if(!name)continue;
  const matches=playerMatch({...db,players:[...db.players,...created]},name);
  need(matches.length<=1,'角色名稱對應多個玩家，請使用永久 ID');
  if(matches.length){need(matches[0].active!==false,'此玩家已停用');chosen.add(matches[0].playerId);continue}
  const pid='p-'+String(fresh(db)).slice(0,32).toLowerCase();
  need(/^[a-z0-9][a-z0-9_-]{0,47}$/.test(pid)&&!lookup(db,'players',pid)&&!created.some(p=>p.playerId===pid),'永久玩家識別衝突');
  created.push({playerId:pid,displayName:name,characterName:name,aliases:[],memberType:'member',active:true,joinedAt:null});
  chosen.add(pid);
 }
 need(chosen.size>0&&chosen.size<=8,'請選擇 1 至 8 位固團成員');
 return {ids:[...chosen],created};
}
const initialState={status:'progressing',startDate:null,firstClearDate:null,firstClearSession:null,teamClearDate:null,teamClearSession:null,teamCompletion:null,firstPartyClear:null,partyEventId:null,partyReplaySuppressed:false,partyClearHistory:[],companionPromotions:[],specialThanks:[],clearVideo:null,fellowshipLineup:null,rosterConfirmed:true};
const rootFields=['nameZh','nameEn','clearTitle','releaseOrder','accent','description','coverImage','heroImage'];
export function planStory(db,action,f){
 validateStories(db);
 const r=lookup(db,'raids',f.raidId),root=lookup(db,'raids',f.parentRaidId||canonicalRaidId(r)),out=[];
 need(root&&!root.parentRaidId,'找不到原副本');
 const ss=storiesFor(db,root.raidId),byId=id=>ss.find(s=>s.raidId===id);
 const put=(name,id,data,exists=true)=>out.push({name,id,data,exists});
 const del=(name,id)=>out.push({name,id,exists:true,remove:true});
 const nameCheck=(val,s)=>{const name=str(val,60);need(!name||!ss.some(x=>x!==s&&norm(storyName(x))===norm(name)),'同一副本已有相同故事名稱');return name};
 function rosterChange(scope,ids){
  const old=rowsFor(db,'raidMembers',scope);
  for(const m of old)if(m.collectionEligible===true&&!ids.includes(m.playerId))put('raidMembers',mk(scope,m.playerId),{collectionEligible:false,status:'companion',interactionAllowed:true});
  for(const pid of ids){
   const m=old.find(x=>x.playerId===pid),cleared=rowsFor(db,'collections',scope).some(x=>x.playerId===pid);
   if(!m)put('raidMembers',mk(scope,pid),{raidId:scope,playerId:pid,joinedDate:null,collectionEligible:true,status:cleared?'cleared':'active',interactionAllowed:true},false);
   else if(!m.collectionEligible||m.status==='companion'||m.status==='former')put('raidMembers',mk(scope,pid),{collectionEligible:true,status:cleared?'cleared':'active',interactionAllowed:true});
  }
 }
 if(action==='createStory'){
  const name=nameCheck(f.name,null),roster=resolveRoster(db,f.memberIds??[],f.newNames??[]);
  const {numbers,high}=archiveNumbers(db);
  // Reserve displayed numbers for legacy first stories before assigning the next one.
  const first=!storyExists(root)&&!root.storyRetired&&!ss.length&&!historical(db,root);
  need(first||storyExists(root)||root.storyRetired===true,'原副本存在尚未核對的歷史資料');
  const sid=first?root.raidId:root.raidId+'-S-'+String(fresh(db)).slice(0,12).toUpperCase();
  need(first||(/^[A-Z0-9][A-Z0-9-]{0,47}$/.test(sid)&&!lookup(db,'raids',sid)),'永久故事識別衝突');
  const no=high+1,order=Math.max(0,...ss.map(storyOrder))+1,story={...initialState,storyCreated:true,storyRetired:false,storyName:name,storyOrder:order,archiveNumber:no,storyCreatedAt:new Date().toISOString()};
  if(first)put('raids',sid,{...story,storyArchiveHighWater:no,certificateLedger:root.certificateLedger||{},certificateSequences:root.certificateSequences||{}});
  else {
   const fields=Object.fromEntries(rootFields.filter(k=>root[k]!==undefined).map(k=>[k,root[k]]));
   put('raids',sid,{...fields,...story,parentRaidId:root.raidId,raidId:sid,certificateLedger:{},certificateSequences:{}},false);
   put('raids',root.raidId,{storyArchiveHighWater:no,...(root.archiveNumber?{}:numbers.has(root.raidId)?{archiveNumber:numbers.get(root.raidId)}:{})});
  }
  for(const x of db.raids)if(x.raidId!==root.raidId&&!validNo(x.archiveNumber)&&numbers.has(x.raidId))put('raids',x.raidId,{archiveNumber:numbers.get(x.raidId)});
  for(const p of roster.created)put('players',p.playerId,p,false);
  rosterChange(sid,roster.ids);
 }else if(action==='editStory'){
  const s=need(byId(f.raidId),'找不到故事'),name=nameCheck(f.name,s),oldIds=storyRoster(db,s.raidId).map(x=>x.playerId);
  // Renaming is independent of roster edits, including old disabled players.
  const patch={storyName:name};
  if(f.startDate!==undefined){
   const start=String(f.startDate??'')||null;
   need(!start||/^\d{4}-\d{2}-\d{2}$/.test(start)&&Number.isFinite(Date.parse(start))&&new Date(start).toISOString().slice(0,10)===start,'日期不正確');
   const sessions=rowsFor(db,'sessions',s.raidId);
   need(start===(s.startDate??null)||!s.firstClearDate&&s.status!=='cleared'&&!sessions.some(x=>!start||x.date&&x.date<start),'已有攻略歷史，不可清除或任意修改起始日');
   need(start||s.storyCreated===true||!s.startDate,'既有故事不可清除起始日');
   patch.startDate=start;
  }
  if(f.clearVideo!==undefined){
   const raw=str(f.clearVideo,2000);let link=null;if(raw){try{link=new URL(raw)}catch{}need(link?.protocol==='https:'&&!link.username&&!link.password,'媒體連結必須為 HTTPS 網址');}
   const prior=typeof s.clearVideo==='string'?s.clearVideo:s.clearVideo?.url;
   patch.clearVideo=link&&raw===prior?s.clearVideo:link?.href??null;
  }
  put('raids',s.raidId,patch);
  if(f.memberIds!==undefined||f.newNames!==undefined){
   const raw=f.memberIds??oldIds,extra=f.newNames??[],unchanged=Array.isArray(raw)&&!extra.some(x=>String(x).trim())&&raw.length===oldIds.length&&raw.every(x=>oldIds.includes(x));
   if(!unchanged){
    need(s.status!=='cleared','團隊通關後不可調整固團陣容');
    const roster=resolveRoster(db,raw,extra);
    out[0].data.rosterConfirmed=true;
    for(const p of roster.created)put('players',p.playerId,p,false);
    rosterChange(s.raidId,roster.ids);
   }
  }
 }else if(action==='orderStories'){
  const ids=f.storyIds;need(Array.isArray(ids)&&ids.length===ss.length&&new Set(ids).size===ss.length&&ids.every(id=>byId(id)),'故事頁序已變更，請重新讀取');
  ids.forEach((id,i)=>{if(storyOrder(byId(id))!==i+1)put('raids',id,{storyOrder:i+1})});
  need(out.length,'頁序未變更');
 }else if(action==='deleteStory'){
  const s=need(byId(f.raidId),'找不到故事');
  need(f.confirmFirst===true&&f.confirmSecond===true,'請完成兩次刪除確認');
  need(canDeleteStory(db,s),'已有歷史紀錄，不可刪除故事');
  if(s.parentRaidId){del('raids',s.raidId);put('raids',root.raidId,{storyArchiveHighWater:Math.max(archiveNumbers(db).high,root.storyArchiveHighWater||0)})}
  else{put('raids',s.raidId,{...initialState,status:'locked',rosterConfirmed:false,storyRetired:true,storyCreated:false,storyName:'',storyOrder:null,archiveNumber:null,storyArchiveHighWater:archiveNumbers(db).high})}
  for(const m of rowsFor(db,'raidMembers',s.raidId))del('raidMembers',mk(s.raidId,m.playerId));
 }else throw Error('未知故事操作');
 return out;
}
