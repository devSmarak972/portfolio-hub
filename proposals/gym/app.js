(function(){
var d=document,$=function(s,c){return(c||d).querySelector(s)},$$=function(s,c){return[].slice.call((c||d).querySelectorAll(s))};
var calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
// scroll reveal
if("IntersectionObserver" in window&&!calm){
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}})},{threshold:.12});
 $$(".rv").forEach(function(el,i){el.style.transitionDelay=(i%3)*70+"ms";io.observe(el)});
 setTimeout(function(){$$(".rv").forEach(function(el){el.classList.add("in")})},4000);
}else $$(".rv").forEach(function(el){el.classList.add("in")});
// billing toggle
var tg=$(".toggle");tg.hidden=false;
tg.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;var y=b.dataset.bill==="y";
 $$("button",tg).forEach(function(x){x.setAttribute("aria-pressed",x===b)});
 $$(".plan").forEach(function(p){$(".amt",p).textContent="$"+(y?p.dataset.y:p.dataset.m);$(".per",p).textContent="per month";
  $(".billed",p).textContent=y?"Billed $"+p.dataset.by+" a year":"Billed monthly"});
});
// carousel
var car=$(".car"),step=function(n){var w=$(".trainer",car).offsetWidth+18;car.scrollBy({left:n*w,behavior:calm?"auto":"smooth"})};
$$(".car-btns button").forEach(function(b){b.addEventListener("click",function(){step(+b.dataset.dir)})});
car.addEventListener("keydown",function(e){if(e.key==="ArrowRight"){e.preventDefault();step(1)}else if(e.key==="ArrowLeft"){e.preventDefault();step(-1)}});
// join form
var dlg=$("#join"),f=$("form",dlg),ok=$("#ok");
function open(plan){if(plan)$("#f-plan").value=plan;ok.textContent="";if(dlg.showModal)dlg.showModal();else dlg.setAttribute("open","")}
$$("[data-join]").forEach(function(a){a.addEventListener("click",function(e){e.preventDefault();open(a.dataset.plan)})});
$("[data-close]").addEventListener("click",function(){dlg.close()});
dlg.addEventListener("click",function(e){if(e.target===dlg)dlg.close()});
function bad(id,msg){var i=$("#f-"+id);$("#e-"+id).textContent=msg;i.setAttribute("aria-invalid",!!msg);return!!msg}
f.addEventListener("submit",function(e){e.preventDefault();
 var n=$("#f-name").value.trim(),p=$("#f-phone").value.trim(),digits=p.replace(/\D/g,"");
 var a=bad("name",n.length<2?"Enter your full name.":""),b=bad("phone",/[^\d\s+()-]/.test(p)||digits.length<7||digits.length>15?"Enter a phone number with 7 to 15 digits.":"");
 if(a||b){ok.textContent="";return}
 ok.textContent="Thanks "+n.split(" ")[0]+". This is a sample, so nothing was saved or sent.";
});
})();
