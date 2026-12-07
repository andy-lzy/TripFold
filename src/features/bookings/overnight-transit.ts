import type { Item } from '@/services/items';
import { nextDate, validDate } from './booking-dates';
import { isBookedState } from './booking-status';
import { isTransitType } from './transit-coverage';

const DAY_MS = 86_400_000;
// The night ending on a given date is covered only while the traveler is in
// transit through this early-morning window in the arrival time zone.
const NIGHT_START = '02:00:00';
const NIGHT_END = '05:00:00';

function zoneFormat(timeZone: string): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en', {
    timeZone, calendar: 'iso8601', numberingSystem: 'latn', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

function wallTimeAsUtc(instant: number, format: Intl.DateTimeFormat): number {
  const fields = Object.fromEntries(format.formatToParts(instant).map(({ type, value }) => [type, value]));
  return Date.parse(`${fields.year.padStart(4, '0')}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}:${fields.second}Z`);
}

function resolveLocalTime(date: string, time: string, format: Intl.DateTimeFormat): number | null {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(time)) return null;
  const wall = Date.parse(`${date}T${time}Z`);
  if (!Number.isFinite(wall)) return null;
  const seconds = Math.floor(wall / 1000) * 1000;
  const matches = new Set<number>();
  // Probe offsets on both sides of a local clock change, then round-trip them.
  // A skipped clock time or a repeated hour is insufficient evidence.
  for (const probe of [seconds - DAY_MS, seconds, seconds + DAY_MS]) {
    const candidate = seconds - (wallTimeAsUtc(probe, format) - probe);
    if (Number.isFinite(candidate) && wallTimeAsUtc(candidate, format) === seconds) matches.add(candidate);
  }
  return matches.size === 1 ? matches.values().next().value! + (wall - seconds) : null;
}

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
