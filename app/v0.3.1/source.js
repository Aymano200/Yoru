'use strict';
const SITE='https://anime-sama.tv';
const $=id=>document.getElementById(id);
function safe(raw){
  try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch(e){return null;}
}
function read(k,d){try{return JSON.parse(localStorage.getItem(k))||d;}catch(e){return d;}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){$('info').textContent='Stockage local indisponible.';}}
async function request(q){
  const url='http://127.0.0.1:17864/?'+new URLSearchParams(q);
  let r;
  for(let i=0;i<4;i++){
    try{r=await fetch(url);break;}catch(e){await new Promise(done=>setTimeout(done,400*(i+1)));}
  }
  if(!r)throw Error('Service Yoru inaccessible. Ferme complètement TizenBrew Plus puis relance-le.');
  if(!r.ok){const e=Error((q.op==='meta'?'AniList':'Anime-Sama')+' indisponible (HTTP '+r.status+').');e.status=r.status;throw e;}
  return r.text();
}
let serviceChecked=false;
async function ensureService(){
  if(serviceChecked)return;
  try{
    const status=JSON.parse(await request({op:'health'}));
    if(status.version!=='0.6.2')throw Error('version');
    serviceChecked=true;
  }catch(e){
    throw Error(e.status===400||e.message==='version'?'Ancien service Yoru encore actif. Ferme complètement TizenBrew Plus puis relance-le.':e.message);
  }
}
function parseList(html){
  const doc=new DOMParser().parseFromString(html,'text/html'),items=[],seen=new Set();
  const root=doc.querySelector('#list_catalog');
  const cards=(root||doc).querySelectorAll(root?'a.as-carte-lien[href]':'a[href]');
  cards.forEach(a=>{
    let u;try{u=new URL(a.getAttribute('href'),SITE+'/catalogue/');}catch(e){return;}
    if(u.origin!==SITE)return;
    const m=u.pathname.match(/^\/catalogue\/([a-z0-9][\w.-]*)\/?$/i);
    if(!m||seen.has(m[1]))return;
    const heading=a.querySelector('.as-carte-titre,h2,h3,h4,.title');
    const img=a.querySelector('.as-carte-image img')||a.querySelector('img');
    if(!heading&&!img)return;
    const name=((heading&&heading.textContent)||(img&&img.alt)||'').trim();
    const tags=Array.from(a.querySelectorAll('.as-badge')).map(b=>b.textContent.trim().toLowerCase());
    const anime=tags.length?tags.includes('anime'):/\banime\b/i.test(a.textContent.replace(name,''));
    const film=tags.length?tags.includes('film'):/\bfilm\b/i.test(a.textContent.replace(name,''));
    if(!name||(!anime&&!film))return;
    let poster=null;try{poster=img&&safe(new URL(img.getAttribute('data-src')||img.getAttribute('src')||'',SITE).href);}catch(e){}
    if(poster===SITE+'/')poster=null;
    seen.add(m[1]);items.push({slug:m[1],name,poster,kind:film?'film':'anime'});
  });
  const nav=doc.querySelector('[aria-label="Pages du catalogue"]');
  let more=false;
  if(nav)more=Array.from(nav.querySelectorAll('a[href]')).some(a=>/suivant/i.test(a.textContent||a.getAttribute('aria-label')||'')||a.getAttribute('rel')==='next');
  if(!root&&!items.length&&!/aucun (?:résultat|anime|titre|contenu)|0 résultat|pas de résultat/i.test(doc.body.textContent))throw Error('Catalogue illisible. Réessaie ou ouvre Anime-Sama.');
  return {items,more};
}
function parseShow(html,slug){
  const text=html.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g,'');
  const seasons=[],seen=new Set();
  function add(label,path){
    const match=path.replace(/\\\//g,'/').match(/(?:^|\/)([a-z0-9][\w-]*)\/(vostfr|vf|va|vj|vkr|vqc)\/?(?:[?#].*)?$/i);
    if(!match||/scan|chapitre/i.test(match[1]))return;
    const key=match[1]+'/'+match[2];if(seen.has(key))return;
    seen.add(key);seasons.push({label:label||match[1],lang:match[2],path:'/catalogue/'+slug+'/'+key+'/'});
  }
  const re=/panneauAnime\s*\(\s*(["'])(.*?)\1\s*,\s*(["'])(.*?)\3/g;
  let m;while((m=re.exec(text)))add(m[2],m[4]);
  const anchors=/href=["']([^"']+)["']/gi;
  while((m=anchors.exec(text)))if(m[1].includes('/catalogue/'+slug+'/'))add('',m[1]);
  const id=text.match(/anilist\.co\/anime\/(\d+)/i);
  return {seasons,id:id?Number(id[1]):null};
}
function parseSeason(html){
  const sources=[],episodes=[];
  function variable(name,d){
    const m=html.match(new RegExp('\\b'+name+'\\s*=\\s*([\\s\\S]*?)\\s*;'));
    try{return JSON.parse(m[1]);}catch(e){return d;}
  }
  const meta=variable('epsMeta',{}),token=(html.match(/\bepsJeton\s*=\s*["']([^"']+)["']/)||[])[1];
  const re=/\beps(\d+)\s*=\s*\[([^\]]*)\]/g;
  let m;while((m=re.exec(html))){
    const values=[];m[2].replace(/(["'])(.*?)\1/g,(_,quote,v)=>{values.push(v.replace(/\\\//g,'/').trim());});
    sources.push({rank:Number(m[1]),values});
  }
  sources.sort((a,b)=>a.rank-b.rank).forEach(s=>s.values.forEach((value,i)=>{
    if(!episodes[i])episodes[i]=[];
    const id=(value.match(/^lien:(\d+)$/)||[])[1],info=meta[id]||[];
    if(info[1]===1||info[1]===2)return;
    const url=safe(value);
    if(url||(id&&token))episodes[i].push({id,url,host:info[0]||(url?new URL(url).hostname:'Lecteur '+s.rank)});
  }));
  const langs=variable('languesDispo',[]);
  return {episodes,token,langs:Array.isArray(langs)?langs.filter(x=>/^(vostfr|vf|va|vj|vkr|vqc)$/.test(x)):[]};
}
function normalize(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
function matchMetadata(a,media){
  const candidates=(media||[]).filter(m=>m&&m.title);
  if(a.id)return candidates.find(m=>m.id===a.id)||null;
  const names=[normalize(a.name),normalize(a.slug)].filter(Boolean);
  const matched=candidates.filter(m=>[m.title.english,m.title.romaji,m.title.native].concat(m.synonyms||[]).some(t=>names.includes(normalize(t))));
  const preferred=matched.filter(m=>a.kind==='film'?m.format==='MOVIE':m.format&&m.format!=='MOVIE');
  const choices=preferred.length?preferred:matched;
  return choices.length===1?choices[0]:null;
}
const META_CACHE='yoru-meta-v3', META_TTL=7*86400000;
function cacheLookup(a){
  const cache=read(META_CACHE,{});
  const item=cache[a.slug];
  if(item&&item.meta&&(!a.id||item.meta.id===a.id)&&Date.now()-item.time<META_TTL){a.meta=item.meta;return true;}
  return false;
}
function cacheMetadata(a){
  const cache=read(META_CACHE,{});
  cache[a.slug]={time:Date.now(),meta:a.meta};
  const ordered=Object.keys(cache).sort((x,y)=>cache[y].time-cache[x].time);
  ordered.slice(200).forEach(k=>delete cache[k]);
  try{localStorage.setItem(META_CACHE,JSON.stringify(cache));}catch(e){}
}
let metadataQueue=[],metadataRunning=false,metadataNext=0;
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
function enrich(items,refresh){
  items.forEach(a=>{
    if(!refresh&&(a.meta||cacheLookup(a))){refreshCard(a);return;}
    metadataQueue=metadataQueue.filter(x=>x!==a);
    if(refresh)metadataQueue.unshift(a);else metadataQueue.push(a);
  });
  runMetadata();
}
async function runMetadata(){
  if(metadataRunning)return;
  metadataRunning=true;
  try{
    while(metadataQueue.length){
      const wait=metadataNext-Date.now();if(wait>0)await delay(wait);
      const a=metadataQueue.shift();
      if(!a||!a.el||!a.el.isConnected){if(typeof selected==='undefined'||a!==selected)continue;}
      if(a.meta&&(!a.id||a.meta.id===a.id))continue;
      const q={op:'meta',name:a.name};if(a.id)q.id=a.id;
      metadataNext=Date.now()+2300;
      try{
        const reply=JSON.parse(await request(q));
        const media=reply.data&&reply.data.Page&&reply.data.Page.media;
        const m=matchMetadata(a,media);
        if(m){a.meta=m;cacheMetadata(a);refreshCard(a);}
      }catch(e){
        if(e.status===429){
          metadataQueue.push(a);
          metadataNext=Date.now()+65000;
        }
      }
    }
  }finally{metadataRunning=false;}
}
function externalPlayer(url){
  const u=new URL(url);
  return /(^|\.)ansembed\.net$/i.test(u.hostname)||/\/(?:embed(?:-|\/|$)|player(?:\/|$))|\.html?(?:[?#]|$)/i.test(u.pathname);
}
