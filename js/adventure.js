// 冒險典藏（V1.1-demo2 前端示範）：回憶牆與個人館冒險足跡共用同一份貼紙資料。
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
// 示範版新增貼紙存 localStorage（只存這台瀏覽器，未接 Firestore）。
const ADV_STORE_KEY='urc-adv-stickers-v1';
const ADV_PEOPLE=Object.values(M).map(([n,j])=>[n,j]);
const ADV_JOBS=['騎士','戰士','暗黑騎士','絕槍戰士','白魔道士','占星術師','學者','賢者','武僧','龍騎士','忍者','武士','奪魂者','毒蛇劍士','吟遊詩人','機工士','舞者','黑魔道士','召喚士','赤魔道士','繪靈法師'];
function advLoadStore(){try{return JSON.parse(localStorage.getItem(ADV_STORE_KEY))||{added:[],overrides:{}};}catch{return{added:[],overrides:{}};}}
function advSaveStore(store){try{localStorage.setItem(ADV_STORE_KEY,JSON.stringify(store));}catch{}}
export function advStickers(){
 const store=advLoadStore();
 const base=ADV_STICKERS.map(s=>{const o=store.overrides[s.id];return o?{...s,stamps:o.stamps,members:o.members,quote:o.quote??s.quote}:s;});
 return [...store.added,...base].sort((a,b)=>b.date.localeCompare(a.date));
}
function advAddSticker(input){
 const store=advLoadStore();
 const all=[...store.added,...ADV_STICKERS.map(s=>{const o=store.overrides[s.id];return o?{...s,stamps:o.stamps,members:o.members,quote:o.quote??s.quote}:s;})];
 const found=all.find(s=>s.cat===input.cat&&s.name.trim()===input.name.trim());
 if(found){
  const members=found.members.map(m=>[...m]);
  for(const [n,j] of input.members){const ex=members.find(m=>m[0]===n);if(ex)ex[1]=j;else members.push([n,j]);}
  const merged={stamps:found.stamps+1,members,quote:input.quote||found.quote};
  if(found.id.startsWith('user-')){const t=store.added.find(s=>s.id===found.id);Object.assign(t,merged);}
  else store.overrides[found.id]=merged;
  advSaveStore(store);return{id:found.id,stamped:true,stamps:merged.stamps};
 }
 const sticker={id:'user-'+Date.now(),...input,stamps:1};
 store.added.unshift(sticker);advSaveStore(store);
 return{id:sticker.id,stamped:false,stamps:1};
}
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
const stationery=`<div class="adv-ledge"><div class="adv-desk-top" aria-hidden="true"></div><div class="adv-desk-edge" aria-hidden="true"></div><p class="adv-ledge-note">牆下的小桌板</p><div class="adv-stationery" aria-hidden="true">
 <div class="adv-sticky-stack"><span></span><span></span><span></span><span class="adv-sticky-top">下一次<br>貼什麼好呢</span></div>
 <svg class="adv-tools" width="330" height="128" viewBox="0 0 330 128" fill="none" stroke="#c9a45c" stroke-width="1.4">
  <!-- 鉛筆：斜放，橡皮擦、筆箍、筆身稜線、木紋尖、石墨 -->
  <g transform="rotate(24 105 78)">
   <rect x="18" y="68" width="16" height="20" rx="3" fill="#d98a9a"/>
   <rect x="34" y="68" width="9" height="20" fill="#c9a45c"/>
   <path d="M37 68v20M40 68v20" stroke="#8a6a3a"/>
   <path d="M43 68h104v20H43z" fill="#b5763a"/>
   <path d="M43 74.7h104M43 81.3h104" stroke="#8a5527"/>
   <path d="M147 68l34 10-34 10z" fill="#ecd9ae"/>
   <path d="M163 73.2l18 4.8-18 4.8z" fill="#3a3a3a" stroke="none"/>
   <path d="M147 68l16 5.2M147 88l16-5.2" stroke="#c9b183"/>
  </g>
  <!-- 膠帶卷：外圈、內圈、撕下的膠帶片 -->
  <circle cx="252" cy="76" r="40" fill="#e8d9a833"/>
  <circle cx="252" cy="76" r="40"/>
  <circle cx="252" cy="76" r="21" fill="#241517"/>
  <circle cx="252" cy="76" r="21"/>
  <path d="M252 36a40 40 0 0 1 34 20" stroke="#f3ead8" stroke-width="2"/>
  <!-- 圖釘：釘頭、高光、針 -->
  <g><circle cx="216" cy="112" r="9" fill="#d45a6a"/><circle cx="213" cy="109" r="3" fill="#f5c6cc" stroke="none"/><path d="M222 118l10 8" stroke="#d8d8d8"/></g>
  <g><circle cx="300" cy="114" r="9" fill="#5fb8a6"/><circle cx="297" cy="111" r="3" fill="#c8ece4" stroke="none"/><path d="M306 120l10 7" stroke="#d8d8d8"/></g>
  <g><circle cx="258" cy="120" r="7" fill="#d98a4a"/><circle cx="255.5" cy="117.5" r="2.4" fill="#f5ddc0" stroke="none"/><path d="M263 125l8 6" stroke="#d8d8d8"/></g>
 </svg></div></div>`;
