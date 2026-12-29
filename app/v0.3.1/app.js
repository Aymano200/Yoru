'use strict';
let view='home', tab='catalog', rows=[], page=0, sequence=0, detailId=0, seasonId=0, playback=0, selected, season, show, batch, origin, episode=0, host=0, target='', searchTimer, hideTimer, expanded=false;
const video=$('video');
const label=a=>a.meta&&(a.meta.title.english||a.meta.title.romaji)||a.name;
const art=a=>a.meta&&a.meta.coverImage&&safe(a.meta.coverImage.extraLarge||a.meta.coverImage.large);
const path=a=>'/catalogue/'+a.slug+'/';
function focusOn(el){if(!el||el.disabled||el.hidden)return;el.focus();el.scrollIntoView({block:'nearest',inline:'nearest'});}
function screen(id){view=id;['home','detail','player'].forEach(k=>$(k).hidden=k!==id);}
function btn(parent,text,fn,active){
  const el=document.createElement('button');el.textContent=text;el.onclick=fn;
  if(active!==undefined)el.setAttribute('aria-pressed',String(active));
  $(parent).appendChild(el);return el;
}
function external(url){if(!safe(url))return;try{
  if(window.tizen&&tizen.application&&tizen.ApplicationControl){
    const ctrl=new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view',url);
    tizen.application.launchAppControl(ctrl,null,()=>{},()=>location.assign(url));return;
  }
}catch(e){}location.assign(url);}
function saved(k){const a=read('yoru6-'+k,[]);return Array.isArray(a)?a:[];}
function storeRow(k,a,remove){
  const arr=saved(k).filter(x=>x.slug!==a.slug);
  if(!remove)arr.unshift({slug:a.slug,name:a.name,meta:a.meta,id:a.id});
  save('yoru6-'+k,k==='history'?arr.slice(0,50):arr);
}
function paint(el,a){el.style.backgroundImage=art(a)?'url('+JSON.stringify(art(a))+')':'';}
function restoreLegacy(a){
  if(!a.meta)return;
  const id=a.meta.id,done=read('yoru6-migrated',{});
  if(done[id])return;
  const favs=read('yoru-favs',[]),old=read('yoru-progress-v2',{});
  if(Array.isArray(favs)&&favs.includes(id)&&!saved('collection').some(x=>x.slug===a.slug))storeRow('collection',a);
  if(old[id]&&!read('seen-'+a.slug,0))save('seen-'+a.slug,old[id]);
  done[id]=true;save('yoru6-migrated',done);
}
function refreshCard(a){
  restoreLegacy(a);
  if(a.el){paint(a.el.firstChild,a);const last=read('last-'+a.slug,{});a.el.lastChild.textContent=(last.path?'▶ Ép. '+(last.i+1)+' · ':'')+label(a);}
  if(selected===a&&view==='detail'){describe();storeRow('history',a);if(saved('collection').some(x=>x.slug===a.slug))storeRow('collection',a);}
}
function render(items){
  items.forEach(a=>{
    const el=btn('cards','',()=>openDetail(a,el));el.className='card';a.el=el;
    const pic=document.createElement('div');pic.className='pic';el.appendChild(pic);el.appendChild(document.createElement('span'));refreshCard(a);
  });
}
async function load(append){
  const ticket=++sequence,term=$('input').value.trim(),next=append?page+1:1;
  $('retry').hidden=true;$('more').hidden=true;
  if(!append){rows=[];page=0;$('cards').textContent='';}
  $('status').textContent='Chargement…';
  try{
    let result=tab==='catalog'?parseList(await request({op:'list',search:term,page:next})):saved(tab);
    if(ticket!==sequence)return;
    const known=new Set(rows.map(a=>a.slug));
    const added=result.filter(a=>!known.has(a.slug));
    rows=rows.concat(added);page=next;render(added);
    $('status').textContent=rows.length?rows.length+' titres · Anime-Sama':'Aucun titre trouvé.';
    $('more').hidden=tab!=='catalog'||!added.length;
    if(append&&view==='home')focusOn(added.length?added[0].el:rows.length?rows[rows.length-1].el:$('search'));
    enrich(added,false);
  }catch(e){if(ticket===sequence){$('status').textContent=e.message;$('retry').hidden=false;if(append&&view==='home')focusOn($('retry'));}}
}
function endSearch(){
  $('search').textContent='⌕　'+($('input').value.trim()||'Rechercher un anime');
  $('input').hidden=true;$('search').hidden=false;focusOn($('search'));
}
function choose(k){
  clearTimeout(searchTimer);tab=k;
  ['catalog','collection','history'].forEach(id=>$(id).setAttribute('aria-pressed',String(id===k)));
  $('heading').textContent=$(k).textContent;
  $('input').value='';$('clear').hidden=true;$('input').hidden=true;$('search').hidden=false;$('search').textContent='⌕　Rechercher un anime';
  load(false);
}
['catalog','collection','history'].forEach(k=>$(k).onclick=()=>choose(k));
$('site').onclick=()=>external(SITE+'/catalogue/');
$('search').onclick=()=>{
  if(tab!=='catalog')choose('catalog');
  $('search').hidden=true;$('input').hidden=false;$('input').focus();
};
$('input').oninput=()=>{
  clearTimeout(searchTimer);++sequence;$('clear').hidden=!$('input').value;
  $('more').hidden=true;$('retry').hidden=true;
  searchTimer=setTimeout(()=>load(false),300);
};
$('input').onblur=()=>{if(!$('input').hidden){$('input').hidden=true;$('search').hidden=false;$('search').textContent='⌕　'+($('input').value.trim()||'Rechercher un anime');}};
$('clear').onclick=()=>{choose('catalog');focusOn($('search'));};
$('more').onclick=()=>load(true);$('retry').onclick=()=>load(page>0);
function controls(){
  const fav=saved('collection').some(x=>x.slug===selected.slug);
  $('favorite').textContent=fav?'✓ Ma collection':'♡ Ajouter à ma collection';
  const n=read('seen-'+selected.slug,0);
  $('count').textContent=n+' épisode'+(n>1?'s':'')+' vu'+(n>1?'s':'');$('minus').disabled=!n;
}
function describe(){
  const m=selected.meta||{};paint($('poster'),selected);$('title').textContent=label(selected);
  $('meta').textContent=[m.seasonYear,(m.genres||[]).join(' · ')].filter(Boolean).join(' · ');
  const desc=(m.description||'').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').trim();
  $('desc').textContent=expanded||desc.length<=300?desc:desc.slice(0,300).replace(/\s+\S*$/,'')+'…';
  $('expand').hidden=desc.length<=300;$('expand').textContent=expanded?'Réduire':'Lire la suite';
  $('expand').setAttribute('aria-expanded',String(expanded));controls();
}
$('expand').onclick=()=>{expanded=!expanded;describe();focusOn($('expand'));};
$('favorite').onclick=()=>{storeRow('collection',selected,saved('collection').some(a=>a.slug===selected.slug));controls();};
function count(delta){save('seen-'+selected.slug,Math.max(0,read('seen-'+selected.slug,0)+delta));controls();if($('minus').disabled&&document.activeElement===$('minus'))focusOn($('plus'));}
$('minus').onclick=()=>count(-1);$('plus').onclick=()=>count(1);
$('external').onclick=()=>external(SITE+path(selected));
function clearSections(){['seasons','langs','episodes','hosts'].forEach(k=>$(k).textContent='');}
async function openDetail(a,el){
  const id=++detailId;origin=el;selected=a;expanded=false;season=batch=show=null;
  screen('detail');clearSections();describe();$('detail').scrollTop=0;focusOn($('watch'));
  $('info').textContent='Chargement des saisons…';storeRow('history',a);
  try{
    const html=await request({op:'page',path:path(a)});if(id!==detailId)return;
    show=parseShow(html,a.slug);
    if(show.id&&(!a.meta||a.meta.id!==show.id)){a.id=show.id;a.meta=null;describe();enrich([a],true);}
    if(!show.seasons.length)throw Error('Aucune saison reconnue. Ouvre la fiche sur Anime-Sama.');
    const last=read('last-'+a.slug,{});
    selectSeason(show.seasons.find(s=>s.path===last.path)||show.seasons[0]);
  }catch(e){if(id===detailId)$('info').textContent=e.message;}
}
$('watch').onclick=()=>focusOn($('hosts').firstChild||$('episodes').querySelector('button:not(:disabled)')||$('seasons').firstChild||$('external'));
$('back').onclick=()=>{
  ++detailId;++seasonId;selected=null;screen('home');
  if(tab!=='catalog'){load(false);focusOn($(tab));}else{rows.forEach(refreshCard);focusOn(origin&&origin.isConnected?origin:$('catalog'));}
};
function seasonButtons(){
  $('seasons').textContent='';
  show.seasons.forEach(s=>btn('seasons',s.label+' · '+s.lang.toUpperCase(),()=>selectSeason(s,true),s.path===season.path));
}
async function selectSeason(s,manual){
  const id=++seasonId;season=s;batch=null;clearSections();seasonButtons();
  if(manual)focusOn($('seasons').querySelector('[aria-pressed=true]')||$('seasons').firstChild);
  $('info').textContent='Chargement des épisodes…';
  try{
    const html=await request({op:'page',path:s.path});if(id!==seasonId)return;
    batch=parseSeason(html);
    batch.langs.forEach(lang=>btn('langs',lang.toUpperCase(),()=>selectSeason({label:s.label,lang,path:s.path.replace(/[^/]+\/$/,lang+'/')},true),lang===s.lang));
    if(!batch.episodes.some(x=>x.length))throw Error('Aucun lecteur reconnu pour cette saison.');
    $('info').textContent='Épisodes · '+s.lang.toUpperCase();
    const last=read('last-'+selected.slug,{});
    batch.episodes.forEach((list,i)=>{
      const b=btn('episodes',(last.path===s.path&&last.i===i?'▶ ':'')+'Ép. '+(i+1),()=>play(i,0));b.disabled=!list.length;
    });
    if(last.path===s.path&&batch.episodes[last.i]&&batch.episodes[last.i].length){
      btn('hosts','Reprendre · Ép. '+(last.i+1),()=>play(last.i,0));
    }
  }catch(e){if(id===seasonId){$('info').textContent=e.message;btn('hosts','Ouvrir la saison ↗',()=>external(SITE+s.path));btn('hosts','Réessayer',()=>selectSeason(s,true));}}
}
function positionKey(){return 'resume-'+season.path+episode;}
function remember(){
  if(view==='player'&&video.currentTime>3&&!video.ended)save(positionKey(),Math.floor(video.currentTime));
}
function stop(){++playback;clearTimeout(hideTimer);video.pause();video.removeAttribute('src');video.load();target='';}
function leave(){
  remember();stop();screen('detail');controls();focusOn($('episodes').children[episode]||$('watch'));
}
function reveal(){
  $('controls').hidden=false;clearTimeout(hideTimer);
  if(!video.paused&&!video.ended&&!$('error').textContent)hideTimer=setTimeout(()=>$('controls').hidden=true,4000);
}
function failure(msg){
  $('error').textContent=msg;$('browser').hidden=false;reveal();focusOn($('other').disabled?$('browser'):$('other'));
}
async function play(i,h){
  if(view==='player')remember();stop();$('toggle').textContent='Lecture';const id=playback;episode=i;host=h;
  const list=batch.episodes[i],item=list[h];
  screen('player');$('now').textContent=label(selected)+' · '+season.label+' · Ép. '+(i+1)+' · '+item.host;
  $('error').textContent='Chargement…';$('next').disabled=!(batch.episodes[i+1]||[]).length;
  $('other').disabled=list.length<2;$('browser').hidden=true;$('bar').value=0;$('time').textContent='';reveal();focusOn($('toggle'));
  try{
    const url=item.url||safe(JSON.parse(await request({op:'link',path:season.path,id:item.id,token:batch.token})).u);
    if(id!==playback)return;
    if(!url)throw Error('Lien indisponible.');
    target=url;
    if(/\/(embed(?:-|\/)|player\/)|\.html?(?:[?#]|$)/i.test(url)){
      failure('Ce lecteur a sa propre page. Essaie un autre lecteur ou ouvre-le dans le navigateur.');return;
    }
    video.src=url;
    const p=video.play();if(p)await p;
  }catch(e){if(id===playback)failure('Lecture impossible. Essaie un autre lecteur ou le navigateur.');}
}
video.onloadedmetadata=()=>{
  const t=read(positionKey(),0);
  if(t>0&&t<video.duration-5)video.currentTime=t;
};
video.onplaying=()=>{$('error').textContent='';$('toggle').textContent='Pause';save('last-'+selected.slug,{path:season.path,i:episode});storeRow('history',selected);reveal();};
video.onpause=()=>{$('toggle').textContent='Lecture';remember();reveal();};
video.onerror=()=>{if(view==='player'&&video.getAttribute('src'))failure('Vidéo incompatible ou indisponible.');};
function clock(n){return Math.floor(n/60)+':'+('0'+Math.floor(n%60)).slice(-2);}
let lastTime=0;
video.ontimeupdate=()=>{
  if(!Number.isFinite(video.duration)||!video.duration)return;
  $('time').textContent=clock(video.currentTime)+' / '+clock(video.duration);
  $('bar').value=video.currentTime/video.duration;
  if(Date.now()-lastTime>5000){remember();lastTime=Date.now();}
};
video.onended=()=>{
  save(positionKey(),0);save('seen-'+selected.slug,Math.max(episode+1,read('seen-'+selected.slug,0)));
  reveal();focusOn($('next').disabled?$('exit'):$('next'));
};
function seek(delta){if(Number.isFinite(video.duration))video.currentTime=Math.min(video.duration,Math.max(0,video.currentTime+delta));reveal();}
$('toggle').onclick=()=>{if(!video.getAttribute('src'))return;if(video.paused){const p=video.play();if(p)p.catch(()=>failure('Lecture impossible.'));}else video.pause();};
$('exit').onclick=leave;$('next').onclick=()=>play(episode+1,0);
$('other').onclick=()=>play(episode,(host+1)%batch.episodes[episode].length);
$('rewind').onclick=()=>seek(-10);$('forward').onclick=()=>seek(10);
$('browser').onclick=()=>external(target||SITE+season.path);
window.addEventListener('pagehide',remember);
function move(key){
  const root=$(view);
  const candidates=Array.from(root.querySelectorAll("button,input")).filter(el=>el.offsetParent!==null&&!el.disabled);
  const active=document.activeElement;if(candidates.indexOf(active)<0){focusOn(candidates[0]);return;}
  const a=active.getBoundingClientRect(),ax=(a.left+a.right)/2,ay=(a.top+a.bottom)/2,horizontal=key==="ArrowLeft"||key==="ArrowRight",sign=key==="ArrowLeft"||key==="ArrowUp"?-1:1;
  let best=null,score=Infinity;candidates.forEach(el=>{if(el===active)return;const b=el.getBoundingClientRect(),dx=(b.left+b.right)/2-ax,dy=(b.top+b.bottom)/2-ay,primary=(horizontal?dx:dy)*sign,secondary=Math.abs(horizontal?dy:dx);
    if(primary<=5)return;const overlaps=horizontal?b.bottom>a.top&&b.top<a.bottom:b.right>a.left&&b.left<a.right;
    const rank=primary+secondary*(overlaps ? .35 : 2.8)+(overlaps?0:120);if(rank<score){best=el;score=rank;}
  });focusOn(best);
}
document.addEventListener('keydown',e=>{
  const k=({37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',40:'ArrowDown',13:'Enter',10009:'Escape',65376:'Done',65385:'Escape'})[e.keyCode]||e.key;
  const back=k==='Escape'||k==='Backspace';
  const arrow=/^Arrow/.test(k);
  if(document.activeElement===$('input')){
    if(['Enter','Done','Escape','ArrowDown','ArrowUp'].includes(k)){
      e.preventDefault();e.stopPropagation();endSearch();
      if(arrow)move(k);
    }
    return;
  }
  if(view==='player'){
    const hidden=$('controls').hidden;
    const media={415:()=>{if(video.paused)$('toggle').click();},19:()=>video.pause(),413:leave,10252:()=>$('toggle').click(),412:()=>seek(-10),417:()=>seek(10)};
    if(media[e.keyCode]){e.preventDefault();media[e.keyCode]();return;}
    reveal();
    if(hidden&&!back){e.preventDefault();focusOn($('toggle'));if(k==='ArrowLeft'||k==='ArrowRight')seek(k==='ArrowLeft'?-10:10);return;}
  }
  if(back){if(view==='home'&&tab==='catalog'&&!$('input').value)return;
    e.preventDefault();e.stopPropagation();
    if(view==='player')leave();else if(view==='detail')$('back').click();else{choose('catalog');focusOn($('catalog'));}return;
  }
  if(arrow){e.preventDefault();move(k);}
  if(k==='Enter'){e.preventDefault();if(!e.repeat&&document.activeElement.tagName==='BUTTON')document.activeElement.click();}
});
choose('catalog');focusOn($('catalog'));
