"use client";

import {useId,useEffect,useRef,useState,type SyntheticEvent} from 'react';
import {Accessibility,CarFront,ChevronDown,ChevronLeft,ChevronRight,Coffee,Dumbbell,Luggage,MapPin,PawPrint,Wifi,X,Check,Layers} from 'lucide-react';
import {StayMap} from './StayMap';
import {hotelInfo,hotelRooms,bookStay,type HotelRoom,type RoomRate} from '@/lib/stays';
import {fmtShort,fmtLong} from '@/lib/dates';
import {travellersText,type Stay,type TripQuery} from '@/lib/demo';
import ui from './StayExperience.module.css';

function photoFallback(event:SyntheticEvent<HTMLImageElement>){const image=event.currentTarget;if(!image.src.endsWith('/images/booking/stays.webp'))image.src='/images/booking/stays.webp';}
const amenityIcons:Record<string,typeof Wifi>={'Wi-Fi':Wifi,'Parking':CarFront,'Accessible rooms':Accessibility,'Fitness centre':Dumbbell,'Pet friendly':PawPrint,'Lift':Layers,'Luggage storage':Luggage};
export function StayCard({view,onClose,onBook,stay,query,format,onDetails,onRooms,selected,onCompare,compared=false,analyticsSearch,optionNumber}:{view?:"details"|"rooms";onClose:()=>void;onBook:(stay:Stay)=>void;stay:Stay;query:TripQuery;format:(v:number)=>string;onDetails:()=>void;onRooms:()=>void;selected:boolean;onCompare?:()=>void;compared?:boolean;analyticsSearch?:string;optionNumber?:number}){
 const panelId=useId();
 const trigger=useRef<HTMLButtonElement>(null);
 function collapse(){
   onClose();
   trigger.current?.focus({preventScroll:true});
   trigger.current?.scrollIntoView({block:"nearest"});
 }
 const info=hotelInfo(stay,query);
 return <article data-open={Boolean(view)} className={`${ui.card} ${selected?ui.selected:''}`} aria-label={stay.name} data-mylz-search={analyticsSearch} data-mylz-product="hotel" data-mylz-option={stay.id} data-mylz-stars={info.stars}>
  <button type="button" className={ui.cardPhoto} aria-label={`View ${stay.name} details`} onClick={view==="details"?collapse:onDetails} aria-expanded={view==="details"} aria-controls={panelId}><img onError={photoFallback} src={info.photos[0]} alt={`Illustrative ${stay.type}`} loading="lazy"/></button>
  <div className={ui.cardCopy}><div className={ui.title}><h3>{optionNumber ? optionNumber + ". " : ""}{stay.name}</h3><span>{info.stars} stars</span></div><p><MapPin size={12}/>{info.address}</p><small>{fmtShort(query.date)}–{fmtShort(query.returnDate!)} · {travellersText(query)} · {query.rooms??1} room{query.rooms===1?'':'s'}</small><div className={ui.amenities}>{info.amenities.slice(0,3).map(name=>{const Icon=amenityIcons[name];return <span key={name} title={name} aria-label={name}><Icon size={14}/></span>;})}{info.freeCancellation&&<small>Free cancellation rates</small>}</div></div>
  <div className={ui.cardPrice}><div><strong>{format(stay.pricePerNightGBP)}</strong><small>/ night</small></div><small>{format(stay.pricePerNightGBP*stay.nights)} total · {stay.nights} nights</small><small>Price for all rooms</small></div>
  <div className={ui.cardActions}><button type="button" onClick={view==="details"?collapse:onDetails} aria-expanded={view==="details"} aria-controls={panelId} ref={trigger} className={ui.disclosure}>{view==="details"?"Hide details":"Hotel details"}<ChevronDown size={17}/></button>{onCompare&&<button type="button" className={ui.compareButton} aria-pressed={compared} onClick={onCompare}>{compared?'Remove comparison':'Compare'}</button>}<button type="button" className="btn-dark sm" aria-controls={panelId} aria-expanded={view==="rooms"} onClick={view==="rooms"?collapse:onRooms}>{view==="rooms"?"Hide rooms":selected?'Change room':'Select room'}</button></div>
 <div id={panelId} className={ui.expansion} hidden={!view}>
    {view && <StayDetails stay={stay} query={query} format={format} initialView={view}
      onClose={collapse} onBook={onBook} onView={next=>next==="rooms"?onRooms():onDetails()}/>}
  </div></article>;
}
function StayDetails({stay,query,format,initialView='details',onClose,onBook,onView}:{stay:Stay;query:TripQuery;format:(v:number)=>string;initialView?:'details'|'rooms';onClose:()=>void;onBook:(stay:Stay)=>void;onView:(view:'details'|'rooms')=>void}){
 const view=initialView;const setView=onView;const uid=useId();const [expanded,setExpanded]=useState(0);const [choice,setChoice]=useState<{room:HotelRoom;rate:RoomRate}|null>(null);const [gallery,setGallery]=useState<{photos:string[];index:number}|null>(null);const dialog=useRef<HTMLDivElement>(null);const info=hotelInfo(stay,query);const rooms=hotelRooms(stay,query);
 useEffect(()=>{
   const heading=dialog.current?.querySelector<HTMLElement>('h2');
   heading?.focus({preventScroll:true});
   dialog.current?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 },[view,Boolean(gallery)]);
 useEffect(()=>{if(!gallery)return;function key(e:KeyboardEvent){if(e.key==='ArrowRight'){e.preventDefault();setGallery(g=>g?{...g,index:(g.index+1)%g.photos.length}:null);}if(e.key==='ArrowLeft'){e.preventDefault();setGallery(g=>g?{...g,index:(g.index+g.photos.length-1)%g.photos.length}:null);}if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();setGallery(null);}}const region=dialog.current;region?.addEventListener('keydown',key,true);return()=>region?.removeEventListener('keydown',key,true);},[Boolean(gallery)]);
 function photos(items:string[]){return <div className={ui.photoGrid}>{items.slice(0,5).map((src,i)=><button key={src} type="button" onClick={()=>setGallery({photos:items,index:i})} aria-label={`Open photo ${i+1} of ${items.length}`}><img onError={photoFallback} src={src} alt={`Illustrative ${stay.type} photo ${i+1}`} loading="lazy"/>{i===4&&<span>+{items.length-4} photos</span>}</button>)}</div>;}
 return <div className={ui.inline}><div className={ui.drawer} role="region" aria-label={gallery?'Hotel photo gallery':view==='rooms'?`Select room at ${stay.name}`:'Hotel details'} ref={dialog}
 onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();gallery?setGallery(null):onClose();}}}>
 <header className={ui.header}>
 {gallery?<button type="button" className={ui.textButton} onClick={()=>setGallery(null)}><ChevronLeft size={16}/>Back to hotel</button>:
 <div className={ui.switcher}>{(["details","rooms"] as const).map(item=><button type="button" key={item} aria-pressed={item===view} onClick={()=>setView(item)}>{item==="details"?"Overview":"Rooms & rates"}</button>)}</div>}
 <button type="button" className={ui.close} aria-label="Close hotel details" onClick={onClose}><X size={18}/></button>
 <h2 tabIndex={-1}>{gallery?'Photo gallery':view==='rooms'?`Select room at ${stay.name}`:'Hotel details'}</h2><p>{fmtShort(query.date)}–{fmtShort(query.returnDate!)} · {stay.nights} nights · {travellersText(query)}</p>{view==='rooms'&&!gallery&&<small>Estimated city tax {format(info.cityTaxGBP)} paid at the hotel.</small>}</header>
 <div className={ui.body} data-details-body>
 {gallery?<div className={ui.gallery}><img onError={photoFallback} src={gallery.photos[gallery.index]} alt={`Illustrative hotel photo ${gallery.index+1}`}/><div><button type="button" className="btn-outline sm" aria-label="Previous photo" onClick={()=>setGallery(g=>g?{...g,index:(g.index+g.photos.length-1)%g.photos.length}:null)}><ChevronLeft size={18}/></button><span>{gallery.index+1} / {gallery.photos.length}</span><button type="button" className="btn-outline sm" aria-label="Next photo" onClick={()=>setGallery(g=>g?{...g,index:(g.index+1)%g.photos.length}:null)}><ChevronRight size={18}/></button></div><div className={ui.thumbnails}>{gallery.photos.map((src,i)=><button type="button" key={src} aria-label={`Show photo ${i+1}`} aria-pressed={i===gallery.index} onClick={()=>setGallery(g=>g?{...g,index:i}:null)}><img onError={photoFallback} src={src} alt=""/></button>)}</div><small>Representative photography</small></div>:view==='details'?<>
 {photos(info.photos)}<div className={ui.title}><h3>{stay.name}</h3><span>{info.stars} stars</span></div><p className={ui.address}><MapPin size={14}/>{info.address}</p><h4>About this stay</h4><p className={ui.description}>{info.description.split('. ')[0]}.</p><details className={ui.readMore}><summary>View more</summary><p>{info.description.split('. ').slice(1).join('. ')}</p></details><h4>Amenities</h4><div className={ui.amenityList}>{info.amenities.map(name=>{const Icon=amenityIcons[name];return <span key={name}><Icon size={16}/>{name}</span>;})}</div><h4>Location</h4><StayMap stays={[stay]} query={query} format={format} onSelect={()=>setView('rooms')} compact/><p className={ui.note}>Photos are illustrative and the map location is approximate.</p>
 </>:<div className={ui.rooms}>{rooms.map((room,i)=><section className={ui.room} key={room.id}><button type="button" className={ui.roomToggle} aria-expanded={expanded===i} aria-controls={`${uid}-room-${room.id}`} onClick={()=>{setExpanded(expanded===i?-1:i);setChoice(null);}}><strong>{room.name}</strong><span>Rates from {format(room.rates[0].pricePerNightGBP)} <ChevronRight size={14}/></span></button>{expanded===i&&<div id={`${uid}-room-${room.id}`}>{photos(room.photos)}<fieldset className={ui.rates}><legend className="sr-only">Rates for {room.name}</legend>{room.rates.map(rate=><label key={rate.id} className={choice?.rate.id===rate.id?ui.activeRate:''}><input type="radio" name={uid} checked={choice?.rate.id===rate.id} onChange={()=>setChoice({room,rate})}/><div><strong>{rate.name}</strong><p>{rate.refundable?`Free cancellation until ${fmtLong(rate.cancelUntil!)}. ${format(rate.cancellationFeeGBP)} fee after.`:'Non-refundable rate.'}</p>{rate.breakfast&&<small><Coffee size={12}/>Breakfast included</small>}</div><div className={ui.ratePrice}><strong>{format(rate.pricePerNightGBP)}<small>/ night</small></strong><span>{format(rate.pricePerNightGBP*stay.nights)} total ({stay.nights} nights)</span></div></label>)}</fieldset></div>}</section>)}</div>}
 </div>
 {!gallery&&<footer className={ui.footer}><div><strong>{view==='rooms'?(choice?format(choice.rate.pricePerNightGBP*stay.nights):'—'):`from ${format(stay.pricePerNightGBP*stay.nights)}`}</strong><small>{view==='rooms'&&!choice?'Choose a rate to continue':`${stay.nights} nights · ${travellersText(query)}`}</small><small>+ {format(info.cityTaxGBP)} estimated city tax at hotel</small></div><button type="button" className="btn-outline sm" onClick={onClose}>Close</button><button type="button" className="btn-dark sm" disabled={view==='rooms'&&!choice} onClick={()=>view==='details'?setView('rooms'):choice&&onBook(bookStay(stay,query,choice.room,choice.rate))}>{view==='details'?'See rooms':'Add room'}<Check size={15}/></button></footer>}
 </div></div>;

}
