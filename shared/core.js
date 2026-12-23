/* Silva shared core — wave theme transitions, ecosystem switcher, slide-in MacBooks. No frameworks. */
(()=>{
const PRESETS=[["alabaster","Alabaster Light","#f5f5f7"],["obsidian","Obsidian Black","#000"],["forest","Deep Forest","#0c2f20"],["ocean","Midnight Ocean","#0b2a50"],["amber","Sunset Amber","#8a3b0a"],["slate","Slate Mono","#48484a"]];
const SITES=[["hub","Hub","https://silvaquieta.com","macOS, iOS"],["quieta","Quieta","https://quieta.silvaquieta.com","macOS"],["orbo","Orbo","https://orbo.silvaquieta.com","iOS"],["memo","Memo","https://memo.silvaquieta.com","macOS"],["arca","Arca","https://arca.silvaquieta.com","macOS"]];
const K="silva-preset",root=document.documentElement,$=(s,c=document)=>[...c.querySelectorAll(s)];
const ls={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}},del:k=>{try{localStorage.removeItem(k)}catch{}}};
const calm=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const saved=ls.get(K);if(PRESETS.some(p=>p[0]===saved))root.dataset.preset=saved;
function mark(p){$(".pdot").forEach(d=>d.classList.toggle("on",d.dataset.p===p));$(".pname").forEach(e=>e.textContent=p?PRESETS.find(x=>x[0]===p)[1]:"")}
/* circular colour wave from the click point */
function wave(apply,e){if(!document.startViewTransition||calm()){apply();return}
const x=e&&e.clientX!=null?e.clientX:innerWidth/2,y=e&&e.clientY!=null?e.clientY:innerHeight/2,r=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
const t=document.startViewTransition(apply);
t.ready.then(()=>root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${r}px at ${x}px ${y}px)`]},{duration:950,easing:"cubic-bezier(.16,1,.3,1)",pseudoElement:"::view-transition-new(root)"})).catch(()=>{})}
function setPreset(p,e){wave(()=>{if(p){root.dataset.preset=p;ls.set(K,p)}else{delete root.dataset.preset;ls.del(K)}mark(p||"")},e)}
function presets(){$("[data-presets]").forEach(c=>{c.innerHTML=`<h3><span class="ru">Выберите атмосферу</span><span class="en">Pick your atmosphere</span></h3><div class="dots">${PRESETS.map(p=>`<button class="pdot" data-p="${p[0]}" style="background:${p[2]}" title="${p[1]}" aria-label="${p[1]}"></button>`).join("")}</div><p class="pname"></p>`;$(".pdot",c).forEach(d=>d.onclick=e=>setPreset(d.dataset.p,e))});mark(root.dataset.preset||"");
const tb=document.getElementById("theme-btn");if(tb)tb.addEventListener("click",e=>{e.stopImmediatePropagation();const pr=root.dataset.preset,cur=pr?(pr==="alabaster"?"light":"dark"):root.dataset.theme,next=cur==="dark"?"light":"dark";
wave(()=>{delete root.dataset.preset;ls.del(K);root.dataset.theme=next;ls.set("sq-theme",next);mark("")},e)},true)}
/* nav: [logo + product switcher] [page anchors] [lang, theme, action] */
function nav(){const bar=$(".topbar .bar")[0],menu=document.getElementById("menu"),logo=$(".logo",bar)[0];if(!bar||!logo)return;
if(menu)$("a",menu).forEach(a=>{if(/^https?:\/\/silvaquieta\.com\/?$/.test(a.getAttribute("href")||""))a.remove()});
const sp=$("span",logo)[0];if(sp)sp.textContent="Silva";
const cur=root.dataset.site||"hub",here=SITES.find(s=>s[0]===cur)||SITES[0];
const left=document.createElement("div");left.className="nav-left";bar.insertBefore(left,logo);left.appendChild(logo);
const w=document.createElement("span");w.className="eco";
w.innerHTML=`<button class="eco-btn" type="button" aria-haspopup="true" aria-expanded="false">${here[1]}<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1.5 3.5 5 7l3.5-3.5"/></svg></button><div class="eco-panel" role="menu">${SITES.map(s=>`<a role="menuitem" href="${s[2]}/?from=ecosystem" class="${s[0]===cur?"on":""}"><span><svg class="ck" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 6.5 5 9.5 10 3"/></svg>Silva ${s[1]}</span><small>${s[3]}</small></a>`).join("")}</div>`;
left.appendChild(w);const b=$(".eco-btn",w)[0],p=$(".eco-panel",w)[0];
b.onclick=e=>{e.stopPropagation();const r=b.getBoundingClientRect();p.style.top=r.bottom+8+"px";p.style.left=Math.max(8,Math.min(r.left,innerWidth-230))+"px";b.setAttribute("aria-expanded",w.classList.toggle("open"))};
document.addEventListener("click",()=>w.classList.remove("open"));document.addEventListener("keydown",e=>{if(e.key==="Escape")w.classList.remove("open")});addEventListener("scroll",()=>w.classList.remove("open"),{passive:true})}
/* MacBook: lid opens when visible, whole laptop slides in from the side on scroll */
function mac(){$(".mbp").forEach(m=>{const go=()=>setTimeout(()=>m.classList.add("open"),150);new IntersectionObserver((es,o)=>es.forEach(x=>{if(x.isIntersecting){go();o.disconnect()}}),{threshold:.2}).observe(m);$("video",m).forEach(v=>{v.muted=true;v.loop=true;v.play().catch(()=>{})})});
const st=$(".stage");if(!st.length||calm())return;let q=false;
const ease=p=>1-Math.pow(1-p,3);
const upd=()=>{q=false;const vh=innerHeight;st.forEach((s,i)=>{const side=i%2?1:-1,r=s.getBoundingClientRect(),p=Math.min(1,Math.max(0,(vh*.95-r.top)/(vh*.65))),e=ease(p);s.style.setProperty("--tx",(side*(1-e)*42)+"%");s.style.setProperty("--sc",(.8+.2*e).toFixed(3));s.style.setProperty("--op",(.35+.65*e).toFixed(3));s.style.setProperty("--sh",e.toFixed(3))})};
const sch=()=>{if(!q){q=true;requestAnimationFrame(upd)}};addEventListener("scroll",sch,{passive:true});addEventListener("resize",sch);upd()}
function reveal(){const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}}),{threshold:.2});$(".ipx").forEach(e=>io.observe(e))}
document.addEventListener("DOMContentLoaded",()=>{nav();presets();mac();reveal()});
})();
