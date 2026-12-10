import ui from './ReplyChips.module.css';
export type ReplyChoice={label:string;prompt:string};
export function ReplyChips({choices,onReply}:{choices:ReplyChoice[];onReply:(text:string)=>void}){
 if(!choices.length)return null;
 return <div className={ui.chips} role="group" aria-label="Suggested replies">{choices.map(choice=><button type="button" key={choice.label} onClick={()=>onReply(choice.prompt)}>{choice.label}</button>)}</div>;
}
