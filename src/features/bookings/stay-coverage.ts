import type { Item } from '@/services/items';
import type { StayOverride } from '@/services/stay-overrides';
import { nextDate, validDate } from './booking-dates';
import { isBookedState } from './booking-status';
import { overnightTransitByNight } from './overnight-transit';

export { nextDate, validDate } from './booking-dates';

export function isDatedStay(item: Item): boolean {
  return item.type === 'lodging' && validDate(item.stay_check_in) && validDate(item.stay_check_out)
    && item.stay_check_out > item.stay_check_in;
}

export function stayIsBooked(item: Item): boolean {
  return isBookedState(item.booking_state);
}

export function stayStatus(item: Item): string {
  if (item.booking_state === 'optional') return 'Optional';
  if (!stayIsBooked(item)) return item.booking_state === 'skipped' ? 'Skipped' : 'Not booked';
  return item.booking?.confirmation ? 'Booked · code recorded' : 'Marked booked · no code';
}

export type StayNight = { date: string; stays: Item[]; transit: Item[]; override?: StayOverride; status: 'covered' | 'exempt' | 'gap' };

export function stayCoverage(start: string | null, end: string | null, items: Item[], overrides: StayOverride[]) {
  if (!validDate(start) || !validDate(end) || end < start) return null;
  const booked = items.filter((i) => isDatedStay(i) && stayIsBooked(i));
  const byDate = new Map(overrides.map((o) => [o.night, o]));
  const transitByNight = overnightTransitByNight(items, start, end);
  const nights: StayNight[] = [];
  // Checkout/trip-end is exclusive: a ten-day trip has nine nights.
  for (let date = start; date < end; date = nextDate(date)) {
    const stays = booked.filter((s) => s.stay_check_in! <= date && date < s.stay_check_out!);
    const transit = transitByNight.get(date) ?? [];
    const override = byDate.get(date);
    nights.push({ date, stays, transit, override, status: stays.length || transit.length ? 'covered' : override ? 'exempt' : 'gap' });
  }
  return {
    nights,
    covered: nights.filter((n) => n.status === 'covered').length,
    exempt: nights.filter((n) => n.status === 'exempt').length,
    gaps: nights.filter((n) => n.status === 'gap'),
  };
}
