import { bookingCostChanges, bookingCostTotals, formatBookingCost, recordedBookingCost } from './booking-costs';

test('recorded booking totals preserve decimal precision and group by currency and category', () => {
  const totals = bookingCostTotals([
    { type: 'flight', booking_state: 'booked', cost_amount: '0.10', cost_currency: 'usd' },
    { type: 'flight', booking_state: 'booked', cost_amount: '0.20', cost_currency: 'USD' },
    { type: 'lodging', booking_state: 'booked', cost_amount: '120.125', cost_currency: 'USD' },
    { type: 'car_rental', booking_state: 'optional', cost_amount: '4500', cost_currency: 'JPY' },
    { type: 'car_rental', booking_state: 'skipped', cost_amount: '10', cost_currency: 'USD' },
    { type: 'food', booking_state: 'booked', cost_amount: '18', cost_currency: 'USD' },
    { type: 'activity', booking_state: 'n/a', cost_amount: '20', cost_currency: 'USD' },
    { type: 'transport', booking_state: 'booked', cost_amount: '10', cost_currency: null },
  ]);

  expect(totals.map(({ currency, total, digits }) => `${currency} ${formatBookingCost(total, digits)}`))
    .toEqual(['JPY 4,500', 'USD 120.425']);
  expect(totals[1].categories).toEqual(new Map([['Flights', 300n], ['Stays', 120125n]]));
  expect(recordedBookingCost({ cost_amount: '9007199254740993.99', cost_currency: 'USD' })).toBe('USD 9,007,199,254,740,993.99');
});

test('cost inputs validate currency precision, clear the pair, and preserve untouched legacy values', () => {
  expect(bookingCostChanges('.50', ' usd ')).toEqual({ patch: { cost_amount: '0.5', cost_currency: 'USD' } });
  expect(bookingCostChanges('14.50', 'JPY').error).toMatch(/whole amount/);
  expect(bookingCostChanges('14', 'yen!').error).toMatch(/three-letter/);
  expect(bookingCostChanges('-14', 'USD').error).toMatch(/non-negative/);
  expect(bookingCostChanges('14.50', 'JPY', { cost_amount: '14.50', cost_currency: 'JPY' })).toEqual({});
  expect(bookingCostChanges('', 'USD', { cost_amount: '0', cost_currency: 'USD' }))
    .toEqual({ patch: { cost_amount: null, cost_currency: null } });
});
