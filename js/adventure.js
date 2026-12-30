// URC 冒險手帳（V1.2.1 前端）
// 資料層比照時光膠囊：cloud.capsuleCall('urcAdventureList' / 'urcAdventureWrite' / 'urcAdventureImage')
// 後端尚未連接（function 不存在或呼叫失敗）時優雅降級為示範資料並標示，
// GPT 接上後端後同一前端自動切正式資料，不需改程式。契約見 GPT交接說明.md。
import {JOB_NAMES,jobName} from './job-names.js?v=v1201';
const JOB_CODES=Object.fromEntries(Object.entries(JOB_NAMES).map(([code,name])=>[name,code]));
const CORE=["非典型小可愛","五月二七","悠弦","莉莉璐","心黎","熾堯","擎墨"];
const JOB_ROLE={"騎士":"tank","戰士":"tank","暗黑騎士":"tank","絕槍戰士":"tank","白魔道士":"heal","占星術師":"heal","學者":"heal","賢者":"heal","武僧":"dps","龍騎士":"dps","忍者":"dps","武士":"dps","奪魂者":"dps","毒蛇劍士":"dps","吟遊詩人":"dps","機工士":"dps","舞者":"dps","黑魔道士":"dps","召喚士":"dps","赤魔道士":"dps","繪靈法師":"dps"};
const ROLE_JOBS={MT:["騎士","戰士","暗黑騎士","絕槍戰士"],ST:["騎士","戰士","暗黑騎士","絕槍戰士"],H1:["白魔道士","占星術師"],H2:["學者","賢者"],D1:["武僧","龍騎士","忍者","武士","奪魂者","毒蛇劍士"],D2:["武僧","龍騎士","忍者","武士","奪魂者","毒蛇劍士"],D3:["吟遊詩人","機工士","舞者"],D4:["黑魔道士","召喚士","赤魔道士","繪靈法師"]};
const ALL_JOBS=Object.keys(JOB_ROLE);
const ROLES=["MT","ST","H1","H2","D1","D2","D3","D4"];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pid=p=>p.category+"|"+p.dutyName;
const dutyKey=s=>String(s??"").normalize("NFKC").trim().replace(/\s+/gu,"").toLocaleLowerCase("en");
const dutyNames=p=>[p.dutyName,...(p.aliases||[])];
function exactDuty(all,category,name){
 const matches=all.filter(p=>p.category===category&&dutyNames(p).includes(name.trim()));
 if(matches.length)return matches.length===1?matches[0]:null;
 const normalized=all.filter(p=>p.category===category&&dutyNames(p).some(n=>dutyKey(n)===dutyKey(name)));
 return normalized.length===1?normalized[0]:null;
}
function dutySimilarity(a,b){
 a=[...dutyKey(a)];b=[...dutyKey(b)];
 if(Math.min(a.length,b.length)<2)return 0;
 const dp=Array(b.length+1).fill(0);
 for(const c of a){let prev=0;for(let j=1;j<=b.length;j++){const old=dp[j];dp[j]=c===b[j-1]?prev+1:Math.max(dp[j],dp[j-1]);prev=old}}
 const l=dp[b.length];
 return l>=2?2*l/(a.length+b.length):0;
}
function similarDuties(all,category,name){
 const key=dutyKey(name);if(key.length<2)return [];
 return all.filter(p=>p.category===category).map(p=>({p,score:Math.max(...dutyNames(p).map(n=>dutySimilarity(n,name)))}))
  .filter(x=>x.score>=.55).sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.p);
}
const countDates=p=>new Set(p.runs.map(r=>r.date)).size;

