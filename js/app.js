import {storyMode,publicRoot,publicRoots,publicStories,scopeMatches,displayStory,selectedStory,personalRecords,storyJobBook,storyMilestones,sourceLabel} from './story-public.js?v=v1300';
import {archiveNumbers,storyName} from './story-model.js?v=v1300';
import {mountMaintenanceNotice} from './maintenance-ui.js?v=v1300';
import {firstParty,fellowshipConfig} from './admin-model.js?v=v1300';
import {badgeArt as drawBadge,studio,bindStudio,refreshStudio} from './badge-art.js?v=v1300';
import {portraitImage,portraitButton,hydratePortraits,bindPortraitLayout,openPortraitEditor,layoutFor} from './portrait.js?v=v1300';
import {jobName} from './job-names.js?v=v1300';
import {mountAdventure,mountAdventureTrail} from './adventure.js?v=v1300';
import {publicImages,imageCacheContext} from './public-image-cache.js?v=v1300';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const params=new URLSearchParams(location.search);
// V1.3.0 is a production-only website. Old demo URLs are redirected in-place
// to the ordinary public view, never to a synthetic dataset.
const demo=false;
if(params.has('demo')||params.has('party')){
 const oldDemo=params.get('demo')==='1';
 params.delete('demo');params.delete('party');
 if(oldDemo&&params.get('player')?.startsWith('demo-'))params.delete('player');
 const search=params.toString();
 history.replaceState(null,'',location.pathname+(search?'?'+search:'')+location.hash);
}

function postURL(r){const u=new URL(storyURL(r),location.href);u.searchParams.set('post','1');return u.href;}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-copy-post]');if(!b)return;
 try{await navigator.clipboard.writeText(postURL(view.r));b.textContent='已複製投稿連結';}catch{prompt('複製投稿連結',postURL(view.r));}
});
function postIntent(f){
 const v=f.get('sessionId'),strategyDate=f.get('strategyDate')||null,a={contract:'CORE-1',restoreGeneration:db.restoreGeneration??0,strategyDate,intent:'unassigned',sessionId:null};
 if(!v)return a;
 if(v.startsWith(':')){
  const n=v===':new'?f.get('number'):v.slice(1);
  if(!/^[0-9]+$/.test(n)||+n<1||+n>999999)throw Error('請輸入 1 至 999999 的場次整數');
  return {...a,intent:'number',number:+n};
 }
 const s=sessions(view.r.raidId).find(x=>x.sessionId===v);
 if(!s)throw Error('正式場次已變更，請重新整理');
 return {...a,strategyDate:s.date||strategyDate,intent:'linked',sessionId:v,expectedDate:s.date??null,expectedNumber:s.sessionNumber,dateConfirmed:true};
}
function syncMemoryStrategyDate(form,rid){
 const s=sessions(rid).find(x=>x.sessionId===form.elements.sessionId.value);
 const input=form.elements.strategyDate;
 if(s?.date)input.value=s.date;
 input.readOnly=!!s?.date;
}

const key='urc.collector.v1.archive';
const getStore=()=>{try{return localStorage.getItem(key)||sessionStorage.getItem(key)}catch{return null}};
function setStore(id,remember){try{localStorage.removeItem(key);sessionStorage.removeItem(key);if(id)(remember?localStorage:sessionStorage).setItem(key,id)}catch{}}
let capsuleData=null,capsuleError='',capsuleBusy=false,claimBusy=false,capsuleLoading=false,kudosBusy=false,capsuleRequest=0;
let active=null,db,view={},milestonesOnly=true,cloud=null,cloudUID=null,authError=false;
const cloudEnabled=globalThis.URC_FIREBASE_CONFIG!=null;
const rememberedLocally=()=>{try{return !!localStorage.getItem(key)}catch{return true}};
const stateNames={locked:'尚未攻略',progressing:'攻略中',cleared:'團隊通關'};
const stateEn={locked:'LOCKED',progressing:'IN PROGRESS',cleared:'CLEARED'};
const date=s=>s?String(s).slice(0,10).replaceAll('-','.'):'待確認';
const days=(a,b)=>a&&b?Math.round((Date.parse(b)-Date.parse(a))/86400000):null;
const normalize=s=>String(s??'').normalize('NFKC').trim().toLocaleLowerCase('en');
const url=(player,raid,guest=false)=>{let q=new URLSearchParams();if(player)q.set('player',player);if(raid)q.set('raid',storyMode(db)?publicRoot(db,raidBy(raid))?.raidId||raid:raid);if(guest)q.set('view','guest');return './'+(q.size?'?'+q:'')};
const raidBy=id=>db.raids.find(r=>r.raidId===id);
const storyKey=r=>'urc.story.last.v1.'+publicRoot(db,r).raidId;
function rememberedStory(r){try{return localStorage.getItem(storyKey(r));}catch{return null;}}
function markStory(r){if(!storyMode(db)||!r||!publicStories(db,r).some(x=>x.raidId===r.raidId))return;try{localStorage.setItem(storyKey(r),r.raidId);}catch{}}
function storyURL(r){const base=url(null,publicRoot(db,r).raidId);return storyMode(db)&&publicStories(db,r).length?base+'&story='+encodeURIComponent(r.raidId):base;}
const storySelection=r=>selectedStory(db,r,null,rememberedStory(r));
const personalData=(p,r)=>personalRecords(db,p,r);
const hasStoryMember=(p,r)=>publicStories(db,r).some(s=>memberFor(p.playerId,s.raidId));
const partnerInStory=(p,r)=>publicStories(db,r).some(s=>db.raidMembers.some(m=>m.raidId===s.raidId&&m.playerId===p.playerId&&m.status==='companion'));
const scopeTitle=r=>!r?'':storyMode(db)?publicRoot(db,r).raidId+' · '+sourceLabel(db,r):r.raidId;
const portraitScope=(p,r,c)=>c?raidBy(c.raidId):[...publicStories(db,r)].reverse().find(s=>memberFor(p.playerId,s.raidId)?.portraitDisplay?.version)||[...publicStories(db,r)].reverse().find(s=>memberFor(p.playerId,s.raidId))||r;
const storyCeremonies=r=>publicStories(db,r).filter(s=>kudosTargets(s).length).map(s=>ceremonyButton(s,true,storyMode(db)?sourceLabel(db,s):'')).join('');
const playerBy=id=>db.players.find(p=>p.playerId===id||p.urlAliases?.includes(id));
const collection=(p,r)=>db.collections.find(c=>c.playerId===p&&c.raidId===r);
const formalAnywhere=p=>!!p&&(p.memberType==='member'||db.raidMembers.some(m=>m.playerId===p.playerId&&m.collectionEligible));
const memberFor=(pid,rid)=>db.raidMembers.find(m=>m.raidId===rid&&m.playerId===pid&&m.collectionEligible===true);
const portraitRecord=(p,r,c)=>{const m=memberFor(p.playerId,r.raidId);if(c?.portraitDisplay?.version||c?.firstClear?.portrait)return c;return m&&(m.portraitDisplay?.version||!c)?{...m,preclear:true}:c;};
const roster=r=>db.raidMembers.filter(m=>m.raidId===r&&m.collectionEligible);
const sessions=r=>db.sessions.filter(s=>s.raidId===r).sort((a,b)=>a.sessionNumber-b.sessionNumber);
const mems=r=>cloudEnabled?(capsuleData?.raidId===r?capsuleData.posts:[]):db.memories.filter(m=>m.raidId===r);
const memoryCount=(r,s)=>cloudEnabled?(capsuleData?.raidId===r?(s?capsuleData.counts[s]||0:capsuleData.total):'—'):(s?mems(r).filter(m=>m.sessionId===s).length:mems(r).length);
const eligible=p=>p?.active!==false&&['member','companion'].includes(p?.memberType);
// 個人典藏館展示資格獨立於固團名單、手帳寫入權限及絕本成就。
const openAdventureArchive=p=>eligible(p)&&p?.memberType==='companion'&&p.personalArchiveEnabled===true;
const hasUltimateHome=p=>!!p&&(formalAnywhere(p)||db.collections.some(c=>c.playerId===p.playerId));
const hasPersonalHome=p=>hasUltimateHome(p)||openAdventureArchive(p);
const playerLabel=p=>p?.displayName||'玩家資料待提供';
const accent=r=>/^#[0-9a-f]{6}$/i.test(r?.accent||'')?r.accent:'#79d6bf';
const status=(s,label)=>`<span class="state ${esc(s)}">${esc(label||stateEn[s])}</span>`;
function sortRaids(a,b){let order={cleared:0,progressing:1,locked:2};return order[a.status]-order[b.status]||((a.status==='cleared'?(a.teamClearDate||'9999').localeCompare(b.teamClearDate||'9999'):a.status==='progressing'?(a.startDate||'9999').localeCompare(b.startDate||'9999'):0))||a.releaseOrder-b.releaseOrder}
function crest(r){let v=r?.releaseOrder||2,c=accent(r),rot=v*13;return `<svg viewBox="0 0 160 150" aria-hidden="true"><g fill="none" stroke="${c}"><circle cx="80" cy="75" r="62" opacity=".45"/><circle cx="80" cy="75" r="54" stroke-dasharray="2 6" opacity=".7"/><circle cx="80" cy="75" r="45" opacity=".35"/><g transform="rotate(${rot} 80 75)"><path d="M80 10 117 75 80 140 43 75Z M15 75 80 38 145 75 80 112Z" stroke-width="1.3"/><path d="M80 26 103 75 80 124 57 75Z" fill="${c}" fill-opacity=".15" stroke-width="2"/><path d="M80 48 93 75 80 102 67 75Z" fill="${c}"/></g><path d="M80 2v14m0 118v14M7 75h15m116 0h15" opacity=".8"/></g></svg>`}
function imageSrc(src){if(!src)return null;try{let u=new URL(src,location.href);if(u.protocol==='https:'||((u.protocol==='http:'||u.protocol==='file:')&&u.origin===location.origin))return esc(u.href)}catch{}return null}
function avatar(p,c,big=false){const img=p&&(portraitImage(p,null)|| (c?portraitImage(p,c,imageSrc(c.firstClear?.portrait)):''));return `<span class="avatar ${big?'large':''}">${img||esc((p?.displayName||'◇').slice(0,1))}</span>`}
function portraitMenu(p,c,label){return `<details class="portrait-menu"><summary aria-label="肖像選項">⋯</summary><div class="portrait-menu-pop">${portraitButton(p,c,label)}</div></details>`;}
function profilePhoto(p,c){const img=portraitImage(p,null)||(c?portraitImage(p,c,imageSrc(c.firstClear?.portrait)):''),m=p.portraitDisplay||c?.portraitDisplay;return `<div class="profile-portrait adaptive-portrait" data-orientation="${m?layoutFor(m.width,m.height):'portrait'}">${img||'<img src="assets/crest.svg" alt="URC 品牌徽記" class="portrait-placeholder">'}${p.playerId===active&&eligible(p)?portraitMenu(p,null,p.portraitDisplay?.version?'更換代表肖像':'設定代表肖像'):''}</div>`;}
const section=(en,zh,content,extra='')=>`<section class="section"><div class="section-head"><h2><small>${esc(en)}</small>${esc(zh)}</h2>${extra}</div>${content}</section>`;
const stats=items=>`<div class="stats">${items.map(([n,t])=>`<div class="stat"><strong>${esc(n??'—')}</strong><span>${esc(t)}</span></div>`).join('')}</div>`;
const empty=t=>`<p class="empty">${esc(t)}</p>`;
const homeLink=()=>`<a href="${url(null,null,true)}">典藏館首頁</a>`;
function badgeArt(icon,scope='universal',b={}){return drawBadge(icon,scope,b,db?.badgeIcons||[]);}
const artwork=(b,scope=b?.scope||'universal')=>badgeArt(b?.icon,scope,b||{});
// Ceremonies are presentation only: no extra Firestore mutations or unlock conditions.
const ritualSeen=new Set();
const ritualStoreKey=(kind,pid,rid,stamp='')=>'urc.ritual.v1.archive.'+JSON.stringify([kind,pid,rid,stamp]);
function hasRitualSeen(k){try{return ritualSeen.has(k)||localStorage.getItem(k)==='1';}catch{return ritualSeen.has(k);}}
function markRitualSeen(k){ritualSeen.add(k);try{localStorage.setItem(k,'1');}catch{}}
function teamReady(r,pid=active){return !!(r&&pid&&firstParty(db,r)?.lineup.some(x=>x.playerId===pid));}
function teamRitualButton(r){return teamReady(r)?`<button type="button" class="button" data-team-ritual="${esc(r.raidId)}">重播並肩至終儀式</button>`:'';}
const teamRitualArt=`<svg class="ritual-sigil" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none" stroke="#E5D5A0" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">
<title>並肩至終 — Together Until the End</title>
<desc>中央一個玩家圓圈，外圍七個等距圓圈象徵共同作戰的七位夥伴。</desc>
<g class="ritual-base-ring"><circle cx="48" cy="48" r="44" opacity=".85"/><circle cx="48" cy="48" r="41.5" opacity=".65" stroke-width=".8"/>
<path d="M 48.000 9.000 L 46.240 4.035 L 48.000 0.500 L 49.760 4.035 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 75.577 20.423 L 77.844 15.668 L 81.588 14.412 L 80.332 18.156 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 87.000 48.000 L 91.965 46.240 L 95.500 48.000 L 91.965 49.760 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 75.577 75.577 L 80.332 77.844 L 81.588 81.588 L 77.844 80.332 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 48.000 87.000 L 49.760 91.965 L 48.000 95.500 L 46.240 91.965 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 20.423 75.577 L 18.156 80.332 L 14.412 81.588 L 15.668 77.844 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 9.000 48.000 L 4.035 49.760 L 0.500 48.000 L 4.035 46.240 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 20.423 20.423 L 15.668 18.156 L 14.412 14.412 L 18.156 15.668 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 48.000 38.500 L 48.000 27.500" stroke-width=".9"/>
<path d="M 52.321 35.739 L 59.300 15.933" stroke-width=".75" opacity=".85"/>
<path d="M 53.640 36.287 L 64.488 13.763" stroke-width=".75" opacity=".85"/>
<path d="M 54.892 36.977 L 66.026 19.172" stroke-width=".75" opacity=".85"/>
<path d="M 55.427 42.077 L 64.028 35.218" stroke-width=".9"/>
<path d="M 60.280 43.733 L 80.117 36.841" stroke-width=".75" opacity=".85"/>
<path d="M 60.674 45.107 L 85.047 39.544" stroke-width=".75" opacity=".85"/>
<path d="M 60.915 46.516 L 81.778 44.119" stroke-width=".75" opacity=".85"/>
<path d="M 57.262 50.114 L 67.986 52.562" stroke-width=".9"/>
<path d="M 58.992 54.941 L 76.749 66.152" stroke-width=".75" opacity=".85"/>
<path d="M 58.164 56.105 L 77.710 71.693" stroke-width=".75" opacity=".85"/>
<path d="M 57.213 57.172 L 72.094 71.989" stroke-width=".75" opacity=".85"/>
<path d="M 52.122 56.559 L 56.895 66.470" stroke-width=".9"/>
<path d="M 49.427 60.921 L 51.732 81.795" stroke-width=".75" opacity=".85"/>
<path d="M 48.000 61.000 L 48.000 86.000" stroke-width=".75" opacity=".85"/>
<path d="M 46.573 60.921 L 44.268 81.795" stroke-width=".75" opacity=".85"/>
<path d="M 43.878 56.559 L 39.105 66.470" stroke-width=".9"/>
<path d="M 38.787 57.172 L 23.906 71.989" stroke-width=".75" opacity=".85"/>
<path d="M 37.836 56.105 L 18.290 71.693" stroke-width=".75" opacity=".85"/>
<path d="M 37.008 54.941 L 19.251 66.152" stroke-width=".75" opacity=".85"/>
<path d="M 38.738 50.114 L 28.014 52.562" stroke-width=".9"/>
<path d="M 35.085 46.516 L 14.222 44.119" stroke-width=".75" opacity=".85"/>
<path d="M 35.326 45.107 L 10.953 39.544" stroke-width=".75" opacity=".85"/>
<path d="M 35.720 43.733 L 15.883 36.841" stroke-width=".75" opacity=".85"/>
<path d="M 40.573 42.077 L 31.972 35.218" stroke-width=".9"/>
<path d="M 41.108 36.977 L 29.974 19.172" stroke-width=".75" opacity=".85"/>
<path d="M 42.360 36.287 L 31.512 13.763" stroke-width=".75" opacity=".85"/>
<path d="M 43.679 35.739 L 36.700 15.933" stroke-width=".75" opacity=".85"/>
</g>
<circle class="ritual-base-core" cx="48" cy="48" r="9.5" stroke-width="1.25"/>
<g class="ritual-base-companions" stroke-width="1.25">
<circle cx="48.000" cy="18.000" r="9.5"/>
<circle cx="71.455" cy="29.295" r="9.5"/>
<circle cx="77.248" cy="54.676" r="9.5"/>
<circle cx="61.017" cy="75.029" r="9.5"/>
<circle cx="34.983" cy="75.029" r="9.5"/>
<circle cx="18.752" cy="54.676" r="9.5"/>
<circle cx="24.545" cy="29.295" r="9.5"/>
</g>
<g class="ritual-ring" aria-hidden="true"><circle cx="48" cy="48" r="44" opacity=".85"/><circle cx="48" cy="48" r="41.5" opacity=".65" stroke-width=".8"/>
<path d="M 48.000 9.000 L 46.240 4.035 L 48.000 0.500 L 49.760 4.035 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 75.577 20.423 L 77.844 15.668 L 81.588 14.412 L 80.332 18.156 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 87.000 48.000 L 91.965 46.240 L 95.500 48.000 L 91.965 49.760 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 75.577 75.577 L 80.332 77.844 L 81.588 81.588 L 77.844 80.332 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 48.000 87.000 L 49.760 91.965 L 48.000 95.500 L 46.240 91.965 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 20.423 75.577 L 18.156 80.332 L 14.412 81.588 L 15.668 77.844 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 9.000 48.000 L 4.035 49.760 L 0.500 48.000 L 4.035 46.240 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 20.423 20.423 L 15.668 18.156 L 14.412 14.412 L 18.156 15.668 Z" fill="#E5D5A0" stroke="none"/>
<path d="M 48.000 38.500 L 48.000 27.500" stroke-width=".9"/>
<path d="M 52.321 35.739 L 59.300 15.933" stroke-width=".75" opacity=".85"/>
<path d="M 53.640 36.287 L 64.488 13.763" stroke-width=".75" opacity=".85"/>
<path d="M 54.892 36.977 L 66.026 19.172" stroke-width=".75" opacity=".85"/>
<path d="M 55.427 42.077 L 64.028 35.218" stroke-width=".9"/>
<path d="M 60.280 43.733 L 80.117 36.841" stroke-width=".75" opacity=".85"/>
<path d="M 60.674 45.107 L 85.047 39.544" stroke-width=".75" opacity=".85"/>
<path d="M 60.915 46.516 L 81.778 44.119" stroke-width=".75" opacity=".85"/>
<path d="M 57.262 50.114 L 67.986 52.562" stroke-width=".9"/>
<path d="M 58.992 54.941 L 76.749 66.152" stroke-width=".75" opacity=".85"/>
<path d="M 58.164 56.105 L 77.710 71.693" stroke-width=".75" opacity=".85"/>
<path d="M 57.213 57.172 L 72.094 71.989" stroke-width=".75" opacity=".85"/>
<path d="M 52.122 56.559 L 56.895 66.470" stroke-width=".9"/>
<path d="M 49.427 60.921 L 51.732 81.795" stroke-width=".75" opacity=".85"/>
<path d="M 48.000 61.000 L 48.000 86.000" stroke-width=".75" opacity=".85"/>
<path d="M 46.573 60.921 L 44.268 81.795" stroke-width=".75" opacity=".85"/>
<path d="M 43.878 56.559 L 39.105 66.470" stroke-width=".9"/>
<path d="M 38.787 57.172 L 23.906 71.989" stroke-width=".75" opacity=".85"/>
<path d="M 37.836 56.105 L 18.290 71.693" stroke-width=".75" opacity=".85"/>
<path d="M 37.008 54.941 L 19.251 66.152" stroke-width=".75" opacity=".85"/>
<path d="M 38.738 50.114 L 28.014 52.562" stroke-width=".9"/>
<path d="M 35.085 46.516 L 14.222 44.119" stroke-width=".75" opacity=".85"/>
<path d="M 35.326 45.107 L 10.953 39.544" stroke-width=".75" opacity=".85"/>
<path d="M 35.720 43.733 L 15.883 36.841" stroke-width=".75" opacity=".85"/>
<path d="M 40.573 42.077 L 31.972 35.218" stroke-width=".9"/>
<path d="M 41.108 36.977 L 29.974 19.172" stroke-width=".75" opacity=".85"/>
<path d="M 42.360 36.287 L 31.512 13.763" stroke-width=".75" opacity=".85"/>
<path d="M 43.679 35.739 L 36.700 15.933" stroke-width=".75" opacity=".85"/></g>
<g class="ritual-core" aria-hidden="true"><circle cx="48" cy="48" r="9.5" stroke-width="1.25"/></g>
<g class="ritual-companions" aria-hidden="true" stroke-width="1.25"><circle cx="48.000" cy="18.000" r="9.5"/>
<circle cx="71.455" cy="29.295" r="9.5"/>
<circle cx="77.248" cy="54.676" r="9.5"/>
<circle cx="61.017" cy="75.029" r="9.5"/>
<circle cx="34.983" cy="75.029" r="9.5"/>
<circle cx="18.752" cy="54.676" r="9.5"/>
<circle cx="24.545" cy="29.295" r="9.5"/></g>
</svg>`;
const clearRitualArt=`<svg class="clear-sigil" viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke="#E5D5A0" stroke-width="1.1"><circle cx="60" cy="60" r="53" stroke-dasharray="2 5" class="clear-lines"/><path class="clear-lines" d="M60 7 113 60 60 113 7 60Z M60 17 103 60 60 103 17 60Z"/><path class="clear-core" d="M60 22 70 50 98 60 70 70 60 98 50 70 22 60 50 50Z" fill="#E5D5A0"/><path d="M60 47 73 60 60 73 47 60Z" fill="#142821" stroke="#E5D5A0"/></svg>`;
// V0.2.0-beta.5: approved animation timing unchanged.
const AWARD_TEAM=Object.freeze({initialHold:.4,coreFade:1.5,ringFade:1,companionsFade:.8,washIn:1.35,washOut:1.2,washOverlap:.1,resultFade:.8,size:240,radius:9.5,baseOpacity:1,glow:100,color:'#fff3c8',washColor:'#fff3d3',totalDuration:6.95});
const AWARD_PERSONAL=Object.freeze({glowIn:.8,frameDraw:1.2,portraitFade:1.2,titleFade:1,infoFade:.8,resultFade:.8,glow:45,blur:7,color:'#fff3c8',gold:'#c6a66b',curve:'smooth'});
const awardClamp=v=>Math.max(0,Math.min(1,v));
const awardEase=v=>{v=awardClamp(v);return v*v*(3-2*v)};
const awardOut=v=>1-(1-awardClamp(v))**3;
const awardProgress=(t,a,b,ease=awardEase)=>ease((t-a)/(b-a));
function awardVisible(el,v,interactive=false){if(!el)return;el.style.opacity=v;el.style.visibility=v===0?'hidden':'visible';if(interactive)el.inert=v<.999;}
const awardFrame=`<svg class="award-frame" aria-hidden="true"><rect class="draw outer" x="1" y="1" pathLength="1"/><rect class="draw inner" x="6" y="6" pathLength="1"/></svg><div class="award-ornaments" aria-hidden="true"><svg class="corner tl" viewBox="0 0 38 38"><path d="M1 36V1H36 M6 31V6H31 M6 22Q22 22 22 6 M11 29Q29 29 29 11 M6 15L15 6"/><path d="M10 10L17 10L10 17Z" fill="currentColor" stroke="none"/><path d="M3 26L6 23L9 26L6 29Z M26 3L29 6L26 9L23 6Z" fill="currentColor" stroke="none"/></svg><svg class="corner tr" viewBox="0 0 38 38"><path d="M1 36V1H36 M6 31V6H31 M6 22Q22 22 22 6 M11 29Q29 29 29 11 M6 15L15 6"/><path d="M10 10L17 10L10 17Z" fill="currentColor" stroke="none"/><path d="M3 26L6 23L9 26L6 29Z M26 3L29 6L26 9L23 6Z" fill="currentColor" stroke="none"/></svg><svg class="corner br" viewBox="0 0 38 38"><path d="M1 36V1H36 M6 31V6H31 M6 22Q22 22 22 6 M11 29Q29 29 29 11 M6 15L15 6"/><path d="M10 10L17 10L10 17Z" fill="currentColor" stroke="none"/><path d="M3 26L6 23L9 26L6 29Z M26 3L29 6L26 9L23 6Z" fill="currentColor" stroke="none"/></svg><svg class="corner bl" viewBox="0 0 38 38"><path d="M1 36V1H36 M6 31V6H31 M6 22Q22 22 22 6 M11 29Q29 29 29 11 M6 15L15 6"/><path d="M10 10L17 10L10 17Z" fill="currentColor" stroke="none"/><path d="M3 26L6 23L9 26L6 29Z M26 3L29 6L26 9L23 6Z" fill="currentColor" stroke="none"/></svg><svg class="medallion top" viewBox="0 0 100 20"><path class="mask" d="M1 11H31L50 1L69 11H99"/><path d="M1 11H31L50 1L69 11H99 M28 11H42L50 5L58 11H72"/><path d="M50 5L56 11L50 17L44 11Z" fill="currentColor"/><path d="M21 11L24 8L27 11L24 14Z M73 11L76 8L79 11L76 14Z" fill="currentColor" stroke="none"/></svg><svg class="medallion bottom" viewBox="0 0 100 20"><path class="mask" d="M1 11H31L50 1L69 11H99"/><path d="M1 11H31L50 1L69 11H99 M28 11H42L50 5L58 11H72"/><path d="M50 5L56 11L50 17L44 11Z" fill="currentColor"/><path d="M21 11L24 8L27 11L24 14Z M73 11L76 8L79 11L76 14Z" fill="currentColor" stroke="none"/></svg></div>`;
function laurel(){let a='<svg class="laurel" viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#c6a66b"><circle cx="50" cy="48" r="43" stroke-width=".6" opacity=".5"/><circle cx="50" cy="48" r="39" stroke-width=".5" opacity=".35"/><path d="M50 4l3 4-3 4-3-4z M50 88l3 4-3 4-3-4z" fill="#c6a66b" stroke-width=".5"/>';for(const s of [-1,1]){a+=`<path d="M50 91 Q${50+s*42} 84 ${50+s*43} 42" stroke-width=".85"/>`;for(let i=0;i<6;i++){let x=50+s*(13+i*5),y=88-i*5-i*i*.55;a+=`<ellipse cx="${x}" cy="${y}" rx="5.3" ry="2" transform="rotate(${-s*(22+i*11)} ${x} ${y})" fill="#c6a66b" stroke="none" opacity=".9"/>`}}return a+'</svg>'}

