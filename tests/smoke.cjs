// Node-only logic/rendering smoke test. No browser layout or live Firebase assertions.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'js/app.js'),'utf8');
const read=name=>JSON.parse(fs.readFileSync(path.join(root,'data',name+'.json'),'utf8'));
function setup(search='',saved=null){
 const nodes=new Map();const get=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',textContent:'',value:'',checked:true,events:{},addEventListener(k,f){this.events[k]=f},showModal(){this.open=true},close(){this.open=false},focus(){},querySelector(){return get('sub')}});return nodes.get(s)};
 const local=new Map(),session=new Map();if(saved)local.set('urc.collector.v1.'+(new URLSearchParams(search).get('demo')==='1'?'demo':'archive'),saved);
 const store=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
 const errors=[];let doc={querySelector:get,addEventListener(k,f){this[k]=f}};
 const c=vm.createContext({document:doc,location:{search,href:'https://example.test/urc/'+search,origin:'https://example.test'},URL,URLSearchParams,localStorage:store(local),sessionStorage:store(session),console:{error:e=>errors.push(String(e))},fetch:async u=>({ok:true,json:async()=>read(u.includes('demo.json')?'demo':'archive')})});
 vm.runInContext(src.replace(/\ninit\(\);\s*$/,'\n'),c);return {c,get,local,session,errors,run:s=>vm.runInContext(s,c),async init(){await vm.runInContext('init()',c);assert.equal(errors.length,0,errors.join('\n'));return get('#app').innerHTML}};
}
(async()=>{let t=setup(),h=await t.init();assert.equal((h.match(/class="raid-card /g)||[]).length,7);assert.ok(h.indexOf('<h3>UWU</h3>')<h.indexOf('<h3>UCOB</h3>'));assert.ok(h.includes('IN PROGRESS'));
 t=setup('?raid=UWU');h=await t.init();assert.match(h,/破壞絕 究極武器之人/);assert.match(h,/>45</);assert.equal((h.match(/data-session=/g)||[]).length,6);assert.match(h,/全員通關日期與正式收藏名單待確認/);assert.match(h,/SEALED/);assert.equal(t.run('sessions("UWU").length'),20);let all=t.run('milestonesOnly=false; timeline(raidBy("UWU"))');assert.equal((all.match(/data-session=/g)||[]).length,20);t.run('sessionDetail("UWU-012")');assert.match(t.get('#detail-body').innerHTML,/參與名單尚待補充/);
 t=setup('?demo=1');h=await t.init();t.get('#player-input').value='不存在';t.get('#access-form').events.submit({preventDefault(){}});assert.match(t.get('#access-error').textContent,/找不到/);t.get('#player-input').value='測試團員 ST';t.get('#access-form').events.submit({preventDefault(){}});assert.equal(t.local.get('urc.collector.v1.demo'),'demo-st');assert.match(t.run('location.href'),/player=demo-st/);
 t=setup('?demo=1','demo-st');h=await t.init();assert.match(h,/測試團員 ST 的收藏館/);assert.match(h,/PERSONAL CLEAR/);t.get('#logout').events.click();assert.equal(t.local.size,0);
 t=setup('?player=demo-st&raid=UWU&demo=1');h=await t.init();assert.equal((h.match(/class="job lit"/g)||[]).length,2);assert.match(h,/badge-count">2</);assert.match(h,/URC-UWU-ST-01/);assert.match(h,/2 \/ 21 職業已點亮/);assert.equal(t.run('active'),null);assert.match(t.run('url("demo-st","UWU")'),/player=demo-st&raid=UWU&demo=1/);
 t=setup('?raid=UWU&demo=1','demo-st');h=await t.init();assert.match(h,/UNSEALED/);let m=t.run('filter="語錄";memoryPanel(raidBy("UWU"))');assert.match(m,/沒有突破的一天/);assert.doesNotMatch(m,/今天終於完成攻略/);t.run('sessionDetail("UWU-012")');assert.match(t.get('#detail-body').innerHTML,/沒有突破的一天/);
 t=setup('?player=demo-mt&raid=UWU&demo=1','demo-st');h=await t.init();assert.match(h,/data-give="demo-mt"/);t=setup('?player=demo-st&raid=UWU&demo=1','demo-st');h=await t.init();assert.doesNotMatch(h,/data-give=/);
 t=setup('?raid=TEA');assert.match(await t.init(),/收藏尚未解鎖/);t=setup('?player=bad');assert.match(await t.init(),/找不到玩家/);t=setup('?player=demo-st');assert.match(await t.init(),/找不到玩家/);
 let a=read('archive'),d=read('demo');assert.equal(a.players.length,0);assert.equal(a.collections.length,0);assert.equal(a.sessions.filter(s=>s.date).length,6);assert.equal(a.raids.find(r=>r.raidId==='UWU').teamClearDate,null);assert.equal(d.collections.length,5);assert.equal(new Set(d.collections.map(c=>c.collectionId)).size,d.collections.length);assert.equal(d.jobGroups.flatMap(g=>g.jobs).length,21);
 console.log('PASS: 4 route renderers, sort, 6/20 sessions, 45 days, title, ID lookup and local memory, logout, separate sample data, job lights, badges, filter, session details, self-kudos gate, locked/error routes, unknown actual roster.');
})().catch(e=>{console.error(e);process.exitCode=1});
