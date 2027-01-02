// Version pinned to Firebase's documented CDN distribution.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, setPersistence, browserLocalPersistence, browserSessionPersistence, onAuthStateChanged, signInWithCustomToken, GoogleAuthProvider, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { Timestamp, getFirestore, collection, doc, onSnapshot, getDocFromServer, getDocsFromServer, query, where, writeBatch, serverTimestamp, runTransaction } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js';
import {MESSAGE,playerMutation,parseMaintenance,archiveErrorText} from './maintenance-ui.js?v=v1300';
import {PUBLIC_CORE as core,loadPublicArchive,reuseOnNavigation} from './public-archive-cache.js?v=v1300';
const version='1.3.0';
// Compatibility for the two approved historical Chinese raid labels.
 // Reads expose the new display labels without silently modifying Firestore.
 // A later custom name chosen by the administrator is preserved.
function currentRaidLabels(raids){
 return raids.map(r=>{
  const old=String(r.nameZh??'').replace(/\s+/g,'');
  const name=r.raidId==='UWU'&&old==='絕神兵破壞作戰'?'絕 神兵破壞作戰':
   r.raidId==='TEA'&&['絕亞歷山大','絕亞歷山大討伐戰','絕亞歷山大殲滅戰'].includes(old)?'絕 亞歷山大殲滅戰':r.nameZh;
  return name===r.nameZh?r:{...r,nameZh:name};
 });
}

function config(){const c=globalThis.URC_FIREBASE_CONFIG;if(!c?.apiKey||!c?.projectId||!c?.appId||!c?.authDomain)throw Error('Firebase Web 設定不完整');return c;}
function make(name){const app=initializeApp(config(),name);return {app,auth:getAuth(app),store:getFirestore(app)};}
let main,admin;
let publicMaintenance=null;
export function observeMaintenance(callback,onError=()=>{},asAdmin=false){
 const ctx=asAdmin?(admin??=make('urc-admin')):(main??=make('urc-collector'));
 return onSnapshot(doc(ctx.store,'siteMeta','maintenance'),{includeMetadataChanges:true},snapshot=>{
  // A cached missing document must not be mistaken for a confirmed recovery.
  if(snapshot.metadata.fromCache)return;
  const state=parseMaintenance(snapshot);
  if(!asAdmin)publicMaintenance=state;
  callback(state);
 },onError);
}
export async function readMaintenance(asAdmin=false){
 const ctx=asAdmin?(admin??=make('urc-admin')):(main??=make('urc-collector'));
 const state=parseMaintenance(await getDocFromServer(doc(ctx.store,'siteMeta','maintenance')));
 if(!asAdmin)publicMaintenance=state;
 return state;
}
export function assertPlayerWritable(){
 if(publicMaintenance?.enabled)throw Error(MESSAGE);
}