let awardFrameId=0;
function startAward(prepareOnly=false){cancelAnimationFrame(awardFrameId);const d=$('#details'),root=d.querySelector('[data-award]');if(!root||!d.open)return;const type=root.dataset.award,q=x=>root.querySelector(x),replay=q('.award-replay'),close=d.querySelector('.close');let render,total;
 if(type==='team'){
  total=AWARD_TEAM.totalDuration;const wash=q('.award-wash');const layers=['.ritual-core','.ritual-ring','.ritual-companions'].map(q);
  render=t=>{const vals=[awardProgress(t,.4,1.9),awardProgress(t,1.9,2.9,awardOut),awardProgress(t,2.9,3.7)];layers.forEach((el,i)=>el.style.opacity=vals[i]);let w=0;if(t>=3.6&&t<4.95)w=awardProgress(t,3.6,4.95);else if(t>=4.95&&t<6.15)w=1-awardProgress(t,4.95,6.15);const spread=24+136*awardProgress(t,3.6,4.95,awardOut);wash.style.opacity=w;wash.style.background=t<4.95?`radial-gradient(circle at 50% 33%, #fff3d3 ${Math.max(0,spread-24)}%, #fff3d300 ${spread}%)`:'#fff3d3';const v=awardProgress(t,6.15,6.95);awardVisible(q('.award-team-title'),v);awardVisible(q('.ritual-result'),v,true);awardVisible(replay,v,true);};
 }else if(type==='personal'){
  total=5.8;const cfg=AWARD_PERSONAL,certificate=q('.award-certificate');const frameLayer=q('.frame-layer'),frameBase=frameLayer.cloneNode(true),frameFx=frameLayer.cloneNode(true);frameBase.classList.add('base');frameFx.classList.add('fx');frameLayer.before(frameBase);frameLayer.after(frameFx);const frameWash=q('.sweep-wash');const clamp=awardClamp,ease=awardEase;const frameOpacity=(e,v)=>e.style.opacity=clamp(v);const frameMask=(e,m)=>{e.style.maskImage=m;e.style.webkitMaskImage=m;};
  function renderFrameBD(q){
 frameOpacity(frameWash,0);
 for(const e of [frameLayer,frameBase,frameFx]){frameMask(e,'none');frameOpacity(e,0);}
 if(q<=0)return;
 if(q>=1){frameOpacity(frameLayer,1);return;}
 const u=.8+1.2*q; // normalized time in the comparison experiment
 const pr=(a,b)=>ease((u-a)/(b-a));
 const w=frameLayer.offsetWidth,h=frameLayer.offsetHeight;
 const cp=pr(.8,1.63),sp=pr(1.15,1.9),r=10+Math.hypot(w/2,h/2)*.72*cp,feather=18;
 const corners=['top left','top right','bottom right','bottom left'];
 const cornerMasks=corners.map(c=>`radial-gradient(circle at ${c}, #000 0px ${Math.max(0,r-feather)}px, transparent ${r}px)`);
 const a=-24+150*sp;
 frameOpacity(frameLayer,1);frameMask(frameLayer,[...cornerMasks,`linear-gradient(130deg,#000 ${a-10}%,transparent ${a+8}%)`].join(','));
 const edgeGlow=corners.map(c=>`radial-gradient(circle at ${c},transparent ${Math.max(0,r-34)}px,#000 ${Math.max(0,r-12)}px,transparent ${r+9}px)`);
 frameOpacity(frameBase,.12*pr(.8,.98)*(1-pr(1.75,2)));
 frameOpacity(frameFx,.95*(1-pr(1.76,2))*pr(.8,.98));
 frameMask(frameFx,[...edgeGlow,`linear-gradient(130deg,transparent ${a-16}%,#000 ${a-3}%,transparent ${a+11}%)`].join(','));
 if(u>1.15&&u<1.95){
   const rgb=cfg.color.slice(1).match(/../g).map(v=>parseInt(v,16)).join(',');
   frameWash.style.background=`linear-gradient(130deg,transparent ${a-22}%,rgba(${rgb},.07) ${a-13}%,rgba(${rgb},.24) ${a-3}%,rgba(${rgb},.08) ${a+6}%,transparent ${a+18}%)`;
   frameOpacity(frameWash,pr(1.15,1.29)*(1-pr(1.72,1.95)));
 }
}

  render=t=>{const g=awardProgress(t,0,.8),f=awardProgress(t,.8,2),p=awardProgress(t,2,3.2),title=awardProgress(t,3.2,4.2),info=awardProgress(t,4.2,5),res=awardProgress(t,5,5.8);q('.award-spark').style.opacity=g*(1-f)*cfg.glow/100;renderFrameBD(clamp((t-.8)/1.2));awardVisible(q('.award-photo'),p);q('.award-photo').style.filter=`blur(${cfg.blur*(1-p)}px)`;awardVisible(q('.award-clear-title'),title);awardVisible(q('.award-identity'),title);awardVisible(q('.award-info'),info);awardVisible(q('.award-eyebrow'),res);awardVisible(q('.award-actions'),res,true);awardVisible(replay,res,true);};
 }else{total=.8;render=t=>{const v=awardProgress(t,0,.8);d.style.opacity=v;root.inert=v<.999;};}
 const finish=()=>{render(total);root.dataset.awardDone='true';if(root.dataset.award==='team'){const rr=raidBy(root.dataset.ritualRaid);if(rr&&active)markRitualSeen(ritualStoreKey('team',active,rr.raidId,rr.partyEventId||''));}};
 root.dataset.awardDone='false';if(root.dataset.static==='true'){finish();return;}if(prepareOnly){render(0);return;}if(matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}
 render(0);const start=performance.now();function step(now){if(!root.isConnected||!d.open)return;const t=Math.min(total,(now-start)/1000);render(t);if(t<total)awardFrameId=requestAnimationFrame(step);else finish();}awardFrameId=requestAnimationFrame(step);
}
function restartPersonalAward(){const old=$('#detail-body .clear-ritual');if(!old||old.dataset.static==='true')return;const next=old.cloneNode(true);next.querySelectorAll('.frame-layer.base,.frame-layer.fx').forEach(n=>n.remove());old.replaceWith(next);if(cloudEnabled&&cloud)hydratePortraits(next,d=>cloud.capsuleCall('urcPortrait',d),imageCacheContext(db));bindAwardPhoto(next);startAward();}
function bindAwardPhoto(root){const el=root?.querySelector('.award-photo img.urc-portrait-image');if(!el)return;el.loading='eager';const photo=el.closest('.award-photo'),cert=el.closest('.award-certificate');const apply=()=>{if(el.naturalWidth){const l=layoutFor(el.naturalWidth,el.naturalHeight);photo.dataset.layout=l;cert.dataset.layout=l;photo.style.setProperty('--photo-ratio',`${el.naturalWidth}/${el.naturalHeight}`);}};const fail=()=>{photo.dataset.layout='none';cert.dataset.layout='none';photo.innerHTML='<img src="assets/crest.svg" alt="URC">';};el.addEventListener('load',apply);el.addEventListener('error',fail,{once:true});if(el.complete&&el.naturalWidth)apply();else if(el.complete&&el.hasAttribute('src'))fail();}

const skipRitual=`<button type="button" class="button ritual-skip" data-ritual-skip>跳過動畫</button>`;
function teamRitual(r){if(!teamReady(r)||view.p||view.r?.raidId!==r.raidId)return;detail('TEAM ACHIEVEMENT',`<div class="ritual team-ritual" data-award="team" data-ritual-raid="${esc(r.raidId)}"><button type="button" class="honor-replay-icon award-replay" data-team-ritual="${esc(r.raidId)}" aria-label="再播一次">↻</button><span class="eyebrow award-team-title">TEAM ACHIEVEMENT</span>${teamRitualArt}<div class="ritual-result"><h2>並肩至終</h2><p>Together Until the End</p><p>我們終於一起抵達了旅程的終點。</p><p class="small muted">${esc(r.nameZh)} · ${date(firstParty(db,r).date)}</p>${r.teamCompletion?'<p class="ritual-unsealed">時光膠囊已解封</p>':''}<div class="ritual-actions"><a class="button primary" href="${storyURL(r)}#memory-panel" data-open-memories>開啟時光膠囊</a>${ceremonyButton(r,true)}<a class="button" href="${url(active)}">返回個人典藏館</a></div></div><div class="award-wash" aria-hidden="true"></div></div>`);}
let autoRitualStarted=false,preparingRitual=false;

$('#details').urcClose=()=>{const d=$('#details');if(d.classList.contains('award-modal')||d.querySelector('.claim-panel,#claim-form')){d.classList.add('ritual-exit');d.inert=true;cancelAnimationFrame(awardFrameId);setTimeout(()=>{d.close();d.inert=false;d.classList.remove('ritual-exit');},400);}else d.close();};
async function maybeTeamRitual(){if(autoRitualStarted||!active||$('#details').open||$('#access').open||(!demo&&(!cloudEnabled||!cloudUID))||params.get('view')==='guest')return;const {r,p}=view;if(!r)return;let show;if(p)return;else if(teamReady(r)&&r.partyEventId&&!r.partyReplaySuppressed&&db.restoredTeamRituals?.[r.raidId]!==r.partyEventId&&!hasRitualSeen(ritualStoreKey('team',active,r.raidId,r.partyEventId)))show=()=>teamRitual(r);if(!show)return;autoRitualStarted=true;const overlay=document.createElement('div');overlay.className='ritual-prelude';overlay.tabIndex=-1;overlay.setAttribute('aria-label','通關儀式準備中');document.body.append(overlay);const nodes=[...document.body.children].filter(el=>el!==overlay&&el.tagName!=='SCRIPT'&&el.tagName!=='DIALOG');const prev=nodes.map(el=>el.inert);nodes.forEach(el=>el.inert=true);document.body.classList.add('ritual-lock');overlay.focus({preventScroll:true});try{await new Promise(resolve=>setTimeout(resolve,1000));if($('#access').open||$('#details').open)return;preparingRitual=true;try{show();}finally{preparingRitual=false;}const d=$('#details');if(!d.open)return;cancelAnimationFrame(awardFrameId);d.inert=true;d.classList.add('ritual-enter');await new Promise(resolve=>setTimeout(resolve,600));d.classList.remove('ritual-enter');d.inert=false;if(d.open&&d.querySelector('[data-award]'))startAward();}finally{overlay.remove();nodes.forEach((el,i)=>el.inert=prev[i]);document.body.classList.remove('ritual-lock');}}

