/* Features: slide-in on scroll + slots for your screenshots/videos in assets/ */
(()=>{
const $=(s,c=document)=>[...c.querySelectorAll(s)];
function slot(s){const n=s.dataset.slot,ex=(s.dataset.ext||"mp4,png").split(",");
const next=i=>{if(i>=ex.length)return;const e=ex[i],u=`assets/shot-${n}.${e}`;
if(e==="mp4"){const v=document.createElement("video");v.muted=true;v.loop=true;v.playsInline=true;v.preload="metadata";v.setAttribute("muted","");v.setAttribute("playsinline","");
v.onloadeddata=()=>{s.appendChild(v);s.classList.add("ok");if(s.closest(".feat-dev.in"))v.play().catch(()=>{})};v.onerror=()=>next(i+1);v.src=u}
else{const im=new Image();im.alt="";im.loading="lazy";im.decoding="async";im.onload=()=>s.classList.add("ok");im.onerror=()=>{im.remove();next(i+1)};s.appendChild(im);im.src=u}};next(0)}
/* autoplaying <video> (hero): pause while off-screen, play again when it returns */
function lazyVideos(){const vs=$("video[autoplay]");if(!vs.length||!("IntersectionObserver" in window))return;
const io=new IntersectionObserver(es=>es.forEach(x=>{const v=x.target;if(x.isIntersecting){v.play().catch(()=>{})}else v.pause()}),{rootMargin:"120px 0px",threshold:0});
vs.forEach(v=>io.observe(v))}
let init=function(){$("[data-slot]").forEach(slot);lazyVideos();
const io=new IntersectionObserver(es=>es.forEach(x=>{const el=x.target,on=x.isIntersecting;if(on)el.classList.add("in");$("video",el).forEach(v=>on?v.play().catch(()=>{}):v.pause())}),{threshold:.15});
$(".feat-dev,.feat-copy").forEach(e=>io.observe(e))};

document.readyState==="loading"?document.addEventListener("DOMContentLoaded",init):init()})();
