// Local-only screenshot UI, following the adventure journal interaction.
export function adminPartyOcrHtml(){
 return `<div class="party-ocr adv-ocr-zone" data-party-ocr-zone>貼上隊伍列表截圖，自動辨識在場的人與職業（辨識只在本機，截圖不上傳）
 <br><button type="button" class="adv-ocr-btn" data-party-ocr-pick>選擇截圖辨識</button><input type="file" data-party-ocr-file accept="image/*" hidden aria-label="隊伍列表截圖"><span class="adv-ocr-drop-hint"> 或將圖片拖拉至此區</span>
 <div class="adv-ocr-msg" data-party-ocr-status role="status"></div>
 <div data-party-ocr-preview hidden><button type="button" class="adv-ocr-zoom" data-party-ocr-zoom aria-pressed="false">放大原圖</button>
 <div data-party-ocr-scroll><img data-party-ocr-img alt="隊伍列表辨識原圖"></div></div></div>`;
}
export function setAdminOcrEvidence(row,member){
 const img=row.querySelector('[data-ocr-badge]'),warning=row.querySelector('[data-ocr-warning]');
 const thumb=/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(member.iconPreview||'')?member.iconPreview:'';
 const role={tank:'坦克',heal:'補師',dps:'輸出'}[member.roleGroup]||'定位待確認';
 if(thumb){img.src=thumb;img.alt='原圖職業徽章：'+role;img.title=role;}else img.removeAttribute('src');
 img.hidden=!thumb;
 const issues=Array.isArray(member.uncertain)?member.uncertain:[];
 warning.textContent=issues.join('；');warning.hidden=!issues.length;
 row.classList.toggle('admin-ocr-uncertain',!!issues.length);
}
export function mountAdminPartyOcr(form,{allowed,recognize,apply,message},doc=document,urls=URL){
 const zone=form.querySelector('[data-party-ocr-zone]'),file=form.querySelector('[data-party-ocr-file]'),pick=form.querySelector('[data-party-ocr-pick]');
 const status=form.querySelector('[data-party-ocr-status]'),preview=form.querySelector('[data-party-ocr-preview]'),img=form.querySelector('[data-party-ocr-img]'),scroll=form.querySelector('[data-party-ocr-scroll]'),zoom=form.querySelector('[data-party-ocr-zoom]');
 if(!zone||!file||!pick||!status||!preview||!img||!scroll||!zoom)return ()=>{};
 const ctl=new AbortController(),on=(target,type,fn)=>target.addEventListener(type,fn,{signal:ctl.signal});
 let alive=true,working=false,previewUrl='',dragDepth=0;
 const current=()=>alive&&form.isConnected&&allowed();
 const setZoom=large=>{scroll.classList.toggle('adv-ocr-enlarged',large);zoom.setAttribute('aria-pressed',String(large));zoom.textContent=large?'縮回預覽':'放大原圖';scroll.scrollLeft=0;scroll.scrollTop=0;};
 const release=()=>{img.removeAttribute('src');if(previewUrl)urls.revokeObjectURL(previewUrl);previewUrl='';preview.hidden=true;setZoom(false);};
 const run=async f=>{
  if(!current())return;
  if(working)return;
  if(!f||!f.type?.startsWith('image/')){status.textContent='請選擇一張圖片檔案進行辨識。';return;}
  working=true;form.dataset.ocrBusy='1';pick.disabled=true;
  const setStatus=t=>{if(current())status.textContent=t;};
  try{
   release();previewUrl=urls.createObjectURL(f);img.src=previewUrl;preview.hidden=false;
   setStatus('辨識中…');
   const {members}=await recognize(f,setStatus);
   if(!current())return;
   if(!Array.isArray(members)||!members.length)throw Error('找不到隊伍列表');
   apply(members);
   const uncertain=members.filter(m=>m.uncertain?.length).length;
   setStatus(`已擷取 ${members.length} 列，辨識職業 ${members.filter(m=>m.job).length} 列${uncertain?'，其中 '+uncertain+' 列需特別確認':''}。職位為推定，請對照逐列徽章與原圖確認後再儲存。`);
   message?.('截圖辨識完成，配置已填入，請確認後儲存');
  }catch(e){if(current()){setStatus('辨識失敗：'+e.message+'（可對照原圖手動填寫）');message?.('截圖辨識未完成：'+e.message,true);}}
  finally{working=false;delete form.dataset.ocrBusy;pick.disabled=false;file.value='';}
 };
 on(pick,'click',()=>{if(current()&&!working)file.click();});
 on(file,'change',()=>run(file.files?.[0]));
 on(zoom,'click',()=>setZoom(zoom.getAttribute('aria-pressed')!=='true'));
 const fileDrag=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
 on(zone,'dragenter',e=>{if(!fileDrag(e))return;e.preventDefault();e.stopPropagation();dragDepth++;zone.classList.add('adv-ocr-dragover');});
 on(zone,'dragover',e=>{if(!fileDrag(e))return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect=working?'none':'copy';zone.classList.add('adv-ocr-dragover');});
 on(zone,'dragleave',e=>{if(!fileDrag(e))return;e.preventDefault();e.stopPropagation();if(--dragDepth<=0){dragDepth=0;zone.classList.remove('adv-ocr-dragover');}});
 on(zone,'drop',e=>{if(!fileDrag(e))return;e.preventDefault();e.stopPropagation();dragDepth=0;zone.classList.remove('adv-ocr-dragover');if(!current()||working)return;const files=Array.from(e.dataTransfer?.files||[]);if(files.length!==1||!files[0].type.startsWith('image/')){status.textContent='請拖拉一張圖片檔案進行辨識。';return;}run(files[0]);});
 on(doc,'paste',e=>{if(!current())return;const f=Array.from(e.clipboardData?.files||[]).find(x=>x.type.startsWith('image/'))||Array.from(e.clipboardData?.items||[]).find(x=>x.type.startsWith('image/'))?.getAsFile();if(f){e.preventDefault();run(f);}});
 return ()=>{alive=false;ctl.abort();release();delete form.dataset.ocrBusy;zone.classList.remove('adv-ocr-dragover');};
}