function kudosRitual(r,grants){return `<div class="ritual kudos-ritual" data-award="kudos"><span class="eyebrow">A GIFT FOR YOUR COMPANION</span><div class="kudos-ritual-art">${grants.slice(0,4).map(g=>{const b=db.badgeDefinitions.find(x=>x.badgeId===g.badgeId);return `<span class="badge-icon">${laurel()}${g.custom?artwork(g.custom,'custom'):artwork(b)}</span>`;}).join('')}</div><div class="ritual-result"><p>已發放 ${grants.length} 枚 Kudos。</p><div class="gift-summary">${grants.map(g=>{const b=db.badgeDefinitions.find(x=>x.badgeId===g.badgeId);return `<p><strong>${esc(g.custom?.name||b?.nameZh||'Kudos')}</strong> → ${esc(playerLabel(playerBy(g.receiverId)))}</p>`;}).join('')}</div><p class="small muted">${demo?'示範結果，不會寫入正式資料。':'徽章及留言已公開。'}</p>${ceremonyButton(raidBy(r.raidId)||r)}<button type="button" class="button full" data-close>完成</button></div></div>`;}
// Mark only received, visible badges in the owner's current view; storage is local to this browser.
function highlightReceived(p,r){if(!document.body||!active||p?.playerId!==active)return;const rows=db.kudos.filter(k=>k.receiverId===active&&k.published!==false&&(!r||scopeMatches(db,k.raidId,r.raidId)));for(const el of document.querySelectorAll('#app [data-badge],#app [data-custom-kudos]')){const fresh=rows.filter(k=>el.dataset.customKudos?k.kudosId===el.dataset.customKudos:(k.badgeIds||[]).includes(el.dataset.badge)).filter(k=>!hasRitualSeen(ritualStoreKey('received',active,k.raidId,k.kudosId+'|'+(el.dataset.badge||'custom'))));if(fresh.length){el.classList.add('new-kudos');for(const k of fresh)markRitualSeen(ritualStoreKey('received',active,k.raidId,k.kudosId+'|'+(el.dataset.badge||'custom')));}}}
$('#details').addEventListener('close',()=>{if($('#details').open)return;cancelAnimationFrame(awardFrameId);$('#details').style.opacity='';});
document.addEventListener('click',e=>{const next=e.target.closest?.('[data-award-next]');if(next&&view.p?.playerId===active&&view.r){e.preventDefault();$('#details').urcClose();return;}const again=e.target.closest?.('[data-replay-honor]');if(again){restartPersonalAward();return;}const skip=e.target.closest?.('[data-ritual-skip]');if(skip){skip.closest('.ritual')?.classList.add('ritual-skipped');skip.hidden=true;return;}const memories=e.target.closest?.('[data-open-memories]');if(memories&&view.r&&!view.p&&memories.href.split('#')[0]===location.href.split('#')[0]){$('#details').urcClose();}const team=e.target.closest?.('[data-team-ritual]');if(team){teamRitual(raidBy(team.dataset.teamRitual));return;}const replay=e.target.closest?.('[data-replay-demo-clear]');if(replay&&demo){const r=raidBy(replay.dataset.replayDemoClear),c=r&&collection(active,r.raidId);if(c)detail('通關榮譽證明',honor(r,c));}});

function teamHonors(pid,rid){const rs=db.raids.filter(r=>scopeMatches(db,r.raidId,rid)&&teamReady(r,pid));return rs.length?section('TEAM ACHIEVEMENT','團隊共同成就',`<div class="panel team-honors">${rs.map(r=>`<div class="team-honor"><span class="badge-icon">${badgeArt('並肩','team')}</span><div><strong>並肩至終</strong><p class="small muted">Together Until the End · ${esc(scopeTitle(r))} · ${date(firstParty(db,r).date)}</p><p class="small">共同走過這段旅程，最終完成團隊成就。</p>${pid===active?`<a class="button" href="${storyURL(r)}">團隊紀念頁</a>`:''}</div></div>`).join('')}</div>`):'';}
function personalKudos(pid,rid){const html=badgeDisplay(pid,rid);return html?section('KUDOS','隊友讚譽',`<div class="panel">${html}</div>`):'';}
function applyContext(p){const kind=params.get('view')==='adventure'?'adventure':p?(p.playerId===active?'self':'other'):'team';if(document.body)document.body.dataset.context=kind;const labels={team:'團隊典藏館',self:'個人典藏館',other:'隊友典藏館',adventure:'冒險手帳'};const bar=$('#contextbar');if(bar){bar.hidden=kind==='adventure';bar.innerHTML=`<span class="context-dot"></span><strong>${labels[kind]}</strong>${p?' · '+esc(p.displayName):''}${kind==='other'&&eligible(playerBy(active))?`<a href="${url(active)}">返回我的典藏館 ›</a>`:''}`;}const navlinks=$('#nav').querySelectorAll?.('[data-nav-area]')||[];navlinks.forEach(a=>{if(a.dataset.navArea===(kind==='adventure'?'adventure':kind==='team'?'team':'personal'))a.setAttribute('aria-current',kind==='team'||kind==='adventure'?'page':'true');else a.removeAttribute('aria-current');});}

