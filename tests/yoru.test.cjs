const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const dir=__dirname+'/../app/v0.3.1/';
const ctx=vm.createContext({URL});
vm.runInContext(fs.readFileSync(dir+'source.js','utf8'),ctx);
const {endpoint,handler,metadataRequest}=require(dir+'service.js');
test('only catalogue paths and selected episode requests',()=>{
  assert.equal(endpoint({op:'page',path:'/catalogue/abc/saison1/vostfr/'}),'/catalogue/abc/saison1/vostfr/');
  for(const path of ['/catalogue/../','//evil.org','/catalogue/a/../../','/catalogue/a/%2e%2e/','/admin'])assert.equal(endpoint({op:'page',path}),null);
  assert.equal(endpoint({op:'list',search:'a&b',page:'2'}),'/catalogue/?search=a%26b&page=2');
  assert.equal(endpoint({op:'link',path:'/catalogue/a/saison1/vf/',id:'7',token:'a+b'}),'/api/lien.php?j=a%2Bb&l=7');
});
test('reject unrelated origins',()=>{
  handler({headers:{host:'127.0.0.1:17864',origin:'https://evil.test'},method:'GET'},{writeHead:s=>assert.equal(s,403),end:()=>{}});
});
test('only published anime seasons and exact AniList ID',()=>{
  const a=ctx.parseShow('<!-- panneauAnime("Hidden","saison0/vf") --> panneauAnime("S1","saison1/vostfr");panneauScan("Scans","scan/vf"); https://anilist.co/anime/77','alpha');
  assert.equal(a.id,77);assert.equal(a.seasons.length,1);assert.equal(a.seasons[0].path,'/catalogue/alpha/saison1/vostfr/');
});
test('episode indices preserved, deleted links and unsafe URLs ignored',()=>{
  const a=ctx.parseSeason('var eps1=["","lien:10","lien:11","javascript:bad"];var epsMeta={"10":["A",0],"11":["B",1]};var epsJeton="x";var languesDispo=["vf","vostfr"];');
  assert.equal(a.episodes.length,4);assert.equal(a.episodes[0].length,0);assert.equal(a.episodes[1][0].host,'A');assert.equal(a.episodes[2].length,0);assert.equal(a.episodes[3].length,0);assert.equal(a.langs.length,2);
});
test('no arbitrary execution of page code',()=>{ctx.parseSeason('var eps1=[alert(1)];var epsMeta=bad();');assert.equal(ctx.safe('javascript:bad'),null);});
test('HTML IDs are unique and cover JS bindings',()=>{
 const html=fs.readFileSync(dir+'index.html','utf8'),ids=[...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
 for(const m of fs.readFileSync(dir+'app.js','utf8').matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(m[1]),m[1]);
});
const {EventEmitter}=require('node:events');
function launcher(response,route='/?op=list&page=1&search=alpha'){
 let handler,listen,options;
 const sandbox={module:{exports:{}},Buffer,setTimeout,clearTimeout,require:name=>{
   if(name==='http')return {createServer:fn=>{handler=fn;return {on:()=>{},listen:(...args)=>listen=args};}};
   if(name==='https')return {
     get:(opts,cb)=>{
       options=opts;const req=new EventEmitter();process.nextTick(()=>response(cb,req));return req;
     },
     request:(opts,cb)=>{
       options=opts;const req=new EventEmitter();req.end=body=>{options.body=body;process.nextTick(()=>response(cb,req));};return req;
     }
   };
   if(name==='querystring')return require(name);
   throw Error('Cannot find module '+name);
 }};
 vm.runInNewContext(fs.readFileSync(dir+'service.js','utf8'),sandbox);
 assert.deepEqual(listen,[17864,'127.0.0.1']);
 return new Promise(resolve=>{
   let status;
   handler({headers:{host:'127.0.0.1:17864',origin:'http://127.0.0.1:8081'},method:'GET',url:route},
     {writeHead:s=>{assert.equal(status,undefined);status=s;},end:body=>resolve({status,body,options})});
 });
}
test('TizenBrew VM without npm packages handles split UTF-8',async()=>{
 const result=await launcher(cb=>{
   const r=Object.assign(new EventEmitter(),{statusCode:200});cb(r);
   const buf=Buffer.from('Épisode');r.emit('data',buf.subarray(0,1));r.emit('data',buf.subarray(1));r.emit('end');
 });
 assert.equal(result.body,'Épisode');assert.equal(result.status,200);
 assert.equal(result.options.hostname,'anime-sama.tv');assert.match(result.options.path,/search=alpha/);
});
test('network error, refusal, redirect and oversized body',async()=>{
 assert.equal((await launcher((cb,req)=>req.emit('error',Error('network')))).status,502);
 for(const code of [403,302,429]){
   const result=await launcher(cb=>cb(Object.assign(new EventEmitter(),{statusCode:code,resume(){}})));
   assert.equal(result.status,code===302?502:code);
 }
 const large=await launcher(cb=>{
   const r=Object.assign(new EventEmitter(),{statusCode:200,destroy(){this.emit('aborted');}});cb(r);
   r.emit('data',Buffer.alloc(5000001));r.emit('end');
 });
 assert.equal(large.status,502);
});

test('AniList request is fixed POST with validated variables',async()=>{
  assert.equal(metadataRequest({op:'meta',name:''}),null);
  assert.equal(metadataRequest({op:'meta',id:'1.5'}),null);
  const query=JSON.parse(metadataRequest({op:'meta',name:'Alpha \"Beta\"'}));
  assert.equal(query.variables.name,'Alpha "Beta"');assert.match(query.query,/Page\(/);assert.match(query.query,/synonyms/);
  const result=await launcher(cb=>{
    const r=Object.assign(new EventEmitter(),{statusCode:200});cb(r);
    r.emit('data',Buffer.from('{"data":{}}'));r.emit('end');
  },'/?op=meta&id=77');
  assert.equal(result.status,200);assert.equal(result.options.hostname,'graphql.anilist.co');assert.equal(result.options.method,'POST');
  assert.deepEqual(JSON.parse(result.options.body).variables,{id:77});
});
test('metadata matches aliases, exact IDs, and avoids ambiguous remakes',()=>{
  const a={name:'Titre français',slug:'titre-francais',kind:'anime'};
  const series={id:1,title:{romaji:'Japanese name'},synonyms:['Titre français'],format:'TV'};
  const film={id:2,title:{english:'Titre français'},format:'MOVIE'};
  assert.equal(ctx.matchMetadata(a,[film,series]).id,1);
  assert.equal(ctx.matchMetadata({...a,kind:'film'},[film,series]).id,2);
  assert.equal(ctx.matchMetadata({...a,id:2},[film,series]).id,2);
  assert.equal(ctx.matchMetadata(a,[series,{...series,id:3}]),null);
  assert.equal(ctx.matchMetadata(a,[{id:8,title:{english:'Unrelated'}}]),null);
});
test('external player pages distinguished from direct video URLs',()=>{
  assert.equal(ctx.externalPlayer('https://ansembed.net/e/test'),true);
  assert.equal(ctx.externalPlayer('https://example.test/embed/test'),true);
  assert.equal(ctx.externalPlayer('https://example.test/stream/movie.mp4?x=1'),false);
});

test('health check exposes current service version before catalogue requests',async()=>{
 const result=await launcher(()=>{throw Error('health must not call a remote site');},'/?op=health');
 assert.equal(result.status,200);assert.equal(JSON.parse(result.body).version,'0.7.0');
});
test('silent native test clip serves byte ranges with no upstream request',()=>{
 const call=(range,method='GET')=>{
  let status,headers,body;
  handler({headers:{host:'127.0.0.1:17864',range},method,url:'/native-test.mp4'},
   {writeHead:(s,h)=>{status=s;headers=h;},end:b=>body=b});
  return {status,headers,body};
 };
 const full=call();assert.equal(full.status,200);assert.equal(full.headers['Content-Type'],'video/mp4');
 assert.equal(full.body.toString('ascii',4,8),'ftyp');
 const part=call('bytes=0-31');assert.equal(part.status,206);assert.equal(part.body.length,32);
 assert.deepEqual(part.body,full.body.subarray(0,32));
 assert.equal(call('bytes=999999-').status,416);assert.equal(call(undefined,'HEAD').body,undefined);
});
