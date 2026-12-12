import type { TransportDetails } from '@/services/items';
import { changedTransportDetails, transportDetailsError, transportScheduleError } from './transport-details';

const details: TransportDetails = {
  location_text: 'LAX', end_location_text: 'CDG', end_time: '20:15', arrival_date: '2026-11-03',
  departure_timezone: 'America/Los_Angeles', arrival_timezone: 'Europe/Paris',
};

test('an unchanged displayed time preserves stored seconds while changed fields can be cleared', () => {
  const original = { ...details, end_time: '20:15:30' };
  expect(changedTransportDetails(details, original)).toEqual({});
  expect(changedTransportDetails({ ...details, arrival_timezone: null }, original)).toEqual({ arrival_timezone: null });
});

test('validation accepts local clocks in separate zones and rejects invalid arrival details', () => {
  expect(transportDetailsError(details, false)).toBeNull();
  expect(transportDetailsError({ ...details, end_time: '25:00' }, false)).toMatch(/24-hour HH:MM/);
  expect(transportDetailsError({ ...details, arrival_date: '2026-11-31' }, true)).toMatch(/drop-off date/);
  expect(transportDetailsError({ ...details, arrival_timezone: 'Invalid/Zone' }, false)).toMatch(/arrival time zone/);
});

test('schedule order uses known instants and accepts a valid earlier calendar arrival', () => {
  const dateLine = { ...details, arrival_date: '2026-11-02', end_time: '18:00', departure_timezone: 'Pacific/Auckland', arrival_timezone: 'Pacific/Honolulu' };
  expect(transportScheduleError(dateLine, '2026-11-03', '09:00', false)).toBeNull();
  expect(transportScheduleError({ ...dateLine, end_time: '09:00' }, '2026-11-03', '09:00', false)).toMatch(/Arrival must be after departure/);
  const rental = { ...details, departure_timezone: null, arrival_timezone: null, end_time: '20:15:00' };
  expect(transportScheduleError(rental, '2026-11-04', null, true)).toMatch(/Drop-off must be after pickup/);
  expect(transportScheduleError(rental, '2026-11-03', '20:15', true)).toMatch(/Drop-off must be after pickup/);
});
