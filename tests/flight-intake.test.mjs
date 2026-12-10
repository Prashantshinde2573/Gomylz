import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,ctx,next){if(specifier.startsWith('./')&&!specifier.endsWith('.ts')&&ctx.parentURL?.includes('/lib/'))return next(specifier+'.ts',ctx);return next(specifier,ctx);}});
const {collectFlightIntake:collect,flightQuestion:question,completedFlight:complete,flightDraftFromQuery:fromQuery,isFlightAmendment}=await import('../lib/flight-intake.ts');
const today='2026-12-10';
let s=collect('Return flights from London to Dubai for two adults',today);
assert.equal(question(s).step,'departure');assert.equal(s.date,undefined);assert.equal(s.returnDate,undefined);assert.equal(s.adults,2);
s=collect('20 January',today,s);assert.equal(s.date,'2027-01-20');assert.equal(question(s).step,'return');
s=collect('25 January',today,s);assert.equal(question(s),null);assert.equal(s.returnDate,'2027-01-25');
const q=complete(s);assert.equal(q.from.cityCode,'LON');assert.equal(q.to.cityCode,'DXB');
let change=collect('Change my departure to 21 January.',today,fromQuery(q));
assert.equal(change.date,'2027-01-21');assert.equal(change.returnDate,'2027-01-25');assert.equal(change.adults,2);assert.equal(change.to.cityCode,'DXB');
change=collect('I want to return two days later.',today,change);assert.equal(change.returnDate,'2027-01-27');assert.equal(change.date,'2027-01-21');
change=collect('Return one day earlier',today,change);assert.equal(change.returnDate,'2027-01-26');
assert.equal(question(collect('Change my departure to 29 January',today,change)).step,'return');
assert.equal(question(collect('return on 19 January',today,s)).step,'return');
for(const bad of ['31 February 2027','2027-02-30','20 January 2025'])assert.equal(question(collect(`Depart on ${bad}`,today,s)).step,'departure');
const full=collect('Return flights from LHR to DXB departing 20 January 2027, returning 25 January 2027, for 2 adults and 1 child in Business',today);
assert.equal(question(full),null);assert.equal(full.from.code,'LHR');assert.equal(full.returnDate,'2027-01-25');assert.equal(full.cabin,'Business');assert.equal(full.children,1);
assert.equal(collect('Return flights from London to Dubai on 20 January for two people',today).date,'2027-01-20');
const tomorrow=collect('One way from Paris to Rome tomorrow for one adult',today);assert.equal(question(tomorrow),null);assert.equal(tomorrow.date,'2026-12-11');assert.equal(complete(tomorrow).returnDate,undefined);
const friday=collect('One way from London to Rome next Friday for 1 adult',today);assert.equal(friday.date,'2026-12-11');
assert.equal(collect('depart in two weeks',today,s).date,'2026-12-24');
const range=collect('Return from London to Dubai 20–25 January for two passengers',today);assert.equal(question(range),null);assert.equal(range.date,'2027-01-20');assert.equal(range.returnDate,'2027-01-25');
const duration=collect('A trip from London to Dubai on January 20 for 5 nights, 2 people',today);assert.equal(question(duration),null);assert.equal(duration.returnDate,'2027-01-25');
let partial=collect('Find flights to Dubai',today);assert.equal(question(partial).step,'origin');assert.equal(partial.from,undefined);
partial=collect('London',today,partial);assert.equal(partial.from.cityCode,'LON');assert.equal(partial.to.cityCode,'DXB');assert.equal(question(partial).step,'tripType');
partial=collect('one way',today,partial);assert.equal(question(partial).step,'departure');partial=collect('tomorrow',today,partial);assert.equal(question(partial).step,'travellers');partial=collect('two',today,partial);assert.equal(question(partial),null);
assert.equal(collect('return two days later',today,collect('return from London to Rome departing 20 January for two adults',today)).returnDate,'2027-01-22');
const yearCross=collect('Return from London to Dubai departing 30 December and returning 3 January for 1 adult',today);assert.equal(yearCross.returnDate,'2027-01-03');
for(const sentence of ['Change my departure to 20 January','I want to return two days later','2 adults','business class'])assert.ok(isFlightAmendment(sentence));
assert.equal(isFlightAmendment('Direct flights only'),false);assert.equal(isFlightAmendment('Show cheapest'),false);
assert.equal(question(collect('0 adults',today,s)).step,'travellers');
console.log('PASS: conversational intake, automatic completion, relative edits, route/cabin/passenger retention, one-way, ranges, year boundaries, invalid dates and filter isolation.');

assert.equal(question(collect('Change my departure',today,fromQuery(q))).step,'departure');
assert.equal(question(collect('Change my return date',today,fromQuery(q))).step,'return');
assert.equal(collect('Change my departure airport to Paris',today,fromQuery(q)).from.cityCode,'PAR');
assert.equal(collect('return two days later',today,fromQuery(q)).prompt,'return two days later');

// Full-message extraction is independent of the question currently being asked.
for(const previous of [undefined,collect('',today),collect('Flights to London',today)]){
 const parsed=collect('I want a flight from Mumbai to Goa next Saturday.',today,previous);
 assert.equal(parsed.from.cityCode,'BOM');assert.equal(parsed.to.cityCode,'GOI');assert.equal(parsed.date,'2026-12-12');assert.equal(question(parsed,true).step,'tripType');
}
const tickets=collect('Need two tickets from Pune to Dubai.',today,collect('',today));
assert.equal(tickets.from.cityCode,'PNQ');assert.equal(tickets.to.cityCode,'DXB');assert.equal(tickets.adults,2);
const returnRequest=collect('Book a return flight from Delhi to London on 15 January.',today);
assert.equal(returnRequest.from.cityCode,'DEL');assert.equal(returnRequest.to.cityCode,'LON');assert.equal(returnRequest.date,'2027-01-15');assert.equal(returnRequest.returnDate,undefined);assert.equal(question(returnRequest).step,'return');
const business=collect('Mumbai to Singapore, business class, for two adults.',today);
assert.equal(business.from.cityCode,'BOM');assert.equal(business.to.cityCode,'SIN');assert.equal(business.cabin,'Business');assert.equal(business.adults,2);
const airport=collect('Fly from Heathrow Airport to Manohar International Airport next Saturday',today);
assert.equal(airport.from.code,'LHR');assert.equal(airport.to.code,'GOX');
const amended=collect('Change destination to Goa',today,full);
assert.equal(amended.to.cityCode,'GOI');assert.equal(amended.from.code,full.from.code);assert.equal(amended.date,full.date);assert.equal(amended.returnDate,full.returnDate);assert.equal(amended.cabin,full.cabin);
const {travelToday}=await import('../lib/dates.ts');
assert.equal(travelToday(new Date('2026-12-10T20:00:00Z'),'Asia/Kolkata'),'2026-12-11');
assert.equal(travelToday(new Date('2026-12-10T20:00:00Z'),'America/Los_Angeles'),'2026-12-10');
console.log('PASS: multi-field extraction, tickets, airport names, missing-field prompts and timezone calendar boundaries.');
