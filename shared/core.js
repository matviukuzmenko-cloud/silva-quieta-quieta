/* Silva shared core — theme, i18n, nav, releases, 3D open, tabs. No frameworks. */
(()=>{
const TREE="M309.50 418.00 283.25 376.00 282.25 375.75 241.00 408.50 228.75 417.50 228.50 418.50 309.25 418.50ZM193.00 0.00 191.75 0.50 164.25 45.25 69.75 195.25 70.00 196.25 115.75 196.00 116.50 197.25 30.50 331.75 30.75 332.25 79.25 332.25 79.75 333.50 0.00 459.25 0.25 460.00 26.75 459.75 36.25 458.25 51.25 453.00 70.00 443.00 139.75 400.00 195.50 363.25 233.00 336.75 273.50 305.50 273.50 304.75 200.50 264.75 193.25 261.00 192.00 261.00 96.50 312.75 94.50 313.50 65.50 313.50 65.00 312.75 191.75 115.25 192.75 115.00 193.75 116.00 227.25 168.50 228.75 168.25 243.25 159.50 194.25 81.50 192.25 79.50 130.50 175.75 128.75 177.50 104.75 177.50 104.00 177.00 107.25 170.75 175.00 64.00 191.50 37.25 193.00 36.50 281.25 177.00 280.50 177.50 255.25 177.50 252.25 178.75 194.50 213.50 169.50 227.25 169.25 226.50 193.00 190.50 207.50 180.75 207.25 179.00 203.25 173.75 192.50 156.75 191.75 157.00 126.75 257.75 114.25 278.25 126.75 272.00 188.00 238.25 193.00 236.50 195.75 237.25 254.50 270.00 271.00 278.50 230.25 214.25 230.25 213.50 232.75 211.50 248.75 202.00 253.50 208.25 265.75 228.25 275.50 242.75 319.25 311.75 319.50 313.00 319.00 313.50 299.75 313.75 295.25 314.75 289.50 317.75 242.50 355.00 219.25 372.50 191.75 395.00 181.50 405.25 171.75 418.00 165.50 429.25 161.75 438.25 158.50 449.00 156.50 460.75 155.75 472.50 156.00 562.25 228.75 562.00 229.00 464.25 229.75 462.00 232.25 460.00 384.50 460.00 385.00 459.50 305.00 333.25 305.50 332.25 354.00 332.25 354.00 331.25 268.25 197.00 269.25 196.00 315.00 196.25 315.25 195.50 221.25 46.00ZM288.75 343.25 350.50 439.75 350.50 440.75 350.00 441.25 231.00 441.25 227.75 441.75 222.25 443.75 218.25 446.50 214.75 450.25 211.75 455.75 210.50 460.75 210.25 543.00 209.00 543.75 175.25 543.50 174.50 542.75 174.75 466.75 176.25 456.00 178.25 448.25 181.25 440.25 185.25 432.00 191.25 422.75 196.50 416.50 209.75 404.00 288.00 343.00ZM238.50 307.50 238.50 308.50 233.75 312.75 209.75 330.50 149.25 371.50 148.25 370.50 155.25 328.25 122.25 345.75 119.75 348.25 75.50 417.00 68.00 422.50 54.75 430.50 38.75 438.50 35.50 439.00 40.25 430.50 104.50 330.00 106.50 328.25 192.00 282.25 193.50 282.50Z";
const REPO="matviikuzmenko-cloud/silva-quieta";
const THEMES=[["alabaster","Alabaster Light","#f5f5f7"],["obsidian","Obsidian Black","#000"],["forest","Deep Forest","#0c2f20"],["ocean","Midnight Ocean","#0b2a50"],["amber","Sunset Amber","#8a3b0a"],["slate","Slate Mono","#48484a"]];
const SITES=[["hub","Hub","https://silvaquieta.com/"],["quieta","Quieta","https://quieta.silvaquieta.com/"],["orbo","Orbo","https://orbo.silvaquieta.com/"],["memo","Memo","https://memo.silvaquieta.com/"],["arca","Arca","https://arca.silvaquieta.com/"]];
const RU={dl:"Скачать",theme:"Сменить тему"};
const LS={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const root=document.documentElement;
const $=(s,c=document)=>[...c.querySelectorAll(s)];
/* theme (applied before paint) */
let theme=LS.get("silva-theme");if(!THEMES.some(t=>t[0]===theme))theme="obsidian";root.dataset.theme=theme;
let lang=LS.get("silva-lang")||((navigator.language||"").startsWith("ru")?"ru":"en");
function setTheme(t){theme=t;root.dataset.theme=t;LS.set("silva-theme",t);$(".dot").forEach(d=>d.classList.toggle("on",d.dataset.t===t));$("[data-tname]").forEach(e=>e.textContent=THEMES.find(x=>x[0]===t)[1]);const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(root).getPropertyValue("--bg").trim()}
function setLang(l){lang=l;LS.set("silva-lang",l);root.lang=l;const d=Object.assign({},RU,(window.SILVA_RU||{}));$("[data-i18n]").forEach(e=>{if(e.dataset.en===undefined)e.dataset.en=e.innerHTML;const k=e.dataset.i18n;e.innerHTML=l==="ru"&&d[k]?d[k]:e.dataset.en});const b=$("[data-lang]")[0];if(b)b.textContent=l==="ru"?"RU":"EN"}
/* nav */
function nav(){const h=$("header.nav")[0];if(!h)return;const site=h.dataset.site,local=!/silvaquieta\.com$/.test(location.hostname);
const href=(id,u)=>local?(id==="hub"?"../silva-hub/index.html":`../silva-${id}/index.html`):u;
h.innerHTML=`<div class="nav-in"><a class="brand" href="${href("hub",SITES[0][2])}" aria-label="Silva"><span class="logo"><svg viewBox="0 0 310 460"><path fill-rule="evenodd" d="${TREE}"/></svg></span>Silva</a>
<nav class="menu" aria-label="Silva ecosystem">${SITES.map(s=>`<a href="${href(s[0],s[2])}" class="${s[0]===site?"on":""}">${s[1]}</a>`).join("")}</nav>
<div class="tools"><button class="ibtn" data-mode aria-label="Light / Dark">◐</button><button class="ibtn" data-lang aria-label="Language">EN</button><a class="btn sm" data-i18n="dl" href="${h.dataset.href||"#"}" ${h.dataset.dl?`data-dl-link="${h.dataset.dl}"`:""}>Download</a></div></div>`;
$("[data-mode]")[0].onclick=()=>setTheme(["alabaster"].includes(theme)?"obsidian":"alabaster");
$("[data-lang]")[0].onclick=()=>setLang(lang==="ru"?"en":"ru")}
function dots(){$("[data-themes]").forEach(c=>{c.className="themes";c.innerHTML=THEMES.map(t=>`<button class="dot" data-t="${t[0]}" style="background:${t[2]}" aria-label="${t[1]}" title="${t[1]}"></button>`).join("");$(".dot",c).forEach(d=>d.onclick=()=>setTheme(d.dataset.t))})}
/* tabs: buttons [data-g][data-tab] ↔ panes [data-g][data-pane] */
function tabs(){$("[data-tab]").forEach(b=>b.onclick=()=>{const g=b.dataset.g;$(`[data-g="${g}"]`).forEach(e=>{const on=(e.dataset.tab||e.dataset.pane)===b.dataset.tab;e.classList.toggle("on",on)});const v=b.dataset.video;if(v){const el=document.getElementById(b.dataset.target);el.src=v;el.play().catch(()=>{})}});
$("[data-pane]").forEach(p=>{const g=p.dataset.g;if(!$(`[data-pane].on[data-g="${g}"]`).length&&$(`[data-pane][data-g="${g}"]`)[0]===p)p.classList.add("on")});
$(".chk").forEach(c=>c.onclick=()=>c.classList.toggle("done"))}
/* releases with 5-min localStorage cache */
async function releases(){const K="silva-rel-v1",now=Date.now();let c=null;try{c=JSON.parse(LS.get(K))}catch{}
if(c&&now-c.t<3e5)return c.d;
try{const r=await fetch(`https://api.github.com/repos/${REPO}/releases`);if(!r.ok)throw 0;const d=(await r.json()).map(x=>({tag:x.tag_name,assets:x.assets.map(a=>({n:a.name,c:a.download_count,u:a.browser_download_url}))}));LS.set(K,JSON.stringify({t:now,d}));return d}catch{return c?c.d:null}}
async function stats(){if(!$("[data-dl-count],[data-dl-link],[data-dl-ver]").length)return;const d=await releases();if(!d)return;
const P={};d.forEach(r=>r.assets.forEach(a=>{const m=a.n.match(/Quieta|Memo|Arca/i);if(!m||!/\.dmg$/i.test(a.n))return;const p=m[0].toLowerCase(),o=P[p]||(P[p]={c:0});o.c+=a.c;if(!o.u){o.u=a.u;o.v=r.tag.replace(/^[a-z]*-?v?/i,"")}}));
const all=Object.values(P).reduce((s,x)=>s+x.c,0);
$("[data-dl-count]").forEach(e=>{const k=e.dataset.dlCount,n=k==="all"?all:(P[k]||{}).c;if(n!=null)e.textContent=n.toLocaleString(lang==="ru"?"ru-RU":"en-US")});
$("[data-dl-link]").forEach(e=>{const p=P[e.dataset.dlLink];if(p)e.href=p.u});
$("[data-dl-ver]").forEach(e=>{const p=P[e.dataset.dlVer];if(p)e.textContent="v"+p.v})}
/* 3D MacBook open + autoplay + reveal */
function motion(){$(".mbp").forEach(m=>{const o=()=>setTimeout(()=>m.classList.add("open"),200);if(m.closest(".hero"))o();else new IntersectionObserver((e,ob)=>e.forEach(x=>{if(x.isIntersecting){o();ob.disconnect()}}),{threshold:.3}).observe(m)});
$("video").forEach(v=>{v.muted=true;v.play().catch(()=>{})});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.12});$(".reveal").forEach(e=>io.observe(e))}
document.addEventListener("DOMContentLoaded",()=>{nav();dots();tabs();setTheme(theme);setLang(lang);motion();stats()});
})();