function configureAccess(me){const signed=!!me;$('#login-fields').hidden=signed;$('#player-input').disabled=signed;$('#player-password').disabled=signed;$('#login-submit').hidden=signed;$('#login-submit').disabled=signed;$('#logout').hidden=!signed;$('#change-password').hidden=!cloudEnabled||!signed;$('#access-title').textContent=signed?playerLabel(me):'冒險者入口';$('#access-hint').hidden=signed;}
function archivePickerRows(){
 const me=playerBy(active),own=eligible(me)?[me]:[];
 // Preserve the existing member directory and add only explicitly opened companion archives.
 const others=db.players.filter(p=>p.playerId!==me?.playerId&&eligible(p)&&p.memberType==='member')
  .concat(db.players.filter(p=>p.playerId!==me?.playerId&&openAdventureArchive(p)));
 const cards=[...own,...others].map(p=>{
  const self=p.playerId===active;
  return `<a class="member archive-picker-card${self?' archive-picker-self':''}" href="${url(p.playerId)}" data-archive-player="${esc(p.playerId)}" aria-label="${esc(self?'我的典藏館：'+p.displayName:p.displayName+' 的個人典藏館')}"><div class="archive-picker-name"><strong>${esc(playerLabel(p))}</strong></div></a>`;
 });
 return cards.length?cards.join(''):empty('目前沒有可瀏覽的個人典藏館。');
}
function closeArchivePicker(restoreFocus=false){
 const menu=$('#archive-picker-menu'),button=$('#archive-picker-button');
 if(!menu||menu.hidden||!button)return;
 menu.hidden=true;button.setAttribute('aria-expanded','false');
 if(restoreFocus)button.focus();
}
function positionArchivePicker(){
 const menu=$('#archive-picker-menu');if(!menu||menu.hidden)return;
 menu.style.transform='';
 const rect=menu.getBoundingClientRect(),dx=rect.left<8?8-rect.left:rect.right>innerWidth-8?innerWidth-8-rect.right:0;
 if(dx)menu.style.transform=`translateX(${dx}px)`;
}
function toggleArchivePicker(){
 const menu=$('#archive-picker-menu'),button=$('#archive-picker-button');
 if(!menu||!button)return;
 if(!menu.hidden){closeArchivePicker();return;}
 menu.innerHTML=archivePickerRows();menu.hidden=false;
 button.setAttribute('aria-expanded','true');positionArchivePicker();
}
document.addEventListener('click',e=>{if(!e.target.closest?.('#archive-picker-nav'))closeArchivePicker();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#archive-picker-menu')?.hidden&&$('#archive-picker-menu')){e.preventDefault();closeArchivePicker(true);}});
window.addEventListener('resize',positionArchivePicker);
function nav(){let me=playerBy(active);const brandZh=$('#brand-zh');if(brandZh)brandZh.hidden=false;$('#brand').href=url(null,null,true);$('#nav').innerHTML=`<a class="button" data-nav-area="team" href="${url(null,null,true)}">團隊典藏館</a><div id="archive-picker-nav" class="archive-picker-nav"><button type="button" class="button" data-nav-area="personal" id="archive-picker-button" aria-expanded="false" aria-controls="archive-picker-menu">個人典藏館<span class="archive-picker-chevron" aria-hidden="true"></span></button><div class="archive-picker-menu" id="archive-picker-menu" hidden></div></div><a class="button" data-nav-area="adventure" href="./?view=adventure">冒險手帳</a><button class="button primary" id="access-button">${me?esc(me.displayName)+' ▾':'冒險者入口'}</button>`;$('#modebar').className='modebar';$('#modebar').innerHTML=`<div><span>${cloudEnabled?(authError?'V1.3.0 ｜ Firestore 已連線 · 登入驗證失敗，請重新登入': 'V1.3.0 ｜ Firestore 正式資料'+(cloudUID?' · 冒險者已登入':'')):'V1.3.0 ｜ Firebase 尚未設定'}</span></div>`;$('#footer').innerHTML=`<p>Ultimate Raid Collection · Est. 2026 · V1.3.0</p><p>非官方、非商業玩家典藏館。FINAL FANTASY XIV © SQUARE ENIX CO., LTD. All Rights Reserved.</p><p>本版使用 URC 原創線條美術；投稿與照片由後端控制存取；互動操作記錄 IP 供管理者查核。${!demo?` <a href="admin.html">管理後台</a> · <a href="setup.html">首次連線設定</a>`:''}</p>`;$('#archive-picker-button').addEventListener('click',toggleArchivePicker);$('#access-button').addEventListener('click',()=>{configureAccess(me);$('#player-input').value=me?.displayName||'';$('#access-error').textContent='';$('#player-password').value='';$('#access-form').dispatchEvent(new Event('urc:clean'));$('#access').showModal();(me?$('#logout'):$('#player-input')).focus()})}
// Fold verified team records and self-reported dates for display only.
// Keep claim, serial number and certificate logic on official collections.
function jobBook(p,r){
 if(storyMode(db))return storyJobBook(db,p,r);
 const pid=p.playerId,rid=r.raidId,c=collection(pid,rid),m=memberFor(pid,rid);
 const team=new Map(),self=new Map();
 for(const x of [c?.firstClear,...(c?.jobClears||[])])if(x?.job&&!team.has(x.job))team.set(x.job,x);
 for(const x of p.selfJobClears||[])if(x.raidId===rid)self.set(x.job,x);
 const win=firstParty(db,r),slot=win?.lineup.find(x=>x.playerId===pid);
 const gold=slot?{...slot,clearDate:win.date,clearSession:win.sessionNumber}:null;
 if(gold&&!team.has(gold.job))team.set(gold.job,{...gold,pending:true});
 return {team,self,gold,lit:new Set([...team.keys(),...self.keys()])};
}
const ownJobs=p=>p?.playerId===active&&eligible(p)&&(demo||cloudEnabled&&!!cloudUID);
const todayTW=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
function jobCard(r,p){
 const {team,lit}=jobBook(p,r),{first:c,issued}=personalData(p,r),art=imageSrc(r.coverImage);
 const open=lit.size>0||!!c,edit=ownJobs(p),tag=open?'a':edit?'button':'div';
 const attr=open?'href="'+url(p.playerId,r.raidId)+'"':edit?'type="button" data-job-start="'+esc(r.raidId)+'"':'aria-disabled="true"';
 const completed=publicStories(db,r).some(s=>s.status==='cleared'&&s.rosterConfirmed===true&&memberFor(p.playerId,s.raidId)&&collection(p.playerId,s.raidId));
 const label=completed?'TEAM CLEAR':c?'PERSONAL CLEAR':team.size?'TEAM CLEAR':open?'JOB COLLECTION':'LOCKED';
 const meta=c?date(c.firstClear.clearDate)+(issued?.certificate?' · '+issued.certificate.certificateNo:''):team.size?'已確認固團通關':open?'自主通關':edit?'點選已通關的職業':'尚未點亮';
 return `<${tag} class="raid-card ${open?'':'locked'}" ${attr} style="--accent:${accent(r)}"><div class="art">${art?`<img src="${art}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">`:crest(r)}</div>${status(team.size?'cleared':open?'progressing':'locked',label)}<div class="body"><h3>${esc(r.raidId)}</h3><strong>${esc(r.nameZh)}</strong><div class="english">${esc(r.nameEn)}</div><div class="meta">${esc(meta)}</div></div></${tag}>`;
}
// One-shot feedback belongs to the owner. Never derive a celebration from
// a date edit, a replayed certificate, or an ordinary page refresh.
const fxKey=(pid,rid)=>key+(partyPreview?'.preview':'')+'.job-fx.v1.'+JSON.stringify([pid,rid]);
function queueSelfJobs(pid,rid,changes,lit){
 const jobs=changes.filter(x=>x.action==='save'&&!lit.has(x.job)).map(x=>x.job);
 if(!jobs.length)return;
 try{sessionStorage.setItem(fxKey(pid,rid),JSON.stringify({at:Date.now(),jobs}));}catch{}
}
function takeSelfJobs(pid,rid){
 try{
  const k=fxKey(pid,rid),v=JSON.parse(sessionStorage.getItem(k));
  sessionStorage.removeItem(k);
  if(Array.isArray(v?.jobs)&&Date.now()-v.at<120000)return v.jobs;
 }catch{}
 return [];
}
function teamDelta(p,r,opening){
 const rid=r.raidId,pid=p.playerId,k=fxKey(pid,rid);
 const {first:c,records}=personalData(p,r);
 const jobs=c?[...jobBook(p,r).team.keys()].filter(j=>j!==c.firstClear.job):[];
 try{
  const seen=JSON.parse(localStorage.getItem(k));
  // Baseline existing certificates. Pending additional jobs play on first view.
  if(!Array.isArray(seen)){
   const official=new Set(records.flatMap(c=>[c.firstClear,...(c.jobClears||[])]).filter(Boolean).map(j=>j.job));
   const baseline=jobs.filter(j=>official.has(j));
   localStorage.setItem(k,JSON.stringify(baseline));
   return opening?jobs.filter(j=>!official.has(j)):[];
  }
  const fresh=jobs.filter(j=>!seen.includes(j));
  if(opening&&!fresh.length&&seen.length!==jobs.length)localStorage.setItem(k,JSON.stringify(jobs));
  return opening?fresh:[];
 }catch{return [];}
}
function runJobEffects(){
 const {p,r}=view;
 if(!active||!ownJobs(playerBy(active)))return;
 if(!p||!r||p.playerId!==active){
  if(!r)for(const raid of publicRoots(db))teamDelta(playerBy(active),raid,false);
  return;
 }
 const dlg=$('#details');
 if(dlg.open){dlg.addEventListener('close',runJobEffects,{once:true});return;}
 const self=takeSelfJobs(active,r.raidId),team=teamDelta(p,r,true);
 if(!self.length&&!team.length)return;
 const tiles=Array.from(document.querySelectorAll('#app .job.lit[data-job]'));
 const selected=tiles.filter(el=>
  (el.classList.contains('job-team')?team:self).includes(el.dataset.job));
 if(!selected.length)return;
 if(team.length){
  try{localStorage.setItem(fxKey(active,r.raidId),JSON.stringify(tiles.filter(el=>el.classList.contains('job-team')&&el.dataset.job!==personalData(p,r).first?.firstClear.job).map(el=>el.dataset.job)));}catch{}
 }
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const first=selected[0],box=first.getBoundingClientRect();
 if(box.top<80||box.bottom>window.innerHeight-40)first.scrollIntoView({block:'center',behavior:'instant'});
 selected.forEach((tile,i)=>{
  const gold=tile.classList.contains('job-team');
  const delay=i*Math.min(210,1500/Math.max(1,selected.length-1));
  tile.style.setProperty('--job-delay',delay+'ms');
  const layer=document.createElement('span');
  layer.className='job-flare';layer.setAttribute('aria-hidden','true');
  if(gold)layer.innerHTML='<svg width="100%" height="100%"><rect x="0" y="0" width="100%" height="100%" rx="4" pathLength="100"/></svg>';
  else for(let n=0;n<12;n++){
   const spark=document.createElement('i'),a=n*Math.PI/6;
   spark.style.setProperty('--dx',Math.cos(a)*(n%2?42:49)+'px');
   spark.style.setProperty('--dy',Math.sin(a)*(n%2?32:39)+'px');
   layer.append(spark);
  }
  tile.append(layer);
  const cls=gold?'job-gild':'job-awaken';
  tile.classList.add(cls);
  setTimeout(()=>{tile.classList.remove(cls);layer.remove();tile.style.removeProperty('--job-delay');},delay+1450);
 });
}

// Project the three border milestones without changing the underlying
// clear records. A raid's session number distinguishes runs on the same day.
function milestones(book,j){
 if(book.storyRows)return storyMilestones(book,j);
 const rows=[],team=book.team.get(j),self=book.self?.get(j);
 const gold=book.gold?.job===j?book.gold:null;
 if(gold)rows.push({...gold,label:'全員通關'});
 // A direct jump to the double frame never earns a later single frame.
 const beforeGold=team&&gold&&(team.clearSession!=null&&gold.clearSession!=null
  ? Number(team.clearSession)<Number(gold.clearSession)
  : team.clearDate<gold.clearDate);
 if(team&&(!gold||beforeGold))rows.push({...team,label:'固團通關'});
 // Self-reported clears have no session ID. Equal dates alone do not
 // establish that a player used the same run. Preserve undated entries.
 const firstTeam=beforeGold?team:(gold||team);
 if(self&&(!self.clearDate||!firstTeam?.clearDate||self.clearDate<=firstTeam.clearDate))
  rows.push({...self,label:'自主通關'});
 return rows.sort((a,b)=>(a.clearDate||'9999-99-99').localeCompare(b.clearDate||'9999-99-99')||
  (a.clearSession??Infinity)-(b.clearSession??Infinity));
}
function showJobCertificate(p,c,j,team){
 return !!(c&&team.has(j)&&(active!==p.playerId&&c.certificate?.job===j));
}
// Native title tooltips cannot center a second line. Use a single floating
// label for multi-record jobs and leave single-record titles untouched.
let jobHint=null;
function dismissJobHint(){
 if(!jobHint)return;
 jobHint.remove();jobHint=null;
}
function hintPosition(rect,width,height,vw,vh){
 const x=Math.min(vw-width-8,Math.max(8,rect.left+(rect.width-width)/2));
 const y=rect.top-height-9;
 return {left:Math.max(8,x),top:y>=8?y:Math.max(8,Math.min(vh-height-8,rect.bottom+9))};
}
function openJobHint(el){
 dismissJobHint();
 const hint=document.createElement('div');
 hint.className='job-record-hint';hint.setAttribute('aria-hidden','true');
 hint.textContent=el.dataset.jobHint;
 const more=document.createElement('span');more.textContent='⋮';hint.append(more);
 document.body.append(hint);
 const pos=hintPosition(el.getBoundingClientRect(),hint.offsetWidth,hint.offsetHeight,document.documentElement.clientWidth,window.innerHeight);
 hint.style.left=pos.left+'px';hint.style.top=pos.top+'px';jobHint=hint;
}
for(const event of ['pointerover','focusin'])document.addEventListener(event,e=>{
 const el=e.target.closest?.('[data-job-hint]');
 if(!el||e.pointerType==='touch'||el.contains(e.relatedTarget))return;
 if(event==='focusin'&&!el.matches(':focus-visible'))return;
 openJobHint(el);
});
for(const event of ['pointerout','focusout'])document.addEventListener(event,e=>{
 const el=e.target.closest?.('[data-job-hint]');
 if(el&&!el.contains(e.relatedTarget))dismissJobHint();
});
document.addEventListener('click',dismissJobHint,true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')dismissJobHint();});
document.addEventListener('scroll',dismissJobHint,true);
window.addEventListener('resize',dismissJobHint);

function jobTile(p,r,j,book,c){
 const t=book.team.get(j),lit=book.lit.has(j),rows=milestones(book,j);
 const top=rows[0],stamp=top?.clearDate?.replaceAll('-','')||'';
 const label=esc(stamp+(top?.label||'尚未點亮'));
 const multi=rows.length>1;
 return `<button type="button" class="job ${lit?'lit':''} ${t?'job-team':''} ${(book.goldByJob?.has(j)||book.gold?.job===j)?'job-first':''}" ${lit||ownJobs(p)?'data-job="'+esc(j)+'"':'disabled'} data-player="${esc(p.playerId)}" data-raid="${esc(r.raidId)}" ${multi?'data-job-hint':'title'}="${label}" aria-label="${esc(jobName(j))} ${label}${multi?'，另有通關紀錄':''}" ><span class="diamond">◆</span>${esc(jobName(j))}</button>`;
}
function jobForm(p,r,j){
 if(!p||!r)return;
 const book=jobBook(p,r),{team,self,lit}=book,t=team.get(j),s=self.get(j),edit=ownJobs(p),{first:c,issued}=personalData(p,r);
 if(!edit&&!lit.has(j))return;
 const max=t?.clearDate&&t.clearDate<todayTW()?t.clearDate:todayTW();
 const dateField=(code,val='',limit=max)=>`<label class="job-date">${esc(jobName(code))} · 首次通關日期（選填）<input type="date" name="${esc(code)}" max="${esc(limit)}" value="${esc(val||'')}"></label>`;
 const info=milestones(book,j).map(x=>`<p>${x.label}${x.storyLabel?' · '+esc(x.storyLabel):''}　${x.clearDate?esc(date(x.clearDate)):'未填日期'}${x.role?' · '+esc(x.role)+' · 第 '+esc(x.clearSession)+' 場':''}</p>`).join('')+
 (showJobCertificate(p,issued,j,team)?`<button type="button" class="button" data-job-cert="${esc(j)}">查看通關證書</button>`:'');
 const name=j?jobName(j)+'｜'+r.nameZh:r.nameZh+'｜點亮職業';
 if(!edit){detail(name,info);return;}
 const fields=j?dateField(j,s?.clearDate):db.jobGroups.map(g=>`<fieldset><legend>${esc(g.name)}</legend><div class="job-choices">${g.jobs.map(k=>`<label><input type="checkbox" value="${esc(k)}"> ${esc(jobName(k))}</label>`).join('')}</div></fieldset>`).join('')+'<div data-job-dates></div>';
 const question=j?`請確認您已使用「${esc(jobName(j))}」通關「${esc(r.nameZh)}」。`:'請選擇您實際通關的職業，可複選。';
 const action=s?'儲存日期':t?'補登個人首次通關':'確認點亮';
 detail(name,info+`<form class="job-editor"><p>${question}</p>${fields}<p class="small muted">職業與日期會公開顯示。自主通關不核發通關證書。</p><p role="alert"></p><div class="actions"><button type="button" class="button" data-close>返回</button>${s?'<button type="button" class="button" data-remove-job>取消自主點亮</button>':''}<button class="button primary" type="submit">${action}</button></div></form>`);
 const form=$('#detail-body .job-editor');
 $('#details').scrollTop=0;
 if(!j)form.addEventListener('change',e=>{
  const el=e.target;if(el.type!=='checkbox')return;
  const dates=form.querySelector('[data-job-dates]');
  if(el.checked)dates.insertAdjacentHTML('beforeend',dateField(el.value));
  else dates.querySelector('input[name="'+el.value+'"]')?.closest('label').remove();
  form.querySelector('[role=alert]').textContent='';
 });
 const rev=p.jobRevision??0,restoreGeneration=db.restoreGeneration??0;
 async function save(changes){
  if(form.dataset.busy||!ownJobs(p))return;
  const msg=form.querySelector('[role=alert]');
  if(!changes.length){msg.textContent='請至少選擇一個通關職業。';return;}
  form.dataset.busy='1';const controls=form.querySelectorAll('button,input');controls.forEach(el=>el.disabled=true);msg.textContent='儲存中…';
  const rid=r.raidId,pid=p.playerId;
  try{
   if(demo){
    let rows=[...(p.selfJobClears||[])];
    for(const x of changes){rows=rows.filter(y=>y.raidId!==rid||y.job!==x.job);if(x.action==='save')rows.push({raidId:rid,job:x.job,clearDate:x.clearDate});}
    if(!partyPreview)localStorage.setItem(key+'.jobs.'+pid,JSON.stringify(rows));p.selfJobClears=rows;
   }else Object.assign(p,await cloud.capsuleCall('urcJobCollection',{playerId:pid,raidId:rid,revision:rev,restoreGeneration,changes}));
   if(!form.isConnected||active!==pid){render();return;}
   $('#details').close();
   queueSelfJobs(pid,rid,changes,lit);
   if(!j)location.href=url(pid,rid);
   else if(!jobBook(p,r).lit.size&&!c)location.href=url(pid);
   else render();
  }catch(err){delete form.dataset.busy;controls.forEach(el=>el.disabled=false);msg.textContent=err.message||'儲存失敗，請重新整理。';}
 }
 form.onsubmit=e=>{
  e.preventDefault();
  const rows=Array.from(form.querySelectorAll('input[type=date]'),el=>({job:el.name,action:'save',clearDate:el.value||null}));
  if(!j&&rows.length&&!window.confirm('確認已使用「'+rows.map(x=>jobName(x.job)).join('、')+'」通關「'+r.nameZh+'」？'))return;
  save(rows);
 };
 const remove=form.querySelector('[data-remove-job]');
 if(remove)remove.onclick=()=>{
  const note=t?'固團紀錄與證書資格會保留。':lit.size===1?'這是最後一個已點亮職業，副本將恢復暗色並返回個人典藏館。':'';
  if(window.confirm('確認取消「'+jobName(j)+'」的自主通關紀錄？'+note))save([{action:'remove',job:j}]);
 };
}
document.addEventListener('click',e=>{
 const a=e.target.closest('button')?.dataset;if(!a)return;
 if(a.jobStart)jobForm(playerBy(active),raidBy(a.jobStart));
 if(a.job)jobForm(playerBy(a.player),raidBy(a.raid),a.job);
 if(a.jobCert&&view.p&&view.r){
  const c=personalData(view.p,view.r).issued;
  if(showJobCertificate(view.p,c,a.jobCert,jobBook(view.p,view.r).team))detail('通關榮譽證明',honor(displayStory(db,raidBy(c.raidId)),c));
 }
});

function card(r,p){if(p)return jobCard(r,p);let c=p&&collection(p.playerId,r.raidId),locked=r.status==='locked',s=c?'cleared':r.status,label=c?'PERSONAL CLEAR':r.status==='cleared'&&p?'TEAM CLEAR':stateEn[r.status];let dest=c||(p&&memberFor(p.playerId,r.raidId))||(p&&p.playerId===active&&db.raidMembers.some(m=>m.raidId===r.raidId&&m.playerId===p.playerId&&m.status==='companion'))?url(p.playerId,r.raidId):url(null,r.raidId);const meta=c?date(c.firstClear.clearDate)+(c.certificate?' · '+c.certificate.certificateNo:''):r.status==='cleared'?date(r.teamClearDate):r.firstClearDate?'初通關 '+date(r.firstClearDate):r.status==='progressing'?(r.startDate?'攻略開始 '+date(r.startDate):'尚未出團'):'尚未解鎖';let art=imageSrc(r.coverImage);return `<${locked?'div':'a'} class="raid-card ${locked?'locked':''}" ${locked?'aria-disabled="true"':`href="${dest}"`} style="--accent:${accent(r)}"><div class="art">${art?`<img src="${art}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">`:crest(r)}</div>${status(s,label)}<div class="body"><h3>${esc(publicRoot(db,r).raidId)}</h3><strong>${esc(r.nameZh)}</strong><div class="english">${esc(r.nameEn)}</div>${storyMode(db)&&publicStories(db,r).length>1?`<div class="story-card-label">${esc(sourceLabel(db,r))} · ${publicStories(db,r).findIndex(s=>s.raidId===r.raidId)+1}/${publicStories(db,r).length}</div>`:''}<div class="meta">${esc(meta)}</div></div></${locked?'div':'a'}>`}
function home(p){const adventureOnly=openAdventureArchive(p)&&!hasUltimateHome(p);const roots=publicRoots(db),displayed=roots.map(r=>storyMode(db)?storySelection(r):r);const books=p?roots.map(r=>jobBook(p,r)):[],unlocked=books.filter(b=>b.lit.size).length;let completed=displayed.filter(r=>r.status==='cleared').length,opened=displayed.filter(r=>r.status!=='locked').length,cs=p?db.collections.filter(c=>c.playerId===p.playerId):db.collections,latest=[...cs].sort((a,b)=>String(b.firstClear.clearDate).localeCompare(String(a.firstClear.clearDate)))[0];return `<div class="hero ${p?'profile-hero':''}"><div>${p?`<span class="eyebrow">${p.playerId===active?(adventureOnly?'MY ADVENTURE COLLECTION':'MY ULTIMATE COLLECTION'):'ADVENTURER ARCHIVE'}</span>`:''}<h1>${p?esc(p.displayName)+' 的典藏館':'ULTIMATE<br>RAID COLLECTION'}</h1><p class="tagline">Every Clear Has a Story.</p>${p&&!adventureOnly?`<p class="small muted">個人收藏 ${unlocked} / ${roots.length}</p>`:''}</div>${p?profilePhoto(p,latest):`<img class="hero-art" src="assets/crest.svg" alt="URC 品牌徽記">`}</div>${adventureOnly?'':stats(p?[[unlocked,'個人已解鎖收藏'],[books.reduce((n,b)=>n+b.lit.size,0),'職業收藏']]:[[completed,'團隊已通關'],[opened-completed,'攻略中副本'],[db.sessions.length,'已登錄出團次數']])}${adventureOnly?'':section('THE COLLECTION','絕本收藏',`<div class="cards">${[...(p?roots:displayed)].sort(sortRaids).map(r=>card(r,p)).join('')}</div>`,`<span class="small muted">${roots.length} 件收藏</span>`)}${p&&!adventureOnly?personalKudos(p.playerId):''}${p?'<div id="adv-trail-slot"></div>':''}`}
function rosterHtml(r){
 let members=roster(r.raidId);if(!r.rosterConfirmed&&!members.length)return `<div class="notice">正式收藏名單待提供。已知原始隊伍為 ${r.reportedPartySize??'—'} 人，但不將路人或未確認團員列入收藏名單。</div>${empty('尚未建立個人收藏資料。')}`;
 const config=fellowshipConfig(db,r),slots=new Map((config?.lineup||[]).map((x,i)=>[x.playerId,{...x,index:i}]));
 const source=config?.source==='clear'?`首次全員通關（第 ${config.sessionNumber} 場）配置`:config?.source==='session'?`最近完整出團（第 ${config.sessionNumber} 場）配置`:'管理者設定的代表配置';
 if(config)members=[...members].sort((a,b)=>(slots.get(a.playerId)?.index??99)-(slots.get(b.playerId)?.index??99));
 return `<div class="member-grid">${members.map(m=>{let p=playerBy(m.playerId),c=collection(m.playerId,r.raidId),slot=slots.get(m.playerId);return `<a class="member" href="${url(m.playerId,r.raidId)}" aria-label="${esc(playerLabel(p)+(c?'的通關紀念頁':'的典藏館，尚未通關'))}">${avatar(p,c)}<div><strong>${esc(playerLabel(p))}</strong><p class="meta"${slot?` title="${esc(source)}"`:''}>${slot?esc(jobName(slot.job)+' · '+slot.role):c?'隊伍配置待設定':'尚未解鎖'}</p><span class="small muted"${c?' title="個人初通關日期"':''}>${c?date(c.firstClear.clearDate):slot?'尚未解鎖':''}</span></div></a>`}).join('')}</div>`;
}
function teamDateLabel(r){
 const win=firstParty(db,r);
 if(!r.teamClearSession)return '團隊通關';
 return win&&win.sessionNumber<=r.teamClearSession?'全員通關':'分批通關';
}
function timeline(r){
 const win=firstParty(db,r),gold=s=>!!win&&s.sessionId===win.sessionId;
 let arr=sessions(r.raidId).filter(s=>!milestonesOnly||s.isMilestone||gold(s));let prev=false;return `<div class="tabs" role="group" aria-label="出團顯示方式"><button class="tab ${milestonesOnly?'active':''}" data-timeline="milestone" aria-pressed="${milestonesOnly}">重要里程碑</button><button class="tab ${!milestonesOnly?'active':''}" data-timeline="all" aria-pressed="${!milestonesOnly}">完整出團紀錄</button></div><ol class="timeline" tabindex="0" aria-label="出團歷程，可捲動閱讀">${arr.map(s=>{let after=r.firstClearSession&&s.sessionNumber>r.firstClearSession;let title=(!prev&&after)?'<div class="chapter">CHAPTER II｜共同完成收藏／後續紀錄</div>':'';prev=prev||after;let count=memoryCount(r.raidId,s.sessionId);return `<li class="${s.isMilestone||gold(s)?'milestone':''}">${title}<button class="session-button" data-session="${esc(s.sessionId)}"><div class="session-line"><strong>第 ${s.sessionNumber} 次出團${gold(s)?'<span style="color:var(--gold)"> ✦ 全員通關</span>':''}${s.progress?'｜'+esc(s.progress):''}</strong><span>${date(s.date)}</span></div><span class="meta">${count} 則回憶${sessionVideos(s).length?` · ${sessionVideos(s).length} 部錄影`:""} · 查看當日紀錄 ›</span></button></li>`}).join('')||empty('尚無出團紀錄')}</ol>`}
function attendanceLabel(m){if(!m.sessionId)return '';const s=db.sessions.find(s=>s.sessionId===m.sessionId);if(!Array.isArray(s?.participants))return ' · 出席待確認';const parts=s.participants.filter(p=>p.playerId===m.playerId);return parts.length?' · 當日出席（'+esc([...new Set(parts.map(p=>jobName(p.job)+' '+p.role))].join('、'))+'）':' · 當日未出席';}
function memorySessionLabel(m,r,showDayVideo=true){if(!m.sessionId)return '';const label='第 '+esc(db.sessions.find(s=>s.raidId===r.raidId&&s.sessionId===m.sessionId)?.sessionNumber??'—')+' 場';const videos=showDayVideo?sessionLinkUrls(r.raidId,m.sessionId):[];if(!videos.length)return ' · '+label;const link=(v,text)=>`<a class="memory-session-video" href="${esc(v)}" target="_blank" rel="noopener noreferrer">${text}</a>`;return ' · '+link(videos[0],label)+videos.slice(1).map((v,i)=>' '+link(v,'['+(i+2)+']')).join('');}
function memoryRows(arr,r,opened=r.status==='cleared',showDayVideo=true){if(opened){const order=new Map(sessions(r.raidId).map(x=>[x.sessionId,x.sessionNumber]));arr=[...arr].sort((a,b)=>(order.get(a.sessionId)??Infinity)-(order.get(b.sessionId)??Infinity)||String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.memoryId||'').localeCompare(String(b.memoryId||'')));}return arr.length?arr.map(m=>`<article class="memory"><div class="memory-header"><div class="memory-byline"><strong>${esc(playerLabel(playerBy(m.playerId)))}</strong> <span class="small muted">${db.raidMembers.some(x=>x.raidId===r.raidId&&x.playerId===m.playerId&&x.status==='companion')?'協力夥伴 · ':''}${date(m.createdAt)}${m.strategyDate?' · 攻略 '+date(m.strategyDate):''}${m.associationState==='pending'?' · 第'+esc(m.pendingSessionNumber)+'場・待建立':''}${memorySessionLabel(m,r,showDayVideo)}${m.parentId?' · 通關後追加':''}${attendanceLabel(m)}</span></div>${capsulePostActions(m,r,showDayVideo)}</div>${m.content?`<p style="white-space:pre-wrap">${esc(m.content)}</p>`:''}${memoryLinks(m,r)}${capsulePhotos(m)}</article>`).join(''):empty('目前沒有此類回憶。')}
function mediaLink(v,label="觀看影片"){try{let u=new URL(typeof v==='string'?v:v.url);if(u.protocol!=='https:'||u.username||u.password)return '';return `<p><a class="button" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a></p>`}catch{return ''}}
function memoryLink(v){try{const u=new URL(typeof v==='string'?v:v.url);if(u.protocol!=='https:'||u.username||u.password)return '';const h=u.hostname;return mediaLink(u.href,['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(h)?'觀看影片 · YouTube':'開啟連結 · '+h);}catch{return ''}}
function safeLink(v){try{const u=new URL(typeof v==='string'?v:v?.url);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
function sessionLinkUrls(rid,sid){return [...new Set((db.sessions.find(s=>s.raidId===rid&&s.sessionId===sid)?.videoLinks||[]).map(safeLink).filter(Boolean))];}
function sessionMemoryLinks(rid,sid){return sessionLinkUrls(rid,sid).map((v,i,arr)=>mediaLink(v,'觀看本場影片'+(arr.length>1?' '+(i+1):''))).join('');}
function memoryLinks(m,r){const own=[...new Set((m.videoLinks||[]).map(safeLink).filter(Boolean))];const links=own.map(memoryLink).join('');return links?`<div class="memory-links">${links}</div>`:'';}
function sessionVideos(s){
 const links=[...new Set((Array.isArray(s.videoLinks)?s.videoLinks:[]).map(safeLink).filter(Boolean))];
 return links.map((v,i)=>`<a class="session-recording-link" href="${esc(v)}" target="_blank" rel="noopener noreferrer">${i===0?'當日出團錄影':'['+(i+1)+']'}</a>`);
}
document.addEventListener('change',e=>{if(e.target.id==='memory-session'&&view.r){const box=$('[data-demo-session-videos]');if(box)box.innerHTML=sessionMemoryLinks(view.r.raidId,e.target.value);}});
function memoryPanel(r){if(cloudEnabled)return liveMemoryPanel(r);let all=mems(r.raidId),shown=r.status==='cleared'?all:all.filter(m=>m.playerId===active);let allowed=eligible(playerBy(active));let latest=sessions(r.raidId).slice().reverse();return `<div class="panel"><div class="lock-panel"><div class="lock-mark">${r.status==='cleared'?'◇':'▣'}</div><span class="eyebrow">${r.status==='cleared'?'UNSEALED':'SEALED'}</span><h2>${r.status==='cleared'?'回憶已解封':'回憶時光膠囊'}</h2><p class="muted">${all.length} 則回憶 · ${r.status==='cleared'?'一起回顧我們的旅程':'分批或全員通關後解封'}</p></div>${r.status==='cleared'?`${memoryRows(shown,r)}`:active?`<h3>我的封存回憶</h3>${memoryRows(shown,r)}`:empty('攻略期間只顯示封存數量。')}${allowed?`<div class="capsule-preview"><label for="memory-session">出團紀錄（預設最新，可補登）</label><div class="capsule-session-row"><select id="memory-session">${latest.map(s=>`<option value="${esc(s.sessionId)}">第 ${s.sessionNumber} 次出團 · ${date(s.date)}</option>`).join('')}<option value="">不指定出團</option></select><div data-demo-session-videos class="capsule-session-videos">${sessionMemoryLinks(r.raidId,latest[0]?.sessionId)}</div></div><label for="memory-preview">留下今天的回憶（介面預覽） <span class="small muted">可分享照片、影片、迷因、語錄或故事</span></label><textarea id="memory-preview" placeholder="今天練團有什麼印象深刻的事？"></textarea><div class="actions"><button class="button" disabled>加入照片</button><button class="button" disabled>加入影片</button><button class="button primary" disabled>${r.status==='cleared'?'分享回憶':'封存回憶'}</button></div><p class="small muted">示範模式不儲存回憶輸入內容。</p></div>`:empty('選擇玩家 ID 後可預覽投稿介面。')}</div>`}
function thanksSection(r){const names=new Map();for(const m of db.raidMembers.filter(m=>m.raidId===r.raidId&&!m.collectionEligible&&m.status==='companion')){const p=playerBy(m.playerId);if(p)names.set(normalize(p.displayName),p.displayName);}for(const t of r.specialThanks||[]){const n=typeof t==='string'?t:t.name;if(n&&!names.has(normalize(n)))names.set(normalize(n),n);}return names.size?section('SPECIAL THANKS','致每一位曾並肩作戰的冒險者',`<div class="panel"><p class="muted">感謝在攻略旅途中伸出援手的你們，每一次相遇，都是這段故事的一部分。</p><div class="thanks-grid">${[...names.values()].map(n=>`<span>${esc(n)}</span>`).join('')}</div></div>`):'';}
// Beta.6: use the actual final eligible member clear, not the claim timestamp.
function journeyTotals(r, today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())){
 if(r.teamCompletion){const t=r.teamCompletion;return {days:t.totalDays,count:t.totalSessions,endDate:t.completedDate,ongoing:false};}
 if(!r.startDate||r.status==='locked')return {days:null,count:null,ongoing:false};
 const members=roster(r.raidId), records=members.map(m=>collection(m.playerId,r.raidId)?.firstClear);
 const complete=r.rosterConfirmed===true&&members.length>0&&records.every(f=>f?.clearDate&&Number.isInteger(f.clearSession));
 const last=complete?[...records].sort((a,b)=>b.clearDate.localeCompare(a.clearDate)||b.clearSession-a.clearSession)[0]:null;
 if(last||r.status==='cleared')return {days:days(r.startDate,last?.clearDate||r.teamClearDate),count:last?.clearSession??r.teamClearSession??null,ongoing:false,endDate:last?.clearDate||r.teamClearDate};
 const count=Math.max(0,r.firstClearSession||0,...sessions(r.raidId).filter(s=>!s.date||s.date<=today).map(s=>s.sessionNumber));
 return {days:Math.max(0,days(r.startDate,today)),count,ongoing:true};
}
function teamCollectionNo(r){const started=db.raids.filter(x=>x.startDate).sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.releaseOrder-b.releaseOrder||a.raidId.localeCompare(b.raidId));return r.archiveNumber||Math.max(0,...db.raids.map(x=>x.archiveNumber||0))+started.filter(x=>!x.archiveNumber).indexOf(r)+1;}
function raidStoryBody(r){let s=sessions(r.raidId),m=roster(r.raidId),cleared=m.filter(x=>collection(x.playerId,r.raidId)).length;let ratio=m.length?Math.round(cleared/m.length*100):0;const totals=journeyTotals(r);return `${stats([[totals.days,'攻略天數'+(totals.ongoing?'（攻略中）':'')],[totals.count,'攻略出團次數'+(totals.ongoing?'（攻略中）':'')],[r.rosterConfirmed?`${cleared} / ${m.length}`:'待確認','團隊通關人數']])}<div class="section split raid-journey-layout"><div class="raid-journey-column"><div class="panel raid-journey-panel"><span class="eyebrow">THE JOURNEY</span><h2>攻略歷程</h2><div class="notice">攻略起始 ${date(r.startDate)}<br>初通關 ${date(r.firstClearDate)} · ${teamDateLabel(r)} ${date(r.teamClearDate)}</div><div class="chapter">CHAPTER I｜初通關之路</div><div id="timeline">${timeline(r)}</div></div></div><div class="raid-journey-sidebar"><div class="panel"><span class="eyebrow">TEAM CLEAR</span><h2>共同完成收藏</h2><p class="muted">${r.rosterConfirmed?`${cleared} / ${m.length} 位團員通關`:'團隊通關日期與正式收藏名單待確認'}</p>${r.rosterConfirmed?`<div class="progress"><span style="width:${ratio}%"></span></div>`:''}<p class="small muted">團隊攻略天數：${days(r.startDate,r.teamClearDate)??'待確認'}<br>團隊通關出團次數：${r.teamClearSession??'待確認'}<br>初通關後攻略天數：${days(r.firstClearDate,r.teamClearDate)??'待確認'}<br>初通關後出團次數：${r.teamClearSession!=null&&r.firstClearSession!=null?r.teamClearSession-r.firstClearSession:'待確認'}<br>已登錄出團：${s.length} 次</p></div><div class="panel"><span class="eyebrow">THE FELLOWSHIP</span><h2>攻略夥伴</h2><div style="margin-top:12px">${rosterHtml(r)}</div></div><div class="panel"><span class="eyebrow">CLEAR VIDEO</span><h2>通關影片</h2>${r.clearVideo?mediaLink(r.clearVideo):empty('通關影片尚未收錄。')}</div></div></div>${teamReady(r)||storyMode(db)&&kudosTargets(r).length?`<div class="actions">${teamRitualButton(r)}${ceremonyButton(r,true)}</div>`:''}${section('MEMORIES','回憶收藏',`<div id="memory-panel">${memoryPanel(r)}</div>`)}${thanksSection(r)}`}
function heroDate(r){const totals=journeyTotals(r);return date(r.startDate)+' — '+(totals.ongoing||storyMode(db)&&r.status==='progressing'?'Present':date(totals.endDate));}
const storyNo=r=>'Collection No. '+String(storyMode(db)?archiveNumbers(db).numbers.get(r.raidId)??r.archiveNumber??0:teamCollectionNo(r)).padStart(3,'0');
function heroStory(r){
 const enabled=storyMode(db),num=storyNo(r),name=storyName(r),sample='Collection No. '+'0'.repeat(Math.max(3,...(enabled?[...archiveNumbers(db).numbers.values()].map(n=>String(n).length):[])));
 return `<div class="hero${enabled?' story-hero':''}" style="--accent:${accent(r)}"><div class="story-hero-copy"><span class="eyebrow">RAID ARCHIVE / ${esc(publicRoot(db,r).raidId)}</span><span class="state ${esc(r.status)}" id="story-hero-state" data-story-swap>${esc(stateEn[r.status])}</span><h1 style="margin-top:10px">${esc(r.nameZh)}</h1><p class="muted">${esc(r.nameEn)}</p>${enabled?`<p class="tagline story-collection-row" data-story-swap><span class="story-number-slot" data-number-sample="${esc(sample)}"><span id="story-hero-number">${esc(num)}</span></span><span class="story-name-inline" id="story-hero-name" title="${esc(name)}">${esc(name)||'&nbsp;'}</span></p><p class="small muted story-date" id="story-hero-date" data-story-swap>${esc(heroDate(r))}</p>`:r.startDate?`<p class="tagline">${esc(num)}</p><p class="small muted">${esc(heroDate(r))}</p>`:''}</div><div class="hero-art">${imageSrc(r.heroImage)?`<img src="${imageSrc(r.heroImage)}" alt="副本主視覺" style="width:100%;max-height:250px;object-fit:contain" loading="lazy">`:crest(r)}</div></div>`;
}
function storyNavigation(r){
 const ss=publicStories(db,r),i=ss.findIndex(s=>s.raidId===r.raidId);
 if(!storyMode(db)||ss.length<2)return '';
 return `<nav class="story-pagination" aria-label="故事篇章"><button type="button" class="button" data-story-turn="-1" ${i===0?'disabled':''}>‹ 上一頁</button><span id="story-page-count" aria-live="polite">第 ${i+1} 頁 / 共 ${ss.length} 頁</span><button type="button" class="button" data-story-turn="1" ${i===ss.length-1?'disabled':''}>下一頁 ›</button></nav>`;
}
function raidPage(r){return `<div class="breadcrumbs">${homeLink()} <span>›</span> ${esc(publicRoot(db,r).raidId)}</div>${heroStory(r)}${storyNavigation(r)}<div id="story-content">${raidStoryBody(r)}</div>`;}
let storyTurning=false;
function syncStoryNav(r){
 const nav=$('.story-pagination');if(!nav||!r)return;
 const ss=publicStories(db,r),i=ss.findIndex(s=>s.raidId===r.raidId);
 const count=$('#story-page-count');if(count)count.textContent='第 '+(i+1)+' 頁 / 共 '+ss.length+' 頁';
 for(const b of nav.querySelectorAll('[data-story-turn]'))b.disabled=storyTurning||(+b.dataset.storyTurn<0?i<=0:i>=ss.length-1);
 nav.setAttribute('aria-busy',String(storyTurning));
}
function storyPhase(nodes,from,to,a,b,easing){
 const runs=nodes.map(el=>el.animate([{transform:'translateY('+from+'px)',opacity:a},{transform:'translateY('+to+'px)',opacity:b}],{duration:240,easing,fill:'both'}));
 return {runs,done:Promise.all(runs.map(x=>x.finished.catch(()=>{})))};
}
async function turnStory(delta){
 const r=view.r,hero=$('.story-hero'),body=$('#story-content');
 if(!storyMode(db)||!r||view.p||storyTurning||capsuleBusy||claimBusy||kudosBusy||$('#details').open||$('#access').open||!hero||!body)return;
 const ss=publicStories(db,r),next=displayStory(db,ss[ss.findIndex(s=>s.raidId===r.raidId)+delta]);
 if(!next)return;
 const nodes=[...hero.querySelectorAll('[data-story-swap]')],reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches||!nodes.length||typeof nodes[0].animate!=='function';
 let out=null,inside=null,changed=false;storyTurning=true;body.inert=true;syncStoryNav(r);
 // Invalidate any read for the previous story, without blocking chapter navigation.
 capsuleRequest++;capsuleLoading=false;
 try{
  if(!reduce){out=storyPhase(nodes,0,-Math.sign(delta)*7,1,0,'cubic-bezier(.4,0,.9,.6)');await out.done;}
  if(!hero.isConnected||view.r?.raidId!==r.raidId)return;
  // Only story metadata and separate content change. The title, crest, hero box and all coordinates remain in place.
  const state=$('#story-hero-state');state.className='state '+next.status;state.textContent=stateEn[next.status];
  $('#story-hero-number').textContent=storyNo(next);const name=$('#story-hero-name');name.textContent=storyName(next)||'\u00a0';name.title=storyName(next);
  $('#story-hero-date').textContent=heroDate(next);
  markStory(next);params.set('raid',publicRoot(db,next).raidId);params.set('story',next.raidId);params.delete('post');
  history.replaceState(null,'',location.pathname+'?'+params.toString());
  view={...view,r:next};capsuleData=null;capsuleError='';milestonesOnly=true;body.innerHTML=raidStoryBody(next);changed=true;syncStoryNav(next);
  bindPortraitLayout(body);
  if(cloudEnabled){hydratePortraits(body,d=>cloud.capsuleCall('urcPortrait',d),imageCacheContext(db));hydrateMemoryPhotos(body);}
  if(!reduce){inside=storyPhase(nodes,Math.sign(delta)*7,0,0,1,'cubic-bezier(.15,.7,.2,1)');out.runs.forEach(x=>x.cancel());await inside.done;}
 }finally{
  out?.runs.forEach(x=>x.cancel());inside?.runs.forEach(x=>x.cancel());storyTurning=false;body.inert=false;syncStoryNav(view.r);
 }
 if(changed&&hero.isConnected&&view.r?.raidId===next.raidId&&cloudEnabled)await refreshCapsule();
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-story-turn]');if(b&&!b.disabled)void turnStory(Number(b.dataset.storyTurn));});

function receivedVersion(k,b){return k.badgeSnapshots?.[b.badgeId]||b;}
function badgeDisplay(pid,rid){
 const ks=db.kudos.filter(k=>k.receiverId===pid&&k.published!==false&&scopeMatches(db,k.raidId,rid));
 const defs=db.badgeDefinitions.filter(b=>!rid||b.scope==='universal'||b.raidId===rid).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)||a.badgeId.localeCompare(b.badgeId));
 const standard=defs.map(b=>{const rows=ks.filter(k=>(k.badgeIds||[]).includes(b.badgeId));if(!rows.length)return '';const v=receivedVersion([...rows].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')))[0],b);return `<button class="badge-button" data-badge="${esc(b.badgeId)}" data-player="${esc(pid)}" data-raid="${esc(rid||'')}" title="${esc(v.description)}"><span class="badge-icon">${artwork(v)}<span class="badge-count">${rows.length}</span></span><span class="small">${esc(v.nameZh)}</span></button>`;}).join('');
 const custom=ks.filter(k=>k.customBadge).sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||''))).map(k=>`<button class="badge-button custom-badge" data-custom-kudos="${esc(k.kudosId)}"><span class="badge-icon">${artwork(k.customBadge,'custom')}<span class="badge-count">1</span></span><span class="small">${esc(k.customBadge.name)}</span></button>`).join('');
 return standard||custom?`<div class="badges">${standard}${custom}</div>`:'';
}
function grantDetail(k){const p=playerBy(k.senderId);return `<article class="memory badge-giver">${avatar(p,collection(k.senderId,k.raidId))}<div><strong>${esc(playerLabel(p))}</strong><p class="small muted">${esc(scopeTitle(raidBy(k.raidId)))} · ${date(k.createdAt)}</p>${k.message?`<p>${esc(k.message)}</p>`:''}</div></article>`;}
function standardDetail(b,ks){if(!b)return;const groups=new Map();for(const k of ks){const v=receivedVersion(k,b),key=JSON.stringify(v);if(!groups.has(key))groups.set(key,{v,rows:[]});groups.get(key).rows.push(k);}detail('隊友讚譽',`<p class="muted">累計收到 ${ks.length} 枚</p>${[...groups.values()].map(({v,rows})=>`<section class="panel"><span class="kudos-choice-icon">${artwork(v)}</span><h3>${esc(v.nameZh)}</h3><p>${esc(v.description)}</p>${rows.map(grantDetail).join('')}</section>`).join('')}`);}
function canGiveKudos(p,r){const me=playerBy(active),m=db.raidMembers.find(m=>m.raidId===r.raidId&&m.playerId===me?.playerId);return !!(r.status==='cleared'&&r.rosterConfirmed===true&&eligible(me)&&m&&m.interactionAllowed!==false&&((m.collectionEligible===true)||m.status==='companion')&&p&&me.playerId!==p.playerId&&roster(r.raidId).some(x=>x.playerId===p.playerId)&&(demo||(cloudEnabled&&cloudUID)));}
const kudosTargets=r=>roster(r.raidId).map(m=>playerBy(m.playerId)).filter(p=>canGiveKudos(p,r));
const availableBadges=r=>db.badgeDefinitions.filter(b=>b.active!==false&&(b.scope==='universal'||(b.scope==='raid'&&b.raidId===publicRoot(db,r).raidId))).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)||a.badgeId.localeCompare(b.badgeId));
const localSpent=r=>{const rows=db.kudos.filter(k=>k.raidId===r.raidId&&k.senderId===active);return {badgeIds:[...new Set(rows.flatMap(k=>k.badgeIds||[]))],custom:rows.some(k=>k.customBadge)};};
function ceremonyButton(r,inline=false,label=''){if(!kudosTargets(r).length)return '';const b=`<button type="button" class="button primary" data-ceremony="${esc(r.raidId)}">發放隊友讚譽${label?' · '+esc(label):''}</button>`;return inline?b:`<div class="actions">${b}</div>`;}
function kudosPanel(p,r){return `<div class="panel">${r.status!=='cleared'?empty('分批或全員通關後開放隊友讚譽。'):badgeDisplay(p.playerId,r.raidId)}</div>`;}

const draftKey=(pid,rid)=>'urc.kudos.draft.v1.'+JSON.stringify(['archive',pid,rid]);
function saveKudosDraft(form){if(!form||!active)return;try{const rows={};for(const el of form.querySelectorAll('[data-slot]')){const r=el.querySelector('[name=recipient]'),m=el.querySelector('[name=message]');if(r)rows[el.dataset.slot]={recipient:r.value,message:m.value};}const custom={};for(const el of form.querySelectorAll('[name^=custom]'))custom[el.name]=el.value;localStorage.setItem(draftKey(active,form.dataset.raid),JSON.stringify({rows,custom,customEdited:form.dataset.customEdited==="yes"}));}catch{}}
function restoreKudosDraft(form,pid,rid){try{const d=JSON.parse(localStorage.getItem(draftKey(pid,rid))||'null');if(d){if(d.customEdited||d.customEdited==null&&Object.keys(d.custom||{}).length)form.dataset.customEdited="yes";for(const el of form.querySelectorAll('[data-slot]')){const row=d.rows?.[el.dataset.slot];if(row&&el.querySelector('[name=recipient]')){el.querySelector('[name=recipient]').value=row.recipient;el.querySelector('[name=message]').value=row.message;}}for(const [n,v] of Object.entries(d.custom||{})){const el=form.elements.namedItem(n);if(el)el.value=v;}}}catch{}updateCustomPreview(form);}

async function ceremony(r){
 if(kudosBusy||!kudosTargets(r).length)return;r=displayStory(db,r);const pid=active;kudosBusy=true;
 detail('通關授勳儀式','<p role="status">讀取尚可發放的徽章…</p>');
 try{const used=demo?localSpent(r):await cloud.capsuleCall('urcKudos',{action:'status',raidId:r.raidId,senderId:pid});if(!$('#details').open||active!==pid)return;
 const targets=kudosTargets(r),opts='<option value="">暫不發放</option>'+targets.map(p=>`<option value="${esc(p.playerId)}">${esc(playerLabel(p))}</option>`).join('');const list=availableBadges(r);
 detail('通關授勳儀式',`<form id="kudos-form" data-raid="${esc(r.raidId)}"><p class="eyebrow">${esc(r.nameZh)} · ${esc(scopeTitle(r))}</p><p class="small muted">每種徽章只能贈予一位隊友，可分次發放，已發放不可撤回或轉送，請務必留意。</p>${list.map(b=>{const given=used.badgeIds.includes(b.badgeId);return `<div class="ceremony-choice" data-slot="${esc(b.badgeId)}"><div class="kudos-choice-icon">${artwork(b)}</div><div><strong>${esc(b.nameZh)}</strong> <span class="small muted">${b.scope==='raid'?esc(b.raidId)+'專屬':'通用'}</span><p class="small muted">${esc(b.description)}</p>${given?'<p class="small muted">已發放</p>':`<label>贈送對象<select name="recipient">${opts}</select></label><label>想說的話（選填）<textarea name="message" maxlength="500" rows="2"></textarea></label>`}</div></div>`;}).join('')||'<p class="small muted">目前尚未設定一般徽章。</p>'}<div class="ceremony-custom"><h3>創造專屬 Kudos</h3><p class="small muted">每人每${storyMode(db)?'篇故事':'副本'}限一枚，獨立收藏。</p>${used.custom?'<p class="small muted">已發放自創徽章</p>':`<label>贈送對象<select name="customRecipient">${opts}</select></label>${studio({},db.badgeIcons,'player')}<label>想說的話（選填）<textarea name="customMessage" maxlength="500" rows="2"></textarea></label>`}</div><label class="check"><input type="checkbox" name="consent" required>我了解徽章、玩家 ID 及留言立即公開${demo?'；示範資料不會上傳':'；操作記錄私人 IP、驗證 UID 與時間（90天後清理）'}。</label><p id="kudos-result" role="status" aria-live="polite"></p><button class="button primary full" type="submit" ${list.every(b=>used.badgeIds.includes(b.badgeId))&&used.custom?'disabled':''}>確認發放 Kudos</button></form>`);restoreKudosDraft($('#kudos-form'),pid,r.raidId);
 }catch(err){if($('#details').open)detail('通關授勳儀式',`<p class="notice">讀取失敗：${esc(err.message)}</p>${ceremonyButton(r)}`);}finally{kudosBusy=false;}
}
function laterStoryMedia(p,r){
 if(!storyMode(db))return '';
 const {records}=personalData(p,r);
 return records.slice(1).map(c=>{
  const label=sourceLabel(db,raidBy(c.raidId));
  const title=t=>t+' · '+label;
  return (c.personalDays!=null||c.personalSessionCount!=null?section('MY JOURNEY',title('個人攻略紀錄'),stats([[c.personalDays??'—','個人攻略天數'],[c.personalSessionCount??'—','初通關前出團次數']])):'')+
   (c.clearVideo?section('MY FIRST CLEAR',title('個人通關影片'),`<div class="panel">${mediaLink(c.clearVideo)}</div>`):'')+
   (c.gallery?.length?section('GALLERY',title('個人攻略照片'),`<div class="panel">${c.gallery.map(x=>imageSrc(typeof x==='string'?x:x.url)).filter(Boolean).map(src=>`<img src="${src}" alt="個人攻略照片" loading="lazy" style="max-width:100%;max-height:260px">`).join('')}</div>`):'')+
   (c.quotes?.length?section('QUOTES',title('個人經典語錄'),`<div class="panel">${c.quotes.map(q=>`<p>${esc(typeof q==='string'?q:q.content)}</p>`).join('')}</div>`):'');
 }).join('');
}
function personal(p,r,c){const {issued}=personalData(p,r),cleared=!!c;c=c||{firstClear:{},jobClears:[]};const pr=portraitRecord(p,portraitScope(p,r,cleared?c:null),cleared?c:null);const book=jobBook(p,r),lit=book.lit,f=c.firstClear;let photo=portraitImage(p,pr,imageSrc(f.portrait))||(!cleared?portraitImage(p,null):''),orientation=pr?.portraitDisplay?layoutFor(pr.portraitDisplay.width,pr.portraitDisplay.height):'portrait',total=db.jobGroups.reduce((n,g)=>n+g.jobs.length,0);return `<div class="breadcrumbs">${homeLink()} <span>›</span> ${!publicStories(db,r).some(s=>s.status!=='locked')?esc(r.raidId):`<a href="${url(null,r.raidId)}">${esc(r.raidId)}</a>`}<span>›</span>${esc(p.displayName)}</div><div class="panel certificate adaptive-portrait ${cleared?'earned-certificate':''}" data-orientation="${orientation}" style="--accent:${accent(r)}">${cleared?awardFrame:''}<div class="portrait">${photo||`<img src="assets/crest.svg" alt="" style="width:90px;height:90px;object-fit:contain"><span class="muted small">角色肖像待提供</span>`}${p.playerId===active&&eligible(p)?`<details class="portrait-menu"><summary aria-label="紀念頁選項">⋯</summary><div class="portrait-menu-pop">${portraitButton(p,pr,!pr?'編輯個人代表肖像':pr?.portraitDisplay?.version?'更換副本肖像':'設定副本肖像')}${issued?.certificate?`<button type="button" class="button" ${demo?'data-replay-demo-clear':'data-replay-clear'}="${esc(issued.raidId)}">重播通關證書</button>`:''}</div></details>`: ''}</div><div class="certificate-info"><div class="certificate-identity"><span class="eyebrow">PERSONAL COLLECTION / ${esc(r.raidId)}</span>${cleared?'':status('progressing',book.team.size?'TEAM CLEAR':lit.size?'JOB COLLECTION':'IN PROGRESS')}<h1 style="margin-top:9px">${esc(f.characterName||p.characterName||p.displayName)}</h1><p class="muted">${esc(p.displayName)}${f.server?' · '+esc(f.server):''}</p>${cleared?`<p>${esc(jobName(f.job)||'職業待提供')} ｜ ${esc(f.role||'職位待提供')}</p>`:''}</div><div class="certificate-result">${cleared?`<div class="clear-title">${esc(r.clearTitle||'通關稱號待提供')}</div><p class="eyebrow">FIRST CLEAR DATE</p><h2>${date(f.clearDate)}</h2>${issued?.certificate?`<p class="serial">${esc(issued?.certificate.certificateNo)}</p>`:''}`:lit.size?(book.team.size?'<p>固團通關已確認</p>':'<p>自主通關</p>'):'<p class="muted">尚未通關</p>'}<div class="actions"><a class="button" href="${url(p.playerId)}">個人典藏館</a>${!publicStories(db,r).some(s=>s.status!=='locked')?'':`<a class="button" href="${url(null,r.raidId)}">團隊紀念頁</a>`}${(cleared||p.memberType==='companion')&&p.playerId===active?storyCeremonies(r):''}</div></div></div></div>${p.playerId===active&&publicStories(db,r).some(s=>claimOptions(s,p).length)?claimPanel(r):''}${section('JOB COLLECTION','職業收藏',`<div class="panel">${previewControls()}<div class="session-line"><strong>${lit.size} / ${total} 職業已點亮</strong><span>同職業僅記首次通關</span></div><div class="progress"><span style="width:${Math.min(100,lit.size/total*100)}%"></span></div>${db.jobGroups.map(g=>`<div class="job-group"><h3>${esc(g.name)} · ${esc(g.code)}</h3><div class="jobs">${g.jobs.map(j=>jobTile(p,r,j,book,c)).join('')}</div></div>`).join('')}</div>`)}${c.personalDays!=null||c.personalSessionCount!=null?section('MY JOURNEY','個人攻略紀錄',stats([[c.personalDays??'—','個人攻略天數'],[c.personalSessionCount??'—','初通關前出團次數'],[lit.size,'已通關職業']])):''}${c.clearVideo?section('MY FIRST CLEAR','個人通關影片',`<div class="panel">${mediaLink(c.clearVideo)}</div>`):''}${c.gallery?.length?section('GALLERY','個人攻略照片',`<div class="panel">${c.gallery.map(x=>imageSrc(typeof x==='string'?x:x.url)).filter(Boolean).map(src=>`<img src="${src}" alt="個人攻略照片" loading="lazy" style="max-width:100%;max-height:260px">`).join('')}</div>`):''}${c.quotes?.length?section('QUOTES','個人經典語錄',`<div class="panel">${c.quotes.map(q=>`<p>${esc(typeof q==='string'?q:q.content)}</p>`).join('')}</div>`):''}${laterStoryMedia(p,r)}${teamHonors(p.playerId,r.raidId)+personalKudos(p.playerId,r.raidId)}`}
// Only the selected self-claimed player can see claim controls. Server revalidates every claim.
function claimOptions(r,p){
 const c=collection(p.playerId,r.raidId);
 if(!c||c.legacyAcknowledged||c.acknowledgedAt||!cloudEnabled)return [];
 const x=c.firstClear,s=sessions(r.raidId).find(y=>y.sessionNumber===x.clearSession);
 return s?[{...x,s}]:[];
}
function claimPanel(only=null){const p=playerBy(active);if(!cloudEnabled||!cloudUID||!p||p.active===false)return '';const rs=only?publicStories(db,only):db.raids.filter(r=>!r.storyRetired);let blocks=[];for(const r of rs){const m=roster(r.raidId).find(m=>m.playerId===p.playerId);if(!m||m.interactionAllowed===false||!r.rosterConfirmed||r.status==='locked')continue;const c=collection(p.playerId,r.raidId),opts=claimOptions(r,p);if(!opts.length&&!c?.certificate){if(only&&!c)blocks.push(`<p class="muted">等待管理者確認實際通關場次，即可建立收藏。</p>`);continue;}blocks.push(`<article class="claim-row"><strong>${esc(r.nameZh)}${storyMode(db)?' · '+esc(sourceLabel(db,r)):''}</strong>${opts.map(x=>`<div class="claim-option"><span>${date(x.s.date)} · 第 ${x.s.sessionNumber} 場 · ${esc(jobName(x.job))} ${esc(x.role)}</span><button class="button primary" data-claim-raid="${esc(r.raidId)}" data-claim-session="${esc(x.s.sessionId)}" data-claim-job="${esc(x.job)}">確認通關紀念</button></div>`).join('')}${c?.certificate?`<button class="button" data-replay-clear="${esc(r.raidId)}">查看／重播榮譽證明</button>`:''}</article>`);}return blocks.length?section('ACHIEVEMENT','通關榮譽',`<div class="panel claim-panel">${blocks.join('')}<p class="small muted">本人確認不影響正式收藏資格。</p></div>`):'';}
function honor(r,c){if(!c?.certificate)return "";r=displayStory(db,r);const f=c.certificate,p=playerBy(c.playerId),owner=c.playerId===active,pr=p?portraitRecord(p,r,c):c,photo= p?portraitImage(p,pr,imageSrc(c.firstClear?.portrait)):'';const layout=photo?(pr?.portraitDisplay?layoutFor(pr.portraitDisplay.width,pr.portraitDisplay.height):'landscape'):'none';return `<div class="honor-reveal ritual clear-ritual" data-award="personal" data-static="${!owner}">${owner?'<button type="button" class="honor-replay-icon award-replay" data-replay-honor aria-label="再播一次">↻</button>':''}<article class="award-certificate" data-layout="${layout}"><div class="frame-layer">${awardFrame}</div><div class="award-spark" aria-hidden="true"></div><div class="eyebrow award-eyebrow">PERSONAL ACHIEVEMENT</div><h2 class="award-clear-title">${esc(r.clearTitle||r.nameZh)}</h2><div class="award-cert-body"><div class="award-photo" data-layout="${layout}" ${pr?.portraitDisplay?.width&&pr?.portraitDisplay?.height?`style="--photo-ratio:${Number(pr.portraitDisplay.width)||1}/${Number(pr.portraitDisplay.height)||1}"`: ''}>${photo||'<img src="assets/crest.svg" alt="URC">'}</div><div><div class="award-identity"><h3>${esc(c.firstClear.characterName||p?.displayName||'')}</h3></div><div class="award-info"><p style="color:#c6a66b">${esc(r.nameZh)}</p><div class="award-detail-grid"><div><span>攻略職業／職位</span><strong>${esc(jobName(f.job))} · ${esc(f.role)}</strong></div><div><span>證書通關日期</span><strong>${date(f.clearDate)}</strong></div></div><div><div class="eyebrow">CERTIFICATE NO.</div><div class="serial">${esc(f.certificateNo)}</div></div></div></div></div><div class="sweep-wash" aria-hidden="true"></div></article><div class="ritual-actions award-actions">${owner?`<a class="button primary" href="${url(c.playerId,r.raidId)}" data-award-next>開啟個人紀念頁</a>`:''}</div></div>`;}

if(cloudEnabled){document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t||claimBusy)return;const a=t.dataset;if(a.replayClear){const r=raidBy(a.replayClear),c=collection(active,a.replayClear);if(r&&c?.certificate)detail('通關榮譽證明',honor(r,c));return;}if(!a.claimRaid)return;const r=raidBy(a.claimRaid),p=playerBy(active);if(!r||!p)return;const x=claimOptions(r,p).find(x=>x.s.sessionId===a.claimSession&&x.job===a.claimJob);if(!x)return;detail('確認通關紀念',`<p>${esc(r.nameZh)} · ${date(x.s.date)} · 第 ${x.s.sessionNumber} 場</p><p>${esc(p.displayName)} · ${esc(jobName(x.job))} ${esc(x.role)}</p><p class="notice">請核對本人的初通關紀錄。正式收藏已建立。</p><form id="claim-form" data-raid="${esc(r.raidId)}" data-session="${esc(x.s.sessionId)}" data-job="${esc(x.job)}"><label class="check"><input type="checkbox" required> 我確認此為本人通關紀錄</label><p id="claim-result" role="status"></p><button class="button primary full" type="submit">確認紀念</button></form>`);});
 document.addEventListener('submit',async e=>{if(e.target.id!=='claim-form')return;e.preventDefault();if(claimBusy)return;const form=e.target,a=form.dataset,button=form.querySelector('button'),msg=form.querySelector('#claim-result'),r=raidBy(a.raid),pid=active;claimBusy=true;button.disabled=true;let saved=false;try{msg.textContent='確認通關紀念中…';const out=await cloud.capsuleCall('urcClaimClear',{restoreGeneration:db.restoreGeneration??0,contract:'CORE-1',raidId:a.raid,playerId:pid,collectionId:collection(pid,a.raid).collectionId});saved=true;const c={...collection(pid,a.raid),playerId:pid,raidId:a.raid,collectionId:out.collectionId,firstClear:out.firstClear,certificate:out.certificate};if($('#details').open){if(c.certificate)detail('通關榮譽證明',honor(r,c));else detail('通關紀念',`<p>${esc(r.nameZh)} · ${date(c.firstClear.clearDate)} · 已確認</p><button type="button" class="button" data-close>返回</button>`);}try{db=await cloud.loadArchive();render();const rr=raidBy(r.raidId),cc=collection(pid,r.raidId)||c;if($('#details').open&&$('#detail-body .honor-reveal')){if(cc.portraitDisplay?.version&&!$('#detail-body .urc-portrait-image')){const photo=$('#detail-body .award-photo');if(photo){const layout=layoutFor(cc.portraitDisplay.width,cc.portraitDisplay.height);photo.dataset.layout=layout;photo.closest('.award-certificate').dataset.layout=layout;photo.innerHTML=portraitImage(playerBy(pid),cc);bindAwardPhoto(photo.closest('.clear-ritual'));hydratePortraits($('#detail-body'),d=>cloud.capsuleCall('urcPortrait',d),imageCacheContext(db));}}}if(view.r&&!view.p)await refreshCapsule();}catch(err){$('#detail-body').insertAdjacentHTML('beforeend','<p class="notice">領取已成功，請重新整理頁面查看最新資料。</p>');}}catch(err){msg.textContent=(saved?'已領取，請重新整理。':'未確認領取：'+err.message+'；可重新整理確認。');}finally{claimBusy=false;button.disabled=false;}});}
