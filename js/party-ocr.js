// URC party-list screenshot recognition.
// Runs entirely in the admin's browser: the screenshot is never uploaded.
// The OCR engine (onnxruntime-web, cdnjs) and the PP-OCRv4 recognition
// model + character table (unpkg) are downloaded once on first use and
// kept in the browser Cache Storage / HTTP cache afterwards.
// Job glyph templates are 32x32 masks derived from the public
// xivapi/classjob-icons set; only the masks are embedded here.

const ORT_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.20.1/';
const MODEL_URL = 'https://unpkg.com/@gutenye/ocr-models@1.4.2/assets/ch_PP-OCRv4_rec_infer.onnx';
const KEYS_URL = 'https://unpkg.com/@gutenye/ocr-models@1.4.2/assets/ppocr_keys_v1.txt';
const CACHE_NAME = 'urc-party-ocr-v1';

const JOB_TEMPLATES = {
  PLD:'AAAAAAAAAAACAYBABwPA4AeDweAH///gB///4Af//+AHg8HgB4PB4AeDweAHg8HgB4PB4AeDweAHg8HgB4PB4AeDweAHg8HgB4PB4APDw8ADw8PAA+PHwAHzz4AB+98AAP//AAB//gAAP/wAAB/wAAAH4AAAA8AAAAAAAAAAAAA=',
  WAR:'AAAAAAAAAAAAAAAAAAAAAAAAAAAB4AeAA+AHwAfgB+AP8A/wD/AP8B/4P/gef/54Pn/+fD4f+Dw8B+A8PAAAPDwAADw8B+A8Ph/4fD5//nwef/54H/w/+A/wD/AP8A/wB+AH4APgB8AB4AeAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  DRK:'AAAAAAAAAAAAAQAAAAOAAAADgAAAA4AAAOOOAAD//gAAf/wAAD/4AAAf8AAAf/gAAP/+AAP33wAHx8fABh/gwAB+/AAAfPwAAD74AAAf8AAAD+AAAA/gAAAHwAAAB8AAAAeAAAADgAAAA4AAAAOAAAADAAAAAQAAAAAAAAAAAAA=',
  GNB:'AAAAAAAAAAAADgAAAA4AOAAfAHgAP+DwAP/78AH//+AD///AB/A/wA/AP4APgH8AHwD+AB4B/AAeA/gAPgfwAD4P4AA+H8HgHD+B4AB/A+AA/gPgAfwHwAP4B8AH8A+AB/A/gA///wAf//+APv//gDw/8wA4AwAAAAAAAAAAAAA=',
  WHM:'AAAAAAAAAAAAAcAAAAPwAAAB+AAAAHgAAA88AAAPvAAAH7wAAB+8AAAPvAAABnwAAHD4AAB/+AAAf/AAAD/gAAAPwAAAA4AAAAOAAAADgAAAA4AAAAOAAAADgAAAA4AAAAOAAAADgAAAA4AAAAOAAAADgAAAAQAAAAAAAAAAAAA=',
  AST:'AAAAAAAAAAAAAAAAAAAAAAAf/gAAH/4AAB/+AAAAfnwD/8/8A//v8AP/7+AD/++AA8HvAAPB7wADwe4AA8HuAAOB7gADge4AAAHuAACB7gADwe4AB4HgAA/B4AAP/+AAH//gAD3/wAA4AAAAMAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  SCH:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/wAAP//AAP//8AD///AHPw/OB5+fng+Pnx8Ph54fD4f+Hw+H/h8Pj58fD/+f/wf/n/4H/w/+A/4H/AD8A/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  SGE:'AAAAAAAAAAAAAYAAAAPAAAADwAAAD/AAAB/4AAAf+AAAH/gAAw/wwAPH48AD88/gB/PP4A/zz/AP48fwB+PH4AHBg4AA4YcAAOPHAADv9wAAb/YAAGfmAABzzgAAA8AAAAGAAAABgAAAAYAAAAGAAAABgAAAAYAAAAAAAAAAAAA=',
  MNK:'AAAAAAAAAAAAAPAAAAHwAAAH4AAAD+AAAB/AAAA/AAAAfgeAAfwPgAP4HwAH8H8AD8D+AB+B/AA/A/gcPgfgfDgfwPwAP4H4AH8H8AD8D+AA+B/AAfA/gAHAfgAAAfwAAAP4AAAH8AAAB+AAAA+AAAAPAAAAAAAAAAAAAAAAAAA=',
  DRG:'AAAAAAAAAAAADDAAABw4AAAcOAAAHDgAABw4AAAcOAAAHDgAABw4AAHcO4AB/n+AAf//gAD//wAA9+8AAHGOAABwDgAAeBwAAD58AAA//AAAH/gAAB54AAAOcAAADnAAAA5wAAAH4AAAB+AAAAfgAAADwAAAA8AAAAAAAAAAAAA=',
  NIN:'AAAAAAAAAAAB+AAAAH4AAAAfgAAAB8AAAAPgAAAB8AAAP/gAAP/8AAH//AAD//wAB/D+AA/gfgAPwD4AH8A+AB+AHgA/gB4AP8A+BD/APgw/4Hw4O//8cDn//+A4///AOH//gDg//gAYB/gAGAAAABgAAAAIAAAAAAAAAAAAAAA=',
  SAM:'AAAAAAAAAAAAH/AAAH/8AAH//gAD/h4AB/gAAA/wACAfwYBwHwPAcB8DwHg/A8B4P4fgPD/P/jw///+8P////D3///w8f/P8PA/x/BwP8PweD/D8Hg/w+A8P8fgHAAHwAwAH8AAAD+AAP//AAH//gAA//gAAD/gAAAAAAAAAAAA=',
  RPR:'AAAAAAAAAAAAAwAAAAcAAAAHAAAABgAAAA4AAAAOGAAAH/gAAB/8AAAf/AAAPz4AAD4OAAA8DwACfA8ABnwPAAZ8DwAO/h4ADv/+EA/v/HAP4/HgD8AHwA/wf4AP//4AB//4AAP/4AAH/wAABwAAAAcAAAAGAAAAAAAAAAAAAAA=',
  VPR:'AAAAAAAAAAAAgAEAAYABgAGAAYADwAPAA8ADwAf4H+AH/D/gB/w/4Ac8POAHHDjgBx544AeeOeAH3DvgB/w/4Af8P+AB+B+AAfgfgAD4HwAA8A8AAPAPAADwDwAAcA4AAHAOAABwDgAAcA4AADgcAAA4HAAAGBgAAAAAAAAAAAA=',
  BRD:'AAAAAAAAAAAAAAOAAAAHwAP//8AH///AB///wAf//8AHAAfAACIjwABnc8AAd3PAAHdzwAB3c8AAd3PAAHdzwAB3c8AAd3PAAHdzwAB3c8AAd3PAAHd3wABmN8ABAA+AA8AfgAHwfwAB//4AAP/8AAA/8AAAD8AAAAAAAAAAAAA=',
  MCH:'AAAAAAAAAAAHgAAAB8AAAAfgAAAD+AAAAfwAAAB/AAADv4AAA9/AAAP38AAB+/gAAPz+AAA/fwAAH7+AAA/PwAAfz8AAHd/AAB//AAAfvAAAH7wAAA/eAAAB3wAAAe8AAAH/AAAA/wAAAH4AAAB+AAAAPAAAABgAAAAAAAAAAAA=',
  DNC:'AAAAAAAAAAAAAYAAAAGAAAADwAAAB+AAAA/wAAA//AAA/n8AA/5/wAf+f+AHn/ngB4/x4AcP8OAHjnHgB45x4AfMM+ADwAPAAeAHgADwDwAAeB4AADw8AAA+fAAAH/gAAA/wAAAH4AAAB+AAAAPAAAADwAAAAYAAAAAAAAAAAAA=',
  BLM:'AAAAAAAAAAAAAAA8AADgfAAD4fwAB+P8AA/H+AA/3/AAf/7wAPn94ADx88AB+MOAA/8HgAf/hxgP/8/4H8/v+B8B9/A+APHwPAD54DwAe8A8AH/APAB/gDwA/wA+AP4AHgH8AB+D8AAP/+AAB//AAAP/gAAA/gAAAAAAAAAAAAA=',
  SMN:'AAAAAAAAAAAcAAAAHgAAAB8AAAAPgAAAD+AAAAfwAAAH+ABAB/4A8AP/APAD/8DwA//w8AHv/fAB5//wAeH/8AHgP/AA8A/wAPAH4ADwB+AA8A/gAPAfwADwP4AAcH+AAHH/AAB//gAP//wAD//4AA//8AAD/4AAAAAAAAAAAAA=',
  RDM:'AAAAAAAAAAAAABgAAAAYAAAAGAAAADgAAAA4AAAAOAAAADgAAAA4AAAAOAAAADwAAAA8AAAAPAAAADwAACA8AAA4fgAAPv+AAB//gAAf4AAAf9wAAf++AAH/vgAAP74AAB/+AAA/zAAAP+AAAH/8AAAH/AAAADwAAAAAAAAAAAA=',
  PCT:'AAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAcAA4APAB+ADgA+GB4AeDw8AfA8fAHvuPgDz8PwB8/H8AePh/APgB/wDzw/8A9+f+APfv/ADz3jwA+B48APgcOAD8PHgA/jjwAH5/8AA+/+AAHf+AAAH+AAAAAAAAAAAAAAAAAAAAAAAA='
};
const TANK_JOBS = ['PLD','WAR','DRK','GNB'];
const HEALER_JOBS = ['WHM','AST','SCH','SGE'];
const MELEE_JOBS = ['MNK','DRG','NIN','SAM','RPR','VPR'];
const RANGED_JOBS = ['BRD','MCH','DNC'];
const CASTER_JOBS = ['BLM','SMN','RDM','PCT'];
const DPS_JOBS = [...MELEE_JOBS, ...RANGED_JOBS, ...CASTER_JOBS];

