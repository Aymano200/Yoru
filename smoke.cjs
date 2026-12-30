const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const file=require('node:path').join(require('node:os').tmpdir(),'yoru-'+process.pid+'.webm');
require('node:child_process').execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=5','-t','30','-c:v','libvpx','-f','webm',file]);
const clip=fs.readFileSync(file);fs.unlinkSync(file);
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3M0AAAAASUVORK5CYII=','base64');
function card(slug,title,tags){return '<a class="as-carte-lien" href="https://anime-sama.tv/catalogue/'+slug+'"><div class="as-carte-image"><img src="https://covers.example/'+slug+'.png"></div><div class="as-carte-badges">'+tags.map(t=>'<span class="as-badge">'+t+'</span>').join('')+'</div><h3 class="as-carte-titre">'+title+'</h3></a>';}
function catalogue(cards,next){return '<div id="list_catalog">'+cards.join('')+'</div><nav aria-label="Pages du catalogue">'+(next?'<a href="?page=2">Suivant</a>':'')+'</nav>';}
function meta(id,title,format){return {id,title:{english:title},format,coverImage:{large:'https://anilist.example/'+id+'.png'},description:'Très longue description. '.repeat(30)};}
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
try{
for(const width of [1280,1920]){
const p=await b.newPage({viewport:{width,height:width*9/16}}),errors=[],queries=[],metadataRequests=[],externalOpens=[];
p.setDefaultTimeout(10000);
await p.addInitScript(()=>{window.tizen={ApplicationControl:function(_action,url){this.url=url;},application:{launchAppControl(c,_id,ok){window.__opened=c.url;ok();}}};});
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',async r=>{
 const u=new URL(r.request().url());let body='',contentType='text/html',status=200;
 if(u.port==='8081'){body=fs.readFileSync('app/v0.3.1/'+u.pathname.split('/').pop());contentType=u.pathname.endsWith('js')?'text/javascript':u.pathname.endsWith('css')?'text/css':'text/html';}
 else if(u.port==='17864'){
 const q=u.searchParams,op=q.get('op');
 if(op==='health')body=JSON.stringify({version:'0.6.2'});
 else if(op==='list'){
   const search=q.get('search'),page=Number(q.get('page'));queries.push([search,page]);
   const alpha=card('alpha','Alpha',['Anime']),beta=card('beta','Beta',['Anime','Scans']),film=card('film','Film Alpha',['Film']),scan=card('scan','Scan',['Scans']);
   body=search?catalogue([alpha],false):page===1?catalogue([alpha,beta,film,scan],true):page===2?catalogue([scan],true):catalogue([card('gamma','Gamma',['Anime'])],false);
 }
 else if(op==='meta'){
   metadataRequests.push([q.get('name'),q.get('id')]);
   // A failed first lookup must not suppress later metadata.
   if(q.get('name')==='Alpha'&&!q.get('id')){status=404;body='not found';}
   else body=JSON.stringify({data:{Page:{media:[q.get('id')?meta(1,'Alpha','TV'):q.get('name')==='Beta'?meta(2,'Beta','TV'):meta(3,q.get('name'),'MOVIE')]}}});
 }
 else if(op==='link')body=JSON.stringify({u:'https://media.example/clip.webm'});
 else if(q.get('path').endsWith('/alpha/'))body='panneauAnime("Saison 1","saison1/vostfr"); https://anilist.co/anime/1';
 else body='var eps1=["https://ansembed.net/e/test","https://example.org/embed/2","https://media.example/direct.mp4"]; var eps2=["lien:1","https://example.org/player/2",""]; var epsJeton="test";var languesDispo=["vf","vostfr"];';
 }else if(u.hostname==='media.example'){const offset=Number((r.request().headers().range||'').match(/[0-9]+/)?.[0]||0);return r.fulfill({status:206,body:clip.subarray(offset),contentType:'video/webm',headers:{'accept-ranges':'bytes','content-range':'bytes '+offset+'-'+(clip.length-1)+'/'+clip.length}});}
 else if(['covers.example','anilist.example'].includes(u.hostname)){body=pixel;contentType='image/png';}
 else if(['ansembed.net','example.org'].includes(u.hostname)){externalOpens.push(u.href);return r.abort();}
 else return r.abort();
 await r.fulfill({status,body,contentType,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type'}});
});
await p.goto('http://127.0.0.1:8081/index.html');
await p.waitForSelector('.card');assert.equal(await p.locator('.card').count(),3);
assert.match(await p.locator('.card').nth(0).locator('.pic').evaluate(e=>e.style.backgroundImage),/covers.example\/alpha/);
assert.match(await p.locator('.card').nth(2).innerText(),/Film Alpha/);
await p.waitForFunction(()=>document.querySelectorAll('.pic')[1].style.backgroundImage.includes('anilist.example/2'));
await p.click('#more');await p.waitForFunction(()=>document.querySelectorAll('.card').length===4);
assert.deepEqual(queries.slice(0,3),[['',1],['',2],['',3]]);
assert.ok(await p.isHidden('#more'));
const key=k=>p.keyboard.press(k);
await p.locator('#catalog').focus();await key('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.id),'search');assert.ok(await p.isHidden('#input'));
await key('Enter');await p.keyboard.type('alp');await p.waitForFunction(()=>document.querySelectorAll('.card').length===1);
assert.deepEqual(queries.at(-1),['alp',1]);
await key('Escape');await key('ArrowDown');await key('Enter');await p.waitForSelector('#episodes button');
await p.waitForSelector('#expand');assert.ok((await p.innerText('#desc')).length<=301);
assert.ok(metadataRequests.some(v=>v[1]==='1'));
await p.click('#expand');assert.ok((await p.innerText('#desc')).length>300);await p.click('#expand');
await p.click('#favorite');await p.click('#watch');await key('Enter');
await p.waitForFunction(()=>document.querySelector('video').currentTime>0);
assert.match(await p.innerText('#now'),/Ép. 1/);
assert.deepEqual(externalOpens,[]);
await p.click('#toggle');assert.ok(await p.evaluate(()=>video.paused));
await p.click('#forward');await p.waitForFunction(()=>document.querySelector('video').currentTime>=10);
await key('Escape');await key('Enter');await p.waitForFunction(()=>document.querySelector('video').currentTime>=9);
await p.click('#next');await p.waitForSelector('#retryPlayback');assert.match(await p.innerText('#error'),/pages externes/);
await p.click('#browser');assert.equal(await p.evaluate(()=>window.__opened),'https://anime-sama.tv/catalogue/alpha/saison1/vostfr/');
assert.deepEqual(externalOpens,[]);
// Exercise the Samsung API adapter with a mock; the WebM tests above
// exercise actual decoding in Chromium, not the hardware API.
await p.evaluate(()=>{
  const mock={events:[],open(u){this.events.push(['open',u]);},setDisplayRect(...x){this.events.push(['rect',x]);},
    setListener(l){this.listener=l;},prepareAsync(ok){ok();},getDuration(){return 30000;},
    play(){this.events.push(['play']);},pause(){this.events.push(['pause']);},
    seekTo(ms){this.events.push(['seek',ms]);this.listener.oncurrentplaytime(ms);},
    stop(){this.events.push(['stop']);},close(){this.events.push(['close']);}};
  window.webapis={avplay:mock};
});
await p.click('#next');await p.waitForFunction(()=>document.querySelector('#player').classList.contains('native')&&!document.querySelector('#error').textContent);
await p.click('#toggle');await p.click('#forward');await key('Escape');
const nativeEvents=await p.evaluate(()=>window.webapis.avplay.events.map(x=>x[0]));
assert.deepEqual(nativeEvents,['open','rect','play','pause','seek','stop','close']);
await key('Escape');
await p.click('#collection');await p.waitForSelector('.card');assert.deepEqual(errors,[]);
console.log(width,'OK: catalogue, posters, metadata recovery, pagination, remote, automatic reader selection, local playback, safe season fallback');
await p.close();
}
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
