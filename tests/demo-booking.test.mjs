import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {test} from 'node:test';
registerHooks({resolve(specifier,ctx,next){if(specifier.startsWith('./')&&!specifier.endsWith('.ts')&&ctx.parentURL?.includes('/lib/'))return next(specifier+'.ts',ctx);return next(specifier,ctx);}});
const {demoCheckoutKey,demoHotelQuote,getDemoHotelTrip,listDemoHotelTrips,saveDemoHotelTrip,validDemoGuest}=await import('../lib/demo-booking.ts');
const {collectFlightIntake,flightQuestion}=await import('../lib/flight-intake.ts');
const {collectStayIntake,stayQuestion}=await import('../lib/stay-intake.ts');
const {parseStayFilters}=await import('../lib/stays.ts');
const today='2026-12-10';
let flight=collectFlightIntake('',today);assert.equal(flightQuestion(flight,true).step,'origin');
flight=collectFlightIntake('Mumbai',today,flight);assert.equal(flightQuestion(flight,true).step,'destination');
flight=collectFlightIntake('Dubai',today,flight);flight=collectFlightIntake('One way tomorrow, 2 adults',today,flight);assert.equal(flightQuestion(flight,true).step,'cabin');
flight=collectFlightIntake('Business',today,flight);assert.equal(flightQuestion(flight,true),null);assert.equal(flight.cabin,'Business');
let stay=collectStayIntake('Dubai 20 January 2027 for 3 nights, 2 guests and 1 room',today);assert.equal(stayQuestion(stay,true).step,'budget');
stay=collectStayIntake('80',today,stay);assert.equal(stayQuestion(stay,true),null);assert.equal(parseStayFilters(stay.request,{},1).budgetPerNight,80);
assert.equal(parseStayFilters('₹3,000–₹6,000 per night',{},100).budgetPerNight,60);
assert.equal(parseStayFilters('₹3,000–₹6,000 per night',{},100).minPerNight,30);
assert.deepEqual(demoHotelQuote({nights:3,pricePerNightGBP:100,booking:{cityTaxGBP:18}},{adults:2}),{nights:3,nightly:100,subtotal:300,fees:0,checkoutTotal:300,cityTax:18,tripTotal:318});
assert.equal(validDemoGuest({given:'Demo',family:'Guest',email:'demo@example.com',phone:''}),true);
assert.equal(validDemoGuest({given:' ',family:'Guest',email:'bad-email',phone:'abc'}),false);
console.log('PASS: origin/destination/cabin sequencing, conversational nightly budget, ranges, demo checkout arithmetic and guest validation.');

