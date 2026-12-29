'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=process.argv[2];
if(!root){console.error('Usage: node check-base.cjs <current-firebase-source-root>');process.exit(2);}
const expected=require('./BASE-SHA256.json');
let bad=0;
for(const [rel,hash] of Object.entries(expected)){
 const file=path.join(root,rel);
 if(!fs.existsSync(file)){console.error('MISSING',rel);bad++;continue;}
 const actual=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 if(actual!==hash){console.error('DIFFERENT',rel);bad++;}
}
if(bad){console.error('來源與已知基準不同；請勿直接覆蓋或部署。');process.exitCode=1;}
else console.log('PASS: 本機 Firebase 原始碼與已知基準一致（不代表已驗證雲端部署版本）。');
