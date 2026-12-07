import type { Item } from '@/services/items';
import type { StayOverride } from '@/services/stay-overrides';

/** Calendar arithmetic in UTC avoids DST and device-timezone shifts. */
export function validDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
}

export function isDatedStay(item: Item): boolean {
  return item.type === 'lodging' && validDate(item.stay_check_in) && validDate(item.stay_check_out)
    && item.stay_check_out > item.stay_check_in;
}

export function stayIsBooked(item: Item): boolean {
  return item.booking_state === 'booked' || item.booking_state === 'confirmed';
}

export function stayStatus(item: Item): string {
  if (!stayIsBooked(item)) return item.booking_state === 'skipped' ? 'Skipped' : 'Not booked';
  return item.booking?.confirmation ? 'Booked · code recorded' : 'Marked booked · no code';
}

export type StayNight = { date: string; stays: Item[]; override?: StayOverride; status: 'covered' | 'exempt' | 'gap' };

export function stayCoverage(start: string | null, end: string | null, items: Item[], overrides: StayOverride[]) {
  if (!validDate(start) || !validDate(end) || end < start) return null;
  const booked = items.filter((i) => isDatedStay(i) && stayIsBooked(i));
  const byDate = new Map(overrides.map((o) => [o.night, o]));
  const nights: StayNight[] = [];
  // Checkout/trip-end is exclusive: a ten-day trip has nine nights.
  for (let date = start; date < end; date = nextDate(date)) {
    const stays = booked.filter((s) => s.stay_check_in! <= date && date < s.stay_check_out!);
    const override = byDate.get(date);
    nights.push({ date, stays, override, status: stays.length ? 'covered' : override ? 'exempt' : 'gap' });
  }
  return {
    nights,
    covered: nights.filter((n) => n.status === 'covered').length,
    exempt: nights.filter((n) => n.status === 'exempt').length,
    gaps: nights.filter((n) => n.status === 'gap'),
  };
}