function memoryStorage() {
  const data = new Map();
  return {
    get length() { return data.size; },
    key: index => [...data.keys()][index] ?? null,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test('checkout, confirmation and My Trips share one saved demo hotel booking', () => {
  const bookings = memoryStorage();
  const tab = memoryStorage();
  const stay = { id: 'sample', pricePerNightGBP: 100, booking: { rateId: 'classic' } };
  const query = { to: { code: 'DXB' }, date: '2027-01-20', returnDate: '2027-01-23', adults: 1, children: 0, rooms: 1 };
  const key = demoCheckoutKey('chat-1', stay, query);
  const details = {
    hotel: { name: 'Sample Hotel', address: 'Dubai', photo: '/hotel.webp' },
    stay: { checkIn: query.date, checkOut: query.returnDate, guests: '1 adult', rooms: 1, room: 'Classic', rate: 'Room only', cancellation: 'Non-refundable.' },
    leadGuest: 'Demo Guest',
    payment: { method: 'card', currency: 'GBP', roomTotal: '£300', fees: '£0', total: '£300', cityTax: '£9' },
  };

  const booking = saveDemoHotelTrip(bookings, tab, key, details);
  assert.match(booking.reference, /^DEMO-[A-F0-9]{16}$/);
  assert.deepEqual(getDemoHotelTrip(bookings, booking.reference), booking);
  assert.deepEqual(listDemoHotelTrips(bookings), [booking]);
  assert.deepEqual(saveDemoHotelTrip(bookings, tab, key, { ...details, payment: { ...details.payment, total: '£400' } }), booking);
  assert.equal(listDemoHotelTrips(bookings).length, 1);

  const changedRoomCount = demoCheckoutKey('chat-1', stay, { ...query, rooms: 2 });
  const write = bookings.setItem;
  bookings.setItem = () => { throw new Error('Storage unavailable'); };
  assert.throws(() => saveDemoHotelTrip(bookings, tab, changedRoomCount, details), /Storage unavailable/);
  assert.equal(listDemoHotelTrips(bookings).length, 1);
  bookings.setItem = write;
  const retry = saveDemoHotelTrip(bookings, tab, changedRoomCount, details);
  assert.equal(retry.reference, tab.getItem(changedRoomCount));
  assert.notEqual(retry.reference, booking.reference);
  assert.equal(listDemoHotelTrips(bookings).length, 2);
});

test('a combined demo receipt preserves both products and declined test payments remain retryable', async () => {
  const { demoTripCheckoutKey, getDemoTrip, listDemoTrips, saveDemoTrip, testPaymentOutcome } = await import('../lib/demo-booking.ts');
  const { runSearch, demoFlightSegments } = await import('../lib/demo.ts');
  const result = runSearch('Return flights from Mumbai to Dubai on 20 January 2027, back 23 January 2027', null, today);
  assert.equal(result.ok, true);
  const flight = result.flights[0];
  const query = { ...result.query, returnDate: '2027-01-23' };
  const segments = demoFlightSegments(flight, query);
  assert.equal(segments.length, 2);
  assert.equal(segments[1].depDate, '2027-01-23');
  assert.equal(segments[1].toCity, flight.fromCity);
  const stay = { id: 'hotel', pricePerNightGBP: 100, booking: { rateId: 'room' } };
  const key = demoTripCheckoutKey('chat-1', flight, query, stay, query);
  assert.notEqual(key, demoTripCheckoutKey('chat-1', flight, { ...query, returnDate: '2027-01-24' }, stay, query));
  const bookings = memoryStorage();
  const tab = memoryStorage();
  assert.equal(testPaymentOutcome('card', true), 'declined');
  assert.deepEqual(listDemoTrips(bookings), []);
  assert.equal(testPaymentOutcome('card', false), 'approved');
  const receipt = saveDemoTrip(bookings, tab, key, {
    flight: { airline: flight.airline, route: 'BOM ↔ DXB', destination: 'Dubai', guests: '1 adult', cabin: 'Economy', bagAllowance: '1 carry-on',
      legs: segments.map(leg => ({ route: leg.fromCode + ' → ' + leg.toCode, date: leg.depDate, arrivalDate: leg.arrDate, departure: leg.depTime, arrival: leg.arrTime, number: leg.flightNo })) },
    hotel: { name: 'Demo hotel', address: 'Dubai', photo: '/image.webp' },
    stay: { checkIn: '2027-01-20', checkOut: '2027-01-23', guests: '1 adult', rooms: 1, room: 'Classic', rate: 'Room only', cancellation: 'Non-refundable.' },
    leadGuest: 'Demo Guest', passengers: ['Demo Guest'],
    payment: { currency: 'GBP', method: 'card', flightTotal: '£200', roomTotal: '£300', fees: '£0', total: '£500', cityTax: '£9' },
  });
  assert.deepEqual(getDemoTrip(bookings, receipt.reference), receipt);
  assert.deepEqual(listDemoTrips(bookings), [receipt]);
});

test('traveller details adapt to flights, room assignments and the lead contact', async () => {
  const { emptyTraveller, fictionalTraveller, travellerError, travellerSlots } = await import('../lib/demo-travellers.ts');
  const date = '2027-02-12';
  const lastFlight = '2027-02-18';
  const phone = '+1 202 555 0142';
  const hotel = { adults: 2, children: 1, rooms: 2 };
  const slots = travellerSlots({ adults: 1, children: 1 }, hotel);
  assert.deepEqual(slots.map(({ child, flying, room }) => [child, flying, room]), [[false, true, 1], [false, false, 2], [true, true, 1]]);
  assert.match(travellerError(emptyTraveller, slots[0], date, lastFlight), /name and gender/);
  const adult = fictionalTraveller(slots[0], 0, date);
  assert.equal(travellerError(adult, slots[0], date, lastFlight, { email: 'demo@example.com', phone }), '');
  assert.match(travellerError({ ...adult, passportExpiry: date }, slots[0], date, lastFlight), /expiry/);
  assert.match(travellerError(adult, slots[2], date, lastFlight), /under 18/);
  assert.match(travellerError(adult, slots[0], date, lastFlight, { email: 'demo@example.com', phone: '2025550142' }), /country code/);
  const hotelSlot = travellerSlots(null, hotel)[0];
  assert.equal(travellerError({ ...adult, passport: '', passportExpiry: '', nationality: '' }, hotelSlot, date), '');
});