function run(date,parts,notes,first){return{runId:"demo-"+date+"-"+parts.map(p=>p[0]).join("-"),date,participants:parts.map(p=>({playerId:"",displayName:p[0],job:p[1]})),notes:(notes||[]).map((n,i)=>({noteId:"demo-note-"+date+"-"+i,authorName:n[0],content:n[1],revision:1,editable:n[0]==="非典型小可愛"})),isFirstClear:!!first,imageCount:0}}
const SEED=[
{category:"滅本",dutyName:"滅暗雲",runs:[
 run("2026-12-28",[["非典型小可愛","戰士"],["五月二七","龍騎士"],["辛辣甜蟹","絕槍戰士"]],[["非典型小可愛","換戰士打，意外順"]]),
 run("2026-12-19",[["非典型小可愛","騎士"],["悠弦","占星術師"],["五月二七","龍騎士"]],[["悠弦","三個人就過了"]]),
 run("2026-12-10",[["非典型小可愛","騎士"],["莉莉璐","學者"],["心黎","赤魔道士"],["熾堯","舞者"]]),
 run("2026-11-30",[["非典型小可愛","騎士"],["擎墨","召喚士"],["龜龜","占星術師"],["霈霈","武僧"]]),
 run("2026-11-22",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"],["莉莉璐","學者"]],[["莉莉璐","我有死一次啦，是被救回來的"]]),
 run("2026-11-15",[["非典型小可愛","戰士"],["心黎","赤魔道士"],["熾堯","舞者"],["Archii","武士"]],[["非典型小可愛","Archii 第一次來"]]),
 run("2026-11-08",[["非典型小可愛","騎士"],["五月二七","舞者"],["擎墨","召喚士"]]),
 run("2026-10-26",[["非典型小可愛","騎士"],["悠弦","占星術師"],["Jetan","舞者"]]),
 run("2026-10-12",[["非典型小可愛","騎士"],["莉莉璐","學者"],["辛辣甜蟹","絕槍戰士"]]),
 run("2026-10-03",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"]],[["五月二七","第一次過滅暗雲"]],true)
]},
{category:"零式",dutyName:"登天鬥技場 第四層",runs:[
 run("2026-12-21",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"],["莉莉璐","學者"],["心黎","赤魔道士"],["熾堯","舞者"],["擎墨","召喚士"],["辛辣甜蟹","絕槍戰士"]],[["非典型小可愛","今天全員到齊"],["莉莉璐","我有死一次啦"]]),
 run("2026-12-14",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"],["莉莉璐","學者"],["心黎","赤魔道士"],["熾堯","舞者"],["擎墨","召喚士"],["辛辣甜蟹","絕槍戰士"]],[["五月二七","這天我換了新武器"]]),
 run("2026-12-07",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"],["莉莉璐","學者"],["心黎","赤魔道士"],["熾堯","舞者"],["擎墨","召喚士"],["辛辣甜蟹","絕槍戰士"]],[["非典型小可愛","初通關，莉莉璐今天第一次沒死"]],true)
]},
{category:"極本",dutyName:"極佐拉加殲滅戰",runs:[
 run("2026-12-27",[["非典型小可愛","騎士"],["心黎","赤魔道士"],["熾堯","舞者"]],[["熾堯","三個人就過了"]]),
 run("2026-12-20",[["非典型小可愛","戰士"],["五月二七","龍騎士"],["悠弦","占星術師"],["心黎","繪靈法師"]]),
 run("2026-12-13",[["非典型小可愛","騎士"],["心黎","赤魔道士"],["擎墨","召喚士"]],[["心黎","第一次打極本"]],true)
]},
{category:"幻本",dutyName:"幻・白虎征魂戰",runs:[
 run("2026-12-15",[["非典型小可愛","騎士"],["擎墨","召喚士"],["五月二七","龍騎士"],["悠弦","占星術師"]],[["擎墨","幻本的節奏跟以前不一樣"]]),
 run("2026-12-01",[["非典型小可愛","騎士"],["五月二七","舞者"],["莉莉璐","學者"]],[],true)
]},
{category:"零式",dutyName:"登天鬥技場 第三層",runs:[
 run("2026-11-24",[["非典型小可愛","戰士"],["五月二七","龍騎士"],["悠弦","占星術師"],["莉莉璐","學者"],["心黎","赤魔道士"],["熾堯","舞者"],["擎墨","召喚士"],["辛辣甜蟹","絕槍戰士"]]),
 run("2026-11-17",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"],["莉莉璐","學者"],["心黎","赤魔道士"],["熾堯","舞者"],["擎墨","召喚士"],["辛辣甜蟹","絕槍戰士"]],[["非典型小可愛","第三層初通關"]],true)
]},
{category:"極本",dutyName:"極永恆女王殲滅戰",runs:[
 run("2026-11-09",[["非典型小可愛","騎士"],["悠弦","占星術師"],["心黎","赤魔道士"],["熾堯","舞者"]],[["悠弦","女王的舞步記起來了"]],true)
]},
{category:"幻本",dutyName:"幻・青龍征魂戰",runs:[
 run("2025-12-28",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["龜龜","占星術師"],["霈霈","武僧"]],[["非典型小可愛","去年年底打的，補記在手帳第一頁"]],true)
]},
{category:"滅本",dutyName:"滅妖星亂舞",runs:[
 run("2026-12-25",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"],["心黎","赤魔道士"]],[["心黎","聖誕節打滅本"]]),
 run("2026-12-18",[["非典型小可愛","戰士"],["熾堯","舞者"],["擎墨","召喚士"],["Jetan","舞者"]]),
 run("2026-12-11",[["五月二七","龍騎士"],["悠弦","占星術師"],["莉莉璐","學者"]],[["悠弦","哥哥大人不在，我們自己過了"]],true)
]},
{category:"滅本",dutyName:"滅暗黑之雲",runs:[
 run("2025-11-16",[["非典型小可愛","騎士"],["龜龜","占星術師"],["霈霈","武僧"],["Archii","武士"]],[["非典型小可愛","去年的紀錄，翻到覺得懷念"]],true)
]},
{category:"零式",dutyName:"登天鬥技場 第二層",runs:[
 run("2026-11-03",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"],["莉莉璐","學者"],["心黎","赤魔道士"],["熾堯","舞者"],["擎墨","召喚士"],["辛辣甜蟹","絕槍戰士"]],[["熾堯","第二層過了，往第三層"]],true),
 run("2026-11-10",[["非典型小可愛","戰士"],["五月二七","舞者"],["悠弦","占星術師"],["莉莉璐","學者"],["心黎","繪靈法師"],["熾堯","舞者"],["擎墨","召喚士"],["辛辣甜蟹","絕槍戰士"]])
]},
{category:"極本",dutyName:"極朱雀鎮魂戰",runs:[
 run("2025-10-05",[["非典型小可愛","騎士"],["心黎","赤魔道士"],["霈霈","武僧"]],[["霈霈","朱雀的歌很好聽"]],true),
 run("2026-01-04",[["非典型小可愛","騎士"],["五月二七","龍騎士"],["悠弦","占星術師"],["心黎","赤魔道士"]],[["非典型小可愛","新年第一打"]])
]},
{category:"幻本",dutyName:"幻・玄武征魂戰",runs:[
 run("2026-12-22",[["擎墨","召喚士"],["莉莉璐","學者"],["熾堯","舞者"]],[["擎墨","沒有坦克也過了"]],true)
]}

];const LS_DATA="urc-adv-demo-data-v1",LS_MARK="urc-adv-bookmark-v1";
let ctx=null,pages=[],demoMode=true,loadError="";
let filter={cat:"全部",person:"",q:""};
let curId="滅本|滅暗雲";
try{curId=localStorage.getItem(LS_MARK)||curId}catch{}
const mqMobile=matchMedia("(max-width:760px)");

const CAT_ORDER=["極本","幻本","零式","滅本"];
function normalizePages(raw){
 return (raw||[]).map(p=>({
  pageId:p.pageId||"",category:p.category,dutyName:p.dutyName,aliases:Array.isArray(p.aliases)?p.aliases.filter(n=>typeof n==="string"):[],
  runs:(p.runs||[]).map(r=>({
   runId:r.runId||"",date:String(r.date||"").slice(0,10),isFirstClear:!!r.isFirstClear,
   imageCount:Math.min(5,Math.max(0,Number(r.imageCount)||0)),
   participants:(r.participants||[]).map(x=>({playerId:x.playerId||"",displayName:x.displayName||x.name||"",job:x.job||"",role:x.role||"",jobs:Array.isArray(x.jobs)?x.jobs.filter(j=>typeof j==="string"&&ALL_JOBS.includes(j)):[]})),
   notes:(r.notes||[]).map(n=>({noteId:n.noteId||"",authorId:n.authorId||"",authorName:n.authorName||n.author||"",content:n.content||n.text||"",revision:n.revision??1,editable:!!n.editable,createdAt:n.createdAt||""}))
  })),
  notes:(p.notes||[]).map(n=>({noteId:n.noteId||"",authorId:n.authorId||"",authorName:n.authorName||n.author||"",content:n.content||n.text||"",revision:n.revision??1,editable:!!n.editable,createdAt:n.createdAt||""}))
 })).sort((a,b)=>{const ra=CAT_ORDER.indexOf(a.category),rb=CAT_ORDER.indexOf(b.category);return (ra<0?CAT_ORDER.length:ra)-(rb<0?CAT_ORDER.length:rb)});
}
async function loadData(){
 demoMode=true;loadError="";
 if(ctx?.cloudEnabled&&ctx?.cloud){
  try{
   const d=await ctx.cloud.capsuleCall('urcAdventureList',{playerId:ctx.active||''});
   pages=normalizePages(d.pages);demoMode=false;return;
  }catch(e){loadError=e.message||String(e);}
 }
 try{pages=normalizePages(JSON.parse(localStorage.getItem(LS_DATA))||structuredClone(SEED))}
 catch{pages=normalizePages(structuredClone(SEED))}
}
function saveDemo(){try{localStorage.setItem(LS_DATA,JSON.stringify(pages))}catch{}}
async function writeCall(data){
 if(demoMode)return null;
 return ctx.cloud.capsuleCall('urcAdventureWrite',{contract:'ADV-1',playerId:ctx.active||'',requestId:crypto.randomUUID(),...data});
}
function filtered(){return pages.filter(p=>{
 if(filter.cat!=="全部"&&p.category!==filter.cat)return false;
 if(filter.q&&!dutyNames(p).some(n=>dutyKey(n).includes(dutyKey(filter.q))))return false;
 if(filter.person&&!p.runs.some(r=>r.participants.some(x=>x.displayName.includes(filter.person))))return false;
 return true})}
function peopleOf(p){const m=new Map();
 for(const r of p.runs)for(const x of r.participants){
  if(!m.has(x.displayName))m.set(x.displayName,{name:x.displayName,jobs:new Set(),count:0});
  const e=m.get(x.displayName);for(const j of [...(x.jobs||[]),x.job])if(j)e.jobs.add(j);e.count++}
 return[...m.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,"zh-Hant"))}
function noteHTML(n){
 return `<div class="adv-note">「${esc(n.content)}」<span class="adv-by"> — ${esc(n.authorName)}</span>${n.editable?` <button type="button" class="adv-mini" data-note-edit="${esc(n.noteId)}">改</button><button type="button" class="adv-mini" data-note-del="${esc(n.noteId)}">刪</button>`:""}</div>`;
}
function pageHTML(p,side,fold){
 const runs=[...p.runs].sort((a,b)=>b.date.localeCompare(a.date));
 const people=peopleOf(p);
 const first=[...runs].reverse().find(r=>r.isFirstClear);
 const meta=`${p.category} · ${first?"初通關 "+first.date.replaceAll("-","."):"尚未標記初通關"} · ${people.length} 人來過`;
 return `<article class="adv-page ${side}">
 ${fold?`<button class="adv-fold ${fold}" data-fold="${fold}" aria-label="${fold==="prev"?"上一攤":"下一攤"}"></button>`:""}
 <div class="adv-page-head"><div><div class="adv-page-meta">${esc(meta)}</div><div class="adv-page-title">${esc(p.dutyName)}</div></div>
 <div class="adv-stamp"><span>通關</span><span>×${runs.length}</span></div></div>
 <div class="adv-scrollbox adv-peopleBox"><div class="adv-people">
 ${people.map(e=>`<div class="adv-person"><b>${esc(e.name)}</b><span class="adv-cnt">來 ${e.count} 次</span><div class="adv-jobs">${[...e.jobs].map(j=>`<span class="adv-job ${JOB_ROLE[j]||"dps"}">${esc(j)}</span>`).join("")}</div></div>`).join("")||'<p class="adv-empty">還沒有紀錄。</p>'}
 </div></div>
 <div class="adv-scrollbox adv-runsBox">
 ${runs.map(r=>`<div class="adv-run"><span class="adv-date">${esc(r.date.slice(5).replace("-","/"))}</span>${r.participants.map(x=>esc(x.displayName)+"（"+esc(x.job)+"）").join("、")}${r.isFirstClear?'<span class="adv-first">初通關</span>':""}
 ${r.notes.map(noteHTML).join("")}
 ${r.imageCount?`<div class="adv-imgs">${Array.from({length:r.imageCount},(_,i)=>`<button type="button" class="adv-mini" data-adv-image="${esc(r.runId)}" data-index="${i}">截圖 ${i+1}</button>`).join("")}</div>`:""}
 <div><button type="button" class="adv-mini" data-note-add="${esc(p.pageId)}" data-run="${esc(r.runId)}" data-duty="${esc(pid(p))}">＋ 補一句</button></div></div>`).join("")||'<p class="adv-empty">還沒有場次紀錄。</p>'}
 ${(p.notes||[]).length?`<div class="adv-run">${p.notes.map(noteHTML).join("")}</div>`:""}
 </div></article>`;
}
function spreadStart(list){
 let idx=list.findIndex(p=>pid(p)===curId);
 if(idx<0)idx=0;
 return mqMobile.matches?idx:idx-(idx%2);
}
let root=null;
const $=s=>root.querySelector(s);
function renderPage(){
 if(runningTurn)runningTurn.finish();
 const list=filtered(),spreadEl=$("#adv-spread");
 if(!list.length){
  spreadEl.innerHTML='<article class="adv-page left" style="grid-column:1/-1"><div class="adv-empty">這一格索引裡還沒有紀錄。<br>打完一個本，回來寫第一筆吧。</div></article>';
  $("#adv-pageInfo").textContent="共 0 頁";
  for(const id of["#adv-prev","#adv-next","#adv-first","#adv-last"])$(id).disabled=true;
  $("#adv-thickL").style.width="0px";$("#adv-thickR").style.width="0px";return}
 const start=spreadStart(list),step=mqMobile.matches?1:2,shown=list.slice(start,start+step);
 try{localStorage.setItem(LS_MARK,curId)}catch{}
 if(mqMobile.matches){
  spreadEl.innerHTML=pageHTML(shown[0],"left",null)
   +(start>0?'<button class="adv-fold prev" data-fold="prev" aria-label="上一頁"></button>':"")
   +(start<list.length-1?'<button class="adv-fold next" data-fold="next" aria-label="下一頁"></button>':"");
  $("#adv-pageInfo").textContent=`第 ${start+1} 頁 / 共 ${list.length} 頁`;
 }else{
  const left=shown[0],right=shown[1];
  spreadEl.innerHTML=pageHTML(left,"left",start>0?"prev":null)
   +(right?pageHTML(right,"right",start+2<list.length?"next":null)
     :'<article class="adv-page right adv-blank"><div class="adv-blank-note">這一頁還空著<br><small>下一趟冒險，寫在這裡。</small></div></article>')
   +'<div class="adv-gutter" aria-hidden="true"></div>';
  $("#adv-pageInfo").textContent=right?`第 ${start+1}–${start+2} 頁 / 共 ${list.length} 頁`:`第 ${start+1} 頁 / 共 ${list.length} 頁`;
 }
 $("#adv-prev").disabled=start===0;$("#adv-first").disabled=start===0;
 $("#adv-next").disabled=start+step>=list.length;$("#adv-last").disabled=start+step>=list.length;
 const spreadIdx=Math.floor(start/step),spreadTotal=Math.ceil(list.length/step);
 const thickL=Math.min(spreadIdx,5)*3,thickR=Math.min(Math.max(0,spreadTotal-spreadIdx-1),5)*3;
 $("#adv-thickL").style.width=thickL+"px";
 $("#adv-thickR").style.width=thickR+"px";
 root.querySelectorAll("[data-fold]").forEach(b=>b.onclick=()=>flip(b.dataset.fold==="next"?1:-1));
 root.querySelectorAll(".adv-scrollbox").forEach(makeDraggable);
 bindNoteButtons();
}
let runningTurn=null;
const ADV_PAGE_TURN_MS=1000;
function readPageScrolls(article){return Array.from(article.querySelectorAll(".adv-scrollbox"),el=>el.scrollTop)}
function restorePageScrolls(article,tops){
 article.querySelectorAll(".adv-scrollbox").forEach((el,i)=>{el.scrollTop=tops[i]??0});
}
function prepareTexture(article,w,h){
 const clone=article.cloneNode(true);
 clone.querySelectorAll(".adv-fold").forEach(el=>el.remove());
 // cloneNode 不會複製 scrollTop；在原頁仍存在時保存真實位置，
 // 等翻頁紙面插入 DOM 後，再同步內容及捲軸滑塊。
 const scrollTops=readPageScrolls(article);
 clone.querySelectorAll(".adv-scrollbox").forEach(el=>{
  el.style.overflowY="scroll";el.style.overflowX="hidden";
 });
 clone.style.width=w+"px";clone.style.height=h+"px";
 clone.style.maxWidth="none";clone.style.position="absolute";clone.style.top="0";
 clone.style.margin="0";clone.style.pointerEvents="none";
 return {node:clone,scrollTops};
}
// B: a separate corner-led fold, using polygon clipping plus a curved ribbon around the crease.
// The fold advances diagonally from the lower outer corner. The spine remains anchored.
const DIAGONAL_BANDS=8;
function clipHalfPlane(poly,nx,ny,d,keepLess){
 const out=[];
 const evalPoint=p=>(nx*p.x+ny*p.y-d)*(keepLess?1:-1);
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],va=evalPoint(a),vb=evalPoint(b);
  const ina=va<=1e-7,inb=vb<=1e-7;
  if(ina)out.push(a);
  if(ina!==inb){
   const t=va/(va-vb);
   out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  }
 }
 return out;
}
function diagonalGeometry(t,w,h,sign){
 const p=t*t*(3-2*t);
 // A pronounced diagonal: the bottom outer corner turns a substantial distance before the top.
 const angle=Math.PI/3.9*Math.pow(1-p,.82);
 const nX=Math.cos(angle),nY=Math.sin(angle),nx=sign*nX,ny=nY;
 const d=nX*w*(1-p)+nY*h-(sign===-1?nX*w:0);
 const radius=Math.min(w*.105,h*.075)*Math.sin(Math.PI*p);
 const rect=[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];
 function piece(lo,hi,k,j,back,shade){
  let poly=rect;
  if(Number.isFinite(lo))poly=clipHalfPlane(poly,nx,ny,d+lo,false);
  if(Number.isFinite(hi))poly=clipHalfPlane(poly,nx,ny,d+hi,true);
  // Map the clipped source band through the curved surface; flipped material uses reverse texture.
  const a=1+(k-1)*nx*nx,b=(k-1)*ny*nx,c=(k-1)*nx*ny,e=1+(k-1)*ny*ny;
  const translation=(1-k)*d+j;
  const tx=translation*nx,ty=translation*ny;
  return {back,shade,poly:back?poly.map(q=>({x:w-q.x,y:q.y})):poly,
   matrix:back?[-a,-b,c,e,tx+a*w,ty+b*w]:[a,b,c,e,tx,ty]};
 }
 const front=piece(-Infinity,-radius,1,0,false,0);
 const back=piece(radius,Infinity,-1,0,true,0);
 const bands=[];
 if(radius>1e-4){
  const project=q=>-radius+2*radius/Math.PI*Math.sin(Math.PI*(q+radius)/(2*radius));
  for(let i=0;i<DIAGONAL_BANDS;i++){
   const lo=-radius+2*radius*i/DIAGONAL_BANDS,hi=-radius+2*radius*(i+1)/DIAGONAL_BANDS;
   const k=(project(hi)-project(lo))/(hi-lo),j=project(lo)-k*lo;
   const light=.06+.28*Math.sin(Math.PI*(i+.5)/DIAGONAL_BANDS);
   bands.push(piece(lo,hi,k,j,k<0,light));
  }
 }
 return {front,back,bands,angle,d,nx,ny,radius};
}
function buildDiagonalSheet(spread,frontTexture,newLeaf,w,h,sign,mobile){
 const wrapper=document.createElement("div");wrapper.className="adv-diagonal-curl-layer"+(mobile?" mobile":"");wrapper.setAttribute("aria-hidden","true");wrapper.inert=true;
 const backTexture=prepareTexture(newLeaf,w,h),paperScrolls=[],settleShadows=[];
 const left=mobile?0:sign===1?spread.getBoundingClientRect().width/2:0;
 function layer(texture,kind){
  const wrap=document.createElement("div");wrap.className="adv-diagonal-paper "+kind;
  wrap.style.cssText="left:"+left+"px;top:0;width:"+w+"px;height:"+h+"px";
  const art=texture.node.cloneNode(true);art.style.left="0";
  paperScrolls.push({art,scrollTops:texture.scrollTops});
  const shade=document.createElement("div");shade.className="adv-diagonal-crease-shade";
  wrap.append(art,shade);
  if(!mobile&&texture===backTexture){
   const settle=document.createElement("div");
   settle.className="adv-diagonal-settle-shadow "+(sign===1?"spine-right":"spine-left");
   wrap.append(settle);settleShadows.push(settle);
  }
  wrapper.append(wrap);return {wrap,shade};
 }
 const flat=layer(frontTexture,"front");
 const folded=layer(backTexture,"back");
 const bands=Array.from({length:DIAGONAL_BANDS},(_,i)=>layer(i<DIAGONAL_BANDS/2?frontTexture:backTexture,"bend"));
 const clip=(el,model)=>{
  if(!model||model.poly.length<3){el.wrap.style.visibility="hidden";return;}
  const shape=model.poly.map(p=>p.x.toFixed(2)+"px "+p.y.toFixed(2)+"px").join(",");
  el.wrap.style.visibility="visible";
  el.wrap.style.clipPath="polygon("+shape+")";
  el.wrap.style.transform="matrix("+model.matrix.map(n=>n.toFixed(8)).join(",")+")";
  el.shade.style.opacity=String(model.shade);
 };
 function paint(t){
  const g=diagonalGeometry(t,w,h,sign);
  clip(flat,g.front);clip(folded,g.back);
  bands.forEach((el,i)=>clip(el,g.bands[i]));
  // As the back face settles, its spine shading forms gradually instead of
  // popping in when the temporary paper is removed. Total turn remains 1000ms.
  const u=Math.max(0,Math.min(1,(t-.65)/.31)),settle=u*u*(3-2*u);
  settleShadows.forEach(el=>el.style.opacity=String(settle));
  // Delicate paper shadow on the turned flap; no effect on the static book.
  folded.wrap.style.filter="drop-shadow(0 5px 5px rgba(61,34,14,"+(.22*Math.sin(Math.PI*t)).toFixed(3)+"))";
 }
 spread.append(wrapper);
 for(const {art,scrollTops} of paperScrolls)restorePageScrolls(art,scrollTops);
 return {wrapper,paint};
}

function goSpread(start){
 const list=filtered();if(!list.length)return;
 const mobile=mqMobile.matches;
 const lastStart=list.length-1-(mobile?0:(list.length-1)%2);
 const s=Math.max(0,Math.min(start,lastStart)),prev=spreadStart(list);
 if(s===prev)return;
 // A new navigation request settles the previous turn before opening the next page.
 if(runningTurn)runningTurn.finish();
 if(matchMedia("(prefers-reduced-motion: reduce)").matches){curId=pid(list[s]);renderPage();return}
 const sign=s>prev?1:-1,spread=$("#adv-spread");
 const oldPage=spread.querySelector(mobile||sign===-1?".adv-page.left":".adv-page.right");
 const oldStationary=mobile?null:spread.querySelector(sign===1?".adv-page.left":".adv-page.right");
 if(!oldPage){curId=pid(list[s]);renderPage();return}
 const w=oldPage.getBoundingClientRect().width,h=oldPage.getBoundingClientRect().height;
 if(w<10||h<10){curId=pid(list[s]);renderPage();return}
 const oldTexture=prepareTexture(oldPage,w,h);
 const stationaryScrolls=oldStationary?readPageScrolls(oldStationary):[];
 curId=pid(list[s]);renderPage();
 const newStationary=mobile?null:spread.querySelector(sign===1?".adv-page.left":".adv-page.right");
 const backPage=mobile?spread.querySelector(".adv-page.left"):newStationary;
 if(!backPage)return;
 const shadow=document.createElement("div");shadow.className="adv-curl-ground";shadow.setAttribute("aria-hidden","true");
 let sheet=null,finished=false,frame=0;
 const oldHeight=spread.style.height;
 function finish(){
  if(finished)return;finished=true;
  if(frame)cancelAnimationFrame(frame);
  sheet?.wrapper.remove();shadow.remove();
  if(oldStationary?.isConnected&&newStationary)oldStationary.replaceWith(newStationary);
  spread.style.height=oldHeight;spread.removeAttribute("aria-busy");
  if(runningTurn?.finish===finish)runningTurn=null;
 }
 try{
  spread.style.height=h+"px";spread.setAttribute("aria-busy","true");
  spread.append(shadow);
  sheet=buildDiagonalSheet(spread,oldTexture,backPage,w,h,sign,mobile);
  if(oldStationary&&newStationary){
   newStationary.replaceWith(oldStationary);
   restorePageScrolls(oldStationary,stationaryScrolls);
  }
  runningTurn={finish};
  function paint(t){
   sheet.paint(t);
   shadow.style.opacity=String(Math.sin(Math.PI*t)*.16);
   shadow.style.background="radial-gradient(ellipse at "+(sign===1?"60%":"40%")+" 72%,#482e1466,transparent 65%)";
  }
  paint(0);
  let first=null;
  function tick(now){
   if(finished)return;
   if(!spread.isConnected){finish();return}
   if(first===null)first=now;
   const t=Math.min(1,Math.max(0,(now-first)/ADV_PAGE_TURN_MS));
   if(t>=1){finish();return}
   try{paint(t);frame=requestAnimationFrame(tick)}catch(e){finish();console.warn("冒險手帳翻頁動畫未完成",e)}
  }
  frame=requestAnimationFrame(tick);
 }catch(e){finish();console.warn("冒險手帳翻頁動畫未完成",e)}
}

function flip(dir){const list=filtered();if(!list.length)return;goSpread(spreadStart(list)+dir*(mqMobile.matches?1:2))}
function resetToFirst(){const list=filtered();if(list.length)curId=pid(list[0]);renderPage()}
function makeDraggable(el){
 let down=false,startY=0,startTop=0;
 el.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.target.closest("button")||e.offsetX>el.clientWidth)return;down=true;startY=e.clientY;startTop=el.scrollTop;el.setPointerCapture(e.pointerId)});
 el.addEventListener("pointermove",e=>{if(down)el.scrollTop=startTop-(e.clientY-startY)});
 const end=()=>down=false;el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);
}
function toast(msg){
 let t=document.querySelector(".adv-toast");
 if(!t){t=document.createElement("div");t.className="adv-toast";document.body.appendChild(t)}
 t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3200);
}
function findNote(noteId){
 for(const p of pages){for(const r of p.runs){const n=r.notes.find(x=>x.noteId===noteId);if(n)return{p,r,n}}
  const n=(p.notes||[]).find(x=>x.noteId===noteId);if(n)return{p,r:null,n}}
 return null;
}
function bindNoteButtons(){
 root.querySelectorAll("[data-note-add]").forEach(b=>b.onclick=async()=>{
  const text=prompt("補一句話（自動署名）");if(!text?.trim())return;
  try{
   if(demoMode){
    const p=pages.find(x=>pid(x)===b.dataset.duty),r=p?.runs.find(x=>x.runId===b.dataset.run);
    r?.notes.push({noteId:"demo-note-"+Date.now(),authorName:ctx?.meName||"非典型小可愛",content:text.trim(),revision:1,editable:true});
    saveDemo();renderPage();
   }else{
    await writeCall({action:'addNote',pageId:b.dataset.noteAdd,runId:b.dataset.run||null,content:text.trim()});
    await loadData();renderAll();
   }
   toast("已補進手帳");
  }catch(e){toast("未完成："+e.message)}
 });
 root.querySelectorAll("[data-note-edit]").forEach(b=>b.onclick=async()=>{
  const f=findNote(b.dataset.noteEdit);if(!f)return;
  const text=prompt("修改心得",f.n.content);if(text==null||!text.trim())return;
  try{
   if(demoMode){f.n.content=text.trim();f.n.revision++;saveDemo();renderPage()}
   else{await writeCall({action:'editNote',noteId:f.n.noteId,content:text.trim(),revision:f.n.revision});await loadData();renderAll()}
   toast("已修改");
  }catch(e){toast("未完成："+e.message+"（可能已被修改，請重新整理）")}
 });
 root.querySelectorAll("[data-note-del]").forEach(b=>b.onclick=async()=>{
  const f=findNote(b.dataset.noteDel);if(!f||!confirm("確定刪除這句心得？"))return;
  try{
   if(demoMode){
    if(f.r)f.r.notes=f.r.notes.filter(x=>x!==f.n);else f.p.notes=f.p.notes.filter(x=>x!==f.n);
    saveDemo();renderPage();
   }else{await writeCall({action:'deleteNote',noteId:f.n.noteId,revision:f.n.revision});await loadData();renderAll()}
   toast("已刪除");
  }catch(e){toast("未完成："+e.message)}
 });
 root.querySelectorAll("[data-adv-image]").forEach(b=>b.onclick=async()=>{
  if(demoMode){toast("示範模式沒有截圖");return}
  b.disabled=true;
  try{
   const d=await ctx.cloud.capsuleCall('urcAdventureImage',{runId:b.dataset.advImage,index:Number(b.dataset.index),playerId:ctx.active||''});
   const img=document.createElement("img");img.className="adv-img";img.alt="通關截圖";
   img.src='data:image/webp;base64,'+d.base64;b.replaceWith(img);
  }catch(e){toast("截圖讀取失敗："+e.message);b.disabled=false}
 });
}
function renderIndex(){
 const persons=[...new Set(pages.flatMap(p=>p.runs.flatMap(r=>r.participants.map(x=>x.displayName))))].sort((a,b)=>a.localeCompare(b,"zh-Hant"));
 $("#adv-personList").innerHTML=persons.map(n=>`<option value="${esc(n)}">`).join("");
 $("#adv-dutyList").innerHTML=pages.map(p=>`<option value="${esc(p.dutyName)}">${esc(p.category)}</option>`).join("");
 const banner=$("#adv-banner");
 if(demoMode){banner.hidden=false;banner.textContent="後端尚未連接，示範資料（寫入只存這台瀏覽器）"+(loadError?"":"");}
 else banner.hidden=true;
}
function renderAll(){renderIndex();renderPage()}
/* 寫一筆表單 */
function jobOptions(role,sel){
 const pref=ROLE_JOBS[role]||[],others=ALL_JOBS.filter(j=>!pref.includes(j));
 const opt=j=>`<option ${j===sel?"selected":""}>${j}</option>`;
 return `<option value="">職業</option><optgroup label="${role} 常用職業">${pref.map(opt).join("")}</optgroup><optgroup label="其他職業">${others.map(opt).join("")}</optgroup>`;
}
function adventureOcrRows(members){
 return members.map(m=>({displayName:m.name,job:jobName(m.job),role:m.role,roleGroup:m.roleGroup,iconPreview:m.iconPreview,
  uncertain:Array.isArray(m.uncertain)?m.uncertain:[]}));
}
function adventureOcrPrevious(participants){
 return participants.map(x=>({name:x.displayName,playerId:x.playerId||"",job:JOB_CODES[x.job]||x.job||"",role:x.role||""}));
}
function sortPartyRows(dlg){
 const party=dlg.querySelector("#adv-party");
 const rows=Array.from(party.querySelectorAll(".adv-prow"));
 const rank=row=>{const i=ROLES.indexOf(row.querySelector(".adv-p-role").value);return i<0?ROLES.length:i;};
 const filled=row=>Number(Boolean(row.querySelector(".adv-p-name").value.trim()||row.querySelector(".adv-p-job").value));
 const sorted=[...rows].sort((a,b)=>rank(a)-rank(b)||filled(b)-filled(a));
 // Move the complete original row, including its selected job, name and OCR evidence.
 if(sorted.some((row,i)=>row!==rows[i]))sorted.forEach(row=>party.appendChild(row));
}
function buildParty(dlg,prefill){
 const party=dlg.querySelector("#adv-party"),add=dlg.querySelector("#adv-add-player");
 const recognized=Array.isArray(prefill);
 const renderRow=(pre,role,isRecognized)=>{
  const job=jobName(pre.job);
  const uncertain=(pre.uncertain||[]).length>0;
  const nameInput=`<input class="adv-p-name" list="adv-playerList" aria-label="玩家 ID" placeholder="玩家 ID" value="${esc(pre.displayName||pre.name||"")}">`;
  const thumb=/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(pre.iconPreview||"")?pre.iconPreview:"";
  const groupName={tank:"坦克",heal:"補師",dps:"輸出"}[pre.roleGroup]||"定位待確認";
  return `<div class="adv-prow${uncertain?" adv-prow-uncertain":""}">
  ${thumb?`<div class="adv-id-field"><img class="adv-ocr-badge" src="${thumb}" alt="原圖職業徽章：${groupName}" title="${groupName}">${nameInput}</div>`:nameInput}
  <select class="adv-p-role" aria-label="職位">${isRecognized?'<option value="">職位</option>':""}${ROLES.map(r=>`<option ${r===role?"selected":""}>${r}</option>`).join("")}</select>
  <select class="adv-p-job" aria-label="職業">${jobOptions(role,job)}</select>
  ${uncertain?`<span class="adv-ocr-warning">${esc(pre.uncertain.join("；"))}</span>`:""}</div>` };
 const initial=recognized?prefill.map(pre=>renderRow(pre,ROLES.includes(pre.role)?pre.role:"",true)):ROLES.map(role=>renderRow({},role,false));
 party.innerHTML=initial.join("");
 const bindRows=()=>dlg.querySelectorAll(".adv-prow").forEach(row=>{
  const roleSel=row.querySelector(".adv-p-role");
  roleSel.onchange=e=>{const j=row.querySelector(".adv-p-job");j.innerHTML=jobOptions(e.target.value,j.value);sortPartyRows(dlg)}
 });
 bindRows();sortPartyRows(dlg);
 if(add){
  add.hidden=!recognized||initial.length>=ROLES.length;
  add.onclick=()=>{
   const rows=Array.from(party.querySelectorAll(".adv-prow"));
   if(rows.length>=ROLES.length)return;
   const assigned=new Set(rows.map(row=>row.querySelector(".adv-p-role").value));
   const role=ROLES.find(r=>!assigned.has(r))||ROLES[0];
   party.insertAdjacentHTML("beforeend",renderRow({},role,false));bindRows();sortPartyRows(dlg);
   add.hidden=rows.length+1>=ROLES.length;
  };
 }
}
async function compressPhoto(file){ // 比照膠囊 compressPhoto
 if(file.size>20*1024*1024)throw Error('原始照片每張最多20MB');
 const img=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  const ratio=Math.min(1,1920/Math.max(img.width,img.height));
  canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  let b;for(const q of[.85,.72,.58,.45,.32]){b=await new Promise(r=>canvas.toBlob(r,'image/webp',q));if(b?.type==='image/webp'&&b.size<=300000)break}
  if(!b||b.type!=='image/webp'||b.size>500000)throw Error('無法壓縮為500KB以下WebP，請換較小照片');
  return await new Promise((resolve,reject)=>{const rd=new FileReader();rd.onload=()=>resolve(String(rd.result).split(',')[1]);rd.onerror=reject;rd.readAsDataURL(b)});
 }finally{img.close()}
}
let dutyChoice="";
function wireDutyForm(dlg){
 const cat=dlg.querySelector("#adv-fCat"),input=dlg.querySelector("#adv-fDuty"),date=dlg.querySelector("#adv-fDate"),box=dlg.querySelector("#adv-duty-match");
 const signature=()=>cat.value+"|"+dutyKey(input.value);
 function refresh(){
  const all=pages.filter(p=>p.category===cat.value);
  dlg.querySelector("#adv-duty-options").innerHTML=all.flatMap(p=>dutyNames(p)).map(n=>'<option value="'+esc(n)+'"></option>').join("");
  const typed=input.value.trim(),exact=exactDuty(all,cat.value,typed),similar=similarDuties(all,cat.value,typed);
  box.hidden=!typed||(!exact&&!similar.length);box.innerHTML="";
  if(!typed)return;
  if(exact){
   const alias=typed!==exact.dutyName;
   const same=exact.runs.some(r=>r.date===date.value);
   box.innerHTML='<div class="adv-match-title">已找到既有副本 <strong>'+esc(exact.dutyName)+'</strong></div><div class="adv-form-sub">'+(alias?'名稱對應至 '+esc(exact.dutyName)+' · ':'')+(same?'當日已有紀錄，本次併入，不重複蓋章。':'寫入既有手帳頁面。')+'</div>';
   return;
  }
  if(!similar.length)return;
  if(dutyChoice===signature()){box.innerHTML='<div class="adv-match-title">已選擇建立新副本</div><div class="adv-form-sub">'+esc(typed)+'</div>';return;}
  box.innerHTML='<div class="adv-match-title">找到可能相同的副本</div>'+similar.map((p,i)=>'<div class="adv-match-row"><div><strong>'+esc(p.dutyName)+'</strong><div class="adv-form-sub">'+countDates(p)+' 次通關</div></div><button type="button" class="adv-match-btn" data-duty-pick="'+i+'">使用既有副本</button></div>').join("")+'<div class="adv-match-end"><button type="button" class="adv-match-btn" id="adv-duty-new">仍建立新副本</button></div>';
  box.querySelectorAll("[data-duty-pick]").forEach(b=>b.onclick=()=>{input.value=similar[Number(b.dataset.dutyPick)].dutyName;dutyChoice="";refresh()});
  box.querySelector("#adv-duty-new").onclick=()=>{dutyChoice=signature();refresh()};
 }
 cat.onchange=()=>{dutyChoice="";refresh()};input.oninput=()=>{dutyChoice="";refresh()};date.onchange=refresh;
 dlg._refreshDuty=()=>{dutyChoice="";refresh()};
 dlg._resolveDuty=()=>{
  const exact=exactDuty(pages,cat.value,input.value);
  if(exact)return exact.dutyName;
  if(similarDuties(pages,cat.value,input.value).length&&dutyChoice!==signature()){refresh();throw Error("請先選擇使用既有副本，或確認建立新副本。")}
  return input.value.trim();
 };
}

