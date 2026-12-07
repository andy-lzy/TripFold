import type { Item } from '@/services/items';
import { isDatedStay } from './stay-coverage';

export function isFixedReservation(item: Item): boolean {
  return item.type !== 'lodging' && (!!item.reservation_date || item.booking_state === 'booked' || item.booking_state === 'confirmed');
}
export function hasFixedSchedule(item: Item): boolean {
  return isDatedStay(item) || isFixedReservation(item);
}
