import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,ctx,next){if(specifier.startsWith('./')&&!specifier.endsWith('.ts')&&ctx.parentURL?.includes('/lib/'))return next(specifier+'.ts',ctx);return next(specifier,ctx);}});
const {collectFlightIntake:f,flightQuestion:fq,flightDraftFromQuery,completedFlight}=await import('../lib/flight-intake.ts');
const {collectStayIntake:s,stayQuestion:sq,completedStay}=await import('../lib/stay-intake.ts');
const {parseStayFilters,filterStays}=await import('../lib/stays.ts');
const {makeStays}=await import('../lib/demo.ts');
const today='2026-12-10';
let flight=f('Mumbai to London',today,f('',today));assert.equal(flight.from.cityCode,'BOM');assert.equal(flight.to.cityCode,'LON');
flight=f('Return',today,flight);flight=f('20 January 2027',today,flight);flight=f('25 January',today,flight);flight=f('Two adults and one child.',today,flight);flight=f('Business',today,flight);
assert.equal(fq(flight,true),null);assert.equal(flight.adults,2);assert.equal(flight.children,1);
const changed=f('Change destination to Singapore.',today,flightDraftFromQuery(completedFlight(flight)));assert.equal(changed.to.cityCode,'SIN');assert.equal(changed.date,'2027-01-20');assert.equal(changed.children,1);
let intent=f('I want to visit Dubai.',today,f('',today));assert.equal(intent.to.cityCode,'DXB');assert.equal(intent.from,undefined);assert.equal(fq(intent,true).step,'origin');
let hotel=s('I want to visit Dubai.',today);hotel=s('I want to check in on 20 January.',today,hotel);hotel=s('Check out 23 January 2027.',today,hotel);hotel=s('Two adults and one child.',today,hotel);hotel=s('One room',today,hotel);
assert.equal(hotel.adults,2);assert.equal(hotel.children,1);assert.equal(sq(hotel,true).step,'budget');
hotel=s('My budget is around ₹8,000.',today,hotel);assert.equal(sq(hotel,true),null);assert.equal(hotel.date,'2027-01-20');assert.equal(hotel.end,'2027-01-23');
const filters=parseStayFilters(hotel.request,{},1);assert.ok(Math.abs(filters.budgetPerNight-8000/107)<.001);
const query=completedStay(hotel),inventory=makeStays(query);assert.ok(filterStays(inventory,query,filters).every(stay=>stay.pricePerNightGBP<=8000/107));
const guests=s('Make it three guests.',today,hotel);assert.equal(guests.adults,2);assert.equal(guests.children,1);assert.equal(guests.end,hotel.end);
const luxury=parseStayFilters('I want a luxury hotel instead.',{},1);assert.equal(luxury.style,'luxury');
const cheaper=parseStayFilters('Show me cheaper hotels.',{},1,100);assert.equal(cheaper.budgetPerNight,80);
console.log('PASS: custom typed routes, destination statements/amendments, date sentences, children, rupee budgets, guest changes and cheaper/luxury preferences.');

const {updateFlightPreferences, matchingSampleFlights, classifyChatIntent} = await import('../lib/chat-intent.ts');
const flightContext = { today, mode: 'flights', hasFlights: true };
const refine = 'Show me two more after 8 pm, same budget.';
assert.deepEqual(classifyChatIntent(refine, flightContext), {kind: 'flight', action: 'refine'});
const original = updateFlightPreferences({},'Mumbai to Dubai Friday after 6 pm, nonstop, under ₹22,000.',107);
const refined = updateFlightPreferences(original,refine,107);
assert.equal(refined.stops, 'direct');
assert.equal(refined.budget, original.budget);
assert.equal(refined.time, 'after 8 pm');
const sample = [
 {id:'before', depMin:1199, stops:0,priceGBP:110},
 {id:'exact', depMin:1200, stops:0,priceGBP:110},
 {id:'late', depMin:1205, stops:0,priceGBP:110},
 {id:'over', depMin:1206, stops:0,priceGBP:240},
 {id:'stop', depMin:1210, stops:1,priceGBP:110},
];
assert.deepEqual(matchingSampleFlights(sample,refined).map(item=>item.id),['late']);
