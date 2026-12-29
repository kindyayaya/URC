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

export function matchMembers(members, known = [], previous = [], {requireNameEvidence=false} = {}) {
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
  if (member.jobScore < 0.34 || member.jobMargin < 0.04) {
    member.uncertain.push('職業圖示辨識信心較低，請確認職業');
  }
  delete member.cy;
}
  assignRoles(members);
  return members;
}

export async function recognizePartyScreenshot(file, { known = [], previous = [], requireNameEvidence = false, onStatus } = {}) {
  const bitmap = await createImageBitmap(file);
  const maxWidth = 2560;
  const shrink = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const W = Math.round(bitmap.width * shrink), H = Math.round(bitmap.height * shrink);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;
  const layout = detectLayout(data, W, H);
  if (!layout) {
    throw new Error('找不到隊伍列表。請用包含左側隊伍列表（職業圖示、ID、血條）的完整遊戲截圖再試一次');
  }
  const { tops, scale, barX } = layout;
  onStatus?.('已找到隊伍列表，正在辨識職業圖示…');
  const members = tops.map(top => {
    const cy = top - 7 * scale;
    const icon = classifyIcon(data, W, H, barX - 24 * scale, cy, scale);
    return {
      cy,
      job: icon.job,
      jobScore: icon.score,
      jobMargin: icon.margin,
      rawName: '',
      name: '',
      playerId: '',
      role: '',
      previousRole: '',
      ocrConfidence: 0,
      uncertain: [],
    };
  });
  const engine = await getSession(onStatus);
  onStatus?.('正在辨識 ID…');
  for (const member of members) {
    const strip = await recognizeStrip(
      engine, canvas,
      barX + 23 * scale, member.cy - 16 * scale,
      228 * scale, 26 * scale
    );
    member.rawName = cleanName(strip.text);
    member.ocrConfidence = strip.confidence;
    member.name = member.rawName;
  }
  matchMembers(members, known, previous, {requireNameEvidence});
  members.sort((a, b) => ['MT','ST','H1','H2','D1','D2','D3','D4'].indexOf(a.role) - ['MT','ST','H1','H2','D1','D2','D3','D4'].indexOf(b.role));
  return { members, layout: { pitch: layout.pitch, barX: layout.barX } };
}
