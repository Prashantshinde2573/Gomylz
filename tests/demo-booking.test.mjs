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
