// Read-only backup-scope capacity. The backend supplies the live limits and measured values.
const MiB=1024*1024;
const defaults={documents:4000,jsonBytes:4*MiB,mediaCount:300,mediaBytes:150*MiB};
const metrics=[['文件數量','documents','筆'],['資料 JSON','jsonBytes','MiB'],['圖片數量','mediaCount','張'],['圖片總容量','mediaBytes','MiB']];
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const numeric=(n,unit)=>unit==='MiB'?(n/MiB).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):n.toLocaleString('en-US');
const format=(n,unit)=>valid(n)?numeric(n,unit)+' '+unit:'未統計';
function measured(data,key){
 if(!data)return {value:null,bound:false};
 if(key==='mediaBytes'&&data.mediaBytes===null&&(data.missingMedia||data.unreadableMedia)&&valid(data.knownMediaBytes)&&data.knownMediaBytes>0)return {value:data.knownMediaBytes,bound:true};
 return {value:valid(data[key])?data[key]:null,bound:key==='documents'&&data.lowerBound===true};
}
export function renderBackupCapacity(data=null,{loading=false,error=false}={}){
 const rows=metrics.map(([label,key,unit])=>{
  const {value,bound}=measured(data,key),limit=valid(data?.limits?.[key])&&data.limits[key]>0?data.limits[key]:defaults[key];
  const ratio=value===null?null:value/limit*100;
  return {label,key,unit,value,bound,limit,ratio,tone:ratio===null?'unknown':ratio>=100?'danger':ratio>=80?'warning':'normal'};
 });
 const broken=!!(data&&(data.missingMedia||data.unreadableMedia||data.oversizedMedia));
 const over=rows.some(x=>x.value!==null&&x.value>x.limit);
 const exact=rows.some(x=>x.value===x.limit);
 const near=rows.some(x=>x.tone==='warning');
 const unknown=rows.some(x=>x.value===null||x.bound);
 let level='unknown',status='尚未檢測。';
 if(error){level='warning';status='無法讀取目前容量，請重新檢測。';}
 else if(loading){status='正在檢測備份容量…';}
 else if(data){
  if(over){level='danger';status='已超過備份上限，請先處理容量問題。';}
  else if(exact){level='danger';status='已達備份上限，請留意新增資料。';}
  else if(near){level='warning';status='部分用量已接近上限，請安排容量調整。';}
  else if(broken||unknown){level='warning';status='部分容量無法完整確認，請檢查下方提示。';}
  else{level='normal';status='目前各項用量均在上限內。';}
 }
 const notes=[];
 if(data?.lowerBound)notes.push('文件已超過上限，其他項目暫不統計。');
 if(data?.mediaCount>data?.limits?.mediaCount)notes.push('圖片數量已超過上限，暫不逐張檢測容量。');
 if(valid(data?.missingMedia)&&data.missingMedia)notes.push('缺少 '+data.missingMedia+' 張圖片。');
 if(valid(data?.unreadableMedia)&&data.unreadableMedia)notes.push('有 '+data.unreadableMedia+' 張圖片無法核對大小。');
 if(valid(data?.oversizedMedia)&&data.oversizedMedia)notes.push('有 '+data.oversizedMedia+' 張圖片超過單張上限。');
 if(broken)notes.push('請先檢查圖片，容量正常不代表備份完整。');
 const when=data&&Number.isFinite(Date.parse(data.checkedAt))?new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',dateStyle:'medium',timeStyle:'medium',hourCycle:'h23'}).format(new Date(data.checkedAt))+'（臺北時間）':'尚未檢測';
 const cards=rows.map(({label,unit,value,bound,limit,ratio,tone})=>{
  const percent=ratio===null?'—':(bound?'≥ ':'')+(ratio>100?ratio.toFixed(2):(Math.floor(ratio*10)/10).toFixed(1))+'%';
  return `<div class="capacity-item" data-level="${tone}"><div class="capacity-item-top"><span>${label}</span><span class="capacity-pct">${percent}</span></div><div class="capacity-item-values"><span>${bound?'≥ ':''}${format(value,unit)}</span><span>上限 ${format(limit,unit)}</span></div><div class="capacity-meter" aria-hidden="true"><span class="capacity-meter-inner" style="width:${Math.min(100,ratio??0)}%"></span></div></div>`;
 }).join('');
 return `<div class="capacity-heading"><h3>備份容量監測</h3><button type="button" class="button" data-capacity-refresh ${loading?'disabled':''}>重新檢測</button></div><p class="capacity-overall" data-level="${level}" role="status" aria-live="polite">${status}</p><div class="capacity-grid">${cards}</div>${notes.length?`<p class="admin-warning small">${notes.join(' ')}</p>`:''}<div class="capacity-footer small muted"><p>${data?'最後檢測：':''}${when}</p><p>使用率達 80% 提醒；超過上限時無法建立完整備份。</p></div><p class="small muted">統計完整備份所需的文件與圖片，非 Firebase 帳戶總用量。ZIP 上限為 156 MiB，實際大小於匯出時確認。</p>`;
}
