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
  // Original silent test clip (H.264 baseline). Supports AVPlay byte-range requests.
  var testClip=Buffer.from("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",'base64');
  function testVideo(req,res){
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end();}
    var start=0,end=testClip.length-1,status=200,range=req.headers.range;
    var headers={'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'no-store'};
    if(range){
      var m=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(!m||(!m[1]&&!m[2])){res.writeHead(416,{'Content-Range':'bytes */'+testClip.length});return res.end();}
      if(m[1]){start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]));}
      else start=Math.max(0,testClip.length-Number(m[2]));
      if(start>end||start>=testClip.length){res.writeHead(416,{'Content-Range':'bytes */'+testClip.length});return res.end();}
      status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+testClip.length;
    }
    headers['Content-Length']=end-start+1;res.writeHead(status,headers);
    res.end(req.method==='HEAD'?undefined:testClip.slice(start,end+1));
  }
  function handler(req,res){
    function send(status,body){res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':origin});res.end(body);}
    if(req.headers.host==='127.0.0.1:17864'&&req.url==='/native-test.mp4')return testVideo(req,res);
    if(req.headers.host!=='127.0.0.1:17864'||req.headers.origin!==origin||req.method!=='GET')return send(403,'Forbidden');
    var q=parse(req.url.split('?')[1]||'');
    if(q.op==='health')return send(200,JSON.stringify({version:'0.7.0'}));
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
