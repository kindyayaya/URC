import {publicImages} from './public-image-cache.js?v=v1300';
// Shared portrait editor: original is never uploaded, only cropped WebP.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function layoutFor(w,h){return Number(w)>Number(h)?'landscape':'portrait';}
export function portraitTarget(p,c){return {scope:c?.preclear?'member':c?'collection':'profile',playerId:p.playerId,...(c?.preclear?{raidId:c.raidId}:c?{collectionId:c.collectionId}:{}),expectedVersion:(c||p).portraitDisplay?.version||''};}
export function portraitImage(p,c,legacy=''){
 const m=(c||p).portraitDisplay,t=portraitTarget(p,c);
 if(m?.version)return `<img class="urc-portrait-image" data-portrait-load="${esc(JSON.stringify(t))}" alt="角色肖像" width="${Number(m.width)||1}" height="${Number(m.height)||1}" loading="lazy">`;
 return legacy?`<img class="urc-portrait-image" src="${legacy}" alt="角色肖像" loading="lazy">`:'';
}
export function portraitButton(p,c,label='編輯肖像'){return `<button type="button" class="button portrait-edit" data-portrait-edit="${esc(JSON.stringify(portraitTarget(p,c)))}">${esc(label)}</button>`;}
const cache=new Map();
export function hydratePortraits(root,call,cacheContext=null){
 if(!call)return;
 for(const el of (root?.querySelectorAll?.('[data-portrait-load]')||[])){
  const t=JSON.parse(el.dataset.portraitLoad),key=JSON.stringify([cacheContext?.scope||null,t]);
  if(!cache.has(key)){
   const fetchImage=async()=>{
    const d=await call({action:'read',...t});
    if(d.version!==t.expectedVersion||typeof d.base64!=='string')throw Error('肖像已更新');
    return d;
   };
   const get=()=>cacheContext?publicImages.versioned({ctx:cacheContext,parts:['portrait',t.scope,t.playerId,t.raidId||'',t.collectionId||''],version:t.expectedVersion,max:1000000,fetchImage}):fetchImage().then(d=>d.base64);
   cache.set(key,Promise.resolve().then(get).then(base64=>'data:image/webp;base64,'+base64).catch(e=>{cache.delete(key);throw e;}));
  }
  cache.get(key).then(src=>{if(el.isConnected)el.src=src;}).catch(()=>{if(el.isConnected){el.alt='肖像讀取失敗，請重新整理';el.classList.add('portrait-failed');}});
 }
}
export function bindPortraitLayout(root){for(const el of (root?.querySelectorAll?.('.adaptive-portrait img.urc-portrait-image')||[])){const apply=()=>{if(!el.naturalWidth)return;el.closest('.adaptive-portrait').dataset.orientation=layoutFor(el.naturalWidth,el.naturalHeight);};el.addEventListener('load',apply);if(el.complete)apply();}}
function cropRect(img,v){const x=Math.min(img.width-1,Math.floor(img.width*v.x/100)),y=Math.min(img.height-1,Math.floor(img.height*v.y/100));return {x,y,w:Math.max(1,Math.min(img.width-x,Math.round(img.width*v.w/100))),h:Math.max(1,Math.min(img.height-y,Math.round(img.height*v.h/100)))};}
function draw(img,r,max){const c=document.createElement('canvas'),scale=Math.min(1,max/Math.max(r.w,r.h));c.width=Math.max(1,Math.round(r.w*scale));c.height=Math.max(1,Math.round(r.h*scale));c.getContext('2d').drawImage(img,r.x,r.y,r.w,r.h,0,0,c.width,c.height);return c;}
async function encode(img,r){const c=draw(img,r,2560);let b;for(const q of [.92,.87,.80,.72,.62,.5,.38]){b=await new Promise(resolve=>c.toBlob(resolve,'image/webp',q));if(b?.type==='image/webp'&&b.size<=500000)break;}if(!b||b.type!=='image/webp'||b.size>1000000)throw Error('無法壓縮為1MB以下 WebP');return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(b);});}
export function openPortraitEditor({target,call,admin=false,onSaved=()=>{},currentSrc='',title='編輯角色肖像',player=null,collections=[]}){
 const candidates=[];
 if(player&&player.playerId===target.playerId){
  if(target.scope!=='profile'&&player.portraitDisplay?.version)candidates.push({label:'個人代表肖像',target:portraitTarget(player,null),html:portraitImage(player,null)});
  for(const c of collections)if(c.playerId===target.playerId&&(c.preclear?target.scope!=='member'||c.raidId!==target.raidId:c.collectionId!==target.collectionId)&&c.portraitDisplay?.version)candidates.push({label:`${c.raidId} · ${c.certificate?.certificateNo||'副本肖像'}`,target:portraitTarget(player,c),html:portraitImage(player,c)});
 }
 const existingMarkup=candidates.length?`<fieldset class="portrait-existing"><legend>套用既有肖像</legend><p class="small muted">選擇同一玩家的既有肖像，直接複製至目前用途；日後各張肖像仍可獨立更換。</p>${candidates.map((x,i)=>`<label class="portrait-existing-option"><input type="radio" name="existingPortrait" value="${i}">${x.html}<span>${esc(x.label)}</span></label>`).join('')}</fieldset>`:'';
 const old=document.querySelector('#portrait-dialog');if(old?.open)return;old?.remove();const dlg=document.createElement('dialog');dlg.id='portrait-dialog';dlg.setAttribute('aria-label',title);dlg.innerHTML=`<form class="portrait-form"><button type="button" class="close" data-dismiss aria-label="關閉">×</button><h2>${esc(title)}</h2><p class="small muted">支援 JPG、PNG、WebP；可選取檔案或直接貼上截圖。裁切後自動決定橫直式，不會修改通關紀錄。</p>${currentSrc?'<div class="portrait-current"><span class="small muted">目前肖像</span><img alt="目前肖像"></div>':''}${existingMarkup}<label>選取新圖片<input type="file" accept="image/jpeg,image/png,image/webp" name="image"></label><div class="capsule-paste-area" tabindex="0">Ctrl + V／⌘ + V 貼上截圖</div><div data-crop hidden><p class="small muted">拖曳圖片選擇自由裁切範圍，或調整下方四個滑桿。</p><div class="portrait-crop-stage"><canvas data-source></canvas><div data-crop-box></div></div><div class="portrait-sliders">${[['x','左側起點'],['y','上方起點'],['w','裁切寬度'],['h','裁切高度']].map(([k,l])=>`<label>${l}<input type="range" min="0" max="100" step="1" value="${['w','h'].includes(k)?100:0}" data-range="${k}"></label>`).join('')}</div><button type="button" class="button" data-reset>保留完整圖片</button><p class="small muted" data-dim></p><div class="portrait-crop-preview"><canvas data-preview></canvas><div><span class="eyebrow">ADVENTURER COLLECTION</span><p>角色肖像 / 通關資訊</p><span class="small muted" data-orientation></span></div></div></div>${admin?'':'<label class="check"><input type="checkbox" name="consent" required> 我確認圖片公開展示，玩家 ID 為已驗證的玩家帳號；操作會記錄 UID、IP 與時間（90天），初始圖片由管理者備存。</label>'}<p data-result role="status" aria-live="polite"></p><div class="actions"><button class="button primary" type="submit" disabled>儲存肖像</button>${admin&&target.expectedVersion?'<button class="button" type="button" data-restore>恢復初始肖像</button>':''}</div></form>`;
 document.body.append(dlg);const f=dlg.querySelector('form'),q=s=>f.querySelector(s),result=q('[data-result]'),submit=q('[type=submit]'),crop=q('[data-crop]'),stage=q('.portrait-crop-stage'),source=q('[data-source]'),preview=q('[data-preview]'),box=q('[data-crop-box]');let bitmap=null,v={x:0,y:0,w:100,h:100},busy=false,loading=false,selectedImage=null,loadToken=0,drag=null;
 dlg.urcBusy=()=>busy;dlg.urcDirty=()=>!!bitmap||!!selectedImage||loading;
 if(currentSrc)q('.portrait-current img').src=currentSrc;
 function update(){if(!bitmap)return;v.x=Math.min(99,Math.max(0,v.x));v.y=Math.min(99,Math.max(0,v.y));v.w=Math.max(1,Math.min(100-v.x,v.w));v.h=Math.max(1,Math.min(100-v.y,v.h));for(const k of Object.keys(v))q(`[data-range="${k}"]`).value=v[k];Object.assign(box.style,{left:v.x+'%',top:v.y+'%',width:v.w+'%',height:v.h+'%'});const r=cropRect(bitmap,v),c=draw(bitmap,r,640);preview.width=c.width;preview.height=c.height;preview.getContext('2d').drawImage(c,0,0);const orientation=layoutFor(r.w,r.h);q('.portrait-crop-preview').dataset.orientation=orientation;q('[data-orientation]').textContent=orientation==='landscape'?'橫式：圖片在上、資訊在下':'直式／方形：桌機左右、手機上下';q('[data-dim]').textContent=`裁切 ${r.w} × ${r.h} px · 自動壓縮長邊最多2560px`;submit.disabled=busy||loading;}
 async function load(file){if(!file||busy)return;const ticket=++loadToken;loading=true;selectedImage=null;bitmap?.close();bitmap=null;crop.hidden=true;for(const e of f.querySelectorAll('[name=existingPortrait]'))e.checked=false;submit.disabled=true;try{if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('請選擇20MB以下 JPG、PNG 或 WebP');const img=await createImageBitmap(file);if(ticket!==loadToken||!dlg.open){img.close();return;}if(img.width*img.height>40000000){img.close();throw Error('圖片像素過大，請先縮小');}bitmap?.close();bitmap=img;v={x:0,y:0,w:100,h:100};const c=draw(img,{x:0,y:0,w:img.width,h:img.height},1000);source.width=c.width;source.height=c.height;source.getContext('2d').drawImage(c,0,0);crop.hidden=false;result.textContent='';loading=false;update();}catch(e){if(ticket===loadToken&&dlg.open)result.textContent=e.message;}finally{if(ticket===loadToken){loading=false;submit.disabled=busy||!bitmap;}}}
 for(const radio of f.querySelectorAll('[name=existingPortrait]'))radio.addEventListener('change',async()=>{
  if(!radio.checked||busy)return;const entry=candidates[Number(radio.value)];if(!entry)return;
  const ticket=++loadToken;loading=true;selectedImage=null;bitmap?.close();bitmap=null;crop.hidden=true;submit.disabled=true;result.textContent='正在讀取既有肖像…';
  try{const d=await call({action:'read',...entry.target});if(ticket!==loadToken||!dlg.open)return;
   if(d.version!==entry.target.expectedVersion||typeof d.base64!=='string'||!d.base64||d.base64.length>1333340)throw Error('來源肖像已更新或無法讀取，請重新整理');
   selectedImage=d.base64;result.textContent='已選取 '+entry.label+'；儲存後會建立獨立肖像。';
  }catch(e){if(ticket===loadToken&&dlg.open){radio.checked=false;result.textContent=e.message;}}
  finally{if(ticket===loadToken){loading=false;submit.disabled=busy||!selectedImage;}}
 });
 f.elements.image.addEventListener('change',()=>{load(f.elements.image.files[0]);f.elements.image.value='';});f.addEventListener('paste',e=>{const file=Array.from(e.clipboardData?.items||[]).find(x=>x.kind==='file'&&x.type.startsWith('image/'))?.getAsFile()||Array.from(e.clipboardData?.files||[]).find(x=>x.type.startsWith('image/'));if(file){e.preventDefault();load(file);}});
 for(const el of f.querySelectorAll('[data-range]'))el.addEventListener('input',()=>{v[el.dataset.range]=Number(el.value);update();});q('[data-reset]').onclick=()=>{v={x:0,y:0,w:100,h:100};update();};
 function point(e){const r=stage.getBoundingClientRect();return {x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))};}
 stage.addEventListener('pointerdown',e=>{if(busy||!bitmap)return;drag=point(e);stage.setPointerCapture(e.pointerId);});stage.addEventListener('pointermove',e=>{if(!drag)return;const p=point(e);v={x:Math.min(p.x,drag.x),y:Math.min(p.y,drag.y),w:Math.abs(p.x-drag.x),h:Math.abs(p.y-drag.y)};update();});for(const ev of ['pointerup','pointercancel'])stage.addEventListener(ev,()=>drag=null);
 function close(){if(!busy)dlg.close();}q('[data-dismiss]').onclick=close;dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dlg.addEventListener('close',()=>{++loadToken;bitmap?.close();dlg.remove();});
 async function save(restore){if(busy||loading||(!restore&&!bitmap&&!selectedImage))return;if(!admin&&!f.elements.consent?.checked){result.textContent='請先確認肖像公開及身分說明';return;}if(restore&&!confirm('恢復初始肖像？目前展示圖片將被替換。'))return;busy=true;for(const el of f.elements)el.disabled=true;result.textContent=restore?'正在恢復…':'正在裁切、壓縮及上傳…';let saved=false;try{const payload={...target,action:restore?'restore':'set',admin,consent:true};if(!restore)payload.image=selectedImage||await encode(bitmap,cropRect(bitmap,v));await call(payload);saved=true;await onSaved();busy=false;dlg.close();}catch(e){result.textContent=(saved?'已儲存，請重新整理：':'未確認儲存，請重新讀取後再試：')+e.message;busy=false;for(const el of f.elements)el.disabled=false;submit.disabled=saved||(!bitmap&&!selectedImage);}}
 f.addEventListener('submit',e=>{e.preventDefault();save(false);});q('[data-restore]')?.addEventListener('click',()=>save(true));dlg.showModal();hydratePortraits(dlg,call);
}
