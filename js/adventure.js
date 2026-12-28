// 冒險典藏（V1.1-demo 前端示範）：回憶牆與個人館冒險足跡共用同一份貼紙資料。
// 本版資料寫在前端、皆為示範資料，未接 Firestore；副本名加「示例」避免假裝真實紀錄。
const esc=v=>String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const ADV_CATS={
 '零式':{color:'#d98a4a',paper:'#f3ead8',ink:'#8a6a3a'},
 '極本':{color:'#5fb8a6',paper:'#e9f0ea',ink:'#3f7a6c'},
 '幻本':{color:'#9a7fd4',paper:'#eee9f5',ink:'#6a5a9a'},
 '滅本':{color:'#d45a6a',paper:'#f5e6e8',ink:'#9a4450'}
};
const M={
 steven:['非典型小可愛','騎士'],may:['五月二七','龍騎士'],yuxian:['悠弦','占星術師'],
 lili:['莉莉璐','學者'],xinli:['心黎','赤魔道士'],chiyao:['熾堯','舞者'],qingmo:['擎墨','召喚士']
};
const all=(...jobs)=>Object.values(M).map(([n,j],i)=>[n,jobs[i]||j]);
export const ADV_STICKERS=[
 {id:'adv-01',cat:'零式',name:'示例第四層',date:'2026-12-21',stamps:3,quote:'莉莉璐今天第一次沒死',members:[M.steven,M.may,M.yuxian,M.lili,M.xinli,M.chiyao,M.qingmo]},
 {id:'adv-02',cat:'極本',name:'極・示例討伐戰 佐拉加',date:'2026-12-19',stamps:7,quote:'三個人就過了',members:[M.steven,M.xinli,M.chiyao]},
 {id:'adv-03',cat:'幻本',name:'幻・示例討伐戰',date:'2026-12-15',stamps:2,quote:'',members:[M.qingmo,M.may,M.yuxian,['非典型小可愛','赤魔道士']]},
 {id:'adv-04',cat:'零式',name:'示例第三層',date:'2026-12-14',stamps:5,quote:'',members:all('戰士')},
 {id:'adv-05',cat:'極本',name:'極・示例討伐戰 A',date:'2026-12-10',stamps:12,quote:'刷到掉坐騎',members:[M.steven,M.qingmo]},
 {id:'adv-06',cat:'滅本',name:'滅・示例盟戰',date:'2026-12-08',stamps:1,quote:'野團比我們還穩',members:all()},
 {id:'adv-07',cat:'零式',name:'示例第二層',date:'2026-12-05',stamps:6,quote:'',members:all()},
 {id:'adv-08',cat:'極本',name:'極・示例討伐戰 B',date:'2026-12-01',stamps:4,quote:'',members:[['非典型小可愛','戰士'],M.xinli,M.chiyao,M.lili]},
 {id:'adv-09',cat:'零式',name:'示例第一層',date:'2026-11-28',stamps:8,quote:'本季開工',members:all()},
 {id:'adv-10',cat:'幻本',name:'幻・示例討伐戰 B',date:'2026-11-25',stamps:3,quote:'',members:[M.may,M.yuxian,['非典型小可愛','赤魔道士']]},
 {id:'adv-11',cat:'極本',name:'極・示例討伐戰 C',date:'2026-11-20',stamps:9,quote:'',members:[M.steven,M.may]},
 {id:'adv-12',cat:'零式',name:'上季示例第四層',date:'2026-11-15',stamps:10,quote:'壓線過關',members:all()},
 {id:'adv-13',cat:'極本',name:'極・示例討伐戰 D',date:'2026-11-10',stamps:15,quote:'',members:[M.steven,M.xinli]},
 {id:'adv-14',cat:'幻本',name:'幻・示例討伐戰 C',date:'2026-11-05',stamps:2,quote:'',members:[M.qingmo,M.chiyao,M.lili]},
 {id:'adv-15',cat:'零式',name:'上季示例第三層',date:'2026-10-30',stamps:7,quote:'',members:all()},
 {id:'adv-16',cat:'極本',name:'極・示例討伐戰 E',date:'2026-10-25',stamps:6,quote:'補師雙人組',members:[M.yuxian,M.lili,M.xinli]},
 {id:'adv-17',cat:'滅本',name:'滅・示例盟戰 B',date:'2026-10-20',stamps:2,quote:'',members:all()},
 {id:'adv-18',cat:'零式',name:'上季示例第二層',date:'2026-10-15',stamps:9,quote:'',members:all()},
 {id:'adv-19',cat:'極本',name:'極・示例討伐戰 F',date:'2026-10-10',stamps:11,quote:'',members:[M.steven,M.qingmo,M.may]},
 {id:'adv-20',cat:'零式',name:'上季示例第一層',date:'2026-10-05',stamps:12,quote:'回憶牆的第一張',members:all()}
];
const fmtDate=s=>String(s).replaceAll('-','.');
const rot=id=>{let n=0;for(const c of id)n+=c.charCodeAt(0);return ((n%41)-20)/10;};
function paper(s,inner){
 const c=ADV_CATS[s.cat];
 return `<article class="adv-paper" id="sticker-${esc(s.id)}" data-cat="${esc(s.cat)}" style="--adv-color:${c.color};--adv-paper:${c.paper};--adv-ink:${c.ink};transform:rotate(${rot(s.id)}deg)"><span class="adv-tape" aria-hidden="true"></span>${inner}<span class="adv-stamp" title="通關 ${s.stamps} 次" aria-label="通關 ${s.stamps} 次">×${s.stamps}</span></article>`;
}
function wallCard(s){
 return paper(s,`<div class="adv-paper-meta">${esc(s.cat)} · ${fmtDate(s.date)}</div><h3>${esc(s.name)}</h3><ul class="adv-members">${s.members.map(([n,j])=>`<li>${esc(n)} · ${esc(j)}</li>`).join('')}</ul>${s.quote?`<p class="adv-quote">「${esc(s.quote)}」</p>`:''}`);
}
const sconce=side=>`<svg class="adv-sconce adv-sconce-${side}" width="26" height="36" viewBox="0 0 26 36" fill="none" stroke="#c9a45c" stroke-width="1.2" aria-hidden="true"><path d="M13 2 L20 14 L16 27 L10 27 L6 14 Z"/><circle cx="13" cy="15" r="3"/><path d="M13 27 L13 33 M8 33 L18 33"/></svg>`;
const stationery=`<div class="adv-ledge"><p class="adv-ledge-note">牆下的小桌板</p><div class="adv-stationery" aria-hidden="true">
 <div class="adv-sticky-stack"><span></span><span></span><span class="adv-sticky-top">下一次<br>貼什麼好呢</span></div>
 <svg width="150" height="72" viewBox="0 0 150 72" fill="none" stroke="#c9a45c" stroke-width="1.4">
  <g transform="rotate(72 40 36)"><path d="M34 4 L46 4 L46 52 L40 68 L34 52 Z" fill="#1a2833"/><path d="M34 4 L46 4 L46 13 L34 13 Z" fill="#d45a6a"/><path d="M34 52 L46 52 L40 68 Z" fill="#f3ead8"/></g>
  <circle cx="98" cy="44" r="17" fill="#131e28"/><circle cx="98" cy="44" r="8"/><path d="M112 36 L140 28 L142 37 L114 45" fill="#e8d9a855"/>
  <circle cx="128" cy="58" r="4" fill="#d45a6a" stroke="none"/><circle cx="140" cy="52" r="4" fill="#5fb8a6" stroke="none"/>
 </svg></div></div>`;
