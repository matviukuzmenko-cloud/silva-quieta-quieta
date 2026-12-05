/* Silva engine v1: drum counter + GitHub stats (5-min cache, stale fallback), nav pill, hero expand, split slide-in */
(()=>{
const $=(s,c=document)=>c.querySelector(s),$$=(s,c=document)=>[...c.querySelectorAll(s)];
const calm=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const REPOS=["matviukuzmenko-cloud/silva-quieta"],KEY="silva-gh-v6",TTL=300000;
const ls={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const lang=()=>document.documentElement.lang==="en"?"en":"ru";
let S=null;
/* ---------- drum counter ---------- */
function drumBuild(el){el.classList.add("drum");el.innerHTML="";el._cols=[];el._txt="";}
function drumSet(el,n){
  if(!el._cols)drumBuild(el);
  const t=Number.isFinite(n)?Math.round(n).toLocaleString("en-US").replace(/,/g,"\u2009"):"—";
  if(t===el._txt)return;el._txt=t;el.setAttribute("aria-label",t);
  const ch=[...t];
  while(el.children.length>ch.length)el.firstChild.remove();
  while(el.children.length<ch.length)el.insertBefore(document.createElement("span"),el.firstChild);
  const kids=[...el.children];
  kids.forEach((k,i)=>{const c=ch[ch.length-kids.length+i]??ch[i];
    if(/\d/.test(c)){
      if(!k.classList.contains("dg")){k.className="dg";k.innerHTML='<i style="transform:translateY(0)">'+[...Array(10).keys()].map(d=>"<b>"+d+"</b>").join("")+"</i>";}
      const col=k.firstChild;requestAnimationFrame(()=>requestAnimationFrame(()=>{col.style.transitionDelay=(calm()?0:(kids.length-1-i)*70)+"ms";col.style.transform="translateY(-"+c*10+"%)"}));
    }else{k.className="sep";k.textContent=c;}
  });
}
function paint(){if(!S||!Number.isFinite(S.total))return;
  $$(".drum-wrap").forEach(w=>w.classList.add("ready"));
  $$("[data-drum]").forEach(e=>drumSet(e,S[e.dataset.drum]??(S.apps||{})[e.dataset.drum]));
  $$(".js-dl-total").forEach(e=>e.textContent=Number(S.total).toLocaleString(lang()==="en"?"en-US":"ru-RU"));
  $$(".js-stars").forEach(e=>e.textContent=Number(S.stars).toLocaleString(lang()==="en"?"en-US":"ru-RU"));
  $$("[data-app]").forEach(e=>e.textContent=Number((S.apps||{})[e.dataset.app]||0).toLocaleString(lang()==="en"?"en-US":"ru-RU"));
  $$("[data-asset]").forEach(e=>e.textContent=Number((S.assets||{})[e.dataset.asset]||0).toLocaleString(lang()==="en"?"en-US":"ru-RU"));
}
const read=()=>{try{const d=JSON.parse(ls.get(KEY)||"null");return d&&Number.isFinite(d.total)?d:null}catch{return null}};
const getJSON=(u)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);
  return fetch(u,{signal:c.signal}).then(r=>{clearTimeout(t);if(!r.ok)throw new Error(r.status);return r.json()})};
let API="";
async function releases(){
  let err;for(const r of REPOS){API="https://api.github.com/repos/"+r;
    try{let all=[];for(let p=1;p<=5;p++){const x=await getJSON(API+"/releases?per_page=100&page="+p);if(!Array.isArray(x))throw 0;all=all.concat(x);if(x.length<100)break}return all}catch(e){err=e}}
  throw err}
const STATS_URL="https://silvaquieta.com/stats.json",REPO_API="https://api.github.com/repos/matviukuzmenko-cloud/silva-quieta";
const PFX={quieta:"Silva-Quieta-",memo:"Silva-Memo-",arca:"Silva-Arca-"};
const num=x=>x!==null&&x!==""&&Number.isFinite(+x);
const okStats=d=>!!d&&num(d.total)&&num(d.stars)&&["quieta","memo","arca"].every(k=>num(d[k]));
function fromState(d,old){return{total:+d.total,stars:+d.stars,apps:{quieta:+d.quieta,memo:+d.memo,arca:+d.arca},assets:d.assets||(old&&old.assets)||{},dates:d.dates||(old&&old.dates)||{},t:Date.now()}}
async function fromFile(){const d=await getJSON(STATS_URL+"?t="+Math.floor(Date.now()/300000)*300000);if(!okStats(d))throw new Error("bad stats.json");return d}
async function fromApi(){
  let all=[];for(let p=1;p<=5;p++){const x=await getJSON(REPO_API+"/releases?per_page=100&page="+p);if(!Array.isArray(x))throw new Error("bad releases");all=all.concat(x);if(x.length<100)break}
  const repo=await getJSON(REPO_API).catch(()=>null);
  const d={quieta:0,memo:0,arca:0,assets:{},dates:{}};
  all.forEach(r=>{if(r.draft)return;(r.assets||[]).forEach(a=>{const n=+a.download_count||0,nm=a.name||"";d.assets[nm]=(d.assets[nm]||0)+n;if(a.created_at)d.dates[nm]=a.created_at;if(!/\.dmg$/i.test(nm))return;for(const k in PFX)if(nm.startsWith(PFX[k]))d[k]+=n})});
  d.total=d.quieta+d.memo+d.arca;d.stars=repo?(+repo.stargazers_count||0):(S?S.stars:0);return d}
async function load(){
  if(document.readyState==="loading"){await new Promise(r=>addEventListener("DOMContentLoaded",r))}
  if(!$("[data-drum],.js-dl-total,.js-stars,[data-app],[data-asset]"))return;
  S=read();paint();
  if(S&&S.t&&Date.now()-S.t<TTL)return;
  let d=null;
  try{d=await fromFile()}catch(e){try{d=await fromApi()}catch(e2){console.warn("[silva] stats unavailable:",e2)}}
  if(d){S=fromState(d,S);ls.set(KEY,JSON.stringify(S));paint()}
  else if(!S){const seed=$("[data-drum]");if(seed&&+seed.dataset.seed>0){S={total:+seed.dataset.seed,stars:0,apps:{},assets:{},dates:{},t:0};paint()}}
}

/* ---------- nav pill ---------- */
function pill(){const m=$("#menu");if(!m)return;const as=$$("a[href^='#']",m);if(!as.length)return;
  const p=document.createElement("i");p.className="pill";m.prepend(p);let cur=null;
  const mv=a=>{if(!a){p.style.opacity=0;return}p.style.opacity=1;p.style.width=a.offsetWidth+"px";p.style.transform="translateX("+a.offsetLeft+"px)"};
  as.forEach(a=>{a.addEventListener("mouseenter",()=>mv(a));a.addEventListener("focus",()=>mv(a))});
  m.addEventListener("mouseleave",()=>mv(cur));
  const secs=as.map(a=>$(a.getAttribute("href"))).filter(Boolean);
  const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){cur=as.find(a=>a.getAttribute("href")==="#"+x.target.id)||null;mv(cur)}}),{rootMargin:"-45% 0px -50% 0px"});
  secs.forEach(s=>io.observe(s));addEventListener("resize",()=>mv(cur));setTimeout(()=>mv(cur),400);
  document.documentElement.style.scrollBehavior="smooth"}
