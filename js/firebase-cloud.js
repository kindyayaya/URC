// Version pinned to Firebase's documented CDN distribution.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, setPersistence, browserLocalPersistence, browserSessionPersistence, inMemoryPersistence, signInAnonymously, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, doc, getDocFromServer, getDocsFromServer, query, where, writeBatch, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
const core=['players','raids','raidMembers','collections','sessions','badgeDefinitions'];
const all=[...core,'memories','kudos'];
const version='0.1.0-alpha.2';
function config(){const c=globalThis.URC_FIREBASE_CONFIG;if(!c?.apiKey||!c?.projectId||!c?.appId||!c?.authDomain)throw Error('Firebase Web 設定不完整');return c;}
function make(name){const app=initializeApp(config(),name);return {auth:getAuth(app),store:getFirestore(app)};}
let main,admin;
export async function loadArchive(){
 main??=make('urc-collector');
 const meta=await getDocFromServer(doc(main.store,'siteMeta','main'));
 if(!meta.exists())throw Error('尚未初始化正式資料庫，請由管理者完成 setup.html 設定。');
 const m=meta.data();if(m.schemaVersion!==1||!Array.isArray(m.jobGroups))throw Error('Firestore 資料格式不相容');
 const entries=await Promise.all(all.map(async name=>{
  const ref=collection(main.store,name);
  const snap=await getDocsFromServer(core.includes(name)?ref:query(ref,where('published','==',true)));
  return [name,snap.docs.map(d=>d.data())];
 }));
 const data={schemaVersion:1,siteVersion:version,jobGroups:m.jobGroups,...Object.fromEntries(entries)};
 // A corrupted core dataset must not silently turn into an empty site.
 if(!data.raids.length)throw Error('正式資料庫沒有副本資料');
 return data;
}
export async function ensureAnonymous(remember=true){
 main??=make('urc-collector');await main.auth.authStateReady();
 await setPersistence(main.auth,remember?browserLocalPersistence:browserSessionPersistence);
 if(main.auth.currentUser&&!main.auth.currentUser.isAnonymous)await signOut(main.auth);
 const user=main.auth.currentUser||(await signInAnonymously(main.auth)).user;
 return user.uid;
}
// Exit clears the selected player in app.js. Keep anonymous technical UID to preserve
// continuity; it is not a player identity and has no direct write permissions.
export async function adminLogin(){
 admin??=make('urc-admin');await admin.auth.authStateReady();
 await setPersistence(admin.auth,inMemoryPersistence);
 const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 return (await signInWithPopup(admin.auth,provider)).user;
}
export async function adminAllowed(){
 const u=admin?.auth.currentUser;if(!u)return false;
 try{const s=await getDocFromServer(doc(admin.store,'adminAccess',u.uid));return s.exists()&&s.data().enabled===true;}catch(e){if(e.code==='permission-denied')return false;throw e;}
}
export async function adminLogout(){if(admin)await signOut(admin.auth);}
export async function seedArchive(){
 if(!await adminAllowed())throw Error('此 Google 帳號未被授權。');
 const m=doc(admin.store,'siteMeta','main');if((await getDocFromServer(m)).exists())throw Error('正式資料已初始化，不重複匯入。');
 const response=await fetch('data/archive.json',{cache:'no-cache'});if(!response.ok)throw Error('初始資料讀取失敗');
 const data=await response.json();if(data.schemaVersion!==1||data.players.length||data.collections.length||data.memories.length||data.kudos.length||data.badgeDefinitions.length||data.raidMembers.length)throw Error('初始資料不符合預期，拒絕寫入');
 const batch=writeBatch(admin.store);let n=0;
 for(const [name,id] of [['raids','raidId'],['sessions','sessionId']])for(const v of data[name]){batch.set(doc(admin.store,name,v[id]),v);n++;}
 batch.set(m,{schemaVersion:1,jobGroups:data.jobGroups,initializedAt:serverTimestamp()});
 // Security Rules allow create only. Any existing document causes the whole batch to fail.
 await batch.commit();return n;
}
