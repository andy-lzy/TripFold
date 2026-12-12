import type { Item, ItemType } from '@/services/items';
import type { TransitLeg, Trip } from '@/services/trips';
import { validDate } from './booking-dates';
import { isBookedState } from './booking-status';

type TransitPlan = Pick<Trip, 'start_date' | 'end_date' | 'outbound_not_needed' | 'return_not_needed'>;

type TransitNeed = {
  leg: TransitLeg;
  tripDate: string;
  items: Item[];
  status: 'booked' | 'review' | 'not-needed';
};

export function isTransitType(type: ItemType): type is 'flight' | 'transport' {
  return type === 'flight' || type === 'transport';
}

export function transitNeeds(trip: TransitPlan, items: Item[]): TransitNeed[] {
  const start = trip.start_date;
  const end = trip.end_date ?? start;
  if (!validDate(start) || !validDate(end) || end < start) return [];

  function need(leg: TransitLeg, tripDate: string, notNeeded: boolean | undefined): TransitNeed {
    const linked = items.filter((item) => isTransitType(item.type) && item.transit_leg === leg);
    const required = linked.filter((item) => item.booking_state !== 'skipped' && item.booking_state !== 'optional');
    const booked = required.length > 0 && required.every((item) => isBookedState(item.booking_state));
    const status = booked ? 'booked' : !linked.length && notNeeded ? 'not-needed' : 'review';
    return { leg, tripDate, items: linked, status };
  }

  return [need('outbound', start, trip.outbound_not_needed), need('return', end, trip.return_not_needed)];
}
