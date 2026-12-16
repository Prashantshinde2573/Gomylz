import {addDays,toISO} from '@/lib/dates';
import {stayQuestion,type StayIntake} from '@/lib/stay-intake';
import {ReplyChips,type ReplyChoice} from './ReplyChips';
export function StaySuggestions({draft,onReply,format}:{draft:StayIntake;onReply:(text:string)=>void;format:(n:number)=>string}){
 const step=stayQuestion(draft)?.step;
 const today=toISO(new Date());
 const choices:ReplyChoice[]=step==='destination'?['Dubai','Lisbon','Rome'].map(label=>({label,prompt:`Stays in ${label}`})):
 step==='guests'?[1,2,4].map(n=>({label:`${n} ${n===1?'guest':'guests'}`,prompt:`${n} ${n===1?'guest':'guests'}`})):
 step==='rooms'?[1,2,3].map(n=>({label:`${n} ${n===1?'room':'rooms'}`,prompt:`${n} ${n===1?'room':'rooms'}`})):
 step==='budget'?[...[40,80,150].map(n=>({label:`Under ${format(n)}`,prompt:`Under ${format(n)} per night`})),{label:'Flexible',prompt:'Flexible budget'}]:
 step==='dates'?(draft.dateTarget==='out'?[]:draft.date&&!draft.dateTarget?[2,3,5].map(n=>({label:`${n} nights`,prompt:`${n} nights`})):[{label:'Tomorrow',prompt:'Check-in tomorrow'},{label:'In two weeks',prompt:`Check-in ${addDays(today,14)}`} ]):[];
 return <ReplyChips choices={choices} onReply={onReply}/>;
}
