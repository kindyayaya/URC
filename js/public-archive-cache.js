// Public archive only. Never cache account, admin, maintenance, memory, kudos or adventure API results.
export const PUBLIC_CORE=['players','raids','raidMembers','collections','sessions','badgeDefinitions','badgeIcons'];
const MAX_AGE=5*60*1000;
const MARKER='__urcPublicTimestamp';
const isMap=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const validInt=v=>Number.isSafeInteger(v)&&v>=0;
const ids={players:['playerId'],raids:['raidId'],raidMembers:['raidId','playerId'],collections:['collectionId'],sessions:['sessionId'],badgeDefinitions:['badgeId'],badgeIcons:['iconId']};
function validCore(v){
 return isMap(v)&&Object.keys(v).length===PUBLIC_CORE.length&&Array.isArray(v.raids)&&v.raids.length>0&&PUBLIC_CORE.every(name=>Array.isArray(v[name])&&v[name].every(row=>isMap(row)&&ids[name].every(k=>typeof row[k]==='string'&&row[k].length>0)));
}
function stamp(m){
 const g=m.restoreGeneration??0;
 // Older/incomplete metadata can still be read from Firestore, but cannot authorize reuse.
 if(m.schemaVersion!==1||!validInt(m.adminRevision)||!validInt(g)||typeof m.coreContractVersion!=='string'||!m.coreContractVersion)return null;
 return JSON.stringify([m.schemaVersion,m.coreContractVersion,m.adminRevision,g,m.storyContractVersion??null]);
}
function encode(v,Timestamp){
 if(v instanceof Timestamp)return {[MARKER]:[v.seconds,v.nanoseconds]};
 if(Array.isArray(v))return v.map(x=>encode(x,Timestamp));
 if(isMap(v)&&!Object.hasOwn(v,MARKER))return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x,Timestamp)]));
 if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;
 // Unknown Firestore types must stay on the server-read path, not be silently transformed.
 throw Error('不支援的快取資料格式');
}
function decode(v,Timestamp){
 if(Array.isArray(v))return v.map(x=>decode(x,Timestamp));
 if(isMap(v)){
  if(Object.hasOwn(v,MARKER)){
   const t=v[MARKER];
   if(Object.keys(v).length!==1||!Array.isArray(t)||t.length!==2||!Number.isSafeInteger(t[0])||!Number.isSafeInteger(t[1])||t[1]<0||t[1]>=1e9)throw Error('快取時間格式錯誤');
   return new Timestamp(...t);
  }
  return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,decode(x,Timestamp)]));
 }
 if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;
 throw Error('快取資料格式錯誤');
}
export function reuseOnNavigation(perf){
 try{
  const kind=perf?.getEntriesByType('navigation')?.[0]?.type;
  return kind==='navigate'||kind==='back_forward';
 }catch{return false;}
}
// readMeta must fetch confirmed server data; a network failure cannot fall back to storage.
export async function loadPublicArchive({readMeta,readCore,readKudos,getStorage,key,version,Timestamp,reuse=false,now=Date.now}){
 const clear=()=>{try{getStorage()?.removeItem(key);}catch{}};
 function cached(s){
  try{
   const raw=getStorage()?.getItem(key);if(!raw)return null;
   const item=JSON.parse(raw),age=now()-item.savedAt;
   if(!s||item.version!==version||item.stamp!==s||!Number.isFinite(item.savedAt)||age<0||age>=MAX_AGE)return null;
   const rows=decode(item.rows,Timestamp);return validCore(rows)?rows:null;
  }catch{return null;}
 }
 function save(s,rows){
  clear();
  if(!s||!validCore(rows))return;
  try{getStorage()?.setItem(key,JSON.stringify({version,stamp:s,savedAt:now(),rows:encode(rows,Timestamp)}));}catch{/* storage unavailable or full: next navigation reads server */}
 }
 try{
  let meta=await readMeta();
  for(let attempt=0;attempt<2;attempt++){
   const s=stamp(meta);
   const hit=attempt===0&&reuse?cached(s):null;
   if(!hit)clear();
   const [rows,kudos]=await Promise.all([hit||readCore(),readKudos()]);
   if(!s)return {meta,rows,kudos}; // legacy metadata: no reuse or storage
   const after=await readMeta();
   if(stamp(after)!==s){clear();meta=after;continue;}
   if(!hit)save(s,rows); // TTL is based on fetch, never extended by cache hits.
   return {meta:after,rows,kudos};
  }
  throw Error('資料剛被更新，請重新整理');
 }catch(e){clear();throw e;}
}
