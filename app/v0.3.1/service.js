// Service TizenBrew. Fixed Anime-Sama and AniList metadata endpoints only.
(function(){
  'use strict';
  var http=require('http'), https=require('https'), parse=require('querystring').parse;
  var origin='http://127.0.0.1:8081', site='https://anime-sama.tv';
  var pathPattern=/^\/catalogue\/[a-z0-9][a-z0-9._-]*\/(?:[a-z0-9][a-z0-9_-]*\/(?:vf|vostfr|va|vj|vkr|vqc)\/)?$/i;
  function endpoint(q){
    if(q.op==='list' && /^[1-9]\d{0,3}$/.test(q.page) && typeof q.search==='string' && q.search.length<=100)
      return '/catalogue/?search='+encodeURIComponent(q.search)+'&page='+q.page;
    if(typeof q.path!=='string'||!pathPattern.test(q.path))return null;
    if(q.op==='page')return q.path;
    if(q.op==='link' && /^\d{1,15}$/.test(q.id) && typeof q.token==='string' && q.token.length>0 && q.token.length<=1024)
      return '/api/lien.php?j='+encodeURIComponent(q.token)+'&l='+q.id;
    return null;
  }
  function metadataRequest(q){
    if(q.op!=='meta')return null;
    var id=typeof q.id==='string'&&/^[1-9]\d{0,9}$/.test(q.id)&&Number(q.id)<=2147483647?Number(q.id):null;
    var name=typeof q.name==='string'?q.name.trim():'';
    if(!id&&(!name||name.length>240))return null;
    var fields='id title{english romaji native} synonyms format coverImage{large extraLarge} description(asHtml:false) seasonYear episodes genres';
    var query=id?'query($id:Int!){Page(page:1,perPage:1){media(id:$id,type:ANIME,isAdult:false){'+fields+'}}}':
      'query($name:String!){Page(page:1,perPage:8){media(search:$name,type:ANIME,isAdult:false,sort:SEARCH_MATCH){'+fields+'}}}';
    return JSON.stringify({query:query,variables:id?{id:id}:{name:name}});
  }
  function handler(req,res){
    function send(status,body){res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':origin});res.end(body);}
    if(req.headers.host!=='127.0.0.1:17864'||req.headers.origin!==origin||req.method!=='GET')return send(403,'Forbidden');
    var q=parse(req.url.split('?')[1]||'');
    if(q.op==='health')return send(200,JSON.stringify({version:'0.6.2'}));
    var path=endpoint(q), payload=metadataRequest(q);
    if(!path&&!payload)return send(400,'Invalid query');
    var provider=payload?'AniList':'Anime-Sama';
    if(payload)path='/';
    var headers={Accept:payload||q.op==='link'?'application/json':'text/html','Accept-Language':'fr-CA,fr;q=0.9'};
    if(q.op==='link')headers.Referer=site+q.path;
    headers['Accept-Encoding']='identity';
    if(payload){headers['Content-Type']='application/json';headers['Content-Length']=Buffer.byteLength(payload);}
    var opts={hostname:payload?'graphql.anilist.co':'anime-sama.tv',path:path,headers:headers};
    if(payload)opts.method='POST';
    var done=false, upstream, timer;
    function finish(status,body){
      if(done)return;
      done=true;
      clearTimeout(timer);
      send(status,body);
    }
    function failed(){finish(502,provider+' indisponible');}
    try{
      timer=setTimeout(function(){
        finish(504,'Délai '+provider+' dépassé');
        if(upstream)upstream.abort();
      },12000);
      var onResponse=function(r){
        r.on('error',failed);
        r.on('aborted',failed);
        if(r.statusCode!==200){
          finish(r.statusCode>=400?r.statusCode:502,provider+' HTTP '+r.statusCode);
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
      };
      if(payload){upstream=https.request(opts,onResponse);upstream.on('error',failed);upstream.end(payload);}
      else{upstream=https.get(opts,onResponse);upstream.on('error',failed);}
    }catch(e){failed();}
  }
  module.exports={handler:handler,endpoint:endpoint,metadataRequest:metadataRequest};
  if(!module.filename||require.main===module){
    var server=http.createServer(handler);
    server.on('error',function(e){console.error('Yoru service: '+e.message);});
    server.listen(17864,'127.0.0.1');
  }
})();
