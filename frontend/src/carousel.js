// A single alarm for the visible menu. Leave scroll and modal animations
// alone, and spread overdue slides out instead of catching up in a burst.
const slides = new Map();
let observer, timer, motion, idleAt=0;
function scrolling() { idleAt=performance.now()+180 }
function schedule() {
  clearTimeout(timer);
  if (document.hidden || !slides.size || motion?.matches) return;
  let next=Infinity;
  for(const slide of slides.values())next=Math.min(next,slide.at);
  if(Number.isFinite(next)) timer=setTimeout(run,Math.max(0,Math.ceil(Math.max(next,idleAt)-performance.now())));
}
function run(){
  const now=performance.now();
  if(now<idleAt || document.hidden)return schedule();
  if(document.documentElement.hasAttribute("data-theme-wipe") || document.querySelector("dialog[open]")){
    idleAt=now+500;
    return schedule();
  }
  for(const [node,slide] of slides){
    if(slide.at>now)continue;
    slide.at=now+slide.delay;
    if(node.matches(":hover") || node.closest("a:focus-visible"))continue;
    slide.advance();
    idleAt=now+100;
    break;
  }
  schedule();
}
export function watchSlide(node,delay,advance){
  if(!observer){
    motion=matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener("change",schedule);
    observer=new IntersectionObserver(entries=>{
      const now=performance.now();
      for(const entry of entries){
        const slide=slides.get(entry.target);
        if(slide)slide.at=entry.intersectionRatio>=.35 ? now+slide.delay : Infinity;
      }
      schedule();
    },{threshold:[0,.35]});
    window.addEventListener("scroll",scrolling,{passive:true});
    document.addEventListener("visibilitychange",schedule);
  }
  slides.set(node,{delay,advance,at:Infinity});
  observer.observe(node);
  return ()=>{
    observer.unobserve(node);
    slides.delete(node);
    if(!slides.size){
      motion.removeEventListener("change",schedule);
      observer.disconnect();
      observer=null;
      window.removeEventListener("scroll",scrolling);
      document.removeEventListener("visibilitychange",schedule);
    }
    schedule();
  };
}
