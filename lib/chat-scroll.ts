/** Scroll only the conversation, never its outer layout or the document. */
export function scrollChatElement(target:HTMLElement|null){
 if(!target)return;
 const transcript=target.closest<HTMLElement>('.chat-transcript');
 if(!transcript)return;
 const top=transcript.scrollTop+target.getBoundingClientRect().top-transcript.getBoundingClientRect().top-16;
 transcript.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
