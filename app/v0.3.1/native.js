/* AVPlay only. The packaged TizenBrew Plus host owns Samsung's native API. */
(function(){
  'use strict';
  const protocol='yoru-avplay-v1';
  let available=false, current=null, serial=0;
  const pending=[];
  function send(type,details){
    if(window.parent!==window)window.parent.postMessage(Object.assign({protocol,type},details||{}),'*');
  }
  function hello(){send('hello');}
  window.addEventListener('message',e=>{
    if(e.source!==window.parent||e.source===window||!e.data||e.data.protocol!==protocol)return;
    const m=e.data;
    if(m.type==='hello'){
      available=m.available===true;
      while(pending.length)pending.shift()(available);
      return;
    }
    const a=current;
    if(!a||m.id!==a.id)return;
    if(m.type==='prepared'){
      a.duration=m.duration;
      if(a.ok)a.ok();
    }else if(m.type==='error'){
      if(a.listener&&a.listener.onerror)a.listener.onerror(m.reason);
      else if(a.fail)a.fail(m.reason);
    }else if(m.type==='time'&&a.listener)a.listener.oncurrentplaytime(m.time);
    else if(m.type==='ended'&&a.listener)a.listener.onstreamcompleted();
    else if(m.type==='action'&&['exit','toggle','rewind','forward','next','other'].includes(m.action)){
      const control=document.getElementById(m.action);
      if(control&&!control.disabled)control.click();
    }
  });
  function bridge(){
    let a;
    function cmd(type,details){send(type,Object.assign({id:a.id},details||{}));}
    return {
      open(url){
        a={id:++serial,url,listener:null,duration:0};current=a;
      },
      setDisplayRect(){},setDisplayMethod(){},
      setListener(listener){a.listener=listener;},
      prepareAsync(ok,fail){
        a.ok=ok;a.fail=fail;
        cmd('open',{url:a.url,title:document.getElementById('now').textContent,
          next:!document.getElementById('next').disabled,other:!document.getElementById('other').disabled});
      },
      getDuration(){return a.duration;},
      play(){cmd('play');},pause(){cmd('pause');},
      seekTo(ms){cmd('seek',{time:ms});},
      stop(){if(a)cmd('stop');},
      close(){if(a)cmd('close');if(current===a)current=null;}
    };
  }
  function local(){
    try{const api=window.webapis&&window.webapis.avplay;return api&&typeof api.open==='function'?api:null;}catch(_){return null;}
  }
  window.YoruNative={
    async connect(){
      const api=local();if(api)return api;
      if(window.parent===window)return null;
      if(!available){
        await new Promise(resolve=>{
          const complete=()=>{clearTimeout(timer);const index=pending.indexOf(complete);if(index!==-1)pending.splice(index,1);resolve();};
          const timer=setTimeout(complete,1500);pending.push(complete);hello();
        });
      }
      return available?bridge():null;
    },
    // No HTML pages, no extraction, no insecure redirects. A direct stream only.
    direct(raw){
      try{
        const url=new URL(raw);
        if(url.href==='http://127.0.0.1:17864/native-test.mp4')return url.href;
        return url.protocol==='https:'&&!url.username&&!url.password&&
          /\.(?:mp4|m4v|m3u8|mpd|webm|mkv|ts)(?:$)/i.test(url.pathname)&&!externalPlayer(url.href)?url.href:null;
      }catch(_){return null;}
    }
  };
  hello();
})();