let ortPromise = null;
let sessionPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = resolve;
    el.onerror = () => reject(new Error('OCR 引擎下載失敗，請檢查網路後再試一次'));
    document.head.appendChild(el);
  });
}

async function cachedFetch(url, onStatus, label) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(url);
    if (hit) return hit;
    onStatus?.(`第一次使用，正在下載${label}（之後會存在瀏覽器快取，不用重下）…`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${label}下載失敗（${res.status}）`);
    await cache.put(url, res.clone());
    return res;
  } catch (err) {
    if (err instanceof TypeError) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${label}下載失敗（${res.status}）`);
      return res;
    }
    throw err;
  }
}

async function getSession(onStatus) {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      if (!window.ort) {
        onStatus?.('正在載入 OCR 引擎…');
        await loadScript(ORT_BASE + 'ort.wasm.min.js');
      }
      const ort = window.ort;
      ort.env.wasm.wasmPaths = ORT_BASE;
      ort.env.wasm.numThreads = 1;
      const [modelRes, keysRes] = await Promise.all([
        cachedFetch(MODEL_URL, onStatus, '中文 OCR 模型（約 11MB）'),
        cachedFetch(KEYS_URL, onStatus, 'OCR 字元表'),
      ]);
      const [modelBuf, keysText] = await Promise.all([modelRes.arrayBuffer(), keysRes.text()]);
      const keys = keysText.split(/\r?\n/);
      if (keys.length && keys[keys.length - 1] === '') keys.pop();
      const characters = ['blank', ...keys, ' '];
      onStatus?.('正在啟動 OCR 引擎…');
      const session = await ort.InferenceSession.create(modelBuf, { executionProviders: ['wasm'] });
      return { ort, session, characters };
    })().catch(err => { sessionPromise = null; throw err; });
  }
  return sessionPromise;
}

// ---- party list layout detection ----
// The party list HP/MP bars are bright cyan horizontal lines. Each row
// produces two close cyan lines (bar edges); eight rows repeat at a
// steady pitch. Find that pattern in the left part of the image.
function detectLayout(data, W, H) {
  const xLimit = Math.min(W, Math.max(Math.floor(W * 0.22), Math.min(W, 430)));
  const rowCount = new Int32Array(H);
  for (let y = 0; y < H; y++) {
    let count = 0;
    const base = y * W * 4;
    for (let x = 0; x < xLimit; x++) {
      const i = base + x * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (b > 140 && g > 110 && b > r + 35) count++;
    }
    rowCount[y] = count;
  }
  const threshold = Math.min(90, Math.max(25, W * 0.03));
  const peaks = [];
  for (let y = 2; y < Math.floor(H * 0.95); y++) {
    if (rowCount[y] <= threshold) continue;
    let isPeak = true;
    for (let d = -3; d <= 3; d++) {
      if (d && rowCount[y + d] > rowCount[y]) { isPeak = false; break; }
    }
    if (!isPeak) continue;
    const last = peaks[peaks.length - 1];
    if (!last || y - last.y > 3) peaks.push({ y, count: rowCount[y] });
    else if (rowCount[y] > last.count) peaks[peaks.length - 1] = { y, count: rowCount[y] };
  }
  const candidates = [];
  for (let i = 0; i + 1 < peaks.length; i++) {
    const gap = peaks[i + 1].y - peaks[i].y;
    if (gap >= 3 && gap <= 14) candidates.push({ y: peaks[i].y, gap });
  }
  let best = null;
  for (const start of candidates) {
    for (let pitch = 24; pitch <= 115; pitch++) {
      let matched = 0, error = 0;
      const tops = [];
      for (let k = 0; k < 8; k++) {
        const expected = start.y + pitch * k;
        const hit = candidates
          .filter(c => Math.abs(c.y - expected) <= 4)
          .sort((a, b) => Math.abs(a.y - expected) - Math.abs(b.y - expected))[0];
        if (!hit) break;
        matched++;
        error += Math.abs(hit.y - expected);
        tops.push(hit.y);
      }
      if (matched === 8 && (!best || error < best.error)) {
        best = { tops, pitch, error, gap: start.gap };
      }
    }
  }
  if (!best) return null;
  const scale = best.pitch / 45;
  // HP bar left edge from column projection over the eight bar bands.
  const colLimit = Math.min(W, Math.max(Math.floor(W * 0.35), Math.min(W, 430)));
  const colCount = new Int32Array(colLimit);
  for (const top of best.tops) {
    for (let y = top; y <= top + best.gap + 2 && y < H; y++) {
      const base = y * W * 4;
      for (let x = 0; x < colLimit; x++) {
        const i = base + x * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (b > 140 && g > 110 && b > r + 35) colCount[x]++;
      }
    }
  }
  const colThreshold = 8 * best.gap * 0.35;
  let barX = -1, run = 0;
  for (let x = 0; x < colLimit; x++) {
    if (colCount[x] > colThreshold) {
      if (barX < 0) barX = x;
      run++;
      if (run > 20 * scale) break;
    } else if (run <= 20 * scale) {
      barX = -1; run = 0;
    }
  }
  if (barX < 0) return null;
  return { tops: best.tops, pitch: best.pitch, scale, barX };
}

