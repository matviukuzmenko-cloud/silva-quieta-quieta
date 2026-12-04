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
const io=new IntersectionObserver(es=>es.forEach(x=>{const el=x.target,on=x.isIntersecting;if(on&&el.classList.contains("feat-copy"))el.classList.add("in");$("video",el).forEach(v=>on?v.play().catch(()=>{}):v.pause())}),{threshold:.25});
$(".feat-dev,.feat-copy").forEach(e=>io.observe(e))};
/* scroll-scrubbed reveal: the laptop glides in as you scroll, eased with a lerp (the lid opens separately, see openMacs) */
function scrub(){const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;const ds=$(".feat-dev").map(el=>({el,side:el.closest(".feat-a")?1:-1,cur:calm?1:0,tgt:1}));
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>1-Math.pow(1-x,3);let run=false;
const apply=d=>{const e=ease(d.cur),dx=innerWidth<=860?0:d.side*(1-e)*80;d.el.style.opacity=cl(e*1.7);d.el.style.transform=`translate3d(${dx}px,${(1-e)*36}px,0) scale(${(.93+.07*e).toFixed(4)})`};
const frame=()=>{let mv=false;ds.forEach(d=>{const diff=d.tgt-d.cur;if(Math.abs(diff)>.0004){d.cur+=diff*.09;mv=true}else d.cur=d.tgt;apply(d)});run=mv;if(mv)requestAnimationFrame(frame)};
const upd=()=>{if(calm){ds.forEach(apply);return}const vh=innerHeight;ds.forEach(d=>{d.tgt=cl((vh*.98-d.el.getBoundingClientRect().top)/(vh*.6))});if(!run){run=true;requestAnimationFrame(frame)}};
addEventListener("scroll",upd,{passive:true});addEventListener("resize",upd);upd()}
/* every MacBook (.mac-stage): the 3D lid opens once */
function openMacs(){const ms=$(".mac-stage");if(!ms.length)return;
const open=m=>m.classList.add("is-open");
if(!("IntersectionObserver" in window)||matchMedia("(prefers-reduced-motion: reduce)").matches){ms.forEach(open);return}
/* hero: opens on load (CSS holds it closed for .35s); the others: once, when they scroll into view */
const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){io.unobserve(x.target);requestAnimationFrame(()=>open(x.target))}}),{threshold:.3});
ms.forEach(m=>{if(m.closest(".hero")){requestAnimationFrame(()=>requestAnimationFrame(()=>open(m)))}else io.observe(m)})}
const _i=init;init=function(){_i();scrub();openMacs()};
document.readyState==="loading"?document.addEventListener("DOMContentLoaded",init):init()})();
