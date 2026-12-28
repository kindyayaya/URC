const paths={"盾": "<path d=\"M12 3 20 6v6c0 4-4 7-8 9-4-2-8-5-8-9V6z M8 12l3 3 5-6\"/>", "✦": "<path d=\"M12 2 14.5 9.5 22 12 14.5 14.5 12 22 9.5 14.5 2 12 9.5 9.5Z M20 2v4m-2-2h4\"/>", "羅盤": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m16 7-2 7-6 3 2-7z M12 1v2m0 18v2\"/>", "炎": "<path d=\"M12 2c3 5 7 8 7 13a7 7 0 0 1-14 0c0-3 1-6 4-8-1 4 1 5 2 5 2-3 2-7 1-10Z M12 13c-4 4-3 7 0 7s4-3 0-7Z\"/>", "音": "<path d=\"M9 18V5l11-3v13 M9 8l11-3\"/><ellipse cx=\"6\" cy=\"18\" rx=\"3\" ry=\"2.5\"/><ellipse cx=\"17\" cy=\"15\" rx=\"3\" ry=\"2.5\"/>", "翼": "<path d=\"M4 20 19 5 M6 18C1 9 9 3 21 3c0 11-5 17-15 15Z M10 14 8 8 M14 10l5 1\"/>", "◇": "<path d=\"M12 2 21 12 12 22 3 12Z M12 2v20 M3 12h18\"/>", "三運": "<ellipse cx=\"12\" cy=\"12\" rx=\"4\" ry=\"10\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4\" ry=\"10\" transform=\"rotate(60 12 12)\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4\" ry=\"10\" transform=\"rotate(120 12 12)\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/>", "心": "<path d=\"M12 21 4 13C-2 7 6 1 12 8c6-7 14-1 8 5Z\"/>", "月": "<path d=\"M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z\"/>", "冠": "<path d=\"m3 6 5 5 4-7 4 7 5-5-2 13H5Z M5 16h14\"/>", "劍": "<path d=\"M3 3h4l14 14-4 4L3 7z M3 17l4 4 5-5 M15 9l6-6h-4l-5 5 M2 14l8 8 M14 22l8-8\"/>", "日": "<circle cx=\"12\" cy=\"12\" r=\"5\"/><path d=\"M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2\"/>", "書": "<path d=\"M12 6C8 3 5 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-6-1-10 2Zm0 0v15\"/>", "茶": "<path d=\"M3 8h14v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z M17 9h2a3 3 0 0 1 0 6h-2 M7 2v3m5-3v3 M2 22h19\"/>", "貓": "<path d=\"M3 11V3l6 5h6l6-5v8c0 7-4 10-9 10S3 18 3 11Z M8 13h.1m7.9 0h.1 M10 16l2 2 2-2\"/>", "幸": "<path d=\"M12 11C3 8 5 1 10 4l2 3 2-3c5-3 7 4-2 7 9-3 13 4 7 6-3 1-5-3-7-6-2 3-4 7-7 6-6-2-2-9 7-6Z M12 11v11\"/>", "∞": "<path d=\"M12 12C9.4 9.2 7.8 7.5 5.7 7.5C3.2 7.5 1.5 9.5 1.5 12C1.5 14.5 3.2 16.5 5.7 16.5C7.8 16.5 9.4 14.8 12 12C14.6 9.2 16.2 7.5 18.3 7.5C20.8 7.5 22.5 9.5 22.5 12C22.5 14.5 20.8 16.5 18.3 16.5C16.2 16.5 14.6 14.8 12 12Z\"/>", "並肩": "<path d=\"M12 3 14 10 21 12 14 14 12 21 10 14 3 12 10 10Z\"/>", "箭": "<path d=\"M3 21 21 3 M11 3h10v10 M3 14v7h7\"/>", "弓": "<path d=\"M4 3Q23 3 21 20L4 3Z M3 21 19 5 M14 5h5v5\"/>", "斧": "<path d=\"M5 21 17 9 M11 3Q22 2 22 13L11 10Z\"/>", "槍": "<path d=\"M3 21 17 7 M14 4 22 2 20 10 14 4Z\"/>", "錘": "<path d=\"M3 21 14 10 M9 4 14 1 23 10 18 15Z\"/>", "法杖": "<path d=\"M3 21 15 9 M15 9a4 4 0 1 1 4-4 4 4 0 0 1-4 4Z\"/>", "寶箱": "<path d=\"M3 10h18v11H3Z M3 10V7Q3 3 7 3h10q4 0 4 4v3 M10 10v5h4v-5\"/>", "鑰匙": "<path d=\"M10 13a5 5 0 1 1 3-4L22 18l-3 3-2-2-2 2-6-8Z\"/>", "鐘": "<path d=\"M4 17h16l-3-4V8a5 5 0 0 0-10 0v5Z M10 21h4\"/>", "沙漏": "<path d=\"M5 3h14M5 21h14M7 3v4l10 10v4M17 3v4L7 17v4\"/>", "燈": "<path d=\"M6 21h12M8 18h8v3H8Z M6 7h12v11H6Z M9 7V3h6v4 M12 10v5\"/>", "雪花": "<path d=\"M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3\"/>", "水滴": "<path d=\"M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z\"/>", "閃電": "<path d=\"M13 2 4 14h7l-1 8 10-13h-8Z\"/>", "雲": "<path d=\"M5 18a4 4 0 0 1-1-8 6 6 0 0 1 11-3 6 6 0 0 1 5 11Z\"/>", "山": "<path d=\"M2 21 10 5l5 9 3-5 4 12Z M7 11l3 2 3-2\"/>", "樹": "<path d=\"M12 2 5 10h4l-6 7h7v5h4v-5h7l-6-7h4Z\"/>", "葉": "<path d=\"M3 21 19 5 M5 17Q0 3 22 2q0 21-17 15Z\"/>", "花": "<path d=\"M12 10C4 1 0 11 8 12 0 13 4 23 12 14 20 23 24 13 16 12 24 11 20 1 12 10Z M12 11v2\"/>", "羽毛": "<path d=\"M3 21 21 3M6 17Q1 9 21 3q0 17-15 14Z M9 13h5m-1-4h5\"/>", "魚": "<path d=\"M2 12Q10 2 18 12l4-5v10l-4-5Q10 22 2 12Z M7 11h.1\"/>", "鳥": "<path d=\"M3 16 8 12 10 4l4 7 4-4 3 5-5 5H8Z\"/>", "兔": "<path d=\"M8 10Q2 1 6 2q5 1 5 8m2 0q0-7 5-8 4-1-2 8 M5 16a7 7 0 1 0 14 0 7 7 0 0 0-14 0Z\"/>", "熊": "<path d=\"M6 7a3 3 0 1 1 3-3h6a3 3 0 1 1 3 3 9 9 0 1 1-12 0Z M8 12h.1m8 0h.1M10 16h4\"/>", "足跡": "<path d=\"M6 15Q12 7 18 15t-6 6Q0 21 6 15Z M5 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z M12 7a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z M19 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z\"/>", "手": "<path d=\"M5 13V8q2-2 3 0v5V4q2-2 3 0v8V3q2-2 3 0v9V5q2-2 3 0v9l2-3 3 2-5 8H8Z\"/>", "握手": "<path d=\"M2 10 7 5l5 3 5-3 5 5-5 8-5 3-5-3Z M7 10l5-2 5 6-3 3-4-3\"/>", "眼": "<path d=\"M2 12Q12 1 22 12 12 23 2 12Z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z\"/>", "耳": "<path d=\"M7 15V8a5 5 0 0 1 10 0q0 4-3 7l-2 5q-4 2-5-2\"/>", "笑臉": "<path d=\"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z M7 9h.1m9 0h.1M7 14q5 5 10 0\"/>", "旗": "<path d=\"M5 22V2m0 1h15l-4 5 4 5H5\"/>", "獎杯": "<path d=\"M7 3h10v8a5 5 0 0 1-10 0Z M7 5H3v4q0 4 4 4m10-8h4v4q0 4-4 4M12 16v5M7 21h10\"/>", "勳章": "<path d=\"M12 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z M8 13 5 22l7-3 7 3-3-9\"/>", "錨": "<path d=\"M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM12 7v15M6 10h12M3 15q0 7 9 7t9-7M3 15l4 3m14-3-4 3\"/>", "石": "<path d=\"M2.5 16.5 5.2 10.2 10.4 5.4 16.3 6.4 21.6 12.3 20.5 17.5 14.4 20.1 6.2 19.3Z M5.2 10.2 11.3 12.6 16.3 6.4 M11.3 12.6 14.4 20.1\"/>"};
export const iconNames={"✦": "星光", "盾": "盾牌", "炎": "火焰", "心": "愛心", "月": "月亮", "冠": "王冠", "翼": "羽翼", "◇": "水晶", "劍": "雙劍", "日": "太陽", "書": "書本", "音": "音符", "茶": "咖啡", "貓": "貓咪", "幸": "幸運草", "∞": "無限符號", "羅盤": "羅盤", "三運": "三運", "並肩": "並肩", "箭": "箭", "弓": "弓", "斧": "斧", "槍": "槍", "錘": "錘", "法杖": "法杖", "寶箱": "寶箱", "鑰匙": "鑰匙", "鐘": "鐘", "沙漏": "沙漏", "燈": "燈", "雪花": "雪花", "水滴": "水滴", "閃電": "閃電", "雲": "雲", "山": "山", "樹": "樹", "葉": "葉", "花": "花", "羽毛": "羽毛", "魚": "魚", "鳥": "鳥", "兔": "兔", "熊": "熊", "足跡": "足跡", "手": "手", "握手": "握手", "眼": "眼", "耳": "耳", "笑臉": "笑臉", "旗": "旗", "獎杯": "獎杯", "勳章": "勳章", "錨": "錨", "石": "石頭"};
const frames={hex:'M40 3 72 21.5V58.5L40 77 8 58.5V21.5Z',square:'M6 6H74V74H6Z',universal:'M40 4 68 20 73 51 51 74H29L7 51 12 20Z',raid:'M40 3 77 40 40 77 3 40Z',custom:'M40 3 66 14 77 40 66 66 40 77 14 66 3 40 14 14Z',round:'M40 4a36 36 0 1 0 0 72 36 36 0 0 0 0-72Z'};
const colors={"盾":"#C6A66B","✦":"#E5D5A0","羅盤":"#8EBCC9","炎":"#D99B74","音":"#91BBA5","翼":"#B8A6CE"};
export const palette=['#C6A66B','#E5D5A0','#8EBCC9','#D99B74','#91BBA5','#B8A6CE','#F0F0F0','#CF7777','#507F9A','#22333D','#BEA5CE'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hex=(v,d)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:d;
export function appearance(b={},scope=b.scope||'universal'){
 const c=scope==='raid'?'#8EBCC9':scope==='custom'?'#BEA5CE':colors[b.icon]||'#C6A66B', a=b.appearance||{};
 return {frame:scope==='custom'?'custom':Object.hasOwn(frames,a.frame)?a.frame:scope,frameColor:hex(a.frameColor,c),iconColor:hex(a.iconColor,c),baseColor:hex(a.baseColor,'transparent')};
}
export function safePath(s){return typeof s==='string'&&s.length<=2000&&/^\s*[Mm][0-9MmLlHhVvCcSsQqTtAaZz.,+eE\s-]+$/.test(s)&&!/[^\x20-\x7e\t\r\n]/.test(s);}
export function iconOptions(assets=[]){return [...Object.entries(iconNames),...assets.filter(a=>safePath(a.path)&&/^svg-[a-z0-9_-]{1,40}$/.test(a.iconId)).map(a=>[a.iconId,a.name])];}
export function badgeArt(icon,scope='universal',b={},assets=[]){
 if(scope==='team')return '<img class="badge-art team-sigil" src="assets/team-honor.svg?v=v020b11h22" alt="">';
 const token=icon==='星'?'✦':icon, a=appearance({...b,icon},scope), p=b.iconPath||assets.find(x=>x.iconId===token)?.path;
 const shape=Object.hasOwn(paths,token)?paths[token]:safePath(p)?'<path d="'+esc(p)+'"/>':null;
 if(!shape)return '<span class="legacy-glyph">'+esc(icon||'◇')+'</span>';
 return '<svg class="badge-art" viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+frames[a.frame]+'" fill="'+a.baseColor+'" stroke="'+a.frameColor+'" stroke-width="1.2"/><circle cx="40" cy="40" r="25" stroke="'+a.frameColor+'" opacity=".25"/><g stroke="'+a.iconColor+'" transform="translate(19 19) scale(1.75)" stroke-width="1.1">'+shape+'</g></svg>';
}
export function colorFields(a,prefix=''){return ['frameColor','iconColor','baseColor'].map((k,i)=>'<label>'+['外框色','圖示色','底色（透明或 HEX）'][i]+'<input name="'+prefix+k+'" value="'+esc(a[k])+'" list="badge-palette" pattern="'+(k==='baseColor'?'(transparent|#[0-9a-fA-F]{6})':'#[0-9a-fA-F]{6}')+'" required></label>').join('')+'<datalist id="badge-palette">'+palette.map(c=>'<option value="'+c+'">').join('')+'</datalist>';}

// The same controls are used for a definition, a personal gift and a moderator correction.
export function studio(b={},assets=[],mode='admin'){
 const player=mode==='player', fixed=mode!=='admin', scope=fixed?'custom':b.scope||'universal';
 const icon=b.icon||(fixed?'✦':'◇'), a=appearance({...b,icon},scope);
 const options=iconOptions(assets);
 if(!options.some(([key])=>key===icon))options.unshift([icon,icon]);
 const hidden=(k,v)=>`<input type="hidden" name="${k}" value="${esc(v)}">`;
 const keys=['frameColor','iconColor','baseColor'];
 const choices=[['round','圓形'],['raid','菱形'],['hex','六角形'],['square','方形'],['universal','盾形'],['custom','八角形']];
 const name=b.nameZh||b.name||'';
 return `<div class="wide studio" data-studio="${mode}">
 <div class="studio-top"><span data-badge-live-preview data-custom-preview-icon>${badgeArt(icon,scope,b,assets)}</span><strong data-custom-preview-name>${esc(name||'未命名徽章')}</strong><span data-custom-preview-description>${esc(b.description)}</span>${player?'<small data-custom-preview-to></small>':''}</div>
 ${fixed?'':`<div>外框樣式${hidden('frame',a.frame)}<div class="frame-picks">${choices.map(([key,title])=>`<button type="button" data-set="frame" data-value="${key}" aria-pressed="${key===a.frame}"><svg viewBox="0 0 80 80"><path d="${frames[key]}" stroke="currentColor" stroke-width="5" fill="none"/></svg>${title}</button>`).join('')}</div></div>`}
 <div>核心圖案 <small data-icon-label>${esc(options.find(([x])=>x===icon)?.[1])}</small>
 ${hidden(player?'customIcon':'icon',icon)}
 <div class="icon-picks">${options.map(([key,title])=>`<button type="button" data-set="${player?'customIcon':'icon'}" data-value="${esc(key)}" aria-pressed="${key===icon}" aria-label="${esc(title)}" title="${esc(title)}">${badgeArt(key,scope,{iconPath:key===icon?b.iconPath:null},assets)}</button>`).join('')}</div></div>
 ${keys.map((k,i)=>{const field=(player?'custom':'')+k,label=['外框顏色','核心圖案顏色','底色'][i];return `<div class="tint">${label}<div class="swatches">${[...palette,...(i===2?['transparent']:[])].map(c=>`<button type="button" data-set="${field}" data-value="${c}" aria-label="${label} ${c==='transparent'?'透明':['典藏金','淡金','冰藍','赤陶','青綠','淡紫','白','珊瑚紅','深藍','墨綠','紫藤'][palette.indexOf(c)]}" aria-pressed="${c===a[k]}" style="--tint:${c}">${c==='transparent'?'透明':''}</button>`).join('')}</div>${hidden(field,a[k])}</div>`}).join('')}
 <label>徽章名稱<input name="${player?'customName':fixed?'name':'nameZh'}" maxlength="${fixed?40:200}" value="${esc(name)}" ${player?'':'required'}></label>
 <label>徽章意義<textarea name="${player?'customDescription':'description'}" maxlength="${fixed?300:2000}" rows="2" ${mode==='correction'?'required':''}>${esc(b.description)}</textarea></label>
 <button type="button" class="button" data-mono>恢復預設單色</button></div>`;
}
export function refreshStudio(form,assets=[]){
 const root=form?.querySelector('[data-studio]');if(!root)return;
 const player=root.dataset.studio==='player',fixed=root.dataset.studio!=='admin';
 const val=n=>form.elements.namedItem(n)?.value||'';
 const scope=fixed?'custom':val('scope'),icon=val(player?'customIcon':'icon');
 const t=k=>val((player?'custom':'')+k);
 const a={frame:fixed?'custom':val('frame'),iconColor:t('iconColor'),frameColor:t('frameColor'),baseColor:t('baseColor')};
 root.querySelector('[data-badge-live-preview]').innerHTML=badgeArt(icon,scope,{appearance:a},assets);
 root.querySelector('[data-custom-preview-name]').textContent=val(player?'customName':fixed?'name':'nameZh').trim()||'未命名徽章';
 root.querySelector('[data-custom-preview-description]').textContent=val(player?'customDescription':'description');
 for(const btn of root.querySelectorAll('[data-set]')){
  const chosen=val(btn.dataset.set).toLowerCase()===btn.dataset.value.toLowerCase();
  btn.setAttribute('aria-pressed',String(chosen));
  if(chosen&&btn.closest('.icon-picks'))root.querySelector('[data-icon-label]').textContent=btn.title;
 }
}
export function bindStudio(container,assets){
 container.addEventListener('click',e=>{
  const button=e.target.closest('[data-set],[data-mono]');if(!button)return;
  const root=button.closest('[data-studio]');if(!root)return;
  const f=button.form,player=root.dataset.studio==='player',field=n=>f.elements.namedItem(n);
  let target;
  if(button.hasAttribute('data-mono')){
   const a=appearance({icon:field(player?'customIcon':'icon').value},root.dataset.studio==='admin'?field('scope').value:'custom');
   for(const k of ['frameColor','iconColor','baseColor']){target=field((player?'custom':'')+k);target.value=a[k];}
  }else{target=field(button.dataset.set);target.value=button.dataset.value;}
  target.dispatchEvent(new Event('input',{bubbles:true}));
 });
 container.addEventListener('input',e=>{
  const form=e.target.closest('form');if(!form?.querySelector('[data-studio]'))return;
  if(e.target.name==='scope'&&!form.elements.editExisting.value){
   const a=appearance({icon:form.elements.icon.value},e.target.value);
   for(const k of ['frame','frameColor','iconColor','baseColor'])form.elements[k].value=a[k];
  }
  refreshStudio(form,assets());
 });
}