// ---- job icon classification ----
function decodeTemplate(b64) {
  const bin = atob(b64);
  const mask = new Uint8Array(32 * 32);
  for (let i = 0; i < 32 * 32; i++) {
    mask[i] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
  }
  return mask;
}
const TEMPLATE_MASKS = Object.fromEntries(
  Object.entries(JOB_TEMPLATES).map(([code, b64]) => [code, decodeTemplate(b64)])
);

function normalizeMask(mask, w, h) {
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const out = new Uint8Array(32 * 32);
  if (maxX < 0) return out;
  const cw = maxX - minX + 1, ch = maxY - minY + 1;
  const scale = Math.min(28 / cw, 28 / ch);
  const dw = Math.max(1, Math.round(cw * scale)), dh = Math.max(1, Math.round(ch * scale));
  const ox = Math.floor((32 - dw) / 2), oy = Math.floor((32 - dh) / 2);
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
    const sx = minX + Math.floor(x / scale), sy = minY + Math.floor(y / scale);
    if (mask[sy * w + sx]) out[(oy + y) * 32 + ox + x] = 1;
  }
  return out;
}

function maskIoU(a, b, dx, dy) {
  let inter = 0, union = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const sx = x - dx, sy = y - dy;
    const av = (sx >= 0 && sx < 32 && sy >= 0 && sy < 32) ? a[sy * 32 + sx] : 0;
    const bv = b[y * 32 + x];
    if (av && bv) inter++;
    if (av || bv) union++;
  }
  return union ? inter / union : 0;
}

function classifyIcon(data, W, H, cx, cy, scale) {
  const half = Math.round(15 * scale);
  const x0 = Math.round(cx - half), y0 = Math.round(cy - half);
  const size = half * 2;
  const gold = new Uint8Array(size * size);
  let sumR = 0, sumG = 0, sumB = 0, bgCount = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = x0 + x, py = y0 + y;
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const i = (py * W + px) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const isGold = r > 85 && g > 65 && r > b + 25 && g > b + 15;
    const border = x < 3 * scale || y < 3 * scale || x >= size - 3 * scale || y >= size - 3 * scale;
    if (isGold && !border) gold[y * size + x] = 1;
    if (!isGold && !border) { sumR += r; sumG += g; sumB += b; bgCount++; }
  }
  const avgR = sumR / Math.max(1, bgCount), avgG = sumG / Math.max(1, bgCount), avgB = sumB / Math.max(1, bgCount);
  let pool = DPS_JOBS;
  if (avgB > avgR + 8 && avgB >= avgG) pool = TANK_JOBS;
  else if (avgG > avgR + 6 && avgG >= avgB) pool = HEALER_JOBS;
  const mask = normalizeMask(gold, size, size);
  let best = { job: '', score: 0 }, second = 0;
  for (const code of pool) {
    const template = TEMPLATE_MASKS[code];
    let score = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      score = Math.max(score, maskIoU(mask, template, dx, dy));
    }
    if (score > best.score) { second = best.score; best = { job: code, score }; }
    else if (score > second) second = score;
  }
  return { ...best, margin: best.score - second };
}

