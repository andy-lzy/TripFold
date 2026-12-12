import type { TransportDetails } from '@/services/items';
import { resolveLocalTime, validDate, zoneFormat } from './booking-dates';

export const LOCAL_TIME_PATTERN = /^([01]?\d|2[0-3]):[0-5]\d$/;

export type TransportDetailsDraft = { [Field in keyof TransportDetails]: string } & { confirmation: string; driver: string };

export function normalizeLocalTime(input: string): string | null {
  const time = input.trim();
  return time ? time.padStart(5, '0') : null;
}

export function normalizeTransportDetails(draft: TransportDetailsDraft): TransportDetails {
  return {
    location_text: draft.location_text.trim() || null,
    end_location_text: draft.end_location_text.trim() || null,
    end_time: normalizeLocalTime(draft.end_time),
    arrival_date: draft.arrival_date || null,
    departure_timezone: draft.departure_timezone.trim() || null,
    arrival_timezone: draft.arrival_timezone.trim() || null,
  };
}

export function changedTransportDetails(details: TransportDetails, original: TransportDetails): Partial<TransportDetails> {
  const previous = { ...original, end_time: original.end_time?.slice(0, 5) ?? null };
  const changes: Partial<TransportDetails> = {};
  for (const field of Object.keys(details) as (keyof TransportDetails)[]) {
    if (details[field] !== (previous[field]?.trim() || null)) changes[field] = details[field];
  }
  return changes;
}

function validTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function transportDetailsError(details: Partial<TransportDetails>, rental: boolean): string | null {
  const start = rental ? 'pickup' : 'departure';
  const end = rental ? 'drop-off' : 'arrival';
  if (details.arrival_date && !validDate(details.arrival_date)) return `Choose a valid ${end} date.`;
  if (details.end_time && !LOCAL_TIME_PATTERN.test(details.end_time)) return `Use 24-hour HH:MM for ${end} (e.g. 14:05).`;
  if (details.departure_timezone && !validTimeZone(details.departure_timezone)) return `Enter a valid ${start} time zone, such as America/Chicago.`;
  if (details.arrival_timezone && !validTimeZone(details.arrival_timezone)) return `Enter a valid ${end} time zone, such as Europe/Paris.`;
  return null;
}

export function transportScheduleError(details: TransportDetails, startDate: string | null, startTime: string | null, rental: boolean): string | null {
  const { arrival_date, end_time, departure_timezone, arrival_timezone } = details;
  if (!validDate(startDate) || !validDate(arrival_date)) return null;

  let outOfOrder = false;
  if (departure_timezone && arrival_timezone && startTime && end_time) {
    try {
      const departure = resolveLocalTime(startDate, startTime, zoneFormat(departure_timezone));
      const arrival = resolveLocalTime(arrival_date, end_time, zoneFormat(arrival_timezone));
      outOfOrder = departure !== null && arrival !== null && arrival <= departure;
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      // Existing records can include zones missing from this device's time zone data.
    }
  } else if (rental && !departure_timezone && !arrival_timezone) {
    outOfOrder = arrival_date < startDate || (arrival_date === startDate && !!startTime && !!end_time
      && Date.parse(`${arrival_date}T${end_time}Z`) <= Date.parse(`${startDate}T${startTime}Z`));
  }
  return outOfOrder ? (rental ? 'Drop-off must be after pickup.' : 'Arrival must be after departure.') : null;
}