function errorPage(t,detail,back){return `<div class="error-page"><span class="eyebrow">ARCHIVE NOTICE</span><h1>${esc(t)}</h1><p class="muted">${esc(detail)}</p><div class="actions" style="justify-content:center">${back?`<a class="button" href="${back}">查看副本紀念頁</a>`:''}<a class="button primary" href="${url(null,null,true)}">返回典藏館</a></div></div>`}
function companionHome(p,r=null){const jobs=r?'':section('JOB COLLECTION','職業收藏',`<div class="cards">${[...publicRoots(db)].sort(sortRaids).map(x=>jobCard(x,p)).join('')}</div>`);const own=p.playerId===active&&eligible(p),rs=db.raids.filter(x=>x.status!=='locked'&&db.raidMembers.some(m=>m.raidId===x.raidId&&m.playerId===p.playerId&&m.status==='companion'));if(r&&(!own||!partnerInStory(p,r)))return errorPage('個人收藏尚未解鎖','該玩家尚無此副本的個人通關紀錄。',url(null,r.raidId));return `<div class="breadcrumbs">${homeLink()} <span>›</span> ${r?`<a href="${url(p.playerId)}">我的協力紀念</a> <span>›</span> ${esc(r.raidId)}`:esc(p.displayName)}</div><div class="panel"><span class="eyebrow">COMPANION ARCHIVE</span><h1>${esc(p.displayName)} · 協力紀念</h1>${!own?'':r?`<h2>${esc(r.nameZh)}</h2><div class="actions"><a class="button" href="${url(p.playerId)}">我的協力紀念</a><a class="button" href="${url(null,r.raidId)}">團隊紀念頁</a>${storyCeremonies(r)}</div>`:[...new Map(rs.map(x=>[publicRoot(db,x).raidId,publicRoot(db,x)])).values()].map(x=>`<div class="actions"><a class="button" href="${url(p.playerId,x.raidId)}">${esc(x.raidId)} · ${esc(x.nameZh)}</a></div>`).join('')}</div>${jobs}`;}
function render(){dismissJobHint();nav();let rp=params.get('raid'),pp=params.get('player'),r=rp&&(raidBy(rp)||raidBy(rp.toUpperCase())),p=pp&&playerBy(pp.toLowerCase());if(r&&storyMode(db)){const original=r;r=p?publicRoot(db,r):selectedStory(db,r,params.get('story')||original.parentRaidId&&original.raidId,rememberedStory(r));if(!p)markStory(r);}let html;if(params.get('view')==='adventure')html='<div id="adv-root"></div>';else if(rp&&!r)html=errorPage('找不到副本','請確認副本識別碼。');else if(pp&&!p)html=errorPage('找不到玩家','此玩家尚未建立，請確認永久代號。');else if(r&&r.status==='locked'&&(!p||(!jobBook(p,r).lit.size&&!hasStoryMember(p,r)&&!partnerInStory(p,r))))html=errorPage('收藏尚未解鎖','此副本尚未開始攻略。');else if(p&&r){let c=personalData(p,r).first;html=c||jobBook(p,r).lit.size||hasStoryMember(p,r)?personal(p,r,c):p.playerId===active&&partnerInStory(p,r)?companionHome(p,r):errorPage('個人收藏尚未解鎖','該玩家尚無此副本的個人通關紀錄。',url(null,r.raidId))}else if(r)html=raidPage(r);else if(p)html=hasPersonalHome(p)?home(p):companionHome(p);else {let me=params.get('view')==='guest'?null:playerBy(active);html=hasPersonalHome(me)?home(me):home(null)}applyContext(params.get('view')==='adventure'?null:p||(!rp&&!pp&&params.get('view')!=='guest'&&hasPersonalHome(playerBy(active))?playerBy(active):null));$('#app').innerHTML=html;document.title=params.get('view')==='adventure'?'冒險手帳 · Ultimate Raid Collection':(p?playerLabel(p)+' · ':'')+(r?publicRoot(db,r).raidId+' · ':'')+'Ultimate Raid Collection';view={r,p};runJobEffects();highlightReceived(p||(!r&&params.get('view')!=='guest'?playerBy(active):null),r);bindPortraitLayout($('#app'));if(cloudEnabled){hydratePortraits($('#app'),d=>cloud.capsuleCall('urcPortrait',d),imageCacheContext(db));hydrateMemoryPhotos($('#app'));}const advCtx={cloud,cloudEnabled,active,db,meName:playerBy(active)?.displayName||''};const advRoot=$('#adv-root');if(advRoot)mountAdventure(advRoot,advCtx);const trailSlot=$('#adv-trail-slot'),trailPlayer=p||playerBy(active);if(trailSlot&&trailPlayer)mountAdventureTrail(trailSlot,advCtx,trailPlayer);}
function detail(title,body){disposePhotoDraft();cancelAnimationFrame(awardFrameId);const dialog=$('#details'),container=$('#detail-body');container.innerHTML=`<button type="button" class="close" data-close aria-label="關閉">×</button><h2 id="detail-title">${esc(title)}</h2>${body}`;const award=container.querySelector('[data-award]');dialog.style.opacity='';dialog.classList.toggle('award-modal',!!award);dialog.dataset.awardType=award?.dataset.award||'';if(!dialog.open)dialog.showModal();if(cloudEnabled&&cloud)hydratePortraits(container,d=>cloud.capsuleCall('urcPortrait',d),imageCacheContext(db));hydrateMemoryPhotos(container);if(award){bindAwardPhoto(award);startAward(preparingRitual);}}

