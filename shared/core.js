/* Silva shared core — presets, ecosystem switcher, 3D MacBook, interactive demos. No frameworks. */
(()=>{
const PRESETS=[["alabaster","Alabaster Light","#f5f5f7"],["obsidian","Obsidian Black","#000"],["forest","Deep Forest","#0c2f20"],["ocean","Midnight Ocean","#0b2a50"],["amber","Sunset Amber","#8a3b0a"],["slate","Slate Mono","#48484a"]];
const SITES=[["Hub","https://silvaquieta.com","hub"],["Quieta","https://quieta.silvaquieta.com","macOS"],["Orbo","https://orbo.silvaquieta.com","iOS"],["Memo","https://memo.silvaquieta.com","macOS"],["Arca","https://arca.silvaquieta.com","macOS"]];
const K="silva-preset",root=document.documentElement,$=(s,c=document)=>[...c.querySelectorAll(s)];
const ls={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}},del:k=>{try{localStorage.removeItem(k)}catch{}}};
const isRu=()=>root.lang!=="en";
function mark(p){$(".pdot").forEach(d=>d.classList.toggle("on",d.dataset.p===p));$(".pname").forEach(e=>e.textContent=p?PRESETS.find(x=>x[0]===p)[1]:"")}
function setPreset(p){if(p){root.dataset.preset=p;ls.set(K,p)}else{delete root.dataset.preset;ls.del(K)}mark(p)}
const saved=ls.get(K);if(PRESETS.some(p=>p[0]===saved))root.dataset.preset=saved;
function presets(){$("[data-presets]").forEach(c=>{c.innerHTML=`<h3><span class="ru">Выберите атмосферу</span><span class="en">Pick your atmosphere</span></h3><div class="dots">${PRESETS.map(p=>`<button class="pdot" data-p="${p[0]}" style="background:${p[2]}" title="${p[1]}" aria-label="${p[1]}"></button>`).join("")}</div><p class="pname"></p>`;$(".pdot",c).forEach(d=>d.onclick=()=>setPreset(d.dataset.p))});mark(root.dataset.preset||"");
const tb=document.getElementById("theme-btn");if(tb)tb.addEventListener("click",()=>setPreset(null))}
function eco(){const a=$("#menu a").find(x=>/^https?:\/\/silvaquieta\.com\/?$/.test(x.getAttribute("href")||""));const menu=document.getElementById("menu");if(!menu)return;
const here=SITES.find(s=>location.hostname===s[1].replace("https://",""))||null;
const w=document.createElement("span");w.className="eco";w.innerHTML=`<button class="eco-btn" type="button" aria-haspopup="true" aria-expanded="false">Silva</button><div class="eco-panel" role="menu">${SITES.map(s=>`<a role="menuitem" href="${s[1]}/" class="${here&&here[0]===s[0]?"on":""}">${s[0]}<small>${s[2]}</small></a>`).join("")}</div>`;
if(a)a.replaceWith(w);else menu.prepend(w);
const b=$(".eco-btn",w)[0],p=$(".eco-panel",w)[0];
b.onclick=e=>{e.stopPropagation();const r=b.getBoundingClientRect();p.style.top=r.bottom+8+"px";p.style.left=Math.max(8,Math.min(r.left,innerWidth-190))+"px";const o=w.classList.toggle("open");b.setAttribute("aria-expanded",o)};
document.addEventListener("click",()=>w.classList.remove("open"));document.addEventListener("keydown",e=>{if(e.key==="Escape")w.classList.remove("open")});addEventListener("scroll",()=>w.classList.remove("open"),{passive:true})}
function mac(){$(".mbp").forEach(m=>{const go=()=>setTimeout(()=>m.classList.add("open"),150);if(m.dataset.hero!==undefined)go();else new IntersectionObserver((es,o)=>es.forEach(x=>{if(x.isIntersecting){go();o.disconnect()}}),{threshold:.25}).observe(m);$("video",m).forEach(v=>{v.muted=true;v.setAttribute("autoplay","");v.loop=true;v.play().catch(()=>{})})})}
function demos(){$(".ipills button").forEach(b=>b.onclick=()=>{$(".ipills button").forEach(x=>x.classList.toggle("on",x===b));$(".iph .v").forEach(v=>v.classList.toggle("on",v.dataset.v===b.dataset.v))});
$(".iph .sub").forEach(s=>$("button",s).forEach(b=>b.onclick=()=>{$("button",s).forEach(x=>x.classList.toggle("on",x===b));$("[data-pane]",s.parentNode).forEach(p=>p.classList.toggle("on",p.dataset.pane===b.dataset.k))}));
$(".iph .chk").forEach(c=>c.onclick=()=>c.classList.toggle("done"))}
document.addEventListener("DOMContentLoaded",()=>{presets();eco();mac();demos()});
})();