// Adventure-specific badge localization; keep the original admin OCR path unchanged.
function badgePixel(r,g,b){
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;
 if(hi<=23||delta/hi<=.19)return -1;
 const h=60*(hi===r?((g-b)/delta+6)%6:hi===g?(b-r)/delta+2:(r-g)/delta+4);
 if(h>=188&&h<315)return 0; // blue: tank
 if(h>=65&&h<=158)return 1;  // green: healer
 if(h<=23||h>334)return 2;   // red: damage
 if(h>23&&h<65&&r>65&&g>42&&r>b+15&&g>b+8)return 3; // gold glyph/frame
 return -1;
}
function locateAdventureBadges(data,W,H,layout){
 const {tops,scale,barX}=layout;
 // A bright cyan background may make barX zero even when all eight rows are found.
 // Always include a badge search window of two row pitches from the left edge.
 const searchRight=Math.max(barX+Math.round(20*scale),Math.round(90*scale));
 const xMax=Math.min(W,Math.ceil(Math.max(barX+36*scale,108*scale)));
 const yMin=Math.max(0,Math.floor(tops[0]-48*scale)),yMax=Math.min(H,Math.ceil(tops.at(-1)+20*scale));
 const stride=xMax+1,rows=yMax-yMin;
 const sums=Array.from({length:4},()=>new Int32Array((rows+1)*stride));
 for(let y=0;y<rows;y++){
  const run=[0,0,0,0];
  for(let x=0;x<xMax;x++){
   const i=((y+yMin)*W+x)*4,k=badgePixel(data[i],data[i+1],data[i+2]);
   if(k>=0)run[k]++;
   for(let c=0;c<4;c++)sums[c][(y+1)*stride+x+1]=sums[c][y*stride+x+1]+run[c];
  }
 }
 const count=(k,x0,y0,x1,y1)=>{
  x0=Math.max(0,x0);x1=Math.min(xMax,x1);y0=Math.max(0,y0-yMin);y1=Math.min(rows,y1-yMin);
  if(x1<=x0||y1<=y0)return 0;
  const a=sums[k];return a[y1*stride+x1]-a[y0*stride+x1]-a[y1*stride+x0]+a[y0*stride+x0];
 };
 const inner=Math.max(3,Math.round(11*scale)),outer=Math.max(inner+1,Math.round(16*scale)),border=Math.max(1,Math.round(3*scale));
 const total=(2*inner+1)**2;
 let best=null;
 // Search the repeated badge column, not a fixed offset from the bar.
 for(let cx=inner;cx<Math.min(xMax-inner,searchRight);cx++){
  // The browser may detect the lower of two HP/MP peaks. Search the entire
  // badge area above the row, not just the narrow band beside that peak.
  for(let oy=Math.round(-27*scale);oy<=Math.round(-4*scale);oy++){
   const scores=[];
   for(const top of tops){
    const cy=top+oy;
    const c=[0,1,2,3].map(k=>count(k,cx-inner,cy-inner,cx+inner+1,cy+inner+1));
    const colors=c[0]+c[1]+c[2],dominant=Math.max(c[0],c[1],c[2]),gold=c[3]/total;
    const left=count(3,cx-outer,cy-inner,cx-outer+border+1,cy+inner+1);
    const right=count(3,cx+outer-border,cy-inner,cx+outer+1,cy+inner+1);
    const frame=Math.min(left,right)/((2*inner+1)*(border+1));
    const roleScore=dominant/total*(.4+.6*dominant/Math.max(1,colors));
    scores.push(roleScore*(.12+.88*Math.min(gold/.16,1))+.35*Math.min(gold,.18)+.55*frame);
   }
   const ordered=[...scores].sort((a,b)=>a-b),median=(ordered[(ordered.length-1)>>1]+ordered[ordered.length>>1])/2;
   const score=.8*scores.reduce((s,x)=>s+x,0)/scores.length+.2*median;
   if(!best||score>best.score)best={cx,oy,score};
  }
 }
 if(!best||best.score<.20)return null;
 const refined=refineAdventureBadgeCenters(data,W,H,layout,best.cx,best.oy);
 return {cx:best.cx,offset:best.oy,score:best.score,centers:refined?.centers??null,frameVerified:refined?.verified??0,verifiedRows:refined?.verifiedRows??null};
}
// Only trust frame alignment when at least five rows independently provide
// consistent gold top/bottom edges. Preserve the prior crop for blurry recordings.
function refineAdventureBadgeCenters(data,W,H,{tops,scale},cx,offset){
 const half=Math.max(3,Math.round(12*scale));
 const goldLine=(y)=>{
  if(y<0||y>=H)return 0;let n=0;
  for(let x=Math.max(0,cx-half);x<=Math.min(W-1,cx+half);x++){
   const i=(y*W+x)*4,r=data[i],g=data[i+1],b=data[i+2];
   if(r>65&&g>42&&r>b+15&&g>b+8&&r>=g*.92)n++;
  }
  return n/(half*2+1);
 };
 const findFrame=(guess,search)=>{
  const minDist=Math.round(29*scale),maxDist=Math.round(34*scale);
  let best=null;
  for(let up=Math.round(guess-search-maxDist/2);up<=Math.round(guess+search-minDist/2);up++){
   const a=goldLine(up);if(a<.58)continue;
   for(let dist=minDist;dist<=maxDist;dist++){
    const down=up+dist,center=(up+down)/2;
    if(Math.abs(center-guess)>search)continue;
    const b=goldLine(down);if(b<.58)continue;
    const score=(a+b)*.5+.25*Math.min(a,b)-.035*Math.abs(center-guess)/scale-.015*Math.abs(dist-31.5*scale)/scale;
    if(!best||score>best.score)best={center,score};
   }
  }
  return best;
 };
 const samples=tops.map(top=>findFrame(top+offset+Math.round(4*scale),Math.round(16*scale)));
 const offsets=samples.flatMap((s,i)=>s?[s.center-tops[i]]:[]).sort((a,b)=>a-b);
 const minimum=Math.min(5,tops.length);
 if(offsets.length<minimum)return null;
 const median=offsets[Math.floor(offsets.length/2)];
 if(offsets.filter(x=>Math.abs(x-median)<=4*scale).length<minimum)return null;
 // Recheck outliers at the consensus center: do not accept a neighboring
 // glyph stroke as the border or count a projected center as a verified row.
 const aligned=tops.map((top,i)=>samples[i]&&Math.abs(samples[i].center-top-median)<=4*scale?samples[i]:findFrame(top+median,Math.round(4*scale)));
 return {verified:aligned.filter(Boolean).length,verifiedRows:aligned.map(Boolean),centers:tops.map((top,i)=>Math.round(aligned[i]?.center??top+median))};
}
function roleVotes(data,W,H,cx,cy,scale){
 const half=Math.max(2,Math.round(10.5*scale)), votes=[0,0,0],size=(2*half+1)**2;
 for(let y=Math.round(cy)-half;y<=Math.round(cy)+half;y++)for(let x=Math.round(cx)-half;x<=Math.round(cx)+half;x++){
  if(x<0||x>=W||y<0||y>=H)continue;
  const i=(y*W+x)*4,k=badgePixel(data[i],data[i+1],data[i+2]);if(k>=0&&k<3)votes[k]++;
 }
 const sorted=[0,1,2].sort((a,b)=>votes[b]-votes[a]),sum=votes.reduce((a,b)=>a+b,0),first=votes[sorted[0]],second=votes[sorted[1]];
 const confidence=(first-second)/Math.max(1,sum);
 const role=first/size>=.10&&confidence>=.045?['tank','heal','dps'][sorted[0]]:'';
 return {role,confidence,votes};
}
function rankAdventureBadge(data,W,H,cx,cy,scale,top,role){
 const pool=role==='tank'?TANK_JOBS:role==='heal'?HEALER_JOBS:DPS_JOBS;
 const ranks=Object.fromEntries(pool.map(j=>[j,0]));
 for(const gridScale of [25,27,29,31,33])for(const ox of [-2,0,2])for(const oy of [-2,0,2]){
  const grid=gridScale*scale;
  const gold=new Float32Array(1024),valid=new Float32Array(1024);
  for(let j=0;j<32;j++)for(let k=0;k<32;k++){
   const x=Math.round(cx+ox*scale+(k-15.5)*grid/32),y=Math.round(cy+oy*scale+(j-15.5)*grid/32),ix=j*32+k;
   if(x<0||x>=W||y<0||y>=H||y>=top-1)continue;
   const i=(y*W+x)*4,r=data[i],g=data[i+1],b=data[i+2];
   const c=badgePixel(r,g,b);
   // Cyan HP/MP overlay and unclassifiable dark pixels don't prove absence of the glyph.
   if((b>110&&g>95&&b>r+18&&g>r+15)|| (y>=top-1&&b>90&&g>80&&Math.max(r,g,b)-Math.min(r,g,b)<40))continue;
   const v=r>69&&g>50&&r>b+10&&g>b+4&&r>=g*.92;
   const roleIndex=role==='tank'?0:role==='heal'?1:2;
   gold[ix]=v?1:0;
   valid[ix]=(v||c===roleIndex)?1:.25;
   // Ignore lower 4-6 pixels if a video health bar covers the badge.
   if(y>top+1&&c!==roleIndex&&!v)valid[ix]=0;
  }
  for(const job of pool){
   const temp=TEMPLATE_MASKS[job];let inter=0,union=0,tcount=0;
   for(let i=0;i<1024;i++){
    const weight=valid[i],a=gold[i],b=temp[i];
    inter+=weight*a*b;union+=weight*(a+b-a*b);tcount+=weight*b;
   }
   const score=union&&tcount>25?inter/union:0;
   ranks[job]=Math.max(ranks[job],score);
  }
 }
 const sorted=Object.entries(ranks).sort((a,b)=>b[1]-a[1]);return sorted.slice(0,3);
}
function classifyAdventureBadge(data,W,H,cx,top,offset,scale,center=null){
 const cy=center??(top+offset+Math.round(4*scale));
 const group=roleVotes(data,W,H,cx,center===null?top+offset:cy-Math.round(4*scale),scale);
 if(!group.role)return {job:'',candidate:'',score:0,margin:0,cy,...group};
 // Anchor the glyph mask to the actual badge center. A lower bar peak
 // must not pull the comparison window into the bottom frame or overlay.
 const ranks=rankAdventureBadge(data,W,H,cx,cy,scale,center===null?Math.min(top,cy+Math.round(8*scale)):cy+Math.round(8*scale),group.role);
 const [candidate,score]=ranks[0],margin=score-(ranks[1]?.[1]||0);
 const job=score>=.42&&margin>=.05&&group.confidence>=.09?candidate:'';
 return {job,candidate,score,margin,cy,...group};
}
function adventureBadgePreview(canvas,cx,cy,scale){
 const half=Math.max(3,Math.round(17*scale));
 const out=document.createElement('canvas');
 out.width=out.height=2*half;
 out.getContext('2d').drawImage(canvas,Math.round(cx)-half,Math.round(cy)-half,2*half,2*half,0,0,2*half,2*half);
 return out.toDataURL('image/png');
}
function adventureNameRect(W,H,top,cx,scale){
 const sx=Math.max(0,Math.min(W-1,Math.round(cx+40*scale))),ex=Math.min(W,Math.max(sx+1,Math.round(cx+242*scale)));
 const sy=Math.max(0,Math.min(H-1,Math.round(top-23*scale))),ey=Math.min(H,Math.max(sy+1,Math.round(top-1*scale)));
 return {sx,sy,sw:ex-sx,sh:ey-sy};
}
function cleanAdventureName(raw){
 const name=String(raw||'').replace(/\s+/g,'');
 const levelAt=Math.max(name.lastIndexOf('級'),name.lastIndexOf('级'));
 const player=levelAt>=0?name.slice(levelAt+1).trim():name.replace(/^\d{1,3}(?=[^\d])/, '').trim();
 // The HUD replaces the actual player name while a cutscene is playing.
 return /^(?:過場動[畫書]中|过场动[画书]中)$/.test(player)?'':player;
}
function assignAdventureRoles(members){
 const counts=new Map(),roles={tank:['MT','ST'],heal:['H1','H2'],dps:['D1','D2','D3','D4']};
 const uses=r=>counts.get(r)||0;
 const assign=(m,r)=>{m.role=r;counts.set(r,uses(r)+1);};
 // A screenshot supplies role class and job, not an exact raid slot. Keep compatible previous slots when available.
 for(const m of members){
  const allowed=roles[m.roleGroup]||[];
  if(allowed.includes(m.previousRole)&&!uses(m.previousRole))assign(m,m.previousRole);
 }
 // Reserve the conventional slots for strongly identified jobs before filling uncertain entries.
 const preferred=m=>{
  if(m.roleGroup==='tank')return ['MT','ST'];
  if(m.roleGroup==='heal')return ['SCH','SGE'].includes(m.job)?['H2','H1']:['H1','H2'];
  if(m.roleGroup==='dps'){
   if(RANGED_JOBS.includes(m.job))return ['D3','D1','D2','D4'];
   if(CASTER_JOBS.includes(m.job))return ['D4','D1','D2','D3'];
   return ['D1','D2','D3','D4'];
  }
  return [];
 };
 for(const m of [...members].sort((a,b)=>Number(Boolean(b.job))-Number(Boolean(a.job)))){
  if(m.role)continue;
  const options=preferred(m);
  // Non-standard parties may repeat positions; preserve the job read from the screenshot.
  const slot=options.reduce((best,r)=>best===undefined||uses(r)<uses(best)?r:best,undefined);
  if(slot)assign(m,slot);
  else m.uncertain.push('定位尚未確認，請手動選擇職位');
 }
}

