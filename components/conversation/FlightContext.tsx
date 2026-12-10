import { fmtShort } from '@/lib/dates';
import { type FlightDraft } from '@/lib/flight-intake';
export function FlightContext({draft,onEdit,onReply}:{draft:FlightDraft;onEdit:(prompt:string)=>void;onReply:(reply:string)=>void}) {
 const items=[
  draft.from&&draft.to?{label:'Route',value:`${draft.from.code} → ${draft.to.code}`,edit:'Change my departure airport to '}:null,
  draft.tripType?{label:'Journey',value:draft.tripType==='return'?'Return':'One way',edit:draft.tripType==='return'?'One way':'Return trip'}:null,
  draft.date?{label:'Departure',value:fmtShort(draft.date),edit:'Change my departure to '}:null,
  draft.returnDate?{label:'Return',value:fmtShort(draft.returnDate),edit:'Change my return to '}:null,
  draft.adults?{label:'Travellers',value:`${draft.adults} adult${draft.adults===1?'':'s'}${draft.children?` · ${draft.children} child${draft.children===1?'':'ren'}`:''}`,edit:'Change travellers to '}:null,
  draft.cabinConfirmed?{label:'Cabin',value:draft.cabin,edit:'Change cabin to '}:null,
 ].filter(item=>item!==null);
 return <section className="flight-context" aria-label="Current flight search details">
 <div className="flight-context-items">{items.map(item=><button type="button" key={item.label} aria-label={`Edit ${item.label.toLowerCase()}: ${item.value}`} onClick={()=>onEdit(item.edit)}><small>{item.label}</small><strong>{item.value}</strong></button>)}</div>

 </section>;
}
