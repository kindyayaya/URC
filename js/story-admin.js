import {raidRoots,storiesFor,storyRoster,storyLabel,storyName,archiveNumbers,newestStory,canDeleteStory} from './story-model.js?v=v1300';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase();
const opt=(id,label,selected)=>'<option value="'+esc(id)+'" '+(selected?'selected':'')+'>'+esc(label)+'</option>';
let rootId='',storyId='',controller=null;
function selected(db){
 const roots=raidRoots(db).sort((a,b)=>(a.releaseOrder??0)-(b.releaseOrder??0));
 const root=roots.find(r=>r.raidId===rootId)||roots.find(r=>r.raidId==='TEA')||roots[0];
 if(!root)return {roots,root:null,stories:[],s:null};
 rootId=root.raidId;const stories=storiesFor(db,rootId),s=stories.find(r=>r.raidId===storyId)||newestStory(db,rootId);
 storyId=s?.raidId||'';return {roots,root,stories,s};
}
function rosterHtml(db,s,locked){
 const ids=new Set(s?storyRoster(db,s.raidId).map(m=>m.playerId):[]);
 return '<div class="story-admin-roster" data-story-roster>'+db.players.filter(p=>p.active!==false||ids.has(p.playerId)).map(p=>
  '<label class="check"><input type="checkbox" name="memberId" value="'+esc(p.playerId)+'" '+(ids.has(p.playerId)?'checked ':'')+(locked||p.active===false?'disabled':'')+'> '+esc(p.displayName)+'</label>').join('')+'</div>';
}
const nameInput=name=>'<label>故事名稱（選填）<input name="storyName" maxlength="60" value="'+esc(name)+'"></label>';
const numberLabel=(db,s)=>'Collection No. '+String(archiveNumbers(db).numbers.get(s.raidId)).padStart(3,'0');
const button=(text,data,cls='',disabled=false)=>'<button type="button" class="button '+cls+'" '+data+(disabled?' disabled':'')+'>'+text+'</button>';
const grip='<span class="story-admin-grip" draggable="true" title="拖曳調整故事頁序" aria-hidden="true">⠿</span>';
export function storyAdminHtml(db){
 const {root,roots,stories,s}=selected(db);if(!root)return '<h2>故事管理</h2><p>請先建立副本。</p>';
 const locked=s?.status==='cleared';
 return `<h2>故事管理</h2><div class="story-admin-picker"><label>選擇副本<select data-story-root>${roots.map(r=>opt(r.raidId,r.raidId+' · '+r.nameZh,r===root)).join('')}</select></label><label>選擇故事<select data-story-select ${s?'':'disabled'}>${stories.map(r=>opt(r.raidId,storyLabel(db,r),r===s)).join('')||'<option>尚未建立故事</option>'}</select></label>${button('＋ 新增故事','data-story-new','primary')}</div>${s?`<section class="panel"><h3>故事設定</h3><form data-story-form="edit" class="admin-form"><div class="admin-fields">${nameInput(storyName(s))}<label>攻略起始日<input type="date" name="startDate" value="${esc(s.startDate||'')}" ${locked?'readonly':''}></label><label>通關影片 HTTPS 網址<input type="url" name="clearVideo" value="${esc(typeof s.clearVideo==='string'?s.clearVideo:s.clearVideo?.url||'')}"></label></div><p class="small muted">固團陣容${locked?'（團隊通關後鎖定）':''}</p>${rosterHtml(db,s,locked)}<div class="actions"><button class="button primary" type="submit">儲存設定</button><a class="button" href="./?raid=${encodeURIComponent(root.raidId)}&story=${encodeURIComponent(s.raidId)}" target="_blank" rel="noopener">查看故事</a>${button('刪除故事','data-story-delete','story-admin-danger',!canDeleteStory(db,s))}</div></form><details open class="story-admin-order"><summary>調整故事頁序</summary><div data-story-order>${stories.map((r,i)=>`<div class="story-admin-row ${r===s?'selected':''}" data-story-row="${esc(r.raidId)}">${grip}<span class="muted">${i+1}</span><span class="story-admin-row-name">${esc(storyLabel(db,r))}${storyName(r)?'<small class="muted">'+esc(numberLabel(db,r))+'</small>':''}</span>${button('↑','data-story-move="-1" aria-label="往前"','',i===0)}${button('↓','data-story-move="1" aria-label="往後"','',i===stories.length-1)}</div>`).join('')}</div></details></section>`:'<p class="muted">尚未開始攻略，請新增故事。</p>'}<dialog data-story-dialog><button type="button" class="close" data-story-close aria-label="關閉">×</button><h2>新增故事</h2><form data-story-form="create" class="admin-form"><div class="admin-fields">${nameInput('')}</div><p class="small muted">固團陣容</p>${rosterHtml(db,null,false)}<label>新增固團團員</label><div class="story-admin-new-player"><input name="newPlayer" maxlength="80" placeholder="輸入角色名稱" autocomplete="off"><button type="button" class="button" data-story-add-player>＋ 加入固團</button></div><p class="small muted">尚未登錄的角色，建立故事時一併登錄。</p><button class="button primary" type="submit">建立故事</button><p data-story-form-message role="status"></p></form></dialog>`;
}
export function bindStoryAdmin(el,{db,commit,render,busy,message}){
 controller?.abort();controller=new AbortController();const signal=controller.signal;
 const on=(type,fn)=>el.addEventListener(type,fn,{signal});
 let dragging='';
 const ctx=()=>selected(db);
 const stage=form=>{
  const input=form.elements.newPlayer,name=input.value.trim(),text=form.querySelector('[data-story-form-message]');if(!name)return;
  const existing=db.players.filter(p=>[p.playerId,p.displayName,p.characterName,...(p.aliases||[])].some(v=>norm(v)===norm(name)));
  if(existing.length>1){text.textContent='名稱對應多位玩家，請輸入永久 ID。';return}
  if(existing[0]?.active===false){text.textContent='此玩家已停用。';return}
  if(existing.length){const box=[...form.querySelectorAll('input[name=memberId]')].find(x=>x.value===existing[0].playerId);if(box)box.checked=true;}
  else{const prior=[...form.querySelectorAll('input[name=newName]')].find(x=>norm(x.value)===norm(name));if(prior)prior.checked=true;else form.querySelector('[data-story-roster]').insertAdjacentHTML('beforeend','<label class="check"><input name="newName" type="checkbox" checked value="'+esc(name)+'"> '+esc(name)+'</label>')}
  input.value='';text.textContent='已加入 '+name;input.focus();
 };
 async function save(action,payload,selectResult=false){
  try{const result=await commit(action,payload,selectResult?result=>{storyId=result.id}:null);if(result&&action==='deleteStory')storyId='';return result}
  catch(err){message(err.message,true);const d=el.querySelector('[data-story-dialog]');if(d?.open)d.querySelector('[data-story-form-message]').textContent=err.message}
 }
 async function move(id,target,after){
  const ids=ctx().stories.map(r=>r.raidId),from=ids.indexOf(id);if(from<0||id===target||!ids.includes(target))return;
  const [moved]=ids.splice(from,1),at=ids.indexOf(target)+(after?1:0);ids.splice(at,0,moved);if(from===at)return;
  await save('orderStories',{parentRaidId:rootId,storyIds:ids});
 }
 on('change',e=>{if(busy())return;if(e.target.matches('[data-story-root]')){rootId=e.target.value;storyId='';render()}else if(e.target.matches('[data-story-select]')){storyId=e.target.value;render()}});
 on('click',async e=>{if(busy())return;const t=e.target.closest('button');if(!t)return;const d=t.dataset,s=ctx().s;
  if(d.storyNew!==undefined){el.querySelector('[data-story-dialog]').showModal();return}
  if(d.storyClose!==undefined){el.querySelector('[data-story-dialog]').close();return}
  if(d.storyAddPlayer!==undefined){stage(t.closest('form'));return}
  if(d.storyDelete!==undefined&&s){if(!confirm('確認刪除「'+storyLabel(db,s)+'」？'))return;if(!confirm('刪除後無法復原。再次確認？'))return;await save('deleteStory',{raidId:s.raidId,confirmFirst:true,confirmSecond:true});return}
  if(d.storyMove!==undefined){const row=t.closest('[data-story-row]'),next=Number(d.storyMove)<0?row.previousElementSibling:row.nextElementSibling;if(next)await move(row.dataset.storyRow,next.dataset.storyRow,Number(d.storyMove)>0)}
 });
 on('keydown',e=>{if(e.key==='Enter'&&e.target.name==='newPlayer'){e.preventDefault();stage(e.target.form)}});
 on('submit',async e=>{const f=e.target,op=f.dataset.storyForm;if(!op)return;e.preventDefault();if(busy())return;
  const ids=[...f.querySelectorAll('input[name=memberId]:checked')].map(x=>x.value),name=f.elements.storyName.value,s=ctx().s;
  if(op==='create'){const newNames=[...f.querySelectorAll('input[name=newName]:checked')].map(x=>x.value).concat(f.elements.newPlayer.value);await save('createStory',{parentRaidId:rootId,name,memberIds:ids,newNames},true)}
  else if(s)await save('editStory',{raidId:s.raidId,name,startDate:f.elements.startDate.value,clearVideo:f.elements.clearVideo.value,...(s.status==='cleared'?{}:{memberIds:ids})});
 });
 const clear=()=>el.querySelectorAll('.story-admin-row.dragging,.story-admin-row.before,.story-admin-row.after').forEach(r=>r.classList.remove('dragging','before','after'));
 on('dragstart',e=>{if(busy()||!e.target.closest('.story-admin-grip'))return;const row=e.target.closest('[data-story-row]');dragging=row.dataset.storyRow;row.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragging)});
 on('dragover',e=>{const row=e.target.closest('[data-story-row]');if(!dragging||busy()||!row||row.dataset.storyRow===dragging)return;e.preventDefault();e.dataTransfer.dropEffect='move';el.querySelectorAll('.story-admin-row.before,.story-admin-row.after').forEach(r=>r.classList.remove('before','after'));const r=row.getBoundingClientRect();row.classList.add(e.clientY<r.top+r.height/2?'before':'after')});
 on('drop',async e=>{const row=e.target.closest('[data-story-row]');if(!dragging||busy()||!row)return;e.preventDefault();const id=dragging,r=row.getBoundingClientRect();dragging='';clear();await move(id,row.dataset.storyRow,e.clientY>=r.top+r.height/2)});
 on('dragend',()=>{dragging='';clear()});
}
export function unbindStoryAdmin(){controller?.abort();controller=null}