// ---- OCR ----
async function recognizeStrip(engine, sourceCanvas, sx, sy, sw, sh) {
  const { ort, session, characters } = engine;
  const targetH = 48;
  const targetW = Math.max(16, Math.ceil(targetH * sw / sh));
  const canvas = document.createElement('canvas');
  canvas.width = targetW; canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, targetW, targetH);
  const pixels = ctx.getImageData(0, 0, targetW, targetH).data;
  const input = new Float32Array(3 * targetH * targetW);
  for (let y = 0; y < targetH; y++) for (let x = 0; x < targetW; x++) {
    const i = (y * targetW + x) * 4;
    for (let c = 0; c < 3; c++) {
      input[(c * targetH + y) * targetW + x] = (pixels[i + c] / 255 - 0.5) / 0.5;
    }
  }
  const tensor = new ort.Tensor('float32', input, [1, 3, targetH, targetW]);
  const output = await session.run({ [session.inputNames[0]]: tensor });
  const result = output[session.outputNames[0]];
  const [, steps, classes] = result.dims;
  const values = result.data;
  let text = '', confSum = 0, confCount = 0, prev = -1;
  for (let t = 0; t < steps; t++) {
    let bestIdx = 0, bestVal = -Infinity;
    for (let c = 0; c < classes; c++) {
      const v = values[t * classes + c];
      if (v > bestVal) { bestVal = v; bestIdx = c; }
    }
    if (bestIdx !== prev && bestIdx !== 0) {
      text += characters[bestIdx] || '';
      confSum += bestVal; confCount++;
    }
    prev = bestIdx;
  }
  return { text, confidence: confCount ? confSum / confCount : 0 };
}

function cleanName(raw) {
  let name = String(raw || '').replace(/\s+/g, '');
  const levelAt = Math.max(name.lastIndexOf('級'), name.lastIndexOf('级'));
  if (levelAt >= 0) return name.slice(levelAt + 1).trim();
  return name.replace(/^[0-9oOaABoD口]+/, '').trim();
}

