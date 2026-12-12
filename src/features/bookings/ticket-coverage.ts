import type { Item } from '@/services/items';
import { isBookedState } from './booking-status';

export function isTicketedActivity(item: Pick<Item, 'type' | 'booking_state'>): boolean {
  return item.type === 'activity' && (item.booking_state === 'needed' || isBookedState(item.booking_state));
}

export function ticketCoverage(items: Item[]) {
  const ticketed = items.filter(isTicketedActivity);
  return {
    needed: ticketed.filter((item) => item.booking_state === 'needed'),
    booked: ticketed.filter((item) => isBookedState(item.booking_state)),
  };
}
