const API_URL="https://graphql.anilist.co";
const ANIME_QUERY=`
query ($search: String, $sort: [MediaSort]) {
  Page(page: 1, perPage: 12) {
    media(type: ANIME, isAdult: false, search: $search, sort: $sort) {
      id
      title { romaji english }
      description(asHtml: false)
      genres
      seasonYear
      averageScore
      episodes
      coverImage { large extraLarge }
      bannerImage
      siteUrl
    }
  }
}`;
const $=s=>document.querySelector(s);
let current="home",chosen=null,lastFocus=null,focusables=[],animes=[],searchTimer=null,requestNumber=0;
function favs(){try{return JSON.parse(localStorage.getItem("yoru-favs")||"[]")}catch(e){return[]}}
function toast(s){const t=$("#toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}
function refresh(){focusables=[...document.querySelectorAll("button,input")].filter(x=>x.offsetParent!==null&&!x.disabled)}
function cleanDescription(value){const el=document.createElement("div");el.innerHTML=value||"";return (el.textContent||el.innerText||"").replace(/\s+/g," ").trim()}
function titleOf(a){return a.title?.english||a.title?.romaji||"Anime sans titre"}
function setStatus(message){$("#catalogStatus").textContent=message}
function cards(items){
 const grid=$("#catalog");grid.innerHTML="";
 if(!items.length){const empty=document.createElement("p");empty.className="catalog-empty";empty.textContent="Aucun anime à afficher.";grid.appendChild(empty);refresh();return}
 items.forEach(a=>{
  const b=document.createElement("button");b.className="card";b.type="button";
  const poster=document.createElement("div");poster.className="poster";
  const image=a.coverImage?.extraLarge||a.coverImage?.large;
  if(image){poster.style.backgroundImage="linear-gradient(0deg,rgba(8,8,15,.88),rgba(8,8,15,.08) 70%),url("+JSON.stringify(image)+")";poster.style.backgroundSize="cover";poster.style.backgroundPosition="center"}
  const name=document.createElement("b");name.textContent=titleOf(a);poster.appendChild(name);
  const info=document.createElement("div");info.className="card-info";
  const strong=document.createElement("strong");strong.textContent=titleOf(a);
  const small=document.createElement("small");small.textContent=[a.seasonYear||"Année inconnue",(a.genres||[]).slice(0,2).join(" · ")].filter(Boolean).join(" · ");
  info.append(strong,small);b.append(poster,info);b.addEventListener("click",()=>open(a));grid.appendChild(b);
 });
 refresh();
}
async function loadAnime(search=""){
 const request=++requestNumber;
 setStatus(search?"Recherche en cours...":"Chargement des tendances AniList...");
 $("#searchBtn").disabled=true;
 try{
  const response=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query:ANIME_QUERY,variables:{search:search||null,sort:search?["SEARCH_MATCH"]:["TRENDING_DESC"]}})});
  if(response.status===429)throw new Error("Limite temporaire AniList atteinte. Réessaie dans une minute.");
  if(!response.ok)throw new Error("AniList a répondu avec le code "+response.status+".");
  const payload=await response.json();
  if(payload.errors?.length)throw new Error(payload.errors[0].message||"Erreur AniList.");
  if(request!==requestNumber)return;
  animes=payload.data?.Page?.media||[];
  cards(animes);
  setStatus(search?animes.length+" résultat(s) pour « "+search+" ».":"Tendances du moment · Données fournies par AniList");
 }catch(error){
  if(request!==requestNumber)return;
  setStatus("Impossible de charger le catalogue : "+error.message);
  cards([]);
 }finally{if(request===requestNumber){$("#searchBtn").disabled=false;refresh()}}
}
function runSearch(){const value=$("#searchInput").value.trim();loadAnime(value)}
function open(a){
 chosen=a;lastFocus=document.activeElement;
 const image=a.coverImage?.extraLarge||a.coverImage?.large;
 $("#detailArt").textContent="";
 $("#detailArt").style.backgroundImage=image?'linear-gradient(0deg,rgba(8,8,15,.4),rgba(8,8,15,.05)),url("'+image.replace(/"/g,"%22")+'")':"linear-gradient(145deg,#1b3152,#6a2b71)";
 $("#detailArt").style.backgroundSize="cover";$("#detailArt").style.backgroundPosition="center";
 $("#detailTitle").textContent=titleOf(a);
 $("#detailMeta").textContent=[a.seasonYear,a.format,a.episodes?a.episodes+" épisodes":null,a.averageScore?"Score "+a.averageScore+"/100":null,(a.genres||[]).slice(0,3).join(" · ")].filter(Boolean).join(" · ");
 $("#detailDesc").textContent=cleanDescription(a.description)||"Aucun synopsis disponible.";
 updateFav();$("#detail").classList.remove("hidden");$("#back").focus();
}
function updateFav(){$("#favorite").textContent=favs().includes(chosen.id)?"✓　Dans ma collection":"♡　Ajouter à ma collection"}
function close(){$("#detail").classList.add("hidden");if(lastFocus)lastFocus.focus()}
function view(v){
 current=v;document.querySelectorAll(".nav").forEach(b=>b.classList.toggle("active",b.dataset.view===v));
 $("#hero").style.display=v==="home"?"":"none";$("#continue").style.display=v==="home"?"":"none";
 $("#sectionTitle").textContent=v==="collection"?"Ma collection":v==="history"?"Historique":v==="explore"?"Explorer":"À découvrir";
 if(v==="collection"){const list=animes.filter(a=>favs().includes(a.id));cards(list);setStatus("Tes favoris enregistrés sur cet appareil.");}
 else if(v==="history"){cards([]);setStatus("L'historique sera activé avec le lecteur vidéo.");}
 else {if(!animes.length||v==="explore")loadAnime($("#searchInput").value.trim());else cards(animes);}
 refresh();const first=$("#catalog button");if(first)first.focus();
}
$("#nav").onclick=e=>{const b=e.target.closest("[data-view]");if(b)view(b.dataset.view)};
$("#exploreBtn").onclick=()=>view("explore");$("#heroList").onclick=()=>view("collection");$("#back").onclick=close;
$("#searchBtn").onclick=runSearch;
$("#searchInput").addEventListener("keydown",e=>{if(e.key==="Enter"){e.stopPropagation();runSearch()}});
$("#searchInput").addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if($("#searchInput").value.trim().length>=3)runSearch();else if(!$("#searchInput").value.trim())loadAnime()},650)});
$("#favorite").onclick=()=>{if(!chosen)return;let f=favs();f=f.includes(chosen.id)?f.filter(x=>x!==chosen.id):f.concat(chosen.id);localStorage.setItem("yoru-favs",JSON.stringify(f));updateFav();toast("Collection mise à jour");if(current==="collection")view("collection")};
$("#play").onclick=()=>toast("Aucune source vidéo autorisée n'est encore configurée.");
document.addEventListener("keydown",e=>{
 const modal=!$("#detail").classList.contains("hidden");
 if(e.key==="Escape"||e.key==="Backspace"){if(modal){e.preventDefault();close()}return}
 if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Enter"].includes(e.key))return;
 if(document.activeElement===$("#searchInput")&&["ArrowLeft","ArrowRight"].includes(e.key))return;
 e.preventDefault();
 if(modal){if(e.key==="ArrowLeft")$("#back").focus();else if(e.key==="ArrowRight")$("#play").focus();else if(e.key==="Enter")document.activeElement.click();return}
 refresh();let i=focusables.indexOf(document.activeElement);
 if(e.key==="Enter"){document.activeElement.click();return}
 if(i<0){focusables[0]?.focus();return}
 let n=i;if(e.key==="ArrowRight")n=Math.min(i+1,focusables.length-1);if(e.key==="ArrowLeft")n=Math.max(0,i-1);
 if(e.key==="ArrowDown")n=Math.min(i+5,focusables.length-1);if(e.key==="ArrowUp")n=Math.max(0,i-5);
 focusables[n]?.focus();
});
loadAnime();