export function adventureWall(){
 const stickers=advStickers();
 const people=[...new Set(stickers.flatMap(s=>s.members.map(m=>m[0])))];
 const years=[...new Set(stickers.map(s=>s.date.slice(0,4)))].sort().reverse();
 const today=new Date().toISOString().slice(0,10);
 return `<div class="adv-hero"><span class="eyebrow">ADVENTURE COLLECTION</span><h1>冒險典藏 · 回憶牆</h1>
 <p class="tagline">貼多少算多少。</p>
 <p class="small muted">零式、極本、幻本、滅本的日常足跡，一個副本一張貼紙，重複通關在同一張上蓋章。沒有未通關、沒有完成率，牆上只有已經發生的事。</p>
 <p class="adv-demo-note">V1.1-demo2 前端示範：貼紙為示範資料；新增的貼紙只存在這台瀏覽器，尚未接正式資料。</p></div>
 <div class="adv-filters" role="group" aria-label="回憶牆篩選">
  <div class="adv-filter-field"><span class="adv-filter-label">分類</span><div class="adv-filter-cats">${['全部',...Object.keys(ADV_CATS)].map((c,i)=>`<button type="button" class="button adv-filter-btn${i?'':' is-active'}" data-adv-cat="${esc(c)}" aria-pressed="${i?'false':'true'}">${esc(c)}</button>`).join('')}</div></div>
  <label class="adv-filter-field"><span class="adv-filter-label">人物</span><select id="adv-filter-person"><option value="">全部</option>${people.map(p=>`<option>${esc(p)}</option>`).join('')}</select></label>
  <label class="adv-filter-field"><span class="adv-filter-label">年份</span><select id="adv-filter-year"><option value="">全部</option>${years.map(y=>`<option>${esc(y)}</option>`).join('')}</select></label>
  <label class="adv-filter-field"><span class="adv-filter-label">搜尋副本</span><input id="adv-filter-search" type="search" placeholder="輸入副本名"></label>
  <div class="adv-filter-field"><span class="adv-filter-label" aria-hidden="true">&nbsp;</span><button type="button" class="button primary adv-add-btn" id="adv-add-toggle" aria-expanded="false">＋ 新增貼紙</button></div>
 </div>
 <form class="adv-add-panel" id="adv-add-form" hidden>
  <h2>新增貼紙</h2>
  <p class="small muted">通關了一個副本就貼一張；同分類同名的副本已在牆上時，會改成在那張上蓋章 +1 並補上在場的人。示範版只存在這台瀏覽器。</p>
  <div class="adv-add-grid">
   <label class="adv-filter-field"><span class="adv-filter-label">分類</span><select id="adv-add-cat">${Object.keys(ADV_CATS).map(c=>`<option>${esc(c)}</option>`).join('')}</select></label>
   <label class="adv-filter-field"><span class="adv-filter-label">副本名</span><input id="adv-add-name" required maxlength="60" placeholder="例如：極・示例討伐戰"></label>
   <label class="adv-filter-field"><span class="adv-filter-label">初通關日期</span><input id="adv-add-date" type="date" required value="${today}"></label>
   <label class="adv-filter-field"><span class="adv-filter-label">一句話（可留空）</span><input id="adv-add-quote" maxlength="60" placeholder="那天的一句話"></label>
  </div>
  <div class="adv-add-members">${ADV_PEOPLE.map(([n,j])=>`<label class="adv-add-member"><input type="checkbox" data-adv-member="${esc(n)}"><span class="adv-member-name">${esc(n)}</span><select data-adv-job="${esc(n)}" aria-label="${esc(n)} 的職業">${ADV_JOBS.map(x=>`<option${x===j?' selected':''}>${esc(x)}</option>`).join('')}</select></label>`).join('')}</div>
  <div class="adv-add-actions"><button type="submit" class="button primary">貼上牆</button><button type="button" class="button" id="adv-add-cancel">取消</button><p class="adv-add-msg" id="adv-add-msg" role="status"></p></div>
 </form>
 <div class="adv-wall-frame">${sconce('left')}${sconce('right')}
  <div class="adv-wall-scroll" id="adv-wall-scroll" tabindex="0" aria-label="回憶牆貼紙，可捲動">
   <div class="adv-wall-grid" id="adv-wall-grid">${stickers.map(wallCard).join('')}</div>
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
  const stickers=advStickers();let shown=0;
  for(const s of stickers){
   const el=grid.querySelector('#sticker-'+CSS.escape(s.id));if(!el)continue;
   const ok=(state.cat==='全部'||s.cat===state.cat)
    &&(!state.person||s.members.some(m=>m[0]===state.person))
    &&(!state.year||s.date.startsWith(state.year))
    &&(!state.q||s.name.includes(state.q));
   el.hidden=!ok;if(ok)shown++;
  }
  document.querySelector('#adv-wall-empty').hidden=shown>0;
  document.querySelector('#adv-wall-count').textContent=`牆上 ${stickers.length} 張貼紙，目前顯示 ${shown} 張。`;
 };
 const rebuild=(highlightId)=>{
  const stickers=advStickers();
  grid.innerHTML=stickers.map(wallCard).join('');
  const person=document.querySelector('#adv-filter-person'),year=document.querySelector('#adv-filter-year');
  if(person){const v=person.value;person.innerHTML='<option value="">全部</option>'+[...new Set(stickers.flatMap(s=>s.members.map(m=>m[0])))].map(p=>`<option>${esc(p)}</option>`).join('');person.value=v;}
  if(year){const v=year.value;year.innerHTML='<option value="">全部</option>'+[...new Set(stickers.map(s=>s.date.slice(0,4)))].sort().reverse().map(y=>`<option>${esc(y)}</option>`).join('');year.value=v;}
  apply();
  if(highlightId){const el=grid.querySelector('#sticker-'+CSS.escape(highlightId));if(el){el.classList.add('adv-highlight');el.scrollIntoView({block:'center'});}}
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
 const form=document.querySelector('#adv-add-form'),toggle=document.querySelector('#adv-add-toggle');
 toggle?.addEventListener('click',()=>{const open=form.hidden;form.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(open)document.querySelector('#adv-add-name')?.focus();});
 document.querySelector('#adv-add-cancel')?.addEventListener('click',()=>{form.hidden=true;toggle?.setAttribute('aria-expanded','false');});
 form?.addEventListener('submit',e=>{
  e.preventDefault();
  const msg=document.querySelector('#adv-add-msg');
  const name=document.querySelector('#adv-add-name').value.trim();
  const date=document.querySelector('#adv-add-date').value;
  const members=[...form.querySelectorAll('[data-adv-member]:checked')].map(cb=>[cb.dataset.advMember,form.querySelector(`[data-adv-job="${CSS.escape(cb.dataset.advMember)}"]`).value]);
  if(!name||!date){msg.textContent='副本名和日期都要填喔。';return;}
  if(!members.length){msg.textContent='至少勾一位在場的人。';return;}
  const result=advAddSticker({cat:document.querySelector('#adv-add-cat').value,name,date,quote:document.querySelector('#adv-add-quote').value.trim(),members});
  msg.textContent=result.stamped?`「${name}」已在牆上，蓋章 +1，現在 ×${result.stamps}。`:`「${name}」貼上牆了。`;
  rebuild(result.id);
 });
 apply();
 const hash=location.hash.replace('#sticker-','');
 if(hash&&advStickers().some(s=>s.id===hash)){
  const el=grid.querySelector('#sticker-'+CSS.escape(hash));
  if(el){el.classList.add('adv-highlight');el.scrollIntoView({block:'center'});}
 }
}
export function adventureTrail(displayName){
 const mine=advStickers().filter(s=>s.members.some(m=>m[0]===displayName));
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