function sessionDetail(id){let s=db.sessions.find(x=>x.sessionId===id),r=s&&raidBy(s.raidId);if(!s||!r)return;let all=mems(r.raidId).filter(m=>m.sessionId===id),visible=cloudEnabled?all:r.status==='cleared'?all:all.filter(m=>m.playerId===active);detail(`第 ${s.sessionNumber} 次出團`, `<p class="muted">${date(s.date)} · ${esc(s.progress||'攻略進度未提供')}</p>${s.strategy?`<p class="small muted">攻略方式：${esc(s.strategy)}</p>`:''}<h3>當日出團配置</h3>${s.participants?.length?s.participants.map(x=>`<p>${esc(playerLabel(playerBy(x.playerId)))} · ${esc(x.role)} · ${esc(jobName(x.job))}</p>`).join(''):empty('參與名單尚待補充。')}${sessionVideos(s).length?`<h3 style="margin-top:14px">${sessionVideos(s).join(" ")}</h3>`:""}<h3 style="margin-top:14px">當日回憶（${memoryCount(r.raidId,id)}）</h3>${(cloudEnabled?capsuleData?.status!=='cleared':r.status!=='cleared')?'<p class="small muted">分批或全員通關後解封；目前僅顯示自己的投稿。</p>':''}${memoryRows(visible,r,r.status==='cleared',false)}`)}
$('#details').urcBusy=()=>$('#details').classList.contains('ritual-enter')||$('#details').classList.contains('ritual-exit')||capsuleBusy||claimBusy||kudosBusy||!!$('#details[open] .job-editor[data-busy]')||!!$('#password-change-form button[type=submit]:disabled');
$('#access').urcBusy=()=>!$('#login-submit').hidden&&$('#login-submit').disabled;
$('#access-form').addEventListener('submit',async e=>{e.preventDefault();if(!db||active)return;const n=normalize($('#player-input').value),matches=db.players.filter(p=>[p.playerId,p.displayName,...(p.aliases||[])].some(s=>normalize(s)===n));const err=$('#access-error'),btn=$('#access-form button[type=submit]');if(matches.length!==1||!eligible(matches[0])){err.textContent='帳號或密碼錯誤，請聯繫管理者。';return;}const p=matches[0],remember=$('#remember').checked;btn.disabled=true;try{if(cloudEnabled){const v=await cloud.adventurerLogin(p.playerId,$('#player-password').value,remember);cloudUID=v.uid;}else if(!demo)throw Error('正式登入需連接 Firebase');active=p.playerId;setStore(active,remember);$('#player-password').value='';location.href=params.get("post")==="1"&&view.r?postURL(view.r):url(active);}catch(e){err.textContent=e.message||'登入失敗';}finally{btn.disabled=false;}});
$('#logout').addEventListener('click',async()=>{try{if(cloudEnabled)await cloud.adventurerLogout();setStore(null);location.href=url(null,null,true);}catch(e){$('#access-error').textContent='登出未完成，請重試。';}});
$('#change-password').addEventListener('click',()=>{if(!cloudEnabled||!active)return;$('#access').close();detail('修改密碼',`<form id="password-change-form"><label>目前密碼<input type="password" name="password" required autocomplete="current-password"></label><label>新密碼（至少4字元，英文不分大小寫）<input type="password" name="newPassword" required minlength="4" maxlength="128" autocomplete="new-password"></label><label>再次輸入新密碼<input type="password" name="confirmPassword" required autocomplete="new-password"></label><p id="password-result" role="alert"></p><button class="button primary full" type="submit">修改密碼</button></form>`);});
document.addEventListener('submit',async e=>{if(e.target.id!=='password-change-form')return;e.preventDefault();const f=new FormData(e.target),out=$('#password-result'),b=e.target.querySelector('button');if(f.get('newPassword')!==f.get('confirmPassword')){out.textContent='兩次輸入的新密碼不同';return;}b.disabled=true;try{await cloud.adventurerChange(active,f.get('password'),f.get('newPassword'));e.target.reset();out.textContent='密碼已修改。其他裝置須重新登入。';}catch(err){out.textContent=err.message||'修改失敗，請重新登入確認';}finally{b.disabled=false;}});
document.addEventListener('click',e=>{let t=e.target.closest('button');if(!t)return;if(t.hasAttribute('data-close')){t.closest('dialog')?.close();return}if(t.dataset.timeline&&view.r){milestonesOnly=t.dataset.timeline==='milestone';$('#timeline').innerHTML=timeline(view.r);$('#timeline').querySelector('.tab.active')?.focus()}if(t.dataset.session)sessionDetail(t.dataset.session);if(t.dataset.badge){let b=db.badgeDefinitions.find(x=>x.badgeId===t.dataset.badge),ks=db.kudos.filter(k=>k.receiverId===t.dataset.player&&(k.badgeIds||[]).includes(t.dataset.badge)&&k.published!==false&&scopeMatches(db,k.raidId,t.dataset.raid));standardDetail(b,ks);}if(t.dataset.ceremony){let r=raidBy(t.dataset.ceremony);if(r)ceremony(r);}if(t.dataset.customKudos){const k=db.kudos.find(k=>k.kudosId===t.dataset.customKudos&&k.customBadge&&k.published!==false);if(k){detail(k.customBadge.name,`<p class="kudos-choice-icon">${artwork(k.customBadge,'custom')}</p><p>${esc(k.customBadge.description)}</p><p class="muted">累計收到 1 枚</p>${grantDetail(k)}`);}}});
function customAppearance(f){return {frame:'custom',frameColor:f.get('customframeColor'),iconColor:f.get('customiconColor'),baseColor:f.get('custombaseColor')};}
bindStudio(document,()=>db?.badgeIcons||[]);
function updateCustomPreview(form){
 if(!form?.querySelector('[data-studio]'))return;
 refreshStudio(form,db.badgeIcons);
 const target=playerBy(form.elements.customRecipient.value);
 form.querySelector('[data-custom-preview-to]').textContent=target?playerLabel(playerBy(active))+' 贈予 '+playerLabel(target):'暫不發放';
}
function retainUnsent(form,pid,rid,grants){
 try{
  const k=draftKey(pid,rid), draft=JSON.parse(localStorage.getItem(k)||'{}');
  for(const grant of grants){if(grant.custom)delete draft.custom;else if(draft.rows)delete draft.rows[grant.badgeId];}
  const remaining=Object.values(draft.rows||{}).some(row=>row.recipient||row.message);
  if(remaining||Object.keys(draft.custom||{}).length&&draft.customEdited)localStorage.setItem(k,JSON.stringify(draft));else localStorage.removeItem(k);
 }catch{}
}
for(const event of ['input','change'])document.addEventListener(event,e=>{const form=e.target.closest('#kudos-form');if(form){if(e.target.name?.startsWith('custom')){form.dataset.customEdited='yes';updateCustomPreview(form);}saveKudosDraft(form);}});
document.addEventListener('submit',async e=>{if(e.target.id!=='kudos-form')return;e.preventDefault();if(kudosBusy)return;const form=e.target,f=new FormData(form),r=raidBy(form.dataset.raid),result=form.querySelector('#kudos-result'),button=form.querySelector('button[type=submit]');if(!r||!kudosTargets(r).length)return;
 const grants=[...form.querySelectorAll('[data-slot]')].flatMap(el=>{const receiverId=el.querySelector('[name=recipient]')?.value;return receiverId?[{badgeId:el.dataset.slot,receiverId,message:el.querySelector('[name=message]').value.trim()}]:[];});
 const receiverId=f.get('customRecipient');if(receiverId){const name=String(f.get('customName')||'').trim(),description=String(f.get('customDescription')||'').trim();if(!name||!description){result.textContent='請填寫自創徽章名稱及意義。';return;}const a=customAppearance(f),hex=v=>/^#[0-9a-f]{6}$/i.test(v||'');if(!hex(a.frameColor)||!hex(a.iconColor)||!(a.baseColor==='transparent'||hex(a.baseColor))){result.textContent='請重新點選色票，或恢復預設單色。';return;}grants.push({receiverId,custom:{name,description,icon:f.get('customIcon'),appearance:a},message:String(f.get('customMessage')||'').trim()});}
 if(!grants.length||grants.length>10){result.textContent='每次請分配1至10枚徽章。';return;}if(!f.has('consent')){result.textContent='請確認公開及稽核說明。';return;}
 saveKudosDraft(form);const pid=active,data={action:'ceremony',raidId:r.raidId,senderId:pid,grants,consent:true};kudosBusy=true;button.disabled=true;let saved=false;
 try{result.textContent='發放讚譽中…';if(demo){const used=localSpent(r);if(grants.some(g=>g.custom?used.custom:used.badgeIds.includes(g.badgeId)))throw Error('徽章已發放');if(grants.some(g=>!canGiveKudos(playerBy(g.receiverId),r)))throw Error('贈送對象不符資格');const at=new Date().toISOString();db.kudos.push(...grants.map((g,i)=>({kudosId:'demo-slot-'+r.raidId+'-'+pid+'-'+(g.custom?'custom':g.badgeId),raidId:r.raidId,senderId:pid,receiverId:g.receiverId,badgeIds:g.custom?[]:[g.badgeId],...(g.custom?{customBadge:g.custom}:{}),message:g.message,createdAt:at,published:true})));}else await cloud.capsuleCall('urcKudos',data);saved=true;retainUnsent(form,pid,r.raidId,grants);if(!demo)db=await cloud.loadArchive();render();if(cloudEnabled&&view.r&&!view.p)await refreshCapsule();if($('#details').open)detail('讚譽已送出',kudosRitual(r,grants));
 }catch(err){if(form.isConnected)result.textContent=saved?'已送出，重新整理即可查看最新資料。':'未確認送出：'+err.message+'；若連線中斷，請先重新整理。';}finally{kudosBusy=false;if(!saved)button.disabled=false;}
});

const consentKey='urc.capsule.privacy.v1';
function hasConsent(){try{return localStorage.getItem(consentKey)==='yes'}catch{return false}}
function rememberConsent(){try{localStorage.setItem(consentKey,'yes')}catch{}}
const consentText='投稿及修改、刪除時會記錄連線 IP、驗證 UID 與時間，僅指定管理者可查閱；IP 保存90天，到期後由每日清理程序移除。玩家須以個人帳號登入。解封後內容公開，請勿上傳私人資料。';
function capsulePhotos(m){const local=cloudEnabled?[]:(m.images||[]).map(v=>imageSrc(typeof v==='string'?v:v?.url)).filter(Boolean);const n=cloudEnabled?Math.min(5,Math.max(0,Number(m.imageCount)||0)):local.length;if(!n)return '';return `<div class="memory-gallery ${n===1?'single':'multiple'}">${n>1?`<div class="gallery-nav"><button type="button" class="button" data-gallery-step="-1" aria-label="上一張照片">‹</button><button type="button" class="button" data-gallery-step="1" aria-label="下一張照片">›</button></div>`:''}<div class="gallery-track" tabindex="0" aria-label="回憶照片${n>1?'，可左右捲動':''}">${Array.from({length:n},(_,i)=>`<div class="capsule-photo gallery-item"><button type="button" class="gallery-photo" aria-label="放大照片 ${i+1}" ${cloudEnabled?`data-capsule-image="${esc(m.memoryId)}" data-index="${i}" data-photo-state="idle"`:'data-gallery-local'}>${cloudEnabled?`<span class="photo-status" role="status">照片 ${i+1} · 等待載入</span>`:`<img src="${local[i]}" alt="回憶照片 ${i+1}" loading="lazy">`}</button></div>`).join('')}</div></div>`;}
// Every memory image still verifies current ownership/unseal status on the server. Only verified public bytes may be reused.
const galleryQueue=[];let galleryInFlight=0;
const galleryObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){galleryObserver.unobserve(entry.target);queueGalleryPhoto(entry.target);}}},{rootMargin:'160px'}):null;
function hydrateMemoryPhotos(root=document){for(const el of root.querySelectorAll('[data-photo-state="idle"]')){if(galleryObserver)galleryObserver.observe(el);else queueGalleryPhoto(el);}}
function queueGalleryPhoto(el){if(!el.isConnected||!['idle','failed'].includes(el.dataset.photoState))return;galleryObserver?.unobserve(el);el.dataset.photoState='queued';galleryQueue.push(el);drainGalleryQueue();}
function drainGalleryQueue(){while(galleryInFlight<3&&galleryQueue.length){const el=galleryQueue.shift();if(!el.isConnected)continue;galleryInFlight++;loadGalleryPhoto(el).finally(()=>{galleryInFlight--;drainGalleryQueue();});}}
async function loadGalleryPhoto(el){
 const pid=active,uid=cloudUID,id=el.dataset.capsuleImage,index=Number(el.dataset.index);
 const publicNow=capsuleData?.status==='cleared'&&capsuleData.posts?.some(m=>m.memoryId===id&&index>=0&&index<m.imageCount);
 el.dataset.photoState='loading';el.querySelector('.photo-status').textContent='照片載入中…';
 try{
  const base64=await publicImages.conditionalMemory({ctx:imageCacheContext(db),parts:['capsule',id,index],publicNow:publicNow===true,fetchImage:extra=>cloud.capsuleCall('urcCapsuleImage',{memoryId:id,index,playerId:pid||'',...extra})});
  if(!el.isConnected||pid!==active||uid!==cloudUID)return;
  const img=document.createElement('img');img.alt=`回憶照片 ${index+1}`;img.src='data:image/webp;base64,'+base64;await img.decode();
  if(!el.isConnected||pid!==active||uid!==cloudUID)return;
  el.replaceChildren(img);el.dataset.photoState='ready';
 }catch{if(el.isConnected){el.dataset.photoState='failed';const status=el.querySelector('.photo-status');if(status)status.textContent='照片讀取失敗，點此重試';}}
}
function showGalleryPhoto(img){if(!img?.naturalWidth)return;const dlg=document.createElement('dialog');dlg.className='gallery-lightbox';dlg.setAttribute('aria-label',img.alt);const close=document.createElement('button');close.type='button';close.className='close';close.setAttribute('data-close','');close.setAttribute('aria-label','關閉');close.textContent='×';const copy=document.createElement('img');copy.src=img.src;copy.alt=img.alt;dlg.append(close,copy);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-gallery-step],[data-gallery-local]');if(!b)return;if(b.hasAttribute('data-gallery-local')){showGalleryPhoto(b.querySelector('img'));return;}const track=b.closest('.memory-gallery').querySelector('.gallery-track');const item=track.querySelector('.gallery-item');track.scrollBy({left:Number(b.dataset.galleryStep)*(item.getBoundingClientRect().width+10),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});
// Mouse drag is presentation-only; native touch scrolling and keyboard/arrow navigation stay intact.
let galleryDrag=null, galleryClickGuard=null;
function finishGalleryDrag(e){
 const d=galleryDrag;if(!d||e.pointerId!==d.id)return;
 galleryDrag=null;d.track.classList.remove('is-dragging');
 if(d.dragged){galleryClickGuard=d.track;if(d.track.hasPointerCapture?.(d.id))d.track.releasePointerCapture(d.id);}
}
document.addEventListener('pointerdown',e=>{
 galleryClickGuard=null;
 if(e.pointerType!=='mouse'||e.button!==0||!e.isPrimary)return;
 const track=e.target.closest('.multiple .gallery-track');
 if(!track||!e.target.closest('.gallery-photo')||track.scrollWidth<=track.clientWidth)return;
 galleryDrag={track,id:e.pointerId,x:e.clientX,y:e.clientY,left:track.scrollLeft,dragged:false};
},true);
document.addEventListener('pointermove',e=>{
 const d=galleryDrag;if(!d||e.pointerId!==d.id)return;
 if(!(e.buttons&1)||!d.track.isConnected){finishGalleryDrag(e);return;}
 const dx=e.clientX-d.x,dy=e.clientY-d.y;
 if(!d.dragged){if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy))return;d.dragged=true;d.track.classList.add('is-dragging');d.track.setPointerCapture?.(d.id);}
 e.preventDefault();d.track.scrollLeft=d.left-dx;
},{capture:true,passive:false});
document.addEventListener('pointerup',finishGalleryDrag,true);
document.addEventListener('pointercancel',finishGalleryDrag,true);
document.addEventListener('lostpointercapture',finishGalleryDrag,true);
window.addEventListener('blur',()=>{if(galleryDrag)finishGalleryDrag({pointerId:galleryDrag.id});});
document.addEventListener('dragstart',e=>{if(e.target.closest('.multiple .gallery-track'))e.preventDefault();},true);
document.addEventListener('click',e=>{
 if(galleryClickGuard&&e.detail!==0&&galleryClickGuard.contains(e.target)){galleryClickGuard=null;e.preventDefault();e.stopImmediatePropagation();}
},true);
function capsulePostActions(m,r,showDayVideo=true){const editable=cloudEnabled&&m.editable,appendable=cloudEnabled&&m.appendable;if(!editable&&!appendable)return '';return `<div class="memory-controls">${editable?`<button type="button" class="button" data-capsule-edit="${esc(m.memoryId)}">修改</button><button type="button" class="button" data-capsule-delete="${esc(m.memoryId)}">刪除</button>`:''}${appendable?`<button type="button" class="button" data-capsule-append="${esc(m.memoryId)}">追加回顧</button>`:''}</div>`;}
function liveMemoryPanel(r){const d=capsuleData?.raidId===r.raidId?capsuleData:null;const opened=d?.status==='cleared';const posts=d?.posts||[];return `<div class="panel capsule-live"><div class="capsule-toolbar"><button class="button capsule-refresh" type="button" data-capsule-refresh aria-label="重新讀取回憶" ${capsuleLoading?'disabled':''}>↻ <span>${capsuleError?'重試':'更新'}</span></button></div><div class="lock-panel"><div class="lock-mark">${opened?'◇':'▣'}</div><span class="eyebrow">${opened?'UNSEALED':'SEALED'}</span><h2>${opened?'回憶已解封':'回憶時光膠囊'}</h2><p class="muted">${d?d.total+' 則回憶': '正在讀取回憶…'} · ${opened?'一起回顧我們的旅程':'分批或全員通關後解封'}</p></div>${capsuleError?`<p role="alert" class="notice">${esc(capsuleError)}</p>`:''}${d?`${(d.allowed&&cloudUID||!opened&&active)?`<div class="capsule-list-heading">${!opened&&active?'<h3>我的封存回憶</h3>':''}${d.allowed&&cloudUID?'<button type="button" class="button primary" data-capsule-new>新增回憶</button><button class="button" type="button" data-copy-post>複製投稿連結</button>':''}</div>`:''}${memoryRows(posts,r,opened)}${d.allowed&&cloudUID?'':empty(active?'此身分尚無本副本投稿資格。':'登入冒險者帳號後可投稿。')}`:''}</div>`;}
async function refreshCapsule(){
 const r=view.r;if(!r||view.p||capsuleLoading)return;
 const token=++capsuleRequest,alive=()=>token===capsuleRequest&&view.r?.raidId===r.raidId&&!view.p;
 capsuleLoading=true;const refresh=$('[data-capsule-refresh]');if(refresh)refresh.disabled=true;capsuleError='';
 try{
  const d=await cloud.capsuleCall('urcCapsuleList',{raidId:r.raidId,playerId:active||''});
  if(!alive())return;
  if(d.sessionRows){
   const saved=sessions(r.raidId);
   if(d.sessionRows.length!==saved.length||d.sessionRows.some(x=>!saved.some(y=>x.sessionId===y.sessionId&&x.sessionNumber===y.sessionNumber&&x.date===(y.date??null)))){
    const next=await cloud.loadArchive();if(!alive())return;db=next;render();
   }
  }
  if(alive())capsuleData={...d,raidId:r.raidId};
 }catch(e){if(alive()){capsuleData=null;capsuleError='回憶服務尚未連線或讀取失敗：'+e.message;}}
 finally{if(token===capsuleRequest)capsuleLoading=false;}
 if(!alive())return;
 const current=view.r;
 if($('#memory-panel')){$('#memory-panel').innerHTML=memoryPanel(current);hydrateMemoryPhotos($('#memory-panel'));}
 if($('#timeline'))$('#timeline').innerHTML=timeline(current);
}
function capsuleForm(mode,m=null){const r=view.r,latest=sessions(r.raidId).slice().reverse(),sid=m?.sessionId||'',pending=capsuleData.pendingNumbers||[],suggest=Math.max(0,...pending,...latest.map(s=>s.sessionNumber))+1;detail(mode==='edit'?'修改封存回憶':mode==='append'?'追加通關後回顧':'留下回憶',`<form id="capsule-form" data-mode="${mode}" data-id="${esc(m?.memoryId||'')}"><label>攻略日期<input name="strategyDate" type="date" min="${esc(r.startDate)}" max="${todayTW()}" value="${esc(mode==='edit'?m.strategyDate||'':todayTW())}" ${mode==='edit'&&!m.strategyDate?'':'required'}></label><div class="capsule-session-row"><label>出團場次<select id="capsule-session-select" name="sessionId">${latest.map(s=>`<option value="${esc(s.sessionId)}" ${s.sessionId===sid?'selected':''}>第 ${s.sessionNumber} 場 · ${date(s.date)}</option>`).join('')}${pending.map(n=>`<option value=":${n}" ${m?.pendingSessionNumber===n?'selected':''}>第${n}場・待建立</option>`).join('')}<option value=":new">新增場次</option><option value="" ${!sid&&!m?.pendingSessionNumber?'selected':''}>不指定場次</option></select></label><label hidden data-new-number>場次編號<input name="number" inputmode="numeric" pattern="[0-9]+" disabled value="${suggest<=999999?suggest:''}"></label><div class="capsule-session-videos"  data-session-videos>${sessionMemoryLinks(r.raidId,sid)}</div></div><label><span class="capsule-content-label">回憶內容 <span class="small muted">可分享照片、影片、迷因、語錄或故事</span></span><textarea name="content" maxlength="5000" rows="5">${mode==='edit'?esc(m.content):''}</textarea></label><label>相關連結（選填）<span class="small muted">可分享 YouTube、Threads、社群貼文或攻略文章；HTTPS 網址，每行一個，最多5個。</span><textarea name="videos" rows="3" placeholder="https://">${mode==='edit'?esc((m.videoLinks||[]).join('\n')):''}</textarea></label>${mode==='edit'?'<label class="check"><input type="checkbox" name="replaceImages"> 取代所有原有照片（未選新照片即移除）</label>':''}<label>照片（最多5張，自動壓縮）<input name="photos" type="file" accept="image/*" multiple></label><div class="capsule-paste-area" tabindex="0" aria-label="貼上截圖區">也可在表單內直接貼上截圖（Ctrl + V／⌘ + V）</div><div class="capsule-pending" data-pending-photos></div><p class="small muted capsule-photo-notice" data-photo-notice role="status"></p><label class="check"><input name="consent" type="checkbox" required ${hasConsent()?'checked':''}> ${consentText}</label><p id="capsule-result" role="status"></p><button class="button primary full" type="submit">${mode==='edit'?'儲存修改':mode==='append'?'追加回顧':r.status==='cleared'?'分享回憶':'封存回憶'}</button></form>`);const form=$('#capsule-form');form.dataset.revision=m?.revision||0;const updateSession=()=>{const add=form.elements.sessionId.value===':new';form.querySelector('[data-new-number]').hidden=form.elements.number.disabled=!add;form.elements.number.required=add;form.querySelector('[data-session-videos]').innerHTML=sessionMemoryLinks(r.raidId,form.elements.sessionId.value);syncMemoryStrategyDate(form,r.raidId);};form.elements.sessionId.addEventListener('change',updateSession);updateSession();mountPhotoDraft(form);}
// All incoming photos share one local queue, regardless of file picker or clipboard.
let photoDraft=null;
function disposePhotoDraft(){if(!photoDraft)return;for(const entry of photoDraft.entries)URL.revokeObjectURL(entry.url);photoDraft=null;}
function clipboardPhotos(data){const fromItems=Array.from(data?.items||[]).filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);return fromItems.length?fromItems:Array.from(data?.files||[]).filter(f=>f.type.startsWith('image/'));}
function acceptPhotos(existing,incoming){const accepted=[],issues=[];for(const file of incoming){if(!file.type?.startsWith('image/')){issues.push('僅接受圖片檔案');continue;}if(file.size>20*1024*1024){issues.push('原始照片每張最多20MB');continue;}if(existing+accepted.length>=5){issues.push('每篇最多5張，超出的圖片未加入');continue;}accepted.push(file);}return {accepted,issues:[...new Set(issues)]};}
function renderPhotoDraft(message=''){const d=photoDraft;if(!d)return;d.list.replaceChildren();for(const [i,entry] of d.entries.entries()){const tile=document.createElement('div');tile.className='capsule-pending-item';const img=document.createElement('img');img.src=entry.url;img.alt=`待上傳照片 ${i+1}`;const remove=document.createElement('button');remove.type='button';remove.className='capsule-photo-remove';remove.textContent='×';remove.setAttribute('aria-label',`移除照片 ${i+1}`);remove.addEventListener('click',()=>{if(capsuleBusy||photoDraft!==d)return;URL.revokeObjectURL(entry.url);d.entries.splice(i,1);renderPhotoDraft();});tile.append(img,remove);d.list.append(tile);}d.notice.textContent=`已選 ${d.entries.length} / 5 張${message?' · '+message:''}`;}
function addDraftPhotos(form,files){const d=photoDraft;if(!d||d.form!==form||capsuleBusy)return;const {accepted,issues}=acceptPhotos(d.entries.length,files);for(const file of accepted)d.entries.push({file,url:URL.createObjectURL(file)});if(accepted.length&&form.dataset.mode==='edit')issues.push('儲存時將取代原有照片');renderPhotoDraft(issues.join('；'));}
function mountPhotoDraft(form){disposePhotoDraft();if(!form)return;photoDraft={form,entries:[],list:form.querySelector('[data-pending-photos]'),notice:form.querySelector('[data-photo-notice]')};form.elements.photos.addEventListener('change',()=>{addDraftPhotos(form,Array.from(form.elements.photos.files));form.elements.photos.value='';});form.addEventListener('paste',e=>{const images=clipboardPhotos(e.clipboardData);if(!images.length)return;e.preventDefault();addDraftPhotos(form,images);});renderPhotoDraft();}
async function compressPhoto(file){if(file.size>20*1024*1024)throw Error('原始照片每張最多20MB');const img=await createImageBitmap(file);try{const canvas=document.createElement('canvas');let ratio=Math.min(1,1920/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);let b;for(let q of [.85,.72,.58,.45,.32]){b=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',q));if(b?.type==='image/webp'&&b.size<=300000)break;}if(!b||b.type!=='image/webp'||b.size>500000)throw Error('無法壓縮為500KB以下WebP，請換較小照片');return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(b);});}finally{img.close();}}
if(cloudEnabled){$('#details').addEventListener('close',()=>{if(!$('#details').open)disposePhotoDraft();});document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t||capsuleBusy)return;const a=t.dataset;if('capsuleRefresh'in a){await refreshCapsule();return;}if('capsuleImage'in a){if(a.photoState==='ready')showGalleryPhoto(t.querySelector('img'));else queueGalleryPhoto(t);return;}if('capsuleNew'in a){capsuleForm('create');return;}const id=a.capsuleEdit||a.capsuleAppend||a.capsuleDelete;if(!id)return;const m=capsuleData?.posts.find(x=>x.memoryId===id);if(!m)return;if(a.capsuleEdit){capsuleForm('edit',m);return;}if(a.capsuleAppend){capsuleForm('append',m);return;}if(!confirm('確定刪除此封存回憶？此操作會記錄管理用 IP。'))return;capsuleBusy=true;try{await cloud.capsuleCall('urcCapsuleWrite',{contract:'CORE-1',restoreGeneration:db.restoreGeneration??0,action:'delete',raidId:m.raidId,playerId:active,memoryId:id,revision:m.revision,consent:true});if($('#details').open)$('#details').close();await refreshCapsule();}catch(err){alert('未完成：'+err.message);}finally{capsuleBusy=false;}});
 document.addEventListener('submit',async e=>{if(e.target.id!=='capsule-form')return;e.preventDefault();if(capsuleBusy)return;const form=e.target,f=new FormData(form),mode=form.dataset.mode,m=capsuleData?.posts.find(x=>x.memoryId===form.dataset.id),result=$('#capsule-result'),button=form.querySelector('button[type=submit]');capsuleBusy=true;button.disabled=true;try{result.textContent='處理照片及儲存中…';const files=photoDraft?.form===form?photoDraft.entries.map(x=>x.file):[];if(files.length>5)throw Error('最多5張照片');const images=[];for(const file of files)images.push(await compressPhoto(file));const data={action:mode,raidId:view.r.raidId,playerId:active,requestId:form.dataset.requestId||(form.dataset.requestId=crypto.randomUUID()),memoryId:m?.memoryId||null,parentId:m?.memoryId||null,revision:Number(form.dataset.revision||0),...postIntent(f),content:f.get('content'),category:mode==='edit'?(m?.category||''):'',videoLinks:String(f.get('videos')||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),images,replaceImages:files.length>0||f.has('replaceImages'),consent:f.has('consent')};await cloud.capsuleCall('urcCapsuleWrite',data);rememberConsent();$('#details').close();await refreshCapsule();}catch(err){result.textContent='未確認儲存：'+err.message+'；若連線中斷請先重新讀取，避免重複投稿。';}finally{capsuleBusy=false;button.disabled=false;}});}
