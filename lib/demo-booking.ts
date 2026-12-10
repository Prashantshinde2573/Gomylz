import type {Stay,TripQuery} from './demo';
export function demoHotelQuote(stay:Stay,query:TripQuery){
 const nights=stay.nights;
 const subtotal=stay.pricePerNightGBP*nights;
 const cityTax=stay.booking?.cityTaxGBP??3*query.adults*nights;
 return {nights,nightly:stay.pricePerNightGBP,subtotal,fees:0,checkoutTotal:subtotal,cityTax,tripTotal:subtotal+cityTax};
}
export function validDemoGuest(guest:{given:string;family:string;email:string;phone:string}){
 return Boolean(guest.given.trim()&&guest.family.trim()&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email)&&(!guest.phone.trim()||/^\+?[\d ()-]{7,25}$/.test(guest.phone)));
}
