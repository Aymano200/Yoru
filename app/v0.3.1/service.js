// Service TizenBrew. Only fixed Anime-Sama endpoints, no arbitrary proxy.
(function(){
  'use strict';
  var http=require('http'), https=require('https'), parse=require('querystring').parse;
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
    headers['Accept-Encoding']='identity';
    var done=false, upstream, timer;
    function finish(status,body){
      if(done)return;
      done=true;
      clearTimeout(timer);
      send(status,body);
    }
    function failed(){finish(502,'Anime-Sama indisponible');}
    try{
      timer=setTimeout(function(){
        finish(504,'Délai Anime-Sama dépassé');
        if(upstream)upstream.abort();
      },12000);
      upstream=https.get({hostname:'anime-sama.tv',path:path,headers:headers},function(r){
        r.on('error',failed);
        r.on('aborted',failed);
        if(r.statusCode!==200){
          finish(r.statusCode>=400?r.statusCode:502,'Anime-Sama HTTP '+r.statusCode);
          r.resume();
          return;
        }
        var chunks=[],size=0;
        r.on('data',function(chunk){
          if(done)return;
          size+=chunk.length;
          if(size>5000000){
            finish(502,'Réponse trop volumineuse');
            r.destroy();
            return;
          }
          chunks.push(chunk);
        });
        r.on('end',function(){if(!done)finish(200,Buffer.concat(chunks).toString('utf8'));});
      });
      upstream.on('error',failed);
    }catch(e){failed();}
  }
  module.exports={handler:handler,endpoint:endpoint};
  if(!module.filename||require.main===module){
    var server=http.createServer(handler);
    server.on('error',function(e){console.error('Yoru service: '+e.message);});
    server.listen(17864,'127.0.0.1');
  }
})();
