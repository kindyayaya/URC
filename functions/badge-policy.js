'use strict';
const ICONS=require('./badge-icons.json');
const good=(v,m)=>{if(!v)throw Error(m);return v};
const str=(v,n,required=false)=>{good(typeof v==='string'&&v.length<=n&&(!required||v.trim()),'文字格式不正確');return v.trim()};
const safePath=s=>typeof s==='string'&&s.length<=2000&&/^\s*[Mm][0-9MmLlHhVvCcSsQqTtAaZz.,+eE\s-]+$/.test(s)&&!/[^\x20-\x7e\t\r\n]/.test(s);
const imported=id=>typeof id==='string'&&/^svg-[a-z0-9_-]{1,40}$/.test(id);
const validIcon=id=>ICONS.includes(id)||imported(id);
function art(a,scope){if(a===undefined)return undefined;good(a&&typeof a==='object','樣式格式錯誤');const frame=scope==='custom'?'custom':a.frame;good(['universal','raid','custom','round','hex','square'].includes(frame),'外框格式錯誤');const h=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);good(h(a.frameColor)&&h(a.iconColor)&&(h(a.baseColor)||a.baseColor==='transparent'),'顏色必須為 HEX 或透明底色');return {frame,frameColor:a.frameColor,iconColor:a.iconColor,baseColor:a.baseColor};}
function parseSvg(raw){good(typeof raw==='string'&&raw.length<=10000,'SVG 超過大小限制');const m=raw.trim().match(/^<svg\s+(?:xmlns="http:\/\/www\.w3\.org\/2000\/svg"\s+)?viewBox="0 0 24 24"\s*>\s*((?:<path\s+d="[^"]+"\s*\/\s*>\s*)+)\s*<\/svg>$/);good(m,'僅接受 viewBox="0 0 24 24" 的純 path SVG；不得包含其他屬性或元素');const path=[...m[1].matchAll(/<path\s+d="([^"]+)"/g)].map(x=>x[1]).join(' ');good(safePath(path),'SVG 路徑不合法或過長');return path;}
function asset(d){good(imported(d.iconId),'素材代號須以 svg- 開頭');return {iconId:d.iconId,name:str(d.name,40,true),path:parseSvg(d.svg)};}
function custom(c){good(c&&validIcon(c.icon),'請選擇有效圖示');const out={icon:c.icon,name:str(c.name,40,true),description:str(c.description,300,true)};const a=art(c.appearance,'custom');if(a)out.appearance=a;return out;}
function definition(b){good(b&&/^[a-z0-9][a-z0-9_-]{0,47}$/.test(b.badgeId),'徽章代號錯誤');good(['universal','raid'].includes(b.scope)&&typeof b.icon==='string'&&b.icon.length>0&&b.icon.length<=48,'徽章範圍或圖示錯誤');good(Number.isInteger(b.sortOrder)&&b.sortOrder>=0&&b.sortOrder<=9999,'排序格式錯誤');return {badgeId:b.badgeId,nameZh:str(b.nameZh,200,true),nameEn:str(b.nameEn||'',200),description:str(b.description||'',2000),category:str(b.category||'',200),icon:b.icon,scope:b.scope,raidId:b.scope==='raid'?b.raidId:null,sortOrder:b.sortOrder,active:b.active===true,...(b.appearance?{appearance:art(b.appearance,b.scope)}:{})};}
function snapshot(b){const out={};for(const k of ['badgeId','nameZh','nameEn','description','icon','scope','raidId','appearance','iconPath','version'])if(b[k]!==undefined)out[k]=b[k];return out;}
module.exports={ICONS,safePath,imported,validIcon,art,asset,custom,definition,snapshot};
