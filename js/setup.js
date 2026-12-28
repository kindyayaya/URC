const $=s=>document.querySelector(s);let cloud,user;
const msg=t=>$('#result').textContent=t;
async function login(restore=false){
 $('#login').disabled=true;$('#bootstrap').hidden=true;
 try{user=restore?await cloud.adminCurrentUser():await cloud.adminLogin();if(!user){msg('請使用指定 Google 帳號登入。');return;}$('#identity').textContent=`Google 帳號：${user.email||'—'} ｜ Firebase UID：${user.uid}`;$('#logout').disabled=false;
 const uid=user.uid;const allowed=await cloud.adminAllowed();if((await cloud.adminCurrentUser())?.uid!==uid){$('#bootstrap').hidden=true;return;}$('#bootstrap').hidden=!allowed;
 msg(allowed?'管理權限驗證成功。可初始化空資料庫。':'未授權。請在 Firebase Console 建立 adminAccess/'+user.uid+'（enabled 為 boolean true），發布安全規則後登出再登入。');
 }catch(e){msg('登入／權限檢查失敗：'+e.message);$('#logout').disabled=false;}finally{$('#login').disabled=false;}
}
$('#login').addEventListener('click',()=>login());
$('#logout').addEventListener('click',async()=>{try{await cloud.adminLogout();user=null;$('#identity').textContent='';$('#bootstrap').hidden=true;$('#logout').disabled=true;msg('已登出。')}catch(e){msg(e.message)}});
$('#seed').addEventListener('click',async()=>{if(!confirm('僅初始化空資料庫，確定執行？'))return;$('#seed').disabled=true;try{let n=await cloud.seedArchive();msg(`初始化成功：${n} 筆副本／出團與一筆網站設定。返回收藏館即可確認。`)}catch(e){msg('初始化未完成：'+e.message)}finally{$('#seed').disabled=false}});
if(!globalThis.URC_FIREBASE_CONFIG){msg('尚未填寫 js/firebase-config.js；請依 README 設定。')}else{try{$('#project').textContent='Firebase 專案：'+URC_FIREBASE_CONFIG.projectId;cloud=await import('./firebase-cloud.js?v=v020b11h15');await cloud.observeAdminAuth(current=>{if(user&&current?.uid!==user.uid){user=null;$('#identity').textContent='';$('#bootstrap').hidden=true;$('#logout').disabled=true;msg('登入狀態已變更，請重新登入。');}});await login(true)}catch(e){msg('Firebase SDK 載入失敗：'+e.message)}}
