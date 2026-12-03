/* Features: slide-in on scroll + slots for your screenshots/videos in assets/ */
(()=>{
const $=(s,c=document)=>[...c.querySelectorAll(s)];
function slot(s){const n=s.dataset.slot,ex=(s.dataset.ext||"mp4,png").split(",");
const next=i=>{if(i>=ex.length)return;const e=ex[i],u=`assets/shot-${n}.${e}`;
if(e==="mp4"){const v=document.createElement("video");v.muted=true;v.loop=true;v.playsInline=true;v.preload="metadata";v.setAttribute("muted","");v.setAttribute("playsinline","");
v.onloadeddata=()=>{s.appendChild(v);s.classList.add("ok");if(s.closest(".feat-dev.in"))v.play().catch(()=>{})};v.onerror=()=>next(i+1);v.src=u}
else{const im=new Image();im.alt="";im.onload=()=>{s.appendChild(im);s.classList.add("ok")};im.onerror=()=>next(i+1);im.src=u}};next(0)}
function init(){$("[data-slot]").forEach(slot);
const io=new IntersectionObserver(es=>es.forEach(x=>{const el=x.target,on=x.isIntersecting;if(on)el.classList.add("in");$("video",el).forEach(v=>on?v.play().catch(()=>{}):v.pause())}),{threshold:.25});
$(".feat-dev,.feat-copy").forEach(e=>io.observe(e))}
document.readyState==="loading"?document.addEventListener("DOMContentLoaded",init):init()})();
