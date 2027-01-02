import {STORY_ACTIONS,STORY_VERSION,planStory,canonicalRaidId,storyExists} from './story-model.js?v=v1301';
// Pure domain validation and change planning. No network or browser dependencies.
export const CORE=['players','raids','raidMembers','collections','sessions','badgeDefinitions'];
export const ROLES=['MT','ST','H1','H2','D1','D2','D3','D4'];
export const ROLE_PREFERRED_JOBS=Object.freeze({MT:['PLD','WAR','DRK','GNB'],ST:['PLD','WAR','DRK','GNB'],H1:['WHM','AST'],H2:['SCH','SGE'],D1:['MNK','DRG','NIN','SAM','RPR','VPR'],D2:['MNK','DRG','NIN','SAM','RPR','VPR'],D3:['BRD','MCH','DNC'],D4:['BLM','SMN','RDM','PCT']});
export function jobsForRole(db,role){const all=(db.jobGroups||[]).flatMap(g=>g.jobs);const preferred=(ROLE_PREFERRED_JOBS[role]||[]).filter(j=>all.includes(j));return {preferred,others:all.filter(j=>!preferred.includes(j))};}
export const IDS={players:'playerId',raids:'raidId',collections:'collectionId',sessions:'sessionId',badgeDefinitions:'badgeId'};
export const memberKey=(r,p)=>`${r}__${p}`;
export const sid=(r,n)=>`${r}-${String(n).padStart(3,'0')}`;
const need=(v,m)=>{if(!v)throw Error(m);return v};
const text=(v,max=200)=>{v=String(v??'').trim();need(v.length<=max,`文字不得超過 ${max} 字`);return v};
const required=(v,m,max=200)=>need(text(v,max),m);
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase();
const id=(v,upper=false)=>{v=text(v,48);need((upper?/^[A-Z0-9][A-Z0-9-]{0,47}$/:/^[a-z0-9][a-z0-9_-]{0,47}$/).test(v),'識別碼格式不正確');return v};
const date=(v,mandatory=false)=>{if(!v&&!mandatory)return null;need(/^\d{4}-\d{2}-\d{2}$/.test(v||'')&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'日期不正確');return v};
const num=(v,min,max)=>{const n=Number(v);need(v!==''&&v!=null&&Number.isInteger(n)&&n>=min&&n<=max,`請輸入 ${min} 至 ${max} 的整數`);return n};
const link=v=>{v=text(v,2000);if(!v)return null;let u;try{u=new URL(v)}catch{}need(u?.protocol==='https:'&&!u.username&&!u.password,'媒體連結必須為 HTTPS 網址');return u.href};
const lines=v=>{const a=String(v??'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);need(a.length<=50,'每個欄位最多 50 筆');return a};
const lookup=(db,n,k)=>db[n].find(x=>(n==='raidMembers'?memberKey(x.raidId,x.playerId):x[IDS[n]])===k);
const raid=(db,r)=>need(lookup(db,'raids',r),'找不到副本');
const requireStory=(db,r)=>{need(db.storyContractVersion!==STORY_VERSION||storyExists(r),'請先建立故事');return r};
const player=(db,p)=>need(lookup(db,'players',p),'找不到玩家');
const coll=(db,r,p)=>db.collections.find(c=>c.raidId===r&&c.playerId===p);
export function certificateGroup(db,r){
 const parent=db.storyContractVersion===STORY_VERSION?canonicalRaidId(r):r.raidId;
 const root=raid(db,parent),ids=new Set(db.raids.filter(x=>db.storyContractVersion===STORY_VERSION?canonicalRaidId(x)===parent:x.raidId===parent).map(x=>x.raidId));
 return {root,collections:db.collections.filter(c=>ids.has(c.raidId)),ids};
}
export function issuedCertificate(db,r,pid){
 const g=certificateGroup(db,r),entry=g.root.certificateLedger?.[pid];
 if(!entry)return null;
 const c=g.collections.find(x=>x.collectionId===entry.collectionId&&x.playerId===pid&&x.certificate);
 need(c&&Object.keys(c.certificate).every(k=>c.certificate[k]===entry[k]),'已有永久核發紀錄，請復原原收藏');
 return {collection:c,certificate:c.certificate};
}

const roster=(db,r)=>db.raidMembers.filter(m=>m.raidId===r&&m.collectionEligible);
const session=(db,r,n)=>db.sessions.find(s=>s.raidId===r&&s.sessionNumber===Number(n));
const roleJob=(db,j,r)=>{need('PLD WAR DRK GNB WHM SCH AST SGE MNK DRG NIN SAM RPR VPR BRD MCH DNC BLM SMN RDM PCT'.split(' ').includes(j),'無效職業');let g=db.jobGroups.find(g=>g.jobs.includes(j));need(g&&ROLES.includes(r),'職業或職位錯誤');need((g.code==='TANK'&&['MT','ST'].includes(r)||g.code==='HEALER'&&r.startsWith('H')||!['TANK','HEALER'].includes(g.code)&&r.startsWith('D')),'職業與職位不符')};
const change=(db,n,k,data)=>({name:n,id:k,data,exists:!!lookup(db,n,k)});
const mutableRaid=r=>need(r.status!=='cleared','團隊已通關；為保留歷史，不開放修改此項核心紀錄');
function clearData(db,f){const r=raid(db,f.raidId);need(r.status!=='locked','請先設定攻略開始日期');const p=player(db,f.playerId);const n=num(f.clearSession,1,999999),s=need(session(db,r.raidId,n),'請先建立該次出團');const d=date(f.clearDate,true);need(d>=r.startDate,'通關不得早於攻略開始');need(s.date===d,'通關日期必須與該場次日期一致，請先補齊出團日期');roleJob(db,f.job,f.role);if(s.participants!==null&&Array.isArray(s.participants)){need(s.participants.some(x=>x.playerId===p.playerId&&x.job===f.job&&x.role===f.role),'出團名單、職業、職位與通關資料不符');}else need(f.attest===true,'出團名單尚未補齊，請確認為符合資格的固團出團');return {r,p,n,d,record:{job:f.job,role:f.role,clearDate:d,clearSession:n}};}
export function nextSession(db,r){return Math.max(0,...db.sessions.filter(s=>s.raidId===r).map(s=>s.sessionNumber))+1;}
// Keep public participant and guest arrays intact; optional order stores their interleaving.
export function orderedSessionParticipants(s){const p=s?.participants||[],g=s?.guestParticipants||[],keys=[...p.map((_,i)=>'p'+i),...g.map((_,i)=>'g'+i)];const map=new Map([...p.map((x,i)=>['p'+i,x]),...g.map((x,i)=>['g'+i,x])]);const order=[...new Set([...(Array.isArray(s?.participantOrder)?s.participantOrder:[]),...keys])];return order.filter(k=>map.has(k)).map(k=>map.get(k));}
export function previousParticipants(db,r){const prev=[...db.sessions].filter(s=>s.raidId===r).sort((a,b)=>b.sessionNumber-a.sessionNumber)[0];return prev?(prev.participants==null?null:orderedSessionParticipants(prev)):[];}
// Use actual saved participation, strictly earlier than the edited session.
export function previousPlayerParticipation(db,rid,pid,before){
 const history=db.sessions.filter(s=>s.raidId===rid&&s.sessionNumber<Number(before)).sort((a,b)=>b.sessionNumber-a.sessionNumber);
 for(const s of history){const p=(s.participants||[]).find(x=>x.playerId===pid&&x.job&&x.role);if(p)return {job:p.job,role:p.role};}
 return null;
}
// Defaults are suggestions only. Saved firstClear snapshots are independent.
export function clearProfileDefaults(db,p,clearDate){
 const history=db.collections.filter(c=>c.playerId===p.playerId&&c.firstClear&&(!clearDate||c.firstClear.clearDate<=clearDate)).map(c=>c.firstClear).sort((a,b)=>String(b.clearDate).localeCompare(String(a.clearDate)));
 const name=String(p.characterName??'').trim()||history.find(f=>String(f.characterName??'').trim())?.characterName||p.displayName||'';
 const server=String(p.server??'').trim()||history.find(f=>String(f.server??'').trim())?.server||'';
 return {characterName:name,server};
}
// Resolve the typed player against the roster for this raid only.
export function resolveSessionPlayer(db,rid,value){const name=text(value,100);if(!name)return null;const matches=db.players.filter(p=>[p.playerId,p.displayName,...(p.aliases||[])].some(v=>norm(v)===norm(name)));need(matches.length<=1,'玩家名稱對應多個帳號，請輸入永久代號');const p=matches[0],m=p&&lookup(db,'raidMembers',memberKey(rid,p.playerId));if(p&&m&&(p.active===false||m.active===false||['former','disabled','inactive'].includes(m.status)))return {playerId:p.playerId,kind:'已停用或退出'};if(p&&!m&&p.active!==false)return {playerId:p.playerId,kind:'已登錄・儲存時加入協力夥伴'};if(m&&p.active!==false&&m.active!==false&&!['former','disabled','inactive'].includes(m.status)&&(m.collectionEligible||m.status==='companion'))return {playerId:p.playerId,kind:m.collectionEligible?'正式團員':'協力夥伴'};return {name,kind:'其他'};}
// Team completion and the same-session award are separate events.
// New awards require every official member, not a fixed eight formal members.
// Qualified snapshots exclude companions; actual confirmed rows remain mandatory.
export function firstPartyCandidate(db,r,memberIds=roster(db,r.raidId).map(m=>m.playerId)){
 if(!r.rosterConfirmed||r.status==='locked')return null;
 const ids=new Set(memberIds);
 if(!ids.size||ids.size>ROLES.length||ids.size!==memberIds.length)return null;
 const sameRow=(x,y)=>x.playerId===y.playerId&&x.job===y.job&&x.role===y.role;
 for(const s of db.sessions.filter(s=>s.raidId===r.raidId&&s.clearConfirmed===true&&s.date&&Number.isInteger(s.sessionNumber))
  .sort((a,b)=>a.date.localeCompare(b.date)||a.sessionNumber-b.sessionNumber)){
  const actual=s.clearParticipants;
  if(!Array.isArray(actual)||!actual.length||actual.length>ROLES.length||!Array.isArray(s.participants))continue;
  if(new Set(actual.map(x=>x.playerId)).size!==actual.length||new Set(actual.map(x=>x.role)).size!==actual.length)continue;
  const rows=s.qualifiedClearParticipants??(db.coreContractVersion?[]:actual.filter(x=>ids.has(x.playerId)));
  if(!Array.isArray(rows)||rows.length!==ids.size||new Set(rows.map(x=>x.playerId)).size!==ids.size)continue;
  if(!rows.every(x=>ids.has(x.playerId)&&actual.some(y=>sameRow(x,y))&&s.participants.some(y=>sameRow(x,y))))continue;
  try{for(const x of actual)roleJob(db,x.job,x.role);}catch{continue;}
  return {sessionId:s.sessionId,sessionNumber:s.sessionNumber,date:s.date,
   lineup:rows.map(({playerId,job,role})=>({playerId,job,role}))};
 }
 return null;
}
export function firstParty(db,r){
 // CORE awards are saved by an explicit confirmation, never inferred on page load.
 return r.firstPartyClear||(!db.coreContractVersion?firstPartyCandidate(db,r):null);
}

// Fellowship is a display-only representative configuration. Never modify clear/certificate records.
function validFellowshipLineup(db,r,rows){
 const ids=new Set(roster(db,r.raidId).map(x=>x.playerId));
 if(!ids.size||ids.size>ROLES.length||!Array.isArray(rows)||rows.length!==ids.size)return false;
 if(!rows.every(x=>x&&ids.has(x.playerId)&&ROLES.includes(x.role)))return false;
 if(new Set(rows.map(x=>x.playerId)).size!==ids.size||new Set(rows.map(x=>x.role)).size!==ids.size)return false;
 try{for(const x of rows)roleJob(db,x.job,x.role);}catch{return false}
 return true;
}
export function fellowshipConfig(db,r){
 if(!r||r.status==='locked')return null;
 const ids=new Set(roster(db,r.raidId).map(x=>x.playerId));
 const ordered=rows=>rows.map(({playerId,job,role})=>({playerId,job,role})).sort((a,b)=>ROLES.indexOf(a.role)-ROLES.indexOf(b.role));
 const win=firstParty(db,r);
 if(validFellowshipLineup(db,r,win?.lineup))return {source:'clear',sessionNumber:win.sessionNumber,date:win.date,lineup:ordered(win.lineup)};
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const history=db.sessions.filter(s=>s.raidId===r.raidId&&s.date&&s.date<=today&&Array.isArray(s.participants)).sort((a,b)=>b.date.localeCompare(a.date)||b.sessionNumber-a.sessionNumber);
 for(const s of history){
  const rows=s.participants.filter(x=>ids.has(x?.playerId));
  if(validFellowshipLineup(db,r,rows))return {source:'session',sessionNumber:s.sessionNumber,date:s.date,lineup:ordered(rows)};
 }
 if(validFellowshipLineup(db,r,r.fellowshipLineup))return {source:'manual',lineup:ordered(r.fellowshipLineup)};
 return null;
}

// A completed raid may only be extended using the same already-confirmed clear.
export function promotionCandidate(db,r,pid,s){
 const t=r?.teamCompletion,w=r?.firstPartyClear;
 if(!pid||!s||!t||!w||!r.partyEventId||!t.eventId||r.status!=='cleared'||!r.rosterConfirmed||
    s.raidId!==r.raidId||s.clearConfirmed!==true||s.sessionId!==w.sessionId||s.sessionId!==t.sessionId||
    s.date!==w.date||s.date!==t.completedDate||s.date!==r.teamClearDate||
    s.sessionNumber!==w.sessionNumber||s.sessionNumber!==t.sessionNumber||s.sessionNumber!==r.teamClearSession)return null;
 const p=lookup(db,'players',pid),m=lookup(db,'raidMembers',memberKey(r.raidId,pid));
 if(!p||p.active===false||p.memberType!=='member'||!m||m.active===false||m.status!=='companion'||m.collectionEligible!==false||
    coll(db,r.raidId,pid)||Object.hasOwn(r.certificateLedger||{},pid)||!r.certificateLedger||!r.certificateSequences)return null;
 const ids=roster(db,r.raidId).map(x=>x.playerId);
 if(!ids.length||ids.length>=ROLES.length||!Array.isArray(t.memberIds)||t.memberIds.length!==ids.length||
    new Set(t.memberIds).size!==ids.length||!ids.every(x=>t.memberIds.includes(x)&&coll(db,r.raidId,x)))return null;
 const old=firstPartyCandidate({...db,sessions:[s]},r,ids);
 if(!old||!Array.isArray(w.lineup)||w.lineup.length!==old.lineup.length||!old.lineup.every((x,i)=>same(x,w.lineup[i])))return null;
 const row=s.clearParticipants.find(x=>x.playerId===pid);
 if(!row||!s.participants.some(x=>same(x,row)))return null;
 return {playerId:pid,job:row.job,role:row.role};
}

export function plan(db,action,f){
 if(STORY_ACTIONS.includes(action)){need(db.storyContractVersion===STORY_VERSION,'故事功能尚未啟用');return planStory(db,action,f);}
 if(db.storyContractVersion===STORY_VERSION&&['roster','fellowshipLineup','confirmRoster','session','reassignParty','issue','promoteCompanion','firstClear','jobClear','confirmClearLineup','thanks'].includes(action))requireStory(db,raid(db,f.raidId));
 let out=[];const put=(n,k,data)=>out.push(change(db,n,k,data));
 switch(action){
 case 'player':{
  const k=id(f.playerId),old=lookup(db,'players',k);need(!!old===!!f.editExisting,'永久代號已使用或已不存在，請重新選擇');const name=required(f.displayName,'請輸入玩家 ID',80),aliases=lines(f.aliases).map(x=>text(x,80));need(aliases.length<=20,'別名最多 20 個');need(new Set([name,...aliases].map(norm)).size===aliases.length+1,'玩家名稱或別名重複');
  need(!db.players.some(p=>p.playerId!==k&&([p.displayName,...(p.aliases||[])].some(a=>[name,...aliases].map(norm).includes(norm(a)))||p.urlAliases?.includes(k))),'玩家名稱、別名或永久代號已使用');
  need(['member','companion'].includes(f.memberType),'身分類型錯誤');
  need(f.personalArchiveEnabled===undefined||typeof f.personalArchiveEnabled==='boolean','個人典藏館設定格式錯誤');
  const update={playerId:k,displayName:name,aliases,memberType:f.memberType,active:!!f.active,...(f.personalArchiveEnabled===undefined?{}:{personalArchiveEnabled:f.personalArchiveEnabled}),joinedAt:old?.joinedAt??date(f.joinedAt),...(f.characterName===undefined?{}:{characterName:text(f.characterName,100)||null}),...(f.server===undefined?{}:{server:text(f.server,100)||null})};
  put('players',k,update);
  // Saving an existing active member (including a previously saved identity)
  // also completes every provable same-session companion promotion. The
  // per-raid roster remains unchanged when that evidence does not exist.
  if(old&&update.memberType==='member'&&update.active&&db.storyContractVersion!==STORY_VERSION){
   const p={...old,...update},projected={...db,players:db.players.map(x=>x.playerId===k?p:x)};
   for(const r of db.raids){
    const s=r.teamCompletion&&db.sessions.find(x=>x.raidId===r.raidId&&x.sessionId===r.teamCompletion.sessionId);
    const row=promotionCandidate(projected,r,k,s);
    if(!row)continue;
    const profile=clearProfileDefaults(projected,p,s.date);
    out.push(...plan(projected,'promoteCompanion',{raidId:r.raidId,playerId:k,clearSession:s.sessionNumber,sessionId:s.sessionId,job:row.job,role:row.role,characterName:profile.characterName||k,server:profile.server,confirm:true}));
   }
  }
  break;
 }
 case 'deleteTest':{
  const k='alpha2-test',p=need(lookup(db,'players',k),'測試玩家不存在');need(p.displayName==='Alpha2測試','測試玩家已更名，不允許刪除');need(!db.raidMembers.some(x=>x.playerId===k)&&!db.collections.some(x=>x.playerId===k)&&!db.sessions.some(s=>s.participants?.some(x=>x.playerId===k)),'此玩家已被引用，不允許刪除');out.push({name:'players',id:k,remove:true,exists:true});break;
 }
 case 'raid':{
  const k=id(f.raidId,true),old=lookup(db,'raids',k);need(!!old===!!f.editExisting,'副本代號已使用或已不存在，請重新選擇');if(db.storyContractVersion===STORY_VERSION){
   need(!old?.parentRaidId,'請在原副本管理編輯共用資料');
   need(f.startDate===undefined||date(f.startDate)===(old?.startDate??null),'請在故事管理修改攻略起始日');
   need(f.clearVideo===undefined||link(f.clearVideo)===(typeof old?.clearVideo==='string'?old.clearVideo:old?.clearVideo?.url??null),'請在故事管理修改通關影片');
   need(/^#[0-9a-f]{6}$/i.test(f.accent),'主色格式錯誤');
   put('raids',k,{raidId:k,nameZh:required(f.nameZh,'請輸入中文名稱'),nameEn:required(f.nameEn,'請輸入英文名稱'),clearTitle:text(f.clearTitle)||null,releaseOrder:num(f.releaseOrder,1,9999),accent:f.accent,description:text(f.description,5000),coverImage:link(f.coverImage),heroImage:link(f.heroImage),...(old?{}:{status:'locked',startDate:null,clearVideo:null,certificateLedger:{},certificateSequences:{},teamCompletion:null,firstClearDate:null,teamClearDate:null,rosterConfirmed:false})});break;
  }const start=date(f.startDate);if(old?.startDate)need(start===old.startDate||(!old.firstClearDate&&old.status!=='cleared'&&!db.sessions.some(s=>s.raidId===k&&s.date&&(!start||s.date<start))),'已有攻略歷史，不可清除或任意修改起始日');
  if(!start)need(!db.sessions.some(s=>s.raidId===k),'已有出團紀錄不可鎖定');
  need(/^#[0-9a-f]{6}$/i.test(f.accent),'主色格式錯誤');
  const started=db.raids.filter(r=>r.startDate).sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.releaseOrder-b.releaseOrder||a.raidId.localeCompare(b.raidId));let max=Math.max(0,...db.raids.map(r=>r.archiveNumber||0));let number=old?.archiveNumber;for(const r of started){if(!r.archiveNumber){const n=++max;if(r.raidId===k)number=n;else put('raids',r.raidId,{archiveNumber:n});}}if(start&&!number)number=++max;
  put('raids',k,{...(number?{archiveNumber:number}:{}),raidId:k,nameZh:required(f.nameZh,'請輸入中文名稱'),nameEn:required(f.nameEn,'請輸入英文名稱'),clearTitle:text(f.clearTitle)||null,releaseOrder:num(f.releaseOrder,1,9999),accent:f.accent,startDate:start,status:old?.status==='cleared'?'cleared':start?'progressing':'locked',description:text(f.description,5000),coverImage:link(f.coverImage),heroImage:link(f.heroImage),clearVideo:link(f.clearVideo),...(old?{}:{certificateLedger:{},certificateSequences:{},teamCompletion:null,firstClearDate:null,teamClearDate:null,rosterConfirmed:false})});break;
 }
 case 'roster':{
  const r=raid(db,f.raidId),p=player(db,f.playerId);const k=memberKey(r.raidId,p.playerId),old=lookup(db,'raidMembers',k),has=!!coll(db,r.raidId,p.playerId);if(db.storyContractVersion===STORY_VERSION)need(!!old?.collectionEligible===!!f.collectionEligible,'固團陣容請至故事管理調整');need(r.status!=='cleared'||!!old?.collectionEligible===!!f.collectionEligible,'團隊通關後不可更改正式收藏名單');
  put('raidMembers',k,{raidId:r.raidId,playerId:p.playerId,joinedDate:old?.joinedDate??date(f.joinedDate),collectionEligible:!!f.collectionEligible,status:f.collectionEligible?(has?'cleared':'active'):(old?.collectionEligible||old?.status==='former'?'former':'companion'),interactionAllowed:!!f.interactionAllowed});if(r.rosterConfirmed&&!!old?.collectionEligible!==!!f.collectionEligible)put('raids',r.raidId,{rosterConfirmed:false});break;
 }
 case 'fellowshipLineup':{
  const r=raid(db,f.raidId);need(r.status!=='locked','請先開始攻略');
  const current=fellowshipConfig(db,r);
  need(!current||current.source==='manual','已有完整實際隊伍配置，無須手動設定');
  need(validFellowshipLineup(db,r,f.lineup),'須涵蓋所有正式團員，職位不得重複且職業須符合定位');
  const lineup=f.lineup.map(({playerId,job,role})=>({playerId,job,role})).sort((a,b)=>ROLES.indexOf(a.role)-ROLES.indexOf(b.role));
  put('raids',r.raidId,{fellowshipLineup:lineup});break;
 }
 case 'confirmRoster':{
  const r=raid(db,f.raidId);mutableRaid(r);need(roster(db,r.raidId).length>0,'請先建立正式收藏成員');need(f.confirm===true,'請確認名單及分母');put('raids',r.raidId,{rosterConfirmed:true});break;
 }
 case 'session':{
  const r=raid(db,f.raidId);need(r.status!=='locked','請先設定攻略開始日期');need(/^[0-9]+$/.test(String(f.sessionNumber)),'場次須為十進位整數');const n=num(f.sessionNumber,1,999999),old=session(db,r.raidId,n),k=old?.sessionId||fresh(db);need(old||!lookup(db,'sessions',k),'永久場次 ID 衝突');need(old||n===nextSession(db,r.raidId),'新增場次須依序編號');const d=date(f.date);const starting=db.storyContractVersion===STORY_VERSION&&storyExists(r)&&r.storyCreated===true&&!r.startDate;need(!starting||n===1&&d,'首場出團須提供日期');need(starting||!d||d>=r.startDate,'出團日期不得早於攻略開始');
  const neighbors=db.sessions.filter(s=>s.raidId===r.raidId&&s.date&&s.sessionNumber!==n);need(!d||!neighbors.some(s=>s.sessionNumber<n?s.date>d:s.date<d),'出團日期與前後場次順序不符');
  need(!(f.unknown&&(f.participants||[]).some(x=>x&&(String(x.playerId??'').trim()||x.job))),'已填寫出團配置，請取消勾選「參與名單尚未確認」再儲存');
  const participants=f.unknown?null:[],guests=[],participantOrder=[];if(participants!==null){const rows=f.participants||[];need(rows.length<=32,'最多32筆參與配置');for(const x of rows){const who=resolveSessionPlayer(db,r.raidId,x.playerId);need(who,'請輸入玩家名稱');roleJob(db,x.job,x.role);if(who.playerId){participantOrder.push('p'+participants.length);participants.push({playerId:who.playerId,job:x.job,role:x.role});}else{participantOrder.push('g'+guests.length);guests.push({name:who.name,job:x.job,role:x.role});}}const keys=[...participants.map(x=>`${x.playerId}|${x.job}|${x.role}`),...guests.map(x=>`${norm(x.name)}|${x.job}|${x.role}`)];need(new Set(keys).size===keys.length,'出團玩家、職業及職位完全重複');}
  const refs=db.collections.filter(c=>c.raidId===r.raidId).flatMap(c=>[c.firstClear,...(c.jobClears||[])].filter(j=>j.clearSession===n).map(j=>({playerId:c.playerId,...j})));if(r.firstClearSession===n)need(d===r.firstClearDate,'不可變更已知初通關場次日期');if(r.teamClearSession===n)need(d===r.teamClearDate,'不可變更團隊通關場次日期');for(let j of refs){need(d===j.clearDate,'不可變更已引用的通關日期');need(participants===null||participants.some(x=>x.playerId===j.playerId&&x.role===j.role&&x.job===j.job),'參與配置與既有通關紀錄不符');}
  if(old?.clearConfirmed){need(d===old.date&&((old.participants==null&&participants===null)||Array.isArray(participants)&&old.clearParticipants.every(j=>participants.some(x=>x.playerId===j.playerId&&x.job===j.job&&x.role===j.role))),'已確認通關配置，不能修改日期或移除該配置');}
  put('sessions',k,{sessionId:k,raidId:r.raidId,sessionNumber:n,date:d,progress:text(f.progress,1000)||null,strategy:text(f.strategy,1000)||null,isMilestone:!!f.isMilestone,participants,guestParticipants:participants===null?(old?.guestParticipants||[]):guests,participantOrder:participants===null?[]:participantOrder,duration:f.duration===''||f.duration==null?null:num(f.duration,1,1440),videoLinks:lines(f.videoLinks).map(link).filter(Boolean)});for(const pid of new Set((participants||[]).map(x=>x.playerId))){
   const key=memberKey(r.raidId,pid);
   if(!lookup(db,'raidMembers',key))put('raidMembers',key,{raidId:r.raidId,playerId:pid,joinedDate:d,collectionEligible:false,status:'companion',interactionAllowed:true});
  }
  if(starting)put('raids',r.raidId,{startDate:d});
  if(guests.length){const thanks=(r.specialThanks||[]).map(t=>typeof t==='string'?{name:t,sessionIds:[]}:{...t,sessionIds:[...(t.sessionIds||[])]});for(const g of guests){let t=thanks.find(x=>norm(x.name)===norm(g.name));if(!t){t={name:g.name,sessionIds:[]};thanks.push(t);}if(!t.sessionIds.includes(k))t.sessionIds.push(k);}need(thanks.length<=500,'致謝最多500人');put('raids',r.raidId,{specialThanks:thanks});}break;
 }
 case 'reassignParty':{
  const r=raid(db,f.raidId),before=firstParty(db,r);
  need(f.confirm===true,'請勾選確認重新指定全員通關場次');
  need(before&&before.sessionId===f.previousSessionId,'原全員通關場次已變更，請重新載入');
  const after=firstPartyCandidate({...db,sessions:db.sessions.filter(s=>s.sessionId===f.sessionId)},r,before.lineup.map(x=>x.playerId));
  need(after&&after.sessionId!==before.sessionId,'請選擇原全員通關成員共同確認通關的另一場紀錄');
  const entry={before,after,changedAt:new Date().toISOString()};
  put('raids',r.raidId,{firstPartyClear:after,partyReplaySuppressed:true,partyClearHistory:[...(r.partyClearHistory||[]),entry]});
  break;
 }
 case 'issue':{
  const r=raid(db,f.raidId),c=need(coll(db,r.raidId,f.playerId),'原收藏遺失，請核對永久紀錄');
  const group=certificateGroup(db,r),owner=group.root,ledger=need(owner.certificateLedger,'尚未完成核對'),seq=need(owner.certificateSequences,'尚未完成核對');
  need(c.certificate===null&&!Object.hasOwn(ledger,c.playerId)&&f.confirm===true,'已核發或未確認，不可換發');
  need(db.collections.filter(y=>y.raidId===r.raidId&&y.playerId===c.playerId).length===1,'重複收藏，請核對');
  for(const other of group.collections.filter(y=>y.certificate)){
   const prior=ledger[other.playerId];
   need(prior?.collectionId===other.collectionId&&Object.keys(other.certificate).every(k=>prior[k]===other.certificate[k])&&seq[prior.role]>=prior.serial,'永久核發紀錄或序列缺失，停止核發');
  }
  const x=need(evidence(db,c).find(x=>x.sessionId===f.sessionId&&x.job===f.job&&x.role===f.role&&x.clearDate===f.clearDate&&x.sessionNumber===f.sessionNumber),'請重新核對完整通關來源');
  const serial=(seq[x.role]??0)+1;
  need(!Object.values(ledger).some(y=>y.collectionId===c.collectionId),'此永久收藏已有核發紀錄');
  need(!r.teamCompletion||r.status==='cleared','攻略完成狀態不一致');
  need(Number.isSafeInteger(serial)&&serial>=1&&serial<=99&&Object.values(ledger).every(y=>y.role!==x.role||y.serial<serial),'序列已滿或異常，請核對');
  const certificate={...x,serial,certificateNo:'URC-'+owner.raidId+'-'+x.role+'-'+x.job+'-'+String(serial).padStart(2,'0'),issuedAt:new Date().toISOString(),source:'issued'};
  put('collections',c.collectionId,{certificate});
  put('raids',owner.raidId,{certificateLedger:{...ledger,[c.playerId]:{collectionId:c.collectionId,...certificate}},certificateSequences:{...seq,[x.role]:serial}});break;
 }
 case 'promoteCompanion':{
  need(db.storyContractVersion!==STORY_VERSION,'已完成的故事名單不可變更，請建立獨立故事');
  const r=raid(db,f.raidId),p=player(db,f.playerId),s=session(db,r.raidId,f.clearSession);
  const x=need(promotionCandidate(db,r,p.playerId,s),'不符合協力夥伴轉正補登資格：須為正式團員、已確認原全員通關場次，且尚無正式收藏');
  need(f.confirm===true&&f.sessionId===s.sessionId&&f.job===x.job&&f.role===x.role,'請核對原始通關配置並確認補登');
  const self=p.selfJobClears?.find(j=>j.raidId===canonicalRaidId(r)&&j.job===x.job);
  need(!self?.clearDate||self.clearDate<=s.date,'自主日期晚於固團日期，請核對');
  const k='COL_'+fresh(db),key=memberKey(r.raidId,p.playerId),m=lookup(db,'raidMembers',key);
  need(!lookup(db,'collections',k),'永久收藏 ID 衝突');
  const record={job:x.job,role:x.role,clearDate:s.date,clearSession:s.sessionNumber,sessionId:s.sessionId};
  put('collections',k,{collectionId:k,playerId:p.playerId,raidId:r.raidId,certificate:null,acknowledgedAt:null,
   firstClear:{...record,...(m.portraitDisplay?{portraitSnapshot:m.portraitDisplay}:{}),characterName:required(f.characterName,'請提供角色名稱',100),server:text(f.server,100)||null,portrait:link(f.portrait)},jobClears:[record]});
  put('raidMembers',key,{collectionEligible:true,status:'cleared'});
  put('sessions',s.sessionId,{qualifiedClearParticipants:[...s.qualifiedClearParticipants,x]});
  put('raids',r.raidId,{
   teamCompletion:{...r.teamCompletion,memberIds:[...r.teamCompletion.memberIds,p.playerId]},
   firstPartyClear:{...r.firstPartyClear,lineup:[...r.firstPartyClear.lineup,x]},
   companionPromotions:[...(r.companionPromotions||[]),{...x,sessionId:s.sessionId,sessionNumber:s.sessionNumber,date:s.date,collectionId:k,recordedAt:new Date().toISOString()}]
  });break;
 }
 case 'firstClear':
 case 'jobClear':
 case 'confirmClearLineup':{
  const r=raid(db,f.raidId),s=need(session(db,r.raidId,f.clearSession),'找不到場次'),manual=action!=='confirmClearLineup';
  need(r.status!=='locked'&&r.rosterConfirmed&&s.date&&s.date>=r.startDate&&s.date<=today(),'請核對正式名單及實際通關日期');
  const old=s.clearParticipants||[],qualified=s.qualifiedClearParticipants||[];
  let parts;
  if(manual){
   clearData(db,f);
   const c=coll(db,r.raidId,f.playerId);
   need(action==='firstClear'?!c:c&&!c.jobClears.some(x=>x.job===f.job),'請重新核對既有收藏');
   need(!old.some(x=>x.playerId===f.playerId&&x.job===f.job&&x.role===f.role),'此配置已確認通關；如為協力夥伴轉正，請在玩家管理儲存固團成員身分');
   parts=[...old,{playerId:f.playerId,job:f.job,role:f.role}];
  }else{
   need(f.confirm===true&&Array.isArray(f.clearIndices)&&Array.isArray(s.participants),'請核對實際配置');
   parts=f.clearIndices.map(i=>need(Number.isInteger(i)&&s.participants[i],'配置不符'));
  }
  need(parts.length&&parts.length<=8&&new Set(parts.map(x=>x.playerId)).size===parts.length&&new Set(parts.map(x=>x.role)).size===parts.length,'通關配置玩家或職位重複');
  need(old.every(x=>parts.some(y=>same(x,y))),'不可撤銷已確認通關');
  const q=[...qualified];
  for(const x of parts){
   roleJob(db,x.job,x.role);
   if(old.some(y=>same(x,y)))continue;
   const pid=x.playerId,p=player(db,pid),key=memberKey(r.raidId,pid),m=lookup(db,'raidMembers',key);
   need(p.active!==false&&m&&m.active!==false&&!['former','inactive','disabled'].includes(m.status),'請核對玩家資格');
   if(!m.collectionEligible){need(!manual,'非正式團員');continue;}
   q.push({playerId:pid,role:x.role,job:x.job});
   const record={job:x.job,role:x.role,clearDate:s.date,clearSession:s.sessionNumber,sessionId:s.sessionId};
   const c=coll(db,r.raidId,pid),self=p.selfJobClears?.find(j=>j.raidId===canonicalRaidId(r)&&j.job===x.job);
   if(c){
    const prior=c.jobClears.find(j=>j.job===x.job);
    for(const h of [c.firstClear,prior].filter(Boolean))need(s.date>=h.clearDate&&s.sessionNumber>=h.clearSession,'早於既有初通關或職業歷史，請人工核對');
    if(!prior)put('collections',c.collectionId,{jobClears:[...c.jobClears,record]});
   }else{
    if(db.storyContractVersion===STORY_VERSION){
     const existing=issuedCertificate(db,r,pid);
     // A player may already own the one canonical certificate from another story.
     // The current story still needs its own independent clear evidence.
     if(existing)need(existing.collection.raidId!==r.raidId,'已有永久核發紀錄，請復原原收藏');
    }else need(!Object.hasOwn(r.certificateLedger||{},pid),'已有永久核發紀錄，請復原原收藏');
    need(!r.teamCompletion?.memberIds.includes(pid),'已完成歷史缺少收藏，請復原原紀錄');
    const k='COL_'+fresh(db),profile=clearProfileDefaults(db,p,s.date);
    need(!lookup(db,'collections',k),'永久收藏 ID 衝突');
    put('collections',k,{collectionId:k,playerId:pid,raidId:r.raidId,certificate:null,acknowledgedAt:null,
     firstClear:{...record,...(m.portraitDisplay?{portraitSnapshot:m.portraitDisplay}:{}),characterName:manual?required(f.characterName,'請提供角色名稱',100):profile.characterName||pid,server:(manual?text(f.server,100):profile.server)||null,portrait:manual?link(f.portrait):null},jobClears:[record]});
    put('raidMembers',key,{status:'cleared'});
   }
   need(!self?.clearDate||self.clearDate<=s.date,'自主日期晚於固團日期，請核對');
  }
  const lineup={clearConfirmed:true,clearParticipants:parts,qualifiedClearParticipants:q};
  put('sessions',s.sessionId,lineup);
  const patch={};
  if(q.length&&(!r.firstClearDate||s.date<r.firstClearDate||s.date===r.firstClearDate&&s.sessionNumber<r.firstClearSession))Object.assign(patch,{firstClearDate:s.date,firstClearSession:s.sessionNumber});
  const win=!r.firstPartyClear&&firstPartyCandidate({...db,sessions:[{...s,...lineup}]},r);
  if(win)Object.assign(patch,{firstPartyClear:win,partyEventId:fresh(db),partyReplaySuppressed:false});
  if(Object.keys(patch).length)put('raids',r.raidId,patch);
  break;
 }
 case 'collectionDetails':{
  const c=need(lookup(db,'collections',f.collectionId),'找不到收藏');const optional=(v)=>v===''||v==null?null:num(v,0,99999);put('collections',c.collectionId,{clearVideo:link(f.clearVideo),gallery:lines(f.gallery).map(link),quotes:lines(f.quotes).map(q=>text(q,1000)),personalDays:optional(f.personalDays),personalSessionCount:optional(f.personalSessionCount)});break;
 }
 case 'thanks':{
  const r=raid(db,f.raidId),names=String(f.names??'').split(/\r?\n/).map(x=>text(x,100)).filter(Boolean);need(names.length<=500,'致謝最多500人');need(new Set(names.map(norm)).size===names.length,'致謝名稱重複');const old=r.specialThanks||[];put('raids',r.raidId,{specialThanks:names.map(name=>({name,sessionIds:old.find(t=>norm(t.name??t)===norm(name))?.sessionIds||[]}))});break;
 }
 case 'seedOfficialBadges':{
  const definitions=[{"badgeId": "steadfast-guardian", "nameZh": "堅實之盾", "nameEn": "Steadfast Guardian", "category": "穩定度", "description": "無論經歷多少次失敗，你始終是讓隊友安心的存在。", "icon": "盾", "scope": "universal", "raidId": null, "sortOrder": 1, "active": true}, {"badgeId": "light-of-salvation", "nameZh": "逆轉之光", "nameEn": "Light of Salvation", "category": "臨場反應", "description": "在最危急的時刻，你總能為隊伍帶來一線希望。", "icon": "✦", "scope": "universal", "raidId": null, "sortOrder": 2, "active": true}, {"badgeId": "guiding-star", "nameZh": "引路之星", "nameEn": "Guiding Star", "category": "攻略理解", "description": "在混亂與未知之中，你為隊伍指引了前進的方向。", "icon": "羅盤", "scope": "universal", "raidId": null, "sortOrder": 3, "active": true}, {"badgeId": "undying-flame", "nameZh": "不滅之焰", "nameEn": "Undying Flame", "category": "毅力與堅持", "description": "即使一次又一次倒下，你仍選擇與我們並肩前行。", "icon": "炎", "scope": "universal", "raidId": null, "sortOrder": 4, "active": true}, {"badgeId": "song-of-joy", "nameZh": "歡笑之詩", "nameEn": "Song of Joy", "category": "團隊氣氛", "description": "因為有你，那些漫長的攻略夜晚也成為值得懷念的時光。", "icon": "音", "scope": "universal", "raidId": null, "sortOrder": 5, "active": true}, {"badgeId": "unsung-wings", "nameZh": "無名之翼", "nameEn": "Unsung Wings", "category": "幕後貢獻", "description": "那些不一定被看見的付出，卻是支撐團隊走到最後的力量。", "icon": "翼", "scope": "universal", "raidId": null, "sortOrder": 6, "active": true}, {"badgeId": "uwu-awakening", "nameZh": "覺醒之光", "nameEn": "Light of Awakening", "category": "副本專屬", "description": "在一次次摸索之中，你陪伴隊伍突破未知的機制，走向真正的究極。", "icon": "◇", "scope": "raid", "raidId": "UWU", "sortOrder": 7, "active": true}, {"badgeId": "uwu-predation", "nameZh": "三運同行者", "nameEn": "Beyond the Predation", "category": "副本專屬", "description": "獻給那些在反覆練習與無數次重來之中，依然陪伴我們走到最後的隊友。", "icon": "三運", "scope": "raid", "raidId": "UWU", "sortOrder": 8, "active": true}];
  need(db.raids.some(r=>r.raidId==='UWU'),'找不到 UWU');for(const b of definitions)if(!lookup(db,'badgeDefinitions',b.badgeId))put('badgeDefinitions',b.badgeId,b);need(out.length,'正式徽章已建立，未修改任何資料');break;
 }
 case 'badge':{
  const k=id(f.badgeId),old=lookup(db,'badgeDefinitions',k);need(!!old===!!f.editExisting,'徽章代號已使用或已不存在，請重新選擇');need(['universal','raid'].includes(f.scope),'徽章適用範圍錯誤');const rid=f.scope==='raid'?raid(db,f.raidId).raidId:null;if(rid&&db.storyContractVersion===STORY_VERSION)need(!raid(db,rid).parentRaidId,'副本專屬徽章請選擇原副本');if(old)need(old.scope===f.scope&&(old.raidId??null)===rid,'既有徽章不可變更適用範圍，請新增徽章');put('badgeDefinitions',k,{badgeId:k,nameZh:required(f.nameZh,'請輸入徽章名稱'),nameEn:text(f.nameEn),description:text(f.description,2000),category:text(f.category),icon:text(f.icon,48)||'◇',scope:f.scope,raidId:rid,sortOrder:num(f.sortOrder,0,9999),active:!!f.active});break;
 }
 default:throw Error('未知管理操作');
 }
 if(['confirmClearLineup','firstClear','jobClear','confirmRoster'].includes(action)){
  const r=raid(db,f.raidId),ms=roster(db,r.raidId);
  const cs=ms.map(m=>coll(db,r.raidId,m.playerId)||out.find(x=>x.name==='collections'&&x.data.playerId===m.playerId)?.data);
  if(!r.teamCompletion&&ms.length&&cs.every(Boolean)){
   need(r.status!=='cleared','請先核對歷史完成事件');
   const last=cs.map(c=>c.firstClear).sort((a,b)=>b.clearDate.localeCompare(a.clearDate)||b.clearSession-a.clearSession)[0];
   const event=completion(db,r,last,ms,'confirmed');
   const patch={status:'cleared',teamClearDate:event.completedDate,teamClearSession:event.sessionNumber,teamCompletion:event};
   const prior=out.find(x=>x.name==='raids'&&x.id===r.raidId);
   if(prior)Object.assign(prior.data,patch);else put('raids',r.raidId,patch);
  }
 }
 if(db.storyContractVersion===STORY_VERSION){
  const merged=new Map();for(const c of out){const k=c.name+'/'+c.id,prior=merged.get(k);if(prior&&!prior.remove&&!c.remove)Object.assign(prior.data,c.data);else merged.set(k,c);}return [...merged.values()];
 }
 return out;
}

// Batch import is a pure preview: no network writes until the owner confirms.
export function planImport(db, payload){
 need(payload?.format==='urc-session-import-v1'&&Array.isArray(payload.sessions),'不支援的匯入格式');
 const r=requireStory(db,raid(db,id(payload.raidId,true))); need(r.status!=='locked','請先設定攻略開始日期');
 need(payload.sessions.length>0&&payload.sessions.length<=80,'單次匯入限 1 至 80 場');
 const old=db.sessions.filter(s=>s.raidId===r.raidId), rows=[...payload.sessions].sort((a,b)=>a.sessionNumber-b.sessionNumber), changes=[], preview=[], unmatched=new Map(), warnings=[];
 const starting=db.storyContractVersion===STORY_VERSION&&r.storyCreated===true&&!r.startDate;
 if(starting)need(!old.length&&Number(rows[0]?.sessionNumber)===1,'新故事須從第1場開始匯入');
 const used=new Set(), assigned=new Set(), nums=new Set();
 const byName=new Map();for(const p of db.players){for(const n of new Set([p.playerId,p.displayName,...(p.aliases||[])].map(norm).filter(Boolean))){if(!byName.has(n))byName.set(n,[]);byName.get(n).push(p);}}
 const eligible=new Set(db.raidMembers.filter(m=>m.raidId===r.raidId).map(m=>m.playerId));
 const migration=payload.migration==='uwu-20261208';need(!payload.migration||migration,'不支援的場次修正');
 let shifted=false;
 if(migration){need(r.raidId==='UWU'&&rows.length===21&&rows.every((x,i)=>x.sessionNumber===i+1)&&rows[18].date==='2026-12-08'&&rows[19].date==='2026-12-09'&&rows[20].date==='2026-12-10','UWU 修正資料不符');
  const dec9=old.find(s=>s.date==='2026-12-09'),dec10=old.find(s=>s.date==='2026-12-10');
  need(dec9&&dec10,'找不到原始 12/09 與 12/10 場次，請勿直接匯入');
  shifted=dec9.sessionNumber===19&&dec10.sessionNumber===20;
  need(shifted||dec9.sessionNumber===20&&dec10.sessionNumber===21&&old.some(s=>s.sessionNumber===19&&s.date==='2026-12-08'),'既有場次排列不符預期，請先確認');
  if(shifted){need(!old.some(s=>s.sessionNumber>20||s.date==='2026-12-08'),'已有額外場次，請人工確認後再修正');need(r.status!=='cleared'&&r.firstClearDate==='2026-12-10'&&r.firstClearSession===20&&!r.teamClearSession,'初通關或團隊通關資料已變更，停止修正');need(!db.collections.some(c=>c.raidId===r.raidId&&[c.firstClear,...(c.jobClears||[])].some(j=>j?.clearSession>=19)),'已有第19場以後的個人通關引用，須先人工遷移');warnings.push('原第19、20場改為第20、21場，保留原文件 ID；新增12/08第19場，初通關改為21次。');}
 }
 for(const row of rows){
  need(/^[0-9]+$/.test(String(row.sessionNumber)),'場次須為十進位整數');const n=num(row.sessionNumber,1,999999), d=date(row.date,true);need(starting||d>=r.startDate,'出團日期早於攻略開始');need(!nums.has(n),'匯入場次重複');nums.add(n);
  const dated=old.filter(s=>s.date===d), numbered=old.find(s=>s.sessionNumber===n);let prev;
  if(migration&&shifted&&n>=19){prev=n===19?undefined:old.find(s=>s.sessionNumber===n-1);need(!prev||prev.date===d,'場次修正日期不符');}
  else {prev=numbered;need(!prev?.date||prev.date===d,`第${n}場既有日期不同，停止匯入`);need(!dated.some(s=>s.sessionId!==prev?.sessionId),`日期 ${d} 已存在其他場次`);}
  const k=prev?.sessionId||fresh(db);need(!assigned.has(k)&&(!lookup(db,'sessions',k)||!!prev),'場次文件重複');assigned.add(k);if(prev)used.add(prev.sessionId);
  need(Array.isArray(row.participants)&&row.participants.length>0&&row.participants.length<=32,'參與名單格式錯誤');
  const parts=[], guests=[], outside=[];for(const x of row.participants){const name=required(x.name,'缺少角色名稱',100);roleJob(db,x.job,x.role);const matches=byName.get(norm(name))||[];need(matches.length<=1,`角色 ${name} 對應多個玩家，請先修正別名`);const p=matches[0];
   if(!p){guests.push(name);const key=norm(name);if(!unmatched.has(key))unmatched.set(key,{name,sessionIds:new Set()});unmatched.get(key).sessionIds.add(k);continue;}
   if(!eligible.has(p.playerId)){outside.push(name);continue;}
   parts.push({playerId:p.playerId,job:x.job,role:x.role});}
  need(!outside.length,`第${n}場已登錄但未加入本副本名單：${[...new Set(outside)].join('、')}；請先加入副本名單或校正別名`);
  const participants=[...new Map(parts.map(p=>[`${p.playerId}|${p.job}|${p.role}`,p])).values()];need(participants.length<=32,'參與配置超過32筆');
  for(const c of db.collections.filter(c=>c.raidId===r.raidId)){for(const j of [c.firstClear,...(c.jobClears||[])])if(j?.clearSession===n){need(j.clearDate===d&&participants.some(p=>p.playerId===c.playerId&&p.job===j.job&&p.role===j.role),'匯入配置與既有通關紀錄不符');}}
  if(r.teamClearSession===n)need(r.teamClearDate===d,'團隊通關日期不符');if(!shifted&&r.firstClearSession===n)need(r.firstClearDate===d,'初通關日期不符');
  if(prev?.clearConfirmed)need(prev.date===d&&prev.sessionNumber===n&&prev.clearParticipants.every(j=>participants.some(x=>x.playerId===j.playerId&&x.job===j.job&&x.role===j.role)),'匯入與已確認通關配置不符');
  const videos=row.videoLinks??[];need(Array.isArray(videos)&&videos.length<=50,'影片清單格式錯誤');
  const videoLinks=[...new Set([...(prev?.videoLinks||[]).map(v=>link(typeof v==='string'?v:v.url)),...videos.map(link)].filter(Boolean))];need(videoLinks.length<=50,'合併後影片數量過多');
  const progress=text(row.progress,1000)||prev?.progress||null,strategy=text(row.strategy,1000)||prev?.strategy||null,isMilestone=row.isMilestone===true||prev?.isMilestone===true;
  const data={sessionId:k,raidId:r.raidId,sessionNumber:n,date:d,progress,strategy,isMilestone,participants,participantOrder:[],videoLinks};
  const oldParts=prev?.participants;const keyParts=x=>JSON.stringify((x||[]).map(p=>`${p.playerId}|${p.job}|${p.role}`).sort());
  const conflicts=[];if(oldParts?.length&&keyParts(oldParts)!==keyParts(participants))conflicts.push('既有參與配置將取代');if(prev?.progress&&prev.progress!==progress)conflicts.push(`進度：${prev.progress} → ${progress}`);if(prev?.strategy&&prev.strategy!==strategy)conflicts.push(`攻略方式：${prev.strategy} → ${strategy}`);
  preview.push({n,d,k,oldNumber:prev?.sessionNumber??null,progress,participants,guests:[...new Set(guests)],videos:videoLinks.length,conflicts,oldParticipants:oldParts||[]});changes.push(change(db,'sessions',k,data));
 }
 // Validate the resulting chronological numbering, including untouched sessions.
 const resulting=[...old.filter(s=>!used.has(s.sessionId)),...changes.map(c=>c.data)].sort((a,b)=>a.sessionNumber-b.sessionNumber);
 need(resulting.every((s,i)=>s.sessionNumber===i+1),'匯入後場次編號不連續');let last='';for(const s of resulting){if(s.date){need(s.date>=last,'匯入後日期順序不正確');last=s.date;}}
 const thanks=new Map();for(const t of r.specialThanks||[]){const name=typeof t==='string'?t:t.name;if(name)thanks.set(norm(name),{name,sessionIds:new Set(t.sessionIds||[])});}
 for(const [key,g] of unmatched){const existing=thanks.get(key);if(existing)for(const x of g.sessionIds)existing.sessionIds.add(x);else thanks.set(key,g);}
 const specialThanks=[...thanks.values()].map(x=>({name:x.name,sessionIds:[...x.sessionIds]}));need(specialThanks.length<=500,'致謝名單超過500人');
 changes.push(change(db,'raids',r.raidId,{specialThanks,...(starting?{startDate:resulting[0].date}:{}),...(shifted?{firstClearSession:21}:{})}));
 return {changes,preview,unmatched:[...unmatched.values()].map(g=>({name:g.name,count:g.sessionIds.size})),warnings,specialThanks};
}

const fresh=db=>db.freshId?.()??crypto.randomUUID();
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
const same=(x,y)=>x.playerId===y.playerId&&x.role===y.role&&x.job===y.job;
export function completion(db,r,last,ms,source){
 const s=session(db,r.raidId,last.clearSession);
 need(r.startDate&&s&&s.date===last.clearDate&&s.date>=r.startDate,'完成事件缺少可信場次或日期');
 return {eventId:fresh(db),completedDate:s.date,sessionId:s.sessionId,sessionNumber:s.sessionNumber,memberIds:ms.map(m=>m.playerId),startDateUsed:r.startDate,totalDays:(Date.parse(s.date)-Date.parse(r.startDate))/86400000,totalSessions:s.sessionNumber,recordedAt:new Date().toISOString(),source};
}
export function evidence(db,c){
 const all=new Map();
 function add(s,x){
  if(!s||s.raidId!==c.raidId||!s.date||s.date>today()||s.date<raid(db,c.raidId).startDate)return;
  roleJob(db,x.job,x.role);
  all.set([s.sessionId,x.role,x.job].join('|'),{sessionId:s.sessionId,sessionNumber:s.sessionNumber,clearDate:s.date,role:x.role,job:x.job});
 }
 for(const s of db.sessions)if(s.clearConfirmed)for(const x of s.qualifiedClearParticipants||[])if(x.playerId===c.playerId&&s.clearParticipants?.some(y=>same(x,y)))add(s,x);
 for(const x of [c.firstClear,...c.jobClears]){
  const s=session(db,c.raidId,x.clearSession);
  if(s?.date===x.clearDate&&(!x.sessionId||x.sessionId===s.sessionId))add(s,x);
 }
 return [...all.values()].sort((a,b)=>b.sessionNumber-a.sessionNumber);
}