let resetWriteOcr=()=>{};
let writeDraft=null,writeSubmitted=false;
function openWrite(){
 let dlg=document.querySelector("#adv-write-dialog");
 if(!dlg){
  dlg=document.createElement("dialog");dlg.id="adv-write-dialog";dlg.className="adv-dialog";
  dlg.innerHTML=`<form id="adv-write-form"><div class="adv-form-body">
  <h2>寫一筆</h2>
  <p class="adv-form-sub" id="adv-write-sub"></p>
  <div class="adv-grid">
  <div class="adv-field"><label>分類 *</label><select id="adv-fCat"><option>極本</option><option>幻本</option><option>零式</option><option>滅本</option></select></div>
  <div class="adv-field"><label>日期 *</label><input type="date" id="adv-fDate" required></div>
  <div class="adv-field"><label>副本名 *（打字帶出已有副本，選了就是蓋章）</label><input id="adv-fDuty" list="adv-duty-options" placeholder="例如：滅暗雲" required></div>
  <div class="adv-field"><label>初通關</label><label class="adv-check"><input type="checkbox" id="adv-fFirst"> 這是初通關</label></div>
  </div>
  <datalist id="adv-duty-options"></datalist><div id="adv-duty-match" class="adv-match-box" hidden></div>
  <div class="adv-ocr-zone">貼上隊伍列表截圖，自動辨識在場的人與職業（辨識只在本機，截圖不上傳）
  <br><label class="adv-ocr-btn">選擇截圖辨識<input type="file" id="adv-ocr-file" accept="image/*" hidden></label><span class="adv-ocr-drop-hint"> 或將圖片拖拉至此區</span>
  <div id="adv-ocr-msg" class="adv-ocr-msg" role="status"></div>
  <div id="adv-ocr-preview" hidden>
  <button type="button" id="adv-ocr-zoom" class="adv-ocr-zoom" aria-pressed="false">放大原圖</button>
  <div id="adv-ocr-preview-scroll"><img id="adv-ocr-preview-img" alt="隊伍列表辨識原圖"></div>
  </div></div>
  <div class="adv-party" id="adv-party"></div>
  <button type="button" id="adv-add-player" class="adv-ocr-zoom" style="margin-top:8px" hidden>＋ 新增玩家</button>
  <datalist id="adv-playerList"></datalist>
  <div class="adv-field" style="margin-top:16px"><label>一句話（選填）</label><textarea id="adv-fNote" rows="2" placeholder="今天發生了什麼事？"></textarea></div>
  <div class="adv-upload">截圖上傳（比照時光膠囊：瀏覽器壓縮成 WebP、長邊 1920px、目標 300KB、上限 500KB、最多 5 張、不存原圖）<br>
  <input type="file" id="adv-fImages" accept="image/*" multiple> <span id="adv-img-msg"></span></div>
  <p id="adv-write-result" role="status"></p>
  <div class="adv-form-actions"><button type="button" id="adv-cancel">取消</button>
  <button type="submit" class="adv-submit">寫進手帳</button></div>
  </div></form>`;
  document.body.appendChild(dlg);
  wireDutyForm(dlg);
  dlg.querySelector("#adv-cancel").onclick=()=>dlg.close();
  dlg.querySelector("#adv-fImages").onchange=e=>{
   const n=e.target.files.length;
   dlg.querySelector("#adv-img-msg").textContent=n?`已選 ${Math.min(n,5)} 張，送出時壓縮上傳`:"";
   if(n>5)toast("最多 5 張，超過的會忽略")};
  const preview=dlg.querySelector("#adv-ocr-preview"),previewImg=dlg.querySelector("#adv-ocr-preview-img"),
   previewScroll=dlg.querySelector("#adv-ocr-preview-scroll"),zoomBtn=dlg.querySelector("#adv-ocr-zoom"),
   ocrFile=dlg.querySelector("#adv-ocr-file"),ocrMsg=dlg.querySelector("#adv-ocr-msg");
  let previewUrl="",ocrSeq=0;
  const setZoom=zoom=>{
   previewScroll.classList.toggle("adv-ocr-enlarged",zoom);
   zoomBtn.setAttribute("aria-pressed",String(zoom));zoomBtn.textContent=zoom?"縮回預覽":"放大原圖";
   previewScroll.scrollTop=0;previewScroll.scrollLeft=0;
  };
  const clearPreview=()=>{
   ++ocrSeq;
   previewImg.removeAttribute("src");
   if(previewUrl)URL.revokeObjectURL(previewUrl);
   previewUrl="";preview.hidden=true;setZoom(false);ocrFile.value="";ocrMsg.textContent="";
  };
  resetWriteOcr=clearPreview;
  zoomBtn.onclick=()=>setZoom(zoomBtn.getAttribute("aria-pressed")!=="true");
  dlg.addEventListener("close",()=>{if(!dlg.open)clearPreview()});
  dlg.addEventListener("close",()=>{
   if(writeSubmitted){writeDraft=null;writeSubmitted=false;return}
   writeDraft={cat:dlg.querySelector("#adv-fCat").value,date:dlg.querySelector("#adv-fDate").value,
    duty:dlg.querySelector("#adv-fDuty").value,note:dlg.querySelector("#adv-fNote").value,
    first:dlg.querySelector("#adv-fFirst").checked,
    party:[...dlg.querySelectorAll(".adv-prow")].map(row=>({displayName:row.querySelector(".adv-p-name").value,role:row.querySelector(".adv-p-role").value,job:row.querySelector(".adv-p-job").value}))};
  });
  const runOcr=async file=>{
   if(!file)return;
   clearPreview();
   const seq=ocrSeq;
   const current=()=>dlg.open&&seq===ocrSeq;
   previewUrl=URL.createObjectURL(file);previewImg.src=previewUrl;preview.hidden=false;
   ocrMsg.textContent="辨識中…";
   try{
    const {recognizePartyScreenshot}=await import('./party-ocr.js?v=v1201');
    const known=[];
    for(const p of ctx?.db?.players||[]){known.push({name:p.displayName,playerId:p.playerId});
     for(const a of p.aliases||[])known.push({name:typeof a==='string'?a:a.name,playerId:p.playerId})}
    for(const pg of pages)for(const r of pg.runs)for(const x of r.participants)
     if(!known.some(k=>k.name===x.displayName))known.push({name:x.displayName,playerId:x.playerId||""});
    const last=[...pages.flatMap(p=>p.runs)].sort((a,b)=>b.date.localeCompare(a.date))[0];
    const previous=adventureOcrPrevious(last?.participants||[]);
    const {members}=await recognizePartyScreenshot(file,{known,previous,requireNameEvidence:true,adventureBadges:true,onStatus:t=>{if(current())ocrMsg.textContent=t}});
    if(!current())return;
    buildParty(dlg,adventureOcrRows(members));
    const uncertain=members.filter(m=>m.uncertain?.length).length;
    ocrMsg.textContent=`已擷取 ${members.length} 列，辨識職業 ${members.filter(m=>m.job).length} 列${uncertain?`，其中 ${uncertain} 列需特別確認`:""}。職位為推定，請對照逐列徽章與原圖確認後再送出。`;
   }catch(e){if(current())ocrMsg.textContent="辨識失敗："+e.message+"（可對照原圖手動填寫）"}
  };
  const ocrZone=ocrFile.closest(".adv-ocr-zone");
  const fileDrag=e=>Array.from(e.dataTransfer?.types||[]).includes("Files");
  let dragDepth=0;
  ocrZone.addEventListener("dragenter",e=>{
   if(!fileDrag(e))return;
   e.preventDefault();e.stopPropagation();dragDepth++;ocrZone.classList.add("adv-ocr-dragover");
  });
  ocrZone.addEventListener("dragover",e=>{
   if(!fileDrag(e))return;
   e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="copy";ocrZone.classList.add("adv-ocr-dragover");
  });
  ocrZone.addEventListener("dragleave",e=>{
   if(!fileDrag(e))return;
   e.preventDefault();e.stopPropagation();if(--dragDepth<=0){dragDepth=0;ocrZone.classList.remove("adv-ocr-dragover");}
  });
  ocrZone.addEventListener("drop",e=>{
   e.preventDefault();e.stopPropagation();dragDepth=0;ocrZone.classList.remove("adv-ocr-dragover");
   const files=Array.from(e.dataTransfer?.files||[]);
   if(files.length!==1||!files[0].type.startsWith("image/")){ocrMsg.textContent="請拖拉一張圖片檔案進行辨識。";return;}
   runOcr(files[0]);
  });
  dlg.addEventListener("close",()=>{dragDepth=0;ocrZone.classList.remove("adv-ocr-dragover");});
  ocrFile.onchange=e=>runOcr(e.target.files[0]);
  dlg.addEventListener("paste",e=>{
   const f=[...(e.clipboardData?.files||[])].find(x=>x.type.startsWith("image/"));
   if(f){e.preventDefault();runOcr(f)}});
  dlg.querySelector("#adv-write-form").addEventListener("submit",async e=>{
   e.preventDefault();
   const category=dlg.querySelector("#adv-fCat").value,date=dlg.querySelector("#adv-fDate").value,
    rawDuty=dlg.querySelector("#adv-fDuty").value.trim(),note=dlg.querySelector("#adv-fNote").value.trim(),
    first=dlg.querySelector("#adv-fFirst").checked,result=dlg.querySelector("#adv-write-result");
   const rows=[...dlg.querySelectorAll(".adv-prow")].map(row=>({
    role:row.querySelector(".adv-p-role").value,
    displayName:row.querySelector(".adv-p-name").value.trim(),
    job:row.querySelector(".adv-p-job").value
   }));
   if(rows.some(x=>Boolean(x.displayName)!==Boolean(x.job))){result.textContent="請補齊已填寫玩家的 ID 與職業，或清除未參與的列";return}
   const parts=rows.filter(x=>x.displayName&&x.job);
   if(parts.some(x=>!ROLES.includes(x.role))){result.textContent="請選擇每位已填寫玩家的職位";return}
   if(!date||!rawDuty){result.textContent="日期與副本名必填";return}
   let duty;try{duty=dlg._resolveDuty()}catch(e){result.textContent=e.message;return}
   if(!parts.length){result.textContent="至少填一位在場的人與職業";return}
   const submitBtn=dlg.querySelector(".adv-submit");submitBtn.disabled=true;
   try{
    result.textContent="儲存中…";
    const files=[...dlg.querySelector("#adv-fImages").files].slice(0,5);
    const images=[];for(const f of files)images.push(await compressPhoto(f));
    if(demoMode){
     let p=pages.find(x=>x.category===category&&x.dutyName===duty),msg;
     if(!p){p={pageId:"",category,dutyName:duty,runs:[],notes:[]};pages.unshift(p);msg=`開了新的一頁：${category}・${duty}`}
     let r=p.runs.find(x=>x.date===date);
     if(r){if((r.imageCount||0)+images.length>5)throw Error("合併後每場最多五張照片");for(const x of parts){const ex=r.participants.find(y=>y.displayName===x.displayName);
       if(ex){ex.jobs=[...new Set([...(ex.jobs||[]),ex.job,x.job])];ex.job=x.job;ex.role=x.role}else r.participants.push({playerId:"",...x,jobs:[x.job]})}
      if(first)r.isFirstClear=true;r.imageCount=(r.imageCount||0)+images.length;
      msg=msg||"同一天已有紀錄：章不重複蓋，新的人已併入";
     }else{r={runId:"demo-"+Date.now(),date,participants:parts.map(x=>({playerId:"",...x})),notes:[],isFirstClear:first,imageCount:images.length};
      p.runs.push(r);msg=msg||`蓋章成功：${duty} 通關 ×${p.runs.length}`}
     if(note)r.notes.push({noteId:"demo-note-"+Date.now(),authorName:ctx?.meName||"非典型小可愛",content:note,revision:1,editable:true});
     saveDemo();curId=pid(p);filter={cat:"全部",person:"",q:""};syncFilterUI();renderAll();
     writeSubmitted=true;dlg.close();toast(msg+"（示範模式）");
    }else{
     const out=await writeCall({action:'createRun',category,dutyName:duty,date,isFirstClear:first,
      participants:parts,note:note||null,images});
     await loadData();curId=pages.find(p=>p.pageId===out?.pageId)?pid(pages.find(p=>p.pageId===out.pageId)):category+"|"+(out?.dutyName||duty);filter={cat:"全部",person:"",q:""};syncFilterUI();renderAll();
     writeSubmitted=true;dlg.close();toast(out?.merged?"同一天已有紀錄：章不重複蓋，新的人已併入":"蓋章成功");
    }
    document.querySelector(".adv-book-zone")?.scrollIntoView({behavior:"smooth"});
   }catch(err){result.textContent="未確認儲存："+err.message}
   finally{submitBtn.disabled=false}
  });
 }
 dlg.querySelector("#adv-write-sub").textContent="署名自動帶入："+(ctx?.meName||"（登入後自動署名）")+(demoMode?"（示範模式）":"");
 const names=[...new Set([...CORE,...pages.flatMap(p=>p.runs.flatMap(r=>r.participants.map(x=>x.displayName)))])];
 dlg.querySelector("#adv-playerList").innerHTML=names.map(n=>`<option value="${esc(n)}">`).join("");
 buildParty(dlg,writeDraft?.party?.length?writeDraft.party:null);
 dlg.querySelector("#adv-fCat").value=writeDraft?.cat||"極本";
 dlg.querySelector("#adv-fDate").value=writeDraft?.date||new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Taipei"});
 dlg.querySelector("#adv-fDuty").value=writeDraft?.duty||"";dlg.querySelector("#adv-fNote").value=writeDraft?.note||"";
 dlg.querySelector("#adv-fFirst").checked=Boolean(writeDraft?.first);dlg.querySelector("#adv-ocr-msg").textContent="";
 dlg.querySelector("#adv-img-msg").textContent="";dlg.querySelector("#adv-fImages").value="";
 dlg.querySelector("#adv-write-result").textContent="";
 resetWriteOcr();
 dlg._refreshDuty();
 dlg.showModal();
}let adventureAdmin=false;
async function adventureAdminCall(data){
 if(!adventureAdmin||demoMode)throw Error("僅限已登入的管理者操作");
 return ctx.cloud.capsuleCall('urcAdventureWrite',{contract:'ADV-1',requestId:crypto.randomUUID(),...data},true);
}
function openMerge(){
 if(!adventureAdmin||demoMode)return;
 let dlg=document.querySelector("#adv-merge-dialog");
 if(!dlg){
  dlg=document.createElement("dialog");dlg.id="adv-merge-dialog";dlg.className="adv-dialog";
  dlg.innerHTML='<div class="adv-form-body"><h2>合併副本</h2><p class="adv-form-sub">僅合併同分類副本。保留頁面的名稱將成為主要名稱。</p><div class="adv-field"><label for="adv-merge-cat">分類</label><select id="adv-merge-cat"><option>極本</option><option>幻本</option><option>零式</option><option selected>滅本</option></select></div><div class="adv-grid adv-merge-selects"><div class="adv-field"><label for="adv-merge-source">來源副本（合併後改為別名）</label><select id="adv-merge-source"></select></div><div class="adv-field"><label for="adv-merge-target">保留副本</label><select id="adv-merge-target"></select></div></div><div id="adv-merge-preview" class="adv-match-box" aria-live="polite"></div><label class="adv-merge-confirm"><input type="checkbox" id="adv-merge-check"> 我已確認這兩個名稱為同一個副本</label><p id="adv-merge-result" role="status"></p><div class="adv-form-actions"><button type="button" id="adv-merge-cancel">取消</button><button type="button" class="adv-submit" id="adv-merge-confirm" disabled>確認合併</button></div></div>';
  document.body.appendChild(dlg);
  const cat=dlg.querySelector("#adv-merge-cat"),src=dlg.querySelector("#adv-merge-source"),dest=dlg.querySelector("#adv-merge-target"),box=dlg.querySelector("#adv-merge-preview"),check=dlg.querySelector("#adv-merge-check"),confirmBtn=dlg.querySelector("#adv-merge-confirm"),result=dlg.querySelector("#adv-merge-result"),cancel=dlg.querySelector("#adv-merge-cancel");
  let sequence=0,plan=null,saving=false;
  const options=excluded=>'<option value="">請選擇副本</option>'+pages.filter(p=>p.pageId&&p.category===cat.value&&p.pageId!==excluded).map(p=>'<option value="'+esc(p.pageId)+'">'+esc(p.dutyName)+' · '+countDates(p)+' 次</option>').join("");
  function reset(){src.innerHTML=options();dest.innerHTML=options(src.value);render();}
  async function render(){
   const seq=++sequence;plan=null;check.checked=false;check.disabled=true;confirmBtn.disabled=true;result.textContent="";
   if(!src.value||!dest.value){box.innerHTML='<div class="adv-form-sub">請選擇來源副本及保留副本，以預覽合併結果。</div>';return;}
   box.innerHTML='<div class="adv-form-sub">正在讀取合併預覽…</div>';
   try{
    const preview=await adventureAdminCall({action:'adminMergePreview',sourcePageId:src.value,targetPageId:dest.value});
    if(seq!==sequence)return;
    plan=preview;
    box.innerHTML='<div class="adv-merge-route"><div><div class="adv-form-sub">來源副本</div><strong>'+esc(plan.sourceName)+'</strong><div class="adv-form-sub">通關 '+plan.sourceCount+' 次</div></div><span aria-hidden="true">→</span><div><div class="adv-form-sub">保留副本</div><strong>'+esc(plan.targetName)+'</strong><div class="adv-form-sub">通關 '+plan.targetCount+' 次</div></div></div><div class="adv-merge-total"><span>合併後通關次數</span><strong>'+plan.clearCount+' 次</strong></div><div class="adv-merge-details"><div>同日合併 <strong>'+plan.sameDates.length+' 天</strong>'+(plan.sameDates.length?' · '+plan.sameDates.map(d=>esc(d.replaceAll("-","."))).join("、"):'')+'</div><div>保留心得 <strong>'+plan.notes+' 則</strong> · 保留圖片 <strong>'+plan.images+' 張</strong></div><div>新增／保留別名：<strong>'+plan.aliases.map(esc).join("、")+'</strong></div></div>'+(plan.overflow.length?'<div class="adv-banner">無法合併：'+plan.overflow.map(esc).join("、")+' 的圖片合計超過 5 張，請先處理，系統不會刪除圖片。</div>':'');
    check.disabled=Boolean(plan.overflow.length);
   }catch(e){if(seq===sequence)box.textContent=e.message;}
  }
  cat.onchange=reset;
  src.onchange=()=>{const old=dest.value;dest.innerHTML=options(src.value);if(old&&old!==src.value)dest.value=old;render()};
  dest.onchange=render;check.onchange=()=>{confirmBtn.disabled=check.disabled||!check.checked||!plan||saving};
  cancel.onclick=()=>{if(!saving){++sequence;dlg.close()}};
  dlg.addEventListener('cancel',e=>{if(saving)e.preventDefault();else ++sequence});
  confirmBtn.onclick=async()=>{
   if(!adventureAdmin||!plan||!check.checked||check.disabled||saving)return;
   const selected=plan;saving=true;confirmBtn.disabled=true;cat.disabled=src.disabled=dest.disabled=check.disabled=cancel.disabled=true;result.textContent="合併中…";
   try{
    const out=await adventureAdminCall({action:'adminMergePages',sourcePageId:selected.sourcePageId,targetPageId:selected.targetPageId,previewToken:selected.previewToken});
    await loadData();const merged=pages.find(p=>p.pageId===out.pageId);
    if(merged)curId=pid(merged);
    filter={cat:"全部",person:"",q:""};syncFilterUI();renderAll();dlg.close();
    if(demoMode){adventureAdmin=false;$("#adv-open-merge").hidden=true;toast("合併已完成，正式資料暫時讀取失敗，請重新整理。");}
    else toast("合併完成："+selected.targetName);
   }catch(e){await render();result.textContent="合併未確認："+e.message;}
   finally{saving=false;cat.disabled=src.disabled=dest.disabled=cancel.disabled=false;confirmBtn.disabled=true;}
  };
  dlg._reset=reset;
 }
 dlg._reset();dlg.showModal();
}