function levenshtein(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    rows[i][j] = Math.min(
      rows[i - 1][j] + 1,
      rows[i][j - 1] + 1,
      rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
    );
  }
  return rows[a.length][b.length];
}

const S2T = { '爱':'愛','龙':'龍','龟':'龜','凤':'鳳','剑':'劍','枪':'槍','术':'術','师':'師','贤':'賢','侠':'俠','骑':'騎','战':'戰','暗':'暗','绝':'絕','学':'學','占':'占','星':'星','灵':'靈','绘':'繪','机':'機','工':'工','吟':'吟','游':'遊','诗':'詩','黑':'黑','召':'召','唤':'喚','赤':'赤','武':'武','僧':'僧','忍':'忍','夺':'奪','魂':'魂','毒':'毒','蛇':'蛇','舞':'舞','白':'白','魔':'魔','道':'道' };
const toTraditional = text => [...String(text)].map(ch => S2T[ch] || ch).join('');

function nameSimilarity(a, b) {
  if (!a || !b) return 0;
  a = toTraditional(a); b = toTraditional(b);
  if (a === b) return 1;
  const sim = 1 - levenshtein(a.toLowerCase(), b.toLowerCase()) / Math.max(a.length, b.length);
  return (a.includes(b) || b.includes(a)) ? Math.max(sim, 0.75) : sim;
}

function assignRoles(members) {
  const used = new Set();
  const take = (...roles) => {
    for (const role of roles) if (!used.has(role)) { used.add(role); return role; }
    return '';
  };
  const byJob = job => members.filter(m => m.job === job);
  // Tanks and melee keep their previous slot when known.
  for (const group of [TANK_JOBS, MELEE_JOBS]) {
    const slots = group === TANK_JOBS ? ['MT', 'ST'] : ['D1', 'D2'];
    const inGroup = members.filter(m => group.includes(m.job));
    for (const m of inGroup) {
      if (slots.includes(m.previousRole) && !used.has(m.previousRole)) {
        m.role = m.previousRole; used.add(m.role);
      }
    }
    for (const m of inGroup) if (!m.role) m.role = take(...slots);
  }
  for (const m of [...byJob('WHM'), ...byJob('AST')]) if (!m.role) m.role = take('H1', 'H2');
  for (const m of [...byJob('SCH'), ...byJob('SGE')]) if (!m.role) m.role = take('H2', 'H1');
  for (const m of members.filter(m => RANGED_JOBS.includes(m.job))) if (!m.role) m.role = take('D3', 'D1', 'D2', 'D4');
  for (const m of members.filter(m => CASTER_JOBS.includes(m.job))) if (!m.role) m.role = take('D4', 'D1', 'D2', 'D3');
  for (const m of members) if (!m.role) m.role = take('MT', 'ST', 'H1', 'H2', 'D1', 'D2', 'D3', 'D4');
}

export function matchMembers(members, known = [], previous = [], {requireNameEvidence=false,adventureBadges=false} = {}) {
// Match OCR names against known players / previous participants.
const candidates = new Map();
for (const item of known) {
  if (item?.name) candidates.set(item.name, { name: item.name, playerId: item.playerId || '' });
}
for (const item of previous) {
  if (!item?.name) continue;
  const existing = candidates.get(item.name) || { name: item.name, playerId: '' };
  existing.playerId = existing.playerId || item.playerId || '';
  existing.previousJob = item.job || '';
  existing.previousRole = item.role || '';
  candidates.set(item.name, existing);
}
const scored = [];
members.forEach((member, memberIndex) => {
  for (const candidate of candidates.values()) {
    const sim = nameSimilarity(member.rawName, candidate.name);
    if (requireNameEvidence && sim < 0.55) continue;
    let score = sim * 2;
    if (candidate.previousJob && candidate.previousJob === member.job) score += 1.2;
    if (score >= 1.1) scored.push({ memberIndex, candidate, sim, score });
  }
});
scored.sort((a, b) => (requireNameEvidence ? Number(b.sim === 1) - Number(a.sim === 1) : 0) || b.score - a.score);
const usedMembers = new Set(), usedCandidates = new Set();
for (const entry of scored) {
  if (usedMembers.has(entry.memberIndex) || usedCandidates.has(entry.candidate.name)) continue;
  usedMembers.add(entry.memberIndex);
  usedCandidates.add(entry.candidate.name);
  const member = members[entry.memberIndex];
  member.name = entry.candidate.name;
  member.playerId = entry.candidate.playerId || '';
  member.previousRole = entry.candidate.previousRole || '';
  if (entry.sim < 1) {
    member.uncertain.push(`ID 辨識為「${member.rawName || '（讀不到）'}」，已依已知玩家與上一場職業帶入「${member.name}」，請確認`);
  }
}
for (const member of members) {
  if (!member.name) member.uncertain.push('ID 讀不到，請手動填寫');
  else if (!member.playerId && member.rawName === member.name && member.ocrConfidence < 0.65) {
    member.uncertain.push(`ID「${member.name}」辨識信心較低，請確認`);
  }
  if(adventureBadges){
    if(!member.job){
      const label={tank:'坦克',heal:'補師',dps:'輸出'}[member.roleGroup];
      member.uncertain.push(label?`已辨識為${label}，職業圖案待確認`:'徽章／定位辨識信心不足，請手動選擇職業');
    }
  }else if (member.jobScore < 0.34 || member.jobMargin < 0.04) {
    member.uncertain.push('職業圖示辨識信心較低，請確認職業');
  }
  delete member.cy;
}
  if(adventureBadges)assignAdventureRoles(members);else assignRoles(members);
  return members;
}

