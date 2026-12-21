import type {Stay,TripQuery} from './demo';
import {cityForPlace} from './airports';
import {addDays} from './dates';
import {travelBudget} from './travel-budget';
export const AMENITIES = ["Breakfast", "Wi-Fi", "Parking", "Fitness centre", "Pet friendly", "Lift"] as const;
export type Amenity = typeof AMENITIES[number];
export type StayFilters={stars?:number;breakfast?:boolean;freeCancellation?:boolean;maxTotal?:number;minTotal?:number;style?:'luxury'|'boutique'|'budget';budgetPerNight?:number;minPerNight?:number;sort?:'price'|'class';area?:string;amenities?:Amenity[]};
export type RoomRate={id:string;name:string;breakfast:boolean;refundable:boolean;pricePerNightGBP:number;cancelUntil?:string;cancellationFeeGBP:number};
export type HotelRoom={id:string;name:string;available:number;photos:string[];rates:RoomRate[]};
const photo=(id:string)=>`https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=85`;
const hotelPhotos=['photo-1566073771259-6a8506099945','photo-1542314831-068cd1dbfeeb','photo-1568084680786-a84f91d1153c','photo-1551882547-ff40c63fe5fa','photo-1571896349842-33c89424de2d','photo-1518837695005-2083093ee35b'].map(photo);
const roomPhotos=['photo-1611892440504-42a792e24d32','photo-1590490360182-c33d57733427','photo-1566665797739-1674de7a421a','photo-1631049307264-da0ec9d70304','photo-1582719478250-c89cae4dc85b'].map(photo);
export function hotelInfo(stay:Stay,query:TripQuery){
 const n=Number(stay.id.replace(/\D/g,''))||0;const city=cityForPlace(query.to.code);const stars=stay.type==='Hostel'||stay.type==='Guesthouse'?3:stay.name.includes('Rooftop')?5:4;
 const freeCancellation=n%3!==0;const breakfast=n%2===0;
 return {stars,breakfast,freeCancellation,address:`${stay.area}, ${city?.city??query.to.label}`,photos:[...hotelPhotos.slice(n%3),...hotelPhotos.slice(0,n%3)],description:`A ${stay.type.toLowerCase()} in ${stay.area}, a neighbourhood base for exploring ${city?.city??query.to.label}. This property description highlights comfortable rooms and convenient access to the city. Compare room types, breakfast options and cancellation terms before choosing your stay. Photos and locations are illustrative. Confirm amenities and rates before booking.`,amenities:['Wi-Fi',...(n%2===0?['Parking','Accessible rooms']:['Fitness centre','Pet friendly']),'Lift','Luggage storage'],lat:(city?.lat??0)+[.013,-.011,.019,-.02,.006,-.003][n%6],lon:(city?.lon??0)+[-.026,.021,.027,-.009,.003,-.031][n%6],cityTaxGBP:3*query.adults*stay.nights};
}
export function hotelRooms(stay:Stay,query:TripQuery):HotelRoom[]{
 const info=hotelInfo(stay,query);return ['Classic Room','Superior Room','Single Room','Studio'].map((name,i)=>{
  const base=Math.round(stay.pricePerNightGBP*(1+i*.12));const available=[4,2,1,3][i];
  const mk=(breakfast:boolean):RoomRate=>({id:`${stay.id}-room${i}-${breakfast?'breakfast':'only'}`,name:breakfast?'Bed and breakfast':'Room only',breakfast,refundable:info.freeCancellation||breakfast,pricePerNightGBP:base+(breakfast?18:0),cancelUntil:info.freeCancellation||breakfast?query.date:undefined,cancellationFeeGBP:(base+(breakfast?18:0))*stay.nights});
  return {id:`${stay.id}-room${i}`,name,available,photos:[...roomPhotos.slice(i),...roomPhotos.slice(0,i)],rates:[mk(false),mk(true)]};
 });
}
export function bookStay(stay:Stay,query:TripQuery,room:HotelRoom,rate:RoomRate):Stay{return {...stay,pricePerNightGBP:rate.pricePerNightGBP,perks:`${room.name} · ${rate.name}`,booking:{roomName:room.name,rateName:rate.name,rateId:rate.id,refundable:rate.refundable,cancelUntil:rate.cancelUntil,cancellationFeeGBP:rate.cancellationFeeGBP,cityTaxGBP:hotelInfo(stay,query).cityTaxGBP}};}
export function filterStays(stays: Stay[], query: TripQuery, filters: StayFilters) {
 const matching = stays.filter(stay => {
   const info = hotelInfo(stay, query);
   return (!filters.stars || info.stars === filters.stars)
     && (!filters.breakfast || info.breakfast)
     && (!filters.freeCancellation || info.freeCancellation)
     && (filters.maxTotal === undefined || stay.pricePerNightGBP * stay.nights <= filters.maxTotal)
     && (!filters.minTotal || stay.pricePerNightGBP * stay.nights >= filters.minTotal)
     && (filters.budgetPerNight === undefined || stay.pricePerNightGBP <= filters.budgetPerNight)
     && (!filters.minPerNight || stay.pricePerNightGBP >= filters.minPerNight)
     && (!filters.area || stay.area === filters.area)
     && (!filters.amenities || filters.amenities.every(amenity => info.amenities.includes(amenity)))
     && (!filters.style || (filters.style === "luxury" ? info.stars === 5 : filters.style === "boutique" ? stay.type === "Boutique hotel" : ["Guesthouse", "Hostel"].includes(stay.type)));
 });
 if (filters.sort === "price") matching.sort((a, b) => a.pricePerNightGBP - b.pricePerNightGBP);
 if (filters.sort === "class") matching.sort((a, b) => hotelInfo(b, query).stars - hotelInfo(a, query).stars || a.pricePerNightGBP - b.pricePerNightGBP);
 return matching;
}
const HOTEL_AMENITY_WORDS: Partial<Record<Amenity, string>> = {
 "Wi-Fi": "wi[ -]?fi",
 Parking: "parking",
 "Fitness centre": "(?:gym|fitness cent(?:er|re))",
 "Pet friendly": "pet[ -]friendly|pets allowed",
 Lift: "lift|elevator",
};
export function requestedHotelAmenities(text: string): Amenity[] {
 return AMENITIES.filter(amenity => {
   const words = HOTEL_AMENITY_WORDS[amenity];
   return words && new RegExp("\\b(?:" + words + ")\\b", "i").test(text);
 });
}
export function parseStayFilters(text:string,current:StayFilters,rate:number,referenceNightly?:number,query?:Pick<TripQuery,'to'>):StayFilters|null {
 if(/clear (?:all |hotel |stay )?filters|show all(?: hotels| stays)?/i.test(text))return {};
 const next={...current};let handled=false;
 const conversion=/₹/.test(text)?([1,1.17,1.27].includes(rate)?107:rate):/£/.test(text)?1:/€/.test(text)?1.17:/\$/.test(text)?1.27:rate;
 const star=text.match(/\b([345])\s*[- ]?stars?\b/i);if(star){next.stars=Number(star[1]);handled=true;}
 if(/breakfast/i.test(text)){next.breakfast=!/without|no breakfast|any breakfast/i.test(text);handled=true;}
 if(/free cancellation|refundable/i.test(text)){next.freeCancellation=!/non.refundable|no free cancellation/i.test(text);handled=true;}
 const budget=travelBudget(text,rate);
 if(budget!==undefined){
   if(/per night|a night|nightly|\/night/i.test(text)||(/budget/i.test(text)&&!/total/i.test(text))){
     next.budgetPerNight=budget;next.maxTotal=undefined;next.minTotal=undefined;
   }else{next.maxTotal=budget;next.budgetPerNight=undefined;}
   handled=true;
 }
 const range=text.match(/[₹€£$]?\s*([\d,]+)\s*[–-]\s*[₹€£$]?\s*([\d,]+)/);
 if(range&&/per night|budget|nightly/i.test(text)){next.minPerNight=Number(range[1].replaceAll(',',''))/Math.max(.001,conversion);next.budgetPerNight=Number(range[2].replaceAll(',',''))/Math.max(.001,conversion);next.maxTotal=undefined;handled=true;}
 const above=text.match(/[₹€£$]?\s*([\d,]+)\s*\+/);if(above&&/per night|budget|nightly/i.test(text)){next.minPerNight=Number(above[1].replaceAll(',',''))/Math.max(.001,conversion);next.budgetPerNight=undefined;next.maxTotal=undefined;handled=true;}
 if(budget!==undefined&&!range&&!above)next.minPerNight=undefined;
 if(/no limit|flexible budget|any budget/i.test(text)){next.minPerNight=undefined;next.budgetPerNight=undefined;next.maxTotal=undefined;next.minTotal=undefined;handled=true;}
 if(/cheaper|less expensive|more affordable/i.test(text)){next.budgetPerNight=Math.max(1,Math.floor((current.budgetPerNight??referenceNightly??80)*.8));next.maxTotal=undefined;next.minPerNight=undefined;handled=true;}
 if(/luxury/i.test(text)){next.style='luxury';next.stars=undefined;handled=true;}
 if(/boutique/i.test(text)){next.style='boutique';handled=true;}
 if(/budget-friendly|budget hotels?|affordable/i.test(text)){next.style='budget';handled=true;}
 if(/\b(?:cheaper|cheapest|lowest price)\b/i.test(text)){next.sort='price';handled=true;}
 if(/\b(?:better|higher[ -]rated|higher[ -]class|upgrade(?:d)?)\b/i.test(text)){next.sort='class';handled=true;}
 const amenities=requestedHotelAmenities(text);
 if(amenities.length){
   const existing=new Set(next.amenities);
   for(const amenity of amenities){
     const words=HOTEL_AMENITY_WORDS[amenity];
     if(new RegExp("\\b(?:no|without|any)\\s+(?:"+words+")\\b","i").test(text))existing.delete(amenity);
     else existing.add(amenity);
   }
   next.amenities=existing.size?[...existing]:undefined;handled=true;
 }
 const area=query&&cityForPlace(query.to.code)?.areas.find(name=>text.toLowerCase().includes(name.toLowerCase())&&/\b(?:near|around|in|by|area|location)\b/i.test(text));
 if(area){next.area=area;handled=true;}
 return handled?next:null;
}
