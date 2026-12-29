/* Yoru 0.5.0 — browser-native, no account required */
const API_URL = "https://graphql.anilist.co";
const FIELDS = `id title { romaji english } description(asHtml: false)
  genres seasonYear format status averageScore episodes
  coverImage { large extraLarge } bannerImage siteUrl`;
const CATALOG = `query ($page:Int,$search:String,$sort:[MediaSort],$format:MediaFormat,$genre:String) {
  Page(page:$page, perPage:15) {
    pageInfo { hasNextPage }
    media(type:ANIME,isAdult:false,search:$search,sort:$sort,format:$format,genre:$genre) { ${FIELDS} }
  }
}`;
const DETAIL = `query ($id:Int) { Media(id:$id,type:ANIME,isAdult:false) {
  ${FIELDS}
  relations { edges { relationType node { ${FIELDS} type isAdult } } }
  externalLinks { site url type }
  streamingEpisodes { title url site }
} }`;
const BY_IDS = `query ($ids:[Int]) { Page(page:1, perPage:25) {
  media(id_in:$ids,type:ANIME,isAdult:false) { ${FIELDS} }
} }`;
const $ = s => document.querySelector(s);
const sorts = [["TRENDING_DESC","tendances"],["POPULARITY_DESC","popularité"],["SCORE_DESC","mieux notés"],["START_DATE_DESC","récents"]];
const formats = [[null,"tous"],["TV","séries"],["MOVIE","films"],["OVA","OVA"],["ONA","ONA"],["SPECIAL","spéciaux"]];
const genres = [[null,"tous"],["Action","action"],["Adventure","aventure"],["Comedy","comédie"],["Drama","drame"],["Fantasy","fantasy"],["Mystery","mystère"],["Romance","romance"],["Sci-Fi","science-fiction"],["Slice of Life","tranche de vie"],["Sports","sport"],["Thriller","thriller"]];
const formatNames = {TV:"Série TV",TV_SHORT:"Série courte",MOVIE:"Film",OVA:"OVA",ONA:"ONA",SPECIAL:"Spécial",MUSIC:"Musique"};
const statusNames = {FINISHED:"Terminé",RELEASING:"En cours",NOT_YET_RELEASED:"À venir",CANCELLED:"Annulé",HIATUS:"En pause"};
const relationNames = {PREQUEL:"Avant",SEQUEL:"Suite",SIDE_STORY:"Histoire annexe",PARENT:"Série principale",ALTERNATIVE:"Alternative",SPIN_OFF:"Spin-off",SUMMARY:"Résumé",COMPILATION:"Compilation",OTHER:"Associé"};
let current="home", list=[], page=1, hasMore=false, busy=false, sequence=0, detailSequence=0, selected=null, stack=[], origin=null, sort=0, format=0, genre=0, query="", toastTimer;
function read(key,fallback){try{const v=JSON.parse(localStorage.getItem(key)||"null");return v===null?fallback:v;}catch(e){return fallback;}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch(e){toast("Stockage local indisponible.");return false;}}
function ids(){const v=read("yoru-favs",[]);return Array.isArray(v)?v.filter(x=>Number.isInteger(x)&&x>0):[];}
function saved(){const v=read("yoru-saved-v2",{});return v&&typeof v==="object"&&!Array.isArray(v)?v:{};}
function historyIds(){const v=read("yoru-history-v2",[]);return Array.isArray(v)?v.filter(x=>Number.isInteger(x)&&x>0):[];}
function progress(){const v=read("yoru-progress-v2",{});return v&&typeof v==="object"?v:{};}
function title(a){return (a.title&&(a.title.english||a.title.romaji))||"Anime sans titre";}
function clean(s){return String(s||"").replace(/<br\s*\/?\s*>/gi," ").replace(/<[^>]*>/g," ").replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g,c=>({"&amp;":"&","&lt;":"<","&gt;":">","&quot;":"\"","&#39;":"'","&nbsp;":" "}[c])).replace(/\s+/g," ").trim();}
function https(s){try{const u=new URL(s);return u.protocol==="https:"?u.href:null;}catch(e){return null;}}
function poster(a){return https(a.coverImage&&(a.coverImage.extraLarge||a.coverImage.large));}
function paint(el,a){const img=poster(a);el.style.backgroundImage=img?"linear-gradient(0deg,rgba(8,8,15,.75),rgba(8,8,15,.06) 70%),url("+JSON.stringify(img)+")":"linear-gradient(145deg,#31214a,#642744)";}
function snapshot(a){return {id:a.id,title:a.title,description:a.description,genres:a.genres,seasonYear:a.seasonYear,format:a.format,status:a.status,averageScore:a.averageScore,episodes:a.episodes,coverImage:a.coverImage,bannerImage:a.bannerImage,siteUrl:a.siteUrl};}
function remember(a){const map=saved();map[a.id]=snapshot(a);const keep=Array.from(new Set(ids().concat(historyIds(),a.id))).slice(0,200);const next={};keep.forEach(id=>{if(map[id])next[id]=map[id];});write("yoru-saved-v2",next);}
function toast(s){const t=$("#toast");t.textContent=s;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2600);}
function status(s){$("#catalogStatus").textContent=s;}
function button(label,fn,klass){const b=document.createElement("button");b.type="button";b.className=klass||"secondary";b.textContent=label;b.onclick=fn;return b;}
async function api(query,variables){
  let timer;const controller=typeof AbortController==="function"?new AbortController():null;
  try {
    const opts={method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({query,variables})};
    if(controller){opts.signal=controller.signal;timer=setTimeout(()=>controller.abort(),15000);}
    const r=await fetch(API_URL,opts);
    if(r.status===429)throw Error("AniList est temporairement limité. Réessaie plus tard.");
    if(!r.ok)throw Error("AniList : erreur "+r.status);
    const j=await r.json();if(j.errors&&j.errors.length)throw Error(j.errors[0].message||"Erreur AniList");
    if(!j.data)throw Error("Réponse vide");return j.data;
  }finally{clearTimeout(timer);}
}
function render(items,selector){
  const grid=$(selector);grid.textContent="";
  if(!items.length){const empty=document.createElement("p");empty.className="catalog-empty";empty.textContent=selector==="#recent"?"Aucune fiche consultée pour le moment.":"Aucun anime à afficher.";grid.appendChild(empty);return;}
  items.forEach(a=>{
    const b=button("",()=>openDetail(a,false),"card");b.dataset.animeId=a.id;
    const pic=document.createElement("div");pic.className="poster";paint(pic,a);
    const info=document.createElement("div");info.className="card-info";
    const name=document.createElement("strong");name.textContent=title(a);
    const meta=document.createElement("small");meta.textContent=[a.seasonYear,formatNames[a.format],a.averageScore?"★ "+a.averageScore:null].filter(Boolean).join(" · ");
    const n=Number(progress()[a.id])||0;
    if(n>0){const flag=document.createElement("span");flag.className="watched-badge";flag.textContent=n+(a.episodes?"/"+a.episodes:"")+" vus";pic.appendChild(flag);}
    info.appendChild(name);info.appendChild(meta);b.appendChild(pic);b.appendChild(info);grid.appendChild(b);
  });
}
function refreshRecent(){const map=saved();render(historyIds().map(id=>map[id]).filter(Boolean).slice(0,5),"#recent");}
function localRender(){const map=saved();const keys=current==="collection"?ids():historyIds();render(keys.map(id=>map[id]).filter(Boolean),"#catalog");return keys.filter(id=>!map[id]);}
async function loadLocal(){
  const token=++sequence;busy=false;const missing=localRender();
  status(current==="collection"?"Tes favoris enregistrés sur cet appareil.":"Fiches consultées récemment.");
  if(!missing.length)return;
  status("Récupération de tes anciens favoris…");
  try{for(let i=0;i<missing.length;i+=25){
    const data=await api(BY_IDS,{ids:missing.slice(i,i+25)});
    if(token!==sequence)return;
    (data.Page.media||[]).forEach(remember);
  }if(token===sequence){localRender();status("Enregistrés sur cet appareil.");}}
  catch(e){if(token===sequence)status("Favoris enregistrés ; certaines fiches restent indisponibles.");}
}
function setBusy(v){busy=v;$("#searchBtn").disabled=v;$("#more").disabled=v;}
function controls(){const show=current==="home"||current==="explore";$("#catalogTools").classList.toggle("hidden",!show);$("#filters").classList.toggle("hidden",current!=="explore");$("#more").classList.toggle("hidden",!show||!hasMore);}
function updateFilters(){$("#sortBtn").textContent="Tri : "+sorts[sort][1];$("#formatBtn").textContent="Format : "+formats[format][1];$("#genreBtn").textContent="Genre : "+genres[genre][1];}
async function loadCatalog(append){
  if(append&&(!hasMore||busy))return;
  const token=++sequence;const next=append?page+1:1;const isHome=current==="home";
  const oldLength=append?list.length:0;
  if(!append){list=[];hasMore=false;render([],"#catalog");}
  setBusy(true);controls();status(append?"Chargement de la page suivante…":"Chargement du catalogue AniList…");
  const search=isHome?"":query;
  try{
    const d=await api(CATALOG,{page:next,search:search||null,sort:[search&&sort===0?"SEARCH_MATCH":isHome?"TRENDING_DESC":sorts[sort][0]],format:isHome?null:formats[format][0],genre:isHome?null:genres[genre][0]});
    if(token!==sequence)return;
    const got=d.Page.media||[];
    const seen=new Set(list.map(a=>a.id));got.forEach(a=>{if(!seen.has(a.id)){list.push(a);seen.add(a.id);}});
    page=next;hasMore=!!(d.Page.pageInfo&&d.Page.pageInfo.hasNextPage);
    render(list,"#catalog");status(list.length+" anime"+(list.length===1?"":"s")+(search?" · « "+search+" »":"")+" · AniList");
    if(append){const nextCard=$("#catalog").children[oldLength];if(nextCard)focus(nextCard);}
  }catch(e){if(token!==sequence)return;status("Impossible de charger : "+e.message+" — réessaie.");}
  finally{if(token===sequence){setBusy(false);controls();}}
}
function view(v){current=v;query=v==="home"?"":query;$("#searchInput").value=query;$("#hero").classList.toggle("hidden",v!=="home");$("#continue").classList.toggle("hidden",v!=="home");
  document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.view===v));
  $("#sectionTitle").textContent={home:"À découvrir",explore:"Explorer",collection:"Ma collection",history:"Historique"}[v];
  hasMore=false;controls();updateFilters();if(v==="collection"||v==="history"){setBusy(false);loadLocal();}else loadCatalog(false);
  if(v==="home")refreshRecent();$("#main").scrollTop=0;
}
function search(){query=$("#searchInput").value.trim();if(current!=="explore"){view("explore");}else loadCatalog(false);}
function setProgress(delta){if(!selected)return;const p=progress();const max=Number(selected.episodes)||9999;const n=Math.max(0,Math.min(max,(Number(p[selected.id])||0)+delta));p[selected.id]=n;if(write("yoru-progress-v2",p)){remember(selected);updateDetailControls();}}
function updateDetailControls(){
  const a=selected;if(!a)return;
  const n=Number(progress()[a.id])||0;$("#progressText").textContent=n+(a.episodes?" / "+a.episodes:"")+" épisodes vus";
  $("#minus").disabled=n<=0;$("#plus").disabled=!!a.episodes&&n>=a.episodes;
  $("#favorite").textContent=ids().includes(a.id)?"✓ Dans ma collection":"♡ Ajouter à ma collection";
}
function showExternal(url){const safe=https(url);if(!safe)return;
  try{
    if(window.tizen&&tizen.application&&typeof tizen.ApplicationControl==="function"){
      const control=new tizen.ApplicationControl("http://tizen.org/appcontrol/operation/view",safe);
      tizen.application.launchAppControl(control,null,()=>{},()=>{try{window.open(safe,"_blank");}catch(e){toast("Lien non pris en charge par la télévision.");}});
    }else window.open(safe,"_blank","noopener,noreferrer");
  }catch(e){toast("Impossible d’ouvrir le lien sur cet appareil.");}
}
// Anime-Sama publishes catalogue and season pages; a title-to-slug guess is
// editable and never treated as a verified match or an available stream.
const SOURCE_DEFAULT="https://anime-sama.to";
let watchOrigin=null, watchAnime=null, watchSeason=1, watchLanguage="vostfr", watchURL=null;
function sourceOrigin(value){
  try{const u=new URL(String(value).trim());return u.protocol==="https:"&&!u.username&&!u.password&&u.pathname==="/"&&!u.search&&!u.hash?u.origin:null;}catch(e){return null;}
}
function titleSlug(value){
  return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
}
function sourcePage(domain,slug,season,language){
  const base=sourceOrigin(domain);if(!base)return null;
  if(slug===null)return base+"/catalogue/";
  const id=String(slug||"").trim().toLowerCase();
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))return null;
  if(season==null)return base+"/catalogue/"+id+"/";
  if(!Number.isInteger(season)||season<1||season>100||!["vostfr","vf"].includes(language))return null;
  return base+"/catalogue/"+id+"/saison"+season+"/"+language+"/";
}
function watchPrefs(){const p=read("yoru-source-prefs",{});return p&&typeof p==="object"&&!Array.isArray(p)?p:{};}
function renderWatchOptions(){
  $("#seasonLabel").textContent="Saison "+watchSeason;
  $("#seasonMinus").disabled=watchSeason<=1;$("#seasonPlus").disabled=watchSeason>=100;
  $("#languageBtn").textContent=watchLanguage.toUpperCase();
}
function openWatch(a){
  watchOrigin=document.activeElement;watchAnime=a||null;watchURL=null;
  const p=watchPrefs(),savedTitle=a&&p[a.id]||{};
  $("#sourceDomain").value=sourceOrigin(read("yoru-source-domain",SOURCE_DEFAULT))||SOURCE_DEFAULT;
  const aliases=a?Array.from(new Set([titleSlug(a.title&&a.title.romaji),titleSlug(a.title&&a.title.english)].filter(Boolean))):[];
  $("#sourceSlug").value=savedTitle.slug||aliases[0]||"";
  watchSeason=Number.isInteger(savedTitle.season)&&savedTitle.season>=1&&savedTitle.season<=100?savedTitle.season:1;
  watchLanguage=savedTitle.language==="vf"?"vf":"vostfr";
  $("#watchTitle").textContent=a?title(a):"Anime-Sama";
  $("#watchStatus").textContent=a?"Vérifie le titre et choisis une page à ouvrir.":"Accède directement au catalogue du site.";
  $("#watchAnime").classList.toggle("hidden",!a);
  const aliasBox=$("#sourceAliases");aliasBox.textContent="";
  aliases.forEach(slug=>aliasBox.appendChild(button(slug,()=>{$("#sourceSlug").value=slug;})));
  renderWatchOptions();
  $("#watchSettings").classList.remove("hidden");$("#watchWeb").classList.add("hidden");
  $("#watchPanel").classList.remove("hidden");focus(a?$("#openAnime"):$("#openCatalog"));
}
function stopWatchFrame(){ $("#sourceFrame").src="about:blank";watchURL=null; }
function watchOptions(){stopWatchFrame();$("#watchWeb").classList.add("hidden");$("#watchSettings").classList.remove("hidden");focus(watchAnime?$("#openAnime"):$("#openCatalog"));}
function closeWatch(){stopWatchFrame();$("#watchPanel").classList.add("hidden");$("#watchWeb").classList.add("hidden");focus(watchOrigin);watchOrigin=null;}
function launchWatch(kind){
  const domain=sourceOrigin($("#sourceDomain").value);
  const slug=kind==="catalog"?null:$("#sourceSlug").value.trim().toLowerCase();
  const url=sourcePage(domain,slug,kind==="season"?watchSeason:null,watchLanguage);
  if(!url){$("#watchStatus").textContent="Adresse HTTPS ou identifiant invalide. Corrige les champs puis réessaie.";return;}
  write("yoru-source-domain",domain);
  if(watchAnime&&slug){const p=watchPrefs();p[watchAnime.id]={slug,season:watchSeason,language:watchLanguage};write("yoru-source-prefs",p);}
  watchURL=url;$("#watchSettings").classList.add("hidden");$("#watchWeb").classList.remove("hidden");
  $("#sourceFrame").src=url;focus($("#webExternal"));
}
function openWatchExternal(){
  if(!watchURL)return;
  const url=watchURL;
  // TizenBrew launches app modules in a browser context. A top-level page
  // avoids third-party iframe restrictions; a failed popup uses this window.
  if(window.tizen&&window.tizen.application&&typeof window.tizen.ApplicationControl==="function"){
    try{const control=new window.tizen.ApplicationControl("http://tizen.org/appcontrol/operation/view",url);
      window.tizen.application.launchAppControl(control,null,()=>{},()=>window.location.assign(url));return;}catch(e){}
  }
  window.location.assign(url);
}
function links(a){
  const sources=$("#sources");sources.textContent="";const seen=new Set();
  const link=(label,url)=>{const safe=https(url);if(!safe||seen.has(safe))return;seen.add(safe);sources.appendChild(button(label+" ↗",()=>showExternal(safe)));};
  (a.externalLinks||[]).forEach(x=>{if(x.type==="STREAMING")link(x.site,x.url);});
  const eps=(a.streamingEpisodes||[]).filter(x=>https(x.url));eps.slice(0,40).forEach(x=>link((x.site||"Diffusion")+" · "+(x.title||"Épisode"),x.url));
  if(!seen.size){const p=document.createElement("p");p.className="muted";p.textContent="Aucune diffusion légale répertoriée par AniList pour ce titre.";sources.appendChild(p);}
  if(a.siteUrl)link("Fiche AniList",a.siteUrl);
  const rels=$("#relations");rels.textContent="";
  (a.relations&&a.relations.edges||[]).filter(e=>e.node&&e.node.type==="ANIME"&&!e.node.isAdult&&e.node.id!==a.id).sort((x,y)=>(x.node.seasonYear||9999)-(y.node.seasonYear||9999)).forEach(e=>{
    const b=button((relationNames[e.relationType]||"Associé")+" · "+title(e.node),()=>openDetail(e.node,true));rels.appendChild(b);
  });$("#relationsPanel").classList.toggle("hidden",!rels.children.length);
}
function displayDetail(a){selected=a;paint($("#detailArt"),a);$("#detailArt").textContent="";
  $("#detailTitle").textContent=title(a);$("#detailMeta").textContent=[a.seasonYear,formatNames[a.format],statusNames[a.status],a.episodes?a.episodes+" épisodes":null,a.averageScore?"★ "+a.averageScore+"/100":null].filter(Boolean).join(" · ");
  $("#detailDesc").textContent=clean(a.description)||"Aucun synopsis disponible.";
  $("#detailGenres").textContent=(a.genres||[]).join(" · ");updateDetailControls();links(a);$("#detailCopy").scrollTop=0;
}
async function openDetail(a,nested){
  if(!nested){origin=document.activeElement;stack=[];}else if(selected){stack.push(selected);}
  const token=++detailSequence;const h=historyIds().filter(id=>id!==a.id);write("yoru-history-v2",[a.id].concat(h).slice(0,50));remember(a);
  $("#detail").classList.remove("hidden");$("#shell").setAttribute("aria-hidden","true");displayDetail(a);focus($("#back"));$("#detailStatus").textContent="Chargement de la fiche complète…";
  try{const d=await api(DETAIL,{id:a.id});if(token!==detailSequence)return;if(d.Media){selected=d.Media;remember(selected);displayDetail(selected);}$("#detailStatus").textContent="";}
  catch(e){if(token===detailSequence)$("#detailStatus").textContent="Détails complémentaires indisponibles. Réouvre la fiche pour réessayer.";}
}
function close(){++detailSequence;if(stack.length){displayDetail(stack.pop());$("#detailStatus").textContent="";focus($("#back"));return;}
  $("#detail").classList.add("hidden");$("#shell").removeAttribute("aria-hidden");selected=null;
  const id=origin&&origin.dataset.animeId,container=origin&&origin.closest("#recent")?"#recent":"#catalog";
  if(current==="collection"||current==="history")localRender();else render(list,"#catalog");if(current==="home")refreshRecent();
  const replacement=id?$(container+" [data-anime-id='"+id+"']"):null;focus(replacement||(origin&&document.contains(origin)?origin:$("#nav .active")));origin=null;
}
function focus(el){if(!el)return;el.focus();if(el.scrollIntoView){try{el.scrollIntoView({block:"nearest",inline:"nearest"});}catch(e){el.scrollIntoView(false);}}}
function move(key){
  const watch=!$("#watchPanel").classList.contains("hidden"),modal=!$("#detail").classList.contains("hidden"),root=watch?$("#watchPanel"):modal?$("#detail"):$("#shell");
  const candidates=Array.from(root.querySelectorAll("button,input")).filter(el=>el.offsetParent!==null&&!el.disabled);
  const active=document.activeElement;if(candidates.indexOf(active)<0){focus(candidates[0]);return;}
  const a=active.getBoundingClientRect(),ax=(a.left+a.right)/2,ay=(a.top+a.bottom)/2,horizontal=key==="ArrowLeft"||key==="ArrowRight",sign=key==="ArrowLeft"||key==="ArrowUp"?-1:1;
  let best=null,score=Infinity;candidates.forEach(el=>{if(el===active)return;const b=el.getBoundingClientRect(),dx=(b.left+b.right)/2-ax,dy=(b.top+b.bottom)/2-ay,primary=(horizontal?dx:dy)*sign,secondary=Math.abs(horizontal?dy:dx);
    if(primary<=5)return;const overlaps=horizontal?b.bottom>a.top&&b.top<a.bottom:b.right>a.left&&b.left<a.right;
    const rank=primary+secondary*(overlaps ? .35 : 2.8)+(overlaps?0:120);if(rank<score){best=el;score=rank;}
  });focus(best);
}
$("#nav").onclick=e=>{const b=e.target.closest("[data-view]");if(b)view(b.dataset.view);};
$("#exploreBtn").onclick=()=>{view("explore");focus($("#searchInput"));};$("#heroList").onclick=()=>{view("collection");focus($("#nav .active"));};
$("#searchBtn").onclick=search;$("#more").onclick=()=>loadCatalog(true);
$("#sortBtn").onclick=()=>{sort=(sort+1)%sorts.length;updateFilters();loadCatalog(false);};
$("#formatBtn").onclick=()=>{format=(format+1)%formats.length;updateFilters();loadCatalog(false);};
$("#genreBtn").onclick=()=>{genre=(genre+1)%genres.length;updateFilters();loadCatalog(false);};
$("#watch").onclick=()=>openWatch(selected);
$("#animeSamaHome").onclick=()=>openWatch(null);
$("#watchBack").onclick=closeWatch;$("#webClose").onclick=closeWatch;$("#webBack").onclick=watchOptions;
$("#openAnime").onclick=()=>launchWatch("anime");$("#openSeason").onclick=()=>launchWatch("season");$("#openCatalog").onclick=()=>launchWatch("catalog");
$("#seasonMinus").onclick=()=>{watchSeason=Math.max(1,watchSeason-1);renderWatchOptions();};
$("#seasonPlus").onclick=()=>{watchSeason=Math.min(100,watchSeason+1);renderWatchOptions();};
$("#languageBtn").onclick=()=>{watchLanguage=watchLanguage==="vf"?"vostfr":"vf";renderWatchOptions();};
$("#webExternal").onclick=openWatchExternal;$("#webFocus").onclick=()=>focus($("#sourceFrame"));
$("#back").onclick=close;$("#minus").onclick=()=>setProgress(-1);$("#plus").onclick=()=>setProgress(1);
$("#favorite").onclick=()=>{if(!selected)return;const f=ids(),add=!f.includes(selected.id);if(write("yoru-favs",add?f.concat(selected.id):f.filter(x=>x!==selected.id))){remember(selected);updateDetailControls();toast(add?"Ajouté à ta collection":"Retiré de ta collection");}};
document.addEventListener("keydown",e=>{
  const modal=!$("#detail").classList.contains("hidden"),active=document.activeElement,input=active&&active.tagName==="INPUT";
  if(e.key==="Escape"||e.keyCode===10009||(e.key==="Backspace"&&!input)){if(!$("#watchPanel").classList.contains("hidden")){e.preventDefault();e.stopPropagation();if(!$("#watchWeb").classList.contains("hidden"))watchOptions();else closeWatch();}else if(modal){e.preventDefault();e.stopPropagation();close();}else if(current!=="home"&&!input){e.preventDefault();view("home");focus($("#nav .active"));}return;}
  if(e.key==="Enter"||e.keyCode===13){if(input){e.preventDefault();if(!$("#watchPanel").classList.contains("hidden")){focus(watchAnime?$("#openAnime"):$("#openCatalog"));return;}search();focus($("#searchBtn").disabled?$("#sortBtn"):$("#searchBtn"));}else if(active&&active.tagName==="BUTTON"){e.preventDefault();active.click();}return;}
  const key=e.key||({37:"ArrowLeft",38:"ArrowUp",39:"ArrowRight",40:"ArrowDown"}[e.keyCode]);if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(key))return;
  if(input&&(key==="ArrowLeft"||key==="ArrowRight"))return;
  e.preventDefault();move(key);
});
view("home");focus($("#nav .active"));