export async function loadArchive({reusePublicCore=false}={}){
 main??=make('urc-collector');
 const metaRef=doc(main.store,'siteMeta','main');
 const readMeta=async()=>{
  const meta=await getDocFromServer(metaRef);
  if(!meta.exists())throw Error('尚未初始化正式資料庫，請由管理者完成 setup.html 設定。');
  const m=meta.data();if(m.schemaVersion!==1||!Array.isArray(m.jobGroups))throw Error('Firestore 資料格式不相容');
  return m;
 };
 const readCore=async()=>Object.fromEntries(await Promise.all(core.map(async name=>[
  name,(await getDocsFromServer(collection(main.store,name))).docs.map(d=>d.data())
 ])));
 const readKudos=async()=> (await getDocsFromServer(query(collection(main.store,'kudos'),where('published','==',true)))).docs.map(d=>d.data());
 const c=config();
 const {meta:m,rows,kudos}=await loadPublicArchive({
  readMeta,readCore,readKudos,getStorage:()=>globalThis.sessionStorage,
  key:'urc.public-core:'+JSON.stringify([c.projectId,c.appId]),version,Timestamp,
  reuse:reusePublicCore&&reuseOnNavigation(globalThis.performance)
 });
 const data={schemaVersion:1,restoreGeneration:m.restoreGeneration??0,coreContractVersion:m.coreContractVersion,storyContractVersion:m.storyContractVersion,siteVersion:version,jobGroups:m.jobGroups,restoredTeamRituals:m.restoredTeamRituals||{},memories:[],...rows,kudos};
 // A corrupted core dataset must not silently turn into an empty site.
 if(!data.raids.length)throw Error('正式資料庫沒有副本資料');
 return {...data,raids:currentRaidLabels(data.raids)};
}
export async function adventurerLogin(playerId,password,remember=true){
 main??=make('urc-collector');await main.auth.authStateReady();
 await setPersistence(main.auth,remember?browserLocalPersistence:browserSessionPersistence);
 const result=await capsuleCall('urcAccount',{action:'login',playerId,password});
 const user=(await signInWithCustomToken(main.auth,result.token)).user;
 await capsuleCall('urcAccount',{action:'session',playerId});return {uid:user.uid,playerId};
}
export async function adventurerSession(){
 main??=make('urc-collector');await main.auth.authStateReady();const u=main.auth.currentUser;if(!u)return null;
 const claims=(await u.getIdTokenResult()).claims;const playerId=claims.urcPlayer;
 if(u.isAnonymous||!playerId){await signOut(main.auth);return null;}
 try{await capsuleCall('urcAccount',{action:'session',playerId});return {uid:u.uid,playerId};}catch(e){await signOut(main.auth);throw e;}
}
export async function adventurerLogout(){if(main)await signOut(main.auth);}
export async function adventurerChange(playerId,password,newPassword){
 const result=await capsuleCall('urcAccount',{action:'change',playerId,password,newPassword});
 await signInWithCustomToken(main.auth,result.token);return true;
}
export async function adminLogin(){
 admin??=make('urc-admin');await admin.auth.authStateReady();
 await setPersistence(admin.auth,browserLocalPersistence);
 const provider=new GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 return (await signInWithPopup(admin.auth,provider)).user;
}
// Restore the isolated administrator session without showing a Google popup.
export async function adminCurrentUser(){
 admin??=make('urc-admin');await admin.auth.authStateReady();return admin.auth.currentUser;
}
export async function observeAdminAuth(callback){
 admin??=make('urc-admin');await admin.auth.authStateReady();return onAuthStateChanged(admin.auth,callback);
}
// Reuse the existing Google administrator session; never request login from the public page.
export async function adventureAdminAllowed(){
 admin??=make('urc-admin');await admin.auth.authStateReady();return adminAllowed();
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

// Admin client never reads or writes through the collector app. The rules enforce owner authorization.
export async function loadAdminArchive(){
 if(!await adminAllowed())throw Error('管理者未授權');
 const ref=doc(admin.store,'siteMeta','main'),before=await getDocFromServer(ref);
 if(!before.exists()||before.data().schemaVersion!==1)throw Error('請先完成首次初始化');
 const entries=await Promise.all(core.map(async name=>[name,(await getDocsFromServer(collection(admin.store,name))).docs.map(d=>d.data())]));
 const after=await getDocFromServer(ref),revision=before.data().adminRevision??0;
 if(!after.exists()||(after.data().adminRevision??0)!==revision)throw Error('資料剛被更新，請重新載入');
 const data={schemaVersion:1,restoreGeneration:before.data().restoreGeneration??0,coreContractVersion:before.data().coreContractVersion,storyContractVersion:before.data().storyContractVersion,jobGroups:before.data().jobGroups,revision,...Object.fromEntries(entries)};
 return {...data,raids:currentRaidLabels(data.raids)};
}
export async function commitAdminChanges(revision,action,form,requestId,restoreGeneration){
 return capsuleCall('urcCoreAdmin',{revision,action,form,requestId,restoreGeneration:restoreGeneration??0,contract:'CORE-1',storyContract:'STORY-1'},true);
}
export async function capsuleCall(name,data,asAdmin=false){
 const ctx=asAdmin?(admin??=make('urc-admin')):(main??=make('urc-collector'));
 await ctx.auth.authStateReady();
 if(asAdmin&&!await adminAllowed())throw Error('管理者未授權');
 if(!asAdmin&&playerMutation(name,data))assertPlayerWritable();
 try{return (await httpsCallable(getFunctions(ctx.app,'asia-east1'),name,{timeout:name==='urcBackup'?310000:90000})(data)).data;}
 catch(err){
  if(typeof err.message==='string')err.message=archiveErrorText(err.message);
  if(!asAdmin&&playerMutation(name,data)&&err.message?.includes(MESSAGE))window.dispatchEvent(new Event('urc-maintenance-blocked'));
  if(name==='urcKudos'&&err.message?.includes('全員通關'))err.message=err.message.replace('全員通關','團隊通關');
  throw err;
 }
}
