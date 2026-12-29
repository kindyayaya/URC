// URC 冒險手帳（V1.1.2 前端）
// 資料層比照時光膠囊：cloud.capsuleCall('urcAdventureList' / 'urcAdventureWrite' / 'urcAdventureImage')
// 後端尚未連接（function 不存在或呼叫失敗）時優雅降級為示範資料並標示，
// GPT 接上後端後同一前端自動切正式資料，不需改程式。契約見 GPT交接說明.md。
import {JOB_NAMES,jobName} from './job-names.js?v=v112';
const JOB_CODES=Object.fromEntries(Object.entries(JOB_NAMES).map(([code,name])=>[name,code]));
const CORE=["非典型小可愛","五月二七","悠弦","莉莉璐","心黎","熾堯","擎墨"];
const JOB_ROLE={"騎士":"tank","戰士":"tank","暗黑騎士":"tank","絕槍戰士":"tank","白魔道士":"heal","占星術師":"heal","學者":"heal","賢者":"heal","武僧":"dps","龍騎士":"dps","忍者":"dps","武士":"dps","奪魂者":"dps","毒蛇劍士":"dps","吟遊詩人":"dps","機工士":"dps","舞者":"dps","黑魔道士":"dps","召喚士":"dps","赤魔道士":"dps","繪靈法師":"dps"};
const ROLE_JOBS={MT:["騎士","戰士","暗黑騎士","絕槍戰士"],ST:["騎士","戰士","暗黑騎士","絕槍戰士"],H1:["白魔道士","占星術師"],H2:["學者","賢者"],D1:["武僧","龍騎士","忍者","武士","奪魂者","毒蛇劍士"],D2:["武僧","龍騎士","忍者","武士","奪魂者","毒蛇劍士"],D3:["吟遊詩人","機工士","舞者"],D4:["黑魔道士","召喚士","赤魔道士","繪靈法師"]};
const ALL_JOBS=Object.keys(JOB_ROLE);
const ROLES=["MT","ST","H1","H2","D1","D2","D3","D4"];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pid=p=>p.category+"|"+p.dutyName;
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

