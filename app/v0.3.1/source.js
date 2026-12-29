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
  if(!r.ok)throw Error('Anime-Sama indisponible (HTTP '+r.status+').');
  return r.text();
}
function parseList(html){
  const doc=new DOMParser().parseFromString(html,'text/html'),items=[],seen=new Set();
  doc.querySelectorAll('a[href]').forEach(a=>{
    let u;try{u=new URL(a.getAttribute('href'),SITE+'/catalogue/');}catch(e){return;}
    const m=u.pathname.match(/^\/catalogue\/([a-z0-9][\w.-]*)\/?$/i);
    if(!m||seen.has(m[1]))return;
    const heading=a.querySelector('h2,h3,h4,.title'),img=a.querySelector('img');
    if(!heading&&!img)return;
    const name=((heading&&heading.textContent)||(img&&img.alt)||'').trim();
    const tags=a.textContent.replace(name,'');
    if(!name||(/scans?|webcomic|manga/i.test(tags)&&!/anime|film/i.test(tags)))return;
    seen.add(m[1]);items.push({slug:m[1],name});
  });
  if(!items.length&&!/aucun (?:résultat|anime|titre|contenu)|0 résultat|pas de résultat/i.test(doc.body.textContent))throw Error('Catalogue illisible. Réessaie ou ouvre Anime-Sama.');
  return items;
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
const fields='id title{english romaji} coverImage{large extraLarge} description(asHtml:false) seasonYear episodes genres';
function normalize(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');}
async function enrich(items,refresh){
  const todo=items.filter(x=>refresh||!x.meta);
  for(let i=0;i<todo.length;i+=8){
    const part=todo.slice(i,i+8),vars={};
    const query='query('+part.map((a,j)=>'$v'+j+':'+(a.id?'Int':'String')).join(',')+'){'+part.map((a,j)=>{
      vars['v'+j]=a.id||a.name;
      return 'm'+j+':Media(type:ANIME,isAdult:false,'+(a.id?'id':'search')+':$v'+j+'){'+fields+'}';
    }).join(' ')+'}';
    try{
      const r=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables:vars})});
      if(!r.ok)return;
      const data=(await r.json()).data||{};
      part.forEach((a,j)=>{
        const m=data['m'+j];if(!m||!m.title)return;
        if(!a.id&&![m.title.english,m.title.romaji].some(t=>normalize(t)&&[normalize(a.name),normalize(a.slug)].includes(normalize(t))))return;
        a.meta=m;refreshCard(a);
      });
    }catch(e){return;}
  }
}
