"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";

export function ReviewsCarousel({children,count}:{children:ReactNode;count:number}) {
  const track=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState(0);
  const [mobile,setMobile]=useState(false);
  const [paused,setPaused]=useState(false);
  const [interacting,setInteracting]=useState(false);
  const [visible,setVisible]=useState(false);
  const [reduced,setReduced]=useState(true);
  useEffect(()=>{
    const size=matchMedia('(max-width:760px)'),motion=matchMedia('(prefers-reduced-motion:reduce)');
    const update=()=>{setMobile(size.matches);setReduced(motion.matches);};update();
    size.addEventListener('change',update);motion.addEventListener('change',update);
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.3});
    if(track.current)observer.observe(track.current);
    return()=>{size.removeEventListener('change',update);motion.removeEventListener('change',update);observer.disconnect();};
  },[]);
  function go(index:number){
    const el=track.current,card=el?.children[index] as HTMLElement|undefined;
    if(el&&card){el.scrollTo({left:card.offsetLeft-(el.children[0] as HTMLElement).offsetLeft,behavior:reduced?'instant':'smooth'});setActive(index);}
  }
  useEffect(()=>{
    if(!mobile||reduced||paused||interacting||!visible||count<2)return;
    const timer=window.setInterval(()=>{if(!document.hidden)go((active+1)%count);},5000);
    return()=>clearInterval(timer);
  },[mobile,reduced,paused,interacting,visible,active,count]);
  return <div className="reviews-carousel" role={mobile?'region':undefined} aria-label={mobile?'Customer reviews':undefined} aria-roledescription={mobile?'carousel':undefined}
    onMouseEnter={()=>setInteracting(true)} onMouseLeave={()=>setInteracting(false)}
    onFocusCapture={()=>setInteracting(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setInteracting(false);}}>
    <div className="review-grid" ref={track} onPointerDown={()=>setInteracting(true)} onPointerUp={()=>setInteracting(false)} onPointerCancel={()=>setInteracting(false)}
      onScroll={()=>{const el=track.current;if(!el||!mobile)return;const cards=Array.from(el.children) as HTMLElement[];const start=cards[0]?.offsetLeft??0;const index=cards.reduce((best,card,i)=>Math.abs(card.offsetLeft-start-el.scrollLeft)<Math.abs(cards[best].offsetLeft-start-el.scrollLeft)?i:best,0);setActive(index);}}>
      {children}
    </div>
    {mobile&&<div className="reviews-carousel-controls"><div className="review-dots" role="group" aria-label="Choose a review">{Array.from({length:count},(_,i)=><button type="button" key={i} aria-label={`Show review ${i+1} of ${count}`} aria-current={active===i?'true':undefined} onClick={()=>go(i)}><span/></button>)}</div>
      {!reduced&&<button type="button" className="review-autoplay" aria-label={paused?'Play review carousel':'Pause review carousel'} onClick={()=>setPaused(!paused)}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>}
    </div>}
  </div>;
}
