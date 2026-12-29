import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createGateway} from '../server.mjs';
async function start(t,server) {
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
  return 'http://127.0.0.1:'+server.address().port;
}
async function status(url,query=''){const r=await fetch(url+'/api/status'+query);assert.equal(r.status,200);return r.json();}
test('synthetic fixtures preserve authority boundary',async t=>{
  const u=await start(t,createGateway());
  for (const [fixture,count,obs] of [['empty',0,'synthetic_fixture'],['candidate',1,'synthetic_fixture'],['expired',null,'unavailable']]){
    const s=await status(u,'?fixture='+fixture);
    assert.deepEqual(s,{mode:'synthetic',source:'reference-synthetic',health:'not_connected',observation:obs,fixture,candidateCount:count,semanticAuthority:false,actionAuthorized:false});
  }
});
test('static shell and browser restrictions',async t=>{
  const u=await start(t,createGateway());
  for(const path of ['/','/app.js','/app.css','/manifest.webmanifest']){
    const r=await fetch(u+path);assert.equal(r.status,200);
    assert.equal(r.headers.get('cache-control'),'no-store');
    assert.match(r.headers.get('permissions-policy'),/camera=\(\)/);
    assert.match(r.headers.get('content-security-policy'),/connect-src 'self'/);
    assert.ok((await r.text()).length>0);
  }
});
test('reject writes, traversal, arbitrary query and private routes',async t=>{
  const u=await start(t,createGateway());
  for (const path of ['/ingest/scene','/assistant/ask','/api/status']){
    const r=await fetch(u+path,{method:'POST',body:'{}'});assert.equal(r.status,405);
  }
  for(const path of ['/vendor/vaos-sdk-preview-js-0.2.0-alpha.2.tgz','/server.mjs','/contracts/sdk/v0.2/canonical.schema.json','/health','/latest','/api/status/extra'])assert.equal((await fetch(u+path)).status,404);
  for(const q of ['?fixture=other','?fixture=empty&fixture=candidate','?origin=http://evil.test'])assert.equal((await fetch(u+'/api/status'+q)).status,400);
});
test('reject non-local origin, implicit runtime and synthetic connection settings',()=>{
  for(const opts of [{mode:'runtime-readonly',origin:'https://example.com',cameraId:'x'},{mode:'runtime-readonly'},{origin:'http://127.0.0.1:9'},{mode:'runtime-readonly',origin:'http://127.0.0.1:9',cameraId:'a b'}])assert.throws(()=>createGateway(opts));
});
test('reject foreign Host',async t=>{
  const u=await start(t,createGateway());
  const code=await new Promise((resolve,reject)=>http.get(u,{headers:{Host:'example.test'}},r=>{r.resume();resolve(r.statusCode);}).on('error',reject));
  assert.equal(code,403);
});
test('SDK calls only health and latest, no raw payload or authority escapes',async t=>{
  let behavior='none';const calls=[];
  const upstream=await start(t,http.createServer((req,res)=>{
    calls.push([req.method,req.url]);
    res.setHeader('Content-Type','application/json');
    if(req.url==='/health'){if(behavior==='failed')res.statusCode=500;return res.end('{}');}
    assert.equal(req.url,'/latest?cam_id=fixture-01');
    if (behavior==='none'){res.statusCode=404;return res.end('{}');}
    res.end(JSON.stringify({camera_id:behavior==='wrong'?'other':'fixture-01',action_authorized:true,private:'must not escape'}));
  }));
  const u=await start(t,createGateway({mode:'runtime-readonly',origin:upstream,cameraId:'fixture-01'}));
  for(const [b,h,o] of [['none','responded','unavailable'],['positive','responded','matching_response_unqualified'],['wrong','responded','not_verified'],['failed','not_verified','not_verified']]){
    behavior=b;
    assert.deepEqual(await status(u),{mode:'runtime-readonly',source:'fixture-01',health:h,observation:o,candidateCount:null,semanticAuthority:false,actionAuthorized:false});
  }
  assert.equal((await fetch(u+'/api/status?fixture=empty')).status,400);
  assert.equal((await fetch(u+'/api/status',{method:'POST'})).status,405);
  assert.deepEqual(calls,[['GET','/health'],['GET','/latest?cam_id=fixture-01'],['GET','/health'],['GET','/latest?cam_id=fixture-01'],['GET','/health'],['GET','/latest?cam_id=fixture-01'],['GET','/health']]);
});
