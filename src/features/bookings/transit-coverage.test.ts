import type { Item } from '@/services/items';
import { transitNeeds } from './transit-coverage';

const trip = { start_date: '2026-11-01', end_date: '2026-11-03' };

const flight: Item = {
  id: 'flight', trip_id: 'trip', day_id: null, type: 'flight', title: 'Flight', description: null,
  time_bucket: null, start_time: '09:30', order_key: 'a0', created_at: '', reservation_date: '2026-11-01',
  transit_leg: 'outbound', booking_state: 'booked', stay_check_in: null, stay_check_out: null, location_text: null, booking: null,
  end_location_text: null, end_time: null, arrival_date: null, departure_timezone: null, arrival_timezone: null,
  cost_amount: null, cost_currency: null,
};

test('leaves undated and invalid trip ranges out of transit review', () => {
  expect(transitNeeds({ start_date: null, end_date: null }, [])).toEqual([]);
  expect(transitNeeds({ start_date: '2026-11-01', end_date: '2026-10-31' }, [])).toEqual([]);
});

test('a single-day trip has two independent needs even without a stored end date', () => {
  expect(transitNeeds({ start_date: '2026-11-01', end_date: null, outbound_not_needed: true }, [])).toEqual([
    { leg: 'outbound', tripDate: '2026-11-01', items: [], status: 'not-needed' },
    { leg: 'return', tripDate: '2026-11-01', items: [], status: 'review' },
  ]);
});

test('only an explicitly linked flight or transport item can cover a leg', () => {
  const unlinked = { ...flight, id: 'unlinked', transit_leg: null };
  const nonTransit = { ...flight, id: 'note', type: 'note' as const, transit_leg: 'return' as const };
  const needs = transitNeeds({ ...trip, outbound_not_needed: true }, [flight, unlinked, nonTransit]);
  expect(needs[0]).toMatchObject({ items: [flight], status: 'booked' });
  expect(needs[1]).toMatchObject({ items: [], status: 'review' });
});

test('all required linked segments need recorded bookings, regardless of confirmation text', () => {
  const connection: Item = { ...flight, id: 'connection', type: 'transport', booking_state: 'needed', booking: { confirmation: 'CODE' } };
  expect(transitNeeds(trip, [flight, connection])[0].status).toBe('review');
  expect(transitNeeds(trip, [flight, { ...connection, booking_state: 'optional' }])[0].status).toBe('booked');
  expect(transitNeeds(trip, [{ ...connection, booking_state: 'skipped' }])[0].status).toBe('review');
});