export function adventureWall(){
 const people=[...new Set(ADV_STICKERS.flatMap(s=>s.members.map(m=>m[0])))];
 const years=[...new Set(ADV_STICKERS.map(s=>s.date.slice(0,4)))].sort().reverse();
 return `<div class="adv-hero"><span class="eyebrow">ADVENTURE COLLECTION</span><h1>冒險典藏 · 回憶牆</h1>
 <p class="tagline">貼多少算多少。</p>
 <p class="small muted">零式、極本、幻本、滅本的日常足跡，一個副本一張貼紙，重複通關在同一張上蓋章。沒有未通關、沒有完成率，牆上只有已經發生的事。</p>
 <p class="adv-demo-note">V1.1-demo 前端示範：以下貼紙為示範資料，尚未接正式資料。</p></div>
 <div class="adv-filters" role="group" aria-label="回憶牆篩選">
  <div class="adv-filter-cats">${['全部',...Object.keys(ADV_CATS)].map((c,i)=>`<button type="button" class="button adv-filter-btn${i?'':' is-active'}" data-adv-cat="${esc(c)}" aria-pressed="${i?'false':'true'}">${esc(c)}</button>`).join('')}</div>
  <label>人物<select id="adv-filter-person"><option value="">全部</option>${people.map(p=>`<option>${esc(p)}</option>`).join('')}</select></label>
  <label>年份<select id="adv-filter-year"><option value="">全部</option>${years.map(y=>`<option>${esc(y)}</option>`).join('')}</select></label>
  <label>搜尋副本<input id="adv-filter-search" type="search" placeholder="輸入副本名"></label>
 </div>
 <div class="adv-wall-frame">${sconce('left')}${sconce('right')}
  <div class="adv-wall-scroll" id="adv-wall-scroll" tabindex="0" aria-label="回憶牆貼紙，可捲動">
   <div class="adv-wall-grid" id="adv-wall-grid">${ADV_STICKERS.map(wallCard).join('')}</div>
   <p class="adv-empty" id="adv-wall-empty" hidden>這個篩選下還沒有貼紙。</p>
  </div>
  ${stationery}
 </div>
 <p class="small muted adv-wall-count" id="adv-wall-count" role="status"></p>`;
}
export function bindAdventureWall(){
 const grid=document.querySelector('#adv-wall-grid');if(!grid)return;
 const state={cat:'全部',person:'',year:'',q:''};
 const apply=()=>{
  let shown=0;
  for(const s of ADV_STICKERS){
   const el=grid.querySelector('#sticker-'+CSS.escape(s.id));if(!el)continue;
   const ok=(state.cat==='全部'||s.cat===state.cat)
    &&(!state.person||s.members.some(m=>m[0]===state.person))
    &&(!state.year||s.date.startsWith(state.year))
    &&(!state.q||s.name.includes(state.q));
   el.hidden=!ok;if(ok)shown++;
  }
  document.querySelector('#adv-wall-empty').hidden=shown>0;
  document.querySelector('#adv-wall-count').textContent=`牆上 ${ADV_STICKERS.length} 張貼紙，目前顯示 ${shown} 張。`;
 };
 document.querySelectorAll('[data-adv-cat]').forEach(b=>b.addEventListener('click',()=>{
  state.cat=b.dataset.advCat;
  document.querySelectorAll('[data-adv-cat]').forEach(x=>{const on=x===b;x.classList.toggle('is-active',on);x.setAttribute('aria-pressed',String(on));});
  apply();
 }));
 const person=document.querySelector('#adv-filter-person'),year=document.querySelector('#adv-filter-year'),search=document.querySelector('#adv-filter-search');
 person?.addEventListener('change',()=>{state.person=person.value;apply();});
 year?.addEventListener('change',()=>{state.year=year.value;apply();});
 search?.addEventListener('input',()=>{state.q=search.value.trim();apply();});
 apply();
 const hash=location.hash.replace('#sticker-','');
 if(hash&&ADV_STICKERS.some(s=>s.id===hash)){
  const el=grid.querySelector('#sticker-'+CSS.escape(hash));
  if(el){el.classList.add('adv-highlight');el.scrollIntoView({block:'center'});}
 }
}
export function adventureTrail(displayName){
 const mine=ADV_STICKERS.filter(s=>s.members.some(m=>m[0]===displayName));
 if(!mine.length)return '';
 const jobs=new Map(),mates=new Map();
 for(const s of mine){
  const me=s.members.find(m=>m[0]===displayName);
  jobs.set(me[1],(jobs.get(me[1])||0)+1);
  for(const [n] of s.members)if(n!==displayName)mates.set(n,(mates.get(n)||0)+1);
 }
 const jobChips=[...jobs.entries()].sort((a,b)=>b[1]-a[1]).map(([j,n])=>`<span class="adv-chip">${esc(j)} ×${n}</span>`).join('');
 const topMates=[...mates.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([n,c])=>`${esc(n)} ${c} 次`).join(' · ');
 const items=mine.map(s=>{
  const me=s.members.find(m=>m[0]===displayName);
  const others=s.members.filter(m=>m[0]!==displayName).map(m=>m[0]);
  const withText=others.length>=6?'全員到齊':others.join('、');
  return `<div class="adv-trail-item"><span class="adv-trail-dot" style="background:${ADV_CATS[s.cat].color}"></span><a class="adv-trail-link" href="./?view=adventure#sticker-${esc(s.id)}" aria-label="在回憶牆看 ${esc(s.name)}">${paper(s,`<span class="adv-paper-meta">${fmtDate(s.date)} · ${esc(s.cat)}</span> <strong>${esc(s.name)}</strong><div class="adv-trail-sub">你用${esc(me[1])} · 與${esc(withText)}</div>${s.quote?`<p class="adv-quote">「${esc(s.quote)}」</p>`:''}`)}</a></div>`;
 }).join('');
 return `<section class="section adv-trail-section"><div class="section-head"><h2><small>ADVENTURE TRAIL</small>冒險足跡</h2><span class="small muted">打過 ${mine.length} 個副本 · 從回憶牆映照（示範資料）</span></div>
 <div class="adv-trail-stats">${jobChips}${topMates?`<span class="adv-trail-mates">常一起：${topMates}</span>`:''}</div>
 <div class="adv-trail">${items}</div>
 <p class="small muted adv-trail-end">足跡的起點 · 點紙片跳回回憶牆原位</p></section>`;
}
