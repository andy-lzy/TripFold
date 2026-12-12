import type { BookingState } from '@/services/items';
import { isTicketedActivity } from './ticket-coverage';

test('only required or booked activity tickets enter coverage', () => {
  const statuses: BookingState[] = ['n/a', 'needed', 'optional', 'skipped', 'booked', 'confirmed'];
  expect(statuses.filter((booking_state) => isTicketedActivity({ type: 'activity', booking_state })))
    .toEqual(['needed', 'booked', 'confirmed']);
  expect(isTicketedActivity({ type: 'flight', booking_state: 'booked' })).toBe(false);
});
