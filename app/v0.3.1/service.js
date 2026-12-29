// Service TizenBrew. Only fixed Anime-Sama endpoints, no arbitrary proxy.
(function(){
  'use strict';
  var http=require('http'), fetch=require('node-fetch'), parse=require('querystring').parse;
  var origin='http://127.0.0.1:8081', site='https://anime-sama.tv';
  var pathPattern=/^\/catalogue\/[a-z0-9][a-z0-9._-]*\/(?:[a-z0-9][a-z0-9_-]*\/(?:vf|vostfr|va|vj|vkr|vqc)\/)?$/i;
  function endpoint(q){
    if(q.op==='list' && /^[1-9]\d{0,3}$/.test(q.page) && typeof q.search==='string' && q.search.length<=100)
      return '/catalogue/?type[]=Anime&type[]=Film&search='+encodeURIComponent(q.search)+'&page='+q.page;
    if(typeof q.path!=='string'||!pathPattern.test(q.path))return null;
    if(q.op==='page')return q.path;
    if(q.op==='link' && /^\d{1,15}$/.test(q.id) && typeof q.token==='string' && q.token.length>0 && q.token.length<=1024)
      return '/api/lien.php?j='+encodeURIComponent(q.token)+'&l='+q.id;
    return null;
  }
  function handler(req,res){
    function send(status,body){res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':origin});res.end(body);}
    if(req.headers.host!=='127.0.0.1:17864'||req.headers.origin!==origin||req.method!=='GET')return send(403,'Forbidden');
    var q=parse(req.url.split('?')[1]||''), path=endpoint(q);
    if(!path)return send(400,'Invalid query');
    var headers={Accept:q.op==='link'?'application/json':'text/html','Accept-Language':'fr-CA,fr;q=0.9'};
    if(q.op==='link')headers.Referer=site+q.path;
    fetch(site+path,{headers:headers,redirect:'error',timeout:12000,size:5000000}).then(function(r){
      if(!r.ok)return send(r.status,'Anime-Sama HTTP '+r.status);
      return r.text().then(function(body){send(200,body);});
    }).catch(function(){send(502,'Anime-Sama indisponible');});
  }
  module.exports={handler:handler,endpoint:endpoint};
  if(!module.filename||require.main===module){
    var server=http.createServer(handler);
    server.on('error',function(e){console.error('Yoru service: '+e.message);});
    server.listen(17864,'127.0.0.1');
  }
})();