// Frame-first detection, independent of an expected number of members.
function detectAdventureFrames(data,W,H){
 const xLimit=Math.min(W,Math.max(Math.floor(W*.22),Math.min(W,430)));
 const yLimit=Math.min(H,Math.floor(H*.92));
 const minLen=11,maxLen=80;
 const gold=(x,y)=>{
  if(x<0||x>=W||y<0||y>=H)return false;
  const p=(y*W+x)*4,r=data[p],g=data[p+1],b=data[p+2];
  return r>65&&g>42&&r>b+15&&g>b+8&&r>=g*.92;
 };
 const runs=Array.from({length:yLimit},()=>[]);
 for(let y=0;y<yLimit;y++){
  let start=-1,last=-1,n=0;
  const finish=()=>{if(start>=0){const len=last-start+1;if(len>=minLen&&len<=maxLen&&n/len>=.82)runs[y].push({x:(start+last)/2,len});}start=last=-1;n=0};
  for(let x=0;x<xLimit;x++){if(gold(x,y)){if(start<0)start=x;last=x;n++;}else if(start>=0&&x-last>2)finish();}
  finish();
 }
 const possible=[];
 const cyan=(x,y)=>{if(x<0||x>=W||y<0||y>=H)return false;const p=(y*W+x)*4,r=data[p],g=data[p+1],b=data[p+2];return b>115&&g>95&&b>r+18;};
 // A real party badge is followed by an HP/MP bar, not just a similarly colored background.
 const barScore=(cx,cy,s)=>{
  const x1=Math.round(cx+25*s),x2=Math.min(W,Math.round(cx+240*s));
  if(x2-x1<50*s)return 0;
  const hit=y=>{let n=0;for(let x=x1;x<x2;x++)if(cyan(x,y))n++;return n/(x2-x1);};
  let best=0;
  for(let y=Math.round(cy+4*s);y<=Math.round(cy+18*s);y++){
   const c=hit(y),contrast=c-Math.min(hit(y-Math.round(5*s)),hit(y+Math.round(5*s)));
   best=Math.max(best,c*.35+Math.max(0,contrast)*.65);
  }
  return best;
 };
 for(let y=0;y<yLimit;y++)for(const a of runs[y]){
  const minH=Math.max(16,Math.round(a.len*.87)),maxH=Math.min(82,Math.round(a.len*1.5));
  for(let h=minH;h<=maxH&&y+h<yLimit;h++)for(const b of runs[y+h]){
   if(Math.abs(a.x-b.x)>Math.max(3,h*.12)||Math.abs(a.len-b.len)>h*.38)continue;
   if(b.len<h*.62||a.len<h*.62)continue;
   const cx=Math.round((a.x+b.x)/2),cy=Math.round(y+h/2),s=h/31.5;
   // Score the two vertical gold borders. Use the stronger of nearby columns to allow rounded corners.
   const side=(dir)=>{
    let best=0;
    for(let xx=Math.round(cx+dir*h/2)-Math.round(3*s);xx<=Math.round(cx+dir*h/2)+Math.round(3*s);xx++){
     let n=0,len=0;for(let yy=y+Math.round(4*s);yy<=y+h-Math.round(4*s);yy++){len++;if(gold(xx,yy))n++;}
     best=Math.max(best,n/Math.max(1,len));
    }
    return best;
   };
   const l=side(-1),r=side(1);if(Math.min(l,r)<.43)continue;
   const group=roleVotes(data,W,H,cx,cy-Math.round(4*s),s);
   if(!group.role||group.confidence<.09)continue;
   const bar=barScore(cx,cy,s);if(bar<.17)continue;
   const quality=(l+r)*.3+bar*.55+.15*Math.min(a.len,b.len)/h;
   possible.push({cx,cy,h,s,quality,bar});
  }
 }
 // Consolidate duplicate candidate pairs for the same badge.
 possible.sort((a,b)=>b.quality-a.quality);
 const found=[];
 for(const p of possible){
  if(found.some(q=>Math.abs(p.cx-q.cx)<Math.min(p.h,q.h)*.42&&Math.abs(p.cy-q.cy)<Math.min(p.h,q.h)*.48))continue;
  found.push(p);if(found.length>=160)break;
 }
 // Derive the pitch from pairs of actual frame candidates, then confirm every
 // predicted row separately using both gold frame edges, role and HP bar.
 const line=(cx,y,s)=>{
  const half=Math.max(3,Math.round(12*s));let n=0;
  for(let x=cx-half;x<=cx+half;x++)if(gold(x,y))n++;
  return n/(2*half+1);
 };
 const verify=(cx,guess,s)=>{
  let best=null;const rad=Math.round(5*s),lo=Math.round(29*s),hi=Math.round(34*s);
  for(let top=Math.round(guess-rad-hi/2);top<=Math.round(guess+rad-lo/2);top++){
   const a=line(cx,top,s);if(a<.55)continue;
   for(let dist=lo;dist<=hi;dist++){
    const cy=Math.round(top+dist/2);if(Math.abs(cy-guess)>rad)continue;
    const b=line(cx,top+dist,s);if(b<.55)continue;
    const role=roleVotes(data,W,H,cx,cy-Math.round(4*s),s);
    if(!role.role||role.confidence<.09)continue;
    const bar=barScore(cx,cy,s);if(bar<.20)continue;
    const score=.45*(a+b)+.2*bar-.035*Math.abs(cy-guess)/s-.02*Math.abs(dist-31.5*s)/s;
    if(!best||score>best.score)best={cy,score};
   }
  }
  return best;
 };
 let best=null;
 for(const first of found){
  const pairs=found.filter(q=>q.cy>first.cy&&Math.abs(q.cx-first.cx)<=Math.max(3,first.h*.15)&&Math.abs(q.h-first.h)<=Math.max(4,first.h*.22))
   .flatMap(q=>[1,2,3].map(gap=>({q,pitch:(q.cy-first.cy)/gap}))).filter(p=>p.pitch>=first.h*1.18&&p.pitch<=first.h*1.7);
  for(const {q,pitch} of pairs){
   const s=pitch/45,cx=Math.round((first.cx+q.cx)/2);
   const seq=[];
   // The seeds may be separated by a weak frame; verify all intervening rows.
   for(let k=-1;k>=-7;k--){const row=verify(cx,first.cy+k*pitch,s);if(!row)break;seq.unshift(row);}
   for(let k=0;k<8&&seq.length<8;k++){const row=verify(cx,first.cy+k*pitch,s);if(!row)break;seq.push(row);}
   if(seq.length<2)continue;
   const score=seq.length*2+seq.reduce((v,p)=>v+p.score,0)/seq.length;
   if(!best||score>best.score)best={seq,score,cx,pitch};
  }
 }
 // A single well-formed badge plus a distinctive bar is also a valid party row.
 if(!best){
  const seed=found.find(x=>x.bar>.55&&x.quality>.95&&x.cx<Math.max(100,W*.12));
  if(seed){const p=seed.h*45/31.5,row=verify(seed.cx,seed.cy,p/45);if(row)best={seq:[row],score:row.score,cx:seed.cx,pitch:p};}
 }
 if(!best)return null;
 const {seq,cx}=best,pitch=seq.length>1?(seq.at(-1).cy-seq[0].cy)/(seq.length-1):best.pitch,scale=pitch/45;
 const centers=seq.map(p=>p.cy),tops=centers.map(c=>c+Math.round(9*scale));
 return {layout:{tops,pitch,scale,barX:Math.round(cx+24*scale)},badges:{cx,offset:-Math.round(13*scale),score:seq.reduce((v,p)=>v+p.score,0)/seq.length,centers}};

}

