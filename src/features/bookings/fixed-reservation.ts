import type { Item } from '@/services/items';
import { isBookedState } from './booking-status';
import { isDatedStay } from './stay-coverage';

export function isFixedReservation(item: Item): boolean {
  return item.type !== 'lodging' && (!!item.reservation_date || isBookedState(item.booking_state));
}
export function hasFixedSchedule(item: Item): boolean {
  return isDatedStay(item) || isFixedReservation(item);
}