// Opt-in fixture, only available with the bundled demo dataset.
const partyPreview=false;
function setupPartyPreview(){
 if(!partyPreview)return;
 active='demo-d1';
 try{localStorage.setItem(fxKey(active,'UWU'),'[]');}catch{}
 for(const [role,job] of [['H2','SCH'],['D3','RDM'],['D4','BRD']]){
  const playerId='demo-'+role.toLowerCase();
  db.players.push({playerId,displayName:'測試團員 '+role,aliases:[],memberType:'member',active:true});
  db.raidMembers.push({raidId:'UWU',playerId,collectionEligible:true,status:'cleared'});
  const firstClear={characterName:'測試角色 '+role,role,job,clearDate:'2026-12-12',clearSession:21};
  db.collections.push({playerId,raidId:'UWU',collectionId:'URC-UWU-'+role+'-01',firstClear,jobClears:[firstClear]});
 }
 const p=playerBy(active);
 p.selfJobClears=[{raidId:'UWU',job:'SAM',clearDate:'2026-12-01'}];
}
function previewControls(){
 if(!partyPreview)return '';
 const done=!!firstParty(db,raidBy('UWU'));
 return `<div class="notice">八人示範 · ${done?'全員通關，武士取得雙框，武僧仍為初通關證書職業。':'已分批通關，尚無雙框。'}<div class="actions"><button class="button" data-preview-party>${done?'重設示範':'模擬八人同場通關'}</button><button class="button" data-preview-visitor>${active?'切換訪客':'切回本人'}</button></div></div>`;
}
function previewParty(){
 if(!partyPreview)return;
 const line=roster('UWU').map(m=>{
  const {job,role}=collection(m.playerId,'UWU').firstClear;
  return {playerId:m.playerId,job:role==='D1'?'SAM':job,role};
 });
 db.sessions.push({raidId:'UWU',sessionId:'UWU-022',sessionNumber:22,date:'2026-12-21',participants:line,clearParticipants:line,clearConfirmed:true});
}
document.addEventListener('click',e=>{
 if(!partyPreview)return;
 const btn=e.target.closest('button');
 if(btn?.hasAttribute('data-preview-visitor')){active=active?null:'demo-d1';render();}
 if(btn?.hasAttribute('data-preview-party')){
  if(firstParty(db,raidBy('UWU'))){location.reload();return;}
  active='demo-d1';previewParty();render();
 }
});