function normalizePages(raw){
 return (raw||[]).map(p=>({
  pageId:p.pageId||"",category:p.category,dutyName:p.dutyName,
  runs:(p.runs||[]).map(r=>({
   runId:r.runId||"",date:String(r.date||"").slice(0,10),isFirstClear:!!r.isFirstClear,
   imageCount:Math.min(5,Math.max(0,Number(r.imageCount)||0)),
   participants:(r.participants||[]).map(x=>({playerId:x.playerId||"",displayName:x.displayName||x.name||"",job:x.job||"",role:x.role||"",jobs:Array.isArray(x.jobs)?x.jobs.filter(j=>typeof j==="string"&&ALL_JOBS.includes(j)):[]})),
   notes:(r.notes||[]).map(n=>({noteId:n.noteId||"",authorId:n.authorId||"",authorName:n.authorName||n.author||"",content:n.content||n.text||"",revision:n.revision??1,editable:!!n.editable,createdAt:n.createdAt||""}))
  })),
  notes:(p.notes||[]).map(n=>({noteId:n.noteId||"",authorId:n.authorId||"",authorName:n.authorName||n.author||"",content:n.content||n.text||"",revision:n.revision??1,editable:!!n.editable,createdAt:n.createdAt||""}))
 }));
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
 if(filter.q&&!p.dutyName.includes(filter.q))return false;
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
 const first=runs.find(r=>r.isFirstClear);
 const meta=`${p.category} · ${first?"初通關 "+first.date.replaceAll("-","."):"尚未標記初通關"} · ${people.length} 人來過`;
 return `<article class="adv-page ${side}">
 ${fold?`<button class="adv-fold ${fold}" data-fold="${fold}" aria-label="${fold==="prev"?"上一攤":"下一攤"}"></button>`:""}
 <div class="adv-page-head"><div><div class="adv-page-meta">${esc(meta)}</div><div class="adv-page-title">${esc(p.dutyName)}</div></div>
 <div class="adv-stamp"><span>通關</span><span>×${runs.length}</span></div></div>
 <div class="adv-sec-title">誰用什麼職業通關過<small>往下滑看全部（可拖曳）</small></div>
 <div class="adv-scrollbox adv-peopleBox"><div class="adv-people">
 ${people.map(e=>`<div class="adv-person"><b>${esc(e.name)}</b>${CORE.includes(e.name)?"":'<span class="adv-other">其他人</span>'}<span class="adv-cnt">來 ${e.count} 次</span><div class="adv-jobs">${[...e.jobs].map(j=>`<span class="adv-job ${JOB_ROLE[j]||"dps"}">${esc(j)}</span>`).join("")}</div></div>`).join("")||'<p class="adv-empty">還沒有紀錄。</p>'}
 </div></div>
 <div class="adv-sec-title">每一場紀錄<small>最新在上，往下滑（可拖曳）</small></div>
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
     :'<article class="adv-page right adv-blank"><div class="adv-blank-note">這一頁還空著<br><small>下一個副本，寫在這裡。</small></div></article>')
   +'<div class="adv-gutter" aria-hidden="true"></div>';
  $("#adv-pageInfo").textContent=right?`第 ${start+1}–${start+2} 頁 / 共 ${list.length} 頁`:`第 ${start+1} 頁 / 共 ${list.length} 頁`;
 }
 $("#adv-prev").disabled=start===0;$("#adv-first").disabled=start===0;
 $("#adv-next").disabled=start+step>=list.length;$("#adv-last").disabled=start+step>=list.length;
 const spreadIdx=Math.floor(start/step),spreadTotal=Math.ceil(list.length/step);
 $("#adv-thickL").style.width=(Math.min(spreadIdx,5)*3)+"px";
 $("#adv-thickR").style.width=(Math.min(Math.max(0,spreadTotal-spreadIdx-1),5)*3)+"px";
 root.querySelectorAll("[data-fold]").forEach(b=>b.onclick=()=>flip(b.dataset.fold==="next"?1:-1));
 root.querySelectorAll(".adv-scrollbox").forEach(makeDraggable);
 bindNoteButtons();
}
function goSpread(start){
 const list=filtered();if(!list.length)return;
 const lastStart=mqMobile.matches?list.length-1:list.length-1-((list.length-1)%2);
 const s=Math.max(0,Math.min(start,lastStart));
 const prev=spreadStart(list);
 if(s===prev)return;
 curId=pid(list[s]);renderPage();
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const forward=s>prev;
 const page=$(mqMobile.matches||forward?".adv-page.left":".adv-page.right");
 if(page?.animate)page.animate([
  {transformOrigin:forward?"right center":"left center",transform:`perspective(1200px) rotateY(${forward?-38:38}deg)`,filter:"brightness(.93)"},
  {transformOrigin:forward?"right center":"left center",transform:"perspective(1200px) rotateY(0deg)",filter:"brightness(1)"}
 ],{duration:300,easing:"ease-out"});
}
function flip(dir){const list=filtered();if(!list.length)return;goSpread(spreadStart(list)+dir*(mqMobile.matches?1:2))}
function resetToFirst(){const list=filtered();if(list.length)curId=pid(list[0]);renderPage()}
function makeDraggable(el){
 let down=false,startY=0,startTop=0;
 el.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.target.closest("button"))return;down=true;startY=e.clientY;startTop=el.scrollTop;el.setPointerCapture(e.pointerId)});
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
 return members.map(m=>({displayName:m.name,job:jobName(m.job),role:m.role,
  uncertain:Array.isArray(m.uncertain)?m.uncertain:[]}));
}
function adventureOcrPrevious(participants){
 return participants.map(x=>({name:x.displayName,playerId:x.playerId||"",job:JOB_CODES[x.job]||x.job||"",role:x.role||""}));
}
function buildParty(dlg,prefill){
 const assigned=new Set((prefill||[]).map(p=>p.role).filter(r=>ROLES.includes(r)));
 const free=ROLES.filter(r=>!assigned.has(r));
 dlg.querySelector("#adv-party").innerHTML=ROLES.map((defaultRole,i)=>{
  const pre=prefill?.[i]||{};
  const role=ROLES.includes(pre.role)?pre.role:(free.shift()||defaultRole);
  const job=jobName(pre.job);
  const uncertain=(pre.uncertain||[]).length>0;
  return `<div class="adv-prow${uncertain?" adv-prow-uncertain":""}">
  <input class="adv-p-name" list="adv-playerList" aria-label="玩家 ID" placeholder="玩家 ID" value="${esc(pre.displayName||pre.name||"")}">
  <select class="adv-p-role" aria-label="職位">${ROLES.map(r=>`<option ${r===role?"selected":""}>${r}</option>`).join("")}</select>
  <select class="adv-p-job" aria-label="職業">${jobOptions(role,job)}</select>
  ${uncertain?`<span class="adv-ocr-warning">${esc(pre.uncertain.join("；"))}</span>`:""}</div>`}).join("");
 dlg.querySelectorAll(".adv-prow").forEach(row=>{
  const roleSel=row.querySelector(".adv-p-role");
  roleSel.onchange=e=>{const j=row.querySelector(".adv-p-job");j.innerHTML=jobOptions(e.target.value,j.value)}});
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
let resetWriteOcr=()=>{};
function openWrite(){
 let dlg=document.querySelector("#adv-write-dialog");
 if(!dlg){
  dlg=document.createElement("dialog");dlg.id="adv-write-dialog";dlg.className="adv-dialog";
  dlg.innerHTML=`<form id="adv-write-form"><div class="adv-form-body">
  <h2>寫一筆</h2>
  <p class="adv-form-sub" id="adv-write-sub"></p>
  <div class="adv-grid">
  <div class="adv-field"><label>分類 *</label><select id="adv-fCat"><option>零式</option><option>滅本</option><option>極本</option><option>幻本</option></select></div>
  <div class="adv-field"><label>日期 *</label><input type="date" id="adv-fDate" required></div>
  <div class="adv-field"><label>副本名 *（打字帶出已有副本，選了就是蓋章）</label><input id="adv-fDuty" list="adv-dutyList" placeholder="例如：滅暗雲" required></div>
  <div class="adv-field"><label>初通關</label><label class="adv-check"><input type="checkbox" id="adv-fFirst"> 這是初通關</label></div>
  </div>
  <div class="adv-ocr-zone">貼上隊伍列表截圖，自動辨識在場的人與職業（辨識只在本機，截圖不上傳）
  <br><label class="adv-ocr-btn">選擇截圖辨識<input type="file" id="adv-ocr-file" accept="image/*" hidden></label>
  <div id="adv-ocr-msg" class="adv-ocr-msg" role="status"></div>
  <div id="adv-ocr-preview" hidden>
  <button type="button" id="adv-ocr-zoom" class="adv-ocr-zoom" aria-pressed="false">放大原圖</button>
  <div id="adv-ocr-preview-scroll"><img id="adv-ocr-preview-img" alt="隊伍列表辨識原圖"></div>
  </div></div>
  <div class="adv-party" id="adv-party"></div>
  <datalist id="adv-playerList"></datalist>
  <div class="adv-field" style="margin-top:16px"><label>一句話（選填）</label><textarea id="adv-fNote" rows="2" placeholder="今天發生了什麼事？"></textarea></div>
  <div class="adv-upload">截圖上傳（比照時光膠囊：瀏覽器壓縮成 WebP、長邊 1920px、目標 300KB、上限 500KB、最多 5 張、不存原圖）<br>
  <input type="file" id="adv-fImages" accept="image/*" multiple> <span id="adv-img-msg"></span></div>
  <p id="adv-write-result" role="status"></p>
  <div class="adv-form-actions"><button type="button" id="adv-cancel">取消</button>
  <button type="submit" class="adv-submit">寫進手帳</button></div>
  </div></form>`;
  document.body.appendChild(dlg);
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
  const runOcr=async file=>{
   if(!file)return;
   clearPreview();
   const seq=ocrSeq;
   const current=()=>dlg.open&&seq===ocrSeq;
   previewUrl=URL.createObjectURL(file);previewImg.src=previewUrl;preview.hidden=false;
   ocrMsg.textContent="辨識中…";
   try{
    const {recognizePartyScreenshot}=await import('./party-ocr.js?v=v112');
    const known=[];
    for(const p of ctx?.db?.players||[]){known.push({name:p.displayName,playerId:p.playerId});
     for(const a of p.aliases||[])known.push({name:typeof a==='string'?a:a.name,playerId:p.playerId})}
    for(const pg of pages)for(const r of pg.runs)for(const x of r.participants)
     if(!known.some(k=>k.name===x.displayName))known.push({name:x.displayName,playerId:x.playerId||""});
    const last=[...pages.flatMap(p=>p.runs)].sort((a,b)=>b.date.localeCompare(a.date))[0];
    const previous=adventureOcrPrevious(last?.participants||[]);
    const {members}=await recognizePartyScreenshot(file,{known,previous,requireNameEvidence:true,onStatus:t=>{if(current())ocrMsg.textContent=t}});
    if(!current())return;
    buildParty(dlg,adventureOcrRows(members));
    const uncertain=members.filter(m=>m.uncertain?.length).length;
    ocrMsg.textContent=`已帶入 ${members.length} 列${uncertain?`，其中 ${uncertain} 列需特別確認`:""}。職位為依職業與既有紀錄推定，請對照原圖確認後再送出。`;
   }catch(e){if(current())ocrMsg.textContent="辨識失敗："+e.message+"（可對照原圖手動填寫）"}
  };
  ocrFile.onchange=e=>runOcr(e.target.files[0]);
  dlg.addEventListener("paste",e=>{
   const f=[...(e.clipboardData?.files||[])].find(x=>x.type.startsWith("image/"));
   if(f){e.preventDefault();runOcr(f)}});
  dlg.querySelector("#adv-write-form").addEventListener("submit",async e=>{
   e.preventDefault();
   const category=dlg.querySelector("#adv-fCat").value,date=dlg.querySelector("#adv-fDate").value,
    duty=dlg.querySelector("#adv-fDuty").value.trim(),note=dlg.querySelector("#adv-fNote").value.trim(),
    first=dlg.querySelector("#adv-fFirst").checked,result=dlg.querySelector("#adv-write-result");
   const rows=[...dlg.querySelectorAll(".adv-prow")].map(row=>({
    role:row.querySelector(".adv-p-role").value,
    displayName:row.querySelector(".adv-p-name").value.trim(),
    job:row.querySelector(".adv-p-job").value
   }));
   if(rows.some(x=>Boolean(x.displayName)!==Boolean(x.job))){result.textContent="請補齊已填寫玩家的 ID 與職業，或清除未參與的列";return}
   const parts=rows.filter(x=>x.displayName&&x.job);
   if(!date||!duty){result.textContent="日期與副本名必填";return}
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
     if(r){for(const x of parts){const ex=r.participants.find(y=>y.displayName===x.displayName);
       if(ex){ex.jobs=[...new Set([...(ex.jobs||[]),ex.job,x.job])];ex.job=x.job;ex.role=x.role}else r.participants.push({playerId:"",...x,jobs:[x.job]})}
      if(first)r.isFirstClear=true;r.imageCount=Math.min(5,(r.imageCount||0)+images.length);
      msg=msg||"同一天已有紀錄：章不重複蓋，新的人已併入";
     }else{r={runId:"demo-"+Date.now(),date,participants:parts.map(x=>({playerId:"",...x})),notes:[],isFirstClear:first,imageCount:images.length};
      p.runs.push(r);msg=msg||`蓋章成功：${duty} 通關 ×${p.runs.length}`}
     if(note)r.notes.push({noteId:"demo-note-"+Date.now(),authorName:ctx?.meName||"非典型小可愛",content:note,revision:1,editable:true});
     saveDemo();curId=pid(p);filter={cat:"全部",person:"",q:""};syncFilterUI();renderAll();
     dlg.close();toast(msg+"（示範模式）");
    }else{
     const out=await writeCall({action:'createRun',category,dutyName:duty,date,isFirstClear:first,
      participants:parts,note:note||null,images});
     await loadData();curId=category+"|"+duty;filter={cat:"全部",person:"",q:""};syncFilterUI();renderAll();
     dlg.close();toast(out?.merged?"同一天已有紀錄：章不重複蓋，新的人已併入":"蓋章成功");
    }
    document.querySelector(".adv-book-zone")?.scrollIntoView({behavior:"smooth"});
   }catch(err){result.textContent="未確認儲存："+err.message}
   finally{submitBtn.disabled=false}
  });
 }
 dlg.querySelector("#adv-write-sub").textContent="署名自動帶入："+(ctx?.meName||"（登入後自動署名）")+(demoMode?"（示範模式）":"");
 const names=[...new Set([...CORE,...pages.flatMap(p=>p.runs.flatMap(r=>r.participants.map(x=>x.displayName)))])];
 dlg.querySelector("#adv-playerList").innerHTML=names.map(n=>`<option value="${esc(n)}">`).join("");
 buildParty(dlg,null);
 dlg.querySelector("#adv-fDate").value=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Taipei"});
 dlg.querySelector("#adv-fDuty").value="";dlg.querySelector("#adv-fNote").value="";
 dlg.querySelector("#adv-fFirst").checked=false;dlg.querySelector("#adv-ocr-msg").textContent="";
 dlg.querySelector("#adv-img-msg").textContent="";dlg.querySelector("#adv-fImages").value="";
 dlg.querySelector("#adv-write-result").textContent="";
 resetWriteOcr();
 dlg.showModal();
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
 <span class="eyebrow">ADVENTURE COLLECTION · 冒險典藏</span>
 <h1 class="adv-h1">冒險手帳</h1>
 <p class="adv-lede">放在紀念館的公用手帳，隨手紀錄冒險者的旅程。</p>
 <p class="adv-banner" id="adv-banner" hidden></p>
 <div class="adv-indexbar" id="adv-indexbar">
 ${["全部","零式","滅本","極本","幻本"].map(c=>`<button class="adv-cat-btn" data-cat="${c}" aria-pressed="${c==="全部"}">${c}</button>`).join("")}
 <input type="search" id="adv-person" list="adv-personList" placeholder="搜尋人物" aria-label="搜尋人物"><datalist id="adv-personList"></datalist>
 <input type="search" id="adv-search" placeholder="搜尋副本" aria-label="搜尋副本">
 <datalist id="adv-dutyList"></datalist>
 <button class="adv-write-btn" id="adv-open-write">＋ 寫一筆</button>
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
 mqMobile.onchange=()=>{if(root?.isConnected)renderPage()};
 await loadData();renderAll();
}
/* 個人館足跡：只呈現 Steven 自己（displayName 判斷，正式接資料後改 playerId 比對，見交接說明） */
export async function mountAdventureTrail(el,context,player){
 ctx=context;
 el.innerHTML=`<section class="adv-trail"><span class="eyebrow">ADVENTURE TRAIL · 冒險足跡</span>
 <h2>${esc(player.displayName)}的足跡</h2>
 <p class="adv-trail-sub">參與過的手帳紀錄，照時間排。點紙片跳到手帳那一頁。</p>
 <div class="adv-timeline" id="adv-timeline"><p class="muted">正在翻手帳…</p></div></section>`;
 await loadData();
 const items=[];
 for(const p of pages)for(const r of p.runs){
  const me=r.participants.find(x=>x.displayName==="非典型小可愛");
  if(me)items.push({p,r,me});
 }
 items.sort((a,b)=>b.r.date.localeCompare(a.r.date));
 const tl=el.querySelector("#adv-timeline");
 tl.innerHTML=(demoMode?'<p class="adv-banner">後端尚未連接，示範資料</p>':"")
  +(items.length?items.map(it=>`<div class="adv-t-item"><button class="adv-t-card" data-goto="${esc(pid(it.p))}">
  <span class="adv-t-d">${esc(it.r.date.replaceAll("-","."))} · ${esc(it.p.category)}${it.r.isFirstClear?" · 初通關":""}</span>
  <div class="adv-t-t">${esc(it.p.dutyName)} <span>· ${esc(it.me.job)} · 與 ${it.r.participants.length-1} 位夥伴</span></div>
  ${it.r.notes.length?`<div class="adv-t-n">「${esc(it.r.notes[0].content)}」</div>`:""}
  </button></div>`).join(""):'<p class="muted">手帳裡還沒有你的紀錄。</p>');
 tl.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>{
  location.href="./?view=adventure#page="+encodeURIComponent(b.dataset.goto)});
}
