const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const base=path.join(__dirname,'..','app','v0.3.1');
const source=fs.readFileSync(path.join(base,'app.js'),'utf8');
const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
function fixture(){
  const map=new Map(),storage={},requests=[],events={};
  class El{
    constructor(tag='DIV'){this.tagName=tag;this.children=[];this.style={};this.dataset={};this.disabled=false;this.value='';this.offsetParent={};this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x),contains:x=>this.classes.has(x),toggle:(x,b)=>{if(b)this.classes.add(x);else this.classes.delete(x);}};}
    set textContent(v){this.text=v;this.children=[];}
    get textContent(){return (this.text||'')+this.children.map(x=>x.textContent).join('');}
    appendChild(x){this.children.push(x);return x;}
    setAttribute(){} removeAttribute(){} focus(){doc.activeElement=this;} scrollIntoView(){} closest(){return null;} click(){if(this.onclick)this.onclick();}
  }
  for(const m of html.matchAll(/id="([^"]+)"/g))map.set('#'+m[1],new El());
  const doc={querySelector:s=>map.get(s)||null,querySelectorAll:()=>[],createElement:s=>new El(s.toUpperCase()),contains:()=>true,addEventListener:(k,f)=>events[k]=f};
  const a=id=>({id,title:{english:'Anime '+id},description:'<b>Synopsis</b>',genres:['Action'],episodes:12,format:'TV',coverImage:{},siteUrl:'https://anilist.co/anime/'+id});
  const context=vm.createContext({document:doc,window:{open:()=>{}},localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v},URL,console,setTimeout:()=>0,clearTimeout:()=>{},fetch:async(u,o)=>{const q=JSON.parse(o.body);requests.push(q);let d=q.variables.id?{Media:{...a(q.variables.id),relations:{edges:[{relationType:'SEQUEL',node:{...a(2),type:'ANIME',isAdult:false}}]},externalLinks:[{site:'Crunchyroll',type:'STREAMING',url:'https://www.crunchyroll.com/'}]}}:{Page:{pageInfo:{hasNextPage:q.variables.page===1},media:q.variables.ids?q.variables.ids.map(a):q.variables.page===2?[a(3)]:[a(1),a(2)]}};return {ok:true,json:async()=>({data:d})};}});
  vm.runInContext(source.replace(/view\("home"\);focus\(\$\("#nav \.active"\)\);\s*$/,''),context);
  return {run:s=>vm.runInContext(s,context),map,requests,storage,a};
}
test('all DOM identifiers used by the script exist',()=>{for(const m of source.matchAll(/\$\("#([\w-]+)"\)/g))assert.match(html,new RegExp('id="'+m[1]+'"'));});
test('catalog pagination and selected filters',async()=>{const x=fixture();await x.run('loadCatalog(false)');assert.equal(x.map.get('#catalog').children.length,2);await x.run('loadCatalog(true)');assert.equal(x.map.get('#catalog').children.length,3);await x.run('current="explore";genre=1;format=1;query="Alpha";loadCatalog(false)');assert.equal(x.requests.at(-1).variables.genre,'Action');assert.equal(x.requests.at(-1).variables.format,'TV');assert.equal(x.requests.at(-1).variables.search,'Alpha');});
test('detail, favorites, progress bounded by episode count, and local collection',async()=>{const x=fixture();await x.run('loadCatalog(false)');await x.run('openDetail(list[0],false)');assert.match(x.map.get('#detailTitle').textContent,/Anime 1/);assert.equal(x.map.get('#relations').children.length,1);assert.match(x.map.get('#sources').textContent,/Crunchyroll/);x.map.get('#favorite').click();x.run('setProgress(99)');assert.match(x.map.get('#progressText').textContent,/12 \/ 12/);x.run('setProgress(-99)');assert.match(x.map.get('#progressText').textContent,/0 \/ 12/);assert.deepEqual(JSON.parse(x.storage['yoru-favs']),[1]);await x.run('current="collection";loadLocal()');assert.match(x.map.get('#catalog').textContent,/Anime 1/);assert.doesNotMatch(x.map.get('#catalog').textContent,/Anime 2/);assert.deepEqual(JSON.parse(x.storage['yoru-history-v2']),[1]);});
test('legacy favorite IDs fetch metadata even when absent from current catalog',async()=>{const x=fixture();x.storage['yoru-favs']='[17]';await x.run('current="collection";loadLocal()');assert.match(x.map.get('#catalog').textContent,/Anime 17/);assert.equal(x.requests[0].variables.ids[0],17);assert.equal(JSON.parse(x.storage['yoru-saved-v2'])[17].id,17);});
test('links require HTTPS and synopsis is rendered as plain text',()=>{const x=fixture();assert.equal(x.run('https("javascript:alert(1)")'),null);assert.equal(x.run('clean("<b>Title</b> &amp; more")'),'Title & more');});

test('Anime-Sama URL generation and input validation',()=>{
  const x=fixture();
  assert.equal(x.run('titleSlug("L’Été d’Akira!")'),"lete-dakira");
  assert.equal(x.run('sourcePage("https://example.test","anime-alpha",2,"vf")'),"https://example.test/catalogue/anime-alpha/saison2/vf/");
  assert.equal(x.run('sourcePage("https://example.test",null,null,"vf")'),"https://example.test/catalogue/");
  for(const s of ['sourcePage("http://evil.test","anime",1,"vf")','sourcePage("https://evil.test/path","anime",1,"vf")','sourcePage("https://example.test","../x",1,"vf")','sourcePage("https://example.test","anime",0,"vf")','sourcePage("https://example.test","anime",1,"xx")'])assert.equal(x.run(s),null);
});
test('Anime-Sama selection persists, frame closes and catalogue works without AniList',()=>{
  const x=fixture();
  x.run('openWatch({id:7,title:{romaji:"Anime Alpha"}});watchSeason=2;watchLanguage="vf";launchWatch("season")');
  assert.equal(x.map.get('#sourceFrame').src,'https://anime-sama.to/catalogue/anime-alpha/saison2/vf/');
  assert.deepEqual(JSON.parse(x.storage['yoru-source-prefs'])['7'],{slug:'anime-alpha',season:2,language:'vf'});
  x.run('watchOptions()');assert.equal(x.map.get('#sourceFrame').src,'about:blank');
  x.run('closeWatch();openWatch({id:7,title:{english:"Different"}})');assert.equal(x.map.get('#sourceSlug').value,'anime-alpha');
  x.run('closeWatch();openWatch(null);launchWatch("catalog")');assert.equal(x.map.get('#sourceFrame').src,'https://anime-sama.to/catalogue/');
});
