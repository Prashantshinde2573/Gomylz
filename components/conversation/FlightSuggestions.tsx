import {addDays,toISO} from '@/lib/dates';
import {conversationFlightQuestion,type FlightDraft} from '@/lib/flight-intake';
import {ReplyChips,type ReplyChoice} from './ReplyChips';
export function FlightSuggestions({draft,onReply}:{draft:FlightDraft;onReply:(text:string)=>void}){
 const step=conversationFlightQuestion(draft)?.step;
 const today=toISO(new Date());
 const choices:ReplyChoice[]=step==='origin'?['Mumbai','Delhi','London'].map(label=>({label,prompt:`From ${label}`})):
 step==='destination'?['Dubai','London','Singapore'].filter(city=>!draft.from?.label.includes(city)).map(label=>({label,prompt:`To ${label}`})):
 step==='tripType'?[{label:'One way',prompt:'One way'},{label:'Return',prompt:'Return trip'}]:
 step==='departure'?[{label:'Tomorrow',prompt:'Depart tomorrow'},{label:'In two weeks',prompt:`Depart on ${addDays(today,14)}`}]:
 step==='return'&&draft.date?[3,5,7].map(n=>({label:`${n} days later`,prompt:`Return on ${addDays(draft.date!,n)}`})):
 step==='travellers'?[1,2,4].map(n=>({label:`${n} adult${n===1?'':'s'}`,prompt:`${n} adults`})):
 step==='cabin'?['Economy','Premium Economy','Business','First'].map(label=>({label,prompt:label})):[];
 return <ReplyChips choices={choices} onReply={onReply}/>;
}
