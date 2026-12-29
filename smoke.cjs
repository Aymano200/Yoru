const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs');
const file=require('node:path').join(require('node:os').tmpdir(),'yoru-'+process.pid+'.webm');require('node:child_process').execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=5','-t','30','-c:v','libvpx','-f','webm',file]);const clip=fs.readFileSync(file);fs.unlinkSync(file);
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
try{
for(const width of [1280,1920]){
const p=await b.newPage({viewport:{width,height:width*9/16}}),errors=[],queries=[];
p.setDefaultTimeout(4500);
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',async r=>{
 const u=new URL(r.request().url());let body='',contentType='text/html';
 if(u.port==='8081'){body=fs.readFileSync('app/v0.3.1/'+u.pathname.split('/').pop());contentType=u.pathname.endsWith('js')?'text/javascript':u.pathname.endsWith('css')?'text/css':'text/html';}
 else if(u.port==='17864'){
 const q=u.searchParams;
 if(q.get('op')==='list'){queries.push(q.get('search'));body='<a href="/catalogue/alpha/"><h2>Alpha</h2>Anime</a><a href="/catalogue/scan/"><h2>Scan</h2>Scans</a>';}
 else if(q.get('op')==='link')body='{"u":"https://media.example/clip.webm"}';
 else if(q.get('path').endsWith('/alpha/'))body='panneauAnime("Saison 1","saison1/vostfr");';
 else body='var eps1=["lien:1","https://example.org/embed/2"]; var epsJeton="test";var languesDispo=["vf","vostfr"];';
 }else if(u.hostname==='graphql.anilist.co')body=JSON.stringify({data:{m0:{id:1,title:{english:'Alpha'},description:'Très longue description. '.repeat(30)}}});
 else if(u.hostname==='media.example'){const offset=Number((r.request().headers().range||'').match(/[0-9]+/)?.[0]||0);return r.fulfill({status:206,body:clip.subarray(offset),contentType:'video/webm',headers:{'accept-ranges':'bytes','content-range':'bytes '+offset+'-'+(clip.length-1)+'/'+clip.length}});}
 else return r.abort();
 await r.fulfill({body,contentType,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'content-type'}});
});
await p.goto('http://127.0.0.1:8081/index.html');
await p.waitForSelector('.card');assert.equal(await p.locator('.card').count(),1);
const key=k=>p.keyboard.press(k);
await key('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.id),'search');assert.ok(await p.isHidden('#input'));
await key('Enter');await p.keyboard.type('alp');await p.waitForTimeout(500);assert.deepEqual(queries,['','alp']);
await key('Escape');await key('ArrowDown');await key('Enter');await p.waitForSelector('#episodes button');
assert.ok((await p.innerText('#desc')).length<=301);await p.click('#expand');assert.ok((await p.innerText('#desc')).length>300);await p.click('#expand');
await p.click('#favorite');await p.click('#watch');await key('Enter');
await p.waitForFunction(()=>document.querySelector('video').currentTime>0);
await p.click('#toggle');assert.ok(await p.evaluate(()=>video.paused));
await p.click('#forward');console.log(await p.evaluate(()=>[video.duration,video.currentTime,video.seekable.length]));await p.waitForFunction(()=>document.querySelector('video').currentTime>=10);
await key('Escape');await key('Enter');await p.waitForFunction(()=>document.querySelector('video').currentTime>=10);
await p.click('#next');await p.waitForSelector('#browser');await key('Escape');await key('Escape');
await p.click('#collection');await p.waitForSelector('.card');assert.deepEqual(errors,[]);
console.log(width,'OK');await p.close();
}
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