export async function recognizePartyScreenshot(file, { known = [], previous = [], requireNameEvidence = false, adventureBadges = false, onStatus } = {}) {
  const bitmap = await createImageBitmap(file);
  const maxWidth = 2560;
  const shrink = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const canvas = document.createElement('canvas');
  let W,H,data,layout,badges,icons;
  // Video frames, full screenshots and cropped lists have different HUD sizes.
  // Retry partial lists at smaller scales even when all visible jobs are known.
  const scan=ratio=>{
    W=Math.max(1,Math.round(bitmap.width*ratio));H=Math.max(1,Math.round(bitmap.height*ratio));
    canvas.width=W;canvas.height=H;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(bitmap,0,0,W,H);
    data=ctx.getImageData(0,0,W,H).data;
    layout=detectLayout(data,W,H);badges=null;icons=null;
    if(!adventureBadges)return layout?0:-1;
    const classify=()=>layout&&badges?layout.tops.map((top,i)=>classifyAdventureBadge(data,W,H,badges.cx,top,badges.offset,layout.scale,badges.centers?.[i]??null)):null;
    if(layout)badges=locateAdventureBadges(data,W,H,layout);
    // Establish row presence independently of exact job identification.
    // Do not let an obscured frame or uncertain glyph discard an otherwise
    // independently supported player row; never fill empty rows from color alone.
    const originalIcons=classify();
    const supportedRows=layout&&originalIcons?.length===8&&badges?.frameVerified>=5&&
      originalIcons.every((icon,i)=>badges.verifiedRows?.[i]||
        (icon.role&&icon.confidence>=.35&&icon.score>=.30));
    if(layout&&(badges?.frameVerified===layout.tops.length||supportedRows||
       (badges?.frameVerified===layout.tops.length-1&&originalIcons?.every(i=>i.job)))){
      icons=originalIcons;
    }else{
      const previousLayout=layout,previousBadges=badges,previousIcons=originalIcons;
      const actual=detectAdventureFrames(data,W,H);
      if(actual){
        layout=actual.layout;
        const refined=locateAdventureBadges(data,W,H,layout);
        badges=refined?.frameVerified===layout.tops.length?refined:actual.badges;
        icons=classify();
      }else if(previousLayout&&previousBadges&&previousIcons?.length===8&&previousIcons.every(i=>i.role&&i.score>=.30)&&previousIcons.filter(i=>i.job).length>=3){
        // A blurry recording may lack visible outer frames. Keep the old 8 rows
        // only when every row independently contains recognizable glyph evidence.
        layout=previousLayout;badges=previousBadges;icons=previousIcons;
      }else{layout=null;badges=null;icons=null;return -1;}
    }
    return layout.tops.length*100+icons.filter(x=>x.job).length*10+icons.filter(x=>x.role).length;
  };
  try{
    let bestRatio=shrink,bestScore=scan(shrink),lastRatio=shrink;
    // A sharply located badge column with missing jobs also merits a retry.
    // Do not repeatedly upscale low-resolution video badges just to force guesses.
    const complete=()=>!!icons?.length&&icons.every(x=>x.job);
    const partial=()=>!!layout&&layout.tops.length<8;
    if(adventureBadges&&(!layout||partial()||(!complete()&&(!icons?.some(x=>x.job)||badges?.score>=.62)))){
      onStatus?.('正在重新定位隊伍列表與職業徽章…');
      const factors=partial()&&complete()?[.8,.65,.5]:[.8,1.25,.65,1.6,.5];
      const attempts=factors.map(f=>Math.min(shrink*f,maxWidth/bitmap.width));
      const used=new Set([Math.round(bitmap.width*shrink)]);
      for(const ratio of attempts){
        const width=Math.round(bitmap.width*ratio);
        if(used.has(width))continue;used.add(width);
        lastRatio=ratio;
        const score=scan(ratio);
        if(score>bestScore){bestScore=score;bestRatio=ratio;}
        if(bestRatio===ratio&&layout.tops.length===8&&complete())break; // full supported party
      }
      if(bestRatio!==lastRatio)scan(bestRatio);
    }
  }finally{bitmap.close?.();}
  if (!layout) {
    throw new Error('找不到隊伍列表。請用包含左側隊伍列表（職業圖示、ID、血條）的完整遊戲截圖再試一次');
  }
  const { tops, scale, barX } = layout;
  onStatus?.('已找到隊伍列表，正在辨識職業圖示…');
  const members = tops.map((top,i) => {
    const icon=adventureBadges?(icons?.[i]||{job:'',score:0,margin:0,role:'',cy:top-7*scale}):classifyIcon(data,W,H,barX-24*scale,top-7*scale,scale);
    const cy=adventureBadges?icon.cy:top-7*scale;
    return {
      cy,top,
      job: icon.job,
      jobScore: icon.score,
      jobMargin: icon.margin,
      ...(adventureBadges?{roleGroup:icon.role||'',iconPreview:badges?adventureBadgePreview(canvas,badges.cx,cy,scale):''}:{}),
      rawName: '',
      name: '',
      playerId: '',
      role: '',
      previousRole: '',
      ocrConfidence: 0,
      uncertain: [],
    };
  });
  let engine;
  try{engine=await getSession(onStatus)}
  catch(e){
    if(!adventureBadges)throw e;
    // Keep the successfully identified local badges even if the pre-existing ID OCR model cannot load.
    onStatus?.('ID 辨識引擎無法載入，保留職業徽章結果以供人工填寫。');
    for(const m of members)m.uncertain.push('ID 辨識引擎無法載入，請手動填寫');
  }
  if(engine){
    onStatus?.('正在辨識 ID…');
    for(const member of members){
      const r=adventureBadges&&badges?adventureNameRect(W,H,badges.centers?member.cy+Math.round(9*scale):Math.min(member.top,member.cy+Math.round(9*scale)),badges.cx,scale):{sx:barX+23*scale,sy:member.cy-16*scale,sw:228*scale,sh:26*scale};
      try{
        const strip=await recognizeStrip(engine,canvas,r.sx,r.sy,r.sw,r.sh);
        member.rawName=adventureBadges?cleanAdventureName(strip.text):cleanName(strip.text);
        member.ocrConfidence=strip.confidence;
        member.name=member.rawName;
      }catch(e){
        if(!adventureBadges)throw e;
        member.uncertain.push('此列 ID 辨識失敗，請手動填寫');
      }
    }
  }
  matchMembers(members,known,previous,{requireNameEvidence,adventureBadges});
  for(const m of members)delete m.top;
  // The Adventure form follows the screenshot's original row order; admin behavior stays as before.
  if(!adventureBadges)members.sort((a,b)=>['MT','ST','H1','H2','D1','D2','D3','D4'].indexOf(a.role)-['MT','ST','H1','H2','D1','D2','D3','D4'].indexOf(b.role));
  return {members,layout:{pitch:layout.pitch,barX:layout.barX,...(adventureBadges?{badgeX:badges?.cx??null}:{})}};
}