function syncFilterUI(){
 root.querySelectorAll(".adv-cat-btn").forEach(x=>x.setAttribute("aria-pressed",x.dataset.cat===filter.cat));
 $("#adv-search").value=filter.q;$("#adv-person").value=filter.person;
}
export async function mountAdventure(el,context){
 ctx=context;root=el;
 const goto=decodeURIComponent((location.hash.match(/page=([^&]+)/)||[])[1]||"");
 if(goto)curId=goto;
 el.innerHTML=`<div class="adv-wrap">
 <h1 class="adv-h1">冒險手帳</h1>
 <p class="adv-lede">放在紀念館的公用手帳，隨手紀錄冒險者的旅程。</p>
 <p class="adv-banner" id="adv-banner" hidden></p>
 <div class="adv-indexbar" id="adv-indexbar">
 ${["全部","極本","幻本","零式","滅本"].map(c=>`<button class="adv-cat-btn" data-cat="${c}" aria-pressed="${c==="全部"}">${c}</button>`).join("")}
 <input type="search" id="adv-person" list="adv-personList" placeholder="搜尋人物" aria-label="搜尋人物"><datalist id="adv-personList"></datalist>
 <input type="search" id="adv-search" placeholder="搜尋副本" aria-label="搜尋副本">
 <datalist id="adv-dutyList"></datalist>
 <button class="adv-write-btn" id="adv-open-write">＋ 寫一筆</button>
 <button class="adv-match-btn" id="adv-open-merge" hidden>合併副本</button>
 </div>
 <section class="adv-book-zone">
 <div class="adv-book"><div class="adv-thickness" id="adv-thickL"></div>
 <div class="adv-spread" id="adv-spread"><p class="adv-empty" style="grid-column:1/-1">正在翻開手帳…</p></div>
 <div class="adv-thickness" id="adv-thickR"></div></div>
 <div class="adv-flipbar">
 <div class="adv-flip-group"><button id="adv-first">第一頁</button><button id="adv-prev">‹ 上一頁</button></div>
 <span id="adv-pageInfo"></span>
 <div class="adv-flip-group"><button id="adv-next">下一頁 ›</button><button id="adv-last">最末頁</button></div>
 </div></section></div>`;
 root.querySelectorAll(".adv-cat-btn").forEach(b=>b.onclick=()=>{
  filter.cat=b.dataset.cat;syncFilterUI();resetToFirst()});
 $("#adv-person").oninput=e=>{filter.person=e.target.value.trim();resetToFirst()};
 $("#adv-search").oninput=e=>{filter.q=e.target.value.trim();resetToFirst()};
 $("#adv-prev").onclick=()=>flip(-1);$("#adv-next").onclick=()=>flip(1);
 $("#adv-first").onclick=()=>goSpread(0);$("#adv-last").onclick=()=>goSpread(Number.MAX_SAFE_INTEGER);
 $("#adv-open-write").onclick=openWrite;
 $("#adv-open-merge").onclick=openMerge;
 mqMobile.onchange=()=>{if(root?.isConnected)renderPage()};
 await loadData();renderAll();
 adventureAdmin=false;
 if(!demoMode&&ctx?.cloud?.adventureAdminAllowed){try{adventureAdmin=await ctx.cloud.adventureAdminAllowed();}catch{}}
 if(root===el&&root.isConnected)$("#adv-open-merge").hidden=!adventureAdmin;
}
/* 足跡留言（Steven 定案）：自己有寫呈現自己最新留言、不用署名；自己沒寫呈現別人最新留言、要有署名；都沒寫無心得行。 */
function trailNoteHTML(notes,player){
 const sorted=(notes||[]).map((n,i)=>({n,i})).filter(x=>x.n.content)
  .sort((a,b)=>String(b.n.createdAt||"").localeCompare(String(a.n.createdAt||""))||a.i-b.i)
  .map(x=>x.n);
 if(!sorted.length)return"";
 const isOwn=n=>(n.authorId&&player.playerId)?n.authorId===player.playerId
  :!!(n.authorName&&player.displayName&&n.authorName===player.displayName);
 const own=sorted.find(isOwn);
 if(own)return`<div class="adv-t-n">「${esc(own.content)}」</div>`;
 const other=sorted[0];
 return`<div class="adv-t-n">「${esc(other.content)}」${other.authorName?`<span class="adv-by"> — ${esc(other.authorName)}</span>`:""}</div>`;
}
/* 個人館足跡：正式資料依目前瀏覽的玩家 playerId 比對；示範資料僅在明確標示的示範模式依名稱比對。 */
export async function mountAdventureTrail(el,context,player){
 ctx=context;
 const cats=["全部",...CAT_ORDER];
 el.innerHTML=`<section class="adv-trail">
 <div class="adv-trail-head"><h2 class="adv-trail-title">ADVENTURE TRAIL · 冒險足跡</h2><div class="adv-trail-index" role="group" aria-label="足跡分類索引">${cats.map(c=>`<button type="button" class="adv-cat-btn" data-trail-cat="${c}" aria-pressed="${c==="全部"}">${c}</button>`).join("")}</div></div>
 <div class="adv-timeline-scroll" id="adv-timeline-scroll" tabindex="0" aria-label="冒險足跡列表，可捲動"><div class="adv-timeline" id="adv-timeline"><p class="muted">正在翻手帳…</p></div></div></section>`;
 await loadData();
 if(!el.isConnected)return;
 const items=[];
 for(const p of pages)for(const r of p.runs){
  const me=r.participants.find(x=>player.playerId&&x.playerId===player.playerId)
    ||(player.displayName?r.participants.find(x=>!x.playerId&&x.displayName===player.displayName):null);
  if(me)items.push({p,r,me});
 }
 items.sort((a,b)=>b.r.date.localeCompare(a.r.date));
 const tl=el.querySelector("#adv-timeline"),scroll=el.querySelector("#adv-timeline-scroll");
 tl.innerHTML=(demoMode?'<p class="adv-banner">後端尚未連接，示範資料</p>':"")
  +(items.length?items.map(it=>`<div class="adv-t-item" data-cat="${esc(it.p.category)}"><button class="adv-t-card" data-goto="${esc(pid(it.p))}">
  <span class="adv-t-d">${esc(it.r.date.replaceAll("-","."))} · ${esc(it.p.category)}${it.r.isFirstClear?" · 初通關":""}</span>
  <div class="adv-t-t">${esc(it.p.dutyName)} <span>· ${esc(it.me.job)} · 與 ${it.r.participants.length-1} 位夥伴</span></div>
  ${trailNoteHTML(it.r.notes,player)}
  </button></div>`).join("")+'<p class="muted adv-trail-empty" hidden>這個分類還沒有足跡。</p>':'<p class="muted">手帳裡還沒有你的紀錄。</p>');
 tl.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>{
  location.href="./?view=adventure#page="+encodeURIComponent(b.dataset.goto)});
 const btns=[...el.querySelectorAll("[data-trail-cat]")],rows=[...tl.querySelectorAll(".adv-t-item")],empty=tl.querySelector(".adv-trail-empty");
 const fit=()=>{
  if(!scroll.isConnected)return;
  const visible=rows.filter(it=>!it.hidden);
  if(visible.length<=8){scroll.style.height="auto";return}
  const eighth=visible[7];
  scroll.style.height=(eighth.offsetTop+eighth.offsetHeight+6)+"px";
 };
 const setFilter=cat=>{
  btns.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.trailCat===cat)));
  let shown=0;
  rows.forEach(it=>{it.hidden=!(cat==="全部"||it.dataset.cat===cat);if(!it.hidden)shown++});
  if(empty)empty.hidden=shown>0;
  scroll.scrollTop=0;fit();
 };
 btns.forEach(b=>b.onclick=()=>setFilter(b.dataset.trailCat));
 addEventListener("resize",fit);
 requestAnimationFrame(fit);
}
