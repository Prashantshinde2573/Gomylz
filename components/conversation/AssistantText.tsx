"use client";
import {useEffect,useState} from 'react';
/** Progressive presentation of a completed backend reply, not a simulated LLM stream. */
export function AssistantText({text,animate}:{text:string;animate:boolean}) {
 const [shown,setShown]=useState(animate?'':text);
 useEffect(()=>{
  if(!animate||matchMedia('(prefers-reduced-motion:reduce)').matches){setShown(text);return;}
  const words=text.match(/\S+\s*/g)??[];let index=0;
  setShown('');
  const timer=setInterval(()=>{index=Math.min(words.length,index+3);setShown(words.slice(0,index).join(''));if(index===words.length)clearInterval(timer);},24);
  return()=>clearInterval(timer);
 },[text,animate]);
 return <><span aria-hidden="true">{shown||'\u00a0'}</span><span className="sr-only">{text}</span></>;
}
