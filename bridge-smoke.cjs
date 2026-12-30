// Run against the packaged TizenBrew Plus host sources, using a mocked AVPlay API.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const host=process.env.YORU_NATIVE_HOST||'../work/tizenbrew-app/TizenBrew/tizenbrew-ui/public';
const base='http://127.0.0.1:8081/module/'+encodeURIComponent('gh/Aymano200/Yoru@'+'a'.repeat(40))+'/app/v0.3.1/index.html';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    const uncaught=[];
    page.on('pageerror',e=>uncaught.push(e.message));
    await page.addInitScript(()=>{
      if(location.port!=='8099')return;
      const mock={events:[],open(url){this.events.push(['open',url]);},setDisplayRect(...r){this.events.push(['rect',r]);},
        setDisplayMethod(m){this.events.push(['display',m]);},setListener(l){this.listener=l;},
        prepareAsync(ok){this.events.push(['prepare']);ok();},getDuration(){return 6000;},
        play(){this.events.push(['play']);this.listener.oncurrentplaytime(1200);},
        pause(){this.events.push(['pause']);},seekTo(t){this.events.push(['seek',t]);this.listener.oncurrentplaytime(t);},
        stop(){this.events.push(['stop']);},close(){this.events.push(['close']);}};
      window.webapis={avplay:mock};
    });
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url()),name=u.pathname.split('/').pop();
      let body='',contentType='text/html';
      if(u.port==='8099'){
        if(name==='webapis.js')return route.fulfill({body:'',contentType:'text/javascript'});
        body=fs.readFileSync(path.join(host,name));contentType=name.endsWith('.js')?'text/javascript':'text/html';
      }else if(u.port==='8081'){
        body=fs.readFileSync(path.join('app/v0.3.1',name));contentType=name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html';
      }else if(u.port==='17864'){
        body=u.searchParams.get('op')==='health'?'{"version":"0.7.0"}':'<div id="list_catalog"></div>';
      }else return route.abort();
      return route.fulfill({body,contentType,headers:{'access-control-allow-origin':'*'}});
    });
    await page.goto('http://127.0.0.1:8099/yoru-native.html?module='+encodeURIComponent(base));
    const module=page.frameLocator('#module');
    await module.locator('#nativeTest').click();
    await page.waitForFunction(()=>document.querySelector('#player').classList.contains('active')&&document.querySelector('#toggle').textContent==='Pause');
    assert.equal(await page.locator('#module').isHidden(),true);
    await page.locator('#toggle').click();await page.waitForFunction(()=>document.querySelector('#toggle').textContent==='Lecture');
    await page.locator('#rewind').click();
    await page.waitForFunction(()=>webapis.avplay.events.some(e=>e[0]==='seek'));
    await page.keyboard.press('Escape');
    await module.locator('#nativeTest').waitFor();
    const events=await page.evaluate(()=>webapis.avplay.events);
    assert.deepEqual(events.map(x=>x[0]),['open','rect','display','prepare','play','pause','seek','stop','close']);
    assert.equal(events[0][1],'http://127.0.0.1:17864/native-test.mp4');
    assert.deepEqual(events[1][1],[0,0,1920,1080]);
    // Messages forged outside the module frame or with HTML sources cannot open AVPlay.
    await page.evaluate(()=>window.postMessage({protocol:'yoru-avplay-v1',type:'open',id:20,url:'https://example.test/clip.mp4'},'*'));
    await module.locator('body').evaluate(()=>parent.postMessage({protocol:'yoru-avplay-v1',type:'open',id:999,url:'https://example.test/embed/page'},'*'));
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(()=>webapis.avplay.events.length),events.length);
    assert.deepEqual(uncaught,[]);
    console.log('OK: real cross-origin message bridge, AVPlay preparation, pause, seek, back, cleanup and rejected untrusted messages (mock hardware)');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
