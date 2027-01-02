// Read-only projections. Never synthesize a collection ID or mutate a saved record.
import {STORY_VERSION,canonicalRaidId,raidRoots,storiesFor,newestStory,storyLabel} from './story-model.js?v=v1300';
import {firstParty} from './admin-model.js?v=v1300';
export const storyMode=db=>db?.storyContractVersion===STORY_VERSION;
export const publicRoot=(db,r)=>storyMode(db)?db.raids.find(x=>x.raidId===canonicalRaidId(r))||r:r;
export const publicRoots=db=>storyMode(db)?raidRoots(db):db.raids;
export const publicStories=(db,r)=>!r?[]:storyMode(db)?storiesFor(db,canonicalRaidId(r)):[r];
export const scopeMatches=(db,scope,root)=>!root||scope===root||storyMode(db)&&db.raids.some(x=>x.raidId===scope&&canonicalRaidId(x)===root&&!x.storyRetired);
export function displayStory(db,r){
 if(!r||!storyMode(db))return r;
 const root=publicRoot(db,r),out={...r};
 for(const k of ['nameZh','nameEn','clearTitle','releaseOrder','accent','description','coverImage','heroImage'])out[k]=root[k];
 return out;
}
export function selectedStory(db,r,explicit,remembered){
 if(!r||!storyMode(db))return r;
 const roots=publicRoot(db,r),ss=publicStories(db,roots);
 if(!ss.length)return {...roots,status:'locked'};
 return displayStory(db,ss.find(s=>s.raidId===explicit)||ss.find(s=>s.raidId===remembered)||newestStory(db,roots.raidId));
}
export const sourceLabel=(db,r)=>r?storyLabel(db,r):'';
const byDate=(a,b)=>String(a.clearDate||'9999-99-99').localeCompare(String(b.clearDate||'9999-99-99'))||
 (a.raidId===b.raidId?(a.clearSession??Infinity)-(b.clearSession??Infinity):String(a.raidId||'').localeCompare(String(b.raidId||'')));
export function personalRecords(db,p,r){
 const scopes=new Set(publicStories(db,r).map(x=>x.raidId));
 const records=db.collections.filter(c=>c.playerId===p.playerId&&scopes.has(c.raidId)).sort((a,b)=>byDate({...a.firstClear,raidId:a.raidId},{...b.firstClear,raidId:b.raidId}));
 return {records,first:records[0]||null,issued:records.find(c=>c.certificate)||null};
}
export function storyJobBook(db,p,r){
 const team=new Map(),self=new Map(),goldByJob=new Map(),storyRows=new Map();
 const add=x=>{if(!storyRows.has(x.job))storyRows.set(x.job,[]);storyRows.get(x.job).push(x)};
 const {records}=personalRecords(db,p,r);
 for(const s of publicStories(db,r)){
  const c=records.find(c=>c.raidId===s.raidId),label=storyLabel(db,s),scope=s.raidId;
  const qualified=new Map();
  for(const x of [c?.firstClear,...(c?.jobClears||[])])if(x?.job&&!qualified.has(x.job))qualified.set(x.job,{...x,raidId:scope,storyLabel:label});
  const win=firstParty(db,s),slot=win?.lineup.find(x=>x.playerId===p.playerId);
  const gold=slot?{...slot,clearDate:win.date,clearSession:win.sessionNumber,raidId:scope,storyLabel:label}:null;
  if(gold){
   if(!goldByJob.has(gold.job)||byDate(gold,goldByJob.get(gold.job))<0)goldByJob.set(gold.job,gold);
   if(!qualified.has(gold.job))qualified.set(gold.job,{...gold,pending:true});
   add({...gold,label:'全員通關'});
  }
  for(const [job,x] of qualified){
   if(!team.has(job)||byDate(x,team.get(job))<0)team.set(job,x);
   const same=gold?.job===job;
   const before=same&&(x.clearSession!=null&&gold.clearSession!=null?Number(x.clearSession)<Number(gold.clearSession):x.clearDate<gold.clearDate);
   if(!same||before)add({...x,label:'固團通關'});
  }
 }
 const rid=publicRoot(db,r).raidId;
 for(const x of p.selfJobClears||[])if(x.raidId===rid)self.set(x.job,x);
 return {team,self,goldByJob,storyRows,lit:new Set([...team.keys(),...self.keys()])};
}
export function storyMilestones(book,j){
 const rows=[...(book.storyRows.get(j)||[])].sort(byDate),self=book.self.get(j),first=rows[0];
 if(self&&(!self.clearDate||!first?.clearDate||self.clearDate<=first.clearDate))rows.push({...self,label:'自主通關'});
 return rows.sort(byDate);
}
