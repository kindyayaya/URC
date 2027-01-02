import {STORY_VERSION,canonicalRaidId,raidRoots,storiesFor,newestStory,storyLabel,storyExists} from './story-model.js?v=v1300';
import {storyAdminHtml,bindStoryAdmin,unbindStoryAdmin} from './story-admin.js?v=v1300';
import {renderBackupCapacity} from './backup-capacity.js?v=v1300';
import {mountMaintenanceAdmin} from './maintenance-ui.js?v=v1300';
let stopMaintenance=null;
import {badgeArt,studio,bindStudio} from './badge-art.js?v=v1300';
import {inspectZip,exportBackup,downloadBackup,previewBackup,restoreBackup,canonical,MAX_DOCS} from './backup.js?v=v1300';
import {portraitImage,portraitButton,hydratePortraits,openPortraitEditor} from './portrait.js?v=v1300';
import {jobName} from './job-names.js?v=v1300';
import {evidence,firstParty,firstPartyCandidate,fellowshipConfig,resolveSessionPlayer,planImport,plan,ROLES,nextSession,previousParticipants,previousPlayerParticipation,jobsForRole,orderedSessionParticipants,memberKey,clearProfileDefaults,issuedCertificate} from './admin-model.js?v=v1300';
const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const deferred=new Set();
let importPreview=null,capsuleAdmin=null,kudosAdmin=null,accountView=null,adventureWriters=null;
let backupSource=null,backupPreview=null,backupSafety=null,backupHistory=null;
let cloud,db,tab='dashboard',busy=false,selection={},authorized=false,authorizedUid=null,hasAdminSession=false;
const tabs={dashboard:'總覽',players:'玩家管理',raids:'副本管理',stories:'故事管理',roster:'副本名單',sessions:'出團管理',clears:'通關管理',collections:'收藏內容',portraits:'肖像與銘牌',badges:'徽章管理',importSessions:'批次匯入',thanks:'致謝管理',capsule:'回憶管理',kudos:'讚譽管理',adventureWriters:'冒險手帳管理',backup:'備份與復原'};
const msg=(s,error=false)=>{$('#result').textContent=s;$('#result').classList.toggle('error',error)};
const btn=(label,cls='')=>`<button type="submit" class="button ${cls}">${esc(label)}</button>`;
const options=(arr,v)=>arr.map(x=>{let [a,b]=Array.isArray(x)?x:[x,x];return `<option value="${esc(a)}" ${String(a)===String(v??'')?'selected':''}>${esc(b)}</option>`}).join('');
const input=(n,l,v='',type='text',extra='')=>`<label>${esc(l)}<input name="${n}" type="${type}" value="${esc(v??'')}" ${extra}></label>`;
const area=(n,l,v='')=>`<label class="wide">${esc(l)}<textarea name="${n}" rows="3">${esc(v??'')}</textarea></label>`;
const select=(n,l,arr,v,extra='')=>`<label>${esc(l)}<select name="${n}" ${extra}>${options(arr,v)}</select></label>`;
const check=(n,l,v=false)=>`<label class="check wide"><input name="${n}" type="checkbox" ${v?'checked':''}>${esc(l)}</label>`;
const picker=(n,l,arr,v)=>`<label class="admin-picker">${esc(l)}<select data-pick="${n}">${options(arr,v)}</select></label>`;
const form=(action,fields,label,extra='',buttonClass='primary')=>`<form class="admin-form" data-action="${action}"><div class="admin-fields">${fields}</div>${extra}${btn(label,buttonClass)}</form>`;
const hidden=(n,v)=>`<input type="hidden" name="${n}" value="${esc(v)}">`;
const table=(headers,rows)=>rows.length?`<div class="admin-table"><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p class="admin-empty">尚無紀錄。</p>';
const pname=id=>db.players.find(p=>p.playerId===id)?.displayName||id;
const raidOptions=()=>(db.storyContractVersion===STORY_VERSION?raidRoots(db):db.raids).slice().sort((a,b)=>a.releaseOrder-b.releaseOrder).map(r=>[r.raidId,`${r.raidId} · ${r.nameZh}`]);
const playerOptions=()=>db.players.map(p=>[p.playerId,`${p.displayName} (${p.playerId})${p.active===false?' · 停用':''}`]);
const jobs=()=>db.jobGroups.flatMap(g=>g.jobs.map(j=>[j,jobName(j)]));
const jobOptions=(role,selected)=>{const {preferred,others}=jobsForRole(db,role);const opt=j=>`<option value="${j}" ${j===selected?'selected':''}>${esc(jobName(j))}</option>`;return `<option value="" ${!selected?'selected':''}>—</option>`+(preferred.length?`<optgroup label="${esc(role)} 常用職業">${preferred.map(opt).join('')}</optgroup><optgroup label="其他職業">${others.map(opt).join('')}</optgroup>`:others.map(opt).join(''));};
function currRaid(){
 const chosen=db.raids.find(r=>r.raidId===selection.raid);
 if(db.storyContractVersion!==STORY_VERSION)return chosen||db.raids.find(r=>r.raidId==='UWU')||db.raids[0];
 const root=raidRoots(db).find(r=>r.raidId===(selection.raidRoot||canonicalRaidId(chosen)))||raidRoots(db).find(r=>r.raidId==='UWU')||raidRoots(db)[0];
 if(!root)return null;
 const current=chosen&&canonicalRaidId(chosen)===root.raidId&&storyExists(chosen)?chosen:newestStory(db,root.raidId)||root;
 selection.raidRoot=root.raidId;selection.raid=current.raidId;return current;
}
const currPlayer=()=>db.players.find(p=>p.playerId===selection.player)||db.players[0];
function raidPicker(r){
 if(db.storyContractVersion!==STORY_VERSION)return picker('raid','選擇副本',raidOptions(),r?.raidId);
 const root=canonicalRaidId(r),ss=storiesFor(db,root);
 return picker('raidRoot','選擇副本',raidOptions(),root)+(ss.length?picker('raid','選擇故事',ss.map(x=>[x.raidId,storyLabel(db,x)]),r?.raidId):'<p class="muted">尚未建立故事，請先至故事管理。</p>');
}
const SESSION_CHOICE='urc.admin.session-choice.v1';
function saveSessionChoice(){try{localStorage.setItem(SESSION_CHOICE,JSON.stringify({raid:selection.raid,raidRoot:selection.raidRoot||canonicalRaidId(db.raids.find(r=>r.raidId===selection.raid))}))}catch{}}
function restoreSessionChoice(){try{const x=JSON.parse(localStorage.getItem(SESSION_CHOICE)||'null');if(x&&db){const r=db.raids.find(r=>r.raidId===x.raid),root=raidRoots(db).find(r=>r.raidId===x.raidRoot);if(root)selection.raidRoot=root.raidId;if(r&&(!x.raidRoot||canonicalRaidId(r)===x.raidRoot))selection.raid=r.raidId;else delete selection.raid;delete selection.session;}}catch{}}

const raidMembers=r=>db.raidMembers.filter(m=>m.raidId===r.raidId);
const colls=r=>db.collections.filter(c=>c.raidId===r.raidId);
const ss=r=>db.sessions.filter(s=>s.raidId===r.raidId).sort((a,b)=>a.sessionNumber-b.sessionNumber);
const strLines=a=>(a||[]).map(v=>typeof v==='string'?v:v.url||v.content||'').join('\n');
const linkVal=v=>typeof v==='string'?v:v?.url||'';
function portraits(){const p=currPlayer();if(!p)return '<h2>肖像與銘牌</h2><p>請先建立玩家。</p>';const cs=db.collections.filter(c=>c.playerId===p.playerId);const all=[...cs,...db.raidMembers.filter(m=>m.playerId===p.playerId&&m.collectionEligible&&(!cs.some(c=>c.raidId===m.raidId)||m.portraitDisplay?.version)).map(m=>({...m,preclear:true}))];const key=x=>x.preclear?'member:'+x.raidId:x.collectionId;const c=all.find(x=>key(x)===selection.portraitCollection);const safe=u=>{try{const v=new URL(u);return v.protocol==='https:'?esc(v.href):'';}catch{return ''}};const img=portraitImage(p,c,c?safe(c.firstClear?.portrait):'');return `<h2>肖像與銘牌</h2>${picker('player','選擇玩家',playerOptions(),p.playerId)}${picker('portraitCollection','肖像用途',[['','個人代表肖像'],...all.map(x=>[key(x),x.raidId+' · '+(x.preclear?'副本預設肖像':x.collectionId)])],c?key(c):'')}<p class="small muted">首次上傳的圖片私下備存，之後只保留目前展示版本；不會改寫初通關快照。玩家可自行更換，管理者可恢復初始上傳圖。</p><div class="admin-portrait-preview">${img||'<p class="muted">尚未上傳肖像</p>'}${portraitButton(p,c,c?'設定副本紀念肖像':'設定個人代表肖像')}</div>`;}
function dashboard(){return `<h2>典藏概況</h2><div class="stats">${[[db.players.length,'玩家及夥伴'],[db.raids.filter(r=>r.status==='cleared').length,'團隊通關副本'],[db.collections.length,'個人收藏'],[db.sessions.length,'出團紀錄']].map(([v,t])=>`<div class="stat"><strong>${v}</strong><span>${t}</span></div>`).join('')}</div><p>資料版本：${esc(db.revision)}。每次儲存會檢查資料版本；若另一個管理頁已修改，請重新讀取。</p>${table(['副本','狀態','收藏進度','出團'],db.raids.map(r=>[r.raidId,r.status==='locked'?'尚未攻略':r.status==='cleared'?teamDateLabel(r):'攻略中',r.rosterConfirmed?`${raidMembers(r).filter(m=>m.collectionEligible&&colls(r).some(c=>c.playerId===m.playerId)).length}/${raidMembers(r).filter(m=>m.collectionEligible).length}`:'名單待確認',ss(r).length]))}<p class="admin-warning">回憶、IP 與圖片上傳已開放驗收；自主領取需先確認實際通關配置。隊友讚譽已開放團隊通關副本；徽章由管理者設定。</p>`;}
function accountPanel(p){if(!p)return '';const v=accountView?.playerId===p.playerId?accountView:null;const id=hidden('playerId',p.playerId);return `<section class="panel"><h3>冒險者帳號</h3><p class="small muted">密碼至少4字元，不分英文大小寫；不強制首次改密碼。管理者無法查閱目前密碼。</p>${form('accountStatus',id,'查詢帳號狀態')}${v?`<p>${v.exists?(v.enabled?'已啟用':'已停用'):'尚未建立'} · 最近登入：${esc(v.lastLoginAt||'—')}</p>`:''}${form('accountSet',id+input('password','初始／重設密碼','','password','required minlength="4" maxlength="128" autocomplete="new-password"'),'設定密碼並啟用（撤銷舊登入）')}${v?.exists?form(v.enabled?'accountDisable':'accountEnable',id,v.enabled?'停用帳號':'重新啟用')+form('accountLegacy',id,'預覽舊匿名投稿，逐筆移轉') :''}${v?.entries?`<p>先與玩家核對作者及內容，確認才移轉。原內容、日期及照片不變。</p>${v.entries.map(m=>`<div class="panel"><p>${esc(m.raidId)} · ${esc(m.createdAt)} · ${m.imageCount} 張照片</p><p style="white-space:pre-wrap">${esc(m.content)}</p><p class="small muted">原 UID：${esc(m.ownerUid)} · ID：${esc(m.id)}</p>${form('accountMigrate',id+hidden('memoryId',m.id)+hidden('ownerUid',m.ownerUid)+hidden('revision',m.revision)+check('confirm','已確認為此玩家原本的投稿'),'移轉此筆管理權')}</div>`).join('')||'<p>沒有待移轉投稿。</p>'}`:''}</section>`;}
function players(){let p=db.players.find(x=>x.playerId===selection.editPlayer);return `<h2>玩家及協力夥伴</h2>${picker('editPlayer','新增或編輯玩家',[['','＋ 新增玩家'],...playerOptions()],p?.playerId||'')}${form('player',hidden('editExisting',p?'1':'')+input('playerId','永久代號（小寫英文、數字、_ 或 -）',p?.playerId,'text',p?'readonly':'required')+input('displayName','玩家 ID（登入時輸入）',p?.displayName,'text','required')+input('characterName','預設角色名稱（選填，未設定則自動帶入）',p?.characterName)+input('server','預設伺服器（選填）',p?.server)+select('memberType','身分',[['member','固團成員'],['companion','協力夥伴']],p?.memberType||'member')+input('joinedAt','加入日期（選填）',p?.joinedAt||'','date',p?'readonly':'')+area('aliases','舊 ID／別名（每行一個）',strLines(p?.aliases))+check('active','開放玩家身分互動',p?.active!==false)+check('personalArchiveEnabled','開放協力夥伴的個人典藏館',p?.personalArchiveEnabled===true),p?'儲存玩家':'新增玩家')}<p class="small muted">永久代號不可改；停用或轉為協力夥伴不刪除舊收藏。玩家名稱與別名不可重複。個人典藏館設定僅供已啟用的協力夥伴公開個人典藏館；固團成員維持既有個人典藏館，不影響手帳寫入權限及副本名單。轉為固團成員並儲存時，符合原全員同場通關條件的協力收藏將自動補登。預設角色名稱與伺服器供新通關帶入，不會修改既有通關快照。</p>${accountPanel(p)}${table(['永久代號','玩家 ID','身分','狀態'],db.players.map(p=>[p.playerId,p.displayName,p.memberType==='member'?'固團':'協力夥伴',p.active!==false?'啟用':'停用']))}${db.players.some(p=>p.playerId==='alpha2-test')?`<div class="admin-warning">Alpha.2 驗收使用的暫時測試玩家仍存在。${form('deleteTest','', '刪除 Alpha2測試（僅未被引用時）')}</div>`:''}`;}
function raids(){const storyMode=db.storyContractVersion===STORY_VERSION,r=(storyMode?raidRoots(db):db.raids).find(x=>x.raidId===selection.editRaid);return `<h2>副本管理</h2>${picker('editRaid','新增或編輯副本',[['','＋ 新增副本'],...raidOptions()],r?.raidId||'')}${form('raid',hidden('editExisting',r?'1':'')+input('raidId','永久副本代號（大寫英文）',r?.raidId,'text',r?'readonly':'required')+input('releaseOrder','官方推出順序',r?.releaseOrder??Math.max(0,...db.raids.map(r=>r.releaseOrder))+1,'number','required min="1"')+input('nameZh','中文名稱',r?.nameZh,'text','required')+input('nameEn','英文名稱',r?.nameEn,'text','required')+input('clearTitle','通關稱號',r?.clearTitle)+input('accent','主色',r?.accent||'#67d5bc','color')+(!storyMode?input('startDate','攻略起始日（空白代表尚未開始）',r?.startDate,'date'):'')+input('coverImage','封面圖片 HTTPS 網址',r?.coverImage,'url')+input('heroImage','副本主視覺 HTTPS 網址',r?.heroImage,'url')+(!storyMode?input('clearVideo','通關影片 HTTPS 網址',linkVal(r?.clearVideo),'url'):'')+area('description','攻略介紹',r?.description),r?'儲存副本':'新增副本')}${storyMode?'<p class="small muted">起始日與通關影片請至故事管理設定；新副本先建立故事才能登錄出團。</p>':'<p class="small muted">初通關與團隊通關日期由通關管理維護。圖片先支援網址，不直接上傳。</p>'}${table(['副本','起始日','初通關','團隊通關'],db.raids.map(r=>[r.raidId,r.startDate||'—',r.firstClearDate||'—',r.teamClearDate||'—']))}`;}
function fellowshipEditor(r){
 const members=raidMembers(r).filter(m=>m.collectionEligible),config=fellowshipConfig(db,r);
 if(!members.length||r.status==='locked')return '';
 if(members.length>ROLES.length)return '<h3>攻略夥伴代表配置</h3><p class="admin-warning">正式名單超過八人，無法設定單一八人隊伍。</p>';
 if(config&&config.source!=='manual')return `<h3>攻略夥伴代表配置</h3><p class="small muted">${config.source==='clear'?'首次全員通關':'最近完整出團'} · 第 ${esc(config.sessionNumber)} 場。此配置自動帶入，不改動個人初通關紀錄。</p>${table(['職位','玩家','職業'],config.lineup.map(x=>[x.role,pname(x.playerId),jobName(x.job)]))}`;
 const saved=new Map((config?.lineup||[]).map(x=>[x.playerId,x]));
 const fields=members.map((m,i)=>{
  const slot=saved.get(m.playerId);
  return `<div class="wide"><strong>${esc(pname(m.playerId))}</strong></div>${hidden('fp'+i,m.playerId)}${select('fr'+i,'職位',[['','請選擇'],...ROLES],slot?.role||'','required')}${select('fj'+i,'職業',[['','請選擇'],...jobs()],slot?.job||'','required')}`;
 }).join('');
 return `<h3>攻略夥伴代表配置</h3><p class="small muted">沒有完整出團配置時，可手動指定每位正式團員的職位與職業。只影響團隊頁面；若之後有完整出團配置，將優先使用實際紀錄。</p>${form('fellowshipLineup',hidden('raidId',r.raidId)+fields,'儲存代表配置')}`;
}
function roster(){let r=currRaid(),p=currPlayer();if(!r)return '<p>請先建立副本。</p>';if(db.storyContractVersion===STORY_VERSION&&!storyExists(r))return '<h2>尚未開始攻略</h2>'+raidPicker(r);let m=p&&raidMembers(r).find(x=>x.playerId===p.playerId);return `<h2>副本正式收藏名單</h2>${raidPicker(r)}<p class="admin-warning">目前 ${raidMembers(r).filter(m=>m.collectionEligible).length} 位納入團隊通關分母。名單變更後需重新確認；已通關團隊的收藏分母鎖定，仍可設定協力夥伴與互動權限；歷史收藏不刪除。</p>${p?picker('player','選擇玩家',playerOptions(),p.playerId)+form('roster',hidden('raidId',r.raidId)+hidden('playerId',p.playerId)+input('joinedDate','加入此攻略日期（選填）',m?.joinedDate||'','date')+(db.storyContractVersion===STORY_VERSION?check('collectionEligible','正式收藏資格（請至故事管理調整）',m?.collectionEligible===true).replace('type="checkbox"','type="checkbox" disabled'):check('collectionEligible','列入正式收藏名單及團隊通關分母',m?.collectionEligible??(p.memberType==='member')))+check('interactionAllowed','允許後續互動（供 alpha.4/5 使用）',m?.interactionAllowed??true),'儲存名單設定'):'<p>請先新增玩家。</p>'}${table(['玩家','收藏資格／分母','狀態','互動'],raidMembers(r).map(m=>[pname(m.playerId),m.collectionEligible?'列入':'不列入',m.status,m.interactionAllowed===false?'停用':'允許']))}${r.status!=='cleared'?form('confirmRoster',hidden('raidId',r.raidId)+check('confirm','我已確認本副本的所有正式收藏成員及分母'),r.rosterConfirmed?'重新確認名單':'確認正式名單'):'<p class="muted">此副本已完成團隊通關。</p>'}${fellowshipEditor(r)}`;}
function participantRow(i,x,rid,defaultRole=''){const val=x?.playerId?pname(x.playerId):x?.name||'',kind=val?resolveSessionPlayer(db,rid,x?.playerId||val)?.kind:'',role=x?.role||defaultRole;return `<div class="participant" data-participant-row><button type="button" class="button participant-grip" draggable="true" aria-label="拖曳排序；方向鍵可移動" title="拖曳排序（亦可使用上下方向鍵）">⠿</button><label><input list="session-players" name="p${i}" value="${esc(val)}" data-original-id="${esc(x?.playerId||'')}" data-original-label="${esc(val)}" aria-label="參與玩家 ${i+1}" placeholder="玩家名稱"><small data-player-kind>${esc(kind||'')}</small></label><select name="r${i}" aria-label="職位 ${i+1}">${options([['','—'],...ROLES],role)}</select><select name="j${i}" aria-label="職業 ${i+1}">${jobOptions(role,x?.job)}</select><button type="button" class="button" data-remove-participant aria-label="刪除配置列">×</button></div>`;}
function participantValue(el){return el.dataset.originalId&&el.value===el.dataset.originalLabel?el.dataset.originalId:el.value;}
function readParticipantRows(form){return [...form.querySelectorAll('[data-participant-row]')].map(row=>({playerId:participantValue(row.querySelector('input[name^=p]')),job:row.querySelector('select[name^=j]').value,role:row.querySelector('select[name^=r]').value})).filter(x=>x.playerId||x.job);}
function sessionEditor(){let r=currRaid();if(!r)return '<p>請先建立副本。</p>';if(db.storyContractVersion===STORY_VERSION&&!storyExists(r))return '<h2>尚未開始攻略</h2>'+raidPicker(r);let s=ss(r).find(x=>x.sessionId===selection.session),parts=s?(s.participants===null?null:orderedSessionParticipants(s)):previousParticipants(db,r.raidId),n=s?.sessionNumber??nextSession(db,r.raidId);let rows=Array.from({length:Math.min(32,Math.max(8,parts?.length||0,selection.sessionRows||0))},(_,i)=>{let x=parts?.[i];const role=x?.role||ROLES[i]||'';let job=x?.job||'';if(!s&&job&&role){const g=db.jobGroups.find(g=>g.jobs.includes(job));const ok=g&&((g.code==='TANK'&&['MT','ST'].includes(role))||(g.code==='HEALER'&&role.startsWith('H'))||(!['TANK','HEALER'].includes(g.code)&&role.startsWith('D')));if(!ok)job='';}return participantRow(i,x?{...x,role,job}:null,r.raidId,role)}).join('');return `<h2>出團與里程碑</h2>${raidPicker(r)}${picker('session','新增或編輯場次',[['','＋ 新增下一場'],...ss(r).map(x=>[x.sessionId,`第 ${x.sessionNumber} 場 · ${x.date||'日期待補'} · ${x.progress||''}`])],s?.sessionId||'')}${form('session',hidden('raidId',r.raidId)+input('sessionNumber','出團場次',n,'number','readonly')+input('date','日期（既有未知場次可留空）',s?s.date:'','date')+input('progress','攻略進度',s?.progress)+input('strategy','攻略方式',s?.strategy)+input('duration','出團時間（分鐘，選填）',s?.duration,'number','min="1"')+check('isMilestone','列為重要里程碑',s?.isMilestone)+area('videoLinks','影片 HTTPS 網址（每行一個）',strLines(s?.videoLinks))+check('unknown','參與名單尚未確認（不儲存下方名單）',parts==null),s?'儲存場次':'新增場次',`<h3>當次出團配置</h3><p class="small muted">新增預帶同一故事上一場的玩家、職位與職業，可手動調整。選玩家會自動帶入他上一場的職業，職位不自動改變。選職位後，職業選單上方先列該職位常用職業，橫線下方為其他職業。其他玩家儲存時加入感謝名單。</p><div class="party-ocr"><h4>截圖辨識配置</h4><p class="small muted">選擇或直接貼上（Ctrl+V）包含隊伍列表的遊戲截圖，自動辨識 ID 與職業圖示填入下方配置，填完請確認再儲存。截圖只在你的瀏覽器本機辨識，不上傳；第一次使用會下載 OCR 引擎並存入瀏覽器快取，之後不用重下。</p><div class="party-ocr-controls"><input type="file" accept="image/*" data-party-ocr-file aria-label="隊伍列表截圖"><button type="button" class="button" data-party-ocr>辨識截圖並填入配置</button></div><p class="small" data-party-ocr-status></p></div><div class="participant participant-head"><span></span><span>玩家</span><span>職位</span><span>職業</span><span>移除</span></div><datalist id="session-players">${db.players.map(p=>`<option value="${esc(p.displayName)}"></option>`).join('')}</datalist>${rows}<p><button type="button" class="button" data-add-participant>＋ 增加配置列</button></p>`)}${s?`<button type="button" class="button" data-delete-session="${esc(s.sessionId)}">刪除該場次</button>`:''}${table(['場次','日期','進度','名單'],ss(r).map(x=>[x.sessionNumber,x.date||'待補',x.progress||'—',x.participants===null?'待確認':`${x.participants?.length??0} 人`]))}`;}
function teamDateLabel(r){
 const win=firstParty(db,r);
 if(!r.teamClearSession)return '團隊通關';
 return win&&win.sessionNumber<=r.teamClearSession?'全員通關':'分批通關';
}
const partyTitle=w=>w.date+' · 第 '+w.sessionNumber+' 場';
function partyManagement(r){
 const win=firstParty(db,r);
 if(!win)return '';
 const candidates=db.sessions.filter(s=>s.raidId===r.raidId&&s.sessionId!==win.sessionId&&s.clearConfirmed)
  .map(s=>firstPartyCandidate({...db,sessions:[s]},r,win.lineup.map(x=>x.playerId))).filter(Boolean).sort((a,b)=>a.sessionNumber-b.sessionNumber);
 const history=(r.partyClearHistory||[]).slice().reverse();
 const panel=candidates.length?form('reassignParty',hidden('raidId',r.raidId)+hidden('previousSessionId',win.sessionId)+
  `<label class="wide">改指定場次<select required name="sessionId"><option value="">選擇原全員同場通關場次</option>${candidates.map(w=>`<option value="${esc(w.sessionId)}">${esc(partyTitle(w))}</option>`).join('')}</select></label>`+
  check('confirm','確認同步變更全員的金色雙框與全員通關里程碑，保留原始證書及出團紀錄'),'核對並重新指定'):'<p>沒有其他符合條件的場次。</p>';
 return `<h3>全員通關 · ${esc(partyTitle(win))}</h3><details><summary>重新指定全員通關場次</summary>${panel}</details>
 ${history.length?`<details><summary>變更紀錄（${history.length}）</summary>${table(['操作時間（臺灣）','原場次','新場次'],history.map(h=>[new Date(h.changedAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}),partyTitle(h.before),partyTitle(h.after)]))}</details>`:''}<hr>`;
}
function confirmedLineup(r,s){if(!s)return '';const win=firstParty(db,r);const parts=s.participants||[];if(!parts.length)return '<p class="notice">此場出席配置未知，可補齊出團管理或核對下方歷史補登。</p>';const checked=x=>(s.clearParticipants||[]).some(j=>j.playerId===x.playerId&&j.job===x.job&&j.role===x.role);return `<h3>確認實際通關配置</h3><p class="small">${win?'全員通關 · 第 '+esc(win.sessionNumber)+' 場 · '+esc(win.date)+'，金色雙框職業已固定。':'尚無全員通關紀錄。該副本全體正式團員同場確認通關後，全員同時取得金色雙框及並肩至終（協力夥伴不計入）。'}</p><p class="small muted">只勾選真正通關當下的配置（包含已登錄協力夥伴；野團不需填寫）。同場換職或替補請只選通關時的一位。確認後立即建立或追加合資格成員的正式收藏。</p>${form('confirmClearLineup',hidden('raidId',r.raidId)+hidden('clearSession',s.sessionNumber)+hidden('number',s.sessionNumber)+hidden('sessionNumber',s.sessionNumber)+parts.map((x,i)=>check('cl'+i,`${pname(x.playerId)} · ${jobName(x.job)} ${x.role}`,checked(x))).join('')+check('confirm','我確認本場成功通關，以上為實際通關配置'),s.clearConfirmed?'更新確認配置':'確認本場通關並建立收藏')}<p class="small muted">${s.clearConfirmed?'本場已確認':'本場尚未確認'} · 歷史收藏不會被覆寫。下方保留管理者補登入口。</p><hr>`;}
function clears(){let r=currRaid(),p=currPlayer();if(!r)return '<p>請先建立副本。</p>';if(db.storyContractVersion===STORY_VERSION&&!storyExists(r))return '<h2>尚未開始攻略</h2>'+raidPicker(r);let c=p&&colls(r).find(x=>x.playerId===p.playerId),s=ss(r).find(x=>String(x.sessionNumber)===String(selection.clearSession))||ss(r).filter(x=>x.date).at(-1),part=s?.participants?.find(x=>x.playerId===p?.playerId);const existingCompanion=p&&s&&!c&&raidMembers(r).some(m=>m.playerId===p.playerId&&m.status==='companion'&&!m.collectionEligible)&&(s.clearParticipants||[]).some(x=>x.playerId===p.playerId);let defaults=p&&s?clearProfileDefaults(db,p,s.date):{};let field=p&&s?hidden('raidId',r.raidId)+hidden('playerId',p.playerId)+hidden('clearSession',s.sessionNumber)+hidden('number',s.sessionNumber)+hidden('sessionNumber',s.sessionNumber)+input('clearDate','通關日期（依場次）',s.date,'date','readonly')+select('job','通關職業',[['','請選擇'],...jobs()],part?.job||'','required')+select('role','通關職位',[['','請選擇'],...ROLES],part?.role||'','required')+(!c?input('characterName','當時角色名稱',defaults.characterName,'text','required')+input('server','伺服器（選填）',defaults.server)+input('portrait','角色肖像 HTTPS 網址','','url'):'')+(!Array.isArray(s.participants)?check('attest','確認為符合資格的固團出團（名單未知時必要）'):''):'';return `<h2>個人及團隊通關</h2>${raidPicker(r)}${p?picker('player','選擇玩家',playerOptions(),p.playerId):'<p>請先新增玩家。</p>'}${s?picker('clearSession','通關場次',ss(r).map(x=>[x.sessionNumber,`第 ${x.sessionNumber} 場 · ${x.date||'日期待補'}`]),s.sessionNumber):'<p>請先建立出團紀錄。</p>'}${confirmedLineup(r,s)}${issuance(r,s)}${existingCompanion?'<p class="notice">此協力夥伴的配置已確認。如需轉正，請回到玩家管理儲存固團成員身分；符合原全員同場通關條件的收藏會自動補登。</p>':field?`<h3>${c?'追加職業收藏 · '+esc(c.collectionId):'首次個人通關'}</h3>${form(c?'jobClear':'firstClear',field,c?'追加職業':'登錄初通關並產生收藏編號')}`:''}<p class="small muted">角色名稱與伺服器依玩家設定或歷史通關資料預填，可在登錄前修改；未知伺服器留空。首次通關固定角色、職業、職位及編號。追加不同職業只點亮新職業，不另產生編號。</p>${table(['永久 ID','證書／舊編號','玩家','初通關','職業'],colls(r).map(c=>[c.collectionId,[c.certificate?.certificateNo,c.certificate?.legacyCertificateNo].filter(Boolean).join(' ／ ')||'—',pname(c.playerId),c.firstClear.clearDate,(c.jobClears||[]).map(j=>jobName(j.job)).join('、')]))}<hr>${partyManagement(r)}<h3>團隊通關</h3><p>${r.rosterConfirmed?'正式名單已確認':'正式名單待確認'} · ${raidMembers(r).filter(m=>m.collectionEligible&&colls(r).some(c=>c.playerId===m.playerId)).length} / ${raidMembers(r).filter(m=>m.collectionEligible).length} 位完成</p>${r.status==='cleared'?`<p>已${teamDateLabel(r)}：${esc(r.teamClearDate)} · 第 ${esc(r.teamClearSession)} 場</p>`:'全體正式團員通關後自動完成。'}`;}
function collections(){let c=db.collections.find(x=>x.collectionId===selection.collection)||db.collections[0];return `<h2>個人收藏展示內容</h2>${c?picker('collection','選擇收藏',db.collections.map(x=>[x.collectionId,`${x.collectionId} · ${pname(x.playerId)}`]),c.collectionId)+`<p class="admin-warning">初通關快照及收藏編號固定：${esc(c.collectionId)} · ${esc(c.firstClear.characterName)} · ${esc(jobName(c.firstClear.job))} · ${esc(c.firstClear.clearDate)}</p>`+form('collectionDetails',hidden('collectionId',c.collectionId)+input('clearVideo','通關影片 HTTPS 網址',linkVal(c.clearVideo),'url')+input('personalDays','個人攻略天數（選填）',c.personalDays,'number','min="0"')+input('personalSessionCount','初通關前出團次數（選填）',c.personalSessionCount,'number','min="0"')+area('gallery','照片 HTTPS 網址（每行一個）',strLines(c.gallery))+area('quotes','個人語錄（每行一則）',strLines(c.quotes)),'儲存展示內容'):'<p>尚無個人收藏，請先登錄初通關。</p>'}`;}
const badgePreview=b=>badgeArt(b.icon,b.scope||'universal',b,db.badgeIcons||[]);
const badgeOrder=(a,b)=>(a.sortOrder||0)-(b.sortOrder||0)||a.badgeId.localeCompare(b.badgeId);
function badgePreviewGallery(){
 return `<div class="badge-head"><h2>徽章預覽</h2><button class="button" type="button" data-edit-badge="">＋ 新增徽章</button></div>
 <p class="small muted" data-order-status role="status">點選徽章編輯，拖曳把手可自動儲存順序。鍵盤可用方向鍵移動。</p>
 <div class="admin-badge-gallery" data-shelf>${[...db.badgeDefinitions].sort(badgeOrder).map(b=>`<article class="admin-badge-tile" data-tile="${esc(b.badgeId)}"><button type="button" class="badge-grip" aria-label="移動 ${esc(b.nameZh)}">⠿</button><button type="button" data-edit-badge="${esc(b.badgeId)}" aria-pressed="${selection.badge===b.badgeId}"><span class="badge-icon">${badgePreview(b)}</span><strong>${esc(b.nameZh)}</strong><small>${esc(b.scope==='raid'?b.raidId:'通用')}${b.active===false?' · 已停用':''}</small></button></article>`).join('')}</div>`;
}
function badges(){
 const b=db.badgeDefinitions.find(x=>x.badgeId===selection.badge);
 return `${badgePreviewGallery()}<h3 id="editing-badge" tabindex="-1">${b?'編輯徽章':'新增徽章'}</h3>
 ${form('badge',studio(b||{},db.badgeIcons)+hidden('editExisting',b?'1':'')+input('badgeId','永久徽章代號',b?.badgeId,'text',b?'readonly':'required')+input('nameEn','英文名稱',b?.nameEn)+input('category','分類',b?.category)+select('scope','適用範圍',[['universal','通用'],['raid','副本專屬']],b?.scope||'universal')+select('raidId','適用副本',[['','—'],...raidOptions()],b?.raidId)+input('sortOrder','排序',b?.sortOrder??Math.max(0,...db.badgeDefinitions.map(x=>x.sortOrder||0))+1,'number','min="0" max="9999"')+(b?select('history','既有授予紀錄',[['sync','同步更新至新樣式與內容'],['preserve','保留原有樣式與內容']],'sync'):'')+check('active','開放此徽章',b?.active!==false),'儲存徽章')}
 ${b?form('badgeDelete',hidden('badgeId',b.badgeId),'永久刪除（僅限未授予）'):''}
 <details class="studio-tools"><summary>管理 SVG 素材與首發徽章</summary><h3>匯入 SVG 素材</h3><p class="small muted">使用 24 × 24 viewBox 的純 path SVG，匯入後所有玩家可選；素材代號不可修改。禁止腳本、外部資源、文字、樣式及其他元素。</p>${form('badgeIconImport',input('iconId','素材代號（svg- 開頭）','svg-','text','required')+input('name','素材名稱','','text','required')+'<label class="wide">SVG 檔案<input type="file" name="svgFile" accept=".svg,image/svg+xml"></label>'+area('svg','或貼上 SVG 原始碼',''),'匯入素材')}${form('seedOfficialBadges','','建立首發正式徽章（僅新增缺少項目）')}</details>`;
}
function importSessions(){const p=importPreview;const fmt=a=>a.map(x=>`${pname(x.playerId)} ${x.role}/${jobName(x.job)}`).join('、')||'—';return `<h2>攻略資料批次匯入</h2><p>選擇 URC JSON 檔，先預覽再寫入。未登錄角色列為致謝；已登錄但未加入副本名單會停止匯入。匯入不建立玩家、收藏或通關資格。</p>${form('previewImport','<label class="wide">匯入 JSON <input type="file" name="file" accept=".json,application/json" required></label>','讀取及預覽')}${p?`<hr><h3>預覽：${esc(p.raidId)} · ${p.preview.length} 場</h3><p>新增 ${p.preview.filter(x=>x.oldNumber==null).length} 場；更新 ${p.preview.filter(x=>x.oldNumber!=null).length} 場；待致謝 ${p.unmatched.length} 人。尚未寫入。</p>${p.warnings.map(w=>`<p class="admin-warning">${esc(w)}</p>`).join('')}${table(['場次／原場次','日期','進度','匯入配置','待致謝','影片數','既有資料差異'],p.preview.map(x=>[`${x.n} / ${x.oldNumber??'新增'}`,x.d,x.progress,fmt(x.participants),x.guests.join('、'),x.videos,x.conflicts.join('；')+(x.conflicts.some(c=>c.includes('配置'))?'；原：'+fmt(x.oldParticipants):'')]))}<h3>新增或合併致謝</h3>${table(['角色','本批場次數'],p.unmatched.map(x=>[x.name,x.count]))}<p class="small muted">若角色不應列入致謝，請先在玩家管理設定別名、更新副本名單後重新預覽，或匯入後到致謝管理移除。既有影片合併保留；空白文字不覆蓋既有文字。匯入名單取代既有配置，請檢查差異。</p>${form('commitImport',check('confirm','我已檢查場次修正、配置及致謝名單，同意依預覽更新資料'),'確認匯入正式資料')}`:''}`;}
function thanks(){const r=currRaid();if(!r)return '<p>請先建立副本。</p>';if(db.storyContractVersion===STORY_VERSION&&!storyExists(r))return '<h2>尚未開始攻略</h2>'+raidPicker(r);const ts=(r.specialThanks||[]).map(x=>typeof x==='string'?{name:x,sessionIds:[]}:x);return `<h2>副本致謝名單</h2>${raidPicker(r)}<p class="small muted">每行一位角色，可手動新增或移除。名稱調整視為新名稱，舊名稱的場次關聯不自動轉移。重匯原始檔可能重新加入已移除的名稱。前台不顯示次數；已登錄協力夥伴依副本名單另行顯示。</p>${form('thanks',hidden('raidId',r.raidId)+area('names','致謝角色名稱（每行一個）',ts.map(t=>t.name).join('\n')),'儲存致謝名單')}${table(['角色','參與場次','次數'],ts.map(t=>[t.name,(t.sessionIds||[]).map(id=>db.sessions.find(s=>s.sessionId===id)?.sessionNumber??id).sort((a,b)=>a-b).join('、'),(t.sessionIds||[]).length]))}`;}
function capsule(){const r=currRaid();if(!r)return '<p>請先建立副本。</p>';if(db.storyContractVersion===STORY_VERSION&&!storyExists(r))return '<h2>尚未開始攻略</h2>'+raidPicker(r);const d=capsuleAdmin?.raidId===r.raidId?capsuleAdmin:null;return `<h2>回憶與私人管理紀錄</h2>${raidPicker(r)}<p class="admin-warning">此區僅供指定管理者主動查閱，包含未解封回憶及私人 IP。勿公開或截圖分享私人資訊。</p>${form('capsuleLoad',hidden('raidId',r.raidId),'讀取本副本回憶（含封存）')}${d?`<p>${d.posts.length} 則回憶 · ${esc(d.status)}</p>${d.posts.map(m=>`<section class="panel"><h3>${esc(pname(m.playerId))} · ${esc(m.createdAt)}</h3><p>${esc(m.memoryId)}${m.parentId?' · 追加回顧':''}</p><p style="white-space:pre-wrap">${esc(m.content)}</p><p>${(m.videoLinks||[]).map(x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password?`<a href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(u.hostname)} ↗</a>`:''}catch{return ''}}).filter(Boolean).join(' · ')}</p>${Array.from({length:m.imageCount},(_,i)=>`<button type="button" class="button" data-admin-photo="${esc(m.memoryId)}" data-index="${i}">查看照片 ${i+1}</button>`).join('')}${form('capsuleEdit',hidden('memoryId',m.memoryId)+hidden('raidId',r.raidId)+hidden('playerId',m.playerId)+hidden('revision',m.revision)+area('content','修正文字',m.content)+select('category','分類',['','照片','影片','迷因','語錄','故事'],m.category)+select('sessionId','出團場次',[...(m.associationState==='pending'?[[':keep','第'+m.pendingSessionNumber+'場・待建立']]:[]),['','不指定'],...ss(r).map(s=>[s.sessionId,`第 ${s.sessionNumber} 場`])],m.associationState==='pending'?':keep':m.sessionId)+area('videoLinks','相關連結（HTTPS，每行一個，最多5個）',(m.videoLinks||[]).join('\n')),'儲存修正（保留照片）')}${form('capsuleDelete',hidden('memoryId',m.memoryId)+hidden('raidId',r.raidId)+hidden('playerId',m.playerId)+hidden('revision',m.revision),'移除回憶')}</section>`).join('')}${form('capsuleAudit',hidden('raidId',r.raidId),'查閱90天內私人 IP 紀錄（含讚譽）')}${d.audit?`<h3>私人 IP 紀錄</h3>${d.audit.truncated?'<p>達本版1000筆查詢上限。</p>':''}${table(['時間','操作','玩家','IP（連線觀測值）','匿名/管理 UID','操作對象 ID'],d.audit.entries.map(x=>[x.createdAt,x.action,pname(x.playerId),x.ip||'未取得',x.uid,x.memoryId]))}`:''}`:''}`;}
function kudos(){const r=currRaid();if(!r)return '<p>請先建立副本。</p>';if(db.storyContractVersion===STORY_VERSION&&!storyExists(r))return '<h2>尚未開始攻略</h2>'+raidPicker(r);const d=kudosAdmin?.raidId===r.raidId?kudosAdmin:null;return `<h2>隊友讚譽管理</h2>${raidPicker(r)}<p class="small muted">管理者可以隱藏或恢復不當讚譽；保留授予紀錄，不改寫隊友原話。隱藏後不公開、不計入徽章數，仍保留去重資格。私人 IP 在回憶管理查閱。</p>${form('kudosLoad',hidden('raidId',r.raidId),'讀取本副本讚譽（含隱藏）')}${d?`<p>${d.entries.length} 筆紀錄${d.truncated?'（達1000筆顯示上限）':''}</p>${d.entries.map(k=>`<section class="panel"><h3>${esc(pname(k.senderId))} → ${esc(pname(k.receiverId))}</h3><p class="small muted">${esc(k.createdAt)} · ${k.published?'公開':'已隱藏'}</p><p>${k.customBadge?'自創：'+esc(k.customBadge.icon)+' '+esc(k.customBadge.name)+' — '+esc(k.customBadge.description):(k.badgeIds||[]).map(id=>esc(k.badgeSnapshots?.[id]?.nameZh||db.badgeDefinitions.find(b=>b.badgeId===id)?.nameZh||id)).join('、')}</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(k.message||'未附留言')}</p>${k.customBadge?form('badgeCustomEdit',hidden('raidId',r.raidId)+hidden('kudosId',k.kudosId)+studio(k.customBadge,db.badgeIcons,'correction'),'管理者修正自創徽章'):''}${form(k.published?'kudosHide':'kudosRestore',hidden('raidId',r.raidId)+hidden('kudosId',k.kudosId),k.published?'隱藏讚譽':'恢復公開')}</section>`).join('')}`:''}`;}
let lastExport,exportRequest=0,mediaNotice='';
let backupCapacity=null,capacityLoading=false,capacityError=false,capacityRequest=0;
function resetCapacity(){capacityRequest++;backupCapacity=null;capacityLoading=false;capacityError=false;}
function capacityContents(){return renderBackupCapacity(backupCapacity,{loading:capacityLoading,error:capacityError});}
function drawCapacity(){const panel=$('#backup-capacity');if(panel)panel.innerHTML=capacityContents();}
async function refreshCapacity(){
 if(!authorized||tab!=='backup'||capacityLoading)return;
 const id=++capacityRequest,uid=authorizedUid;
 capacityLoading=true;capacityError=false;backupCapacity=null;drawCapacity();
 try{
  const data=await cloud.capsuleCall('urcBackup',{action:'capacity'},true);
  if(id!==capacityRequest||!authorized||uid!==authorizedUid||tab!=='backup')return;
  if(!data||!Number.isSafeInteger(data.documents)||!data.limits||!data.checkedAt)throw Error('容量資料格式錯誤');
  backupCapacity=data;
 }catch{
  if(id!==capacityRequest||!authorized||uid!==authorizedUid||tab!=='backup')return;
  capacityError=true;
 }finally{
  if(id===capacityRequest&&authorized&&uid===authorizedUid&&tab==='backup'){capacityLoading=false;drawCapacity();}
 }
}

function exportLabel(){
 if(lastExport===undefined)return '讀取中…';
 if(lastExport===null)return '尚無成功匯出紀錄';
 if(!Number.isFinite(Date.parse(lastExport)))return '無法讀取，請重新讀取操作紀錄';
 return new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',dateStyle:'medium',timeStyle:'medium',hourCycle:'h23'}).format(new Date(lastExport))+'（臺北時間）';
}
async function refreshExport(){
 const id=++exportRequest,uid=authorizedUid;
 let value,notice='';
 try{const data=await cloud.capsuleCall('urcBackup',{action:'latestExport'},true);value=data.createdAt;notice=data.notice||'';}
 catch{value='error';}
 if(id!==exportRequest||!authorized||uid!==authorizedUid||tab!=='backup')return;
 mediaNotice=notice;lastExport=value===undefined?'error':value;
 const label=$('#lastExport');if(label)label.textContent=exportLabel()+mediaNotice;
}
const backupModes=[['check','僅檢查（不寫入）'],['missing','補充遺失資料（不覆蓋）'],['overlay','完整復原（覆蓋同 ID、不刪除額外資料）']];
const backupLabels={players:'玩家',raids:'副本',raidMembers:'副本名單',sessions:'出團',collections:'收藏',badgeDefinitions:'徽章',badgeIcons:'徽章素材',memories:'回憶',kudos:'讚譽',portraitAssets:'肖像檔案資料'};
const backupStatuses={protected:'所有權不同，保留現況',added:'新增／缺少',identical:'相同',conflict:'內容不同',missing:'圖片缺少'};
function backup(){const p=backupPreview,b=backupSafety,h=backupHistory;const chosen=p&&p.mode!=='check',blocked=p?.mediaStatus.some(x=>x.target&&x.status==='conflict');return `<div class="backup-admin"><h2>備份與復原</h2><p class="muted">保存典藏館的歷史資料、封存回憶、所有 Firebase 肖像（含初始原圖）及回憶圖片。僅授權管理者可操作。</p><p class="admin-warning">備份含私人封存內容與回憶所有權識別碼，ZIP 未加密，請離線妥善保存，切勿公開。外部連結僅保存網址；不包含登入帳密、驗證憑證、IP 或管理權限。復原前請暫停其他管理者及玩家操作。</p><section id="backup-capacity" class="panel capacity-panel">${capacityContents()}</section><div class="backup-cards"><section class="panel"><h3>建立完整備份</h3><p class="small muted">最近成功完整匯出：<span id="lastExport" aria-live="polite">${esc(exportLabel()+mediaNotice)}</span><br>匯出成功不代表已下載或保存，請確認本機檔案。</p><p>匯出 ZIP（archive.json、manifest.json、原始圖片）。若有任何檔案缺失或資料在備份期間異動，會停止而不交付不完整的正式備份。</p>${form('backupExport','','建立並下載 ZIP')}</section><section class="panel"><h3>檢查及復原資料</h3><p>選擇同一 Firebase 專案的 URC 原始 ZIP，預設僅檢查。上限 ${MAX_DOCS.toLocaleString('en-US')} 筆文件、300 張圖片、150 MiB 圖片總量及 4 MiB 資料 JSON。請勿重新壓縮。</p>${form('backupPreview',`<label>URC 備份檔<input name="file" type="file" accept=".zip,application/zip" required></label>`+select('mode','操作模式',legacy()?backupModes.slice(0,1):backupModes,'check'),'檢查備份與比對')}</section></div>
${p?`<section class="panel">${legacy()?'<p class="admin-warning">舊版備份，僅供查閱及比對</p>':''}<h3>復原預覽（尚未寫入紀念資料）</h3><p>備份建立：${esc(backupSource.manifest.createdAt)} · ${esc(backupSource.archive.project)} · SHA-256 完整性通過（非數位簽章）</p><p>目前選擇：${esc(backupModes.find(x=>x[0]===p.mode)?.[1])}</p><div class="backup-stat-grid">${[['缺少文件',p.summary.added],['相同文件',p.summary.identical],['內容不同',p.summary.conflict],['保留額外文件',p.summary.retained]].map(([l,n])=>`<div class="backup-stat"><strong>${esc(n)}</strong><span>${esc(l)}</span></div>`).join('')}</div><p class="small muted">${p.mode==='overlay'?'覆蓋會整份取代同 ID 文件，可能移除備份後新增的職業、通關等內嵌紀錄。其他新增文件及所有權不同的回憶會保留。':p.mode==='missing'?'補充模式保留現有文件；只新增缺少的文件及補回相符文件的遺失圖片。':'僅檢查不寫入資料庫或圖片。'} ${p.metaChanged?'職業群組設定亦將依備份更新。':''}</p>${chosen?'<p class="small muted">復原容量依目前可核對的資料檢查，ZIP 實際大小於匯出時確認（上限 156 MiB）。</p>':''}${(p.warnings||[]).map(w=>`<p class="admin-warning">${esc(w)}</p>`).join('')}<details><summary>查看逐筆資料差異（${p.details.length}）</summary><div class="backup-table">${table(['分類','永久識別碼','狀態'],p.details.map(x=>[backupLabels[x.collection]||x.collection,x.id,backupStatuses[x.status]||x.status]))}</div></details><details><summary>查看圖片差異（${p.mediaStatus.length}）</summary><div class="backup-table">${table(['原始圖片路徑','狀態','本次復原'],p.mediaStatus.map(x=>[x.path,backupStatuses[x.status]||x.status,x.target?'納入':'不納入']))}</div></details><p>圖片：${p.mediaStatus.filter(x=>x.status==='missing').length} 張缺少、${p.mediaStatus.filter(x=>x.status==='conflict').length} 張不同、${p.mediaStatus.filter(x=>x.status==='identical').length} 張相同。</p>${form('backupRecheck',select('mode','切換模式並重新預覽',legacy()?backupModes.slice(0,1):backupModes,p.mode),'重新比對')}${blocked?'<p class="admin-warning">本次復原有同路徑不同內容的圖片，禁止覆蓋；請先人工查明原因。</p>':''}${chosen&&!blocked?`<h3>步驟二：建立復原前安全備份</h3><p>系統將重新讀取現有資料並下載安全備份；若現有資料已異動須重新預覽。若現場已缺少圖片，安全備份會明確標記為不完整，僅供人工保存。</p>${form('backupSafety','','建立並下載復原前備份')}${b?`<p class="admin-warning">安全備份已建立：${esc(b.filename)}。${b.manifest.complete?'完整性已檢查。':'注意：現場已有 '+b.manifest.missing.length+' 張缺少圖片，安全備份不完整，請保留其他原始備份。'}</p><button type="button" class="button" data-backup-redownload>再次下載安全備份</button>${p.mode==='overlay'&&!b.manifest.complete?'<p class="admin-warning">安全備份不完整，禁止覆蓋。請切換至補充模式修復缺圖，再重新預覽。</p>':`<h3>步驟三：確認復原</h3>${form('backupCommit',check('confirm','我已確認安全備份下載完成、檢查差異，並同意依所選模式復原。')+input('confirmText',p.mode==='overlay'?'輸入「覆蓋」確認完整復原':'輸入「復原」確認補充資料','','text','required autocomplete="off"'),'執行復原')}`}`:''}`:''}</section>`:''}
<section class="panel"><h3>備份及復原紀錄</h3><p class="small muted">最多顯示最近 30 筆伺服器完成紀錄。建立紀錄不表示瀏覽器已成功儲存檔案。</p>${form('backupHistory','','重新讀取操作紀錄')}${h?table(['時間','操作','文件','圖片','缺少圖片'],h.entries.map(x=>[x.createdAt,x.type==='restore'?`復原（新增 ${x.added}／覆蓋 ${x.overwritten}）`:x.type==='restorePending'?'復原已準備（未確認完成）':x.type==='safetyExport'?'復原前安全備份':'完整備份',x.records??'—',x.media??'—',x.missing??0])):''}</section></div>`;}
function adventureWriterPanel(){
 const list=adventureWriters,players=db.players.slice().sort((a,b)=>(a.memberType==='member'?0:1)-(b.memberType==='member'?0:1)||a.displayName.localeCompare(b.displayName,'zh-Hant'));
 const allowed=new Set((list||[]).filter(x=>x.enabled).map(x=>x.playerId));
 return `<p class="muted">設定哪些玩家可寫入冒險手帳。玩家仍須使用自己的冒險者帳號登入；撤銷權限不會刪除既有紀錄。</p>
 <section class="panel"><h3>玩家寫入權限</h3>${form('adventureWriterLoad','','重新讀取權限')}
 ${list===null?'<p class="muted">尚未讀取權限名單。</p>':players.length?`<div class="admin-table"><table><thead><tr><th>玩家 ID</th><th>身分</th><th>寫入權限</th><th>操作</th></tr></thead><tbody>${players.map(p=>{
  const enabled=allowed.has(p.playerId);
  return `<tr><td>${esc(p.displayName)}</td><td>${p.memberType==='member'?'固團成員':'協力夥伴'}${p.active===false?'（停用）':''}</td><td><span class="adv-writer-status ${enabled?'enabled':'disabled'}">${enabled?'已授權':'未授權'}</span></td><td>${p.active===false&&!enabled?'—':form('adventureWriterSet',hidden('targetPlayerId',p.playerId)+hidden('enabled',String(!enabled)),enabled?'撤銷權限':'授予權限','',enabled?'adv-writer-revoke':'adv-writer-grant')}</td></tr>`;
 }).join('')}</tbody></table></div>`:'<p class="admin-empty">尚無玩家。</p>'}</section>`;
}
async function fetchAdventureWriters(){
 const result=await cloud.capsuleCall('urcAdventureWrite',{contract:'ADV-1',action:'adminListWriters',requestId:crypto.randomUUID()},true);
 if(!Array.isArray(result?.writers))throw Error('權限名單格式錯誤');
 if(authorized)adventureWriters=result.writers;
}
async function loadAdventureWriters(){
 if(busy||!authorized)return;
 lock(true);try{await fetchAdventureWriters();if(authorized){render();msg('已讀取冒險手帳權限名單。');}}
 catch(e){if(authorized){adventureWriters=null;render();msg('權限名單讀取失敗：'+e.message,true);}}finally{lock(false);}
}
const ADV_ROLES=['MT','ST','H1','H2','D1','D2','D3','D4'];
const ADV_JOBS=['騎士','戰士','暗黑騎士','絕槍戰士','白魔道士','占星術師','學者','賢者','武僧','龍騎士','忍者','武士','奪魂者','毒蛇劍士','吟遊詩人','機工士','舞者','黑魔道士','召喚士','赤魔道士','繪靈法師'];
let advPages=null,advTab='runs',advPageId='',advRunId='',advNoteId='',advMergeSource='',advMergeTarget='',advMergePlan=null;
const advPage=()=>advPages?.find(p=>p.pageId===advPageId);
const advRun=()=>advPage()?.runs.find(r=>r.runId===advRunId);
const advSorted=p=>[...(p?.runs||[])].sort((a,b)=>b.date.localeCompare(a.date));
const advLabel=p=>p.category+' · '+p.dutyName;
const advOptions=()=>advPages?.map(p=>[p.pageId,advLabel(p)])||[];
const advCall=(data,requestId=crypto.randomUUID())=>cloud.capsuleCall('urcAdventureWrite',{contract:'ADV-1',requestId,...data},true);
function resetAdventureAdmin(){advPages=null;advMergePlan=null;advNoteId='';adventureWriters=null;}
async function fetchAdventurePages(){
 const result=await cloud.capsuleCall('urcAdventureList',{},true);
 if(!Array.isArray(result?.pages)||result.pages.some(p=>!Array.isArray(p.runs)||!Array.isArray(p.notes)))throw Error('冒險手帳資料格式錯誤');
 if(!authorized)return;
 advPages=result.pages.slice().sort((a,b)=>a.category.localeCompare(b.category,'zh-Hant')||a.dutyName.localeCompare(b.dutyName,'zh-Hant'));
 if(!advPage())advPageId=advPages[0]?.pageId||'';
 if(!advRun())advRunId='';
 if(!advPages.some(p=>p.pageId===advMergeTarget))advMergeTarget=advPages[0]?.pageId||'';
 if(!advPages.some(p=>p.pageId===advMergeSource&&p.pageId!==advMergeTarget&&p.category===advPages.find(x=>x.pageId===advMergeTarget)?.category))advMergeSource=advPages.find(p=>p.pageId!==advMergeTarget&&p.category===advPages.find(x=>x.pageId===advMergeTarget)?.category)?.pageId||'';
}
function advButton(action,label,extra='',cls=''){return '<button type="button" class="button '+cls+'" data-adv-admin="'+action+'" '+extra+'>'+esc(label)+'</button>';}
function advNote(n,runId=''){
 const editing=advNoteId===n.noteId;
 return '<div class="adv-admin-note"><small class="muted">'+esc(n.authorName)+'</small><p class="adv-admin-content">'+esc(n.content)+'</p>'+(editing?form('adventureNoteSave',hidden('noteId',n.noteId)+hidden('revision',n.revision)+area('content','心得內容',n.content),'儲存心得',advButton('cancelNote','取消')):'<div class="actions">'+advButton('editNote','編輯','data-id="'+esc(n.noteId)+'"')+advButton('deleteNote','刪除','data-id="'+esc(n.noteId)+'" data-run="'+esc(runId)+'"','adv-admin-danger')+'</div>')+'</div>';
}
function advParticipantRow(x={}){
 const display=db.players.find(p=>p.playerId===x.playerId)?.displayName||x.displayName||'';
 const extras=(x.jobs||[]).filter(j=>j!==x.job);
 return '<div class="adv-admin-participant"><label><input aria-label="玩家 ID" placeholder="玩家 ID" maxlength="80" required value="'+esc(display)+'" data-adv-name>'+(extras.length?'<small class="muted">既有職業：'+esc(extras.join('、'))+'</small>':'')+'</label><select aria-label="職位" data-adv-role>'+options(ADV_ROLES,x.role||'MT')+'</select><select aria-label="職業" data-adv-job>'+options(ADV_JOBS,x.job||'騎士')+'</select>'+advButton('removePlayer','移除')+'</div>';
}
function advRunEditor(r){
 return '<section class="panel adv-admin-detail"><h3>'+esc(r.date)+' 場次紀錄</h3>'+(r.runToken?
 '<form data-action="adventureRunSave" class="admin-form"><div class="admin-fields">'+hidden('runId',r.runId)+hidden('runToken',r.runToken)+input('date','通關日期',r.date,'date','required')+check('isFirstClear','這是初通關',r.isFirstClear).replace('check wide','check')+'</div><div class="adv-admin-participant participant-head"><span>玩家 ID</span><span>職位</span><span>職業</span><span></span></div><div data-adv-roster>'+[...r.participants].sort((a,b)=>ADV_ROLES.indexOf(a.role)-ADV_ROLES.indexOf(b.role)).map(advParticipantRow).join('')+'</div>'+advButton('addPlayer','新增玩家')+'<div class="actions adv-admin-detail">'+btn('儲存修正','primary')+advButton('cancelRun','取消')+'</div></form>':'<p class="admin-warning">後端尚未支援場次修改，請先更新後端。</p>')+
 '<p class="muted small">照片：'+r.imageCount+' 張</p><h3 class="adv-admin-detail">該場心得</h3>'+(r.notes.map(n=>advNote(n,r.runId)).join('')||'<p class="muted">尚無心得。</p>')+'</section>';
}
function advRunsPanel(){
 if(advPages===null)return '<p class="muted">尚未讀取冒險手帳。</p>'+advButton('reload','重新讀取紀錄');
 const p=advPage(),r=advRun();
 if(!p)return '<p class="admin-empty">目前沒有副本紀錄。</p>'+advButton('reload','重新讀取紀錄');
 return '<div class="adv-admin-page-picker">'+picker('advPage','選擇副本',advOptions(),p.pageId)+advButton('renamePage','修改名稱',p.nameToken?'':'disabled title="請先更新後端"')+'</div><div class="actions"><span class="muted">通關章數 <strong class="adv-admin-stat">'+p.clearCount+'</strong></span><span class="muted">初通關 <strong class="adv-admin-stat">'+esc(p.firstClearDate||'未標記')+'</strong></span><span class="muted">參與玩家 <strong class="adv-admin-stat">'+new Set(p.runs.flatMap(r=>r.participants.map(x=>x.playerId))).size+'</strong></span></div>'+
 '<div class="admin-table"><table><thead><tr><th>日期</th><th>初通關</th><th>參與玩家</th><th>心得</th><th>照片</th><th>操作</th></tr></thead><tbody>'+advSorted(p).map(x=>'<tr '+(r?.runId===x.runId?'class="adv-admin-selected"':'')+'><td>'+esc(x.date)+'</td><td>'+(x.isFirstClear?'初通關':'—')+'</td><td>'+x.participants.length+' 人</td><td>'+x.notes.length+' 則</td><td>'+x.imageCount+' 張</td><td><div class="actions">'+advButton('selectRun','查看／編輯','data-id="'+esc(x.runId)+'"')+advButton('deleteRun','刪除','data-id="'+esc(x.runId)+'" '+(x.runToken?'':'disabled'),'adv-admin-danger')+'</div></td></tr>').join('')+'</tbody></table></div>'+
 (!p.runs.length?'<p class="admin-empty">尚無通關紀錄。</p>':'')+(r?advRunEditor(r):'')+'<section class="panel adv-admin-detail"><h3>副本共用心得</h3>'+(p.notes.map(n=>advNote(n)).join('')||'<p class="muted">尚無心得。</p>')+'</section>';
}
function advMergePanel(){
 if(advPages===null)return '<p class="muted">尚未讀取冒險手帳。</p>'+advButton('reload','重新讀取紀錄');
 const target=advPages.find(p=>p.pageId===advMergeTarget),sources=advPages.filter(p=>p.pageId!==advMergeTarget&&p.category===target?.category),plan=advMergePlan;
 return '<div class="admin-fields">'+select('advMergeTarget','保留副本',advOptions(),advMergeTarget,'data-adv-merge-target')+select('advMergeSource','合併來源',[['','請選擇來源'],...sources.map(p=>[p.pageId,advLabel(p)])],advMergeSource,'data-adv-merge-source')+'</div>'+advButton('previewMerge','預覽合併',target&&sources.some(p=>p.pageId===advMergeSource)?'':'disabled')+
 (plan?'<div class="admin-warning"><p>'+esc(plan.sourceName)+' → '+esc(plan.targetName)+'</p><p>合併後通關章數：'+plan.clearCount+'；心得：'+plan.notes+' 則；照片：'+plan.images+' 張。</p><p>同日合併：'+esc(plan.sameDates.join('、')||'無')+'</p>'+(plan.overflow.length?'<p>照片超過五張：'+esc(plan.overflow.join('、'))+'，無法合併。</p>':'<label><input type="checkbox" id="adv-admin-merge-confirm"> 我已確認這兩個名稱為同一副本</label><div class="actions">'+advButton('commitMerge','確認合併','','primary')+'</div>')+'</div>':'');
}
function adventureAdminPanel(){return '<h2>冒險手帳管理</h2><div class="adv-admin-tabs">'+[['runs','紀錄管理'],['writers','寫入權限'],['merge','副本合併']].map(([v,l])=>advButton('subtab',l,'data-view="'+v+'" aria-pressed="'+(advTab===v)+'"')).join('')+'</div>'+(advTab==='writers'?adventureWriterPanel():advTab==='merge'?advMergePanel():advRunsPanel());}
async function fetchAdventureAdmin(){if(advTab==='writers')await fetchAdventureWriters();else await fetchAdventurePages();}
async function loadAdventureAdmin(){
 if(busy||!authorized)return;lock(true);
 try{await fetchAdventureAdmin();if(authorized){render();msg('已讀取冒險手帳資料。');}}
 catch(e){if(authorized){resetAdventureAdmin();render();msg('冒險手帳讀取失敗：'+e.message,true);}}
 finally{lock(false);}
}
function confirmAdventureDelete(title,impact){
 return new Promise(resolve=>{
  const dlg=document.createElement('dialog');dlg.className='adv-admin-confirm';dlg.innerHTML='<h2></h2><p data-delete-name></p><p class="admin-warning"></p><div class="actions"><button class="button" type="button" data-cancel>取消</button><button class="button adv-admin-danger" type="button" data-next>繼續刪除</button></div>';
  document.body.append(dlg);const head=dlg.querySelector('h2'),warning=dlg.querySelector('.admin-warning'),yes=dlg.querySelector('[data-next]'),no=dlg.querySelector('[data-cancel]');
  head.textContent='確認刪除（1／2）';dlg.querySelector('[data-delete-name]').textContent='確定要刪除「'+title+'」？';warning.textContent=impact;
  let stage=1,finished=false;const finish=value=>{if(finished)return;finished=true;dlg.close();dlg.remove();if(!value&&authorized)msg('已取消，資料未變更。');resolve(value);};
  no.onclick=()=>finish(false);dlg.addEventListener('cancel',e=>{e.preventDefault();finish(false);});dlg.addEventListener('close',()=>finish(false));
  yes.onclick=()=>{if(stage===1){stage=2;head.textContent='最後確認（2／2）';warning.textContent='此操作無法復原。確認後立即永久刪除。';yes.textContent='永久刪除';no.focus();}else finish(true);};
  dlg.showModal();no.focus();
 });
}
function promptAdventureRename(page){
 return new Promise(resolve=>{
  const dlg=document.createElement('dialog');dlg.className='adv-admin-confirm';
  dlg.setAttribute('aria-label','修改副本名稱');
  dlg.innerHTML='<h2>修改副本名稱</h2><p class="muted" data-current-name></p><form><div class="admin-fields"><label class="wide">新名稱<input name="dutyName" type="text" maxlength="160" required autocomplete="off"></label></div><p class="muted">更名後舊名稱不再出現在搜尋及名稱建議，既有紀錄不變。</p><p role="alert" data-rename-error></p><div class="actions"><button class="button" type="button" data-cancel>取消</button><button class="button primary" type="submit">確認更名</button></div></form>';
  document.body.append(dlg);
  dlg.querySelector('[data-current-name]').textContent=advLabel(page);
  const form=dlg.querySelector('form'),field=dlg.querySelector('[name="dutyName"]'),error=dlg.querySelector('[data-rename-error]');
  field.value=page.dutyName;
  let finished=false;const finish=value=>{if(finished)return;finished=true;dlg.close();dlg.remove();resolve(value);};
  dlg.querySelector('[data-cancel]').onclick=()=>finish(null);
  dlg.addEventListener('cancel',e=>{e.preventDefault();finish(null);});dlg.addEventListener('close',()=>finish(null));
  const key=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/gu,'').toLocaleLowerCase('en');
  form.onsubmit=e=>{
   e.preventDefault();const name=field.value.trim();
   if(!name||name.length>160||/[\u0000-\u001f\u007f]/u.test(name)){error.textContent='請輸入有效的副本名稱（最多 160 字）。';return;}
   if(name===page.dutyName){error.textContent='副本名稱未變更。';return;}
   if(advPages.some(p=>p.pageId!==page.pageId&&p.category===page.category&&[p.dutyName,...(p.aliases||[])].some(n=>key(n)===key(name)))){error.textContent='正確名稱已存在，請使用副本合併功能。';return;}
   finish(name);
  };
  dlg.showModal();field.focus();field.select();
 });
}
const advFindNote=id=>[...(advPage()?.notes||[]),...(advPage()?.runs.flatMap(r=>r.notes)||[])].find(n=>n.noteId===id);
async function advMutation(data,requestId,success){
 lock(true);let committed=false;
 try{
  const out=await advCall(data,requestId);committed=true;
  if(!authorized)return;
  advNoteId='';advMergePlan=null;advPageId=out.pageId||advPageId;if(data.action==='adminEditRun')advRunId=out.runId;
  if(data.action==='adminDeleteRun'&&advRunId===out.runId)advRunId='';
  await fetchAdventurePages();if(authorized){render();msg(success);}
 }catch(e){if(authorized){
  if(committed){advPages=null;render();msg('操作已儲存，但重新讀取失敗：'+e.message,true);}
  else{msg('操作未確認：'+e.message+'；必要時重新讀取紀錄。',true);}
 }}
 finally{lock(false);}
}
$('#module').addEventListener('click',async e=>{
 const b=e.target.closest('[data-adv-admin]');if(!b||busy||!authorized||tab!=='adventureWriters')return;
 const a=b.dataset.advAdmin,id=b.dataset.id,p=advPage(),r=advRun();
 if(a==='subtab'){advTab=b.dataset.view;advNoteId='';advMergePlan=null;render();await loadAdventureAdmin();return;}
 if(a==='reload'){await loadAdventureAdmin();return;}
 if(a==='renamePage'){if(!p?.nameToken)return;const dutyName=await promptAdventureRename(p);if(!dutyName||!authorized||busy)return;const payload={action:'adminRenamePage',pageId:p.pageId,nameToken:p.nameToken,dutyName};await advMutation(payload,requestFor(b,payload),'副本名稱已更新。');return;}
 if(a==='selectRun'){advRunId=id;advNoteId='';render();return;}
 if(a==='cancelRun'){advRunId='';advNoteId='';render();return;}
 if(a==='cancelNote'){advNoteId='';render();return;}
 if(a==='editNote'){advNoteId=id;render();return;}
 if(a==='addPlayer'){const el=$('[data-adv-roster]');if(el.children.length>=Math.max(8,r.participants.length)){msg('每場最多八位玩家；已合併場次可保留原有人數。',true);return;}el.insertAdjacentHTML('beforeend',advParticipantRow());return;}
 if(a==='removePlayer'){const el=$('[data-adv-roster]');if(el.children.length<=1){msg('至少保留一位玩家。',true);return;}b.closest('.adv-admin-participant').remove();return;}
 if(a==='deleteRun'){const target=p?.runs.find(x=>x.runId===id);if(!target?.runToken)return;if(!await confirmAdventureDelete(advLabel(p)+'／'+target.date,'將同時刪除 '+target.notes.length+' 則場次心得、'+target.imageCount+' 張照片，並重新計算章數與職業紀錄。'))return;if(!authorized||busy)return;await advMutation({action:'adminDeleteRun',runId:target.runId,runToken:target.runToken},requestFor(b,[target.runId,target.runToken]),'場次已刪除，相關統計已更新。');return;}
 if(a==='deleteNote'){const n=advFindNote(id);if(!n)return;if(!await confirmAdventureDelete(n.authorName+' 的心得','只刪除這一則心得，不影響通關場次。'))return;if(!authorized||busy)return;await advMutation({action:'adminDelete',noteId:n.noteId,revision:n.revision},requestFor(b,[n.noteId,n.revision]),'心得已刪除。');return;}
 if(a==='previewMerge'){lock(true);try{advMergePlan=await advCall({action:'adminMergePreview',sourcePageId:advMergeSource,targetPageId:advMergeTarget});if(authorized){render();msg('合併預覽完成，尚未修改資料。');}}catch(e){advMergePlan=null;render();msg('合併預覽失敗：'+e.message,true);}finally{lock(false);}return;}
 if(a==='commitMerge'){const plan=advMergePlan;if(!plan||plan.overflow.length||!$('#adv-admin-merge-confirm')?.checked){msg('請先確認合併預覽。',true);return;}await advMutation({action:'adminMergePages',sourcePageId:plan.sourcePageId,targetPageId:plan.targetPageId,previewToken:plan.previewToken},requestFor(b,plan),'副本合併完成。');}
});
$('#module').addEventListener('change',e=>{
 if(busy||!authorized||tab!=='adventureWriters')return;
 if(e.target.hasAttribute('data-adv-merge-target')){advMergeTarget=e.target.value;advMergeSource='';advMergePlan=null;render();}
 if(e.target.hasAttribute('data-adv-merge-source')){advMergeSource=e.target.value;advMergePlan=null;render();}
});

const renderers={dashboard,players,raids,stories:()=>storyAdminHtml(db),roster,sessions:sessionEditor,clears,collections,portraits,badges,importSessions,thanks,capsule,kudos,adventureWriters:adventureAdminPanel,backup};
function render(){if(!authorized||!db)return;unbindStoryAdmin();if(tab==='stories'&&db.storyContractVersion!==STORY_VERSION)tab='dashboard';$('#tabs').innerHTML=Object.entries(tabs).filter(([k])=>k!=='stories'||db.storyContractVersion===STORY_VERSION).map(([k,v])=>`<button type="button" class="button" data-tab="${k}" aria-pressed="${tab===k}">${v}</button>`).join('');$('#module').innerHTML=renderers[tab]();if(tab==='stories')bindStoryAdmin($('#module'),{db,render,busy:()=>busy||!authorized,message:msg,commit:commitStoryManagement});document.querySelectorAll('[data-participant-row]').forEach(filterPair);$('#workspace').hidden=false;hydratePortraits($('#module'),d=>cloud.capsuleCall('urcPortrait',d,true));}
async function commitStoryManagement(action,payload,selectResult){
 if(busy||!authorized||db.storyContractVersion!==STORY_VERSION)throw Error('故事管理尚未開放或正在處理');
 lock(true);let committed=false;
 try{const result=await cloud.commitAdminChanges(db.revision,action,payload,crypto.randomUUID(),db.restoreGeneration);committed=true;selectResult?.(result);if(action==='createStory'){selection.raid=result.id;selection.raidRoot=payload.parentRaidId;delete selection.session;saveSessionChoice()}await reload();msg('故事設定已儲存。');return result}
 catch(err){if(committed){db=null;$('#workspace').hidden=true;throw Error('已寫入，但重新讀取失敗；請先重新讀取，不要重複提交。')}throw err}
 finally{lock(false)}
}
function lock(v){busy=v;$('#login').disabled=v||authorized;$('#logout').disabled=v||!hasAdminSession;$('#reload').disabled=v||!authorized;$('#workspace').inert=v;}
async function reload(){capsuleAdmin=null;kudosAdmin=null;resetAdventureAdmin();db=await cloud.loadAdminArchive();importPreview=null;if(tab==='adventureWriters'){try{await fetchAdventureAdmin();}catch(e){render();throw e;}}render();}
function clearAdmin(){unbindStoryAdmin();stopMaintenance?.();stopMaintenance=null;$('#maintenance-panel').hidden=true;deferred.clear();document.querySelector('dialog[data-issuer]')?.close();document.querySelector('dialog.adv-admin-confirm')?.close();lastExport=undefined;exportRequest++;resetCapacity();backupSource=null;backupPreview=null;backupSafety=null;backupHistory=null;capsuleAdmin=null;kudosAdmin=null;resetAdventureAdmin();importPreview=null;authorized=false;authorizedUid=null;db=null;$('#workspace').hidden=true;$('#module').innerHTML='';$('#identity').textContent='';}
async function enterAdmin(user){
 hasAdminSession=true;
 if(!await cloud.adminAllowed()){await cloud.adminLogout();hasAdminSession=false;throw Error('此 Google 帳號未取得管理授權');}
 if((await cloud.adminCurrentUser())?.uid!==user.uid)throw Error('登入狀態已變更，請重新登入。');
 authorized=true;authorizedUid=user.uid;$('#identity').textContent=`${user.email||'Google 管理者'} · ${user.uid}`;
 stopMaintenance?.();$('#maintenance-panel').hidden=false;stopMaintenance=mountMaintenanceAdmin(cloud,$('#maintenance-panel'));
 // The independent maintenance toggle is usable even if the archive cannot load.
 try{db=await cloud.loadAdminArchive();}catch(e){db=null;$('#workspace').hidden=true;msg('正式資料讀取失敗：'+e.message+'。維護模式仍可操作。',true);return;}
 if((await cloud.adminCurrentUser())?.uid!==user.uid)throw Error('登入狀態已變更，請重新登入。');if(tab==='adventureWriters'){try{await fetchAdventureAdmin();}catch(e){render();msg('冒險手帳讀取失敗：'+e.message,true);return;}}render();if(tab==='backup'){refreshExport();refreshCapacity();}msg('管理權限驗證成功，已讀取正式資料。');
}
$('#login').onclick=async()=>{if(busy)return;lock(true);try{await enterAdmin(await cloud.adminLogin());}catch(e){clearAdmin();msg(e.message,true);}finally{lock(false)}};
$('#logout').onclick=async()=>{if(busy)return;lock(true);try{await cloud.adminLogout();hasAdminSession=false;clearAdmin();msg('已退出管理後台。');}catch(e){msg('登出失敗：'+e.message,true);}finally{lock(false)}};
$('#reload').onclick=async()=>{if(busy||!authorized)return;lock(true);try{await reload();msg('已重新讀取正式資料。')}catch(e){msg(e.message,true)}finally{lock(false)}};
$('#tabs').addEventListener('click',e=>{let t=e.target.closest('[data-tab]');if(t&&!busy){tab=t.dataset.tab;if(tab==='sessions')restoreSessionChoice();exportRequest++;lastExport=undefined;resetCapacity();if(tab!=='backup'){backupSource=null;backupPreview=null;backupSafety=null;backupHistory=null;}importPreview=null;capsuleAdmin=null;kudosAdmin=null;render();if(tab==='backup'){refreshExport();refreshCapacity();}if(tab==='adventureWriters')loadAdventureAdmin();}});
$('#module').addEventListener('change',e=>{if(e.target.dataset.pick&&!busy){let k=e.target.dataset.pick;if(k==='advPage'){advPageId=e.target.value;advRunId='';advNoteId='';render();return;}selection[k]=e.target.value;if(k==='raidRoot'){delete selection.raid;currRaid();}if(k==='raid'||k==='raidRoot'){if(tab==='sessions')saveSessionChoice();capsuleAdmin=null;kudosAdmin=null;delete selection.session;delete selection.clearSession;}if(k==='raid'||k==='session')delete selection.sessionRows;if(k==='player')delete selection.portraitCollection;render();}});

async function runPartyOcr(file,formEl){
  const status=formEl.querySelector('[data-party-ocr-status]'),button=formEl.querySelector('[data-party-ocr]');
  const setStatus=t=>{if(status)status.textContent=t;};
  if(button)button.disabled=true;
  try{
    setStatus('正在讀取截圖…');
    const {recognizePartyScreenshot}=await import('./party-ocr.js?v=v1300');
    const raid=currRaid(),sessionNumber=Number(formEl.elements.sessionNumber.value);
    const known=[];
    for(const player of db.players){
      known.push({name:player.displayName,playerId:player.playerId});
      for(const alias of (player.aliases||[]))known.push({name:typeof alias==='string'?alias:alias.name,playerId:player.playerId});
    }
    for(const thanks of (raid.specialThanks||[]))known.push({name:typeof thanks==='string'?thanks:thanks.name,playerId:''});
    const prevSession=ss(raid).filter(x=>x.sessionNumber<sessionNumber&&x.participants?.length).sort((a,b)=>b.sessionNumber-a.sessionNumber)[0];
    const previous=(prevSession?.participants||[]).map(x=>({name:x.playerId?pname(x.playerId):x.name||'',playerId:x.playerId||'',job:x.job||'',role:x.role||''}));
    const {members}=await recognizePartyScreenshot(file,{known,previous,onStatus:setStatus,adventureBadges:true,requireNameEvidence:true});
    if(!formEl.isConnected||currRaid()?.raidId!==raid.raidId||busy||!authorized)return;
    let rows=[...formEl.querySelectorAll('[data-participant-row]')];
    while(rows.length<members.length){
      const used=new Set([...formEl.querySelectorAll('.participant input[name^=p]')].map(x=>Number(x.name.slice(1))));
      const n=Array.from({length:32},(_,i)=>i).find(i=>!used.has(i));
      formEl.querySelector('[data-add-participant]').parentElement.insertAdjacentHTML('beforebegin',participantRow(n,null,raid.raidId,ROLES[rows.length]||''));
      rows=[...formEl.querySelectorAll('[data-participant-row]')];
    }
    members.forEach((member,i)=>{
      const row=rows[i];row.dataset.ocrDetected='1';const nameInput=row.querySelector('input[name^=p]'),roleSelect=row.querySelector('select[name^=r]'),jobSelect=row.querySelector('select[name^=j]');
      nameInput.value=member.name;
      nameInput.dataset.originalId=member.playerId||'';
      nameInput.dataset.originalLabel=member.name;
      const kind=row.querySelector('[data-player-kind]');
      if(kind)kind.textContent=member.name?(resolveSessionPlayer(db,raid.raidId,member.playerId||member.name)?.kind||''):'';
      roleSelect.value=member.role;
      jobSelect.innerHTML=jobOptions(member.role,member.job);
      jobSelect.value=member.job;
    });
    // A shorter screenshot replaces the detected lineup; never leave old prefilled players in trailing rows.
    for(const row of rows.slice(members.length)){delete row.dataset.ocrDetected;const name=row.querySelector('input[name^=p]'),role=row.querySelector('select[name^=r]'),job=row.querySelector('select[name^=j]');name.value='';delete name.dataset.originalId;delete name.dataset.originalLabel;role.value='';job.innerHTML=jobOptions('','');job.value='';const kind=row.querySelector('[data-player-kind]');if(kind)kind.textContent='';}
    const unknown=formEl.elements.unknown;
    if(unknown)unknown.checked=false;
    const notes=members.flatMap(m=>m.uncertain.map(u=>`${m.role}：${u}`));
    setStatus(`辨識完成，已填入 ${members.length} 人配置。`+(notes.length?`請確認：\n${notes.join('\n')}`:'全部辨識信心良好，仍請快速核對後再儲存。'));
    msg('截圖辨識完成，配置已填入，請確認後儲存');
  }catch(err){
    setStatus('辨識未完成：'+err.message);
    msg('截圖辨識未完成：'+err.message,true);
  }finally{
    if(button)button.disabled=false;
  }
}
$('#module').addEventListener('click',e=>{
  const ocrButton=e.target.closest('[data-party-ocr]');
  if(!ocrButton)return;
  const formEl=ocrButton.closest('form'),file=formEl.querySelector('[data-party-ocr-file]')?.files?.[0];
  if(!file){msg('請先選擇截圖，或直接在頁面貼上截圖（Ctrl+V）',true);return;}
  runPartyOcr(file,formEl);
});
document.addEventListener('paste',e=>{
  if(tab!=='sessions')return;
  const formEl=document.querySelector('form[data-action="session"]');
  if(!formEl)return;
  const item=[...(e.clipboardData?.items||[])].find(x=>x.type.startsWith('image/'));
  const file=item?.getAsFile();
  if(file)runPartyOcr(file,formEl);
});
$('#module').addEventListener('click',async e=>{if(busy)return;const add=e.target.closest('[data-add-participant]'),remove=e.target.closest('[data-remove-participant]'),del=e.target.closest('[data-delete-session]');if(remove){remove.closest('.participant').remove();return;}if(add){const f=add.closest('form'),used=new Set([...f.querySelectorAll('.participant input[name^=p]')].map(x=>Number(x.name.slice(1))));const n=Array.from({length:32},(_,i)=>i).find(i=>!used.has(i));if(n===undefined){msg('最多32筆配置',true);return;}add.parentElement.insertAdjacentHTML('beforebegin',participantRow(n,null,currRaid().raidId,ROLES[f.querySelectorAll('[data-participant-row]').length]||''));return;}if(del&&authorized){if(!confirm('確認刪除此場次？有回憶或通關紀錄時會拒絕刪除，不會刪除任何玩家資料。'))return;lock(true);try{await cloud.capsuleCall('urcDeleteSession',{contract:'CORE-1',...(db.storyContractVersion?{storyContract:db.storyContractVersion}:{}),restoreGeneration:db.restoreGeneration??0,raidId:currRaid().raidId,sessionId:del.dataset.deleteSession,revision:db.revision},true);delete selection.session;await reload();msg('已刪除場次');}catch(err){msg('刪除未完成：'+err.message,true);}finally{lock(false);}}});
$('#module').addEventListener('input',e=>{if(e.target.closest('[data-participant-row]')&&/^[pj]/.test(e.target.name||'')&&String(e.target.value??'').trim()){const u=e.target.closest('form')?.elements.unknown;if(u)u.checked=false;}});
$('#module').addEventListener('input',e=>{const el=e.target;if(!el.matches('.participant input[name^=p]'))return;try{el.parentElement.querySelector('[data-player-kind]').textContent=resolveSessionPlayer(db,currRaid().raidId,participantValue(el))?.kind||'';}catch(err){el.parentElement.querySelector('[data-player-kind]').textContent=err.message;}});

$('#module').addEventListener('change',e=>{const el=e.target;if(el.matches('.participant select[name^=r]')){const job=el.closest('[data-participant-row]').querySelector('select[name^=j]');job.innerHTML=jobOptions(el.value,job.value);return;}if(!el.matches('.participant input[name^=p]'))return;try{const who=resolveSessionPlayer(db,currRaid().raidId,participantValue(el)),row=el.closest('[data-participant-row]'),job=row.querySelector('select[name^=j]');if(who?.playerId){if(el.dataset.originalId!==who.playerId){const prior=previousPlayerParticipation(db,currRaid().raidId,who.playerId,el.closest('form').elements.sessionNumber.value);job.value=prior?.job||'';}el.value=pname(who.playerId);el.dataset.originalId=who.playerId;el.dataset.originalLabel=el.value;}else{if(el.dataset.originalId)job.value='';delete el.dataset.originalId;delete el.dataset.originalLabel;}}catch{}});
// Native desktop drag; keyboard alternative. Move DOM rows, preserving all input values.
let draggedParticipant=null;
const participantModule=$('#module');
participantModule.addEventListener('dragstart',e=>{const grip=e.target.closest('.participant-grip');if(!grip||busy)return;draggedParticipant=grip.closest('[data-participant-row]');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','urc-participant');draggedParticipant.classList.add('participant-dragging');});
participantModule.addEventListener('dragover',e=>{const target=e.target.closest('[data-participant-row]');if(!draggedParticipant||!target||target.parentElement!==draggedParticipant.parentElement)return;e.preventDefault();e.dataTransfer.dropEffect='move';if(target===draggedParticipant)return;const rect=target.getBoundingClientRect();target.parentElement.insertBefore(draggedParticipant,e.clientY<rect.top+rect.height/2?target:target.nextSibling);});
participantModule.addEventListener('drop',e=>{if(draggedParticipant)e.preventDefault();});
participantModule.addEventListener('dragend',()=>{draggedParticipant?.classList.remove('participant-dragging');draggedParticipant=null;});
participantModule.addEventListener('keydown',e=>{const grip=e.target.closest('.participant-grip');if(!grip||busy||!['ArrowUp','ArrowDown'].includes(e.key))return;const row=grip.closest('[data-participant-row]'),other=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling;if(!other?.matches('[data-participant-row]'))return;e.preventDefault();row.parentElement.insertBefore(row,e.key==='ArrowUp'?other:other.nextSibling);grip.focus();});
$('#module').addEventListener('click',e=>{if(e.target.closest('[data-backup-redownload]')&&!busy&&authorized&&backupSafety)downloadBackup(backupSafety);});
$('#module').addEventListener('click',e=>{if(e.target.closest('[data-capacity-refresh]')&&!busy&&authorized)refreshCapacity();});
bindStudio($('#module'),()=>db?.badgeIcons||[]);
const moduleRoot=$('#module');
moduleRoot.addEventListener('input',e=>{const f=e.target.closest('[data-action=badge]');if(f)f.dataset.edited='yes';});
moduleRoot.addEventListener('click',e=>{
 const btn=e.target.closest('[data-edit-badge]');if(!btn||busy)return;
 if(btn.dataset.editBadge!==selection.badge){
  if($('[data-action=badge]')?.dataset.edited==='yes'&&!confirm('切換徽章會捨棄尚未儲存的修改，是否繼續？'))return;
  selection.badge=btn.dataset.editBadge;render();
 }
 $('#editing-badge').focus({preventScroll:true});$('#editing-badge').scrollIntoView({block:'start'});
});
let dragging=null;
async function reorder(from,to){
 if(busy||!authorized||from===to||from<0||to<0)return;
 const order=[...db.badgeDefinitions].sort(badgeOrder);
 if(from>=order.length||to>=order.length)return;
 const [item]=order.splice(from,1);order.splice(to,0,item);
 const status=$('[data-order-status]'),shelf=$('[data-shelf]'),tiles=new Map([...shelf.children].map(t=>[t.dataset.tile,t]));
 const snapshot=db;
 lock(true);status.textContent='正在儲存排序…';
 try{
  const result=await cloud.capsuleCall('urcKudos',{action:'adminBadgeOrder',revision:snapshot.revision,ids:order.map(x=>x.badgeId)},true);
  if(db!==snapshot||!authorized)return;
  db.revision=result.revision;
  order.forEach((b,i)=>{b.sortOrder=i+1;shelf.append(tiles.get(b.badgeId));});
  const f=$('[data-action=badge]');f.elements.sortOrder.value=order.find(x=>x.badgeId===selection.badge)?.sortOrder??order.length+1;
  status.textContent='排序已儲存。';msg(status.textContent);
 }catch(err){status.textContent='未確認儲存，畫面保留原順序。請重新讀取確認。'+err.message;msg(status.textContent,true);}
 finally{lock(false);tiles.get(item.badgeId)?.querySelector('.badge-grip')?.focus({preventScroll:true});}
}
moduleRoot.addEventListener('keydown',e=>{
 const grip=e.target.closest('.badge-grip');if(!grip||dragging||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();const tile=grip.closest('[data-tile]'),i=[...tile.parentElement.children].indexOf(tile);reorder(i,i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1));
});
// Use fixed grid slots for hit testing, independent of animated card positions.
function slotAt(slots,x,y){
 if(!slots.length||x<Math.min(...slots.map(s=>s.x))-6||x>Math.max(...slots.map(s=>s.x+s.w))+6||y< -6||y>Math.max(...slots.map(s=>s.y+s.h))+6)return -1;
 let best=-1,distance=Infinity;
 slots.forEach((s,i)=>{const d=Math.hypot(x-s.x-s.w/2,y-s.y-s.h/2);if(d<distance){best=i;distance=d;}});
 return best;
}
function previewIndex(i,from,to){
 if(i===from)return to;
 if(from<to&&i>from&&i<=to)return i-1;
 if(to<from&&i>=to&&i<from)return i+1;
 return i;
}
function dragTarget(d,x,y){
 const r=d.shelf.getBoundingClientRect();return slotAt(d.slots,x-r.left,y-r.top);
}
function moveBadge(d,x,y){
 d.x=x;d.y=y;
 d.ghost.style.left=x-d.dx+'px';d.ghost.style.top=y-d.dy+'px';
 const to=dragTarget(d,x,y);if(to===d.to)return;
 d.to=to;d.mark.hidden=to<0;
 if(to>=0){
  const s=d.slots[to];
  Object.assign(d.mark.style,{left:s.x+'px',top:s.y+'px',width:s.w+'px',height:s.h+'px'});
  d.mark.textContent='移至第 '+(to+1)+' 位';
 }
 d.tiles.forEach((tile,i)=>{
  if(tile===d.tile)return;
  const a=d.slots[i],b=d.slots[previewIndex(i,d.from,to<0?d.from:to)];
  tile.style.transform='translate('+(b.x-a.x)+'px,'+(b.y-a.y)+'px)';
 });
}
function startBadge(d){
 const rect=d.tile.getBoundingClientRect(),grid=d.shelf.getBoundingClientRect();
 d.slots=d.tiles.map(t=>{const r=t.getBoundingClientRect();return {x:r.left-grid.left,y:r.top-grid.top,w:r.width,h:r.height};});
 d.dx=d.x-rect.left;d.dy=d.y-rect.top;
 d.ghost=d.tile.cloneNode(true);d.ghost.classList.add('badge-float');
 d.ghost.removeAttribute('data-tile');d.ghost.inert=true;d.ghost.setAttribute('aria-hidden','true');
 Object.assign(d.ghost.style,{width:rect.width+'px',height:rect.height+'px'});
 document.body.append(d.ghost);d.mark=document.createElement('div');d.mark.className='badge-slot';d.mark.hidden=true;
 d.shelf.append(d.mark);d.shelf.classList.add('sorting');d.tile.classList.add('moving');
 const scroll=()=>{
  if(dragging!==d)return;
  if(!d.shelf.isConnected){finishBadge(false);return;}
  const dy=d.y<65?-10:d.y>window.innerHeight-65?10:0;
  if(dy){window.scrollBy(0,dy);moveBadge(d,d.x,d.y);}
  d.raf=requestAnimationFrame(scroll);
 };
 d.raf=requestAnimationFrame(scroll);
}
moduleRoot.addEventListener('pointerdown',e=>{
 const grip=e.target.closest('.badge-grip');if(!grip||busy||dragging||e.button!==0)return;
 const tile=grip.closest('[data-tile]'),shelf=tile.parentElement,tiles=[...shelf.children];
 grip.setPointerCapture(e.pointerId);
 dragging={grip,tile,shelf,tiles,from:tiles.indexOf(tile),id:e.pointerId,x:e.clientX,y:e.clientY};
});
moduleRoot.addEventListener('pointermove',e=>{
 const d=dragging;if(!d||d.id!==e.pointerId)return;
 if(!d.ghost){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return;startBadge(d);}
 moveBadge(d,e.clientX,e.clientY);
});
async function finishBadge(commit){
 const d=dragging;if(!d)return;dragging=null;
 if(d.grip.hasPointerCapture(d.id))d.grip.releasePointerCapture(d.id);
 if(!d.ghost)return;
 cancelAnimationFrame(d.raf);d.mark.remove();d.ghost.remove();
 const save=commit&&d.to>=0&&d.to!==d.from&&d.shelf.isConnected;
 if(save){
  const s=d.slots[d.to],a=d.slots[d.from];
  d.tile.style.transform='translate('+(s.x-a.x)+'px,'+(s.y-a.y)+'px)';
  d.tile.classList.remove('moving');d.tile.classList.add('landed');
 }
 try{if(save)await reorder(d.from,d.to);}
 finally{
  d.shelf.classList.remove('sorting');d.tile.classList.remove('moving','landed');
  d.tiles.forEach(t=>t.style.removeProperty('transform'));
 }
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])moduleRoot.addEventListener(event,e=>{
 if(!dragging||e.pointerId!==dragging.id)return;
 if(event==='pointerup'&&dragging.ghost)moveBadge(dragging,e.clientX,e.clientY);
 finishBadge(event==='pointerup');
});
window.addEventListener('blur',()=>finishBadge(false));
window.addEventListener('resize',()=>finishBadge(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dragging){e.preventDefault();finishBadge(false);}});
$('#module').addEventListener('submit',async e=>{e.preventDefault();if(busy||!authorized||!db)return;let a=e.target.dataset.action;if(!a)return;let f=Object.fromEntries(new FormData(e.target));e.target.querySelectorAll('input[type=checkbox]').forEach(x=>f[x.name]=x.checked);if(a==='confirmClearLineup'){f.clearIndices=Object.keys(f).filter(k=>/^cl\d+$/.test(k)&&f[k]===true).map(k=>Number(k.slice(2)));}if(a==='session'){if([...e.target.querySelectorAll('[data-ocr-detected]')].some(row=>!row.querySelector('input[name^=p]').value.trim()||!row.querySelector('select[name^=j]').value||!row.querySelector('select[name^=r]').value)){msg('仍有截圖辨識列未確認玩家、職位或職業，請補齊，或刪除不需要的配置列。',true);return;}f.participants=readParticipantRows(e.target);}if(a==='fellowshipLineup'){f.lineup=Object.keys(f).filter(k=>/^fp\d+$/.test(k)).map(k=>({playerId:f[k],role:f['fr'+k.slice(2)],job:f['fj'+k.slice(2)]}));}
 if(a.startsWith('backup')){lock(true);let committed=false;try{
  const call=d=>cloud.capsuleCall('urcBackup',d,true),progress=t=>msg(t);
  if(a==='backupExport'){const b=await exportBackup(call,{progress});if(!authorized)throw Error('管理登入已結束');exportRequest++;lastExport=b.createdAt;downloadBackup(b);try{backupHistory=await call({action:'history'});}catch{}render();msg('完整備份已建立，請確認瀏覽器下載：'+b.filename);}
  else if(a==='backupPreview'||a==='backupRecheck'){
   backupPreview=null;backupSafety=null;if(a==='backupPreview'){backupSource=null;backupSource=await inspectZip(f.file,globalThis.URC_FIREBASE_CONFIG.projectId,progress);}if(!backupSource)throw Error('請先選擇備份 ZIP');backupPreview=await previewBackup(call,backupSource,legacy()?'check':f.mode,progress);render();msg('預覽完成，尚未寫入典藏館資料。');
  }else if(a==='backupSafety'){
   if(!backupPreview||backupPreview.mode==='check'||backupPreview.mediaStatus.some(x=>x.target&&x.status==='conflict'))throw Error('請先完成有效的復原預覽');backupSafety=null;
   const b=await exportBackup(call,{safety:true,progress});if(!authorized)throw Error('管理登入已結束');downloadBackup(b);if(b.hash!==backupPreview.currentHash){backupPreview=null;render();throw Error('現有資料已異動，安全備份仍已產生，請重新預覽');}backupSafety=b;render();msg('安全備份已建立，請確認下載後再執行復原。');
  }else if(a==='backupCommit'){
   if(!backupSource||!backupPreview||!backupSafety||!f.confirm||f.confirmText!==(backupPreview.mode==='overlay'?'覆蓋':'復原'))throw Error('請確認安全備份與復原文字');
   if(!confirm((backupPreview.mode==='overlay'?'整份覆蓋可能移除較新的內嵌紀錄。':'')+'最後確認：將依預覽模式寫入正式 Firebase。是否繼續？'))return;
   const source=backupSource,prev=backupPreview;const result=await restoreBackup(call,source,prev,backupSafety,progress);committed=true;backupSafety=null;
   if(result.historical){backupSource=null;backupPreview=null;await reload();render();msg('已查證該次復原曾提交成功，目前資料可能已變更，請重新比對。');return;}
   progress('重新讀取並驗證復原文件…');const live=await call({action:'snapshot'});const key=x=>x.collection+'/'+x.id;const map=new Map(live.archive.records.map(x=>[key(x),x]));const expected=source.archive.records.filter(x=>prev.details.some(d=>d.collection===x.collection&&d.id===x.id&&(d.status==='added'||d.status==='identical'||prev.mode==='overlay'&&d.status==='conflict')));const differences=expected.filter(x=>!map.has(key(x))||canonical(map.get(key(x)).data)!==canonical(x.data));
   backupSource=null;backupPreview=null;await reload();backupHistory=await call({action:'history'});render();resetCapacity();refreshCapacity();msg(`復原交易已完成：新增 ${result.added}、覆蓋 ${result.overwritten} 筆，${result.media} 張圖片已核對。${differences.length?'重新讀取時有 '+differences.length+' 筆差異（可能已被後續操作修改），請重新比對。':'復原文件重新比對通過。'}`,differences.length>0);
  }else if(a==='backupHistory'){await refreshExport();backupHistory=await call({action:'history'});render();msg('已讀取備份及復原紀錄。');}
 }catch(err){if(a==='backupExport')refreshExport();if(a==='backupCommit'){backupSafety=null;backupPreview=null;backupSource=null;}render();msg((committed?'復原已寫入，但後續驗證未完成，請重新讀取確認：':a==='backupCommit'?'復原未確認完成；請讀取紀錄確認，勿直接重複提交。已補回的圖片可能保留：':'備份／檢查未完成：')+err.message,true);}finally{lock(false)}return;}
 if(a.startsWith('account')){lock(true);try{const pid=f.playerId,call=(action,extra={})=>cloud.capsuleCall('urcAccount',{action,playerId:pid,...extra},true);if(a==='accountSet'){if(!confirm('確認設定／重設密碼並使此玩家舊登入失效？'))return;await call('set',{password:f.password});}else if(a==='accountDisable'||a==='accountEnable'){if(!confirm('確認變更帳號狀態？'))return;await call(a==='accountDisable'?'disable':'enable');}else if(a==='accountMigrate'){if(!f.confirm)throw Error('請先核對並勾選確認');await call('migrate',{restoreGeneration:accountView.restoreGeneration,memoryId:f.memoryId,ownerUid:f.ownerUid,revision:Number(f.revision),confirm:true});}accountView={playerId:pid,...await call('status')};if(a==='accountLegacy'||a==='accountMigrate')Object.assign(accountView,await call('legacyList'));render();msg('帳號操作完成');}catch(err){msg('帳號操作未完成：'+err.message,true);}finally{e.target.querySelectorAll('input[type=password]').forEach(x=>x.value='');lock(false)}return;}
 if(['badge','badgeDelete','badgeIconImport','badgeCustomEdit'].includes(a)){
  lock(true);let committed=false;try{
   const call=(action,extra)=>cloud.capsuleCall('urcKudos',{action,revision:db.revision,...extra},true);
   if(a==='badge'){
    const changes=plan(db,a,f),b=changes[0].data;b.appearance={frame:f.frame,frameColor:f.frameColor,iconColor:f.iconColor,baseColor:f.baseColor};
    if(f.editExisting&&!confirm(f.history==='preserve'?'保留舊授予的原始樣式與內容，僅新授予使用新版本？':'確認同步更新既有授予的名稱、意義及圖樣？'))return;
    await call('adminBadgeSave',{badge:b,editExisting:!!f.editExisting,preserve:f.history==='preserve'});selection.badge=b.badgeId;
   }else if(a==='badgeDelete'){if(!confirm('確認永久刪除未授予的徽章？已有授予紀錄將拒絕刪除。'))return;await call('adminBadgeDelete',{badgeId:f.badgeId});delete selection.badge;
   }else if(a==='badgeIconImport'){const file=f.svgFile;if(file?.size>10000)throw Error('SVG 超過 10KB');const svg=file?.size?await file.text():f.svg;await call('adminIconImport',{iconId:f.iconId,name:f.name,svg});
   }else{if(!confirm('確認修正自創徽章？贈送人、接收人及日期不變。'))return;await call('adminCustomEdit',{raidId:f.raidId,kudosId:f.kudosId,custom:{icon:f.icon,name:f.name,description:f.description,appearance:{frame:'custom',frameColor:f.frameColor,iconColor:f.iconColor,baseColor:f.baseColor}}});}
   committed=true;await reload();msg('徽章操作成功。');
  }catch(err){msg((committed?'已儲存，重新讀取失敗：':'徽章操作未完成：')+err.message,true);}finally{lock(false);}return;
 }
 if(a==='adventureRunSave'){
  const r=advRun();if(!r||r.runId!==f.runId||r.runToken!==f.runToken){msg('請重新讀取場次。',true);return;}
  const participants=[...e.target.querySelectorAll('.adv-admin-participant')].filter(row=>row.querySelector('[data-adv-name]')).map(row=>({displayName:row.querySelector('[data-adv-name]').value.trim(),role:row.querySelector('[data-adv-role]').value,job:row.querySelector('[data-adv-job]').value}));
  if(advPage().runs.some(x=>x.runId!==r.runId&&x.date===f.date)){msg('這個日期已存在通關紀錄，請選擇其他日期。',true);return;}
  if(!participants.length||participants.some(x=>!x.displayName)){msg('請填寫玩家 ID。',true);return;}
  const payload={action:'adminEditRun',runId:f.runId,runToken:f.runToken,date:f.date,isFirstClear:f.isFirstClear===true,participants};
  await advMutation(payload,requestFor(e.target,payload),'場次修正已儲存，相關統計已更新。');return;
 }
 if(a==='adventureNoteSave'){
  const n=advFindNote(f.noteId);if(!n||n.revision!==Number(f.revision)){msg('請重新讀取心得。',true);return;}
  if(!f.content.trim()||f.content.length>5000){msg('心得不可空白或超過 5000 字。',true);return;}
  const payload={action:'adminEdit',noteId:n.noteId,revision:n.revision,content:f.content.trim()};
  await advMutation(payload,requestFor(e.target,payload),'心得已更新，保留原作者。');return;
 }
 if(a==='adventureWriterLoad'){await loadAdventureWriters();return;}
 if(a==='adventureWriterSet'){
  const p=db.players.find(x=>x.playerId===f.targetPlayerId),enabled=f.enabled==='true';
  if(adventureWriters===null||!p||!['true','false'].includes(f.enabled)||enabled&&p.active===false){msg('請重新讀取權限名單。',true);return;}
  lock(true);let committed=false;
  try{
   await cloud.capsuleCall('urcAdventureWrite',{contract:'ADV-1',action:'adminSetWriter',requestId:requestFor(e.target,f),targetPlayerId:p.playerId,enabled},true);committed=true;
   if(!authorized)return;
   await fetchAdventureWriters();if(!authorized)return;
   render();const actual=adventureWriters.some(x=>x.playerId===p.playerId&&x.enabled===true);
   if(actual!==enabled){msg('權限名單已變更，請確認目前顯示的狀態。',true);return;}
   msg(`${p.displayName}：${enabled?'已授予':'已撤銷'}冒險手帳寫入權限。`);
  }catch(err){if(authorized){adventureWriters=null;render();msg((committed?'權限已更新，但重新讀取失敗：':'權限更新未確認：')+err.message+'；請重新讀取權限名單。',true);}}
  finally{lock(false);}return;
 }
 if(a.startsWith('kudos')){lock(true);try{if(a!=='kudosLoad'){if(!confirm(a==='kudosHide'?'確認隱藏此讚譽及留言？':'確認恢復公開此讚譽？'))return;await cloud.capsuleCall('urcKudos',{action:a==='kudosHide'?'adminHide':'adminRestore',raidId:f.raidId,kudosId:f.kudosId},true);}const d=await cloud.capsuleCall('urcKudos',{action:'adminList',raidId:f.raidId},true);if(!authorized)return;kudosAdmin={...d,raidId:f.raidId};render();msg('讚譽管理操作完成');}catch(err){msg('讚譽操作未完成：'+err.message+'；請重新讀取確認。',true);}finally{lock(false)}return;}
 if(a.startsWith('capsule')){lock(true);try{if(a==='capsuleLoad'){capsuleAdmin={...await cloud.capsuleCall('urcCapsuleList',{raidId:f.raidId,admin:true},true),raidId:f.raidId};}else if(a==='capsuleAudit'){if(!capsuleAdmin)throw Error('請先讀取回憶');capsuleAdmin.audit=await cloud.capsuleCall('urcCapsuleAudit',{raidId:f.raidId},true);}else {if(!confirm(a==='capsuleDelete'?'確認永久移除此回憶？':'確認管理者修正？'))return;await cloud.capsuleCall('urcCapsuleWrite',{...govern(f),action:a==='capsuleDelete'?'adminDelete':'adminEdit',raidId:f.raidId,playerId:f.playerId,memoryId:f.memoryId,revision:Number(f.revision),content:f.content||'',category:f.category||'',sessionId:f.sessionId||'',videoLinks:String(f.videoLinks||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)},true);capsuleAdmin={...await cloud.capsuleCall('urcCapsuleList',{raidId:f.raidId,admin:true},true),raidId:f.raidId};}if(!authorized){capsuleAdmin=null;return;}render();msg('回憶管理操作完成');}catch(err){msg('回憶操作未完成：'+err.message,true);}finally{lock(false)}return;}
 if(a==='previewImport'){lock(true);importPreview=null;try{if(!f.file?.size||f.file.size>1024*1024)throw Error('請選擇小於1MB的 JSON 檔');const payload=JSON.parse(await f.file.text());const p=planImport(db,payload);importPreview={...p,payload,requestId:crypto.randomUUID(),raidId:payload.raidId,restoreGeneration:db.restoreGeneration,revision:db.revision};render();msg('預覽完成，尚未寫入。');}catch(err){render();msg('無法預覽：'+err.message,true);}finally{lock(false)}return;}
 if(a==='commitImport'){if(!importPreview||importPreview.revision!==db.revision||importPreview.restoreGeneration!==db.restoreGeneration||!f.confirm){msg('請重新預覽並確認',true);return;}if(!confirm('確認依預覽批次寫入正式資料？'))return;const p=importPreview;lock(true);let committed=false;try{await cloud.commitAdminChanges(p.revision,'import',p.payload,p.requestId,p.restoreGeneration);committed=true;await reload();msg(`匯入成功：${p.preview.length} 場出團紀錄。`);}catch(err){if(committed){db=null;importPreview=null;$('#workspace').hidden=true;}msg((committed?'已寫入，請重新讀取資料。':'匯入未完成，請重新讀取後再預覽。')+err.message,true);}finally{lock(false)}return;}
 if(a==='seedOfficialBadges'&&!confirm('確認建立缺少的首發徽章？既有徽章不會被覆蓋。'))return;let changes;try{changes=plan(db,a,f);}catch(err){msg('未儲存：'+err.message,true);return;}
 if(a==='reassignParty'){
  const {before,after}=changes[0].data.partyClearHistory.at(-1);
  const lines=after.lineup.map(x=>pname(x.playerId)+'　'+jobName(before.lineup.find(y=>y.playerId===x.playerId)?.job||'')+' → '+jobName(x.job));
  if(!confirm(['重新指定全員通關場次？',partyTitle(before)+' → '+partyTitle(after),...lines,'全員的金色雙框與時間軸會一起更新，並留下變更紀錄。'].join('\n')))return;
 }
 let id=a==='raid'?f.raidId:changes[0].id;if(['firstClear','teamClear','deleteTest','confirmRoster'].includes(a)&&!confirm(a==='firstClear'?'確認登錄首次通關並建立永久收藏？':a==='teamClear'?'確認團隊通關？此操作鎖定正式收藏名單。':a==='deleteTest'?'確定刪除暫時測試玩家？':'確認正式收藏名單？'))return;
 lock(true);let committed=false;try{const saved=await cloud.commitAdminChanges(db.revision,a,f,requestFor(e.target,f),db.restoreGeneration);id=saved.id;committed=true;if(['firstClear','jobClear','confirmClearLineup','promoteCompanion'].includes(a)){deferred.clear();selection.clearSession=f.clearSession;}if(a==='player'){selection.editPlayer=f.playerId;if(saved.promotedRaidIds?.length)deferred.clear();}if(a==='raid')selection.editRaid=f.raidId;if(a==='session')selection.session=id;if(a==='badge')selection.badge=id;if(a==='deleteTest')delete selection.editPlayer;await reload();$('#core-issue')?.scrollIntoView({block:'nearest'});msg('儲存成功：'+id+(saved.promotedRaidIds?.length?' · 已自動轉正並建立正式收藏：'+saved.promotedRaidIds.join('、')+'（證書待核發）':['firstClear','promoteCompanion'].includes(a)?'（永久收藏編號）':''));}catch(err){msg((committed?'已寫入，但重新讀取失敗；請按重新讀取資料，不要重複提交。':'未儲存，請確認規則或重新讀取資料：')+err.message,true);if(committed){db=null;$('#workspace').hidden=true;}}finally{lock(false)}
});
lock(true);
try{
 cloud=await import('./firebase-cloud.js?v=v1300');
 await cloud.observeAdminAuth(user=>{
  hasAdminSession=!!user;
  if(authorized&&user?.uid!==authorizedUid){clearAdmin();msg('登入狀態已變更，請重新登入。');}
  lock(busy);
 });
 const user=await cloud.adminCurrentUser();
 if(user){msg('正在恢復登入並驗證管理權限…');await enterAdmin(user);}
 else msg('請使用已授權的 Google 帳號登入（此瀏覽器將記住登入）。');
}catch(e){clearAdmin();msg('登入或權限檢查未完成：'+e.message,true);}
finally{lock(false)}

$('#module').addEventListener('click',async e=>{const t=e.target.closest('[data-admin-photo]');if(!t||busy||!authorized)return;t.disabled=true;try{const d=await cloud.capsuleCall('urcCapsuleImage',{admin:true,memoryId:t.dataset.adminPhoto,index:Number(t.dataset.index)},true);if(!authorized)return;const img=document.createElement('img');img.src='data:image/webp;base64,'+d.base64;img.alt='回憶照片';img.style.maxWidth='100%';t.replaceWith(img);}catch(err){msg('照片讀取失敗：'+err.message,true);t.disabled=false;}});

$('#module').addEventListener('click',e=>{const b=e.target.closest('[data-portrait-edit]');if(!b||busy||!authorized)return;const t=JSON.parse(b.dataset.portraitEdit);openPortraitEditor({target:{...t,restoreGeneration:db.restoreGeneration??0},player:db.players.find(p=>p.playerId===t.playerId),collections:[...db.collections,...db.raidMembers.filter(m=>m.collectionEligible).map(m=>({...m,preclear:true}))],admin:true,call:d=>cloud.capsuleCall('urcPortrait',d,true),currentSrc:b.parentElement.querySelector('img')?.getAttribute('src')||'',onSaved:async()=>{await reload();msg('肖像已更新，歷史通關資料未修改。');}});});

function legacy(){return backupSource&&backupSource.archive.meta.coreContractVersion!=='CORE-1';}
function govern(f){
 const m=capsuleAdmin.posts.find(x=>x.memoryId===f.memoryId),s=db.sessions.find(x=>x.sessionId===f.sessionId);
 const intent=f.sessionId===':keep'?'preserve':s?'linked':'unassigned';
 if(s?.date&&m.strategyDate&&m.strategyDate!==s.date&&!confirm('攻略日期與正式出團日期不同，仍要保留原攻略日期並關聯？'))throw Error('取消關聯');
 return {contract:'CORE-1',restoreGeneration:db.restoreGeneration??0,intent,strategyDate:m.strategyDate,expectedNumber:s?.sessionNumber??null,expectedDate:s?.date??null,dateConfirmed:true};
}
function requestFor(el,f){
 const key=JSON.stringify([db.revision,f]);
 if(el.requestKey!==key){el.requestKey=key;el.requestId=crypto.randomUUID();}
 return el.requestId;
}
function filterPair(row){
 const j=row.querySelector('[name^=j]'),r=row.querySelector('[name^=r]');
 const ok=(job,role)=>!job||!role||({TANK:['MT','ST'],HEALER:['H1','H2']}[db.jobGroups.find(g=>g.jobs.includes(job))?.code]||['D1','D2','D3','D4']).includes(role);
 for(const x of j.options)x.hidden=x.disabled=!x.selected&&!ok(x.value,r.value);
 for(const x of r.options)x.hidden=x.disabled=!x.selected&&!ok(j.value,x.value);
 j.setCustomValidity(ok(j.value,r.value)?'':'職業與職位不符，請核對');
}
$('#module').addEventListener('change',e=>{
 const row=e.target.closest('[data-participant-row]');if(row)filterPair(row);
 if(e.target.matches('[data-action=backupPreview] input[type=file]')){
  backupSource=backupPreview=backupSafety=null;
  const form=e.target.form;form.elements.mode.innerHTML=options(backupModes,'check');
  document.querySelectorAll('[data-action=backupRecheck]').forEach(x=>x.closest('section').remove());
 }
});

function issuance(r,s){
 if(!s)return '';
 const list=colls(r).filter(c=>c.certificate===null&&(db.storyContractVersion!==STORY_VERSION||!issuedCertificate(db,r,c.playerId))&&evidence(db,c).some(x=>x.sessionId===s.sessionId)&&!deferred.has(s.sessionId+'|'+c.collectionId));
 if(!list.length)return '';
 return '<section id="core-issue"><h3>通關證書核發</h3>'+list.map(c=>`<div class="actions"><strong>${esc(pname(c.playerId))}</strong><button type="button" class="button" data-issue="${esc(c.collectionId)}">選擇核發紀錄</button><button type="button" class="button" data-defer="${esc(s.sessionId+'|'+c.collectionId)}">暫不核發</button></div>`).join('')+'</section><hr>';
}
$('#module').addEventListener('click',e=>{
 if(busy||!authorized)return;
 const {issue,defer}=e.target.dataset;
 if(defer){deferred.add(defer);render();return;}
 if(!issue)return;
 const c=db.collections.find(x=>x.collectionId===issue),rows=evidence(db,c),dialog=document.createElement('dialog');
 const label=x=>x.role+' · '+jobName(x.job)+' · '+x.clearDate+' · 第 '+x.sessionNumber+' 場';
 const preview=x=>['URC',c.raidId,x.role,x.job,'XX'].join('-');
 dialog.innerHTML=`<button class="close" data-close aria-label="關閉">×</button><h2>${esc(pname(c.playerId))} · 核發證書</h2><form>${select('record','完整通關紀錄',rows.map((x,i)=>[i,label(x)]),0)}<p class="serial"></p><p>核發後不可更換或重發。XX 表示尚未分配順位。</p><p role="status"></p>${btn('確認核發','primary')}</form>`;
 const form=dialog.querySelector('form'),chosen=()=>rows[form.elements.record.value],update=()=>dialog.querySelector('.serial').textContent=preview(chosen());
 dialog.dataset.issuer='';form.onchange=update;update();dialog.urcBusy=()=>busy;dialog.onclose=()=>dialog.remove();
 form.onsubmit=async ev=>{
  ev.preventDefault();if(busy)return;
  const x=chosen(),f={...x,playerId:c.playerId,raidId:c.raidId,confirm:true};
  if(!confirm([pname(c.playerId),label(x),preview(x),'核發後不可更換、不可重發。確認核發？'].join('\n')))return;
  lock(true);let saved;
  try{
   saved=await cloud.commitAdminChanges(db.revision,'issue',f,requestFor(form,f),db.restoreGeneration);
   dialog.close();await reload();msg('已核發 '+saved.certificateNo);$('#result').scrollIntoView({block:'nearest'});
  }catch(err){
   const error=(saved?'已核發 '+saved.certificateNo+'，請重新讀取。':'未確認核發結果，請重新核對收藏。')+err.message;
   dialog.querySelector('[role=status]').textContent=error;msg(error,true);
  }finally{lock(false);}
 };
 document.body.append(dialog);dialog.showModal();
});
