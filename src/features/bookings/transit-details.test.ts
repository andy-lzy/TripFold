import type { TransitDetails } from '@/services/items';
import { changedTransitDetails, transitDetailsError } from './transit-details';

const details: TransitDetails = {
  location_text: 'LAX', end_location_text: 'CDG', end_time: '20:15', arrival_date: '2026-11-03',
  departure_timezone: 'America/Los_Angeles', arrival_timezone: 'Europe/Paris',
};

test('an unchanged displayed time preserves stored seconds while changed fields can be cleared', () => {
  const original = { ...details, end_time: '20:15:30' };
  expect(changedTransitDetails(details, original)).toEqual({});
  expect(changedTransitDetails({ ...details, arrival_timezone: null }, original)).toEqual({ arrival_timezone: null });
});

test('validation accepts local clocks in separate zones and rejects invalid arrival details', () => {
  expect(transitDetailsError(details)).toBeNull();
  expect(transitDetailsError({ ...details, end_time: '25:00' })).toMatch(/24-hour HH:MM/);
  expect(transitDetailsError({ ...details, arrival_date: '2026-11-31' })).toMatch(/arrival date/);
  expect(transitDetailsError({ ...details, arrival_timezone: 'Invalid/Zone' })).toMatch(/arrival time zone/);
});
