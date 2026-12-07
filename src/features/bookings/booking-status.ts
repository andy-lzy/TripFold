import type { BookingState } from '@/services/items';

export function isBookedState(state: BookingState): boolean {
  return state === 'booked' || state === 'confirmed';
}
