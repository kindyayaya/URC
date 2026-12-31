// Maintenance state is independent of the archive and never changes its layout on normal days.
export const MESSAGE='典藏館維護中，暫停一般冒險者寫入。請保留內容，待維護結束後再送出。';
// Keep old deployed Functions compatible while presenting only the current venue name.
export function archiveErrorText(message){
 return typeof message==='string'?message.replace('紀念館維護中','典藏館維護中').replace('個人館設定格式錯誤','個人典藏館設定格式錯誤'):message;
}
export function playerMutation(name,data={}){
 return name==='urcAdventureWrite'||name==='urcCapsuleWrite'||name==='urcClaimClear'||name==='urcJobCollection'||
 (name==='urcKudos'&&data.action==='ceremony')||(name==='urcPortrait'&&data.action!=='read')||(name==='urcAccount'&&data.action==='change');
}
export function parseMaintenance(snapshot){
 if(!snapshot.exists())return {enabled:false,cycle:'',changedAt:''};
 const d=snapshot.data();
 return {enabled:d?.enabled!==false,cycle:typeof d?.cycle==='string'&&d.cycle?d.cycle:'invalid',changedAt:typeof d?.changedAt==='string'?d.changedAt:''};
}
// Popup is shown once per maintenance cycle, per browser tab/session. Persistent banner remains.
export function mountMaintenanceNotice(cloud,doc=document,win=window){
 const banner=doc.getElementById('maintenance-banner'),dialog=doc.getElementById('maintenance-notice');
 if(!banner||!dialog)return ()=>{};
 let shown='',active=false,provisional=false;
 const storageKey='urc-maintenance-seen';
 try{shown=win.sessionStorage.getItem(storageKey)||'';}catch{}
 const remember=id=>{shown=id;try{win.sessionStorage.setItem(storageKey,id)}catch{}};
 const show=()=>{if(!dialog.open)dialog.showModal();};
 function apply(state){
  if(!state.enabled){active=false;provisional=false;banner.hidden=true;if(dialog.open)dialog.close();return;}
  banner.hidden=false;active=true;
  const cycle=state.cycle||'invalid';
  if(provisional){provisional=false;remember(cycle);return;}
  if(shown!==cycle){remember(cycle);show();}
 }
 function blocked(){
  if(active)return;
  active=true;provisional=true;banner.hidden=false;show();
 }
 dialog.querySelector('[data-maintenance-close]').onclick=()=>dialog.close();
 win.addEventListener('urc-maintenance-blocked',blocked);
 const unwatch=cloud.observeMaintenance(apply,()=>{ /* retain last confirmed status */ });
 return ()=>{unwatch?.();win.removeEventListener('urc-maintenance-blocked',blocked);};
}
export function mountMaintenanceAdmin(cloud,el){
 let state=null,pending=false,disposed=false,off=()=>{};
 const status=el.querySelector('[data-maintenance-state]'),action=el.querySelector('[data-maintenance-toggle]'),refresh=el.querySelector('[data-maintenance-refresh]'),feedback=el.querySelector('[data-maintenance-result]');
 const render=()=>{
  status.textContent=state===null?'尚未確認狀態':state.enabled?'維護中 · 一般玩家唯讀':'正常開放';
  status.dataset.state=state===null?'unknown':state.enabled?'on':'off';
  action.textContent=state?.enabled?'結束維護':'開啟維護';
  action.classList.toggle('maintenance-stop',!!state?.enabled);
  action.disabled=pending||state===null;refresh.disabled=pending;
 };
 async function read(){
  pending=true;render();
  try{const next=await cloud.readMaintenance(true);if(disposed)return;state=next;feedback.textContent='';}
  catch(e){if(disposed)return;state=null;feedback.textContent='讀取失敗，請重新讀取狀態：'+e.message;}
  finally{pending=false;if(!disposed)render();}
 }
 refresh.onclick=read;
 action.onclick=async()=>{
  if(pending||state===null)return;
  const enabled=!state.enabled;
  if(!confirm(enabled?'確認開啟維護模式？一般玩家將暫停寫入，管理者仍可正常操作。':'確認結束維護，重新開放一般玩家寫入？'))return;
  pending=true;render();
  try{
   await cloud.capsuleCall('urcMaintenance',{action:'set',enabled},true);
   if(disposed)return;state=await cloud.readMaintenance(true);if(disposed)return;
   feedback.textContent=state.enabled===enabled?(enabled?'已開啟維護模式。':'已恢復正常開放。'):'維護狀態已由其他管理者更改，請核對。';
  }catch(e){if(disposed)return;state=null;feedback.textContent='未確認變更結果，請重新讀取狀態：'+e.message;}
  finally{pending=false;if(!disposed)render();}
 };
 off=cloud.observeMaintenance(next=>{if(!disposed&&!pending){state=next;render();}},e=>{if(!disposed&&!pending){state=null;feedback.textContent='狀態連線失敗，請重新讀取：'+e.message;render();}},true);
 render();return ()=>{disposed=true;off?.();action.onclick=null;refresh.onclick=null;};
}
