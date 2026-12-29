import http from 'node:http';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {HubClient, ObservationUnavailable, ContractBundle} from 'vaos-sdk-preview-js';
const asset = p => fileURLToPath(new URL(p, import.meta.url));
const contracts = new ContractBundle({
  canonicalPath: asset('./contracts/sdk/v0.2/canonical.schema.json'),
  requestPath: asset('./contracts/sdk/v0.2/candidate-request.schema.json'),
  requestSha256: '494e991c1c51979eb4acc16886acb30fc256a9cbf3261fc587b304d1f5c41709',
  receiptPath: asset('./contracts/sdk/v0.2/candidate-receipt.schema.json'),
  receiptSha256: 'd71d25d5269629b821711cd416a5e94ec5950e8df1522218440b3f9d6abaa42f'
});
const fixtures = new Set(['empty','candidate','expired']);
const staticFiles = new Map([
  ['/', ['index.html','text/html; charset=utf-8']],
  ['/index.html', ['index.html','text/html; charset=utf-8']],
  ['/app.css', ['app.css','text/css; charset=utf-8']],
  ['/app.js', ['app.js','text/javascript; charset=utf-8']],
  ['/manifest.webmanifest', ['manifest.webmanifest','application/manifest+json']]
]);
function synthetic(fixture) {
  const count = fixture === 'candidate' ? 1 : 0;
  if (fixture !== 'expired') {
    const scene = {camera_id:'reference-synthetic',location:'fixture',time_of_day:'day',
      objects:count?['person']:[],event:'synthetic_observation',confidence:0};
    contracts.validateCandidates([{scene,evidence:{sensor_timestamp_ns:9007199254740993n,
      image_sha256:'1'.repeat(64),model_sha256:'2'.repeat(64),
      qualified_candidates:count,provenance_authenticated:false}}]);
  }
  return {mode:'synthetic',source:'reference-synthetic',health:'not_connected',
    observation:fixture==='expired'?'unavailable':'synthetic_fixture',
    fixture,candidateCount:fixture==='expired'?null:count,
    semanticAuthority:false,actionAuthorized:false};
}
export function createGateway({mode='synthetic',origin,cameraId}={}) {
  if (!['synthetic','runtime-readonly'].includes(mode)) throw Error('Invalid mode');
  if (mode==='synthetic' && (origin!==undefined || cameraId!==undefined)) throw Error('Unexpected runtime settings');
  if (mode==='runtime-readonly' && (!origin || !/^[A-Za-z0-9._:-]{1,128}$/.test(cameraId??''))) throw Error('Explicit origin and camera ID required');
  const hub = mode==='runtime-readonly'?new HubClient(origin,{timeout:2500}):null;
  let busy=false;
  const server=http.createServer(async (req,res)=>{
    const send=(code,body,type='application/json; charset=utf-8')=>{
      res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()',
        'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});
      res.end(type.startsWith('application/json')?JSON.stringify(body):body);
    };
    if (req.headers.host!==`127.0.0.1:${server.address().port}`) return send(403,{error:'invalid_host'});
    if (req.method!=='GET') return send(405,{error:'read_only'});
    if (!req.url?.startsWith('/') || req.url.startsWith('//')) return send(400,{error:'invalid_path'});
    try {
      const url=new URL(req.url,'http://127.0.0.1');
      if (staticFiles.has(url.pathname) && !url.search) {
        const [file,type]=staticFiles.get(url.pathname);
        return send(200,readFileSync(asset('./public/'+file)),type);
      }
      if (url.pathname!=='/api/status') return send(404,{error:'not_found'});
      if (mode==='synthetic') {
        const params=[...url.searchParams];
        if (params.length>1 || (params.length===1 && params[0][0]!=='fixture')) return send(400,{error:'invalid_query'});
        const fixture=url.searchParams.get('fixture')??'empty';
        if (!fixtures.has(fixture)) return send(400,{error:'invalid_fixture'});
        return send(200,synthetic(fixture));
      }
      if (url.search) return send(400,{error:'runtime_query_not_allowed'});
      if (busy) return send(503,{error:'read_in_progress'});
      const state={mode,source:cameraId,health:'not_verified',observation:'not_verified',candidateCount:null,semanticAuthority:false,actionAuthorized:false};
      // Prevent recursive requests even if configured with this gateway's own port.
      if (Number(new URL(origin).port)===server.address().port) return send(503,{error:'self_origin'});
      busy=true;
      try {
        try {await hub.health();state.health='responded';} catch {return send(200,state);}
        try {await hub.latest(cameraId);state.observation='matching_response_unqualified';}
        catch(e){state.observation=e instanceof ObservationUnavailable?'unavailable':'not_verified';}
        return send(200,state);
      } finally {busy=false;}
    } catch {return send(500,{error:'gateway_error'});}
  });
  server.requestTimeout=10000;server.headersTimeout=5000;
  return server;
}
if (process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) {
  const args=process.argv.slice(2),opts={};let port=8766;
  if (args[0]==='--runtime-readonly' || args[0]==='--synthetic') opts.mode=args.shift().slice(2);
  const seen=new Set();
  while(args.length){
    const k=args.shift(),v=args.shift();
    if (!v || seen.has(k)) throw Error('Invalid option');seen.add(k);
    if(k==='--port' && /^\d{1,5}$/.test(v)&&+v>=1&&+v<=65535) port=+v;
    else if(k==='--origin') opts.origin=v;
    else if(k==='--camera-id') opts.cameraId=v;
    else throw Error('Unknown option');
  }
  const server=createGateway(opts);
  server.listen(port,'127.0.0.1',()=>console.log(`OPEN http://127.0.0.1:${port}/ MODE=${opts.mode??'synthetic'}`));
}
