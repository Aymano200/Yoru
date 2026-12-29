const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const dir=__dirname+'/../app/v0.3.1/';
const ctx=vm.createContext({URL});
vm.runInContext(fs.readFileSync(dir+'source.js','utf8'),ctx);
const {endpoint,handler}=require(dir+'service.js');
test('only catalogue paths and selected episode requests',()=>{
  assert.equal(endpoint({op:'page',path:'/catalogue/abc/saison1/vostfr/'}),'/catalogue/abc/saison1/vostfr/');
  for(const path of ['/catalogue/../','//evil.org','/catalogue/a/../../','/catalogue/a/%2e%2e/','/admin'])assert.equal(endpoint({op:'page',path}),null);
  assert.match(endpoint({op:'list',search:'a&b',page:'2'}),/a%26b&page=2/);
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
test('TizenBrew service starts on loopback in the launcher VM and serves the catalogue',async()=>{
 let handler,listen,url;
 const sandbox={module:{exports:{}},require:name=>{
   if(name==='http')return {createServer:fn=>{handler=fn;return {on:()=>{},listen:(...args)=>listen=args};}};
   if(name==='node-fetch')return async u=>{url=u;return {ok:true,text:async()=>'<html>catalogue</html>'};};
   return require(name);
 }};
 vm.runInNewContext(fs.readFileSync(dir+'service.js','utf8'),sandbox);
 assert.deepEqual(listen,[17864,'127.0.0.1']);
 const body=await new Promise(resolve=>handler({headers:{host:'127.0.0.1:17864',origin:'http://127.0.0.1:8081'},method:'GET',url:'/?op=list&page=1&search=alpha'},{writeHead:()=>{},end:resolve}));
 assert.equal(body,'<html>catalogue</html>');assert.match(url,/^https:\/\/anime-sama\.tv\/catalogue\/.*search=alpha/);
});
