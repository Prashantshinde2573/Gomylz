"use client";
import {useEffect,useRef,useState} from 'react';
import {Check,CheckCheck,Hotel,CreditCard,Wallet} from 'lucide-react';
import {hotelInfo} from '@/lib/stays';
import {fmtLong} from '@/lib/dates';
import {travellersText,type Stay,type TripQuery} from '@/lib/demo';
import {scrollChatElement} from '@/lib/chat-scroll';
import {demoHotelQuote,validDemoGuest} from '@/lib/demo-booking';
import ui from './DemoHotelBooking.module.css';
type Stage='summary'|'guests'|'payment'|'confirmation';
export function DemoHotelBooking({stay,query,format,onEdit,onEditTrip,onReturn}:{stay:Stay;query:TripQuery;format:(n:number)=>string;onEdit:()=>void;onEditTrip:(prompt:string)=>void;onReturn:(reference?:string)=>void}) {
 const [stage,setStage]=useState<Stage>('summary');
 const [guest,setGuest]=useState({given:'',family:'',email:'',phone:''});
 const [method,setMethod]=useState('card');
 const [reference,setReference]=useState('');
 const [pending,setPending]=useState(false);
 const [error,setError]=useState('');
 const heading=useRef<HTMLHeadingElement>(null);
 const panel=useRef<HTMLElement>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const confirming=useRef(false);
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 useEffect(()=>{heading.current?.focus({preventScroll:true});scrollChatElement(panel.current);},[stage]);
 const info=hotelInfo(stay,query),quote=demoHotelQuote(stay,query);
 const stages:Stage[]=['summary','guests','payment','confirmation'];
 const title={summary:'Review your stay.',guests:'Who’s checking in?',payment:'Try the demo checkout.',confirmation:'Your demo stay is confirmed.'}[stage];
 const fullDate=(date:string)=>`${fmtLong(date)} ${date.slice(0,4)}`;
 function confirm(){
  if(confirming.current)return;
  if(!stay.booking||!validDemoGuest(guest)){setError('Complete the guest details before confirming.');setStage('guests');return;}
  confirming.current=true;setPending(true);setError('');
  timer.current=setTimeout(()=>{setReference(`DEMO-${crypto.randomUUID().slice(0,8).toUpperCase()}`);setPending(false);setStage('confirmation');},900);
 }
 return <section ref={panel} className={`commerce-panel ${ui.checkout}`} aria-label={stage==='confirmation'?'Demo hotel booking confirmation':'Demo hotel checkout'}>
  <span className="commerce-eyebrow">HOTEL CHECKOUT · DEMO ONLY</span>
  <ol className={ui.steps} aria-label="Checkout progress">{stages.map((s,i)=><li key={s} aria-current={stage===s?'step':undefined} data-complete={i<stages.indexOf(stage)}><span>{i<stages.indexOf(stage)?<Check size={12}/>:i+1}</span>{['Summary','Guests','Test payment','Confirmed'][i]}</li>)}</ol>
  <div className={ui.heading}><span aria-hidden="true">{stage==='confirmation'?<CheckCheck size={21}/>:<Hotel size={21}/>}</span><div><h3 ref={heading} tabIndex={-1}>{title}</h3><p>{stage==='confirmation'?'No hotel reservation or payment has been made.':'Frontend demo. Use fictional guest details; no information is sent to a hotel or payment provider.'}</p></div></div>
  {reference&&<div className={ui.reference} role="status"><CheckCheck size={20}/><div><small>Demo booking reference</small><strong>{reference}</strong></div></div>}
  <div className={ui.property}><img src={info.photos[0]} alt={`Illustrative ${stay.type}`} onError={e=>{if(!e.currentTarget.src.endsWith('/images/booking/stays.webp'))e.currentTarget.src='/images/booking/stays.webp';}}/><div><strong>{stay.name}</strong><span>{info.address}</span><small>Representative photography · sample property</small></div></div>
  <details className={ui.bookingDetails} open={stage==='summary'||stage==='confirmation'}><summary>Booking details · {quote.nights} nights · {format(quote.checkoutTotal)}</summary>
  <dl className={ui.details}><div><dt>Check-in</dt><dd>{fullDate(query.date)}</dd></div><div><dt>Check-out</dt><dd>{fullDate(query.returnDate!)}</dd></div><div><dt>Guests & rooms</dt><dd>{travellersText(query)} · {query.rooms??1} room{query.rooms===1?'':'s'}</dd></div><div><dt>Room & rate</dt><dd>{stay.booking?.roomName} · {stay.booking?.rateName}</dd></div></dl>
  {stage==='summary'&&<div className={ui.editActions}><button type="button" className="link-btn" onClick={onEdit}>Change room</button><button type="button" className="link-btn" onClick={()=>onEditTrip('Change check-in to ')}>Edit dates</button><button type="button" className="link-btn" onClick={()=>onEditTrip('Change to ')}>Edit guests</button></div>}
  <details className={ui.breakdown} open={stage==='summary'}><summary>Price & cancellation details</summary><dl><div><dt>{format(quote.nightly)} × {quote.nights} nights · all rooms</dt><dd>{format(quote.subtotal)}</dd></div><div><dt>Additional demo booking fees</dt><dd>{format(quote.fees)}</dd></div><div><dt>Taxes</dt><dd>Included in sample room rate</dd></div><div><dt>Estimated city tax · at hotel</dt><dd>{format(quote.cityTax)}</dd></div></dl><p>{stay.booking?.refundable?`Free cancellation until ${fullDate(stay.booking.cancelUntil!)}; ${format(stay.booking.cancellationFeeGBP)} fee after.`:'Non-refundable sample room rate.'}</p></details>
  </details>
  <div className={ui.total}><span>Demo checkout total<strong>{format(quote.checkoutTotal)}</strong></span><small>Plus {format(quote.cityTax)} estimated city tax at the hotel. Total trip estimate {format(quote.tripTotal)}.</small></div>
  {stage==='summary'&&<div className={ui.actions}><button type="button" className="btn-outline sm" onClick={()=>onReturn()}>Back to conversation</button><button type="button" className="btn-dark sm" disabled={!stay.booking} onClick={()=>setStage('guests')}>Continue to guest details</button></div>}
  {stage==='guests'&&<form className={ui.guestForm} onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);const submitted={given:String(data.get('given')??''),family:String(data.get('family')??''),email:String(data.get('email')??''),phone:String(data.get('phone')??'')};if(!validDemoGuest(submitted)){setError('Enter a valid first name, last name and email. Phone is optional.');return;}setGuest(submitted);setError('');setStage('payment');}}>
    <fieldset><legend>Lead guest · fictional details only</legend><div className={ui.fields}>{([{key:'given',label:'First name',type:'text',required:true},{key:'family',label:'Last name',type:'text',required:true},{key:'email',label:'Email',type:'email',required:true},{key:'phone',label:'Phone (optional)',type:'tel',required:false}] as const).map(field=><label key={field.key}>{field.label}<input name={field.key} type={field.type} required={field.required} maxLength={field.key==='email'?120:80} autoComplete="off" value={guest[field.key]} onChange={e=>setGuest(g=>({...g,[field.key]:e.target.value}))} placeholder={field.key==='email'?'guest@example.com':undefined}/></label>)}</div></fieldset>
    {error&&<p role="alert" className={ui.error}>{error}</p>}<div className={ui.actions}><button type="button" className="btn-outline sm" onClick={()=>setStage('summary')}>Back to summary</button><button type="submit" className="btn-dark sm">Continue to test payment</button></div>
  </form>}
  {stage==='payment'&&<div><div className={ui.guestSummary}><strong>{guest.given} {guest.family}</strong><span>{guest.email}</span><button type="button" className="link-btn" disabled={pending} onClick={()=>setStage('guests')}>Edit guest details</button></div><fieldset className={ui.methods} disabled={pending}><legend>Choose a dummy payment method</legend>{[{id:'card',label:'Test card',detail:'Simulated card · no card number needed',icon:CreditCard},{id:'wallet',label:'Test wallet',detail:'Simulated wallet · no account connection',icon:Wallet}].map(m=><label key={m.id}><input type="radio" name="demo-payment" value={m.id} checked={method===m.id} onChange={()=>setMethod(m.id)}/><m.icon size={19}/><span><strong>{m.label}</strong><small>{m.detail}</small></span></label>)}</fieldset><div className={ui.actions}><button type="button" className="btn-outline sm" disabled={pending} onClick={()=>setStage('guests')}>Back</button><button type="button" className="btn-dark sm" disabled={pending} aria-busy={pending} onClick={confirm}>{pending?'Confirming demo booking…':'Confirm Booking'}</button></div>{pending&&<p role="status">Preparing your demo confirmation. No payment is being processed.</p>}</div>}
  {stage==='confirmation'&&<><p className={ui.success}>Confirmed for {guest.given} {guest.family} · {method==='card'?'Test card':'Test wallet'} · {format(quote.checkoutTotal)} demo total.</p><div className={ui.actions}><button type="button" className="btn-dark sm" onClick={()=>onReturn(reference)}>Return to conversation</button></div></>}
  <p className={ui.disclaimer}>Demo only. No money is collected, no reservation is sent, and this reference is not valid for travel. Guest details stay in page memory and are cleared when this checkout closes.</p>
 </section>;
}
