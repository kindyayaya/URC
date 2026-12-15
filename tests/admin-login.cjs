// UI control-flow simulation, not real browser persistence or Firestore rules.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('node:path').join(__dirname,'../js/admin.js'),'utf8').replace(/^import .*;\n/gm,'').replace("await import('./firebase-cloud.js')","mockCloud");
const owner={uid:'owner',email:'owner@example.test'}, data={revision:0,players:[],raids:[],sessions:[],collections:[],raidMembers:[],badgeDefinitions:[],jobGroups:[]};
async function boot(initial,allowed=true,loadFail=false){
 const nodes=new Map();const get=s=>{if(!nodes.has(s))nodes.set(s,{hidden:true,disabled:true,innerHTML:'',textContent:'',classList:{toggle(){}},addEventListener(){}});return nodes.get(s);};
 let user=initial,listener,popups=0,checks=0;
 const mockCloud={observeAdminAuth:async cb=>{listener=cb;cb(user)},adminCurrentUser:async()=>user,adminLogin:async()=>{popups++;user=owner;listener(user);return user},adminAllowed:async()=>{checks++;return allowed},loadAdminArchive:async()=>{if(loadFail)throw Error('offline');return data},adminLogout:async()=>{user=null;listener(null)}};
 const c=vm.createContext({document:{querySelector:get},mockCloud});await vm.runInContext('(async()=>{'+src+'})()',c);
 return {get,popups:()=>popups,checks:()=>checks,externalLogout:()=>{user=null;listener(null)},user:()=>user};
}
(async()=>{
 let t=await boot(owner);assert.equal(t.popups(),0);assert.ok(t.checks()>0);assert.equal(t.get('#workspace').hidden,false);assert.equal(t.get('#logout').disabled,false);t.externalLogout();assert.equal(t.get('#workspace').hidden,true);assert.equal(t.get('#identity').textContent,'');assert.equal(t.get('#logout').disabled,true);
 t=await boot(null);assert.equal(t.get('#workspace').hidden,true);await t.get('#login').onclick();assert.equal(t.popups(),1);assert.equal(t.get('#workspace').hidden,false);await t.get('#logout').onclick();assert.equal(t.user(),null);assert.equal(t.get('#workspace').hidden,true);
 t=await boot(owner,false);assert.equal(t.popups(),0);assert.equal(t.get('#workspace').hidden,true);assert.equal(t.user(),null);
 t=await boot(owner,true,true);assert.equal(t.get('#workspace').hidden,true);assert.equal(t.get('#logout').disabled,false);await t.get('#logout').onclick();assert.equal(t.user(),null);
 console.log('PASS: admin restored session without popup, authorization recheck, logout, external logout, denied session, network failure fail-closed. UI simulation only.');
})().catch(e=>{console.error(e);process.exitCode=1});