async function init(){try{
 if(cloudEnabled){cloud=await import('./firebase-cloud.js?v=v1300');mountMaintenanceNotice(cloud);db=await cloud.loadArchive({reusePublicCore:true})}
 else {let res=await fetch('data/archive.json',{cache:'no-cache'});if(!res.ok)throw Error('HTTP '+res.status);db=await res.json()}
 if(db.schemaVersion!==1)throw Error('資料格式不相容');let id=getStore();active=playerBy(id)?.playerId||null;
 if(cloudEnabled){active=null;try{const session=await cloud.adventurerSession();if(session&&eligible(playerBy(session.playerId))){active=session.playerId;cloudUID=session.uid;}else setStore(null);}catch(e){console.error(e);authError=true;setStore(null);}}else active=null;$('#password-fields').hidden=false;$('#player-password').required=true;$('#change-password').hidden=!cloudEnabled||!active;$('#logout').hidden=!active;
 render();
 if(params.get('post')!=='1')maybeTeamRitual();
 if(cloudEnabled&&view.r&&!view.p&&view.r.status!=='locked')await refreshCapsule();
 if(cloudEnabled&&params.get('post')==='1'&&view.r&&!view.p&&view.r.status!=='locked'){
  if(!active)$('#access-button').click();
  else if(capsuleData?.allowed)capsuleForm('create');
  else $('#memory-panel')?.scrollIntoView();
 }
 }catch(e){console.error(e);$('#app').innerHTML=errorPage('資料載入失敗',cloudEnabled?'Firestore 未能讀取：'+(e.message||'請確認設定及安全規則'):'請確認網站使用 HTTP / HTTPS 開啟，並已上傳完整目錄。可重新整理重試。');$('#modebar').textContent='V1.3.0 · '+(cloudEnabled?'Firebase 連線失敗（未回退至本機資料）':'本機資料讀取失敗');if(cloudEnabled)$('#footer').innerHTML='<p><a href="admin.html">管理後台</a> · <a href="setup.html">首次連線設定</a></p>'}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-portrait-edit]');if(!b)return;const t=JSON.parse(b.dataset.portraitEdit);if(t.playerId!==active||!eligible(playerBy(active)))return;if(!cloudEnabled){alert('肖像正式上傳需連接 Firebase。');return;}if(!cloudUID){alert('請先登入冒險者帳號。');return;}const menu=b.closest('.portrait-menu');const current=b.closest('.portrait, .profile-portrait')?.querySelector('img.urc-portrait-image');if(menu)menu.open=false;openPortraitEditor({target:{...t,restoreGeneration:db.restoreGeneration??0},player:playerBy(t.playerId),collections:[...db.collections,...db.raidMembers.filter(m=>m.collectionEligible).map(m=>({...m,preclear:true}))],call:d=>cloud.capsuleCall('urcPortrait',d),currentSrc:current?.getAttribute('src')||'',onSaved:async()=>{db=await cloud.loadArchive();render();}});});
// The native details summary works with keyboard and touch; close on outside click or Escape.
document.addEventListener('click',e=>{for(const menu of document.querySelectorAll('.portrait-menu[open]'))if(!menu.contains(e.target))menu.open=false;});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;for(const menu of document.querySelectorAll('.portrait-menu[open]')){menu.open=false;menu.querySelector('summary')?.focus();}});

// Owner-only optional clear story; server revalidates account and collection.

init();
