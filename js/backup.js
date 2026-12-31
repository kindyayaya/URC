// URC archive ZIP (STORE only). No network dependency, no decompression or filesystem extraction.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
export const MAX_ZIP=156*1024*1024;
export const MAX_DOCS=4000;
const MAX_MEDIA=300,MAX_JSON=4*1024*1024,MAX_BYTES=150*1024*1024;
const must=(v,m)=>{if(!v)throw Error(m);return v};
export function canonical(v){if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';}
export async function sha256(b){must(globalThis.crypto?.subtle,'備份需 HTTPS 或 localhost 安全連線');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');}
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
export function crc32(b){let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
const bytes=n=>new Uint8Array(n),view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const safePath=p=>typeof p==='string'&&/^(?:capsule|portraits|adventure)\/[A-Za-z0-9_-]{1,180}\/[A-Za-z0-9_-]{1,160}\.webp$/.test(p);
const safeName=n=>['archive.json','manifest.json','README.txt'].includes(n)||n.startsWith('media/')&&safePath(n.slice(6));
export function makeZip(entries){
 must(entries.length<=MAX_MEDIA+3,'ZIP 檔案數量超過上限');let offset=0,centralSize=0;const chunks=[],central=[],seen=new Set();
 for(const [name,data] of entries){must(safeName(name)&&!seen.has(name)&&data instanceof Uint8Array,'ZIP 檔名或內容錯誤');seen.add(name);const n=enc.encode(name),c=crc32(data),h=bytes(30+n.length),d=view(h);d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);d.setUint16(12,0x5821,true);d.setUint32(14,c,true);d.setUint32(18,data.length,true);d.setUint32(22,data.length,true);d.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,data);
 const cd=bytes(46+n.length),v=view(cd);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,0x5821,true);v.setUint32(16,c,true);v.setUint32(20,data.length,true);v.setUint32(24,data.length,true);v.setUint16(28,n.length,true);v.setUint32(42,offset,true);cd.set(n,46);central.push(cd);centralSize+=cd.length;offset+=h.length+data.length;
 }
 const e=bytes(22),d=view(e);d.setUint32(0,0x06054b50,true);d.setUint16(8,entries.length,true);d.setUint16(10,entries.length,true);d.setUint32(12,centralSize,true);d.setUint32(16,offset,true);must(offset+centralSize+22<=MAX_ZIP,'備份超過 ZIP 156 MiB 大小上限');return new Blob([...chunks,...central,e],{type:'application/zip'});
}
export function readZip(b){
 must(b instanceof Uint8Array&&b.length>=22&&b.length<=MAX_ZIP,'ZIP 大小超過限制或格式錯誤');const v=view(b),end=b.length-22;must(v.getUint32(end,true)===0x06054b50&&v.getUint16(end+4,true)===0&&v.getUint16(end+6,true)===0&&v.getUint16(end+20,true)===0,'僅接受 URC 產出的單一未重壓縮 ZIP');const count=v.getUint16(end+10,true),size=v.getUint32(end+12,true),start=v.getUint32(end+16,true);must(count===v.getUint16(end+8,true)&&count>=3&&count<=MAX_MEDIA+3&&start+size===end,'ZIP 目錄格式錯誤');
 let pos=start,localEnd=0;const files=new Map();for(let i=0;i<count;i++){
  must(pos+46<=end&&v.getUint32(pos,true)===0x02014b50,'ZIP 目錄損壞');const flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),crc=v.getUint32(pos+16,true),len=v.getUint32(pos+24,true),n=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),off=v.getUint32(pos+42,true);must(flags===0x800&&method===0&&len===v.getUint32(pos+20,true)&&!extra&&!comment&&v.getUint16(pos+34,true)===0&&n>0&&pos+46+n<=end,'不支援的 ZIP 格式');const name=dec.decode(b.subarray(pos+46,pos+46+n));must(safeName(name)&&!files.has(name),'ZIP 有重複或不安全路徑');pos+=46+n;
  must(off===localEnd&&off+30+n<=start&&v.getUint32(off,true)===0x04034b50&&v.getUint16(off+6,true)===flags&&v.getUint16(off+8,true)===method&&v.getUint32(off+14,true)===crc&&v.getUint32(off+18,true)===len&&v.getUint32(off+22,true)===len&&v.getUint16(off+26,true)===n&&v.getUint16(off+28,true)===0,'ZIP 檔案標頭不一致');must(dec.decode(b.subarray(off+30,off+30+n))===name,'ZIP 檔名不一致');const dataStart=off+30+n;localEnd=dataStart+len;must(localEnd<=start,'ZIP 資料範圍錯誤');must(len<=(name==='archive.json'?MAX_JSON:name==='manifest.json'?512*1024:name==='README.txt'?64*1024:1000000),'單一檔案超過限制');const data=b.subarray(dataStart,localEnd);must(crc32(data)===crc,'ZIP CRC 校驗失敗：'+name);files.set(name,data);
 }
 must(pos===end&&localEnd===start,'ZIP 有未知內容');return files;
}
function fromBase64(s){must(typeof s==='string'&&s.length<=1333340,'圖片編碼錯誤');return Uint8Array.from(atob(s),x=>x.charCodeAt(0));}
function toBase64(b){let s='';for(let i=0;i<b.length;i+=16384)s+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(s);}
function json(bytes,limit){must(bytes&&bytes.length<=limit,'缺少資料檔或超過上限');return JSON.parse(dec.decode(bytes));}
function archivePaths(a){const paths=new Set();must(Array.isArray(a.records)&&a.records.length<=MAX_DOCS,'備份筆數超過 '+MAX_DOCS+' 筆上限');for(const r of a.records){const d=r.data;must(d&&typeof d==='object','備份資料格式錯誤');const list=['memories','adventureRuns'].includes(r.collection)?d.imagePaths:r.collection==='portraitAssets'?[d.initial?.path,d.current?.path].filter(Boolean):[];must(Array.isArray(list),'圖片欄位格式錯誤');for(const p of list){must(safePath(p),'圖片路徑錯誤');paths.add(p);}}return [...paths].sort();}
export async function inspectZip(file,project,progress=()=>{}){
 must(file&&file.size>0&&file.size<=MAX_ZIP,'請選擇 156 MiB 以下 URC ZIP');const files=readZip(new Uint8Array(await file.arrayBuffer())),m=json(files.get('manifest.json'),512*1024),ab=files.get('archive.json'),a=json(ab,MAX_JSON);must(files.has('README.txt')&&m.format==='URC-backup-v1'&&m.complete===true&&Array.isArray(m.missing)&&m.missing.length===0&&m.project===project&&a.format==='URC-archive-v1'&&a.project===project,'非本專案完整備份；不完整安全備份僅供人工保存');must(typeof m.createdAt==='string'&&typeof m.archiveSha256==='string'&&await sha256(ab)===m.archiveSha256,'資料 SHA-256 校驗失敗');must(await sha256(enc.encode(canonical(a)))===m.archiveSha256,'archive.json 不是 URC 原始資料格式');const paths=archivePaths(a),items=m.media;must(Array.isArray(items)&&items.length===paths.length&&items.length<=MAX_MEDIA&&files.size===items.length+3,'圖片清單或 ZIP 檔案數不符');const seen=new Set();let total=0;for(const [i,x] of items.entries()){must(x&&paths.includes(x.path)&&!seen.has(x.path)&&Number.isInteger(x.size)&&x.size>0&&x.size<=1000000&&/^[a-f0-9]{64}$/.test(x.sha256),'圖片清單錯誤');seen.add(x.path);const b=files.get('media/'+x.path);must(b&&b.length===x.size&&await sha256(b)===x.sha256,'圖片 SHA-256 校驗失敗：'+x.path);must(String.fromCharCode(...b.subarray(0,4))==='RIFF'&&String.fromCharCode(...b.subarray(8,12))==='WEBP','圖片不是 WebP');total+=b.length;must(total<=MAX_BYTES,'圖片總量超過150 MiB');progress(`圖片完整性檢查 ${i+1}/${items.length}`);}
 return {archive:a,manifest:m,files,media:items};
}
export async function exportBackup(call,{safety=false,progress=()=>{}}={}){
 progress('讀取一致的紀念館資料快照…');const s=await call({action:'snapshot'}),ab=enc.encode(canonical(s.archive));must(ab.length<=MAX_JSON&&await sha256(ab)===s.hash,'快照校驗失敗');const paths=archivePaths(s.archive);must(JSON.stringify(paths)===JSON.stringify(s.paths),'圖片路徑清單不符');const items=[],missing=[],entries=[];let total=0;
 for(const [i,path] of paths.entries()){progress(`讀取圖片 ${i+1}/${paths.length}`);const m=await call({action:'readMedia',path});if(m.missing){must(safety,'正式備份缺少 Firebase 圖片：'+path+'；未建立備份');missing.push(path);continue;}const b=fromBase64(m.base64);must(b.length===m.size&&await sha256(b)===m.sha256,'下載圖片校驗失敗：'+path);total+=b.length;must(total<=MAX_BYTES,'圖片總量超過 150 MiB');items.push({path,size:b.length,sha256:m.sha256});entries.push(['media/'+path,b]);}
 const m={format:'URC-backup-v1',sourceVersion:'1.2.4',project:s.archive.project,createdAt:new Date().toISOString(),complete:missing.length===0,archiveSha256:s.hash,media:items,missing};
 const readme='URC 紀念館備份（V1.2.6）\n'+(m.complete?'完整的受支援資料與 Firebase 圖片。':'不完整安全備份：現場缺少圖片，僅人工保存，不可直接復原。')+'\n包含私人封存回憶及原始肖像，請離線妥善保管。\n外部圖片／影片只保留連結；不含密碼、驗證憑證、私人 IP、管理授權及登入資料。\n復原需同一 Firebase 專案、既有初始化及管理者權限；不自動刪除額外紀錄。\n勿修改、重新壓縮 ZIP。\n';
 const blob=makeZip([['manifest.json',enc.encode(JSON.stringify(m,null,2))],['archive.json',ab],['README.txt',enc.encode(readme)],...entries]);progress('由伺服器重新比對資料及圖片…');const finish=await call({action:'finishExport',hash:s.hash,media:items,missing,safety});const ts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date()).replaceAll('-','').replaceAll(':','').replace(' ','_');return {blob,filename:`URC_${safety?'BeforeRestore':'Backup'}_${ts}${missing.length?'_INCOMPLETE':''}.zip`,id:finish.id,createdAt:finish.createdAt,hash:s.hash,manifest:m};
}
export function downloadBackup(b){const u=URL.createObjectURL(b.blob),a=document.createElement('a');a.href=u;a.download=b.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);}
export async function previewBackup(call,source,mode,progress=()=>{}){
 progress('比對正式資料及關聯…');const p=await call({action:'preview',archive:source.archive,media:source.media,mode});must(p.sourceHash===source.manifest.archiveSha256,'伺服器檔案校驗不一致');const targets=new Set(p.targetMedia),mediaStatus=[];
 for(const [i,x] of source.media.entries()){progress(`比對現有圖片 ${i+1}/${source.media.length}`);const m=await call({action:'inspectMedia',path:x.path});mediaStatus.push({path:x.path,status:m.missing?'missing':m.size===x.size&&m.sha256===x.sha256?'identical':'conflict',target:targets.has(x.path)});}
 return {...p,mediaStatus,mode};
}
export async function restoreBackup(call,source,preview,safety,progress=()=>{}){
 if(preview.mode==='overlay')must(safety.manifest.complete===true&&!safety.manifest.missing.length,'安全備份不完整，禁止覆蓋復原');
 must(preview.mode!=='check'&&safety.hash===preview.currentHash,'須使用同一份預覽的復原前備份');must(!preview.mediaStatus.some(x=>x.target&&x.status==='conflict'),'存在不同圖片的同名路徑，不可覆蓋');progress('建立經確認的復原計畫…');const p=await call({action:'prepare',archive:source.archive,media:source.media,mode:preview.mode,currentHash:preview.currentHash,safetyId:safety.id,confirm:true});
 for(const [i,x] of p.target.entries()){progress(`驗證及補回圖片 ${i+1}/${p.target.length}`);await call({action:'stage',id:p.id,path:x.path,base64:toBase64(source.files.get('media/'+x.path))});}
 progress('交易式寫入資料與記錄…');try{return await call({action:'commit',id:p.id,archive:source.archive,media:source.media,confirm:true})}
 catch(e){
  const status=await call({action:'commitStatus',id:p.id,sourceHash:preview.sourceHash}).catch(()=>null);
  if(status?.historical)return status;
  throw Error((e.message||'提交中斷')+'。尚未確認提交結果，請先核對復原紀錄，勿直接重送新計畫。計畫 '+p.id);
 }
}
