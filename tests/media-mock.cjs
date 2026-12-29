const assert=require('node:assert/strict');
const error=code=>Object.assign(Error(String(code)),{code});
module.exports=function mock(files){
 let seq=9007199254740992n;
 const versions=new Map(),calls=[],hooks={};
 function put(path,data){files.set(path,Buffer.from(data));versions.set(path,String(++seq));return versions.get(path)}
 const bucket={
  calls,versions,hooks,put,error,exists:async()=>[true],
  file:path=>({
   getMetadata:async()=>{
    if(!files.has(path))throw error(404);
    const g=versions.get(path);
    if(hooks.metadata)await hooks.metadata(path,g);
    return [{size:files.get(path)?.length,generation:g}];
   },
   download:async()=>{if(!files.has(path))throw error(404);const buf=files.get(path);if(hooks.download)await hooks.download(path);return [buf]},
   save:async(b,o)=>{
    assert.equal(o.preconditionOpts.ifGenerationMatch,0);
    if(hooks.beforeSave)await hooks.beforeSave(path);
    if(files.has(path))throw error(412);
    put(path,b);
    if(hooks.afterSave)await hooks.afterSave(path);
   }
  }),
  request:(options,cb)=>{
   const path=decodeURIComponent(options.uri.slice(3)),g=options.qs.ifGenerationMatch;
   const apply=()=>{
    if(!files.has(path))throw error(404);
    if(versions.get(path)!==g)throw error(412);
    files.delete(path);versions.delete(path);
   };
   (async()=>{
    assert.equal(options.method,'DELETE');assert(options.uri.startsWith('/o/'));
    assert.equal(typeof g,'string');assert(BigInt(g)>9007199254740991n);
    calls.push({path,g,apply});
    if(hooks.remove)return hooks.remove(path,g,apply);
    apply();
   })().then(()=>cb(null),e=>cb(e));
  }
 };
 return bucket;
};
