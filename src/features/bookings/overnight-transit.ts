import type { Item } from '@/services/items';
import { nextDate, resolveLocalTime, validDate, zoneFormat } from './booking-dates';
import { isBookedState } from './booking-status';
import { isTransitType } from './transit-coverage';

// The night ending on a given date is covered only while the traveler is in
// transit through this early-morning window in the arrival time zone.
const NIGHT_START = '02:00:00';
const NIGHT_END = '05:00:00';

export function overnightTransitByNight(items: Item[], start: string, end: string): Map<string, Item[]> {
  const coverage = new Map<string, Item[]>();
  for (const item of items) {
    const { reservation_date, arrival_date, start_time, end_time, departure_timezone, arrival_timezone } = item;
    if (!isTransitType(item.type) || !isBookedState(item.booking_state)
      || !validDate(reservation_date) || !validDate(arrival_date)
      || !start_time || !end_time || !departure_timezone || !arrival_timezone) continue;
    const firstNight = reservation_date > start ? reservation_date : start;
    const afterLastNight = arrival_date < end ? arrival_date : end;
    if (firstNight >= afterLastNight) continue;

    try {
      const destination = zoneFormat(arrival_timezone);
      const departure = resolveLocalTime(reservation_date, start_time, zoneFormat(departure_timezone));
      const arrival = resolveLocalTime(arrival_date, end_time, destination);
      if (departure === null || arrival === null || departure >= arrival) continue;

      for (let night = firstNight; night < afterLastNight; night = nextDate(night)) {
        const morning = nextDate(night);
        const from = resolveLocalTime(morning, NIGHT_START, destination);
        const until = resolveLocalTime(morning, NIGHT_END, destination);
        if (from === null || until === null || from >= until || departure > from || arrival < until) continue;
        const covering = coverage.get(night) ?? [];
        covering.push(item);
        coverage.set(night, covering);
      }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      // Older or incomplete records can contain time zones this device cannot resolve.
    }
  }
  return coverage;
}