/* ---------- hero expand: laptop grows to ~full screen on scroll, then returns ---------- */
function hero(){const h=$(".xhero");if(!h)return;const dev=$(".xdev",h),m=$(".mbp",h);if(!dev)return;
  const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){m&&m.classList.add("open");$$("video",h).forEach(v=>{v.muted=true;v.play().catch(()=>{})})}}),{threshold:.1});io.observe(h);
  if(calm())return;let q=0;
  const f=()=>{q=0;const r=h.getBoundingClientRect(),run=h.offsetHeight-innerHeight,p=Math.min(1,Math.max(0,-r.top/run));
    // 0→.45 grow, .45→.7 hold, .7→1 settle back
    const g=p<.45?p/.45:p<.7?1:1-(p-.7)/.3,e=1-Math.pow(1-g,3);
    const max=Math.min(innerWidth/ (dev.firstElementChild.offsetWidth||1000)*.96,1.9);
    dev.style.setProperty("--xs",(1+(max-1)*e).toFixed(3));dev.style.setProperty("--xc",e.toFixed(3))};
  const s=()=>{if(!q){q=1;requestAnimationFrame(f)}};addEventListener("scroll",s,{passive:true});addEventListener("resize",s);f()}
/* ---------- split: big laptop slides in from the edge ---------- */
function split(){const ss=$$(".split");if(!ss.length)return;
  $$(".split .mbp").forEach(m=>{const io=new IntersectionObserver((es,o)=>es.forEach(x=>{if(x.isIntersecting){setTimeout(()=>m.classList.add("open"),150);$$("video",m).forEach(v=>{v.muted=true;v.play().catch(()=>{})});o.disconnect()}}),{threshold:.2});io.observe(m)});
  if(calm())return;let q=0;
  const f=()=>{q=0;ss.forEach(s=>{const r=s.getBoundingClientRect(),p=Math.min(1,Math.max(0,(innerHeight*.95-r.top)/(innerHeight*.6))),e=1-Math.pow(1-p,3);s.style.setProperty("--sp",e.toFixed(3))})};
  const s=()=>{if(!q){q=1;requestAnimationFrame(f)}};addEventListener("scroll",s,{passive:true});addEventListener("resize",s);f()}
/* scene dots bound to a laptop: data-scene-for="#id" */
function scenes(){$$(".sdots").forEach(g=>{const m=document.getElementById(g.dataset.for);if(!m)return;
  $$("button",g).forEach(b=>b.addEventListener("click",()=>{$$("button",g).forEach(x=>x.classList.toggle("on",x===b));m.style.setProperty("--scene",b.dataset.c);
    const v=$("video",m);if(v&&b.dataset.src){v.src=b.dataset.src;v.play().catch(()=>{})}}))})}
document.addEventListener("DOMContentLoaded",()=>{load();pill();hero();split();scenes();
  const lb=$("#lang-btn");if(lb)lb.addEventListener("click",()=>setTimeout(paint,0))});
window.SilvaStats={reload:()=>{ls.set(KEY,"");load()}};
})();
